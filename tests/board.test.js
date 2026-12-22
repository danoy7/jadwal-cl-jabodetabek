import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, forDay } from '../src/js/core/trips.js';
import { departures, groups, boardRows, rowStatus } from '../src/js/core/board.js';
import { positions } from '../src/js/core/position.js';

const K = forDay(T, 'K');

test('groups: Manggarai punya kelompok per lintas dan arah', () => {
  const g = groups('MRI', K).map((x) => x.line + ' ' + x.dir);
  assert.deepEqual(g, [
    'B Bogor/Nambo',
    'B Jakarta Kota',
    'K Bekasi/Cikarang',
    'K Kampung Bandan/Jakarta Kota',
  ]);
});

test('departures: KA yang berakhir di stasiun itu tidak ikut, Gambir tidak disebut Ls', () => {
  const d = departures('JAKK', K);
  assert.ok(d.every((x) => x.e != 'JAKK'));
  assert.ok(d.every((x) => !x.ls.includes('Gambir')));
  const d2 = departures('THB', K);
  const x = d2.find((z) => z.t.no == '5505');
  assert.equal(x.thr.no, '5506');
});

test('boardRows: KA berikutnya, status, dan KA terakhir', () => {
  const n = 8 * 60;
  const G = boardRows('MRI', n, n + 0.2, K);
  for (const g of G) {
    assert.ok(g.rows.length <= 4);
    for (const r of g.rows) assert.ok(r.m > n - 1);
  }
  const late = boardRows('BOO', 24 * 60 + 30, 24 * 60 + 30, K);
  assert.ok(late.every((g) => g.rows.length == 0 || g.rows.at(-1).la));
});

test('rowStatus', () => {
  assert.deepEqual(rowStatus(100, 100), ['go', 'Berangkat']);
  assert.deepEqual(rowStatus(103, 100), ['sg', 'Segera']);
  assert.deepEqual(rowStatus(130, 100), ['', 'dalam 30 menit']);
});

test('positions: KA berada di antara dua perhentian berurutan', () => {
  const P = positions(K, 8 * 60 + 0.5);
  assert.ok(P.length > 50);
  for (const p of P) {
    assert.ok(p.f >= 0 && p.f <= 1);
    const s = p.t.st.filter((z) => z[1] != null).map((z) => z[0]);
    assert.equal(s.indexOf(p.b), s.indexOf(p.a) + 1);
  }
});
