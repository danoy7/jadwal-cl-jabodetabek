import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build, bundleJs } from '../scripts/build.js';

const dist = (p) => new URL('../dist/' + p, import.meta.url);
const r = build();
const html = readFileSync(dist('index.html'), 'utf8');

test('index.html: kerangka kecil, tanpa penanda tersisa, merujuk aset berhash yang ada', () => {
  assert.ok(!html.includes('{{'));
  assert.ok(r.html < 18_000, `kerangka ${r.html} byte`); // isi Bantuan ikut di HTML
  for (const id of ['vc', 'vs', 'vp', 'vl', 'vn', 'vh', 'pbd', 'mps', 'go', 'boot', 'pk', 'day']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /<html lang="id">/);
  for (const f of Object.values(r.name).filter((n) => n.startsWith('assets/'))) {
    assert.ok(html.includes(f), f);
    assert.ok(existsSync(dist(f)), f);
  }
});

test('data jadwal dipisah: tidak tertanam di JavaScript, dirujuk lewat version.json', () => {
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('1125 B1 DP'), 'baris Gapeka masih tertanam di kode');
  const ver = JSON.parse(readFileSync(dist('data/version.json'), 'utf8'));
  assert.match(ver.file, /^jadwal\.[0-9a-f]{8}\.json$/);
  const data = JSON.parse(readFileSync(dist('data/' + ver.file), 'utf8'));
  assert.equal(data.rows.length, 1168);
  assert.ok(readFileSync(dist('data/version.json')).length < 130);
});

test('bundel JavaScript valid dan tanpa import/export tersisa', () => {
  const js = bundleJs();
  assert.doesNotThrow(() => new Function(js));
  assert.ok(!/^\s*(import|export)\s/m.test(js));
});

test('anggaran kuota: kunjungan pertama < 90 KB terkompresi, tanpa service worker', () => {
  const wire = (f, text = true) => {
    const b = readFileSync(dist(f));
    return text ? gzipSync(b).length : b.length;
  };
  const total = [
    wire('index.html'),
    wire(r.name.css),
    wire(r.name.js),
    wire('data/' + r.name.data),
    wire(r.name.logo, false),
  ].reduce((a, b) => a + b, 0);
  assert.ok(total < 90_000, `total ${total} byte`);
  const sw = readFileSync(dist('sw.js'), 'utf8');
  assert.ok(!sw.includes('addAll') && sw.includes('unregister'), 'sw.js harus kill-switch');
  const js = readFileSync(dist(r.name.js), 'utf8');
  assert.ok(!js.includes('serviceWorker.register'));
});

test('pemberitahuan.json ikut ke dist dengan nama tetap dan tidak di-cache lama', async () => {
  const { readFileSync } = await import('node:fs');
  const { cacheControl: cacheFor } = await import('../scripts/headers.js');
  const d = JSON.parse(readFileSync(new URL('../dist/data/pemberitahuan.json', import.meta.url)));
  assert.ok(Array.isArray(d.items));
  if (cacheFor) assert.equal(cacheFor('/data/pemberitahuan.json'), 'no-cache');
});
