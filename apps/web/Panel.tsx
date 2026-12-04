import {Automation} from './Automation';
import {TestnetHistory} from './TestnetHistory';
import {useState,useEffect,useRef} from 'react';
import {encodeFunctionData,erc20Abi,parseUnits} from 'viem';
import type {Address,EIP1193Provider,Hex} from 'viem';
import {decide} from '../../services/decision';
import {abi,poolAbi,network,snapshot,labels,money,describeError} from './panel-chain';
import type {Manifest,EventRow} from './panel-chain';
import './panel.css';

type Quote={id:Hex;amount:bigint;reserve:bigint;minimum:bigint;expiry:bigint;decision:string;net:bigint;returnAt:bigint;reason:string};
const injected=()=> (window as Window & {ethereum?:EIP1193Provider}).ethereum;
export function Panel(){
 const [m,M]=useState<Manifest>(),[account,A]=useState<Address>(),[external,E]=useState(false);
 const [state,S]=useState<Awaited<ReturnType<typeof snapshot>>>(),[msg,info]=useState(''),[busy,B]=useState(false);
 const [amount,T]=useState('300'),[reserve,R]=useState('200'),[days,D]=useState('30'),[quote,Q]=useState<Quote>();
 const lock=useRef(false);
 useEffect(()=>{fetch(location.search==='?phase6' ? '/phase6-local.json' : '/panel-local.json',{cache:'no-store'}).then(r=>r.json()).then(man=>{
 if(!['http://127.0.0.1:18545','http://127.0.0.1:18546'].includes(man.rpc))throw Error(); M(man);
 }).catch(()=>info('Yerel dağıtımı başlatmak için proje klasöründe npm run panel:local çalıştırın.'));},[]);
 useEffect(()=>{if(!m||!account)return;let live=true;
 async function refresh(){try{const next=await snapshot(m!,account!);if(live)S(next);}catch(e){if(live)info(describeError(e));}}
 void refresh();const timer=setInterval(refresh,1000);return()=>{live=false;clearInterval(timer);};},[m,account]);
 async function connect(useExternal:boolean){
  if(!m)return;
  try{const p=useExternal?injected():undefined;if(useExternal&&!p)throw Error('Tarayıcı cüzdanı bulunamadı.');
  const {wallet}=network(m,p);
  const [a]=useExternal?await wallet.requestAddresses():await wallet.getAddresses();
  if(await wallet.getChainId()!==31337)throw Error('chain mismatch');
  if(a.toLowerCase()!==m.owner.toLowerCase())throw Error('Bağlı hesap bu kasanın hazine sahibi değil.');
  A(a);E(useExternal);info('');}catch(e){info(describeError(e));}
 }
 async function review(){
  if(!m||!state)return;
  try{
   if(!/^\d+(\.\d{1,6})?$/.test(amount)||!/^\d+(\.\d{1,6})?$/.test(reserve)||!/^\d+$/.test(days)||Number(days)<1||Number(days)>365)throw Error('Tutarları en fazla 6 ondalıkla, vadeyi 1–365 gün girin.');
   const a=parseUnits(amount,6),r=parseUnits(reserve,6);
   if(a<=0n||a+r>state.wallet)throw Error('Tutar ödeme rezervini aşıyor.');
   const {read}=network(m);
   const shares=await read.readContract({address:m.pool,abi:poolAbi,functionName:'previewDeposit',args:[a]});
   const minimum=shares-shares/100n,now=BigInt(Math.floor(Date.now()/1000));
   const fee={units:10000n,asset:'TEST',numerator:1n,denominator:1n,source:'Yerel senaryo',observed:now};
   const q=decide({sourceChain:31337,targetChain:31337,vault:m.home,token:m.token,pool:m.pool,amount:a,minShares:minimum,now,due:now+BigInt(days)*86400n,expires:now+300n,observed:now,maxAge:300n,rateSource:'Örnek oran',sourceBps:0n,targetBps:800n,outboundSeconds:30n,inboundSeconds:30n,idleSeconds:0n,fees:{outbound:fee,entry:fee,exit:fee,inbound:fee}});
   if(q.net===null)throw Error(q.reason);
   Q({id:q.id,amount:a,reserve:r,minimum,expiry:q.expiry!,decision:q.decision,net:q.net,returnAt:q.returnAt!,reason:q.reason});info('');
  }catch(e){Q(undefined);info(describeError(e));}
 }
 async function send(action:string,p?:EventRow){
  if(!m||!account||lock.current)return;
  lock.current=true;B(true);
  const key='awis-pending:'+m.home+':'+account;
  try{
   const {read,wallet}=network(m,external?injected():undefined);
   if(await wallet.getChainId()!==31337)throw Error('chain mismatch');
   const pending=localStorage.getItem(key) as Hex|null;
   if(pending){info('Önceki işlemin zincir onayı kontrol ediliyor.');await read.waitForTransactionReceipt({hash:pending,timeout:20000});localStorage.removeItem(key);S(await snapshot(m,account));return;}
   let to=m.home,data:Hex;
   if(action==='allow'||action==='start'){
    if(!quote||quote.decision!=='taşıma öner')return;
    if(Math.floor(Date.now()/1000)>=Number(quote.expiry))throw Error('Teklif süresi doldu. Tekrar karşılaştırın.');
    if(action==='allow'){to=m.token;data=encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[m.home,quote.amount]});}
    else data=encodeFunctionData({abi,functionName:'startQuoted',args:[quote.id,quote.expiry,quote.amount,quote.reserve,quote.minimum]});
   }else if(p){
    if(action==='withdraw')data=encodeFunctionData({abi,functionName:'withdraw',args:[p.id]});
    else{to=m.remote;data=action==='invest'?encodeFunctionData({abi,functionName:'invest',args:[p.id]}):encodeFunctionData({abi,functionName:'returnFunds',args:[p.id,p.amount-p.amount/100n]});}
   }else return;
   await read.call({account,to,data});info('Cüzdan onayı bekleniyor.');
   const hash=await wallet.sendTransaction({account,to,data});localStorage.setItem(key,hash);
   info('İşlem gönderildi. Zincir onayı bekleniyor.');const receipt=await read.waitForTransactionReceipt({hash});
   localStorage.removeItem(key);if(receipt.status!=='success')throw Error('Zincirde işlem reddedildi.');
   S(await snapshot(m,account));if(action==='start')Q(undefined);info('İşlem zincirde onaylandı.');
  }catch(e){info(describeError(e));}finally{lock.current=false;B(false);}
 }
 const sum=(phases:number[])=>state?.positions.filter(p=>phases.includes(p.phase)).reduce((n,p)=>n+p.amount,0n)??0n;
 return <><header><b>AWIS</b><span>Hazine çalışma alanı</span><small>Yerel EVM · 31337</small></header><main><h1>Hazine rotası</h1><p>Ödeme rezervini ayır, iki rotayı karşılaştır ve fonun dönüşünü izle.</p>
 <section><h2>Hazine cüzdanı</h2>{account?<code>{account}</code>:<><button disabled={!m} onClick={()=>connect(true)}>Cüzdan bağla</button> <button disabled={!m} onClick={()=>connect(false)}>Yerel test cüzdanını kullan</button></>}</section>
 <p role="status">{msg}</p>
 {state&&m&&<><div className="metrics">{[['Cüzdanda kalan',state.wallet],['Hemen çekilebilir',sum([5])],['Yolda',sum([1,4])],['Hedefte teslim',sum([2])],['Hedef havuz',sum([3])]].map(([k,v])=><section key={String(k)}><small>Zincir verisi</small><h3>{k}</h3><b>{money(BigInt(v))}</b></section>)}</div>
 <div className="columns"><section><h2>Strateji bütçesi</h2>{[[reserve,R,'Ödeme rezervi (TEST)'],[amount,T,'Strateji tutarı (TEST)'],[days,D,'Vade (gün)'] as const].map(([v,set,label])=><label key={String(label)}>{String(label)}<input disabled={busy} value={String(v)} onChange={e=>{(set as typeof T)(e.target.value);Q(undefined);}}/></label>)}<button disabled={busy} onClick={review}>Rotaları karşılaştır</button></section>
 <section><h2>Teklif incelemesi</h2><small>Örnek veri · kaynak %0, hedef %8 yıllık · dört ücret toplamı 0,04 TEST</small>{quote?<><h3>{quote.decision}</h3><p>Kaynak kazancı: 0 TEST<br/>Hedef net kazancı: {money(quote.net)}<br/>Net fark: {money(quote.net)}<br/>Tahmini dönüş: {new Date(Number(quote.returnAt)*1000).toLocaleString('tr-TR')}</p><p>APR, ücretler ve dönüş süresi değişebilir.</p><details open><summary>İmza bilgileri</summary><p>Anvil 31337 · Yerel iki uç<br/>Token: {m.token}<br/>Havuz: {m.pool}<br/>Harcama yetkilisi: {m.home}<br/>İşlem tutarı ve istenen izin: {money(quote.amount)}<br/>Mevcut izin: {money(state.allowance)}<br/>Asgari çıktı: {quote.minimum.toString()} pay alt birimi<br/>Geçerlilik sonu: {new Date(Number(quote.expiry)*1000).toLocaleTimeString('tr-TR')}</p></details>
 {quote.decision==='taşıma öner'&&<button disabled={busy} onClick={()=>send(state.allowance<quote.amount?'allow':'start')}>{Date.now()/1000>=Number(quote.expiry)?'Teklif süresi doldu':state.allowance<quote.amount?'Harcama iznini imzala':'Tahsisi imzala'}</button>}</>:<p>Teklif için bütçeyi ve vadeyi seçin.</p>}</section></div>
 {account&&<Automation m={m} account={account} provider={external?injected():undefined} reserve={reserve}/>}<section><h2>Pozisyonlar</h2>{state.positions.length===0&&<p>Açık pozisyon yok.</p>}{state.positions.map(p=><article key={p.id}><strong>{labels[p.phase]} · {money(p.amount)}</strong><code>{p.id}</code>{[1,4].includes(p.phase)&&<p>Teslimat bekleniyor. Gecikme halinde fonlar yolda izlenir.</p>}{p.phase===2&&<button disabled={busy} onClick={()=>send('invest',p)}>Havuza yatır</button>} {[2,3].includes(p.phase)&&<button disabled={busy} onClick={()=>send('return',p)}>Kaynağa geri çağır</button>} {p.phase===5&&<button disabled={busy} onClick={()=>send('withdraw',p)}>Cüzdana çek</button>}</article>)}</section>
 <section><h2>Zincir geçmişi</h2>{state.rows.slice().reverse().map(r=><article key={r.hash+r.index}>{labels[r.phase]} · blok {String(r.block)}<code>{r.hash}</code></article>)}</section></>}<TestnetHistory/></main></>;
}


