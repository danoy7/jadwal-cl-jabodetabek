// ===== Animasi posisi KA di daftar perhentian (seperti aplikasi Jalur Bekasi) =====
// Penanda ▼ kuning bergerak halus di antara dua stasiun menurut jadwal; ruas yang sedang dilalui
// diberi garis putus-putus berjalan, dan jejak di belakang KA berupa batang kuning + panah berjalan.
// Diperbarui tiap 5 detik untuk kartu yang sedang terbuka.
const TP_STEP = 5000;
const tpNow = () => {
  const t = nowF();
  return t < DAY_CUT ? t + 1440 : t;
};
function tpClear(ol) {
  ol.querySelectorAll(':scope > .trn, :scope > .sgm, :scope > .fill, :scope > .fm').forEach((x) =>
    x.remove(),
  );
  const st = ol.nextElementSibling;
  if (st && st.classList.contains('trs')) st.remove();
  delete ol.dataset.k;
}
function tpEl(ol, cls, tag = 'div') {
  let e = ol.querySelector(':scope > .' + cls);
  if (!e) {
    e = document.createElement(tag);
    e.className = cls;
    e.setAttribute('aria-hidden', 'true');
    ol.appendChild(e);
  }
  return e;
}
const tpName = (li) => (li ? li.querySelector(':scope > span').firstChild.textContent : '');

function tpOne(ol, t) {
  if (ol.closest('details:not([open])')) return tpClear(ol); // kartu atau rincian tertutup
  const L = [...ol.querySelectorAll(':scope > li')].filter((l) => l.dataset.m !== '');
  if (!L.length) return tpClear(ol);
  const M = L.map((l) => +l.dataset.m);
  const c = (l) => l.offsetTop + l.offsetHeight / 2;
  // Titik maya di atas daftar = stasiun sebelumnya (KA sedang menuju stasiun pertama daftar ini).
  // Bila rincian "Menuju …" di atasnya terbuka, titik itu = stasiun terakhirnya agar jejak menyambung.
  const P = ol.dataset.p !== '' ? +ol.dataset.p : null;
  let py = 0;
  const pre = ol.previousElementSibling;
  if (P != null && pre && pre.matches('details.pre[open]')) {
    const last = pre.querySelector('ol.d > li:last-of-type');
    if (last) {
      const r = last.getBoundingClientRect();
      py = r.top + r.height / 2 - ol.getBoundingClientRect().top;
    }
  }
  const pts = (P != null ? [[P, py, null]] : []).concat(L.map((l, n) => [M[n], c(l), l]));
  if (pts.length < 2 || t < pts[0][0] || t >= pts[pts.length - 1][0]) return tpClear(ol);
  let k = 0;
  while (k < pts.length - 2 && t >= pts[k + 1][0]) k++;
  const [m0, y0, l0] = pts[k];
  const [m1, y1, l1] = pts[k + 1];
  const f = Math.min(1, Math.max(0, (t - m0) / (m1 - m0 || 1)));
  const y = y0 + (y1 - y0) * f;

  const sg = tpEl(ol, 'sgm');
  const fl = tpEl(ol, 'fill');
  const fmv = tpEl(ol, 'fm');
  const tr = tpEl(ol, 'trn', 'i');
  tr.title = 'Perkiraan posisi KA menurut jadwal';
  // Pindah ruas (atau baru dibuat): langsung loncat tanpa transisi.
  const jump = ol.dataset.k != String(k);
  ol.dataset.k = k;
  if (jump) [fl, fmv, tr].forEach((x) => (x.style.transition = 'none'));
  sg.style.top = y0 + 'px';
  sg.style.height = y1 - y0 + 'px';
  const half = Math.max(0, y - y0) / 2;
  fl.style.top = y0 + 'px';
  fl.style.height = half + 'px';
  fmv.style.top = y0 + half + 'px';
  fmv.style.height = Math.max(0, half - 6) + 'px';
  tr.style.top = y - 8 + 'px';
  if (jump) {
    void tr.offsetHeight;
    [fl, fmv, tr].forEach((x) => (x.style.transition = ''));
  }

  let st = ol.nextElementSibling;
  if (!st || !st.classList.contains('trs')) {
    st = document.createElement('p');
    st.className = 'trs';
    ol.after(st);
  }
  st.textContent = l0 && t - m0 < 1 ? `▼ Berangkat dari ${tpName(l0)}` : `▼ Menuju ${tpName(l1)}`;
  st.insertAdjacentHTML('beforeend', ` <small>· perkiraan menurut jadwal</small>`);
}

function trainPos() {
  const t = tpNow();
  document.querySelectorAll('#o details.r ol.d').forEach((ol) => tpOne(ol, t));
}
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches && e.target.matches('details.r, details.pre')) trainPos();
  },
  true,
);
setInterval(trainPos, TP_STEP);
