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
const SNOW = { ...DAY, low: [.52, .40, -.70], mist: 1.3, far: '#e6e9ea', near: '#c3ced8', k: .92, d: .0044, s: 9, max: .48, top: '#5790c8', kt: .95, sun: ['#ffecd2', 1.6], sky: ['#c0ccdd', .80], gnd: ['#d3d9e0', 1.2], env: .56, exp: .98, glow: .7, cover: .4, disk: .15, float: .35, dust: '#ffe8c0', moss: 0 };
const M = (b, o) => ({ ...b, ...o });
export const MOODS = {
  // one line for every place: a base (DAY, EVE, NIGHT, ROOM) and what is different here
  menu: M(DAY, { low: [-.60, .30, -.70], mist: 1.4, far: '#f3e2d2', near: '#c6cfd9', k: .92, d: .0040, max: .46, top: '#6a9cce', kt: .9, sun: ['#ffe0b8', 1.4], sky: ['#cdd6e2', 1.2], gnd: ['#dfe3e8', 1.6], glow: .8, cover: .45, disk: .6, float: 0, moss: 0, water: '#24455a' }),
  // winter: a low sun, long blue shade, warm light. The ride has one mood for every stretch of the way; drift() glides from one to the next
  kushiro: M(DAY, { low: [-.66, .31, -.60], mist: 1.0, far: '#ece9e4', near: '#bccad8', k: .92, d: .0038, s: 14, max: .40, top: '#3f82c6', kt: .92, sun: ['#ffe6c2', 1.7], sky: ['#d2dae4', 1.95], gnd: ['#e6e9ee', 2.0], env: .75, exp: 1.06, glow: .8, cover: .34, disk: .15, float: .3, dust: '#fff0d8', moss: 0 }),
  ride: M(SNOW, {}), close: M(SNOW, { low: [-.86, .26, -.34], sun: ['#ffdcb0', 2.5], sky: ['#c9d4e4', 1.25], env: 1.0, d: .0030, max: .35 }), ride_close: M(SNOW, { low: [-.86, .26, -.30], sun: ['#ffdcb0', 2.5], sky: ['#c9d4e4', 1.25], env: 1.0, d: .0030, max: .35 }), ride_town: M(SNOW, { low: [-.62, .34, -.66], mist: 1.4, far: '#ece6dc', near: '#c0ccd8', d: .0046, s: 12, max: .46, top: '#4a8aca', sun: ['#ffe4be', 1.6], glow: 1, cover: .38, disk: .2 }),
  ride_wood: M(SNOW, { low: [.52, .42, -.70], top: '#347cc6', far: '#dfe7ee', near: '#b9c8d8', d: .0036, max: .42, sun: ['#ffeed6', 1.55], glow: .6, cover: .22 }),
  ride_wide: M(SNOW, { low: [-.30, .34, -.86], top: '#2c76c8', far: '#e9e6e0', near: '#c3ced9', d: .0016, max: .34, sun: ['#fff0dc', 1.75], glow: .6, cover: .16 }), // the whole train on its bend
  ride_lake: M(SNOW, { low: [.62, .34, .44], mist: 2.2, far: '#eceae6', near: '#ccd4dc', d: .0074, s: 10, max: .60, top: '#7ba8d2', kt: .9, sun: ['#fff0dc', 1.25], sky: ['#cdd6e2', 1.05], glow: 1, cover: .75, disk: .7 }),
  ride_marsh: M(SNOW, { low: [.34, .33, -.82], top: '#3a80c8', far: '#e9e6e0', near: '#bfcbd7', d: .0030, max: .38, sun: ['#fff0dc', 1.6], glow: .8, cover: .24 }),
  ride_gold: M(SNOW, { low: [.74, .25, -.42], mist: 1.8, top: '#6a9acc', far: '#ffe2bc', near: '#c3c4cc', k: .92, d: .0050, max: .44, sun: ['#ffd298', 1.62], sky: ['#bcc8dc', .95], gnd: ['#d9d2cc', 1.2], glow: 1.2, cover: .34, disk: 1, dust: '#ffd890' }),
  ride_farm: M(SNOW, { low: [-.70, .30, -.50], mist: 1.4, top: '#4686c8', far: '#f4e4cc', near: '#c1cad4', d: .0038, max: .42, sun: ['#ffdcaa', 1.65], glow: .9, cover: .28, disk: .5 }),
  shibecha: M(DAY, { low: [-.60, .36, -.62], mist: 1.2, far: '#f6dfc0', near: '#c4c9d0', k: .92, d: .0046, max: .48, top: '#5f97cc', kt: .95, sun: ['#ffc684', 1.9], sky: ['#cfd5de', 1.5], gnd: ['#e8e0d8', 1.7], env: .66, exp: 1.02, glow: 1.1, cover: .34, disk: .8, float: 0, moss: 0 }),
};
const HOURS = z => z.indoor ? ROOM : DAY, cols = new Map(), rgb = h => { if (h.isColor) return h; let c = cols.get(h); if (!c) cols.set(h, c = new THREE.Color(h)); return c; }, _c = new THREE.Color(), _d = new THREE.Color(), _v = new THREE.Vector3();
export const moodOf = z => z.mood_ || MOODS[z.id] || HOURS(z);
// the air of a place glides towards another mood; k: how much of the way in this frame (1: at once). Nothing new is made once it runs
const COL = ['far', 'near', 'top', 'water', 'dust'], PAIRS = ['sun', 'sky', 'gnd'], NUM = ['k', 'd', 's', 'max', 'mist', 'kt', 'disk', 'float', 'env', 'exp', 'glow', 'moss', 'wet', 'cover'];
export function drift(z, to, k) {
  const B = MOODS[to]; let m = z.mood_; if (!m) { m = z.mood_ = { ...B, low: [...B.low] }; for (const n of COL) m[n] = rgb(B[n]).clone(); for (const n of PAIRS) m[n] = [rgb(B[n][0]).clone(), B[n][1]]; return; }
  for (let i = 0; i < 5; i++) m[COL[i]].lerp(rgb(B[COL[i]]), k); for (let i = 0; i < 3; i++) { const a = m[PAIRS[i]], b = B[PAIRS[i]]; a[0].lerp(rgb(b[0]), k); a[1] += (b[1] - a[1]) * k; } for (let i = 0; i < 14; i++) m[NUM[i]] += (B[NUM[i]] - m[NUM[i]]) * k; for (let i = 0; i < 3; i++) m.low[i] += (B.low[i] - m.low[i]) * k;
}
// called by setTime with the plain colours of the hour; changes the world's lights and sky and writes the haze
export function low(w, day, D) { const z = w.zone_, m = z && moodOf(z); if (m?.low && day === !m.moon) { D.set(m.low[0], m.low[1] - (z.sink || 0), m.low[2]); if (z.side) D.z *= 1 - z.side; if (z.bend) { const c = Math.cos(z.bend), s = Math.sin(z.bend), x = D.x; D.x = x * c + D.z * s; D.z = D.z * c - x * s; } } } // bend: the line curves, so the sun wanders round the train
export function lay(w, top, hor, sun, night) {
  const z = w.zone_, m = z && !z.sea ? moodOf(z) : DAY, u = w.skyU, dayK = 1 - night;
  // a mood made for the day is dimmed when the clock runs on into the night
  const dim = m.far === undefined ? 1 : lum(rgb(m.far)) > .25 ? 1 - .82 * night : 1;
  u.top.value.copy(top).lerp(_c.copy(rgb(m.top)).multiplyScalar(lum(rgb(m.top)) > .1 ? 1 - .85 * night : 1), m.kt); _d.copy(rgb(m.far)).multiplyScalar(dim); u.hor.value.copy(hor).lerp(_d, m.k * .8); u.opp.value.copy(u.hor.value).lerp(u.top.value, .42); u.sunC.value.copy(w.sun.color); u.cover.value = m.cover; u.disk.value = m.disk;
  w.sun.color.copy(sun).lerp(rgb(m.sun[0]), m.low && night < .6 ? .85 : .5); w.sun.intensity *= m.sun[1]; w.hemi.color.copy(top).lerp(WHITE, .5).lerp(rgb(m.sky[0]), m.low ? .82 : .5); w.hemi.groundColor.copy(rgb(m.gnd[0])).lerp(hor, .25 * dayK); w.hemi.intensity *= m.sky[1]; w.hemi.groundColor.multiplyScalar(.5 * m.gnd[1]);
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
  constructor() { this.L = new Map(); this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: false, toneMapped: false, vertexShader: 'attribute float aS;varying float a;varying float z;void main(){a=aS;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float a;varying float z;void main(){float k=a*a*(3.-2.*a);gl_FragColor=vec4(.034,.038,.046,k*.55*clamp(1.5-z*.028,0.,1.));}' }); this.m.userData.painted = 'feet'; }
  add(root, m, x0, x1, z0, z1, h) { let L = this.L.get(root); if (!L) this.L.set(root, L = []); L.push([m.clone(), x0, x1, z0, z1, h]); }
  build(root, floor) {
    const L = this.L.get(root); if (!L) return; this.L.delete(root); const P = [], A = [], I = [], v = new THREE.Vector3(), c = [];
    const low = root.userData.feet || 0; /* a wide place leaves out what is lower */ for (const [m, x0, x1, z0, z1, h] of L) { if (h < low) continue; for (let i = 0; i < 4; i++) { v.set(i === 1 || i === 2 ? x1 : x0, 0, i > 1 ? z1 : z0).applyMatrix4(m); c[i] = [v.x, v.z, v.y]; } if (Math.abs(c[0][2] - floor) > .13) continue;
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
  constructor(scene) { const n = this.n = 40, m = this.o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, fog: false, toneMapped: false, vertexShader: 'varying vec2 u;varying float z;void main(){u=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying float z;void main(){float d=length(u)*2.,k=smoothstep(1.,.15,d);gl_FragColor=vec4(.034,.036,.042,k*k*.60*clamp(1.6-z*.05,0.,1.));}' }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = -.4; m.layers.set(1); m.userData.live = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const a = m.instanceMatrix.array; for (let i = 0; i < n; i++) a[i * 16 + 5] = a[i * 16 + 15] = 1; scene.add(m); }
  put(o, r) { if (this.k >= this.n) return; o.getWorldPosition(_p); const a = this.o.instanceMatrix.array, i = this.k++ * 16; a[i] = r; a[i + 10] = r; a[i + 12] = _p.x; a[i + 13] = _p.y + .034; a[i + 14] = _p.z; }
  update(w) { const z = w.zone_; this.k = 0; if (!z.sea && !((z.floor || 0) < -.3)) { if (w.bears) for (let i = 0; i < 2; i++) { const b = w.bears[i]; if (b.root.visible) this.put(b.root, i ? .72 : 1.5); } for (const p of w.people) if (p.shown) this.put(p.root, .95); } this.o.count = this.k; this.o.visible = this.k > 0; if (this.k) { const m = this.o.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, this.k * 16); m.needsUpdate = true; } }
}
