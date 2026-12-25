import * as THREE from 'three';
import { KINDS } from './paint.js';
import { Dolphins } from './nature.js';
import { ocean } from './kata.js';
import { Ship, box, man } from './aboard.js';
// The dive ship of days 5, 6 and 9: 37 m of brown steel, three decks and a sun deck. Models: build_raga.py.
// Her own space: x towards the bow (0 = the middle), y up from the water, z to starboard. The stern platform ends at x = -18.6.
//   ragaShip(w, g, x, y, z, yaw, { lights, far, open }) puts her into any scene as seen from outside and gives back the group;
// To walk through her: aboard.js (floors above each other, doors, rooms that are drawn only when the bears are near).
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
Object.assign(KINDS, { rg_wood: ['wood', { scale: 1.6, bump: .006 }], rg_soft: ['cloth', { scale: 1.1, bump: .008 }] }); // steel, paint and teak stay plain: their work is in the corner colours
import { D0, D1, D2 } from './aboard.js';

const FLAT = { rg_ceil: '#ffe6c4', rg_in: '#ffeccf', rg_white: '#0c0c0b', rg_hull: '#0b0403', rg_deck: '#040404', rg_steel: '#1a1712', rg_teak: '#060301' }; // a breath of own light: such a surface gets no brush pictures laid over it (paint.js), white steel stays smooth
export function kitRaga(w, root) { // models of the ship; at night her windows are warm
  w.prepKit(root, { rg_glow: [1.5, .55], rg_win: [.75, 0], rg_ceil: [.62, .62], rg_in: [.30, .5] }); root.traverse(o => { if (!o.isMesh) return; if (o.material.name === 'rg_win') o.material.emissive.set('#ffb45c'); if (FLAT[o.material.name]) o.material.emissive.set(FLAT[o.material.name]); if (o.material.name === 'rg_steel') o.material.color.setRGB(1.65, 1.46, 1.2); /* the light under a roof is blue: polished steel mirrors teak and cream too */ if (o.material.name === 'rg_deck') o.material.color.setRGB(1.14, 1, .80); /* the shade on deck is blue enough */ if (o.material.name === 'rg_glow') o.material.emissive.set('#ffe2b4'); }); for (const o of [...root.children]) w.kit.add(o);
}

// a soft white line where the hull meets the water
export function foam(g, x, y, z, yaw = 0) {
  const L = [[-18.7, 3.95], [-15.2, 4.05], [-11, 4.0], [-7, 3.98], [-3, 3.98], [1, 3.96], [3.5, 3.86], [6, 3.4], [8.5, 2.62], [10.8, 1.55], [12.4, .6], [13.5, 0]], O = [...L, ...L.slice(0, -1).reverse().map(([a, b]) => [a, -b])], P = [], K = [], I = [], n = O.length, C0 = new THREE.CatmullRomCurve3(O.map(([a, b]) => V(a, 0, b)), true, 'centripetal'), N = 150;
  for (let i = 0; i <= N; i++) { const p = C0.getPointAt(i / N % 1), t = C0.getTangentAt(i / N % 1), w = .28 + .22 * Math.sin(i * 1.7) * Math.sin(i * .61 + 1) + .12 * Math.sin(i * 4.1), q = .34 + .2 * Math.sin(i * 2.3 + 2); [[-.35, 0], [.02, q], [w * .5 + .1, q * .6], [w + .35, 0]].forEach(([d, a]) => { P.push(p.x + t.z * -d * -1, .035, p.z - t.x * d); K.push(1, 1, 1, a); }); if (i < N) for (let j = 0; j < 3; j++) { const a = i * 4 + j; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#dfeef0' })); m.name = 'foam'; m.renderOrder = 1; m.position.set(x, y, z); m.rotation.y = yaw; m.layers.set(1); m.userData.live = true; g.add(m); return m;
}

// lights: false keeps the windows dark at night; far: the light model for more than about 60 m; deep: only her stern throws a shadow (for the bears on board); open: false leaves out what stands on the open decks
export function ragaShip(w, g, x, y, z, yaw = 0, { lights = true, far = false, open = true, rig = false, deep = false } = {}) {
  const s = new THREE.Group(); s.name = 'raga'; s.position.set(x, y, z); s.rotation.y = yaw; s.userData.rig = rig; g.add(s);
  for (const n of far ? ['rlo'] : ['rhull0', 'rhull1', 'rhull2', 'rtop0', 'rtop1', 'rtop2', 'rsun', 'rchairs', 'rflight', ...(open ? ['rdeck', 'rdine', 'rgear'] : [])]) { const o = w.get(n).clone(); o.traverse(k => { if (!k.isMesh) return; k.castShadow = !far && (deep ? n === 'rtop0' || n === 'rhull0' : /^r(hull|top)/.test(n)); k.receiveShadow = !far; if (!lights && k.material.name === 'rg_win') { k.material = k.material.clone(); k.material.emissive.set('#000'); } }); s.add(o); } if (open && !far) { const o = w.get('rhatch').clone(); o.position.set(-7.4, D1, .5); s.add(o); }
  return s;
}

export const SEAT = D2 - .27, POLO = '#1f7f86', guest = (w, g, x, z, r, job, seed, o = {}) => { const p = w.person(g, x, z, r, { job, seed, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'], ...o }, SEAT); p.still = p.flat = p.chair = true; return p; };
export const crew = (w, g, x, z, r, seed, y, o = {}) => w.person(g, x, z, r, { job: 'crew', shirt: POLO, seed, force: 1, ...o }, y);

// ---- day 6: gear up, briefing, giant stride from the platform ----
export function deckZone(w, g, { finLook, std, buffet }) {
  const ship = w.ship, R = ship.room; 
  const z = w.zone('deck', { group: g, off: [0, 5000], floor: D1, spawn: [-10.3, D1, .35, -PI / 2], label: 'Raga', water: 1, rate: .3, capT: 690, verb: 'Put on the', spots: { guide: [-9.5, D1, -.9], stride: [-17.3, D0, -3.0] }, lights: ship.lamps('dive') }); z.taste = {}; ship.aboard(z, g); const { low, high } = z.decks, D = z.at.dive, U = z.at.dine;
  z.taste.gmask = { p: [-11.4, D1, .1], items: [] }; z.taste.gtank = { p: [-11.7, D1, 1.65], items: [w.put('rtank', g, -11.95, D1 + .04, 2.80, PI, 1)] }; z.taste.gfins = { p: [-12.6, D1, -1.65], items: [] };
  for (const [n, q, c, r] of [['m1', -.22, '#1d3566', .5], ['m2', .20, '#cc6a8f', -.4], ['m3', -.05, '#e8c21e', 2.6]]) { const o = w.put('rmask', g, -12.0 - (n === 'm3' ? .8 : .12), D1 + .805, q, PI / 2 + r, 1.25); o.traverse(k => { if (k.isMesh && k.material.name === 'rg_white') { k.material = k.material.clone(); k.material.color.set(c); } }); if (n !== 'm3') z.taste.gmask.items.push(o); }
  [['A', -13.2], ['B', -12.72]].forEach(([who, x]) => { for (const e of [0, .2]) { const f = w.put('fin', g, x + e, D1 + .52, -2.40, 0, .8); f.rotation.x = -PI / 2; finLook(f, who); z.taste.gfins.items.push(f); } });
  z.npc = { guide: w.person(D, -8.75, -1.25, -1.15, { job: 'diver', face: 'chai', hairdo: 'messy', seed: 2 }, D1) }; man(low, -8.75, -1.25);
  w.person(D, -14.45, -2.05, .9, { job: 'diver', face: 'tom', seed: 9, act: 'strap' }, D1); man(low, -14.6, -2.3); crew(w, D, -10.7, 2.55, PI + .5, 5, D1, { act: 'carry' }); man(low, -10.7, 2.55); w.person(D, -18.0, 1.5, -PI / 2, { job: 'photographer', face: 'mali', seed: 3 }, D0); man(low, -18.0, 1.5);
  guest(w, U, -11.0, .76, PI, 'guest', 41, { shirt: '#e8d9b0' }); guest(w, U, -11.4, -.76, 0, 'summer', 42); crew(w, U, -5.75, -2.98, -PI / 2 + .5, 11, D2, { act: 'desk', props: [], hands: ['relax', 'relax'] }); man(high, -5.75, -2.98); ship.folk(w, z); w.stamps(z, [[-17.7, D0, 3.1], [-8.5, D1, 1.9]]);
  z.meal = { bar: [-8.75, D2 + .92, 3.55, PI], salad: [-4.98, D2 + .90, 1.78, -PI / 2], drinks: [-4.92, D2 + .92, -2.40, -PI / 2], table: [[-8.3, D2 + .76, 0, 0]] }; buffet(w, z.at.food, z, z.meal); // breakfast stands ready
  w.aboard = z.play; return z; // dive.js plays this deck and calls w.aboard
}

// ---- day 9: the meal on the upper deck, the last island ----
export function* buildShip8(w, buffet) {
  const ship = w.ship || new Ship(w, [0, 0, 14000]); yield; // the morning's dives have brought her along already
  const g = new THREE.Group(); g.position.z = 14000; g.visible = false; w.scene.add(g); ocean(w, g, .001, '#1590ae'); yield;
  const isl = new THREE.Group(); isl.userData.live = true; g.add(isl); w.scatter('h_islet1', isl, [[70, -1, -190, .4, 2.6], [-190, -1, -150, 2, 2.2], [-210, -1, 110, 1, 2.4]], false); w.scatter('h_islet2', isl, [[-60, -1, -230, 0, 2.6], [-260, -1, -30, 1.2, 2], [-90, -1, 240, 3, 2.4]], false); yield;
  const z = w.zone('deck8', { group: g, off: [0, 14000], floor: D2, spawn: [-9.5, D2, -1.75, -PI / 2], label: 'Dive boat', water: 1, rate: .5, capT: 835, spots: {}, aims: { island8: ['The last island', V(-60, 9, 13770), 420] }, lights: ship.lamps('dine') }); ship.aboard(z, g); const { low, high } = z.decks, D = z.at.dive, U = z.at.dine; z.dolphins = new Dolphins(w, g, { x: -24, z: -13, dir: PI / 2, y: 0, every: 32 });
  yield;
  // people: guests at the tables, two of the crew, a diver at the rail
  guest(w, U, -10.6, .76, PI, 'guest', 51, { shirt: '#e8d9b0' }); guest(w, U, -11.4, .76, PI, 'summer', 52); guest(w, U, -11.1, -.76, 0, 'traveller', 53, { shirt: '#d98a3a' }); guest(w, U, -13.1, -3.72, 0, 'officelady', 55, { shirt: '#c94f4f' }); guest(w, U, -14.55, .5, PI / 2, 'backpacker', 56); yield;
  crew(w, U, -11.9, 2.75, -PI / 2 - .9, 6, D2, { act: 'hips', props: [], hands: ['relax', 'relax'] }); man(high, -11.9, 2.75); crew(w, U, -5.75, -2.98, -PI / 2 + .5, 11, D2, { act: 'desk', props: [], hands: ['relax', 'relax'] }); man(high, -5.75, -2.98); w.person(D, -14.45, -2.05, .9, { job: 'diver', face: 'tom', seed: 9, act: 'strap' }, D1); man(low, -14.6, -2.3); ship.folk(w, z); yield;
  w.stamps(z, [[-5.9, D2, .35], [-12.42, D2, 0], [-9.6, D1, .6]]); yield;
  // the meal: buffet.js covers the counters; without it a few plain dishes stand there
  z.taste = { l_plate: { p: [-8.9, D2, 2.65], items: [] }, r_masks: { p: [-9.9, D1, 2.4], items: [] }, r_fins: { p: [-8.5, D1, 2.4], items: [] }, r_tanks: { p: [-12.8, D1, 1.7], items: [] } }; yield;
  z.meal = { bar: [-8.75, D2 + .92, 3.55, PI], salad: [-4.98, D2 + .90, 1.78, -PI / 2], drinks: [-4.92, D2 + .92, -2.40, -PI / 2], table: [[-8.3, D2 + .76, 0, 0]] }; yield;
  const meal = buffet?.(w, z.at.food, z, z.meal); if (!meal) for (const [k, n, x] of [['l_curry', 'curry', -10.2], ['l_rice', 'rice', -8.8], ['l_melon', 'melon', -7.4]]) z.taste[k] ||= { p: [x, D2, 2.65], items: [w.put('hf_' + n, g, x, D2 + .92, 3.55, 0, 1.25)] }; yield;
  const deckIsl = z.aims.island8[1]; const live = z.play; z.play = (dt, api) => { if (live(dt, api)) return true; z.verb = api.step.id === 'rinse8' ? 'Rinse the' : undefined; isl.position.x = Math.max(-60, isl.position.x - dt * .9); deckIsl.x = -60 + isl.position.x; return false; }; yield;
  // back on land: she lies at the end of the pier
  { const p = new THREE.Group(), q = w.zones.pier8; p.position.z = 14450; p.visible = false; w.scene.add(p); w.zone('pier8_', { group: p }); q.with = [...(q.with || []), 'pier8_']; // a group of its own: the pier has been merged already
    ragaShip(w, p, -7, -1.3, -8.55); w.scatter('rfend', p, [-19, -14, -9, -4, 1].map(x => [x, -.35, -4.22, 0, 1]), false); }
}

// ---- day 5: dinner on the upper deck by night, at the pier; at nine she sails (steps dinner4 and sail4, zone din4) ----
// The ship stands still and the harbour moves: everything on land hangs in `coast`.
export function* buildSupper(w, buffet) {
  const ship = new Ship(w, [0, 0, 14200]); yield;
  const g = new THREE.Group(); g.position.z = 14200; g.visible = false; w.scene.add(g); w.water2(g, 0, -.02); yield;
  const coast = new THREE.Group(); coast.userData.live = true; coast.position.y = 1.3; g.add(coast); const M = (c, r = .8) => w.std({ color: c, roughness: r }), wood = M('#8a5a38'), dark = M('#3a2a22'), wall = M('#d8c4a0'), roof = M('#8c4632'), lit = w.std({ color: '#ffe2ae', emissive: '#ffcf86', emissiveIntensity: 1.5 }); yield;
  // the pier with its boards, piles, lamps, ticket house, crates
  for (let i = 0; i < 24; i++) w.box(coast, -26 + i * 2.6, -.1, 11.6, 2.56, .2, 14.4, i % 3 ? wood : M('#7d5032'), false); w.box(coast, 4, -.75, 11.7, 62.4, 1.1, 14, dark, false); for (let i = 0; i < 12; i++) w.box(coast, -26 + i * 5.5, -1.2, 4.6, .36, 2.9, .36, dark, false); yield;
  w.scatter('lamp', coast, [[-20, 0, 5.8, PI / 2], [-8, 0, 13.8, PI / 2], [-2, 0, 5.8, PI / 2], [10, 0, 13.8, PI / 2], [18, 0, 5.8, PI / 2], [30, 0, 13.8, PI / 2]], false); w.scatter('palm', coast, [[-34, 0, 21, 1, 1.2], [-16, 0, 20, 2, 1], [2, 0, 21, 3, 1.3], [22, 0, 20, 4, 1.1], [38, 0, 22, 5, 1.2], [56, 0, 21, 1, 1.2]], false); yield;
  w.box(coast, -9, 1.6, 18.6, 14, 3.2, .4, wall, false); w.box(coast, -9, 3.35, 17.6, 15, .18, 3.2, roof, false); for (const x of [-14, -10.6, -7.2, -3.8]) w.box(coast, x, 1.5, 18.36, 1.9, 1.5, .06, lit, false); w.sign(coast, 'Dive boats', -9, 2.75, 18.3, .8, { bg: '#d9542f', r: PI, glow: .8 }); yield;
  w.box(coast, 0, -.75, 62, 420, 1.3, 84, M('#3c4a36'), false); yield;
  { const c = new THREE.Group(); coast.add(c); const { bld, done } = w.builder(c); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) bld(-190 + i * 11.5 + R() * 4, 38 + (i % 3) * 13 + R() * 5, 8 + R() * 5, 5 + R() * (i % 5 ? 9 : 20), 9 + R() * 3, 1); done(); } yield;
  // lamps all along the bay: a point each, with its light in the water below
  { const n = 90, p = new Float32Array(n * 3), k = new Float32Array(n * 3), q = [], c = new THREE.Color(); let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const x = -230 + R() * 460, z = 19 + R() * 5, y = 1.2 + R() * 4.6; p.set([x, y, z], i * 3); c.set(['#ffc878', '#ffdca4', '#ffb45c', '#ff8a5a', '#a8e0d0'][i * 7 % 5]); k.set([c.r, c.g, c.b], i * 3); q.push([x, z, c.clone()]); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('color', new THREE.BufferAttribute(k, 3)); const d = document.createElement('canvas'); d.width = d.height = 32; const x = d.getContext('2d'), h = x.createRadialGradient(16, 16, 0, 16, 16, 16); h.addColorStop(0, '#fff'); h.addColorStop(.25, '#ffffffcc'); h.addColorStop(1, '#fff0'); x.fillStyle = h; x.fillRect(0, 0, 32, 32); const map = new THREE.CanvasTexture(d);
    const L = new THREE.Points(G, new THREE.PointsMaterial({ size: 1.5, map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); L.layers.set(1); L.frustumCulled = false; coast.add(L); } yield;
  const far = new THREE.Group(); far.userData.live = true; g.add(far); w.scatter('isleA', far, [[-150, -3, 210, 0, 2.6], [170, -3, -230, 2, 3]], false); w.scatter('isleB', far, [[60, -3, 260, 1, 2.8], [-190, -3, -170, 0, 2.4]], false); yield;
  const z = w.zone('din4', { group: g, off: [0, 14200], floor: D2, spawn: [-9.5, D2, -1.75, -PI / 2], label: 'Raga', water: 1, rate: .25, capT: 1262, spots: { rail4: [-11.72, D2, 2.75] }, lights: ship.lamps('dine') }); ship.aboard(z, g); const { low, high } = z.decks, D = z.at.dive, U = z.at.dine; yield;
  // other divers at the tables, two of the crew, one more on the dive deck
  guest(w, U, -10.6, .76, PI, 'guest', 61, { shirt: '#6b6fa8' }); guest(w, U, -11.4, .76, PI, 'officelady', 62, { shirt: '#c94f4f' }); guest(w, U, -11.0, -.76, 0, 'traveller', 63, { shirt: '#e0b04c' }); guest(w, U, -13.5, -3.72, 0, 'summer', 65); guest(w, U, -14.55, -.4, PI / 2, 'backpacker', 66); yield;
  crew(w, U, -6.0, 2.35, PI / 2 + PI + .5, 6, D2, { act: 'hips', props: [], hands: ['relax', 'relax'] }); man(high, -6.0, 2.35); crew(w, U, -5.75, -2.98, -PI / 2 + .5, 11, D2, { act: 'desk', props: [], hands: ['relax', 'relax'] }); man(high, -5.75, -2.98); crew(w, D, -14.45, -2.05, .9, 9, D1, { act: 'carry' }); man(low, -14.6, -2.3); ship.folk(w, z); yield;
  w.stamps(z, [[-5.9, D2, .35]]); yield;
  // the hot dishes under their steel lids: prawns and curry (buffet.js, HOT)
  z.taste = { p_prawns: { p: [-9.8, D2, 2.65], items: [] }, p_curry: { p: [-8.53, D2, 2.65], items: [] } }; z.meal = { bar: [-8.75, D2 + .92, 3.55, PI], salad: [-4.98, D2 + .90, 1.78, -PI / 2], drinks: [-4.92, D2 + .92, -2.40, -PI / 2], table: [[-8.3, D2 + .76, 0, 0]] }; buffet(w, z.at.food, z, z.meal); yield;
  // the white water behind her
  const wake = (() => { const P = [], K = [], I = [], n = 46; for (let i = 0; i <= n; i++) { const u = i / n, x = -17.6 - u * 74; for (const s of [-1, 1]) for (const [d, a] of [[.2, .10], [1.6 + u * 1.2, .55], [3.4 + u * 5.2, .8], [4.3 + u * 7.4, 0]]) { P.push(x, .05, s * (d + .22 * Math.sin(i * 1.9 + s + d * 3))); K.push(.62, .74, .84, a * (1 - u) ** 1.5 * (.72 + .28 * Math.sin(i * 2.7 + d * 5))); } if (i < n) for (const h of [0, 4]) for (let j = 0; j < 3; j++) { const a = i * 8 + h + j; I.push(a, a + 1, a + 8, a + 1, a + 9, a + 8); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 })); m.name = 'wake'; m.renderOrder = 1; m.layers.set(1); m.userData.live = true; m.frustumCulled = false; g.add(m); return m; })(), edge = foam(g, 0, 0, 0); edge.material.color.set('#8fa6bb'); yield;
  const L = { S: null, id: '' }, way = document.getElementById('way'), live = z.play, OUT = ['rhull0', 'rhull1', 'rhull2', 'rtop0', 'rtop1', 'rtop2', 'rsun', 'rflight', 'rdeck', 'rgear', 'rdine', 'chairs'], E = V(0, 0, 0), A = V(0, 0, 0); yield;
  z.depart = () => { L.k = 0; }; yield; // from finish() in game.js: the scene plays inside a cutscene and stays behind the last page
  z.play = (dt, api) => {
    const id = api.step.id; if (L.S !== api.S || L.id !== id) { const cont = L.S === api.S && L.id === 'dinner4'; L.S = api.S; L.id = id; L.k = -1; L.out = false; if (!cont || id !== 'sail4') { coast.position.x = coast.position.z = 0; L.v = 0; } if (id === 'sail4') { api.play('horn'); api.toast('Two long notes from the horn. Raga lets go of the pier.', 3600); } }
    if (id === 'sail4') { L.v = Math.min(3.2, L.v + dt * .22); coast.position.x -= L.v * dt; coast.position.z += L.v * dt * .30; } wake.material.opacity = Math.min(1, L.v / 2.4); z.sway = L.v;
    if (id !== 'sail4' || L.k < 0) return live(dt, api);
    // side by side at the rail, then she is seen from the water with all her lamps
    if (!L.k) { z.getUp?.(api); api.toast('Middle Bear: "Bye, Phuket! See you in four days!"', 3600); } L.k += dt; const k = L.k, t = api.T(), port = api.view.w < api.view.h; way.hidden = true; api.prompt(''); api.S.clock = Math.max(api.S.clock, Math.min(1262, 1258 + k * .3));
    for (const [b, x, q] of [[api.big, -11.95, 3.02], [api.cub, -11.58, 2.42]]) { b.l.set(x, D2, q); b.vel.set(0, 0, 0); b.ground = true; b.yaw = b.root.rotation.y = b === api.big ? -.10 : -.22; if (k > .8 && k < 5) b.wave = Math.max(b.wave, .3); } api.place(); live(0, { ...api, act: api.act, fol: api.fol, get mode() { return api.mode; }, get filming() { return true; }, camera: api.camera, T: api.T, view: api.view, off: api.off, S: api.S, step: api.step, zone: z, big: api.big, cub: api.cub, inp: { x: 0, z: 0 }, prompt() { }, marker() { }, toast() { } }); api.big.animate(dt, t); api.cub.animate(dt, t);
    const c = api.camera, out = k > 6.2; if (!out) { E.set((port ? -10.3 : -10.0) + k * .05, D2 + 2.05, port ? .35 : .7).add(api.off); A.set(-12.15, D2 + .95, 4.2).add(api.off); c.position.copy(E); ship.see(['rdine', 'rflight', 'rdeck', 'rtop0', 'rhull0', 'rtop1']); z.at.food.visible = z.at.dine.visible = true; z.at.saloon.visible = false; }
    else { const q = k - 6.2; E.set(31 + q * 1.3, 2.4 + q * .55, -15 - q * .6).add(api.off); A.set(port ? 4 : 0, port ? 5.2 : 4.4, 2).add(api.off); c.position.copy(E); ship.see(OUT); z.at.dine.visible = z.at.dive.visible = true; z.at.food.visible = z.at.saloon.visible = false; }
    if (L.out !== out) { L.out = out; w.stir = 1; } c.rotation.order = 'XYZ'; c.lookAt(A); const f = out ? (port ? 60 : 44) : port ? 62 : 50; if (Math.abs(c.fov - f) > .1) { c.fov = f; c.updateProjectionMatrix(); } api.camP.copy(c.position); api.look.copy(A); z.again = true;
    return true;
  };
}
