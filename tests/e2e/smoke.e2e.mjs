// Uji ujung-ke-ujung di browser sungguhan (Playwright). Jalankan: npm run build && npm run test:e2e
// Butuh paket "playwright" (devDependency); jam dibekukan agar hasil deterministik.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.js';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
// Server tanpa kredensial pengelola (seperti Vercel sebelum diatur) dan server dengan kredensial.
const server = await startServer({ env: {} });
const adminServer = await startServer({
  env: { ADMIN_USER: 'admin', ADMIN_PASSWORD: 'sandi-uji-panjang-1' },
});
const at = (t, d = '2026-12-07') => new Date(`${d}T${t}+07:00`); // Senin

const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (/\/_vercel\//.test(m.location().url)) return; // analitik hanya ada di Vercel
  if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) {
    errors.push(m.text() + ' ' + m.location().url);
  }
});
await page.clock.install({ time: at('07:20:00') });
await page.goto(server.url);
await page.waitForSelector('main:not(.booting)');
await page.clock.pauseAt(at('07:20:30'));

const check = async (name, fn) => {
  await fn();
  console.log('ok  -', name);
};
const pick = async (btn, q, code) => {
  await page.click(btn);
  await page.fill('#pkq', q);
  await page.click(`#pkl li[data-c="${code}"]`);
  assert.equal(await page.isHidden('#pk'), true);
};

await check('hari kerja dipilih otomatis pada hari Senin', async () => {
  assert.equal(await page.getAttribute('#day [data-d="K"]', 'aria-pressed'), 'true');
});

await check('KA langsung Bogor - Jakarta Kota: kartu, tarif, detail perhentian', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await page.fill('#t1', '07:00');
  await page.fill('#t2', '08:00');
  await page.click('#go');
  const n = await page.locator('#o details.r').count();
  assert.ok(n > 5, 'kartu ' + n);
  assert.match(await page.textContent('#sum'), /Rp6\.000/);
  await page.click('#o details.r summary');
  assert.ok((await page.locator('#o details.r[open] ol.d li').count()) >= 20);
  assert.match(await page.textContent('#o details.r[open]'), /Naik[\s\S]*Turun/);
  assert.ok(!/Gambir/.test(await page.textContent('#o details.r summary')));
});

await check('rute antarlintas Tangerang - Nambo disusun dengan pindah KA', async () => {
  await pick('#a', 'tangerang', 'TNG');
  await pick('#b', 'nambo', 'NMO');
  await page.click('#go');
  assert.match(await page.textContent('#s'), /pindah KA/);
  const j = page.locator('#o details.r.j').first();
  await j.locator(':scope > summary').click();
  assert.match(await j.textContent(), /Pindah KA di Duri/);
  assert.match(await j.textContent(), /Pindah KA di Manggarai/);
  assert.match(page.url(), /#r=TNG-NMO$/);
});

await check('tukar asal-tujuan dan favorit tersimpan', async () => {
  await page.click('#sw');
  assert.equal(await page.getAttribute('#a', 'data-c'), 'NMO');
  await page.click('#fvb');
  assert.equal(await page.locator('#fv .chip').count(), 1);
});

await check('pemilih stasiun bisa disaring per lintas dan ditutup dengan Escape', async () => {
  await page.click('#a');
  await page.click('#pkf [data-f="P"]');
  const codes = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.deepEqual(codes, ['AC', 'JIS', 'JAKK', 'KPB', 'TPK']); // urut abjad
  await page.keyboard.press('Escape');
  assert.equal(await page.isHidden('#pk'), true);
});

await check('Sabtu/Minggu/libur: KA berakhiran F hilang', async () => {
  await pick('#a', 'bogor', 'BOO');
  await pick('#b', 'jakarta kota', 'JAKK');
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '06:30');
  await page.click('#go');
  assert.ok(await page.locator('#o details[data-no="1175F"]').count());
  await page.click('#day [data-d="L"]');
  assert.equal(await page.locator('#o details[data-no="1175F"]').count(), 0);
  await page.click('#day [data-d="K"]');
});

await check('papan keberangkatan Manggarai per lintas dan arah', async () => {
  await page.click('#mn [data-m="vs"]');
  await page.click('#ps');
  await page.fill('#pkq', 'manggarai');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#pbd .fb');
  assert.equal(await page.locator('#pbd .fb').count(), 4);
  assert.ok((await page.locator('#pbd .fbr').count()) >= 8);
  await page.click('#pm [data-pm="L"]');
  assert.ok((await page.locator('#pp .tb > div').count()) > 50);
  assert.equal(await page.locator('#pp .tb > div.nxt').count(), 1);
});

await check('peta menampilkan KA berjalan dan detail saat diketuk', async () => {
  await page.click('#mn [data-m="vp"]');
  await page.waitForSelector('#mtr .tr');
  assert.ok((await page.locator('#mtr .tr').count()) > 40);
  await page.locator('#mtr .tr').first().click();
  assert.match(await page.textContent('#mpi'), /KA \d{4}/);
  await page.click('#mpf [data-l="T"]');
  const lines = await page.$$eval(
    '#mtr .tr circle',
    (l) => new Set(l.map((c) => c.style.fill)).size,
  );
  assert.equal(lines, 1);
});

await check('daftar lin: headway, grafik per jam, dan stasiun membuka papan', async () => {
  await page.click('#mn [data-m="vl"]');
  assert.equal(await page.textContent('#mn [data-m="vl"]'), 'Daftar Lin');
  assert.equal(await page.locator('#lns .lnc').count(), 5);
  assert.equal(await page.locator('#lns .ovr').count(), 5);
  assert.equal(await page.locator('#lns .hw4').count(), 10);
  await page.locator('#lns .lnc').first().locator('g[data-h="7"]').first().click();
  assert.match(await page.textContent('#lns .lnc .hcap'), /^07\.00–07\.59: \d+ KA/);
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di St\. Citayam/);
  assert.ok((await page.locator('#lns .lnc').first().locator('.rel li').count()) >= 4);
  await page.selectOption('#lns select[data-l="B"]', 'BOO');
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di St\. Bogor/);
  await page.locator('#lns .lnc').first().locator('.lsd > summary').click();
  await page.locator('#lns button[data-c="DP"]').click();
  assert.equal(await page.isVisible('#vs'), true);
  assert.equal(await page.getAttribute('#ps', 'data-c'), 'DP');
});

await check('pemberitahuan tampil untuk penumpang, tanpa menu pengelola', async () => {
  await page.click('#mn [data-m="vc"]');
  assert.equal(await page.locator('#nban .nbn').count(), 1);
  await page.click('#nbt');
  assert.ok((await page.locator('#nls .nt').count()) >= 1);
  assert.equal(await page.isHidden('#nbd'), true);
  assert.equal(await page.locator('#nkf, #nkb').count(), 0);
});

await check('halaman /pengelola dijaga sandi dan menghasilkan JSON valid', async () => {
  const anon = await browser.newContext();
  const r0 = await anon.request.get(adminServer.url + 'pengelola');
  assert.equal(r0.status(), 401);
  assert.match(r0.headers()['www-authenticate'] || '', /^Basic/);
  const bad = await anon.request.get(adminServer.url + 'pengelola/', {
    headers: { Authorization: 'Basic ' + Buffer.from('admin:salah-sandi-123').toString('base64') },
  });
  assert.equal(bad.status(), 401);
  await anon.close();
  const closed = await browser.newContext();
  assert.equal((await closed.request.get(server.url + 'pengelola')).status(), 503);
  await closed.close();

  const adm = await browser.newContext({
    httpCredentials: { username: 'admin', password: 'sandi-uji-panjang-1' },
    acceptDownloads: true,
  });
  const p = await adm.newPage();
  await p.goto(adminServer.url + 'pengelola');
  await p.waitForSelector('#npub .nt');
  await p.fill('#nft', '<img src=x onerror=alert(1)> Gangguan');
  await p.click('#nfl [data-v="gangguan"]');
  await p.click('#nfn [data-v="K"]');
  await p.click('#nfs');
  assert.equal(await p.locator('#nkl .nt.lv-gangguan').count(), 1);
  assert.equal(await p.locator('#nkl img').count(), 0);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#nkd')]);
  const { readFileSync } = await import('node:fs');
  const j = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  assert.equal(j.items[0].level, 'gangguan');
  assert.deepEqual(j.items[0].lines, ['K']);
  await p.click('#nkr');
  assert.equal(await p.locator('#nkl .nt.lv-gangguan').count(), 0);
  await adm.close();
});

await check('rentang jam paling lama 1 jam', async () => {
  await page.click('#mn [data-m="vc"]');
  await page.fill('#t1', '06:00');
  await page.fill('#t2', '09:00');
  await page.click('#go');
  assert.equal(await page.inputValue('#t2'), '07:00');
  assert.match(await page.textContent('#s'), /paling lama 1 jam/);
});

await check('KA yang sedang berjalan dianimasikan di daftar perhentian', async () => {
  const p3 = await ctx.newPage();
  await p3.clock.install({ time: at('07:31:00') });
  await p3.goto(server.url + '#r=DP-JAKK');
  await p3.waitForSelector('#o details.r');
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForSelector('#o details[open] .trn');
  assert.equal(await p3.locator('#o .trn').count(), 1);
  assert.equal(await p3.locator('#o details[open] .sgm').count(), 1);
  assert.match(await p3.textContent('#o details[open] .trs'), /Menuju Citayam/);
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForTimeout(100);
  assert.equal(await p3.locator('#o .trn').count(), 0);
  await p3.close();
});

await check('masukan berbahaya di alamat & penyimpanan lokal diabaikan dengan aman', async () => {
  const p4 = await ctx.newPage();
  await p4.addInitScript(() => {
    localStorage.setItem('jkrl_last', JSON.stringify({ a: '__proto__', b: 'constructor' }));
    localStorage.setItem('jkrl_fav', JSON.stringify([['__proto__', 'BOO'], '<img>']));
    localStorage.setItem('jkrl_recent', JSON.stringify(['toString', 'BOO']));
    localStorage.setItem('jkrl_ndraft', JSON.stringify({ items: [{ id: 'x', level: 'evil' }] }));
    localStorage.setItem('jkrl_nseen', '{"a":1}');
  });
  await p4.goto(server.url + '#r=%3Cimg%20src=x%20onerror=alert(1)%3E');
  await p4.waitForSelector('main:not(.booting)');
  assert.equal(await p4.getAttribute('#a', 'data-c'), 'BOO');
  assert.equal(await p4.locator('#fv .chip').count(), 0);
  assert.equal(await p4.locator('img[src="x"]').count(), 0);
  await p4.close();
});

await check('tautan rute (#r=) langsung mencari', async () => {
  const p2 = await ctx.newPage();
  await p2.clock.install({ time: at('07:20:00') });
  await p2.goto(server.url + '#r=RK-BKS');
  await p2.waitForSelector('#o details.r');
  assert.equal(await p2.getAttribute('#a', 'data-c'), 'RK');
  await p2.close();
});

await check('tidak ada error konsol atau pelanggaran CSP', async () => {
  assert.deepEqual(errors, []);
});

await browser.close();
await server.close?.();
await adminServer.close?.();
process.exit(0);
