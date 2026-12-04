import {useEffect,useRef,useState} from 'react';
import {formatUnits,parseUnits,toHex} from 'viem';
import type {EIP1193Provider,Hex} from 'viem';
import {owner,fuji,dispatch,token,wrapped,pool,amount,tracker,prepare,client} from './live-route';
import type {Snapshot,Step} from './live-route';
import {evaluateObservedRoute} from '../../services/decision';
import {labels} from './panel-chain';
import {NetworkPolicy} from './NetworkPolicy';
import './panel.css';
const val=(n:bigint)=>formatUnits(n,6);
const pendingKey='awis-testnet-pending:'+fuji.addr;
export function LivePanel(){
 const [s,S]=useState<Snapshot>(),[error,M]=useState(''),[stale,St]=useState(true),[acct,A]=useState(''),[reserve,R]=useState('0'),[tech,T]=useState(false),[step,P]=useState<Step>(),[busy,B]=useState(false),[clock,C]=useState(Date.now());
 const wallet=useRef<EIP1193Provider|undefined>(undefined),lock=useRef(false);
 useEffect(()=>{let active=true;const load=tracker();let timer:ReturnType<typeof setTimeout>;
 const update=async()=>{try{const data=await load();if(active){S(data);St(false);}}catch{if(active){St(true);M('Zincir verisi okunamadı. Tekrar deneniyor.');}}finally{if(active)timer=setTimeout(update,6000);}};
 void update();const time=setInterval(()=>C(Date.now()),1000);
 const detect=(event:Event)=>{const d=(event as CustomEvent).detail;if(d.info.rdns==='io.metamask')wallet.current=d.provider;};
 window.addEventListener('eip6963:announceProvider',detect);window.dispatchEvent(new Event('eip6963:requestProvider'));
 return()=>{active=false;clearTimeout(timer);clearInterval(time);window.removeEventListener('eip6963:announceProvider',detect);};},[]);
 const provider=()=>wallet.current??(window as Window&{ethereum?:EIP1193Provider}).ethereum;
 function fail(e:unknown){const err=e as {code?:number;message?:string};M(err.code===4001?'Cüzdanda imza reddedildi.':err.message||'İstek tamamlanamadı.');}
 async function connect(){try{const p=provider();if(!p)throw Error('MetaMask veya Core bulunan tarayıcıyı açın.');const [a]=await p.request({method:'eth_requestAccounts'});A(a);M(a.toLowerCase()===owner.toLowerCase()?'Hazine hesabı bağlı.':'Bu hesap için salt okunur görünüm.');}catch(e){fail(e);}}
 function review(pos?:Snapshot['positions'][number]){try{if(!s||!tech||stale)return;if(!/^\d+(\.\d{1,6})?$/.test(reserve))throw Error('Rezerv için pozitif sayı veya sıfır girin.');P(prepare(s,parseUnits(reserve,6),pos));M('');}catch(e){fail(e);}}
 async function sign(){
 if(!step||!tech||lock.current||stale)return;lock.current=true;B(true);
 try{const p=provider();if(!p)throw Error('Cüzdan bağlantısı gerekli.');
 const old=localStorage.getItem(pendingKey);
 if(old){const {id,hash}=JSON.parse(old);const r=await client(id===fuji.id?fuji:dispatch).getTransactionReceipt({hash});localStorage.removeItem(pendingKey);P(undefined);M(r.status==='success'?'Önceki işlem onaylandı. Pozisyonu yeniden inceleyin.':'Önceki işlem geri alındı.');return;}
 if(Date.now()/1000>=step.expiry)throw Error('Teklif süresi doldu. Yeniden inceleyin.');
 const [account]=await p.request({method:'eth_accounts'});if(account?.toLowerCase()!==owner.toLowerCase())throw Error('Hazine hesabını seçin.');
 if(await p.request({method:'eth_chainId'})!==toHex(step.n.id)){M('Yanlış ağ. '+step.n.name+' ağına geçişi cüzdanda onaylayın.');await p.request({method:'wallet_switchEthereumChain',params:[{chainId:toHex(step.n.id)}]});}
 if(await p.request({method:'eth_chainId'})!==toHex(step.n.id))throw Error('Yanlış ağ: '+step.n.name+' gerekli.');
 await client(step.n).call({account,to:step.to,data:step.data});
 if(Date.now()/1000>=step.expiry)throw Error('Teklif süresi doldu.');
 const hash=await p.request({method:'eth_sendTransaction',params:[{from:account,to:step.to,data:step.data,value:'0x0'}]}) as Hex;
 localStorage.setItem(pendingKey,JSON.stringify({id:step.n.id,hash}));M('Zincir onayı bekleniyor: '+hash);
 const receipt=await client(step.n).waitForTransactionReceipt({hash,timeout:90000});
 localStorage.removeItem(pendingKey);P(undefined);M(receipt.status==='success'?'İşlem onaylandı. Zincir olayları güncelleniyor.':'İşlem geri alındı.');
 }catch(e){fail(e);}finally{lock.current=false;B(false);}}
 const economic=evaluateObservedRoute({sourceChain:43113,targetChain:779672,token,pool,vault:fuji.addr,sourceBps:0n,amount,minShares:s?.shares},s?.liquidity??null);
 return <><header><b>AWIS</b><span>Avalanche test ağı</span><small>Fuji ↔ Dispatch</small></header><main><a href="?">Yerel demoya dön</a><h1>Test ağı hazinesi</h1><button onClick={connect}>Cüzdan bağla</button><p>{acct||'Cüzdan bekleniyor'}</p><p role="status">{error}</p>
 <section><h2>Ekonomik teklif</h2><strong>{economic.decision}</strong><p>{economic.reason}</p><p>Kaynakta boşta tutma %0. Hedef havuz test amaçlıdır. Sponsor katkısı için piyasa getirisi hesaplanmaz.</p>
 <p>Zincirden · Hazine bakiyesi {s?val(s.balance):'…'} test USDC · Hedef kasanın çekilebilir tutarı {s?val(s.liquidity):'…'} sarılı test USDC.</p></section>
 <section><h2>Teknik test transferi</h2><label><input style={{width:'auto'}} type="checkbox" checked={tech} onChange={e=>{T(e.target.checked);P(undefined);}}/>0,1 test USDC ile teknik test transferini seçiyorum</label>
 <label>Cüzdanda kalacak asgari rezerv (test USDC)<input value={reserve} onChange={e=>{R(e.target.value);P(undefined);}}/></label>
 <p>Hedefte havuza giriş ve çıkış için Dispatch üzerinde ayrı imza gerekir.</p>
 {tech&&s&&(!s.bound||!s.positions.length)&&<button disabled={stale||busy} onClick={()=>review()}>Sonraki işlemi incele</button>}</section>
 <section><h2>Pozisyonlar</h2>{!s?'İki zincirin olayları okunuyor.':s.positions.length===0?'Açılmış pozisyon yok.':s.positions.map(pos=><article key={pos.id}><strong>{labels[pos.phase]} · {val(pos.amount)} test USDC</strong><code>{pos.id}</code>{[1,4].includes(pos.phase)?<p>Teslimat bekleniyor. Aynı transferi yeniden başlatmayın.</p>:tech&&[2,3,5].includes(pos.phase)&&<button disabled={busy||stale} onClick={()=>review(pos)}>Pozisyon işlemini incele</button>}</article>)}</section>
 {step&&<section><h2>{step.name}</h2><p>Ağ: {step.n.name} ({step.n.id}) · Gas: {step.n.gas}<br/>Token: {step.n.id===43113?token:wrapped}<br/>Çağrılan sözleşme: {step.to}<br/>Dispatch havuzu: {pool}<br/>Tutar: {val(step.units)} test USDC<br/>Mevcut Fuji harcama izni: {val(s?.allowance??0n)} test USDC · Yetkili: {fuji.addr}<br/>Asgari çıktı: {step.minimum}<br/>Ödeme rezervi: {reserve} test USDC</p>
 {clock/1000>=step.expiry?<strong>Teklif süresi doldu. Yeniden inceleyin.</strong>:<button disabled={busy||stale||acct.toLowerCase()!==owner.toLowerCase()} onClick={sign}>MetaMask’ta incele ve imzala</button>}</section>}
 <NetworkPolicy snapshot={s} reserve={reserve} review={next=>{T(true);P(next);}}/>
 <section><h2>Zincir kayıtları</h2>{s?.rows.map((r,i)=><p key={i}><a href={r.url}>{r.network} · {labels[r.phase]} · {r.hash}</a></p>)}</section></main></>;
}

