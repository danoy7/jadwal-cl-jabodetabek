// ===== Pemilih stasiun (bisa dicari, disaring per lintas) =====
let PK = null; // { cb, ex, back }
let PKF = '';
let RECENT = LS.get('recent', []);
if (!Array.isArray(RECENT)) RECENT = [];
RECENT = RECENT.filter(isSt).slice(0, 6);
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

$('pkf').innerHTML =
  `<button class="on" data-f="" type="button">Semua</button>` +
  LK.map(
    (k) =>
      `<button class="chip" data-f="${k}" type="button">${ico(k, 'sm')}${esc(LINES[k].short)}</button>`,
  ).join('');

function pkRow(c) {
  return `<li role="option" tabindex="-1" data-c="${c}"${PK && PK.cur == c ? ' aria-selected="true"' : ''}><span class="nm"><b>${esc(N[c])}</b><small>${esc(scode(c))}</small></span><span class="ics">${dots(c)}${modes(c)}</span></li>`;
}

function pkRender() {
  const q = norm($('pkq').value);
  const ok = (c) =>
    (!PKF || STL[c].includes(PKF)) &&
    (!q || norm(N[c]).includes(q) || norm(c) == q) &&
    !(PK && PK.ex == c);
  let h = '';
  if (!q && !PKF) {
    const r = RECENT.filter(ok);
    if (r.length) h += `<li class="gh">Terakhir dipakai</li>` + r.map(pkRow).join('');
    h += `<li class="gh">Semua stasiun (A-Z)</li>`;
  }
  const list = ALFA.filter(ok).sort((x, y) =>
    q ? +!norm(N[x]).startsWith(q) - +!norm(N[y]).startsWith(q) : 0,
  );
  h += list.map(pkRow).join('');
  if (!list.length) h += `<li class="gh">Stasiun tidak ditemukan</li>`;
  $('pkl').innerHTML = h;
}

function openPicker(title, cur, ex, cb) {
  PK = { cb, ex, cur, back: document.activeElement };
  $('pkt').textContent = title;
  $('pkq').value = '';
  PKF = '';
  $('pkf')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('on', !x.dataset.f));
  $('pk').hidden = false;
  document.body.classList.add('noscroll');
  pkRender();
  setTimeout(() => $('pkq').focus(), 30);
}
function closePicker() {
  $('pk').hidden = true;
  document.body.classList.remove('noscroll');
  if (PK && PK.back) PK.back.focus();
  PK = null;
}
function pickStation(c) {
  if (!PK || !STL[c]) return;
  const cb = PK.cb;
  RECENT = [c, ...RECENT.filter((x) => x != c)].slice(0, 6);
  LS.set('recent', RECENT);
  closePicker();
  cb(c);
}
$('pkq').addEventListener('input', pkRender);
$('pkq').addEventListener('keydown', (e) => {
  if (e.key == 'Enter') {
    e.preventDefault(); // cegah Enter ikut "mengklik" tombol yang menerima fokus kembali
    const f = $('pkl').querySelector('li[data-c]');
    if (f) pickStation(f.dataset.c);
  } else if (e.key == 'ArrowDown') {
    e.preventDefault();
    const f = $('pkl').querySelector('li[data-c]');
    if (f) f.focus();
  }
});
$('pkl').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-c]');
  if (li) pickStation(li.dataset.c);
});
$('pkl').addEventListener('keydown', (e) => {
  const li = e.target.closest('li[data-c]');
  if (!li) return;
  const all = [...$('pkl').querySelectorAll('li[data-c]')];
  const i = all.indexOf(li);
  if (e.key == 'Enter' || e.key == ' ') {
    e.preventDefault();
    pickStation(li.dataset.c);
  } else if (e.key == 'ArrowDown' && all[i + 1]) {
    e.preventDefault();
    all[i + 1].focus();
  } else if (e.key == 'ArrowUp') {
    e.preventDefault();
    (all[i - 1] || $('pkq')).focus();
  }
});
$('pkf').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  PKF = b.dataset.f;
  $('pkf')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('on', x == b));
  pkRender();
});
$('pkx').onclick = closePicker;
$('pk').addEventListener('click', (e) => {
  if (e.target == $('pk')) closePicker();
});
document.addEventListener('keydown', (e) => {
  if (e.key == 'Escape' && !$('pk').hidden) closePicker();
});

// Tombol stasiun: tampilkan nama dan lintas yang singgah.
function setStp(btn, c) {
  btn.dataset.c = c;
  btn.querySelector('b').textContent = N[c];
  btn.querySelector('.ics').innerHTML = dots(c);
  btn.setAttribute('aria-label', btn.querySelector('small').textContent + ': ' + N[c]);
}
