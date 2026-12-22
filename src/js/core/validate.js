// Validasi ketat data jadwal sebelum dipakai (gagal tertutup). Lapis pertama pelindung XSS dan
// data rusak: teks dari data tidak boleh memuat karakter markup, dan setiap baris harus berbentuk Gapeka.
const CODE = /^[A-Z]{2,4}$/;
const LINE = /^[A-Z]$/;
const PATID = /^[A-Z]\d{1,2}$/;
const NAME = /^[\p{L}\p{N} .'()/-]{1,40}$/u;
const NOTE = /^[\p{L}\p{N} .,()/–-]{1,120}$/u;
const COLOR = /^#[0-9A-Fa-f]{6}$/;
const NO = /^\d{4}[A-Z]?$/;
const ROW = /^\d{4}[A-Z]?\s+[A-Z]\d{1,2}\s+[A-Z]{2,4}(\s+(\d{4}|Ls))+$/;

function fail(msg) {
  throw new Error('data jadwal tidak valid: ' + msg);
}
const obj = (v, what) => (v && typeof v === 'object' && !Array.isArray(v) ? v : fail(what));
const arr = (v, what) => (Array.isArray(v) ? v : fail(what));
const text = (v, re, what) => (typeof v === 'string' && re.test(v) ? v : fail(what));

export function validateJadwal(d) {
  obj(d, 'bukan objek');
  text(d.updated, NAME, 'updated');
  if (d.effective !== undefined) text(d.effective, NAME, 'effective');
  const lines = obj(d.lines, 'lines');
  for (const [k, l] of Object.entries(lines)) {
    if (!LINE.test(k)) fail('kode lintas ' + k);
    obj(l, 'lintas ' + k);
    text(l.name, NAME, 'nama lintas ' + k);
    text(l.short, NAME, 'nama pendek lintas ' + k);
    text(l.route, NOTE, 'rute lintas ' + k);
    text(l.color, COLOR, 'warna lintas ' + k);
    text(l.icon, /^[A-Z]{1,2}$/, 'ikon lintas ' + k);
  }
  const st = obj(d.stations, 'stations');
  for (const [c, n] of Object.entries(st)) {
    if (!CODE.test(c)) fail('kode stasiun ' + c);
    text(n, NAME, 'nama stasiun ' + c);
  }
  const known = (c, what) => (CODE.test(c) && st[c] ? c : fail(what + ' ' + c));
  const pats = obj(d.patterns, 'patterns');
  for (const [k, p] of Object.entries(pats)) {
    if (!PATID.test(k)) fail('kode pola ' + k);
    obj(p, 'pola ' + k);
    if (!lines[p.line]) fail('lintas pola ' + k);
    text(p.dir, NAME, 'arah pola ' + k);
    const s = arr(p.st, 'stasiun pola ' + k);
    if (s.length < 2 || new Set(s).size != s.length) fail('urutan pola ' + k);
    s.forEach((c) => known(c, 'pola ' + k));
  }
  arr(d.distance, 'distance').forEach((e) => {
    arr(e, 'ruas jarak');
    known(e[0], 'jarak');
    known(e[1], 'jarak');
    if (typeof e[2] !== 'number' || !(e[2] > 0 && e[2] < 50)) fail('jarak ' + e[0] + '-' + e[1]);
  });
  for (const k of ['fullRacket', 'weekdayOnly'])
    arr(d[k], k).forEach((n) => NO.test(n) || fail(k + ' ' + n));
  for (const [a, b] of Object.entries(obj(d.through, 'through')))
    if (!NO.test(a) || !NO.test(b)) fail('through ' + a);
  for (const [n, t] of Object.entries(obj(d.notes, 'notes')))
    if (!NO.test(n) || typeof t !== 'string' || !NOTE.test(t)) fail('catatan ' + n);
  const rows = arr(d.rows, 'rows');
  if (rows.length < 1 || rows.length > 5000) fail('jumlah baris');
  rows.forEach((r) => {
    if (typeof r !== 'string' || !ROW.test(r.trim())) fail('baris ' + String(r).slice(0, 30));
    const p = r.trim().split(/\s+/);
    const P = pats[p[1]];
    if (!P) fail('pola baris ' + p[0]);
    const i = P.st.indexOf(p[2]);
    if (i < 0 || i + p.length - 3 > P.st.length) fail('panjang baris ' + p[0]);
  });
  return d;
}
