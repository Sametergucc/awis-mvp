import http from 'node:http';
import {readFile} from 'node:fs/promises';

const port=Number(process.env.SIGN_PORT||4188);
const host='127.0.0.1:'+port;
const page=`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AWIS · Test ağı imzası</title><style>body{font:17px/1.6 system-ui;max-width:44rem;margin:8vh auto;padding:1rem;color:#19383c}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;padding:.7rem 1rem}</style>
<h1>Test ağı imzası</h1><pre id="summary"></pre><button id="connect" disabled>MetaMask hesabını bağla</button> <button id="sign" disabled>İşlemi MetaMask’ta incele</button><p id="status" role="status"></p>
<script type="module">
const plan=await fetch('/request').then(r=>r.json());
const statusBox=document.getElementById('status');
let metamask;
window.addEventListener('eip6963:announceProvider',e=>{if(e.detail.info.rdns==='io.metamask')metamask=e.detail.provider;});
window.dispatchEvent(new Event('eip6963:requestProvider'));
if(plan){
 const tx=plan.request;
 const dispatch=tx.chainId==='0xbe598';
 summary.textContent=[plan.network,plan.purpose,'Hazine: '+tx.from,'Hedef: '+(tx.to||'Yeni sözleşme'),'Tutar: '+plan.assetAmount,'Gas: '+(dispatch?'DIS':'test AVAX')].join('\\n');
 let p,a;
 connect.disabled=false;
 connect.onclick=async()=>{
 connect.disabled=true;sign.disabled=true;
 try{
 p=metamask||(window.ethereum?.isMetaMask&&!window.ethereum?.isAvalanche?window.ethereum:null);
 if(!p)throw Error('Bu tarayıcıda MetaMask bulunamadı. Adresi MetaMask eklentisinin kurulu olduğu Chrome veya Edge’e yapıştır.');
 const list=await p.request({method:'eth_requestAccounts'});
 a=list[0];
 if(a?.toLowerCase()!==tx.from.toLowerCase()){
 await p.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]});
 [a]=await p.request({method:'eth_accounts'});
 }
 if(a?.toLowerCase()!==tx.from.toLowerCase())throw Error('MetaMask’ta hazine hesabını seç: '+tx.from);
 sign.disabled=false;statusBox.textContent='Bağlandı: '+a;
 }catch(e){statusBox.textContent='Hesap bağlantısı ('+(e.code??'')+'): '+e.message;}finally{connect.disabled=false;}
 };
 sign.onclick=async()=>{
 sign.disabled=true;
 let stage='Ağ seçimi';
 try{
 try{if(await p.request({method:'eth_chainId'})!==tx.chainId)await p.request({method:'wallet_switchEthereumChain',params:[{chainId:tx.chainId}]});}catch(e){
 if(e.code!==4902||!dispatch)throw e;
 await p.request({method:'wallet_addEthereumChain',params:[{chainId:tx.chainId,chainName:'Dispatch Testnet',nativeCurrency:{name:'DIS',symbol:'DIS',decimals:18},rpcUrls:['https://subnets.avax.network/dispatch/testnet/rpc'],blockExplorerUrls:['https://subnets-test.avax.network/dispatch']}]});}
 if(await p.request({method:'eth_chainId'})!==tx.chainId)throw Error('Cüzdanda istenen test ağını seç.');
 stage='Hesap kontrolü';
 const [current]=await p.request({method:'eth_accounts'});if(current?.toLowerCase()!==tx.from.toLowerCase())throw Error('Seçili hesap değişti. Yeniden bağlan.');
 const nonce=await p.request({method:'eth_getTransactionCount',params:[a,'pending']});if(BigInt(nonce)!==BigInt(tx.nonce))throw Error('Nonce değişti. Önce mevcut işlem kontrol edilmeli.');
 stage='İşlem onayı';
 const hash=await p.request({method:'eth_sendTransaction',params:[tx]});statusBox.textContent='Gönderildi. İşlem kimliği: '+hash;
 }catch(e){statusBox.textContent=stage+' ('+(e.code??'')+'): '+e.message;sign.disabled=false;}
 };
}else summary.textContent='Bekleyen imza yok.';
</script></html>`;
http.createServer(async(req,res)=>{
 if(req.headers.host!==host||req.method!=='GET'){res.writeHead(403);return res.end();}
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Frame-Options','DENY');
 if(req.url==='/request'){res.setHeader('Content-Type','application/json');try{res.end(await readFile('.phase8/next.json'));}catch{res.end('null');}return;}
 if(req.url!=='/'){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page);
}).listen(port,'127.0.0.1',()=>console.log('http://'+host+'/'));
