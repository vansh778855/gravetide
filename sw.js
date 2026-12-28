/** Keeps the game on the phone: quick to open again, and "Play alone" needs no connection. */
const BOX = 'gravetide', HOME = self.registration.scope;
const pathOf = (url) => url.slice(HOME.length).split(/[?#]/)[0];
/** The page carries a list of every file of its version: path and fingerprint. */
const listIn = (html) => { try { return JSON.parse(/ id="files">([^<]*)</.exec(html)[1]); } catch { return null; } };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(HOME)) return;
  e.respondWith(r.mode === 'navigate' ? page(r) : file(r));
});

/** The page itself: the newest one if the line allows, else the one we have. */
async function page(r) {
  const c = await caches.open(BOX), had = await c.match(HOME);
  try {
    const a = await Promise.race([fetch(r, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(no, had ? 4000 : 60000))]);
    if (!a.ok) throw a.status;
    const now = listIn(await a.clone().text()), was = had && listIn(await had.clone().text());
    if (now) {
      // a newer version: let go of what has changed, keep the rest
      for (const k of await c.keys()) { const p = pathOf(k.url); if (p && now[p] !== was?.[p]) await c.delete(k); }
      await c.put(HOME, a.clone());
    }
    return a;
  } catch { return had ?? fetch(r); }
}

/** Everything else stays the same within one version. */
async function file(r) {
  const c = await caches.open(BOX), had = await c.match(r, { ignoreSearch: true });
  if (had) return had;
  const a = await fetch(r, { cache: 'no-cache' });
  if (a.status === 200) c.put(r, a.clone()).catch(() => {}); // the phone is full: play on without
  return a;
}
