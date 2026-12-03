// App: rede primeiro (pega atualizações), cache se offline. GIFs: cache primeiro (poupa o limite da API).
const APP = 'app-v1', GIF = 'gifs-v1';
const SHELL = ['./', 'index.html', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.hostname === 'static.exercisedb.dev') {
    e.respondWith(caches.open(GIF).then(async c => (await c.match(e.request)) ||
      fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
  } else if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(APP).then(c => c.put(e.request, k)); return r; })
      .catch(() => caches.match(e.request)));
  }
});
