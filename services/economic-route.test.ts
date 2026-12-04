import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateEconomicRoute} from './economic-route.ts';
import type {Charge, Observation, RouteEconomics} from './economic-route.ts';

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
