// ===== Pemberitahuan untuk penumpang =====
// Sumber: data/pemberitahuan.json (nama tetap, tanpa cache lama). Penyusunan pemberitahuan ada di
// halaman terpisah /pengelola yang dijaga sandi (lihat middleware.js dan src/js/admin/pengelola.js).
let NTC = { updated: '', items: [] }; // yang terbit
// Ikon pengeras suara untuk spanduk pengumuman.
const MEGA =
  '<svg viewBox="0 0 24 24"><path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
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
}
$('nbt').onclick = () => showV('vn');
$('nban').addEventListener('click', () => showV('vn'));

nRender();
loadNotices();
