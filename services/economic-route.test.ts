import test from 'node:test';
import assert from 'node:assert/strict';
import {compareTreasuryOptions, evaluateEconomicRoute} from './economic-route.ts';
import type {AaveEconomics, Charge, Observation, RouteEconomics} from './economic-route.ts';

const now=100000n;
const address=(n:number) => `0x${String(n).padStart(40,'0')}` as const;
// Synthetic trusted-provider response for contract tests of the gate.
function provider<T>(value:T):Observation<T> {
  return {value,kind:'verified',source:'Synthetic provider under test',observed:now-20n,validUntil:now+120n};
}
const avax=provider<Charge[]>([{asset:'AVAX',units:3n}]);
const dis=provider<Charge[]>([{asset:'DIS',units:1n}]);
const scenario:RouteEconomics={
  sourceChain:43113,targetChain:779672,vault:address(1),token:address(2),
  remoteAsset:address(3),pool:address(4),amount:100000000n,now,due:now+365n*86400n,
  sourceBps:provider(0n),targetBps:provider(1000n),
  poolRead:provider({asset:address(3),maxDeposit:200000000n,withdrawable:100000000n,
    previewShares:99000000n,quotedAmount:100000000n}),
  duration:provider({outbound:0n,inbound:0n,idle:0n}),
  gas:{approval:provider([]),outbound:avax,entry:dis,exit:dis,inbound:avax,withdrawal:avax},
  relayFee:{outbound:provider([{asset:'USDC',units:2n}]),inbound:provider([])},
  fx:{AVAX:provider({numerator:1n,denominator:2n}),DIS:provider({numerator:5n,denominator:2n})},
};

test('karşılaştırma aynı tutar ve vadede deterministik, ayrı gas kurları ve relayer ücreti dahil',()=>{
  const q=evaluateEconomicRoute(scenario);
  assert.ok('cost' in q);
  assert.equal(q.decision,'taşıma öner');
  assert.equal(q.cost,14n);
  assert.equal(q.sourceEarnings,0n);
  assert.equal(q.targetEarnings,9999986n);
  assert.equal(q.net,9999986n);
  assert.equal(q.expiry,now+120n);
  assert.equal(q.observationTime,now-20n);
  assert.equal(q.calls,null);
  assert.deepEqual(q,evaluateEconomicRoute(scenario));
});

const aave:AaveEconomics={reserve:provider({asset:scenario.token,liquidity:scenario.amount,acceptsDeposit:true,aprRay:5n*10n**25n}),
  downtime:provider(0n),gas:{approval:provider(3n),supply:provider(3n),withdrawal:provider(3n)}};

test('üç seçenek deterministik ve hedef avantajı en iyi doğrulanmış kaynak üzerinden hesaplanır',()=>{
  const result=compareTreasuryOptions(scenario,aave);
  assert.deepEqual(result,compareTreasuryOptions(scenario,aave));
  assert.equal(result.wallet.net,0n);
  assert.equal(result.aave.gross,5000000n);
  assert.equal(result.aave.cost,6n);
  assert.equal(result.aave.availableAt,scenario.due);
  assert.equal(result.bestVerifiedSource,'aave');
  assert.equal(result.target.net,9999986n);
  assert.equal(result.advantage,4999992n);
  assert.equal(result.decision,'taşıma öner');
  assert.equal(result.calls,null);

  const weaker=compareTreasuryOptions({...scenario,targetBps:provider(400n)},aave);
  assert.equal(weaker.decision,'yerinde kal');
  assert.equal(weaker.advantage,-1000008n);
  assert.equal(weaker.calls,null);
});

test('Aave maliyeti brüt getiriyi aşınca cüzdan seçilir, eski veya eksik veri boş kalır',()=>{
  const expensive={...aave,gas:{...aave.gas,withdrawal:provider(20000000n)}};
  const result=compareTreasuryOptions(scenario,expensive);
  assert.equal(result.aave.net,-5000004n);
  assert.equal(result.bestVerifiedSource,'wallet');
  const noFx=compareTreasuryOptions({...scenario,fx:undefined},aave);
  assert.equal(noFx.aave.gross,5000000n);
  assert.equal(noFx.aave.net,null);
  assert.equal(noFx.target.net,null);
  assert.equal(noFx.decision,'veri yetersiz');
  const old=compareTreasuryOptions(scenario,{...aave,reserve:{...aave.reserve!,validUntil:now}});
  assert.equal(old.aave.status,'veri yetersiz');
  assert.equal(old.aave.net,null);
});

test('geciken dönüş ve geçersiz ödeme tarihi yürütme çağrısı oluşturmaz',()=>{
  const late=compareTreasuryOptions({...scenario,due:now+10n,duration:provider({outbound:0n,inbound:11n,idle:0n})},aave);
  assert.equal(late.target.status,'vadeye yetişmez');
  assert.equal(late.target.availableAt,now+11n);
  assert.equal(late.decision,'yerinde kal');
  assert.equal(late.calls,null);
  const lateAave=compareTreasuryOptions(scenario,{...aave,downtime:provider(scenario.due-now+1n)});
  assert.equal(lateAave.aave.status,'vadeye yetişmez');
  assert.equal(lateAave.bestVerifiedSource,'wallet');
  const invalid=compareTreasuryOptions({...scenario,due:now},aave);
  assert.equal(invalid.bestVerifiedSource,null);
  assert.equal(invalid.decision,'veri yetersiz');
});

test('çekim maliyeti avantajı bitirebilir ve çağrı oluşmaz',()=>{
  const q=evaluateEconomicRoute({...scenario,gas:{...scenario.gas,withdrawal:provider([{asset:'AVAX',units:20000000n}])}});
  assert.ok('cost' in q);
  assert.equal(q.decision,'yerinde kal');
  assert.equal(q.net,-12n);
  assert.equal(q.calls,null);
});

test('eksik, yanlış, eski ve teknik girdiler ekonomik yolda kabul edilmez',()=>{
  const poolRead=scenario.poolRead!;
  for (const change of [
    {fx:{DIS:scenario.fx!.DIS}},
    {fx:{...scenario.fx,DIS:{...scenario.fx!.DIS!,validUntil:now}}},
    {gas:{...scenario.gas,withdrawal:undefined}},
    {gas:{...scenario.gas,entry:avax}},
    {gas:{...scenario.gas,outbound:{...avax,kind:'historical',validUntil:null}}},
    {relayFee:{...scenario.relayFee,outbound:{...scenario.relayFee!.outbound!,kind:'fixture'}}},
    {relayFee:{...scenario.relayFee,inbound:undefined}},
    {targetBps:{...scenario.targetBps!,kind:'fixture'}},
    {duration:{...scenario.duration!,kind:'historical',validUntil:null}},
    {poolRead:{...poolRead,value:{...poolRead.value,asset:address(7)}}},
    {poolRead:{...poolRead,value:{...poolRead.value,withdrawable:1n}}},
    {poolRead:{...poolRead,value:{...poolRead.value,quotedAmount:1n}}}
  ] satisfies Partial<RouteEconomics>[]) {
    const q=evaluateEconomicRoute({...scenario,...change});
    assert.equal(q.decision,'veri yetersiz');
    assert.equal(q.calls,null);
  }
});
