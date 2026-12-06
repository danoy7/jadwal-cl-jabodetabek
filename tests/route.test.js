import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, TC, forDay } from '../src/js/core/trips.js';
import { direct, network, journeys, earliest, waits, MIN_TRANSFER } from '../src/js/core/route.js';
import { dist, fare } from '../src/js/core/fare.js';

const K = forDay(T, 'K');
const KC = forDay(TC, 'K');
const net = network([...K, ...KC]);
const h = (s) => +s.slice(0, 2) * 60 + +s.slice(3);

test('direct: KA langsung urut jam dan berhenti di kedua stasiun', () => {
  const Z = direct('BOO', 'JAKK', K, KC);
  assert.ok(Z.length > 100);
  for (const z of Z) {
    assert.ok(z.y > z.x);
    assert.equal(z.t.st[z.i][0], 'BOO');
    assert.equal(z.t.st[z.j][0], 'JAKK');
  }
  for (let i = 1; i < Z.length; i++) assert.ok(Z[i].x >= Z[i - 1].x);
});

test('direct: lanjutan tanpa pindah kereta (Full Racket) dipakai bila melewati sambungan', () => {
  const Z = direct('THB', 'GST', K, KC); // via Manggarai ke Kampung Bandan, lanjut via Pasar Senen
  assert.ok(Z.some((z) => z.t.legs && z.t.no == '5509 → 5510'));
  const z = Z.find((x) => x.t.no == '5509 → 5510');
  assert.ok(z.j >= z.t.cut);
  // Kampung Bandan sendiri tidak memakai perjalanan gabungan
  assert.ok(direct('THB', 'KPB', K, KC).every((x) => !x.t.legs));
});

test('direct: tidak ada KA langsung antarlintas yang tidak tersambung', () => {
  assert.equal(direct('TNG', 'BOO', K, KC).length, 0);
  assert.equal(direct('RK', 'TPK', K, KC).length, 0);
});

test('journeys: Tangerang ke Nambo dengan dua kali pindah KA, waktu pindah cukup', () => {
  const J = journeys(net, 'TNG', 'NMO', h('06:00'), h('08:00'));
  assert.ok(J.length >= 1);
  for (const j of J) {
    assert.equal(j.legs[0].t.st[j.legs[0].i][0], 'TNG');
    assert.equal(j.legs.at(-1).t.st[j.legs.at(-1).j][0], 'NMO');
    assert.ok(j.dep >= h('06:00') && j.dep <= h('08:00'));
    waits(j).forEach((w) => assert.ok(w >= MIN_TRANSFER));
    for (let n = 1; n < j.legs.length; n++)
      assert.equal(j.legs[n].t.st[j.legs[n].i][0], j.legs[n - 1].t.st[j.legs[n - 1].j][0]);
  }
});

test('journeys: semua pasangan stasiun utama terjangkau dalam satu hari', () => {
  const S = ['TNG', 'RK', 'NMO', 'BOO', 'CKR', 'TPK', 'JAKK', 'SRP', 'BKS', 'PSE'];
  for (const a of S)
    for (const b of S) {
      if (a == b) continue;
      const j = earliest(net, a, b, h('07:00'));
      assert.ok(j, `${a} -> ${b}`);
      assert.ok(j.legs.length <= 3, `${a} -> ${b} ${j.legs.length} KA`);
    }
});

test('journeys: tidak ada pilihan yang kalah telak (berangkat lebih awal sekaligus tiba lebih lambat)', () => {
  const J = journeys(net, 'RK', 'BKS', h('05:00'), h('08:00'));
  for (const a of J)
    for (const b of J)
      if (a !== b) assert.ok(!(b.dep >= a.dep && b.arr < a.arr && b.legs.length <= a.legs.length));
});

test('hari libur: KA berakhiran F tidak dipakai', () => {
  const L = forDay(T, 'L');
  assert.ok(L.every((t) => !t.wd));
  assert.ok(!direct('BOO', 'JAKK', L, forDay(TC, 'L')).some((z) => z.t.no == '1149F'));
  assert.ok(direct('BOO', 'JAKK', K, KC).some((z) => z.t.no == '1149F'));
});

test('jarak dan tarif', () => {
  assert.equal(dist('BOO', 'BOO'), 0);
  assert.ok(Math.abs(dist('JAKK', 'BOO') - 54.6) < 1);
  assert.equal(dist('TNG', 'DU'), dist('DU', 'TNG'));
  assert.equal(fare(10), 3000);
  assert.equal(fare(25), 3000);
  assert.equal(fare(25.1), 4000);
  assert.equal(fare(dist('JAKK', 'BOO')), 6000);
  assert.ok(Number.isFinite(dist('TPK', 'RK')));
});
