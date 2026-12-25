// Model files: download with progress and retries, and unpack in short slices. The format is described in pack.py.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
let t0 = 0; export const breathe = async (max = 24) => { const n = performance.now(); if (n - t0 > max) { await wait(0); t0 = performance.now(); } }; // lets the page draw and answer taps when a slice has run long enough
const kept = new Map(); // name -> promise of its text: files that were fetched ahead (at most four, so they do not pile up)
const url = f => './' + f + (window.FILES?.[f] ? '?v=' + window.FILES[f] : '');

// One try; a second one uses an address of its own, so no cache can hand back the broken copy. Gives up when nothing arrives for a while: inside chat apps a lost connection often just hangs.
async function get(f, prog, low, again, job) {
  const ac = new AbortController(); if (job) job.ac = ac; let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => ac.abort(), 15000); }; alive();
  try {
    const early = !again && window.EARLY?.[f]; if (window.EARLY) delete window.EARLY[f]; // index.html starts the first downloads before this script is here
    const r = await (early || fetch(url(f) + (again ? (url(f).includes('?') ? '&' : '?') + 'again=' + Date.now() : ''), { signal: ac.signal, ...(low ? { priority: 'low' } : {}) })); if (!r.ok) throw new Error(f + ' ' + r.status);
    if (!r.body?.getReader) return await r.text();
    const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await Promise.race([rd.read(), new Promise((_, no) => ac.signal.addEventListener('abort', () => no(new Error(f + ' stalled')), { once: true }))]); if (done) break; alive(); parts.push(value); prog?.(n += value.length); }
    return await new Blob(parts).text();
  } finally { clearTimeout(timer); }
}
async function text(f, prog, low, job) {
  for (let i = 0; ; i++) try { const s = await get(f, prog, low, i > 0, job), c = s.trimEnd().slice(-1); if (c !== '}' && c !== ']') throw new Error(f + ' is cut short'); return s; } catch (e) { if (i > 1 || job?.off) throw e; await wait(700 * (i + 1)); }
}
const jobs = new Map(); // the ones still on their way
export const forget = () => kept.clear();
export function prefetch(f) { if (kept.has(f)) return kept.get(f); while (kept.size > 3) kept.delete(kept.keys().next().value); const job = {}, p = text(f, null, true, job); kept.set(f, p); jobs.set(f, job); p.finally(() => jobs.delete(f)).catch(() => { }); p.catch(() => { if (kept.get(f) === p) kept.delete(f); }); return p; }
// another day was chosen: what only the guessed one needs stops coming, the line is free for what is wanted now
export const only = L => { for (const [f, job] of jobs) if (!L.includes(f)) { job.off = true; job.ac?.abort(); jobs.delete(f); kept.delete(f); } };
// into the browser's store and out of memory again, one file after the other: for a day that may come later
export async function quiet(L, go) { for (const f of L) { if (!go()) return; if (!kept.has(f)) try { const r = await fetch(url(f), { priority: 'low' }); await r.arrayBuffer(); } catch { return; } await wait(1500); } }
// downloads f, or takes it when it was fetched ahead
export async function fetchModel(f, prog, low) { const k = kept.get(f); kept.delete(f); if (k) try { return await k; } catch { /* then fetch it now */ } return text(f, prog, low); }

// ---- unpacking: in a worker (unpack.js), so that the picture never waits; where that is not allowed, here in slices ----
let hands = [], noHand = false, nr = 0, rest = 0, late = 0; const waiting = new Map(); // id -> { s, ok, no, h: its worker }
const LIMIT = 25000, MANY = (navigator.hardwareConcurrency || 2) >= 4 && (navigator.deviceMemory || 4) > 2 ? 2 : 1; // no answer for so long: the workers are stuck or gone
function fire() { clearTimeout(late); clearTimeout(rest); for (const h of hands) h.terminate(); hands = []; }
function lose() { fire(); noHand = true; const L = [...waiting.values()]; waiting.clear(); for (const q of L) here(q.s).then(q.ok, q.no); }
const watch = () => { clearTimeout(late); clearTimeout(rest); if (waiting.size) late = setTimeout(lose, LIMIT); else rest = setTimeout(fire, 15000); }; // idle: their memory goes back to the phone
function hire() {
  const h = new Worker(import.meta.resolve ? import.meta.resolve('./unpack.js') : new URL('./unpack.js', import.meta.url), { type: 'module' }); h.load = 0; h.onerror = lose; hands.push(h);
  h.onmessage = ({ data }) => { const q = waiting.get(data.id); waiting.delete(data.id); watch(); if (!q) return; h.load -= q.s.length; q.s = null; data.err ? q.no(new Error(data.err)) : q.ok(data.out); }; return h;
}
async function here(s) { if (typeof s !== 'string') return (await import(s.file))[s.fn](...s.args); const U = await import('./unpack.js'), j = JSON.parse(s), g = j.pieces ? U.folk(j) : U.models(j); for (;;) { const r = g.next(); if (r.done) return r.value; await breathe(12); } }
function unpack(s) {
  if (!noHand) try { let h = hands[0]; for (const q of hands) if (q.load < h.load) h = q; if (!h || h.load && hands.length < MANY) h = hire(); return new Promise((ok, no) => { const id = ++nr; waiting.set(id, { s, ok, no }); h.load += s.length; h.postMessage(typeof s === 'string' ? { id, text: s } : { id, ask: s }); if (waiting.size === 1) watch(); }); } catch { noHand = true; }
  return here(s);
}
// any other work that needs no page: function fn of a module without imports, its arguments plain values, its answer an array of numbers
export const elsewhere = async (file, fn, ...args) => { const url = import.meta.resolve ? import.meta.resolve(file) : new URL(file, import.meta.url).href; try { return await unpack({ file: url, fn, args, length: 1e5 }); } catch { return (await import(file))[fn](...args); } };
const packed = s => typeof s === 'string' && s.startsWith('{"slim":2');
// text -> something openModel and openPeople take: call it as soon as a file is there, the work goes on beside the next download
export const ready = s => { if (!packed(s)) return s; const p = unpack(s); p.catch(() => { }); return p; };
export const openFolk = async s => { s = await s; return packed(s) ? unpack(s) : s; };

// text, or what ready() gave back -> the same object tree GLTFLoader makes from the original file
export async function openModel(s) {
  s = await s; if (packed(s)) s = await unpack(s); if (typeof s !== 'string') return grow(s); return openOld(s);
}
async function grow({ gltf: g, parts }) {
  const views = []; let k = 0; g.accessors = []; g.bufferViews = []; const add = (a, componentType, type, count, more) => { views.push(a.buffer); g.bufferViews.push({ buffer: 0, byteLength: a.byteLength }); return g.accessors.push({ bufferView: views.length - 1, componentType, type, count, ...more }) - 1; };
  for (const m of g.meshes) for (const p of m.primitives) { const { i, p: pos, n, c, lo, hi } = parts[k++], N = pos.length / 3; p.attributes = { POSITION: add(pos, 5126, 'VEC3', N, { min: lo, max: hi }), NORMAL: add(n, 5120, 'VEC4', N, { normalized: true }) }; if (c) p.attributes.COLOR_0 = add(c, 5123, 'VEC4', N, { normalized: true }); p.indices = add(i, 5123, 'SCALAR', i.length); }
  return tree(g, views);
}
const tree = async (g, views) => { g.buffers = [{ byteLength: 0 }]; const L = new GLTFLoader(); L.register(() => ({ name: 'slim', loadBufferView: i => Promise.resolve(views[i]) })); return (await L.parseAsync(g, '')).scene; };

// the older form (slim 1), as build scripts of other branches may still leave it
async function openOld(s) {
  const j = JSON.parse(s); if (Array.isArray(j)) { const b = atob(j.join('')), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return (await new GLTFLoader().parseAsync(u.buffer, '')).scene; } // an old style file (GLB as base64)
  const g = j.gltf, d = j.data, views = [], M = 55000; j.data = s = null; let at = 0, k = 0; g.accessors = []; g.bufferViews = [];
  const add = (a, componentType, type, count, more) => { views.push(a.buffer); g.bufferViews.push({ buffer: 0, byteLength: a.byteLength }); return g.accessors.push({ bufferView: views.length - 1, componentType, type, count, ...more }) - 1; };
  for (const m of g.meshes) for (const p of m.primitives) {
    const [n, ni, nc, step, low, log] = j.prims[k++], ix = new Uint16Array(ni), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), lo = [], hi = []; let top = 0;
    for (let i = 0; i < ni; i++) { let c = d.charCodeAt(at++); c -= c > 92 ? 36 : 35; ix[i] = top - c; if (c === 0) top++; }
    for (let q = 0; q < 3; q++) { let v = 0, a = M, b = 0; for (let i = q; i < pos.length; i += 3) { let c = d.charCodeAt(at++); c -= c > 92 ? 36 : 35; v += c & 1 ? -(c + 1) / 2 : c / 2; if (v < 0) v += M; else if (v >= M) v -= M; if (v < a) a = v; if (v > b) b = v; pos[i] = (v + low[q]) * step; } lo.push((a + low[q]) * step); hi.push((b + low[q]) * step); }
    for (let q = 0; q < 3; q++) { let v = 0; for (let i = q; i < nor.length; i += 4) { let c = d.charCodeAt(at++); c -= c > 92 ? 36 : 35; v += c & 1 ? -(c + 1) >> 1 : c >> 1; nor[i] = v; v = nor[i]; } }
    for (let i = 0; i < nor.length; i += 4) if (!nor[i] && !nor[i + 1] && !nor[i + 2]) nor[i + 1] = 127; // a corner without a direction would be drawn as a hole
    p.attributes = { POSITION: add(pos, 5126, 'VEC3', n, { min: lo, max: hi }), NORMAL: add(nor, 5120, 'VEC4', n, { normalized: true }) }; // four bytes a normal: graphics chips want attributes aligned
    if (log) { const col = new Uint16Array(n * 4).fill(65535), L = [0, 1, 2].map(() => new Int16Array(n)); for (const l of L) for (let i = 0, v = 0; i < n; i++) { let c = d.charCodeAt(at++); c -= c > 92 ? 36 : 35; l[i] = v += c & 1 ? -(c + 1) >> 1 : c >> 1; } const T = Float64Array.from({ length: 256 }, (_, i) => Math.min(65535, 65535 * 2 ** (-i / log))); for (let i = 0; i < n; i++) { const g = L[0][i]; col[i * 4] = T[g + L[1][i]]; col[i * 4 + 1] = T[g]; col[i * 4 + 2] = T[g + L[2][i]]; } p.attributes.COLOR_0 = add(col, 5123, 'VEC4', n, { normalized: true }); }
    else if (nc) { const col = new Uint16Array(n * 4).fill(65535); for (let q = 0; q < nc; q++) { let v = 0; for (let i = q; i < col.length; i += 4) { let c = d.charCodeAt(at++); c -= c > 92 ? 36 : 35; v = (v + (c & 1 ? -(c + 1) >> 1 : c >> 1)) & 4095; col[i] = Math.round(v * 65535 / 4095); } } p.attributes.COLOR_0 = add(col, 5123, 'VEC4', n, { normalized: true }); }
    p.indices = add(ix, 5123, 'SCALAR', ni); await breathe();
  }
  return tree(g, views);
}
