import {spawn} from 'node:child_process';
import {readFileSync, mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {createPublicClient, createWalletClient,http,toHex} from 'viem';
import {foundry} from 'viem/chains';
import {setTimeout as wait} from 'node:timers/promises';
const port=Number(process.env.PANEL_PORT || 18545);
const rpc='http://127.0.0.1:'+port;
const net={chain:foundry,transport:http(rpc,{retryCount:0})};
const client=createPublicClient(net);
try {await client.getChainId(); throw Error('Port kullanımda');} catch(e){if(e.message==='Port kullanımda') throw e;}
const anvil=spawn('anvil',['--silent','--host','127.0.0.1','--port',String(port)],{stdio:'ignore'});
const manifest=process.env.PANEL_MANIFEST || 'apps/web/public/panel-local.json';
process.on('exit',()=>{anvil.kill();rmSync(manifest,{force:true});});
process.on('SIGINT',()=>process.exit());
process.on('SIGTERM',()=>process.exit());
let accounts;
for(let i=0;i<50&&!accounts;i++){
  try {accounts=await client.request({method:'eth_accounts'});}catch{await wait(200);}
}
if(!accounts)throw Error('Anvil başlatılamadı.');
const [owner,relayer]=accounts;
const wallet=createWalletClient({...net,account:owner});
async function receipt(tx){const r=await client.waitForTransactionReceipt({hash:await tx,pollingInterval:50});if(r.status!=='success')throw Error('İşlem başarısız');return r;}
async function deploy(file,name,args=[]){
  const {abi,bytecode}=JSON.parse(readFileSync('contracts/out/'+file+'/'+name+'.json'));
  const r=await receipt(wallet.deployContract({abi,bytecode:bytecode.object,args}));
  return {address:r.contractAddress,abi};
}
async function write(c,name,args,account=owner){await receipt(wallet.writeContract({...c,functionName:name,args,account}));}
const token=await deploy('Treasury.t.sol','Dollar');
const pool=await deploy('Treasury.t.sol','Pool',[token.address]);
const bridge=await deploy('AsyncRoute.t.sol','DeliveryFixture',[token.address]);
const A=toHex(1,{size:32}),B=toHex(2,{size:32});
const config={token:token.address,owner,messenger:bridge.address,bridge:bridge.address,otherBridge:bridge.address,fallbackRecipient:owner};
const home=await deploy('AsyncRoute.sol','AsyncRoute',[{...config,pool:toHex(0,{size:20}),otherChain:B}]);
const remote=await deploy('AsyncRoute.sol','AsyncRoute',[{...config,pool:pool.address,otherChain:A}]);
await write(home,'bind',[remote.address]);await write(remote,'bind',[home.address]);
await write(bridge,'register',[home.address,A]);await write(bridge,'register',[remote.address,B]);
mkdirSync('apps/web/public',{recursive:true});
writeFileSync(manifest,JSON.stringify({owner,operator:accounts[2],token:token.address,pool:pool.address,home:home.address,remote:remote.address,rpc}));
console.log('Yerel kasa hazır. Panel: npm run dev');
let packet=0n;
while(true){
  if(await client.readContract({...bridge,functionName:'packetCount'})>packet){
    await write(bridge,'deliver',[packet],relayer);packet++;
  }
  await wait(1200);
}
