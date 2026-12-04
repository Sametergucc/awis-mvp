import { link, mkdir, open, readFile, realpath, rm } from 'node:fs/promises';
import { dirname, isAbsolute, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { BaseError, TransactionNotFoundError, TransactionReceiptNotFoundError, keccak256 } from 'viem';
import type { Address, Hex, LocalAccount, PublicClient } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { decryptKeystoreJson } from 'ethers';

export interface Submission {
  hash: Hex;
  signer: Address;
  chainId: number;
  nonce: number;
  to: Address;
  data: Hex;
  gas: string;
  gasPrice: string;
}

export async function loadOperatorSigner(): Promise<LocalAccount> {
  try {
    const root = await realpath('.');
    async function secret(name: string) {
      const file = process.env[name];
      if (!file || !isAbsolute(file)) throw Error();
      const actual = await realpath(file);
      const rel = relative(root, actual);
      if (!rel || (!isAbsolute(rel) && rel!=='..' && !rel.startsWith('../') && !rel.startsWith('..\\')))
        throw Error();
      return readFile(actual, 'utf8');
    }
    const [json,password] = await Promise.all([secret('AWIS_KEYSTORE_FILE'),secret('AWIS_KEYSTORE_PASSWORD_FILE')]);
    const key = await decryptKeystoreJson(json,password.replace(/\r?\n$/, ''));
    return privateKeyToAccount(key.privateKey as Hex);
  } catch {
    throw Error('Operatör keystore veya parola dosyası açılamadı. İki dosya da repo dışında olmalı.');
  }
}

export async function readSubmission(file: string): Promise<Submission | undefined> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as Submission;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code==='ENOENT') return undefined;
    throw error;
  }
}

function sign(account: LocalAccount, tx: Omit<Submission,'hash'|'signer'>) {
  return account.signTransaction({type:'legacy',chainId:tx.chainId,nonce:tx.nonce,to:tx.to,data:tx.data,
    gas:BigInt(tx.gas),gasPrice:BigInt(tx.gasPrice),value:0n});
}

export async function stageSubmission(c: PublicClient, account: LocalAccount, chainId: number,
  file: string, to: Address, data: Hex): Promise<Submission> {
  const existing = await readSubmission(file);
  if (existing) return existing;
  const request = {account:account.address,to,data};
  await c.call(request);
  const [units,gasPrice,balance,nonce,pending] = await Promise.all([
    c.estimateGas(request),c.getGasPrice(),c.getBalance({address:account.address}),
    c.getTransactionCount({address:account.address}),c.getTransactionCount({address:account.address,blockTag:'pending'})
  ]);
  const gas = (units*120n+99n)/100n;
  if (gasPrice<=0n || balance<gas*gasPrice) throw Error('Operatör gas bakiyesi yetersiz.');
  if (nonce!==pending) throw Error('Operatör hesabında bekleyen başka bir işlem var.');
  const tx = {signer:account.address,chainId,nonce,to,data,gas:String(gas),gasPrice:String(gasPrice)};
  const candidate = {...tx, hash:keccak256(await sign(account, tx))};
  await mkdir(dirname(file),{recursive:true});
  const temp=file+'.'+randomUUID()+'.tmp';
  try {
    const output=await open(temp,'wx',0o600);
    try {await output.writeFile(JSON.stringify(candidate,null,2));await output.sync();}
    finally {await output.close();}
    // Only one process can reserve this action. The file does not contain signed bytes.
    try {await link(temp,file);} catch (error) {
      if ((error as NodeJS.ErrnoException).code!=='EEXIST') throw error;
    }
    const stored=await readSubmission(file);
    if (!stored) throw Error('İşlem kaydı oluşturulamadı.');
    return stored;
  } finally { await rm(temp,{force:true}); }
}

export async function followSubmission(c: PublicClient, tx: Submission, account?: LocalAccount, canSend=false) {
  try {return {state:'mined' as const,receipt:await c.getTransactionReceipt({hash:tx.hash})};}
  catch (error) {if (!(error instanceof TransactionReceiptNotFoundError)) throw error;}
  try {
    await c.getTransaction({hash:tx.hash});
    return {state:'pending' as const};
  } catch (error) {if (!(error instanceof TransactionNotFoundError)) throw error;}
  const [latest,pending] = await Promise.all([
    c.getTransactionCount({address:tx.signer}),c.getTransactionCount({address:tx.signer,blockTag:'pending'})
  ]);
  if (latest!==tx.nonce || pending!==tx.nonce) return {state:'nonce unavailable' as const};
  if (!canSend || !account) return {state:'prepared' as const};
  if (account.address.toLowerCase()!==tx.signer.toLowerCase() || await c.getChainId()!==tx.chainId)
    throw Error('Kayıtlı işlem ile imzalayan veya ağ uyuşmuyor.');
  if (await c.getBalance({address:account.address})<BigInt(tx.gas)*BigInt(tx.gasPrice))
    throw Error('Kayıtlı işlem için gas bakiyesi yetersiz.');
  await c.call({account:account.address,to:tx.to,data:tx.data,gas:BigInt(tx.gas)});
  const serializedTransaction = await sign(account,tx);
  if (keccak256(serializedTransaction)!==tx.hash) throw Error('Kayıtlı işlem hash’i imzayla uyuşmuyor.');
  try {
    await c.sendRawTransaction({serializedTransaction});
  } catch (error) {
    // Treat transport errors as unknown delivery. Next tick looks up the same hash.
    if (!(error instanceof BaseError)) throw error;
    return {state:'submission uncertain' as const};
  }
  return {state:'broadcast' as const};
}
