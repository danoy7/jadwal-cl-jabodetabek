#!/usr/bin/env node
// Server statis kecil untuk dist/ dengan header cache seperti produksi (lihat public/vercel.json)
// dan kompresi gzip. Dipakai untuk uji lokal dan e2e; menghitung permintaan per jalur.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECURITY, cacheControl } from './headers.js';
import middleware from '../middleware.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

// Server uji lokal. Meniru Vercel: header dari headers.js, dan middleware.js untuk /pengelola
// (kredensial dari `env`, bawaan process.env).
export function startServer({
  dir = join(root, 'dist'),
  port = 0,
  gzip = true,
  env = process.env,
} = {}) {
  const stats = {}; // jalur -> { n: jumlah permintaan, bytes: byte yang dikirim }
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/pengelola' || path.startsWith('/pengelola/')) {
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers))
        if (typeof v === 'string') headers.set(k, v);
      const r = await middleware(new Request('http://127.0.0.1' + req.url, { headers }), env);
      if (r) {
        res.writeHead(r.status, { ...SECURITY, ...Object.fromEntries(r.headers) });
        res.end(Buffer.from(await r.arrayBuffer()));
        return;
      }
    }
    if (path.endsWith('/')) path += 'index.html';
    else if (!extname(path) && existsSync(join(dir, path, 'index.html'))) path += '/index.html';
    const file = normalize(join(dir, path));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('tidak ditemukan');
      return;
    }
    let body = readFileSync(file);
    const type = TYPES[extname(file)] || 'application/octet-stream';
    const headers = { ...SECURITY, 'Content-Type': type, 'Cache-Control': cacheControl(path) };
    const text = /^(text|application\/(json|manifest))/.test(type);
    if (gzip && text && body.length > 256 && /gzip/.test(req.headers['accept-encoding'] || '')) {
      body = gzipSync(body);
      headers['Content-Encoding'] = 'gzip';
    }
    (stats[path] ||= { n: 0, bytes: 0 }).n++;
    stats[path].bytes += body.length;
    res.writeHead(200, { ...headers, 'Content-Length': body.length }).end(body);
  });
  return new Promise((ok) =>
    server.listen(port, '127.0.0.1', () =>
      ok({
        url: `http://127.0.0.1:${server.address().port}/`,
        stats,
        close: () => new Promise((r) => server.close(r)),
      }),
    ),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer({ port: +process.env.PORT || 8080 });
  console.log('Melayani dist/ di', s.url);
}
