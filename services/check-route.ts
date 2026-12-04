import { createPublicClient, http, erc20Abi, parseAbi } from 'viem';
import type {Address} from 'viem';
import route from './route.json' with { type: 'json' };

const messenger = '0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf';
const registry = '0xF86Cb19Ad8405AEFa7d09C778215D2Cb6eBfB228';
const networks: [string,number,string][] = [
  [route.source, route.sourceChainId, process.env.FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc'],
  [route.destination, 779672, process.env.DISPATCH_RPC_URL || 'https://subnets.avax.network/dispatch/testnet/rpc']
];

async function inspect([name, expected, url]: [string,number,string]) {
  const client = createPublicClient({transport:http(url, {retryCount:0, timeout:12000})});
  const chainId = await client.getChainId();
  if (chainId !== expected) throw Error('ağ kimliği uyuşmuyor');
  const block = await client.getBlock();
  const blockNumber = block.number;
  const result = {name, chainId, block:String(blockNumber), hash:block.hash, messengerCode:await hasCode(messenger)};
  async function hasCode(address: Address) {
    const code = await client.getCode({address, blockNumber});
    return Boolean(code && code !== '0x');
  }
  let sourceDetails;
  if (chainId === route.sourceChainId) {
    const registryCode = await hasCode(registry);
    const sourceToken = route.token as Address;
    const tokenCode = await hasCode(sourceToken);
    const decimals = await client.readContract({address:sourceToken, abi:erc20Abi, functionName:'decimals', blockNumber});
    const latestMessenger = await client.readContract({address:registry, abi:parseAbi(['function getLatestTeleporter() view returns (address)']),functionName:'getLatestTeleporter',blockNumber});
    if (!tokenCode || !registryCode || decimals !== route.decimals) throw Error('kaynak sözleşmeleri uyuşmuyor');
    sourceDetails = {registryCode, tokenCode, decimals, latestMessenger};
  }
  console.log(JSON.stringify({...result,...sourceDetails}));
  if (!result.messengerCode) throw Error('yayımlanan messenger adresinde kod bulunamadı');
}
await Promise.all(networks.map(async network => {
  try { await inspect(network); }
  catch (error) {
    // Provider errors may contain authenticated endpoint URLs.
    console.error(network[0], 'RPC kontrolü başarısız', error instanceof Error ? error.name : 'Error');
    process.exitCode = 1;
  }
}));
