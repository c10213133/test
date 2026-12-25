import { breakfastRoom } from './rooms.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, paintByName, KINDS } from './paint.js';
import { rnd } from './world.js';
import { FOOD } from './day4_data.js';
import { breakfast, smoke } from './temples.js';
import { buildSkybar } from './skybar.js';
import { buildHotaru } from './hotaru.js';
import { ground, ruins, lensOk, PRANG, CHEDI, HEAD } from './ayut.js';
import { scenery, look, canalWater, ROW2 } from './float.js';
// Day 4: hotel breakfast, floating market by paddle boat, Ayutthaya, omakase, sky bar. All layouts are our own.
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrapA = d => Math.atan2(Math.sin(d), Math.cos(d));
export const NEWKINDS = { brick: ['roof', { bump: .02 }], brickdark: ['roof', { bump: .02 }], stucco: ['stone', { scale: .9 }], sandstone: ['stone', { scale: 2.6, bump: .01 }], rootbark: ['wood', { scale: 1.1 }], leaflight: ['leaf', { bump: .012 }], signwood: ['wood'], shopwall: ['wood', { scale: .5 }], shopteal: ['wood', { scale: .5 }], sampanwood: ['wood', { scale: 1.4 }], sampanin: ['wood', { scale: 1.6 }], basket: ['cloth', { scale: 3 }], clay: ['stone', { scale: 2 }], railred: ['wood'], awnG: ['cloth', { scale: .5 }], saffron: ['cloth', { scale: 1.4 }], seatpad: ['cloth', { scale: 1.5 }] };
// shared scene tools for this day and the next one
export function tools(w) {
  const std = o => w.std(o), M = new THREE.Matrix4();
  const at = z => { const g = new THREE.Group(); g.position.z = z; g.visible = false; g.userData.pour = 4000; w.scene.add(g); return g; };
  // many boxes, one mesh per material
  const batch = g => { const by = new Map(); return { box(x, y, z, a, b, c, m, ry = 0, rx = 0) { const q = new THREE.BoxGeometry(a, b, c); if (rx) q.rotateX(rx); if (ry) q.rotateY(ry); q.translate(x, y, z); (by.get(m) || by.set(m, []).get(m)).push(q); }, done(cast = true) { for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = cast; o.receiveShadow = true; g.add(o); } by.clear(); } }; };
  const mk = (z, l) => l.forEach(a => w.col(z, ...a));
  const bulbs = (g, pts, r = .07, base = 2.2) => { const m = std({ color: '#ffd59a', emissive: '#ffb255', emissiveIntensity: base }); w.nightMats.push({ m, base, min: .3 }); const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), m, pts.length); pts.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(...p))); im.computeBoundingSphere(); g.add(im); };
  const swag = (x0, z0, x1, z1, y, n, sag = .5) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x0 + (x1 - x0) * t, y - Math.sin(t * PI) * sag, z0 + (z1 - z0) * t]; });
  const folk = (g, n, x0, x1, z0, z1) => { const C = ['#e8d9b0', '#c94f4f', '#4f8a8b', '#dfe5e0', '#6b6fa8', '#b86a8c']; for (let i = 0; i < n; i++) { const p = w.person(g, rnd(x0, x1), rnd(z0, z1), 0, { job: i % 3 === 1 ? 'local' : 'tourist', shirt: C[i % 6] }); p.route = [x0, x1, rnd(.7, 1.2) * (i % 2 ? 1 : -1)]; } };
  const seated = (p, act = 'eat') => { p.act = act; p.still = true; return p; };
  const panel = (g, lines, x, y, z, W, H, r, bg = '#f1e6cc', fg = '#3a2a1c') => { const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * H / W); const k = c.getContext('2d'); k.fillStyle = bg; k.fillRect(0, 0, c.width, c.height); k.fillStyle = fg; let yy = 0; for (const [t, s, b] of lines) { yy += s * 1.45; k.font = `${b || 600} ${s}px "Noto Sans",system-ui,sans-serif`; k.fillText(t, 44, yy); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), std({ map: t, roughness: .8, emissiveMap: t, emissive: '#fff', emissiveIntensity: .18 })); m.position.set(x, y, z); m.rotation.y = r; g.add(m); return m; };
  // the shared last part of a frame when a level moves the bears itself
  const face = (b, yaw) => { b.vel.set(0, 0, 0); b.ground = true; b.yaw = b.root.rotation.y = yaw; };
  const after = (dt, api) => { w.update(dt, api.T(), api.act.root.position); w.setTime(api.S.clock / 60); api.clock(); };
  const F = V(0, 0, 0), G = V(0, 0, 0);
  const chase = (dt, api, x, y, z, yaw, R, pit = .24) => { // yaw: heading as (cos, sin) in x, z
    if (api.mode === 'photo') { api.act.root.visible = api.fol.root.visible = false; const c = api.camera; c.position.copy(api.act.root.position); c.position.y += api.act === api.big ? 1.62 : 1.05; c.rotation.order = 'YXZ'; c.rotation.set(clamp(-api.pitch, -.6, 1.2), api.yaw, 0); if (Math.abs(c.fov - 46) > .1) { c.fov += (46 - c.fov) * Math.min(1, dt * 8); c.updateProjectionMatrix(); } api.checkAim(); return; }
    if (!api.dragging()) { api.yaw += wrapA(-PI / 2 - yaw - api.yaw) * Math.min(1, dt * 1.8); api.pitch += (pit - api.pitch) * Math.min(1, dt * 1.5); }
    const e = clamp(api.pitch, .05, 1.1); F.set(x, y, z).add(api.off); G.set(F.x + Math.sin(api.yaw) * Math.cos(e) * R, F.y + Math.sin(e) * R, F.z + Math.cos(api.yaw) * Math.cos(e) * R); const k = 1 - Math.exp(-dt * 7); api.camP.lerp(G, k); api.look.lerp(F, k); api.camera.position.copy(api.camP); api.camera.lookAt(api.look); const f = 54 + (innerWidth < innerHeight ? 14 : 0); if (Math.abs(api.camera.fov - f) > .1) { api.camera.fov += (f - api.camera.fov) * Math.min(1, dt * 6); api.camera.updateProjectionMatrix(); }
  };
  const mats = { stone: paint(std({ color: '#d8d0c2', roughness: .7 }), 'stone', { scale: 1.2 }), wood: paint(std({ color: '#7a4d2e', roughness: .6 }), 'wood'), dkwood: paint(std({ color: '#4e3220', roughness: .6 }), 'wood'), dark: paint(std({ color: '#2b3033', roughness: .5 }), 'metal'), brass: paint(std({ color: '#d0a04a', roughness: .3, metalness: .8 }), 'metal'), grass: paint(std({ color: '#6b7f42', roughness: .95 }), 'leaf', { scale: .35 }), glass: std({ color: '#bfe0e6', roughness: .05, transparent: true, opacity: .22, depthWrite: false }) };
  const wall = (c, s = .7) => paint(std({ color: c, roughness: .88 }), 'plaster', { scale: s });
  return { std, at, batch, mk, bulbs, swag, folk, seated, panel, face, after, chase, mats, wall };
}
// E, Enter and the on-screen prompt also work inside a level's own mechanic
let used = 0; addEventListener('keydown', e => { if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) used = performance.now(); }); document.getElementById('pr')?.addEventListener('click', () => { used = performance.now(); });
export const took = api => { const k = api.inp.jump || performance.now() - used < 250; api.inp.jump = false; used = 0; return k; };

// a kinder word than "Talk" for things that are not people
const PR = document.getElementById('pr'); export const relabel = (s, api) => { if (!PR.hidden) PR.textContent = (api.touch ? '' : 'E  ') + s; };

export function* buildDay4(w, extra) {
  Object.assign(KINDS, NEWKINDS); w.addKit(extra, { candle: [2, .3], ember: [1.6, .8], kiteA: [.6, .25], kiteB: [.6, .25], kiteC: [.6, .25], cream: [.05, 0] }); yield;
  const { std, at, batch, mk, bulbs, swag, folk, seated, panel, face, after, chase, mats, wall } = tools(w), T = w.texs; let g, z, B;

  yield 1;
  // ---- hotel breakfast room ----
  g = at(10000); B = batch(g); w.floor(g, 0, 0, 15, 10.4, null, 1, 0, { color: '#b9ab94' }); const cr = wall('#e8d9bc'), teal = wall('#2f6f70'); yield;
  B.box(0, 2.2, 5.1, 15, 4.4, .2, cr); B.box(-7.4, 2.2, 0, .2, 4.4, 10.4, teal); B.box(7.4, 2.2, -2.2, .2, 4.4, 6, cr); B.box(7.4, 2.2, 4.4, .2, 4.4, 1.4, cr); B.box(7.4, 3.8, 2.2, .2, 1.2, 3.2, cr); B.box(0, 4.45, 0, 15, .15, 10.4, cr); yield;
  for (let x = -7.4; x <= 7.5; x += 2.96) B.box(x, 2.2, -5.1, .16, 4.4, .2, mats.dkwood); B.box(0, .45, -5.1, 15, .9, .2, mats.dkwood); B.box(0, 4.1, -5.1, 15, .5, .24, mats.dkwood); for (const x of [-4.5, 0, 4.5]) B.box(x, 4.3, 0, .2, .2, 10, mats.dkwood); for (const q of [.55, 3.85]) B.box(7.34, 1.6, q, .3, 3.2, .16, mats.brass); B.box(7.34, 3.24, 2.2, .3, .16, 3.4, mats.brass); B.done(false); yield;
  w.box(g, 9.2, 2, 2.2, .2, 4, 6, std({ color: '#ffe9c6', emissive: '#ffdca6', emissiveIntensity: .9 }), false); w.floor(g, 8.4, 2.2, 2, 6, T.planks, 4.2, .001); w.sign(g, 'Lobby', 7.2, 3.75, 2.2, .42, { bg: '#2b3033', r: -PI / 2, glow: .7 }); w.sign(g, 'Good morning!', -7.25, 3, 0, .7, { bg: null, fg: '#ffe2a8', r: PI / 2, glow: .8 }); yield;
  { const c = new THREE.Group(); c.position.y = -16; g.add(c); const { bld, done } = w.builder(c); for (let i = 0; i < 34; i++) bld(rnd(-150, 150), rnd(-190, -40), rnd(12, 24), rnd(10, i % 3 ? 26 : 70), rnd(10, 20), i % 2); done(); w.floor(c, 0, -120, 500, 260, null, 1, 0, { color: '#8d8a90' }); } yield;
  z = w.zone('hotel3', { group: g, off: [0, 10000], spawn: [2.4, 0, -.9, -PI / 2], rects: [[-7.2, 7.2, -4.7, 4.9]], label: 'Hotel breakfast', dip: .55, indoor: 1, rate: .4, capT: 432, spots: { guide3: [5.4, 0, 2.2] }, lights: [[-4.5, 3.8, 0, 16], [0, 3.8, 0, 16], [4.5, 3.8, 0, 16]], camOk: (x, y, q) => Math.abs(x) < 7.1 && q < 4.8 && q > -4.9 && y < 4.2 }); z.taste = {}; yield;
  w.scatter('sideboard', g, [[-4.2, 0, -3.9], [.6, 0, -3.9]]); mk(z, [[-4.2, -3.9, 3.8, 1.2, 1.03], [.6, -3.9, 3.8, 1.2, 1.03]]); [['b_rice', -5.2], ['b_fruit', -2.6], ['b_coffee', 1.2]].forEach(([k, x]) => z.taste[k] = { p: [x, 0, -2.6], items: [-.32, .32].map(q => w.put(k, g, x + q, 1.06, -3.42, 0, 1.1)) }); yield;
  w.person(g, -1.8, -4.3, 0, { job: 'barista', seed: 3 }); { const tb = [[-4.6, 1], [-.6, 1.6], [-4.4, 3.7]]; mk(z, tb.map(a => [a[0], a[1], 1.8, 1.6, .8])); breakfast(w, g, z, tb); breakfastRoom(w, g, z, tb); } yield;
  z.npc = { guide3: w.person(g, 6.4, 2.9, -2.2, { job: 'guide', face: 'lek', hairdo: 'cap', seed: 4 }) }; w.scatter('trough', g, [[-6.4, 0, -1.4, PI / 2, .8], [5.4, 0, 4.5, 0, .8], [6.7, 0, -3.8, PI / 2, .8]]); mk(z, [[-6.4, -1.4, .9, 2, .9], [5.4, 4.5, 2, .9, .9], [6.7, -3.8, .9, 2, .9]]); w.stamps(z, [[-6.5, 0, 4.2]]);

  yield 1;
  // ---- floating market ----
  g = at(10350); B = batch(g); w.water2(g, 1, .001); { const q = w.waters[w.waters.length - 1][1]; q.material = canalWater(w); } const mud = paint(std({ color: '#6f5f42', roughness: .95 }), 'stone', { scale: .7 }); yield;
  const land = [[-150, -35.4, -90, -6.9], [-22.6, 150, -90, -6.9], [-35.4, -22.6, -90, -48], [-150, -36.4, 8, 90], [-36.4, 9.1, 6.9, 90], [21.9, 150, 6.9, 90], [9.1, 21.9, 52, 90]]; for (const [a, b, c, d] of land) { B.box((a + b) / 2, -.6, (c + d) / 2, b - a, 2.0, d - c, mud); B.box((a + b) / 2, .42, (c + d) / 2, b - a - .5, .16, d - c - .5, mats.grass); } B.done(false); yield;
  B.box(-47, .78, 11, 18.4, .24, 8.6, mats.wood); for (let x = -55.5; x < -38; x += 2.85) for (const q of [6.9]) B.box(x, .4, q, .24, 1.9, .24, mats.dkwood); for (const [x, q, a, c] of [[-51.8, 6.85, 8.2, .1], [-40.6, 6.85, 5.4, .1], [-56, 11, .1, 8.4]]) { B.box(x, 1.75, q, a, .08, c, mats.dkwood); B.box(x, 1.35, q, a, .06, c, mats.dkwood); } B.done(false); yield;
  B.box(-47, 4.2, 13.9, 19, .16, 4, paint(std({ color: '#9c4a2c', roughness: .6 }), 'roof', { scale: .8 }), 0, .14); for (const x of [-55.6, -47, -38.4]) B.box(x, 2.5, 12.3, .18, 3.4, .18, mats.dkwood); B.done(); yield;
  w.sign(g, 'Paddle boats', -47, 3.66, 12.2, .62, { bg: '#a83a2c', r: PI, glow: .5 }); w.scatter('van', g, [[-60.5, .5, 13, .4]]); yield;
  z = w.zone('float', { group: g, off: [0, 10350], floor: .9, spawn: [-51.6, .9, 10.2, 1.78], rects: [[-55.7, -38.3, 7.1, 14.9]], label: 'Floating market', water: 1, rate: .5, capT: 660, spots: { boatlady: [-44, .9, 8.6], dock: [-46, 0, 4.4] }, aims: { flowers: ['The flower boat', V(48, 1.1, 10346.6), 24] }, lights: [] }); z.taste = {}; yield;
  z.npc = { boatlady: w.person(g, -41.6, 9.2, -PI / 2, { job: 'fruit', lift: 0, face: 'cook', act: 'back', hands: ['relax', 'relax'], props: [], shirt: '#5f7fae', force: 1, seed: 9 }, .9) }; { w.box(g, -49.6, 1.3, 13.4, 1.3, .8, 1.3, mats.wood); mk(z, [[-49.6, 13.4, 1.3, 1.3, 1.7], [-44.2, 14.1, 2.8, 1.3, 9], [-47, 14.1, 2.8, 1.3, 9], [-47.6, 7.6, 2.4, 1.0, 1.7], [-39.9, 7.6, 2.4, 1.0, 1.7]]); }
  yield* scenery(w, g, z, {}); w.scatter('hump', g, [[2, 0, 0, PI / 2, 1]], false);
  const boats = []; yield; // [x, z]: solid boats on the canal
  { const sel = [['fl_noodle', -14, -3.3, 0, 'f_noodle', '#33508c'], ['fl_krok', 12.9, 27, -PI / 2, 's_krok', '#3f6aa8'], ['fl_fruit', 33, 3.3, PI, 'f_mango', '#4f7ab0'], ['fl_prawn', -31.6, -27, -PI / 2, 's_prawn', '#33508c'], [null, 48, -3.4, 0, null, '#c84a6a']];
    for (const [k, x, q, r, f, sh] of sel) { const c = Math.cos(r), s = Math.sin(r), px = x - 1.45 * c, pz = q + 1.45 * s, face = Math.abs(c) > .5 ? (q > 0 ? PI : 0) : (x < (q > 0 ? 15.5 : -29) ? PI / 2 : -PI / 2); const p = seated(w.person(g, px, pz, face, { job: 'fruit', hairdo: 'ngob', lift: 0, shirt: sh, force: 1, seed: 50 + boats.length }, -.36), k ? 'cookSit' : 'sit'); p.flat = true; if (k) z.taste[k] = { p: [x, 0, q], items: [w.put(f, g, x + 1.35 * c, .54, q - 1.35 * s, r, 1.5)] }; } } yield;
  boats.push(...[...ROW2.flat(), [48, -3.4, 0]].flatMap(([x, q, t]) => [-1.7, 0, 1.7].map(d => [x + Math.cos(t) * d, q - Math.sin(t) * d, 1.45, ...(Math.abs(q) < 8 ? [0, -Math.sign(q)] : [-Math.sign(x - (q > 0 ? 15.5 : -29)), 0])]))); yield; // the second row: three round bumpers to a boat, and the side of the lane: who touches one glides past on that side
  smoke(g, [[-13.67, .75, -3.3], [12.9, .7, 26.6], [-31.6, .7, -27.3], [26.2, .75, -3.2], [-5.3, .75, 3.2], [6.9, 1.9, -7], [14.4, 1.9, -7], [32, 1.9, 7], [-28, 1.9, 7]], { h: 2.6, size: 96, a: .66, n: 11 }); yield;
  z.traffic = [[-10, 1.55, 1.1], [40, -1.55, -1.3], [-38, 1.55, 1.1], [12, -1.55, -1.3], [28, 1.55, 1.1], [-16, -1.55, -1.3]].map(([x, q, v], i) => { const b = z.movers[i], T = i === 2 || i === 3, L = T ? -3.3 : -1.45; const p = seated(w.person(b, L, 0, PI / 2, { job: 'boatman', hairdo: 'ngob', hands: ['grip', 'grip'], props: ['paddle'], shirt: ['#3a5a9a', '#c84a6a', '#33508c', '#4f8a8b', '#5a86b0', '#3a5a9a'][i], seed: 60 + i }, T ? -.22 : -.36), 'row'); p.flat = true; const s = (T ? [-2.4, 0, 2.4] : [-1, 1]).map(d => { const a = [x + d, q, 1.55]; a.d = d; boats.push(a); return a; }); return { b, v, x, q, s }; }); yield;
  // people on the landings: they stroll along, look at the goods, bargain
  { const T = ['tourist', 'summer', 'traveller', 'local', 'shopper', 'photographer'], C = ['#e8d9b0', '#c94f4f', '#4f8a8b', '#dfe5e0', '#6b6fa8', '#e0a040'], P = (x, q, r, o) => { const p = w.person(g, x, q, r, o, .9); p.flat = true; return p; };
    [[-20, -5.95, -23, 9], [3, -6.0, -12, 24], [30, -5.95, 20, 50], [-18, 5.95, -32, 0], [36, 6.0, 22, 52]].forEach(([x, q, a, b], i) => { P(x, q, 0, { job: T[i], shirt: C[i], seed: 30 + i }).route = [a, b, i % 2 ? -.6 : .7]; });
    [[-15.4, -6.35, PI, 1], [-7, -6.3, PI, 3], [7.4, -6.35, PI, 0], [26, 6.35, 0, 4], [-25.2, 6.35, 0, 1], [6, 6.35, 0, 5], [40, -6.35, PI, 2], [-46.4, 12.35, 0, 1], [-43.4, 12.3, 0, 4], [-47.9, 8.75, PI, 2]].forEach(([x, q, r, t], i) => P(x, q, r, { job: T[t], shirt: C[(i + 2) % 6], act: i % 3 ? 'take' : 'point', props: [], hands: ['relax', 'relax'], seed: 70 + i }));
    [[-19.7, -7.75, 0], [-11, -7.75, 0], [14.7, -7.75, 0], [31.9, -7.75, 0], [-20, 7.75, PI], [-2.9, 7.75, PI], [25.4, 7.75, PI], [42.5, 7.75, PI], [-47, 14.6, PI], [-43.9, 14.6, PI], [-46.7, 7.15, 0]].forEach(([x, q, r], i) => P(x, q, r, { job: i % 3 ? 'seller' : 'granny', act: ['offer', 'fan', 'idle'][i % 3], shirt: C[(i * 2) % 6], seed: 80 + i })); } yield;
  z.boat = new THREE.Group(); g.add(z.boat); z.boat.add(z.own); const oar = w.put('paddle', z.boat, -.4, 1, .8, 0, 1.15); oar.userData.rig = true; z.boat.position.set(-46, 0, 5.3); yield;
  const rip = new THREE.InstancedMesh(new THREE.RingGeometry(.42, .5, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#eaf6ee', transparent: true, opacity: .35, depthWrite: false }), 10), RM = new THREE.Matrix4(), rp = Array.from({ length: 10 }, () => ({ x: 0, z: 0, t: 9 })); rip.frustumCulled = false; g.add(rip); let ri = 0; yield;
  w.stamps(z, [[-49.6, 1.7, 13.4], [-29, -.3, -41], [15.5, -.3, 45], [54, -.3, 2.5]]); z.stamps.slice(1).forEach(s => s.o.scale.setScalar(1.7)); yield;
  const CREW = [[null, .75, .05], [null, -1.3, .3]], seen = V(0, 0, 0); z.camOk = (x, y, q) => (x < -37 && q < 14 && q > -5.6 && (y < 3.5 || q < 11.6)) || y > 1.2 && x > -37 && (Math.abs(q) < 4.8 || Math.abs(x - (q > 0 ? 15.5 : -29)) < 4.4); yield;
  const water = [[-56, 55, -3.75, 3.75], [11.8, 19.2, 0, 48], [-32.7, -25.3, -44, 0]], wet = (x, q) => water.some(r => x > r[0] + .9 && x < r[1] - .9 && q > r[2] + .9 && q < r[3] - .9), P = { S: null }, PAD = ['snacks3', 'flowers3', 'dock3']; z.pad = P; z.water_ = water; yield;
  z.play = (dt, api) => { const z = api.zone;
    const id = api.step.id, t = api.T(); const slow = [1, 1]; for (const f of z.traffic) { const a = (P.x - f.x) * Math.sign(f.v), h = f.s.length > 2 ? 4 : 2.6; if (P.S && a > 0 && a < h + 4 && Math.abs(P.z - f.q) < 1.7) slow[f.v > 0 ? 0 : 1] = clamp((a - h) / 4, 0, 1); } P.wait = Math.min(slow[0], slow[1]) < .3 ? (P.wait || 0) + dt : Math.max(0, (P.wait || 0) - dt); if (P.wait > 5) slow[0] = slow[1] = Math.max(.6, Math.min(...slow)); // a whole lane slows down for the bears, but not for ever
    for (const f of z.traffic) { f.x += f.v * dt * slow[f.v > 0 ? 0 : 1]; if (Math.abs(f.x) > 74) f.x = -Math.sign(f.v) * 74; for (const a of f.s) a[0] = f.x + a.d; f.b.position.set(f.x, Math.sin(t * 1.5 + f.x * .1) * .03, f.q); f.b.rotation.y = f.v > 0 ? 0 : PI; } look(z, api.camera.position, api.camera);
    if (!PAD.includes(id)) { P.S = null; z.boat.position.set(-46, 0, 5.3); z.boat.rotation.y = 0; for (const s of z.stamps) if (s.y < 0) s.o.position.y = .8; return; }
    if (P.S !== api.S) { Object.assign(P, { S: api.S, x: id === 'snacks3' ? -46 : id === 'flowers3' ? 30 : 40, z: id === 'snacks3' ? 2.5 : 0, yaw: id === 'dock3' ? PI : 0, v: 0, ph: 0, cd: 0, bump: 0, end: 0 }); api.yaw = -PI / 2 - P.yaw; api.camP.set(P.x - Math.cos(P.yaw) * 7, 3, 10350 + P.z); api.look.set(P.x, 1, 10350 + P.z); }
    const go = api.mode === 'play', f = go ? -api.inp.z : 0, s = go ? api.inp.x : 0, fast = api.inp.run ? 1.45 : 1, was = Math.floor(P.ph / PI); P.bump = Math.max(0, P.bump - dt); P.cd = Math.max(0, P.cd - dt);
    if (Math.abs(f) > .1 || Math.abs(s) > .3) P.ph += dt * 4.4 * fast; const beat = Math.sin(P.ph) ** 2; P.v += (f > .1 ? f * 5.4 * fast * beat : f < -.1 ? f * 2.6 : 0) * dt; P.v *= Math.exp(-dt * .62); P.yaw = wrapA(P.yaw + s * (.62 + .16 * Math.min(3, Math.abs(P.v))) * dt);
    const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), nx = P.x + cy * P.v * dt, nz = P.z + sy * P.v * dt; if (wet(nx, nz)) { P.x = nx; P.z = nz; } else { if (wet(nx, P.z)) P.x = nx; else if (wet(P.x, nz)) P.z = nz; P.v *= Math.exp(-dt * 2.4); if (!P.bump && P.v > 1.6) { P.bump = 1.5; api.play('boom', .12); api.toast('Gently off the bank!', 1100); } }
    for (const b of boats) { const dx = P.x - b[0], dz = P.z - b[1], d = Math.hypot(dx, dz), R = b[2] || 2.1; if (d < R && b.length > 3) { const n = dx * b[3] + dz * b[4], t = Math.min(1, dt * 7) * (Math.sqrt(Math.max(0, n * n - d * d + R * R)) - n); P.x += b[3] * t; P.z += b[4] * t; P.v *= Math.exp(-dt * .5); if (!P.bump && P.v > 2.2) { P.bump = 1.2; api.play('boom', .10); } } else if (d < R && d > .01) { const k = (R - d) / d; if (wet(P.x + dx * k, P.z + dz * k)) { P.x += dx * k; P.z += dz * k; } else P.v = Math.min(P.v, .3); P.v *= Math.exp(-dt * 1.5); if (!P.bump && P.v > 1.8) { P.bump = 1.2; api.play('boom', .12); } } }
    if (Math.floor(P.ph / PI) !== was) { api.play('step', 1.4); const r = rp[ri = (ri + 1) % 10], sd = was % 2 ? 1 : -1; r.x = P.x + cy * 1.1 - sy * sd; r.z = P.z + sy * 1.1 + cy * sd; r.t = 0; } for (let i = 0; i < 10; i++) { const r = rp[i]; r.t += dt; const k = r.t > 1.4 ? 0 : .6 + r.t * 1.5; RM.makeScale(k, 1, k).setPosition(r.x, .05, r.z); rip.setMatrixAt(i, RM); } rip.instanceMatrix.needsUpdate = true;
    const b = z.boat; b.position.set(P.x, Math.sin(t * 1.7) * .03, P.z); b.rotation.set(Math.sin(t * 1.3) * .02 + s * .04, -P.yaw, 0, 'YXZ'); const side = Math.floor(P.ph / PI) % 2 ? 1 : -1, sw = Math.cos(P.ph); oar.position.set(1.25 + .25 * sw, 1.02, side * .78); oar.rotation.set(side * -.34, 0, sw * .55); oar.visible = api.mode !== 'photo';
    CREW[0][0] = api.big; CREW[1][0] = api.cub; for (const [bear, fw, up] of CREW) { bear.l.set(P.x + cy * fw, up + b.position.y, P.z + sy * fw); face(bear, PI / 2 - P.yaw); } api.place(); api.big.animate(dt, t); api.cub.animate(dt, t);
    for (const bear of [api.big, api.cub]) { bear.p.legL.rotation.x = bear.p.legR.rotation.x = -1.35; bear.p.legL.rotation.y = .2; bear.p.legR.rotation.y = -.2; } if (!(api.big.eat > 0)) { api.big.p.armL.rotation.set(-1.15 + sw * .3, 0, side > 0 ? .1 : -.55); api.big.p.armR.rotation.set(-1.15 + sw * .3, 0, side > 0 ? .55 : -.1); }
    for (const q of z.stamps) if (q.y < 0 && q.o.visible) { q.o.rotation.y += dt * 1.8; q.o.position.y = .85 + Math.sin(t * 2.4 + q.x) * .08; if (Math.hypot(P.x - q.x, P.z - q.z) < 2.2) api.stamp(q); }
    let near = null; if (id === 'snacks3') for (const k in z.taste) { const q = z.taste[k], eaten = api.S.eaten.includes(k); q.items[0].visible = !eaten; if (!eaten && Math.hypot(q.p[0] - P.x, q.p[2] - P.z) < 3.9) near = k; }
    api.prompt(near && go ? (api.touch ? '' : 'E  ') + 'Buy the ' + FOOD[near][0] : ''); const hit = took(api) && go;
    if (hit && near) { api.S.eaten.push(near); api.big.eat = api.cub.eat = 1.8; api.play('eat'); api.toast(FOOD[near][1], 3400); api.hud(); P.v *= .3; if (api.step.count.every(k => api.S.eaten.includes(k))) P.end = 1.8; } else if (hit && !P.cd) { P.cd = .8; P.v += 1.5; api.play('step', 2); }
    if (P.end > 0 && (P.end -= dt) <= 0 && go) { api.finish(); } if (id === 'dock3' && go && Math.hypot(P.x + 46, P.z - 4.2) < 3.4) { P.v *= .2; api.finish(); }
    seen.set(P.x, 0, P.z); chase(dt, api, P.x + cy * 1.2, 1.1, P.z + sy * 1.2, P.yaw, 7.4, .3); after(dt, api); api.marker(); return true;
  };

  yield 1;
  // ---- Ayutthaya ----
  g = at(10700); g.userData.pour = 700; B = batch(g); yield* ground(w, g); yield;
  z = w.zone('ayut', { group: g, off: [0, 10700], spawn: [0, 0, -34, .15], rects: [[-41.5, 46, -38, 17.2]], label: 'Ayutthaya', rate: .5, capT: 1060, spots: { sign3: [6.6, 0, -25.6], tree3: [HEAD[0], 0, HEAD[1] - 4.4] }, aims: { prang3: ['The brick prang', V(PRANG[0], 10, 10700 + PRANG[1]), 75], head3: ['The head in the roots', V(HEAD[0], 1.25, 10699.6 + HEAD[1]), 8], chedis3: ['Three chedis', V(CHEDI[1][0], 12, 10700 + CHEDI[1][1]), 66] }, lights: [] }); yield;
  yield* ruins(w, g, z); yield;
  for (const d of [-.6, -.2, .2, .6]) B.box(17, .84, -13 + d, 1.6, .12, .34, mats.wood); for (const a of [-.65, .65]) for (const d of [-.6, .6]) B.box(17 + a, .39, -13 + d, .14, .78, .14, mats.dkwood); B.box(17, .5, -13, 1.3, .1, .1, mats.dkwood); w.col(z, 17, -13, 1.6, 1.6, .9); w.put('signstand', g, 6.6, 0, -23.6, PI); w.col(z, 6.6, -23.6, 2.5, 1, 99); panel(g, [['Ayutthaya', 92, 800], ['Capital of Siam', 58, 700], ['c. 1350 to 1767', 58, 700], ['World Heritage since 1991', 46, 700]], 6.6, 1.27, -23.72, 2.0, 1.15, PI); yield;
  { const rope = std({ color: '#a83a2c', roughness: .8 }), p = [[-4.6, 0], [-4.6, -2.5], [-1.6, -2.5], [1.6, -2.5], [4.6, -2.5], [4.6, 0]].map(([x, q]) => [HEAD[0] + x, HEAD[1] + q]); for (const [x, q] of p) { B.box(x, .3, q, .1, .6, .1, mats.brass); } for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; B.box((a + c) / 2, .48, (b + d) / 2, Math.abs(c - a) || .05, .05, Math.abs(d - b) || .05, rope); } } panel(g, [['Please crouch', 92, 800], ['Stay lower than the head.', 50], ['Thank you for your respect.', 50]], HEAD[0] - 3.1, 1.0, HEAD[1] - 2.8, 1.5, .62, PI, '#2f4a3c', '#f6ead0'); B.box(HEAD[0] - 3.1, .5, HEAD[1] - 2.7, .08, 1, .08, mats.dkwood); B.done(); w.col(z, HEAD[0] - 3.1, HEAD[1] - 2.6, 1.6, .5, 99); yield;
  z.npc = { tree3: w.person(g, HEAD[0] + 3.6, HEAD[1] - 3.6, -1.9, { job: 'musician', act: 'idle', props: [], hands: ['relax', 'relax'], seed: 9 }) }; w.put('van', g, -9.5, 0, -35, PI / 2, 1, false); w.col(z, -9.5, -35, 5.2, 2.2, 2.3); folk(g, 3, -18, 18, -31, -25); w.person(g, 26, -3, .6, { job: 'summer', seed: 21 }); w.person(g, 27.2, -2.6, .2, { job: 'photographer', seed: 22 }); yield;
  w.stamps(z, [[17, .9, -13], [-40, 0, 16.5], [43, 0, -34], [11.6, 0, 16]]); z.camOk = lensOk(z); yield;
  let low = 0, aimedLow = false; z.play = (dt, api) => { const z = api.zone; // the bears stay lower than the head while they are at the tree
    const near = api.step.id === 'head3' && Math.hypot(api.act.l.x - HEAD[0], api.act.l.z - HEAD[1] + 4) < 6.5; z.aims.head3[2] = near ? 8 : 0; low += ((near ? 1 : 0) - low) * Math.min(1, dt * 6); api.walk(dt, low > .02); if (api.step.id === 'sign3') relabel('Read the sign', api); if (low < .02) return true;
    for (const b of [api.big, api.cub]) { const p = b.p; b.rig.position.y -= .42 * b.scale * low; b.rig.rotation.x = .1 * low; p.legL.rotation.x = p.legR.rotation.x = -1.5 * low; if (b.wave <= 0) { p.armL.rotation.set(-1.15 * low, 0, -.38 * low); p.armR.rotation.set(-1.15 * low, 0, .38 * low); } p.head.rotation.x = .12 * low; }
    if (api.mode === 'photo') { api.camera.position.y -= (api.act === api.big ? .85 : .3) * low; if (!aimedLow) { const a = z.aims.head3[1], c = api.camera.position; api.pitch = -Math.atan2(a.y - c.y, Math.hypot(a.x - c.x, a.z - c.z)); api.camera.rotation.x = -api.pitch; aimedLow = true; } api.camera.updateMatrixWorld(); api.checkAim(); } else aimedLow = false; return true;
  };

  yield 1;
  // ---- the rooftop bar with the glowing tree: skybar.js ----
  yield* buildSkybar(w, { at, std, mk, mats }, rnd);

  yield 1;
  // ---- Hotaru 119, the omakase counter: hotaru.js ----
  yield* buildHotaru(w, { at, std, mk, mats }, mergeGeometries);
}
