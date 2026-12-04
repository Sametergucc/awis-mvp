import {useState} from 'react';
import {createPublicClient,http,isAddress} from 'viem';
import {labels,transition} from './panel-chain';

const networks=[
 {id:43113,name:'Fuji',rpc:'https://api.avax-test.network/ext/bc/C/rpc',explorer:'https://testnet.snowtrace.io/tx/'},
 {id:779672,name:'Dispatch',rpc:'https://subnets.avax.network/dispatch/testnet/rpc',explorer:'https://subnets-test.avax.network/dispatch/tx/'}
];
type Deployment={address:string;fromBlock:string};
export function TestnetHistory(){
 const [rows,setRows]=useState<{key:string;label:string;url:string}[]>([]);
 const [status,setStatus]=useState('');
 async function load(){
  try{
   const res=await fetch('/testnet-deployments.json',{cache:'no-store'});
   if(!res.ok||!res.headers.get('content-type')?.includes('json')){setStatus('Fuji–Dispatch dağıtım kaydı bekleniyor.');return;}
   const manifest=await res.json() as Record<string,Deployment>;
   const entries=await Promise.all(networks.map(async n=>{
    const d=manifest[n.id];if(!d||!isAddress(d.address)||!/^\d+$/.test(d.fromBlock))throw Error('Dağıtım kaydı eksik.');
    const read=createPublicClient({transport:http(n.rpc)});
    if(await read.getChainId()!==n.id)throw Error('RPC ağ kimliği uyuşmuyor.');
    const end=await read.getBlockNumber();
    const result=[];
    for(let start=BigInt(d.fromBlock);start<=end;start+=100n){
     const logs=await read.getLogs({address:d.address,event:transition,strict:true,fromBlock:start,toBlock:start+99n>end?end:start+99n});
     for(const l of logs)result.push({key:n.id+l.transactionHash+l.logIndex,label:n.name+' · '+labels[l.args.phase]+' · '+l.transactionHash,url:n.explorer+l.transactionHash});
    }
    return result;
   }));
   setRows(entries.flat());setStatus(entries.flat().length?'Zincir olayları okundu.':'Dağıtımdan bu yana pozisyon olayı bulunamadı.');
  }catch(e){setStatus(e instanceof Error?e.message:'RPC erişilemedi.');}
 }
 return <section><h2>Fuji ve Dispatch geçmişi</h2><button onClick={load}>Test ağı kayıtlarını oku</button><p role="status">{status}</p>{rows.map(r=><article key={r.key}><a href={r.url} target="_blank" rel="noreferrer">{r.label}</a></article>)}</section>;
}

