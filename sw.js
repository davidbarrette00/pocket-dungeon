// Keeps the whole game on the phone. `npm run build` rewrites the version line,
// which is what makes installed copies fetch an update.
const VERSION = '392d4ddbee';
const RELEASE = 10;
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'fonts/jersey15.woff2', 'fonts/figtree.woff2',
  'js/main.js', 'js/data.js', 'js/engine.js', 'js/sprites.js', 'js/view.js', 'js/audio.js', 'js/version.js', 'js/update.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
const PREFIX = 'pocket-dungeon-', CACHE = PREFIX + VERSION;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Releases 1 to 5 did not look for updates when brought back, so their open pages are reloaded from here.
const EARLY = ['170807968c', '8e69b7e439', '6801854251', '36e7bf5d12', 'cd941420d1'];
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (!old.some(k => EARLY.includes(k.slice(PREFIX.length)))) return;
  const pages = await self.clients.matchAll({ type: 'window' });
  setTimeout(() => { for (const c of pages) c.navigate(c.url).catch(() => {}); }, 0); // the reload waits for this worker to be active
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
