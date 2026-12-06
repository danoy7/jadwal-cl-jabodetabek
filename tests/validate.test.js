import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateJadwal } from '../src/js/core/validate.js';
import { esc } from '../src/js/core/escape.js';
import jadwal from '../src/data/jadwal.json' with { type: 'json' };

const clone = () => structuredClone(jadwal);
const bad = (mut, re = /tidak valid/) => {
  const d = clone();
  mut(d);
  assert.throws(() => validateJadwal(d), re);
};

test('data asli lolos validasi', () => {
  assert.doesNotThrow(() => validateJadwal(clone()));
});

test('nama stasiun, lintas, dan catatan tidak boleh memuat markup', () => {
  for (const x of ['<b>x</b>', 'a&b', 'x"y', "x'><script>", 'a`b', '']) {
    bad((d) => (d.stations.BKS = x));
  }
  bad((d) => (d.lines.B.name = '<img src=x>'));
  bad((d) => (d.lines.B.color = 'red;background:url(x)'));
  bad((d) => (d.notes['5004'] = '<script>alert(1)</script>'));
  bad((d) => (d.notes['5004'] = 'javascript:alert(1)'));
});

test('kode, pola, dan baris harus berbentuk Gapeka', () => {
  bad((d) => (d.stations['<x>'] = 'Nama'));
  bad((d) => d.patterns.B1.st.push('ZZZ'));
  bad((d) => (d.patterns.B1.line = 'X'));
  bad((d) => (d.rows[0] = '1125 B1 DP 0405 <script>'));
  bad((d) => (d.rows[0] = 'bukan baris'));
  bad((d) => (d.rows[0] = '1125 Z9 DP 0405 0409'));
  bad((d) => (d.rows[0] = '1125 P1 TPK 0405 0409')); // melewati ujung pola
  bad((d) => d.rows.push(1));
  bad((d) => (d.fullRacket[0] = '5704"'));
  bad((d) => (d.distance[0][2] = -1));
  bad((d) => (d.rows = []));
});

test('bentuk dasar salah ditolak', () => {
  for (const x of [null, 1, 'x', [], {}]) assert.throws(() => validateJadwal(x), /tidak valid/);
});

test('esc: karakter markup di-escape', () => {
  assert.equal(esc('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.equal(esc("a&b'c`d"), 'a&amp;b&#39;c&#96;d');
  assert.equal(esc(5), '5');
});
