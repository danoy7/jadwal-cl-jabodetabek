import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from '../scripts/build.js';
import { CSP, SECURITY, cspHeader } from '../scripts/headers.js';

const r = build();
const dist = (p) => readFileSync(new URL('../dist/' + p, import.meta.url), 'utf8');
const html = dist('index.html');

test('HTML: tanpa skrip inline dan tanpa penangan on*= (CSP script-src self berlaku)', () => {
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  for (const s of scripts) assert.match(s, /\bsrc=/, 'skrip inline: ' + s);
  assert.ok(
    !/\son[a-z]+\s*=/i.test(html.replace(/<style[\s\S]*?<\/style>/g, '')),
    'penangan inline',
  );
  assert.match(html, /http-equiv="Content-Security-Policy"/);
});

test('CSP: ketat, tanpa eval, inline hanya untuk gaya', () => {
  const h = cspHeader();
  assert.ok(!h.includes('unsafe-eval'));
  assert.deepEqual(CSP['script-src'], ["'self'"]);
  assert.match(h, /frame-ancestors 'none'/);
  assert.match(h, /object-src 'none'/);
  assert.match(h, /base-uri 'none'/);
  assert.match(h, /connect-src 'self'/);
  for (const [k, v] of Object.entries(CSP)) {
    if (k !== 'style-src') assert.ok(!v.includes("'unsafe-inline'"), k);
    assert.ok(!v.includes('*'), k);
  }
});

test('header keamanan ada di vercel.json dan _headers', () => {
  const vj = JSON.parse(dist('vercel.json'));
  const keys = vj.headers[0].headers.map((x) => x.key);
  const hf = dist('_headers');
  for (const k of Object.keys(SECURITY)) {
    assert.ok(keys.includes(k), 'vercel.json ' + k);
    assert.ok(hf.includes(k + ':'), '_headers ' + k);
  }
  for (const k of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy']) {
    assert.ok(Object.hasOwn(SECURITY, k));
  }
});

test('version.json memuat SHA-256 yang cocok dengan berkas data', () => {
  const ver = JSON.parse(dist('data/version.json'));
  const data = readFileSync(new URL('../dist/data/' + ver.file, import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'), ver.sha256);
  assert.ok(Buffer.byteLength(JSON.stringify(ver)) < 130);
  assert.ok(r.html > 0);
});

test('kode aplikasi tidak memakai eval, new Function, document.write', () => {
  const js = dist(r.name.js);
  assert.ok(!/\beval\s*\(/.test(js));
  assert.ok(!/new Function\s*\(/.test(js));
  assert.ok(!/document\.write\s*\(/.test(js));
});

test('CSP & header tambahan: tanpa on*=, tanpa frame/plugin, upgrade ke HTTPS, HSTS', () => {
  const h = cspHeader();
  assert.match(h, /script-src-attr 'none'/);
  assert.match(h, /frame-src 'none'/);
  assert.match(h, /upgrade-insecure-requests/);
  assert.match(SECURITY['Strict-Transport-Security'], /max-age=31536000/);
  assert.equal(SECURITY['X-Frame-Options'], 'DENY');
  assert.match(SECURITY['Permissions-Policy'], /camera=\(\).*geolocation=\(\)/);
});

test('security.txt (RFC 9116) tersedia dengan Contact dan Expires', () => {
  const t = dist('.well-known/security.txt');
  assert.match(t, /^Contact: https:\/\//m);
  const exp = /^Expires: (.+)$/m.exec(t);
  assert.ok(exp && new Date(exp[1]) > new Date());
});

test('tidak ada server, basis data, atau kueri SQL di aplikasi (SQL injection tidak berlaku)', () => {
  const js = dist(r.name.js);
  assert.ok(!/\b(SELECT|INSERT|UPDATE|DELETE)\s+(\*|INTO|FROM)\b/i.test(js));
  // Semua permintaan jaringan hanya ke berkas statis milik sendiri.
  const urls = [...js.matchAll(/fetch\(\s*["'`]([^"'`]+)/g)].map((m) => m[1]);
  for (const u of urls) assert.ok(!/^https?:/i.test(u), u);
  const vj = JSON.parse(dist('vercel.json'));
  assert.ok(!vj.rewrites && !vj.functions, 'tidak ada fungsi server');
  // Satu-satunya kode server: middleware.js, hanya untuk /pengelola dan tanpa basis data.
  const mw = readFileSync(new URL('../middleware.js', import.meta.url), 'utf8');
  assert.ok(!/\b(SELECT|INSERT|UPDATE|DELETE)\s+(\*|INTO|FROM)\b/i.test(mw));
  assert.ok(!/fetch\(/.test(mw));
});

test('vercel.json di akar repo sinkron dengan scripts/headers.js dan tanpa fungsi server', async () => {
  const { rootVercelJson } = await import('../scripts/headers.js');
  const root = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
  assert.equal(root, rootVercelJson(), 'jalankan npm run build lalu commit vercel.json');
  const vj = JSON.parse(root);
  assert.equal(vj.outputDirectory, 'dist');
  assert.equal(vj.buildCommand, 'npm run build');
  assert.ok(!vj.rewrites && !vj.functions && !vj.redirects);
  const keys = vj.headers[0].headers.map((x) => x.key);
  for (const k of Object.keys(SECURITY)) assert.ok(keys.includes(k), k);
});
