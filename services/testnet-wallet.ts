import type {EIP1193Provider, Address, Hex} from 'viem';

interface SigningRequest {
 network: string;
 purpose: string;
 assetAmount: string;
 signer?: string;
 expiresAt?: number;
 request: {from:Address; to?:Address; chainId:Hex; nonce:Hex; value:Hex; data:Hex};
}
const plan = await fetch('/request').then(r=>r.json()) as SigningRequest|null;
const summary = document.querySelector<HTMLPreElement>('#summary');
const connect = document.querySelector<HTMLButtonElement>('#connect');
const sign = document.querySelector<HTMLButtonElement>('#sign');
const statusBox = document.querySelector<HTMLParagraphElement>('#status');
if (!summary || !connect || !sign || !statusBox) throw Error('İmza sayfası eksik.');
const injected = (window as Window & {ethereum?: EIP1193Provider & {isMetaMask?:boolean;isAvalanche?:boolean}}).ethereum;
function errorText(e:unknown) {
 const code = typeof e==='object' && e && 'code' in e ? e.code : '';
 const message = typeof e==='object' && e && 'message' in e ? e.message : String(e);
 return '('+code+'): '+message;
}

let metamask: EIP1193Provider|undefined;
window.addEventListener('eip6963:announceProvider',e=>{const detail=(e as CustomEvent<{info:{rdns:string};provider:EIP1193Provider}>).detail;if(detail.info.rdns==='io.metamask')metamask=detail.provider;});
window.dispatchEvent(new Event('eip6963:requestProvider'));
if(plan){
 const tx=plan.request;
 const dispatch=tx.chainId==='0xbe598';
 summary.textContent=[plan.network,plan.purpose,(plan.signer??'Hazine')+': '+tx.from,'Hedef: '+(tx.to||'Yeni sözleşme'),'Tutar: '+plan.assetAmount,'Gas: '+(dispatch?'DIS':'test AVAX')].join('\n');
 let p:EIP1193Provider|undefined;
 let a:Address|undefined;
 connect.disabled=false;
 connect.onclick=async()=>{
 connect.disabled=true;sign.disabled=true;
 try{
 p=metamask||(injected?.isMetaMask&&!injected.isAvalanche?injected:undefined);
 if(!p)throw Error('Bu tarayıcıda MetaMask bulunamadı. Adresi MetaMask eklentisinin kurulu olduğu Chrome veya Edge’e yapıştır.');
 const list=await p.request({method:'eth_requestAccounts'});
 a=list[0];
 if(a?.toLowerCase()!==tx.from.toLowerCase()){
 await p.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]});
 [a]=await p.request({method:'eth_accounts'});
 }
 if(a?.toLowerCase()!==tx.from.toLowerCase())throw Error('MetaMask’ta istenen hesabı seç: '+tx.from);
 sign.disabled=false;statusBox.textContent='Bağlandı: '+a;
 }catch(e){statusBox.textContent='Hesap bağlantısı '+errorText(e);}finally{connect.disabled=false;}
 };
 sign.onclick=async()=>{
 sign.disabled=true;
 let stage='Ağ seçimi';
 try{
 if(!p||!a)throw Error('İstenen hesabı bağla.');
 try{if(await p.request({method:'eth_chainId'})!==tx.chainId)await p.request({method:'wallet_switchEthereumChain',params:[{chainId:tx.chainId}]});}catch(e){
 if(typeof e!=='object'||!e||!('code' in e)||e.code!==4902||!dispatch)throw e;
 await p.request({method:'wallet_addEthereumChain',params:[{chainId:tx.chainId,chainName:'Dispatch Testnet',nativeCurrency:{name:'DIS',symbol:'DIS',decimals:18},rpcUrls:['https://subnets.avax.network/dispatch/testnet/rpc'],blockExplorerUrls:['https://subnets-test.avax.network/dispatch']}]});}
 if(await p.request({method:'eth_chainId'})!==tx.chainId)throw Error('Cüzdanda istenen test ağını seç.');
 stage='Hesap kontrolü';
 const [current]=await p.request({method:'eth_accounts'});if(current?.toLowerCase()!==tx.from.toLowerCase())throw Error('Seçili hesap değişti. Yeniden bağlan.');
 const nonce=await p.request({method:'eth_getTransactionCount',params:[a,'pending']});if(BigInt(nonce)!==BigInt(tx.nonce))throw Error('Nonce değişti. Önce mevcut işlem kontrol edilmeli.');
 stage='İşlem onayı';
 if(plan.expiresAt && Date.now()/1000>=plan.expiresAt)throw Error('İmza isteğinin süresi doldu. Yeni istek hazırlayın.');
 const hash=await p.request({method:'eth_sendTransaction',params:[tx]});statusBox.textContent='Gönderildi. İşlem kimliği: '+hash;
 }catch(e){statusBox.textContent=stage+' '+errorText(e);sign.disabled=false;}
 };
}else summary.textContent='Bekleyen imza yok.';
