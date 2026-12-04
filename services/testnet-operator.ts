import { setTimeout as wait } from 'node:timers/promises';
import { createPublicClient, http, erc20Abi, encodeFunctionData, isAddress, isAddressEqual } from 'viem';
import type { Address } from 'viem';
import deployments from '../apps/web/public/testnet-deployments.json' with {type:'json'};
import { routeAbi } from './chain-io.ts';
import { routeOperator } from './route-operator.ts';
import type { OperatorRoute } from './route-operator.ts';
import { loadOperatorSigner } from './operator-submission.ts';

const route: OperatorRoute = {
  sourceChain:43113,targetChain:779672,
  home:deployments[43113].address as Address,remote:deployments[779672].address as Address,
  pool:'0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374',
  token:'0x5425890298aed601595a70AB815c96711a31Bc65',
  wrapped:'0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99',
  sourceWarp:'0x7fc93d85c6d62c5b2ac0b519c87010ea5294012d1e407030d6acd0021cac10d5',
  targetWarp:'0x9f3be606497285d0ffbb5ac9ba24aa60346a9b1812479ed66cb329f394a4b1c7'
};
const source = createPublicClient({transport:http(process.env.FUJI_RPC_URL||'https://api.avax-test.network/ext/bc/C/rpc',{retryCount:0,timeout:12000})});
const target = createPublicClient({transport:http(process.env.DISPATCH_RPC_URL||'https://subnets.avax.network/dispatch/testnet/rpc',{retryCount:0,timeout:12000})});
const flags=new Set(process.argv.slice(2));
const fixture=flags.has('--fixture');
const execute=flags.has('--execute');
const inspect=flags.has('--inspect-fixture');
const revision=process.argv.find(v=>v.startsWith('--revision='))?.slice(11);
const publicOperator=process.argv.find(v=>v.startsWith('--operator='))?.slice(11);
const age=process.argv.find(v=>v.startsWith('--age-seconds='))?.slice(14);
const fee=process.argv.find(v=>v.startsWith('--fee-units='))?.slice(12);
const dir='.phase12';

async function run() {
  if (fixture && !/^[1-9]\d*$/.test(revision??'')) throw Error('Teknik mod için zincirdeki --revision=<sürüm> gerekli.');
  if (execute && (!fixture || flags.has('--review'))) throw Error('Yürütme için teknik mod ve açık politika sürümü gerekli.');
  if (inspect && (!fixture || execute || flags.has('--review'))) throw Error('Teknik inceleme --fixture ile ve yürütme kapalıyken kullanılabilir.');
  if ([age,fee].some(value=>value!==undefined && (!inspect || !/^\d+$/.test(value))))
    throw Error('Teknik yaş ve ücret girdileri salt okunur incelemede negatif olmayan tamsayı olmalı.');
  if (publicOperator && !isAddress(publicOperator)) throw Error('Operatörün açık adresi geçersiz.');
  const account=execute||inspect?await loadOperatorSigner():undefined;
  const tick=routeOperator({source,target,route,account,dir,
    mode:fixture?{kind:'fixture',revision:BigInt(revision!),inspectOnly:inspect,age:BigInt(age??0),feeUnits:BigInt(fee??0)}:{kind:'economic'}});

  if (flags.has('--review')) {
    const state=await tick();
    const operator=isAddress(publicOperator??'') ? publicOperator as Address : state.operator;
    if (BigInt(operator)===0n || isAddressEqual(operator,state.owner)) throw Error('Ayrı bir operatörün açık adresini --operator= ile verin.');
    const nextExpiry=BigInt(Math.floor(Date.now()/1000))+3600n;
    const limit=100000n, minNet=10000n, reserve=19900000n;
    const allowance=BigInt(state.allowance);
    const signingRequests:{purpose:string;from:Address;to:Address;data:string;value:string}[]=[];
    if (!isAddressEqual(operator,state.operator)||BigInt(state.policyExpiry)<=nextExpiry-3600n||
        BigInt(state.limit)!==limit||BigInt(state.minNet)!==minNet||BigInt(state.reserve)!==reserve)
      signingRequests.push({purpose:'Hazine teknik test politikası · 0,1 USDC limit · 0,01 USDC asgari net · 19,9 USDC rezerv · 1 saat',
        from:state.owner,to:route.home,value:'0',data:encodeFunctionData({abi:routeAbi,functionName:'setPolicy',args:[{operator,limit,minNet,reserve,expiry:nextExpiry}]})});
    if (allowance!==limit) signingRequests.push({purpose:'Fiilî tahsis öncesi 0,1 test USDC harcama izni',
      from:state.owner,to:route.token,value:'0',data:encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[route.home,limit]})});
    const [avax,dis]=await Promise.all([source.getBalance({address:operator}),target.getBalance({address:operator})]);
    console.log(JSON.stringify({status:state,network:'Fuji',chainId:route.sourceChain,proposedOperator:operator,
      operatorGasWei:{testAvax:String(avax),dis:String(dis)},
      proposedPolicyExpiry:new Date(Number(nextExpiry)*1000).toISOString(),signingRequests},null,2));
    return;
  }

  let last='';
  do {
    try {
      const result=JSON.stringify(await tick());
      if (result!==last) console.log(result);
      last=result;
    } catch (error) {
      // Transport errors can contain private RPC URLs or raw signed transactions.
      const summary=error instanceof Error && error.name==='Error'?error.message:'Test ağı RPC işlemi tamamlanamadı. Aynı işlem sonraki turda yeniden kontrol edilecek.';
      if (summary!==last) console.error(summary);
      last=summary;
      if (flags.has('--once') || inspect) process.exitCode=1;
    }
    if (flags.has('--once') || inspect) return;
    await wait(15000);
  } while (true);
}

run().catch(error=>{
  console.error(error instanceof Error&&error.name==='Error'?error.message:'Operatör başlatılamadı.');
  process.exitCode=1;
});
