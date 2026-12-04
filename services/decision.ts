import { encodeFunctionData, isAddress, keccak256, parseAbi, stringToHex } from 'viem';
import type { Address } from 'viem';

// FX numerator/denominator converts one fee-asset base unit to token base units.
type Fee = { units: bigint; asset: string; numerator: bigint; denominator: bigint; source: string; observed: bigint };
const requiredLegs = ['outbound', 'entry', 'exit', 'inbound'] as const;
const optionalLegs = ['approval', 'withdrawal'] as const;
const legs = [...requiredLegs, ...optionalLegs] as const;
export interface Scenario {
  sourceChain: number; targetChain: number; vault: Address; token: Address; pool: Address;
  amount: bigint; minShares: bigint; now: bigint; due: bigint; expires: bigint;
  observed: bigint; maxAge: bigint; rateSource: string; sourceBps: bigint; targetBps: bigint;
  outboundSeconds: bigint; inboundSeconds: bigint; idleSeconds: bigint;
  fees: Partial<Record<typeof legs[number], Fee>>;
}

const scale = 365n * 86400n * 10000n;
const ceil = (n: bigint, d: bigint) => (n + d - 1n) / d;
const abi = parseAbi([
  'function approveQuote(bytes32 recordId,address token,address pool,uint256 amount,uint256 minShares,uint256 expiry)',
  'function executeQuote(bytes32 recordId,address token,address pool,uint256 amount,uint256 minShares,uint256 expiry)'
]);
function canonical(value: unknown): string {
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (value !== null && typeof value === 'object') {
    return '{' + Object.entries(value).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key,v]) => JSON.stringify(key) + ':' + canonical(v)).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function decide(s: Scenario) {
  const record = canonical(s);
  const id = keccak256(stringToHex('awis-quote-v1:' + record));
  const base = {id, record, warning:'APR, gas maliyeti ve teslim süresi değişebilir.'};
  const insufficient = (reason: string) => ({...base, decision:'veri yetersiz' as const, reason,
    net:null, breakEvenSeconds:null, returnAt:null, calls:null});
  const fresh = (t: bigint) => t >= 0n && t <= s.now && s.now - t <= s.maxAge;
  if (![s.sourceChain,s.targetChain].every(n => Number.isSafeInteger(n) && n > 0) ||
      ![s.token,s.pool,s.vault].every(a => isAddress(a) && BigInt(a) !== 0n) ||
      !s.rateSource.trim() || !fresh(s.observed) || s.expires <= s.now || s.due <= s.now ||
      s.amount <= 0n || s.minShares <= 0n ||
      [s.sourceBps,s.targetBps,s.outboundSeconds,s.inboundSeconds,s.idleSeconds].some(n => n < 0n))
    return insufficient('Teklif verisi eksik, geçersiz veya eski.');
  let cost = 0n;
  let expiry = [s.expires,s.observed + s.maxAge + 1n].reduce((a,b) => a < b ? a : b);
  for (const leg of legs) {
    const f = s.fees[leg];
    if (!f && (leg === 'approval' || leg === 'withdrawal')) continue;
    if (!f || !f.source.trim() || !f.asset.trim() || !fresh(f.observed) || f.units < 0n || f.numerator <= 0n || f.denominator <= 0n)
      return insufficient(leg + ' maliyeti veya dönüşüm verisi eksik/eski.');
    cost += ceil(f.units * f.numerator, f.denominator);
    const staleAt = f.observed + s.maxAge + 1n;
    if (staleAt < expiry) expiry = staleAt;
  }
  const downtime = s.outboundSeconds + s.inboundSeconds + s.idleSeconds;
  const horizon = s.due - s.now;
  const earning = horizon > downtime ? horizon - downtime : 0n;
  const returnAt = s.now + downtime + earning;
  const sourceInterest = s.amount * s.sourceBps * horizon;
  const targetInterest = s.amount * s.targetBps * earning;
  const delta = targetInterest - sourceInterest;
  const net = (delta >= 0n ? delta / scale : -ceil(-delta,scale)) - cost;
  const spread = s.amount * (s.targetBps - s.sourceBps);
  // Earliest feasible round trip whose incremental proceeds cover all costs.
  const atMinimum = s.amount * s.sourceBps * downtime + cost * scale;
  const breakEvenSeconds = atMinimum === 0n ? downtime : spread > 0n ? downtime + ceil(atMinimum,spread) : null;
  const move = net > 0n && returnAt <= s.due;
  // Latest start must still have time to complete the trip profitably.
  if (move && spread > 0n) {
    const needed = downtime + ceil(atMinimum + scale,spread);
    const lastExclusive = s.due - needed + 1n;
    if (lastExclusive < expiry) expiry = lastExclusive;
  }
  const args = [id,s.token,s.pool,s.amount,s.minShares,expiry] as const;
  // Phase 2 vault supports only its immutable local pool. Cross-chain execution starts in Phase 4.
  const calls = move && s.sourceChain === s.targetChain ? {
    chainId:s.sourceChain, to:s.vault,
    approve:encodeFunctionData({abi,functionName:'approveQuote',args}),
    execute:encodeFunctionData({abi,functionName:'executeQuote',args})
  } : null;
  return {...base, decision:move ? 'taşıma öner' as const : 'yerinde kal' as const,
    reason:returnAt > s.due ? 'En erken dönüş ödeme gününden sonra.' : move ? 'Tahmini net fark pozitif.' : 'Tahmini net avantaj yok.',
    cost, net, sourceEarnings:sourceInterest / scale, targetEarnings:targetInterest / scale - cost,
    breakEvenSeconds, returnAt, expiry, calls};
}

// Public network observations may be incomplete. Preserve unknowns before valuation.
export function evaluateObservedRoute(s: Partial<Scenario>, withdrawable: bigint | null) {
  if (withdrawable === null || s.amount === undefined || withdrawable < s.amount ||
      s.targetBps === undefined || !s.fees?.outbound || !s.fees?.inbound ||
      s.outboundSeconds === undefined || s.inboundSeconds === undefined)
    return {decision:'veri yetersiz',reason:'Piyasa oranı, doğrulanmış gidiş-dönüş süresi, maliyet/kurlar ve çekilebilir likidite birlikte gerekli.'};
  const keys: (keyof Scenario)[] = ['sourceChain','targetChain','vault','token','pool','minShares','now','due','expires','observed','maxAge','rateSource','sourceBps','idleSeconds'];
  if(keys.some(k=>s[k]===undefined)) return {decision:'veri yetersiz',reason:'Teklif girdileri eksik.'};
  return decide(s as Scenario);
}

