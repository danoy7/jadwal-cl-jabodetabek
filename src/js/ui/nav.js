// ===== Navigasi, jenis hari, tema, dan inisialisasi =====
const VW = ['vc', 'vs', 'vp', 'vl', 'vn', 'vh'];
function showV(m) {
  document
    .querySelectorAll('#mn button')
    .forEach((y) => y.classList.toggle('on', y.dataset.m == m));
  VW.forEach((v) => ($(v).hidden = v != m));
  if (m == 'vs') {
    $('pbd')._sig = null;
    ppr();
  }
  if (m == 'vp') mapUpd();
  if (m == 'vl') lintas();
  if (m == 'vn') nSeenAll();
  window.scrollTo({ top: 0 });
}
document.querySelectorAll('[data-go]').forEach((x) => (x.onclick = () => showV(x.dataset.go)));
document.querySelectorAll('#mn button').forEach((x) => (x.onclick = () => showV(x.dataset.m)));

// Jenis hari: otomatis dari tanggal, bisa diubah (mis. libur nasional).
const dayUi = () => {
  document
    .querySelectorAll('#day button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == DAY));
  const auto = dayType();
  const why = dayReason();
  const nm = (d) => (d == 'L' ? '"Sabtu, Minggu, dan Libur"' : '"Hari Kerja"');
  const dn = $('dayn');
  dn.classList.toggle('warn', DAY != auto);
  dn.innerHTML =
    DAY == auto
      ? esc(why ? `Dipilih otomatis: hari ini ${why}.` : 'Dipilih otomatis: hari ini hari kerja.')
      : `<b>Bukan jadwal hari ini.</b> Anda melihat jadwal ${nm(DAY)}, sedangkan hari ini ${esc(
          why || 'hari kerja',
        )} memakai jadwal ${nm(auto)}. <button type="button" id="dayr">Kembali ke Jadwal Hari Ini</button>`;
  const r = $('dayr');
  if (r) r.onclick = () => setDay(auto);
};
document.querySelectorAll('#day button').forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.d == DAY) return;
      setDay(b.dataset.d);
    }),
);
DAYCB.push(() => {
  dayUi();
  if (LZ) go();
  $('pbd')._sig = null;
  ppr();
  mapUpd();
  if (!$('vl').hidden) lintas();
});
dayUi();

// Panduan singkat untuk pengguna baru.
if (!LS.get('tour', 0)) $('tour').hidden = false;
$('tourx').onclick = () => {
  $('tour').hidden = true;
  LS.set('tour', 1);
};

// Tanpa mode offline: bersihkan service worker dan cache versi lama yang pernah terpasang.
try {
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .getRegistrations()
      .then((rs) => rs.forEach((r) => r.unregister()))
      .catch(() => {});
  if (window.caches)
    caches
      .keys()
      .then((ks) => ks.forEach((k) => caches.delete(k)))
      .catch(() => {});
} catch (e) {}

// Rute awal: tautan (#r=BKS-THB), pencarian terakhir, atau bawaan.
{
  let r = { a: 'BOO', b: 'JAKK' };
  const l = LS.get('last', null);
  if (l && isSt(l.a) && isSt(l.b) && l.a != l.b) r = { a: l.a, b: l.b };
  const h = /^#r=([A-Z]{2,4})-([A-Z]{2,4})$/.exec(location.hash);
  if (h && isSt(h[1]) && isSt(h[2]) && h[1] != h[2]) r = { a: h[1], b: h[2] };
  setRoute(r.a, r.b);
  const s = LS.get('st', 'MRI');
  setStp(PS, isSt(s) ? s : 'MRI');
  stInfo();
}
t1.value = fmIn(nowMin());
plus2();
if (/^#r=/.test(location.hash)) go();
else $('s').textContent = 'Pilih stasiun dan jam, lalu tekan Lihat jadwal.';

// Aksesibilitas: status tombol (kelas .on) disalin ke atribut ARIA.
{
  const sync = (btn) => {
    const on = btn.classList.contains('on') ? 'true' : 'false';
    btn.setAttribute(btn.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on);
  };
  const obs = new MutationObserver((list) => list.forEach((m) => sync(m.target)));
  const watch = (root) =>
    root.querySelectorAll('.seg button, .tabs button').forEach((btn) => {
      sync(btn);
      obs.observe(btn, { attributes: true, attributeFilter: ['class'] });
    });
  watch(document);
}
