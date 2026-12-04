import { isAddress } from 'viem';
import type { Address } from 'viem';
import { decide } from './decision.ts';
import type { Scenario } from './decision.ts';

export interface Observation<T> {
  value: T;
  source: string;
  observed: bigint;
  /** Exclusive UTC epoch seconds. Historical receipts have no forecast validity. */
  validUntil: bigint | null;
  kind: 'verified' | 'historical' | 'fixture';
  block?: bigint;
}

export const costStages = ['approval', 'outbound', 'entry', 'exit', 'inbound', 'withdrawal'] as const;
type Stage = typeof costStages[number];
type Asset = 'AVAX' | 'DIS' | 'USDC';
export interface Charge { asset: Asset; units: bigint }
interface Conversion { numerator: bigint; denominator: bigint }
export interface PoolRead {
  asset: Address;
  withdrawable: bigint;
  maxDeposit: bigint;
  previewShares: bigint;
  /** The exact deposit amount passed to previewDeposit. */
  quotedAmount: bigint;
}
export interface RouteEconomics {
  sourceChain: number; targetChain: number; vault: Address; token: Address;
  remoteAsset: Address; pool: Address; amount: bigint; now: bigint; due: bigint;
  sourceBps?: Observation<bigint>;
  targetBps?: Observation<bigint>;
  poolRead?: Observation<PoolRead>;
  duration?: Observation<{outbound: bigint; inbound: bigint; idle: bigint}>;
  gas?: Partial<Record<Stage, Observation<readonly Charge[]>>>;
  /** Treasury fees. Relayer-paid gas is historical evidence and stays outside this forecast. */
  relayFee?: Partial<Record<'outbound' | 'inbound', Observation<readonly Charge[]>>>;
  /** USDC base units per one native base unit for the specific test route. */
  fx?: Partial<Record<'AVAX' | 'DIS', Observation<Conversion>>>;
}

export function evaluateEconomicRoute(input: RouteEconomics) {
  const {sourceChain,targetChain,vault,token,pool,remoteAsset,amount,now,due,
    sourceBps,targetBps,poolRead,duration,gas,relayFee,fx} = input;
  const insufficient = (reason: string) => ({decision:'veri yetersiz' as const, reason, calls:null});
  const fresh = <T>(o: Observation<T> | undefined): o is Observation<T> & {validUntil:bigint} =>
    !!o && o.kind==='verified' && !!o.source.trim() && o.observed>=0n && o.observed<=now &&
    o.validUntil!==null && o.validUntil>now;
  if (sourceChain===targetChain || amount<=0n || due<=now || ![vault,token,pool,remoteAsset].every(v=>isAddress(v) && BigInt(v)!==0n))
    return insufficient('Rota, tutar veya vade geçersiz.');
  if (!fresh(sourceBps) || !fresh(targetBps))
    return insufficient('Doğrulanmış ve güncel getiri verisi eksik.');
  if (!fresh(poolRead) || poolRead.value.asset.toLowerCase()!==remoteAsset.toLowerCase() ||
      poolRead.value.quotedAmount!==amount || poolRead.value.withdrawable<amount ||
      poolRead.value.maxDeposit<amount || poolRead.value.previewShares<=0n)
    return insufficient('Havuz varlığı, tutara özel pay önizlemesi veya kullanılabilir likidite doğrulanamadı.');
  if (!fresh(duration)) return insufficient('Geçerli gidiş-dönüş süre tahmini eksik.');

  let expiry = due;
  let oldest = now;
  function use(o: Observation<unknown> & {validUntil:bigint}) {
    if (o.validUntil<expiry) expiry=o.validUntil;
    if (o.observed<oldest) oldest=o.observed;
  }
  for (const o of [sourceBps,targetBps,poolRead,duration]) use(o);
  const fees: Scenario['fees'] = {};
  for (const stage of costStages) {
    const estimate=gas?.[stage];
    const relay=stage==='outbound'||stage==='inbound' ? relayFee?.[stage] : undefined;
    if (!fresh(estimate) || (!estimate.value.length && stage!=='approval'))
      return insufficient(stage+' gas tahmini eksik veya eski.');
    const native = ['entry','exit'].includes(stage) ? 'DIS' : 'AVAX';
    if (estimate.value.some(charge=>charge.asset!==native))
      return insufficient(stage+' gas varlığı ağ ile uyuşmuyor.');
    const charges=[...estimate.value];
    use(estimate);
    if (stage==='outbound' || stage==='inbound') {
      if (!fresh(relay)) return insufficient(stage+' relayer ücret teklifi eksik veya eski.');
      charges.push(...relay.value);
      use(relay);
    }
    let total=0n;
    for (const {asset,units} of charges) {
      if (units<0n) return insufficient(stage+' ücret tutarı geçersiz.');
      if (asset==='USDC' || units===0n) {total+=units;continue;}
      const rate=fx?.[asset];
      if (!fresh(rate) || rate.value.numerator<=0n || rate.value.denominator<=0n)
        return insufficient(asset+'/USDC dönüşüm kuru eksik veya eski.');
      const {numerator,denominator}=rate.value;
      total+=(units*numerator+denominator-1n)/denominator;
      use(rate);
    }
    fees[stage]={units:total,asset:'USDC',numerator:1n,denominator:1n,
      source:estimate.source+(relay?' + '+relay.source:''),observed:estimate.observed};
  }
  const result=decide({sourceChain,targetChain,vault,token,pool,amount,now,due,expires:expiry,
    maxAge:expiry-oldest-1n,observed:targetBps.observed,rateSource:targetBps.source,
    minShares:poolRead.value.previewShares,sourceBps:sourceBps.value,targetBps:targetBps.value,
    outboundSeconds:duration.value.outbound,inboundSeconds:duration.value.inbound,
    idleSeconds:duration.value.idle,fees});
  if ('cost' in result) return {...result, observationTime:oldest, evidence:input, calls:null};
  return insufficient(result.reason);
}
