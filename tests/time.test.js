import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mn, fm, dm, nowMin, nowF } from '../src/js/core/time.js';

test('mn: HHMM ke menit', () => {
  assert.equal(mn('0000'), 0);
  assert.equal(mn('0437'), 277);
  assert.equal(mn('2359'), 1439);
});

test('fm: jam bergaya PUEBI (HH.MM), melewati tengah malam; fmIn untuk isian jam', async () => {
  const { fmIn } = await import('../src/js/core/time.js');
  assert.equal(fm(0), '00.00');
  assert.equal(fm(277), '04.37');
  assert.equal(fm(1440 + 65), '01.05');
  assert.equal(fmIn(277), '04:37');
});

test('dm: durasi dalam bahasa Indonesia tanpa singkatan', () => {
  assert.equal(dm(1), '1 menit');
  assert.equal(dm(59), '59 menit');
  assert.equal(dm(60), '1 jam');
  assert.equal(dm(61), '1 jam 1 menit');
  assert.equal(dm(120), '2 jam');
});

test('nowMin dan nowF memakai zona Asia/Jakarta, bukan zona mesin', () => {
  const t = new Date('2026-12-04T09:07:30Z'); // 16:07:30 WIB
  assert.equal(nowMin(t), 16 * 60 + 7);
  assert.equal(nowF(t), 16 * 60 + 7.5);
  const lewatTengahMalam = new Date('2026-12-04T17:10:00Z'); // 00:10 WIB hari berikutnya
  assert.equal(nowMin(lewatTengahMalam), 10);
});

test('dayType: Sabtu/Minggu = L, hari kerja = K, dini hari ikut hari sebelumnya', async () => {
  const { dayType, opMin } = await import('../src/js/core/time.js');
  assert.equal(dayType(new Date('2026-12-07T01:00:00Z')), 'K'); // Senin 08:00 WIB
  assert.equal(dayType(new Date('2026-12-05T01:00:00Z')), 'L'); // Sabtu
  assert.equal(dayType(new Date('2026-12-06T18:30:00Z')), 'L'); // Senin 01:30 WIB = malam Minggu
  assert.equal(opMin(30), 1470);
  assert.equal(opMin(600), 600);
});

test('libur nasional memakai jadwal Sabtu/Minggu/libur; cuti bersama tetap hari kerja', async () => {
  const { dayType, dayReason, opDate } = await import('../src/js/core/time.js');
  const at = (s) => new Date(s + '+07:00');
  assert.equal(dayType(at('2026-12-25T07:00:00')), 'L'); // Natal, Jumat
  assert.equal(dayReason(at('2026-12-25T07:00:00')), 'libur nasional Natal');
  assert.equal(dayType(at('2026-12-24T07:00:00')), 'K'); // cuti bersama
  assert.equal(dayType(at('2027-03-10T07:00:00')), 'L'); // Idulfitri
  assert.equal(dayType(at('2026-12-26T01:30:00')), 'L'); // dini hari ikut 25 Des
  assert.equal(opDate(at('2026-12-26T01:30:00')), '2026-12-25');
  assert.equal(dayReason(at('2026-12-19T10:00:00')), 'akhir pekan');
  assert.equal(dayReason(at('2026-12-21T10:00:00')), '');
});
