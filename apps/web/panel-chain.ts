import {createPublicClient, createWalletClient, custom,http,parseAbi,erc20Abi,parseAbiItem,formatUnits} from 'viem';
import type {Address,EIP1193Provider,Hex} from 'viem';
import {foundry} from 'viem/chains';
export type Manifest={owner:Address;operator?:Address;token:Address;pool:Address;home:Address;remote:Address;rpc:string};
export const abi=parseAbi([
 'function startQuoted(bytes32,uint256,uint256,uint256,uint256) returns(bytes32)',
 'function invest(bytes32)','function returnFunds(bytes32,uint256)','function withdraw(bytes32)',
 'function positions(bytes32) view returns(uint8,uint256,uint256,uint256,uint256)',
 'function usedQuote(bytes32) view returns(bool)'
]);
export const poolAbi=parseAbi(['function previewDeposit(uint256) view returns(uint256)','function previewRedeem(uint256) view returns(uint256)']);
export const transition=parseAbiItem('event Transition(bytes32 indexed id,uint8 phase,uint256 amount)');
const withdrawn=parseAbiItem('event Withdrawn(bytes32 indexed id,uint256 amount)');
export const labels=['Kaynakta hazır','Gidişte','Hedefe teslim edildi','Havuzda','Dönüşte','Kasaya döndü','Cüzdana çekildi'];
export const money=(n:bigint)=>formatUnits(n,6)+' TEST';
export function network(m:Manifest,provider?:EIP1193Provider){
 const read=createPublicClient({chain:foundry,transport:http(m.rpc),pollingInterval:300});
 const wallet=createWalletClient({chain:foundry,transport:provider?custom(provider):http(m.rpc)});
 return {read,wallet};
}
export type EventRow={id:Hex;phase:number;amount:bigint;hash:Hex;block:bigint;index:number};
export async function snapshot(m:Manifest,account:Address){
 const {read}=network(m);
 const block=await read.getBlockNumber({cacheTime:0});
 const logs={address:[m.home,m.remote],fromBlock:0n,toBlock:block,strict:true} as const;
 const [wallet,allowance,events,exits]=await Promise.all([
   read.readContract({address:m.token,abi:erc20Abi,functionName:'balanceOf',args:[account],blockNumber:block}),
   read.readContract({address:m.token,abi:erc20Abi,functionName:'allowance',args:[account,m.home],blockNumber:block}),
   read.getLogs({...logs,address:[...logs.address],event:transition}),
   read.getLogs({...logs,address:m.home,event:withdrawn})]);
 const rows:EventRow[]=[...events.map(e=>({id:e.args.id,phase:e.args.phase,amount:e.args.amount,hash:e.transactionHash,block:e.blockNumber,index:e.logIndex})),
 ...exits.map(e=>({id:e.args.id,phase:6,amount:e.args.amount,hash:e.transactionHash,block:e.blockNumber,index:e.logIndex}))].sort((a,b)=>Number(a.block-b.block)||a.index-b.index);
 const positions=new Map<Hex,EventRow>();for(const r of rows)positions.set(r.id,r);
 const values=await Promise.all([...positions.values()].map(async p=>{
   if(p.phase!==3)return p;
   const [, , shares]=await read.readContract({address:m.remote,abi,functionName:'positions',args:[p.id],blockNumber:block});
   const amount=await read.readContract({address:m.pool,abi:poolAbi,functionName:'previewRedeem',args:[shares],blockNumber:block});
   return {...p,amount};
 }));
 return {wallet,allowance,rows,positions:values};
}
export function describeError(e:unknown):string{
 const message=e instanceof Error?e.message:String(e);
 if(/reject|denied|4001/i.test(message))return 'Cüzdanda imza reddedildi.';
 if(/chain|network mismatch/i.test(message))return 'Yanlış ağ. Cüzdanda Anvil (31337) ağını seçin.';
 return message.split('\n')[0];
}

