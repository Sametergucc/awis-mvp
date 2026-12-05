import { encodeFunctionData, erc20Abi, isAddressEqual, parseAbi } from 'viem';
import type { Address, PublicClient } from 'viem';
import type { AaveEconomics, Observation } from './economic-route.ts';

const pool='0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40';
const aToken='0x9CFcc1B289E59FBe1E769f020C77315DF8473760';
const dataProvider='0xC65cbd1e309Bf0e841Ee6f6E786480598e6a4014';
const addressProvider='0x07D04EfAAA0Ac69D19d107795aF247C42Eb50F1C';
const abi=parseAbi([
  'function getPool() view returns (address)',
  'function getReserveCaps(address) view returns (uint256 borrowCap, uint256 supplyCap)',
  'function UNDERLYING_ASSET_ADDRESS() view returns (address)',
  // The legacy reserve tuple starts with these three static words.
  'function getReserveData(address) view returns (uint256 configuration, uint128 liquidityIndex, uint128 currentLiquidityRate)',
  'function supply(address,uint256,address,uint16)',
  'function withdraw(address,uint256,address) returns (uint256)'
]);

export async function readAaveFujiMarket(client:PublicClient, token:Address, block:{number:bigint;timestamp:bigint}) {
  const blockNumber=block.number;
  const [registeredPool,asset,[configuration,,aprRay],[,supplyCap],liquidity]=await Promise.all([
    client.readContract({address:addressProvider,abi,functionName:'getPool',blockNumber}),
    client.readContract({address:aToken,abi,functionName:'UNDERLYING_ASSET_ADDRESS',blockNumber}),
    client.readContract({address:pool,abi,functionName:'getReserveData',args:[token],blockNumber}),
    client.readContract({address:dataProvider,abi,functionName:'getReserveCaps',args:[token],blockNumber}),
    client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[aToken],blockNumber})
  ]);
  if (!isAddressEqual(pool,registeredPool) || !isAddressEqual(asset,token)) throw Error('Aave Fuji rezerv kimliği eşleşmedi.');
  const active=(configuration & (1n<<56n))!==0n;
  const frozen=(configuration & (1n<<57n))!==0n;
  const paused=(configuration & (1n<<60n))!==0n;
  return {pool,aToken,asset,aprRay,active,frozen,paused,supplyCap,liquidity,block:blockNumber,observed:block.timestamp};
}

export async function readAaveFuji(client:PublicClient, owner:Address, token:Address, amount:bigint,
  block:{number:bigint;timestamp:bigint}, horizon:bigint) {
  const blockNumber=block.number;
  const [market,wallet,shares,allowance,gasPrice]=await Promise.all([
    readAaveFujiMarket(client,token,block),
    client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[owner],blockNumber}),
    client.readContract({address:aToken,abi:erc20Abi,functionName:'balanceOf',args:[owner],blockNumber}),
    client.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[owner,pool],blockNumber}),
    client.getGasPrice()
  ]);
  const {asset,aprRay,active,frozen,paused,supplyCap,liquidity}=market;
  const price={source:'Fuji eth_gasPrice',observed:BigInt(Math.floor(Date.now()/1000)),value:gasPrice};
  async function estimate(to:Address,data:`0x${string}`) {
    const evidence={account:owner,to,block:blockNumber,source:'Fuji block-pinned eth_estimateGas',gasPrice:price};
    try {
      const units=await client.estimateGas({account:owner,to,data,blockNumber});
      return {...evidence,units,costWei:units*gasPrice};
    } catch {
      return {...evidence,units:null,costWei:null};
    }
  }
  const [approval,supply,withdrawal]=await Promise.all([
    estimate(token,encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[pool,amount]})),
    estimate(pool,encodeFunctionData({abi,functionName:'supply',args:[token,amount,owner,0]})),
    estimate(pool,encodeFunctionData({abi,functionName:'withdraw',args:[token,amount,owner]}))
  ]);
  const observe=<T>(source:string, value:T, observed=block.timestamp):Observation<T>=>({
    kind:'verified',source,value,block:blockNumber,observed,validUntil:block.timestamp+300n
  });
  const reserve=observe('eip155:43113/'+pool+'/AaveV3',{
    asset,liquidity,aprRay,acceptsDeposit:active&&!frozen&&!paused&&wallet>=amount&&(supplyCap===0n||supply.units!==null)
  });
  const gas:AaveEconomics['gas']={};
  for (const [stage,item] of [['approval',approval],['supply',supply],['withdrawal',withdrawal]] as const) {
    if (item.costWei!==null && gasPrice>0n) gas[stage]=observe('Fuji eth_estimateGas + eth_gasPrice',item.costWei,price.observed);
  }
  return {inputs:{reserve,gas} satisfies AaveEconomics,reads:{pool,aToken,asset,active,frozen,paused,supplyCap,liquidity,wallet,shares,allowance},
    estimates:{approval,supply,withdrawal},grossAtQuotedApr:amount*aprRay*horizon/(365n*86400n*10n**27n)};
}
