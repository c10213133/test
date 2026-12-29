const OFF = false, NAME = 'bears-1', PAGE = new URL('./', self.registration.scope).href, LIB = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const wipe = keep => caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('bears-') && k !== keep).map(k => caches.delete(k))));
const lasting = u => LIB.test(u) || (u.startsWith(PAGE) && /\.(js|json)\?v=\w+$/.test(u) && !u.includes('/version.json'));
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(OFF ? wipe().then(() => self.registration.unregister()) : wipe(NAME).then(() => self.clients.claim())));
const right = async (u, r) => { const v = /\?v=([0-9a-f]{8})$/.exec(u); if (!v || !u.startsWith(PAGE) || !self.crypto?.subtle) return true; const h = new Uint8Array(await crypto.subtle.digest('SHA-1', await r.arrayBuffer())); return [...h.subarray(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('') === v[1]; };
const keep = async (key, r) => { if (r.ok && r.status === 200) try { if (await right(key, r.clone())) await (await caches.open(NAME)).put(key, r); } catch { } };
if (!OFF) self.addEventListener('fetch', e => {
const q = e.request, u = q.url; if (q.method !== 'GET' || q.headers.has('range')) return;
if (q.mode === 'navigate') {
if (new URL(u).pathname !== new URL(PAGE).pathname && !new URL(u).pathname.endsWith('/index.html')) return;
e.respondWith(fetch(u, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { e.waitUntil(keep(PAGE, r.clone())); return r; }, async err => (await caches.match(PAGE)) || Promise.reject(err))); return;
}
if (!lasting(u)) return;
e.respondWith((async () => { const c = await caches.open(NAME).catch(() => null), hit = await c?.match(u).catch(() => null); if (hit) return hit; const r = await fetch(q); e.waitUntil(keep(u, r.clone())); return r; })());
});
self.addEventListener('message', e => { if (!OFF && e.data?.now) e.waitUntil((async () => {
const c = await caches.open(NAME), now = new Set(e.data.now); for (const q of await c.keys()) if ((q.url.startsWith(PAGE) && q.url !== PAGE && !now.has(q.url)) || q.url.startsWith('https://cdn.jsdelivr.net/')) await c.delete(q);
for (const u of e.data.have || []) if (lasting(u) && (LIB.test(u) || now.has(u)) && !await c.match(u)) try { await keep(u, await fetch(u, { mode: 'cors', credentials: 'omit' })); } catch { }
if (!await c.match(PAGE)) try { await keep(PAGE, await fetch(PAGE, { cache: 'no-store' })); } catch { }
})()); });
