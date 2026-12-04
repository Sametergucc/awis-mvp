import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createPublicClient,createWalletClient,http,erc20Abi,erc4626Abi,zeroAddress,encodeFunctionData} from 'viem';
import {foundry} from 'viem/chains';
import type {Address, Hex} from 'viem';
import {routeAbi, readLocalManifest} from './chain-io.ts';
import type {LocalManifest} from './chain-io.ts';
import {decide} from './decision.ts';
import {readNetworkPolicy} from './network-policy.ts';
import {setTimeout as wait} from 'node:timers/promises';

export {routeAbi};
export async function tick(m: LocalManifest,{feeUnits=10000n,age=0n}={}){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(m.rpc))throw Error('Operatör yalnızca yerel fixture içindir.');
 const net={chain:foundry,transport:http(m.rpc)};
 const c=createPublicClient(net),w=createWalletClient({...net,account:m.operator});
 const block=await c.getBlock();
 const source={address:m.home,abi:routeAbi};
 const target={address:m.remote,abi:routeAbi};
 const events=<T extends 'Transition'|'Automated'|'PolicyChanged'>(address:Address,eventName:T)=>c.getContractEvents({address,abi:routeAbi,eventName,fromBlock:0n,toBlock:block.number,strict:true});
 async function submit(to:Address,data:Hex){
   await c.call({account:m.operator,to,data});
   const hash=await w.sendTransaction({to,data});
   const r=await c.waitForTransactionReceipt({hash,pollingInterval:50});
   if(r.status!=='success')throw Error('İşlem reddedildi.');
   return hash;
 }
 const history=await events(m.remote,'Transition');
 for(const e of history.filter(e=>e.args.phase===3)){
   if(!await c.readContract({...target,functionName:'confirmationSent',args:[e.args.id]}))await submit(m.remote,encodeFunctionData({abi:routeAbi,functionName:'confirmInvestment',args:[e.args.id]}));
 }
 const auto=await events(m.home,'Automated');
 for(const e of auto){
   const [phase,assets,,expected]=await c.readContract({...target,functionName:'positions',args:[e.args.id]});
   if(phase===2 && expected===assets)await submit(m.remote,encodeFunctionData({abi:routeAbi,functionName:'invest',args:[e.args.id]}));
 }
 const [operator,limit,minNet,expiry,reserve]=await c.readContract({...source,functionName:'policy'});
 const revision=await c.readContract({...source,functionName:'revision'});
 const result=(reason:string,hash:Hex|null=null)=>({reason,hash,revision:String(revision),history:auto.map(e=>({id:e.args.id,revision:String(e.args.revision),hash:e.transactionHash}))});
 if(operator===zeroAddress)return result('Otomasyon kapalı.');
 const now=BigInt(Math.max(Math.floor(Date.now()/1000),Number(block.timestamp)));
 if(operator.toLowerCase()!==m.operator.toLowerCase()||expiry<=now)return result('Politika etkin değil.');
 const change=(await events(m.home,'PolicyChanged')).at(-1);
 if(!change)return result('Politika olayı bekleniyor.');
 const observed=(await c.getBlock({blockNumber:change.blockNumber})).timestamp-age;
 const amount=100000000n;
 if(await c.readContract({...source,functionName:'outstanding'})+amount>limit)return result('Açık ve yoldaki anapara ile toplam limit aşılır.');
 if(now-observed>300n)return result('Teklif verisi eski.');
 if(auto.some(e=>e.args.revision===revision))return result('Bu politika sürümünün örnek teklifi zaten yürütüldü.');
 const shares=await c.readContract({address:m.pool,abi:erc4626Abi,functionName:'previewDeposit',args:[amount]});
 const fee={units:feeUnits,asset:'TEST',numerator:1n,denominator:1n,source:'Yerel maliyet fixture',observed};
 const q=decide({sourceChain:31337,targetChain:31337,vault:m.home,token:m.token,pool:m.pool,
 amount,minShares:shares-shares/100n,now:observed,due:observed+30n*86400n,expires:observed+300n,observed,maxAge:300n,
 rateSource:'Yerel politika '+revision,sourceBps:0n,targetBps:800n,outboundSeconds:30n,inboundSeconds:30n,idleSeconds:0n,
 fees:{outbound:fee,entry:fee,exit:fee,inbound:fee}});
 if(q.decision!=='taşıma öner'||q.net<minNet)return result('Masraflardan sonra net avantaj politika eşiğini karşılamıyor.');
 if(now>=q.expiry)return result('Teklif süresi doldu.');
 const balance=await c.readContract({address:m.token,abi:erc20Abi,functionName:'balanceOf',args:[m.owner]});
 const allowance=await c.readContract({address:m.token,abi:erc20Abi,functionName:'allowance',args:[m.owner,m.home]});
 if(balance<reserve+amount||allowance<amount)return result('Rezerv veya harcama izni yetersiz.');
 const hash=await submit(m.home,encodeFunctionData({abi:routeAbi,functionName:'automate',args:[revision,q.id,q.expiry,observed,amount,shares-shares/100n,q.net]}));
 return result('Politika kurallarıyla gönderildi.',hash);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.includes('--testnet')){
   const net=JSON.parse(readFileSync('apps/web/public/testnet-deployments.json','utf8'));
   const status=await readNetworkPolicy(net[43113].address,net[779672].address,BigInt(net[43113].fromBlock));
   console.log(JSON.stringify(status,(_,v)=>typeof v==='bigint'?String(v):v,2));
 }else if(process.argv.includes('--once')){
   const m=readLocalManifest();
   console.log(JSON.stringify(await tick(m)));
 }else
 for(;;){
   try{
     const m=readLocalManifest();
     const status=await tick(m,{feeUnits:BigInt(process.env.FIXTURE_FEE_UNITS||10000),age:BigInt(process.env.FIXTURE_DATA_AGE||0)});
     writeFileSync('apps/web/public/operator-status.json',JSON.stringify({...status,home:m.home,rpc:m.rpc,updated:Date.now()}));
   }catch(e){console.error(e instanceof Error ? e.message : String(e));}
   await wait(2000);
 }
}

