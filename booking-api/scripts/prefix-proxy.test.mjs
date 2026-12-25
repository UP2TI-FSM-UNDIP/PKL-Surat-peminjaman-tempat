import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';

import { createProxy, parseRoutes, resolve } from './prefix-proxy.mjs';

const routes = parseRoutes('/app=http://127.0.0.1:1,/app/staging=http://127.0.0.1:2');

test('resolve memilih prefix terpanjang dan membuang prefix', () => {
  assert.equal(resolve(routes, '/app/staging/admin?x=1').path, '/admin?x=1');
  assert.equal(resolve(routes, '/app/staging/admin').route.prefix, '/app/staging');
  assert.equal(resolve(routes, '/app/peminjam').path, '/peminjam');
  assert.equal(resolve(routes, '/app').path, '/');
  assert.equal(resolve(routes, '/app?x=1').path, '/?x=1');
  assert.equal(resolve(routes, '/apps'), null);
  assert.equal(resolve(routes, '/other'), null);
});

test('proxy meneruskan method, body, prefix, dan header redirect', async () => {
  const seen = [];
  const backend = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, prefix: req.headers['x-forwarded-prefix'], xff: req.headers['x-forwarded-for'], body });
      res.writeHead(302, { Location: '/app/x', 'Set-Cookie': ['a=1', 'b=2'] }).end();
    });
  });
  await new Promise((r) => backend.listen(0, '127.0.0.1', r));
  const proxy = createProxy(parseRoutes(`/app=http://127.0.0.1:${backend.address().port}`));
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));

  const res = await fetch(`http://127.0.0.1:${proxy.address().port}/app/login`, {
    method: 'POST', body: 'hi', redirect: 'manual', headers: { 'x-forwarded-for': '1.2.3.4' },
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/app/x');
  assert.deepEqual(res.headers.getSetCookie(), ['a=1', 'b=2']);
  assert.deepEqual(seen[0], { method: 'POST', url: '/login', prefix: '/app', xff: '1.2.3.4, 127.0.0.1', body: 'hi' });

  assert.equal((await fetch(`http://127.0.0.1:${proxy.address().port}/nope`)).status, 404);
  proxy.close();
  backend.close();
});

test('hanya aset build ber-hash yang ditemukan mendapat Cache-Control immutable', async () => {
  const backend = http.createServer((req, res) => {
    res.writeHead(req.url.includes('hilang') ? 404 : 200, { 'Content-Type': 'text/plain', 'Set-Cookie': ['a=1', 'b=2'] }).end('isi');
  });
  await new Promise((r) => backend.listen(0, '127.0.0.1', r));
  const proxy = createProxy(parseRoutes(`/app=http://127.0.0.1:${backend.address().port}`));
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
  const get = (path) => fetch(`http://127.0.0.1:${proxy.address().port}/app${path}`);

  const asset = await get('/build/assets/app-abc123.js');
  assert.equal(asset.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.deepEqual(asset.headers.getSetCookie(), ['a=1', 'b=2']);
  assert.equal(await asset.text(), 'isi');
  for (const path of ['/build/assets/hilang.js', '/build/manifest.json', '/illustration.png', '/peminjam']) {
    assert.equal((await get(path)).headers.get('cache-control'), null, path);
  }
  proxy.close();
  backend.close();
});
