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
function unfold(ol) {
  if (!ol || !ol.classList.contains('fold')) return;
  ol.classList.remove('fold');
  const m = ol.querySelector(':scope > li.more');
  if (m) m.remove();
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

// Pesan status KA. Untuk daftar "sebelum stasiun naik" (details.pre) status ditulis di judulnya
// oleh tpTitle, jadi di sini tidak dibuat pesan. Untuk daftar lain: di bawah daftar.
function tpNote(ol, html) {
  if (ol.parentElement.matches('details.pre')) return;
  let st = ol.nextElementSibling;
  if (!st || !st.classList.contains('trs')) {
    st = document.createElement('p');
    st.className = 'trs';
    ol.after(st);
  }
  st.innerHTML = html;
}

function tpOne(ol, t) {
  if (ol.closest('details:not([open])')) return tpClear(ol); // kartu atau rincian tertutup
  const L = [...ol.querySelectorAll(':scope > li')].filter((l) => l.dataset.m !== '');
  if (!L.length) return tpClear(ol);
  const M = L.map((l) => +l.dataset.m);
  // Tandai stasiun yang sudah dilewati KA, hanya selama KA itu sedang berjalan hari ini. Untuk
  // perjalanan yang sudah selesai atau jadwal hari lain, semua stasiun tampil normal.
  const main = ol.parentElement.matches('details.pre') ? ol.parentElement.nextElementSibling : ol;
  const ends = main
    ? [...main.querySelectorAll(':scope > li')]
        .filter((l) => l.dataset.m !== '')
        .map((l) => +l.dataset.m)
    : M;
  const running = t < Math.max(...ends, ...M);
  let passed = false;
  for (const li of ol.querySelectorAll(':scope > li')) {
    if (li.dataset.m !== '') passed = running && +li.dataset.m < t;
    li.classList.toggle('lw', passed);
  }
  // KA belum berangkat dari stasiun awalnya: tanpa penanda, cukup keterangan.
  if (ol.dataset.p === '' && t < M[0]) {
    tpClear(ol);
    tpNote(
      ol,
      `KA belum berangkat dari ${esc(tpName(L[0]))} <small>· berangkat ${fm(M[0])}, dalam ${dm(Math.ceil(M[0] - t))}</small>`,
    );
    return;
  }
  const c = (l) => l.offsetTop + l.offsetHeight / 2;
  // Titik maya di atas daftar = stasiun sebelumnya (KA sedang menuju stasiun pertama daftar ini).
  // Bila rincian "Menuju …" di atasnya terbuka, titik itu = stasiun terakhirnya agar jejak menyambung.
  const P = ol.dataset.p !== '' ? +ol.dataset.p : null;
  // Penanda posisi butuh semua stasiun terlihat: buka lipatan selama KA berjalan di daftar ini.
  if (t >= (P != null ? Math.min(P, M[0]) : M[0]) && t < M[M.length - 1]) unfold(ol);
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

  if (pre && pre.matches('details.pre') && t < M[0]) return; // judul rincian sudah memuat status
  tpNote(
    ol,
    (l0 && t - m0 < 1 ? `▼ Berangkat dari ${esc(tpName(l0))}` : `▼ Menuju ${esc(tpName(l1))}`) +
      ' <small>· perkiraan menurut jadwal</small>',
  );
}

// Judul rincian "sebelum stasiun naik" = status KA saat ini menurut jadwal:
// belum berangkat / ▼ Berangkat dari X / ▼ Menuju X. Setelah KA melewati stasiun naik, kembali ke
// judul netral "Stasiun sebelum …". Tetap diperbarui walau rinciannya tertutup.
function tpTitle(pre, t) {
  const pt = pre.querySelector(':scope > summary > .pt');
  const ol = pre.querySelector(':scope > ol.d');
  const main = pre.nextElementSibling;
  if (!pt || !ol || !main) return;
  const L = [...ol.querySelectorAll(':scope > li')].filter((l) => l.dataset.m !== '');
  const board = main.querySelector(':scope > li[data-m]:not([data-m=""])');
  if (!L.length || !board) return;
  const pts = L.concat(board).map((l) => [+l.dataset.m, l]);
  if (!pt.dataset.base) pt.dataset.base = pt.innerHTML;
  const est = ' <small>· perkiraan menurut jadwal</small>';
  let html;
  if (t < pts[0][0]) {
    html = `KA belum berangkat dari ${esc(tpName(L[0]))} <small>· berangkat ${fm(pts[0][0])}, dalam ${dm(Math.ceil(pts[0][0] - t))}</small>`;
  } else if (t >= pts[pts.length - 1][0]) {
    html = pt.dataset.base;
  } else {
    let k = 0;
    while (k < pts.length - 2 && t >= pts[k + 1][0]) k++;
    html =
      (t - pts[k][0] < 1
        ? `<i class="tmk" aria-hidden="true">▼</i> Berangkat dari ${esc(tpName(pts[k][1]))}`
        : `<i class="tmk" aria-hidden="true">▼</i> Menuju ${esc(tpName(pts[k + 1][1]))}`) + est;
  }
  if (pt.innerHTML != html) pt.innerHTML = html;
}

function trainPos() {
  const t = tpNow();
  // Posisi KA hanya bermakna untuk jadwal hari ini. Bila jenis hari dipilih manual dan berbeda
  // dengan hari ini (merencanakan hari lain), tidak ada penanda, keterangan, atau stasiun pudar.
  if (DAY !== dayType()) {
    document.querySelectorAll('#o details.r ol.d').forEach((ol) => {
      tpClear(ol);
      ol.querySelectorAll(':scope > li.lw').forEach((li) => li.classList.remove('lw'));
    });
    document.querySelectorAll('#o details.pre .pt[data-base]').forEach((pt) => {
      pt.innerHTML = pt.dataset.base;
    });
    return;
  }
  document.querySelectorAll('#o details.r ol.d').forEach((ol) => tpOne(ol, t));
  document.querySelectorAll('#o details.r[open] details.pre').forEach((p) => tpTitle(p, t));
}
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches && e.target.matches('details.r, details.pre')) trainPos();
  },
  true,
);
setInterval(trainPos, TP_STEP);
