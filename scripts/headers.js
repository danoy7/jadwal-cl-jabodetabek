// Sumber tunggal header HTTP: dipakai build (vercel.json, _headers, meta CSP) dan server uji lokal.
export const CSP = {
  'default-src': ["'self'"],
  'script-src': ["'self'"], // tanpa inline script dan tanpa eval
  'style-src': ["'self'", "'unsafe-inline'"], // atribut style dipakai kartu dan peta SVG
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'"],
  'frame-src': ["'none'"],
  'media-src': ["'none'"],
  'object-src': ["'none'"],
  'script-src-attr': ["'none'"], // tolak penangan on*= meski ada celah penyisipan HTML
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'upgrade-insecure-requests': [],
};
const FRAME = { 'frame-ancestors': ["'none'"] }; // tidak berlaku di <meta>, hanya di header

const csp = (o) =>
  Object.entries(o)
    .map(([k, v]) => (v.length ? `${k} ${v.join(' ')}` : k))
    .join('; ');
export const cspHeader = () => csp({ ...CSP, ...FRAME });
export const cspMeta = () => csp(CSP);

export const SECURITY = {
  'Content-Security-Policy': cspHeader(),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), ' +
    'accelerometer=(), gyroscope=(), magnetometer=(), display-capture=(), browsing-topics=()',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

const IMMUTABLE = 'public, max-age=31536000, immutable';
export function cacheControl(path) {
  if (path === '/pengelola' || path.startsWith('/pengelola/')) return 'no-store';
  if (path === '/data/version.json') return 'no-cache';
  if (path === '/sw.js') return 'no-cache';
  if (path.startsWith('/assets/') || /^\/data\/jadwal\..+\.json$/.test(path)) return IMMUTABLE;
  return 'no-cache';
}

// Aturan header bersama untuk vercel.json.
const vercelHeaders = () => [
  {
    source: '/(.*)',
    headers: Object.entries(SECURITY).map(([key, value]) => ({ key, value })),
  },
  { source: '/(index.html)?', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: IMMUTABLE }] },
  { source: '/data/version.json', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  {
    source: '/data/pemberitahuan.json',
    headers: [{ key: 'Cache-Control', value: 'no-cache' }],
  },
  {
    source: '/.well-known/security.txt',
    headers: [{ key: 'Content-Type', value: 'text/plain; charset=utf-8' }],
  },
  {
    source: '/data/(jadwal\\..*\\.json)',
    headers: [{ key: 'Cache-Control', value: IMMUTABLE }],
  },
  { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  {
    source: '/pengelola/:path*',
    headers: [
      { key: 'Cache-Control', value: 'no-store' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ],
  },
];

// dist/vercel.json: untuk deploy dengan Root Directory = dist (tanpa build di Vercel).
export const vercelJson = () => JSON.stringify({ headers: vercelHeaders() }, null, 2) + '\n';

// vercel.json di akar repo: Vercel membangun sendiri dari sumber (npm run build) lalu
// menyajikan dist/ dengan header yang sama. Dibuat ulang oleh build; tes memastikan selalu sinkron.
export const rootVercelJson = () =>
  JSON.stringify(
    {
      $schema: 'https://openapi.vercel.sh/vercel.json',
      framework: null,
      installCommand: 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund',
      buildCommand: 'npm run build',
      outputDirectory: 'dist',
      cleanUrls: false,
      trailingSlash: false,
      headers: vercelHeaders(),
    },
    null,
    2,
  ) + '\n';

export const headersFile = () => {
  const sec = Object.entries(SECURITY)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n');
  return (
    `/*\n${sec}\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n` +
    `/assets/*\n  Cache-Control: ${IMMUTABLE}\n/data/version.json\n  Cache-Control: no-cache\n/data/pemberitahuan.json\n  Cache-Control: no-cache\n` +
    `/data/jadwal.*\n  Cache-Control: ${IMMUTABLE}\n/sw.js\n  Cache-Control: no-cache\n`
  );
};
