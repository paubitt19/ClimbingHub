const CACHE = 'climbinghub-__HASH__', OCR = 'ch-ocr-7', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('climbinghub-') && k !== CACHE) || (k.startsWith('ch-ocr-') && k !== OCR)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Text recognition is large, so it is stored only once it has been used.
  if (u.pathname.includes('/ocr/')) return e.respondWith(caches.open(OCR).then(async c => (await c.match(e.request, { ignoreVary: true })) || fetch(e.request).then(r => { if (r.ok) void c.put(e.request, r.clone()); return r; })));
  e.respondWith(caches.open(CACHE).then(async c => (e.request.mode === 'navigate' ? await c.match('./', { ignoreVary: true }) : null) || (await c.match(e.request, { ignoreSearch: true, ignoreVary: true })) || fetch(e.request)));
});
