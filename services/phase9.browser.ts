import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {encodeAbiParameters,toHex,keccak256,stringToHex,zeroAddress,toEventSelector} from 'viem';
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
type FixtureWindow = Window & {fixtureChain?: string; ethereum?: {request: (args:{method:string})=>Promise<unknown>}};
type RpcReq = {id: unknown; method: string; params?: any[]};
try{for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:850}});
 let delayed=false;
 await p.addInitScript(owner=>{
  (window as FixtureWindow).ethereum={request:async({method})=>{
   if(method==='eth_requestAccounts'||method==='eth_accounts')return [owner];
   if(method==='eth_chainId')return (window as FixtureWindow).fixtureChain||'0x1';
   if(method==='wallet_switchEthereumChain')return null;
   if(method==='eth_sendTransaction')throw Object.assign(Error('user rejected'),{code:4001});
   throw Error(method);
  }};
 },owner);
 await p.route(/https:\/\/(avalanche-fuji-c-chain-rpc\.publicnode\.com|api\.avax-test\.network|subnets\.avax\.network)\//,async route=>{
  const payload=route.request().postDataJSON() as RpcReq|RpcReq[];
  const d=route.request().url().includes('subnets.');
  const handle=(req:RpcReq)=>{
   const nowHex=toHex(Math.floor(Date.now()/1000));
   let result:unknown;
   if(req.method==='eth_chainId')result=toHex(d?779672:43113);
   else if(req.method==='eth_blockNumber')result=toHex(d?34960:62081025);
   else if(req.method==='eth_getBlockByNumber')result={number:toHex(d?34960:62081025),hash:toHex(1,{size:32}),timestamp:nowHex,transactions:[]};
   else if(req.method==='eth_getLogs'){
    const topic=toEventSelector('Transition(bytes32,uint8,uint256)');
    const filterTopic=req.params?.[0]?.topics?.[0];
    const matches=filterTopic===topic||(Array.isArray(filterTopic)&&filterTopic.includes(topic));
    result=delayed&&!d&&matches?[{address:home,topics:[topic,keccak256(stringToHex('fixture'))],data:encodeAbiParameters([{type:'uint8'},{type:'uint256'}],[1,100000n]),blockNumber:toHex(62081025),blockHash:toHex(2,{size:32}),transactionHash:toHex(3,{size:32}),transactionIndex:'0x0',logIndex:'0x0',removed:false}]:[];
   }else if(req.method==='eth_call'){
    const sig=(req.params?.[0]?.data as string).slice(0,10);
    const name=(s:string)=>keccak256(stringToHex(s)).slice(0,10);
    if(sig===name('peer()'))result=encodeAbiParameters([{type:'address'}],[d?zeroAddress:remote]);
    else if(sig===name('asset()'))result=encodeAbiParameters([{type:'address'}],[wrapped]);
    else if(sig===name('confirmedPool()'))result=encodeAbiParameters([{type:'address'}],[zeroAddress]);
    else if(sig===name('policy()'))result=encodeAbiParameters([{type:'address'},{type:'uint256'},{type:'uint256'},{type:'uint256'},{type:'uint256'}],[zeroAddress,0n,0n,0n,0n]);
    else result=encodeAbiParameters([{type:'uint256'}],[sig===name('balanceOf(address)')?20000000n:100000n]);
   }else throw Error(req.method);
   return {jsonrpc:'2.0',id:req.id,result};
  };
  await route.fulfill({json:Array.isArray(payload)?payload.map(handle):handle(payload)});
 });
 await p.goto(process.env.PHASE9_URL||'http://127.0.0.1:5179/?testnet');
 await p.getByText('veri yetersiz',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Cüzdan bağla'}).click();
 await p.getByRole('checkbox').check();
 await p.getByText('Sonraki işlemi incele').click();
 const sign=p.getByRole('button',{name:'MetaMask’ta incele ve imzala'});
 await sign.click();await p.getByRole('status').filter({hasText:'Yanlış ağ: Dispatch'}).waitFor();
 await p.evaluate(()=>{(window as FixtureWindow).fixtureChain='0xbe598';});
 await sign.click();await p.getByText('Cüzdanda imza reddedildi.').waitFor();
 await p.clock.install();await p.clock.fastForward(301000);
 await p.getByText('Teklif süresi doldu. Yeniden inceleyin.').waitFor();
 delayed=true;await p.reload();await p.getByText(/Teslimat bekleniyor/).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(width+'px: bağlantı, inceleme, yanlış ağ, ret, süre ve yenilemede bekleyen teslim geçti (fixture).');await p.close();
}}finally{await browser.close();}

