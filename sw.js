// Có mạng thì lấy bản mới nhất, mất mạng thì dùng bản đã lưu.
const CACHE = 'may-film-v16';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/compose.js', 'js/filters.js', 'js/lenses.js', 'js/lut.js', 'js/store.js', 'js/gallery.js', 'js/cull.js', 'js/cameras.js', 'js/sound.js', 'js/install.js', 'js/renderer.js',
  'fonts/barlow-latin.woff2', 'fonts/barlow-vietnamese.woff2', 'fonts/dseg7.woff2', 'icons/180.png', 'icons/192.png', 'icons/logo.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Trang github.io dùng chung kho cache, nên chỉ xoá cache của app này.
  for (const k of await caches.keys()) if (k.startsWith('may-film-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
