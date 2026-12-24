import * as THREE from 'three';
import { AIR, LAMP } from './look.js';
import { haloU } from './many.js';
// The colours and the air of every place. A mood is laid over the hour of the day (world.setTime): colours are mixed in, strengths are factors.
// far / near: haze far away (light) and close by; k how much of it; d how fast it closes in (per metre); s where it starts; max the most haze
// top: colour of the high sky; sun, sky, gnd: colours of the sunlight, the light from above and the light thrown back by the ground, each with a strength
// glow: how much the haze lights up towards the sun; moss, wet: 0..1; cover: clouds; shafts: [how many, height, width]; dust, float: colour and amount of what floats in the light
// mist: thicker haze near the ground; water: its deep colour; disk: 0 a small hard sun, 1 a large soft one; low: where the sun (at night the moon) stands instead of its usual place, chosen for the picture
const DAY = { far: '#c3e0ee', near: '#92bccc', k: .75, d: .0046, s: 12, max: .50, mist: .4, top: '#2f7ad0', kt: .45, water: '#1f4a46', disk: .12, float: .4, sun: ['#ffe9c4', 1.36], sky: ['#aecbf4', 1.05], env: .85, exp: 1.08, gnd: ['#b79a70', 1.2], glow: .35, moss: .5, wet: 0, cover: .62, dust: '#ffe6b0' };
const EVE = { ...DAY, far: '#ffae6c', near: '#c07f86', k: .8, d: .0052, max: .52, mist: .9, top: '#465a9e', kt: .6, water: '#3a3440', disk: 1, float: .8, sun: ['#ffb870', 1.15], sky: ['#a8b2ea', 1.4], env: .7, exp: 1.1, gnd: ['#b9764c', 1.25], glow: 1, dust: '#ffc070' };
const NIGHT = { ...DAY, far: '#2f3a6a', near: '#182040', k: .9, d: .009, s: 7, max: .5, mist: 1.2, top: '#0a1534', kt: .85, water: '#0b1424', disk: 0, moon: 1, float: .5, sun: ['#93a9e6', 1.15], sky: ['#8c9fcc', 1.25], gnd: ['#7a4c34', 1.5], glow: .12, cover: .8, dust: '#ffbe6a' };
const ROOM = { ...DAY, far: '#f0dcb4', near: '#c6a884', k: .8, d: .011, s: 7, max: .28, mist: .2, float: .55, sun: ['#ffe9c4', 1.12], sky: ['#f0dfc6', .9], gnd: ['#b98452', 1.3], glow: .25, moss: .1 };
const M = (b, o) => ({ ...b, ...o });
export const MOODS = {
  // first evening: cool steel and lilac, amber lamps
  hsr: M(ROOM, { far: '#dcb7b4', near: '#8f7f9a', d: .012, max: .5, sun: ['#ffc9a0', 1.2], sky: ['#c9c2e0', 1.1], gnd: ['#7d6a86', 1.3], shafts: [5, 5.4, 2.2], glow: .5 }),
  lounge: M(ROOM, { far: '#f7e2bc', near: '#a9b9ae', sun: ['#ffe2b0', 1.2], gnd: ['#a87a4a', 1.4], shafts: [5, 5, 2.4] }),
  hotel: M(EVE, { far: '#f3cba0', near: '#a7a0b8', d: .0075, gnd: ['#a08468', 1.3] }),
  icon: M(EVE, { exp: 1.2, far: '#ffc27e', near: '#a58ab4', d: .0040, max: .42, k: .85, top: '#4f74c0', sun: ['#ffbe78', 1.55], sky: ['#a4b4f0', 1.5], gnd: ['#b08468', 1.2], glow: 1, low: [-.62, .24, -.74] }),
  pier: M(NIGHT, { low: [.80, .27, -.54], mist: 2, far: '#34406e', near: '#18224a', gnd: ['#8a5638', 1.8], wet: .3 }), boat: M(NIGHT, { low: [.92, .26, -.30], mist: 2.5, far: '#2c3a6c', near: '#141e42', gnd: ['#8d5a36', 1.7] }),
  sky: M(EVE, { d: 0 }),
  // temples: gold and lapis; cool marble; white river quarter
  palace: M(DAY, { low: [.80, .50, .34], sky: ['#a4baf6', 1.1], env: .68, cover: .5, far: '#f6dfae', near: '#8fb0cc', d: .0052, sun: ['#ffe2ac', 1.22], gnd: ['#c9a261', 1.4], glow: .55, moss: .35 }),
  watpho: M(ROOM, { float: 1, far: '#ffcf8c', near: '#a4553c', d: .010, s: 9, max: .3, sun: ['#ffdca0', 1.3], sky: ['#f2cfa8', 1], gnd: ['#b8783a', 1.6], shafts: [7, 8, 1.7], glow: .5, dust: '#ffd27a' }),
  tien: M(DAY, { far: '#f0ead0', near: '#b0c4c0', d: .0045, sun: ['#ffeabc', 1.2], gnd: ['#c2a478', 1.35] }),
  canal: M(DAY, { low: [.90, .25, -.36], mist: 3, disk: .7, water: '#24503a', float: 1, k: .95, far: '#ffdf8e', near: '#5fa08a', d: .0080, max: .56, top: '#4a8fb4', s: 6, sun: ['#ffdf98', 1.3], sky: ['#b4dcd4', 1], gnd: ['#8a9a58', 1.35], glow: .5, moss: 1, dust: '#f0ffb8' }),
  arun: M(DAY, { low: [-.86, .44, .25], mist: 1.5, disk: .5, far: '#ffd3a0', near: '#96a6c8', d: .0038, max: .4, sun: ['#ffd796', 1.5], gnd: ['#c4a680', 1.35], glow: .5, moss: .45 , sky: ['#9fb4f6', 1.15], env: .62, cover: .5, k: .6, far: '#e8d2b4'}),
  dinner: M(EVE, { low: [-.30, .135, -.94], mist: 2.5, water: '#54342f', far: '#ff9f62', near: '#a05a78', d: .0062, glow: 1.2, sun: ['#ff9f58', 1.3], sky: ['#b39ac4', 1.1] }),
  massage: M(ROOM, { far: '#e8a45c', near: '#7c4a30', d: .016, max: .35, sun: ['#ffc27a', 1], sky: ['#e8bc92', 1.1], gnd: ['#a5622e', 1.7], dust: '#ffb860' }),
  // markets: savannah straw, green iron, bunting, brick, neon
  safari: M(DAY, { low: [.40, .165, -.90], mist: 3, disk: .9, float: 1, k: .95, far: '#ffc766', near: '#c08a48', d: .0080, max: .62, s: 12, top: '#6f9fc0', sun: ['#ffc97a', 1.35], gnd: ['#b8893c', 1.5], glow: .5, moss: .3, dust: '#f7e08a' }),
  torkor: M(ROOM, { far: '#f2f0d2', near: '#9fc2ac', d: .013, max: .5, sky: ['#dcebdc', 1], gnd: ['#a89a5a', 1.3], shafts: [6, 6, 1.8] }),
  chatu: M(DAY, { far: '#ffd896', near: '#c08a70', d: .010, s: 9, max: .5, sun: ['#ffe0a4', 1.25], gnd: ['#c48a52', 1.5], shafts: [7, 4.6, 1.1], dust: '#ffdf9a' }),
  talat: M(DAY, { far: '#ffce86', near: '#8c7c98', d: .009, s: 10, max: .42, sun: ['#ffd898', 1.3], sky: ['#b8c0dc', .95], gnd: ['#b07a4c', 1.5], glow: .7, shafts: [6, 8, 1.4], moss: .9, wet: .22 }),
  yao: M(NIGHT, { exp: 1.3, neon: ['#ffb050', '#ff4a86', '#46c8ff', '#ffd070', '#ff5a4a', '#b46aff'], float: .9, far: '#503a80', near: '#1a2250', d: .010, s: 10, max: .42, gnd: ['#a86038', 2], sky: ['#8f9ad0', 1.35], wet: .8 }),
  // canal towns, ruins, roofs
  hotel3: M(ROOM, { far: '#ffe0a8', near: '#b99a78', shafts: [4, 4, 1.6], sun: ['#ffdc9c', 1.3] }),
  float: M(DAY, { low: [.70, .34, -.62], mist: 2, disk: .5, water: '#2c5638', k: .85, far: '#ffe6a6', near: '#6fa590', d: .0085, max: .55, s: 6, sun: ['#ffebb4', 1.2], gnd: ['#8d8a50', 1.4], moss: 1, glow: .5 }),
  ayut: M(DAY, { low: [.80, .32, -.42], mist: 2, disk: .5, k: .9, far: '#ffc986', near: '#b08458', d: .0068, max: .55, s: 10, sun: ['#ffd592', 1.28], sky: ['#c8cfe0', .95], gnd: ['#b8683c', 1.5], glow: .7, moss: .9, dust: '#ffe08c' }),
  skybar3: M(EVE, { low: [-.262, .125, -.957], mist: .15, far: '#ffa562', near: '#a0587c', d: .0017, max: .74, disk: .35, gnd: ['#b9764c', 1.7], glow: 1.0, sky: ['#c0a8cc', 1.95], cover: .8, wet: .3 }), dinner3: M(NIGHT, { far: '#3a4070', near: '#1c2444', gnd: ['#96602f', 2] }),
  morn4: M(ROOM, { shafts: [3, 3.4, 1.2] }), cafe4: M(ROOM, { far: '#ffe6b8', near: '#a8b29a', shafts: [4, 4, 1.4], sun: ['#ffe0a4', 1.3] }),
  pool4: M(DAY, { water: '#0f6a86', far: '#b0dcec', near: '#a0ccd0', sky: ['#c4e6ee', 1.05] }), dmk4: M(ROOM, { far: '#e4ecec', near: '#a5b8c4', sun: ['#fff0d2', 1.15], sky: ['#dce6ee', 1] }), air4: M(DAY, { d: 0 }), hkt4: M(EVE, {  water: '#1c5c74', far: '#ffcfa0', near: '#a59ab0' }),
  sea4: M(NIGHT, {  water: '#0c2038', low: [-.8, .28, -.53], mist: 2, far: '#30427a', near: '#16224a', gnd: ['#a0622e', 1.9] }), pier4: M(NIGHT, {  water: '#0c2038', low: [.55, .3, -.78], mist: 2, far: '#2e4076', near: '#162248', gnd: ['#a0662e', 1.8] }),
  // sea days
  deck: M(DAY, { water: '#0f6a86', far: '#aeddea', near: '#a2cad2', sky: ['#c4e4ee', 1.05], gnd: ['#a08a68', 1.2] }), deck8: M(DAY, { exp: 1.28, water: '#0f6a86', far: '#aeddea', near: '#a2cad2', sky: ['#c4e4ee', 1.05] }), pier8: M(DAY, { water: '#0f6a86', far: '#bfe6e0', near: '#98c4bc', d: .0065, gnd: ['#b08c5c', 1.3], moss: .8 }),
  hotel8: M(ROOM, {  water: '#148296', far: '#fbe6c0', near: '#b4b49c', shafts: [4, 5, 2], sun: ['#ffdfa8', 1.25] }), roof8: M(EVE, { low: [-.42, .13, -.90], water: '#24506a', far: '#ffa868', near: '#b98890', glow: 1.1 }), din8: M(NIGHT, {  water: '#0b2430', far: '#30427a', near: '#16224a', gnd: ['#a0682f', 1.9] }), spa8: M(NIGHT, {  water: '#0b2430', far: '#5c4270', near: '#2a2440', gnd: ['#a86a34', 1.9] }), rest: M(ROOM, {}),
  day9: M(DAY, {  water: '#148296', far: '#b4e0ea', near: '#a9ccbc', sun: ['#ffeac0', 1.18], gnd: ['#c2ab84', 1.35] }), pool9: M(DAY, { water: '#0f6a86', far: '#a8e0ea', near: '#9accc4', sky: ['#c0ebea', 1.05], gnd: ['#8fb09a', 1.3] }), noon9: M(DAY, {  water: '#148296', far: '#b4e0ea', near: '#a8cfc4' }), eve9: M(EVE, { low: [.30, .12, -.95], water: '#24506a', far: '#ffa868', near: '#b98890', glow: 1.1 }), din9: M(NIGHT, {  water: '#0b2430', gnd: ['#a0682f', 1.9] }), star9: M(NIGHT, {  water: '#0c1c30', far: '#3a5078', near: '#16243e', top: '#060c22', kt: .95, cover: .35, gnd: ['#a87434', 1.7] }), spa9: M(NIGHT, {  water: '#0b2430', far: '#5c4270', near: '#2a2440', gnd: ['#a86a34', 1.9] }),
  morn10: M(ROOM, {  water: '#148296', far: '#f4ecd0', near: '#a8beb0', shafts: [3, 2.8, 1.5], sun: ['#ffe4b0', 1.3] }), cab1: M(ROOM, { far: '#eef4f0', near: '#a9c0c8', sky: ['#dbe8ee', 1], gnd: ['#8c8a84', 1.2] }), cab2: M(ROOM, { halo: .12, exp: .85, far: '#c9a8c0', near: '#5a5a80', sky: ['#c0c0e0', 1.1] }), hkt10: M(ROOM, { far: '#eaf0e8', near: '#a4bcc0' }), bkk10: M(ROOM, { far: '#eaeae0', near: '#a8b4bc' }), lounge10: M(ROOM, { far: '#ffdca6', near: '#a08c94', shafts: [4, 4.4, 1.8] }), home10: M(ROOM, { far: '#c89058', near: '#4a4a50', d: .02, max: .3, sky: ['#d8b890', 1.2], gnd: ['#a86a3a', 1.9] }) };
const HOURS = z => z.indoor ? ROOM : DAY, cols = new Map(), rgb = h => { let c = cols.get(h); if (!c) cols.set(h, c = new THREE.Color(h)); return c; }, _c = new THREE.Color(), _d = new THREE.Color(), _v = new THREE.Vector3();
export const moodOf = z => MOODS[z.id] || HOURS(z);
// called by setTime with the plain colours of the hour; changes the world's lights and sky and writes the haze
export function low(w, day, D) { const z = w.zone_, m = z && moodOf(z); if (m?.low && day === !m.moon) D.set(m.low[0], m.low[1] - (z.sink || 0), m.low[2]); }
export function lay(w, top, hor, sun, night) {
  const z = w.zone_, m = z && !z.sea ? moodOf(z) : DAY, u = w.skyU, dayK = 1 - night;
  // a mood made for the day is dimmed when the clock runs on into the night
  const dim = m.far === undefined ? 1 : lum(rgb(m.far)) > .25 ? 1 - .82 * night : 1;
  u.top.value.copy(top).lerp(_c.copy(rgb(m.top)).multiplyScalar(lum(rgb(m.top)) > .1 ? 1 - .85 * night : 1), m.kt); _d.copy(rgb(m.far)).multiplyScalar(dim); u.hor.value.copy(hor).lerp(_d, m.k * .8); u.opp.value.copy(u.hor.value).lerp(u.top.value, .42); u.sunC.value.copy(w.sun.color); u.cover.value = m.cover; u.disk.value = m.disk;
  w.sun.color.copy(sun).lerp(rgb(m.sun[0]), m.low && night < .6 ? .85 : .5); w.sun.intensity *= m.sun[1]; w.hemi.color.copy(top).lerp(WHITE, .5).lerp(rgb(m.sky[0]), .5); w.hemi.groundColor.copy(rgb(m.gnd[0])).lerp(hor, .25 * dayK); w.hemi.intensity *= m.sky[1]; w.hemi.groundColor.multiplyScalar(.5 * m.gnd[1]);
  const A = AIR; _d.lerp(hor, 1 - m.k); A[0] = _d.r; A[1] = _d.g; A[2] = _d.b; A[3] = z?.sea ? 0 : m.d * 1.44; _d.copy(rgb(m.near)).multiplyScalar(dim).lerp(hor, .15); A[4] = _d.r; A[5] = _d.g; A[6] = _d.b; A[7] = m.s;
  _d.copy(w.sun.color); A[12] = _d.r; A[13] = _d.g; A[14] = _d.b; A[15] = m.max; A[11] = m.glow * (1 - night * .8); A[32] = m.wet; A[33] = m.wet > 0 ? night : 0; if (!z?.sea) w.scene.environmentIntensity = m.env ?? .8; w.exposure *= m.exp || 1; A[35] = m.moss; A[39] = z?.floor || 0; A[20] = m.mist; A[21] = .55; const wl = w.waterLo; if (wl) { const q = wl.material.uniforms; q.deep.value.copy(rgb(m.water)); q.top.value = u.top.value; q.hor.value = u.hor.value; q.sun.value = w.sun.color; q.sd.value = u.sunD.value; q.night.value = night; }
  if (!w.motes) return; const mo = w.motes.material.uniforms; mo.c.value.copy(rgb(m.dust)); mo.k.value = m.float; mo.sz.value = 1;
}
const WHITE = new THREE.Color('#fff'), lum = c => c.r * .3 + c.g * .59 + c.b * .11;
const NEON = ['#ffb45e'];
export function lamps(w) { // where the lamps of the place stand, in its own coordinates, for their light on wet ground
  const z = w.zone_, m = moodOf(z), C = m.neon || NEON, L = LAMP; for (let i = 0; i < 6; i++) { const l = w.lights[i], a = l.userData.a, c = z.tone ? l.color : rgb(C[i % C.length]); L[i * 4] = a ? a[0] : 0; L[i * 4 + 1] = a ? a[1] : -99; L[i * 4 + 2] = a ? a[2] : 0; L[i * 4 + 3] = a ? Math.min(6, l.intensity * .16) : 0; L[24 + i * 4] = c.r; L[25 + i * 4] = c.g; L[26 + i * 4] = c.b; }
  const p = w.cam.position; L[48] = p.x - (z.off?.[0] || 0); L[49] = p.y - (z.floor || 0); L[50] = p.z - (z.off?.[1] || 0);
}
export function aim(cam, dir) { _v.copy(dir).transformDirection(cam.matrixWorldInverse); AIR[8] = _v.x; AIR[9] = _v.y; AIR[10] = _v.z; _v.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); AIR[16] = _v.x; AIR[17] = _v.y; AIR[18] = _v.z; AIR[19] = cam.position.y - AIR[39]; } // once a frame

// ---- soft shade where things stand on the ground: one mesh for a whole place, a few triangles for each thing ----
export class Feet {
  constructor() { this.L = new Map(); this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: false, toneMapped: false, vertexShader: 'attribute float aS;varying float a;varying float z;void main(){a=aS;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float a;varying float z;void main(){float k=a*a*(3.-2.*a);gl_FragColor=vec4(.030,.022,.050,k*.62*clamp(1.5-z*.028,0.,1.));}' }); this.m.userData.painted = 'feet'; }
  add(root, m, x0, x1, z0, z1, h) { let L = this.L.get(root); if (!L) this.L.set(root, L = []); L.push([m.clone(), x0, x1, z0, z1, h]); }
  build(root, floor) {
    const L = this.L.get(root); if (!L) return; this.L.delete(root); const P = [], A = [], I = [], v = new THREE.Vector3(), c = [];
    for (const [m, x0, x1, z0, z1, h] of L) { for (let i = 0; i < 4; i++) { v.set(i === 1 || i === 2 ? x1 : x0, 0, i > 1 ? z1 : z0).applyMatrix4(m); c[i] = [v.x, v.z, v.y]; } if (Math.abs(c[0][2] - floor) > .13) continue;
      const w = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), d = Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]); if (Math.max(w, d) > 34 || Math.min(w, d) < .05) continue; const o = Math.min(.55, .16 + h * .28), mx = (c[0][0] + c[2][0]) / 2, mz = (c[0][1] + c[2][1]) / 2, b = P.length / 3, k = Math.min(1, .55 + h * .4), ux = (c[1][0] - c[0][0]) / w, uz = (c[1][1] - c[0][1]) / w, wx = (c[2][0] - c[1][0]) / d, wz = (c[2][1] - c[1][1]) / d, inn = Math.min(.06, w / 4, d / 4);
      const put = (a, b, s) => { P.push(mx + ux * a + wx * b, floor + .028, mz + uz * a + wz * b); A.push(s); }, hw = w / 2, hd = d / 2, S = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [sx, sz] of S) { put(sx * (hw - inn), sz * (hd - inn), k); put(sx * (hw + o), sz * (hd - inn), 0); put(sx * (hw + o * .72), sz * (hd + o * .72), 0); put(sx * (hw - inn), sz * (hd + o), 0); }
      const T = (x, y, z) => { const ax = P[y * 3] - P[x * 3], az = P[y * 3 + 2] - P[x * 3 + 2], bx = P[z * 3] - P[x * 3], bz = P[z * 3 + 2] - P[x * 3 + 2]; az * bx - ax * bz > 0 ? I.push(x, y, z) : I.push(x, z, y); }, Q = (p, q, r, s) => { T(p, q, r); T(p, r, s); };
      Q(b, b + 4, b + 8, b + 12); for (let i = 0; i < 4; i++) { const e = b + i * 4, n = b + (i + 1) % 4 * 4, a1 = i % 2 ? 1 : 3; T(e, e + 1, e + 2); T(e, e + 2, e + 3); Q(e, e + a1, n + a1, n); } }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); const o = new THREE.Mesh(g, this.m); o.name = 'feet'; o.userData.live = true; o.renderOrder = -.5; o.layers.set(1); root.add(o); return o;
  }
}
// ---- slanting light through roofs and windows: crossed planes that fade at their edges and towards the ground ----
let SM = null; const SU = { c: { value: new THREE.Color() }, k: { value: 0 }, t: { value: 0 } };
export function shafts(z) {
  const m = moodOf(z); if (!m.shafts || !z.rects?.length) return; const [n, H, W] = m.shafts; let r = z.rects[0]; for (const q of z.rects) if ((q[1] - q[0]) * (q[3] - q[2]) > (r[1] - r[0]) * (r[3] - r[2])) r = q; const lx = r[1] - r[0], lz = r[3] - r[2], along = lx > lz, len = Math.min(along ? lx : lz, 46), cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, f = z.floor || 0, P = [], U = [], I = [], sl = H * .55;
  for (let i = 0; i < n; i++) { const q = (i + .5) / n - .5, a = q * len + Math.sin(i * 7.1) * len * .05, b = (along ? lz : lx) * (i % 2 ? .10 : -.06), w = W * (.7 + .5 * Math.abs(Math.sin(i * 3.7))), s = f + H * (.94 + .06 * Math.sin(i * 5));
    for (let j = 0; j < 2; j++) { const t = j ? .9 : -.35, ux = Math.cos(t), uz = Math.sin(t), o = P.length / 3, X = along ? cx + a : cx + b, Z = along ? cz + b : cz + a, dx = along ? sl * .45 : sl, dz = along ? sl : sl * .45; P.push(X - ux * w / 2, s, Z - uz * w / 2, X + ux * w / 2, s, Z + uz * w / 2, X + dx + ux * w * .8, f + .05, Z + dz + uz * w * .8, X + dx - ux * w * .8, f + .05, Z + dz - uz * w * .8); U.push(0, 0, i, 1, 0, i, 1, 1, i, 0, 1, i); I.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  SM ||= new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, vertexShader: 'attribute vec3 aU;varying vec3 u;varying float n;void main(){u=aU;vec4 p=modelViewMatrix*vec4(position,1.);n=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float k,t;varying vec3 u;varying float n;void main(){float e=sin(u.x*3.1416);float b=.72+.28*sin(u.x*17.+u.z*5.)*sin(u.x*7.+t*.13+u.z);gl_FragColor=vec4(c*(e*e*b*smoothstep(0.,.12,u.y)*(1.-u.y*.72)*k*smoothstep(1.2,4.,n)),1.);}' });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I); const o = new THREE.Mesh(g, SM); o.name = 'shafts'; o.userData.live = true; o.renderOrder = 6; o.layers.set(1); z.group.add(o);
}
export function beams(w, t) { const hu = haloU(); if (hu) hu.lk.value = (w.zone_ && moodOf(w.zone_).halo) ?? 1;  SU.c.value.copy(w.sun.color); SU.k.value = .15 * Math.min(1.3, w.sun.intensity / 2.6) * (1 - w.night * .8); SU.t.value = t; }
// ---- a soft round shade under everyone, all in one draw call ----
const _p = new THREE.Vector3();
export class Blobs {
  constructor(scene) { const n = this.n = 40, m = this.o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, fog: false, toneMapped: false, vertexShader: 'varying vec2 u;varying float z;void main(){u=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying float z;void main(){float d=length(u)*2.,k=smoothstep(1.,.15,d);gl_FragColor=vec4(.028,.020,.045,k*k*.66*clamp(1.6-z*.05,0.,1.));}' }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = -.4; m.layers.set(1); m.userData.live = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const a = m.instanceMatrix.array; for (let i = 0; i < n; i++) a[i * 16 + 5] = a[i * 16 + 15] = 1; scene.add(m); }
  put(o, r) { if (this.k >= this.n) return; o.getWorldPosition(_p); const a = this.o.instanceMatrix.array, i = this.k++ * 16; a[i] = r; a[i + 10] = r; a[i + 12] = _p.x; a[i + 13] = _p.y + .034; a[i + 14] = _p.z; }
  update(w) { const z = w.zone_; this.k = 0; if (!z.sea && !((z.floor || 0) < -.3)) { if (w.bears) for (let i = 0; i < 2; i++) { const b = w.bears[i]; if (b.root.visible) this.put(b.root, i ? .72 : 1.5); } for (const p of w.people) if (p.shown) this.put(p.root, .95); } this.o.count = this.k; this.o.visible = this.k > 0; if (this.k) { const m = this.o.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, this.k * 16); m.needsUpdate = true; } }
}
