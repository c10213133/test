import * as THREE from 'three';
import { paint } from './paint.js';
import { rnd } from './world.js';
import { beds, surf, Dolphins } from './nature.js';
import { ocean, buildKata } from './kata.js';
// 8 and Day 10: lunch on the dive boat and Khao Lak pier. The hotel in Phuket is in kata.js.
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function* buildDay6(w, extra) {
  const PK = { mix: ['skin', { scale: .9, bump: .010 }], thatch: ['wood', { scale: .8, bump: .05 }], hullw: ['plaster', { scale: .6, bump: .01 }] };
  extra.traverse(o => { if (o.isMesh && PK[o.material.name]) paint(o.material, ...PK[o.material.name]); }); extra.children.forEach(o => { if (o.name.startsWith('f_')) o.name = 'h' + o.name; });
  w.addKit(extra, { winglow: [.7, .1], torchglow: [1.7, .4] });
  const T = w.texs, std = o => w.std(o), wood = paint(std({ color: '#7a4d2e', roughness: .6 }), 'wood'), stone = paint(std({ color: '#d8cbb2', roughness: .75 }), 'stone', { scale: 1.1 }), conc = paint(std({ color: '#b9b2a4', roughness: .85 }), 'stone', { scale: .6 });
  const at = z => { const g = new THREE.Group(); g.position.z = z; g.visible = false; w.scene.add(g); return g; }, cols = (z, l) => l.forEach(([x, zz, ww, d, top]) => w.col(z, x, zz, ww, d, top));
  const food = (z, g, k, n, x, y, zz, p, s = 1.25, r = 0) => { (z.taste ||= {})[k] = { p, items: [w.put('hf_' + n, g, x, y, zz, r, s)] }; };
  const M = new THREE.Matrix4();
  let g, z;

  yield;
  // ---- lunch on the dive deck ----
  g = at(14000); ocean(w, g, .001, '#1590ae'); w.put('h_boat', g, 0, 0, 0, 0, 1, false);
  const isl = new THREE.Group(); g.add(isl); w.scatter('h_islet1', isl, [[70, -1, -190, .4, 2.6], [-190, -1, -150, 2, 2.2], [150, -1, 210, 1, 2.4]], false); w.scatter('h_islet2', isl, [[-60, -1, -230, 0, 2.6], [220, -1, -120, 1.2, 2], [-90, -1, 240, 3, 2.4]], false);
  z = w.zone('deck8', { group: g, off: [0, 14000], floor: 1.3, spawn: [-8.4, 1.3, 1.5, PI / 2], rects: [[-11.9, -1.5, -2.85, 2.85]], label: 'Dive boat', water: 1, rate: .5, capT: 835, spots: {}, aims: { island8: ['The last island', V(-60, 9, 13770), 420] }, lights: [], camOk: (x, y, zz) => y > 1.6 && ((x > -12.4 && x < -1.5 && Math.abs(zz) < 3.1 && y < 3.75) || x < -12.6 || (Math.abs(zz) > 3.5 && y > 1.9 && y < 3.6)) });
  new Dolphins(w, g, { x: -4, z: -17, dir: Math.PI / 2, y: 0, every: 32 });
  const deck = z, deckIsl = z.aims.island8[1];
  z.play = (dt, api) => { deck.verb = api.step.id === 'rinse8' ? 'Rinse the' : undefined; isl.position.x = Math.max(-60, isl.position.x - dt * .9); deckIsl.x = -60 + isl.position.x; return false; };
  w.put('h_table', g, -5.2, 1.3, 0, 0, 1); w.scatter('h_stool', g, [[-6.1, 1.3, -1, 0, .7], [-4.3, 1.3, -1, 0, .7]]); cols(z, [[-5.2, 0, 2.2, 1.05, 2.08], [-6.1, -1, .4, .4, 1.85], [-4.3, -1, .4, .4, 1.85], [-10.6, 1.9, 1.5, .9, 2.02]]);
  food(z, g, 'l_curry', 'curry', -5.9, 2.09, .1, [-5.9, 1.3, 1.1]); food(z, g, 'l_rice', 'rice', -4.95, 2.09, .2, [-5, 1.3, 1.1]); food(z, g, 'l_melon', 'melon', -4.4, 2.09, -.15, [-4.3, 1.3, 1.1]);
  w.put('h_tub', g, -10.6, 1.3, 1.9); w.scatter('h_tank', g, Array.from({ length: 6 }, (_, i) => [-9.6 + i * .42, 1.3, -2.62])); cols(z, [[-8.55, -2.62, 2.6, .3, 2.1]]);
  z.taste.r_masks = { p: [-10.6, 1.3, .9], items: [] }; z.taste.r_fins = { p: [-9.3, 1.3, 1.9], items: [] }; z.taste.r_tanks = { p: [-8.5, 1.3, -1.9], items: [] };
  [['#1d3566', -.3], ['#cc6a8f', .25]].forEach(([c, q]) => { const m = std({ color: c, roughness: .35 }), o = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 7, 16).scale(1.3, .8, 1), m); o.rotation.x = -PI / 2; o.position.set(-10.6 + q, 2.06, 1.8); g.add(o); z.taste.r_masks.items.push(o); for (const e of [0, .2]) { const f = w.box(g, -9.55 + e, 1.55, 2.25 + q * .6, .16, .5, .04, m); f.rotation.x = -.15; z.taste.r_fins.items.push(f); } });
  w.person(g, -2.4, -1.9, -1.2, { job: 'diver', face: 'somchai', hairdo: 'curly', accent: '#3fa7a0', force: 1, seed: 4 }, 1.3); w.col(z, -2.4, -1.9, .5, .5, 9); w.stamps(z, [[-2.1, 1.3, 2.3], [-11.3, 1.3, -2.2], [-6.2, 1.3, -2.3]]);

  yield;
  // ---- Khao Lak pier ----
  g = at(14450); ocean(w, g, -1.3, '#2b7a78'); const plank = std({ ...T.planks, roughness: .75 });
  w.floor(g, -4, 0, 44, 8, T.planks, 4.6, 0, { roughness: .7 }); w.box(g, -4, -.42, 0, 44, .8, 7.9, wood, false); w.floor(g, 38, 6, 44, 50, T.pave, 8, .02, { color: '#d9cfba' }); w.box(g, 38, -1.6, 6, 44, 3.2, 50, conc, false); const pile = []; for (let x = -24; x <= 14; x += 6) for (const s of [-3.7, 3.7]) pile.push([x, s]);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.19, .22, 3.4, 9), wood, pile.length); pile.forEach((p, i) => pm.setMatrixAt(i, M.makeTranslation(p[0], -.75, p[1]))); pm.castShadow = pm.receiveShadow = true; pm.computeBoundingSphere(); g.add(pm);
  w.put('h_boat', g, -9, -1.25, -7.7, 0, 1, false); w.scatter('longtail', g, [[2, -1.35, 9, .2, 1], [-20, -1.35, 11, -.1, 1]], false);
  const green = paint(std({ color: '#5a7d46', roughness: .95 }), 'leaf', { scale: .3 }); w.box(g, 100, -1.4, 0, 90, 3, 420, green, false); w.scatter('h_headland', g, [[110, -3, -110, .5, 1.5], [128, -4, 30, 1.7, 1.7], [104, -3, 150, 2.4, 1.4]], false); const pp = []; for (let i = 0; i < 26; i++) pp.push([rnd(62, 84), 0, rnd(-90, 90), rnd(0, 6), rnd(.9, 1.5)]); for (const zz of [-14, 24, 30]) pp.push([rnd(36, 50), 0, zz, rnd(0, 6), 1.1]); w.scatter('palm', g, pp, false);
  { // the beach on both sides of the quay: pale sand, palms that lean over the water, boats drawn up, waves that run out
    const sh = d => 23 + 31 * (1 - Math.exp(-d / 26)) + 2.2 * Math.sin(d * .11), S = C('#e6cf9f'), S2 = C('#c9ab78'), q = C(0), BD = []; let e = 0;
    for (const [zz, s] of [[-19, -1], [31, 1]]) { const N = 40, W = 14, P = [], K = [], I = [], line = []; for (let i = 0; i <= N; i++) { const d = i / N * 150, a = sh(d); line.push([a, zz + s * d]); for (let j = 0; j <= W; j++) { const x = a - 14 + (j / W) * (70 - a + 14), u = x - a, y = -1.3 + (u < 0 ? u * .09 : u * .06 + 1.0 * clamp((u - 9) / 12, 0, 1) ** 2) + .07 * Math.sin(x * 1.3 + d * .7); P.push(x, Math.min(y, .12), zz + s * d); q.copy(S).lerp(S2, clamp(.35 + .3 * Math.sin(x * .7 + d * .33) + (u < 3 ? .35 : 0), 0, 1)); K.push(q.r, q.g, q.b); if (i < N && j < W) { const k = i * (W + 1) + j; s > 0 ? I.push(k, k + W + 1, k + 1, k + 1, k + W + 1, k + W + 2) : I.push(k, k + 1, k + W + 1, k + 1, k + W + 2, k + W + 1); } } }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.setIndex(I); G.computeVertexNormals(); const m = new THREE.Mesh(G, paint(std({ vertexColors: true, roughness: 1, side: 2 }), 'skin', { scale: .8, bump: .02 })); m.receiveShadow = true; g.add(m); surf(g, s > 0 ? line : line.slice().reverse(), { y: -1.27, out: 15, up: 6, slope: .06 });
      const hy = (x, d) => { const u = x - sh(d); return Math.min(.1, -1.3 + u * .06 + clamp((u - 9) / 12, 0, 1) ** 2); }; for (let i = 0; i < 17; i++) { const d = 2 + i * 6.5 + rnd(0, 3), x = sh(d) + rnd(7, 15); BD.push([x, hy(x, d) - .03, zz + s * d, rnd(1.4, 2.6), 'shore']); }
      const LT = []; for (let i = 0; i < 4; i++) { const d = 9 + i * 13; LT.push([sh(d) + (i % 2 ? 3.4 : -3.5), i % 2 ? -1.05 : -1.3, zz + s * d, rnd(-.35, .35) + (i % 3 ? 0 : .5), .9]); } w.scatter('longtail', g, LT, false); w.scatter('parasol', g, Array.from({ length: 5 }, (_, i) => { const d = 16 + i * 8, x = sh(d) + 6.4; return [x, hy(x, d), zz + s * d]; }), false); }
    beds(w, g, BD, 5); w.scatter('isleA', g, [[-86, -1.3, -132, .4, 1.9], [60, -1.3, -330, 2, 3], [-190, -1.3, 120, 1, 2.6]], false); w.scatter('h_islet1', g, [[-34, -1.3, -176, 1.4, 2.4], [-120, -1.3, -60, .3, 1.7]], false); }
  { const { bld, done } = w.builder(g); [[52, -9, 12, 6, 10], [54, 24, 14, 7, 12], [66, 4, 10, 9, 14], [70, -34, 16, 7, 12]].forEach(a => bld(a[0], a[1], a[2], a[3], a[4], 1)); done(); }
  z = w.zone('pier8', { group: g, off: [0, 14450], spawn: [-14, 0, 1, PI / 2], rects: [[-25, 20, -3.6, 3.6], [16.5, 44, -7, 18]], label: 'Khao Lak pier', water: 1, rate: .45, capT: 905, verb: 'Wave to the', spots: { guide8: [-6.5, 0, .7], van8: [31, 0, 5] }, aims: {}, lights: [], camOk: (x, y, zz) => !(zz < -4.4 && x < 6 && y < 5) && !(x > 45) });
  w.put('h_table', g, -6.5, 0, -1, 0, 1.05); w.put('h_log', g, -6.5, .83, -.95, 0, 1); cols(z, [[-6.5, -1, 2.3, 1.1, .84], [31, 8, 4.8, 2.1, 9], [39, 1, 3.2, 1.3, 1.06], [23, -5, 1.9, .7, .5], [8, -3, 1.3, 1.1, .9], [8, -1.9, .9, .9, .5]]); z.npc = { guide8: w.person(g, -6.5, -2.3, 0, { job: 'diver', face: 'chai', hairdo: 'messy', act: 'talk', seed: 2 }) };
  z.taste = {}; [['c_captain', -1.5, '#f6f2e8', '#1d3145'], ['c_cook', 1.3, '#f0b83a', '#25262a'], ['c_mate', 4.1, '#1f6f78', '#6d5a48']].forEach(([k, x, s, p], i) => { const q = w.person(g, x, -2.7, 0, { job: ['officer', 'chef', 'crew'][i], face: ['lung', 'lek', 'chai'][i], lift: 0, shirt: s, seed: 12 + i }); w.col(z, x, -2.7, .5, .5, 9); z.taste[k] = { p: [x, 0, -1.6], items: [], who: q };  });
  const crew = z.taste; z.play = (dt, api) => { for (const k in crew) { const q = crew[k]; if (!q.hi && api.S.eaten.includes(k)) { q.hi = 1; q.who.wai = 1.8; } else if (q.hi && !api.S.eaten.includes(k)) q.hi = 0; } return false; };
  w.put('h_van', g, 31, 0, 8, 0, 1, false); w.sign(g, 'Van to Phuket', 31, 3.1, 11.4, .6, { bg: '#1f6f78', r: PI }); for (const q of [-1.7, 1.7]) w.box(g, 31 + q, 1.5, 11.5, .1, 3, .1, wood); w.put('stall', g, 39, 0, 1, -PI / 2 * 0 + PI); w.sign(g, 'Cold drinks', 39, 3.35, -.2, .55, { bg: '#e8642a', r: PI }); w.person(g, 39.4, 2.1, PI, { job: 'cook2', seed: 14 }); w.scatter('bench', g, [[23, 0, -5, 0]]); w.scatter('h_tank', g, [[10, 0, -3.1], [10.4, 0, -3.1], [10.8, 0, -3.1], [11.2, 0, -3.1]]); cols(z, [[10.6, -3.1, 1.5, .3, .85]]); w.box(g, 8, .45, -3, 1.3, .9, 1.1, wood); w.box(g, 8, .25, -1.9, .9, .5, .9, wood); w.scatter('suitcase', g, [[27.7, 0, 6.6, .4], [27.2, 0, 7.3, 1.1]]);
  w.sign(g, 'Khao Lak Pier', 17.2, 4.1, 0, .9, { bg: '#1d3566', r: -PI / 2 }); for (const s of [-3.4, 3.4]) w.box(g, 17.3, 2.2, s, .2, 4.4, .2, wood); w.box(g, 17.3, 4.1, 0, .12, .2, 6.9, wood); w.scatter('lamp', g, [[-18, 0, 3.5], [-4, 0, 3.5], [10, 0, 3.5], [24, 0, 16]], false); w.stamps(z, [[8, .9, -3], [-23.5, 0, 2.6], [42, 0, 15], [18.6, 0, -5.6]]);

  // ---- the hotel: atrium, rooftop and starry pool, for both days ----
  yield* buildKata(w);
}
