// Pemberitahuan (info gangguan, perubahan jadwal, dll.) dari data/pemberitahuan.json.
// Berkas ini kecil, tidak di-cache lama, dan bisa diganti sendiri tanpa build ulang jadwal.
// Validasi ketat; isi selalu ditampilkan lewat esc(), tidak pernah sebagai markup.

export const LEVELS = {
  info: 'Info',
  penting: 'Penting',
  gangguan: 'Gangguan',
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9-]{1,40}$/;
// Tanpa karakter kendali selain baris baru.
const CLEAN = /^[^\u0000-\u0009\u000b-\u001f\u007f]*$/;

function bad(msg) {
  throw new Error('pemberitahuan tidak valid: ' + msg);
}
const str = (v, max, what, min = 0) =>
  typeof v === 'string' && v.length >= min && v.length <= max && CLEAN.test(v) ? v : bad(what);

// Validasi satu pemberitahuan; kode lintas yang dikenal diberikan oleh pemanggil.
export function validateNotice(n, lines = []) {
  if (!n || typeof n !== 'object' || Array.isArray(n)) bad('butir');
  if (!ID.test(n.id || '')) bad('id');
  if (!Object.hasOwn(LEVELS, n.level)) bad('tingkat ' + n.id);
  str(n.title, 90, 'judul ' + n.id, 1);
  str(n.body || '', 600, 'isi ' + n.id);
  const ln = n.lines || [];
  if (!Array.isArray(ln) || ln.some((k) => !lines.includes(k))) bad('lintas ' + n.id);
  for (const k of ['from', 'until']) if (n[k] && !DATE.test(n[k])) bad(k + ' ' + n.id);
  if (n.from && n.until && n.until < n.from) bad('rentang tanggal ' + n.id);
  return {
    id: n.id,
    level: n.level,
    title: n.title.trim(),
    body: (n.body || '').trim(),
    lines: ln,
    from: n.from || '',
    until: n.until || '',
  };
}

export function validateNotices(d, lines = []) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items)) bad('bentuk');
  if (d.items.length > 30) bad('terlalu banyak');
  const items = d.items.map((n) => validateNotice(n, lines));
  if (new Set(items.map((n) => n.id)).size != items.length) bad('id ganda');
  return { updated: typeof d.updated === 'string' && DATE.test(d.updated) ? d.updated : '', items };
}

// Tanggal hari ini (YYYY-MM-DD) zona Asia/Jakarta.
export const todayJkt = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

// Pemberitahuan yang berlaku pada tanggal tertentu, gangguan dan penting lebih dulu.
export function activeNotices(items, day) {
  const rank = { gangguan: 0, penting: 1, info: 2 };
  return items
    .filter((n) => (!n.from || n.from <= day) && (!n.until || n.until >= day))
    .sort((a, b) => rank[a.level] - rank[b.level]);
}

// JSON siap tempel ke data/pemberitahuan.json.
export const noticesJson = (items, day) => JSON.stringify({ updated: day, items }, null, 2) + '\n';

// Tanggal tampilan, mis. "6 Desember 2026" (nama bulan ditulis lengkap).
const BLN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
export const fdate = (s) =>
  DATE.test(s || '') ? `${+s.slice(8)} ${BLN[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '';
