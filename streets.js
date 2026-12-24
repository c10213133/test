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
function steam(L) {
  const N = 8, p = new Float32Array(L.length * N * 3), a = new Float32Array(L.length * N * 2); L.forEach(([x, y, z, s], i) => { for (let k = 0; k < N; k++) { p.set([x, y, z], (i * N + k) * 3); a.set([k / N + i * .37 % 1, s], (i * N + k) * 2); } });
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('aS', new THREE.BufferAttribute(a, 2)); q.computeBoundingSphere(); q.boundingSphere.radius += 2;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 500 }, c: { value: new THREE.Color('#e9dfd2') } },
    vertexShader: 'attribute vec2 aS;uniform float t,h;varying float k;void main(){float f=fract(aS.x+t*.22);vec3 q=position;q.y+=f*1.35*aS.y;q.x+=sin(f*5.+aS.x*20.)*.13*f*aS.y+f*f*.25;q.z+=cos(f*4.+aS.x*31.)*.10*f*aS.y;vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(h*.22,h*(.10+.34*f)*aS.y/max(.6,-v.z));k=smoothstep(0.,.15,f)*(1.-f)*smoothstep(1.2,3.,-v.z);}',
    fragmentShader: 'uniform vec3 c;varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=1.-r*r;gl_FragColor=vec4(c,a*a*k*.20);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(q, m); o.renderOrder = 5; o.layers.set(1); o.userData.live = true; o.name = 'steam'; o.onBeforeRender = r => { m.uniforms.t.value = performance.now() / 1000 % 1000; m.uniforms.h.value = r.domElement.height; }; return o;
}

const sides = [1, -1], _c = new THREE.Color(), WARM = new THREE.Color('#a5744a');
// ================= Yaowarat: shophouses, carts under lanterns, a painted gate at the far end =================
export function yaowarat(w, g, z, box) {
  const B = new Block(w, g, z, { warm: .03, cast: false }), SH = ['shHerb', 'shShut', 'shGold', 'shTea', 'shCafe', 'shGear'], by = {}; const row = [[2, 0, 3, 4, 2, 1, 0, 3, 2, 4, 1, 1, 3, 0, 2], [3, 1, 2, 0, 4, 3, 2, 1, 0, 2, 3, 1, 1, 4, 3]];
  sides.forEach((s, k) => row[k].forEach((n, i) => (by[SH[n]] ||= []).push([s * 7.7, 0, 28 - i * 4.86, -s * PI / 2]))); [['shTea', -9.72], ['shGold', -4.86], ['shHerb', 0], ['shCafe', 4.86], ['shShut', 9.72]].forEach(([n, x]) => by[n].push([x, 0, -46, 0])); for (const n in by) B.many(n, by[n], false, false); // at night the lamps leave no room for the moon's shadows
  B.put('neCarp', 0, 17.5, -49.6, 0, 5, false); B.put('gateway', 0, 0, -28.2, 0, 1, false); for (const x of [-6.2, -4.75, 4.75, 6.2]) B.col(x, -28.2, 1.1, 1.1); B.sign('Lantern Street', 0, 7.7, -27.72, .8, { bg: '#1f4a6a', fg: '#ffd76a' });
  const CT = [[-4.9, 8, 1, 'ctWok', 'Pepper noodle cart', '#8e2a20', 1.05], [4.9, 0, -1, 'ctGrill', 'Crispy oyster pan', '#1f5f5a', .8], [-4.9, -10, 1, 'ctNut', 'Charcoal toast', '#6a3a1c', .4], [4.9, -18, -1, 'ctFruit', 'Fresh lime juice', '#2f5f2a', 0], [4.9, 12, -1, 'ctNut', 'Roast chestnuts', '#6a3a1c', .8], [-4.9, -22, 1, 'ctSoup', 'Fish ball soup', '#2a4a78', 1.1]];
  const C = {}; for (const [x, q, s, n, t, c, st] of CT) { (C[n] ||= []).push([x, 0, q, s * PI / 2]); B.col(x + s * .12, q, 1.75, 2.7); B.sign(t, x + s * .72, n === 'ctNut' ? 3.05 : 2.84, q, .36, { bg: c, r: s * PI / 2, hang: 0 }); if (st) { B.steam(x, 1.05, q + .55, st); B.steam(x, 1.05, q - .1, st * .8); } } for (const n in C) B.many(n, C[n]);
  const TS = [[-5.2, 3.4], [-5.2, .2], [5.2, 6], [5.2, -6], [5.2, -9.6], [-5.2, -15.6], [5.2, -24]]; B.many('tableset', TS.map(([x, q]) => [x, 0, q, q])); TS.forEach(a => { B.col(a[0], a[1], 1.75, 1.75, .75); }); B.steam(-5.2, .8, 3.4, .5); B.steam(5.2, .8, -6, .5); B.steam(-5.2, .8, -15.6, .5);
  B.put('tukB', 4.7, 0, 18.4, .12); B.col(4.7, 18.4, 1.6, 2.8, 2); B.put('tukB', -3.6, 0, -31.6, PI / 2 + .1); B.col(-3.6, -31.6, 2.8, 1.6, 2); const MP = [[-5.6, 12.6, 1.35], [-5.6, 11.8, 1.5], [5.7, -13.4, -1.4], [5.7, -12.6, -1.25], [-5.7, -5.4, 1.5], [5.7, 3.4, -1.5]]; B.many('moped', MP.map(([x, q, r]) => [x, 0, q, r])); MP.forEach(([x, q]) => B.col(x, q, 1.7, .7, 1));
  B.put('boxes_', -5.9, 0, 15.6, PI / 2); B.col(-5.9, 15.6, .8, 1.6, .9); B.put('boxes_', 5.9, 0, -21.4, -PI / 2); B.col(5.9, -21.4, .8, 1.9, .9); B.put('shrine', 6.05, 0, 9.0, -PI / 2); B.col(6.05, 9.0, .9, 1, 2); B.put('shrine', -6.05, 0, -12.6, PI / 2); B.col(-6.05, -12.6, .9, 1, 2);
  const PO = [[6.15, 15.85, PI], [-6.15, 6.1, 0], [6.15, -3.6, PI], [-6.15, -18.2, 0]]; B.many('pole', PO.map(([x, q, r]) => [x, 0, q, r]), false, false); PO.forEach(([x, q]) => B.col(x, q, .42, .42));
  { const W = []; for (const s of sides) for (let i = 0; i < 5; i++) W.push([s * 6.2, 6.9 - (i % 2) * .5, 20 - i * 12, PI / 2]); W.push([0, 7.1, 15.85, 0], [0, 6.8, -13.3, .25]); B.many('wires', W, true, false); }
  { const R = [], G = [], ln = []; for (let i = 0; i < 8; i++) { const q = 19 - i * 5.6; ln.push([0, 8.45, q, 13, .025, .025]); for (let k = 0; k < 6; k++) (i % 3 === 1 ? G : R).push([-5 + k * 2, 8.15 - .55 * Math.sin((k + .5) / 6 * PI), q, k, .95 + (k * 7 + i) % 3 * .1]); } box(g, w.std({ color: '#2b2630', roughness: .7 }), ln, null, false); B.many('lantR', R, true, false); B.many('lantG', G, true, false); }
  { const NE = ['neCarp', 'neBowl', 'neMoon', 'neLotus', 'neTea'], N = {}; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, n = NE[(i * 3) % 5]; (N[n] ||= []).push([s * 5.75, 4.55 + (i % 3) * .5 + (i % 4 === 0 ? 1.7 : 0), 14.4 - i * 3.4, s > 0 ? 0 : PI, i % 4 === 0 ? 1.25 : .95]); } for (const n in N) B.many(n, N[n], true, false); }
  { const L = []; for (let i = 0; i < 46; i++) for (const s of sides) L.push([s * 3.78, .045, 25 - i * 1.3, .16, .09, 1.28]); box(g, paint(w.std({ color: '#fff', roughness: .8 }), 'stone', { scale: 1.2 }), L, ['#e8e0cc', '#e8e0cc', '#b8483a', '#b8483a'], false); } // the painted kerb
  // the ground is half of the picture: patched asphalt, patterned pavements, a crossing, lids and wet spots
  const tint = (c, x, q) => { const a = ((19 - q) / 5.6 % 1 + 1) % 1, d = Math.min(a, 1 - a) * 5.6; c.lerp(WARM, (.05 + .20 * Math.exp(-d * d / 3)) * (1 - Math.min(1, Math.abs(x) / 9) * .4) * (q > -30 && q < 24 ? 1 : .4)); }; // the rows of lanterns leave warm light on the ground
  tiles(w, g, -3.68, 3.68, -36, 26, .92, (i, j) => ['#404149', '#45464e', '#3e3f48', '#43444c', '#484a52', '#404149', '#4a494f'][((i >> 2) * 7 + (j >> 2) * 13) % 7], .03, .8, 'concrete', { tint, joint: 0 });
  for (const s of sides) tiles(w, g, s > 0 ? 3.9 : -7.5, s > 0 ? 7.5 : -3.9, -36, 27, .6, (i, j) => { const a = (i + j) % 4, b = ((i - j) % 4 + 4) % 4; return a === 0 && b === 0 ? '#b98a4a' : a === 0 || b === 0 ? '#7d4a42' : (i + j) % 2 ? '#978a78' : '#877b6e'; }, .03, .8, 'concrete', { tint });
  box(g, w.std({ color: '#cfc8b4', roughness: .7 }), Array.from({ length: 9 }, (_, i) => [-3 + i * .75, .04, 13.4, .42, .012, 2.6]), null, false); box(g, w.std({ color: '#c8a23c', roughness: .7 }), Array.from({ length: 13 }, (_, i) => [0, .04, 9 - i * 3.1, .12, .012, 1.5]), null, false);
  B.many('manhole', [[1.7, .03, 17], [-2.1, .03, 6], [2.2, .03, -7.5], [-1.4, .03, -20]]);
  B.done(); return B;
}

// a floor of separate tiles in one mesh; colour(i, j) gives the tile's colour, the darker floor below shows as joints
export function tiles(w, g, x0, x1, z0, z1, size, colour, y = .006, rough = .55, kind = 'plain', { tint = null, joint = .018 } = {}) {
  const nx = Math.round((x1 - x0) / size), nz = Math.round((z1 - z0) / size), P = [], N = [], K = [], I = [], c = new THREE.Color(), e = size * joint; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = colour(i, j, x0 + (i + .5) * size, z0 + (j + .5) * size); if (!q) continue; const o = P.length / 3, a = x0 + i * size + e, b = a + size - 2 * e, d = z0 + j * size + e, f = d + size - 2 * e; P.push(a, y, d, b, y, d, b, y, f, a, y, f); I.push(o, o + 2, o + 1, o, o + 3, o + 2); c.set(q).multiplyScalar(.90 + .2 * r()); for (let k = 0; k < 4; k++) { const v = .95 + .1 * r(); N.push(0, 1, 0); _c.copy(c).multiplyScalar(v); tint?.(_c, k === 1 || k === 2 ? b : a, k > 1 ? f : d); K.push(_c.r, _c.g, _c.b); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); q.setIndex(I); const m = new THREE.Mesh(q, paint(w.std({ vertexColors: true, roughness: rough }), kind, { bump: .008 })); m.receiveShadow = true; g.add(m); return m;
}

// ================= Tor Kor: a tiled hall under green trusses, every counter with its own trade =================
export function torkor(w, g, z) {
  const B = new Block(w, g, z, { cast: false }), X = [-12.4, -9.2, -6, 6, 9.2, 12.4], K = {}, add = (n, x, q, r) => (K[n] ||= []).push([x, 0, q, r]), rows = [[4.7, 0, 'tkDurian tkCitrus tkDurian tkCitrus tkTropic tkCitrus'], [1.7, PI, 'tkCurry tkCurry tkDry tkFlower tkFlower tkVeg'], [-3.2, 0, 'tkVeg tkVeg tkFlower tkCitrus tkTropic tkTropic'], [-6.2, PI, 'tkFish tkGrill tkFish tkDry tkDry tkFish']];
  for (const [q, r, n] of rows) n.split(' ').forEach((k, i) => add(k, X[i], q, r)); add('tkCitrus', 0, 4.3, 0); add('tkCitrus', 0, 1.7, PI); for (const n in K) B.many(n, K[n]); B.steam(-8.6, 1.05, -6.2, 1); B.steam(-9.4, 1.05, -6.2, .8); B.steam(-12.4, 1.15, 1.6, .7); B.steam(-9.2, 1.15, 1.6, .7);
  B.many('hallrib', [-18, -12, -6, 0, 6, 12, 18].map(x => [x, .28, 0]), false); B.many('hlamp', [-15, -9, -3, 3, 9, 15].flatMap(x => [[x, 5.7, 7.6], [x, 5.7, -.7], [x, 5.7, -8.6]])); B.many('tkCol', [[-3, 9.2], [3, 9.2], [-15.4, 6.9], [15.4, 6.9], [-15.4, -7.8], [15.4, -7.8]].map(a => [a[0], 0, a[1]]), false);
  [['Durian house', -9.2, 3.29, 0, '#5f5a18'], ['Orchard fruit', 9.2, 3.29, 0, '#2f6a34'], ['Sweet mango', 9.2, -4.61, 0, '#a8620c'], ['Herbs and greens', -9.2, -4.61, 0, '#1f6a5f'], ['Grilled river prawns', -9.2, -4.79, PI, '#9a3420'], ['Tropical sweets', 9.2, -4.79, PI, '#7a305a'], ['Rice and curry', -9.2, 3.11, PI, '#6a3f22'], ['Fresh juice', 0, 3.09, 0, '#b04420'], ['Fresh juice', 0, 2.91, PI, '#b04420'], ['Daily flowers', 9.2, 3.11, PI, '#a03a5a']].forEach(a => B.sign(a[0], a[1], 3.35, a[2], .62, { bg: a[4], r: a[3], hang: 1.9 })); B.sign('Good food hall', -5.2, 4.75, -10.85, .95, { bg: '#1f5f40' }).sign('To the weekend market', 18.6, 4.2, 3.6, .66, { bg: '#2b2a33', r: -PI / 2 });
  tiles(w, g, -19, 19, -11, 11, 1, (i, j, x, q) => { const aisle = Math.abs(q - 7.6) < 1 || Math.abs(q + .75) < 1 || Math.abs(q + 9) < 1; return aisle ? ((i + j) % 4 === 0 ? '#4a7a6c' : (i + j) % 2 ? '#b3a27c' : '#a38f68') : (i + j) % 2 ? '#857c6a' : '#766d5c'; }, .012);
  B.many('tableset', [[-1.6, 0, -7.8, .3], [1.8, 0, -8.6, 1.1], [12.5, 0, 8.4, .5]]); B.many('boxes_', [[-16.7, 0, 9.3, PI / 2], [17, 0, -4.6, -PI / 2], [3.6, 0, 10, PI]]); B.col(17, -4.6, .8, 1.9, .9).col(3.6, 10, 1.9, .8, .9); B.done();
}

// ================= Talat Noi: the machine lane =================
export function talat(w, g, z) {
  const B = new Block(w, g, z), names = ['shGear', 'shHerb', 'shShut', 'shCafe', 'shGear', 'shTea', 'shShut'], by = {}, add = (n, a) => (by[n] ||= []).push(a);
  for (let i = 0; i < 10; i++) { const q = 19.4 - i * 4.86; add(names[i % 7], [-4.7, 0, q, PI / 2]); if (!(q < -1.6 && q > -13)) add(names[(i * 3 + 3) % 7], [4.7, 0, q, -PI / 2]); } add('shCafe', [10.9, 0, -13.2, 0]); add('shHerb', [-4.86, 0, 26.6, PI]); add('shTea', [0, 0, 26.6, PI]); add('shGear', [4.86, 0, 26.6, PI]); add('shShut', [6.1, 0, -13.2, 0]); add('shHerb', [10.9, 0, -1.2, PI]); for (const n in by) B.many(n, by[n], false);
  const LA = [], WL = [], WI = []; for (let i = 0; i < 6; i++) { const q = 15 - i * 7; if (i % 2) WL.push([0, 6.1, q, .06 * i]); else for (let k = 0; k < 4; k++) LA.push([-2.7 + k * 1.8, 6.2 - .3 * Math.sin((k + .5) / 4 * PI), q, k, .8]); } for (const s of sides) for (let i = 0; i < 4; i++) WI.push([s * 4.1, 7.2 - (i % 2) * .5, 14 - i * 12, PI / 2]); B.many('lantR', LA).many('washline', WL, true, false).many('wires', WI, true, false);
  B.many('bougain', [[-4.55, 6.6, 12.2, PI / 2, 1.3], [4.55, 6.6, 7.1, -PI / 2, 1.2], [-4.55, 6.5, -7.4, PI / 2, 1.4], [-3.4, 7.6, -25.05, 0, 1.5], [3.6, 7.6, -25.05, 0, 1.3], [13.55, 5.8, -11, -PI / 2, 1.5], [13.55, 5.8, -3.6, -PI / 2, 1.3], [4.55, 6.4, -12.6, -PI / 2, 1.3], [4.55, 6.4, -1.8, -PI / 2, 1.3], [-4.55, 6.6, 12.9, PI / 2, 1], [4.55, 6.6, 6.5, -PI / 2, .9]], true, false);
  [['Gears and springs', -3.0, 14, '#3a3d44'], ['Anchor Tea Room', 3.0, 11.5, '#1f6a64'], ['Old engines', -3.0, -4.6, '#7a4428'], ['River Lane 9', 3.0, 1.6, '#6a1c26'], ['Uncle Fix-It', -3.0, 4.4, '#2f4f85']].forEach(a => B.sign(a[0], a[1], 3.35, a[2], .40, { bg: a[3], r: a[1] < 0 ? PI / 2 - .5 : .5 - PI / 2, both: true, hang: .5 }));
  tiles(w, g, -3.8, 3.8, -25, 24, .76, (i, j) => (i === 0 || i === 9) ? '#8f8678' : ['#b8a78c', '#a89880', '#c2b196', '#9c8d78'][(i * 5 + j * 3 + (i * j) % 4) % 4], .012, .75); tiles(w, g, 3.8, 13.6, -12.2, -2.2, .76, (i, j) => ['#b8a78c', '#a89880', '#c2b196', '#9c8d78'][(i * 3 + j * 5 + (i * j) % 3) % 4], .012, .75);
  return B;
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
