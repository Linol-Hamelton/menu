// sw.js — финальная версия с офлайн-страницей
const CACHE_NAME = "labus-v4";
const DYNAMIC_CACHE = "labus-dynamic-v4";
const OFFLINE_URL = '/offline.html';   // добавляем офлайн-страницу

// 1. Расширяем APP_SHELL офлайн-страницей и её ресурсами
const APP_SHELL = [
  "/",
  OFFLINE_URL,                          // ← новое
  "/css/fa-styles.css",
  "/css/account-styles.css",
  "/css/fa-purged.css",
  "/fonts/Inter-SemiBold.woff2",
  "/fonts/proxima-nova-medium.woff2",
  "/fonts/Magistral-Medium.woff2",
  "/js/app.js",
  "/js/cart.js",
  "/js/security.js",
  "/js/account.js",
  "/js/ws-orders.js",
  "/js/version-checker.js",
  "/js/pwa-install.js",
  "/icons/favicon.ico",
  "/manifest.json",
  "/version.json",
];

// 2. Установка – без изменений (кэшируем APP_SHELL)
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        console.log("Кэшируем основные файлы");
        return cache.addAll(APP_SHELL);
      })
      .then(() => self.skipWaiting())
  );
});

// 3. Активация – без изменений
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && cacheName !== DYNAMIC_CACHE) {
              console.log("Удаляем старый кэш:", cacheName);
              return caches.delete(cacheName);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// 4. FETCH — добавляем только офлайн-страницу, всё остальное оставляем
self.addEventListener('fetch', (event) => {
  // 1. Пропускаем не-GET и chrome-extension
  if (event.request.method !== 'GET' ||
      event.request.url.startsWith('chrome-extension://')) {
    return;
  }

    // 2. Исключаем POST-запросы на customer_orders.php
  if (
    event.request.method === 'POST' &&
    event.request.url.includes('customer_orders.php')
  ) {
    return; // отдаём браузеру, SW не мешает
  }

  // Специфичные правила (без изменений)
  if (event.request.url.includes('version.json')) {
    event.respondWith(
      fetch(event.request)
        .then(r => r)
        .catch(() =>
          caches.match(event.request) ||
          new Response(JSON.stringify({ version: '1.0.0' }), {
            headers: { 'Content-Type': 'application/json' }
          })
        )
    );
    return;
  }

  if (event.request.url.includes('/api/') ||
      event.request.url.includes('/auth/')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Главное: «Сеть сначала, кэш/офлайн потом»
  event.respondWith(
    fetch(event.request)
      .then(networkResponse => {
        const responseToCache = networkResponse.clone();
        if (networkResponse.status === 200 &&
            !event.request.url.includes('/api/') &&
            !event.request.url.includes('/auth/')) {
          caches.open(DYNAMIC_CACHE)
            .then(cache => cache.put(event.request, responseToCache));
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(event.request)
          .then(cached => cached || caches.match(OFFLINE_URL))
      )
  );
});

// 5. Обработка сообщений — без изменений
self.addEventListener('message', (event) => {
  if (event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data.type === 'CLEAR_CACHE') {
    caches.keys()
      .then(names => Promise.all(names.map(n => caches.delete(n))))
      .then(() => console.log('Все кэши очищены'));
  }
});