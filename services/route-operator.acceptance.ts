import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { createPublicClient,createTestClient,createWalletClient,http,erc20Abi,encodeFunctionData,toHex,parseEther } from 'viem';
import type { Address,Hex } from 'viem';
import { foundry } from 'viem/chains';
import { generatePrivateKey,privateKeyToAccount } from 'viem/accounts';
import { encryptKeystoreJson } from 'ethers';
import { readLocalManifest,routeAbi } from './chain-io.ts';
import { loadOperatorSigner } from './operator-submission.ts';
import { routeOperator } from './route-operator.ts';

const m=readLocalManifest();
const net={chain:foundry,transport:http(m.rpc)};
const client=createPublicClient(net);
const route={sourceChain:31337,targetChain:31337,home:m.home,remote:m.remote,token:m.token,wrapped:m.token,pool:m.pool,
  sourceWarp:toHex(1,{size:32}),targetWarp:toHex(2,{size:32})};
const context={source:client,target:client,route};
const unit=1000000n, amount=100000n;
const position=(address:Address,id:Hex)=>client.readContract({address,abi:routeAbi,functionName:'positions',args:[id]});

if (process.argv.includes('--tick')) {
  const account=await loadOperatorSigner();
  const mode={kind:'fixture' as const,revision:BigInt(process.env.AWIS_TEST_REVISION!),
    age:BigInt(process.env.AWIS_TEST_AGE??0),feeUnits:BigInt(process.env.AWIS_TEST_FEE??0),
    inspectOnly:process.env.AWIS_TEST_INSPECT==='1'};
  console.log(JSON.stringify(await routeOperator({...context,account,mode,dir:process.env.AWIS_TEST_JOURNAL!})()));
} else {
  const write=createWalletClient({...net,account:m.owner});
  const anvil=createTestClient({...net,mode:'anvil'});
  const staleTarget={...client,async getBlock(){
    const block=await client.getBlock();
    return {...block,timestamp:block.timestamp-600n};
  }} as typeof client;
  const privateKey=generatePrivateKey();
  const account=privateKeyToAccount(privateKey);
  const vault={address:m.home,abi:routeAbi};
  const automated=()=>client.getContractEvents({...vault,eventName:'Automated',fromBlock:0n,strict:true});
  const ownerBalance=()=>client.readContract({address:m.token,abi:erc20Abi,functionName:'balanceOf',args:[m.owner]});
  const outstanding=()=>client.readContract({...vault,functionName:'outstanding'});
  async function evidence(hash:Hex){
    const r=await client.getTransactionReceipt({hash});
    assert.equal(r.status,'success');
    return {hash,block:String(r.blockNumber),from:r.from,gasWei:String(r.gasUsed*r.effectiveGasPrice)};
  }
  const receipts:Record<string,Awaited<ReturnType<typeof evidence>>>={};
  async function send(label:string,to:Address,data?:Hex,value?:bigint){
    const hash=await write.sendTransaction({to,data,value});
    await client.waitForTransactionReceipt({hash,pollingInterval:50});
    receipts[label]=await evidence(hash);
  }
  async function until(check:()=>Promise<boolean>){
    for(let i=0;i<80;i++){if(await check())return;await wait(250);}
    throw Error('Yerel teslimat zaman aşımı.');
  }
  const secretDir=await mkdtemp(join(tmpdir(),'awis-operator-secret-'));
  const keyFile=join(secretDir,'wallet.json'), passwordFile=join(secretDir,'password');
  await mkdir('.phase12',{recursive:true});
  const dir=await mkdtemp(join('.phase12','acceptance-'));
  const password=generatePrivateKey();
  const pauseFile=process.env.PANEL_DELIVERY_PAUSE_FILE;
  let deliveryPaused=false;
  try {
    await writeFile(keyFile,await encryptKeystoreJson({address:account.address,privateKey},password),{mode:0o600});
    await writeFile(passwordFile,password,{mode:0o600});
    async function tick(revision:bigint,age=0n,fee=0n,inspectOnly=false){
      const {stdout}=await promisify(execFile)(process.execPath,['--experimental-strip-types','services/route-operator.acceptance.ts','--tick'],
        {env:{...process.env,AWIS_KEYSTORE_FILE:keyFile,AWIS_KEYSTORE_PASSWORD_FILE:passwordFile,
          AWIS_TEST_JOURNAL:dir,AWIS_TEST_REVISION:String(revision),AWIS_TEST_AGE:String(age),AWIS_TEST_FEE:String(fee),
          AWIS_TEST_INSPECT:inspectOnly?'1':'0'}});
      return JSON.parse(stdout) as {reason:string;allocationHash?:Hex;position?:Hex;quote:Hex;investmentHash?:Hex;sourcePhase?:number;phase?:number};
    }
    const startingBalance=await ownerBalance();
    const denied:Record<string,unknown>={};
    async function deny(label:string,expected:RegExp,revision:bigint,age=0n,fee=0n){
      async function state(){
        const block=await client.getBlockNumber({cacheTime:0});
        return {block:String(block),nonce:await client.getTransactionCount({address:account.address,blockTag:'pending'}),
          allocations:(await automated()).length,open:String(await outstanding())};
      }
      const before=await state();
      const result=await tick(revision,age,fee);
      assert.match(result.reason,expected);
      assert.equal(result.allocationHash,undefined);
      const after=await state();
      assert.deepEqual({nonce:after.nonce,allocations:after.allocations,open:after.open},
        {nonce:before.nonce,allocations:before.allocations,open:before.open});
      denied[label]={reason:result.reason,before,after};
    }
    await send('operatorGas',account.address,undefined,parseEther('1'));
    const approve=(n:bigint)=>send('approve',m.token,encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[m.home,n]}));
    await approve(amount);
    await send('manual',m.home,encodeFunctionData({abi:routeAbi,functionName:'start',args:[amount,0n,amount]}));
    const [command]=await client.getContractEvents({...vault,eventName:'Command',fromBlock:0n,strict:true});
    const id=command.args.id;
    await until(async()=>{const p=await position(m.remote,id);return p[0]===2&&p[3]===amount;});
    await send('manualInvest',m.remote,encodeFunctionData({abi:routeAbi,functionName:'invest',args:[id]}));
    await send('confirm',m.remote,encodeFunctionData({abi:routeAbi,functionName:'confirmInvestment',args:[id]}));
    await until(async()=>(await client.readContract({...vault,functionName:'confirmedPool'})).toLowerCase()===m.pool.toLowerCase());
    await approve(amount);
    async function setPolicy(limit:bigint){
      const {timestamp}=await client.getBlock();
      await send('policy',m.home,encodeFunctionData({abi:routeAbi,functionName:'setPolicy',
        args:[{operator:account.address,limit,minNet:10000n,expiry:timestamp+3600n,reserve:200n*unit}]}));
    }
    await setPolicy(amount);
    await deny('limit',/limit/,1n); // Existing manual principal counts.
    await setPolicy(2n*amount);
    const staleHead=await routeOperator({...context,target:staleTarget,account,dir,mode:{kind:'fixture',revision:2n}})();
    assert.match(staleHead.reason,/son bloğu eski/);
    assert.equal(await client.getTransactionCount({address:account.address,blockTag:'pending'}),0);
    assert.equal((await automated()).length,0);
    const inspected=await tick(2n,0n,0n,true);
    assert.match(inspected.reason,/uygun.*yayınlanmadı/);
    assert.equal(inspected.allocationHash,undefined);
    assert.equal(await client.getTransactionCount({address:account.address,blockTag:'pending'}),0);
    assert.equal((await automated()).length,0);
    await assert.rejects(readFile(join(dir,inspected.quote+'.json'),'utf8'),{code:'ENOENT'});
    assert.match((await tick(2n,301n,0n,true)).reason,/eski/);
    assert.match((await tick(2n,0n,amount,true)).reason,/net avantaj/);
    await deny('stale',/eski/,2n,301n);
    await deny('highFee',/net avantaj/,2n,0n,amount);
    const economic=await routeOperator({...context,dir,mode:{kind:'economic'}})();
    assert.match(economic.reason,/veri yetersiz/);
    assert.equal((await automated()).length,0);

    if(pauseFile){
      await writeFile(pauseFile,'', {flag:'wx'});
      deliveryPaused=true;
    }
    await anvil.setAutomine(false);
    let first;
    try {
      first=await tick(2n);
      assert.ok(first.allocationHash);
      assert.match(first.reason,/broadcast/);
      const restarted=await tick(2n);
      assert.equal(restarted.allocationHash,first.allocationHash);
      assert.match(restarted.reason,/pending/);
      assert.equal((await automated()).length,0);
      const saved=await readFile(join(dir,first.quote+'.json'),'utf8');
      assert.ok(!saved.includes(privateKey));
      await anvil.mine({blocks:1});
    } finally {await anvil.setAutomine(true);}
    const [event]=await automated();
    assert.equal(event.transactionHash,first.allocationHash);
    const restored=await tick(2n);
    assert.equal(restored.position,event.args.id);
    assert.equal(restored.sourcePhase,1);
    assert.equal(await outstanding(),2n*amount);
    if(deliveryPaused && pauseFile){
      assert.equal(restored.phase,0);
      assert.match(restored.reason,/teslimatı bekleniyor/);
      assert.equal(restored.allocationHash,first.allocationHash);
      assert.equal(restored.quote,first.quote);
      assert.equal(restored.investmentHash,undefined);
      const staleResume=await routeOperator({...context,target:staleTarget,account,dir,mode:{kind:'fixture',revision:2n}})();
      assert.match(staleResume.reason,/teslimatı bekleniyor/);
      assert.ok('position' in staleResume && 'allocationHash' in staleResume);
      assert.equal(staleResume.position,restored.position);
      assert.equal(staleResume.allocationHash,restored.allocationHash);
      assert.equal((await automated()).length,1);
      await rm(pauseFile);
      deliveryPaused=false;
    }
    await until(async()=>{await tick(2n);return (await position(m.remote,event.args.id))[0]===3;});
    const investments=(await client.getContractEvents({address:m.remote,abi:routeAbi,eventName:'Transition',
      args:{id:event.args.id},fromBlock:0n,strict:true})).filter(log=>log.args.phase===3);
    assert.equal(investments.length,1);
    assert.equal(investments[0].args.amount,amount);
    const investment=await evidence(investments[0].transactionHash);
    const allocation=await evidence(first.allocationHash);
    assert.equal(investment.from.toLowerCase(),account.address.toLowerCase());
    assert.equal(allocation.from.toLowerCase(),account.address.toLowerCase());
    assert.equal((await automated()).length,1);
    const used=await routeOperator({...context,account,mode:{kind:'fixture',revision:2n},dir:join(dir,'missing')})();
    assert.match(used.reason,/zincirde kullanılmış/);
    await send('revoke',m.home,encodeFunctionData({abi:routeAbi,functionName:'revokePolicy'}));
    await deny('revoked',/politika/,3n);
    const afterRevocation=await tick(2n);
    assert.match(afterRevocation.reason,/geri çağırabilir/);
    assert.equal(afterRevocation.position,event.args.id);
    for (const [label,positionId,openAfterReturn] of [['manual',id,amount],['operator',event.args.id,0n]] as const) {
      await send(label+'Return',m.remote,encodeFunctionData({abi:routeAbi,functionName:'returnFunds',args:[positionId,amount]}));
      await until(async()=>(await position(m.home,positionId))[0]===5);
      assert.equal((await position(m.home,positionId))[1],amount);
      assert.equal(await outstanding(),openAfterReturn);
      await send(label+'Withdrawal',m.home,encodeFunctionData({abi:routeAbi,functionName:'withdraw',args:[positionId]}));
    }
    assert.match((await tick(2n)).reason,/çekimi tamamlandı/);
    assert.equal(await outstanding(),0n);
    assert.equal(await ownerBalance(),startingBalance);
    assert.equal(startingBalance,1000n*unit);
    assert.equal((await automated()).length,1);
    console.log(JSON.stringify({chainId:foundry.id,owner:m.owner,operator:account.address,quote:first.quote,
      position:event.args.id,policyRevision:String(event.args.revision),allocation,investment,
      restart:{hash:restored.allocationHash,sourcePhase:restored.sourcePhase,targetPhase:restored.phase,deliveryPaused:!!pauseFile},
      startingBalance:String(startingBalance),endingBalance:String(await ownerBalance()),open:String(await outstanding()),
      allocations:(await automated()).length,denied,receipts,result:'Yerel kabul geçti.'},null,2));
  } finally {
    if(deliveryPaused && pauseFile) await rm(pauseFile,{force:true});
    await rm(keyFile,{force:true});
    await rm(passwordFile,{force:true});
    await rmdir(secretDir);
  }
}
