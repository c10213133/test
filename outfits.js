// What the bears can wear, what it costs, and how it sits on them. Models: build_wardrobe.py -> wardrobe.json, fetched only when the wardrobe
// opens or something is worn. The screen itself is wardrobe.js. Bought things belong to both bears; each has a cut of his own (nodes thing~A|B~joint).
// Cost: all a bear wears is one mesh with joints of its own (outfit.J) that uses the program of his hard parts, plus a coarse stand-in for the
// shadow in the same buffers. The coat under cloth is pressed flat, so no hair comes through.
import * as THREE from 'three';
import { Joints, BKINDS } from './actors.js';
import { thin } from './many.js';
import { fetchModel, openModel, ready } from './models.js';
import { DAYS } from './data.js';
import { clean, spec, wears } from './furs.js';
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const SLOTS = [['head', 'Head'], ['eyes', 'Eyes'], ['neck', 'Neck'], ['body', 'Body'], ['back', 'Back'], ['paw', 'Paw'], ['extra', 'Extra'], ['dive', 'Dive']];
// flat: ears lie down under it. night: stays on in bed. low: goes under the sarong. need: which day of the trip (first, second ... in the order of DAYS) has to be finished before it can be bought. free: nothing, instead of what he usually has there
export const THINGS = {};
for (const [id, name, slot, cost, set, o] of [
  ['nohat', 'No hat', 'head', 0, '', { free: 1 }], ['nopack', 'Free back', 'back', 0, '', { free: 1 }],
  ['partyhat', 'Party hat', 'head', 10, 'year'], ['frangipani', 'Frangipani flower', 'head', 8, 'temple'], ['strawhat', 'Market straw hat', 'head', 15, 'market', { flat: 1 }], ['rangerhat', 'Ranger hat', 'head', 25, 'safari', { flat: 1 }], ['palmhat', 'Palm-leaf hat', 'head', 20, 'river', { flat: 1 }],
  ['headcloth', 'Chef\u2019s headband', 'head', 12, 'counter'], ['treecrown', 'Glowing tree crown', 'head', 110, 'roof', { flat: 1, need: 4 }], ['captain', 'Captain\u2019s cap', 'head', 35, 'ship', { flat: 1 }], ['sleepcap', 'Sleeping cap', 'head', 15, 'home', { flat: 1, night: 1 }], ['crown', 'Golden crown', 'head', 60, ''],
  ['ribbonhat', 'Hat with a big ribbon', 'head', 30, 'pool', { flat: 1 }], ['durianhat', 'Half a durian', 'head', 40, 'market', { flat: 1 }], ['chada', 'Dancer\u2019s golden crown', 'head', 80, 'dancer', { flat: 1 }],
  ['shades', 'Sunglasses', 'eyes', 20, 'beach'], ['hearts', 'Heart sunglasses', 'eyes', 25, 'pool'], ['happy', 'Light-up HAPPY glasses', 'eyes', 45, 'year'], ['eyemask', 'Travel eye mask', 'eyes', 10, 'travel', { night: 1 }], ['snorkel', 'Mask and snorkel', 'eyes', 30, 'ship'],
  ['neckpillow', 'Neck pillow', 'neck', 12, 'travel'], ['sequinbow', 'Sequin bow tie', 'neck', 22, 'year'], ['jasmine', 'Jasmine garland', 'neck', 14, 'temple'], ['lei', 'Flower garland', 'neck', 36, 'beach', { need: 8, was: 1 }], ['goldbow', 'Gold-leaf bow tie', 'neck', 65, 'roof'], ['sailor', 'Sailor collar', 'neck', 28, 'ship'], ['binoculars', 'Binoculars', 'neck', 35, 'safari'], ['pakama', 'Checked cotton scarf', 'neck', 18, 'river'],
  ['silksash', 'Silk sash', 'body', 40, 'temple'], ['elephants', 'Elephant trousers', 'body', 30, 'market', { low: 1 }], ['happi', 'Happi coat', 'body', 75, 'counter'], ['stripeshirt', 'Striped sailor shirt', 'body', 30, 'ship'], ['pyjamas', 'Moon pyjamas', 'body', 45, 'home', { night: 1, need: 9 }], ['rangervest', 'Ranger waistcoat', 'body', 40, 'safari'], ['swimring', 'Swim ring', 'body', 35, 'pool', { low: 1, wide: .42, need: 7 }], ['flowershirt', 'Flower shirt', 'body', 26, 'beach'], ['gala', 'Midnight waistcoat', 'body', 70, 'year'],
  ['durianpack', 'Durian backpack', 'back', 55, 'market', { need: 3 }], ['coconutpack', 'Coconut backpack', 'back', 30, 'river'], ['towelcape', 'Towel cape', 'back', 24, 'pool'], ['nightcape', 'Fireworks cape', 'back', 95, 'year', { need: 1 }], ['wings', 'Golden wings', 'back', 120, 'dancer', { need: 2 }],
  ['sparkler', 'Sparkler', 'paw', 15, 'year', { hold: [-1.15, -.12] }], ['parasol', 'Painted parasol', 'paw', 45, 'temple', { hold: [-1.25, -.10] }], ['paddle', 'Boat paddle', 'paw', 18, 'river', { hold: [-.75, -.25] }], ['suitcase', 'Tiny suitcase', 'paw', 22, 'travel'], ['lantern', 'Lotus lantern', 'paw', 38, 'roof', { hold: [-1.05, -.10] }], ['pinwheel', 'Pinwheel', 'paw', 12, 'market', { hold: [-1.10, -.05], spin: 1 }], ['moonpillow', 'Bedtime pillow', 'paw', 16, 'home', { night: 1 }],
  ['stars', 'Trail of stars', 'extra', 40, ''], ['petals', 'Falling petals', 'extra', 28, 'temple'], ['bubbles', 'Bubbles', 'extra', 26, 'pool'], ['fireflies', 'Fireflies', 'extra', 60, 'roof'], ['heartlets', 'Little hearts', 'extra', 32, 'home'],
  ['divecoral', 'Coral dive colours', 'dive', 30, 'sea'], ['divelagoon', 'Lagoon dive colours', 'dive', 30, 'sea'], ['divesun', 'Sunny dive colours', 'dive', 65, 'sea', { need: 6 }],
]) THINGS[id] = { id, name, slot, cost, set, ...o };
// sets: all pieces on one bear give a little act of their own. say: what the other one thinks of it
export const SETS = {
  travel: ['Night train', '\u201cWake me up in Thailand.\u201d'], year: ['New Year\u2019s Eve', '\u201cTen, nine, eight, you look great!\u201d'], temple: ['Temple morning', '\u201cYou smell like a garden.\u201d'], dancer: ['Golden dancer', '\u201cDo the slow hands again!\u201d'],
  safari: ['Ranger', '\u201cReady when you are, ranger.\u201d'], market: ['Market day', '\u201cDid you buy the whole market?\u201d'], river: ['Floating market', '\u201cPaddle on, I count the boats.\u201d'], counter: ['Behind the counter', '\u201cTwelve pieces for me, please.\u201d'], roof: ['Tree on the roof', '\u201cYou glow. Really, you glow.\u201d'],
  ship: ['Aye aye', '\u201cNice hat, captain!\u201d'], sea: ['Dive colours', '\u201cNow I will find you anywhere.\u201d'], pool: ['Pool day', '\u201cLast one in is a wet bear.\u201d'], beach: ['Island hour', '\u201cSame sun, better shirt.\u201d'], home: ['Good night', '\u201cFive more minutes.\u201d'],
};
export const dayNo = lv => DAYS.findIndex(d => d.id === String(lv)) + 1, dayOf = n => DAYS[n - 1]; // days are counted, never named by their id
export const setOf = k => Object.values(THINGS).filter(t => t.set === k);
const MATS = { cloth: ['cloth', 1.6, .010, .88, 0], silk: ['cloth', 3, .004, .42, .05], straw: ['wood', 2.4, .008, .86, 0], metal: ['metal', 1, .004, .34, .42], leather: ['leather', 1, .003, .55, 0], plush: ['plush', 1, .008, .95, 0], wood: ['wood', 2, .008, .7, 0], plain: ['', 1, .02, .7, 0], gloss: ['', 1, .02, .14, 0], glow: ['', 1, .02, .5, 0, 1.15] };
const BIND = { body: [0, .5, 0], head: [0, 1.28, -.02], armL: [.29, 1.14, 0], armR: [-.29, 1.14, 0], legL: [.185, .46, 0], legR: [-.185, .46, 0], crown: [0, 1.75, .01], cape: [0, 1.22, -.2], back: [0, 1, -.35], tool: [-.43, .6, .055] };
const LIST = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'crown', 'cape', 'back', 'tool', 'f0', 'f1', 'f2', 'f3'], HUB = {};
const DIVE = { divecoral: [['#ff6f5c', '#e9583f', '#fff1e4'], ['#ff8fb4', '#f07aa0', '#fff6f0']], divelagoon: [['#18b3b0', '#0f7f9c', '#eafcf6'], ['#7fd8b4', '#3fa7a0', '#fffbe8']], divesun: [['#ffc02e', '#ff8a2a', '#2a2f55'], ['#ffe06a', '#c79bff', '#7a4ec0']] }; // fins, heel, cap edge

// ---- models ----
let kit = null, coming = null;
export const haveKit = () => !!kit;
export function loadKit() { // thing -> { A: [{ j, mat, g }], B: ... }
  return coming ||= fetchModel('wardrobe.json').then(ready).then(openModel).then(root => { const K = {}; root.traverse(o => { if (!o.isMesh) return; const n = (o.name.includes('~') ? o.name : o.parent.name).replace(/_\d+$/, '').split('~'); ((K[n[0]] ||= { A: [], B: [] })[n[1]]).push({ j: n[2], mat: o.material.name, g: o.geometry }); }); return kit = K; }).catch(e => { coming = null; throw e; });
}
// joins parts to one geometry for the bears' own program. jn: number of the joint
const C = new THREE.Color();
export function sew(parts, jn, ball) {
  let n = 0, m = 0; for (const p of parts) { n += p.g.attributes.position.count; m += p.g.index.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3), J = new Uint8Array(n), aK = new Float32Array(n * 4), aM = new Float32Array(n * 2), aE = new Float32Array(n * 3), I = new (n > 65535 ? Uint32Array : Uint16Array)(m); let o = 0, q = 0;
  for (const p of parts) { const a = p.g.attributes, M = MATS[p.mat] || MATS.plain, k = M[0] ? BKINDS.indexOf(M[0]) + 1 : 0, c = a.position.count, j = jn(p.j), lit = M[5] || 0, ix = p.g.index;
    for (let i = 0; i < c; i++) { const v = o + i; P[v * 3] = a.position.getX(i); P[v * 3 + 1] = a.position.getY(i); P[v * 3 + 2] = a.position.getZ(i); const x = a.normal.getX(i), y = a.normal.getY(i), z = a.normal.getZ(i), l = Math.hypot(x, y, z) || 1; N[v * 3] = x / l; N[v * 3 + 1] = y / l; N[v * 3 + 2] = z / l; C.setRGB(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); K[v * 3] = C.r; K[v * 3 + 1] = C.g; K[v * 3 + 2] = C.b; J[v] = p.fly !== undefined ? p.fly : j; aK[v * 4] = k; aK[v * 4 + 1] = M[1]; aK[v * 4 + 2] = M[2]; aM[v * 2] = M[3]; aM[v * 2 + 1] = M[4]; if (lit) { aE[v * 3] = C.r * lit; aE[v * 3 + 1] = C.g * lit; aE[v * 3 + 2] = C.b * lit; } }
    for (let i = 0; i < ix.count; i++) I[q + i] = ix.getX(i) + o; o += c; q += ix.count; }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['aJ', J, 1], ['aK', aK, 4], ['aM', aM, 2], ['aE', aE, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = ball; return g;
}
const tris = L => L.reduce((n, p) => n + p.g.index.count / 3, 0), few = (L, cell, all) => L.map(p => p.g.index.count < 90 || p.mat === 'glow' || !all && /cloth|silk|plush|straw/.test(p.mat) /* prints and stripes suffer first, so they come last */ ? p : ({ ...p, g: thin(p.g, cell) }));

// ---- one bear and his things ----
const BUDGET = 5200; // triangles in play, a few metres away
class Outfit {
  constructor(b) {
    this.b = b; this.on = {}; this.key = ''; this.k = b.pre; const H = {}, up = (n, p, at) => { const o = new THREE.Object3D(); o.name = 'wr_' + n; o.position.set(...at); p.add(o); return H[n] = o; }, B = b.p;
    const sub = (n, from) => BIND[n].map((v, i) => v - BIND[from][i]); up('crown', B.head, sub('crown', 'head')); up('cape', B.body, sub('cape', 'body')); up('back', B.body, sub('back', 'body')); up('tool', B.armR, sub('tool', 'armR')); for (let i = 0; i < 4; i++) up('f' + i, b.root, [0, 0, 0]).visible = false;
    for (const n of ['body', 'head', 'armL', 'armR', 'legL', 'legR']) H[n] = B[n]; this.H = H; this.J = new Joints(b.root, LIST.map(n => H[n])); const [m, d, ball] = b.cloth(this.J.J); this.ball = ball;
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(9, 3)); this.empty = e; const o = this.mesh = new THREE.Mesh(e, m); o.name = 'worn'; o.renderOrder = -3; o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.visible = false; o.userData.live = true; this.J.add(o); b.root.add(this.J); this.split = 0; this.all = 0;
    o.onBeforeRender = () => o.geometry.setDrawRange(0, this.split[this.lvl]); o.onBeforeShadow = () => o.geometry.setDrawRange(this.split[this.lvl], Infinity);
    this.lvl = 1; this.geos = null; this.fur = b.geos.map(g => g.attributes.aF.array.slice()); this.S = [0, 0, 0, 0]; b.worn = this; this.spin = 0; this.bits = Array.from({ length: 4 }, () => ({ k: 9, x: 0, y: 0, z: 0, v: 0, a: 0 }));
  }
  parts(ids, cut) { const L = []; for (const id of ids) { const t = kit[id]; if (!t) continue; for (const p of t[this.k]) { if (p.j === 'fly') { for (let i = 0; i < 4; i++) L.push({ ...p, fly: 10 + i }); continue; } if (cut && THINGS[id].slot === 'body') { if (p.j.startsWith('leg')) continue; if (p.j === 'body') { L.push({ ...p, g: above(p.g, .150) }); continue; } } L.push(p); } } return L; }
  put(ids, cut, fine) { // ids: what is to be seen now
    const pk = this.b.p.backpack, own = !!pk && pk.visible && !pk.off, key = ids.join() + (cut ? '+' : '') + (fine ? '*' : '') + (own ? '^' : ''); if (key === this.key) return; this.key = key; this.ids = ids.slice(); if (this.geos) for (const g of new Set(this.geos)) g.dispose(); this.geos = null; const o = this.mesh; o.visible = !!ids.length; if (!ids.length) { o.geometry = this.empty; this.press([], own); return; }
    const L = this.parts(ids, cut), jn = n => LIST.indexOf(n); let lean = L, c = .010; if (tris(L) > BUDGET) for (; c < .06; c *= 1.35) { lean = few(L, c, c > .022); if (tris(lean) <= BUDGET) break; }
    let cast = []; for (let q = .075; q < .3; q *= 1.4) { cast = L.filter(p => p.fly === undefined && p.mat !== 'glow').map(p => ({ ...p, g: thin(p.g, q) })).filter(p => p.g.index.count); if (tris(cast) < 900) break; } this.split = []; const mk = Q => { const g = sew([...Q, ...cast], jn, this.ball); this.split.push(tris(Q) * 3); return g; }; this.geos = [mk(L), mk(lean)]; this.count = [tris(L), tris(lean), tris(cast)]; o.geometry = this.geos[this.lvl]; this.press(L.filter(p => p.fly === undefined && p.j !== 'tool'), own);
  }
  detail(i) { if (i === this.lvl) return; this.lvl = i; if (this.geos) this.mesh.geometry = this.geos[i]; }
  // the coat lies flat under what is worn: every hair that would come through is shortened to just below the cloth
  press(L, own) { // own: his own pack with its straps does the same
    const b = this.b, S = .034, key = (x, y, z) => Math.round(x / S) + 512 | (Math.round(y / S) + 256) << 10 | (Math.round(z / S) + 512) << 20, at = b.joints.list.map(o => { const p = [0, 0, 0]; for (let q = o; q && q !== b.rig; q = q.parent) { const r = q.userData.p0 || q.position; p[0] += r.x; p[1] += r.y; p[2] += r.z; } return p; });
    const mark = (seen, a, ix, m, B) => { const V = new Float32Array(a.count * 3), v = new V3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (m) v.applyMatrix4(m); V[i * 3] = v.x + B[0]; V[i * 3 + 1] = v.y + B[1]; V[i * 3 + 2] = v.z + B[2]; }
      for (let i = 0; i < ix.count; i += 3) { const u = [0, 1, 2].map(k => { const v = ix.getX(i + k) * 3; return [V[v], V[v + 1], V[v + 2]]; }), n = Math.min(6, Math.ceil(Math.max(Math.hypot(u[0][0] - u[1][0], u[0][1] - u[1][1], u[0][2] - u[1][2]), Math.hypot(u[0][0] - u[2][0], u[0][1] - u[2][1], u[0][2] - u[2][2]), Math.hypot(u[1][0] - u[2][0], u[1][1] - u[2][1], u[1][2] - u[2][2])) / S)); for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) { const f = s / n, g = t / n, h = 1 - f - g; seen.add(key(u[0][0] * h + u[1][0] * f + u[2][0] * g, u[0][1] * h + u[1][1] * f + u[2][1] * g, u[0][2] * h + u[1][2] * f + u[2][2] * g)); } } return seen; };
    const flat = (from, seen) => b.geos.map((g, w) => { const f0 = from[w], F = f0.slice(), P = g.attributes.position, N = g.attributes.normal, J = g.attributes.aJ, n = P.count, hit = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const l = f0[i * 2]; if (!l) continue; const B = at[J.getX(i)], x = P.getX(i) + B[0], y = P.getY(i) + B[1], z = P.getZ(i) + B[2], a = N.getX(i), c = N.getY(i), d = N.getZ(i); for (let t = -.034; t < l + .03; t += .017) if (seen.has(key(x + a * t, y + c * t, z + d * t))) { F[i * 2] = Math.max(.004, Math.min(l, t - .022)); hit[i] = 1; break; } }
      // a corner that the cloth has just missed, with cloth all round it: as flat as the corners next to it
      const T = b.sideC[w].T, all = new Uint16Array(n), yes = new Uint16Array(n), low = new Float32Array(n).fill(9); for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const v = T[i + k]; for (let q = 1; q < 3; q++) { const u = T[i + (k + q) % 3]; all[v]++; if (hit[u]) { yes[v]++; low[v] = Math.min(low[v], F[u * 2]); } } }
      for (let i = 0; i < n; i++) if (yes[i] > all[i] * .6) F[i * 2] = Math.min(F[i * 2], Math.max(.004, low[i])); return F; });
    let F = this.fur; if (own) { if (!this.furP) { const seen = new Set(); for (const p of b.pack) mark(seen, p.g.attributes.position, p.g.index, p.m, at[p.j]); this.furP = flat(this.fur, seen); } F = this.furP; }
    if (L.length) { const seen = new Set(); for (const p of L) mark(seen, p.g.attributes.position, p.g.index, null, BIND[p.j] || BIND.body); F = flat(F, seen); }
    b.geos.forEach((g, w) => { const A = g.attributes.aF; A.array.set(F[w]); A.needsUpdate = true; });
  }
  // what hangs on him comes along late; the four small clusters of an extra drift behind
  tick(dt, t, calm) {
    const o = this.mesh; if (!o.visible) return; const b = this.b, H = this.H, S = b.S; H.crown.rotation.x = clamp(S[12] * .6, -.16, .16); H.crown.rotation.z = S[16] * .25; const v = Math.hypot(b.vel.x, b.vel.z); H.back.rotation.x = S[20] * .22; H.back.rotation.z = -S[16] * .4;
    const lift = b.lying ? 0 : clamp(v * .042 + Math.max(0, -b.vel.y) * .07, 0, .5), k = Math.min(1, dt * 6); this.S[0] += (lift - this.S[0]) * k; H.cape.rotation.x = this.S[0] + (calm ? 0 : Math.sin(t * 2.1 + b.scale * 5) * .025 + Math.sin(t * 9) * .03 * Math.min(1, v / 4)); H.cape.rotation.z = S[16] * .7;
    if (this.on_.paw && THINGS[this.on_.paw].spin) { this.spin += dt * (1.2 + v * 3.2 + (b.wave > 0 ? 6 : 0)); H.tool.rotation.z = this.spin; } else if (H.tool.rotation.z) H.tool.rotation.z = 0;
    const x = this.on_.extra; if (x && this.ids.includes(x)) this.fly(dt, t, x, v, calm); else if (H.f0.visible) for (let i = 0; i < 4; i++) H['f' + i].visible = false;
  }
  fly(dt, t, id, v, calm) {
    const b = this.b, r = b.root, s = b.scale, y0 = r.rotation.y, c = Math.cos(y0), n = Math.sin(y0), up = id === 'petals' ? -.32 : id === 'fireflies' ? 0 : id === 'bubbles' ? .30 : .20;
    for (let i = 0; i < 4; i++) { const q = this.bits[i], o = this.H['f' + i]; o.visible = true; let e;
      if (id === 'fireflies') { const a = t * (.7 + i * .13) + i * 1.57, R = (.62 + .14 * Math.sin(t * .9 + i * 2)) * (.6 + .4 * s); q.x += (r.position.x + Math.cos(a) * R - q.x) * Math.min(1, dt * 5); q.z += (r.position.z + Math.sin(a) * R - q.z) * Math.min(1, dt * 5); q.y = r.position.y + s * (.75 + .5 * Math.sin(t * .8 + i * 1.9)); e = (.75 + .25 * Math.sin(t * 5 + i * 3)) * 1.05; if (Math.abs(q.x - r.position.x) > 3) { q.x = r.position.x; q.z = r.position.z; } }
      else { q.k += dt / (v > .4 ? 1.5 : 2.6); if (q.k > 1) { q.k = q.k > 5 ? i * .25 : q.k % 1; const a = v > .4 ? Math.PI + (Math.random() - .5) * 1.6 : Math.random() * 6.28, R = (.34 + Math.random() * .3) * s + .08; q.x = r.position.x + Math.sin(y0 + a) * R; q.z = r.position.z + Math.cos(y0 + a) * R; q.y = r.position.y + s * (up < 0 ? 1.55 + Math.random() * .3 : .45 + Math.random() * .8); q.a = Math.random() * 6; }
        q.y += up * dt * (.7 + .3 * s) * (1 + i * .1); q.x += Math.sin(t * 1.7 + i * 2 + q.a) * dt * .09; q.z += Math.cos(t * 1.4 + i * 2) * dt * .09; e = Math.sin(PI * clamp(q.k, 0, 1)) ** .6; }
      const dx = q.x - r.position.x, dz = q.z - r.position.z; o.position.set(dx * c - dz * n, q.y - r.position.y, dx * n + dz * c); o.rotation.set(calm ? 0 : Math.sin(t * 1.3 + i) * .5, t * (.8 + i * .2) + i, calm ? 0 : Math.sin(t + i * 2) * .4); o.scale.setScalar(Math.max(.001, e * (.62 + .38 * s)));
    }
  }
}
const cutG = new WeakMap(); function above(g, y) { let q = cutG.get(g); if (q) return q; const p = g.attributes.position, ix = g.index, I = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (p.getY(a) > y || p.getY(b) > y || p.getY(c) > y) I.push(a, b, c); } q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(I); cutG.set(g, q); return q; } // under the temple's sarong everything ends at the waist

// ---- owned and worn ----
export function installOutfits({ api, save, store, big, cub }) {
  const W = save.wardrobe ||= {}; W.own ||= {}; W.on ||= [{}, {}]; for (const i of [0, 1]) W.on[i] ||= {};
  // the first four things were given by the coins a player had found: they stay, and the coins stay too
  if (!W.v) { W.v = 1; const had = save.coins || 0; for (const [id, need] of [['frangipani', 8], ['shades', 20], ['lei', 36], ['crown', 60]]) if (had >= need) W.own[id] = 1; const old = { flower: 'frangipani', shades: 'shades', lei: 'lei', crown: 'crown' }[save.wear]; if (old && W.own[old]) for (const o of W.on) o[THINGS[old].slot] = old; delete save.wear; }
  for (const id in W.own) if (!THINGS[id]) delete W.own[id]; for (const o of W.on) for (const s in o) if (THINGS[o[s]]?.slot !== s || !W.own[o[s]] && !THINGS[o[s]].free) delete o[s];
  // the fur: W.fur[i], see furs.js. Nothing saved: the coat he always has
  const dye = (i, f) => { [big, cub][i].setCoat(spec(f)); wears(i, f); window.PAW?.(i, f); }; W.fur = [0, 1].map(i => clean(i, W.fur?.[i])); W.fur.forEach((f, i) => { if (f) dye(i, f); });
  const F = [new Outfit(big), new Outfit(cub)], bears = [big, cub], calm = matchMedia('(prefers-reduced-motion:reduce)'); let trying = null, asked = false, base = []; F.forEach(f => { f.on_ = {}; });
  const wish = i => trying ? trying[i] : W.on[i], any = () => W.on.some(o => Object.keys(o).length);
  const need = () => { if (kit || asked) return; asked = true; loadKit().then(() => { asked = false; }).catch(() => { setTimeout(() => { asked = false; }, 20000); }); };
  function wet(b) { const z = api.zone; return !!(z && (z.sea || z.dive || z.pool?.on || z.water && b.dry === false && !z.indoor)); }
  const L = [];
  function look(i, dt, t) { // what of it shows in this place, and what of his own gear makes room for it
    const b = bears[i], f = F[i], o = wish(i), z = api.zone, m = api.mode; f.on_ = o; L.length = 0; const stage = m === 'wear', bed = b.lying, un = !stage && (m === 'spa' || wet(b)), bare = !stage && !un && (b.dry === false || (i ? b.bag && !b.bag.visible && z?.id !== 'deck' : !big.hat.visible)), geared = !stage && b.scuba?.visible, capped = !stage && b.capped, busy = m === 'bite' || z?.drive && !stage || api.joyHold;
    if (kit && b.uSee.value > .55 && !un) for (const [s] of SLOTS) { const id = o[s], T = id && THINGS[id]; if (!T || T.free || s === 'dive' && !stage) continue; if ((bed || bare) && !T.night && !(s === 'body' && !T.low) && s !== 'extra' && !(s === 'eyes' && !bed)) continue; if (busy && (s === 'paw' || s === 'extra') || geared && 'back body neck paw'.includes(s) || capped && (s === 'head' || s === 'eyes')) continue; if (b.wrapped && T.low) continue; if (bed && s === 'paw') continue; L.push(id); }
    f.put(L, b.wrapped, stage); const no = s => !!THINGS[o[s]]?.free, has = s => o[s] && L.includes(o[s]), H = has('head') || stage && has('dive');
    if (b.hat) b.hat.off = !!(H || no('head')); if (b.p.backpack) b.p.backpack.off = !!(no('back') || has('back') || stage && has('dive')); if (b.bag) b.bag.off = !!(no('back') || has('back') || has('paw') && o.paw === 'moonpillow' || stage && has('dive')); const mk = i && (H || has('eyes')) && !b.capped; b.mask.off = b.strap.off = !!mk; for (const c of b.mask.children) c.visible = !mk; /* its glass is a mesh of its own */
    b.flat = !!((H && (THINGS[o.head]?.flat || stage && has('dive')))); b.hold = has('paw') ? THINGS[o.paw].hold || null : null; b.wide = has('body') && THINGS[o.body].wide || 0; f.tick(dt, t, calm.matches);
  }
  function gear() { // colours of fins, vest edge and cap; the first look is kept and comes back
    for (let i = 0; i < 2; i++) { const b = bears[i], id = W.on[i].dive || ''; if (!b.fins || !b.capMats || b.dyed === id) continue; b.dyed = id; const D = DIVE[id]?.[i], set = (m, c, k) => { const was = m.userData.first ||= m.color.clone(); if (c) m.color.set(c).multiplyScalar(k || 1); else m.color.copy(was); };
      for (const fin of b.fins) fin.traverse(o => { if (!o.isMesh || o.material.name.startsWith('gear')) return; const c = o.material.vertexColors && o.geometry.attributes.color; if (!c) return set(o.material, D && D[o.userData.heel ? 1 : 0]); const w = c.first ||= c.array.slice(); if (D) { const p = o.geometry.attributes.position; for (let j = 0; j < p.count; j++) { C.set(D[p.getY(j) > -.235 ? 0 : 2]); c.setXYZ(j, C.r, C.g, C.b); } } else c.array.set(w); c.needsUpdate = true; });
      b.scuba.traverse(o => { if (!o.isMesh || !(o.material.name === 'gearyellow' || o.userData.edge)) return; if (!o.userData.edge) { o.userData.edge = 1; const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; o.material = m; } set(o.material, D?.[0]); }); set(b.capMats[0], D?.[0]); set(b.capMats[1], D?.[2]);
    }
  }
  // what people say. One line for a set, one for a thing where it belongs, else nothing
  const SAY = { captain: ['deck cabin6 sun6 simi6 tender6', '"Nice hat, captain!"'], palmhat: ['float canal', '"That hat, just like my grandmother\u2019s!"'], pakama: ['float', '"You tie it like a real boatman."'], paddle: ['', '"Bring your own paddle, very wise."'], elephants: ['chatu', '"I sold those trousers! They look better on you."'], durianpack: ['', '"Is that... may it come on the train?"'], durianhat: ['torkor', '"Good fruit. Ripe by tomorrow."'], silksash: ['palace watpho arun', '"Beautiful silk. Very proper."'], jasmine: ['palace watpho arun', '"The jasmine is still fresh. Lucky bears."'], parasol: ['', '"Clever! It is hot today."'], rangerhat: ['safari', '"New colleague? Welcome!"'], binoculars: ['safari', '"See the giraffe? Third tree on the left."'], rangervest: ['safari', '"Good pockets. Bananas in there?"'],
    happi: ['hotaru', '"Chef? No? You look like one."'], headcloth: ['hotaru', '"Tie it tight, the fish are watching."'], treecrown: ['skybar', '"You match our tree!"'], goldbow: ['skybar', '"Table for two very elegant bears?"'], partyhat: ['icon pier boat', '"Happy New Year, you two!"'], happy: ['icon pier boat', '"I can read you from across the river!"'], sparkler: ['icon pier boat', '"Careful with your fur!"'], nightcape: ['', '"Is there a whole sky on your back?"'], wings: ['', '"Can you dance as well?"'], chada: ['', '"The dancers will be jealous."'], neckpillow: ['hsr lounge air', '"Smart. The good naps start with that."'], suitcase: ['hsr lounge air', '"Cabin size. Perfect."'], swimring: ['pool dip eve', '"Room for one more in there?"'], towelcape: ['pool dip eve', '"A flying towel! I saw it."'], hearts: ['', '"Love the glasses."'], shades: ['', '"Cool bear."'], flowershirt: ['', '"Holiday mode: on."'], pyjamas: ['', '"Breakfast is that way, sleepyhead."'], coconutpack: ['', '"May I have a sip?"'], pinwheel: ['', '"Mine never spins that fast!"'], lantern: ['', '"What a soft light."'], lei: ['', '"Fresh flowers! You smell like the garden."'], crown: ['', '"Your majesty."'] };
  const said = {}; function line(i, zone, lv) { const o = W.on[i], ids = Object.values(o).filter(id => SAY[id] && F[i].ids?.includes(id) && !said[id + zone]); ids.sort((a, b) => fits(b) - fits(a)); function fits(id) { return SAY[id][0].split(' ').some(k => k && zone.startsWith(k)) ? 2 : SAY[id][0] ? 0 : 1; } const id = ids.find(q => fits(q) > 0); if (!id) return null; said[id + zone] = 1; return SAY[id][1]; }
  // a complete set, or the same thing on both: now and then, when they stand still, they show it off
  let flairT = 14; function flair(dt) { const a = api.act, f = api.fol; if (!any() || !kit || !api.quiet?.(4) || a.idle < 2.5 || api.joy) return null; flairT -= dt; if (flairT > 0) return null; flairT = 45; const i = a === big ? 0 : 1, k = setOn(W.on[i]) || setOn(W.on[1 - i]); if (k) return k; return SLOTS.some(([s]) => W.on[0][s] && W.on[0][s] === W.on[1][s] && F[0].ids?.includes(W.on[0][s])) && Math.hypot(a.l.x - f.l.x, a.l.z - f.l.z) < 2.6 ? 'match' : null; }
  const setOn = o => { for (const k in SETS) { const S = setOf(k), by = {}; for (const t of S) (by[t.slot] ||= []).push(t.id); if (Object.keys(by).length > 1 && Object.keys(by).every(s => by[s].includes(o[s]))) return k; } return ''; }; // one piece in every slot the set has
  const seal = i => { const k = setOn(W.on[i]); if (k && !(W.sets ||= {})[k]) { W.sets[k] = 1; store(true); return k; } return null; }; // the sticker of a set that is owned and worn
  return {
    flair, seal, line, kit: () => kit, F, W, THINGS, SETS, any, loadKit, need,
    tick(dt, t) { if (any() || trying) need(); look(0, dt, t); look(1, dt, t); if (api.zone?.dive || api.zone?.sea || api.zone?.id === 'deck') gear(); },
    dye, fur(i, f) { W.fur[i] = clean(i, f); dye(i, W.fur[i]); store(true); }, // free: it is his own hair
    try: on => { trying = on; }, get trying() { return trying; },
    price: id => THINGS[id].cost, owned: id => !!W.own[id] || !!THINGS[id].free, open: id => { const n = THINGS[id].need; return !n || !!save.done?.[dayOf(n)?.id]; },
    buy(id) { const T = THINGS[id]; if (W.own[id] || (save.coins || 0) < T.cost || !this.open(id)) return false; save.coins -= T.cost; W.own[id] = 1; store(); return true; },
    wear(i, slot, id) { if (id) W.on[i][slot] = id; else delete W.on[i][slot]; store(true); },
set: (i, o = wish(i)) => setOn(o),
  };
}
