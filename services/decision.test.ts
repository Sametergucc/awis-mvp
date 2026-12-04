import test from 'node:test';
import assert from 'node:assert/strict';
import type {Address} from 'viem';
import type {Scenario} from './decision.ts';
import {decide} from './decision.ts';
const day = 86400n;
const now = 100000n;
const address = (i:number):Address => `0x${String(i).padStart(40,'0')}`;
const fee = {units:1000000n,asset:'fixture gas',numerator:3n,denominator:2n,source:'fixture FX',observed:now};
const fees = Object.fromEntries(['outbound','entry','exit','inbound'].map(k => [k, fee]));
const s: Scenario = {sourceChain:31337,targetChain:31337,vault:address(1),pool:address(2),token:address(3),
  amount:10000n*1000000n,minShares:1n,now,due:now+30n*day,expires:now+300n,
  observed:now,maxAge:600n,rateSource:'fixture APR',sourceBps:500n,targetBps:800n,
  outboundSeconds:3600n,inboundSeconds:3600n,idleSeconds:0n,fees};
test('uzun vade, kur dönüşümü ve deterministik çağrı', () => {
  const q = decide(s);
  assert.equal(q.decision,'taşıma öner');
  assert.equal(q.cost,6000000n);
  assert.equal(q.returnAt,s.due);
  assert.ok(q.net !== null && q.net > 0n && q.breakEvenSeconds !== null && q.breakEvenSeconds < 30n*day && q.calls?.execute);
  assert.deepEqual(q,decide({...s,fees:{...fees}}));
  const edited=decide({...s,minShares:2n});
  assert.ok(edited.calls);
  assert.notEqual(q.calls.approve,edited.calls.approve);
  assert.equal(decide({...s,targetChain:779672}).calls,null);
});
test('kısa vade, geç dönüş ve başa baş olmayan rota', () => {
  for (const change of [{due:now+day},{due:now+60n},{targetBps:400n}]) {
    const q = decide({...s,...change});
    assert.equal(q.decision,'yerinde kal');
    assert.equal(q.calls,null);
  }
  assert.equal(decide({...s,targetBps:400n}).breakEvenSeconds,null);
  assert.equal(decide({...s,due:now+60n}).returnAt,now+7200n);
});
test('eski veri ve eksik dönüş maliyeti', () => {
  for (const change of [{observed:0n},{fees:{...fees,inbound:undefined}},{expires:now}]) {
    const q = decide({...s,...change});
    assert.equal(q.decision,'veri yetersiz');
    assert.equal(q.calls,null);
  }
});
