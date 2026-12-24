const CACHE_NAME = 'family-cashback-v9';
const SCOPE_URL = new URL('./', self.location.href).href;
const INDEX_URL = new URL('./index.html', self.location.href).href;
const APP_SHELL_URLS = [
  './',
  './index.html',
  './manifest.json?v=7',
  './icons/favicon.png?v=5',
  './icons/icon-192.png?v=5',
  './icons/icon-512.png?v=5',
  './icons/icon-maskable-512.png?v=5',
  './icons/apple-touch-icon.png?v=5',
].map((relPath) => new URL(relPath, self.location.href).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL_URLS.map(async (url) => {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (response && response.ok) {
            await cache.put(url, response);
          }
        })
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

function isDevPath(pathname) {
  return (
    pathname.includes('/@vite') ||
    pathname.includes('/@react-refresh') ||
    pathname.includes('/node_modules/') ||
    pathname.includes('/src/')
  );
}

function isHashedAssetPath(pathname) {
  return pathname.includes('/assets/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Не перехватываем внешние API (Supabase, Gemini и т.д.)
  if (url.origin !== self.location.origin) return;
  // Не мешаем HMR в режиме разработки
  if (isDevPath(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedIndex = await caches.match(INDEX_URL);
          if (cachedIndex) return cachedIndex;
          const cachedScope = await caches.match(SCOPE_URL);
          if (cachedScope) return cachedScope;
          return new Response('Нет подключения к сети', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Хэшированные ассеты Vite неизменяемы — Cache-First без лишней ревалидации
  if (isHashedAssetPath(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }

  // Остальные same-origin GET (иконки, манифест) — Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      return networkFetch;
    })
  );
});
