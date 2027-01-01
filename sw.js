// Network-first static app shell. Patient records remain in the authenticated
// clinical runtime and Supabase; this cache contains only same-origin application assets.
const CACHE = 'rx-shell-v3.12.0';
const SHELL = [
  './',
  'index.html',
  'legacy.html',
  'prescription-runtime.html',
  'sw-register.js',
  'css/base.css',
  'css/clinical-components.css',
  'css/workspace-visuals.css',
  'css/prescription-workspace.css',
  'css/theme.css',
  'css/layout.css',
  'css/accessibility.css',
  'css/interactions.css',
  'css/brand-theme.css',
  'css/tokens.css',
  'css/refinement.css',
  'icons.svg',
  'icon.svg',
  'tooth.svg',
  'manifest.webmanifest',
  'config.js',
  'icon-192.png',
  'icon-512.png',
  'js/core.js',
  'js/language.js',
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
      .then(keys => Promise.all(keys.filter(key => key.startsWith('rx-shell-') && key !== CACHE).map(key => caches.delete(key))))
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
