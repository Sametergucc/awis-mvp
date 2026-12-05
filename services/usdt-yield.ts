import { createPublicClient, erc20Abi, http, isAddressEqual, parseAbi, parseUnits } from 'viem';
import type { Address } from 'viem';
import { estimateUsdtGas, gasPriceFeeds, priceFeedAbi } from './usdt-gas.ts';
import type { FeedReading, GasQuote } from './usdt-gas.ts';
import { gasSamples } from './usdt-gas-samples.ts';

export const usdt='0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7';
const rpc='https://api.avax.network/ext/bc/C/rpc';
const aaveProvider='0x243Aa95cAC2a25651eda86e80bEe66114413c43b';
const benqiController='0x486Af39519B4Dc9a7fCcd318217352830E8AD9b4';
export const usdtPools = [
  {id:'aave',name:'Aave V3',address:'0x794a61358D6845594F94dc1DB02A252b5b4814aD',source:'Aave getReserveData'},
  {id:'benqi',name:'BENQI qiUSDTn',address:'0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF',source:'BENQI supplyRatePerTimestamp'}
] as const;
export type PoolId = typeof usdtPools[number]['id'];
interface Market {
  asset:Address;
  aprRay:bigint;
  cash:bigint;
  acceptsSupply:boolean;
  supplyRoom:bigint|null;
}
export interface YieldSnapshot {
  block:bigint;
  observed:bigint;
  markets:Partial<Record<PoolId, Market>>;
  gasQuote?:GasQuote;
}
type Pool = typeof usdtPools[number];
type RankedPool = Pool & {market:Market;gross:bigint;net:bigint|null;reason?:never};
type SkippedPool = Pool & {market?:Market;gross?:never;net?:never;reason:string};

const year=365n*86400n;
const ray=10n**27n;
const ageLimit=300n;
const tokenUnit=10n**6n;
const abi=parseAbi([
  // The first three fields of Aave's static reserve tuple.
  'function getReserveData(address asset) view returns (uint256 configuration, uint128 index, uint128 currentLiquidityRate)',
  'function getReserveTokensAddresses(address) view returns (address aToken, address stableDebtToken, address variableDebtToken)',
  'function UNDERLYING_ASSET_ADDRESS() view returns (address)',
  'function getReserveCaps(address) view returns (uint256 borrowCap, uint256 supplyCap)',
  'function getATokenTotalSupply(address) view returns (uint256)',
  'function getVirtualUnderlyingBalance(address) view returns (uint128)',
  'function underlying() view returns (address)',
  'function supplyRatePerTimestamp() view returns (uint256)',
  'function getCash() view returns (uint256)',
  'function markets(address) view returns (bool listed, uint256 factor, bool rewarded)',
  'function mintGuardianPaused(address) view returns (bool)'
]);

export async function readUsdtYields(url=rpc):Promise<YieldSnapshot> {
  const client=createPublicClient({transport:http(url,{timeout:10000,retryCount:0})});
  const [chain,head]=await Promise.all([client.getChainId(),client.getBlock()]);
  if (chain!==43114) throw Error('Avalanche C-Chain RPC ağ kimliği uyuşmuyor.');
  const blockNumber=head.number;
  const decimals=await client.readContract({address:usdt,abi:erc20Abi,functionName:'decimals',blockNumber});
  if (decimals!==6) throw Error('USDT token hassasiyeti uyuşmuyor.');

  async function readAave():Promise<Market> {
    const address=usdtPools[0].address;
    const [[flags,,aprRay],[aToken],[,cap],total,virtualCash]=await Promise.all([
      client.readContract({address,abi,functionName:'getReserveData',args:[usdt],blockNumber}),
      client.readContract({address:aaveProvider,abi,functionName:'getReserveTokensAddresses',args:[usdt],blockNumber}),
      client.readContract({address:aaveProvider,abi,functionName:'getReserveCaps',args:[usdt],blockNumber}),
      client.readContract({address:aaveProvider,abi,functionName:'getATokenTotalSupply',args:[usdt],blockNumber}),
      client.readContract({address,abi,functionName:'getVirtualUnderlyingBalance',args:[usdt],blockNumber})
    ]);
    const [asset,cash]=await Promise.all([
      client.readContract({address:aToken,abi,functionName:'UNDERLYING_ASSET_ADDRESS',blockNumber}),
      client.readContract({address:usdt,abi:erc20Abi,functionName:'balanceOf',args:[aToken],blockNumber})
    ]);
    const acceptsSupply=(flags&(1n<<56n))!==0n && (flags&((1n<<57n)|(1n<<60n)))===0n;
    return {asset,aprRay,cash:cash<virtualCash?cash:virtualCash,acceptsSupply,supplyRoom:cap===0n?null:cap*tokenUnit-total};
  }

  async function readBenqi():Promise<Market> {
    const address=usdtPools[1].address;
    const [asset,rate,cash,[listed],paused]=await Promise.all([
      client.readContract({address,abi,functionName:'underlying',blockNumber}),
      client.readContract({address,abi,functionName:'supplyRatePerTimestamp',blockNumber}),
      client.readContract({address,abi,functionName:'getCash',blockNumber}),
      client.readContract({address:benqiController,abi,functionName:'markets',args:[address],blockNumber}),
      client.readContract({address:benqiController,abi,functionName:'mintGuardianPaused',args:[address],blockNumber})
    ]);
    return {asset,aprRay:rate*year*10n**9n,cash,acceptsSupply:listed&&!paused,supplyRoom:null};
  }

  async function readFeed(address:Address):Promise<FeedReading> {
    const [decimals,[round,answer,,observed,answeredInRound]]=await Promise.all([
      client.readContract({address,abi:priceFeedAbi,functionName:'decimals',blockNumber}),
      client.readContract({address,abi:priceFeedAbi,functionName:'latestRoundData',blockNumber})
    ]);
    return {decimals,round,answer,observed,answeredInRound};
  }

  async function readGasQuote():Promise<GasQuote> {
    const observed=BigInt(Math.floor(Date.now()/1000));
    const [weiPerGas,avax,usdt]=await Promise.all([
      client.getGasPrice(),readFeed(gasPriceFeeds.avax),readFeed(gasPriceFeeds.usdt)
    ]);
    return {weiPerGas,observed,avax,usdt};
  }

  const [aave,benqi,gas]=await Promise.allSettled([readAave(),readBenqi(),readGasQuote()]);
  const markets:YieldSnapshot['markets']={};
  if(aave.status==='fulfilled') markets.aave=aave.value;
  if(benqi.status==='fulfilled') markets.benqi=benqi.value;
  if(!markets.aave&&!markets.benqi) throw Error('USDT havuz verileri okunamadı.');
  return {block:blockNumber,observed:head.timestamp,markets,gasQuote:gas.status==='fulfilled'?gas.value:undefined};
}

export function automaticUsdtCost(snapshot:YieldSnapshot, id:PoolId, now:bigint) {
  return estimateUsdtGas(snapshot.gasQuote,gasSamples[id],now);
}

export function parseUsdt(value:string):bigint|null {
  const normalized=value.trim().replace(',','.');
  return /^\d{1,12}(\.\d{1,6})?$/.test(normalized)?parseUnits(normalized,6):null;
}

export function rankUsdtYields(snapshot:YieldSnapshot, amount:bigint, days:bigint, now:bigint, costs:Partial<Record<PoolId,bigint>>={}) {
  if(amount<=0n || days<1n || days>365n) throw Error('Pozitif bir USDT tutarı ve 1–365 gün girin.');
  const fresh=snapshot.observed<=now && now-snapshot.observed<ageLimit;
  const rows=usdtPools.map((pool):RankedPool|SkippedPool=>{
    const market=snapshot.markets[pool.id];
    if(!fresh) return {...pool,reason:'Gözlem güncel değil.',market};
    if(!market || !isAddressEqual(market.asset,usdt)) return {...pool,reason:'USDT rezervi doğrulanamadı.',market};
    const gross=amount*market.aprRay*days*86400n/(year*ray);
    if(!market.acceptsSupply || (market.supplyRoom!==null && market.supplyRoom<amount))
      return {...pool,reason:'Bu tutar için yatırma uygunluğu doğrulanamadı.',market};
    if(market.cash<amount+gross) return {...pool,reason:'Anlık likidite tahmini geri dönüşü karşılamıyor.',market};
    const cost=costs[pool.id];
    return {...pool,market,gross,net:cost===undefined || cost<0n?null:gross-cost};
  });
  const eligible=rows.filter((row):row is RankedPool=>row.gross!==undefined);
  const netRanking=eligible.length>0 && eligible.every(row=>row.net!==null);
  const score=(row:RankedPool)=>netRanking?(row.net??row.gross):row.gross;
  const ranked=eligible.sort((a,b)=>score(a)>score(b)?-1:score(a)<score(b)?1:a.id.localeCompare(b.id));
  const top=ranked[0];
  const leaders=top && (!netRanking || score(top)>0n)?ranked.filter(row=>score(row)===score(top)):[];
  return {basis:netRanking?'net' as const:'gross' as const,rows,ranked,leaders,
    stay:netRanking && !!top && score(top)<=0n};
}
