const CACHE_NAME = 'team-okr-v72';
const CORE_ASSETS = ['/', '/manifest.webmanifest', '/icon-192.png?v=6', '/icon-512.png?v=6', '/icon-maskable-192.png?v=6', '/icon-maskable-512.png?v=6', '/apple-touch-icon.png?v=6', '/opener/morning.webp', '/opener/day.webp', '/opener/evening.webp', '/opener/night.webp', '/bg/bg_default.webp'];
// v20: /skins/*_sheet.webp(360° 스킨 시트, v28 기준 100장 ~70.1MB)는 install 단계 사전 캐시(precache)에 절대 넣지 않는다.
//      장착한 스킨 1장(~0.7MB)만 화면에서 요청될 때 아래 fetch 핸들러가 런타임 lazy 캐시에 담는다.

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => caches.open(CACHE_NAME).then((cache) => cache.addAll(['/', '/manifest.webmanifest']))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match(event.request)));
});
