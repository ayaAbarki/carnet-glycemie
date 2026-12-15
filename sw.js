// Service worker : fonctionnement hors ligne + mises à jour.
// ⚠ À CHAQUE MODIFICATION DE L'APP : augmentez VERSION (ex. '2.0.1'), puis poussez sur Git.
const VERSION = '2.0.1';
const CACHE = 'glycemie-' + VERSION;

const SHELL = [
  './', './index.html', './css/style.css',
  './js/app.js', './js/i18n.js', './js/store.js', './js/chart.js', './js/pdf.js',
  './firebase-config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png',
  './lib/jspdf.umd.min.js', './lib/html2canvas.min.js'
];
// Bibliothèques Firebase : mises en cache dès l'installation (indispensable hors ligne).
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const EXTERNAL = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => FB + f);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await Promise.allSettled(EXTERNAL.map(u => c.add(u)));
  })());
  // Pas de skipWaiting automatique : l'app affiche « Mettre à jour » et l'utilisateur choisit.
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('glycemie-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  if (!same && url.hostname !== 'www.gstatic.com') return;   // Firestore/Auth : réseau direct

  // Cache d'abord (rapide et fiable hors ligne), réseau ensuite.
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: same });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return caches.match('./index.html');
      throw err;
    }
  })());
});
