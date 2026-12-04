import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { promisify } from 'node:util';

test('Dispatch RPC kesildiğinde Fuji gözlemi yazılır ve ekonomik çağrı üretilmez', async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const methods: Record<string, unknown> = {
    eth_chainId: '0xa869',
    eth_getBlockByNumber: { number: '0x1', timestamp: '0x' + timestamp.toString(16) },
    eth_gasPrice: '0xa0'
  };
  const rpc = createServer(async (request, response) => {
    if (request.url?.startsWith('/dispatch')) {
      response.writeHead(429).end('Test rate limit');
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { id, method } = JSON.parse(Buffer.concat(chunks).toString());
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ jsonrpc: '2.0', id, result: methods[method] ?? null }));
  });
  await new Promise<void>(resolve => rpc.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http://127.0.0.1:' + (rpc.address() as AddressInfo).port;
    const { stdout } = await promisify(execFile)(process.execPath,
      ['--experimental-strip-types', 'services/route-economics-check.ts',
        '--candidate=0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374'], {
        env: { ...process.env, FUJI_RPC_URL: base + '/fuji', DISPATCH_RPC_URL: base + '/dispatch?rpc-secret-fixture' },
        timeout: 10000
      });
    const report = JSON.parse(stdout);
    assert.equal(report.readiness.networks.fuji.block, '1');
    assert.equal(report.readiness.gas.fuji.weiPerGas, '160');
    assert.equal(report.readiness.networks.dispatch, null);
    assert.equal(report.readiness.gas.dispatch, null);
    assert.ok(report.readiness.failed.some((failure: { http?: number }) => failure.http === 429));
    assert.equal(report.technicalPool, null);
    assert.equal(report.candidate, null);
    assert.equal(report.readiness.approvalEstimate, null);
    assert.equal(report.economic.decision, 'veri yetersiz');
    assert.equal(report.economic.calls, null);
    assert.doesNotMatch(stdout, /rpc-secret-fixture/);
  } finally {
    await new Promise<void>((resolve, reject) => rpc.close(error => error ? reject(error) : resolve()));
  }
});
