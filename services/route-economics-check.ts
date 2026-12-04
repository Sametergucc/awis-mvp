import { createPublicClient, http, erc20Abi, erc4626Abi, parseAbi, encodeFunctionData, isAddress, isAddressEqual, parseEventLogs } from 'viem';
import type { Address, Hex } from 'viem';
import deployments from '../apps/web/public/testnet-deployments.json' with {type:'json'};
import route from './route.json' with {type:'json'};
import { compareTreasuryOptions, evaluateEconomicRoute, isRecentRouteBlock } from './economic-route.ts';
import { readAaveFuji } from './aave-fuji-observation.ts';
import { routeAbi } from './chain-io.ts';
import type { Observation, PoolRead, RouteEconomics } from './economic-route.ts';

const vault = deployments[43113].address as Hex;
const remote = deployments[779672].address as Hex;
const pool = vault; // The same numeric address on Dispatch hosts the technical pool.
const token = route.token as Hex;
const remoteAsset = '0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99';
const amount = 100000n;
const owner = '0xe5a5fD12e3f9360838A5FD36372499db5999C041';
const messenger='0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf';
const teleporterAbi=parseAbi([
  'event SendCrossChainMessage(bytes32 indexed messageID, bytes32 indexed destinationBlockchainID, (uint256 messageNonce, address originSenderAddress, bytes32 destinationBlockchainID, address destinationAddress, uint256 requiredGasLimit, address[] allowedRelayerAddresses, (uint256 receivedMessageNonce, address relayerRewardAddress)[] receipts, bytes message) message, (address feeTokenAddress, uint256 amount) feeInfo)'
]);
const fuji = createPublicClient({transport:http(process.env.FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc',{retryCount:0,timeout:12000})});
const dispatch = createPublicClient({transport:http(process.env.DISPATCH_RPC_URL || 'https://subnets.avax.network/dispatch/testnet/rpc',{retryCount:0,timeout:12000})});

// Receipt references from settled 0.1 test USDC round trips.
const receipts = [
  {
    name:'manual',
    approval:'0x97af68192e34dbe642667af7d14060ddcd1f5c929b60eff4e741a46cdcb6a9f5',
    outbound:'0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab',
    command:'0xcd9d5a6a1bf163ce230d321157af62463651d2a430458716bd279c1f74ef2faf',
    delivery:'0x77f564d3150ad0f4ff2ae6b6a582ca35a73b5f12b830bb8613afdd6847f22c40',
    entry:'0x4c0462358e61c72a450516724c3dc1d15d1addaacecb2f582e2634c3f88fb42c',
    exitAndReturn:'0x76c1874687bb6375d18857c43074a18aa2ccf34d67fc54d7bd042a5688f610ef',
    returnDelivery:'0x34408de781c48cbf99e792526cce90101046528a316c3c92b7b434cc3acd42b2',
    withdrawal:'0x93a1f16931bd0a9ba49642a8c658873cef5fa537f5928c0f9576c3949f61f765'
  },
  {
    name:'operator-fixture',
    approval:'0xa43a7e5d5908a2473c740322143d0df7d36864afaeb575f8331fca58cc467bcb',
    outbound:'0x09f4222cf7908cb9f495457a38dd42c8340b4ae89143ae0207e66d1f29d327fb',
    command:'0xd05f0f36e22fc308419c4e15faf054e655f18522b86741abc39b146f22501517',
    delivery:'0x2b1cbbf373bf6c84440b75ea0ebab7da95b2207e0c70c7c704109b5ec239a99c',
    entry:'0x60741a3da5d25fe0d1051b0625c88c619e66fe007048910f96fbb03dcd86774c',
    exitAndReturn:'0xf1fa1dd7531b7038f3402364c0fb8263de207784700c8cb420487d84e63ea11e',
    returnDelivery:'0x7926b66276efa429bec8ef80a897007174fc3752b33d3d91f1dae79c14f03c97',
    withdrawal:'0x5fcd6af5eb72e12a9c04dcc659162211a78c6684247542720861902dbb66e1fc'
  },
  {
    name:'continuous-operator-fixture',
    approval:'0x87a5fa2d3e28921b4693323e90cba346b127602b299bce8329c1b6437b0890ce',
    outbound:'0x66576753645575a0c7b5907200c2ea63de0eae4bcf8f78502fcd5467c6d7167c',
    command:'0xe638b3fa71fc403938227a7e1a83175df61a23aebf0227922fbeb2f9ce2266c6',
    delivery:'0x94eec654b0f4017f20975a779e1950ec79d4ab4d04ade0483e9040c24574019f',
    entry:'0x30e429ab1d7066b3faf5b9ae3770761a7392122523ea6e81ac390dc8c45bfc2a',
    exitAndReturn:'0x78ad6a98c4898d5d0d87f46478c34820ae3023e449bc6b07ba78e85507fd77d3',
    returnDelivery:'0x42f1abc1610ba986d7cf4e3b4bc086cefdd32235cb241a96b93e542a6ce98b4f',
    withdrawal:'0x3b993098b49322fb60f1fc92629c691acbb471b3e86da4177ed9e0f5e71f833f'
  }
] as const;

const aaveReceipts = {
  approval:'0x6457863d8c05785833ce37e5957af536146b75901c56563e616f2d18126aa14a',
  supply:'0x86e9c839cb3a8e24e1e0f810cbf89ad8ce5ed6a660e86f55b97273fed24af6e5',
  withdrawal:'0xd3331a2c95512613ceff136ad6562c8172b46fc500b99a7fd4e5c3c6af108a17'
} as const;

async function measure(hash: Hex, onDispatch: boolean) {
  const client = onDispatch ? dispatch : fuji;
  const chain = onDispatch ? 779672 : 43113;
  const receipt = await client.getTransactionReceipt({hash});
  if (receipt.status!=='success') throw Error('İşlem makbuzu başarısız: '+hash);
  const block = await client.getBlock({blockNumber:receipt.blockNumber});
  const messages=parseEventLogs({abi:teleporterAbi,logs:receipt.logs.filter(log=>isAddressEqual(log.address,messenger))})
    .map(({args})=>({id:args.messageID,destinationChain:args.destinationBlockchainID,
      origin:args.message.originSenderAddress,destination:args.message.destinationAddress,
      allowedRelayers:args.message.allowedRelayerAddresses,incentive:args.feeInfo}));
  return {source:`eip155:${chain}/tx/${hash}`,block:block.number,observed:block.timestamp,
    validUntil:null,kind:'historical' as const,messages,
    value:{asset:onDispatch?'DIS':'AVAX',gasUsed:receipt.gasUsed,
      wei:receipt.gasUsed*receipt.effectiveGasPrice,payer:receipt.from}};
}

async function run() {
  const candidateArg=process.argv.find(arg=>arg.startsWith('--candidate='))?.slice(12);
  const holderArg=process.argv.find(arg=>arg.startsWith('--candidate-holder='))?.slice(19);
  if ((candidateArg!==undefined && (!isAddress(candidateArg)||BigInt(candidateArg)===0n)) ||
      (holderArg!==undefined && (!candidateArg||!isAddress(holderArg)||BigInt(holderArg)===0n))) {
    console.error('Aday havuz ve varsa pozisyon sahibi için geçerli 0x adresi girin.');
    process.exitCode=1;
    return;
  }
  const failed: {check:string;error:string;http?:number}[]=[];
  async function observe<T>(check:string,read:()=>Promise<T>) {
    try { return await read(); }
    catch(error) {
      const http=typeof error==='object' && error!==null && 'status' in error && typeof error.status==='number'
        ? error.status : undefined;
      // Provider error messages can contain RPC URLs with credentials.
      failed.push({check,http,error:error instanceof Error?error.name:'Bilinmeyen hata'});
      return undefined;
    }
  }
  async function readHead(client:typeof fuji,chain:number) {
    if (await client.getChainId()!==chain) throw new Error('RPC ağ kimliği uyuşmuyor.');
    const head=await client.getBlock();
    return head;
  }
  const [head,dh]=await Promise.all([
    observe('Fuji ağ kimliği ve son blok',()=>readHead(fuji,43113)),
    observe('Dispatch ağ kimliği ve son blok',()=>readHead(dispatch,779672))
  ]);
  const adapter = parseAbi(['function confirmedPool() view returns(address)']);
  const horizon=30n*86400n;
  async function inspectPool(address:Address,holder:Address,block:bigint) {
    const p={address,abi:erc4626Abi,blockNumber:block};
    const asset=await dispatch.readContract({...p,functionName:'asset'});
    const [decimals,totalAssets,holderShares,withdrawable,maxDeposit,previewShares]=await Promise.all([
      dispatch.readContract({address:asset,abi:erc20Abi,functionName:'decimals',blockNumber:block}),
      dispatch.readContract({...p,functionName:'totalAssets'}),
      dispatch.readContract({...p,functionName:'balanceOf',args:[holder]}),
      dispatch.readContract({...p,functionName:'maxWithdraw',args:[holder]}),
      dispatch.readContract({...p,functionName:'maxDeposit',args:[remote]}),
      dispatch.readContract({...p,functionName:'previewDeposit',args:[amount]})
    ]);
    const previewRedeemAssets=await dispatch.readContract({...p,functionName:'previewRedeem',args:[previewShares]});
    return {asset,decimals,totalAssets,holderShares,withdrawable,maxDeposit,previewShares,previewRedeemAssets,quotedAmount:amount};
  }
  const [source,technicalPool,aave,fujiGas,dispatchGas,candidate,approvalUnits] = await Promise.all([
    head && observe('Fuji kaynak kasa ve USDC',async()=>{
      const [confirmed,decimals]=await Promise.all([
        fuji.readContract({address:vault,abi:adapter,functionName:'confirmedPool',blockNumber:head.number}),
        fuji.readContract({address:token,abi:erc20Abi,functionName:'decimals',blockNumber:head.number})
      ]);
      if(confirmed.toLowerCase()!==pool || decimals!==6) throw new Error('Fuji rota yapılandırması değişmiş.');
      return {kind:'verified' as const,source:'Kaynak stratejisi: faizsiz test USDC cüzdan bakiyesi',
        observed:head.timestamp,validUntil:head.timestamp+300n,block:head.number,value:0n};
    }),
    dh && observe('Dispatch teknik ERC-4626 havuzu',async():Promise<Observation<PoolRead>>=>{
      const value=await inspectPool(pool,remote,dh.number);
      if(!isAddressEqual(value.asset,remoteAsset) || value.decimals!==6) throw new Error('Dispatch havuz varlığı değişmiş.');
      return {kind:'fixture',source:`eip155:779672/${pool}/ERC4626`,block:dh.number,
        observed:dh.timestamp,validUntil:dh.timestamp+300n,value};
    }),
    head && observe('Fuji Aave rezervi',()=>readAaveFuji(fuji,owner,token,amount,head,horizon)),
    head && observe('Fuji AVAX gas fiyatı',()=>readGas(fuji,43113,'AVAX',head)),
    dh && observe('Dispatch DIS gas fiyatı',()=>readGas(dispatch,779672,'DIS',dh)),
    dh && candidateArg && observe('Aday ERC-4626 havuzu',async()=>{
      const address=candidateArg as Address;
      const holder=holderArg as Address|undefined ?? remote;
      const value=await inspectPool(address,holder,dh.number);
      return {address,holder,block:dh.number,observed:dh.timestamp,validUntil:dh.timestamp+300n,
        source:`eip155:779672/${address}/ERC4626`,technicalPool:isAddressEqual(address,pool),
        tokenCompatible:isAddressEqual(value.asset,remoteAsset)&&value.decimals===6,
        acceptsAmount:value.maxDeposit>=amount&&value.previewShares>0n,
        holderCanWithdrawAmount:value.holderShares===0n?null:value.withdrawable>=amount,value};
    }),
    head && observe('Fuji hazine izni gas simülasyonu',()=>fuji.estimateGas({account:owner,to:token,
      data:encodeFunctionData({abi:erc20Abi,functionName:'approve',args:[vault,amount]}),blockNumber:head.number}))
  ]);
  const readReceipt=(hash:Hex,onDispatch:boolean)=>(onDispatch?dh:head)
    ? observe(`${onDispatch?'Dispatch':'Fuji'} makbuzu ${hash}`,()=>measure(hash,onDispatch))
    : undefined;
  const history=[];
  for (const s of receipts) {
    const [approval,outbound,command,delivery,entry,exitAndReturn,returnDelivery,withdrawal] = await Promise.all([
      readReceipt(s.approval,false),readReceipt(s.outbound,false),readReceipt(s.command,true),readReceipt(s.delivery,true),
      readReceipt(s.entry,true),readReceipt(s.exitAndReturn,true),readReceipt(s.returnDelivery,false),readReceipt(s.withdrawal,false)
    ]);
    history.push({name:s.name,
      treasuryOrOperator:{approval,outbound,entry,exitAndReturn,withdrawal},
      relayerGas:{command,delivery,returnDelivery},
      timing:outbound && command && delivery && exitAndReturn && returnDelivery && withdrawal ?
        {kind:'historical',source:[outbound.source,command.source,delivery.source,exitAndReturn.source,returnDelivery.source,withdrawal.source],
        observed:withdrawal.observed,validUntil:null,
        outboundSeconds:(command.observed>delivery.observed?command.observed:delivery.observed)-outbound.observed,
        inboundSeconds:returnDelivery.observed-exitAndReturn.observed,
        roundTripIncludingSignatures:withdrawal.observed-outbound.observed}:null});
  }
  const [approval,supply,withdrawal]=await Promise.all([
    readReceipt(aaveReceipts.approval,false),readReceipt(aaveReceipts.supply,false),readReceipt(aaveReceipts.withdrawal,false)
  ]);
  const aaveHistory={approval,supply,withdrawal,totalGasWei:approval && supply && withdrawal
    ? approval.value.wei+supply.value.wei+withdrawal.value.wei : null,
    holdingSeconds:withdrawal && supply ? withdrawal.observed-supply.observed : null};
  const now=BigInt(Math.floor(Date.now()/1000));
  const evidence: RouteEconomics = {sourceChain:43113,targetChain:779672,vault,token,remoteAsset,pool,amount,now,
    due:now+horizon,sourceBps:source};
  const network=(block:typeof head)=>block ? {block:block.number,observed:block.timestamp,
    fresh:isRecentRouteBlock(block.timestamp,now)}:null;
  const approvalEstimate=approvalUnits!==undefined && fujiGas?.validUntil && fujiGas.validUntil>now
    ? {...fujiGas,kind:'simulation' as const,source:'eip155:43113/eth_estimateGas/approve + eth_gasPrice',
        account:owner,token,spender:vault,amount,gasUnits:approvalUnits,wei:approvalUnits*fujiGas.weiPerGas}
    : null;
  const manualOutbound=head && await observe('Fuji manuel gidiş gas simülasyonu',async()=>{
    const {number:blockNumber,timestamp}=head;
    const allowance=await fuji.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[owner,vault],blockNumber});
    const observation={kind:'simulation' as const,source:'eip155:43113/eth_estimateGas/start',
      block:blockNumber,observed:timestamp,validUntil:timestamp+300n,account:owner,to:vault,amount,allowance,
      reserve:0n,minShares:amount};
    if(allowance<amount) return {...observation,status:'allowance-missing',gasUnits:null,wei:null};
    const gasUnits=await fuji.estimateGas({account:owner,to:vault,blockNumber,
      data:encodeFunctionData({abi:routeAbi,functionName:'start',args:[amount,0n,amount]})});
    return {...observation,status:'simulated',gasUnits,wei:fujiGas?gasUnits*fujiGas.weiPerGas:null};
  });
  function reprice(receipt:Awaited<ReturnType<typeof measure>>|undefined) {
    if(!receipt) return null;
    const gas=receipt.value.asset==='AVAX'?fujiGas:dispatchGas;
    const gasHead=receipt.value.asset==='AVAX'?head:dh;
    if(!gas||!gasHead||gas.weiPerGas<=0n) return null;
    return {kind:'historical-repriced' as const,source:receipt.source,receiptObserved:receipt.observed,
      block:receipt.block,observed:gas.observed,validUntil:null,gasPriceSource:gas.source,gasPriceBlock:gas.block,
      gasPriceBlockFresh:isRecentRouteBlock(gasHead.timestamp,now),
      asset:receipt.value.asset,gasUnits:receipt.value.gasUsed,wei:receipt.value.gasUsed*gas.weiPerGas};
  }
  const sample=history.at(-1)?.treasuryOrOperator;
  const costDiagnostics=sample?{
    approval:reprice(sample.approval),outbound:reprice(sample.outbound),entry:reprice(sample.entry),
    exitAndInbound:reprice(sample.exitAndReturn),withdrawal:reprice(sample.withdrawal)
  }:null;
  console.log(JSON.stringify({economic:evaluateEconomicRoute(evidence),comparison:compareTreasuryOptions(evidence,aave?.inputs),aave,aaveHistory,
    evidence,history,technicalPool:technicalPool??null,candidate:candidate||null,
    readiness:{networks:{fuji:network(head),dispatch:network(dh)},gas:{fuji:fujiGas??null,dispatch:dispatchGas??null},
      approvalEstimate,manualOutbound:manualOutbound??null,costDiagnostics,
      failed:failed.sort((a,b)=>a.check.localeCompare(b.check))},
    missing:['Dispatch piyasa getiri kaynağı','ileri dönem gas ve relayer ücret teklifleri','test varlıkları için AVAX/DIS → USDC kuru','geçerlilik süresi olan teslim tahmini']},
    (_,value)=>typeof value==='bigint'?String(value):value,2));
}

async function readGas(client:typeof fuji,chain:number,asset:'AVAX'|'DIS',head:{number:bigint;timestamp:bigint}) {
  const weiPerGas=await client.getGasPrice();
  const observed=BigInt(Math.floor(Date.now()/1000));
  const validUntil=weiPerGas>0n && isRecentRouteBlock(head.timestamp,observed) ? head.timestamp+300n : null;
  return {source:`eip155:${chain}/eth_gasPrice`,asset,block:head.number,blockTime:head.timestamp,observed,validUntil,weiPerGas};
}

run().catch(error=>{
  // Provider errors can include URLs with credentials.
  console.error('Rota gözlemi tamamlanamadı.',error instanceof Error?error.name:'Bilinmeyen hata');
  process.exitCode=1;
});
