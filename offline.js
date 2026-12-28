const T3 = 'https://cdn.jsdelivr.net/npm/three@0.180.0/', LIBS = ['build/three.module.min.js', 'build/three.core.min.js', ...['loaders/GLTFLoader', 'utils/BufferGeometryUtils', 'objects/Water', 'postprocessing/Pass', 'postprocessing/UnrealBloomPass', 'shaders/CopyShader', 'shaders/LuminosityHighPassShader'].map(f => 'examples/jsm/' + f + '.js')].map(f => T3 + f);
const NAME = 'bears-1', page = new URL('./', location.href).href, b = document.getElementById('mOff'), say = s => { b.textContent = s; };
const files = own => [page, ...own.filter(u => u.startsWith(page)), ...LIBS];
let list = [], busy = false;
const missing = async () => { const have = new Set((await (await caches.open(NAME)).keys()).map(q => q.url)); return list.filter(u => !have.has(u)); };
async function look() { const m = await missing(); b.disabled = !m.length; say(!m.length ? 'Saved. All days play offline.' : m.length < list.length * .25 ? 'Save the rest for offline' : 'Save for offline (10 MB)'); b.classList.toggle('ok', !m.length); return m; }
async function save() {
if (busy) return; busy = true; navigator.storage?.persist?.().catch(() => { }); const c = await caches.open(NAME), L = await missing(), all = list.length; let done = all - L.length, lost = 0;
const one = async () => { for (let u; (u = L.shift());) { for (let i = 0; ; i++) try { const r = await fetch(u, u === page ? { cache: 'no-store' } : { mode: 'cors', credentials: 'omit' }); if (r.status !== 200) throw 0; await r.clone().arrayBuffer(); await c.put(u, r); break; } catch (e) { if (e?.name === 'QuotaExceededError') { L.length = 0; lost = -1; return; } if (i > 1) { lost++; break; } await new Promise(k => setTimeout(k, 800)); } done++; say(`Saving ${Math.min(99, Math.round(done / all * 100))}%`); } };
try { await Promise.all([one(), one(), one()]); } finally { busy = false; }
if (lost < 0) say('The phone is full. Free some space and tap again.'); else if (lost) say(navigator.onLine ? 'Some files are missing. Tap to go on.' : 'No connection. Tap to go on later.'); else await look();
}
export function offline(own) { list = files(own); b.hidden = false; b.onclick = () => save().catch(() => say('That did not work. Tap to try again.')); look().catch(() => { b.hidden = true; }); }
