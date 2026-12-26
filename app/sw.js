// Hält die App offline bereit. Netlify ersetzt __VERSION__ bei jedem Deploy, dann lädt alles einmal frisch.
const LAGER = 'app-__VERSION__';
const DATEIEN = ['/', '/app.css', '/manifest.webmanifest', '/symbole/symbol.svg', '/symbole/symbol-180.png',
  '/js/app.js', '/js/ui.js', '/js/bilder.js', '/js/rechnen.js', '/js/krypto.js', '/js/speicher.js',
  '/js/seiten/heute.js', '/js/seiten/vermoegen.js', '/js/seiten/monat.js', '/js/seiten/prognose.js', '/js/seiten/steuern.js', '/js/seiten/nachschlagen.js',
  '/schriften/text-latin.woff2', '/schriften/text-ext.woff2', '/schriften/text-zeichen.woff2', '/schriften/schmal-latin.woff2', '/schriften/schmal-ext.woff2'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const lager = await caches.open(LAGER);
  await lager.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== LAGER) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/daten/')) return;
  e.respondWith((async () => (await (await caches.open(LAGER)).match(e.request.mode === 'navigate' ? '/' : e.request, { ignoreSearch: true })) ?? fetch(e.request))());
});
