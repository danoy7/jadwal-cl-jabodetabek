// ===== Cari Jadwal: KA langsung atau rute dengan pindah KA =====
const A = $('a'),
  B = $('b'),
  t1 = $('t1'),
  t2 = $('t2'),
  t3 = $('t3');
let LZ = null; // ada pencarian aktif (dipakai untuk mencari ulang saat pilihan berubah)
let GV = ''; // filter rute: '' semua, '1' langsung, '2' pindah KA
const ca = () => A.dataset.c;
const cb = () => B.dataset.c;

function setRoute(a, b) {
  setStp(A, a);
  setStp(B, b);
}
A.onclick = () =>
  openPicker('Stasiun Asal', ca(), null, (c) => {
    if (c == cb()) setStp(B, ca());
    setStp(A, c);
    if (LZ) go();
  });
B.onclick = () =>
  openPicker('Stasiun Tujuan', cb(), null, (c) => {
    if (c == ca()) setStp(A, cb());
    setStp(B, c);
    if (LZ) go();
  });
$('sw').onclick = () => {
  setRoute(cb(), ca());
  if (LZ) go();
};
document.querySelectorAll('#g button').forEach(
  (b) =>
    (b.onclick = () => {
      GV = b.dataset.v;
      document.querySelectorAll('#g button').forEach((x) => x.classList.toggle('on', x == b));
      if (LZ) go();
    }),
);

// Rentang jam dalam menit hari operasi. Jam 00.00-02.59 dianggap lanjutan malam sebelumnya.
function windowMin() {
  let lo = mn((t1.value || '00:00').replace(':', ''));
  let hi = mn((t2.value || '23:59').replace(':', ''));
  if (lo < DAY_CUT) lo += 1440;
  if (hi < DAY_CUT || hi < lo) hi += 1440;
  return [lo, hi];
}
// Rentang pencarian paling lama 1 jam agar daftar ringkas dan mudah dibaca.
const SPAN = 60;
const plus2 = () => {
  const q = (t1.value || '').split(':').map(Number);
  if (q.length < 2 || isNaN(q[0]) || isNaN(q[1])) return;
  t2.value = fmIn(q[0] * 60 + q[1] + SPAN);
};
t1.addEventListener('input', plus2);
t1.addEventListener('change', plus2);
const arUi = () => $('tm').classList.toggle('ar', !!t3.value);
t3.addEventListener('input', arUi);
t3.addEventListener('change', arUi);
$('now').onclick = () => {
  const m = nowMin();
  t1.value = fmIn(m);
  t2.value = fmIn(m + SPAN);
  t3.value = '';
  arUi();
  go();
};
$('t3x').onclick = () => {
  t3.value = '';
  arUi();
  $('ard').open = false;
};
// Tombol Lihat jadwal: cari, lalu gulir ke hasil bila hasilnya di bawah layar.
$('go').onclick = () => {
  go();
  const s = $('s').getBoundingClientRect();
  if (s.top > window.innerHeight * 0.6)
    $('s').scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
};

// Ikon kecil (garis) yang dipakai di kartu.
const IC = {
  more: '<svg class="si" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  info: '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  clock:
    '<svg class="si" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  card: '<svg class="si" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  train:
    '<svg class="si" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 20l1.5-4M15 20l-1.5-4"/></svg>',
  flag: '<svg class="si" viewBox="0 0 24 24"><path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/></svg>',
  swap: '<svg class="si" viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
};
const durTxt = (x, y) => dm(y - x);
const badge = (r) => (r.badge ? `<span class="kb ${r.badge[0]}">${esc(r.badge[1])}</span>` : '');
const times = (x, y) =>
  `<div class="tr"><div class="tt"><small>Berangkat</small><b>${fm(x)}</b></div><div class="tw"><small>${durTxt(x, y)}</small><span>→</span></div><div class="tt"><small>Tiba</small><b>${fm(y)}</b></div></div>`;
const cd = (x) => `<div class="cdn cd" data-x="${x}"></div>`;

// Posisi KA saat ini menurut jadwal: indeks perhentian terakhir yang dilewati dan pecahan
// jarak ke perhentian berikutnya (untuk penanda kuning di daftar stasiun).
function trainAt(t) {
  const n = opMin(nowMin());
  const s = t.st;
  const timed = s.map((z, k) => [k, z[1]]).filter((x) => x[1] != null);
  if (n < timed[0][1] || n >= timed[timed.length - 1][1]) return null;
  for (let q = 0; q < timed.length - 1; q++) {
    const [k0, m0] = timed[q];
    const [k1, m1] = timed[q + 1];
    if (n >= m0 && n < m1) {
      const f = (n - m0) / (m1 - m0);
      const pos = k0 + (k1 - k0) * f; // posisi di indeks daftar (stasiun Ls ikut dihitung)
      const k = Math.floor(pos);
      return { k, f: pos - k };
    }
  }
  return null;
}

// Daftar perhentian indeks from..to; i = naik, j = turun.
function stopList(t, from, to, i, j) {
  const s = t.st;
  let h = '';
  // Lipat stasiun di antara naik dan turun (serta setelah turun) bila ada 2 atau lebih,
  // agar kartu tidak terlalu panjang. Hanya untuk daftar yang memuat stasiun naik.
  const ns = to >= j && from <= i ? nStops(t, i, j) : 0;
  const fold = ns >= 2 ? ns : 0;
  for (let n = from; n <= to; n++) {
    const z = s[n];
    if (t.legs && n == t.cut - 1 && n != i && n != j) continue; // stasiun sambungan cukup sekali
    const ls = z[1] == null;
    const inn = n >= i && n <= j;
    const jn = t.legs && n == t.cut;
    const cls = [
      inn ? 'in' : n < i ? 'pre' : 'post',
      n == i ? 'e o' : '',
      n == j ? 'e x' : '',
      ls ? 'ls' : '',
    ].join(' ');
    const lineHere = t.legs ? t.legs[n < t.cut ? 0 : 1].line : t.line;
    const em =
      n == i
        ? '<em class="naik">Naik</em>'
        : n == j
          ? '<em class="turun">Turun</em>'
          : ls
            ? '<em class="lsp">Tidak Berhenti</em>'
            : jn && inn
              ? `<em class="sw2">Lanjut KA ${esc(t.legs[1].no)}</em>`
              : inn && n > i
                ? `<em class="el">+${z[1] - s[i][1]} menit</em>`
                : '';
    const ic = !ls ? xferChips(z[0], lineHere) : '';
    const sub =
      jn && inn
        ? `<small class="sb">Tetap di kereta · berganti nomor menjadi KA ${esc(t.legs[1].no)}</small>`
        : '';
    h += `<li class="${cls}" data-m="${ls ? '' : z[1]}"><b>${ls ? '–' : fm(z[1])}</b><span>${esc(N[z[0]])}${ic ? `<span class="sb tx">${ic}</span>` : ''}${sub}</span>${em}</li>`;
    // Setelah stasiun naik: tombol untuk membuka stasiun singgah yang dilipat.
    if (n == i && fold)
      h += `<li class="in more" data-m=""><button type="button">${IC.more}Lihat ${fold} Stasiun Singgah</button></li>`;
  }
  // data-p: jam di stasiun sebelum daftar ini, agar KA yang sedang menuju stasiun pertama tetap tampil.
  let p = '';
  for (let q = from - 1; q >= 0 && p === ''; q--) if (s[q][1] != null) p = s[q][1];
  return `<ol class="d${fold ? ' fold' : ''}" style="--lc:${lc(t.line)}" data-p="${p}">${h}</ol>`;
}

const lsWarn = (t, i, j) => {
  const l = t.st
    .slice(i, j + 1)
    .filter((z) => z[1] == null && STL[z[0]])
    .map((z) => N[z[0]]);
  return l.length ? `<span class="lsw">Tidak berhenti di ${esc(l.join(', '))}</span>` : '';
};
const nStops = (t, i, j) =>
  t.st.slice(i + 1, j).filter((s, n) => s[1] != null && !(t.legs && n + i + 1 == t.cut - 1)).length;
const lineTag = (k) =>
  `<span class="vi" style="--c:${lc(k)}">${ico(k, 'xs')}Lin ${esc(LINES[k].short)}</span>`;

// Rute satu KA (atau KA lanjutan tanpa pindah kereta) beserta daftar stasiunnya.
function legBody(t, i, j, withPre) {
  const at = trainAt(t);
  const head = N[t.st[t.cut ? t.cut - 1 : t.st.length - 1][0]];
  let h = `<div class="pk2">${IC.train}<span>Di peron, cari kereta bertuliskan tujuan <b>${esc(head)}</b>${t.legs ? `, lalu tetap di kereta sampai ${esc(trainDst(t))}` : ''}.</span></div>`;
  h += `<div class="dh"><span><b>${esc(N[t.st[i][0]])} → ${esc(N[t.st[j][0]])}</b></span><span>${nStops(t, i, j)} stasiun singgah · ${durTxt(t.st[i][1], t.st[j][1])}</span></div>`;
  if (withPre && i > 0) {
    const coming = at && at.k < i;
    // Judul netral; selama KA belum melewati stasiun naik, ui/trainpos.js menggantinya dengan status KA.
    const from = N[t.st.find((z) => z[1] != null)[0]];
    h += `<details class="pre"${coming ? ' open' : ''}><summary><span class="pt">Stasiun sebelum ${esc(N[t.st[i][0]])}<small> · dari ${esc(from)}</small></span></summary>${stopList(t, 0, i - 1, i, j)}</details>`;
  }
  h += stopList(t, i, withPre ? t.st.length - 1 : j, i, j);
  return h;
}

function directCard(z) {
  const t = z.t;
  const lines = legLines(t);
  const cls =
    z.badge && z.badge[0] == 'lo' ? ' last' : z.badge && z.badge[1] == 'KA Pertama' ? ' first' : '';
  return `<details class="r${cls}" style="--lc:${lc(t.line)}" data-no="${esc(t.no)}"><summary><div class="rc"><div class="rl">${badge(z)}${times(z.x, z.y)}${cd(z.x)}</div>
<div class="rr"><span class="kn">${IC.train}${esc(t.legs ? t.legs.map((x) => x.no).join(' → ') : t.no)}</span><span class="vis">${lines.map(lineTag).join('')}</span><span class="ds">${IC.flag}${esc(trainDst(t))}</span></div></div>${lsWarn(t, z.i, z.j)}</summary>
${tags(t)}${legBody(t, z.i, z.j, true)}</details>`;
}

function journeyCard(j, b) {
  const w = waits(j);
  let body = '';
  j.legs.forEach((l, n) => {
    if (n)
      body += `<div class="tz xf">${IC.swap}<span>Pindah KA di <b>${esc(N[l.t.st[l.i][0]])}</b> · tunggu ${w[n - 1]} menit</span></div>`;
    body += `<div class="leg"><div class="lgh">${ico(l.t.line, 'sm')}<b>KA ${esc(l.t.no)}</b><span>${esc(LINES[l.t.line].name)} · tujuan ${esc(trainDst(l.t))}</span></div>${tags(l.t)}${lsWarn(l.t, l.i, l.j)}${legBody(l.t, l.i, l.j, false)}</div>`;
  });
  // KA yang tidak menguntungkan tetap ditampilkan, dengan alasan yang jelas.
  const dom = j.dom
    ? `<div class="hidn">${IC.info}<span>${
        j.dom.arr == j.arr
          ? `Tiba sama dengan keberangkatan ${fm(j.dom.dep)}, tapi menunggu lebih lama saat pindah KA. Lebih baik berangkat ${fm(j.dom.dep)}.`
          : `Keberangkatan ${fm(j.dom.dep)} tiba lebih cepat (${fm(j.dom.arr)}). Lebih baik berangkat ${fm(j.dom.dep)}.`
      }</span></div>`
    : '';
  const cs = j.legs.map((l) => lc(l.t.line));
  const rgh = `linear-gradient(90deg,${cs.map((c, n) => `${c} ${(n * 100) / cs.length}% ${((n + 1) * 100) / cs.length}%`).join(',')})`;
  return `<details class="r j${j.dom ? ' hid' : ''}" style="--lc:${lc(j.legs[0].t.line)};--lce:${cs[cs.length - 1]};--rgh:${rgh}"><summary>${dom}<div class="rc"><div class="rl">${badge(j)}${times(j.dep, j.arr)}${cd(j.dep)}</div>
<div class="rr"><span class="kn">${IC.swap}${j.legs.length - 1} kali pindah KA</span><span class="ds">${IC.flag}${esc(N[b])}</span></div></div>
<div class="ci"><span class="vis">${j.legs.map((l) => ico(l.t.line, 'sm')).join('<i class="ar">›</i>')}</span>Pindah di ${esc(
    j.legs
      .slice(1)
      .map((l) => N[l.t.st[l.i][0]])
      .join(', '),
  )} · total tunggu ${w.reduce((s, x) => s + x, 0)} menit</div></summary>${body}<div class="tz end">${IC.flag}<span>Tiba di <b>${esc(N[b])}</b> pukul ${fm(j.arr)}</span></div></details>`;
}

// Label "Tersingkat" (waktu tempuh paling singkat) bila durasi berbeda-beda.
function markFastest(R, dep, arr) {
  if (R.length < 2) return;
  const d = R.map((r) => arr(r) - dep(r));
  const md = Math.min(...d);
  if (d.some((x) => x > md) && d.filter((x) => x == md).length <= 2)
    R.forEach((r, n) => d[n] == md && !r.badge && (r.badge = ['fast', 'Tersingkat']));
}

// Ringkasan rute: perkiraan tarif.
function showSummary(a, b) {
  $('sum').innerHTML =
    `<div class="nxl">${IC.card}<span>Perkiraan tarif <b>${rp(fare(dist(a, b)))}</b> · ${esc(N[a])} → ${esc(N[b])}<small class="nxs">Penyandang disabilitas dengan kartu terdaftar: Rp2.000.</small></span></div>`;
}

function go() {
  const a = ca(),
    b = cb(),
    S = $('s'),
    o = $('o');
  S.className = 'n';
  $('w').textContent = '';
  $('sum').innerHTML = '';
  if (a == b) {
    S.textContent = 'Pilih stasiun asal dan tujuan yang berbeda.';
    o.innerHTML = '';
    return;
  }
  const AR = !!t3.value;
  const T3 = AR ? opMin(mn(t3.value.replace(':', ''))) : 0;
  let [lo, hi] = windowMin();
  let clip = false;
  if (!AR && hi - lo > SPAN) {
    hi = lo + SPAN;
    t2.value = fmIn(hi);
    clip = true;
  }
  LZ = true;
  try {
    history.replaceState(null, '', '#r=' + a + '-' + b);
  } catch (e) {
    /* bingkai tertentu menolak perubahan alamat; pencarian tetap jalan */
  }
  LS.set('last', { a, b });
  const all = direct(a, b, TK, TCK);
  const gb = document.querySelector('#g [data-v="1"]');
  gb.disabled = !all.length;
  gb.title = all.length ? '' : 'Tidak ada KA langsung untuk rute ini';
  let R = [];
  if (GV != '2') {
    if (AR) R = all.filter((z) => z.y <= T3 && z.y >= T3 - SPAN).sort((p, q) => q.y - p.y);
    else R = all.filter((z) => z.x >= lo && z.x <= hi);
  }
  let J = [];
  if (GV == '2' || (GV == '' && !R.length)) {
    J = AR
      ? journeys(NET, a, b, T3 - 240, T3)
          .filter((x) => x.arr <= T3)
          .slice(-5)
          .reverse()
      : journeys(NET, a, b, lo, hi, { keepDominated: true }).slice(0, 10);
    if (GV == '2') J = J.filter((x) => x.legs.length > 1);
  }
  showSummary(a, b);

  if (R.length) {
    if (AR) R[0].badge = ['am', 'Paling dekat dengan pukul ' + fm(T3)];
    markFastest(
      R,
      (r) => r.x,
      (r) => r.y,
    );
    const f = all[0],
      l = all[all.length - 1];
    R.forEach((r) => {
      if (r.badge) return;
      if (r === f) r.badge = ['', 'KA Pertama'];
      if (r === l) r.badge = ['lo', 'KA Terakhir'];
    });
    S.textContent = AR
      ? `${R.length} jadwal tiba sebelum pukul ${fm(T3)} · diurutkan dari yang paling dekat dengan jam itu`
      : `${R.length} jadwal ditemukan · ketuk kartu untuk melihat rincian`;
    o.innerHTML = R.map(directCard).join('');
    lsNote(a, b, lo, hi, AR);
  } else if (J.length) {
    if (AR) J[0].badge = ['am', 'Paling dekat dengan pukul ' + fm(T3)];
    markFastest(
      J.filter((x) => !x.dom),
      (x) => x.dep,
      (x) => x.arr,
    );
    S.textContent =
      GV == '2'
        ? `${J.length} rute dengan pindah KA · ketuk kartu untuk melihat rincian`
        : all.length
          ? 'Tidak ada KA langsung pada jam ini. Pilihan rute dengan pindah KA:'
          : 'Tidak ada KA langsung untuk rute ini. Pilihan rute dengan pindah KA:';
    o.innerHTML = J.map((x) =>
      x.legs.length == 1
        ? directCard({
            t: x.legs[0].t,
            i: x.legs[0].i,
            j: x.legs[0].j,
            x: x.dep,
            y: x.arr,
            badge: x.badge,
          })
        : journeyCard(x, b),
    ).join('');
  } else {
    const nx = AR ? null : GV == '1' ? null : journeys(NET, a, b, hi, hi + 360)[0];
    S.textContent =
      GV == '1' && !all.length
        ? 'Tidak ada KA langsung untuk rute ini. Pilih "Semua Rute" atau "Pindah KA".'
        : GV == '2' && all.length
          ? 'Tidak ada rute dengan pindah KA pada jam ini. Rute ini bisa ditempuh dengan KA langsung; pilih "Semua Rute".'
          : AR
            ? 'Tidak ada perjalanan yang tiba sebelum pukul ' + fm(T3) + '.'
            : 'Tidak ada jadwal pada rentang jam ini.' +
              (nx
                ? ` Perjalanan berikutnya berangkat ${fm(nx.dep)} (tiba ${fm(nx.arr)}).`
                : edges(a, b, all));
    S.className = 'n err';
    o.innerHTML = '';
  }
  if (clip) S.textContent += ` (Rentang jam paling lama 1 jam, jadi dicari sampai ${fm(hi)}.)`;
  tick();
}

// Bila tidak ada perjalanan lagi: sebutkan KA terakhir dan KA pertama (hari operasi ini).
function edges(a, b, all) {
  const js = all.length ? null : journeys(NET, a, b, 0, 1620);
  const first = all.length ? all[0].x : js && js.length ? js[0].dep : null;
  const last = all.length ? all[all.length - 1].x : js && js.length ? js[js.length - 1].dep : null;
  if (first == null) return '';
  return ` Perjalanan pertama berangkat ${fm(first)}, terakhir ${fm(last)} (${DAY == 'L' ? 'Sabtu, Minggu, dan libur' : 'hari kerja'}).`;
}

// Peringatan KA yang melintas tanpa berhenti di stasiun asal/tujuan.
function lsNote(a, b, lo, hi, AR) {
  if (AR) return;
  const ls = new Set();
  let n = 0;
  TK.forEach((t) => {
    const i = t.st.findIndex((z) => z[0] == a);
    const j = t.st.findIndex((z, k) => k > i && z[0] == b);
    if (i < 0 || j < 0) return;
    const p = t.st[i],
      q = t.st[j];
    if (p[1] != null && q[1] != null) return;
    const m = p[1] != null ? p[1] : q[1];
    if (m != null && m >= lo && m <= hi + 60) {
      n++;
      if (p[1] == null) ls.add(N[a]);
      if (q[1] == null) ls.add(N[b]);
    }
  });
  if (n)
    $('w').textContent =
      `${n} KA melintas tanpa berhenti di ${[...ls].join(' / ')} dan tidak ditampilkan.`;
}

// ===== Hitung mundur =====
function tick() {
  const n = opMin(nowMin());
  document.querySelectorAll('#o .cd').forEach((e) => {
    const w = +e.dataset.x - n,
      r = e.closest('details');
    let t = '';
    if (w > 0 && w <= 180) t = 'Berangkat dalam ' + dm(w);
    else if (w == 0) t = 'Berangkat sekarang';
    else if (w < 0 && w >= -60) t = 'Sudah berangkat';
    e.innerHTML = t ? IC.clock + '<span>' + t + '</span>' : '';
    e.classList.toggle('on', !!t && w >= 0);
    if (r) r.classList.toggle('gone', w < 0 && w >= -60);
  });
}
setInterval(tick, 20000);

// Buka stasiun singgah yang dilipat.
$('o').addEventListener('click', (e) => {
  const m = e.target.closest('li.more button');
  if (!m) return;
  unfold(m.closest('ol'));
});
