import * as THREE from 'three';
import { KINDS } from './paint.js';
import { Dolphins } from './nature.js';
import { ocean } from './kata.js';
// The dive ship of days 5, 6 and 9: 37 m of brown steel, three decks and a sun deck. Models: build_raga.py.
// Her own space: x towards the bow (0 = the middle), y up from the water, z to starboard. The stern platform ends at x = -18.6.
//   ragaShip(w, g, x, y, z, yaw, { lights, far, open }) puts her into any scene as seen from outside and gives back the group;
//   ragaDecks(w, g, z) makes the two open decks of a zone walkable (floors, stairs, rails, lens).
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
Object.assign(KINDS, { rg_wood: ['wood', { scale: 1.6, bump: .006 }], rg_soft: ['cloth', { scale: 1.1, bump: .008 }] }); // steel, paint and teak stay plain: their work is in the corner colours
export const D0 = .52, D1 = 1.3, D2 = 4.1, SUN = 6.77; // floors: stern platform, dive deck, upper deck, sun deck
const SX0 = -11.5, SX1 = -7.6, SZ = -2.74;            // the stairs between the decks run along the port side

const FLAT = { rg_ceil: '#ffe6c4', rg_in: '#ffeccf', rg_white: '#0c0c0b', rg_hull: '#0b0403', rg_deck: '#040404', rg_steel: '#1a1712', rg_teak: '#060301' }; // a breath of own light: such a surface gets no brush pictures laid over it (paint.js), white steel stays smooth
export function kitRaga(w, root) { // models of the ship; at night her windows are warm
  w.prepKit(root, { rg_glow: [1.5, .55], rg_win: [.75, 0], rg_ceil: [.62, .62], rg_in: [.30, .5] }); root.traverse(o => { if (!o.isMesh) return; if (o.material.name === 'rg_win') o.material.emissive.set('#ffb45c'); if (FLAT[o.material.name]) o.material.emissive.set(FLAT[o.material.name]); if (o.material.name === 'rg_steel') o.material.color.setRGB(1.65, 1.46, 1.2); /* the light under a roof is blue: polished steel mirrors teak and cream too */ if (o.material.name === 'rg_glow') o.material.emissive.set('#ffe2b4'); }); for (const o of [...root.children]) w.kit.add(o);
}

// a soft white line where the hull meets the water
function foam(g, x, y, z, yaw = 0) {
  const L = [[-18.7, 3.95], [-15.2, 4.05], [-11, 4.0], [-7, 3.98], [-3, 3.98], [1, 3.96], [3.5, 3.86], [6, 3.4], [8.5, 2.62], [10.8, 1.55], [12.4, .6], [13.5, 0]], O = [...L, ...L.slice(0, -1).reverse().map(([a, b]) => [a, -b])], P = [], K = [], I = [], n = O.length, C0 = new THREE.CatmullRomCurve3(O.map(([a, b]) => V(a, 0, b)), true, 'centripetal'), N = 150;
  for (let i = 0; i <= N; i++) { const p = C0.getPointAt(i / N % 1), t = C0.getTangentAt(i / N % 1), w = .28 + .22 * Math.sin(i * 1.7) * Math.sin(i * .61 + 1) + .12 * Math.sin(i * 4.1), q = .34 + .2 * Math.sin(i * 2.3 + 2); [[-.35, 0], [.02, q], [w * .5 + .1, q * .6], [w + .35, 0]].forEach(([d, a]) => { P.push(p.x + t.z * -d * -1, .035, p.z - t.x * d); K.push(1, 1, 1, a); }); if (i < N) for (let j = 0; j < 3; j++) { const a = i * 4 + j; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#dfeef0' })); m.name = 'foam'; m.renderOrder = 1; m.position.set(x, y, z); m.rotation.y = yaw; m.layers.set(1); m.userData.live = true; g.add(m); return m;
}

// lights: false keeps the windows dark at night; far: the light model for more than about 60 m; deep: only her stern throws a shadow (for the bears on board); open: false leaves out what stands on the open decks
export function ragaShip(w, g, x, y, z, yaw = 0, { lights = true, far = false, open = true, rig = false, deep = false } = {}) {
  const s = new THREE.Group(); s.name = 'raga'; s.position.set(x, y, z); s.rotation.y = yaw; s.userData.rig = rig; g.add(s);
  for (const n of far ? ['rlo'] : ['rhull0', 'rhull1', 'rhull2', 'rtop0', 'rtop1', 'rtop2', 'rsun', ...(open ? ['rdeck', 'rdine', 'rgear'] : [])]) { const o = w.get(n).clone(); o.traverse(k => { if (!k.isMesh) return; k.castShadow = !far && (deep ? n === 'rtop0' || n === 'rhull0' : /^r(hull|top)/.test(n)); k.receiveShadow = !far; if (!lights && k.material.name === 'rg_win') { k.material = k.material.clone(); k.material.emissive.set('#000'); } }); s.add(o); if (n === 'rgear') s.gear = o; if (n === 'rsun') s.sun = o; }
  return s;
}

// ---- where one can walk: two floors above each other, so the lists depend on how high somebody stands ----
const box = (x0, x1, z0, z1, top = 99) => [x0, x1, z0, z1, top];
const LOW = [ // dive deck and platform
  box(-7.48, -4, -4.2, 4.2), box(-11.1, -4, -4.2, -2.62), box(-11.45, -11, -2.8, -2.62), box(-15.3, -13.15, 3.93, 4.3), box(-13.2, -11.8, 4.0, 4.3), box(-11.85, -7, 3.93, 4.3), box(-15.3, -11.5, -4.3, -3.93), box(-15.3, -14.98, -2.78, 2.78),
  box(-14.66, -11.45, 2.2, 2.92), box(-13.45, -12.42, -2.92, -2.2), box(-15.1, -14.2, -1.38, 2.9), box(-13.17, -11.93, -.44, .44), box(-8, -7.4, -2.4, .42), box(-10.52, -7.75, 2.9, 4.2), box(-11.1, -10.9, 1.85, 2.05),
  box(-16.75, -15.1, -2.86, -2.80), box(-16.75, -15.1, -3.94, -3.88), box(-16.75, -15.1, 2.80, 2.86), box(-16.75, -15.1, 3.88, 3.94), box(-15.6, -15.1, -2.8, 2.8), box(-18.6, -18.3, -2.6, -2.2), box(-18.6, -18.3, 2.2, 2.6)];
const HIGH = [ // dining deck
  box(-4.72, -4, -4.2, 4.2), box(-15.2, -4, 3.9, 4.3), box(-15.2, -4, -4.3, -3.9), box(-15.3, -14.36, -4, 4), box(-5.25, -4, -3.4, -1.45), box(-6.45, -4, -4, -3.3), box(-5.36, -4, .76, 2.80), box(-11.32, -6.18, 3.16, 4),
  box(-11.9, -10.1, -.41, .41, 99), box(-9.2, -7.4, -.41, .41, 99), box(-14.24, -13.46, -1.1, 1.1, 99), box(-14.15, -12.25, 2.58, 3.32, 99), box(-14.15, -12.25, -3.32, -2.58, 99),
  box(-11.85, -10.15, .60, .92, D2 + .46), box(-11.85, -10.15, -.92, -.60, D2 + .46), box(-9.15, -7.45, .60, .92, D2 + .46), box(-9.15, -7.45, -.92, -.60, D2 + .46), box(-13.25, -12.93, -1.05, 1.05, D2 + .46), box(-14.1, -12.3, 1.99, 2.31, D2 + .46), box(-14.1, -12.3, -2.31, -1.99, D2 + .46), box(-14.5, -12.08, 3.51, 4, D2 + .47), box(-14.5, -12.08, -4, -3.51, D2 + .47),
  box(-12.17, -11.83, 1.78, 2.12, D2 + .6), box(-12.11, -11.99, -1.36, -1.24), box(-12.11, -11.99, 1.24, 1.36), box(-6.96, -6.84, 1.64, 1.76), box(-6.68, -6.56, -3.8, -3.68), box(-11.62, -7.45, -2.74, -2.60), box(-11.62, -11.48, -4, -2.6)];
const STAIR = [box(-12, -7.3, SZ, -2.6), box(-12, -7.3, -4.3, -3.93)];
const slope = x => D1 + clamp((x - SX0) / (SX1 - SX0), 0, 1) * (D2 - D1);
const deckY = x => x > -15.12 ? D1 : x < -16.45 ? D0 : D1 - (-15.12 - x) / 1.33 * (D1 - D0);
const BOUNCE = C('#c99a62'), lay = { cols: LOW, floor: D1 };
export function camDecks(x, y, z) { // where the lens may be: on the deck of the one who leads (lay.floor), or outside looking in over the rail
  const a = Math.abs(z), up = lay.floor > 3.5;
  if (z < SZ && z > -3.95 && x > SX0 - .1 && x < SX1 + .1) return y > slope(x) + .45 && y < (up || lay.st || x < -10.4 ? 6.3 : 3.6);
  if (up || (lay.st && y > 3.95)) { if (y < 4.4 || y > 6.32 || x > -4.82) return false; if (a > 3.75 || x < -14.75) return y > 5.42 && a < 9; return !(x < -12 && x > -14.6 && Math.abs(a - 2.95) < .4 && y < 5); }
  if (x < -15.3) return y > .9 && y < 5 && (a < 3.8 || y > 1.6);
  if (y > 3.68 || y < 1.5 || x > -7.62 || (x > -8.05 && z < .45) || (z < SZ + .1 && x > SX0)) return false; return a < 3.85 || (x < -11 && y > 2.5);
}
export function ragaDecks(w, g, z, extra = {}) {
  const low = [...LOW], high = [...HIGH, ...(extra.high || [])], still = o => { o.traverse(k => { k.castShadow = false; }); return o; }, s = ragaShip(w, g, 0, 0, 0, 0, { deep: true }); s.gear.userData.rig = s.sun.userData.rig = true; low.push(...(extra.low || []));
  g.userData.cell = 12; z.decks = { low, high }; z.tone = world => { world.hemi.intensity *= 1.22; world.hemi.groundColor.lerp(BOUNCE, .55); }; // under the roof: the sun comes back from the teak
  foam(g, 0, 0, 0); z.floor ??= D1; z.cols = z.floor > 3 ? high : low; z.rects = [[-18.45, -4.6, -4, 4]]; z.camOk = camDecks; z.dip = .8; z.pit = .3;
  z.top = (x, zz) => lay.floor > 3.5 || lay.st ? 6.28 : x < -15.25 || (zz < SZ && x > SX0) ? 9 : 3.64;
  z.layer = l => { const st = l.x > SX0 && l.x < SX1 && l.z < SZ + .02; lay.cols = st ? STAIR : l.y > 3.2 ? high : low; lay.floor = st ? slope(l.x) : l.y > 3.2 ? D2 : deckY(l.x); lay.st = st; return lay; };
  for (const n of ['rsaloon', 'rdoor']) still(w.put(n, g, 0, 0, 0)); w.get('rpane').traverse(k => { if (!k.isMesh) return; const m = new THREE.Mesh(k.geometry, w.ragaGlass ||= new THREE.MeshStandardMaterial({ color: '#cfe6ea', transparent: true, opacity: .16, roughness: .08, depthWrite: false })); m.name = 'pane'; m.renderOrder = 3; g.add(m); });
  // on the stairs the second bear walks where the first one has walked
  z.sight = (a, film) => { s.gear.visible = film || a.l.y < 3.9; s.sun.visible = !!film || a.l.x < -14.8; }; // nobody on board sees the sun deck; from above only the stairs and a piece of the floor can be seen
  const TR = new Float32Array(3 * 96), way = [0, 0, 0]; let tn = 0, tf = 0, lead = null; z.lead = () => way[2] < 0 ? null : way; way[2] = -1;
  z.trail = (a, f, film) => { z.sight(a, film); const A = a.l, F = f.l; if (lead !== a) { lead = a; tn = tf = 0; } const i = (tn - 1 + 96) % 96 * 3; if (!tn || Math.hypot(A.x - TR[i], A.z - TR[i + 2]) > .3) { const j = tn % 96 * 3; TR[j] = A.x; TR[j + 1] = A.y; TR[j + 2] = A.z; tn++; if (tn - tf > 95) tf = tn - 95; }
    way[2] = -1; const fl = y => y > D2 - .15 ? 2 : y > D1 + .1 ? 1 : 0, d = Math.hypot(A.x - F.x, A.z - F.z); if (fl(A.y) === fl(F.y) && fl(A.y) !== 1) { let m = 1e9; for (let k = Math.max(0, tn - 24); k < tn; k++) { const j = k % 96 * 3, e = Math.hypot(TR[j] - F.x, TR[j + 2] - F.z); if (e <= m && Math.abs(TR[j + 1] - F.y) < .5) { m = e; tf = k; } } return; } if (d < 1.3 && Math.abs(A.y - F.y) < 1) { way[0] = way[1] = way[2] = 0; return; }
    while (tf < tn - 1) { const j = tf % 96 * 3; if (Math.hypot(TR[j] - F.x, TR[j + 2] - F.z) < .42) tf++; else break; } const j = tf % 96 * 3, dx = TR[j] - F.x, dz = TR[j + 2] - F.z, l = Math.hypot(dx, dz) || 1; if (l > 3.4 || Math.abs(TR[j + 1] - F.y) > 1.6) { const q = Math.max(tf, tn - 5) % 96 * 3; F.set(TR[q], TR[q + 1], TR[q + 2]); f.vel.set(0, 0, 0); return; } way[0] = dx / l; way[1] = dz / l; way[2] = clamp((tn - tf) * .3 * 2.4, 2.4, 8); };
  return s;
}
const SEAT = D2 - .27, POLO = '#1f7f86', guest = (w, g, x, z, r, job, seed, o = {}) => { const p = w.person(g, x, z, r, { job, seed, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'], ...o }, SEAT); p.still = p.flat = p.chair = true; return p; };
const crew = (w, g, x, z, r, seed, y, o = {}) => w.person(g, x, z, r, { job: 'crew', shirt: POLO, seed, force: 1, ...o }, y);
const man = (L, x, z) => L.push(box(x - .25, x + .25, z - .25, z + .25));
const LAMPS = { deck: [[-12.6, 3.5, 1.2, 9], [-9.6, 3.5, .6, 9], [-13.5, 6.1, 0, 10], [-9.5, 6.1, 1.2, 11], [-6.2, 6.1, -1.6, 11], [-1, 6.1, 0, 12]] };

// ---- day 6: gear up, briefing, giant stride from the platform ----
export function deckZone(w, g, { finLook, std }) {
  const z = w.zone('deck', { group: g, off: [0, 5000], floor: D1, spawn: [-10.3, D1, .35, -PI / 2], label: 'Day 6  Dive deck', water: 1, rate: .3, capT: 690, verb: 'Put on the', spots: { guide: [-9.5, D1, -.9], stride: [-17.3, D0, -3.0] }, lights: LAMPS.deck }); z.taste = {}; ragaDecks(w, g, z); const { low, high } = z.decks;
  z.taste.gmask = { p: [-11.4, D1, .1], items: [] }; z.taste.gtank = { p: [-11.7, D1, 1.65], items: [w.put('rtank', g, -11.95, D1 + .04, 2.80, PI, 1)] }; z.taste.gfins = { p: [-12.6, D1, -1.65], items: [] };
  for (const [n, q, c, r] of [['m1', -.22, '#1d3566', .5], ['m2', .20, '#cc6a8f', -.4], ['m3', -.05, '#e8c21e', 2.6]]) { const o = w.put('rmask', g, -12.0 - (n === 'm3' ? .8 : .12), D1 + .805, q, PI / 2 + r, 1.25); o.traverse(k => { if (k.isMesh && k.material.name === 'rg_white') { k.material = k.material.clone(); k.material.color.set(c); } }); if (n !== 'm3') z.taste.gmask.items.push(o); }
  [['A', -13.2], ['B', -12.72]].forEach(([who, x]) => { for (const e of [0, .2]) { const f = w.put('fin', g, x + e, D1 + .52, -2.40, 0, .8); f.rotation.x = -PI / 2; finLook(f, who); z.taste.gfins.items.push(f); } });
  z.npc = { guide: w.person(g, -8.65, -1.05, -1.25, { job: 'diver', face: 'chai', hairdo: 'messy', seed: 2 }, D1) }; man(low, -8.65, -1.05);
  w.person(g, -14.45, -2.05, .9, { job: 'diver', face: 'tom', seed: 9, act: 'strap' }, D1); man(low, -14.6, -2.3); crew(w, g, -10.7, 2.55, PI + .5, 5, D1, { act: 'carry' }); man(low, -10.7, 2.55); w.person(g, -18.0, 1.5, -PI / 2, { job: 'photographer', face: 'mali', seed: 3 }, D0); man(low, -18.0, 1.5);
  guest(w, g, -11.0, .76, PI, 'guest', 41, { shirt: '#e8d9b0' }); guest(w, g, -11.4, -.76, 0, 'summer', 42); w.stamps(z, [[-17.7, D0, 3.1], [-8.5, D1, 1.9]]);
  return z; // dive.js plays this deck and calls z.trail
}

// ---- day 9: the meal on the upper deck, the last island ----
export function* buildShip8(w, buffet) {
  const g = new THREE.Group(); g.position.z = 14000; g.visible = false; w.scene.add(g); ocean(w, g, .001, '#1590ae');
  const isl = new THREE.Group(); isl.userData.live = true; g.add(isl); w.scatter('h_islet1', isl, [[70, -1, -190, .4, 2.6], [-190, -1, -150, 2, 2.2], [-210, -1, 110, 1, 2.4]], false); w.scatter('h_islet2', isl, [[-60, -1, -230, 0, 2.6], [-260, -1, -30, 1.2, 2], [-90, -1, 240, 3, 2.4]], false);
  const z = w.zone('deck8', { group: g, off: [0, 14000], floor: D2, spawn: [-9.5, D2, -1.75, -PI / 2], label: 'Dive boat', water: 1, rate: .5, capT: 835, spots: {}, aims: { island8: ['The last island', V(-60, 9, 13770), 420] }, lights: LAMPS.deck }); ragaDecks(w, g, z); const { low, high } = z.decks; new Dolphins(w, g, { x: -24, z: -13, dir: PI / 2, y: 0, every: 32 });
  yield;
  // people: guests at the tables, two of the crew, a diver at the rail
  guest(w, g, -10.6, .76, PI, 'guest', 51, { shirt: '#e8d9b0' }); guest(w, g, -11.4, .76, PI, 'summer', 52); guest(w, g, -11.1, -.76, 0, 'traveller', 53, { shirt: '#d98a3a' }); guest(w, g, -12.8, -3.72, 0, 'officelady', 55, { shirt: '#c94f4f' }); guest(w, g, -14.55, .5, PI / 2, 'backpacker', 56);
  crew(w, g, -5.75, 3.3, -PI / 2 - .5, 6, D2, { act: 'hips', props: [], hands: ['relax', 'relax'] }); man(high, -5.75, 3.3); crew(w, g, -5.75, -2.98, -PI / 2 + .5, 11, D2, { act: 'desk', props: [], hands: ['relax', 'relax'] }); man(high, -5.75, -2.98); w.person(g, -14.45, -2.05, .9, { job: 'diver', face: 'tom', seed: 9, act: 'strap' }, D1); man(low, -14.6, -2.3);
  w.stamps(z, [[-5.9, D2, .35], [-12.42, D2, 0], [-9.6, D1, .6]]);
  // the meal: buffet.js covers the counters; without it a few plain dishes stand there
  z.taste = { l_plate: { p: [-8.9, D2, 2.65], items: [] }, r_masks: { p: [-9.9, D1, 2.4], items: [] }, r_fins: { p: [-8.5, D1, 2.4], items: [] }, r_tanks: { p: [-12.8, D1, 1.7], items: [] } };
  z.meal = { bar: [-8.75, D2 + .92, 3.55, PI], salad: [-4.98, D2 + .90, 1.78, -PI / 2], drinks: [-4.92, D2 + .92, -2.40, -PI / 2], table: [[-8.3, D2 + .76, 0, 0]] };
  if (!buffet?.(w, g, z, z.meal)) for (const [k, n, x] of [['l_curry', 'curry', -10.2], ['l_rice', 'rice', -8.8], ['l_melon', 'melon', -7.4]]) z.taste[k] ||= { p: [x, D2, 2.65], items: [w.put('hf_' + n, g, x, D2 + .92, 3.55, 0, 1.25)] };
  const deckIsl = z.aims.island8[1]; z.play = (dt, api) => { z.trail(api.act, api.fol, api.filming); z.verb = api.step.id === 'rinse8' ? 'Rinse the' : undefined; isl.position.x = Math.max(-60, isl.position.x - dt * .9); deckIsl.x = -60 + isl.position.x; return false; };
  // back on land: she lies at the end of the pier
  { const p = new THREE.Group(), q = w.zones.pier8; p.position.z = 14450; p.visible = false; w.scene.add(p); w.zone('pier8_', { group: p }); q.with = [...(q.with || []), 'pier8_']; // a group of its own: the pier has been merged already
    ragaShip(w, p, -7, -1.3, -8.55); w.scatter('rfend', p, [-19, -14, -9, -4, 1].map(x => [x, -.35, -4.22, 0, 1]), false); }
}
