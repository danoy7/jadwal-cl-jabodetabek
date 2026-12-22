// Kartu pemberitahuan, dipakai aplikasi dan halaman pengelola. Butuh esc, ico, fdate, LEVELS.
const NLV_IC = { info: 'i', penting: '!', gangguan: '⚠' };

const nLines = (n) => n.lines.map((k) => ico(k, 'xs')).join('');
const nWhen = (n) =>
  n.from && n.until
    ? `${fdate(n.from)} – ${fdate(n.until)}`
    : n.from
      ? `Mulai ${fdate(n.from)}`
      : n.until
        ? `Sampai ${fdate(n.until)}`
        : '';
const nCard = (n, tools) =>
  `<article class="nt lv-${n.level}"><div class="nth"><span class="nlv"><i aria-hidden="true">${NLV_IC[n.level]}</i>${esc(LEVELS[n.level])}</span>${nLines(n)}<span class="nwh">${esc(nWhen(n))}</span></div><b>${esc(n.title)}</b>${n.body ? `<p>${esc(n.body)}</p>` : ''}${
    tools
      ? `<div class="ntt"><button type="button" data-e="${esc(n.id)}">Ubah</button><button type="button" data-x="${esc(n.id)}">Hapus</button></div>`
      : ''
  }</article>`;
