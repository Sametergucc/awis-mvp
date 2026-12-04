import test from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import route from './route.json' with { type: 'json' };

test('Boşta tutma karşılaştırması ve bekleyen havuz işlem yürütmez', () => {
  assert.equal(route.baselineBps, 0);
  assert.equal(route.executionEnabled, false);
  assert.equal(route.pool, null);
});

test('Üretim sayfası ve JavaScript paketi yerel HTTP üzerinden sunulur', async t => {
  const server = await preview({root:'apps/web', preview:{host:'127.0.0.1',port:0}});
  t.after(() => server.close());
  const address=server.httpServer?.address();
  assert.ok(address && typeof address!=='string');
  const origin = 'http://127.0.0.1:' + address.port;
  const res = await fetch(origin);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /lang="tr"/);
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  assert.ok(asset);
  const js = await fetch(new URL(asset, origin));
  assert.equal(js.status, 200);
  assert.match(await js.text(), /Hazine rotası/);
});
