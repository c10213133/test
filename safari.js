import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './paint.js';
import { adopt, Herd } from './nature.js';
import { LITE } from './gpu.js';
// The open safari park of day 3, as one sees it from the car: red earth track, grazed meadow with bare places, great trees all round,
// herds close to the road, giraffes that bend down to the visitors, ponds full of birds, and the big cats behind a double gate.
// Models: build_safari.py -> safari.json. day3.js owns the track, the crossings and the drive; this file dresses it and moves the rest.
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function kitSafari(w, root) {
  const m = paint(new THREE.MeshStandardMaterial({ name: 'park', vertexColors: true, roughness: .74, side: THREE.DoubleSide }), 'skin', { scale: .6, bump: .003 });
  root.traverse(o => { if (o.isMesh && o.material.name === 'park') o.material = m; }); adopt(w.kit, root);
}
// the colours of the ground, shared by the earth and the grass that grows on it: [r, g, b (linear), how high the grass stands]
const C = h => new THREE.Color(h), GA = C('#86a045'), GB = C('#a9a556'), GC = C('#5d8638'), GD = C('#b07a4c'), q = C('#fff');
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const BARE = []; // [x, z, radius] trodden places: racks, gates, resting places
export function soil(x, y, t) { // t: metres from the middle of the track
  const k = no(x * .035 + 9, y * .035), e = no(x * .11, y * .11 + 5), f = no(x * .33 + 3, y * .33); q.copy(GA).lerp(GB, sm(.35, .8, k)).lerp(GC, sm(.45, .85, e) * .55);
  let b = sm(.66, .80, no(x * .06 + 31, y * .06 + 7) * .75 + f * .25) * .8; for (const a of BARE) b = Math.max(b, sm(a[2] * 1.15, a[2] * .55, Math.hypot(x - a[0], y - a[1]) + (f - .5) * 2.4)); b = Math.max(b, sm(6.6, 4.2, t + (f - .5) * 2.2) * .75);
  q.lerp(GD, b * .85); return [q.r, q.g, q.b, (1 - b) * (.42 + .5 * k)];
}
// ---- the wood that closes the park off: two rings of crowns, the near one dark, the far one in the haze ----
export function treeline(w, g) {
  const L = []; for (const [r, h, y0, lo, hi, n, sd] of [[166, 10.5, -1, '#35592c', '#7ea249', LITE ? 300 : 420, 1], [212, 18, -1, '#5f8660', '#93b47c', LITE ? 220 : 300, 7]]) {
    const P = [], K = [], I = [], a = C(lo), b = C(hi); for (let i = 0; i <= n; i++) { const t = i / n * PI * 2, j = i % n, up = h * (.46 + .30 * no(j * .07, sd) + .34 * Math.sqrt(Math.abs(Math.sin(j * .55 + no(j * .13, sd + 3) * 4))) * (.4 + .6 * no(j * .19, sd + 9))), R = r + 7 * no(j * .2, sd + 4); [[0, 0], [.45, .35], [.8, .75], [1, 1]].forEach(([u, c]) => { P.push(Math.cos(t) * (R + u * 3), y0 + up * u, -55 + Math.sin(t) * (R + u * 3) * .84); q.copy(a).lerp(b, c * (.45 + .8 * no(j * .55, sd + 2))); K.push(q.r, q.g, q.b); }); if (i < n) for (let k = 0; k < 3; k++) { const o = i * 4 + k; I.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.setIndex(I); G.computeVertexNormals(); const N = G.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * .3, .95, N.getZ(i) * .3); L.push(G); }
  const m = new THREE.Mesh(mergeGeometries(L), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.userData.live = true; m.frustumCulled = false; g.add(m);
}
export const GATES = [316, 331, 380]; // metres along the track: into the lock, out of it to the cats, out again
const OUT = 30, INN = -23; // how far the cats' ground reaches to both sides of the track
// ---- everything that stands. A(s, off) -> [x, z, yaw] on the track, off metres to the right of the driving direction ----
export function park(w, g, z, TR, A, herds, { SP, SP2, LR }) {
  const at = (s, off, dy = 0, k = 1) => { const t = A(s, off); return [t[0], 0, t[1], t[2] + dy, k]; }, text = (o, t, y, h, bg, d = .06) => { const c = Math.cos(o[3]), s = Math.sin(o[3]); w.sign(g, t, o[0] + s * d, y, o[2] + c * d, h, { bg, r: o[3], glow: .22 }); };
  // the way in, with the name of the place
  const E = at(16, 0); w.put('pkgate', g, E[0], 0, E[2], E[3], 1, false); text([...E.slice(0, 3), E[3] + PI], 'Safari Park', 3.72, .56, '#7a5230', .97); text(E, 'See you again', 3.72, .5, '#7a5230', .97);
  // ---- the cats' ground: fence on both sides, two gates to go in, one to go out
  const F = [], run = (P) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const u = (k + .5) / n; F.push([a[0] + dx * u, 0, a[1] + dy * u, Math.atan2(-dy, dx), l / n / 4]); } } };
  const [G0, G1, G2] = GATES, row = (s, o0, o1) => { const a = A(s, o0), b = A(s, o1); return [[a[0], a[1]], [b[0], b[1]]]; }, side = off => { const P = []; for (let s = G1; s <= G2 + .1; s += (G2 - G1) / 8) { const t = A(s, off); P.push([t[0], t[1]]); } return P; };
  run(side(OUT).reverse()); run(side(INN)); run(row(G1, INN, -5)); run(row(G1, 5, OUT)); run(row(G2, OUT, 5)); run(row(G2, -5, INN)); for (const o of [-6.2, 6.2]) { const P = []; for (let s = G0; s <= G1 + .1; s += 5) { const t = A(s, o); P.push([t[0], t[1]]); } run(o < 0 ? P : P.reverse()); } run(row(G0, 13, 5)); run(row(G0, -5, -13));
  w.scatter('pkfence', g, F, true, false);
  const leaf = []; GATES.forEach((s, i) => { const t = at(s, 0); w.put('pkgate', g, t[0], 0, t[2], t[3], 1, false); text([...t.slice(0, 3), t[3] + PI], i < 2 ? ['Big cats ahead', 'Keep your paws inside'][i] : 'Thank you, drive on', 3.72, .5, ['#a5432a', '#a5432a', '#55683c'][i], .97);
    const o = new THREE.Group(); o.position.set(t[0], 0, t[2]); o.rotation.y = t[3]; g.add(o); const L = [w.put('pkleaf', o, 0, 0, .12), w.put('pkleaf', o, 0, 0, .12, PI)]; for (const l of L) l.userData.rig = true; o.userData.live = false; leaf.push({ s, L, k: 0 }); });
  const T0 = at(337, 8.6, .4); w.put('pktower', g, T0[0], 0, T0[2], T0[3], 1, false); const r1 = w.person(g, T0[0], T0[2], T0[3] - 2.2, { job: 'ranger', act: 'hips', seed: 7, lift: 0 }, 3.55); r1.turned = false;
  const PL = [at(357, 11.5, PI / 2 + .2), at(366, -11, -.5)]; for (const p of PL) w.put('pkplat', g, p[0], 0, p[2], p[3], 1, false); const CG = at(362, -6.6, .05); w.put('pkcage', g, CG[0], 0, CG[2], CG[3], 1, false);
  // tigers: two asleep on their platform, one by the rock, three that walk their rounds; lionesses on their feet round the pride
  const Y = 1.34; const lie = [[PL[0][0], Y, PL[0][2], PL[0][3] + .5, 1], [PL[1][0] - .3, Y, PL[1][2] + .2, PL[1][3] + 2.0, .95], at(349, -9.5, 1.3), at(373, 8.8, -1.9, .92)]; herds.tigerlie = new Herd(w, g, 'tigerlie', lie);
  const loops = [[at(341, -7.4), at(356, -8.6), at(357, -16), at(342, -15)], [at(352, 20), at(368, 9), at(376, 16), at(362, 24)], [at(369, -8.5), at(376, -9), at(375, -17), at(367, -18)]].map((P, i) => ({ P, v: .85 + i * .12, u: i * 9 })); herds.tiger = new Herd(w, g, 'tiger', [...loops.map(l => l.P[0]), at(344, -17, .8), at(371.5, 14, -1.2)]);
  const lw = [{ P: [at(338, 9.5), at(351, 7.6), at(352, 11), at(339, 13)], v: .8, u: 3 }]; herds.lionessw = new Herd(w, g, 'lionessw', [lw[0].P[0], [LR[0] + Math.cos(LR[2]) * 4.2, 0, LR[1] - Math.sin(LR[2]) * 4.2, LR[2] + .4, 1.05]]);
  for (const l of [...loops, ...lw]) { l.L = [0]; l.P.forEach((p, i) => { const n = l.P[(i + 1) % l.P.length]; l.L.push(l.L[i] + Math.hypot(n[0] - p[0], n[2] - p[2])); }); }
  const stroll = (h, i, l, t) => { const len = l.L[l.P.length], s = (t * l.v + l.u) % len; let k = 0; while (k < l.P.length - 1 && l.L[k + 1] <= s) k++; const n = l.P.length, a = l.P[k], b = l.P[(k + 1) % n], c = l.P[(k + 2) % n], u = (s - l.L[k]) / (l.L[k + 1] - l.L[k]), y0 = Math.atan2(b[0] - a[0], b[2] - a[2]), y1 = Math.atan2(c[0] - b[0], c[2] - b[2]), e = sm(.72, 1, u) * .5, d = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)), p = l.P[(k + n - 1) % n], y9 = Math.atan2(a[0] - p[0], a[2] - p[2]), d2 = Math.atan2(Math.sin(y9 - y0), Math.cos(y9 - y0)), e2 = sm(.28, 0, u) * .5; h.set(i, a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u, y0 + d * e + d2 * e2, 1, 1); };
  // birds on the ponds: pelicans sit on the water and stand on the bank
  const PE = []; for (const [c, r, n] of [[SP, 9, 9], [SP2, 8, 6]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + 1, wet = i % 3 !== 2, k = wet ? .25 + .5 * hash(i, 3) : 1.12; PE.push([c[0] + Math.cos(a) * r * k, wet ? -.27 : 0, c[1] + Math.sin(a) * r * .7 * k, a * 2.1, 1.1 + .15 * hash(i, 5)]); } herds.pelican = new Herd(w, g, 'pelican', PE);
  // hay racks where the herds gather, boards, cars of the park with their guests
  for (const [s, o, y] of [[36, 11, .3], [113, -9.5, 1.2], [214, 10.5, .2], [432, -10, .4]]) { const t = at(s, o, y); w.put('pkrack', g, t[0], 0, t[2], t[3], 1, false); }
  for (const [s, o, t, bg] of [[88, 6.0, 'Giraffes', '#b5702a'], [222, -6.0, 'Rhinos', '#55683c'], [302, 6.2, 'Close the windows', '#a5432a']]) { const p = at(s, o, PI + (o > 0 ? .35 : -.35)); w.put('pksign', g, p[0], 0, p[2], p[3], 1, false); text(p, t, 1.46, .42, bg); }
  const crew = (o, car, L) => { const c = Math.cos(o[3]), s = Math.sin(o[3]); for (const [x, y, zz, r, job, act, seed] of L) { const p = w.person(g, o[0] + c * x + s * zz, o[2] - s * x + c * zz, o[3] + r, { job, act, seed, lift: 0 }, y - .90); p.still = p.chair = true; } };
  const GUEST = ['tourist', 'kidgirl', 'uncle', 'tourist', 'kidboy', 'summer', 'tourist']; let c_ = 0; for (const [q, o, open] of CARS) { const t = at(q, o, .03 * (c_ % 2 ? 1 : -1)); w.put(open ? 'pktruck' : 'pkvan', g, t[0], 0, t[2], t[3], 1, false); if (open) crew(t, 0, [[-.45, .32], [.45, .32], [-.45, -.53], [.45, -1.38], [-.4, -1.38], [.42, -.53]].slice(0, LITE ? 5 : 6).map(([x, zz], i) => { const k = GUEST[(i + c_ * 2) % 7]; return [x, 1.12, zz, (o > 0 ? 1 : -1) * (.25 + .5 * hash(i, c_)), k, ['sit', 'wave', 'sit', 'sit', 'sit', 'wave2'][i], 40 + c_ * 7 + i]; })); c_++; }
  w.put('pkvan', g, -14.5, 0, 22.4, 1.35, 1, false); w.put('pktruck', g, 13.5, 0, 22.6, -1.7, 1, false); w.put('pkvan', g, -5.5, 0, 23.4, 1.62, 1, false);
  // giraffes that come to the car: they stand beside the track and bend down when somebody stops or passes slowly
  const near = [[104, 5.3], [118, 5.1], [134, -5.2]].map(([s, o], i) => ({ s, o, k: 0, i })); herds.nosy = new Herd(w, g, 'giraffe', near.map(n => at(n.s, n.o, n.o > 0 ? -PI / 2 : PI / 2, .92)));
  if (LITE) for (const k of ['tigerlie', 'tiger', 'lionessw', 'pelican', 'nosy']) herds[k].far = 110;
  let T1 = 0; z.park = (dt, t, D, drive) => { T1 += dt; loops.forEach((l, i) => stroll(herds.tiger, i, l, T1)); lw.forEach((l, i) => stroll(herds.lionessw, i, l, T1));
    const L = TR.L, d = s => drive ? ((s - D.s) % L + L + L / 2) % L - L / 2 : 99;
    for (const n of near) { const a = d(n.s), w1 = sm(17, 6, Math.abs(a - 1.5)); n.k += clamp(w1 - n.k, -dt * .7, dt * .9); const p = at(n.s, n.o - Math.sign(n.o) * .5 * n.k, (n.o > 0 ? -PI / 2 : PI / 2) - clamp(a * .05, -.35, .35) * n.k * Math.sign(n.o) * -1, .92); herds.nosy.set(n.i, p[0], 0, p[2], p[3], p[4], -Math.max(.001, n.k)); }
    leaf.forEach((g_, i) => { const a = d(g_.s), open = i === 0 ? a < 26 && a > -5 : i === 1 ? a < 19 && a > -6 : a < 24 && a > -7; g_.k += clamp((open ? 1 : 0) - g_.k, -dt * .8, dt * 1.15); const x = 3.45 * sm(0, 1, g_.k); g_.L[0].position.x = x; g_.L[1].position.x = -x; }); };
}
// grazers along the whole way, five to twelve metres from the track, alone and in small bands: [metres along the track, metres aside, turn, size]
const RUNS = [ // from, to, metres between two bands, who
  [20, 66, 6.5, ['zebra', 'zebra', 'deer']], [82, 100, 6, ['zebra', 'giraffe']], [100, 146, 8.5, ['giraffe', 'zebra', 'giraffe', 'deerlie']], [146, 196, 6, ['deer', 'deerlie', 'zebra', 'deer']], [214, 262, 7.5, ['rhino', 'deer', 'deerlie']], [262, 292, 6, ['deer', 'zebra', 'deerlie']],
  [402, 416, 7, ['rhino', 'deer']], [416, 478, 6.5, ['zebra', 'giraffe', 'zebra', 'deerlie']], [478, 546, 6.5, ['deer', 'zebra', 'deerlie', 'deer']]];
export const CARS = [[29, 6.9, 1], [121, -6.4, 0], [152, 6.9, 1], [190, -6.7, 0], [243, -6.6, 0], [270, 6.8, 1], [412, -6.8, 0], [448, 6.9, 1], [508, -6.7, 0]]; // [along, aside, 1: open truck, 0: striped van]
export const GRAZE = { zebra: [[177, 21, 1.2], [180, 25, 2.4], [185, 20, .3], [188, 27, -1]], giraffe: [[98, 13, -.6], [109, -14, 1.6], [138, 12.5, .5], [146, 15, 2.1], [181, 32, .8], [240, 24, 2]], rhino: [[252, 9.4, 1.8]], deer: [], deerlie: [] };
{ let i = 0; const SZ = { zebra: [3, 1.9], deer: [4, 1.4], deerlie: [2, 1.7], giraffe: [1, 3], rhino: [1, 3] }, taken = [[36, 11, 5], [113, -9.5, 5], [214, 10.5, 5], [432, -10, 5], [104, 5.3, 4], [118, 5.1, 4], [134, -5.2, 4], [88, 6, 2.4], [222, -6, 2.4], [237, 16, 10], [285, -15, 11], [168, -15, 10], ...CARS.map(c => [c[0], c[1], 5])];
  for (const [a, b, d, who] of RUNS) for (let s = a; s < b; s += d) for (const e of [1, -1]) { i++; const k = who[(i * 7 + (e > 0 ? 0 : 1)) % who.length], [n, gap] = SZ[k], o = e * (5.9 + 3.4 * hash(i, 1) + (k === 'giraffe' ? 1.6 : 0)); if (taken.some(t => Math.abs(t[0] - s) < t[2] && Math.abs(t[1] - o) < t[2])) continue; const m = 1 + Math.floor(hash(i, 2) * n), y = hash(i, 3) * 6.28; for (let q = 0; q < m; q++) GRAZE[k].push([s + (q % 2 ? 1 : -1) * gap * .5 * Math.ceil(q / 2) * 1.3 + .4 * hash(i, q + 9), o + e * (q ? gap * (.4 + .5 * (q % 3)) : 0), y + (hash(i, q + 4) - .5) * 2.2, .86 + .2 * hash(i, q + 14)]); } }
