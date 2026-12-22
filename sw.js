// Service worker : fonctionnement hors ligne + mises à jour.
// ⚠ À CHAQUE MODIFICATION DE L'APP : augmentez VERSION (ex. '2.1.2'), puis poussez sur Git.
const VERSION = '2.1.1';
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

// Vérifie que chaque nom importé par un module est bien exporté par le fichier visé.
// Protège contre un fichier écrasé par erreur ou une ancienne version servie par le CDN.
function checkModules(src) {                             // src : { URL absolue: texte du fichier }
  for (const [url, code] of Object.entries(src)) {
    for (const [, what, path] of code.matchAll(/^import\s+([^'"]+?)\s+from\s+['"](\.[^'"]+)['"]/gm)) {
      const target = src[new URL(path, url).href];
      if (target == null) throw new Error(`${url} importe ${path}, absent de SHELL`);
      const ns = what.match(/^\*\s+as\s+([\w$]+)$/)?.[1];
      const names = ns
        ? [...code.matchAll(new RegExp(`(?<![\\w$./'"])${ns}\\.([\\w$]+)`, 'g'))].map(m => m[1]).filter(n => n !== 'js')
        : what.replace(/[{}]/g, '').split(',').map(n => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      for (const n of new Set(names)) {
        if (!new RegExp(`^export\\b.*\\b${n}\\b|^export\\s*\\{[^}]*\\b${n}\\b`, 'm').test(target)) {
          throw new Error(`${path} n'exporte pas « ${n} » (demandé par ${url})`);
        }
      }
    }
  }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // 1. Tout télécharger. « ?v= » évite de recevoir une ancienne copie gardée par le CDN.
    const files = await Promise.all(SHELL.map(async u => {
      const res = await fetch(`${u}?v=${VERSION}`, { cache: 'reload' });
      if (!res.ok) throw new Error(`${u} : HTTP ${res.status}`);
      return [u, res];
    }));
    // 2. Vérifier la cohérence. En cas d'erreur l'installation échoue et l'ancienne version reste active.
    const src = {};
    for (const [u, res] of files) {
      if (u.endsWith('.js') && !u.startsWith('./lib/')) src[new URL(u, location.href).href] = await res.clone().text();
    }
    try { checkModules(src); }
    catch (err) { console.error('[sw] Mise à jour ' + VERSION + ' refusée :', err.message); throw err; }
    // 3. Seulement ensuite, mettre en cache.
    const c = await caches.open(CACHE);
    await Promise.all(files.map(([u, res]) => c.put(u, res)));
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
    const cache = await caches.open(CACHE);              // uniquement CETTE version : jamais de mélange
    const hit = await cache.match(req, { ignoreSearch: same });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return cache.match('./index.html');
      throw err;
    }
  })());
});
