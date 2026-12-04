import {useEffect,useState} from 'react';
import {encodeFunctionData,isAddress,parseUnits,zeroAddress,formatUnits} from 'viem';
import {readNetworkPolicy,policyAbi} from '../../services/network-policy';
import {client,fuji,dispatch,pool} from './live-route';
import type {Snapshot,Step} from './live-route';

export function NetworkPolicy({snapshot,reserve,review}:{snapshot?:Snapshot;reserve:string;review:(s:Step)=>void}){
 const [data,set]=useState<Awaited<ReturnType<typeof readNetworkPolicy>>>(),[note,N]=useState('');
 const [op,O]=useState(''),[limit,L]=useState('0.1'),[floor,F]=useState('0.01'),[hours,H]=useState('1');
 useEffect(()=>{let alive=true;let timer:ReturnType<typeof setTimeout>;
 async function refresh(){try{const s=await readNetworkPolicy(fuji.addr,dispatch.addr,fuji.from);if(alive)set(s);}
 catch{if(alive)set(undefined);}finally{if(alive)timer=setTimeout(refresh,15000);}}
 void refresh();return()=>{alive=false;clearTimeout(timer);};},[]);
 async function prepare(action:'confirm'|'enable'|'revoke'){
  if(!data)return;
  try{
   const expiry=Math.floor(Date.now()/1000)+300;
   if(action==='confirm'){
    const position=snapshot?.rows.find(r=>r.phase===3);
    if(!position)throw Error('Başarılı yatırım kaydı bekleniyor.');
    if(await client(dispatch).readContract({address:dispatch.addr,abi:policyAbi,functionName:'confirmationSent',args:[position.id]}))throw Error('Teyit gönderilmiş. Fuji teslimatı bekleniyor.');
    review({name:'Manuel yatırım teyidini Fuji’ye gönder',n:dispatch,to:dispatch.addr,data:encodeFunctionData({abi:policyAbi,functionName:'confirmInvestment',args:[position.id]}),minimum:'Uygulanmaz',units:0n,expiry});
   }else{
    let call;
    if(action==='enable'){
     if(!isAddress(op)||op===zeroAddress||!/^\d+$/.test(hours)||+hours<1||+hours>720||![limit,floor,reserve].every(x=>/^\d+(\.\d{1,6})?$/.test(x))||parseUnits(limit,6)<=0n)throw Error('Operatör adresi, pozitif limit ve 1–720 saat girin.');
     const end=BigInt(Math.floor(Date.now()/1000))+BigInt(hours)*3600n;
     call=encodeFunctionData({abi:policyAbi,functionName:'setPolicy',args:[{operator:op,limit:parseUnits(limit,6),minNet:parseUnits(floor,6),expiry:end,reserve:parseUnits(reserve,6)}]});
    }else call=encodeFunctionData({abi:policyAbi,functionName:'revokePolicy'});
    review({name:action==='enable'?'Politika: '+op+' · limit '+limit+' USDC · asgari net '+floor+' USDC · '+hours+' saat':'Operatör politikasını iptal et',n:fuji,to:fuji.addr,data:call,minimum:'Uygulanmaz',units:0n,expiry});
   }
  }catch(e){N(e instanceof Error?e.message:'Politika okunamadı.');}
 }
 return <section><h2>Test ağı operatörü</h2>{data?<><p>Politika sürümü {String(data.revision)} · açık anapara {formatUnits(data.outstanding,6)} test USDC.</p>
 {data.reasons.map(r=><p key={r}>{r}</p>)}{data.history.map(h=><p key={h.id}><a href={fuji.explorer+'/tx/'+h.hash}>Politika {String(h.revision)} · {h.id}</a></p>)}
 {snapshot?.rows.some(r=>r.phase===3)&&data.confirmed===zeroAddress&&<button onClick={()=>prepare('confirm')}>Manuel yatırım teyidini incele</button>}
 {data.confirmed.toLowerCase()===pool&&<><p>Fuji → Dispatch · tek havuz {pool}. Net avantajı ve gözlem zamanını operatör bildirir.</p>
 <label>Operatör adresi<input value={op} onChange={e=>O(e.target.value)}/></label>
 <label>Anapara limiti (USDC)<input value={limit} onChange={e=>L(e.target.value)}/></label>
 <label>Asgari net avantaj (USDC)<input value={floor} onChange={e=>F(e.target.value)}/></label>
 <label>Süre (saat)<input value={hours} onChange={e=>H(e.target.value)}/></label>
 <button onClick={()=>prepare('enable')}>Politika yetkisini incele</button></>}
 {data.policy[0]!==zeroAddress&&<button onClick={()=>prepare('revoke')}>İptali incele</button>}</>:<p>İki ağın politika verileri bekleniyor.</p>}<p>{note}</p></section>;
}
