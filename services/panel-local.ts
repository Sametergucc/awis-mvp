import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {createPublicClient, createWalletClient,http,toHex,encodeFunctionData,parseAbi} from 'viem';
import type {Address,Abi,Hex} from 'viem';
import {artifact} from './chain-io.ts';
import {foundry} from 'viem/chains';
import {setTimeout as wait} from 'node:timers/promises';
const port=Number(process.env.PANEL_PORT || 18545);
const rpc='http://127.0.0.1:'+port;
const net={chain:foundry,transport:http(rpc,{retryCount:0})};
const client=createPublicClient(net);
try {await client.getChainId(); throw Error('Port kullanımda');} catch(e){if(e instanceof Error && e.message==='Port kullanımda') throw e;}
const anvil=spawn('anvil',['--silent','--host','127.0.0.1','--port',String(port)],{stdio:'ignore'});
const manifest=process.env.PANEL_MANIFEST || 'apps/web/public/panel-local.json';
const deliveryPauseFile=process.env.PANEL_DELIVERY_PAUSE_FILE;
process.on('exit',()=>{anvil.kill();rmSync(manifest,{force:true});});
process.on('SIGINT',()=>process.exit());
process.on('SIGTERM',()=>process.exit());
const walletClient=createWalletClient(net);
let accounts: Address[] | undefined;
for(let i=0;i<50&&!accounts;i++){
  try {accounts=await walletClient.getAddresses();}catch{await wait(200);}
}
if(!accounts)throw Error('Anvil başlatılamadı.');
const [owner,relayer]=accounts;
const wallet=createWalletClient({...net,account:owner});
async function receipt(tx: Hex | Promise<Hex>){const r=await client.waitForTransactionReceipt({hash:await tx,pollingInterval:50});if(r.status!=='success')throw Error('İşlem başarısız');return r;}
async function deploy(file:string,name:string,args:readonly unknown[] = []){
  const {abi,bytecode}=artifact(file.replace(/\.sol$/, ''),name);
  const r=await receipt(wallet.deployContract({abi,bytecode:bytecode.object,args}));
  if(!r.contractAddress)throw Error('Dağıtım adresi bulunamadı.');
  return {address:r.contractAddress,abi};
}
async function write(c:{address:Address; abi:Abi},name:string,args:readonly unknown[],account=owner){
  const data=encodeFunctionData({abi:c.abi,functionName:name,args});
  await receipt(wallet.sendTransaction({to:c.address,data,account}));
}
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
  if((!deliveryPauseFile || !existsSync(deliveryPauseFile)) &&
    await client.readContract({address:bridge.address,abi:parseAbi(['function packetCount() view returns(uint256)']),functionName:'packetCount'})>packet){
    await write(bridge,'deliver',[packet],relayer);packet++;
  }
  await wait(1200);
}
