import { REG } from './levels.js';
import { reseed, rndAt } from './world.js';
import { tidy } from './many.js';
import { COST } from './slices.js';
import { fetchModel, openModel, ready as unpacked, prefetch, only, quiet, forget, breathe } from './models.js';
const SEED = 1883850628;
const up = [];
let W, bears, base = new Set(), busy = Promise.resolve();
const chain = (id, L = []) => { for (const n of REG[id]?.needs || []) chain(n, L); if (!L.includes(id)) L.push(id); return L; };
const files = id => chain(id).map(n => REG[n]?.json).filter(Boolean);
export const loaded = () => up.map(d => d.id);
export const ahead = id => { for (const n of chain(id)) if (REG[n]?.json && !up.some(d => d.id === n)) prefetch(REG[n].json).catch(() => { }); early(chain(id)); };
const early = L => { for (const n of L) REG[n].early?.().catch(() => { }); };
export const store = (id, go) => quiet(files(id).filter(f => !up.some(d => REG[d.id]?.json === f)), go);
const maps = (m, f) => { for (const k in m) { const t = m[k]; if (t?.isTexture) f(t); } for (const k in m.uniforms || {}) { const t = m.uniforms[k].value; if (t?.isTexture) f(t); } };
function holds(root, f) {
root.traverse(o => { for (const q of o.userData.mix || []) Object.values(q.mats || {}).forEach(f); for (const t of o.userData.thick || []) for (const s of [t.hi, t.lo, t.fa, t.sh]) for (const m of s?.list || []) { f(m); f(m.geometry); }
if (o.geometry && !o.isSprite) f(o.geometry); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { f(m); maps(m, f); } for (const k of ['customDepthMaterial', 'customDistanceMaterial']) if (o[k]) f(o[k]); if (o.isInstancedMesh || o.isLight) f(o); });
}
function lighten(q) { if ((q.isBufferGeometry && !q.userData.stay && !Object.values(q.attributes).some(a => a.array && !a.array.length))) q.dispose(); }
function free(q) { if (base.has(q)) return; if (q.isTexture && q.renderTarget) q.renderTarget.dispose(); q.dispose?.(); }
export function installDays(world, a, b) { W = world; bears = [a, b]; const f = q => base.add(q); holds(W.scene, f); holds(W.kit, f); for (const t of Object.values(W.texs)) for (const m of Array.isArray(t) ? t : [t]) if (m.isMaterial) { f(m); maps(m, f); } else Object.values(m).forEach(q => q?.isTexture && f(q)); if (W.waterN) f(W.waterN); }
const LISTS = ['people', 'nightMats', 'waters', 'anim', 'leapers'];
function picture(quick) {
const kids = new Map(); if (!quick) for (const b of bears) b.root.traverse(o => kids.set(o, new Set(o.children)));
return { keys: new Map(Object.keys(W).map(k => [k, typeof W[k] === 'function' ? W[k] : null])) , zones: new Set(Object.keys(W.zones)), kit: new Set(W.kit.children), scene: new Set(W.scene.children), lists: Object.fromEntries(LISTS.map(k => [k, new Set(W[k] || [])])), kids, bears: bears.map(b => new Set(Object.keys(b))) };
}
function added(p) {
const N = (now, was) => now.filter(q => !was.has(q));
return { zones: N(Object.keys(W.zones), p.zones), kit: N(W.kit.children, p.kit), scene: N(W.scene.children, p.scene), lists: Object.fromEntries(LISTS.map(k => [k, new Set(N(W[k] || [], p.lists[k]))])), keys: Object.keys(W).filter(k => !LISTS.includes(k) && (!p.keys.has(k) || (typeof W[k] === 'function' && W[k] !== p.keys.get(k)))) };
}
function takeDown() {
const d = up.pop(), { was, add } = d, junk = new Set(), f = q => junk.add(q);
for (const o of [...add.scene, ...add.kit]) { holds(o, f); o.removeFromParent(); }
for (const b of bears) { const gone = []; b.root.traverse(o => { const k = was.kids.get(o); if (k) for (const c of o.children) if (!k.has(c) && c.name !== 'bt_proxy') gone.push(c); }); for (const o of gone) { holds(o, f); o.removeFromParent(); } }
bears.forEach((b, i) => { for (const k of Object.keys(b)) if (!was.bears[i].has(k) && k !== 'skirt') delete b[k]; });
for (const id of add.zones) { holds(W.zones[id].group, f); delete W.zones[id]; }
for (const k of LISTS) if (W[k]) { for (const q of add.lists[k]) if (q.m?.isMaterial) f(q.m); W[k] = W[k].filter(q => !add.lists[k].has(q)); }
const top = o => { while (o.parent) o = o.parent; return o; }; W.people = W.people.filter(p => top(p.root) === W.scene); W.crowd?.forget();
for (const k of add.keys) { for (const q of [W[k]].flat()) if (q?.isObject3D) holds(q, f); if (was.keys.has(k)) W[k] = was.keys.get(k); else delete W[k]; }
junk.forEach(free); base.forEach(lighten); for (const L of [W.feet.L, W.halos.L]) for (const o of [...L.keys()]) if (top(o) !== W.scene) L.delete(o); W.mir = W.own = null; W.pend = []; W.thick?.again(); W.renderer.renderLists.dispose();
}
let row = null;
const NEXT = { cabin6: ['deck'], pier8: ['pier8_'], pier: ['quay_', 'deck_', 'mall_'], boat: ['deck_', 'quay_', 'mall_'] };
const HOME = { tachai: 'morning8', wreck: 'morning8' };
async function bring(R, L) {
for (const q of L) while (!R.off && !q.build) try { const f = REG[q.id].json, u = f ? await unpacked(await fetchModel(f, null, true, R.job)) : null, b = await REG[q.id].build(); q.u = u; q.build = b; if (!f) q.here = true; } catch (e) { if (!R.off) { console.warn(e); q.lost = true; await new Promise(r => setTimeout(r, 3000)); } }
}
const missing = R => { const q = R.next[0]; return !R.built && q && !q.here && !up[up.length - 1]?.open ? q : null; };
const unfold = q => q.busy ||= openModel(q.u).then(o => { q.scene = o; q.u = null; q.here = true; });
const drop_ = R => { R.off = R.job.off = true; R.job.ac?.abort(); };
const nothing = () => ({ zones: [], kit: [], scene: [], lists: Object.fromEntries(LISTS.map(k => [k, new Set()])), keys: [] });
function join(A, B) { A.zones.push(...B.zones); A.kit.push(...B.kit); A.scene.push(...B.scene); for (const k of LISTS) for (const q of B.lists[k]) A.lists[k].add(q); for (const k of B.keys) if (!A.keys.includes(k)) A.keys.push(k); }
function* work(R, todo) {
for (const q of todo) { const { id, build, scene } = q; q.scene = null; R.next.shift();
const d = { id, was: picture(), add: nothing(), open: true, k: 0 }; up.push(d); let born = [], g = null, state = SEED, end = false, first = true;
while (!end) {
const p = first ? d.was : picture(true), play = rndAt(); let mark = false; reseed(state); try { if (first) { g = build(W, scene); end = !g?.next; } if (!end) { const q = g.next(); end = !!q.done; mark = q.value; } } catch (e) { throw Object.assign(e, { broken: true }); } finally { state = rndAt(); reseed(play); const a = added(p); join(d.add, a); born.push(...a.zones); }
d.k++; first = false; if (mark || end) { for (const z of born) { R.done.add(z); W.gate.add(z); R.raw.push(z); } born = []; } if (end) d.open = false; yield;
}
}
}
const all = (id, S = new Set()) => { if (S.has(id)) return S; S.add(id); for (const k of [...W.zones[id]?.with || [], ...NEXT[id] || []]) all(k, S); return S; };
const has = (R, k) => R.done.has(k) || R.old.has(k) || R.built && !W.zones[k];
export const stands = id => { const R = row; if (!R) return !!W.zones[id]; if (R.bake || !W.zones[id]) return false; for (const k of all(id)) if (!has(R, k) || R.raw.includes(k)) return false; return true; };
export const left = () => !!row;
function slice(id) {
const R = row, want = id ? [...all(id)] : null;
if (R.bake) { if (R.bake.next().done) { R.bake = null; if (R.last) { row = null; W.gate = null; tidy(); } } return; }
if (!R.built && !(missing(R) && !want) && (!want || want.some(k => !has(R, k)))) { if (missing(R)) throw Object.assign(new Error('place ' + id + ' is still on its way'), { broken: true }); R.n++; if (R.work.next().done) { R.built = true; W.gate = null; } return; }
const L = (want || R.raw.slice(0, 1)).filter(k => R.raw.includes(k)); if (L.length) { R.raw = R.raw.filter(k => !L.includes(k)); R.bake = W.bakeSteps(L); return; }
if (!R.built && missing(R)) return; if (!R.built) throw Object.assign(new Error('place ' + id), { broken: true }); R.last = true; R.bake = W.bakeSteps();
}
let pace = 2; const guess = () => { const R = row, d = up[up.length - 1]; return R.bake || R.built ? 3 : d?.open ? COST[d.id]?.[d.k] ?? 15 : COST[R.next?.[0]?.id]?.[0] ?? 15; };
const run = id => { const c = guess(), t = performance.now(); slice(id); const ms = performance.now() - t; if (c >= 2) pace += (Math.min(12, Math.max(.4, ms / c)) - pace) * .1; return ms; };
let hungry = 0; export function idle(ms, quiet) { if (!row) return; try { let used = 0; const q = missing(row); if (q && !row.raw.length && !row.bake) { hungry = 0; if (q.u && ms >= 5 * Math.min(pace, 3)) unfold(q).catch(() => { }); return; } while (row && !(missing(row) && !row.raw.length && !row.bake) && used + guess() * pace <= ms) used += run() + .2; const n = performance.now(); if (used || !ms || !hungry) hungry = n; else if (quiet && row && n - hungry > 8000) { hungry = n; run(); } } catch (e) { console.error(e); try { fail(e); } catch { } } }
const fail = e => { if (row) drop_(row); row = null; W.gate = null; if (up[up.length - 1]?.open) takeDown(); throw Object.assign(e, { broken: true }); };
export async function stand(id, on) { let k = 0; if (row) for (const q of row.next) q.lost = false;
try { while (row && !(id && stands(id))) { const q = missing(row); if (q && !row.bake && !(id && [...all(id)].every(k => has(row, k)))) { if (q.lost) throw Object.assign(new Error('the download stopped'), { lost: true }); if (q.u) await unfold(q); else await new Promise(r => setTimeout(r, 40)); continue; } run(id); on?.(1 - 1 / (1 + k++ / 25)); await breathe(); } } catch (e) { if (e.lost) throw e; fail(e); } if (id && !W.zones[id]) throw new Error('no place ' + id); if (W.soon && (!id || W.zones[id].sea)) await Promise.all(W.soon); on?.(1); }
export function now(id) { try { while (row && !stands(id)) slice(id); } catch (e) { fail(e); } }
export function open(id, on, leave, at) {
const far = p => on?.(.6 + .4 * p), run = async () => {
if (row?.day === id) return stand(at, far);
const rest = row; if (rest) { drop_(rest); while (rest.bake && !rest.bake.next().done); row = null; W.gate = null; if (up[up.length - 1]?.open) { leave?.(); takeDown(); } }
const need = chain(id), got = {}, size = f => Object.values(REG).find(r => r.json === f)?.size || 1e6, gone = up.findIndex(d => !need.includes(d.id)), stay = new Set((gone < 0 ? up : up.slice(0, gone)).map(d => d.id)), todo = need.filter(n => !stay.has(n)); if (!todo.length && gone < 0 && !rest) return;
const cut = !window.__hold && HOME[at] ? todo.indexOf(HOME[at]) + 1 : 0, soon = cut ? todo.slice(0, cut) : todo, F = soon.map(n => REG[n].json).filter(Boolean), sum = F.reduce((a, f) => a + size(f), 0) || 1, tell = () => on?.(Math.min(1, F.reduce((a, f) => a + Math.min(got[f] || 0, size(f)), 0) / sum) * .6);
only(need.map(n => REG[n].json)); tell(); early(soon); const code = soon.map(n => { const b = REG[n].build(); b.catch(() => { }); return b; }); const T = Object.fromEntries(await Promise.all(F.map(async f => { const t = unpacked(await fetchModel(f, n => { got[f] = n; tell(); })); got[f] = size(f); tell(); return [f, [t]]; })));
leave?.(); if (gone >= 0) while (up.length > gone) { takeDown(); await breathe(); }
const J = []; for (const n of soon) { const f = REG[n].json, scene = f ? await openModel(T[f][0]) : null; delete T[f]; J.push({ id: n, scene, build: await code[J.length], here: true }); await breathe(); } const later = todo.slice(soon.length).map(n => ({ id: n, scene: null, build: null, here: false })); J.push(...later);
const raw = (rest?.raw || []).filter(z => W.zones[z]); W.gate = new Set(Object.keys(W.zones)); row = { day: id, done: new Set(raw), old: new Set(Object.keys(W.zones)), raw, n: 0, built: false, bake: null, next: J.slice(), job: {}, off: false }; row.work = work(row, J); const R = row, all_ = bring(R, later);
if (later.length) all_.then(() => { if (row === R || !row) forget(); }); else forget();
await stand(at, far);
};
return busy = busy.catch(() => { }).then(run);
}
