import * as THREE from 'three';
import { LITE } from './gpu.js';
import { riverTower } from './arunriver.js';
import { sow, hero, lay, some, smoke } from './temples.js';
import { Block, tiles } from './streets.js';
import { beds } from './nature.js';
// The old river quarter of day 2, models from build_oldriver.py (front of a model: +z at turn 0).
// thaTien(): a street of ochre shop rows, the covered market behind a white arch, the pier hall over the water.
// thonburi(): houses on posts along a winding canal. canalWater(): its water, which knows the houses, the boats and their wakes.
// horsamut(): the terrace at dusk. thaiMassage(): the room of mattresses.
const PI = Math.PI, E = PI / 2, HZ = i => Math.abs(Math.sin(i * 91.7 + 1.3) * 7531.77) % 1, V = (x, y, z) => new THREE.Vector3(x, y, z);
const put = (P, n, a) => (P[n] ||= []).push(a), sowAll = (w, g, P, small = true) => { for (const n in P) sow(w, n, g, P[n], small); };

// ================= Tha Tien =================
export const GATE = -20, WALK = [17.9, 24.6], TIEN = { rects: [[-58, 8, 17.9, 24.6], [GATE - 1.7, GATE + 1.7, -2.4, 19.8], [-25.8, -14.2, -8.6, -.4]],
  camOk: (x, y, z) => z > 17.4 && z < 25 && x > -60.5 && x < 9.6 || Math.abs(x - GATE) < (y > 1.5 && y < 2.6 && z < 14 ? 2.25 : 1.62) && z > -2.6 && z < 18 && y < 3.05 || x > -26 && x < -14 && z < -.6 && z > -9 && y < 3.0 || z < -9.6 && z > -16 && x > -27 && x < -13 };
export function thaTien(w, g, z, box) {
  const B = new Block(w, g, z, { cast: true }), P = {}, T = {}, solid = (x, q, a, b, t = 9) => w.col(z, x, q, a, b, t);
  // the rows: two along the street, one that closes it at either end; the market hall takes the place of two houses
  const bay = i => 'tbay' + [0, 1, 3, 2, 5, 1, 0, 4, 3, 1, 5, 2][((i % 12) + 12) % 12];
  for (let i = 0; i < 9; i++) put(P, bay(i), [-61.4 + i * 4.4, 0, 15.5, 0]); for (let i = 0; i < 6; i++) put(P, bay(i + 4), [-13.4 + i * 4.4, 0, 15.5, 0]);
  for (let i = 0; i < 18; i++) put(P, bay(i + 7), [-61.4 + i * 4.4, 0, 27, PI]); for (let i = 0; i < 3; i++) { put(P, bay(i * 5 + 1), [13, 0, 16.9 + i * 4.4, -E]); put(P, bay(i * 3 + 2), [-65.6, 0, 16.9 + i * 4.4, E]); }
  sowAll(w, g, P, false);
  // the white arch and the hall behind it
  sow(w, 'tgate', g, [[GATE, 0, 15.3, 0]], false); for (const s of [-1, 1]) { w.box(g, GATE + s * 3.5, 2.6, 13, 1.7, 5.2, 4.8, w.std({ color: '#dcb458', roughness: .85 })); solid(GATE + s * 3.1, 15.3, 2.4, 1.0); }
  { const sg = (x0, x1, z0, z1) => tiles(w, g, x0, x1, z0, z1, .55, (i, j) => { const a = (i + j) % 4, b = ((i - j) % 4 + 4) % 4; return a === 0 && b === 0 ? '#b98a5a' : a === 0 || b === 0 ? '#a8685a' : (i + j) % 2 ? '#b8ab98' : '#a89c8a'; }, .02, .8, 'concrete'); sg(-62, -22.6, 15.5, 17.7); sg(-17.4, 9.6, 15.5, 17.7); sg(-62, 9.6, 24.8, 27); w.box(g, -26, .02, 17.75, 71, .06, .14, w.std({ color: '#d8d0c0', roughness: .8 }), false); w.box(g, -26, .02, 24.75, 71, .06, .14, w.std({ color: '#d8d0c0', roughness: .8 }), false); }
  sow(w, 'hallbay', g, [13, 9, 5, 1].map(q => [GATE, 0, q, 0]), false); w.floor(g, GATE, 6.6, 7.6, 17, w.texs.planks, 3.2, .02, { roughness: .6 }).material.color.set('#b89a78'); (w.leapers ||= []).push({ update: () => { if (w.zone_ === z) for (const l of w.lights) if (l.userData.a) l.intensity = l.userData.a[3]; } }); /* lamps burn all day under the iron roof */
  B.sign('Tha Tien Market', GATE, 4.36, 15.2, .46, { bg: '#1f4f46', fg: '#fff2cf', r: 0 }); B.sign('To the pier', GATE, 3.2, 9.0, .30, { bg: '#1f3f66', r: 0, hang: .4 }); B.sign('Tha Tien Market', GATE, 3.2, 1.2, .30, { bg: '#1f4f46', r: PI, hang: .4 }); B.sign('Longtail boats', GATE + 2.6, 2.76, -8.62, .36, { bg: '#d4541c', r: 0, both: true, hang: .35 }); B.sign('Ferry to Wat Arun', GATE - 2.9, 2.76, -8.62, .36, { bg: '#1f5f8a', r: 0, both: true, hang: .35 });
  // goods in the hall: dried fish near the street, souvenirs towards the water
  const H = [['dry0', -1, 12.2], ['dry1', 1, 12.4], ['dry2', 1, 9.4], ['souv', -1, 8.4], ['souv', 1, 5.6], ['dry0', 1, 2.0], ['dry1', -1, 4.6], ['souv', -1, 1.2]]; for (const [n, s, q] of H) { put(T, n, [GATE + s * (n === 'dry2' ? 3.2 : 2.62), 0, q, -s * E]); } for (const s of [-1, 1]) solid(GATE + s * 2.75, 5.6, 1.9, 17.4);
  // under the lean-tos of the street
  const N = [['dry0', -55.6], ['dry1', -51.2], ['dry0', -47.2], ['dry2', -43.4], ['dry1', -36.2], ['dry0', -32.4], ['dry2', -28.4], ['dry1', -12.2], ['dry0', -7.6], ['souv', .6], ['dry1', 5]]; for (const [n, x] of N) { const q = n === 'dry2' ? 15.95 : n === 'souv' ? 16.15 : 16.5; put(T, n, [x, 0, q, 0]); solid(x, 16.6, 3, 1.5); }
  const S = [['dry1', -54.4], ['souv', -49.2], ['dry0', -26.2], ['dry2', -21.6], ['dry1', -17.2], ['souv', -12], ['dry0', 1.4], ['dry2', 6]]; for (const [n, x] of S) { put(T, n, [x, 0, n === 'dry2' ? 26.5 : 26.05, PI]); solid(x, 25.9, 3, 1.5); }
  put(T, 'cartP', [-40, 0, 25.75, PI]); put(T, 'cartM', [-31, 0, 25.75, PI]); solid(-40, 25.7, 2.6, 1.3, 1.06); solid(-31, 25.7, 2.6, 1.3, 1.06); B.sign('Pad thai', -40, 2.62, 25.2, .42, { bg: '#7a2430', r: PI, hang: .3 }); B.sign('Mango sticky rice', -31, 2.62, 25.2, .42, { bg: '#c9860c', r: PI, hang: .3 }); B.steam(-39.35, 1.2, 25.75, 1.1);
  const ST = [[-44.8, 25.5, .3], [-35.6, 25.5, 1.1]]; ST.forEach(([x, q, r]) => { put(T, 'stools', [x, 0, q, r, .95]); solid(x, q, 1.9, 1.5, .75); }); sowAll(w, g, T);
  // poles and a sky full of cables
  const PO = [-57, -44, -31, -18, -5, 8]; sow(w, 'wpole', g, PO.map(x => [x, 0, 17.1, 0]), false); PO.forEach(x => solid(x, 17.1, .5, .5)); sow(w, 'wspan', g, [...PO.slice(0, 5).map(x => [x + 6.5, 0, 17, 0]), [-63.5, 0, 17, 0]], false); sow(w, 'wspan', g, [[-49, -.4, 21.4, E - .3, .86], [-9, -.2, 21.4, E + .25, .86], [-27, -1.0, 21.4, E, .86]], false);
  sow(w, 'bunting', g, [[-37.5, 4.5, 21.2, E, .92], [-24.6, 4.7, 21.2, E, .92], [-4, 4.6, 21.2, E, .92]]);
  // the towers of Wat Pho over the roofs, trees, the houses by the river
  sow(w, 'gchedi_lo', g, [[-46, 0, 62, 0, .95], [-30, 0, 70, 0, 1.05], [-14, 0, 60, 0, .9], [24, 0, 58, 0, .8]], false); sow(w, 'bghall0', g, [[4, 0, 56, PI, 1], [-64, 0, 60, PI, 1]], false);
  sow(w, 'bgtree1', g, some(16, (i, a, b) => [-86 + i * 9, 0, 40 + b * 8, a * 6, 1 + b * .5]), false); sow(w, 'bgtree0', g, [[17, 0, 24, 1, 1.1], [18, 0, 18.5, 2, .9], [-70, 0, 21, 1, 1.2]], false);
  for (const [k, x] of [[0, -31.4], [4, -40.4], [1, -48.6], [3, -56.8], [2, -8.4], [5, -.8]]) sow(w, 'kh' + k, g, [[x, -1.3, -4.4, PI]], false); { const M = {}; for (const [k, x] of [[2, -65], [0, -74], [5, -83], [1, 46], [3, 55], [4, 64]]) put(M, 'kh' + k, [x, -1.3, -4.4, PI]); sowAll(w, g, M, false); }
  // the pier: the hall stands over the water; a landing stage, a longtail, the ferry on its way
  lay(w, 'pierhall', g, GATE, 0, -5.2); w.box(g, GATE, -.13, -5.4, 14, .24, 9.4, w.std({ ...w.texs.planks, color: '#e8dccb', roughness: .7 })); w.box(g, GATE + 1, -.62, -11.2, 9, .2, 2.2, w.std({ ...w.texs.planks, color: '#e8dccb', roughness: .75 })); for (const x of [-6, -2, 2, 6]) for (const q of [-8.2, -2.2]) solid(GATE + x, q, .4, .4); solid(-15.4, -6.8, 2.4, 2); for (const q of [-6.1, -4.3]) solid(-22.8, q, 4.6, .7, .5);
  for (const x of [-26.6, -13.4]) for (const y of [.5, .98]) w.box(g, x, y, -5.4, .08, .08, 8.6, w.std({ color: '#3f7f78', roughness: .6 })); for (const [a, b] of [[-26.6, -21.4], [-18.2, -13.4]]) for (const y of [.5, .98]) w.box(g, (a + b) / 2, y, -9.7, b - a, .08, .08, w.std({ color: '#3f7f78', roughness: .6 }));
  sow(w, 'longtail2', g, [[-17.6, -1.22, -13.6, 0], [-36, -1.22, -12.4, .05], [2, -1.22, -12, PI]], false);
  const F = z.ferry = w.put('ferry', g, -31, -1.3, -15, PI, 1, false); F.userData.rig = true; (w.leapers ||= []).push({ update: t => { if (w.zone_ !== z && w.zone_?.id !== 'dinner') return; const u = t / 46 % 2, k = u < 1 ? u : 2 - u, e = k * k * (3 - 2 * k); F.position.set(-32 - Math.sin(e * PI) * 14, -1.28 + Math.sin(t * 1.1) * .05, -15.5 - e * 66); F.rotation.y = (u < 1 ? E + .5 : -E - .3) + Math.cos(e * PI) * .35 * (u < 1 ? 1 : -1); } });
  // small life
  sow(w, 'cat_sit', g, [[-34.2, 0, 17.55, .4], [-57.4, 0, 19, 1.6]]); sow(w, 'cat_grey', g, [[-24.6, 0, 24.9, 2.6]]); sow(w, 'cat_lie', g, [[GATE - 2.6, .5, -4.4, .5], [-3.4, 0, 17.7, 1]]); sow(w, 'broom', g, [[-14.6, 0, -2.6, -E]]); sow(w, 'pigeon', g, some(10, (i, a, b) => [-28 + a * 5, 0, 19 + b * 2.4, a * 6.28]));
  sow(w, 'pots0', g, [[-60.2, 0, 22, E], [9.4, 0, 20, -E]]); sow(w, 'pots1', g, [[-38.6, 0, 16.9, 0], [-15.2, 0, 17.0, 0], [10.6, 0, 23.4, -E]]); sow(w, 'pots2', g, [[-25.4, 0, 17.0, 0], [-46.9, 0, 26, PI], [-3.4, 0, 26.1, PI], [-26, 0, -9.0, 0]]); { const Q = [[-59.4, 0, 18.4, E]]; sow(w, 'spirit', g, Q); solid(-59.4, 18.4, 1.2, 1.2); }
  B.done();
}
export function farBank(w, g) { // the other side of the river, seen from the pier and from the terrace
  const o = riverTower(w, g, 0, .3, -132, 0, 1.25), a = V(), b = V(); if (o) (w.leapers ||= []).push({ update: (t, cam) => { const q = cam.position.z - g.position.z; cam.getWorldDirection(a); b.set(o.position.x - cam.position.x, 0, g.position.z + o.position.z - cam.position.z).normalize(); o.visible = a.x * b.x + a.z * b.z > (q > 0 && q < 14 && cam.position.x < 0 ? .88 : .3) && !(q > 1 && q < 40 && cam.position.x < 9.6 && cam.position.y < 9 && Math.abs(cam.position.x - GATE) > 3.6); } }); /* behind the roofs or behind the lens */ const t = some(40, (i, a, b) => { const x = -200 + i * 10.4 + a * 5; return [x, -.4, Math.abs(x) < 92 ? -172 - b * 14 : -92 - b * 22, a * 6, .9 + b * .7]; }); w.scatter('raintree', g, t.filter((_, i) => i % 4).map(a => [a[0], a[1], a[2], a[3], a[4] * .92]), { one: 1, big: 1 }, false); w.scatter('palm', g, t.filter((_, i) => i % 4 === 0), { one: 1, big: 1 }, false);
  const M = {}; for (let i = 0; i < 18; i++) { const x = (i < 9 ? -190 : 88) + (i % 9) * 11; put(M, 'kh' + [0, 2, 4, 1, 3, 5][i % 6] + '_far', [x, -1.4, -88, 0, 1.15]); } sowAll(w, g, M, false);
}

// ================= Thonburi =================
export const BRIDGES = [112, 232, 338], SIDES = [[88, 1], [176, -1], [246, 1]], TEMPLES = [[46, 1], [196, -1], [300, 1]];
export function thonburi(w, g, z, cz, L) {
  const yaw = x => -Math.atan2(cz(x + 1) - cz(x - 1), 2), P = {}, R2 = {}, G = [], list = [], turn = (x, s) => (s > 0 ? PI : 0) + yaw(x), at = (x, s, d) => cz(x) + s * d, W = [8.6, 7.2, 6.4, 7.8, 8, 7]; let n = 0;
  const near = (x, l, d) => l.some(q => Math.abs((q[0] ?? q) - x) < d), busy = (x, s, h) => near(x, BRIDGES, 2.2 + h) ? 3 : SIDES.some(q => q[1] === s && Math.abs(q[0] - x) < 4.6 + h) ? 1 : TEMPLES.some(q => q[1] === s && Math.abs(q[0] - x) < 7.4 + h) ? 2 : 0;
  for (const s of [1, -1]) { let x = -24 + (s > 0 ? 0 : 4), k = s > 0 ? 0 : 2; while (x < L + 34) { const m = [0, 2, 1, 4, 3, 5, 2, 0, 1, 3, 4, 2, 5][k++ % 13], h = W[m] / 2, c = x + h; if (busy(c, s, h)) { x += 1.2; k--; continue; } const d = 8.8 + HZ(n + 40) * .5; put(P, 'kh' + m, [c, 0, at(c, s, d), turn(c, s) + (HZ(n) - .5) * .07, 1]); list.push([c, s, m, d, h]); n++; x += W[m] + .35; if (HZ(n + 7) < .34) { G.push([x + 2, s]); x += 4 + HZ(n) * 2; } } }
  sowAll(w, g, P, false);
  // a second row on the land, seen between and over the first
  for (const s of [1, -1]) for (let i = 0; i < 26; i++) { const x = -20 + i * 14 + HZ(i + s * 9 + 20) * 5; if (busy(x, s, 1) === 1 || busy(x, s, 4) === 2) continue; put(R2, 'kh' + (i * 5 + (s > 0 ? 1 : 3)) % 6 + '_far', [x, .1 + HZ(i) * .6, at(x, s, 21 + HZ(i + 60) * 5), turn(x, s) + (HZ(i + 4) - .5) * .5, 1.05]); } 
  // side canals: water that leads away between two rows, with a small bridge at its mouth
  for (const [x, s] of SIDES) { for (const q of [-1, 1]) for (let i = 0; i < 3; i++) put(R2, 'kh' + (i * 2 + (q > 0 ? 1 : 4) + (s > 0 ? 0 : 1)) % 6 + (i ? '_far' : ''), [x + q * 6.6, 0, at(x, s, 17.4 + i * 8.6), q > 0 ? -E : E, 1]); const o = w.put('footbridge', g, x, .55, at(x, s, 10.4), yaw(x), .5, false); } for (const x of BRIDGES.slice(0, 2)) w.put('footbridge', g, x, .4, cz(x), E + yaw(x), .92, false);
  sowAll(w, g, R2, false);
  sow(w, 'templanding', g, TEMPLES.map(([x, s]) => [x, 0, at(x, s, 11.5), turn(x, s), 1]), false); sow(w, 'bghall0', g, [[TEMPLES[0], 10], [TEMPLES[1], 10]].map(([[x, s], a]) => [x + a, .5, at(x, s, 32), (s > 0 ? PI : 0) + .2, 1]), false); sow(w, 'bghall1', g, [[TEMPLES[2][0] + 8, .5, at(300, 1, 32), PI - .2, 1], [140, .5, at(140, 1, 44), PI + .3, 1.1], [20, .5, at(20, -1, 42), .2, 1]], false); sow(w, 'gchedi_lo', g, [[TEMPLES[0][0] - 9, .5, at(46, 1, 33), 0, .42], [TEMPLES[1][0] - 10, .5, at(196, -1, 34), 0, .5], [TEMPLES[2][0] - 9, .5, at(300, 1, 36), 0, .45]], false);
  // the people of the canal: children who wave, an angler, grandmothers; the seller in her boat
  const F = { hands: ['relax', 'relax'], props: [] }, who = (x, y, q, r, job, o) => { const p = w.person(g, x, q, r, { job, lift: 0, ...o }, y); p.flat = true; return p; }, deck = (i, dx, job, o, d = 1.15) => { const [c, s, , e] = list[i]; return who(c + dx, 1.0, at(c + dx, s, e - d), s > 0 ? PI : 0, job, o); };
  const one = list.map((a, i) => [a, i]).filter(([a]) => a[0] > 14 && a[0] < L); one.forEach(([a, i], k) => { const u = k % 4; if (u === 0) { deck(i, .4, 'schoolboy', { act: 'wave', seed: k, ...F }); deck(i, 1.15, 'pupil', { act: 'wave2', seed: k + 1, ...F }); } else if (u === 2) deck(i, .9, ['granny', 'grandpa'][k % 2], { act: k % 4 ? 'wave' : 'arms', seed: k, ...F }); else if (u === 3 && k % 8 > 3) deck(i, .6, 'fisher', { seed: k }, 1.3); else if (u === 1 && k % 8 > 3) deck(i, -.4, 'local', { act: 'phone', seed: k, ...F }); });
  const SV = [[66, -1, .1], [138, 1, PI], [216, 1, .1], [282, -1, PI]]; sow(w, 'sampv', g, SV.map(([x, s, r]) => [x, .02, at(x, s, 6.3), r + yaw(x), 1])); SV.forEach(([x, s, r], i) => { const c = Math.cos(r + yaw(x)), q = Math.sin(r + yaw(x)); const p = who(x - 1.35 * c, -.12, at(x, s, 6.3) + 1.35 * q, s > 0 ? PI : 0, i % 2 ? 'cook2' : 'fruit', { act: i % 2 ? 'stir' : 'offer', hairdo: 'straw', seed: 20 + i }); p.still = p.chair = true; });
  who(TEMPLES[0][0] + 2, .62, at(48, 1, 9.0), PI, 'monksweep', { seed: 3 }); { const k = at(196, -1, 9.0); who(TEMPLES[1][0] - 1.6, .62, k, 0, 'monksweep', { seed: 5, act: 'idle' }); }
  // monitors: one in the sun on the steps of the temple, two in the water
  { const [x, s] = TEMPLES[0]; const o = w.put('monitor', g, x - 2.6, .36, at(x - 2.6, s, 6.85), yaw(x) + PI + .15, 1.25); o.name = 'monitor'; const q = TEMPLES[2]; w.put('monitor', g, q[0] - 2.4, .36, at(q[0] - 2.4, 1, 6.85), yaw(q[0]) + .2, 1.15); }
  const SW = z.swim = [[74, 1, 4.9], [206, 1, 4.4]].map(([x, s, d], i) => { const o = w.put('swimmer', g, x, 0, at(x, s, d), 0, 1.2, false); o.userData.rig = true; return { o, x, s, d, i }; });
  (w.leapers ||= []).push({ update: t => { if (w.zone_ !== z) return; for (const q of SW) { const a = t * .16 + q.i * 2, x = q.x + Math.sin(a) * 9, dx = Math.cos(a); q.o.position.set(x, -.015 + Math.sin(t * 2.1 + q.i) * .012, at(x, q.s, q.d + Math.sin(a * 2) * .5)); q.o.rotation.y = yaw(x) + (dx > 0 ? PI : 0) + Math.sin(t * 3 + q.i) * .10; } } });
  // green: what hangs over the water in the gaps, palms and rain trees behind, reeds and pads at the edge
  const PA = [], RT = [], BA = [], RE = [], LO = []; for (const [x, s] of G) { RT.push([x, .1, at(x, s, 10.2), HZ(x) * 6, .92]); BA.push([x - 1.5, .3, at(x - 1.5, s, 9.3), HZ(x) * 6, 1]); for (let i = 0; i < 2; i++) RE.push([x - 1.8 + i * 2.9, .1, at(x - 1.8 + i * 2.9, s, 8.3 + HZ(x + i) * .4), HZ(i + x) * 6, 1 + HZ(i) * .4]); }
  for (const [x, s] of [...SIDES, ...TEMPLES]) for (const q of [-1, 1]) { const u = x + q * (TEMPLES.some(t => t[0] === x) ? 6.9 : 4.9); q > 0 && RE.push([u, .1, at(u, s, 8.6), HZ(u) * 6, 1.1]); PA.push([u + q * .8, .3, at(u, s, 11), HZ(u) * 6, 1 + HZ(u + 2) * .3]); } for (const b of BRIDGES) for (const s of [1, -1]) { PA.push([b + s * 2.4, .3, at(b, s, 11.6), b, 1.1]); BA.push([b - s * 2.2, .3, at(b, s, 9.8), b, 1]); RE.push([b - 2, .1, at(b, s, 8.7), b, 1.2]); }
  for (let i = 0; i < 17; i++) { const x = -26 + i * 22.4, s = i % 2 ? 1 : -1; if (busy(x, s, 1) === 1) continue; (i % 3 ? RT : PA).push([x, .4, at(x, s, 17 + HZ(i + 80) * 4), HZ(i) * 6, .85 + HZ(i + 9) * .4]); (i % 3 ? PA : RT).push([x + 3, .4, at(x, s, 30 + HZ(i + 80) * 12), HZ(i + 3) * 6, 1 + HZ(i + 9) * .5]); }
  w.scatter('palm', g, PA, { one: 1, big: 1 }, false); w.scatter('raintree', g, RT, { one: 1, big: 1 }, false); w.scatter('banana', g, BA); sow(w, 'reed', g, RE); for (let i = 0; i < 9; i++) { const x = 6 + i * 34, s = i % 3 ? 1 : -1; if (busy(x, s, -1) !== 1) LO.push([x, -.02, at(x, s, 6.2 + HZ(i) * .7), HZ(i) * 6, .7 + HZ(i + 5) * .4]); } w.scatter('lotus2', g, LO, true, false);
  sow(w, 'spirit', g, G.filter((_, i) => i % 3 === 0).map(([x, s]) => [x + .2, .3, at(x + .2, s, 9.2), turn(x, s), 1.1])); sow(w, 'wpole', g, some(14, i => [-6 + i * 26, .4, at(-6 + i * 26, -1, 16.6), yaw(-6 + i * 26), .95]), false); sow(w, 'bunting', g, [112, 232].map(x => [x, 5.2, cz(x), E + yaw(x), 1.5]));
  riverTower(w, g, L + 95, 0, cz(L) - 14, 0, .96, false); return list;
}
// ---- the water: calm and olive green. It looks up, along the mirrored ray, in a painted strip of both banks; boats darken it and leave wakes ----
export function canalWater(w, g, z, cz, list, L) {
  const X0 = -60, XW = 460, TW = 2048, TH = 256, PX = TW / XW, H = 13, PY = 128 / H, WALL = ['#6e4632', '#66866e', '#6e675c', '#4f7a98', '#70402a', '#93794f'], ROOF = ['#6e6158', '#7d7d78', '#875640', '#74777a', '#83482c', '#75706c'];
  const tex = w.tex(TW, TH, k => { k.clearRect(0, 0, TW, TH); for (const s of [1, -1]) { const y0 = s > 0 ? 126 : 254, bx = (a, b, h0, h1, c) => { k.fillStyle = c; k.fillRect((a - X0) * PX, y0 - h1 * PY, (b - a) * PX, (h1 - h0) * PY); };
    for (let i = 0; i < 120; i++) { const x = X0 + i * 4 + HZ(i + s) * 3, r = 2.4 + HZ(i + 30) * 2.4, h = 2.4 + HZ(i + 70) * 4.4; k.fillStyle = ['#3f5c2e', '#4d6a34', '#35502c'][i % 3]; k.globalAlpha = .92; k.beginPath(); k.ellipse((x - X0) * PX, y0 - h * PY, r * PX, r * .8 * PY, 0, 0, 7); k.fill(); } k.globalAlpha = 1; bx(X0, X0 + XW, 0, 1.1, '#2f3020');
    for (const [c, q, m, , h] of list) { if (q !== s) continue; const st = m === 0 || m === 3 ? 6 : 3.7; bx(c - h, c + h, 0, 1.0, '#17150f'); bx(c - h, c + h, 1, st, WALL[m]); bx(c - h, c + h, 1.0, 1.25, '#7a6852'); for (let i = 0; i < 5; i++) bx(c - h + .5 + i * h * .36, c - h + .8 + i * h * .36 + .3, 2, 2.9, ['#d9705a', '#e8e0cc', '#5a9ab0', '#e8b84a', '#d890b0'][(i + m) % 5]); bx(c - h * .1, c + h * .2, 1.2, 3.0, '#1c1814'); k.fillStyle = ROOF[m]; k.beginPath(); k.moveTo((c - h - .5 - X0) * PX, y0 - st * PY); k.lineTo((c - h * .8 - X0) * PX, y0 - (st + 1.5) * PY); k.lineTo((c + h * .8 - X0) * PX, y0 - (st + 1.5) * PY); k.lineTo((c + h + .5 - X0) * PX, y0 - st * PY); k.fill(); for (let i = 0; i < 8; i++) bx(c - h + i * h * .28, c - h + i * h * .28 + .16, 0, 1, '#4a4334'); }
    for (const [x, q] of SIDES) if (q === s) k.clearRect((x - 4.4 - X0) * PX, y0 - 127, 8.8 * PX, 127); for (const [x, q] of TEMPLES) if (q === s) { bx(x - 6, x + 6, 0, 1.2, '#b8ab92'); bx(x - 3.4, x + 3.4, 1.2, 4.2, '#6a5a3c'); k.fillStyle = '#c8762c'; k.beginPath(); k.moveTo((x - 4.6 - X0) * PX, y0 - 4 * PY); k.lineTo((x - X0) * PX, y0 - 9 * PY); k.lineTo((x + 4.6 - X0) * PX, y0 - 4 * PY); k.fill(); } } });
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.ClampToEdgeWrapping; tex.anisotropy = 1;
  const lo = w.waterLo.material, u = { ...lo.uniforms, bank: { value: tex }, B: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e4, 0, 1, 0)) }, S: { value: new THREE.Vector4() }, oz: { value: g.position.z } }; z.boats = u.B.value; z.speeds = u.S.value;
  const m = new THREE.ShaderMaterial({ fog: false, uniforms: u, vertexShader: lo.vertexShader, fragmentShader: `#include <common>
uniform vec4 uAir[10];
uniform sampler2D wn,bank;uniform float t,night,oz;uniform vec3 deep,top,hor,sun,sd;uniform vec4 B[4],S;varying vec3 w;
float cz(float x){return 15.*sin(x/47.)+5.*sin(x/19.+1.)-4.2073;}
void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 p=vec2(w.x,w.z-oz);float k=1./(1.+l*.05);
 vec2 a1=texture2D(wn,p*vec2(.052,.075)+vec2(t*.011,t*.007)).xy-.5,a2=texture2D(wn,p.yx*vec2(.011,.017)+vec2(-t*.004,t*.005)).xy-.5,a=a1*k*.62+a2*.30;float foam=0.,hull=0.;vec3 hc=vec3(0.);
 vec3 n0=normalize(vec3(a.x*.20,1.,a.y*.20)),r0=reflect(d,n0);r0.y=max(abs(r0.y),.02);
 for(int i=0;i<4;i++){vec4 b=B[i];vec2 q=p-b.xy;if(dot(q,q)>3600.)continue;float f=dot(q,b.zw),s=dot(q,vec2(-b.w,b.z)),v=S[i],al=abs(s),bk=max(0.,2.-f),e=al-bk*.30-.35,g=exp(-bk*.045)*v*step(f,4.);
  float wv=sin(e*3.4-1.2)*exp(-abs(e)*.95)*g+sin(f*2.1+al*.8+t*3.)*exp(-al*al*.5)*exp(-bk*.06)*g*.35;a+=vec2(b.z*-.4-b.w*sign(s),b.w*-.4+b.z*sign(s))*wv*.42;
  float ns=.5*texture2D(wn,p*.93+vec2(t*.05,-t*.04)).x+.5*texture2D(wn,p.yx*.41-vec2(t*.03,t*.05)).x;foam+=g*(smoothstep(.16,.0,abs(e-.08))*smoothstep(.40,.60,ns)*.42*exp(-bk*.07)+exp(-al*al*2.2)*smoothstep(3.,-5.,f+3.)*exp(-max(0.,-f-6.)*.13)*(.35+ns)*.95*step(f,-4.5));
  vec2 h1=q+r0.xz*(.42/r0.y),h2=q+r0.xz*(2.45/r0.y);float f1=dot(h1,b.zw),s1=dot(h1,vec2(-b.w,b.z)),f2=dot(h2,b.zw),s2=dot(h2,vec2(-b.w,b.z));float c2=smoothstep(3.9,3.4,abs(f2-.6))*smoothstep(1.15,.8,abs(s2)),c1=smoothstep(6.6,5.6,abs(f1))*smoothstep(1.15,.75,abs(s1));if(c2>hull){hull=c2;hc=vec3(.24,.15,.07);}if(c1>hull){hull=c1;hc=vec3(.13,.05,.03);}}
 vec3 n=normalize(vec3(a.x*.34,1.,a.y*.42)),r=reflect(d,n);r.y=max(abs(r.y),.004);float fr=.06+.90*pow(1.-max(dot(-d,n),0.),2.9);vec3 sky=mix(hor,top,pow(smoothstep(-.02,.72,r.y),.62));
 float sg=r.z>0.?1.:-1.,rz=abs(r.z)>.02?r.z:sg*.02,T=0.;T=clamp((cz(p.x)+sg*8.0-p.y)/rz,0.,200.);T=clamp((cz(p.x+r.x*T)+sg*8.0-p.y)/rz,0.,200.);T=mix(T,clamp((cz(p.x+r.x*T)+sg*8.0-p.y)/rz,0.,200.),.6);
 float h=r.y*T,bx=(p.x+r.x*T+60.)/460.;vec4 c4=h<12.6?texture2D(bank,vec2(clamp(bx,0.,1.),(sg>0.?.5:0.)+(h+.16)*(128./13.)/256.)):vec4(0.);vec3 air=mix(uAir[1].rgb,uAir[0].rgb,.6);vec3 bc=mix(c4.rgb*1.05/max(c4.a,.02)*(.5+.5*max(sun.g,.6)),air,(1.-exp2(-(l+T)*.0075))*.8);
 vec3 ref=mix(sky*vec3(.74,.72,.55),bc,c4.a);ref=mix(ref,hc,hull*.85);vec3 c=mix(deep*(1.+a.y*.9),ref,clamp(fr+.04,0.,.86));
 vec3 q=normalize(vec3(r.x,r.y*.55,r.z)),s=normalize(vec3(sd.x,sd.y*.55,sd.z));float g=max(dot(q,s),0.);c+=sun*(pow(g,240.)*5.+pow(g,30.)*.28)*(1.-c4.a*.9)*(1.-hull);
 c=mix(c,vec3(.86,.90,.80)*(.45+.45*sun.g),clamp(foam,0.,.88));c=mix(c,air,(1.-exp2(-l*.0040))*uAir[3].w*.7);
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(760, 260).rotateX(-E), m); o.position.set(150, 0, 0); o.userData.live = true; o.name = 'canalwater'; g.add(o);
}
export function boards(w, o) { const m = new THREE.Mesh(new THREE.BoxGeometry(8.2, .04, 1.12), w.std({ color: '#6b4a30', roughness: .8 })); m.position.set(-.6, .13, 0); m.receiveShadow = true; o.add(m); } // the bottom boards: no water inside the boat
// the white tail that a longtail boat throws up behind its screw; hangs on the boat
export function spray(boat, at = [-8.6, 0, 0], n = LITE ? 90 : 170) {
  const p = new Float32Array(n * 3), q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set(at, i * 3); q.set([HZ(i), HZ(i + 200), HZ(i + 400), HZ(i + 600)], i * 4); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('q', new THREE.BufferAttribute(q, 4)); geo.boundingSphere = new THREE.Sphere(V(-10, 1, 0), 8);
  const u = { t: { value: 0 }, v: { value: 0 }, h: { value: 600 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 q;uniform float t,v,h;varying float k;void main(){float f=fract(q.x+t*(1.1+q.y*.7));float T=f*(.75+q.z*.35);vec3 p=position;p.x-=T*(3.2+q.w*3.8)*v;p.y+=T*(2.1+q.z*2.6)*v-4.2*T*T;p.z+=(q.y-.5)*2.6*T*v+(q.w-.5)*.25;p.y=max(p.y,.02);vec4 c=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*c;gl_PointSize=min(h*.12,h*(.05+.16*f+.05*q.w)/max(1.,-c.z));k=smoothstep(0.,.08,f)*(1.-f)*v;}', fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,r)*k*.62;if(a<.01)discard;gl_FragColor=vec4(vec3(.90,.92,.86),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(geo, m); o.name = 'spray'; o.renderOrder = 5; o.layers.set(1); o.userData.live = true; o.onBeforeRender = r => { u.t.value = performance.now() / 1000 % 1000; u.h.value = r.domElement.height; }; boat.add(o); return u.v;
}
// ================= the terrace at dusk =================
export const TB = [[21, 0], [26, 0], [31, 0], [23.5, 4.4], [29, 4.4]], T2 = [[16.6, -1.2], [34.3, 5.4], [19.2, 4.4], [21.2, 7.7], [26.4, 7.7], [31.6, 7.9]];
export function horsamut(w, g, z) {
  const Y = .6, B = new Block(w, g, z, { cast: false }), all = [...TB, ...T2], P = {}; tiles(w, g, 11.9, 36.4, -3.5, 11.2, .7, (i, j) => { const a = Math.min(i, 34 - i), b = Math.min(j, 20 - j); return Math.min(a, b) === 1 ? ((i + j) % 2 ? '#4f7f76' : '#c9a674') : null; }, Y + .014, .5, 'planks');
  sow(w, 'rtable', g, all.map(a => [a[0], Y, a[1], 0])); sow(w, 'rchair', g, all.flatMap((a, i) => [[a[0] - .42, Y, a[1] + .95, 0], [a[0] + .42, Y, a[1] + .95, 0], [a[0] - .42, Y, a[1] - .95, PI], ...(i > 2 ? [[a[0] + .42, Y, a[1] - .95, PI]] : [])]).map(a => [a[0], a[1], a[2], a[3] + PI + (HZ(a[0] * 7 + a[2]) - .5) * .4]));
  all.forEach(a => w.col(z, a[0], a[1], 1.7, 1.1, 1.38)); sow(w, 'bbar', g, [[24, Y, 11.3, PI]]); w.col(z, 24, 10.6, 6.6, 1.8); put(P, 'areca', [35.4, Y, 9.7, 1, .9]); w.col(z, 35.4, 9.7, 1, 1); put(P, 'potflower', [12.4, Y, -2.9, 1, 1.2]); put(P, 'potflower', [35.9, Y, -3.0, 2, 1.2]); put(P, 'potfern', [28.4, Y, -3.1, 1, 1.1], ); put(P, 'potflower', [23.5, Y, -3.1, 1, 1.1]); put(P, 'potflower', [33.6, Y, -3.1, 1, 1.1]); put(P, 'potfern', [18.9, Y, -3.1, 1, 1.1]); for (const n in P) if (w.kit.getObjectByName(n)) w.scatter(n, g, P[n]);
  sow(w, 'pendant', g, [14.6, 19.3, 24, 28.7, 33.4].map(x => [x, 6.4, 9.4, 0, 1.1])); sow(w, 'curtain', g, [[12, .62, 11.2, 0, 1], [18.6, .62, 11.2, 0, 1], [29, .62, 11.2, 0, 1], [35, .62, 11.2, 0, 1]]); sow(w, 'lotusjar', g, [[19.4, Y, 10.4, 0, .8], [29.4, Y, 10.4, 0, .8]]); w.col(z, 19.4, 10.4, 1, 1); w.col(z, 29.4, 10.4, 1, 1); sow(w, 'cat_sit', g, [[33.1, Y, 9.9, 2.6]]);
  for (const [n, x, q] of [['f_tomyum', 16.6, -1.2], ['f_padthai', 34.3, 5.4], ['f_mango', 19.2, 4.4], ['f_pomelo', 21.2, 7.7], ['f_tomyum', 26.4, 7.7], ['f_padthai', 31.6, 7.9]]) w.scatter(n, g, [[x + .05, 1.37, q, x, .95]]);
  B.sign('HORSAMUT', 24, 4.62, 11.3, .8, { bg: '#17383c', fg: '#ffd98a', r: PI }); B.done();
}
// ================= the massage room =================
export function thaiMassage(w, g, z) {
  const S = (n, l, small = true) => sow(w, n, g, l, small), solid = (x, q, a, b, t = 9) => w.col(z, x, q, a, b, t);
  S('mbed', [[-3.9, 0, -2.2, 0], [-1.3, 0, -2.2, 0], [1.3, 0, -2.2, 0], [3.9, 0, -2.2, 0]]); S('lattice', [[-3.9, .1, -4.84, 0], [-1.3, .1, -4.84, 0], [1.3, .1, -4.84, 0], [3.9, .1, -4.84, 0], [-5.84, .1, 1.6, E], [5.84, .1, -1.6, -E]]); S('drape', [[-2.6, 0, -4.05, E], [0, 0, -4.05, E], [2.6, 0, -4.05, E], [-5.45, 0, -4.05, E], [5.45, 0, -4.05, E]]);
  S('spachair', [[1.1, 0, 4.05, PI], [2.75, 0, 4.05, PI], [4.4, 0, 4.05, PI]]); for (const x of [1.1, 2.75, 4.4]) solid(x, 3.75, 1.1, 1.9, 1.3); S('herbs', [[-5.0, 0, -.9, E], [5.25, 0, 0, -E], [0, 0, -4.3, 0, .8]]); solid(-5, -.9, .6, 1, .5); solid(5.25, 0, .6, 1, .5); smoke(g, [[-5.0, .62, -1.15], [5.25, .62, .25]], { h: .8, a: .10 });
  S('plamp', [[5.45, 0, -4.4], [-5.45, 0, -4.4]]); S('oilshelf', [[-3.2, 0, 4.55, PI]]); solid(-3.2, 4.45, 2, .7, 1); S('shoes', [[-1.2, 0, 4.6, PI, .85]]); S('pendant', [[-2.6, 3.75, -1.7, 0, .75], [2.6, 3.75, -1.7, 0, .75]]); S('footbath', [[-.4, 0, 3.6]]);
  for (const [n, l] of Object.entries({ areca: [[-5.3, 0, 4.3, 1, .72], [5.5, 0, 2.9, 2, .6]], potfern: [[-5.45, 0, .5, 1, 1], [5.5, 0, 1.0, 1, .9]] })) if (w.kit.getObjectByName(n)) w.scatter(n, g, l); solid(-5.3, 4.3, .8, .8); solid(5.5, 2.9, .7, .7); S('rug1', [[-.6, 0, 1.7, 0, 1.15]]); S('cat_lie', [[-4.4, 0, 1.2, 2.6]]);
}
