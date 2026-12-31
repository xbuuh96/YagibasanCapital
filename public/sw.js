/* Yagibasan Capital — minimaler, sicherer Service Worker
 * STRIKTE REGEL: /api/*, Non-GET und Fremd-Origins werden NIEMALS gecacht!
 */
const CACHE_NAME = 'yc-static-v1';
const PRECACHE_URLS = [
  '/',
  '/manifest.json',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/static/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/fonts/') ||
    pathname === '/favicon.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/manifest.json'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Non-GET Requests niemals anfassen
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Fremd-Origins niemals cachen
  if (url.origin !== self.location.origin) return;

  // STRIKT: Alle /api/*-Requests (Börsenkurse, FX, Spot, ISIN-Resolver) network-only!
  if (url.pathname.startsWith('/api/')) return;

  // Service Worker selbst nicht aus dem Cache bedienen
  if (url.pathname === '/sw.js') return;

  // HTML / Navigation: network-first, Fallback auf gecachte Startseite nur bei Offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Statische Assets: stale-while-revalidate
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => undefined);
        return cached || (await networkPromise) || Response.error();
      })
    );
  }
});
