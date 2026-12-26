// Payesh PWA Service Worker (GitHub Pages / Cloudflare Pages safe)
// CRITICAL:
// 1) On activate, ONLY delete old `payesh-shell-*` caches — NEVER delete `payesh-tinyasr-models-*`
//    or any other user-downloaded offline model cache!
// 2) Do NOT call skipWaiting() automatically during install so an update never forces a surprise
//    mid-session reload while the user is editing tasks or waiting for storage to flush.

const CACHE_NAME = 'payesh-shell-v8';
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './config.js',
  './catch_error.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          SHELL_FILES.map((url) =>
            fetch(new Request(url, { cache: 'no-cache' }))
              .then((res) => (res.ok ? cache.put(url, res) : null))
              .catch(() => null)
          )
        )
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // ONLY prune previous shell caches; preserve TinyASR & all downloaded model caches!
            .filter((key) => key.startsWith('payesh-shell-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Never cache Supabase, Edge Functions, HuggingFace model files (managed by tinyAsrEngine), or external APIs
  if (
    url.origin !== self.location.origin ||
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/auth/v1/') ||
    url.pathname.includes('/functions/v1/')
  ) {
    return;
  }

  event.respondWith(
    fetch(new Request(req, { cache: 'no-cache' }))
      .then((networkRes) => {
        if (networkRes && networkRes.ok) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const fallback = (await caches.match('./index.html')) || (await caches.match('./'));
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});
