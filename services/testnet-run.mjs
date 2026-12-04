import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from 'node:fs';
import { createPublicClient,http,parseAbi,erc20Abi,encodeFunctionData,encodeDeployData,
  getAddress,zeroAddress,decodeEventLog,formatEther,formatUnits } from 'viem';

const messenger='0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf';
const nets=[
  {name:'Fuji',id:43113,gas:'AVAX',rpc:'https://api.avax-test.network/ext/bc/C/rpc',warp:'0x7fc93d85c6d62c5b2ac0b519c87010ea5294012d1e407030d6acd0021cac10d5',token:'0x5425890298aed601595a70AB815c96711a31Bc65',bridge:'0xfb1EaDC07C1c32DB63615D59a22aA59935F39c08'},
  {name:'Dispatch',id:779672,gas:'DIS',rpc:'https://subnets.avax.network/dispatch/testnet/rpc',warp:'0x9f3be606497285d0ffbb5ac9ba24aa60346a9b1812479ed66cb329f394a4b1c7',token:'0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99',bridge:'0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99'}
];
const clients=nets.map(n=>createPublicClient({transport:http(n.rpc,{retryCount:1})}));
const amount=100000n; // 0.1 test USDC, six decimals
const dir='.phase8',file=dir+'/journal.json',plan=dir+'/next.json';
let j=existsSync(file)?JSON.parse(readFileSync(file)):null;
function save(){mkdirSync(dir,{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(j,null,2));renameSync(file+'.tmp',file);}
function artifact(name){return JSON.parse(readFileSync('contracts/out/'+name+'.sol/'+name+'.json'));}
async function run(){
 const [account,receiptHash]=process.argv.slice(2);
 const owner=account?getAddress(account):j?.owner;
 for(const [i,n] of nets.entries()){
   const c=clients[i],block=await c.getBlock();
   if(await c.getChainId()!==n.id)throw Error('RPC ağ kimliği uyuşmuyor.');
   console.log(n.name,String(block.number),new Date(Number(block.timestamp)*1000).toISOString());
   if(owner)console.log('Gas bakiyesi',formatEther(await c.getBalance({address:owner})),n.gas);
 }
 if(!owner){console.log('Sonraki adım: test cüzdanının herkese açık EVM adresi.');return;}
 if(j&&j.owner!==owner)throw Error('Mevcut koşum başka hazineye ait.');
 const balance=()=>clients[0].readContract({address:nets[0].token,abi:erc20Abi,functionName:'balanceOf',args:[owner]});
 if(!j){const initial=await balance();if(initial<amount)throw Error('Fuji test USDC yetersiz: '+formatUnits(initial,6));
 for(const c of clients)if(await c.getBalance({address:owner})===0n)throw Error('Her iki ağda gas bakiyesi gerekiyor.');
 j={owner,initial:String(initial),steps:[]};save();}
 const route=artifact('AsyncRoute'),pool=artifact('TestnetPool');
 const steps=['Havuz dağıt','Kaynak kasası dağıt','Hedef kasası dağıt','Kaynağı bağla','Hedefi bağla','0,1 test USDC izin','Gidişi başlat','Havuza yatır','Kaynağa geri çağır','Hazineye çek'];
 const idx=j.steps.length;
 if(idx===steps.length){
  const end=await balance();console.log('Fiili son bakiye',formatUnits(end,6),'USDC');
  for(const n of nets)console.log(n.name,'hazine gas',formatEther(j.steps.filter(s=>s.chain===n.id).reduce((sum,s)=>sum+BigInt(s.fee),0n)),n.gas);
  console.log('Hazine bakiye farkı (alt birim)',String(end-BigInt(j.initial)));return;
 }
 const side=[1,0,1,0,1,0,0,1,1,0][idx],n=nets[side],other=nets[1-side],c=clients[side];
 const [poolAddress,home,remote]=j.steps.map(s=>s.created);
 const cfg={token:n.token,pool:side?poolAddress:zeroAddress,owner,messenger,bridge:n.bridge,otherChain:other.warp,otherBridge:other.bridge,fallbackRecipient:owner};
 let to=null,data;
 if(idx<3){const a=idx===0?pool:route;data=encodeDeployData({abi:a.abi,bytecode:a.bytecode.object,args:idx===0?[n.token]:[cfg]});}
 else{
  to=idx===5?n.token:(side?remote:home);
  let args,fn;
  if(idx<5){fn='bind';args=[side?home:remote];}
  else if(idx===5){fn='approve';args=[home,amount];}
  else if(idx===6){fn='start';args=[amount,BigInt(j.initial)-amount,amount];}
  else{
   const pos=await c.readContract({address:to,abi:route.abi,functionName:'positions',args:[j.position]});
   // Pending transactions are reconciled even when they have already changed the phase.
   if(!j.pending && (idx===7&&(pos[0]!==2||pos[1]!==amount||pos[3]!==amount)||idx===8&&pos[0]!==3||idx===9&&pos[0]!==5)){
    console.log('Teslimat bekleniyor; pozisyon',j.position,'ağ',n.name,'durum',pos.map(String));return;}
   fn=['invest','returnFunds','withdraw'][idx-7];args=idx===8?[j.position,amount]:[j.position];
  }
  data=encodeFunctionData({abi:idx===5?erc20Abi:route.abi,functionName:fn,args});
 }
 if(!j.pending){
   if(receiptHash)throw Error('Bu adım için imza isteği henüz oluşturulmadı.');
   const nonce=await c.getTransactionCount({address:owner,blockTag:'pending'});
   const gas=await c.estimateGas({account:owner,to:to??undefined,data});
   j.pending={chain:n.id,step:steps[idx],nonce,fromBlock:String(await c.getBlockNumber()),to,data,gas:String(gas)};save();
 }
 const p=j.pending;
 if(p.data!==data||p.to!==to)throw Error('Çalışma kaydı derleme veya rota ile uyuşmuyor.');
 let hash=receiptHash;
 if(!hash&&await c.getTransactionCount({address:owner})>p.nonce){
   for(let b=BigInt(p.fromBlock),last=await c.getBlockNumber();b<=last&&!hash;b++){
     const block=await c.getBlock({blockNumber:b,includeTransactions:true});
     hash=block.transactions.find(t=>t.from.toLowerCase()===owner.toLowerCase()&&t.nonce===p.nonce)?.hash;
   }
   if(!hash)throw Error('Nonce kullanılmış. Makbuz hash’i gerekli; yeniden göndermeyin.');
 }
 if(!hash){
   const request={from:owner,chainId:'0x'+n.id.toString(16),nonce:'0x'+p.nonce.toString(16),data,value:'0x0',...(to?{to}:{})};
   writeFileSync(plan,JSON.stringify({network:n.name,purpose:p.step,assetAmount:[5,6,7,8,9].includes(idx)?'0.1 test USDC':'0',request},null,2));
   console.log('Cüzdan imzası:',n.name,p.step,to??'yeni sözleşme', 'nonce',p.nonce,'tahmini gas',p.gas,plan);return;
 }
 const tx=await c.getTransaction({hash});
 if(tx.from.toLowerCase()!==owner.toLowerCase()||tx.nonce!==p.nonce||(tx.to??'').toLowerCase()!==(to??'').toLowerCase()||tx.input!==data||tx.value!==0n)throw Error('İşlem bu imza isteğiyle eşleşmiyor.');
 const receipt=await c.getTransactionReceipt({hash});
 if(receipt.status!=='success')throw Error('İşlem zincirde başarısız. Aynı adım otomatik tekrarlanmadı.');
 const block=await c.getBlock({blockNumber:receipt.blockNumber});
 const events=[];
 for(const l of receipt.logs){try{const e=decodeEventLog({abi:[...route.abi,...erc20Abi],data:l.data,topics:l.topics});events.push({address:l.address,event:e.eventName,args:e.args});if(idx===6&&e.eventName==='Command'&&l.address.toLowerCase()===home.toLowerCase())j.position=e.args.id;}catch{}}
 if(idx===6&&!j.position)throw Error('Gidiş işlemi var; pozisyon olayı çözümlenemedi.');
 j.steps.push({step:p.step,chain:n.id,hash,block:String(block.number),utc:new Date(Number(block.timestamp)*1000).toISOString(),created:receipt.contractAddress,fee:String(receipt.gasUsed*receipt.effectiveGasPrice),events:JSON.parse(JSON.stringify(events,(_,v)=>typeof v==='bigint'?String(v):v))});
 delete j.pending;save();writeFileSync(plan,'null');console.log('Makbuz kaydedildi:',hash,'Sonraki adım için komutu yeniden çalıştırın.');
}
run().catch(e=>{console.error(e.shortMessage||e.message);process.exitCode=1;});
