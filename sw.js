/* Wolflano uygulaması (ana ekrana eklenen site) — 2026-11-30
   Bilerek sade: sayfalar ve veriler her zaman internetten gelir (eski fiyat/ürün gösterilmez).
   Yalnız internet yokken sayfa açılmak istenirse küçük bir "bağlantı yok" sayfası gösterilir. */
const SURUM = 'wf-uygulama-1';
const CEVRIMDISI = '/cevrimdisi.html';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll([CEVRIMDISI, '/img/app/ikon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SURUM).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(CEVRIMDISI)));
});
