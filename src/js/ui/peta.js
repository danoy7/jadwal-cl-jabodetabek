// ===== Peta rute (tata letak mengikuti peta resmi KAI Commuter) dengan perkiraan posisi KA =====
let MPF = new Set(LK); // lintas yang ditampilkan
let MSEL = null; // nomor KA yang dipilih
let MZ = window.innerWidth < 700 ? 2.2 : 1; // tingkat zoom
let MFIRST = true;
let MT = null; // jam pilihan pengguna (menit jam dinding); null = sekarang
const MCOL = Object.fromEntries(LK.map((k) => [k, lc(k)]));
const MICON = Object.fromEntries(LK.map((k) => [k, LINES[k].icon]));

// Pin stasiun untuk lintas tertentu (stasiun transit punya pin per lintas).
function pinOf(c, line) {
  const p = MPIN[c];
  if (!p) return null;
  return p[line] || p.P || Object.values(p)[0];
}
const nodePt = (n, line) => (Array.isArray(n) ? n : pinOf(n, line));

// Path SVG dengan sudut membulat pada titik belok (node koordinat).
function roundPath(nodes, line, r = 46) {
  const P = nodes.map((n) => nodePt(n, line));
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) {
    const p = P[i];
    if (i < P.length - 1 && Array.isArray(nodes[i])) {
      const a = P[i - 1],
        b = P[i + 1];
      const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]),
        l2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const k = Math.min(r, l1 / 2, l2 / 2);
      const s = [p[0] - ((p[0] - a[0]) / l1) * k, p[1] - ((p[1] - a[1]) / l1) * k];
      const e = [p[0] + ((b[0] - p[0]) / l2) * k, p[1] + ((b[1] - p[1]) / l2) * k];
      d += ` L${s[0].toFixed(1)} ${s[1].toFixed(1)} Q${p[0]} ${p[1]} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
    } else d += ` L${p[0]} ${p[1]}`;
  }
  return d;
}

// Titik-titik lintasan KA dari stasiun a ke b mengikuti jalur lintasnya.
function pathPts(line, a, b) {
  let best = null;
  for (const t of MTRK) {
    if (t.line != line) continue;
    const ia = [],
      ib = [];
    t.nodes.forEach((n, i) => {
      if (n === a) ia.push(i);
      if (n === b) ib.push(i);
    });
    for (const x of ia)
      for (const y of ib)
        if (!best || Math.abs(x - y) < Math.abs(best[1] - best[2])) best = [t, x, y];
  }
  if (!best) return [pinOf(a, line), pinOf(b, line)];
  const [t, x, y] = best;
  const s = x < y ? t.nodes.slice(x, y + 1) : t.nodes.slice(y, x + 1).reverse();
  return s.map((n) => nodePt(n, line));
}

function along(pts, f) {
  const ls = [];
  let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    ls.push(l);
    tot += l;
  }
  let d = f * tot;
  for (let i = 0; i < ls.length; i++) {
    if (d <= ls[i] || i == ls.length - 1) {
      const g = ls[i] ? Math.min(1, d / ls[i]) : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * g,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * g,
        Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]),
      ];
    }
    d -= ls[i];
  }
  return [pts[0][0], pts[0][1], 0];
}

const BOLD = new Set([
  'TNG',
  'DU',
  'THB',
  'KPB',
  'JAKK',
  'TPK',
  'MRI',
  'JNG',
  'CKR',
  'CTA',
  'BOO',
  'NMO',
  'RK',
]);

// Pin stasiun: lingkaran bercincin warna lintas berisi huruf dan nomor, seperti peta resmi.
function pinSvg(x, y, line, code, faded) {
  const m = /^([A-Za-z]+)(\d*)$/.exec(code || '') || [0, MICON[line] || '', ''];
  return `<g class="pin${faded ? ' fd' : ''}"><circle cx="${x}" cy="${y}" r="14" style="stroke:${MCOL[line]}"/>${
    m[2]
      ? `<text x="${x}" y="${y - 2}" class="pl1" style="fill:${MCOL[line]}">${esc(m[1])}</text><text x="${x}" y="${y + 8.5}" class="pl2">${esc(m[2])}</text>`
      : `<text x="${x}" y="${y + 4.5}" class="pl0" style="fill:${MCOL[line]}">${esc(m[1])}</text>`
  }</g>`;
}

function drawMap() {
  const svg = $('mps');
  svg.setAttribute('viewBox', MV.join(' '));
  let h = '<g class="mln">';
  for (const t of MTRK)
    if (t.draw !== false)
      h += `<path data-l="${t.line}" d="${roundPath(t.nodes, t.line)}" style="stroke:${MCOL[t.line]}"/>`;
  h += '</g><g class="mst">';
  for (const g of MGH)
    h += `<g class="gh">${pinSvg(g.xy[0], g.xy[1], g.line, g.code, true)}<text class="lb" x="${g.label[0]}" y="${g.label[1]}" text-anchor="${g.label[2]}">${esc(g.name)}</text></g>`;
  for (const c of Object.keys(MPIN)) {
    const pins = Object.entries(MPIN[c]);
    const served = !!STL[c];
    let cap = '';
    if (pins.length > 1) {
      const xs = pins.map((p) => p[1][0]),
        ys = pins.map((p) => p[1][1]);
      const x0 = Math.min(...xs) - 21,
        y0 = Math.min(...ys) - 21;
      cap = `<rect class="cap" x="${x0}" y="${y0}" width="${Math.max(...xs) - x0 + 21}" height="${Math.max(...ys) - y0 + 21}" rx="21"/>`;
    }
    const lab = MLAB[c];
    h += `<g class="s${served ? '' : ' fd'}${BOLD.has(c) ? ' bd' : ''}" data-c="${c}"${served ? ` tabindex="0" role="button" aria-label="Stasiun ${esc(N[c])}"` : ''}>${cap}${pins
      .map(([k, p]) => pinSvg(p[0], p[1], k, (MCODE[c] || {})[k], !served))
      .join(
        '',
      )}${lab ? `<text class="lb" x="${lab[0]}" y="${lab[1]}" text-anchor="${lab[2]}">${esc(lab[3] || N[c])}</text>` : ''}</g>`;
  }
  // Transit ke KA Bandara: ikon A di sebelah stasiun, disambung garis putus-putus ke pin terdekat.
  for (const [c, [x, y]] of Object.entries(MAIR)) {
    const ps = Object.values(MPIN[c] || {});
    if (!ps.length) continue;
    const [px, py] = ps.reduce((m, p) =>
      Math.hypot(p[0] - x, p[1] - y) < Math.hypot(m[0] - x, m[1] - y) ? p : m,
    );
    h += `<g class="air"><title>Transit ke ${esc(LNM.A[1])} di ${esc(N[c])}</title><line x1="${px}" y1="${py}" x2="${x}" y2="${y}"/><circle cx="${x}" cy="${y}" r="15" style="stroke:${LNM.A[0]}"/><text x="${x}" y="${y + 5.5}" style="fill:${LNM.A[0]}">A</text></g>`;
  }
  for (const t of MTERM)
    h += `<g class="term"><circle cx="${t.xy[0]}" cy="${t.xy[1]}" r="17" style="stroke:${MCOL[t.line]}"/><text x="${t.xy[0]}" y="${t.xy[1] + 5.5}" style="fill:${MCOL[t.line]}" class="${MICON[t.line].length > 1 ? 'w2' : ''}">${esc(MICON[t.line])}</text></g>`;
  for (const e of MEX)
    h += `<text class="ex" x="${e.xy[0]}" y="${e.xy[1]}" text-anchor="${e.anchor}">${esc(e.text)}</text>`;
  h += '</g><g class="mtr" id="mtr"></g>';
  svg.innerHTML = h;
  zoom(MZ);
}

function zoom(z) {
  const box = $('mpbox');
  const cx = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth;
  const cy = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight;
  MZ = Math.max(1, Math.min(4, z));
  $('mps').style.width = MZ * 100 + '%';
  // Kode stasiun di dalam titik terlalu kecil untuk dibaca saat peta kecil: tampilkan saat diperbesar.
  $('mps').classList.toggle('lo', MZ * box.clientWidth < 1500);
  box.style.height = MZ <= 1 ? 'auto' : '';
  if (MFIRST && box.clientWidth) {
    // tampilan awal berpusat di sekitar Manggarai
    MFIRST = false;
    box.scrollLeft = box.scrollWidth * 0.5 - box.clientWidth / 2;
    box.scrollTop = box.scrollHeight * 0.36 - box.clientHeight / 2;
  } else if (box.scrollWidth) {
    box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2;
    box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2;
  }
}
$('zi').onclick = () => zoom(MZ * 1.4);
$('zo').onclick = () => zoom(MZ / 1.4);

$('mpf').innerHTML = LK.map(
  (k) =>
    `<button class="on" type="button" data-l="${k}" aria-pressed="true">${ico(k, 'xs')}${esc(LINES[k].short)}</button>`,
).join('');
$('mpf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.l;
  if (MPF.has(k) && MPF.size == LK.length) MPF = new Set([k]);
  else if (MPF.has(k)) MPF.delete(k);
  else MPF.add(k);
  if (!MPF.size) MPF = new Set(LK);
  $('mpf')
    .querySelectorAll('button')
    .forEach((x) => {
      x.classList.toggle('on', MPF.has(x.dataset.l));
      x.setAttribute('aria-pressed', MPF.has(x.dataset.l));
    });
  $('mps')
    .querySelectorAll('.mln path')
    .forEach((p) => p.classList.toggle('dim', !MPF.has(p.dataset.l)));
  mapUpd();
});
$('mlg').innerHTML =
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st"/></svg>Stasiun</span>` +
  `<span><svg viewBox="-20 -13 40 26" aria-hidden="true"><rect x="-17" y="-10" width="34" height="20" rx="10" class="k-tr"/><path d="M-5 -5.5 L7 0 L-5 5.5z" fill="#fff"/></svg>KA berjalan (arah panah)</span>` +
  `<span><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="11" class="k-st fd"/></svg>Pudar: tidak dilayani</span>` +
  `<span>${modeIco('A', 'xs')}Transit KA Bandara</span>`;

function mapUpd() {
  if ($('vp').hidden) return;
  if (!$('mps').firstChild) drawMap();
  const n0 = MT == null ? nowF() : MT;
  const n = opMin(Math.floor(n0)) + (n0 % 1);
  const P = positions(
    TK.filter((t) => MPF.has(t.line)),
    n,
  );
  let h = '';
  for (const p of P) {
    const line = p.t.line;
    const [x, y, ang] = p.at ? [...pinOf(p.at, line), 0] : along(pathPts(line, p.a, p.b), p.f);
    const sel = MSEL == p.t.no;
    const deg = ((ang * 180) / Math.PI).toFixed(0);
    const sc = sel ? 1.3 : 1;
    h += `<g class="tr${sel ? ' sel' : ''}" data-no="${esc(p.t.no)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${p.at ? 0 : deg}) scale(${sc})" tabindex="0" role="button" aria-label="KA ${esc(p.t.no)} tujuan ${esc(dst(p.t))}"><rect x="-17" y="-10" width="34" height="20" rx="10" style="fill:${lc(line)}"/>${p.at ? '<rect x="-6" y="-3" width="12" height="6" rx="3" class="dt"/>' : '<path d="M-5 -5.5 L7 0 L-5 5.5z" class="ar"/>'}</g>`;
  }
  $('mtr').innerHTML = h;
  $('mpc').textContent =
    `${MT == null ? '' : 'Pukul '}${fm(Math.floor(n0))} · ${P.length} KA berjalan`;
  if (MSEL) mapInfo(MSEL, P);
}

function mapInfo(no, P) {
  const p = P.find((x) => x.t.no == no);
  const e = $('mpi');
  if (!p) {
    e.innerHTML = `<div class="mic">KA ${esc(no)} sudah tiba atau belum berangkat.</div>`;
    return;
  }
  const t = p.t;
  const s = t.st.filter((z) => z[1] != null);
  const nx = p.next;
  e.innerHTML = `<div class="mic" style="--lc:${lc(t.line)}"><div class="mih">${ico(t.line, 'sm')}<b>KA ${esc(t.no)}</b><span>${esc(N[s[0][0]])} → ${esc(dst(t))}</span><button class="pkx" id="mix" type="button" aria-label="Tutup">✕</button></div>
<div class="mib">${p.at ? `Berhenti di <b>${esc(N[p.at])}</b>` : `Antara <b>${esc(N[p.a])}</b> dan <b>${esc(N[p.b])}</b>`} · berikutnya ${esc(N[nx[0]])} <b>${fm(nx[1])}</b> · tiba di ${esc(dst(t))} <b>${fm(s[s.length - 1][1])}</b></div>${tags(t)}</div>`;
  $('mix').onclick = () => {
    MSEL = null;
    e.innerHTML = '';
    mapUpd();
  };
}

$('mps').addEventListener('click', (e) => {
  const tr = e.target.closest('.tr');
  if (tr) {
    MSEL = tr.dataset.no;
    mapUpd();
    return;
  }
  const s = e.target.closest('.s');
  if (s && STL[s.dataset.c]) {
    showStation(s.dataset.c);
    showV('vs');
  }
});
$('mps').addEventListener('keydown', (e) => {
  if (e.key == 'Enter' || e.key == ' ') {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});
setInterval(() => MT == null && mapUpd(), 15000);

// Cari stasiun di peta: perbesar, geser ke stasiun itu, dan beri tanda sebentar.
function mapFocus(c) {
  const ps = Object.values(MPIN[c] || {});
  if (!ps.length) return;
  const [x, y] = ps[0];
  zoom(Math.max(MZ, 2.6));
  const box = $('mpbox');
  const fx = (x - MV[0]) / MV[2],
    fy = (y - MV[1]) / MV[3];
  box.scrollLeft = fx * box.scrollWidth - box.clientWidth / 2;
  box.scrollTop = fy * box.scrollHeight - box.clientHeight / 2;
  box.scrollIntoView({ block: 'nearest' });
  $('mps')
    .querySelectorAll('.fh')
    .forEach((e) => e.remove());
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  g.setAttribute('class', 'fh');
  g.setAttribute('cx', x);
  g.setAttribute('cy', y);
  g.setAttribute('r', 30);
  $('mps').appendChild(g);
  setTimeout(() => g.remove(), 4000);
}
$('mpq').onclick = () => openPicker('Cari Stasiun di Peta', null, null, (c) => mapFocus(c));

// Lihat perkiraan posisi KA pada jam lain (hari ini, jenis hari terpilih).
$('mpt').onchange = () => {
  const v = $('mpt').value;
  MT = v ? mn(v.replace(':', '')) : null;
  $('mpn').hidden = MT == null;
  mapUpd();
};
$('mpn').onclick = (e) => {
  e.preventDefault();
  MT = null;
  $('mpt').value = '';
  $('mpn').hidden = true;
  mapUpd();
};
