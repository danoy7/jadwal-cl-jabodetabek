import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  N,
  LINES,
  PAT,
  KM,
  FR,
  THR,
  WD,
  NT,
  ROWS,
  MPIN,
  MLAB,
  MCODE,
  MTRK,
  TRN,
  HIDEL,
  MAIR,
  MGH,
  LNM,
} from '../src/js/core/data.js';
import { T, TC, ALFA, STL, HUBS } from '../src/js/core/trips.js';

test('data: jumlah perjalanan per tabel PDF (Gapeka update 3 Desember 2026)', () => {
  assert.equal(ROWS.length, 1168);
  const cnt = (line, dir) => T.filter((t) => t.line == line && t.dir == dir).length;
  assert.equal(cnt('B', 'Jakarta Kota'), 194);
  assert.equal(cnt('B', 'Bogor/Nambo'), 192);
  assert.equal(cnt('K', 'Kampung Bandan/Jakarta Kota'), 194);
  assert.equal(cnt('K', 'Bekasi/Cikarang'), 197);
  assert.equal(cnt('R', 'Tanah Abang'), 104);
  assert.equal(cnt('R', 'Parung Panjang/Rangkasbitung'), 101);
  assert.equal(cnt('T', 'Duri'), 61);
  assert.equal(cnt('T', 'Tangerang'), 61);
  assert.equal(cnt('P', 'Tanjung Priok'), 32);
  assert.equal(cnt('P', 'Jakarta Kota'), 32);
});

test('data: nomor KA unik dan semua kode stasiun dikenal', () => {
  assert.equal(new Set(T.map((t) => t.no)).size, T.length);
  for (const t of T) for (const [c] of t.st) assert.ok(N[c], `KA ${t.no}: kode ${c}`);
});

test('data: jam setiap KA tidak mundur, awal dan akhir bukan Ls', () => {
  for (const t of T) {
    const m = t.st.map((s) => s[1]).filter((x) => x != null);
    assert.ok(m.length >= 2, `KA ${t.no} kurang dari dua perhentian`);
    for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1], `KA ${t.no} jam mundur`);
    assert.notEqual(t.st[0][1], null, `KA ${t.no}`);
    assert.notEqual(t.st.at(-1)[1], null, `KA ${t.no}`);
    assert.ok(m.at(-1) - m[0] < 240, `KA ${t.no} terlalu lama`);
  }
});

test('data: cuplikan sesuai PDF', () => {
  const at = (no, c) => {
    const t = T.find((x) => x.no == no);
    const s = t.st.find((z) => z[0] == c);
    return s && s[1];
  };
  assert.equal(at('1125', 'DP'), 4 * 60 + 5); // Bogor hal. 1 baris 1
  assert.equal(at('1125', 'GMR'), null); // Ls Gambir
  assert.equal(at('1125', 'JAKK'), 5 * 60 + 4);
  assert.equal(at('1501', 'NMO'), 4 * 60 + 55);
  assert.equal(at('1443', 'JAKK'), 24 * 60 + 7); // lewat tengah malam
  assert.equal(at('5505', 'MRI'), 5 * 60 + 3);
  assert.equal(at('5500', 'PSE'), null); // Ls Pasar Senen
  assert.equal(at('1615', 'RK'), 3 * 60 + 55);
  assert.equal(at('1615', 'THB'), 5 * 60 + 39);
  assert.equal(at('2124', 'TNG'), 24 * 60 + 16);
  assert.equal(at('2203', 'JIS'), null);
  assert.equal(at('2265', 'JAKK'), 21 * 60 + 18);
});

test('data: KA batal Sabtu/Minggu ditandai, Full Racket dan lanjutan merujuk KA yang ada', () => {
  assert.equal(WD.length, 24);
  for (const n of WD) assert.ok(/F$/.test(n), n);
  const nos = new Set(T.map((t) => t.no));
  for (const n of FR) assert.ok(nos.has(n), `FR ${n}`);
  for (const n of Object.keys(NT)) assert.ok(nos.has(n), `catatan ${n}`);
  for (const [a, b] of Object.entries(THR)) {
    const A = T.find((t) => t.no == a);
    const B = T.find((t) => t.no == b);
    assert.ok(A && B, `${a} -> ${b}`);
    assert.equal(A.st.at(-1)[0], B.st[0][0], `${a} -> ${b} stasiun sambungan`);
    assert.ok(B.st[0][1] >= A.st.at(-1)[1], `${a} -> ${b} jam`);
  }
  assert.equal(TC.length, Object.keys(THR).length);
  assert.equal(THR['2115'], '5776');
  assert.equal(THR['5747'], '2124');
});

test('data: jaringan, jarak, peta, dan transit lengkap', () => {
  assert.equal(ALFA.length, 84); // 85 stasiun, Gambir selalu Ls
  assert.ok(!ALFA.includes('GMR'));
  assert.deepEqual(HUBS, ['DU', 'JAKK', 'KPB', 'MRI', 'THB']);
  const pairs = new Set(KM.map(([a, b]) => [a, b].sort().join('|')));
  for (const [k, p] of Object.entries(PAT)) {
    assert.ok(LINES[p.line], k);
    for (let i = 0; i < p.st.length - 1; i++)
      assert.ok(
        pairs.has([p.st[i], p.st[i + 1]].sort().join('|')),
        `${k} ${p.st[i]}-${p.st[i + 1]}`,
      );
  }
  for (const c of Object.keys(N)) {
    assert.ok(MPIN[c] && Object.keys(MPIN[c]).length, `peta ${c}`);
    assert.ok(MLAB[c] || Object.keys(MPIN[c]).length, `label ${c}`);
  }
  // setiap pin lintas KRL punya kode stasiun peta resmi, dan jalur hanya memuat stasiun yang dikenal
  for (const [c, p] of Object.entries(MPIN))
    for (const k of Object.keys(p)) assert.ok(MCODE[c] && MCODE[c][k], `kode ${c} ${k}`);
  assert.equal(MCODE.MRI.B, 'B9');
  assert.equal(MCODE.MRI.K, 'C13');
  for (const t of MTRK)
    for (const n of t.nodes) if (!Array.isArray(n)) assert.ok(MPIN[n], `jalur ${t.line} ${n}`);
  // setiap pasangan stasiun berurutan dalam pola harus ada pada satu jalur peta lintasnya
  for (const [k, p] of Object.entries(PAT))
    for (let i = 0; i < p.st.length - 1; i++) {
      // tetangga terdekat di jalur, melewati titik belok dan stasiun nonaktif
      const near = (arr) => arr.find((x) => !Array.isArray(x));
      const ok = MTRK.some(
        (t) =>
          t.line == p.line &&
          t.nodes.some(
            (n, j) =>
              n === p.st[i] &&
              (near(t.nodes.slice(j + 1)) === p.st[i + 1] ||
                near(t.nodes.slice(0, j).reverse()) === p.st[i + 1]),
          ),
      );
      assert.ok(ok, `${k} ${p.st[i]}-${p.st[i + 1]} tidak ada di peta`);
    }
  assert.deepEqual(Object.keys(MAIR).sort(), ['BOO', 'BPR', 'DPB', 'DU', 'MRI', 'RW', 'SUDB']);
  for (const c of Object.keys(MAIR)) assert.ok(STL[c] && MPIN[c] && TRN[c].includes('A'), c);
  assert.ok(!MGH.some((g) => /Sukaresmi|Parayasa/.test(g.name)));
  assert.deepEqual(HIDEL, { JAKK: ['K'] });
  for (const [c, ks] of Object.entries(HIDEL))
    for (const k of ks) assert.ok(STL[c].includes(k), c + k);
  for (const [c, m] of Object.entries(TRN)) {
    assert.ok(STL[c], c);
    m.forEach((x) => assert.ok(LNM[x], x));
  }
});
