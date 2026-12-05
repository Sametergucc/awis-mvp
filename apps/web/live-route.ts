import {createPublicClient,fallback,http,parseAbi,parseAbiItem,erc20Abi,erc4626Abi,zeroAddress,encodeFunctionData,keccak256,stringToHex,formatUnits,parseUnits} from 'viem';
import type {Address,Hex} from 'viem';
import {abi,transition,labels} from './panel-chain';
import deployments from './public/testnet-deployments.json';
import { isRecentRouteBlock } from '../../services/economic-route';
export const fuji={id:43113,name:'Fuji',rpc:'https://api.avax-test.network/ext/bc/C/rpc',gas:'AVAX',explorer:'https://testnet.snowtrace.io',addr:deployments[43113].address as Address,from:BigInt(deployments[43113].fromBlock)};
export const dispatch={id:779672,name:'Dispatch',rpc:'https://subnets.avax.network/dispatch/testnet/rpc',gas:'DIS',explorer:'https://subnets-test.avax.network/dispatch',addr:deployments[779672].address as Address,from:BigInt(deployments[779672].fromBlock)};
export const pool='0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374',token='0x5425890298aed601595a70AB815c96711a31Bc65',wrapped='0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99',owner='0xe5a5fD12e3f9360838A5FD36372499db5999C041';
export const amount=100000n;
const publicFuji='https://avalanche-fuji-c-chain-rpc.publicnode.com';
const transport=(url:string)=>http(url,{timeout:6500,retryCount:0});
export const client=(n:typeof fuji)=>createPublicClient({transport:n.id===fuji.id
 ? fallback([transport(publicFuji),transport(n.rpc)],{retryCount:0})
 : typeof window!=='undefined'&&!['localhost','127.0.0.1'].includes(window.location.hostname)
  ? http(new URL('/api/dispatch-rpc',window.location.origin).href,{timeout:6500,retryCount:0,batch:true})
  : transport(n.rpc)});
const peerAbi=parseAbi(['function peer() view returns(address)','function bind(address)']);
const withdrawal=parseAbiItem('event Withdrawn(bytes32 indexed id,uint256 amount)');
type Row={id:Hex;phase:number;amount:bigint;hash:Hex;url:string;network:string};
type Position=Row & { estimatedReturn?: bigint };
export function tracker(){
 const cursors=[fuji.from,dispatch.from];const rows:Row[]=[];
 const [f,d]=[client(fuji),client(dispatch)];
 const fujiHistory=createPublicClient({transport:transport(publicFuji)});
 async function updateHistory(i:number,n:typeof fuji,end:bigint){
  const c=i?d:f;
  const events=i?[transition]:[transition,withdrawal];
  for(let page=0;page<5&&cursors[i]<=end;page++){
   const fromBlock=cursors[i];
   const toBlock=fromBlock+99n<end?fromBlock+99n:end;
   const read=(rpc:typeof f,to:bigint)=>rpc.getLogs({address:n.addr,fromBlock,toBlock:to,events,strict:true});
   let result;
   if(i) result={logs:await read(c,toBlock),end:toBlock};
   else {
    const wideEnd=fromBlock+49999n<end?fromBlock+49999n:end;
    result=await read(fujiHistory,wideEnd).then(logs=>({logs,end:wideEnd}))
     .catch(async()=>({logs:await read(c,toBlock),end:toBlock}));
   }
   for(const l of result.logs) rows.push({id:l.args.id,amount:l.args.amount,
    phase:l.eventName==='Withdrawn'?6:l.args.phase,hash:l.transactionHash,
    url:n.explorer+'/tx/'+l.transactionHash,network:n.name});
   cursors[i]=result.end+1n;
  }
 }
 return async()=>{
 const [source,target]=await Promise.all([
 Promise.all([f.getBlock(),f.getChainId(),
 f.readContract({address:fuji.addr,abi:peerAbi,functionName:'peer'}),
 f.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[owner]}),
 f.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[owner,fuji.addr]})]),
 Promise.all([d.getBlock(),d.getChainId(),
 d.readContract({address:dispatch.addr,abi:peerAbi,functionName:'peer'}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'asset'}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'previewDeposit',args:[amount]}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'maxWithdraw',args:[dispatch.addr]})]).catch(()=>null)]);
 const [head,fc,fp,balance,allowance]=source;
 if(fc!==fuji.id||fp.toLowerCase()!==dispatch.addr)throw Error('Fuji kasa kaydı uyuşmuyor.');
 const validTarget=target&&target[1]===dispatch.id&&target[3].toLowerCase()===wrapped&&
  (target[2]===zeroAddress||target[2].toLowerCase()===fuji.addr)?target:null;
 const targetHead=validTarget?.[0];
 await Promise.allSettled([updateHistory(0,fuji,head.number),targetHead&&updateHistory(1,dispatch,targetHead.number)]);
 const now=BigInt(Math.floor(Date.now()/1000));
 const positions=new Map<Hex,Row>();for(const r of rows)if(!positions.has(r.id)||positions.get(r.id)!.phase<r.phase)positions.set(r.id,r);
 const sourceHistoryComplete=cursors[0]>head.number;
 const targetFresh=!!targetHead&&isRecentRouteBlock(targetHead.timestamp,now);
 const activePositions=await Promise.all([...positions.values()].map(async (position):Promise<Position>=>{
  if(position.phase!==3||!targetHead||!targetFresh)return position;
  try {
   const blockNumber=targetHead.number;
   const [phase,,shares]=await d.readContract({address:dispatch.addr,abi,functionName:'positions',args:[position.id],blockNumber});
   if(phase!==3||shares===0n)return position;
   const estimatedReturn=await d.readContract({address:pool,abi:erc4626Abi,functionName:'previewRedeem',args:[shares],blockNumber});
   return {...position,estimatedReturn};
  } catch {
   return position;
  }
 }));
 return {bound:validTarget!==null&&validTarget[2]!==zeroAddress,balance,allowance,shares:validTarget?.[4],
  liquidity:validTarget?.[5],rows:[...rows],positions:activePositions,
  sourceHistoryComplete,historyComplete:sourceHistoryComplete&&!!targetHead&&cursors[1]>targetHead.number,
  sourceFresh:isRecentRouteBlock(head.timestamp,now),targetFresh,
  sourceBlock:head.number,targetBlock:targetHead?.number,targetBlockTime:targetHead?.timestamp};
 };
}
export type Snapshot=Awaited<ReturnType<ReturnType<typeof tracker>>>;
export type Step={name:string;n:typeof fuji;to:Address;data:Hex;minimum:string;units:bigint;expiry:number;requiresTarget?:boolean;exit?:{estimatedReturn?:bigint}};
export function prepare(s:Snapshot,reserve:bigint,pos?:Position,returnMinimum=''):Step{
 const expiry=Math.floor(Date.now()/1000)+300;
 const step=(name:string,n:typeof fuji,to:Address,data:Hex,minimum:string,units:bigint):Step=>({name,n,to,data,minimum,units,expiry});
 if(pos){
  if(pos.phase===2)return step('Havuza yatır',dispatch,dispatch.addr,encodeFunctionData({abi,functionName:'invest',args:[pos.id]}),'Kaynak komutundaki asgari pay',pos.amount);
  if(pos.phase===3){
   const input=returnMinimum.trim().replace(',','.');
   if(!/^\d{1,12}(\.\d{1,6})?$/.test(input))throw Error('Asgari dönüş için en fazla altı ondalık basamakla pozitif bir tutar girin.');
   const minimum=parseUnits(input,6);
   if(minimum===0n)throw Error('Asgari dönüş tutarı sıfırdan büyük olmalı.');
   if(pos.estimatedReturn!==undefined&&minimum>pos.estimatedReturn)throw Error('Asgari dönüş tutarı güncel bozdurma tahminini aşıyor.');
   const data=encodeFunctionData({abi,functionName:'returnFunds',args:[pos.id,minimum]});
   return {...step('Payları bozdur ve geri gönder',dispatch,dispatch.addr,data,formatUnits(minimum,6).replace('.',',')+' test USDC',pos.amount),exit:{estimatedReturn:pos.estimatedReturn}};
  }
  if(pos.phase===5)return step('Hazine cüzdanına çek',fuji,fuji.addr,encodeFunctionData({abi,functionName:'withdraw',args:[pos.id]}),'Teslim alınan bakiye',pos.amount);
  throw Error(labels[pos.phase]+'. Teslimat beklenirken yeniden gönderim yapılmaz.');
 }
 if(!s.bound)return step('Hedef kasayı Fuji kasasına bağla',dispatch,dispatch.addr,encodeFunctionData({abi:peerAbi,functionName:'bind',args:[fuji.addr]}),'Uygulanmaz',0n);
 if(s.positions.length)throw Error('Bu teknik koşum için pozisyon zaten açılmış.');
 if(s.balance<amount+reserve)throw Error('Tutar ve rezerv cüzdan bakiyesini aşıyor.');
 if(s.allowance<amount)return {...step('Harcama izni ver',fuji,token,encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[fuji.addr,amount]}),'Uygulanmaz',amount),requiresTarget:true};
 if(s.shares===undefined||s.shares<amount)throw Error('Teknik testin 100000 pay alt birimi sınırı sağlanmıyor.');
 const id=keccak256(stringToHex('AWIS:phase8:'+fuji.addr+':'+dispatch.addr));
 return {...step('Teknik transferi başlat',fuji,fuji.addr,encodeFunctionData({abi,functionName:'startQuoted',args:[id,BigInt(expiry),amount,reserve,amount]}),'100000 pay alt birimi',amount),requiresTarget:true};
}

