import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './paint.js';
// The city places: models of build_streets2.py and the way they are put down for few draw calls. A Block belongs to one zone:
//   many(name, list)  copies of one model (instanced, with light versions far away)      put(name, x, y, z, r, s)  a single piece, merged by world.bake()
//   sign(text, ...)   all painted signs of the zone on one sheet, one mesh               steam(x, y, z, s)         all steam of the zone in one mesh
// Everything that glows (lanterns, bulbs, neon tubes, fire) becomes one mesh for the whole zone.
const PI = Math.PI, GLOW = new Map(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const place = (x, y, z, r = 0, s = 1) => _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(Y, r), _s.set(s, s, s));

export function buildStreets(w, root) {
  const done = new Set(); for (const o of [...root.children]) { let glow = null; o.traverse(k => { if (!k.isMesh) return; const m = k.material; if (m.name === 'st_glow') { glow = k; return; } if (done.has(m)) return; done.add(m); paint(m, m.name === 'st_s' ? 'metal' : 'skin', { scale: .4, bump: .004 }); });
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
  put(n, x, y, z, r = 0, s = 1, small = true) {
    const src = this.w.get(n); let t = 0; src.traverse(k => { if (k.isMesh) t += (k.geometry.index || k.geometry.attributes.position).count / 3; }); if (t > 900) return this.many(n, [[x, y, z, r, s]], small); // a rich piece gets its light version even when it stands alone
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

// ================= Chatuchak =================
export function chatu(w, g, z, SL, LN, sp, tarps) {
  const B = new Block(w, g, z); for (const n in SL) B.many(n, SL[n], true, false); /* they stand in the shade of the cloths */ B.many('ckTable', sp.map(([x, q], i) => [x, 0, q, z.taste && i < 0 ? PI : 0]));
  B.many('tarpA', tarps.filter((_, i) => i % 2)); B.many('tarpB', tarps.filter((_, i) => i % 2 === 0));
  tiles(w, g, -16.2, 16.2, -15, 18, .6, (i, j, x, q) => LN.some(l => x > l[0] && x < l[1] && q > l[2] && q < l[3]) ? ['#c9ab82', '#bb9a72', '#d3b88f', '#b58f6a', '#c2a27c'][(i * 7 + j * 3 + (i * j) % 5) % 5] : null, .012, .8);
  return B;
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
export function station(w, g, z) {
  const B = new Block(w, g, z); w.train = new THREE.Group(); g.add(w.train); w.train.userData.rig = true; const lit = []; for (const [n, x] of [['hsCar', -25.4], ['hsCar', 0], ['hsNose', 25.4], ['hsCar', -50.8]]) { const o = w.get(n).clone(); o.position.set(x, -.3, -6.7); o.traverse(k => { if (k.isMesh) k.castShadow = k.receiveShadow = true; }); w.train.add(o); B.glow(n, x, -.3, -6.7, 0, 1); }
  const X = [-40, -30, -20, -10, 0, 10, 20, 30, 40]; B.many('stCol', X.map(x => [x, 0, 4.9]), false); B.many('stRoof', X.map(x => [x, .02, .5, PI]), false, false); X.forEach(x => B.col(x, 4.9, .8, .8));
  tiles(w, g, -45, 45, -3.5, 6.5, 1, (i, j) => j === 0 ? '#e0a92e' : j === 1 ? '#6d7a80' : (i + j) % 6 === 0 ? '#8fa39e' : (i % 3 === 0 && j % 3 === 0) ? '#bda888' : (i + j) % 2 ? '#bdb6a4' : '#aea794', .008, .42);
  B.put('infoDesk', -11, 0, 3.6, PI); B.many('benchS', [[-1.4, 0, 5.6, PI], [7.9, 0, 5.6, PI], [17, 0, 5.6, PI]]); B.many('bags', [[4, 0, 2.6, .3], [19.5, 0, 1, 1.4], [-24.2, 0, 3.4, 2.4], [6.1, 0, 5.3, PI]]); B.col(-24.2, 3.4, 1.4, 1.2, .8).col(6.1, 5.3, 1.2, .6, .8);
  B.put('ticketM', -17.4, 0, 5.6, PI); B.put('vending', 22.6, 0, 6.1, PI); B.put('vending', -5, 0, 6.1, PI); B.put('shopCafe', 13, 0, 5.85, PI); B.put('shopHall', -27.2, 0, 5.85, PI); B.put('shopHall', 34, 0, 5.85, PI); B.col(22.4, 5.9, 2.6, 1).col(-5.2, 5.9, 2.6, 1).col(13, 5.4, 5, 1.2).col(-26.8, 5.6, 5.2, 1.6);
  B.many('palmPot', [[-21.6, 0, 5.4, 1], [2.9, 0, 5.4, 2], [26.6, 0, 4.6, 3], [-13.9, 0, 5.4, 4]]); for (const x of [-21.6, 2.9, 26.6, -13.9]) B.col(x, 5.3, .7, .7, 1.2); B.put('depBoard', 2.6, 5.75, 1.2, -PI / 2, .9); B.put('depBoard', -14.6, 5.75, 1.2, -PI / 2, .9); B.put('depBoard', -14.4, 5.75, 1.2, PI / 2, .9);
  B.sign('Tickets & information', -11, 3.3, 5.0, .6, { bg: '#1f6a70', r: PI, hang: 2.2 }).sign('Car 7', 10.4, 3.4, -3.2, .5, { bg: '#c04a20', hang: 2.2 }).sign('Car 7', 10.4, 3.4, -3.34, .5, { bg: '#c04a20', r: PI }).sign('Departs 06:05', -14.75, 2.75, 1.2, .5, { bg: '#1c2a34', fg: '#ffcf80', r: -PI / 2 });
  B.done();
}
export function restRoom(w, g, z) { // the airport lounge
  const B = new Block(w, g, z, { cast: false }), cf = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) cf.push([-14 + i * 4, 4.96, -6 + j * 4]); B.many('coffer', cf, false, false); B.many('mullion', [-16, -12, -8, -4, 0, 4, 8, 12, 16].map(x => [x, 0, -8]), false); B.many('panelW', [[-14, 0, 8.05, PI], [-4.6, 0, 8.05, PI], [4.6, 0, 8.05, PI], [14, 0, 8.05, PI], [-16.85, 0, 6, PI / 2], [-16.85, 0, 2, PI / 2], [-16.85, 0, -2, PI / 2], [-16.85, 0, -6, PI / 2], [16.85, 0, 6, -PI / 2], [16.85, 0, 2, -PI / 2], [16.85, 0, -2, -PI / 2], [16.85, 0, -6, -PI / 2]], false);
  tiles(w, g, -16.8, 16.8, -8, 8, .8, (i, j, x, q) => Math.abs(x) < 13.4 && q > 1 && q < 3.2 ? ((i + j) % 2 ? '#d9c8a2' : '#8a5a3c') : null, .006, .4); // a chequered path to the bars
  [['barWine', -9, 'Cocktail bar', '#6a2028'], ['barTea', 0, 'Bubble tea', '#7a4e26'], ['barFish', 9, 'Sushi bar', '#1f6068']].forEach(([n, x, t, c]) => { B.put(n, x, 0, 5.6, PI); B.sign(t, x, 3.62, 7.28, .7, { bg: c, r: PI }); for (const s of sides) B.col(x + s * 1.9, 4.65, .42, .42, .8); });
  B.many('chairA', [[-6, 0, -5.4, 0], [-4.4, 0, -1.4, PI], [3, 0, -5.4, 0], [4.6, 0, -1.4, PI], [-11.6, 0, -5.6, .5]]); B.many('chairB', [[-4.4, 0, -5.4, 0], [-6, 0, -1.4, PI], [4.6, 0, -5.4, 0], [3, 0, -1.4, PI], [-9.8, 0, -6, -.2]]); B.many('loTable', [[-5.2, 0, -3.4, .3], [3.8, 0, -3.4, 1.2], [-10.7, 0, -4.2, 2]]); for (const x of [-5.2, 3.8]) B.col(x, -3.4, .95, .95, .45); B.col(-10.7, -4.2, .95, .95, .45).col(-11.6, -5.6, 1.1, 1.1, .5).col(-9.8, -6, 1.1, 1.1, .5);
  B.many('bigPlant', [[-14.6, 0, -6.6], [9.4, 0, -6.8]]); B.many('palmPot', [[-15.8, 0, 6.9, 1], [-4.5, 0, 7.1, 2], [4.5, 0, 7.1, 3], [15.8, 0, 6.9, 4], [.2, 0, -6.9, 5], [15.9, 0, -6.9, 2]]); for (const [x, q] of [[-15.8, 6.9], [15.8, 6.9], [.2, -6.9]]) B.col(x, q, .7, .7, 1.2);
  B.put('infoDesk', 13.4, 0, -4.6, 0); B.put('bags', -7.6, 0, -4.4, .6); B.put('bags', 7.0, 0, -4.7, 2); B.put('depBoard', 6.6, 4.85, .2, -PI / 2, .9); B.put('depBoard', 6.8, 4.85, .2, PI / 2, .9); B.sign('Bangkok 10:05', 13.4, 3.2, -7.3, .62, { bg: '#1c2a34', fg: '#ffcf80', hang: 1.3 }); B.col(7, -4.7, 1.4, .6, .8);
  B.put('benchS', 15.7, 0, .9, -PI / 2); B.col(15.7, .9, .8, 3); B.put('bags', 1.6, 0, -5.4, .4); B.col(1.6, -5.4, 1.4, .6, .8);
  B.many('apron', [[-8, -6, -20, .3], [14, -6, -24, -.4]], false); B.done();
}
export function hotelHall(w, g, z) {
  const B = new Block(w, g, z), SH = ['shHerb', 'shShut', 'shGold', 'shTea', 'shCafe', 'shGear'], by = {}, add = (n, a) => (by[n] ||= []).push(a);
  for (let i = 0; i < 18; i++) add(SH[[0, 3, 2][i * 2 % 3]], [-42 + i * 4.86, -9, -27, 0]); for (let i = 0; i < 8; i++) add(SH[[3, 0, 2][i % 3]], [i < 4 ? -19.4 - i * 4.86 : 27 + (i - 4) * 4.86, -9, 15, PI]); for (const n in by) B.many(n, by[n], false, false); // the old street below the skywalk
  B.many('tukB', [[-12, -9, 11, 1.3], [30, -9, -21, -1.6], [-20, -9, -21, 1.5]], true, false); B.many('pole', [[-30, -9, -23.6], [-8, -9, -23.6], [14, -9, -23.6], [36, -9, -23.6]], false, false); B.many('wires', [-24, -12, 0, 12, 24, 36].map(x => [x, -2.3, -23.6, 0]), true, false);
  const cf = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) cf.push([-10 + i * 4, 5.82, 10.9 + j * 4]); B.many('coffer', cf, false, false); B.many('grandCol', [-13, -6.5, 14.5, 21].map(x => [x, 0, 8]), false); B.many('chand', [[4, 5.8, 12.6, 0, 1.2], [-6.3, 5.8, 13.8, 0, .85], [14.9, 5.8, 13.4, 0, .85]]);
  B.many('panelW', [...[-10.8, -6.8, -2.8, 1.2, 6, 10.8, 14.8, 18.8].map(x => [x, 0, 18.68, PI]), ...[-12.78, 20.78].flatMap(x => [10.6, 14.4].map(q => [x, 0, q + 1.2, x < 0 ? PI / 2 : -PI / 2]))], false);
  tiles(w, g, -12.6, 20.6, 8, 18.8, .9, (i, j) => { const a = Math.abs(i - 18), b = Math.abs(j - 5.5); return a + b < 3.2 ? '#7a2f34' : a + b < 4.4 ? '#c89a4a' : (i + j) % 2 ? '#e2d6ba' : '#b89a78'; }, .03, .35);
  tiles(w, g, -28.8, 28.8, -7.2, 7.2, .9, (i, j) => (j === 1 || j === 14) ? '#6f8f88' : (j > 5 && j < 10) ? ((i + j) % 2 ? '#c9b492' : '#b89f7c') : ((i >> 1) + (j >> 1)) % 2 ? '#a69c8a' : '#968c7c', .012, .6);
  B.put('infoDesk', 6, 0, 15.7, PI); B.sign('Reception', 6, 3.3, 16.9, .6, { bg: '#5a3a22', r: PI, hang: 2.2 }); B.many('chairA', [[-8.4, 0, 13, PI / 2], [-4.2, 0, 14.6, -PI / 2], [17, 0, 12.4, -PI / 2]]); B.many('chairB', [[-8.4, 0, 15, PI / 2], [-4.2, 0, 13, -PI / 2], [17, 0, 14.4, -PI / 2]]); B.col(-4.2, 13.8, 1.2, 2.6, .5); B.many('loTable', [[-6.3, 0, 14], [15, 0, 13.4]]);
  B.many('strL', [-22, -14, -6, 2, 10, 18, 26].map(x => [x, 5.0, .4, PI / 2, .98]), true, false); B.many('bags', [[9.2, 0, 14.0, .4], [-18, 0, 3.4, .8]]); B.many('palmPot', [[-12, 0, 17.7, 1], [20, 0, 17.7, 2], [-12, 0, 9.8, 3], [20, 0, 9.8, 4], [2.6, 0, 18, 5], [9.6, 0, 18, 1]]); B.many('bigPlant', [[-20, 0, 6.6], [-26, 0, 6.6], [25, 0, 6.6], [16, 0, -6], [24, 0, -6], [-19, 0, -6]]);
  B.put('ctFruit', -15.6, 0, 6.4, PI); B.sign('Fresh fruit', -15.6, 2.86, 5.66, .36, { bg: '#2f5f2a', r: PI }); B.col(-15.6, 6.3, 2.8, 1.8); B.put('tkFlower', 11, 0, 5.2, -PI / 2); B.col(11, 5.2, 1.1, 3.2); B.put('vending', 4.6, 0, -6.6, 0); B.col(4.8, -6.6, 2.7, 1); B.put('ticketM', 1.1, 0, -6.5, 0);
  for (const x of [-25.4, 0, 25.4]) { const o = w.get('skCar').clone(); o.position.set(x, -.3, -13.9); o.traverse(k => { if (k.isMesh) k.castShadow = k.receiveShadow = true; }); w.bts.add(o); B.glow('skCar', x, -.3, -13.9, 0, 1); }
  B.done();
}
// the riverfront itself stands from the start (it is behind the menu); its stalls, boats and flowers come with the first day
export function riverfront(w) {
  const Z = w.zones; for (const id of ['icon', 'pier', 'boat']) { const z = Z[id]; z.plain ??= z.cols.length; z.cols.length = z.plain; }
  const g = new THREE.Group(), d = new THREE.Group(); g.visible = d.visible = false; g.userData.cell = 160; w.scene.add(g, d); w.zone('shore_', { group: g }); w.zone('deck_', { group: d }); Z.icon.with = Z.pier.with = ['shore_']; Z.boat.with = ['shore_', 'deck_'];
  { // the floating market hall
    const B = new Block(w, g, Z.icon, { cast: false }); /* the hall has a roof; what stands on the promenade says so itself */ B.many('saleB', [17, 33, 49].map(x => [x, 0, 36, PI])); [['Boat noodles', 17, '#7a2430'], ['Pork skewers & Thai tea', 33, '#a03a20'], ['Coconut ice cream', 49, '#1f6a70']].forEach(a => B.sign(a[0], a[1], 3.12, 34.62, .42, { bg: a[2], r: PI })); B.steam(17.6, 1.2, 35.7, .9); B.steam(33.5, 1.2, 35.8, .7);
    [['ctFruit', 1, 36, PI, 'Fresh coconuts', '#a8700c'], ['tkVeg', 9, 38, PI, 'Papaya salad', '#2f5f2a'], ['ctWok', 25, 37, PI, 'Pad thai', '#7a2430'], ['ctSweet', 41, 38, PI, 'Banana roti', '#1f6a70'], ['ckToy', -12, 40, PI, 'Handicrafts', '#5a1f2b'], ['ckCloth', 64, 38.5, PI, 'Thai silk', '#7a4a24'], ['ckPots', -5, 24, PI / 2], ['ckLamp', 71, 31, -PI / 2], ['ctNut', -25.5, 27, PI / 2], ['ctGrill', 76.3, 36, -PI / 2]].forEach(([n, x, q, r, t, c]) => { B.put(n, x, 0, q, r); if (t) B.sign(t, x, n[1] === 'k' ? 2.95 : 2.86, q - (n[0] === 'c' && n[1] === 't' ? .74 : .95), .42, { bg: c, r: PI }); }); B.steam(24.5, 1.05, 37, .9);
    const wm = w.std({ color: '#234a44', roughness: .12, metalness: .1 }); for (const [x, q, r] of [[9, 28, 0], [25, 28, PI], [41, 28, .06], [57, 28, PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3).rotateX(-PI / 2), wm); p.position.set(x, .24, q); p.receiveShadow = true; g.add(p); for (const s of sides) B.many('quay', [-2, 2].map(d => [x + d, .42, q + s * 1.6, s > 0 ? PI : 0])); for (const s of sides) w.box(g, x + s * 4.15, .24, q, .3, .5, 3.4, paint(w.std({ color: '#8a5a34', roughness: .7 }), 'wood')); if (x > 0) B.put('boatV', x + .3, .28, q + .1, r); B.many('lotusP', [[x - 3.1, .27, q - .7, r * 3], [x + 3.2, .27, q + .7, 1]]); if (x > 0) B.col(x, q, 8.6, 3.9); }
    B.put('boatV', -14, .5, 33, .2); // hauled out on the planks, a stamp waits in it
    B.many('tableset', [[-18, 0, 22, 0], [-10, 0, 27, .3], [-21, 0, 30, -.2], [3, 0, 21.5, .1], [36, 0, 21.5, 0], [45, 0, 24, .4], [53, 0, 21, -.3], [72, 0, 21.5, .2], [17, 0, 24, .6]]); B.col(17, 24, 1.75, 1.75, .75);
    B.many('shopHall', [[-19, 0, 42.4, PI], [5, 0, 42.4, PI], [37, 0, 42.4, PI], [69, 0, 42.4, PI]], false); B.many('shopCafe', [[-4, 0, 42.4, PI], [15, 0, 42.4, PI], [53, 0, 42.4, PI]], false); for (const x of [-19, 5, 37, 69, -4, 15, 53]) B.col(x, 42.3, 5, 1.8);
    B.many('hallT', [-26, -18, -10, -2, 6, 14, 22, 30, 38, 46, 54, 62, 70].map(x => [x, 6.95, 31]), false); B.many('matR', [[17, .03, 32.6], [33, .03, 32.6], [49, .03, 32.6], [1, .03, 24.6], [30, .03, 22.4], [62, .03, 23.6], [-20, .03, 25.8]]);
    const R = [], G = []; for (let i = 0; i < 32; i++) (i % 3 ? R : G).push([-24 + (i % 8) * 13.4 + (i / 8 | 0) % 2 * 6, 6.7 - (i * 7 % 5) * .16, 20.5 + (i / 8 | 0) * 5.4, i, 1.25 + (i * 3 % 4) * .22]); B.many('lantR', R).many('lantG', G);
    B.many('palmPot', [[-27.8, 0, 24], [-27.8, 0, 34.5, 2], [77.8, 0, 25, 1], [77.8, 0, 32.5, 3]]); B.many('boxes_', [[-5, 0, 21, .1], [56.8, 0, 38.8, .2]]);
    // the promenade: arches, carts and moored boats
    tiles(w, g, -38, 84, -3.4, 8.6, 1, (i, j) => { const k = Math.sin(i * .35) * 2 + 5.6, a = Math.abs(j - k); return a < 1.1 ? '#8a7566' : a < 2 ? '#c4b08c' : (i + j) % 2 ? '#a99d88' : '#9b907c'; }, .014, .6); tiles(w, g, 92, 152, -3.4, 8.6, 1, (i, j) => (i % 8 === 0 || j % 8 === 0) ? '#7f5f50' : (i % 8 === 4 && j % 8 === 4) ? '#c4a870' : (i + j) % 2 ? '#a99d88' : '#9b907c', .014, .6);
    B.many('archF', [[56, 0, 3, PI / 2], [12, 0, 3, PI / 2]]); B.many('strL', [-30, -17, -4, 9, 22, 35, 48, 61, 74, 100, 113.5, 126, 139].map((x, i) => [x + 2, 4.35, 4.6, PI / 2, 1])); for (const x of [56, 12]) for (const s of sides) B.col(x, 3 + s * 2.7, .8, .8); [['ctGrill', 47.4], ['ctSweet', 34.8], ['ctNut', 8.4], ['ctFruit', -4.6]].forEach(([n, x]) => { B.many(n, [[x, 0, 15.3, PI]]); B.col(x, 15.2, 2.7, 1.8); }); B.steam(47.8, 1.1, 15.2, 1);
    { const P = [], posts = [-39, 92]; for (const x of posts) for (let k = 0; k < 8; k++) { P.push([x, .5, -2.2 + k * 2.5, .14, 1, .14], [x, 1.04, -2.2 + k * 2.5, .2, .1, .2]); if (k < 7) P.push([x, .86, -.95 + k * 2.5, .05, .06, 2.4], [x, .45, -.95 + k * 2.5, .04, .05, 2.4]); } const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paint(w.std({ color: '#fff', roughness: .5 }), 'metal'), P.length); P.forEach(([x, y, q, a, b, c], i) => { im.setMatrixAt(i, _m.compose(_p.set(x, y, q), _q.identity(), _s.set(a, b, c))); im.setColorAt(i, new THREE.Color(b === 1 ? '#7a4a30' : b === .1 ? '#d8a548' : '#a8322a')); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
    B.many('longB', [[46, -1.15, -6.4, .02], [22, -1.15, -6.2, -.03], [-8, -1.15, -6.5, .03], [101, -1.15, -6.3, 0]], false); { const L = []; for (let x = -34; x < 84; x += 13) L.push([x + 2, 3.5, -2.5, x, .62]); for (let x = 94; x < 150; x += 6.5) if (Math.abs(x - 128) > 5) L.push([x, 3.5, -2.5, x, .62]); B.many('lantG', L); }
    B.done();
  }
  { // the pier
    const B = new Block(w, g, Z.pier); B.put('infoDesk', 104, 0, 4.8, PI); B.sign('White Orchid 3 check-in', 104, 2.9, 5.7, .56, { bg: '#5a1f2b', r: PI }); B.many('archF', [[128, 0, 1.4, 0], [109.6, 0, 4, PI / 2]]); for (const s of sides) B.col(128 + s * 2.7, 1.4, .8, .8).col(109.6, 4 + s * 2.7, .8, .8); B.put('ctWok', 141.6, 0, 13.4, PI); B.put('ctSweet', 137.4, 0, 13.4, PI); B.col(141.6, 13.3, 2.7, 1.8).col(137.4, 13.3, 2.7, 1.8); B.steam(142, 1.1, 13.3, 1);
    B.many('tableset', [[134, 0, 7.2, .2], [139.4, 0, 6.6, .9], [144.6, 0, 7.4, 1.4]]); for (const [x, q] of [[134, 7.2], [139.4, 6.6], [144.6, 7.4]]) B.col(x, q, 1.75, 1.75, .75); B.many('bags', [[107, 0, 6.6, .4], [116.4, 0, 9.9, 2]]); B.col(107, 6.6, 1.4, .6, .8); B.many('rope3', [[102.2, 0, 1.6, PI / 2], [105.8, 0, 1.6, PI / 2]]); for (const x of [102.2, 105.8]) B.col(x, 1.6, .3, 3.9, 1); w.box(g, 128, .028, 0, 2.3, .02, 6, paint(w.std({ color: '#8a2a34', roughness: .95 }), 'textile', { scale: .6, bump: .01 }), false); B.many('bigPlant', [[96, 0, 12.6], [124.4, 0, 1.4, PI / 2, .8], [131.6, 0, 1.4, PI / 2, .8]]); B.col(96, 12.6, 2.4, 1.1, 1.1).col(124.2, 1.4, .9, 2, 1).col(131.8, 1.4, .9, 2, 1); B.done();
  }
  { // the upper deck of the river boat
    const Y0 = w.boatY, B = new Block(w, d, Z.boat), col = (x, q, a, b, t) => B.col(x, q, a, b, Y0 + t); B.put('stageB', 10.1, Y0, 0, -PI / 2); col(10.1, 0, 2.1, 3.3, 9); B.many('dtable', [[3.6, Y0, -2.95, 0, .95], [-9.4, Y0, 3.05, 0, .95], [-3.0, Y0, -2.9, 0, .95]]); for (const [x, q] of [[3.6, -2.95], [-9.4, 3.05]]) col(x, q, 2.1, .95, .8); col(-3, -2.9, 1.5, .95, .8);
    B.many('palmPot', [[10.8, Y0, 3.4, 1], [10.8, Y0, -3.4, 2], [-5.6, Y0, -3.6, 3], [-13.6, Y0, .6, 4]]); for (const [x, q] of [[10.8, 3.4], [10.8, -3.4], [-5.6, -3.6], [-13.6, .6]]) col(x, q, .7, .7, 1.2);
    B.many('gar', Array.from({ length: 16 }, (_, i) => [-10.6 + (i >> 1) * 3, Y0 + 1.0, (i % 2 ? 1 : -1) * 4.08, i % 2 ? PI : 0]), true, false); B.many('matR', [[-6.4, Y0 + .02, 0, 0, .8], [1.4, Y0 + .02, 0, 0, .8]], true, false);
    const L = []; for (let i = 0; i < 8; i++) for (const s of sides) L.push([-12.6 + i * 3.2, Y0 + 3.1, s * 3.9, i, .6]); B.many('lantR', L.filter((_, i) => i % 3)).many('lantG', L.filter((_, i) => i % 3 === 0)); B.done();
  }
}

// ================= day 1/4: the cat cafe, the roof pool, the harbour kitchen =================
export function cafe(w, g, z) {
  const B = new Block(w, g, z); B.put('barTeal', -1.2, 0, -3.1); tiles(w, g, -7.3, 7.3, -5, 5, .7, (i, j, x, q) => q < -1.9 ? ((i + j) % 2 ? '#e8dcc4' : '#5f9a94') : null, .008, .45);
  B.put('rugR', 3.2, .012, 2.0, 0, 1.08); const cf = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cf.push([-5.6 + i * 3.74, 4.28, -3.4 + j * 3.4, 0, .92]); B.many('coffer', cf, false, false); B.put('cafeShelf', 3.4, 0, -4.98); B.col(3.4, -4.75, 3.1, .55); B.put('cafeShelf', -7.28, 0, 2.2, PI / 2, .92); B.col(-7.0, 2.2, .6, 2.9); B.put('catTree', 5.6, 0, -4.1, .1); B.col(5.6, -4.2, 1.2, .9); B.put('cats2', 5.7, 0, 1.0, .4); B.put('cats2', -6.4, 0, -.8, 2); B.col(-6.4, -.8, .8, .8, .4).col(5.7, 1, .8, .8, .4); B.put('palmPot', 6.6, 0, 4.2, 1); B.col(6.6, 4.2, .7, .7, 1.2);
  B.done();
}
export function roofPool(w, g, z) {
  const B = new Block(w, g, z); B.many('greenW', [[-10.6, .15, -8.83], [-6.6, .15, -8.83], [-2.6, .15, -8.83], [1.4, .15, -8.83]]); B.put('barWood', 7.6, 0, -6.6); B.put('cafeShelf', 9.2, 0, -8.83); B.put('cabana', 11.4, 0, 1.6, -PI / 2); B.col(11.5, 1.6, 2.4, 2.6);
  B.many('palmPot', [[12.2, 0, -4.4, 2, 1.4], [-8, 0, 8.2, 3, 1.5], [4.4, 0, 8.2, 4, 1.4], [-4.4, 0, 8.2, 5, 1.4]]); for (const [x, q] of [[12.2, -4.4], [-8, 8.2], [4.4, 8.2], [-4.4, 8.2]]) B.col(x, q, .9, .9, 1.6); const L = []; for (let i = 0; i < 9; i++) L.push([-12 + i * 3, 3.6 - .35 * Math.sin(i / 8 * PI), 8.7, i, .62]); B.many('lantG', L); B.done();
}
export function seaside(w, g, z) {
  const B = new Block(w, g, z); B.many('barWood', [[-20, 0, 7.4, PI], [-13.4, 0, 7.4, PI]]); B.many('netW', [[-24.6, .5, 9.42, PI], [-9.4, .5, 9.42, PI]]); B.put('tkFish', -16.7, 0, 7.1, PI, .9); B.many('palmPot', [[-26.1, 0, 5.9, 1, 1.3], [-8.4, 0, 6.2, 2, 1.3], [-26.2, 0, -3, 3, 1.2]]); for (const [x, q] of [[-26.1, 5.9], [-8.4, 6.2]]) B.col(x, q, .8, .8, 1.4);
  B.many('longB', [[-15, -.75, -8.2, .1], [-31, -.75, -10, 2.8]], false); const L = []; for (let i = 0; i < 9; i++) L.push([-26 + i * 2.3, 3.2, 5.35, i, .7]); B.many('lantR', L.filter((_, i) => i % 2)).many('lantG', L.filter((_, i) => i % 2 === 0)); B.done();
}

// ================= the last day: hotel room and home =================
export function lastRoom(w, g, z) {
  const B = new Block(w, g, z, { cast: false }); for (const x of [-5.1, 5.1]) B.put('curtP', x, .03, -3.72, 0, 1.08); B.put('rugR', 1.5, .008, .7, 0, .95); B.put('fanC', .1, 3.3, .8, .4); B.put('dressM', -.9, 0, 4.62, PI); B.col(-.9, 4.6, 1.5, .55, .8); B.put('wovenP', 3.7, 2.35, 4.88, PI, 1.15); B.put('beachB', -4.8, 0, -2.9, .6); B.col(-4.7, -2.9, 1, .8, .5); B.put('palmPot', -5.3, 0, 2.5, 1); B.col(-5.3, 2.5, .7, .7, 1.2); B.done();
}
export function home(w, g, z) {
  const B = new Block(w, g, z, { cast: false }), cf = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cf.push([-4.8 + i * 3.2, 3.36, -3.25 + j * 3.2, 0, .8]); B.many('coffer', cf, false); B.put('rugR', 2.6, .012, .5); B.put('sideB', -1.55, 0, -4.62); B.col(-1.55, -4.62, 2, .55, .8); B.put('kitch', -.25, 0, 4.58, PI); B.col(-.25, 4.55, 2.7, .7, .95); B.put('shoeB', -2.72, 0, 4.68, PI); B.col(-2.72, 4.65, 1.5, .5, .5);
  for (const q of [-3, 2.6]) B.put('curtP', 5.72, .42, q, -PI / 2, .96); B.put('wovenP', 2.9, 2.3, 4.88, PI, 1.1); B.put('palmPot', 5.2, 0, -1.5, 2); B.col(5.2, -1.5, .7, .7, 1.2); B.done();
}
// the aircraft cabin of the way home: details over the bays and seats of the kit, curtains and signs at both ends
export function cabin(w, g, bays, seats) {
  const B = new Block(w, g, { cols: [] }, { cast: false }); B.many('bayK', bays).many('seatK', seats); for (const s of sides) for (const e of sides) B.put('curtP', s * 9.02, .02, e * .62, -s * PI / 2, .93); B.sign('Exit', 8.98, 2.36, 1.42, .2, { bg: '#1f6f58', r: -PI / 2 }); B.sign('Exit', -8.98, 2.36, -1.42, .2, { bg: '#1f6f58', r: PI / 2 }); B.done();
}
