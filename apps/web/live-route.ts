import {createPublicClient,http,parseAbi,parseAbiItem,erc20Abi,erc4626Abi,zeroAddress,encodeFunctionData,keccak256,stringToHex} from 'viem';
import type {Address,Hex} from 'viem';
import {abi,transition,labels} from './panel-chain';
import deployments from './public/testnet-deployments.json';
export const fuji={id:43113,name:'Fuji',rpc:'https://api.avax-test.network/ext/bc/C/rpc',gas:'AVAX',explorer:'https://testnet.snowtrace.io',addr:deployments[43113].address as Address,from:BigInt(deployments[43113].fromBlock)};
export const dispatch={id:779672,name:'Dispatch',rpc:'https://subnets.avax.network/dispatch/testnet/rpc',gas:'DIS',explorer:'https://subnets-test.avax.network/dispatch',addr:deployments[779672].address as Address,from:BigInt(deployments[779672].fromBlock)};
export const pool='0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374',token='0x5425890298aed601595a70AB815c96711a31Bc65',wrapped='0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99',owner='0xe5a5fD12e3f9360838A5FD36372499db5999C041';
export const amount=100000n;
export const client=(n:typeof fuji)=>createPublicClient({transport:http(n.rpc,{timeout:10000,retryCount:1})});
const peerAbi=parseAbi(['function peer() view returns(address)','function bind(address)']);
const withdrawal=parseAbiItem('event Withdrawn(bytes32 indexed id,uint256 amount)');
type Row={id:Hex;phase:number;amount:bigint;hash:Hex;url:string;network:string};
export function tracker(){
 const cursors=[fuji.from,dispatch.from];const rows:Row[]=[];
 return async()=>{
 const [f,d]=[client(fuji),client(dispatch)];
 const [fp,dp,balance,allowance,asset,shares,liquidity]=await Promise.all([
 f.readContract({address:fuji.addr,abi:peerAbi,functionName:'peer'}),
 d.readContract({address:dispatch.addr,abi:peerAbi,functionName:'peer'}),
 f.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[owner]}),
 f.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[owner,fuji.addr]}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'asset'}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'previewDeposit',args:[amount]}),
 d.readContract({address:pool,abi:erc4626Abi,functionName:'maxWithdraw',args:[dispatch.addr]})]);
 if(asset.toLowerCase()!==wrapped||fp.toLowerCase()!==dispatch.addr||!(dp===zeroAddress||dp.toLowerCase()===fuji.addr))throw Error('Sözleşme rotası dağıtım kaydıyla uyuşmuyor.');
 const head=await f.getBlockNumber();
 const issued=await f.readContract({address:fuji.addr,abi:parseAbi(['function nonce() view returns(uint256)']),functionName:'nonce',blockNumber:head});
 for(const [i,n] of [fuji,dispatch].entries()){
 const c=i?d:f;const end=i?await d.getBlockNumber():head;
 // The remote only accepts this source. No position could exist before its first issuance.
 if(issued===0n){if(!i)cursors[i]=head+1n;continue;}
 while(cursors[i]<=end){
 const to=cursors[i]+99n<end?cursors[i]+99n:end;
 const filter={address:n.addr,fromBlock:cursors[i],toBlock:to,strict:true} as const;
 const changes=await c.getLogs({...filter,event:transition});
 const exits=i?[]:await c.getLogs({...filter,event:withdrawal});
 for(const l of [...changes,...exits])rows.push({id:l.args.id,amount:l.args.amount,phase:'phase' in l.args?l.args.phase:6,hash:l.transactionHash,url:n.explorer+'/tx/'+l.transactionHash,network:n.name});
 cursors[i]=to+1n;
 }}
 const positions=new Map<Hex,Row>();for(const r of rows)if(!positions.has(r.id)||positions.get(r.id)!.phase<r.phase)positions.set(r.id,r);
 return {bound:dp!==zeroAddress,balance,allowance,shares,liquidity,rows:[...rows],positions:[...positions.values()]};
 };
}
export type Snapshot=Awaited<ReturnType<ReturnType<typeof tracker>>>;
export type Step={name:string;n:typeof fuji;to:Address;data:Hex;minimum:string;units:bigint;expiry:number};
export function prepare(s:Snapshot,reserve:bigint,pos?:Row):Step{
 const expiry=Math.floor(Date.now()/1000)+300;
 const step=(name:string,n:typeof fuji,to:Address,data:Hex,minimum:string,units:bigint):Step=>({name,n,to,data,minimum,units,expiry});
 if(!s.bound)return step('Hedef kasayı Fuji kasasına bağla',dispatch,dispatch.addr,encodeFunctionData({abi:peerAbi,functionName:'bind',args:[fuji.addr]}),'Uygulanmaz',0n);
 if(pos){
  if(pos.phase===2)return step('Havuza yatır',dispatch,dispatch.addr,encodeFunctionData({abi,functionName:'invest',args:[pos.id]}),'Kaynak komutundaki asgari pay',pos.amount);
  if(pos.phase===3)return step('Payları bozdur ve geri gönder',dispatch,dispatch.addr,encodeFunctionData({abi,functionName:'returnFunds',args:[pos.id,amount]}),'0,1 test USDC',amount);
  if(pos.phase===5)return step('Hazine cüzdanına çek',fuji,fuji.addr,encodeFunctionData({abi,functionName:'withdraw',args:[pos.id]}),'Teslim alınan bakiye',pos.amount);
  throw Error(labels[pos.phase]+'. Teslimat beklenirken yeniden gönderim yapılmaz.');
 }
 if(s.positions.length)throw Error('Bu teknik koşum için pozisyon zaten açılmış.');
 if(s.balance<amount+reserve)throw Error('Tutar ve rezerv cüzdan bakiyesini aşıyor.');
 if(s.allowance<amount)return step('Harcama izni ver',fuji,token,encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[fuji.addr,amount]}),'Uygulanmaz',amount);
 if(s.shares<amount)throw Error('Teknik testin 100000 pay alt birimi sınırı sağlanmıyor.');
 const id=keccak256(stringToHex('AWIS:phase8:'+fuji.addr+':'+dispatch.addr));
 return step('Teknik transferi başlat',fuji,fuji.addr,encodeFunctionData({abi,functionName:'startQuoted',args:[id,BigInt(expiry),amount,reserve,amount]}),'100000 pay alt birimi',amount);
}

