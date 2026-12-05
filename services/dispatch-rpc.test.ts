import assert from 'node:assert/strict';
import test from 'node:test';
import dispatch from '../api/dispatch-rpc.ts';

const request = (payload: unknown) => new Request('https://example.test/api/dispatch-rpc', {
  method: 'POST', body: JSON.stringify(payload)
});
test('Dispatch proxy batches reads and rejects writes and unbounded logs', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async (_url: string, options?: RequestInit) =>
    Response.json({ body: JSON.parse(String(options?.body)) }));
  assert.equal((await dispatch.fetch(request({ jsonrpc: '2.0', method: 'eth_sendRawTransaction' }))).status, 400);
  assert.equal((await dispatch.fetch(request({ jsonrpc: '2.0', method: 'eth_getLogs', params: [{}] }))).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  const batch = [{ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }];
  const response = await dispatch.fetch(request(batch));
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(upstream.mock.calls[0].arguments[1]?.cache, 'no-store');
  assert.deepEqual(await response.json(), { body: batch });
  assert.equal(upstream.mock.callCount(), 1);
});
