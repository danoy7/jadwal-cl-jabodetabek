// Parsing Gapeka menjadi daftar perjalanan (T), perjalanan lanjutan tanpa pindah kereta (TC),
// dan turunan jaringan: lintas yang singgah di tiap stasiun dan daftar stasiun terurut A-Z.
import { N, PAT, LK, FR, THR, WD, ROWS } from './data.js';
import { mn } from './time.js';

// Baris: "<no KA> <pola> <stasiun awal> <jam HHMM atau Ls ...>"; "Ls" = KA tidak berhenti.
// Jam yang lebih kecil dari jam sebelumnya berarti lewat tengah malam (+1440).
export const parseTrips = (rows, pat = PAT) =>
  rows.map((l) => {
    const p = l.trim().split(/\s+/);
    const P = pat[p[1]];
    const i = P.st.indexOf(p[2]);
    let pv = -1;
    return {
      no: p[0],
      pat: p[1],
      line: P.line,
      dir: P.dir,
      wd: WD.includes(p[0]),
      fr: FR.includes(p[0]),
      st: p.slice(3).map((x, k) => {
        if (x == 'Ls') return [P.st[i + k], null];
        let m = mn(x);
        if (m < pv) m += 1440;
        pv = m;
        return [P.st[i + k], m];
      }),
    };
  });

export const T = parseTrips(ROWS);

// Perjalanan gabungan: KA A tiba di stasiun akhir lalu rangkaian yang sama berangkat lagi
// sebagai KA B (Full Racket di Kampung Bandan, atau Duri untuk lanjutan Tangerang).
// Stasiun sambungan muncul dua kali: tiba (KA A) dan berangkat (KA B, ditandai 'dep').
export function buildCombined(trips) {
  const by = new Map(trips.map((t) => [t.no, t]));
  const out = [];
  for (const [a, b] of Object.entries(THR)) {
    const A = by.get(a);
    const B = by.get(b);
    if (!A || !B) continue;
    out.push({
      no: a + ' → ' + b,
      legs: [A, B],
      cut: A.st.length,
      line: A.line,
      dir: A.dir,
      wd: A.wd || B.wd,
      fr: A.fr || B.fr,
      st: [...A.st, [...B.st[0], 'dep'], ...B.st.slice(1)],
    });
  }
  return out;
}

export const TC = buildCombined(T);

// Saring KA menurut jenis hari: 'K' hari kerja (semua KA), 'L' Sabtu/Minggu/libur (tanpa KA batal).
export const forDay = (trips, day) => (day == 'L' ? trips.filter((t) => !t.wd) : trips);

export const last = (t) => t.st[t.st.length - 1];
export const dst = (t) => N[last(t)[0]];

// Lintas yang benar-benar berhenti di tiap stasiun (stasiun yang hanya dilintasi tidak dihitung).
export const STL = (() => {
  const m = {};
  for (const t of T)
    for (const [c, x] of t.st) if (x != null) (m[c] = m[c] || new Set()).add(t.line);
  const o = {};
  for (const c of Object.keys(m)) o[c] = LK.filter((k) => m[c].has(k));
  return o;
})();

// Semua stasiun yang dilayani, urut A-Z (Gambir tidak termasuk karena selalu Ls).
export const ALFA = Object.keys(STL).sort((x, y) => N[x].localeCompare(N[y], 'id'));

// Stasiun perpindahan antar-lintas Commuter Line.
export const HUBS = ALFA.filter((c) => STL[c].length > 1);

// Urutan stasiun satu lintas (gabungan semua pola arah pertama; cabang disisipkan sebelum
// stasiun pertemuannya), mis. Bogor: Nambo, Cibinong, Pondok Rajeg, Bogor, ..., Citayam, ...
export function lineStations(k, pat = PAT) {
  const ps = Object.values(pat).filter((p) => p.line == k);
  const d = ps[0].dir;
  const same = ps.filter((p) => p.dir == d).sort((x, y) => y.st.length - x.st.length);
  const out = [...same[0].st];
  for (const p of same.slice(1)) {
    const miss = [];
    for (const c of p.st) {
      if (out.includes(c)) {
        if (miss.length) out.splice(out.indexOf(c), 0, ...miss);
        miss.length = 0;
      } else miss.push(c);
    }
    out.push(...miss);
  }
  return out.filter((c) => STL[c]);
}

// Bagian lintas untuk ditampilkan: rute utama (pola dengan KA terbanyak) lalu cabang-cabangnya.
// Cabang menyertakan stasiun pertemuan di ujungnya (ditandai j) agar jelas bergabung di mana.
export function lineSections(k, pat = PAT, trips = T) {
  const ps = Object.entries(pat).filter(([, p]) => p.line == k);
  const d = ps[0][1].dir;
  const cnt = (id) => trips.filter((t) => t.pat == id).length;
  const same = ps.filter(([, p]) => p.dir == d).sort((x, y) => cnt(y[0]) - cnt(x[0]));
  const seen = new Set(same[0][1].st);
  const out = [{ main: true, st: same[0][1].st.map((c) => [c, false]) }];
  for (const [, p] of same.slice(1)) {
    const s = p.st;
    let i = 0;
    while (i < s.length) {
      if (seen.has(s[i])) {
        i++;
        continue;
      }
      let j = i;
      while (j < s.length && !seen.has(s[j])) j++;
      const part = s.slice(i, j).map((c) => [c, false]);
      if (i > 0) part.unshift([s[i - 1], true]);
      if (j < s.length) part.push([s[j], true]);
      part.forEach(([c]) => seen.add(c));
      out.push({ main: false, st: part });
      i = j;
    }
  }
  return out.map((x) => ({ ...x, st: x.st.filter(([c]) => STL[c]) }));
}
