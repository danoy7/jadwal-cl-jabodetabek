# Kebijakan Keamanan

## Melaporkan celah keamanan

Laporkan secara pribadi lewat GitHub Security Advisories:
https://github.com/danoy7/jadwal-krl/security/advisories/new

Mohon jangan membuka issue publik untuk celah yang belum diperbaiki. Laporan akan ditanggapi dalam
7 hari. Alamat yang sama tercantum di `/.well-known/security.txt` situs.

Versi yang didukung: hanya versi yang sedang di-deploy (cabang `main`).

## Model ancaman

Aplikasi adalah situs **statis** (HTML, CSS, JavaScript, JSON) di Vercel. Tidak ada server aplikasi,
basis data, akun pengguna, sandi, atau data pribadi yang dikirim ke mana pun.

| Ancaman | Status | Perlindungan |
| --- | --- | --- |
| SQL / NoSQL injection | Tidak berlaku | Tidak ada basis data atau kueri. Data = berkas JSON statis yang hanya dibaca. Diuji di `tests/security.test.js`. |
| Command injection, RCE di server | Diminimalkan | Satu-satunya kode server adalah `middleware.js` untuk `/pengelola`: hanya memeriksa sandi, tanpa basis data, berkas, atau perintah sistem. |
| Akses menu pengelola tanpa izin | Dimitigasi | `/pengelola` dijaga HTTP Basic Auth lewat Vercel Routing Middleware; kredensial di Environment Variables (`ADMIN_USER`, `ADMIN_PASSWORD` ≥ 12 karakter), dibandingkan waktu-konstan, jeda 0,6 dtk tiap gagal, `no-store` + `noindex`. Tanpa kredensial halaman tertutup (503). Selalu lewat HTTPS (HSTS). |
| XSS (skrip disisipkan) | Dimitigasi | CSP `script-src 'self'`, `script-src-attr 'none'`, tanpa `eval`; semua teks data lewat `esc()`; pemberitahuan divalidasi per kolom dan ditampilkan sebagai teks; masukan `#r=` dan `localStorage` dicek terhadap kode stasiun sah (termasuk menolak `__proto__`). Diuji di e2e. |
| Clickjacking | Dimitigasi | `frame-ancestors 'none'`, `X-Frame-Options: DENY`. |
| Data jadwal diubah/rusak di jalan | Dimitigasi | HTTPS + HSTS; SHA-256 di `version.json` dicek sebelum data dipakai; validasi fail-closed (`validate.js`). |
| Pemberitahuan palsu | Dimitigasi | Hanya berkas `data/pemberitahuan.json` di hosting sendiri yang dibaca. Menu pengelola hanya membuat draf lokal; mengubah isi untuk semua orang butuh akses deploy (Vercel/GitHub). Lindungi akun itu dengan 2FA. |
| Kebocoran data pengguna | Tidak ada data | Rute favorit dan riwayat hanya di `localStorage` perangkat. `Referrer-Policy: no-referrer`. |
| DDoS / lonjakan pengguna | Ditangani CDN | Semua berkas statis dan di-cache di CDN Vercel; tidak ada titik tunggal yang bisa kewalahan. |
| Rantai pasok (paket npm) | Diminimalkan | Tanpa dependensi runtime; paket dev hanya untuk build/uji. |

## Header HTTP

Dibuat dari satu sumber, `scripts/headers.js`, ke `vercel.json` dan `_headers`:
CSP ketat, HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
`Cross-Origin-Resource-Policy`, `Origin-Agent-Cluster`, `X-Permitted-Cross-Domain-Policies`.

Periksa setelah deploy, misalnya di https://securityheaders.com atau
https://developer.mozilla.org/en-US/observatory.

## Hal yang tetap perlu dijaga pemilik

- Aktifkan 2FA di akun GitHub dan Vercel (siapa pun yang bisa deploy bisa mengubah isi situs).
- Pakai sandi pengelola acak dan panjang; ganti bila pernah dibagikan. Basic Auth tidak punya
  batas percobaan bawaan, jadi panjang sandi adalah perlindungan utamanya.
- Jangan menambah skrip pihak ketiga tanpa memperbarui CSP dan meninjau risikonya.
- Jalankan `npm test` dan `npm run test:e2e` sebelum deploy.
