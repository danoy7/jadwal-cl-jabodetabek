// Service worker lama (mode offline) dinonaktifkan. Berkas ini sengaja dipertahankan agar
// perangkat yang pernah memasangnya otomatis menghapus dirinya dan seluruh cache.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => c.navigate(c.url))),
  );
});
