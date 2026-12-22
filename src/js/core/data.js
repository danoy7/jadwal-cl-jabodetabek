// Data statis aplikasi. Sumber: src/data/*.json (diedit di sana, bukan di sini).
import jadwal from '../../data/jadwal.json' with { type: 'json' };
import transit from '../../data/transit.json' with { type: 'json' };
import peta from '../../data/peta.json' with { type: 'json' };

export const INFO = jadwal.updated; // tanggal versi berkas jadwal
export const EFF = jadwal.effective || ''; // tanggal Gapeka mulai berlaku
export const LINES = jadwal.lines; // kode lintas -> { name, short, color, route }
export const LK = Object.keys(jadwal.lines); // urutan lintas
export const N = jadwal.stations; // kode stasiun -> nama
export const PAT = jadwal.patterns; // pola lintasan: urutan stasiun per lintas dan arah
export const KM = jadwal.distance; // [stasiun, stasiun, km] untuk stasiun bertetangga
export const FR = jadwal.fullRacket; // nomor KA Full Racket
export const THR = jadwal.through; // KA yang berlanjut dengan nomor lain tanpa pindah kereta
export const WD = jadwal.weekdayOnly; // KA yang batal Sabtu/Minggu/Libur Nasional
export const NT = jadwal.notes; // catatan khusus per KA
export const ROWS = jadwal.rows; // baris Gapeka mentah
export const LNM = transit.lines; // moda lain (MRT, LRT, KA Bandara)
export const TRN = transit.stations; // moda lain per stasiun
export const HIDEL = transit.hideLineIcon || {}; // ikon lin yang disembunyikan per stasiun
export const MV = peta.viewBox; // bingkai peta
export const MPIN = peta.pins; // kode -> { lintas: [x, y] }
export const MLAB = peta.labels; // kode -> [x, y, anchor]
export const MCODE = peta.codes; // kode -> { lintas: 'B9' } nomor stasiun peta resmi
export const MTRK = peta.tracks; // jalur per lintas
export const MGH = peta.ghosts; // stasiun nonaktif (pudar)
export const MTERM = peta.terms; // ikon lintas di ujung jalur
export const MAIR = peta.air || {}; // ikon KA Bandara di stasiun transit
export const MEX = peta.extra; // teks tambahan
