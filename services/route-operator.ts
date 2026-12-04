import { join } from 'node:path';
import { decodeEventLog, decodeFunctionData, encodeAbiParameters, encodeFunctionData, erc20Abi, erc4626Abi,
  isAddressEqual, keccak256, parseAbi, stringToHex, zeroAddress } from 'viem';
import type { Address, Hex, LocalAccount, PublicClient } from 'viem';
import { decide } from './decision.ts';
import { evaluateEconomicRoute, isRecentRouteBlock } from './economic-route.ts';
import { routeAbi } from './chain-io.ts';
import { followSubmission, readSubmission, stageSubmission } from './operator-submission.ts';
import type { Submission } from './operator-submission.ts';

const probe = parseAbi([
  'function peer() view returns(address)',
  'function config() view returns(address token,address pool,address owner,address messenger,address bridge,bytes32 otherChain,address otherBridge,address fallbackRecipient)',
  'function usedQuote(bytes32) view returns(bool)'
]);
const amount = 100000n;
const fixtureTag = keccak256(stringToHex('technical-operator-demo'));
export interface OperatorRoute {
  sourceChain: number; targetChain: number; home: Address; remote: Address;
  token: Address; wrapped: Address; pool: Address;
  sourceWarp: Hex; targetWarp: Hex;
}
type Mode = {kind:'economic'} | {kind:'fixture'; revision:bigint; age?:bigint; feeUnits?:bigint; inspectOnly?:boolean};

export function routeOperator({source,target,route,account,dir,mode}:{
  source:PublicClient; target:PublicClient; route:OperatorRoute;
  account?:LocalAccount; dir:string; mode:Mode;
}) {
  const {home,remote,token,wrapped,pool,sourceChain,targetChain,sourceWarp,targetWarp}=route;
  const src={address:home,abi:routeAbi}, dst={address:remote,abi:routeAbi};
  const vault={address:pool,abi:erc4626Abi};

  async function snapshot() {
    const [sc,tc,head,dhead,fc,dc,fp,dp,confirmed,asset] = await Promise.all([
      source.getChainId(),target.getChainId(),source.getBlock(),target.getBlock(),
      source.readContract({address:home,abi:probe,functionName:'config'}),
      target.readContract({address:remote,abi:probe,functionName:'config'}),
      source.readContract({address:home,abi:probe,functionName:'peer'}),
      target.readContract({address:remote,abi:probe,functionName:'peer'}),
      source.readContract({...src,functionName:'confirmedPool'}),
      target.readContract({...vault,functionName:'asset'})
    ]);
    if (sc!==sourceChain || tc!==targetChain || !isAddressEqual(fp,remote) || !isAddressEqual(dp,home) ||
        !isAddressEqual(fc[0],token) || !isAddressEqual(dc[0],wrapped) || !isAddressEqual(asset,wrapped) ||
        fc[1]!==zeroAddress || !isAddressEqual(dc[1],pool) || !isAddressEqual(confirmed,pool) ||
        !isAddressEqual(fc[2],dc[2]) || !isAddressEqual(fc[4],dc[6]) || !isAddressEqual(dc[4],fc[6]) ||
        fc[5]!==targetWarp || dc[5]!==sourceWarp)
      throw Error('Ağ, kasa, köprü eşleri veya havuz rota kaydıyla uyuşmuyor.');
    const [policy,revision,open,balance,allowance,shares,maxDeposit,withdrawable] = await Promise.all([
      source.readContract({...src,functionName:'policy',blockNumber:head.number}),
      source.readContract({...src,functionName:'revision',blockNumber:head.number}),
      source.readContract({...src,functionName:'outstanding',blockNumber:head.number}),
      source.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[fc[2]],blockNumber:head.number}),
      source.readContract({address:token,abi:erc20Abi,functionName:'allowance',args:[fc[2],home],blockNumber:head.number}),
      target.readContract({...vault,functionName:'previewDeposit',args:[amount],blockNumber:dhead.number}),
      target.readContract({...vault,functionName:'maxDeposit',args:[remote],blockNumber:dhead.number}),
      target.readContract({...vault,functionName:'maxWithdraw',args:[remote],blockNumber:dhead.number})
    ]);
    return {head,dhead,owner:fc[2],policy,revision,open,balance,allowance,shares,maxDeposit,withdrawable};
  }

  return async function tick() {
    const s=await snapshot();
    const [operator,limit,minNet,expiry,reserve]=s.policy;
    const wall = BigInt(Math.floor(Date.now()/1000));
    const now = wall>s.head.timestamp ? wall : s.head.timestamp;
    const status = (reason:string,extra:Record<string,unknown>={})=>({mode:mode.kind,reason,owner:s.owner,
      operator,revision:String(s.revision),policyExpiry:String(expiry),limit:String(limit),minNet:String(minNet),
      reserve:String(reserve),allowance:String(s.allowance),open:String(s.open),amount:String(amount),...extra});
    if (mode.kind==='economic') {
      const result=evaluateEconomicRoute({sourceChain,targetChain,vault:home,token,remoteAsset:wrapped,pool,amount,now,due:now+30n*86400n,
        sourceBps:{kind:'verified',value:0n,source:'Faizsiz kaynak bakiyesi',observed:s.head.timestamp,validUntil:s.head.timestamp+300n,block:s.head.number},
        poolRead:{kind:'fixture',value:{asset:wrapped,quotedAmount:amount,previewShares:s.shares,maxDeposit:s.maxDeposit,withdrawable:s.withdrawable},
          source:'Dispatch teknik ERC-4626',observed:s.dhead.timestamp,validUntil:s.dhead.timestamp+300n,block:s.dhead.number}});
      return status(result.decision+' · '+result.reason);
    }
    const selectedRevision=mode.revision;
    const quote=keccak256(encodeAbiParameters(
      [{type:'bytes32'},{type:'uint256'},{type:'address'},{type:'uint256'}],[fixtureTag,BigInt(sourceChain),home,selectedRevision]));
    const allocationFile=join(dir,quote+'.json');
    const investmentFile=join(dir,quote+'-invest.json');
    const authorized=!!account && isAddressEqual(account.address,operator) && !isAddressEqual(account.address,s.owner) &&
      s.revision===selectedRevision && operator!==zeroAddress && expiry>now;
    const sourceFresh=isRecentRouteBlock(s.head.timestamp,wall);
    const targetFresh=isRecentRouteBlock(s.dhead.timestamp,wall);
    const routeFresh=sourceFresh && targetFresh;
    const review={quote,requestedRevision:String(selectedRevision),
      sourceBlock:String(s.head.number),targetBlock:String(s.dhead.number),sourceFresh,targetFresh};
    function blocked() {
      if (!routeFresh) return 'Kaynak veya hedef ağın son bloğu eski. Yeni tahsis durduruldu.';
      if (expiry<=now || operator===zeroAddress || s.revision!==selectedRevision)
        return 'Etkin ve seçilen sürümle eşleşen hazine politikası gerekiyor.';
      if (!account) return 'Keystore hazır olduğunda doğrulanan yetkiyle imzalama açılabilir.';
      if (!authorized) return 'Keystore adresi yetkili operatörle uyuşmuyor veya hazineye ait.';
      if(s.open+amount>limit) return 'Toplam açık anapara limiti aşılır.';
      if(s.balance<reserve+amount) return 'Hazine rezervi yetersiz.';
      if(s.allowance!==amount) return 'Hazine kasaya tam 0,1 test USDC harcama izni vermeli.';
      if(s.shares<=0n || s.maxDeposit<amount) return 'Havuz bu tutarı kabul etmiyor.';
    }
    function allocationMatches(tx: Submission) {
      if (tx.chainId!==sourceChain || !isAddressEqual(tx.to,home) || !account || !isAddressEqual(tx.signer,account.address)) return false;
      const decoded=decodeFunctionData({abi:routeAbi,data:tx.data});
      return decoded.functionName==='automate' && decoded.args[0]===selectedRevision && decoded.args[1]===quote &&
        decoded.args[4]===amount && decoded.args[5]>0n && decoded.args[6]>=minNet && decoded.args[2]>now &&
        decoded.args[3]<=s.head.timestamp && now-decoded.args[3]<=300n;
    }

    let allocation=mode.inspectOnly ? undefined : await readSubmission(allocationFile);
    if (!allocation) {
      if(await source.readContract({address:home,abi:probe,functionName:'usedQuote',args:[quote]}))
        return status('Teklif zincirde kullanılmış. Mevcut pozisyonu izleyin.',review);
      const reason=blocked();
      if (reason || !account) return status(reason??'İmzalayıcı eksik.',review);
      if (await target.getBalance({address:account.address})===0n)
        return status('Operatörün Dispatch gas bakiyesi sıfır.',review);
      const observed=s.head.timestamp-(mode.age??0n);
      const fee={units:mode.feeUnits??0n,asset:'TEST',numerator:1n,denominator:1n,source:'Teknik test varsayımı',observed};
      const q=decide({sourceChain,targetChain,vault:home,token,pool,amount,minShares:s.shares,now,
        due:now+365n*86400n,expires:expiry<now+240n?expiry:now+240n,
        maxAge:240n,observed,rateSource:'Teknik test varsayımı',sourceBps:0n,targetBps:2500n,
        outboundSeconds:0n,inboundSeconds:0n,idleSeconds:0n,fees:{outbound:fee,entry:fee,exit:fee,inbound:fee}});
      if(q.decision!=='taşıma öner'||q.net===null||q.net<minNet||!q.expiry)
        return status('Teknik teklif engellendi · '+q.reason,review);
      if(mode.inspectOnly)
        return status('Teknik teklif uygun. İşlem yayınlanmadı.',{...review,observed:String(observed),expiry:String(q.expiry),
          minShares:String(s.shares),reportedNet:String(q.net)});
      allocation=await stageSubmission(source,account,sourceChain,allocationFile,home,
        encodeFunctionData({abi:routeAbi,functionName:'automate',args:[selectedRevision,quote,q.expiry,observed,amount,s.shares,q.net]}));
    }

    const sendAllocation=!!account && authorized && !blocked() && allocationMatches(allocation) &&
      await target.getBalance({address:account.address})>0n;
    const progress=await followSubmission(source,allocation,account,sendAllocation);
    const request={...review,allocationHash:allocation.hash};
    if (progress.state!=='mined') return status('Fuji tahsisi · '+progress.state,request);
    if (progress.receipt.status!=='success') return status('Fuji tahsisi geri alındı. Makbuz incelemesi gerekiyor.',request);
    const event=progress.receipt.logs.flatMap(log=>{
      if (!isAddressEqual(log.address,home)) return [];
      try {
        const e=decodeEventLog({abi:routeAbi,data:log.data,topics:log.topics,strict:true});
        return e.eventName==='Automated' && e.args.quote===quote && e.args.revision===selectedRevision ? [e.args] : [];
      } catch {return [];}
    })[0];
    if (!event) throw Error('Makbuzda beklenen Automated olayı yok.');
    const id=event.id;
    const [phase,assets,,expected,minShares]=await target.readContract({...dst,functionName:'positions',args:[id]});
    const [sourcePhase,returned]=await source.readContract({...src,functionName:'positions',args:[id]});
    const position={...request,position:id,phase,sourcePhase};
    if (sourcePhase===5) return status(returned?'Hazine cüzdanına çekim hazır.':'Hazine çekimi tamamlandı.',position);
    if (phase===4) return status('Fuji dönüş teslimatı bekleniyor.',position);
    if (phase===3) return status('Havuzda. Hazine geri çağırabilir.',position);
    if (phase!==2 || assets!==amount || expected!==assets || minShares<=0n)
      return status('Dispatch komut ve token teslimatı bekleniyor.',position);
    if (!authorized || !account) return status('Yeni yatırım için yetki kapalı. Hazine teslim alınan fonu geri çağırabilir.',position);
    const data=encodeFunctionData({abi:routeAbi,functionName:'invest',args:[id]});
    const existingInvestment=await readSubmission(investmentFile);
    if (!routeFresh && !existingInvestment)
      return status('Kaynak veya hedef ağın son bloğu eski. Mevcut pozisyon izleniyor.',position);
    const investment=existingInvestment??await stageSubmission(target,account,targetChain,investmentFile,remote,data);
    if (investment.chainId!==targetChain || !isAddressEqual(investment.to,remote) || investment.data!==data)
      throw Error('Kayıtlı Dispatch işlemi pozisyonla uyuşmuyor.');
    const result=await followSubmission(target,investment,account,routeFresh);
    return status('Dispatch yatırımı · '+(result.state==='mined'?result.receipt.status:result.state),{...position,investmentHash:investment.hash});
  };
}
