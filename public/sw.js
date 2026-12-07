// Escale — service worker : rend l'appli installable et l'ouvre même sans réseau.
// Stratégie « réseau d'abord » : on sert toujours la dernière version, le cache ne sert qu'en secours.
// Seules nos propres pages sont mises en cache ; Firebase (données, connexion) n'est jamais intercepté.
const CACHE = 'escale-v1';
const SHELL = ['/app/', '/app.js', '/styles.css', '/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/demo/') || url.pathname.startsWith('/__/')) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('/app/') : Response.error()))
  );
});
