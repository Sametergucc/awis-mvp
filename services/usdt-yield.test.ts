import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUsdt, rankUsdtYields, usdt } from './usdt-yield.ts';
import type { YieldSnapshot } from './usdt-yield.ts';

const now=1800000000n;
const amount=1000000000n;
const aave={asset:usdt,aprRay:4n*10n**25n,cash:10n*amount,acceptsSupply:true,supplyRoom:null} as const;
const snapshot:YieldSnapshot={block:1n,observed:now,markets:{aave,benqi:{...aave,aprRay:6n*10n**25n}}};

test('vade ve havuz masrafı tahmini net lideri değiştirir',()=>{
  const costs={aave:0n,benqi:1000000n};
  assert.equal(rankUsdtYields(snapshot,amount,7n,now,costs).leaders[0].id,'aave');
  assert.equal(rankUsdtYields(snapshot,amount,30n,now,costs).leaders[0].id,'benqi');
  const gross=rankUsdtYields(snapshot,amount,30n,now,{aave:0n});
  assert.equal(gross.basis,'gross');
  assert.equal(gross.leaders[0].gross,4931506n);
  const highCosts=rankUsdtYields(snapshot,amount,7n,now,{aave:2000000n,benqi:2000000n});
  assert.equal(highCosts.stay,true);
  assert.equal(highCosts.leaders.length,0);
});

test('güncel olmayan, farklı tokenlı veya likiditesi yetersiz havuz sıralamaya girmez',()=>{
  assert.equal(rankUsdtYields(snapshot,amount,30n,now+300n).leaders.length,0);
  const limited:YieldSnapshot={...snapshot,markets:{aave,benqi:{...aave,cash:amount}}};
  assert.deepEqual(rankUsdtYields(limited,amount,30n,now).ranked.map(row=>row.id),['aave']);
  const mismatched:YieldSnapshot={...snapshot,markets:{aave:{...aave,asset:'0x0000000000000000000000000000000000000001'}}};
  assert.equal(rankUsdtYields(mismatched,amount,30n,now).leaders.length,0);
  assert.throws(()=>rankUsdtYields(snapshot,amount,0n,now));
  assert.equal(parseUsdt('0,000001'),1n);
  assert.equal(parseUsdt('0.0000001'),null);
});
