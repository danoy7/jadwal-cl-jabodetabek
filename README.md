# Jadwal KRL Jabodetabek · Semua Lintas Commuter Line

Aplikasi web satu halaman (bahasa Indonesia) berisi jadwal KAI Commuter **semua lintas** berdasarkan Gapeka 2026 (update 3 Desember 2026): Commuter Line Bogor, Bekasi, Rangkasbitung, Tangerang, dan Tanjung Priok. Penerus aplikasi Jadwal Commuter Line Bekasi dengan arsitektur yang sama (core murni + UI, data terpisah berhash, CSP ketat, hemat kuota, sengaja tidak offline).

Fitur:

- **Cari Rute** antarstasiun di lintas mana pun. Bila tidak ada KA langsung, aplikasi menyusun rute dengan **pindah KA** (maksimal 2 kali, minimal 4 menit untuk pindah peron), lengkap dengan stasiun transit dan waktu tunggu. Mode "harus tiba paling lambat" dan tautan rute (`#r=BKS-THB`).
- **Per Stasiun**: "Berangkat terdekat" (papan keberangkatan langsung per lin dan arah) dan "Jadwal seharian" (dibuka dari KA berikutnya, dengan lompatan per jam).
- **Peta Rute**: mengikuti tata letak Peta Rute Jabodetabek KAI Commuter (kapsul stasiun transit, kode stasiun seperti B9/C13, stasiun nonaktif pudar, jalur KA Bandara sebagai penanda), dengan perkiraan posisi KA (bukan GPS), zoom, dan saringan per lintas.
- **Tampilan** datar bergaya rambu stasiun: permukaan polos bergaris tipis tanpa bayangan, biru transit untuk aksi, dan warna lin hanya sebagai informasi (ikon, garis perjalanan, batang). Terang dan gelap mengikuti perangkat; semua warna dan radius diatur lewat variabel di `src/css/base.css`. Ikon layanan bercincin: B, C, R, T, TP, A, M, S, BK, CB.
- **Lintas**: jumlah KA, KA pertama/terakhir per arah, daftar stasiun termasuk cabang.
- **Jenis hari**: KA berakhiran F batal pada Sabtu, Minggu, dan Libur Nasional. Dipilih otomatis dari tanggal, termasuk libur nasional (daftar `HOLIDAYS` di `src/js/core/time.js`, dari SKB 3 Menteri 2026 dan 2027; cuti bersama tetap hari kerja). Perbarui daftar itu setiap SKB baru terbit.
- Full Racket dan KA yang berganti nomor (mis. 2115 → 5776 di Duri) ditampilkan sebagai satu perjalanan "tetap di kereta".

## Deploy

Langkah lengkap dari membuat repo GitHub, pull request, sampai deploy ke Vercel ada di `DEPLOY.md`.

## Struktur

```
src/
  index.html            kerangka halaman ({{CSS_URL}}, {{JS_URL}}, {{LOGO_URL}}, {{CSP}} diisi saat build)
  data/
    jadwal.json         lintas, pola lintasan, stasiun, jarak, Full Racket, lanjutan, KA batal libur, baris Gapeka
    transit.json        moda lain per stasiun (MRT, LRT, KA Bandara)
    peta.json           koordinat skematik peta (dibuat oleh tools/layout.py)
  js/core/              logika murni tanpa DOM, diuji otomatis
    data.js  time.js  trips.js  fare.js  route.js  board.js  position.js  validate.js  escape.js
  js/ui/                lapisan tampilan: util, picker, cari, stasiun, peta, lintas, nav
  css/                  base, components, board, map
tools/                  extract.py (PDF -> tabel), convert.py (tabel -> jadwal.json), layout.py (peta)
public/                 manifest, ikon, sw.js (kill-switch)
scripts/                build.js, headers.js, serve.js
tests/                  uji unit (node:test) dan e2e (Playwright)
```

## Perintah

| Perintah           | Fungsi                                                       |
| ------------------ | ------------------------------------------------------------ |
| `npm run build`    | membuat `dist/` (kerangka HTML, aset berhash, data terpisah) |
| `npm run serve`    | melayani `dist/` di http://127.0.0.1:8080                    |
| `npm test`         | uji unit logika inti dan validasi data                       |
| `npm run test:e2e` | uji di browser sungguhan (jalankan build dulu)               |
| `npm run lint`     | ESLint                                                       |
| `npm run check`    | lint, tes, lalu build                                        |
| `npm run peta`     | membuat ulang `src/data/peta.json` dari `tools/layout.py`    |

## Format data

Baris Gapeka: `<no KA> <pola> <stasiun awal> <jam HHMM atau Ls ...>`, misalnya `1125 B1 DP 0405 0409 ... Ls ... 0504`.
`patterns` berisi urutan stasiun tiap pola (per lintas dan arah); jam di baris dipetakan berurutan mulai dari stasiun awal. `Ls` berarti KA tidak berhenti. Jam yang lebih kecil dari sebelumnya berarti lewat tengah malam.

## Memperbarui Gapeka dari PDF KAI Commuter

```
python3 -I tools/extract.py Jadwal.pdf /tmp/raw.json     # butuh pdfplumber
python3 -I tools/convert.py /tmp/raw.json src/data/jadwal.json
npm test && npm run build
```

`extract.py` membaca posisi setiap jam di halaman dan memetakannya ke kolom stasiun terdekat, sehingga sel kosong (stasiun yang tidak dilalui) tidak menggeser data. `convert.py` memeriksa jam tidak mundur, relasi cocok dengan stasiun awal/akhir, dan setiap ruas punya jarak. Bila jumlah KA berubah, sesuaikan angka di `tests/data.test.js`, `tests/build.test.js`, dan `tests/boot.test.js`.

Cukup unggah dua berkas baru: `dist/data/jadwal.<hash>.json` dan `dist/data/version.json`.

Catatan dari PDF update 3 Desember 2026:

- KA 1175F tertulis relasi `Clt - Jakk`, tetapi jamnya mulai dari kolom Bogor (06.11). Aplikasi mengikuti jam di tabel.
- KA 5707 tertulis relasi `Mri-Ak`, tetapi ada jam di Kampung Bandan (06.44). Aplikasi mengikuti jam di tabel.
- Catatan lanjutan KA Tangerang tercetak di antara dua baris; pasangannya ditetapkan di `convert.py` (2115 → 5776, 5747 → 2124).

## Pemberitahuan (info gangguan, perubahan jadwal)

Pemberitahuan dibaca dari `data/pemberitahuan.json` setiap aplikasi dibuka (nama tetap, tanpa cache
lama). Tampil sebagai spanduk di Cari Jadwal, angka pada ikon lonceng, dan daftar di halaman
Pemberitahuan. Hanya yang berlaku pada tanggal hari ini (WIB) yang tampil; Gangguan dan Penting di atas.

Cara memperbarui:

1. Buka `/pengelola` (mis. `https://jadwal-cl-jabodetabek.vercel.app/pengelola`) dan masuk dengan
   nama pengguna dan sandi pengelola. Halaman ini tidak ditautkan dari aplikasi penumpang.
2. Tambah, ubah, atau hapus pemberitahuan (judul, isi, tingkat Info/Penting/Gangguan, lin terkait,
   tanggal berlaku). Perubahan tersimpan sebagai draf di perangkat itu saja.
3. Ketuk **Unduh pemberitahuan.json** (atau **Salin JSON**).
4. Ganti `src/data/pemberitahuan.json` di proyek lalu deploy (`npm run build`). Bisa juga langsung
   mengganti `data/pemberitahuan.json` di hosting tanpa build ulang.

Login pengelola dijaga `middleware.js` (Vercel Routing Middleware, HTTP Basic Auth). Atur di Vercel:
Settings → Environment Variables → `ADMIN_USER` dan `ADMIN_PASSWORD` (minimal 12 karakter) untuk
Production dan Preview, lalu deploy ulang. Tanpa keduanya, `/pengelola` tertutup (503). Menu
pengelola tetap tidak bisa mengubah apa yang dilihat orang lain sampai berkasnya di-deploy.

Mencoba lokal: `ADMIN_USER=admin ADMIN_PASSWORD=sandi-panjang-sekali npm run serve`, lalu buka
http://127.0.0.1:8080/pengelola. Isi divalidasi ketat (`src/js/core/notice.js`) dan selalu ditampilkan sebagai teks.

## Daftar Lin dan headway

Daftar Lin menghitung headway (selang antar-KA) dari Gapeka, per lin dan arah
(`src/js/core/headway.js`): rata-rata dan selang terlama untuk sibuk pagi 06.00–09.00, siang
10.00–15.00, sibuk sore 16.00–19.00, dan malam 20.00–24.00, ditambah grafik jumlah KA per jam.

Supaya transparan:

- Bawaannya dihitung di stasiun yang paling banyak keberangkatan KA lin itu, dan nama stasiunnya
  selalu ditulis ("Dihitung di St. Citayam: 181 dari 194 KA arah ini berangkat dari sini").
- Pengguna bisa memilih stasiun lain. Di stasiun ujung (mis. Bogor untuk arah Bogor) yang dihitung
  adalah kedatangan.
- Daftar relasi (stasiun awal → akhir) menunjukkan jumlah KA tiap relasi dan menandai relasi yang
  tidak lewat stasiun hitung, mis. KA Depok → Jakarta Kota tidak terhitung di Citayam.

## Jaringan, kuota, dan banyak pengguna sekaligus

Aplikasi ini sepenuhnya statis: tidak ada server aplikasi, basis data, atau API yang bisa kewalahan.
Semua berkas dilayani CDN Vercel dari lokasi terdekat pengguna, jadi lonjakan pengguna (jam sibuk,
gangguan besar) ditangani CDN, bukan oleh satu server.

- Kunjungan pertama sekitar 65 KB terkompresi (data jadwal ~32 KB).
- Aset dan data jadwal berhash di-cache satu tahun (`immutable`): dari browser yang sama tidak
  diminta lagi sampai Gapeka/aplikasi berubah.
- `index.html`, `version.json` (~100 byte), dan `pemberitahuan.json` divalidasi ulang dengan ETag
  (`no-cache`); bila tidak berubah, jawabannya 304 tanpa isi.
- Pencarian rute, papan, peta, dan headway dihitung di perangkat pengguna, tidak ada beban di server.
- Tab yang lama terbuka hanya mengecek `version.json` paling sering tiap 30 menit.

Header cache dan keamanan dibuat dari `scripts/headers.js` menjadi `dist/vercel.json` dan `dist/_headers`.

## Keamanan

Ringkasnya (rincian di `SECURITY.md`):

- **SQL injection tidak berlaku**: tidak ada basis data, server, atau kueri. Data hanya berkas JSON
  statis yang dibaca, divalidasi ketat (fail-closed), dan tidak pernah dieksekusi.
- **XSS**: CSP ketat (`script-src 'self'`, `script-src-attr 'none'`, tanpa `eval`/inline script),
  semua teks data lewat `esc()`, masukan alamat (`#r=`) dan `localStorage` dicek terhadap kode stasiun
  yang sah (termasuk menolak `__proto__`).
- **Clickjacking & penyusupan bingkai**: `frame-ancestors 'none'` dan `X-Frame-Options: DENY`.
- **Data rusak/diubah**: hash SHA-256 jadwal dicek sebelum dipakai; pemberitahuan divalidasi per kolom.
- **Transport**: HSTS satu tahun, `upgrade-insecure-requests`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` mematikan kamera, mikrofon, lokasi, dll.
- **Rantai pasok**: tidak ada dependensi runtime; npm hanya untuk alat uji.
- **Pelaporan celah**: `/.well-known/security.txt`.

## Batasan

- Jarak dan tarif adalah perkiraan (jarak terpendek di jaringan; beberapa ruas, seperti Maja–Rangkasbitung dan lintas Tanjung Priok, memakai nilai perkiraan).
- Posisi KA di peta adalah perkiraan dari Gapeka, bukan GPS. Peta skematik, bukan skala geografis.
- Gangguan dan keterlambatan hari ini tidak tampil.
- Daftar libur nasional diisi manual sampai akhir 2027; tambahkan tahun berikutnya setelah SKB terbit.
