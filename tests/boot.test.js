import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadJadwal } from '../src/js/boot.js';

const real = readFileSync(new URL('../src/data/jadwal.json', import.meta.url), 'utf8');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const digest = async (buf) => createHash('sha256').update(Buffer.from(buf)).digest('hex');
const ok = (body) => ({
  ok: true,
  status: 200,
  json: async () => JSON.parse(body),
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
});
const bad = (status) => ({ ok: false, status });
const serve =
  (file, body, ver = {}) =>
  async (url) =>
    url.endsWith('version.json')
      ? ok(JSON.stringify({ file, sha256: sha(body), ...ver }))
      : ok(body);

test('loadJadwal: version.json tanpa cache, lalu berkas data berhash dengan cache biasa', async () => {
  const calls = [];
  const f = serve('jadwal.abc123.json', real);
  const spy = async (url, opt) => (calls.push([url, opt]), f(url, opt));
  const data = await loadJadwal(spy, 'data/', digest);
  assert.equal(data.rows.length, 1168);
  assert.deepEqual(calls[0], ['data/version.json', { cache: 'no-cache' }]);
  assert.deepEqual(calls[1], ['data/jadwal.abc123.json', undefined]);
});

test('loadJadwal: gagal bila offline atau server error (aplikasi tidak jalan tanpa internet)', async () => {
  const offline = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(loadJadwal(offline, 'data/', digest), /Failed/);
  await assert.rejects(
    loadJadwal(async () => bad(503), 'data/', digest),
    /503/,
  );
});

test('loadJadwal: menolak nama berkas mencurigakan', async () => {
  for (const file of ['../../etc/passwd', 'jadwal.x.json', 'http://evil.test/jadwal.abcd.json']) {
    await assert.rejects(loadJadwal(serve(file, real), 'data/', digest), /tidak valid/);
  }
});

test('loadJadwal: menolak data yang hash-nya tidak cocok (diubah di hosting)', async () => {
  const tampered = real.replace('Bekasi', 'Bekasl');
  const f = async (url) =>
    url.endsWith('version.json')
      ? ok(JSON.stringify({ file: 'jadwal.abc123.json', sha256: sha(real) }))
      : ok(tampered);
  await assert.rejects(loadJadwal(f, 'data/', digest), /hash data tidak cocok/);
  await assert.rejects(
    loadJadwal(serve('jadwal.abc123.json', real, { sha256: 'xyz' }), 'data/', digest),
    /hash/,
  );
});

test('loadJadwal: menolak data bermuatan markup walau hash-nya cocok', async () => {
  const d = JSON.parse(real);
  d.stations.BKS = '<img src=x onerror=alert(1)>';
  const evil = JSON.stringify(d);
  await assert.rejects(
    loadJadwal(serve('jadwal.abc123.json', evil), 'data/', digest),
    /tidak valid/,
  );
});
