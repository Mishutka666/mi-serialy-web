// Страница открывается без интернета. Новая версия сайта — поменять CACHE.
const CACHE = 'mi-serialy-web-0.4', POSTERS = 'mi-serialy-posters';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'net.js', 'db.js', 'katalog.json', 'filmy.json', 'manifest.webmanifest', 'icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mi-serialy-') && x !== CACHE && x !== POSTERS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (['static.tvmaze.com', 'thumb.wikimedia.org', 'upload.wikimedia.org'].includes(u.host)) e.respondWith(poster(e.request));
  else if (u.origin === location.origin) e.respondWith(caches.open(CACHE).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
async function poster(req) {
  const c = await caches.open(POSTERS), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req.url, {mode: 'cors', credentials: 'omit'});
  if (r.ok) { await c.put(req.url, r.clone()); const k = await c.keys(); if (k.length > 900) for (const x of k.slice(0, 100)) await c.delete(x); }
  return r;
}
