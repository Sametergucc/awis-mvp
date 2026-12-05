import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {decodeFunctionData,encodeAbiParameters,parseAbi,toHex,keccak256,stringToHex,zeroAddress,toEventSelector} from 'viem';
async function launchBrowser(){
 const channels=process.env.BROWSER_CHANNEL?[process.env.BROWSER_CHANNEL]:['chrome','msedge',undefined];
 let lastError:unknown;
 for(const channel of channels){
  try{return await chromium.launch({...(channel?{channel}:{}),headless:true});}
  catch(error){lastError=error;}
 }
 throw lastError;
}
const browser=await launchBrowser();
const owner='0xe5a5fD12e3f9360838A5FD36372499db5999C041',remote='0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce',home='0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374',wrapped='0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99';
type FixtureWindow = Window & {fixtureChain?: string; attemptedData?: `0x${string}`; ethereum?: {request: (args:{method:string;params?: {data:`0x${string}`}[]})=>Promise<unknown>}};
type RpcReq = {id: unknown; method: string; params?: any[]};
try{for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:850}});
 let delayed=false;
 let invested=false;
 let dispatchStale=true;
 let closed=false;
 let routeNonce=0n;
 await p.addInitScript(owner=>{
  (window as FixtureWindow).ethereum={request:async({method,params})=>{
   if(method==='eth_requestAccounts'||method==='eth_accounts')return [owner];
   if(method==='eth_chainId')return (window as FixtureWindow).fixtureChain||'0x1';
   if(method==='wallet_switchEthereumChain')return null;
   if(method==='eth_sendTransaction'){
    (window as FixtureWindow).attemptedData=params?.[0]?.data;
    throw Object.assign(Error('user rejected'),{code:4001});
   }
   throw Error(method);
  }};
 },owner);
 await p.route(/https?:\/\/(?:(?:avalanche-fuji-c-chain-rpc\.publicnode\.com|api\.avax-test\.network|subnets\.avax\.network)\/|[^/]+\/api\/dispatch-rpc$)/,async route=>{
  const payload=route.request().postDataJSON() as RpcReq|RpcReq[];
  const url=new URL(route.request().url());
  const d=url.hostname==='subnets.avax.network'||url.pathname==='/api/dispatch-rpc';
  const handle=(req:RpcReq)=>{
   const nowHex=toHex(Math.floor(Date.now()/1000)-(d&&dispatchStale?600:0));
   let result:unknown;
   if(req.method==='eth_chainId')result=toHex(d?779672:43113);
   else if(req.method==='eth_blockNumber')result=toHex(d?34960:62081025);
   else if(req.method==='eth_getBlockByNumber')result={number:toHex(d?34960:62081025),hash:toHex(1,{size:32}),timestamp:nowHex,transactions:[]};
   else if(req.method==='eth_getLogs'){
    const topic=toEventSelector('Transition(bytes32,uint8,uint256)');
    const filterTopic=req.params?.[0]?.topics?.[0];
    const matches=filterTopic===topic||(Array.isArray(filterTopic)&&filterTopic.includes(topic));
    result=matches&&(d?invested:delayed)?[{address:d?remote:home,topics:[topic,keccak256(stringToHex('fixture'))],data:encodeAbiParameters([{type:'uint8'},{type:'uint256'}],[d?3:1,100000n]),blockNumber:toHex(d?34960:62081025),blockHash:toHex(2,{size:32}),transactionHash:toHex(3,{size:32}),transactionIndex:'0x0',logIndex:'0x0',removed:false}]:[];
    const withdrawn=toEventSelector('Withdrawn(bytes32,uint256)');
    if(!d&&closed&&(filterTopic===withdrawn||(Array.isArray(filterTopic)&&filterTopic.includes(withdrawn)))){
     const count=Number(routeNonce);
     result=[...(result as unknown[]),...Array.from({length:count},(_,i)=>({
      address:home,topics:[withdrawn,keccak256(stringToHex(i===0?'fixture':`fixture-${i}`))],
      data:encodeAbiParameters([{type:'uint256'}],[95000n]),blockNumber:toHex(62081025),
      blockHash:toHex(2,{size:32}),transactionHash:toHex(4+i,{size:32}),transactionIndex:'0x1',logIndex:toHex(i+1),removed:false
     }))];
    }
   }else if(req.method==='eth_call'){
    const sig=(req.params?.[0]?.data as string).slice(0,10);
    const name=(s:string)=>keccak256(stringToHex(s)).slice(0,10);
    if(sig===name('peer()'))result=encodeAbiParameters([{type:'address'}],[d?(invested?home:zeroAddress):remote]);
    else if(sig===name('asset()'))result=encodeAbiParameters([{type:'address'}],[wrapped]);
    else if(sig===name('getPool()'))result=encodeAbiParameters([{type:'address'}],['0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40']);
    else if(sig===name('UNDERLYING_ASSET_ADDRESS()'))result=encodeAbiParameters([{type:'address'}],['0x5425890298aed601595a70AB815c96711a31Bc65']);
    else if(sig===name('getReserveData(address)'))result=encodeAbiParameters([{type:'uint256'},{type:'uint128'},{type:'uint128'}],[1n<<56n,10n**27n,10n**24n]);
    else if(sig===name('getReserveCaps(address)'))result=encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[0n,0n]);
    else if(sig===name('confirmedPool()'))result=encodeAbiParameters([{type:'address'}],[zeroAddress]);
    else if(sig===name('policy()'))result=encodeAbiParameters([{type:'address'},{type:'uint256'},{type:'uint256'},{type:'uint256'},{type:'uint256'}],[zeroAddress,0n,0n,0n,0n]);
    else if(sig===name('positions(bytes32)'))result=encodeAbiParameters([{type:'uint8'},{type:'uint256'},{type:'uint256'},{type:'uint256'},{type:'uint256'}],[3,0n,100000n,100000n,100000n]);
    else if(sig===name('previewRedeem(uint256)'))result=encodeAbiParameters([{type:'uint256'}],[95000n]);
    else if(sig===name('nonce()'))result=encodeAbiParameters([{type:'uint256'}],[routeNonce]);
    else if(sig===name('outstanding()'))result=encodeAbiParameters([{type:'uint256'}],[delayed&&!closed?100000n:0n]);
    else result=encodeAbiParameters([{type:'uint256'}],[sig===name('balanceOf(address)')?20000000n:100000n]);
   }else throw Error(req.method);
   return {jsonrpc:'2.0',id:req.id,result};
  };
  await route.fulfill({json:Array.isArray(payload)?payload.map(handle):handle(payload)});
 });
 await p.goto(process.env.PHASE9_URL||'http://127.0.0.1:5179/?testnet');
 await p.getByText('veri yetersiz',{exact:true}).waitFor();
 await p.getByText('Hangi veriler hazır, hangileri eksik?',{exact:true}).click();
 await p.getByText('%0,1',{exact:true}).waitFor();
 await p.getByText('Uyumlu getirili havuz, APR ve çekim koşulu bekleniyor.',{exact:true}).waitFor();
 await p.getByText('Geçmiş turun makbuzları var. İleriye dönük gidiş-dönüş tahmini eksik.',{exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'MetaMask’ta incele ve imzala'}).count(),0);
 await p.getByRole('button',{name:'Cüzdan bağla'}).click();
 await p.getByRole('checkbox').check();
 await p.getByRole('status').filter({hasText:'Dispatch işlemleri beklemede.'}).waitFor();
 assert.ok(await p.getByText('Sonraki işlemi incele').isDisabled());
 dispatchStale=false;
 await p.getByText('Sonraki işlemi incele').click();
 const sign=p.getByRole('button',{name:'MetaMask’ta incele ve imzala'});
 await sign.click();await p.getByRole('status').filter({hasText:'Yanlış ağ: Dispatch'}).waitFor();
 await p.evaluate(()=>{(window as FixtureWindow).fixtureChain='0xbe598';});
 await sign.click();await p.getByText('Cüzdanda imza reddedildi.').waitFor();
 await p.clock.install();await p.clock.fastForward(301000);
 await p.getByText('Teklif süresi doldu. Yeniden inceleyin.').waitFor();
 delayed=true;await p.reload();await p.getByText(/Teslimat bekleniyor/).waitFor();
 await p.clock.resume();
 await p.clock.setSystemTime(Date.now());
 invested=true;await p.reload();await p.getByRole('button',{name:'Cüzdan bağla'}).click();
 await p.evaluate(()=>{(window as FixtureWindow).fixtureChain='0xbe598';});
 await p.getByRole('checkbox').check();
 await p.getByText(/Tahmini bozdurma tutarı 0.095 test USDC/).waitFor();
 const minimum=p.getByLabel('Asgari dönüş tutarı');
 const review=p.getByRole('button',{name:'Pozisyon işlemini incele'});
 await minimum.fill('0,100000');await review.click();
 await p.getByText('Asgari dönüş tutarı güncel bozdurma tahminini aşıyor.').waitFor();
 await minimum.fill('0,0945');await review.click();
 await p.getByText('0,0945 test USDC',{exact:true}).waitFor();
 await minimum.fill('0,094');assert.equal(await sign.count(),0);
 await review.click();await sign.click();await p.getByText('Cüzdanda imza reddedildi.').waitFor();
 const data=await p.evaluate(()=>(window as FixtureWindow).attemptedData);
 assert.ok(data);
 assert.deepEqual(decodeFunctionData({abi:parseAbi(['function returnFunds(bytes32,uint256)']),data}).args,[keccak256(stringToHex('fixture')),94000n]);
 assert.equal(await p.getByText('Sonraki işlemi incele').count(),0);
 closed=true;routeNonce=1n;
 async function reviewNewRound() {
  await p.reload();await p.getByRole('button',{name:'Cüzdan bağla'}).click();
  await p.evaluate(()=>{(window as FixtureWindow).fixtureChain='0xa869';});
  await p.getByRole('checkbox').check();
  await p.getByText('0 aktif pozisyon',{exact:true}).waitFor();
  await p.getByText(`Kapalı pozisyonlar (${routeNonce})`).click();
  assert.equal(await p.getByRole('link',{name:'Çekim makbuzu ↗'}).count(),Number(routeNonce));
  await p.getByText('Sonraki işlemi incele').click();
  await p.getByText('Teknik transferi başlat',{exact:true}).waitFor();
 }
 const startAbi=parseAbi(['function startQuoted(bytes32,uint256,uint256,uint256,uint256)']);
 async function rejectedQuote() {
  await p.evaluate(()=>{delete (window as FixtureWindow).attemptedData;});
  await sign.click();
  await p.waitForFunction(()=>!!(window as FixtureWindow).attemptedData);
  await p.getByText('Cüzdanda imza reddedildi.').waitFor();
  await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(button=>!button.disabled&&button.textContent?.includes('MetaMask’ta incele ve imzala')));
  const call=await p.evaluate(()=>(window as FixtureWindow).attemptedData);
  assert.ok(call);
  return decodeFunctionData({abi:startAbi,data:call}).args[0];
 }
 await reviewNewRound();
 const firstQuote=await rejectedQuote();
 assert.equal(await rejectedQuote(),firstQuote);
 await p.evaluate(()=>{delete (window as FixtureWindow).attemptedData;});
 routeNonce=2n;
 await sign.click();await p.getByText('Kasa durumu değişti.',{exact:false}).waitFor();
 assert.equal(await p.evaluate(()=>(window as FixtureWindow).attemptedData),undefined);
 await reviewNewRound();
 assert.notEqual(await rejectedQuote(),firstQuote);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(width+'px: kapanan pozisyon geçmişi, tekrar turu, teklif kimliği ve dönüş sınırı geçti (fixture).');await p.close();
}}finally{await browser.close();}

