// ===== Halaman pengelola (/pengelola): menyusun data/pemberitahuan.json =====
// Halaman ini dijaga sandi oleh middleware.js di Vercel. Tidak ada server penyimpan: hasilnya
// diunduh/disalin lalu di-commit ke src/data/pemberitahuan.json dan di-deploy lewat pull request.
// ADMIN_LINES diisi saat build dari jadwal.json (kode lin -> nama, nama pendek, warna, ikon).
const $ = (id) => document.getElementById(id);
const ADMIN_LK = Object.keys(ADMIN_LINES);
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem('jkrl_' + k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('jkrl_' + k, JSON.stringify(v));
    } catch (e) {}
  },
};
const ico = (k, cls) => {
  const L = ADMIN_LINES[k];
  return `<span class="ic${L.icon.length > 1 ? ' w2' : ''}${cls ? ' ' + cls : ''}" style="--c:${L.color}" title="${esc(L.name)}" aria-label="${esc(L.name)}">${esc(L.icon)}</span>`;
};
let NTC = { updated: '', items: [] }; // yang terbit
let NDR = null; // draf (null = belum ada, sama dengan yang terbit)

function pubRender() {
  const day = todayJkt();
  const act = new Set(activeNotices(NTC.items, day).map((n) => n.id));
  $('npub').innerHTML = NTC.items.length
    ? NTC.items
        .map((n) =>
          nCard(n).replace(
            '<article class="nt',
            `<article class="nt${act.has(n.id) ? '' : ' off'}`,
          ),
        )
        .join('') +
      (NTC.updated
        ? `<p class="n">Diperbarui ${esc(fdate(NTC.updated))}. Kartu pudar = tidak berlaku hari ini.</p>`
        : '')
    : '<p class="n">Belum ada pemberitahuan yang terbit.</p>';
}
async function loadPublished() {
  try {
    const r = await fetch('/data/pemberitahuan.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('status ' + r.status);
    NTC = validateNotices(await r.json(), ADMIN_LK);
  } catch (e) {
    NTC = { updated: '', items: [] };
    $('nkm').textContent =
      'Berkas pemberitahuan yang terbit tidak bisa dibaca; mulai dari draf kosong.';
  }
  pubRender();
  nkRender();
}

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
$('nfn').innerHTML = ADMIN_LK.map(
  (k) => `<button type="button" data-v="${k}">${ico(k, 'xs')}${esc(ADMIN_LINES[k].short)}</button>`,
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
      ADMIN_LK,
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
    NDR = d ? { items: validateNotices(d, ADMIN_LK).items } : null;
  } catch (e) {
    NDR = null;
  }
}
nkForm(null);
loadPublished();
