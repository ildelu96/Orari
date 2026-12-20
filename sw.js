// Service worker di Wrap Time: app installabile e utilizzabile anche senza rete sul set.
const CACHE = 'orari-set-v43';
const SHELL = ['./', './index.html', './xlsx.js', './mese-tpl.js', './app.js', './app.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('orari-set-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith('/oauth.html') || url.pathname.endsWith('/oauth.js')) return; // ritorno da Google: sempre dalla rete
  // pagina, codice e stile: prima la rete (così gli aggiornamenti arrivano subito), senza rete la copia salvata
  const page = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (page || /\.(js|css)$/.test(url.pathname)) {
    const key = page ? './index.html' : req;
    e.respondWith(fetch(req)
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); } return res; })
      .catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
