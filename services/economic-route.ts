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

export function isRecentRouteBlock(timestamp: bigint, wall: bigint) {
  return timestamp > 0n && timestamp <= wall + 15n && wall - timestamp < 300n;
}

function freshAt<T>(now: bigint, observation: Observation<T> | undefined): observation is Observation<T> & {validUntil:bigint} {
  return !!observation && observation.kind==='verified' && !!observation.source.trim() &&
    observation.observed>=0n && observation.observed<=now && observation.validUntil!==null && observation.validUntil>now;
}

function convertNativeCost(units: bigint, rate: Conversion) {
  return (units*rate.numerator+rate.denominator-1n)/rate.denominator;
}

export function evaluateEconomicRoute(input: RouteEconomics) {
  const {sourceChain,targetChain,vault,token,pool,remoteAsset,amount,now,due,
    sourceBps,targetBps,poolRead,duration,gas,relayFee,fx} = input;
  const insufficient = (reason: string) => ({decision:'veri yetersiz' as const, reason, calls:null});
  const fresh = <T>(o: Observation<T> | undefined) => freshAt(now,o);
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
      total+=convertNativeCost(units,rate.value);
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

const aaveStages = ['approval','supply','withdrawal'] as const;
export interface AaveEconomics {
  reserve?: Observation<{asset:Address; liquidity:bigint; acceptsDeposit:boolean; aprRay:bigint}>;
  /** Time budget for approving, supplying and withdrawing on Fuji. */
  downtime?: Observation<bigint>;
  gas?: Partial<Record<typeof aaveStages[number], Observation<bigint>>>;
}

interface TreasuryOption {
  status: 'doğrulandı' | 'veri yetersiz' | 'vadeye yetişmez';
  gross: bigint | null;
  cost: bigint | null;
  net: bigint | null;
  availableAt: bigint | null;
  reason: string;
}

function assessAave(route: RouteEconomics, aave?: AaveEconomics): TreasuryOption {
  const {amount,now,due,token}=route;
  const {reserve,downtime,gas}=aave??{};
  const missing: TreasuryOption={status:'veri yetersiz',gross:null,cost:null,net:null,availableAt:null,reason:''};
  if (!freshAt(now,reserve) || reserve.value.asset.toLowerCase()!==token.toLowerCase() || reserve.value.aprRay<0n ||
      !reserve.value.acceptsDeposit || reserve.value.liquidity<amount)
    return {...missing,reason:'Güncel Aave rezervi, yatırma veya likidite doğrulanamadı.'};
  const costs=aaveStages.map(stage=>gas?.[stage]);
  const timing=freshAt(now,downtime) && downtime.value>=0n ? downtime.value : null;
  const earliest=timing===null?null:now+timing;
  const earning=earliest===null?null:(earliest<=due?due-earliest:0n);
  const gross=earning===null?null:amount*reserve.value.aprRay*earning/(365n*86400n*10n**27n);
  const availableAt=earliest===null?null:(earliest>due?earliest:due);
  const early=earliest!==null && earliest>due?{...missing,status:'vadeye yetişmez' as const,gross,availableAt,reason:'Aave çekimi ödeme gününe yetişmiyor.'}:null;
  if (!costs.every(value=>freshAt(now,value) && value.value>=0n))
    return early??{...missing,gross,availableAt,reason:'Aave izin, yatırma veya çekim gas tahmini eksik ya da eski.'};
  const fx=route.fx?.AVAX;
  const total=costs.reduce((sum,value)=>sum+value!.value,0n);
  if (total>0n && (!freshAt(now,fx) || fx.value.numerator<=0n || fx.value.denominator<=0n))
    return early??{...missing,gross,availableAt,reason:'Test AVAX/USDC dönüşüm kuru eksik veya eski.'};
  const cost=total===0n?0n:costs.reduce((sum,value)=>sum+convertNativeCost(value!.value,fx!.value),0n);
  if (earliest===null || gross===null) return {...missing,cost,reason:'Aave işlem süresi tahmini eksik veya eski.'};
  if (early) return {...early,cost,net:gross-cost};
  return {status:'doğrulandı',gross,cost,net:gross-cost,availableAt:due,reason:'Aave net tahmini hesaplandı.'};
}

export function compareTreasuryOptions(route: RouteEconomics, aave?: AaveEconomics) {
  const {amount,now,due}=route;
  const valid=amount>0n && due>now;
  const unknown=(reason:string):TreasuryOption=>({status:'veri yetersiz',gross:null,cost:null,net:null,availableAt:null,reason});
  const wallet:TreasuryOption=valid?{status:'doğrulandı',gross:0n,cost:0n,net:0n,availableAt:now,reason:'Cüzdanda anında kullanılabilir.'}:
    unknown('Tutar veya ödeme tarihi geçersiz.');
  const local=valid?assessAave(route,aave):unknown(wallet.reason);
  const cross=evaluateEconomicRoute({...route,sourceBps:{kind:'verified',source:'Cüzdan karşılaştırması',value:0n,observed:now,validUntil:due}});
  const target:TreasuryOption='cost' in cross?{status:cross.returnAt>due?'vadeye yetişmez':'doğrulandı',gross:cross.targetEarnings+cross.cost,
    cost:cross.cost,net:cross.targetEarnings,availableAt:cross.returnAt,reason:cross.returnAt>due?'En erken dönüş ödeme gününden sonra.':'Hedef L1 net tahmini hesaplandı.'}:
    unknown(cross.reason);
  const localNet=local.status==='doğrulandı' && local.net!==null && local.net>0n?local.net:0n;
  const source=localNet>0n?'aave' as const:'wallet' as const;
  const advantage=valid && target.status==='doğrulandı' && target.net!==null ? target.net-localNet:null;
  const decision=target.status==='vadeye yetişmez'?'yerinde kal':advantage===null?'veri yetersiz':advantage>0n?'taşıma öner':'yerinde kal';
  return {amount,due,wallet,aave:local,target,bestVerifiedSource:valid?source:null,advantage,decision,calls:null};
}
