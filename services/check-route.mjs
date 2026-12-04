import { createPublicClient, http, erc20Abi, parseAbi } from 'viem';
import route from './route.json' with { type: 'json' };

const messenger = '0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf';
const registry = '0xF86Cb19Ad8405AEFa7d09C778215D2Cb6eBfB228';
const networks = [
  [route.source, route.sourceChainId, process.env.FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc'],
  [route.destination, 779672, process.env.DISPATCH_RPC_URL || 'https://subnets.avax.network/dispatch/testnet/rpc']
];

async function inspect([name, expected, url]) {
  const client = createPublicClient({transport:http(url, {retryCount:0, timeout:12000})});
  const chainId = await client.getChainId();
  if (chainId !== expected) throw Error('ağ kimliği uyuşmuyor');
  const block = await client.getBlock();
  const blockNumber = block.number;
  const result = {name, chainId, block:String(blockNumber), hash:block.hash};
  async function hasCode(address) {
    const code = await client.getCode({address, blockNumber});
    return Boolean(code && code !== '0x');
  }
  result.messengerCode = await hasCode(messenger);
  if (chainId === route.sourceChainId) {
    result.registryCode = await hasCode(registry);
    result.tokenCode = await hasCode(route.token);
    result.decimals = await client.readContract({address:route.token, abi:erc20Abi, functionName:'decimals', blockNumber});
    result.latestMessenger = await client.readContract({address:registry, abi:parseAbi(['function getLatestTeleporter() view returns (address)']),functionName:'getLatestTeleporter',blockNumber});
    if (!result.tokenCode || !result.registryCode || result.decimals !== route.decimals) throw Error('kaynak sözleşmeleri uyuşmuyor');
  }
  console.log(JSON.stringify(result));
  if (!result.messengerCode) throw Error('yayımlanan messenger adresinde kod bulunamadı');
}
await Promise.all(networks.map(async network => {
  try { await inspect(network); }
  catch (error) {
    // Provider errors may contain authenticated endpoint URLs.
    console.error(network[0], 'RPC kontrolü başarısız', error.name);
    process.exitCode = 1;
  }
}));
