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
const dots = (c) => (STL[c] || []).map((k) => ico(k, 'sm')).join('');
// Ikon layanan lain (MRT, LRT, KA Bandara).
const modes = (c) => (TRN[c] || []).map((m) => modeIco(m, 'sm')).join('');
// Lintas KRL lain di stasiun c (penanda tempat pindah), selain lintas `own`.
const otherLines = (c, own) =>
  (STL[c] || [])
    .filter((k) => k != own)
    .map((k) => ico(k, 'xs'))
    .join('');
// Kode stasiun peta resmi, mis. "B9 · C13".
const scode = (c) => {
  const m = MCODE[c] || {};
  return (STL[c] || [])
    .map((k) => m[k])
    .filter(Boolean)
    .join(' · ');
};
const tnum = (m) => `<b class="tn">${fm(m)}</b>`;
const trainDst = (t) => (t.legs ? N[t.legs[1].st[t.legs[1].st.length - 1][0]] : dst(t));
const legLines = (t) => (t.legs ? [...new Set(t.legs.map((x) => x.line))] : [t.line]);
const tags = (t) => {
  const c = [];
  if (t.legs) c.push(t.fr ? 'Full Racket' : 'Lanjut tanpa pindah kereta');
  else if (t.fr) c.push('Full Racket');
  if (t.wd) c.push('Batal Sabtu/Minggu/Libur');
  (t.legs ? t.legs.map((x) => x.no) : [t.no]).forEach((n) => NT[n] && c.push(NT[n]));
  return c.length ? `<div class="tg">${c.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
};

// Teks kaki setiap tampilan.
document
  .querySelectorAll('[data-foot]')
  .forEach(
    (e) =>
      (e.innerHTML = `Gapeka 2026 (update ${esc(INFO)}). Jadwal dapat berubah sewaktu-waktu.<br>Tarif: Rp3.000 untuk 25 km pertama, ditambah Rp1.000 setiap 10 km berikutnya. Nominal tarif di sini hanya perkiraan dari jarak antarstasiun; tarif sebenarnya mengikuti ketentuan KAI Commuter.<br>Informasi jadwal bersumber dari <a href="https://www.kci.id/" target="_blank" rel="noopener">https://www.kci.id/</a><br>Gangguan dan keterlambatan hari ini tidak tampil di sini. Cek di <a href="https://www.kci.id/" target="_blank" rel="noopener">kci.id</a> atau akun resmi @commuterline.`),
  );
document.querySelectorAll('[data-upd]').forEach((e) => (e.textContent = 'update ' + INFO));
$('stripe').innerHTML = LK.map((k) => `<i style="--c:${lc(k)}"></i>`).join('');
// Daftar ikon layanan di Bantuan.
$('hl').innerHTML =
  LK.map((k) => `<span class="i">${ico(k, 'sm')}${esc(LINES[k].name)}</span>`).join('') +
  Object.keys(LNM)
    .map((m) => `<span class="i">${modeIco(m, 'sm')}${esc(LNM[m][1])}</span>`)
    .join('');
