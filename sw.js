// Cache-first for billeder, stale-while-revalidate for resten.
// Nye setups dukker op automatisk: når setups.json ændrer sig, får appen besked.
const CACHE = 'tft-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'setups.json', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // Billeder: navnene ændrer sig ikke, så cachen er nok
  if (url.pathname.includes('/setups/')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Alt andet: svar straks fra cache, hent ny version i baggrunden
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req, { cache: 'no-cache' }).then(async res => {
      if (!res.ok) return res;
      if (url.pathname.endsWith('/setups.json') && hit) {
        const [a, b] = await Promise.all([hit.clone().text(), res.clone().text()]);
        if (a !== b) {
          await c.put(req, res.clone());
          (await self.clients.matchAll()).forEach(cl => cl.postMessage('setups-updated'));
          return res;
        }
      }
      await c.put(req, res.clone());
      return res;
    }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  }));
});
