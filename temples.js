import * as THREE from 'three';
import { riverTower } from './arunriver.js';
import { CARVED } from './arun_spots.js';
import { KINDS, paintByName } from './paint.js';
import { rnd } from './world.js';
import { join, mixOf } from './many.js';
// The temple and old-town places of days 2 and 4: models from build_temples2.py, their materials, and the dressing of each place.
import { beds, greatTree } from './nature.js';
import { LITE } from './gpu.js';
const PI = Math.PI;
Object.assign(KINDS, { t_stone: ['stone', { scale: .9 }], t_wall: ['plaster', { scale: .5 }], t_gold: ['metal', { bump: .012 }], t_tile: ['roof', { scale: .8 }], t_brick: ['roof', { scale: 1.15, bump: .02 }], t_flower: ['mosaic', { scale: 1.6 }], t_porc: ['porcelain', { scale: 1.15 }], t_porcL: ['porcelain', { scale: .62 }], t_glaz: ['glazed', { scale: 1 }], t_gilt: ['gilt', { scale: 1.2 }], t_wood: ['wood'], t_cloth: ['cloth', { scale: 1.2 }], t_leaf: ['leaf', { bump: .012 }] });
// A model of which one side comes back turned or mirrored is stored in parts, name@8 ... name@1 (symmetric() in temple_lib.py): here it becomes whole again.
const COPIES = { 8: [0, 1, 2, 3].flatMap(k => [[k, 1], [k, -1]]), 6: [0, 1, 3].flatMap(k => [[k, 1], [k, -1]]), 4: [0, 1, 2, 3].map(k => [k, 1]), 3: [0, 1, 3].map(k => [k, 1]), 2: [[0, 1], [0, -1]], 1: [[0, 1]] };
function whole(root) {
  const by = new Map(); for (const o of [...root.children]) { const [n, tag] = o.name.split('@'); if (!tag) continue; root.remove(o); if (!by.has(n)) by.set(n, new Map()); o.traverse(k => { if (!k.isMesh) return; const m = by.get(n), L = m.get(k.material) || []; L.push([k.geometry, COPIES[tag]]); m.set(k.material, L); }); }
  for (const [n, mats] of by) { const G = new THREE.Group(); G.name = n; root.add(G);
    for (const [mat, L] of mats) { let nv = 0, ni = 0; for (const [q, c] of L) { nv += q.attributes.position.count * c.length; ni += q.index.count * c.length; }
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint16Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
      for (const [q, c] of L) { const p = q.attributes.position.array, r = q.attributes.normal.array, ix = q.index.array, k = q.attributes.position.count;
        for (const [turn, m] of c) { const cs = [1, 0, -1, 0][turn], sn = [0, 1, 0, -1][turn]; // a quarter turn about the upright axis
          for (let j = 0; j < k; j++) { const x = p[j * 3] * m, z = p[j * 3 + 2], a = (v + j) * 3, b = (v + j) * 4, nx = r[j * 4] * m, nz = r[j * 4 + 2]; P[a] = x * cs + z * sn; P[a + 1] = p[j * 3 + 1]; P[a + 2] = z * cs - x * sn; N[b] = nx * cs + nz * sn; N[b + 1] = r[j * 4 + 1]; N[b + 2] = nz * cs - nx * sn; }
          C.set(q.attributes.color.array, v * 4); for (let j = 0; j < ix.length; j += 3) { I[i++] = v + ix[j]; I[i++] = v + ix[j + (m > 0 ? 1 : 2)]; I[i++] = v + ix[j + (m > 0 ? 2 : 1)]; } v += k; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); G.add(new THREE.Mesh(g, mat)); } }
}
export function kitTemples(w, root) { whole(root); // the shared file (temples0) comes first; what it brought is used again, so a place has one set of materials
  const had = new Map(), fresh = [], seen = new Set(); w.kit.traverse(o => { if (o.isMesh && o.material.name.startsWith('t_')) had.set(o.material.name, o.material); });
  root.traverse(o => { if (!o.isMesh) return; const m = o.material, q = m.name; if (had.has(q)) o.material = had.get(q); else if (!seen.has(m)) { seen.add(m); fresh.push(o); } });
  w.prepKit({ traverse: f => fresh.forEach(f) }, { t_gold: [.12, 0], t_flower: [.10, 0], t_porc: [.10, 0], t_porcL: [.10, 0], t_gilt: [.14, 0], t_wall: [.10, 0], t_glow: [2, .5] });
  for (const { material: m } of fresh) if (['t_gold', 't_flower', 't_porc', 't_porcL', 't_gilt', 't_wall', 't_glow'].includes(m.name)) m.emissive.set(m.name === 't_glow' ? '#ff9a48' : m.name === 't_gold' ? '#c98a30' : '#a8703c');
  for (const o of [...root.children]) w.kit.add(o);
}
// copies of a small thing; one or two get company far below the ground, because light versions for the distance start at three
const DARK = /^(ar_(yak|ling|kin|gar|ind|wall|tiles)|shoph|longtail2|spirit|wp_mural|wp_ceiling|bg|sprang|reed|lotus2|lotuspick|pigeon|rug|medallion|carved|pendant|balus)/; // these throw no shadow: walls, far things, flat things
const sow = (w, n, g, l, small = true) => w.scatter(n, g, l.length > 2 ? l : [...l, ...Array.from({ length: 3 - l.length }, () => [l[0][0], -400, l[0][2]])], small, !DARK.test(n));
// ---- large single pieces: one mesh with the full model, one with its light version (name + '_far', made by build_temples2.py).
// Only one of them is drawn, by the distance from the eye to the box around it; the light one throws the shadow of both.
const box = new THREE.Box3(), eye = new THREE.Vector3();
function fuse(w, n, top) { // all materials of a model in the one material of the place, so a building is one draw call
  const by = new Map(), one = new THREE.Matrix4(); w.get(n).traverse(k => { if (!k.isMesh) return; const x = mixOf(top, k.material), m = x ? x[0].material(true, k.material.side) : k.material, L = by.get(m) || []; L.push({ g: k.geometry, m: one, j: 0, vc: true, aI: [x ? x[1] : 0] }); by.set(m, L); }); return [...by].map(([m, L]) => [join(L, { aI: 1 }, true), m]);
}
export function hero(w, n, g, x, y, z, r = 0, s = 1, near = 12, cast = true) {
  let top = g; while (top.parent && top.parent !== w.scene) top = top.parent; const M = [];
  for (const [q, far] of [[n, 0], [n + '_far', 1]]) for (const [ge, mat] of fuse(w, q, top)) { const m = new THREE.Mesh(ge, mat); m.name = q; m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(s); m.receiveShadow = true; m.castShadow = !!far && cast; m.userData.live = true; ge.computeBoundingBox(); ge.computeBoundingSphere(); const all = ge.index.count;
    m.onBeforeRender = (_, __, cam) => { box.copy(ge.boundingBox).applyMatrix4(m.matrixWorld); const d = box.distanceToPoint(eye.setFromMatrixPosition(cam.matrixWorld)); ge.setDrawRange(0, d < near !== !!far ? all : 0); }; if (far) { m.onBeforeShadow = () => ge.setDrawRange(0, all); } g.add(m); M.push(m); }
  return M;
}
export function lay(w, n, g, x, y, z, r = 0, s = 1, cast = true, small = false) { const o = w.put(n, g, x, y, z, r, s, small); if (!cast) o.traverse(k => { k.castShadow = false; }); return o; }
const HZ = i => Math.abs(Math.sin(i * 91.7 + 1.3) * 7531.77) % 1;
export const some = (n, f) => Array.from({ length: n }, (_, i) => f(i, HZ(i), HZ(i + 500)));
// thin smoke of incense: a few soft points that rise and bend, one draw call for a place
export function smoke(g, at, { n = 9, h = 1.5, size = 26, a = .16 } = {}) {
  const p = [], q = []; for (const [x, y, z] of at) for (let i = 0; i < n; i++) { p.push(x, y, z); q.push(i / n, Math.random()); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('q', new THREE.Float32BufferAttribute(q, 2));
  const u = { t: { value: 0 }, h: { value: h }, s: { value: size }, a: { value: a } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 q;uniform float t,h,s;varying float k;void main(){k=fract(q.x+t*.11);vec3 p=position;p.y+=k*h;float w=k*k*.5;p.x+=sin(t*.9+q.y*6.+k*5.)*w*.5+w*.5;p.z+=cos(t*.7+q.y*9.+k*4.)*w*.4;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=s*(.35+k*1.6)*8./max(1.,-v.z);}', fragmentShader: 'uniform float a;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float f=smoothstep(1.,.1,d)*smoothstep(0.,.12,k)*(1.-k)*a;if(f<.004)discard;gl_FragColor=vec4(vec3(.80,.78,.76),f);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(geo, m); geo.computeBoundingSphere(); geo.boundingSphere.radius += h; o.onBeforeRender = () => { u.t.value = performance.now() / 1000; }; o.userData.live = true; g.add(o); return o;
}
// ---- Grand Palace: buildings, second row behind the gallery, things of every day ----
export function palace(w, g, z) {
  hero(w, 'gchedi', g, -23, 0, -14, 0, 1); for (const k of [0, 1]) { const l = []; for (let a = 0; a < 4; a++) for (let j = 0; j < 5; j++) if ((a + j) % 2 === k) { const q = (j - 2) * 2.45, r = a * PI / 2; l.push([-23 + Math.sin(r) * 6.92 + Math.cos(r) * q, 2.24, -14 + Math.cos(r) * 6.92 - Math.sin(r) * q, r, .66]); } sow(w, k ? 'ar_yakR' : 'ar_yakG', g, l, false); }  hero(w, 'mondop2', g, -1, 0, -20, 0, .95);  hero(w, 'ubosot2', g, 24, 0, -6, 0, .92);  hero(w, 'sala2', g, -31, 0, 12, PI / 2, 1);  hero(w, 'giantG', g, -5.6, 0, 11, 0, 1, 15); hero(w, 'giantW', g, 5.6, 0, 11, 0, 1, 15);
  const N = [], S = [], W_ = [], E = []; for (let i = 0; i < 7; i++) { const q = -36 + i * 12; N.push([q, 0, -36, 0, 1]); if (Math.abs(q) > 6) S.push([q, 0, 32, PI, 1]); } for (let i = 0; i < 6; i++) { const q = -30 + i * 12; W_.push([-42, 0, q, PI / 2, 1]); E.push([42, 0, q, -PI / 2, 1]); }
  sow(w, 'cloister2', g, [...N, ...S, ...W_, ...E], false);
  sow(w, 'medallion', g, [[0, 0, 19.2], [0, 0, 2.6], [-11.6, 0, 6, 0, .9]]); { const P = [[-18.6, 0, 5.4, 0, 1.1], [11.6, 0, 11.4, 2, 1.1], [-12.6, 0, 26.4, 4, 1.2], [34.6, 0, 24.6, 1, 1.1]]; sow(w, 'plumeria', g, P); solid(w, z, P, .8, .8); }
  // over the roofs: a row of glazed towers, halls, golden spires, trees
  for (let i = 0; i < 3; i++) sow(w, 'sprang' + i, g, [0, 1, 2].map(k => [54, 0, -40 + (k * 3 + i) * 10, 0, 1.12]), false);
  sow(w, 'bghall0', g, [[-18, 0, -60, 0, 1.1], [-64, 0, 24, PI / 2, 1], [-62, 0, -30, PI / 2, 1.15]], false); sow(w, 'bghall1', g, [[16, 0, -62, 0, 1.2], [74, 0, 10, -PI / 2, 1.2], [-22, 0, 58, PI, 1.1]], false); sow(w, 'gchedi_lo', g, [[-52, 0, -56, 0, .7], [44, 0, -64, 0, .8], [66, 0, -30, 0, .55]], false);
  for (let k = 0; k < 3; k++) sow(w, 'bgtree' + k, g, some(12, (i, a, b) => { const t = (i * 3 + k) / 36 * PI * 2; return [Math.cos(t) * (56 + a * 12), -1, Math.sin(t) * (50 + b * 10), a * 6, 1 + b * .7]; }), false);
  const D = (n, l, c) => { sow(w, n, g, l); if (c) l.forEach(a => w.col(z, a[0], a[2], a[3] && Math.abs(Math.sin(a[3])) > .7 ? c[1] : c[0], a[3] && Math.abs(Math.sin(a[3])) > .7 ? c[0] : c[1], c[2])); };
  D('offer', [[-11.6, 0, -14, PI / 2], [17.2, 0, 19.4, 0], [-1, 0, -7.2, 0]], [1.9, 1, .8]); D('incense', [[-11.4, 0, -10.8], [24, 0, 20.6], [-4.4, 0, -7.4]], [1.4, 1.4, 1.3]); smoke(g, [[-11.4, 1.5, -10.8], [24, 1.5, 20.6], [-4.4, 1.5, -7.4], [-11.6, 1.2, -14], [17.2, 1.2, 19.4]]);
  D('donate', [[15.4, 0, 19.3], [-11.6, 0, -16.4, PI / 2], [30.6, 0, 15.6]], [.8, .8, 1]); D('shoes', [[20.2, 0, 17.6, .1], [28.0, 0, 17.4, -.1], [-22.2, 0, 15.2, PI / 2]]); D('broom', [[33.4, 0, 19.4, -.4], [-34.4, 0, 4.8, 2], [12.6, 0, -20.4, 0]]);
  D('lotusjar', [[-4.0, 0, 20.6], [4.0, 0, 14.4], [-4.0, 0, 5.6], [18.6, 0, 16.9], [29.4, 0, 16.9], [-13.0, 0, -7.6], [-13.0, 0, -20.4], [-36.6, 0, 18.4]], [1.2, 1.2, .8]);
  for (let k = 0; k < 3; k++) sow(w, 'pots' + k, g, [[-34 + k * 23, .4, -32.6, k], [38.6, .4, -20 + k * 14, -PI / 2], [-38.6, .4, -22 + k * 17, PI / 2], [-28 + k * 11, .4, 28.8, PI]]);
  sow(w, 'parasol2', g, [[13.4, 0, 22.4, .2], [16.8, 0, 23.8, 1], [-17.4, 0, 18.4, 2]]); sow(w, 'cat_sit', g, [[-26.2, 1.29, 9.4, 2.2]]); sow(w, 'cat_lie', g, [[21.3, 0, 19.0, .4], [-3.4, .28, 11, 1]]); sow(w, 'cat_grey', g, [[31.4, 1.0, 13.2, -.6]]);
  sow(w, 'pigeon', g, some(16, (i, a, b) => [(i < 9 ? -9 : 13) + a * 4, 0, (i < 9 ? 15 : -3) + b * 3.4, a * 6.28, 1 + b * .2]));
}
const HALF = PI / 2, solid = (w, z, l, a, c, t = 9) => l.forEach(q => { const r = Math.abs(Math.sin(q[3] || 0)) > .7; w.col(z, q[0], q[2], r ? c : a, r ? a : c, (q[1] || 0) + t); });
const trees = (w, g, l) => { if (w.kit.getObjectByName('raintree')) { w.scatter('raintree', g, l.filter((_, i) => i % 5 !== 2).map(a => [a[0], a[1], a[2], a[3], a[4] * .92]), { one: 1, big: 1 }, false); w.scatter('palm', g, l.filter((_, i) => i % 5 === 2).map(a => [a[0], a[1], a[2], a[3], a[4] * 1.1]), { one: 1, big: 1 }, false); return; } for (let k = 0; k < 3; k++) sow(w, 'bgtree' + k, g, l.filter((_, i) => i % 3 === k), false); };
// ---- Wat Pho ----
export function watpho(w, g, z) {
  hero(w, 'reclining2', g, -1, 0, -1.4, 0, 1, 99); w.col(z, 1, -1.6, 48.8, 7.6);
  const cl = [-27, -13.5, 0, 13.5, 27].map(x => [x, 0, 5.4]); sow(w, 'wp_column', g, cl, false); solid(w, z, cl, 1.84, 1.84);
  const M = []; for (let i = 0; i < 6; i++) { M.push([-30 + i * 12, 0, -11.95, 0, 1], [-30 + i * 12, 0, 12.97, PI, 1]); } sow(w, 'wp_mural', g, M, false); sow(w, 'wp_mural', g, [[-33.7, 0, 6.6, HALF], [-33.7, 0, -5.4, HALF], [33.7, 0, -5.4, -HALF]], false); sow(w, 'wp_ceiling', g, [-30, -18, -6, 6, 18, 30].map(x => [x, 17.72, .5]), false);
  const O = [[-20.2, 0, 3.4], [-6.8, 0, 3.4], [6.8, 0, 3.4], [20.2, 0, 3.4]]; sow(w, 'offer', g, O); solid(w, z, O, 1.9, 1, .8); { const T = [[-32.6, 0, -4.6, 3], [32.6, 0, 11.7, 2], [32.4, 0, -4.4, 5], [-13.5, 0, 12.1, 4], [13.5, 0, 12.1, .5]]; w.scatter('topiary', g, T); solid(w, z, T, 1.1, 1.1, 2.2); } const I = [[-31.6, 0, 1.2], [28.6, 0, 2.6]]; sow(w, 'incense', g, I); solid(w, z, I, 1.4, 1.4, 1.3); smoke(g, [...O.map(a => [a[0], 1.2, a[2]]), ...I.map(a => [a[0], 1.4, a[2]])]);
  const D = [[-23.4, 0, 3.6], [23.4, 0, 3.6], [-28.2, 0, -10.6]]; sow(w, 'donate', g, D); solid(w, z, D, .8, .7, 1); const J = [[-32.4, 0, 4], [-3.4, 0, 3.6], [3.4, 0, 3.6], [31.8, 0, 6.2]]; sow(w, 'lotusjar', g, J); solid(w, z, J, 1.3, 1.3, .8);
  sow(w, 'shoes', g, [[-32.4, 0, 8.4, HALF]]); sow(w, 'cat_lie', g, [[29.8, 0, 11.4, 2.4], [-24.8, .18, 6.7, 1]]); sow(w, 'broom', g, [[32.9, 0, 5, -1]]); sow(w, 'pots1', g, [[32.4, 0, 12, -2.4], [-32.4, 0, 12, 2.4]]); sow(w, 'rug0', g, [-20.2, -6.8, 6.8, 20.2].map(x => [x, 0, 5.6, 0, 1.05]));
}
// ---- Tha Tien: old shop fronts, the ferry pier, the other bank ----
export function thatien(w, g, z) {
  riverTower(w, g, 0, .3, -200);
  trees(w, g, some(36, (i, a, b) => { const x = -200 + i * 11.4 + a * 5; return [x, -.4, Math.abs(x) < 92 ? -240 - b * 14 : -154 - b * 24, a * 6, .9 + b * .7]; }));
  for (let k = 0; k < 4; k++) { const l = []; for (let i = k; i < 25; i += 4) l.push([-92 + i * 5.12, 0, 21.2, PI, 1]); sow(w, 'shoph' + ((k * 3) % 4), g, l, false); }
  lay(w, 'pierhall', g, -20, 0, 1.2); solid(w, z, [-6, -2, 2, 6].flatMap(x => [[-20 + x, 0, -1.8], [-20 + x, 0, 4.2]]), .4, .4); solid(w, z, [[-15.4, 0, -.4]], 2.4, 2); solid(w, z, [[-22.8, 0, .3], [-22.8, 0, 2.1]], 4.6, .7, .5);
  sow(w, 'longtail2', g, [[-20, -1.22, -8.6, 0], [-41, -1.22, -7.4, .05], [1, -1.22, -8, PI], [-62, -1.22, -16, .1]], false); const S = [[-54.6, 0, 15.6, PI]]; sow(w, 'spirit', g, S); solid(w, z, S, 1.2, 1.2);
  sow(w, 'parasol2', g, [[-9.4, 0, 12.8, 1], [-1.4, 0, 14.6, .4]]); sow(w, 'pots0', g, [[-43.4, 0, 18.4, PI], [-22.6, 0, 18.4, PI], [-2.4, 0, 18.3, PI]]); sow(w, 'pots1', g, [[-33, 0, 18.2, PI], [-12.4, 0, 18.4, PI], [-26.9, 0, 4.6, 1]]); sow(w, 'pots2', g, [[-49, 0, 18.3, PI], [-17.4, 0, 18.4, PI], [-13.2, 0, 4.7, 2]]);
  sow(w, 'bunting', g, [-48, -36, -24, -8].flatMap(x => [[x, 6.2, 16.4, HALF * .94, .9]]).concat([[-20, 3.3, 4.45, 0, .8]])); sow(w, 'cat_sit', g, [[-20.9, .5, 2.1, 2.6]]); sow(w, 'cat_grey', g, [[-38.2, 0, 16.4, 2]]); sow(w, 'cat_lie', g, [[-23.8, .5, .3, .5]]); sow(w, 'broom', g, [[-13.9, 0, 1.3, -HALF]]); sow(w, 'pigeon', g, some(12, (i, a, b) => [-31 + a * 5, 0, 1 + b * 3, a * 6.28]));
}
// ---- the terrace on the river ----
export function terrace(w, g, z, tb) {
  sow(w, 'tableset', g, tb.map(a => [a[0], 1.378, a[1], 0, 1.05])); sow(w, 'pendant', g, [14.6, 19.3, 24, 28.7, 33.4].flatMap(x => [[x, 6.5, 5.2, 0, 1.15], [x + 1.2, 6.5, 9.2, 0, 1]])); sow(w, 'carvedpanel', g, [13.6, 17.8, 30.2, 34.4].map(x => [x, .75, 11.42, PI, 1.1])); sow(w, 'curtain', g, [[11.9, 3, 10.9, 0], [35.2, 3, 10.9, 0]].map(a => [a[0], .62, a[2], 0, 1.05])); const P = [[20.4, .6, 10.6], [27.6, .6, 10.6]]; sow(w, 'lotusjar', g, P); solid(w, z, P, 1.3, 1.3, .8); sow(w, 'pots0', g, [[12.7, .6, 1.8, HALF, .9], [35.3, .6, 6.6, -HALF, .9]]); sow(w, 'pots1', g, [[34.8, .6, 10.4, -2.5, .9]]); sow(w, 'cat_sit', g, [[22.4, .6, 9.9, 2.6]]); sow(w, 'rug0', g, [[16.6, .62, 3.4, HALF], [33, .62, 7.6, 0]]); trees(w, g, [[40, 0, 14, 0, .7], [43, 0, 9, 2, .6], [46, 0, 16, 1, .9]]);
}
// ---- Thonburi canals ----
export function canals(w, g, z, canalZ, L, H, bridges) {
  const yaw = x => -Math.atan2(canalZ(x + 1) - canalZ(x - 1), 2), T = [[46, 1], [196, -1], [300, 1], [408, -1]], free = q => !T.some(t => Math.abs(t[0] - q[0]) < 11 && Math.sign(q[2] - canalZ(q[0])) === t[1]); // a landing takes the place of a house
  for (let k = 0; k < 4; k++) sow(w, 'canalh' + k, g, H.filter(free).filter((_, i) => i % 4 === k), false);
  sow(w, 'templanding', g, T.map(([x, s]) => [x, 0, canalZ(x) + s * 13.4, (s > 0 ? PI : 0) + yaw(x), 1]), false); sow(w, 'bghall0', g, T.slice(0, 2).map(([x, s]) => [x + 12, .6, canalZ(x) + s * 36, (s > 0 ? PI : 0) + .2, 1]), false); sow(w, 'bghall1', g, T.slice(2).map(([x, s]) => [x + 10, .6, canalZ(x) + s * 36, (s > 0 ? PI : 0) - .2, 1]), false);
  sow(w, 'spirit', g, some(9, (i, a) => { const x = 22 + i * 46, s = i % 2 ? 1 : -1; return [x, .8, canalZ(x) + s * 11.6, s > 0 ? PI : 0, 1.1]; }).filter(free)); trees(w, g, some(66, (i, a, b) => { const x = -34 + i * 8, s = i % 2 ? 1 : -1; return [x, .4, canalZ(x) + s * (22 + b * 20), a * 6, .9 + a * .8]; })); riverTower(w, g, L + 95, 0, canalZ(L) - 14, 0, .96, false);
  sow(w, 'reed', g, some(96, (i, a, b) => { const x = -24 + i * 4.8 + a * 2, s = i % 2 ? 1 : -1; return [x, .55, canalZ(x) + s * (10.6 + b * 1.6), a * 6, .9 + b * .6]; }));
  sow(w, 'pots0', g, some(12, (i, a) => { const x = 8 + i * 35, s = i % 2 ? 1 : -1; return [x, .75, canalZ(x) + s * 10.9, a * 6, 1.1]; })); sow(w, 'bunting', g, bridges.map(x => [x, 5.4, canalZ(x), HALF + yaw(x), 1.5]));
}
// ---- Wat Arun: gate of two giants, a garden walk, a terrace one can climb and walk round, the great tower ----
export const TOWER = -79.5, TERR = 1.2; // middle of the tower, height of its terrace
export function arun(w, g, z) {
  const Z = TOWER, Y = TERR, F = Z + 30; // F: front edge of the terrace
  hero(w, 'ar_main', g, 0, 0, Z, 0, 1, 13, false);
  for (const n in CARVED) sow(w, n, g, CARVED[n].map(([x, y, q, r, s]) => [x, y, Z + q, r, s]));
  sow(w, 'ar_corner', g, [[-24, Y, Z + 24], [24, Y, Z + 24], [-24, Y, Z - 24], [24, Y, Z - 24]], false); sow(w, 'ar_mondop', g, [[-25.2, Y, Z, HALF], [25.2, Y, Z, -HALF]], false);
  // the terrace: carved wall, floor, white railing, broad low steps
  const stone = w.std({ color: '#d9ccb2', roughness: .7 }), W = [], R = [], side = Array.from({ length: 9 }, (_, i) => 5 + i * 3);
  for (const s of [-1, 1]) for (const q of side) { W.push([s * q, 0, F, 0]); R.push([s * q, Y, F - .3, s > 0 ? 0 : PI]); } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) R.push([s * 30.1, Y, F - 1.9 - i * 3, HALF]); sow(w, 'ar_wall', g, W); sow(w, 'ar_rail', g, R);
  w.box(g, 0, Y / 2, Z - .4, 61, Y - .02, 60, stone, false); w.floor(g, 0, Z, 61, 60.6, w.texs.pave, 3.2, Y, { color: '#e4d8c0', roughness: .55 }); w.col(z, 0, F - 31, 61, 62, Y);
  for (let i = 0; i < 9; i++) { const h = Y * (i + 1) / 9, d = .34; w.box(g, 0, h / 2, F + (8 - i) * d + d / 2 - .02, 6.6, h, d + .04, stone, false); if (i < 8) w.col(z, 0, F + (8 - i) * d / 2, 6.6, (8 - i) * d + d, h); }
  for (const s of [-1, 1]) { w.col(z, s * 3.62, F + 1.55, .62, 3.1, 9); w.col(z, s * 17, F - .3, 27, .5, 9); w.col(z, s * 30.1, F - 14, .6, 28, 9); }
  const T = []; for (let i = -4; i <= 4; i++) { T.push([i * 6, Y + .004, F - 3.6]); if (i && Math.abs(i) < 4) T.push([i * 6, Y + .004, F - 9.6]); } for (const s of [-1, 1]) for (let i = 1; i < 4; i++) T.push([s * 24, Y + .004, F - 9.6 - i * 6]); sow(w, 'ar_tiles', g, T); sow(w, 'medallion', g, [[0, Y + .01, F - 5], [0, 0, 7], [0, 0, -14], [0, 0, -34]]);
  // solid parts: the tower in its stepped outline, stairs, corner towers, pavilions
  for (const [e, r] of [[.54, 1], [.66, .93], [.76, .85], [.85, .76], [.93, .66], [1, .54]]) w.col(z, 0, Z, 2 * (e * 17 + .75), 2 * (r * 17 + .75), 99); w.col(z, 0, Z, 6.2, 43.2, 99); w.col(z, 0, Z, 43.2, 6.2, 99); for (const s of [-1, 1]) { w.col(z, s * 24, Z + 24, 7.8, 7.8, 99); w.col(z, s * 25.2, Z, 8.4, 8.4, 99); }
  const S0 = [[-4.6, Y, F - 1.7], [4.6, Y, F - 1.7], [-3.9, Y, Z + 22.4, .25], [3.9, Y, Z + 22.4, -.25]], S1 = [[-12.2, Y, F - 1.7], [12.2, Y, F - 1.7], [-18.4, Y, F - 1.7], [18.4, Y, F - 1.7]], LI = [[-3.62, 1.24, F + 2.55], [3.62, 1.24, F + 2.55]]; sow(w, 'ar_stone0', g, S0); sow(w, 'ar_stone1', g, S1); solid(w, z, [...S0, ...S1], 1, 1, 9); sow(w, 'ar_lion', g, LI); sow(w, 'ar_cheek', g, [[-3.62, 0, F + 1.55], [3.62, 0, F + 1.55]]);
  const BL = [[-8.4, Y, F - 1.6], [8.4, Y, F - 1.6]]; sow(w, 'ar_bell', g, BL); solid(w, z, BL, 2.2, .8, 9);
  const O = [[-6.6, Y, Z + 19.2], [6.6, Y, Z + 19.2], [-24, 0, .2], [24, 0, .2]]; sow(w, 'offer', g, O); solid(w, z, O, 1.9, 1, .8); const I = [[0, Y, F - 8], [-20.6, 0, .4], [20.6, 0, .4]]; sow(w, 'incense', g, I); solid(w, z, I, 1.4, 1.4, 1.3); smoke(g, [...I.map(a => [a[0], a[1] + 1.4, a[2]]), ...O.map(a => [a[0], a[1] + 1.2, a[2]])]);
  // the garden walk
  for (const q of [-24, 24]) hero(w, 'sala2', g, q, 0, 8, 0, 1); hero(w, 'giantG', g, 7, 0, -3.4, 0, .95); hero(w, 'giantW', g, -7, 0, -3.4, 0, .95);
  { const way = { color: '#cdb891', roughness: .5 }, kerb = w.std({ color: '#8a4436', roughness: .7 }); w.floor(g, 0, -14.3, 7, 64.6, w.texs.pave, 2.6, .012, way); for (const q of [-1, 1]) w.box(g, q * 3.6, .03, -14.3, .2, .06, 64.6, kerb, false); }
  const B = []; for (let i = 0; i < 10; i++) for (const s of [-1, 1]) B.push([s * 13, 0, -8 - i * 4, HALF, 1]); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) B.push([s * (15 + i * 4), 0, -6.4, 0, 1]); sow(w, 'balus', g, B);
  sow(w, 'plumeria', g, [[-9.6, 0, -13, 0, 1.15], [9.6, 0, -15, 2, 1.2], [-9.8, 0, -29, 4, 1.25], [9.6, 0, -31, 1, 1.1], [-17, 0, -20, 3, 1.3], [17.4, 0, -22, 5, 1.3], [-33.6, 0, 16.6, 1, 1.2], [33.8, 0, 13, 3, 1.25]]); solid(w, z, [[-9.6, 0, -13], [9.6, 0, -15], [-9.8, 0, -29], [9.6, 0, -31], [-33.6, 0, 16.6], [33.8, 0, 13]], .8, .8);
  beds(w, g, some(16, (i, a, b) => [(i % 2 ? 1 : -1) * (8.4 + a * 2.6), 0, -9 - (i >> 1) * 4.6 - b * 2, 1.1 + a * .6, 'garden']), 31); const SL = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) SL.push([s * 4.7, 0, -11 - i * 8.6]); for (const s of [-1, 1]) SL.push([s * 15.2, Y, F - 1.6], [s * 21.8, Y, F - 14.5]); sow(w, 'stonelamp', g, SL); solid(w, z, SL, .8, .8, 2.2);
  const J = [[-4.8, 0, 2.2], [4.8, 0, 2.2], [-14.6, 0, .6], [14.6, 0, .6], [-30, 0, 16.4], [30.4, 0, 16.6], [-4.8, 0, -19.4], [4.8, 0, -19.4], [-4.9, 0, -44.6], [4.9, 0, -44.6], [-13.4, Y, Z + 19], [13.4, Y, Z + 19]]; sow(w, 'lotusjar', g, J); solid(w, z, J, 1.3, 1.3, .8);
  [[-34, -3], [-18, -3], [18, -3], [34, -3]].forEach(([x, q], i) => { lay(w, 'tchedi' + i, g, x, 0, q, 0, .95); w.col(z, x, q, 4.6, 4.6); });
  sow(w, 'bghall0', g, [[-52, 0, -30, HALF, 1.1], [52, 0, -30, -HALF, 1.1], [-50, 0, 44, PI, .9]], false); sow(w, 'sprang1', g, [[-40, 0, -20, 0, .8], [40, 0, -20, 0, .8]], false);
  // the river side: landing stage, a quay, the old town over the water
  lay(w, 'pierhall', g, 14, 0, 24.6, PI, 1); const wt = new THREE.Mesh(new THREE.PlaneGeometry(420, 70).rotateX(-HALF), w.waterLo.material); wt.position.set(0, .03, 64); wt.userData.live = true; g.add(wt); for (let k = 0; k < 4; k++) sow(w, 'shoph' + k, g, some(11, i => [-100 + (i * 4 + k) * 5.12, 0, 98, PI, 1.15]), false);
  trees(w, g, [...some(30, (i, a, b) => [(i % 2 ? 1 : -1) * (42 + b * 14), 0, -66 + i * 2.9, a * 6, .9 + a * .6]), ...some(8, (i, a, b) => [(i < 4 ? -46 : 30) + (i % 4) * 5, 0, 24 + b * 3, a * 6, .6 + a * .25])]); sow(w, 'bgtree0', g, some(24, (i, a, b) => [-120 + i * 10, 0, 108 + b * 8, a * 6, 1.2 + a]), false);
  sow(w, 'parasol2', g, [[10.6, 0, 16.6, 1], [-16.4, 0, 15.8, .4]]); const D = [[9.4, Y, Z + 19.2], [-9.4, Y, Z + 19.2]]; sow(w, 'donate', g, D); solid(w, z, D, .8, .7, 1); sow(w, 'shoes', g, [[-28.6, 0, 16.0, 0], [19.8, 0, 16, .1]]); sow(w, 'pots1', g, [[-8.4, 0, 16.6, PI], [20.6, 0, 17, PI]]); sow(w, 'cat_sit', g, [[-20.6, 1.29, 5.2, .6]]); sow(w, 'cat_grey', g, [[12.4, 0, 16.4, 2.6]]); sow(w, 'cat_lie', g, [[26.6, 1.29, 10.4, 1]]); sow(w, 'pigeon', g, some(18, (i, a, b) => [-9 + a * 6, 0, 5 + b * 5, a * 6.28])); sow(w, 'broom', g, [[30.6, 0, 1, 2]]);
}
// ---- massage room ----
export function massage(w, g, z) {
  sow(w, 'carvedpanel', g, [[-5.82, .5, 2.6, HALF], [-5.82, .5, -1.6, HALF], [5.82, .5, 2.6, -HALF], [5.82, .5, -1.6, -HALF]]); sow(w, 'curtain', g, [[-2.5, .3, -4.7, 0, 1.1], [1.4, .3, -4.7, 0, 1.1]]); sow(w, 'pendant', g, [[-3, 3.8, 0, 0, .9], [0, 3.8, 2.2, 0, .9], [3, 3.8, 0, 0, .9]]); const S = [[-.0, 0, -4.4, 0]]; sow(w, 'oilshelf', g, S); solid(w, z, S, 2, .6, 1); const F = [[-2.4, 0, 1.8], [-1.5, 0, 2.2], [3.4, 0, 1.6]]; sow(w, 'footbath', g, F); sow(w, 'rug0', g, [[0, 0, 1.6, 0, 1.1]]); sow(w, 'lotusjar', g, [[5.0, 0, .2, 0, .8]]); solid(w, z, [[5, 0, .2]], 1, 1, .7); sow(w, 'shoes', g, [[-1.9, 0, 4.55, PI, .9]]); sow(w, 'pots0', g, [[-5.1, 0, -4.2, .8, .8]]); sow(w, 'pots2', g, [[2.6, 0, 4.3, PI, .8]]); sow(w, 'cat_lie', g, [[4.0, 0, 3.9, 2.6]]); smoke(g, [[.62, 1.05, -4.4]], { h: .9, a: .12 });
}
// ==== day 4 ====
export function market(w, g, z, S) { // S: places of the shops [x, y, z, r]
  for (let k = 0; k < 3; k++) sow(w, 'mstall' + k, g, S.filter((_, i) => i % 3 === k).map(a => [a[0], 0, a[2], a[3], 1]), false);
  sow(w, 'mgate', g, [[-34.6, 0, 0, HALF], [15.5, 0, 8.6, 0, 1.02]], false); trees(w, g, some(54, (i, a, b) => { const x = -84 + i * 3.4, s = i % 2 ? 1 : -1; return [x, .4, s * (20 + b * 22), a * 6, .7 + a * .7]; }).filter(q => !(q[0] > -41 && q[0] < -17 && q[2] < 0 && q[2] > -50) && !(q[0] > 3 && q[0] < 28 && q[2] > 0)));
  sow(w, 'canalh0', g, [[-74, .3, -22, 0], [40, .3, 23, PI]], false); sow(w, 'canalh2', g, [[64, .3, -22, 0], [-20, .3, 24, PI]], false); sow(w, 'spirit', g, [[-57.4, .5, 6.2, PI]]);
  lay(w, 'pierback', g, -47, .9, 15.02, PI); sow(w, 'reed', g, some(40, (i, a, b) => { const x = -36 + i * 2.9 + a; return Math.abs(x + 29) < 7 || Math.abs(x - 15.5) < 7 ? [x, -9, 0] : [x, .45, (i % 2 ? 1 : -1) * (7.6 + b * .5), a * 6, .7 + b * .4]; }).filter(q => q[1] > 0)); sow(w, 'bunting', g, [[-46, 4.1, 6.9, 0, .95], [-51.5, 4.1, 6.9, 0, .8], [2, 5.2, 0, HALF, 1.1], [30, 5, 0, HALF, 1.2]]); sow(w, 'parasol2', g, [[-52, .9, 13.4, 1], [-42, .9, 13.6, 0]]); sow(w, 'pots0', g, [[-55, .9, 9, HALF], [-39.2, .9, 12.4, -HALF]]); sow(w, 'pots1', g, [[-45.4, .9, 14.4, PI]]); sow(w, 'pots2', g, [[-39, .9, 8.6, -HALF]]); sow(w, 'cat_sit', g, [[-50.2, .9, 8, 2.8]]); sow(w, 'cat_lie', g, [[-42.8, .9, 13.4, 2]]); sow(w, 'broom', g, [[-43.6, .9, 14.8, PI]]);
}
export function ayutthaya(w, g, z) {
  hero(w, 'rprang2', g, 0, 0, 30, PI, 1, 1e4); hero(w, 'seated2', g, 0, 0, 13.5, PI, 1.15); hero(w, 'treehead', g, -27, 0, 6, PI, 1.25, 15); greatTree(w, g, 'figtree', -27, 0, 6, PI, 1.25, LITE ? 24 : 40);
  sow(w, 'rchedi2', g, [[20, 0, 9, PI, 1], [-46, 0, 34, PI, .8], [38, 0, 44, PI, 1.1]], false); sow(w, 'rchedi3', g, [[32, 0, 11, PI, 1.08], [-26, 0, 46, PI, 1.1], [62, 0, 30, 2.6, 1]], false); sow(w, 'rchedi4', g, [[44, 0, 9, PI, .95], [-60, 0, 12, 2, 1], [-14, 0, 52, PI, .9]], false);
  const C = [[], [], []]; for (let i = 0; i < 7; i++) for (const s of [-7.4, 7.4]) { const q = -17 + i * 4.8, k = [0, 1, 0, 2, 1, 0, 0, 2, 0, 1, 0, 2, 0, 1][i * 2 + (s > 0 ? 1 : 0)]; C[k].push([s, 0, q, i * 1.3, .92 + HZ(i + s) * .2]); w.col(z, s, q, 1.4, 1.4, 99); } C.forEach((l, k) => sow(w, 'rcol' + (k + 2), g, l, false));
  const W = [[], [], []]; let n = 0; const add = q => W[[0, 2, 1, 0, 1, 2][n++ % 6]].push(q); for (let x = -40; x <= 46; x += 8.4) { if (Math.abs(x) > 10) add([x, 0, 21.4, 0, 1]); if (Math.abs(x) > 5) add([x, 0, -39.4, PI, 1]); } for (let q = -34; q < 20; q += 8.4) { add([-44.4, 0, q, HALF, 1]); add([47.4, 0, q, HALF, 1.1]); } W.forEach((l, k) => sow(w, 'rwall' + (k + 2), g, l, false));
  lay(w, 'rgate', g, 0, 0, -39.6, 0, 1); const T = some(9, i => i < 5 ? [-41.4, 0, -14 + i * 4, HALF, .95] : [14.6 + (i - 5) * 4.4, 0, 18.4, PI, .95]).filter(a => !(a[0] > 0 && a[0] < 14)); sow(w, 'torso', g, T); solid(w, z, T, 2.2, 2, 2);
  trees(w, g, some(30, (i, a, b) => { const t = i / 30 * PI * 2; return [2 + Math.cos(t) * (58 + a * 16), -.6, Math.sin(t) * (54 + b * 16), a * 6, 1 + b * .8]; })); sow(w, 'cat_lie', g, [[-9.4, 0, 15.4, 2]]); sow(w, 'pots1', g, [[4.4, 0, -36, 0]]);
}
export function breakfast(w, g, z, tb) {
  sow(w, 'pendant', g, [[-.6, 4.2, 2.6, 0, 1.1], [-4.4, 4.2, 4.1, 0, 1.1], [2.8, 4.2, 3, 0, 1.1], [3, 4.2, -2.6, 0, 1.1]]); sow(w, 'rug1', g, [[3.4, 0, 1.6, HALF]]); sow(w, 'rug0', g, [[-2.4, 0, -1.6, 0]]); sow(w, 'curtain', g, [-6, -3, 0, 3, 6].map(x => [x, .92, -4.92, 0, .98])); sow(w, 'tableset', g, tb.map(a => [a[0], .785, a[1], 0, .92])); sow(w, 'carvedpanel', g, [[-7.28, .9, 3.4, HALF, .8], [-7.28, .9, -3.2, HALF, .8]]); sow(w, 'pots0', g, [[-6.6, 0, 1.6, HALF, .9]]); sow(w, 'pots1', g, [[3.2, 0, 4.4, PI, .9]]); sow(w, 'lotusjar', g, [[6.4, 0, -.6, 0, .8]]); solid(w, z, [[6.4, 0, -.6]], 1.1, 1.1, .7);
}
export function garden(w, g, z, tb) {
  sow(w, 'trellis', g, [-9, -5.6, 1.4, 5.2, 9].map(x => [x, 0, 8.16, PI]).concat([[-10.76, 0, 5.4, HALF], [-10.76, 0, .6, HALF], [10.76, 0, -3, -HALF], [10.76, 0, 6.2, -HALF]])); sow(w, 'kitchen', g, [[-5.6, 0, -7.93, 0, .85], [2.8, 0, -7.93, 0, .85]]); sow(w, 'tableset', g, tb.map(a => [a[0] + .1, .785, a[1], 0, .8])); sow(w, 'pendant', g, [-8, -5, -2, 1, 4].map(x => [x, 3.5, -5.9, 0, 1])); sow(w, 'lotusjar', g, [[9.6, 0, 4.6], [-9.7, 0, 6.6]]); solid(w, z, [[9.6, 0, 4.6]], 1.3, 1.3, .8); sow(w, 'pots0', g, [[-9.9, 0, -5.4, 1], [.8, 0, 7.4, PI]]); sow(w, 'pots1', g, [[6.4, 0, 7.4, PI], [9.8, 0, -1.6, -HALF]]); sow(w, 'parasol2', g, [[-9, 0, 2.2, 1]]); sow(w, 'cat_grey', g, [[4.6, 0, 6.6, 2.8]]); trees(w, g, some(16, (i, a, b) => { const t = i / 16 * PI * 2; return [Math.cos(t) * (17 + a * 5), 0, Math.sin(t) * (14 + b * 5), a * 6, .6 + b * .4]; }));
}
