const upstream = 'https://subnets.avax.network/dispatch/testnet/rpc';
const readMethods = new Set([
  'eth_chainId', 'eth_blockNumber', 'eth_getBlockByNumber', 'eth_call',
  'eth_getLogs', 'eth_getTransactionByHash', 'eth_getTransactionReceipt'
]);
const remote = '0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce';
const pool = '0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374';
const quantity = /^0x[0-9a-f]{1,16}$/i;

export default {
  async fetch(request: Request) {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const text = await request.text();
    if (text.length > 16384) return new Response(null, { status: 413 });
    let payload: unknown;
    try { payload = JSON.parse(text); }
    catch { return new Response(null, { status: 400 }); }
    const requests = Array.isArray(payload) ? payload : [payload];
    if (!requests.length || requests.length > 16 || requests.some(item => {
      if (!item || item.jsonrpc !== '2.0' || !readMethods.has(item.method)) return true;
      if (item.method === 'eth_call') {
        const to = item.params?.[0]?.to;
        return typeof to !== 'string' || ![remote, pool].includes(to.toLowerCase());
      }
      if (item.method === 'eth_getLogs') {
        const options = item.params?.[0];
        return typeof options?.address !== 'string' || options.address.toLowerCase() !== remote ||
          typeof options.fromBlock !== 'string' || typeof options.toBlock !== 'string' ||
          !quantity.test(options.fromBlock) || !quantity.test(options.toBlock) ||
          BigInt(options.toBlock) < BigInt(options.fromBlock) ||
          BigInt(options.toBlock) - BigInt(options.fromBlock) >= 100n;
      }
      return item.method === 'eth_getBlockByNumber' && item.params?.[1] !== false;
    })) return new Response(null, { status: 400 });

    try {
      const result = await fetch(upstream, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: text, cache: 'no-store', signal: AbortSignal.timeout(5000)
      });
      return new Response(await result.text(), {
        status: result.status,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
      });
    } catch {
      return new Response(null, { status: 502 });
    }
  }
};
