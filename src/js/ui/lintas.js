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
  const peak = PERIODS.filter((p) => p.k == 'pagi' || p.k == 'sore')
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
            `<text x="${(x + bw / 2 - 1).toFixed(1)}" y="${(H - h - 3).toFixed(1)}">${v}</text>`)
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
  return `<div class="rel"><div class="relh">Relasi KA arah ini <small>(${d.rel.length} relasi, jam = berangkat dari stasiun awal)</small></div><ul>${top.map(row).join('')}</ul>${
    more.length
      ? `<details><summary>${more.length} relasi lainnya · ${more.reduce((n, r) => n + r.n, 0)} KA</summary><ul>${more.map(row).join('')}</ul></details>`
      : ''
  }</div>`;
}

// Satu arah: judul, sumber hitungan, grafik, empat angka headway, dan relasi.
function dirBlock(k, d, ymax) {
  const cells = d.periods
    .map(
      (p) =>
        `<div title="${p.hw ? `Rata-rata ${p.hw.avg} mnt, paling lama ${p.hw.max} mnt, ${p.hw.n} KA (${p.txt})` : 'Tidak ada KA'}"><small>${esc(p.label)}</small><b>${p.hw ? p.hw.avg : '–'}<i>${p.hw ? ' mnt' : ''}</i></b><small class="mx">${p.hw ? `maks ${p.hw.max}` : esc(p.txt)}</small></div>`,
    )
    .join('');
  const want = HWAT[k];
  const src =
    `Dihitung di <b>St. ${esc(N[d.ref])}</b>: ${d.counted} dari ${d.trips} KA arah ini ${d.arrive ? 'tiba di' : 'berangkat dari'} sini` +
    (want && d.auto ? ` (tidak ada KA arah ini di St. ${esc(N[want])})` : '') +
    (d.counted < d.trips
      ? `. ${d.trips - d.counted} KA lainnya ${d.arrive ? 'tidak sampai' : 'tidak lewat atau berakhir di'} stasiun ini, jadi tidak dihitung.`
      : '.');
  return `<div class="hd2" data-l="${k}" data-ref="${esc(N[d.ref] || '')}"><div class="hdh"><b>Arah ${esc(d.dir)}</b><span>${d.trips} KA</span></div><p class="hsrc">${src}</p>${hourBars(d, ymax, LINES[k].color)}<p class="hcap" aria-live="polite">Ketuk batang untuk melihat jumlah KA per jam di St. ${esc(N[d.ref])}.</p><div class="hw4">${cells}</div>${relRows(d)}</div>`;
}

// Ringkasan paling atas: headway jam sibuk pagi tiap lin (batang lebih pendek = lebih sering).
function overview(H) {
  const rows = LK.map((k) => {
    const v = H[k]
      .filter((d) => d.periods[0].hw)
      .sort((a, b) => a.periods[0].hw.avg - b.periods[0].hw.avg)[0];
    return [k, v ? v.periods[0].hw.avg : null, v];
  });
  const max = Math.max(...rows.map((r) => r[1] || 0));
  return `<div class="ov"><div class="ovh"><b>Headway jam sibuk pagi</b><small>06.00–09.00 · rata-rata selang antar-KA di stasiun tersibuk tiap lin, arah yang paling sering</small></div>${rows
    .map(
      ([k, v, d]) =>
        `<div class="ovr"><span class="ovn">${ico(k, 'xs')}<span>${esc(LINES[k].short)}<small${d ? ` title="arah ${esc(d.dir)}"` : ''}>${d ? `di St. ${esc(N[d.ref])}` : ''}</small></span></span><span class="ovt"><i style="--w:${v ? ((v / max) * 100).toFixed(1) : 0}%;--lc:${LINES[k].color}"></i></span><b>${v ? 'tiap ' + v + ' mnt' : '–'}</b></div>`,
    )
    .join(
      '',
    )}<p class="ovf">Makin pendek batangnya, makin sering KA datang. Tidak semua KA menempuh seluruh lin; rinciannya ada di daftar relasi tiap lin.</p></div>`;
}

// Pilihan stasiun hitung: urut sepanjang lin (ruas utama lalu cabang).
function hwOptions(k) {
  const seen = new Set();
  const list = lineSections(k)
    .flatMap((x) => x.st.map((y) => y[0]))
    .filter((c) => !seen.has(c) && seen.add(c));
  return (
    `<option value="">Otomatis (tersibuk)</option>` +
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
  return `<section class="lnc" data-l="${k}" style="--lc:${L.color}"><header>${ico(k)}<span><b>${esc(L.name)}</b><small>${esc(L.route)} · ${nst} stasiun</small></span></header><label class="hsel"><span>Hitung headway di</span><select data-l="${k}" aria-label="Stasiun untuk menghitung headway ${esc(L.name)}">${hwOptions(k)}</select></label>${ds.map((d) => dirBlock(k, d, ymax)).join('')}<p class="hnote">Headway = selang menit antar-KA yang singgah di stasiun itu (rata-rata; "maks" = selang terlama). Area berwarna pada grafik = jam sibuk.</p><details class="lsd"><summary>Daftar stasiun <i class="chev"></i></summary><div class="lsw2">${body}</div></details></section>`;
}

function lintas() {
  $('lday').textContent = DAY == 'L' ? 'Sabtu, Minggu & libur' : 'hari kerja';
  const H = Object.fromEntries(LK.map((k) => [k, lineHeadway(TK, k)]));
  $('lns').innerHTML = overview(H) + LK.map(lineCard).join('');
}
$('lns').addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-l]');
  if (!sel) return;
  const k = sel.dataset.l;
  HWAT[k] = isSt(sel.value) ? sel.value : '';
  const old = sel.closest('section.lnc');
  const open = old.querySelector('.lsd').open;
  old.outerHTML = lineCard(k);
  const nw = $('lns').querySelector(`section.lnc[data-l="${k}"]`);
  nw.querySelector('.lsd').open = open;
  nw.querySelector('select').focus();
});
$('lns').addEventListener('click', (e) => {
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
    `${h}.00–${h}.59: ${g.dataset.v} KA di St. ${box.dataset.ref}` +
    ` (rata-rata tiap ${Math.round(60 / g.dataset.v)} mnt).`;
});
