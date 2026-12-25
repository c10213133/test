// Offline copy for the public site. index.html registers it on github.io only.
// Files with a version in the address (?v=...) and the pinned libraries never change: they are kept and served from the phone.
// The page itself always comes from the network; the kept page is only used when there is no network. version.json is never touched.
// Switching it off for good: set OFF to true and release. Phones fetch this file fresh, drop the copies and remove the worker.
// Or put "sw": false into version.json: every page that opens removes the worker and the copies by itself.
const OFF = false, NAME = 'winter-steam-1', PAGE = new URL('./', self.registration.scope).href, LIB = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/three@|fonts\.(googleapis|gstatic)\.com\/)/;
const wipe = keep => caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('winter-steam-') && k !== keep).map(k => caches.delete(k))));
const lasting = u => LIB.test(u) || (u.startsWith(PAGE) && /\.(js|json)\?v=\w+$/.test(u) && !u.includes('/version.json'));
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(OFF ? wipe().then(() => self.registration.unregister()) : wipe(NAME).then(() => self.clients.claim())));
const keep = async (key, r) => { if (r.ok && r.status === 200) try { await (await caches.open(NAME)).put(key, r); } catch { /* the phone is full: carry on without */ } };
if (!OFF) self.addEventListener('fetch', e => {
  const q = e.request, u = q.url; if (q.method !== 'GET' || q.headers.has('range')) return;
  if (q.mode === 'navigate') { // online: always the server's page, asked for anew even when the browser still has one
    if (new URL(u).pathname !== new URL(PAGE).pathname && !new URL(u).pathname.endsWith('/index.html')) return;
    e.respondWith(fetch(u, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { e.waitUntil(keep(PAGE, r.clone())); return r; }, async err => (await caches.match(PAGE)) || Promise.reject(err))); return;
  }
  if (!lasting(u)) return;
  e.respondWith((async () => { const c = await caches.open(NAME).catch(() => null), hit = await c?.match(u).catch(() => null); if (hit) return hit; const r = await fetch(q); e.waitUntil(keep(u, r.clone())); return r; })());
});
// from the page: { now: the current versions, have: what it loaded before this worker was there }
self.addEventListener('message', e => { if (!OFF && e.data?.now) e.waitUntil((async () => {
  const c = await caches.open(NAME), now = new Set(e.data.now); for (const q of await c.keys()) if (q.url.startsWith(PAGE) && q.url !== PAGE && !now.has(q.url)) await c.delete(q);
  for (const u of e.data.have || []) if (lasting(u) && (LIB.test(u) || now.has(u)) && !await c.match(u)) try { await keep(u, await fetch(u, { mode: 'cors', credentials: 'omit' })); } catch { /* next time */ }
  if (!await c.match(PAGE)) try { await keep(PAGE, await fetch(PAGE, { cache: 'no-store' })); } catch { /* next time */ }
})()); });
