// Vercel Routing Middleware: menjaga halaman pengelola (/pengelola) dengan nama pengguna dan sandi.
// Kredensial diambil dari Environment Variables proyek di Vercel:
//   ADMIN_USER      nama pengguna pengelola
//   ADMIN_PASSWORD  sandi, minimal 12 karakter
// Bila belum diatur, halaman pengelola tertutup (503), bukan terbuka. Hanya jalur /pengelola yang
// melewati middleware ini; aplikasi penumpang tetap statis dan dilayani langsung oleh CDN.
import { createHash, timingSafeEqual } from 'node:crypto';

export const config = { matcher: ['/pengelola', '/pengelola/:path*'] };

const MIN_PASSWORD = 12;
const FAIL_DELAY_MS = 600; // memperlambat tebak-tebakan sandi

// Pembandingan waktu-konstan: hash dulu agar panjang berbeda tidak membocorkan informasi.
const digest = (s) => createHash('sha256').update(String(s), 'utf8').digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

const plain = (status, text, extra = {}) =>
  new Response(text, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });

// Mengurai header "Authorization: Basic base64(user:pass)". Mengembalikan null bila tidak sah.
export function parseBasic(header) {
  const m = /^Basic\s+([A-Za-z0-9+/]+={0,2})$/i.exec(header || '');
  if (!m || m[1].length > 1024) return null;
  const raw = Buffer.from(m[1], 'base64').toString('utf8');
  const i = raw.indexOf(':');
  return i > 0 ? { user: raw.slice(0, i), pass: raw.slice(i + 1) } : null;
}

export default async function middleware(request, env = process.env) {
  const user = env.ADMIN_USER || '';
  const pass = env.ADMIN_PASSWORD || '';
  if (!user || pass.length < MIN_PASSWORD) {
    return plain(
      503,
      'Menu pengelola belum diaktifkan. Atur ADMIN_USER dan ADMIN_PASSWORD (minimal 12 karakter) ' +
        'di Vercel: Settings > Environment Variables, lalu deploy ulang.',
    );
  }
  const cred = parseBasic(request.headers.get('authorization'));
  if (cred) {
    // Bitwise & agar kedua pembandingan selalu dijalankan.
    if (same(cred.user, user) & same(cred.pass, pass)) return; // lanjut ke berkas statis
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
  }
  return plain(401, 'Perlu login pengelola.', {
    'WWW-Authenticate': 'Basic realm="Pengelola Jadwal KRL", charset="UTF-8"',
  });
}
