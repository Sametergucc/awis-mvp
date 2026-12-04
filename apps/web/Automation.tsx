import {useEffect,useRef,useState} from 'react';
import {erc20Abi,parseAbi,parseUnits,zeroAddress} from 'viem';
import type {Address,EIP1193Provider} from 'viem';
import {network,money,describeError} from './panel-chain';
import type {Manifest} from './panel-chain';

const abi=parseAbi([
 'function policy() view returns(address,uint256,uint256,uint256,uint256)',
 'function outstanding() view returns(uint256)','function confirmedPool() view returns(address)',
 'function revision() view returns(uint256)',
 'function setPolicy((address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve) next)',
 'function revokePolicy()',
 'event Automated(bytes32 indexed id,bytes32 indexed quote,uint256 indexed revision,uint256 reportedNet)'
]);
export function Automation({m,account,provider,reserve}:{m:Manifest;account:Address;provider?:EIP1193Provider;reserve:string}){
 const [limit,L]=useState('150'),[threshold,T]=useState('0.01'),[hours,H]=useState('24');
 const [summary,S]=useState(''),[reason,R]=useState(''),[message,M]=useState(''),[eligible,E]=useState(false);
 const [history,F]=useState<string[]>([]),[busy,B]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let active=true;
 async function refresh(){try{
 const {read}=network(m);
 const base={address:m.home,abi};
 const [p,v,out,pool,logs]=await Promise.all([
 read.readContract({...base,functionName:'policy'}),read.readContract({...base,functionName:'revision'}),
 read.readContract({...base,functionName:'outstanding'}),read.readContract({...base,functionName:'confirmedPool'}),
 read.getContractEvents({...base,eventName:'Automated',fromBlock:0n,strict:true})]);
 if(!active)return;
 E(pool.toLowerCase()===m.pool.toLowerCase());
 S((p[0]===zeroAddress?'Kapalı':p[3]<=BigInt(Math.floor(Date.now()/1000))?'Süresi doldu':'Etkin')+' · sürüm '+v+' · açık anapara '+money(out)+' · limit '+money(p[1])+' · asgari net '+money(p[2])+(p[3]?' · son '+new Date(Number(p[3])*1000).toLocaleString('tr-TR'):''));
 F(logs.map(e=>'Politika '+e.args.revision+' · beklenen net '+money(e.args.reportedNet)+' · pozisyon '+e.args.id));
 try{const status=await (await fetch('/operator-status.json',{cache:'no-store'})).json();if(active)R(status.home?.toLowerCase()===m.home.toLowerCase()&&status.rpc===m.rpc&&Date.now()-status.updated<15000?status.reason:'Operatör durumu güncel değil.');}
 catch{if(active)R('Operatör durum kaydı bekleniyor.');}
 }catch{if(active)S('Otomasyon destekli yerel dağıtım bekleniyor.');}}
 void refresh();const timer=setInterval(refresh,2000);return()=>{active=false;clearInterval(timer);};},[m]);
 async function change(action:string){
 if(lock.current||!m.operator)return;
 lock.current=true;B(true);
 try{
 const {read,wallet}=network(m,provider);
 if(await wallet.getChainId()!==31337)throw Error('chain mismatch');
 const amount=parseUnits(limit,6);
 const tx=action==='revoke'?await wallet.writeContract({account,address:m.home,abi,functionName:'revokePolicy'}):
 action==='approve'?await wallet.writeContract({account,address:m.token,abi:erc20Abi,functionName:'approve',args:[m.home,amount]}):
 await wallet.writeContract({account,address:m.home,abi,functionName:'setPolicy',args:[{operator:m.operator,limit:amount,minNet:parseUnits(threshold,6),expiry:BigInt(Math.floor(Date.now()/1000))+BigInt(hours)*3600n,reserve:parseUnits(reserve,6)}]});
 const receipt=await read.waitForTransactionReceipt({hash:tx});M(receipt.status==='success'?'İşlem onaylandı.':'İşlem reddedildi.');
 }catch(e){M(describeError(e));}finally{lock.current=false;B(false);}
 }
 return <section><h2>İsteğe bağlı otomasyon</h2><p>{summary}</p><p>{eligible?'Manuel havuz tahsisi doğrulandı.':'İlk manuel yatırımın hedef havuz onayı bekleniyor.'}</p>
 <p>Anvil kaynak A → hedef B · Token {m.token} · Havuz {m.pool}</p>
 <label>Toplam anapara limiti (TEST)<input value={limit} onChange={e=>L(e.target.value)}/></label>
 <label>Minimum beklenen net avantaj (TEST)<input value={threshold} onChange={e=>T(e.target.value)}/></label>
 <label>Yetki süresi (saat)<input value={hours} onChange={e=>H(e.target.value)}/></label>
 <p>Zincir rota, operatör, limit, rezerv ({reserve} TEST), teklif tekrarı ve süreyi denetler. Getiri, ücret ve veri zamanını operatör bildirir. Örnek operatör sürüm başına bir 100 TEST teklifi değerlendirir.</p>
 <button disabled={busy||!eligible} onClick={()=>change('approve')}>Limit kadar harcama izni ver</button> <button disabled={busy||!eligible} onClick={()=>change('set')}>Politikayı imzala</button> <button disabled={busy||!eligible} onClick={()=>change('revoke')}>Politikayı iptal et</button>
 <p role="status">{message} {reason}</p>{history.map(row=><article key={row}>{row}</article>)}</section>;
}
