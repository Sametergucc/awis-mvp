import {readFileSync} from 'node:fs';
import {isAddress, isHex, parseAbi} from 'viem';
import type {Abi, Address, Hex} from 'viem';

export const routeAbi = parseAbi([
  'function bind(address other)',
  'function start(uint256 amount,uint256 reserve,uint256 minShares) returns(bytes32)',
  'function positions(bytes32 id) view returns(uint8,uint256,uint256,uint256,uint256)',
  'function invest(bytes32 id)',
  'function returnFunds(bytes32 id,uint256 minimum)',
  'function withdraw(bytes32 id)',
  'function confirmationSent(bytes32 id) view returns(bool)',
  'function confirmInvestment(bytes32 id)',
  'function policy() view returns(address,uint256,uint256,uint256,uint256)',
  'function revision() view returns(uint256)',
  'function outstanding() view returns(uint256)',
  'function confirmedPool() view returns(address)',
  'function setPolicy((address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve) next)',
  'function revokePolicy()',
  'function automate(uint256 version,bytes32 quote,uint256 expiry,uint256 observed,uint256 amount,uint256 minShares,uint256 reportedNet) returns(bytes32)',
  'event Command(bytes32 indexed id,bytes32 messageId)',
  'event Transition(bytes32 indexed id,uint8 phase,uint256 amount)',
  'event Withdrawn(bytes32 indexed id,uint256 amount)',
  'event Automated(bytes32 indexed id,bytes32 indexed quote,uint256 indexed revision,uint256 reportedNet)',
  'event PolicyChanged(uint256 indexed revision,address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve)'
]);

export function artifact(file: string, name = file) {
  const data = JSON.parse(readFileSync('contracts/out/'+file+'.sol/'+name+'.json','utf8')) as
    {abi: Abi; bytecode: {object: Hex}};
  if (!Array.isArray(data.abi) || !isHex(data.bytecode?.object) || data.bytecode.object==='0x')
    throw Error('Geçersiz Foundry çıktısı: '+name);
  return data;
}

export interface LocalManifest {
  owner: Address; operator: Address; token: Address;
  pool: Address; home: Address; remote: Address; rpc: string;
}

export function readLocalManifest(): LocalManifest {
  const data = JSON.parse(readFileSync(process.env.PANEL_MANIFEST||'apps/web/public/panel-local.json','utf8')) as Partial<LocalManifest>;
  if (![data.owner,data.operator,data.token,data.pool,data.home,data.remote].every(v=>typeof v==='string'&&isAddress(v)) ||
      typeof data.rpc!=='string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(data.rpc))
    throw Error('Yerel dağıtım kaydı geçersiz.');
  return data as LocalManifest;
}
