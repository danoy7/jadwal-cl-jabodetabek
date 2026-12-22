// ===== Per Stasiun: papan keberangkatan langsung dan jadwal seharian =====
const PS = $('ps');
let PM = 'B'; // B = papan, L = seharian
let PG = ''; // kelompok lintas|arah yang dipilih di tampilan seharian

PS.onclick = () => openPicker('Pilih Stasiun', PS.dataset.c, null, (c) => showStation(c));
function showStation(c) {
  setStp(PS, c);
  LS.set('st', c);
  PG = '';
  PX = false;
  $('pbd')._sig = null;
  stInfo();
  ppr();
}

function stInfo() {
  const c = PS.dataset.c;
  const ls = stl(c);
  $('shi').innerHTML =
    `<span><small>Lin</small><span class="sb tx">${ls.map((k) => `<span class="xc">${ico(k, 'xs')}Lin ${esc(LINES[k].short)}</span>`).join('')}</span></span>` +
    (TRN[c]
      ? `<span><small>Terhubung</small><span class="sb tx">${modeChips(c)}</span></span>`
      : '') +
    `<span class="kd"><small>Kode Stasiun</small><b>${esc(scode(c))}</b></span>`;
}

function ppr() {
  if ($('vs').hidden) return;
  if (PM == 'B') brd();
  else daylist();
}

// Tujuan KA beserta lanjutannya: "Kampung Bandan → Bekasi" bila KA berganti nomor dan lanjut.
const dstHtml = (dst, thr) =>
  `<b>${esc(dst)}</b>${thr ? `<i class="thx"> → ${esc(thr.dst)}</i>` : ''}`;
const thrNote = (thr, dst) =>
  thr ? `<span class="kb ol">Tetap di kereta · jadi KA ${esc(thr.no)} di ${esc(dst)}</span>` : '';

// Papan keberangkatan: beberapa KA berikutnya per lin dan arah, diperbarui tiap detik.
function brd() {
  const bx = $('pbd');
  if ($('vs').hidden || PM != 'B') return;
  const o = PS.dataset.c;
  const nf0 = nowF();
  const n0 = nowMin();
  const n = opMin(n0);
  const nf = n + (nf0 - n0);
  const clk = fm(n0) + '.' + String(Math.floor(nf0 * 60) % 60).padStart(2, '0');
  const G = boardRows(o, n, nf, TK);
  const sig = DAY + JSON.stringify(G.map((g) => g.rows.map((r) => [r.no, r.st])));
  if (bx._sig !== sig) {
    bx._sig = sig;
    const tiles = (k) =>
      [...k].map((ch) => (ch == '.' ? '<i class="tc">.</i>' : `<i class="tl">${ch}</i>`)).join('');
    bx.innerHTML = G.length
      ? `<div class="pclk">Sekarang pukul <b class="fbc"></b></div>` +
        G.map(
          (g) =>
            `<div class="fb" style="--lc:${lc(g.line)}"><div class="fbh"><b>${ico(g.line, 'sm')}Lin ${esc(LINES[g.line].short)} · ke ${esc(g.lab)}</b></div><div class="fbg"><span>Jam</span><span>Tujuan · Jam Tiba</span><span>Status</span></div>${
              g.rows.length
                ? g.rows
                    .map((r) => {
                      const chips =
                        thrNote(r.thr, r.dst) +
                        (r.la ? '<span class="kb lo">KA Terakhir</span>' : '') +
                        (r.ls.length
                          ? `<span class="lsw">Tidak berhenti di ${esc(r.ls.join(', '))}</span>`
                          : '');
                      return `<div class="fbr"><div class="fr1"><span class="ti">${tiles(r.k)}</span><span class="dn">${dstHtml(r.dst, r.thr)}<small>KA ${esc(r.no)} · tiba ${r.ar}</small>${chips ? `<span class="tbt">${chips}</span>` : ''}</span><span class="stt ${r.st[0]}">${r.st[1]}</span></div></div>`;
                    })
                    .join('')
                : `<div class="fbs">Tidak ada KA lagi hari ini. KA pertama <b>${fm(g.first)}</b>.</div>`
            }</div>`,
        ).join('')
      : `<div class="n">Tidak ada KA yang berangkat dari ${esc(N[o])}.</div>`;
  }
  bx.querySelectorAll('.fbc').forEach((e) => (e.textContent = clk));
}

// Jadwal seharian satu kelompok (lin + arah). Dibuka dari KA berikutnya; KA yang sudah lewat
// bisa ditampilkan, dan ada lompatan per jam.
let PX = false; // tampilkan KA yang sudah lewat
function daylist() {
  const o = PS.dataset.c;
  const G = groups(o, TK);
  if (!G.length) {
    $('pg').innerHTML = '';
    $('pn').textContent = 'Tidak ada KA yang berangkat dari ' + N[o] + '.';
    $('pp').innerHTML = '';
    return;
  }
  if (!G.some((g) => g.line + '|' + g.dir == PG)) PG = G[0].line + '|' + G[0].dir;
  // Pilihan arah dikelompokkan per lin.
  const byLine = [];
  G.forEach((g) => {
    let r = byLine.find((x) => x.line == g.line);
    if (!r) byLine.push((r = { line: g.line, gs: [] }));
    r.gs.push(g);
  });
  $('pg').innerHTML = byLine
    .map(
      (r) =>
        `<div class="pgl"><span class="pgn">${ico(r.line, 'xs')}Lin ${esc(LINES[r.line].short)}</span><div class="seg sm">${r.gs
          .map(
            (g) =>
              `<button class="${g.line + '|' + g.dir == PG ? 'on' : ''}" type="button" data-g="${esc(g.line + '|' + g.dir)}">ke ${esc(g.lab)}</button>`,
          )
          .join('')}</div></div>`,
    )
    .join('');
  const g = G.find((x) => x.line + '|' + x.dir == PG);
  const n = opMin(nowMin());
  const nx = g.list.find((x) => x.m >= n);
  const nPast = nx ? g.list.indexOf(nx) : g.list.length;
  const hide = !PX && nx && nPast > 0;
  $('pn').innerHTML =
    `${g.list.length} KA dari ${esc(N[o])}, Lin ${esc(LINES[g.line].short)} ke ${esc(g.lab)}${DAY == 'L' ? ' (Sabtu, Minggu, dan libur)' : ' (hari kerja)'}.` +
    (nx ? '' : ' <b>Tidak ada KA lagi hari ini.</b>');
  const hours = [...new Set(g.list.map((x) => fm(x.m).slice(0, 2)))];
  const rows = g.list
    .map((x, k) => {
      const past = x.m < n,
        isn = x === nx;
      if (hide && past) return '';
      const odd = x.e != g.main;
      const chips =
        (isn
          ? `<span class="kb fast">Berikutnya · ${x.m - n ? 'dalam ' + dm(x.m - n) : 'sekarang'}</span>`
          : '') +
        (k == 0 ? '<span class="kb">KA Pertama</span>' : '') +
        (k == g.list.length - 1 ? '<span class="kb lo">KA Terakhir</span>' : '') +
        thrNote(x.thr, N[x.e]) +
        (x.t.wd ? '<span class="kb wd">Hanya Hari Kerja</span>' : '') +
        (x.ls.length ? `<span class="lsw">Tidak berhenti di ${esc(x.ls.join(', '))}</span>` : '');
      const h = fm(x.m).slice(0, 2);
      const first = k == 0 || fm(g.list[k - 1].m).slice(0, 2) != h;
      return `<div class="${past ? 'gone' : ''}${isn ? ' nxt' : ''}${k == 0 ? ' fst' : ''}${k == g.list.length - 1 ? ' lst' : ''}${odd ? ' odd' : ''}"${first ? ` data-h="${h}"` : ''}><b>${fm(x.m)}</b><span class="dn">${dstHtml(N[x.e], x.thr)} <small>KA ${esc(x.t.no)}</small>${chips ? `<span class="tbt">${chips}</span>` : ''}</span><span>${fm(x.ar)}</span></div>`;
    })
    .join('');
  $('pp').innerHTML =
    `<div class="hj" role="group" aria-label="Lompat ke jam">${hours.map((h) => `<button type="button" data-j="${h}">${h}</button>`).join('')}</div>` +
    (hide
      ? `<button type="button" class="pxb" id="pxb">Tampilkan ${nPast} KA yang Sudah Lewat</button>`
      : '') +
    `<div class="tb"><div><span>Jam</span><span>Tujuan</span><span>Tiba di Tujuan</span></div>${rows}</div>`;
}
$('pp').addEventListener('click', (e) => {
  if (e.target.closest('#pxb')) {
    PX = true;
    daylist();
    return;
  }
  const j = e.target.closest('.hj button');
  if (!j) return;
  let r = $('pp').querySelector(`.tb > div[data-h="${j.dataset.j}"]`);
  if (!r) {
    PX = true;
    daylist();
    r = $('pp').querySelector(`.tb > div[data-h="${j.dataset.j}"]`);
  }
  if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('pg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  PG = b.dataset.g;
  PX = false;
  daylist();
});
document.querySelectorAll('#pm button').forEach(
  (b) =>
    (b.onclick = () => {
      PM = b.dataset.pm;
      document.querySelectorAll('#pm button').forEach((y) => y.classList.toggle('on', y == b));
      $('pbd').hidden = PM != 'B';
      $('pls').hidden = PM != 'L';
      $('pbd')._sig = null;
      ppr();
    }),
);
setInterval(brd, 1000);
setInterval(() => {
  if (!$('vs').hidden && PM == 'L') daylist();
}, 30000);
