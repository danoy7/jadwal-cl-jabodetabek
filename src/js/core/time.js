// Utilitas waktu. Semua menit dihitung dari tengah malam, zona Asia/Jakarta.
// KA yang lewat tengah malam memakai menit >= 1440 (tetap milik hari operasi sebelumnya).
export const mn = (x) => +x.slice(0, 2) * 60 + +x.slice(2);

// Jam untuk ditampilkan, sesuai PUEBI: titik pemisah jam dan menit (07.14).
export const fm = (m) => {
  m = ((m % 1440) + 1440) % 1440;
  return String((m / 60) | 0).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0');
};
// Jam untuk isian <input type="time"> (wajib titik dua: 07:14).
export const fmIn = (m) => fm(m).replace('.', ':');

const jakarta = (now) => new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));

export const nowMin = (now = new Date()) => {
  const d = jakarta(now);
  return d.getHours() * 60 + d.getMinutes();
};

export function nowF(now = new Date()) {
  const d = jakarta(now);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

export const dm = (m) =>
  m > 59 ? ((m / 60) | 0) + ' jam' + (m % 60 ? ' ' + (m % 60) + ' menit' : '') : m + ' menit';

// Batas hari operasi: sebelum pukul 03.00, KA yang masih berjalan adalah milik hari sebelumnya.
export const DAY_CUT = 180;

// Hari libur nasional (SKB 3 Menteri). Cuti bersama TIDAK termasuk: Gapeka hanya menyebut
// "Sabtu, Minggu, dan Libur Nasional". Sumber: SKB 2025 (libur 2026) dan SKB 15 Sep 2026 (libur 2027).
export const HOLIDAYS = {
  '2026-12-25': 'Natal',
  '2027-01-01': 'Tahun Baru 2027',
  '2027-01-05': 'Isra Mikraj',
  '2027-02-06': 'Tahun Baru Imlek',
  '2027-03-08': 'Hari Suci Nyepi',
  '2027-03-10': 'Idulfitri',
  '2027-03-11': 'Idulfitri',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-03-28': 'Paskah',
  '2027-05-01': 'Hari Buruh',
  '2027-05-06': 'Kenaikan Yesus Kristus',
  '2027-05-17': 'Iduladha',
  '2027-05-20': 'Waisak',
  '2027-06-01': 'Hari Lahir Pancasila',
  '2027-06-06': 'Tahun Baru Islam',
  '2027-08-15': 'Maulid Nabi',
  '2027-08-17': 'Hari Kemerdekaan',
  '2027-12-25': 'Natal',
  '2027-12-26': 'Isra Mikraj',
};

// Tanggal hari operasi (YYYY-MM-DD, WIB): sebelum 03.00 masih ikut hari sebelumnya.
export function opDate(now = new Date()) {
  const d = jakarta(now);
  if (d.getHours() * 60 + d.getMinutes() < DAY_CUT) d.setDate(d.getDate() - 1);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((x, i) => (i ? String(x).padStart(2, '0') : x))
    .join('-');
}

// Alasan hari ini memakai jadwal libur: 'akhir pekan', nama libur nasional, atau '' (hari kerja).
export function dayReason(now = new Date()) {
  const d = jakarta(now);
  if (d.getHours() * 60 + d.getMinutes() < DAY_CUT) d.setDate(d.getDate() - 1);
  const h = HOLIDAYS[opDate(now)];
  if (h) return 'libur nasional ' + h;
  const w = d.getDay();
  return w == 0 || w == 6 ? 'akhir pekan' : '';
}

// Jenis hari operasi: 'L' (Sabtu, Minggu, libur nasional) atau 'K' (hari kerja).
export const dayType = (now = new Date()) => (dayReason(now) ? 'L' : 'K');

// Menit sekarang dalam hari operasi (00.00-02.59 menjadi 1440-1619).
export const opMin = (n) => (n < DAY_CUT ? n + 1440 : n);
