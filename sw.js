// Network-first static app shell. The version bump invalidates caches created by the
// pre-React prescription-only homepage so visitors receive the current entry point.
const CACHE = 'rx-shell-v3.6.0';
const SHELL = [
  './',
  'index.html',
  'legacy.html',
  'prescription-runtime.html',
  'sw-register.js',
  'css/app.css',
  'css/clinical-refresh.css',
  'css/production-polish.css',
  'css/signature-workspace.css',
  'css/a11y-fixes.css',
  'css/brand-preserving-refinements.css',
  'css/Download Silver Oak Premium CSS.css',
  'css/Download Silver Oak UI Redesign v2.css',
  'css/ux-refinement.css',
  'icons.svg',
  'icon.svg',
  'tooth.svg',
  'manifest.webmanifest',
  'config.js',
  'icon-192.png',
  'icon-512.png',
  'js/core.js',
  'js/form.js',
  'js/pdf.js',
  'js/send.js',
  'js/lists.js',
  'js/lock.js',
  'js/reports.js',
  'js/cloud.js',
  'js/main.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(SHELL.map(path => cache.add(path).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("rx-shell-") && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => undefined);
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        return (await caches.match('index.html')) || Response.error();
      }
      return Response.error();
    }),
  );
});
