// ===== Per Stasiun: papan keberangkatan langsung dan jadwal seharian =====
const PS = $('ps');
let PM = 'B'; // B = papan, L = seharian
let PG = ''; // kelompok lintas|arah yang dipilih di tampilan seharian

PS.onclick = () => openPicker('Pilih Stasiun', PS.dataset.c, null, (c) => showStation(c));
function showStation(c) {
  setStp(PS, c);
  LS.set('st', c);
  PG = '';
  $('pbd')._sig = null;
  stInfo();
  ppr();
}

function stInfo() {
  const c = PS.dataset.c;
  const ls = STL[c];
  $('shi').innerHTML =
    `<span><small>Kode stasiun</small><b>${esc(scode(c))}</b></span>` +
    `<span><small>Lintas</small><b>${ls.map((k) => esc(LINES[k].short)).join(', ')}</b></span>` +
    (TRN[c] ? `<span><small>Terhubung</small><span class="sb tx">${modes(c)}</span></span>` : '');
}

function ppr() {
  if ($('vs').hidden) return;
  if (PM == 'B') brd();
  else daylist();
}

// Papan keberangkatan: beberapa KA berikutnya per lintas dan arah, diperbarui tiap detik.
function brd() {
  const bx = $('pbd');
  if ($('vs').hidden || PM != 'B') return;
  const o = PS.dataset.c;
  const nf0 = nowF();
  const n0 = nowMin();
  const n = opMin(n0);
  const nf = n + (nf0 - n0);
  const clk = fm(n0) + ':' + String(Math.floor(nf0 * 60) % 60).padStart(2, '0');
  const G = boardRows(o, n, nf, TK);
  const sig = DAY + JSON.stringify(G.map((g) => g.rows.map((r) => [r.no, r.st])));
  if (bx._sig !== sig) {
    bx._sig = sig;
    const tiles = (k) =>
      [...k].map((ch) => (ch == ':' ? '<i class="tc">:</i>' : `<i class="tl">${ch}</i>`)).join('');
    bx.innerHTML = G.length
      ? G.map(
          (g) =>
            `<div class="fb" style="--lc:${lc(g.line)}"><div class="fbh"><b>${ico(g.line, 'sm')}${esc(LINES[g.line].short.toUpperCase())} · ARAH ${esc(g.dir.toUpperCase())}</b><span class="fbc"></span></div><div class="fbg"><span>JAM</span><span>TUJUAN</span><span>STATUS</span></div>${
              g.rows.length
                ? g.rows
                    .map(
                      (r) =>
                        `<div class="fbr"><div class="fr1"><span class="ti">${tiles(r.k)}</span><span class="dn"><b>${esc(r.dst)}</b><small>KA ${esc(r.no)} · tiba ${r.ar}</small></span><span class="stt ${r.st[0]}">${r.st[1]}</span></div>${
                          r.thr || r.f || r.la || r.ls.length
                            ? `<div class="fi">${r.thr ? `<span class="kb ol">Lanjut KA ${esc(r.thr.no)} ke ${esc(r.thr.dst)}</span>` : ''}${r.f && !r.thr ? '<span class="kb ol">Full Racket</span>' : ''}${r.la ? '<span class="kb lo">KA terakhir</span>' : ''}${r.ls.length ? `<span class="lsw">Tidak berhenti di ${esc(r.ls.join(', '))}</span>` : ''}</div>`
                            : ''
                        }</div>`,
                    )
                    .join('')
                : `<div class="fbs">Tidak ada KA lagi hari ini. KA pertama <b>${fm(g.first)}</b>.</div>`
            }</div>`,
        ).join('')
      : `<div class="n">Tidak ada KA yang berangkat dari ${esc(N[o])}.</div>`;
  }
  bx.querySelectorAll('.fbc').forEach((e) => (e.textContent = clk));
}

// Jadwal seharian satu kelompok (lintas + arah).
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
  $('pg').innerHTML = G.map(
    (g) =>
      `<button class="${g.line + '|' + g.dir == PG ? 'on' : ''}" type="button" data-g="${esc(g.line + '|' + g.dir)}">${ico(g.line, 'xs')} ${esc(g.dir)}</button>`,
  ).join('');
  const g = G.find((x) => x.line + '|' + x.dir == PG);
  const n = opMin(nowMin());
  const nx = g.list.find((x) => x.m >= n);
  $('pn').textContent =
    `${g.list.length} KA dari ${N[o]} arah ${g.dir}${DAY == 'L' ? ' (Sabtu, Minggu & libur)' : ''}.`;
  $('pp').innerHTML =
    `<div class="tb"><div><span>Jam</span><span>Tujuan</span><span>Tiba</span></div>${g.list
      .map((x, k) => {
        const past = x.m < n,
          isn = x === nx;
        return `<div class="${past ? 'gone' : ''}${isn ? ' nxt' : ''}${k == 0 ? ' fst' : ''}${k == g.list.length - 1 ? ' lst' : ''}"><b>${fm(x.m)}</b><span><b>${esc(N[x.e])}</b> <small>KA ${esc(x.t.no)}</small>${k == 0 ? '<span class="kb">KA pertama</span>' : ''}${k == g.list.length - 1 ? '<span class="kb lo">KA terakhir</span>' : ''}${isn ? `<span class="kb fast">Berikutnya · ${x.m - n ? 'dalam ' + dm(x.m - n) : 'sekarang'}</span>` : ''}${x.thr ? `<span class="kb">Lanjut KA ${esc(x.thr.no)} → ${esc(x.thr.dst)}</span>` : ''}${x.t.wd ? '<span class="kb wd">Batal Sabtu/Minggu/Libur</span>' : ''}${x.ls.length ? `<span class="lsw">Tidak berhenti di ${esc(x.ls.join(', '))}</span>` : ''}</span><span>${fm(x.ar)}</span></div>`;
      })
      .join('')}</div>`;
  if (nx) {
    const r = $('pp').querySelector('.nxt');
    if (r && r.scrollIntoView && !$('vs').hidden && $('pp')._scrolled !== PG + o) {
      $('pp')._scrolled = PG + o;
      r.scrollIntoView({ block: 'center' });
    }
  }
}
$('pg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  PG = b.dataset.g;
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
