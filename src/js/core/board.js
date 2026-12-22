// Logika papan keberangkatan per stasiun (tanpa DOM, sehingga bisa diuji).
import { N, LK, THR } from './data.js';
import { fm, dm } from './time.js';
import { STL } from './trips.js';
import { dist, fare } from './fare.js';

// Semua KA yang berangkat (bukan berakhir) dari stasiun o, urut jam.
export function departures(o, trips) {
  const by = new Map(trips.map((t) => [t.no, t]));
  const a = [];
  trips.forEach((t) => {
    const i = t.st.findIndex((z) => z[0] == o && z[1] != null);
    if (i < 0 || i == t.st.length - 1) return;
    const e = t.st[t.st.length - 1];
    const nx = THR[t.no] && by.get(THR[t.no]);
    a.push({
      m: t.st[i][1],
      t,
      i,
      e: e[0],
      ar: e[1],
      thr: nx ? { no: nx.no, dst: N[nx.st[nx.st.length - 1][0]] } : null,
      ls: t.st
        .slice(i + 1)
        .filter((z) => z[1] == null && STL[z[0]]) // Gambir selalu dilewati, tidak perlu diingatkan
        .map((z) => N[z[0]]),
    });
  });
  return a.sort((x, y) => x.m - y.m || x.t.no.localeCompare(y.t.no));
}

// Kelompok per lintas dan arah, urut sesuai urutan lintas.
export function groups(o, trips) {
  const g = new Map();
  for (const d of departures(o, trips)) {
    const k = d.t.line + '|' + d.t.dir;
    if (!g.has(k)) g.set(k, { line: d.t.line, dir: d.t.dir, list: [] });
    g.get(k).list.push(d);
  }
  // Label arah dari tujuan KA yang benar-benar ada di kelompok ini (paling sering lebih dulu),
  // agar judul seperti "ke Kampung Bandan/Angke" sesuai isi papannya.
  for (const x of g.values()) {
    const c = new Map();
    x.list.forEach((d) => c.set(d.e, (c.get(d.e) || 0) + 1));
    const ds = [...c].sort((p, q) => q[1] - p[1]).map((p) => p[0]);
    x.main = ds[0];
    x.lab =
      ds
        .slice(0, 3)
        .map((e) => N[e])
        .join('/') + (ds.length > 3 ? ' dll.' : '');
  }
  return [...g.values()].sort(
    (x, y) => LK.indexOf(x.line) - LK.indexOf(y.line) || x.dir.localeCompare(y.dir),
  );
}

// Status: BERANGKAT sampai 1 menit setelah jam berangkat, SEGERA bila sisa <= 3 menit.
export function rowStatus(depMin, nf) {
  const dd = Math.ceil(depMin - nf);
  if (depMin <= nf) return ['go', 'Berangkat'];
  if (dd <= 3) return ['sg', 'Segera'];
  return ['', 'dalam ' + (dd < 60 ? dd + ' menit' : dm(dd))];
}

// Beberapa KA berikutnya per kelompok. n = menit hari operasi (lihat opMin), nf = n + detik.
export function boardRows(o, n, nf, trips, max = 4) {
  return groups(o, trips).map(({ line, dir, lab, list }) => {
    const up = list.filter((x) => x.m > nf - 1).slice(0, max);
    const la = list[list.length - 1];
    return {
      line,
      dir,
      lab,
      first: list[0].m,
      rows: up.map((x) => ({
        k: fm(x.m),
        m: x.m,
        no: x.t.no,
        dst: N[x.e],
        thr: x.thr,
        f: x.t.fr,
        la: x === la,
        st: rowStatus(x.m, nf),
        ar: fm(x.ar),
        du: dm(x.ar - x.m),
        tf: fare(dist(o, x.e)),
        ls: x.ls,
      })),
    };
  });
}
