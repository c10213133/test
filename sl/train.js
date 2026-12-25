// The train and the land it runs through. The train always points to -z; in the ride it stands still and the land goes by (dist, v).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as A from './audio.js';
const PI = Math.PI, V = new THREE.Vector3(), M = new THREE.Matrix4(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LOCO = -35.95, CARS = [-20, 0, 20, 40, 60]; // middles, measured from the middle of car 2

// a kit model as one plain geometry with corner colours; skip / only: names of materials
export function mono(w, name, only, skip) {
  const L = [], o = w.get(name); o.updateWorldMatrix(true, true); const inv = M.copy(o.matrixWorld).invert().clone(), nm = new THREE.Matrix3();
  o.traverse(k => { if (!k.isMesh || only && !only.includes(k.material.name) || skip && skip.includes(k.material.name)) return; const g = k.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, m = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld), P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), C = new Float32Array(p.count * 3); nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, i * 3); V.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(nm).normalize().toArray(N, i * 3); if (c) { C[i * 3] = c.getX(i); C[i * 3 + 1] = c.getY(i); C[i * 3 + 2] = c.getZ(i); } else C.fill(1, i * 3, i * 3 + 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i)); L.push(q); });
  return L.length ? L.length > 1 ? mergeGeometries(L) : L[0] : null;
}
const live = o => { o.userData.live = true; return o; };

// ---- smoke, steam: soft round clouds, all of one source in one draw call. The shader moves them -----------------------------------
const PUFF = { v: `attribute vec4 q;uniform float t,run,life,rise,size,grow,on,side;uniform vec3 at;varying vec2 u;varying float a,s;varying vec3 w;
  void main(){u=position.xy;s=q.x;float k=fract(t/life+q.x),g=k*life;float e=1.-exp(-g*1.1);vec3 p=at+vec3((q.y-.5)*(.25+g*.55)+side*e*1.6,rise*e+(q.z-.5)*g*.35,run*g+(q.w-.5)*g*.7);float r=size+grow*g;
  a=on*smoothstep(0.,.05,k)*pow(1.-k,1.35);vec4 c=viewMatrix*vec4((modelMatrix*vec4(p,1.)).xyz,1.);float z=q.w*6.3+g*.35;vec2 o=mat2(cos(z),sin(z),-sin(z),cos(z))*position.xy;c.xy+=o*r;w=p;gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*c;}`,
  f: `uniform vec3 dark,lit;varying vec2 u;varying float a,s;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
  void main(){float d=length(u);if(d>1.)discard;float m=n(u*2.2+s*40.)*.6+n(u*5.1+s*90.)*.4,b=smoothstep(1.,.15,d+(m-.5)*.75);vec3 c=mix(dark,lit,clamp(.35+u.y*.35+m*.55,0.,1.));gl_FragColor=vec4(c,b*a*.62);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` };
export function puffs(g, n, o) {
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); const q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { q[i * 4] = i / n; for (let k = 1; k < 4; k++) q[i * 4 + k] = (Math.sin(i * 91.7 + k * 47.3) * 43758.5 % 1 + 1) % 1; } G.setAttribute('q', new THREE.InstancedBufferAttribute(q, 4)); G.instanceCount = n;
  const U = { t: { value: 0 }, run: { value: 0 }, on: { value: 1 }, side: { value: 0 }, life: { value: o.life }, rise: { value: o.rise }, size: { value: o.size }, grow: { value: o.grow }, at: { value: new THREE.Vector3(...o.at) }, dark: { value: new THREE.Color(o.dark) }, lit: { value: new THREE.Color(o.lit) } };
  const m = live(new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: U, vertexShader: PUFF.v, fragmentShader: PUFF.f, transparent: true, depthWrite: false }))); m.frustumCulled = false; m.renderOrder = 4; g.add(m); m.u = U; return m;
}
// ---- falling snow in a box round the lens; none of it inside the cars -------------------------------------------------------------
export function snowfall(g, n, inside) {
  const G = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1; G.setAttribute('position', new THREE.BufferAttribute(P, 3)); const U = { t: { value: 0 }, run: { value: 0 }, eye: { value: new THREE.Vector3() }, h: { value: 800 }, off: { value: 0 } };
  const m = live(new THREE.Points(G, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `uniform float t,run,h,off;uniform vec3 eye;varying float a;void main(){vec3 B=vec3(26.,14.,36.),p=position*B;p.y-=t*(.8+position.x*.7);p.x+=sin(t*.7+position.z*40.)*.6+t*.3;p.z+=run;p=eye+mod(p-eye,B)-B*.5;${inside ? 'float zz=p.z-off;if(abs(p.x)<1.98&&p.y>-.5&&p.y<2.95&&zz>-29.6&&zz<69.6){gl_Position=vec4(2.,2.,2.,1.);return;}' : ''}vec4 c=viewMatrix*vec4(p,1.);a=smoothstep(18.,6.,-c.z)*.85;gl_PointSize=clamp(h*.030*(.6+position.y)/-c.z,1.2,9.);gl_Position=projectionMatrix*c;}`, fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,d)*a);}' }))); m.frustumCulled = false; m.renderOrder = 5; g.add(m); m.u = U; return m;
}

// ---- the outside of the train -----------------------------------------------------------------------------------------------------
function plateArt(w) { // number plate of the engine
  return w.tex(512, 128, (k, a, b) => { k.fillStyle = '#15161a'; k.fillRect(0, 0, a, b); k.strokeStyle = '#d8ab4e'; k.lineWidth = 9; k.strokeRect(9, 9, a - 18, b - 18); k.fillStyle = '#e6bd62'; k.font = '800 92px "Noto Sans",system-ui,sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('C11 171', a / 2, b / 2 + 6); });
}
const flat = (t, w, h) => { t.colorSpace = THREE.SRGBColorSpace; return live(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .45, metalness: .1 }))); };
export class Train {
  constructor(w, g, { x = 0, z = 0, cars = 5 } = {}) { // z: where the middle of car 2 stands
    const R = this.root = new THREE.Group(); R.position.set(x, 0, z); g.add(R); this.w = w; this.v = 0; this.dist = 0; this.k = 0; this.beat = 0; this.tick_ = 0;
    const E = this.engine = new THREE.Group(); R.add(E); const put = (n, y, zz, rig = true) => { const o = w.put(n, E, 0, y, zz, 0, 1, false); o.userData.rig = rig; return o; };
    put('c11', -1.1, LOCO); this.ax = [-2.45, -.55, 1.35].map(d => { const o = put('c11w', -.34, LOCO + d); return o; }); this.rods = [-1, 1].map(s => { const o = put('c11rod', -.34, LOCO - .55); o.position.x = s * .80; o.userData.s = s; return o; });
    const hm = put('headmark', .55, LOCO - 6.12); hm.rotation.y = PI; hm.position.x = .0; const art = plateArt(w), p = flat(art, .74, .19); p.position.set(0, 1.42, LOCO - 5.27); p.rotation.y = PI; E.add(p); for (const s of [-1, 1]) { const q = flat(art, .62, .16); q.position.set(s * 1.432, .66, LOCO + 2.25); q.rotation.y = s * PI / 2; E.add(q); }
    this.coaches = CARS.slice(0, cars).map((c, i) => { const o = w.put('coach', R, 0, 0, c, 0, 1, false); o.userData.rig = true; return o; });
    this.smoke = puffs(R, 64, { at: [0, 2.75, LOCO - 4.3], life: 6.5, rise: 5.2, size: .32, grow: .95, dark: '#3a3c41', lit: '#e6ebf0' }); this.steam = [-1, 1].map(s => { const q = puffs(R, 20, { at: [s * 1.2, -.35, LOCO - 4.9], life: 2.2, rise: .7, size: .16, grow: .75, dark: '#c8d2dc', lit: '#ffffff' }); q.u.side.value = s; return q; });
    this.rail = 0;
  }
  // what the wheels do; land: the ground moves instead of the train
  roll(dt, t, land) {
    this.dist += this.v * dt; const a = this.dist / .76, c = Math.cos(a), s = Math.sin(a); for (const o of this.ax) o.rotation.x = -a; for (const o of this.rods) { const y0 = o.userData.s < 0 ? 0 : .33, z0 = o.userData.s < 0 ? -.33 : 0; o.position.y = -.34 + y0 * c + z0 * s; o.position.z = LOCO - .55 - y0 * s + z0 * c; }
    const run = land ? this.v : this.v * .25, q = this.smoke.u; q.t.value += dt * (1 + Math.min(1, this.v / 9)); q.run.value += (run * .62 - q.run.value) * Math.min(1, dt * 2); q.rise.value = 5.4 - Math.min(2.4, this.v * .17); for (const p of this.steam) { p.u.t.value += dt; p.u.run.value = run * .5; p.u.on.value = this.v < 6 ? 1 : .55; }
  }
  sound(near, dt) { A.chuff?.(this.v, near); this.rail += this.v * dt; if (this.v > 3 && this.rail > 25) { this.rail = 0; A.play('rail', near); } }
}

// ---- the land: seven stretches of 80 m, the one that has gone by comes back in front -----------------------------------------------
const WAYS = { town: ['c_town0'], wood: ['c_wood0', 'c_wood1', 'c_wood0', 'c_cross0', 'c_wood1'], lake: ['c_lake0'], marsh: ['c_marsh0', 'c_marsh1'], farm: ['c_farm0'] };
export class Land {
  constructor(w, g, n = 7) {
    this.n = n; this.geo = {}; this.k = 0; this.sec = 'town'; this.w = w; this.g = g; this.snow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); this.ice = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .14, envMapIntensity: 1.2 });
    this.s = Array.from({ length: n }, () => { const a = live(new THREE.Mesh(new THREE.BufferGeometry(), this.snow)), b = live(new THREE.Mesh(new THREE.BufferGeometry(), this.ice)); a.receiveShadow = b.receiveShadow = true; g.add(a, b); return { a, b, z: 1e9 }; });
  }
  *load(names) { for (const n of names) { if (this.geo[n]) continue; const a = mono(this.w, n, null, ['s_ice']); yield; this.geo[n] = [a, mono(this.w, n, ['s_ice'])]; a.computeBoundingSphere(); this.geo[n][1]?.computeBoundingSphere(); yield; } }
  dress(s, name) { const [a, b] = this.geo[name]; s.a.geometry = a; s.b.visible = !!b; if (b) s.b.geometry = b; s.name = name; }
  pick() { const W = WAYS[this.sec]; return W[this.k++ % W.length]; }
  set(sec) { this.sec = sec; this.k = 0; for (const s of [...this.s].sort((a, b) => a.z - b.z)) this.dress(s, this.pick()); }
  move(dist, mid = 0) { const L = this.n * 80; this.s.forEach((s, i) => { const z = ((i * 80 + dist) % L + L) % L - L / 2 + mid; if (z < s.z - 1 && s.z < 1e8) this.dress(s, this.pick()); s.z = s.a.position.z = s.b.position.z = z; }); }
  shade(on) { for (const s of this.s) s.a.castShadow = on && Math.abs(s.z) < 80; }
}

// ---- animals: one geometry bent into the pictures of a movement ---------------------------------------------------------------------
const bend = (geo, f) => { const g = new THREE.BufferGeometry(), p = geo.attributes.position, P = new Float32Array(p.count * 3), o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { o[0] = p.getX(i); o[1] = p.getY(i); o[2] = p.getZ(i); f(o); P[i * 3] = o[0]; P[i * 3 + 1] = o[1]; P[i * 3 + 2] = o[2]; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', geo.attributes.color); g.setIndex(geo.index); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
const turnX = (o, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), Y = o[1] - y, Z = o[2] - z; o[1] = y + Y * c - Z * s; o[2] = z + Y * s + Z * c; };
// a gallop: legs hang straight in the model; front at z = f, hind at z = h, hip height y, knee height n
export function gallop(geo, { f = .40, h = -.42, y = .84, n = .46, N = 12, amp = .85 } = {}) {
  return Array.from({ length: N }, (_, i) => { const p = i / N * 2 * PI; return bend(geo, o => {
    if (o[1] < y && Math.abs(o[0]) > .02) { const front = Math.abs(o[2] - f) < Math.abs(o[2] - h), z = front ? f : h, q = p + (front ? 0 : 2.5) + (o[0] > 0 ? .7 : 0); if (Math.abs(o[2] - z) < y * .22) { const k = sm(y, y * .72, o[1]), knee = Math.max(0, Math.sin(q + (front ? 1.9 : 1.2))) * (front ? 1.35 : -.9) * sm(n + y * .06, n - y * .06, o[1]); turnX(o, n, z, knee); turnX(o, y, z, Math.sin(q) * amp * k); } }
    turnX(o, y, 0, Math.sin(p + .6) * .09); if (o[2] > f + y * .05 && o[1] > y) turnX(o, y * 1.05, f, .22 + Math.sin(p + .9) * -.10); o[1] += Math.max(0, Math.sin(p + 2.2)) * y * .16; }); });
}
export function flap(geo, { N = 10, lo = -.45, hi = .75, y = .95 } = {}) { // wings lie flat in the model
  return Array.from({ length: N }, (_, i) => { const p = i / N * 2 * PI, a = lo + (hi - lo) * (.5 + .5 * Math.cos(p)), b = -Math.sin(p) * .35; return bend(geo, o => { const s = Math.sign(o[0]), x = Math.abs(o[0]); if (x > .085 && o[1] > y - .09) { let X = x - .085, Y = o[1] - y; if (X > .5) { const q = X - .5, c = Math.cos(b), d = Math.sin(b); X = .5 + q * c - Y * d; Y = q * d + Y * c; } const c = Math.cos(a), d = Math.sin(a); o[0] = s * (.085 + X * c - Y * d); o[1] = y + X * d + Y * c; } o[1] += Math.sin(p) * .05; }); });
}
export class Beast { // a mesh that goes through its pictures
  constructor(g, frames, mat, s = 1) { this.f = frames; this.o = live(new THREE.Mesh(frames[0], mat)); this.o.scale.setScalar(s); this.o.castShadow = true; g.add(this.o); this.p = 0; }
  step(dt, rate) { this.p += dt * rate; const g = this.f[Math.floor(this.p * this.f.length) % this.f.length]; if (this.o.geometry !== g) this.o.geometry = g; }
}
