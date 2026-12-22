import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateNotices,
  validateNotice,
  activeNotices,
  noticesJson,
  todayJkt,
  fdate,
} from '../src/js/core/notice.js';

const LK = ['B', 'K', 'R', 'T', 'P'];
const ok = { id: 'a-1', level: 'gangguan', title: 'Gangguan', body: '', lines: ['B'] };

test('pemberitahuan.json di proyek valid', () => {
  const d = JSON.parse(readFileSync(new URL('../src/data/pemberitahuan.json', import.meta.url)));
  const v = validateNotices(d, LK);
  assert.ok(Array.isArray(v.items));
});

test('validasi menolak isian berbahaya atau salah', () => {
  assert.throws(() => validateNotice({ ...ok, id: '../x' }, LK));
  assert.throws(() => validateNotice({ ...ok, level: 'merah' }, LK));
  assert.throws(() => validateNotice({ ...ok, title: '' }, LK));
  assert.throws(() => validateNotice({ ...ok, title: 'x'.repeat(91) }, LK));
  assert.throws(() => validateNotice({ ...ok, title: 'a\u0000b' }, LK));
  assert.throws(() => validateNotice({ ...ok, lines: ['Z'] }, LK));
  assert.throws(() => validateNotice({ ...ok, from: '2026-12-10', until: '2026-12-01' }, LK));
  assert.throws(() => validateNotice({ ...ok, from: '10/12/2026' }, LK));
  assert.throws(() => validateNotices({ items: [ok, ok] }, LK), /ganda/);
  assert.throws(() => validateNotices({ items: {} }, LK));
  // Markup tetap teks biasa (ditampilkan lewat esc), tidak ditolak.
  assert.equal(validateNotice({ ...ok, title: '<b>x</b>' }, LK).title, '<b>x</b>');
});

test('pemberitahuan aktif sesuai tanggal, gangguan lebih dulu', () => {
  const it = [
    { ...ok, id: 'i', level: 'info', from: '', until: '' },
    { ...ok, id: 'lama', until: '2026-12-01' },
    { ...ok, id: 'nanti', from: '2026-12-20' },
    { ...ok, id: 'g', from: '2026-12-06', until: '2026-12-06' },
  ].map((n) => validateNotice(n, LK));
  assert.deepEqual(
    activeNotices(it, '2026-12-06').map((n) => n.id),
    ['g', 'i'],
  );
});

test('JSON keluaran menu pengelola bisa dibaca ulang', () => {
  const items = [validateNotice(ok, LK)];
  const back = validateNotices(JSON.parse(noticesJson(items, '2026-12-06')), LK);
  assert.deepEqual(back.items, items);
  assert.equal(back.updated, '2026-12-06');
  assert.equal(todayJkt(new Date('2026-12-06T18:30:00Z')), '2026-12-07');
  assert.equal(fdate('2026-12-03'), '3 Desember 2026');
});
