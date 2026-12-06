// Utilitas waktu. Semua menit dihitung dari tengah malam, zona Asia/Jakarta.
// KA yang lewat tengah malam memakai menit >= 1440 (tetap milik hari operasi sebelumnya).
export const mn = (x) => +x.slice(0, 2) * 60 + +x.slice(2);

export const fm = (m) => {
  m = ((m % 1440) + 1440) % 1440;
  return String((m / 60) | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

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

// Jenis hari operasi untuk saat ini: 'L' (Sabtu, Minggu) atau 'K' (hari kerja).
// Libur nasional tidak dihitung otomatis; pengguna memilih sendiri lewat tombol jenis hari.
export function dayType(now = new Date()) {
  const d = jakarta(now);
  if (d.getHours() * 60 + d.getMinutes() < DAY_CUT) d.setDate(d.getDate() - 1);
  const w = d.getDay();
  return w == 0 || w == 6 ? 'L' : 'K';
}

// Menit sekarang dalam hari operasi (00.00-02.59 menjadi 1440-1619).
export const opMin = (n) => (n < DAY_CUT ? n + 1440 : n);
