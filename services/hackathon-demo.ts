import { decide } from './decision.ts';
import type { Scenario } from './decision.ts';
import { formatUnits } from 'viem';

// Fixed, hypothetical inputs for a reproducible demo of the decision rules.
const now=1800000000n;
const fee=(units:bigint)=>({units,asset:'USDC',numerator:1n,denominator:1n,source:'Demo varsayımı',observed:now});
const scenario:Scenario={
  sourceChain:43113,targetChain:779672,
  vault:'0x0000000000000000000000000000000000000011',
  token:'0x0000000000000000000000000000000000000022',
  pool:'0x0000000000000000000000000000000000000033',
  amount:1000000000n,minShares:1000000000n,now,due:now+30n*86400n,expires:now+300n,
  observed:now,maxAge:300n,rateSource:'Demo varsayımı',sourceBps:200n,targetBps:800n,
  outboundSeconds:120n,inboundSeconds:120n,idleSeconds:3600n,
  fees:{approval:fee(100000n),outbound:fee(400000n),entry:fee(200000n),exit:fee(200000n),
    inbound:fee(500000n),withdrawal:fee(100000n)}
};

const examples=[
  {label:'Avantajlı rota',result:decide(scenario)},
  {label:'Yüksek dönüş maliyeti',result:decide({...scenario,fees:{...scenario.fees,inbound:fee(5000000n)}})},
  {label:'Eksik dönüş maliyeti',result:decide({...scenario,fees:{...scenario.fees,inbound:undefined}})}
];
const show=(units:bigint|null)=>units===null?'—':formatUnits(units,6);
console.log('YEREL DEMO VARSAYIMLARI | 1.000 örnek USDC | 30 gün | Kaynak APR %2 | Hedef APR %8');
console.table(examples.map(({label,result})=>({
  Senaryo:label,Karar:result.decision,
  'Kaynak kazancı':'sourceEarnings' in result?show(result.sourceEarnings):'—',
  'Hedef net kazancı':'targetEarnings' in result?show(result.targetEarnings):'—',
  'Masraf':'cost' in result?show(result.cost):'—','Net fark':show(result.net),
  'İşlem çağrısı':result.calls?'Var':'Yok'
})));
for (const {label,result} of examples) console.log(`${label} · ${result.reason}`);
