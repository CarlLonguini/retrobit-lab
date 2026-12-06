import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createLocalServer } from '../tools/serve.mjs';

async function withServer(t) {
  const server = createLocalServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())));
  assert.equal(server.address().address, '127.0.0.1');
  return 'http://127.0.0.1:' + server.address().port;
}

test('servidor local entrega o HTML distribuído em / e /index.html', async (t) => {
  const url = await withServer(t);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const a = await fetch(url + '/');
  assert.equal(a.status, 200);
  assert.equal(a.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(await a.text(), html);
  const b = await fetch(url + '/index.html', { method: 'HEAD' });
  assert.equal(b.status, 200);
  assert.equal(await b.text(), '');
});

test('servidor só serve a página, sem acesso a arquivos arbitrários', async (t) => {
  const url = await withServer(t);
  const a = await fetch(url + '/package.json');
  assert.equal(a.status, 404);
  await a.text();
  const b = await fetch(url, { method: 'POST', body: 'exemplo' });
  assert.equal(b.status, 405);
  assert.equal(b.headers.get('allow'), 'GET, HEAD');
  await b.text();
});
