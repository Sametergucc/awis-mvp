import http from 'node:http';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

const walletSource = await readFile(new URL('./testnet-wallet.ts', import.meta.url), 'utf8');
const walletScript = ts.transpileModule(walletSource, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;

const port=Number(process.env.SIGN_PORT||4188);
const host='127.0.0.1:'+port;
const page=`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AWIS · Test ağı imzası</title><style>body{font:17px/1.6 system-ui;max-width:44rem;margin:8vh auto;padding:1rem;color:#19383c}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;padding:.7rem 1rem}</style>
<h1>Test ağı imzası</h1><pre id="summary"></pre><button id="connect" disabled>MetaMask hesabını bağla</button> <button id="sign" disabled>İşlemi MetaMask’ta incele</button><p id="status" role="status"></p>
<script type="module" src="/wallet.js"></script></html>`;
http.createServer(async(req,res)=>{
 if(req.headers.host!==host||req.method!=='GET'){res.writeHead(403);return res.end();}
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Frame-Options','DENY');
 if(req.url==='/request'){res.setHeader('Content-Type','application/json');try{res.end(await readFile('.phase8/next.json'));}catch{res.end('null');}return;}
 if(req.url==='/wallet.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(walletScript);return;}
 if(req.url!=='/'){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page);
}).listen(port,'127.0.0.1',()=>console.log('http://'+host+'/'));
