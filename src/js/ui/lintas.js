// ===== Daftar Lin: ringkasan headway, grafik KA per jam, dan daftar stasiun tiap lin =====
const H0 = 4,
  H1 = 24; // jam yang digambar: 04.00 sampai 24.59
const hw = (p) => (p.hw ? p.hw.avg : null);

// Grafik batang KA per jam untuk satu arah. Skala y dipakai bersama oleh kedua arah satu lin.
function hourBars(d, ymax, color) {
  const n = H1 - H0 + 1,
    W = 300,
    H = 58,
    bw = W / n;
  const peak = (DAY == 'K' ? PERIODS : [])
    .filter((p) => p.k == 'pagi' || p.k == 'sore')
    .map(
      (p) =>
        `<rect class="pk" x="${((p.from / 60 - H0) * bw).toFixed(1)}" y="0" width="${(((p.to - p.from) / 60) * bw).toFixed(1)}" height="${H}"/>`,
    )
    .join('');
  const top = Math.max(...d.hours.slice(H0, H1 + 1));
  let lab = false;
  const bars = d.hours
    .slice(H0, H1 + 1)
    .map((v, i) => {
      if (!v) return '';
      const h = Math.max(2, (v / ymax) * (H - 12));
      const x = i * bw + 1;
      const t = `<title>${String(H0 + i).padStart(2, '0')}.00–${String(H0 + i).padStart(2, '0')}.59: ${v} KA</title>`;
      // Satu label nilai saja, di jam tersibuk pertama.
      const l =
        v == top && !lab
          ? ((lab = true),
            `<text x="${(x + bw / 2 - 1).toFixed(1)}" y="${(H - h - 3).toFixed(1)}">${v} KA</text>`)
          : '';
      return `<g data-h="${H0 + i}" data-v="${v}"><rect class="hit" x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"/><path d="M${x.toFixed(1)} ${H}V${(H - h + 2).toFixed(1)}q0 -2 2 -2h${(bw - 6).toFixed(1)}q2 0 2 2V${H}z" fill="${color}"/>${t}</g>${l}`;
    })
    .join('');
  const ticks = [5, 9, 13, 17, 21, 24]
    .map(
      (h) =>
        `<text class="ax" x="${((h - H0 + 0.5) * bw).toFixed(1)}" y="${H + 11}">${String(h).padStart(2, '0')}</text>`,
    )
    .join('');
  return `<svg class="hb" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="Jumlah KA per jam, arah ${esc(d.dir)}">${peak}<line class="bl" x1="0" x2="${W}" y1="${H}" y2="${H}"/>${bars}${ticks}</svg>`;
}

// Stasiun pilihan pengguna untuk menghitung headway, per lin ('' = otomatis, stasiun tersibuk).
const HWAT = {};
const DSEL = {}; // arah yang dipilih per lin
const LOPEN = new Set(); // lin yang sedang dibuka

// Daftar relasi (stasiun awal -> akhir): jumlah KA, porsi, jam, dan apakah ikut terhitung.
function relRows(d) {
  const ref = N[d.ref];
  const max = d.rel[0] ? d.rel[0].n : 1;
  const row = (r) => {
    const verb = d.arrive ? 'tiba di' : 'berangkat dari';
    const note =
      r.via == 0
        ? `tidak ${verb} ${esc(ref)}, tidak dihitung`
        : r.via < r.n
          ? `${r.via} KA ${verb} ${esc(ref)}`
          : '';
    return `<li class="${r.via ? '' : 'nv'}"><span class="rn">${esc(N[r.from])} → ${esc(N[r.to])}</span><span class="rb"><i style="--w:${((r.n / max) * 100).toFixed(1)}%"></i></span><b>${r.n} KA</b><small>${fm(r.first)}–${fm(r.last)}${note ? ' · ' + note : ''}</small></li>`;
  };
  const top = d.rel.slice(0, 4),
    more = d.rel.slice(4);
  return `<div class="rel"><div class="relh">Rute KA Arah Ini <small>(${d.rel.length} rute; jam = keberangkatan dari stasiun awal)</small></div><ul>${top.map(row).join('')}</ul>${
    more.length
      ? `<details><summary>${more.length} rute lainnya · ${more.reduce((n, r) => n + r.n, 0)} KA</summary><ul>${more.map(row).join('')}</ul></details>`
      : ''
  }</div>`;
}

const pLabel = (p) => (DAY == 'K' ? p.label : p.label.replace('Sibuk ', ''));

// Grafik hampir rata (selisih KA per jam paling banyak 1): cukup satu kalimat.
function flatNote(d) {
  const hs = d.hours.slice(H0, H1 + 1);
  const a = hs.findIndex((v) => v),
    b = hs.length - 1 - [...hs].reverse().findIndex((v) => v);
  const act = hs.slice(a, b + 1);
  if (a < 0 || Math.max(...act) - Math.min(...act) > 1 || d.counted < 2) return '';
  const avg = Math.round((d.last - d.first) / (d.counted - 1));
  return `<p class="hflat">KA datang kira-kira <b>tiap ${avg} menit</b> sepanjang hari, pukul ${fm(d.first)}–${fm(d.last)}, di Stasiun ${esc(N[d.ref])}.</p>`;
}

// Satu arah: sumber hitungan, grafik (atau kalimat bila rata), empat angka selang, dan rute.
function dirBlock(k, d, ymax, n) {
  const cells = d.periods
    .map(
      (p) =>
        `<div title="${p.hw ? `Rata-rata ${p.hw.avg} menit, paling lama ${p.hw.max} menit, ${p.hw.n} KA (${p.txt})` : 'Tidak ada KA'}"><small>${esc(pLabel(p))}</small><small class="pr">${p.txt}</small><b>${p.hw ? p.hw.avg : '–'}<i>${p.hw ? ' menit' : ''}</i></b><small class="mx">${p.hw ? `paling lama ${p.hw.max} menit` : 'tidak ada KA'}</small></div>`,
    )
    .join('');
  const want = HWAT[k];
  const verb = d.arrive ? 'tiba di' : 'berangkat dari';
  const src =
    want && !d.auto
      ? `Dihitung di <b>Stasiun ${esc(N[d.ref])}</b> (${d.counted} dari ${d.trips} KA arah ini ${verb} sini).`
      : `Dihitung di <b>Stasiun ${esc(N[d.ref])}</b>, tempat paling banyak KA arah ini berangkat (${d.counted} dari ${d.trips} KA).` +
        (want ? ` Tidak ada KA arah ini di Stasiun ${esc(N[want])}.` : '');
  const flat = flatNote(d);
  const chart = flat
    ? flat
    : `${hourBars(d, ymax, LINES[k].color)}<p class="hcap" aria-live="polite">Jumlah KA per jam di Stasiun ${esc(N[d.ref])}${DAY == 'K' ? '; area arsir = jam sibuk' : ''}. Ketuk batang untuk angkanya.</p>`;
  return `<div class="hd2" data-l="${k}" data-ref="${esc(N[d.ref] || '')}"${n ? ' hidden' : ''}><div class="hdh"><b>Arah ${esc(d.dir)}</b><span>${d.trips} KA</span></div><p class="hsrc">${src}</p>${chart}<div class="hw4">${cells}</div>${relRows(d)}</div>`;
}

// Ringkasan paling atas: jumlah KA per jam pukul 06.00–09.00 tiap lin (batang panjang = lebih sering).
function overview(H) {
  const rows = LK.map((k) => {
    const v = H[k]
      .filter((d) => d.periods[0].hw)
      .sort((a, b) => b.periods[0].hw.n - a.periods[0].hw.n)[0];
    const p = v && v.periods[0];
    return [k, p ? Math.round(p.hw.n / 3) : null, v, p];
  });
  const max = Math.max(...rows.map((r) => r[1] || 0));
  return `<div class="ov"><div class="ovh"><b>${DAY == 'K' ? 'KA per Jam pada Jam Sibuk Pagi' : 'KA per Jam pada Pagi Hari'}</b><small>Pukul 06.00–09.00, di stasiun paling ramai tiap lin. Makin panjang batangnya, makin sering KA datang.</small></div>${rows
    .map(
      ([k, v, d, p]) =>
        `<button type="button" class="ovr" data-open="${k}"><span class="ovn">${ico(k, 'xs')}<span>${esc(LINES[k].short)}<small>${d ? `di Stasiun ${esc(N[d.ref])}, arah ${esc(d.dir)}` : ''}</small></span></span><span class="ovt"><i style="--w:${v ? ((v / max) * 100).toFixed(1) : 0}%;--lc:${LINES[k].color}"></i></span><b>${v ? v + ' KA/jam' : '–'}<small>${p ? 'tiap ' + p.hw.avg + ' menit' : ''}</small></b></button>`,
    )
    .join(
      '',
    )}<p class="ovf">Ketuk lin untuk melihat rinciannya. Tidak semua KA menempuh seluruh lin; rinciannya ada di daftar rute KA tiap lin.</p></div>`;
}

// Pilihan stasiun hitung: urut sepanjang lin (ruas utama lalu cabang).
function hwOptions(k) {
  const seen = new Set();
  const list = lineSections(k)
    .flatMap((x) => x.st.map((y) => y[0]))
    .filter((c) => !seen.has(c) && seen.add(c));
  return (
    `<option value="">Otomatis (Stasiun Paling Ramai)</option>` +
    list
      .map(
        (c) =>
          `<option value="${c}"${HWAT[k] == c ? ' selected' : ''}>${esc((MCODE[c] || {})[k] || '')} ${esc(N[c])}</option>`,
      )
      .join('')
  );
}

function lineCard(k) {
  const L = LINES[k];
  const ds = lineHeadway(TK, k, HWAT[k] || undefined);
  const ymax = Math.max(...ds.flatMap((d) => d.hours));
  const secs = lineSections(k);
  const nst = new Set(secs.flatMap((x) => x.st.map((y) => y[0]))).size;
  const li = (c, j) =>
    `<li${j ? ' class="jn"' : ''}><button type="button" data-c="${c}"><span class="cd2">${esc((MCODE[c] || {})[k] || '')}</span><span class="nm">${esc(N[c])}</span><span class="ics">${otherLines(c, k)}${modes(c)}</span></button></li>`;
  const body = secs
    .map((x, n) => {
      const ends = x.st.filter((y) => y[1]).map((y) => N[y[0]]);
      const h = n
        ? `<div class="bh">Cabang${ends.length ? ', bergabung di ' + esc(ends.join(' dan ')) : ''}</div>`
        : '';
      return h + `<ol class="lst">${x.st.map(([c, j]) => li(c, j)).join('')}</ol>`;
    })
    .join('');
  const tot = ds.reduce((a, d) => a + d.trips, 0);
  const f = Math.min(...ds.map((d) => d.first ?? 1e9)),
    l = Math.max(...ds.map((d) => d.last ?? 0));
  const dsel = DSEL[k] || 0;
  return `<details class="lnc" data-l="${k}" style="--lc:${L.color}"${LOPEN.has(k) ? ' open' : ''}><summary><header>${ico(k)}<span><b>${esc(L.name)}</b><small>${esc(L.route)} · ${nst} stasiun</small><small class="lsum">${tot} KA · pukul ${fm(f)}–${fm(l)}</small></span><i class="chev"></i></header></summary><div class="lnb"><details class="lsd"><summary>Daftar Stasiun <i class="chev"></i></summary><div class="lsw2">${body}</div></details><div class="seg sm ldir" role="group" aria-label="Pilih arah">${ds
    .map(
      (d, n) =>
        `<button type="button" data-dir="${n}" class="${n == dsel ? 'on' : ''}">ke ${esc(d.dir)}</button>`,
    )
    .join(
      '',
    )}</div><label class="hsel"><span>Lihat di Stasiun</span><select data-l="${k}" aria-label="Stasiun untuk menghitung selang antar-KA ${esc(L.name)}">${hwOptions(k)}</select></label>${ds.map((d, n) => dirBlock(k, d, ymax, n != dsel)).join('')}<p class="hnote">Angka = rata-rata selang antar-KA dalam menit; “paling lama” = selang terlama pada rentang jam itu.</p></div></details>`;
}

function lintas() {
  document
    .querySelectorAll('#lday button')
    .forEach((b) => b.classList.toggle('on', b.dataset.d == DAY));
  const H = Object.fromEntries(LK.map((k) => [k, lineHeadway(TK, k)]));
  $('lns').innerHTML = overview(H) + LK.map(lineCard).join('');
}
$('lns').addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-l]');
  if (!sel) return;
  const k = sel.dataset.l;
  HWAT[k] = isSt(sel.value) ? sel.value : '';
  const old = sel.closest('details.lnc');
  const open = old.querySelector('.lsd').open;
  old.outerHTML = lineCard(k);
  const nw = $('lns').querySelector(`details.lnc[data-l="${k}"]`);
  nw.querySelector('.lsd').open = open;
  nw.querySelector('select').focus();
});
$('lday').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-d]');
  if (b && b.dataset.d != DAY) setDay(b.dataset.d);
});
$('lns').addEventListener(
  'toggle',
  (e) => {
    const d = e.target;
    if (!d.matches || !d.matches('details.lnc')) return;
    if (d.open) LOPEN.add(d.dataset.l);
    else LOPEN.delete(d.dataset.l);
  },
  true,
);
$('lns').addEventListener('click', (e) => {
  const ov = e.target.closest('button[data-open]');
  if (ov) {
    const c = $('lns').querySelector(`details.lnc[data-l="${ov.dataset.open}"]`);
    c.open = true;
    c.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  const dr = e.target.closest('.ldir button[data-dir]');
  if (dr) {
    const card = dr.closest('details.lnc');
    DSEL[card.dataset.l] = +dr.dataset.dir;
    card.querySelectorAll('.ldir button').forEach((x) => x.classList.toggle('on', x == dr));
    card
      .querySelectorAll(':scope > .lnb > .hd2')
      .forEach((x, n) => (x.hidden = n != +dr.dataset.dir));
    return;
  }
  const b = e.target.closest('button[data-c]');
  if (b) {
    showStation(b.dataset.c);
    showV('vs');
    return;
  }
  const g = e.target.closest('g[data-h]');
  if (!g) return;
  const box = g.closest('.hd2');
  box.querySelectorAll('g.on').forEach((x) => x.classList.remove('on'));
  g.classList.add('on');
  const h = String(g.dataset.h).padStart(2, '0');
  box.querySelector('.hcap').textContent =
    `Pukul ${h}.00–${h}.59: ${g.dataset.v} KA di Stasiun ${box.dataset.ref}` +
    ` (rata-rata tiap ${Math.round(60 / g.dataset.v)} menit).`;
});
