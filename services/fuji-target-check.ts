import { createPublicClient, erc20Abi, erc4626Abi, http, isAddressEqual, parseAbi, zeroAddress } from 'viem';
import { isRecentRouteBlock } from './economic-route.ts';
import route from './route.json' with { type: 'json' };
import type { Address } from 'viem';

const fujiToken=route.token as Address;
const dispatchToken='0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99';
const home='0xfb1EaDC07C1c32DB63615D59a22aA59935F39c08';
const fujiWarp='0x7fc93d85c6d62c5b2ac0b519c87010ea5294012d1e407030d6acd0021cac10d5';
const dispatchWarp='0x9f3be606497285d0ffbb5ac9ba24aa60346a9b1812479ed66cb329f394a4b1c7';
const warp='0x0200000000000000000000000000000000000005';
const aavePool='0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40';
const factory='0xc344A904BFd1E11AD58a18847940637C35f28ce4';
const owner='0xe5a5fD12e3f9360838A5FD36372499db5999C041';
const amount=100000n;
const abi=parseAbi([
  'function getBlockchainID() view returns (bytes32)',
  'function tokenAddress() view returns (address)',
  'function tokenHomeAddress() view returns (address)',
  'function tokenHomeBlockchainID() view returns (bytes32)',
  'function isCollateralized() view returns (bool)',
  'function transferredBalances(bytes32,address) view returns (uint256)',
  'function POOL() view returns (address)',
  'function getStataToken(address) view returns (address)',
  'function createStataTokens(address[]) returns (address[])'
]);
const fuji=createPublicClient({transport:http(process.env.FUJI_RPC_URL || 'https://avalanche-fuji-c-chain-rpc.publicnode.com',{timeout:9000,retryCount:0})});
const dispatch=createPublicClient({transport:http(process.env.DISPATCH_RPC_URL || 'https://subnets.avax.network/dispatch/testnet/rpc',{timeout:9000,retryCount:0})});

async function readFuji() {
  const [chain,block]=await Promise.all([fuji.getChainId(),fuji.getBlock()]);
  if(chain!==43113) throw new Error('Fuji zincir kimliği eşleşmedi.');
  const blockNumber=block.number;
  const [warpId,underlying,backing,decimals,pool,vault]=await Promise.all([
    fuji.readContract({address:warp,abi,functionName:'getBlockchainID',blockNumber}),
    fuji.readContract({address:home,abi,functionName:'tokenAddress',blockNumber}),
    fuji.readContract({address:home,abi,functionName:'transferredBalances',args:[dispatchWarp,dispatchToken],blockNumber}),
    fuji.readContract({address:fujiToken,abi:erc20Abi,functionName:'decimals',blockNumber}),
    fuji.readContract({address:factory,abi,functionName:'POOL',blockNumber}),
    fuji.readContract({address:factory,abi,functionName:'getStataToken',args:[fujiToken],blockNumber})
  ]);
  if(warpId!==fujiWarp || !isAddressEqual(underlying,fujiToken) || !isAddressEqual(pool,aavePool) || decimals!==6)
    throw new Error('Fuji Warp, dayanak token veya Aave pazarı eşleşmedi.');
  if(vault===zeroAddress) {
    const { result }=await fuji.simulateContract({address:factory,abi,functionName:'createStataTokens',
      args:[[fujiToken]],account:owner,blockNumber});
    if(result.length!==1 || result[0]===zeroAddress) throw new Error('Aave fabrika simülasyonu adres üretmedi.');
    return {chain,block:blockNumber,timestamp:block.timestamp,warpId,home,underlying,backing,pool,factory,
      adapter:{status:'simulation-only' as const,simulatedAddress:result[0]}};
  }
  const location={address:vault,abi:erc4626Abi,blockNumber};
  const [asset,shares,maxDeposit]=await Promise.all([
    fuji.readContract({...location,functionName:'asset'}),
    fuji.readContract({...location,functionName:'previewDeposit',args:[amount]}),
    fuji.readContract({...location,functionName:'maxDeposit',args:[owner]})
  ]);
  const redemption=await fuji.readContract({...location,functionName:'previewRedeem',args:[shares]});
  return {chain,block:blockNumber,timestamp:block.timestamp,warpId,home,underlying,backing,pool,factory,
    adapter:{status:'registered' as const,address:vault,asset,shares,maxDeposit,redemption,
      compatible:isAddressEqual(asset,fujiToken)&&maxDeposit>=amount&&shares>0n&&redemption>0n}};
}

async function readDispatch() {
  const [chain,block]=await Promise.all([dispatch.getChainId(),dispatch.getBlock()]);
  if(chain!==779672) throw new Error('Dispatch zincir kimliği eşleşmedi.');
  const blockNumber=block.number;
  const [warpId,registeredHome,registeredWarp,backed,decimals,ownerBalance]=await Promise.all([
    dispatch.readContract({address:warp,abi,functionName:'getBlockchainID',blockNumber}),
    dispatch.readContract({address:dispatchToken,abi,functionName:'tokenHomeAddress',blockNumber}),
    dispatch.readContract({address:dispatchToken,abi,functionName:'tokenHomeBlockchainID',blockNumber}),
    dispatch.readContract({address:dispatchToken,abi,functionName:'isCollateralized',blockNumber}),
    dispatch.readContract({address:dispatchToken,abi:erc20Abi,functionName:'decimals',blockNumber}),
    dispatch.readContract({address:dispatchToken,abi:erc20Abi,functionName:'balanceOf',args:[owner],blockNumber})
  ]);
  return {chain,block:blockNumber,timestamp:block.timestamp,warpId,token:dispatchToken,registeredHome,registeredWarp,
    backed,decimals,ownerBalance,compatible:warpId===dispatchWarp && registeredWarp===fujiWarp &&
      isAddressEqual(registeredHome,home) && backed && decimals===6};
}

const [target,source]=await Promise.allSettled([readFuji(),readDispatch()]);
const now=BigInt(Math.floor(Date.now()/1000));
const reasons=['Ters rota kasaları ve iki yönlü teslimat henüz doğrulanmadı.'];
if(source.status==='rejected') reasons.push('Dispatch okuması tamamlanamadı.');
else {
  if(!isRecentRouteBlock(source.value.timestamp,now)) reasons.push('Dispatch kaynak blok zamanı eski.');
  if(!source.value.compatible) reasons.push('Dispatch token ve ICTT kimliği eşleşmedi.');
  if(source.value.ownerBalance<amount) reasons.push('Hazine adresinde yeterli sarılı test USDC yok.');
}
if(target.status==='rejected') reasons.push('Fuji okuması tamamlanamadı.');
else {
  if(!isRecentRouteBlock(target.value.timestamp,now)) reasons.push('Fuji hedef blok zamanı eski.');
  if(target.value.adapter.status==='simulation-only') reasons.push('Aave StataToken kaydı henüz zincirde yok.');
  else if(!target.value.adapter.compatible) reasons.push('Kayıtlı StataToken varlığı veya önizlemesi uyuşmuyor.');
}
const view=<T>(result:PromiseSettledResult<T>)=>result.status==='fulfilled' ? result.value :
  {error:result.reason instanceof Error?result.reason.name:'Error'};
console.log(JSON.stringify({route:'Dispatch → Fuji Aave → Dispatch',mode:'read-only',observed:now,
  amount,owner,source:view(source),target:view(target),calls:null,reasons},(_,v)=>typeof v==='bigint'?String(v):v,2));
if(source.status==='rejected'||target.status==='rejected') process.exitCode=1;
