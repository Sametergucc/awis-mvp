import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { automaticUsdtCost, parseUsdt, rankUsdtYields, readUsdtYields, usdtPools } from '../../services/usdt-yield';
import type { PoolId, YieldSnapshot } from '../../services/usdt-yield';
import { gasSamples } from '../../services/usdt-gas-samples';
import './panel.css';

const money=(value:bigint)=>`${formatUnits(value,6).replace('.',',')} USDT`;
const wall=()=>BigInt(Math.floor(Date.now()/1000));
const date=(observed:bigint)=>new Date(Number(observed)*1000).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'});

export function UsdtYieldDemo() {
  const [amountText,setAmount]=useState('1000');
  const [daysText,setDays]=useState('30');
  const [expenses,setExpenses]=useState({aave:'',benqi:''});
  const [snapshot,setSnapshot]=useState<YieldSnapshot>();
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [now,setNow]=useState(wall);

  useEffect(()=>{
    let active=true;
    setSnapshot(undefined);
    setError('');
    readUsdtYields().then(value=>{if(active){setNow(wall());setSnapshot(value);}})
      .catch(()=>{if(active)setError('Havuz verileri şu anda okunamıyor. Tekrar deneyin.');});
    return ()=>{active=false;};
  },[refresh]);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(wall()),5000);
    return ()=>clearInterval(timer);
  },[]);

  const amount=parseUsdt(amountText);
  const days=/^\d{1,3}$/.test(daysText)?BigInt(daysText):0n;
  const valid=amount!==null&&amount>0n&&days>=1n&&days<=365n;
  const costs:Partial<Record<PoolId,bigint>>={};
  const manual:Partial<Record<PoolId,bigint>>={};
  for(const {id} of usdtPools){
    const parsed=parseUsdt(expenses[id]);
    if(parsed!==null) manual[id]=parsed;
    const cost=manual[id]??(snapshot&&automaticUsdtCost(snapshot,id,now));
    if(cost!==undefined) costs[id]=cost;
  }
  const invalidCosts=usdtPools.some(({id})=>expenses[id].trim()!==''&&manual[id]===undefined);
  const comparison=snapshot&&valid&&!invalidCosts?rankUsdtYields(snapshot,amount,days,now,costs):undefined;
  const leader=comparison?.leaders[0];

  return <div className="usdt-demo"><header><b>AWIS</b><span>USDT getiri demosu</span><small>Avalanche C-Chain · Salt okunur</small></header>
    <main>
      <a href="?">AWIS ana sayfasına dön</a>
      <h1>USDT havuzlarını karşılaştır</h1>
      <p>Aynı tutar ve vadede Aave V3 ile BENQI’nin güncel arz faizini kullanarak tahmini kazancı karşılaştır.</p>
      <section>
        <label>Örnek tutar (USDT)<input inputMode="decimal" value={amountText} onChange={event=>setAmount(event.target.value)}/></label>
        <label>Vade (gün)<input type="number" min="1" max="365" step="1" value={daysText} onChange={event=>setDays(event.target.value)}/></label>
        <details><summary>Toplam işlem masrafı</summary>
          <p>Otomatik tahmin izin, yatırma ve çekim için geçmiş makbuzları, güncel AVAX gas fiyatını ve Chainlink kurlarını kullanır. Elle değer girersen o havuz için verdiğin masraf kullanılır.</p>
          {snapshot?.gasQuote&&<p>Gas {formatUnits(snapshot.gasQuote.weiPerGas,9)} gwei · {date(snapshot.gasQuote.observed)} TSİ<br/>
            Chainlink AVAX/USD {date(snapshot.gasQuote.avax.observed)} TSİ · USDT/USD {date(snapshot.gasQuote.usdt.observed)} TSİ</p>}
          {usdtPools.map(({id,name})=><label key={id}>{name} tahmini masrafı (USDT)<input inputMode="decimal" value={expenses[id]}
            onChange={event=>setExpenses({...expenses,[id]:event.target.value})}/></label>)}
          {usdtPools.map(({id,name})=><p key={id}>{name} gas örnekleri {gasSamples[id]?.map(sample=>
            <span key={sample.hash}> · <a href={`https://snowtrace.io/tx/${sample.hash}`}>{sample.operation} ({String(sample.units)} gas)</a></span>)}</p>)}
        </details>
        <button type="button" className="btn btn-primary" onClick={()=>setRefresh(value=>value+1)}>Havuz verisini yenile</button>
      </section>
      <p role="status">{error || (!snapshot?'Havuz verileri okunuyor…':'')}</p>
      {snapshot&&<small>Blok {String(snapshot.block)} · {date(snapshot.observed)} TSİ</small>}
      {(!valid||invalidCosts)&&<p>1–365 gün gir. USDT tutarı pozitif, masraflar sıfır veya pozitif ve en fazla altı ondalıklı olmalı.</p>}
      {comparison&&<section>
        <h2>{comparison.stay?'Tahmini net kazanç masrafı karşılamıyor':leader?'En yüksek tahmini '+(comparison.basis==='net'?'net':'brüt')+' kazanç':'Sıralama için veri yetersiz'}</h2>
        {leader&&<p><strong>{comparison.leaders.map(row=>row.name).join(' / ')} · {money(comparison.basis==='net'?leader.net!:leader.gross!)}</strong></p>}
        <p>{comparison.basis==='gross'?'Sıralama brüt faiz tahminini kullanıyor. Net sıralama için her uygun havuzun güncel masrafı gerekli.':'Net sıralama izin, yatırma ve çekim için tahmini işlem masraflarını düşer.'}</p>
        <p>Oranlar ve gas masrafları değişebilir. Likidite, gözlem bloğundaki rezerv nakdidir.</p>
        {[...comparison.ranked,...comparison.rows.filter(row=>row.gross===undefined)].map(row=><article key={row.id}>
          <h3>{row.name}</h3>
          {row.market&&<p>Yıllık arz faizi: %{formatUnits(row.market.aprRay/10n**22n,3).replace('.',',')} · Anlık likidite: {money(row.market.cash)}</p>}
          {row.gross!==undefined?<p>Brüt: {money(row.gross)} · Net: {row.net===null||row.net===undefined?'Masraf bekleniyor':money(row.net)}</p>:<p>{row.reason}</p>}
          {row.gross!==undefined&&costs[row.id]!==undefined&&<p>{manual[row.id]===undefined?'Otomatik masraf':'Girilen masraf'} {money(costs[row.id]!)}</p>}
          <small>{row.source}</small><code>{row.address}</code>
        </article>)}
      </section>}
    </main></div>;
}
