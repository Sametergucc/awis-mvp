import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUsdt, rankUsdtYields, usdt } from './usdt-yield.ts';
import type { YieldSnapshot } from './usdt-yield.ts';
import { estimateUsdtGas } from './usdt-gas.ts';
import type { GasQuote, GasSample } from './usdt-gas.ts';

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

const quote:GasQuote={
  weiPerGas:1000000000n,
  observed:now,
  avax:{answer:15n*10n**8n,decimals:8,observed:now,round:1n,answeredInRound:1n},
  usdt:{answer:1000n,decimals:3,observed:now,round:1n,answeredInRound:1n}
};
const sample:GasSample={
  operation:'Yerel gas örneği',hash:'0x01',block:1n,observed:now-86400n,units:100000n
};
const samples=[sample,sample,{...sample,units:100001n}] as const;

test('üç adımın AVAX gas masrafı kur hassasiyetleriyle USDT alt birimine yukarı yuvarlanır',()=>{
  assert.equal(estimateUsdtGas(quote,samples,now),4501n);
  assert.equal(estimateUsdtGas({...quote,usdt:{...quote.usdt,answer:500n}},samples,now),9001n);
});

test('eski ya da eksik kaynaklar otomatik masraf üretmez ve brüt sıralama mümkün kalır',()=>{
  assert.equal(estimateUsdtGas(quote,undefined,now),undefined);
  assert.equal(estimateUsdtGas({...quote,observed:now-300n},samples,now),undefined);
  assert.equal(estimateUsdtGas({...quote,usdt:{...quote.usdt,observed:now-86400n}},samples,now),undefined);
  assert.equal(estimateUsdtGas({...quote,avax:{...quote.avax,round:2n}},samples,now),undefined);
  assert.equal(estimateUsdtGas({...quote,avax:{...quote.avax,answer:0n}},samples,now),undefined);
  assert.equal(estimateUsdtGas(quote,[sample,sample,{...sample,observed:now-90n*86400n}],now),undefined);
  const available=estimateUsdtGas(quote,samples,now);
  const result=rankUsdtYields(snapshot,amount,30n,now,{aave:available});
  assert.equal(result.basis,'gross');
  assert.equal(result.leaders[0].id,'benqi');
});
