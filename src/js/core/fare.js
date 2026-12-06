// Perkiraan jarak antarstasiun (km, rute terpendek di jaringan) dan tarif.
import { KM } from './data.js';

const G = new Map();
for (const [a, b, d] of KM) {
  if (!G.has(a)) G.set(a, []);
  if (!G.has(b)) G.set(b, []);
  G.get(a).push([b, d]);
  G.get(b).push([a, d]);
}

const cache = new Map();

// Dijkstra sederhana; jaringan kecil (< 100 simpul) sehingga cukup tanpa antrean prioritas.
function fromSource(a) {
  if (cache.has(a)) return cache.get(a);
  const D = new Map([[a, 0]]);
  const done = new Set();
  for (;;) {
    let u = null;
    for (const [k, v] of D) if (!done.has(k) && (u == null || v < D.get(u))) u = k;
    if (u == null) break;
    done.add(u);
    for (const [v, w] of G.get(u) || []) {
      const nd = D.get(u) + w;
      if (!D.has(v) || nd < D.get(v)) D.set(v, nd);
    }
  }
  cache.set(a, D);
  return D;
}

export function dist(a, b) {
  if (a == b) return 0;
  const d = fromSource(a).get(b);
  return d == null ? NaN : Math.round(d * 100) / 100;
}

// Rp3.000 untuk 25 km pertama, +Rp1.000 tiap 10 km berikutnya.
export const fare = (d) => (d <= 25 ? 3000 : 3000 + 1000 * Math.ceil((d - 25) / 10));

export const rp = (n) => 'Rp' + n.toLocaleString('id-ID');
