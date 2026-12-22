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

await check('tukar asal-tujuan; fitur simpan rute sudah dihapus', async () => {
  await page.click('#sw');
  assert.equal(await page.getAttribute('#a', 'data-c'), 'NMO');
  assert.equal(await page.locator('#fvb, #fv').count(), 0);
});

await check('pemilih stasiun bisa disaring per lintas dan ditutup dengan Escape', async () => {
  await page.click('#a');
  await page.click('#pkf [data-f="P"]');
  const codes = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.deepEqual(codes, ['AC', 'JIS', 'JAKK', 'KPB', 'TPK']); // urut abjad
  // Jakarta Kota tidak ditampilkan sebagai stasiun Lin Cikarang (ikon transit disembunyikan).
  await page.click('#pkf [data-f="K"]');
  const kc = await page.$$eval('#pkl li[data-c]', (l) => l.map((x) => x.dataset.c));
  assert.ok(!kc.includes('JAKK') && kc.includes('KPB'));
  await page.click('#pkf [data-f="P"]');
  const jk = page.locator('#pkl li[data-c="JAKK"]');
  assert.equal(await jk.locator('.ic[style*="#27AAE1" i]').count(), 0);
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
  await page.locator('#mtr .tr').first().dispatchEvent('click');
  assert.match(await page.textContent('#mpi'), /KA \d{4}/);
  await page.click('#mpf [data-l="T"]');
  const lines = await page.$$eval(
    '#mtr .tr rect:first-child',
    (l) => new Set(l.map((c) => c.style.fill)).size,
  );
  assert.equal(lines, 1);
  await page.click('#mpf [data-l="T"]'); // kembali ke semua lin
  // Penanda KA berbentuk kapsul, beda dari titik stasiun; keterangan ada di dalam bingkai peta.
  assert.ok((await page.locator('#mtr .tr > rect').count()) > 0);
  assert.match(await page.textContent('.mpw #mlg'), /Pudar: tidak dilayani/);
  // Cari stasiun di peta
  await page.click('#mpq');
  await page.fill('#pkq', 'bekasi');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#mps .fh').count(), 1);
  // Lihat posisi KA pada jam lain
  await page.fill('#mpt', '17:30');
  assert.match(await page.textContent('#mpc'), /^Pukul 17\.30 · \d+ KA berjalan/);
  await page.click('#mpn');
  assert.doesNotMatch(await page.textContent('#mpc'), /^Pukul/);
});

await check('daftar lin: headway, grafik per jam, dan stasiun membuka papan', async () => {
  await page.click('#mn [data-m="vl"]');
  assert.equal((await page.textContent('#mn [data-m="vl"]')).trim(), 'Daftar Lin');
  assert.equal(await page.locator('#lns .lnc').count(), 5);
  assert.equal(await page.locator('#lns .ovr').count(), 5);
  assert.equal(await page.locator('#lns .hw4').count(), 10);
  assert.match(await page.textContent('#lns .ovr'), /\d+ KA\/jam/);
  // Kartu lin tertutup; ringkasan membuka lin yang diketuk.
  assert.equal(await page.locator('#lns details.lnc[open]').count(), 0);
  await page.click('#lns button[data-open="B"]');
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Satu arah tampil; tombol arah menggantinya.
  assert.equal(await page.locator('#lns details.lnc[data-l="B"] .hd2:visible').count(), 1);
  await page.locator('#lns .lnc').first().locator('g[data-h="7"]').first().click();
  assert.match(await page.textContent('#lns .lnc .hcap'), /^Pukul 07\.00–07\.59: \d+ KA/);
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di Stasiun Citayam/);
  assert.ok((await page.locator('#lns .lnc').first().locator('.rel li').count()) >= 4);
  await page.selectOption('#lns select[data-l="B"]', 'BOO');
  assert.match(await page.textContent('#lns .lnc .hsrc'), /Dihitung di Stasiun Bogor/);
  assert.equal(await page.locator('#lns details.lnc[data-l="B"][open]').count(), 1);
  // Lin dengan jadwal rata (Tanjung Priok) cukup satu kalimat, tanpa grafik.
  await page.locator('#lns details.lnc[data-l="P"] > summary').click();
  assert.match(
    await page.textContent('#lns details.lnc[data-l="P"]'),
    /KA datang kira-kira tiap \d+ menit sepanjang hari/,
  );
  // Jenis hari bisa diganti di sini; label "Sibuk" hanya untuk hari kerja.
  await page.click('#lday [data-d="L"]');
  assert.doesNotMatch(await page.textContent('#lns'), /Sibuk/);
  await page.click('#lday [data-d="K"]');
  assert.match(await page.textContent('#lns .ovh'), /Jam Sibuk Pagi/);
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

await check(
  'waktu tiba tersimpan di balik "Atur waktu tiba" dan menu ada di bawah layar',
  async () => {
    assert.equal(await page.locator('#t3').isVisible(), false);
    await page.click('#ard summary');
    await page.fill('#t3', '07:30');
    await page.click('#go');
    assert.match(await page.textContent('#s'), /tiba sebelum pukul 07\.30/);
    await page.click('#t3x');
    assert.equal(await page.locator('#t3').isVisible(), false);
    const nav = await page.locator('#mn').boundingBox();
    const vh = page.viewportSize().height;
    assert.ok(nav.y + nav.height >= vh - 1 && nav.y > vh - 120, 'menu utama menempel di bawah');
  },
);

await check('KA yang sedang berjalan dianimasikan di daftar perhentian', async () => {
  const p3 = await ctx.newPage();
  await p3.clock.install({ time: at('07:31:00') });
  await p3.goto(server.url + '#r=DP-JAKK');
  await p3.waitForSelector('#o details.r');
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForSelector('#o details[open] .trn');
  assert.equal(await p3.locator('#o .trn').count(), 1);
  assert.equal(await p3.locator('#o details[open] .sgm').count(), 1);
  assert.match(
    await p3.textContent('#o details.r[open] details.pre > summary'),
    /^▼ Menuju Citayam · perkiraan menurut jadwal$/,
  );
  assert.equal(await p3.locator('#o details.r[open] .trs').count(), 0);
  assert.ok(
    (await p3.locator('#o details[open] li.lw').count()) > 0,
    'stasiun terlewati diredupkan',
  );
  await p3.locator('#o details.r').first().locator(':scope > summary').click();
  await p3.waitForTimeout(100);
  assert.equal(await p3.locator('#o .trn').count(), 0);
  await p3.close();
});

await check(
  'rencana hari lain: tanpa stasiun pudar, ada peringatan, singgah dilipat, Langsung nonaktif',
  async () => {
    const p5 = await ctx.newPage();
    await p5.clock.install({ time: at('21:18:00', '2026-12-19') }); // Sabtu malam
    await p5.goto(server.url + '#r=TPK-JMU');
    await p5.waitForSelector('main:not(.booting)');
    await p5.click('#day [data-d="K"]');
    assert.match(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await p5.fill('#t1', '07:16');
    await p5.fill('#t2', '08:16');
    await p5.click('#go');
    await p5.waitForSelector('#o details.r');
    assert.equal(await p5.locator('#g [data-v="1"]').isDisabled(), true);
    await p5.locator('#o details.r').first().locator(':scope > summary').click();
    await p5.waitForTimeout(200);
    assert.equal(await p5.locator('#o details[open] li.lw').count(), 0, 'tidak ada stasiun pudar');
    assert.equal(await p5.locator('#o details[open] .trn').count(), 0);
    const more = p5.locator('#o details[open] li.more button').first();
    assert.match(await more.textContent(), /Lihat \d+ Stasiun Singgah/);
    const before = await p5.locator('#o details[open] ol.d > li:visible').count();
    await more.click();
    assert.ok((await p5.locator('#o details[open] ol.d > li:visible').count()) > before);
    assert.match(await p5.textContent('#o details[open]'), /Pindah ke/);
    await p5.click('#dayr');
    assert.doesNotMatch(await p5.textContent('#dayn'), /Bukan jadwal hari ini/);
    await p5.close();
  },
);

await check(
  'Per Stasiun: satu jam, judul arah sesuai isi, seharian mulai dari KA berikutnya',
  async () => {
    const p6 = await ctx.newPage();
    await p6.clock.install({ time: at('21:33:00', '2026-12-19') });
    await p6.addInitScript(() => localStorage.setItem('jkrl_st', JSON.stringify('MRI')));
    await p6.goto(server.url);
    await p6.waitForSelector('main:not(.booting)');
    await p6.click('#mn [data-m="vs"]');
    await p6.waitForSelector('#pbd .fb');
    assert.equal(await p6.locator('#pbd .fbc').count(), 1, 'jam hanya sekali');
    const heads = await p6.$$eval('#pbd .fbh b', (l) => l.map((x) => x.textContent.trim()));
    assert.ok(
      heads.every((h) => /Lin \S.* · ke /.test(h)),
      heads.join(' | '),
    );
    assert.ok(
      heads.some((h) => /Angke/.test(h)),
      'arah Cikarang menyebut Angke',
    );
    assert.match(await p6.textContent('#pbd .stt:not(.sg):not(.go)'), /^dalam \d+ menit$/);
    assert.match(await p6.textContent('#pbd'), /Kampung Bandan → (Bekasi|Cikarang)/);
    assert.doesNotMatch(await p6.textContent('#pbd'), /Tetap di kereta(?! · jadi KA)/);
    await p6.click('#pm [data-pm="L"]');
    await p6.waitForSelector('#pp .tb');
    assert.equal(await p6.locator('#pg .pgl').count(), 2, 'pilihan arah per lin');
    assert.equal(
      await p6.locator('#pp .tb > div.gone').count(),
      0,
      'KA yang sudah lewat disembunyikan',
    );
    await p6.click('#pxb');
    assert.ok((await p6.locator('#pp .tb > div.gone').count()) > 100);
    await p6.click('#pp .hj button[data-j="08"]');
    assert.equal(await p6.locator('#pp .tb > div[data-h="08"]').count(), 1);
    await p6.close();
  },
);

await check('masukan berbahaya di alamat & penyimpanan lokal diabaikan dengan aman', async () => {
  const p4 = await ctx.newPage();
  await p4.addInitScript(() => {
    localStorage.setItem('jkrl_last', JSON.stringify({ a: '__proto__', b: 'constructor' }));
    localStorage.setItem('jkrl_recent', JSON.stringify(['toString', 'BOO']));
    localStorage.setItem('jkrl_ndraft', JSON.stringify({ items: [{ id: 'x', level: 'evil' }] }));
    localStorage.setItem('jkrl_nseen', '{"a":1}');
  });
  await p4.goto(server.url + '#r=%3Cimg%20src=x%20onerror=alert(1)%3E');
  await p4.waitForSelector('main:not(.booting)');
  assert.equal(await p4.getAttribute('#a', 'data-c'), 'BOO');
  assert.equal(await p4.locator('img[src="x"]').count(), 0);
  await p4.close();
});

await check('KA yang belum berangkat dari stasiun awal tidak ditandai sudah lewat', async () => {
  const p5 = await ctx.newPage();
  await p5.clock.install({ time: at('16:05:00') });
  await p5.goto(server.url + '#r=CKI-BOO');
  await p5.waitForSelector('#o details.r');
  const card = p5.locator('#o details.r[data-no="1308"]');
  await card.locator(':scope > summary').click();
  const pre = card.locator('details.pre');
  if (!(await pre.evaluate((d) => d.open))) await pre.locator(':scope > summary').click();
  await p5.waitForTimeout(200);
  assert.equal(await card.locator('li.lw').count(), 0);
  assert.equal(await card.locator('.trn').count(), 0);
  assert.match(
    await card.locator('details.pre > summary').textContent(),
    /^KA belum berangkat dari Jakarta Kota · berangkat 16\.12, dalam 7 menit$/,
  );
  assert.equal(await card.locator('.trs').count(), 0);
  await p5.close();
});

await check('KA yang kalah tetap tampil redup dengan alasan (Cakung 05:36, Sabtu)', async () => {
  const p6 = await ctx.newPage();
  await p6.clock.install({ time: new Date('2026-12-19T05:00:00+07:00') });
  await p6.goto(server.url + '#r=CUK-RU');
  await p6.waitForSelector('main:not(.booting)');
  await p6.fill('#t1', '05:00');
  await p6.fill('#t2', '06:00');
  await p6.click('#go');
  const hid = p6.locator('#o details.r.hid');
  assert.equal(await hid.count(), 1);
  assert.match(await hid.locator('.tt b').first().textContent(), /05\.36/);
  assert.match(await hid.locator('.hidn').textContent(), /Tiba sama dengan keberangkatan 05\.42/);
  await p6.close();
});

await check(
  'libur nasional dipilih otomatis; rentang tanpa KA menyebut KA pertama & terakhir',
  async () => {
    const p7 = await ctx.newPage();
    await p7.clock.install({ time: new Date('2026-12-25T23:30:00+07:00') });
    await p7.goto(server.url + '#r=BOO-JAKK');
    await p7.waitForSelector('main:not(.booting)');
    assert.match(await p7.textContent('#dayn'), /libur nasional Natal/);
    assert.match(await p7.textContent('#day .on'), /Sabtu, Minggu/);
    await p7.fill('#t1', '23:30');
    await p7.fill('#t2', '23:59');
    await p7.click('#go');
    assert.match(
      await p7.textContent('#s'),
      /Perjalanan pertama berangkat \d\d\.\d\d, terakhir \d\d\.\d\d/,
    );
    await p7.close();
  },
);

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
