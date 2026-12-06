// ===== Pemberitahuan: daftar untuk penumpang dan menu pengelola =====
// Sumber yang terlihat semua orang: data/pemberitahuan.json (nama tetap, tanpa cache lama).
// Menu pengelola hanya menyusun draf di perangkat ini, lalu menghasilkan JSON untuk diganti dan di-deploy.
let NTC = { updated: '', items: [] }; // yang terbit
let NDR = null; // draf pengelola (null = belum ada)
// Ikon pengeras suara untuk spanduk pengumuman.
const MEGA =
  '<svg viewBox="0 0 24 24"><path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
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

function nRender() {
  const act = activeNotices(NTC.items, todayJkt());
  const ns = LS.get('nseen', []);
  const seen = new Set(Array.isArray(ns) ? ns.filter((x) => typeof x === 'string') : []);
  const unread = act.filter((n) => !seen.has(n.id)).length;
  $('nbd').hidden = !unread;
  $('nbd').textContent = unread > 9 ? '9+' : unread || '';
  $('nbt').setAttribute('aria-label', unread ? `Pemberitahuan, ${unread} baru` : 'Pemberitahuan');
  // Spanduk di Cari Jadwal: satu yang terpenting, sisanya cukup jumlahnya.
  const top = act[0];
  $('nban').innerHTML = top
    ? `<button type="button" class="nbn lv-${top.level}${seen.has(top.id) ? '' : ' new'}"><span class="nmg" aria-hidden="true">${MEGA}</span><span class="nbx"><small>Pengumuman · ${esc(LEVELS[top.level])}${seen.has(top.id) ? '' : ' · <em>Baru</em>'}${act.length > 1 ? ` · +${act.length - 1} lainnya` : ''}</small><b>${esc(top.title)}</b></span><span class="nbg">Lihat ›</span></button>`
    : '';
  $('nls').innerHTML = act.length
    ? act.map((n) => nCard(n)).join('')
    : '<p class="n">Tidak ada pemberitahuan saat ini. Semua lin berjalan sesuai jadwal.</p>';
  $('nsrc').textContent = NTC.updated ? `Diperbarui ${fdate(NTC.updated)}.` : '';
}

function nSeenAll() {
  const act = activeNotices(NTC.items, todayJkt());
  const ns = LS.get('nseen', []);
  const old = Array.isArray(ns) ? ns.filter((x) => typeof x === 'string') : [];
  LS.set('nseen', [...new Set([...old, ...act.map((n) => n.id)])].slice(-60));
  nRender();
}

async function loadNotices() {
  try {
    const r = await fetch('data/pemberitahuan.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('status ' + r.status);
    NTC = validateNotices(await r.json(), LK);
  } catch (e) {
    // Pemberitahuan opsional: jadwal tetap bisa dipakai bila berkas tidak ada atau rusak.
    console.warn('pemberitahuan tidak dimuat:', e.message);
    NTC = { updated: '', items: [] };
  }
  nRender();
  if (!$('nk').hidden) nkRender();
}
$('nbt').onclick = () => showV('vn');
$('nban').addEventListener('click', () => showV('vn'));

// ----- Menu pengelola -----
const nkItems = () => (NDR ? NDR.items : NTC.items);
function nkSave(items) {
  NDR = { items };
  LS.set('ndraft', NDR);
  nkRender();
}
function nkMsg(t) {
  $('nkm').textContent = t;
}
function nkRender() {
  const it = nkItems();
  $('nkl').innerHTML =
    `<p class="n">${NDR ? '<b>Draf perangkat ini</b> (belum terbit)' : 'Isi saat ini sama dengan yang terbit'} · ${it.length} pemberitahuan</p>` +
    (it.length ? it.map((n) => nCard(n, true)).join('') : '');
  $('nkr').hidden = !NDR;
}
function nkForm(n) {
  $('nfi').value = n ? n.id : '';
  $('nft').value = n ? n.title : '';
  $('nfb').value = n ? n.body : '';
  $('nff').value = n ? n.from : todayJkt();
  $('nfu').value = n ? n.until : '';
  const lv = n ? n.level : 'info';
  document
    .querySelectorAll('#nfl button')
    .forEach((b) => b.classList.toggle('on', b.dataset.v == lv));
  const ls = new Set(n ? n.lines : []);
  document
    .querySelectorAll('#nfn button')
    .forEach((b) => b.classList.toggle('on', ls.has(b.dataset.v)));
  $('nfs').textContent = n ? 'Simpan perubahan' : 'Tambah ke draf';
  $('nfc').hidden = !n;
}
$('nfn').innerHTML = LK.map(
  (k) => `<button type="button" data-v="${k}">${ico(k, 'xs')}${esc(LINES[k].short)}</button>`,
).join('');
$('nfl').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('#nfl button').forEach((x) => x.classList.toggle('on', x === b));
});
$('nfn').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) b.classList.toggle('on');
});
$('nkb').onclick = () => {
  const open = $('nk').hidden;
  $('nk').hidden = !open;
  $('nkb').textContent = open ? 'Tutup menu pengelola' : 'Menu pengelola ›';
  if (open) {
    nkRender();
    nkForm(null);
    nkMsg('');
  }
};
$('nfc').onclick = () => nkForm(null);
$('nkf').addEventListener('submit', (e) => {
  e.preventDefault();
  const items = nkItems().slice();
  const old = $('nfi').value;
  let id = old;
  if (!id) {
    const base =
      ($('nft')
        .value.toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28) || 'info') +
      '-' +
      todayJkt().slice(5).replace('-', '');
    id = base;
    for (let i = 2; items.some((x) => x.id == id); i++) id = base + '-' + i;
  }
  let n;
  try {
    n = validateNotice(
      {
        id,
        level: document.querySelector('#nfl .on').dataset.v,
        title: $('nft').value.trim(),
        body: $('nfb').value.trim(),
        lines: [...document.querySelectorAll('#nfn .on')].map((b) => b.dataset.v),
        from: $('nff').value,
        until: $('nfu').value,
      },
      LK,
    );
  } catch (err) {
    nkMsg(
      /rentang/.test(err.message)
        ? 'Tanggal "Sampai" harus sesudah tanggal mulai.'
        : 'Periksa lagi isian: judul wajib diisi.',
    );
    return;
  }
  const k = items.findIndex((x) => x.id == old);
  if (k >= 0) items[k] = n;
  else items.unshift(n);
  if (items.length > 30) return nkMsg('Paling banyak 30 pemberitahuan. Hapus yang lama dulu.');
  nkSave(items);
  nkForm(null);
  nkMsg(old ? 'Perubahan disimpan ke draf.' : 'Pemberitahuan ditambahkan ke draf.');
});
$('nkl').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const it = nkItems();
  if (b.dataset.e) {
    nkForm(it.find((x) => x.id == b.dataset.e));
    $('nkf').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (b.dataset.x) {
    nkSave(it.filter((x) => x.id != b.dataset.x));
    nkMsg('Pemberitahuan dihapus dari draf.');
  }
});
const nkJson = () => noticesJson(nkItems(), todayJkt());
$('nkc').onclick = async () => {
  try {
    await navigator.clipboard.writeText(nkJson());
    nkMsg('JSON disalin. Tempel ke data/pemberitahuan.json lalu deploy.');
  } catch (e) {
    nkMsg('Tidak bisa menyalin otomatis di peramban ini. Pakai tombol Unduh.');
  }
};
$('nkd').onclick = () => {
  const u = URL.createObjectURL(new Blob([nkJson()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = u;
  a.download = 'pemberitahuan.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
  nkMsg('Berkas diunduh. Ganti data/pemberitahuan.json dengan berkas ini lalu deploy.');
};
$('nkr').onclick = () => {
  NDR = null;
  try {
    localStorage.removeItem('jkrl_ndraft');
  } catch (e) {}
  nkRender();
  nkForm(null);
  nkMsg('Draf dibuang. Kembali ke isi yang terbit.');
};
{
  const d = LS.get('ndraft', null);
  try {
    NDR = d ? { items: validateNotices(d, LK).items } : null;
  } catch (e) {
    NDR = null;
  }
}
nRender();
loadNotices();
