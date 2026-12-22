// Pencarian perjalanan: KA langsung, dan rute dengan pindah KA antar-lintas.
// Rute pindah KA memakai Connection Scan Algorithm (CSA): semua ruas antar-perhentian diurutkan
// menurut jam berangkat lalu dipindai sekali untuk mendapatkan waktu tiba paling awal.

// Waktu minimal untuk pindah KA di stasiun yang sama (menit).
export const MIN_TRANSFER = 4;

const stopAt = (t, c, from = 0) => {
  for (let k = from; k < t.st.length; k++) if (t.st[k][0] == c && t.st[k][1] != null) return k;
  return -1;
};

// KA langsung dari a ke b. Perjalanan gabungan (tc) hanya dipakai bila naik di KA pertama dan
// turun di KA lanjutannya; selain itu KA tunggalnya sudah mencukupi.
export function direct(a, b, trips, tc = []) {
  const Z = [];
  const add = (t, comb) => {
    const i = stopAt(t, a);
    if (i < 0) return;
    const j = stopAt(t, b, i + 1);
    if (j < 0) return;
    if (comb && (i >= t.cut - 1 || j < t.cut)) return;
    Z.push({ t, i, j, x: t.st[i][1], y: t.st[j][1] });
  };
  trips.forEach((t) => add(t, false));
  tc.forEach((t) => add(t, true));
  return Z.sort((p, q) => p.x - q.x || p.y - q.y);
}

// Jaringan untuk CSA: daftar ruas [indeks KA, indeks stop asal, indeks stop tujuan, jam, jam tiba].
export function network(trips) {
  const C = [];
  trips.forEach((t, ti) => {
    let pk = -1;
    t.st.forEach((s, k) => {
      if (s[1] == null) return;
      if (pk >= 0) C.push([ti, pk, k, t.st[pk][1], s[1]]);
      pk = k;
    });
  });
  C.sort((x, y) => x[3] - y[3] || x[4] - y[4]);
  return { trips, C };
}

const firstConn = (C, t0) => {
  let lo = 0;
  let hi = C.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (C[m][3] < t0) lo = m + 1;
    else hi = m;
  }
  return lo;
};

// Tiba paling awal di b bila berangkat dari a mulai jam t0, maksimal `maxLegs` KA.
export function earliest(net, a, b, t0, { mt = MIN_TRANSFER, maxLegs = 3 } = {}) {
  const { trips, C } = net;
  const S = new Map([[a, { arr: t0, legs: 0 }]]);
  const on = new Map();
  for (let n = firstConn(C, t0); n < C.length; n++) {
    const c = C[n];
    const best = S.get(b);
    if (best && best.leg && c[3] >= best.arr) break;
    const t = trips[c[0]];
    let bo = on.get(c[0]);
    if (!bo) {
      const s = S.get(t.st[c[1]][0]);
      if (!s || s.legs >= maxLegs || s.arr + (s.legs ? mt : 0) > c[3]) continue;
      bo = { k: c[1], legs: s.legs + 1, prev: s };
      on.set(c[0], bo);
    }
    const to = t.st[c[2]][0];
    const cur = S.get(to);
    if (!cur || c[4] < cur.arr || (c[4] == cur.arr && bo.legs < cur.legs)) {
      S.set(to, { arr: c[4], legs: bo.legs, leg: { ti: c[0], i: bo.k, j: c[2] }, prev: bo.prev });
    }
  }
  const e = S.get(b);
  if (!e || !e.leg) return null;
  const legs = [];
  for (let s = e; s && s.leg; s = s.prev)
    legs.unshift({ t: trips[s.leg.ti], i: s.leg.i, j: s.leg.j });
  return { legs, dep: legs[0].t.st[legs[0].i][1], arr: e.arr };
}

// Pilih jumlah KA paling sedikit yang tibanya tidak lebih dari `slack` menit dari yang tercepat.
export function bestJourney(net, a, b, t0, opt = {}, slack = 10) {
  const r = [1, 2, 3].map((k) => earliest(net, a, b, t0, { ...opt, maxLegs: k }));
  const ok = r.filter(Boolean);
  if (!ok.length) return null;
  const fast = Math.min(...ok.map((j) => j.arr));
  return ok.find((j) => j.arr <= fast + slack);
}

const key = (j) => j.legs.map((l) => l.t.no + '@' + l.i + '-' + l.j).join('|');

// Daftar perjalanan (boleh pindah KA) yang berangkat dari a antara lo dan hi.
export function journeys(net, a, b, lo, hi, opt = {}) {
  const { keepDominated, ...eopt } = opt;
  const deps = new Set();
  for (const t of net.trips)
    for (let k = 0; k < t.st.length - 1; k++) {
      const [c, m] = t.st[k];
      if (c == a && m != null && m >= lo && m <= hi) deps.add(m);
    }
  const out = [];
  const seen = new Set();
  for (const t0 of [...deps].sort((x, y) => x - y)) {
    const j = bestJourney(net, a, b, t0, eopt);
    if (!j || j.dep > hi) continue;
    const k = key(j);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(j);
  }
  const dominated = (j) =>
    out.some(
      (o) =>
        o !== j &&
        o.dep >= j.dep &&
        o.arr <= j.arr &&
        o.legs.length <= j.legs.length &&
        (o.dep > j.dep || o.arr < j.arr || o.legs.length < j.legs.length),
    );
  const keep = out.filter((j) => !dominated(j));
  // keepDominated: perjalanan yang kalah tetap dikembalikan, ditandai `dom` = perjalanan yang lebih
  // baik (berangkat lebih lambat dan tiba sama/lebih cepat), agar penumpang tahu kenapa tidak dipilih.
  if (keepDominated) {
    for (const j of out)
      if (!keep.includes(j) && j.legs[0].t.st[j.legs[0].i][1] == j.dep) {
        j.dom = keep
          .filter((o) => o.dep >= j.dep && o.arr <= j.arr)
          .sort((x, y) => x.arr - y.arr || y.dep - x.dep)[0];
        if (j.dom) keep.push(j);
      }
  }
  return keep.sort((x, y) => x.dep - y.dep || x.arr - y.arr);
}

// Waktu tunggu di setiap perpindahan.
export const waits = (j) =>
  j.legs.slice(1).map((l, n) => l.t.st[l.i][1] - j.legs[n].t.st[j.legs[n].j][1]);
