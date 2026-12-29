// Offline app shell. Network-first so a new deploy is picked up on the next load;
// the cache is only used when the network fails. Patient data never passes through here
// (the database lives on supabase.co, which is cross-origin and ignored by this worker).
const CACHE = 'rx-shell-v3.5.0';   // was v3.0.0 — bump because SHELL changed
const SHELL = ['./', 'index.html', 'legacy.html',
  'css/app.css', 'css/clinical-refresh.css', 'css/production-polish.css',
  'css/signature-workspace.css',
  'css/a11y-fixes.css', 'css/brand-preserving-refinements.css',
  'css/Download Silver Oak Premium CSS.css', 'css/Download Silver Oak UI Redesign v2.css', 'css/ux-refinement.css',
  'icons.svg', 'icon.svg', 'tooth.svg', 'manifest.webmanifest', 'config.js', 'icon-192.png', 'icon-512.png',
  'js/core.js', 'js/form.js', 'js/pdf.js', 'js/send.js', 'js/lists.js',
  'js/lock.js', 'js/reports.js', 'js/cloud.js', 'js/main.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});