import {readFile, writeFile, rename} from 'node:fs/promises';
import {createPublicClient, http, erc20Abi, erc4626Abi, parseAbi, encodeFunctionData,
  encodeAbiParameters, keccak256, stringToHex, toHex, isAddress, zeroAddress} from 'viem';
import type {Address, Hex} from 'viem';
import {routeAbi} from './chain-io.ts';
import {decide} from './decision.ts';

// This command rehearses one fixture allocation. The wallet submits all transactions.
const path = '.phase8/next.json';
const kind = 'technical-operator-demo';
const amount = 100000n;
const token = '0x5425890298aed601595a70AB815c96711a31Bc65';
const wrapped = '0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99';
const milestones = parseAbi([
  'function peer() view returns(address)',
  'function usedQuote(bytes32 id) view returns(bool)'
]);
const f = createPublicClient({transport:http(process.env.FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc')});
const d = createPublicClient({transport:http(process.env.DISPATCH_RPC_URL || 'https://subnets.avax.network/dispatch/testnet/rpc')});

async function prepare() {
  const journal = JSON.parse(await readFile('.phase8/journal.json','utf8')) as {
    owner: Address; pending?: unknown; steps: {step:string; created:Address|null}[];
  };
  if (journal.pending || journal.steps.at(-1)?.step !== 'Hazineye çek') throw Error('Manuel koşum henüz tamamlanmadı.');
  const [pool,home,remote] = journal.steps.map(step=>step.created);
  if (!pool || !home || !remote || ![pool,home,remote,journal.owner].every(address=>isAddress(address)))
    throw Error('Dağıtım adresleri geçersiz.');
  const existing = JSON.parse(await readFile(path,'utf8')) as {kind?:string}|null;
  if (existing && existing.kind!==kind) throw Error('Başka bir imza isteği bekliyor.');
  const [fujiId,dispatchId,head] = await Promise.all([f.getChainId(),d.getChainId(),f.getBlock()]);
  if (fujiId!==43113 || dispatchId!==779672) throw Error('Beklenmeyen test ağı.');
  const source = {address:home,abi:routeAbi,blockNumber:head.number};
  const [[operator,limit,minNet,policyExpiry,reserve],revision,open,confirmed,sourcePeer,targetPeer,asset,shares,balance,allowance] = await Promise.all([
    f.readContract({...source,functionName:'policy'}),
    f.readContract({...source,functionName:'revision'}),
    f.readContract({...source,functionName:'outstanding'}),
    f.readContract({...source,functionName:'confirmedPool'}),
    f.readContract({address:home,abi:milestones,functionName:'peer'}),
    d.readContract({address:remote,abi:milestones,functionName:'peer'}),
    d.readContract({address:pool,abi:erc4626Abi,functionName:'asset'}),
    d.readContract({address:pool,abi:erc4626Abi,functionName:'previewDeposit',args:[amount]}),
    f.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[journal.owner],blockNumber:head.number}),
    f.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[journal.owner,home],blockNumber:head.number})
  ]);
  if (confirmed.toLowerCase()!==pool.toLowerCase() || sourcePeer.toLowerCase()!==remote.toLowerCase() ||
      targetPeer.toLowerCase()!==home.toLowerCase() || asset.toLowerCase()!==wrapped)
    throw Error('Zincirdeki kasa ve havuz eşleşmeleri beklenen rotadan farklı.');
  // Keep the same ID when refreshing data and across a process restart.
  const quote = keccak256(encodeAbiParameters(
    [{type:'bytes32'},{type:'uint256'},{type:'address'},{type:'uint256'}],
    [keccak256(stringToHex(kind)),BigInt(fujiId),home,revision]));
  if (await f.readContract({address:home,abi:milestones,functionName:'usedQuote',args:[quote]})) {
    await save(null);
    console.log('Teknik teklif zincirde kullanılmış. Pozisyonu zincir olaylarından izleyin.', quote);
    return;
  }
  const now = head.timestamp;
  if (operator===zeroAddress || policyExpiry<=now+60n) throw Error('Etkin ve en az 60 saniye geçerli bir operatör politikası gerekli.');
  if (open+amount>limit || reserve+amount>balance || shares===0n) throw Error('Anapara limiti, cüzdan rezervi veya havuz önizlemesi yetersiz.');
  if (allowance!==0n && allowance!==amount) throw Error('Mevcut izin deneme için gereken kesin tutarla uyuşmuyor.');
  if (await f.getBalance({address:operator})===0n) throw Error('Operatöre Fuji test AVAX gerekiyor.');
  const fee = {units:0n,asset:'TEST',numerator:1n,denominator:1n,source:'Teknik test varsayımı',observed:now};
  const expiry = policyExpiry<now+240n ? policyExpiry : now+240n;
  const decision = decide({sourceChain:fujiId,targetChain:dispatchId,vault:home,token,pool,
    amount,minShares:shares,now,due:now+365n*86400n,expires:expiry,observed:now,maxAge:240n,
    rateSource:'Teknik test varsayımı',sourceBps:0n,targetBps:2500n,outboundSeconds:0n,inboundSeconds:0n,idleSeconds:0n,
    fees:{outbound:fee,entry:fee,exit:fee,inbound:fee}});
  if (decision.decision!=='taşıma öner' || decision.net===null || decision.net<minNet || !decision.expiry)
    throw Error('Teknik varsayım politika eşiğini karşılamıyor.');

  const approving = allowance===0n;
  const from = approving ? journal.owner : operator;
  const to = approving ? token : home;
  const data = approving
    ? encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[home,amount]})
    : encodeFunctionData({abi:routeAbi,functionName:'automate',args:[revision,quote,decision.expiry,now,amount,shares,decision.net]});
  const [nonce,pendingNonce,gas] = await Promise.all([
    f.getTransactionCount({address:from}),f.getTransactionCount({address:from,blockTag:'pending'}),
    f.estimateGas({account:from,to,data})
  ]);
  if (nonce!==pendingNonce) throw Error('İmzalayanda bekleyen işlem var. Önce makbuzu kontrol edin.');
  const purpose = approving
    ? 'Teknik operatör denemesi · Account 1 · Fuji kasasına 0,1 test USDC harcama izni'
    : 'Teknik operatör denemesi · Account 2 · Politika '+revision+' ile tahsis · 0,025 test USDC net avantaj varsayımı';
  await save({kind,network:'Fuji',purpose,assetAmount:'0,1 test USDC',
    signer:approving?'Hazine (Account 1)':'Operatör (Account 2)',
    expiresAt:Number(approving?policyExpiry:decision.expiry),
    request:{from,to,data,chainId:toHex(fujiId),nonce:toHex(nonce),value:'0x0'}});
  console.log(purpose, '| gas tahmini', String(gas), '| imzalayan', from);
}

async function save(plan: unknown) {
  await writeFile(path+'.tmp',JSON.stringify(plan,null,2));
  await rename(path+'.tmp',path);
}

prepare().catch((error: unknown)=>{
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode=1;
});
