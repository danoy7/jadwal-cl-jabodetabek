#!/usr/bin/env node
// Build tanpa dependensi. Hasil (dist/):
//   index.html                 kerangka kecil, selalu divalidasi ulang (no-cache)
//   assets/app.<hash>.js|css   kode dan gaya, di-cache lama (nama berhash)
//   assets/logo.<hash>.svg
//   data/version.json          penunjuk versi data, ~100 byte, tidak di-cache
//   data/jadwal.<hash>.json    Gapeka (dimini-fikasi), di-cache lama, diunduh ulang hanya jika berubah
//   data/pemberitahuan.json    pemberitahuan, nama tetap, tidak di-cache lama (bisa diganti tanpa build)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cspMeta, vercelJson, headersFile, rootVercelJson } from './headers.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (...p) => join(root, 'src', ...p);
const read = (...p) => readFileSync(src(...p), 'utf8');
const hash = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 8);

// Urutan modul = urutan dependensi (boot dan inti dulu, lalu UI sesuai urutan eksekusi semula).
export const MODULES = [
  'js/core/validate.js',
  'js/boot.js',
  'js/core/escape.js',
  'js/core/data.js',
  'js/core/time.js',
  'js/core/trips.js',
  'js/core/fare.js',
  'js/core/route.js',
  'js/core/board.js',
  'js/core/position.js',
  'js/core/headway.js',
  'js/core/notice.js',
  'js/ui/util.js',
  'js/ui/picker.js',
  'js/ui/cari.js',
  'js/ui/trainpos.js',
  'js/ui/stasiun.js',
  'js/ui/peta.js',
  'js/ui/lintas.js',
  'js/ui/noticecard.js',
  'js/ui/notice.js',
  'js/ui/nav.js',
];
// Halaman pengelola (/pengelola): bundel kecil terpisah, tidak dimuat oleh aplikasi penumpang.
export const ADMIN_MODULES = [
  'js/core/escape.js',
  'js/core/notice.js',
  'js/ui/noticecard.js',
  'js/admin/pengelola.js',
];
export const STYLES = ['base.css', 'components.css', 'board.css', 'map.css', 'skin.css'];

// Mengubah modul ESM menjadi satu skrip: JSON kecil diinline, jadwal.json dimuat saat berjalan,
// import dibuang, export dilepas. Seluruhnya dibungkus fungsi async agar bisa menunggu data.
function transform(m) {
  let code = read(m);
  code = code.replace(
    /import\s+(\w+)\s+from\s+'([^']+\.json)'\s+with\s+\{\s*type:\s*'json'\s*\};?/g,
    (_, name, file) => {
      if (file.endsWith('/jadwal.json')) return ''; // `jadwal` disediakan pemuat di bawah
      const json = JSON.stringify(JSON.parse(readFileSync(join(dirname(src(m)), file), 'utf8')));
      return `const ${name}=${json};`;
    },
  );
  code = code.replace(/^import\s[^;]+;\s*$/gm, '');
  code = code.replace(/^export\s+(?=(const|let|function|class|async)\b)/gm, '');
  return `/* ${m} */\n${code}`;
}

export function bundleAdmin(lines) {
  const body = ADMIN_MODULES.map(transform).join('\n');
  return `(() => {\nconst ADMIN_LINES = ${JSON.stringify(lines)};\n${body}\n})();\n`;
}

export function bundleJs(modules = MODULES) {
  const body = modules.map(transform).join('\n');
  const prelude = `/* pemuat */\n`;
  const loader =
    'installErrorBanner();\nlet jadwal;\ntry {\n  jadwal = await loadJadwal();\n} catch (e) {\n  showBootError(e);\n  return;\n}\n';
  const first = body.indexOf('/* js/core/data.js */');
  return (
    '(async () => {\n' +
    prelude +
    body.slice(0, first) +
    loader +
    body.slice(first) +
    '\nbootDone();\n})();\n'
  );
}

// Minifikasi memakai esbuild bila ada (PATH, node_modules, atau ESBUILD_BIN); jika tidak, apa adanya.
function findEsbuild() {
  const c = [
    process.env.ESBUILD_BIN,
    join(root, 'node_modules/.bin/esbuild'),
    '/opt/npm-tools/node_modules/.bin/esbuild',
  ];
  return c.find((p) => p && existsSync(p)) ?? null;
}
export function minify(code, loader) {
  const bin = findEsbuild();
  if (!bin || process.env.NO_MINIFY) return code;
  return execFileSync(bin, ['--minify', `--loader=${loader}`], { input: code, encoding: 'utf8' });
}

// Kedaluwarsa satu tahun sejak build, sesuai RFC 9116.
export const securityTxt = (now = new Date()) =>
  [
    'Contact: https://github.com/danoy7/jadwal-krl/security/advisories/new',
    `Expires: ${new Date(now.getTime() + 365 * 864e5).toISOString().slice(0, 19)}Z`,
    'Preferred-Languages: id, en',
    'Policy: https://github.com/danoy7/jadwal-krl/blob/main/SECURITY.md',
    '',
  ].join('\n');

export function build() {
  const out = join(root, 'dist');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  mkdirSync(join(out, 'data'), { recursive: true });

  const css = minify(STYLES.map((f) => read('css', f)).join('\n'), 'css');
  const js = minify(bundleJs(), 'js');
  const logo = readFileSync(src('assets/logo.svg'));
  const jadwal = JSON.stringify(JSON.parse(read('data/jadwal.json')));
  const sha256 = createHash('sha256').update(jadwal).digest('hex');

  const name = {
    css: `assets/app.${hash(css)}.css`,
    js: `assets/app.${hash(js)}.js`,
    logo: `assets/logo.${hash(logo)}.svg`,
    data: `jadwal.${hash(jadwal)}.json`,
  };
  writeFileSync(join(out, name.css), css);
  writeFileSync(join(out, name.js), js);
  writeFileSync(join(out, name.logo), logo);
  writeFileSync(join(out, 'data', name.data), jadwal);
  writeFileSync(join(out, 'data/version.json'), JSON.stringify({ file: name.data, sha256 }));
  // Pemberitahuan: nama tetap (tanpa hash) agar bisa diganti sendiri di hosting tanpa build ulang.
  writeFileSync(
    join(out, 'data/pemberitahuan.json'),
    JSON.stringify(JSON.parse(read('data/pemberitahuan.json')), null, 2) + '\n',
  );

  const html = read('index.html')
    .replace('{{CSS_URL}}', name.css)
    .replace('{{JS_URL}}', name.js)
    .replace('{{LOGO_URL}}', name.logo)
    .replace('{{CSP}}', cspMeta());
  writeFileSync(join(out, 'index.html'), html);

  // Halaman pengelola: dist/pengelola/ (dijaga middleware.js; tanpa sandi di Vercel = tertutup).
  const lines = Object.fromEntries(
    Object.entries(JSON.parse(jadwal).lines).map(([k, l]) => [
      k,
      { name: l.name, short: l.short, color: l.color, icon: l.icon },
    ]),
  );
  const ajs = minify(bundleAdmin(lines), 'js');
  name.admin = `app.${hash(ajs)}.js`;
  mkdirSync(join(out, 'pengelola'), { recursive: true });
  writeFileSync(join(out, 'pengelola', name.admin), ajs);
  writeFileSync(
    join(out, 'pengelola/index.html'),
    read('pengelola.html')
      .replace('{{CSS_URL}}', name.css)
      .replace('{{LOGO_URL}}', name.logo)
      .replace('{{ADMIN_JS}}', name.admin)
      .replace('{{CSP}}', cspMeta()),
  );
  writeFileSync(join(out, 'vercel.json'), vercelJson());
  writeFileSync(join(root, 'vercel.json'), rootVercelJson());
  writeFileSync(join(out, '_headers'), headersFile());
  // security.txt (RFC 9116): saluran pelaporan celah keamanan.
  mkdirSync(join(out, '.well-known'), { recursive: true });
  writeFileSync(join(out, '.well-known/security.txt'), securityTxt());
  for (const f of readdirSync(join(root, 'public')))
    copyFileSync(join(root, 'public', f), join(out, f));
  return { html: html.length, css: css.length, js: js.length, data: jadwal.length, name };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log('dist/ siap:', JSON.stringify(r.name));
  console.log(
    `html ${r.html} B, css ${r.css} B, js ${r.js} B, data ${r.data} B (belum dikompresi)`,
  );
}
