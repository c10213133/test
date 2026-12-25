import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './paint.js';
// The city places: models of build_streets2.py and the way they are put down for few draw calls. A Block belongs to one zone:
//   many(name, list)  copies of one model (instanced, with light versions far away)      put(name, x, y, z, r, s)  a single piece, merged by world.bake()
//   sign(text, ...)   all painted signs of the zone on one sheet, one mesh               steam(x, y, z, s)         all steam of the zone in one mesh
// Everything that glows (lanterns, bulbs, neon tubes, fire) becomes one mesh for the whole zone.
const PI = Math.PI, GLOW = new Map(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const place = (x, y, z, r = 0, s = 1) => _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(Y, r), _s.set(s, s, s));

export const glowOf = n => GLOW.get(n);
export function buildStreets(w, root) {
  const done = new Set(); for (const o of [...root.children]) { let glow = null; o.traverse(k => { if (!k.isMesh) return; const m = k.material; if (m.name === 'st_glow') { glow = k; return; } if (done.has(m)) return; done.add(m); paint(m, m.name === 'st_s' ? 'metal' : 'plain', { bump: .004 }); });
    if (glow) { GLOW.set(o.name, glow.geometry); if (glow === o) { const e = new THREE.Group(); e.name = o.name; root.add(e); o.removeFromParent(); } else glow.removeFromParent(); } }
  w.addKit(root);
}

export class Block {
  constructor(w, g, z, { warm = 0, cast = true } = {}) { this.warm = warm; this.cast = cast; /* false: no shadows from the sun or the moon, for halls and lamp-lit streets */ this.w = w; this.g = g; this.z = z; this.lit = []; this.S = []; this.fog = []; this.lists = new Map(); }
  glow(n, x, y, z, r, s) { const q = GLOW.get(n); if (q) this.lit.push([q, place(x, y, z, r, s).clone()]); }
  // the light of many lanterns, which no real lamp has to give: the same models in a material that holds a little warmth of its own
  kit(n) {
    if (!this.warm) return n; const { w } = this, id = n + '~warm', M = w.warmMats ||= {}; if (w.kit.children.some(o => o.name === id)) return id; const o = w.get(n).clone(); o.name = id;
    o.traverse(k => { if (!k.isMesh) return; const m = k.material; k.material = M[m.name] ||= Object.assign(paint(w.std({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, emissive: '#ff8c40', emissiveIntensity: this.warm }), m.name === 'st_s' ? 'metal' : 'plain', { bump: .004 }), { name: m.name + '~warm' }); }); w.kit.add(o); return id;
  }
  many(n, list, small = true, cast = this.cast) { this.w.scatter(this.kit(n), this.g, list, small, cast); for (const [x, y, z, r, s] of list) this.glow(n, x, y, z, r, s); return this; }
  put(n, x, y, z, r = 0, s = 1, small = true, flat = false) { // flat: joins the merged mesh of the zone even when it is rich (no light version, but no draw call either)
    const src = this.w.get(n); let t = 0; src.traverse(k => { if (k.isMesh) t += (k.geometry.index || k.geometry.attributes.position).count / 3; }); if (t > 900 && !flat) return this.many(n, [[x, y, z, r, s]], small); // a rich piece gets its light version even when it stands alone
    const o = this.w.get(this.kit(n)).clone(); o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.traverse(k => { if (k.isMesh) { k.castShadow = this.cast; k.receiveShadow = true; if (small) k.layers.set(1); } }); this.g.add(o); this.glow(n, x, y, z, r, s); return o; }
  col(x, z, w, d, top = 9) { this.w.col(this.z, x, z, w, d, top); return this; }
  // a painted board with a carved frame; both: readable from both sides; hang: length of the rods it hangs from
  sign(text, x, y, z, h, { bg = '#7a2430', fg = '#fbeecb', r = 0, both = false, hang = 0, frame = '#c8923c' } = {}) { this.S.push({ text, x, y, z, h, bg, fg, r, both, hang, frame }); return this; }
  steam(x, y, z, s = 1) { this.fog.push([x, y, z, s]); return this; }
  done() {
    const { w, g } = this;
    if (this.lit.length) { const L = this.lit.map(([q, m]) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, q.attributes[k]); o.setIndex(q.index); const c = o.clone().applyMatrix4(m); c.deleteAttribute('normal'); return c; }), m = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'glow' }); Object.defineProperty(m, 'emissiveIntensity', { set(v) { this.color.setScalar(v); }, get() { return this.color.r; } }); w.nightMats.push({ m, base: 1.75, min: .62 }); const o = new THREE.Mesh(mergeGeometries(L), m); o.name = 'glow'; o.userData.live = true; o.layers.set(1); g.add(o); }
    if (this.S.length) this.sheet(); if (this.fog.length) g.add(steam(this.fog));
  }
  sheet() {
    const { w, g, S } = this, RH = 128, k0 = document.createElement('canvas').getContext('2d'), F = '800 76px "Noto Sans",system-ui,sans-serif'; k0.font = F; const W = 2048; let x = 0, y = 0; const rows = new Map();
    for (const s of S) { const key = s.text + s.bg + s.fg; let c = rows.get(key); if (!c) { const n = Math.min(W, Math.ceil(k0.measureText(s.text).width) + 110); if (x + n > W) { x = 0; y += RH; } c = { x, y, n, s }; rows.set(key, c); x += n; } s.c = c; }
    const H = Math.max(256, 2 ** Math.ceil(Math.log2(y + RH))), t = w.tex(W, H, k => { for (const { x, y, n, s } of rows.values()) {
      k.save(); k.beginPath(); k.rect(x, y, n, RH); k.clip(); k.fillStyle = s.bg; k.fillRect(x, y, n, RH); let q = k.createLinearGradient(0, y, 0, y + RH); q.addColorStop(0, 'rgba(255,236,190,.30)'); q.addColorStop(.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(20,8,40,.42)'); k.fillStyle = q; k.fillRect(x, y, n, RH);
      for (let i = 0; i < n / 9; i++) { const a = (i * 73.7) % n, b = (i * 41.3) % RH; k.strokeStyle = i % 2 ? 'rgba(255,240,210,.07)' : 'rgba(20,10,30,.10)'; k.lineWidth = 3 + i % 5; k.beginPath(); k.moveTo(x + a, y + b); k.lineTo(x + a + 30 + i % 40, y + b + (i % 7) - 3); k.stroke(); } // brush strokes
      k.strokeStyle = s.fg; k.globalAlpha = .85; k.lineWidth = 4; k.strokeRect(x + 13, y + 13, n - 26, RH - 26); k.lineWidth = 2; k.strokeRect(x + 20, y + 20, n - 40, RH - 40); k.fillStyle = s.fg; for (const [a, b] of [[13, 13], [n - 13, 13], [13, RH - 13], [n - 13, RH - 13]]) { k.save(); k.translate(x + a, y + b); k.rotate(PI / 4); k.fillRect(-8, -8, 16, 16); k.restore(); } k.globalAlpha = 1;
      k.font = F; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = 'rgba(15,5,25,.55)'; k.fillText(s.text, x + n / 2 + 3, y + RH / 2 + 9); q = k.createLinearGradient(0, y + 30, 0, y + 100); q.addColorStop(0, '#fffdf2'); q.addColorStop(1, s.fg); k.fillStyle = q; k.fillText(s.text, x + n / 2, y + RH / 2 + 5); k.restore(); } }); t.colorSpace = THREE.SRGBColorSpace;
    const P = [], FR = [], col = (q, c) => { const n = q.attributes.position.count, a = new Float32Array(n * 3), b = new THREE.Color(c), p = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < n; i++) { const l = (.86 + .22 * N.getY(i)) * (N.getZ(i) < -.5 ? .6 : 1); a.set([b.r * l, b.g * l, b.b * l], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
    for (const s of S) { const { c } = s, W1 = s.h * c.n / RH, d = .05, fw = Math.min(.07, s.h * .13), M4 = place(s.x, s.y, s.z, s.r).clone(), add = (q, cc) => FR.push(col(q, cc).applyMatrix4(M4));
      for (const f of s.both ? [0, 1] : [0]) { const q = new THREE.PlaneGeometry(W1, s.h), u = q.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (c.x + 1 + u.getX(i) * (c.n - 2)) / W, 1 - (c.y + 1 + (1 - u.getY(i)) * (RH - 2)) / H); q.translate(0, 0, d); if (f) q.rotateY(PI); P.push(q.applyMatrix4(M4)); }
      add(new THREE.BoxGeometry(W1, s.h, d * 1.7), s.bg); for (const a of [-1, 1]) { add(new THREE.BoxGeometry(W1 + fw * 2.6, fw, .15).translate(0, a * (s.h / 2 + fw * .4), 0), s.frame); add(new THREE.BoxGeometry(fw, s.h + fw, .14).translate(a * (W1 / 2 + fw * .4), 0, 0), s.frame); add(new THREE.OctahedronGeometry(fw * .95).translate(a * (W1 / 2 + fw * 1.4), s.h / 2 + fw * .4, 0), s.frame); if (s.hang) add(new THREE.BoxGeometry(.03, s.hang, .03).translate(a * W1 * .38, s.h / 2 + s.hang / 2, 0), '#4a4b52'); } }
    const m = w.std({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .32, roughness: .62 }); w.nightMats.push({ m, base: .62, min: .35 }); const o = new THREE.Mesh(mergeGeometries(P), m); o.receiveShadow = true; o.layers.set(1); o.name = 'signs'; g.add(o);
    const f = new THREE.Mesh(mergeGeometries(FR.map(q => q.index ? q.toNonIndexed() : q)), this.w.std({ vertexColors: true, roughness: .6 })); f.castShadow = f.receiveShadow = true; f.layers.set(1); g.add(f);
  }
}

// rising steam: eight soft puffs for each pot, drawn as points
export function steam(L) {
  const N = 8, p = new Float32Array(L.length * N * 3), a = new Float32Array(L.length * N * 2); L.forEach(([x, y, z, s], i) => { for (let k = 0; k < N; k++) { p.set([x, y, z], (i * N + k) * 3); a.set([k / N + i * .37 % 1, s], (i * N + k) * 2); } });
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('aS', new THREE.BufferAttribute(a, 2)); q.computeBoundingSphere(); q.boundingSphere.radius += 2;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 500 }, c: { value: new THREE.Color('#e9dfd2') } },
    vertexShader: 'attribute vec2 aS;uniform float t,h;varying float k;void main(){float f=fract(aS.x+t*.22);vec3 q=position;q.y+=f*1.35*aS.y;q.x+=sin(f*5.+aS.x*20.)*.13*f*aS.y+f*f*.25;q.z+=cos(f*4.+aS.x*31.)*.10*f*aS.y;vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(h*.22,h*(.10+.34*f)*aS.y/max(.6,-v.z));k=smoothstep(0.,.15,f)*(1.-f)*smoothstep(1.2,3.,-v.z);}',
    fragmentShader: 'uniform vec3 c;varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=1.-r*r;gl_FragColor=vec4(c,a*a*k*.20);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(q, m); o.renderOrder = 5; o.layers.set(1); o.userData.live = true; o.name = 'steam'; o.onBeforeRender = r => { m.uniforms.t.value = performance.now() / 1000 % 1000; m.uniforms.h.value = r.domElement.height; }; return o;
}

const sides = [1, -1], _c = new THREE.Color();

// a floor of separate tiles in one mesh; colour(i, j) gives the tile's colour, the darker floor below shows as joints
export function tiles(w, g, x0, x1, z0, z1, size, colour, y = .006, rough = .55, kind = 'plain', { tint = null, joint = .018 } = {}) {
  const nx = Math.round((x1 - x0) / size), nz = Math.round((z1 - z0) / size), P = [], N = [], K = [], I = [], c = new THREE.Color(), e = size * joint; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = colour(i, j, x0 + (i + .5) * size, z0 + (j + .5) * size); if (!q) continue; const o = P.length / 3, a = x0 + i * size + e, b = a + size - 2 * e, d = z0 + j * size + e, f = d + size - 2 * e; P.push(a, y, d, b, y, d, b, y, f, a, y, f); I.push(o, o + 2, o + 1, o, o + 3, o + 2); c.set(q).multiplyScalar(.90 + .2 * r()); for (let k = 0; k < 4; k++) { const v = .95 + .1 * r(); N.push(0, 1, 0); _c.copy(c).multiplyScalar(v); tint?.(_c, k === 1 || k === 2 ? b : a, k > 1 ? f : d); K.push(_c.r, _c.g, _c.b); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); q.setIndex(I); const m = new THREE.Mesh(q, paint(w.std({ vertexColors: true, roughness: rough }), kind, { bump: .008 })); m.receiveShadow = true; g.add(m); return m;
}



// ================= the first day =================
const H_ = PI / 2;
export function restRoom(w, g, z) { // the airport lounge
  const B = new Block(w, g, z, { cast: false }), cf = w.std({ color: '#fff6e6', emissive: '#ffe9c4', emissiveIntensity: .85 }); w.box(g, 0, 5.02, 0, 33.6, .04, 16.6, w.std({ color: '#f1ece2', emissive: '#14120f', roughness: .9 }), false); for (const q of [-6, -2, 2, 5.6]) w.box(g, 0, 4.98, q, 32, .03, .16, cf, false); { const wd = paint(w.std({ color: '#b98a56', roughness: .6 }), 'wood'); for (let x = -16; x <= 16; x += 4) w.box(g, x, 4.93, 0, .10, .16, 16.4, wd, false); } B.many('mullion', [-16, -12, -8, -4, 0, 4, 8, 12, 16].map(x => [x, 0, -8]), false); B.many('panelW', [[-14, 0, 8.05, PI], [-4.6, 0, 8.05, PI], [4.6, 0, 8.05, PI], [14, 0, 8.05, PI], [-16.85, 0, 6, PI / 2], [-16.85, 0, 2, PI / 2], [-16.85, 0, -2, PI / 2], [-16.85, 0, -6, PI / 2], [16.85, 0, 6, -PI / 2], [16.85, 0, 2, -PI / 2], [16.85, 0, -2, -PI / 2], [16.85, 0, -6, -PI / 2]], false);
  // polished stone from the door to the bars and along the counters; carpet with long waves under the seats
  tiles(w, g, -16.8, 16.8, -8, 8.2, .9, (i, j) => { const q = (i * 7 + j * 13 + i * j * 5) % 11; return q < 2 ? '#d8cab2' : q < 6 ? '#e8decb' : '#e2d6c1'; }, .012, .3, 'skin', { joint: .008 });
  { const rug = (x, q, a, b, c, d) => { for (const [k, col, y] of [[0, c, .016], [.12, '#efe6d4', .019], [.2, c, .022], [.62, d, .025]]) { const m = w.floor(g, x, q, a - k * 2, b - k * 2, null, 1, y, { color: col, roughness: .95 }); paint(m.material, 'skin', { scale: .5, bump: .004 }); } }; rug(-5.2, -3.4, 5, 6, '#3f7478', '#5b8f90'); rug(3.8, -3.4, 5, 6, '#b8674a', '#cf8a66'); rug(10, -3.2, 4, 5.6, '#4a5a78', '#6a7c9a'); rug(-10.9, -5.2, 4, 3.6, '#a8843c', '#c8a45c'); } // an island of colour under every group
  { const X = [-6.6, -4.9, -1.2, .5, 4.2, 5.9]; B.many('chairB', X.map(x => [x, 0, .15, 0])); X.forEach(x => B.col(x, .15, 1.05, 1.05, .5)); B.many('loTable', [[-5.75, 0, .2], [-.35, 0, .2, 1], [5.05, 0, .2, 2]]); [[-4.9, 'traveller', 31], [.5, 'officelady', 32], [4.2, 'officeman', 33]].forEach(([x, job, seed]) => { const p = w.person(g, x, .15, 0, { job, act: 'sit', hands: ['relax', 'relax'], props: [], seed }, -.28); p.still = p.flat = true; }); } // seats along the way, facing the bars
  [['barWine', -9, 'Cocktail bar', '#6a2028'], ['barTea', 0, 'Bubble tea', '#7a4e26'], ['barFish', 9, 'Sushi bar', '#1f6068']].forEach(([n, x, t, c]) => { B.put(n, x, 0, 5.6, PI); B.sign(t, x, 3.62, 7.28, .7, { bg: c, r: PI }); for (const s of sides) B.col(x + s * 1.9, 4.65, .42, .42, .8); });
  B.many('chairA', [[-6, 0, -5.4, 0], [-4.4, 0, -1.4, PI], [3, 0, -5.4, 0], [4.6, 0, -1.4, PI], [-11.6, 0, -5.6, .5], [9.0, 0, -5.0, .4], [-13.9, 0, 3.0, H_], [10.4, 0, -1.2, PI]]); B.many('chairB', [[-4.4, 0, -5.4, 0], [-6, 0, -1.4, PI], [4.6, 0, -5.4, 0], [3, 0, -1.4, PI], [-9.8, 0, -6, -.2], [10.6, 0, -5.2, -.3], [-13.9, 0, 4.6, H_], [9.0, 0, -1.3, PI]]); B.many('loTable', [[-5.2, 0, -3.4, .3], [3.8, 0, -3.4, 1.2], [-10.7, 0, -4.2, 2], [9.8, 0, -3.2, .5]]); B.col(9.8, -3.2, .95, .95, .45); for (const [x, q] of [[9, -5], [10.6, -5.2], [-13.9, 3], [-13.9, 4.6], [10.4, -1.2], [9, -1.3]]) B.col(x, q, 1.05, 1.05, .5); for (const x of [-5.2, 3.8]) B.col(x, -3.4, .95, .95, .45); B.col(-10.7, -4.2, .95, .95, .45).col(-11.6, -5.6, 1.1, 1.1, .5).col(-9.8, -6, 1.1, 1.1, .5);
  B.many('bigPlant', [[-14.6, 0, -6.6], [9.4, 0, -6.8]]); B.many('palmPot', [[-15.8, 0, 6.9, 1], [-4.5, 0, 7.1, 2], [4.5, 0, 7.1, 3], [15.8, 0, 6.9, 4], [.2, 0, -6.9, 5], [15.9, 0, -6.9, 2], [-1.0, 0, -5.4, 3], [-7.6, 0, -6.9, 4], [6.9, 0, -1.3, 1]]); for (const [x, q] of [[-1, -5.4], [-7.6, -6.9], [6.9, -1.3]]) B.col(x, q, .7, .7, 1.2); for (const [x, q] of [[-15.8, 6.9], [15.8, 6.9], [.2, -6.9]]) B.col(x, q, .7, .7, 1.2);
  B.put('infoDesk', 13.4, 0, -4.6, 0); B.put('bags', -7.6, 0, -4.4, .6); B.put('bags', 7.0, 0, -4.7, 2); B.put('depBoard', 6.6, 4.85, .2, -PI / 2, .9); B.put('depBoard', 6.8, 4.85, .2, PI / 2, .9); B.sign('Bangkok 10:05', 13.4, 3.2, -7.3, .62, { bg: '#1c2a34', fg: '#ffcf80', hang: 1.3 }); B.col(7, -4.7, 1.4, .6, .8);
  B.put('benchS', 15.7, 0, .9, -PI / 2); B.col(15.7, .9, .8, 3); B.put('bags', 1.6, 0, -5.4, .4); B.col(1.6, -5.4, 1.4, .6, .8);
  B.many('apron', [[-8, -6, -20, .3], [14, -6, -24, -.4]], false); B.done();
}
