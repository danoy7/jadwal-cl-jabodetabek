// ===== Utilitas bersama lapisan tampilan =====
const $ = (id) => document.getElementById(id);
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem('jkrl_' + k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('jkrl_' + k, JSON.stringify(v));
    } catch (e) {}
  },
};
// Fitur "Simpan rute" sudah dihapus: bersihkan sisa data lamanya dari perangkat.
try {
  localStorage.removeItem('jkrl_fav');
} catch (e) {}

// Jenis hari aktif ('K' hari kerja, 'L' Sabtu/Minggu/libur) dan data turunannya.
let DAY = dayType();
let TK = forDay(T, DAY);
let TCK = forDay(TC, DAY);
let NET = network([...TK, ...TCK]);
const DAYCB = [];
function setDay(d) {
  DAY = d;
  TK = forDay(T, d);
  TCK = forDay(TC, d);
  NET = network([...TK, ...TCK]);
  DAYCB.forEach((f) => f());
}

// Kode stasiun yang sah (milik sendiri, bukan warisan prototipe seperti "__proto__").
const isSt = (c) => typeof c === 'string' && Object.hasOwn(STL, c);
const lc = (k) => LINES[k].color;
// Ikon layanan: lingkaran bercincin warna dengan huruf (B, C, R, T, TP, A, M, S, BK, CB).
const icoRaw = (txt, color, title, cls = '') =>
  `<span class="ic${txt.length > 1 ? ' w2' : ''}${cls ? ' ' + cls : ''}" style="--c:${color}" title="${esc(title)}" aria-label="${esc(title)}">${esc(txt)}</span>`;
const ico = (k, cls) => icoRaw(LINES[k].icon, lc(k), LINES[k].name, cls);
const modeIco = (m, cls) => icoRaw(m, LNM[m][0], LNM[m][1] + ' (' + LNM[m][2] + ')', cls);
// Label lintas: ikon + nama pendek.
const pill = (k, full) =>
  `<span class="lp">${ico(k)}<span>${esc(full ? LINES[k].name : LINES[k].short)}</span></span>`;
// Ikon lintas KRL yang singgah di stasiun.
// Lin yang ditampilkan sebagai ikon di stasiun (tanpa yang disembunyikan di transit.json).
const stl = (c) => (STL[c] || []).filter((k) => !(HIDEL[c] || []).includes(k));
const dots = (c) =>
  stl(c)
    .map((k) => ico(k, 'sm'))
    .join('');
// Ikon layanan lain (MRT, LRT, KA Bandara).
const modes = (c) => (TRN[c] || []).map((m) => modeIco(m, 'sm')).join('');
// Lintas KRL lain di stasiun c (penanda tempat pindah), selain lintas `own`.
const otherLines = (c, own) =>
  stl(c)
    .filter((k) => k != own)
    .map((k) => ico(k, 'xs'))
    .join('');
// Tempat pindah di stasiun c, dengan nama yang terbaca (bukan hanya ikon huruf):
// "Pindah ke: (C) Lin Cikarang (A) KA Bandara". Nama moda dipendekkan, mis. "MRT Jakarta".
const modeChips = (c) => {
  const seen = new Set();
  return (TRN[c] || [])
    .map((m) => {
      const nm = LNM[m][1].replace(/ Lin .*$/, '');
      if (seen.has(nm)) return '';
      seen.add(nm);
      return `<span class="xc">${modeIco(m, 'xs')}${esc(nm)}</span>`;
    })
    .join('');
};
const xferChips = (c, own) => {
  const out =
    stl(c)
      .filter((k) => k != own)
      .map((k) => `<span class="xc">${ico(k, 'xs')}Lin ${esc(LINES[k].short)}</span>`)
      .join('') + modeChips(c);
  return out ? `<span class="xl">Pindah ke</span>${out}` : '';
};
// Kode stasiun peta resmi, mis. "B9 · C13".
const scode = (c) => {
  const m = MCODE[c] || {};
  return stl(c)
    .map((k) => m[k])
    .filter(Boolean)
    .join(' · ');
};
const tnum = (m) => `<b class="tn">${fm(m)}</b>`;
const trainDst = (t) => (t.legs ? N[t.legs[1].st[t.legs[1].st.length - 1][0]] : dst(t));
const legLines = (t) => (t.legs ? [...new Set(t.legs.map((x) => x.line))] : [t.line]);
const tags = (t) => {
  const c = [];
  if (t.legs) c.push('Tetap di Kereta');
  // KA lanjutan (fr tanpa pasangan) tidak diberi label: bagi penumpang, itu KA biasa.
  if (t.wd) c.push('Hanya Hari Kerja');
  (t.legs ? t.legs.map((x) => x.no) : [t.no]).forEach((n) => NT[n] && c.push(NT[n]));
  return c.length ? `<div class="tg">${c.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
};

// Teks kaki setiap tampilan.
document
  .querySelectorAll('[data-foot]')
  .forEach(
    (e) =>
      (e.innerHTML = `<p><b>Jadwal</b> Gapeka 2026${EFF ? `, berlaku sejak ${esc(EFF)}` : ''}. Jadwal dapat berubah sewaktu-waktu. Gangguan dan keterlambatan hari ini tidak tampil di sini.</p><p><b>Tarif</b> Rp3.000 untuk 25 km pertama, lalu Rp1.000 tiap 10 km berikutnya. Penyandang disabilitas dengan kartu terdaftar: Rp2.000 untuk semua jarak. Angka di aplikasi ini perkiraan dari jarak antarstasiun.</p><p><b>Info resmi</b> <a href="https://www.kci.id/" target="_blank" rel="noopener">kci.id</a> dan akun @commuterline.</p>`),
  );
document
  .querySelectorAll('[data-upd]')
  .forEach(
    (e) => (e.textContent = (EFF ? 'berlaku sejak ' + EFF + ', ' : '') + 'versi berkas ' + INFO),
  );
$('stripe').innerHTML = LK.map((k) => `<i style="--c:${lc(k)}"></i>`).join('');
// Daftar ikon layanan di Bantuan.
$('hl').innerHTML =
  LK.map((k) => `<span class="i">${ico(k, 'sm')}${esc(LINES[k].name)}</span>`).join('') +
  Object.keys(LNM)
    .map((m) => `<span class="i">${modeIco(m, 'sm')}${esc(LNM[m][1])}</span>`)
    .join('');
