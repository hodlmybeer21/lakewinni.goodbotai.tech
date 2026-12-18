/* Winni Nav: only the local shell and shipped data belong in CacheStorage. */
const CACHE_NAME = 'winni-nav-v6';
const PRECACHE = [
  '/', '/deck.css', '/deck.js', '/helm.css', '/helm.js', '/lake.js', '/lake.css',
  '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png',
  '/data/winni-routes.json', '/data/winni-buoys.json',
  '/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet/images/layers.png', '/vendor/leaflet/images/layers-2x.png',
  '/vendor/leaflet/images/marker-icon.png', '/vendor/leaflet/images/marker-icon-2x.png',
  '/vendor/leaflet/images/marker-shadow.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE.map(path =>
      new Request(new URL(path, self.location.origin), { cache: 'reload' })
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(key => key.startsWith('winni-nav-') && key !== CACHE_NAME);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  // Keep the in-app update button working without closing every tab.
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Pass tiles, bathymetry and everything outside the allowlist straight through.
  if (url.origin !== self.location.origin) return;
  const key = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!PRECACHE.includes(key)) return;
  event.respondWith(networkFirst(req, key));
});

async function networkFirst(request, key) {
  let response;
  try {
    response = await fetch(request, { cache: 'no-cache' });
  } catch (error) {
    const cached = await (await caches.open(CACHE_NAME)).match(key);
    if (cached) return cached;
    throw error;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    if (!response.ok) return (await cache.match(key)) || response;
    await cache.put(key, response.clone());
  } catch {
    // CacheStorage may be unavailable or full; keep the live response.
  }
  return response;
}