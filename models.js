// Model files: download with progress and retries, and unpack in short slices. The format is described in pack.py.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
let t0 = 0; export const breathe = async (max = 24) => { const n = performance.now(); if (n - t0 > max) { await wait(0); t0 = performance.now(); } }; // lets the page draw and answer taps when a slice has run long enough
const kept = new Map(); // name -> promise of its text: files that were fetched ahead (at most four, so they do not pile up)
const url = f => './' + f + (window.FILES?.[f] ? '?v=' + window.FILES[f] : '');

// One try; a second one uses an address of its own, so no cache can hand back the broken copy. Gives up when nothing arrives for a while: inside chat apps a lost connection often just hangs.
async function get(f, prog, low, again) {
  const ac = new AbortController(); let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => ac.abort(), 15000); }; alive();
  try {
    const early = !again && window.EARLY?.[f]; if (window.EARLY) delete window.EARLY[f]; // index.html starts the first downloads before this script is here
    const r = await (early || fetch(url(f) + (again ? (url(f).includes('?') ? '&' : '?') + 'again=' + Date.now() : ''), { signal: ac.signal, ...(low ? { priority: 'low' } : {}) })); if (!r.ok) throw new Error(f + ' ' + r.status);
    if (!r.body?.getReader) return await r.text();
    const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await Promise.race([rd.read(), new Promise((_, no) => ac.signal.addEventListener('abort', () => no(new Error(f + ' stalled')), { once: true }))]); if (done) break; alive(); parts.push(value); prog?.(n += value.length); }
    return await new Blob(parts).text();
  } finally { clearTimeout(timer); }
}
async function text(f, prog, low) {
  for (let i = 0; ; i++) try { const s = await get(f, prog, low, i > 0), c = s.trimEnd().slice(-1); if (c !== '}' && c !== ']') throw new Error(f + ' is cut short'); return s; } catch (e) { if (i > 1) throw e; await wait(700 * (i + 1)); }
}
export const forget = () => kept.clear();
export function prefetch(f) { if (kept.has(f)) return kept.get(f); while (kept.size > 3) kept.delete(kept.keys().next().value); const p = text(f, null, true); kept.set(f, p); p.catch(() => kept.delete(f)); return p; }
// downloads f, or takes it when it was fetched ahead
export async function fetchModel(f, prog) { const k = kept.get(f); kept.delete(f); if (k) try { return await k; } catch { /* then fetch it now */ } return text(f, prog); }

// text -> the same object tree GLTFLoader makes from the original file
export async function openModel(s) {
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
  g.buffers = [{ byteLength: 0 }]; const L = new GLTFLoader(); L.register(() => ({ name: 'slim', loadBufferView: i => Promise.resolve(views[i]) })); return (await L.parseAsync(g, '')).scene;
}
