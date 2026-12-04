import {createPublicClient,http,parseAbi,zeroAddress} from 'viem';
import type {Address,PublicClient} from 'viem';

export const policyAbi=parseAbi([
 'function policy() view returns(address,uint256,uint256,uint256,uint256)',
 'function outstanding() view returns(uint256)','function revision() view returns(uint256)',
 'function nonce() view returns(uint256)','function confirmedPool() view returns(address)',
 'function peer() view returns(address)','function confirmationSent(bytes32) view returns(bool)',
 'function confirmInvestment(bytes32)','function revokePolicy()',
 'function setPolicy((address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve) next)',
 'event Automated(bytes32 indexed id,bytes32 indexed quote,uint256 indexed revision,uint256 reportedNet)'
]);

export async function readNetworkPolicy(home:Address,remote:Address,from:bigint,
 f:PublicClient=createPublicClient({transport:http('https://avalanche-fuji-c-chain-rpc.publicnode.com')}),
 d:PublicClient=createPublicClient({transport:http('https://subnets.avax.network/dispatch/testnet/rpc')})){
 const [fi,di,fb,db]=await Promise.all([f.getChainId(),d.getChainId(),f.getBlockNumber(),d.getBlockNumber()]);
 if(fi!==43113||di!==779672)throw Error('Beklenmeyen ağ kimliği.');
 const filter={address:home,abi:policyAbi,blockNumber:fb};
 const [policy,revision,outstanding,confirmed,issued,sourcePeer,targetPeer]=await Promise.all([
  f.readContract({...filter,functionName:'policy'}),f.readContract({...filter,functionName:'revision'}),
  f.readContract({...filter,functionName:'outstanding'}),f.readContract({...filter,functionName:'confirmedPool'}),
  f.readContract({...filter,functionName:'nonce'}),f.readContract({...filter,functionName:'peer'}),
  d.readContract({address:remote,abi:policyAbi,blockNumber:db,functionName:'peer'})]);
 const history=[];
 const reasons=[];
 if(revision>0n&&issued>0n) {
  try {
   for(let start=from;start<=fb;start+=50000n){
    const logs=await f.getContractEvents({address:home,abi:policyAbi,eventName:'Automated',strict:true,
     fromBlock:start,toBlock:start+49999n<fb?start+49999n:fb});
    for(const l of logs)history.push({id:l.args.id,revision:l.args.revision,hash:l.transactionHash});
   }
  } catch { reasons.push('Otomasyon geçmişi şu an tam okunamadı.'); }
 }
 if(sourcePeer.toLowerCase()!==remote.toLowerCase()||targetPeer.toLowerCase()!==home.toLowerCase())reasons.push('Karşılıklı kasa eşlemesi bekleniyor.');
 if(confirmed===zeroAddress)reasons.push('İlk manuel havuz yatırımı kaynakta teyit edilmedi.');
 if(policy[0]===zeroAddress)reasons.push('Etkin operatör yok.');
 else if(policy[3]<=BigInt(Math.floor(Date.now()/1000)))reasons.push('Politika süresi doldu.');
 if(policy[0]!==zeroAddress&&outstanding+100000n>policy[1])reasons.push('0,1 test USDC toplam anapara limitini aşar.');
 reasons.push('Güncel ekonomik oran, gas dönüşüm kuru ve teslim süresi eksik. Ekonomik gönderim kapalı.');
 return {fi,di,fb,db,issued,sourcePeer,targetPeer,policy,revision,outstanding,confirmed,history,reasons};
}
