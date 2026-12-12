// =========================================================
// Service worker: guarda todos los archivos en el móvil para jugar sin internet.
// IMPORTANTE: si cambias algún archivo del juego, sube el número de VERSION
// para que los móviles descarguen la versión nueva.
// =========================================================
const VERSION = 'geomania-v5';

importScripts('js/filelist.js');   // define self.FLAG_FILES (lista de banderas)

const CORE = [
  './',
  'index.html',
  'manifest.json',
  'css/styles.css',
  'vendor/d3.min.js',
  'vendor/topojson-client.min.js',
  'js/data.js',
  'js/world.js',
  'js/store.js',
  'js/fx.js',
  'js/map.js',
  'js/quiz.js',
  'js/ui.js',
  'js/filelist.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(CORE.concat(self.FLAG_FILES)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero busca en la caché; si no está, lo pide a internet y lo guarda
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(event.request).then(res => {
        if (res.ok && new URL(event.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(event.request, copy));
        }
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});
