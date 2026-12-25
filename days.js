// Builds the scenes of a day when it starts and takes them away again when another day does, so a phone holds one day at a time.
// What a day added is found by comparing the world before and after its build, so the day files need no clean-up code of their own.
import { REG } from './levels.js';
import { reseed } from './world.js';
import { tidy } from './many.js';
import { fetchModel, openModel, ready, prefetch, only, quiet, forget, breathe } from './models.js';

const SEED = 1883850628; // every build starts from the same number, so a day looks the same each time
const up = []; // what stands now, oldest first; taken down from the top
let W, bears, base = new Set(), busy = Promise.resolve();
const chain = (id, L = []) => { for (const n of REG[id]?.needs || []) chain(n, L); if (!L.includes(id)) L.push(id); return L; };
const files = id => chain(id).map(n => REG[n]?.json).filter(Boolean);
export const loaded = () => up.map(d => d.id);
export const ahead = id => { for (const n of chain(id)) if (REG[n]?.json && !up.some(d => d.id === n)) prefetch(REG[n].json).catch(() => { }); };
export const store = (id, go) => quiet(files(id).filter(f => !up.some(d => REG[d.id]?.json === f)), go);

// ---- everything a tree holds on the graphics chip ----
const maps = (m, f) => { for (const k in m) { const t = m[k]; if (t?.isTexture) f(t); } for (const k in m.uniforms || {}) { const t = m.uniforms[k].value; if (t?.isTexture) f(t); } };
function holds(root, f) {
  root.traverse(o => { for (const q of o.userData.mix || []) Object.values(q.mats || {}).forEach(f); for (const t of o.userData.thick || []) for (const s of [t.hi, t.lo, t.fa, t.sh]) for (const m of s?.list || []) { f(m); f(m.geometry); }
    if (o.geometry && !o.isSprite) f(o.geometry); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { f(m); maps(m, f); } for (const k of ['customDepthMaterial', 'customDistanceMaterial']) if (o[k]) f(o[k]); if (o.isInstancedMesh || o.isLight) f(o); });
}
// Shared models stay, but their copies on the graphics chip go; what is used again is sent again. Merged meshes cannot be (world.bake drops
// their numbers after the upload), so those stay, and so do all shared shaders: the lights never change in number, so there is one of each.
function lighten(q) { if ((q.isBufferGeometry && !Object.values(q.attributes).some(a => a.array && !a.array.length))) q.dispose(); }
function free(q) { if (base.has(q)) return; if (q.isTexture && q.renderTarget) q.renderTarget.dispose(); q.dispose?.(); }

export function installDays(world, a, b) { W = world; bears = [a, b]; const f = q => base.add(q); holds(W.scene, f); holds(W.kit, f); for (const t of Object.values(W.texs)) for (const m of Array.isArray(t) ? t : [t]) if (m.isMaterial) { f(m); maps(m, f); } else Object.values(m).forEach(q => q?.isTexture && f(q)); if (W.waterN) f(W.waterN); }

const LISTS = ['people', 'nightMats', 'waters', 'anim', 'leapers'];
function picture() { // the world as it is now
  const kids = new Map(); for (const b of bears) b.root.traverse(o => kids.set(o, new Set(o.children)));
  return { keys: new Map(Object.keys(W).map(k => [k, W[k]])), zones: new Set(Object.keys(W.zones)), kit: new Set(W.kit.children), scene: new Set(W.scene.children), lists: Object.fromEntries(LISTS.map(k => [k, new Set(W[k] || [])])), kids, bears: bears.map(b => new Set(Object.keys(b))) };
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
  const top = o => { while (o.parent) o = o.parent; return o; }; W.people = W.people.filter(p => top(p.root) === W.scene); W.crowd?.forget(); // people who came while the day was played go with it, else each of them keeps its whole place in memory
  for (const k of add.keys) { for (const q of [W[k]].flat()) if (q?.isObject3D) holds(q, f); if (was.keys.has(k)) W[k] = was.keys.get(k); else delete W[k]; }
  junk.forEach(free); base.forEach(lighten); W.mir = W.own = null; W.pend = []; W.thick?.again(); W.renderer.renderLists.dispose();
}
async function put(id, scene) {
  const R = REG[id], build = await R.build(), was = picture(); reseed(SEED); let err; try { const r = build(W, scene); if (r?.next) while (!r.next().done) await breathe(); /* a build may be a generator: each yield is a chance to pause */ } catch (e) { err = e; } up.push({ id, was, add: added(was) }); if (err) { takeDown(); throw Object.assign(err, { broken: true }); }
  for (const _ of W.bakeSteps()) await breathe();
}
// Makes sure day id stands, and nothing else that it does not need. on(part) reports 0..1. leave() is called before anything is taken down.
export function open(id, on, leave) {
  const run = async () => {
    const need = chain(id), got = {}, size = f => Object.values(REG).find(r => r.json === f)?.size || 1e6, gone = up.findIndex(d => !need.includes(d.id)), stay = new Set((gone < 0 ? up : up.slice(0, gone)).map(d => d.id)), todo = need.filter(n => !stay.has(n)); if (!todo.length && gone < 0) return;
    const F = todo.map(n => REG[n].json).filter(Boolean), sum = F.reduce((a, f) => a + size(f), 0) || 1, tell = () => on?.(Math.min(1, F.reduce((a, f) => a + Math.min(got[f] || 0, size(f)), 0) / sum) * .6); // the last part of the way is the building
    only(F); tell(); const T = Object.fromEntries(await Promise.all(F.map(async f => { const t = ready(await fetchModel(f, n => { got[f] = n; tell(); })); got[f] = size(f); tell(); return [f, [t]]; }))); // first everything arrives (each file is unpacked by the worker meanwhile), then the old day goes: a lost connection leaves the game as it was
    leave?.(); if (gone >= 0) while (up.length > gone) { takeDown(); await breathe(); }
    for (const n of todo) { const f = REG[n].json, g = f ? await openModel(T[f][0]) : null; delete T[f]; await breathe(); await put(n, g); on?.(.6 + .4 * (todo.indexOf(n) + 1) / todo.length); await breathe(); }
    tidy(); forget(); // what was fetched for some other day has served its purpose: it is in the browser's cache
  };
  return busy = busy.catch(() => { }).then(run);
}
