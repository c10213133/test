import * as THREE from 'three';
import { paint, paintByName, paintMix, KINDS } from './paint.js';

// ---- shell fur: the coat mesh is redrawn N times, each layer pushed outward and thinned into strands ----
export function furMaterial(len, density, layers, shared, face, uN = { value: layers }) { // uN: live layer count, shared by one bear's coats
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uLen = { value: len }; s.uniforms.uDen = { value: density }; s.uniforms.uN = uN; s.uniforms.uWind = shared.wind; s.uniforms.uFace = { value: face ? 1 : 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float uLen,uN,uFace; uniform vec3 uWind; varying float vSh; varying float vF; varying vec3 vBase;`)
      .replace('#include <begin_vertex>', `vBase=position; vSh=1.-float(gl_InstanceID)/max(1.,uN-1.);
      vF=smoothstep(.06,.2,position.z)*uFace; float fl=uLen*mix(1.,mix(1.,.16,smoothstep(.06,.2,position.z)),uFace);
      vec3 transformed=position+normal*vSh*fl; float bend=vSh*vSh*fl;
      transformed.y-=bend*.55; transformed+=uWind*bend*(.6+.4*sin(position.y*14.+position.x*9.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uDen; varying float vF; varying float vSh; varying vec3 vBase;
      float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vBase*uDen; vec3 cell=floor(q); float r=fh(cell); float d=length(fract(q)-.5);
      if(vSh>.01 && (r<vSh*.92*(1.-.7*vF) || d>.72*(1.-vSh*.62))) discard;
      float clump=fh(floor(vBase*uDen*.16));
      float streak=fh(floor(vec3(vBase.x*uDen*.5,vBase.y*uDen*.09,vBase.z*uDen*.5)));
      float sk=mix(smoothstep(.0,1.,vSh),.55+.35*vSh,vF); diffuseColor.rgb*=mix(vec3(.34,.36,.50),vec3(1.30,1.20,1.04),sk)*(mix(.80,.92,vF)+mix(.30,.14,vF)*r)*(.82+.24*clump+.16*streak);`)
      .replace('#include <opaque_fragment>', `
      float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); outgoingLight+=rim*vSh*(.05+diffuseColor.rgb*.55)*irradiance_hint();
      #include <opaque_fragment>`)
      .replace('void main() {', `vec3 irradiance_hint(){ return ambientLightColor*.5+vec3(.05); }\nvoid main() {`);
  };
  return m;
}

export class Bear {
  constructor(src, pre, scale, shared, layers) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.scale = scale; this.pre = pre;
    const body = src.getObjectByName(pre + '_body').clone(true); body.position.x = 0; body.position.z = 0; this.rig.add(body); this.rig.scale.setScalar(scale);
    this.p = {}; this.furs = []; this.furN = { value: layers }; this.furMax = layers; this.furLen = .07 * (pre === 'B' ? 1.15 : 1) * scale; const swap = [];
    body.traverse(o => {
      const n = o.name.replace(pre + '_', ''); if (['body', 'head', 'earL', 'earR', 'legL', 'legR', 'armL', 'armR', 'backpack'].includes(n) && !this.p[n]) this.p[n] = o;
      if (o.isMesh) { if (o.material.name !== 'fur') { o.material.vertexColors = false; o.material.needsUpdate = true; } paintByName(o.material); o.castShadow = true; o.receiveShadow = true; if (o.material.name === 'fur') swap.push(o); }
    });
    for (const o of swap) {
      const isHead = /head|ear/.test(o.name + (o.parent?.name || '')); const len = (isHead ? .05 : .07) * (pre === 'B' ? 1.15 : 1);
      const base = o.material.clone(); base.vertexColors = true; base.color.set(0x777777); o.material = base;
      const im = new THREE.InstancedMesh(o.geometry, furMaterial(len, pre === 'B' ? 46 : 52, layers, shared, /head/.test(o.name + (o.parent?.name || '')), this.furN), layers);
      const I = new THREE.Matrix4(); for (let i = 0; i < layers; i++) im.setMatrixAt(i, I);
      im.computeBoundingSphere(); im.boundingSphere.radius += len * 2; o.renderOrder = -2; im.renderOrder = -1; im.receiveShadow = true; o.add(im); this.furs.push(im); // skin, then the coat from the tips inward, then the rest of the scene
    }
    this.bag = body.getObjectByName(pre + '_bag'); this.mask = body.getObjectByName(pre + '_mask'); this.strap = body.getObjectByName(pre + '_strap'); this.hat = body.getObjectByName(pre + '_hat'); this.maskUp = this.mask.position.clone(); this.gear({});
    if (pre === 'A') { let blue = null; this.root.traverse(o => { if (o.isMesh && o.material.name === 'eye') { if (!blue) { blue = o.material.clone(); blue.color.set('#3d9df0'); blue.emissive.set('#10508f'); blue.emissiveIntensity = .55; blue.onBeforeCompile = o.material.onBeforeCompile; blue.customProgramCacheKey = o.material.customProgramCacheKey; } o.material = blue; } }); } // Big Bear has blue eyes
    this.rest = {}; for (const k in this.p) this.rest[k] = { r: this.p[k].rotation.clone(), y: this.p[k].position.y };
    this.pos = this.root.position; this.vel = new THREE.Vector3(); this.yaw = 0; this.ph = 0; this.ground = true; this.idle = 0; this.wave = 0; this.eat = 0; this.land = 0;
  }
  wrap(on) { // temple sarong
    if (on && !this.skirt) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d'); k.fillStyle = this.pre === 'A' ? '#1f5c62' : '#7a2d55'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#e8c878'; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { k.beginPath(); k.ellipse(16 + i * 32 + (j % 2) * 16, 24 + j * 30, 7, 4, .7, 0, 7); k.ellipse(16 + i * 32 + (j % 2) * 16, 24 + j * 30, 7, 4, -.7, 0, 7); k.fill(); } k.fillRect(0, 108, 256, 8); k.fillRect(0, 120, 256, 3); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; t.colorSpace = THREE.SRGBColorSpace; const pr = [[.475, .20], [.47, .30], [.455, .45], [.44, .60], [.41, .66]].map(p => new THREE.Vector2(...p)); this.skirt = new THREE.Mesh(new THREE.LatheGeometry(pr, 36), paint(new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: 2 }), 'cloth')); this.skirt.scale.z = .93; this.skirt.castShadow = true; this.rig.add(this.skirt); }
    if (this.skirt) this.skirt.visible = !!on;
  }
  // what the bear wears. mask: 'up' on the forehead, 'eyes' for diving, false for none
  gear({ mask = this.pre === 'B' ? 'up' : false, land = true } = {}) {
    const hs = this.pre === 'B' ? 1.2 : 1; this.mask.visible = this.strap.visible = !!mask; this.mask.position.copy(this.maskUp); this.mask.rotation.x = 0;
    if (mask === 'eyes') { this.mask.position.y -= .165 * hs; this.mask.position.z += .150 * hs; this.mask.rotation.x = .72; }
    for (const o of [this.hat, this.p.backpack, this.bag]) if (o) o.visible = land;
  }
  lie(on) { this.lying = on; for (const o of [this.p.backpack, this.hat, this.bag]) if (o) o.visible = !on; if (!on) { this.rig.rotation.set(0, 0, 0); this.rig.position.set(0, 0, 0); } }
  setLayers(n) { this.furMax = n; this.furN.value = n; for (const f of this.furs) f.count = n; }
  // Fewer shells when the coat is small on screen: about 1.25 shells for each pixel of fur length, so the gaps stay under a pixel.
  // px: pixels per radian of view (buffer height / 2 / tan(fov / 2)). Steps of two with a dead band, so it does not flicker.
  lod(cam, px) {
    const d = Math.max(.3, cam.position.distanceTo(this.root.position) - 1.3 * this.scale), want = Math.min(this.furMax, Math.max(6, Math.ceil(this.furLen / d * px * 1.25) + 3)), n = this.furN.value;
    if (want === n || (want < this.furMax && Math.abs(want - n) < 2)) return; this.furN.value = want; for (const f of this.furs) f.count = want;
  }
  animate(dt, t) {
    if (this.lying) { const s = this.scale, b = Math.sin(t * 1.3 + s * 4); this.rig.rotation.x = -Math.PI / 2; this.rig.position.y = .50 * s; this.rig.scale.set(s, s, s * (1 + b * .012)); this.p.armL.rotation.set(0, 0, .5); this.p.armR.rotation.set(0, 0, -.5); this.p.legL.rotation.set(0, 0, .1); this.p.legR.rotation.set(0, 0, -.1); this.p.head.rotation.set(0, b * .04, 0); return; }
    const v = Math.hypot(this.vel.x, this.vel.z), P = this.p, R = this.rest, k = Math.min(1, v / 5), s = this.scale;
    this.ph += dt * v * (2.1 / Math.sqrt(s)); this.idle = v > .2 ? 0 : this.idle + dt; this.land = Math.max(0, this.land - dt * 5); this.wave = Math.max(0, this.wave - dt); this.eat = Math.max(0, this.eat - dt);
    const a = Math.sin(this.ph), b = Math.min(1, v / 1.6), L = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * Math.min(1, dt * 14); o.rotation.y += (y - o.rotation.y) * Math.min(1, dt * 14); o.rotation.z += (z - o.rotation.z) * Math.min(1, dt * 14); };
    const air = !this.ground, br = Math.sin(t * 1.9 + s * 5);
    L(P.legL, air ? -.7 : a * .75 * b, 0, 0); L(P.legR, air ? .5 : -a * .75 * b, 0, 0);
    let aL = [-a * .7 * b, 0, .06 + k * .1 + br * .015], aR = [a * .7 * b, 0, -.06 - k * .1 - br * .015];
    if (air) { aL = [-.5, 0, 1.1]; aR = [-.5, 0, -1.1]; }
    if (this.wave > 0) aR = [-2.7, 0, -.35 + Math.sin(t * 11) * .3];
    if (this.eat > 0) { aL = [-1.9 + Math.sin(t * 12) * .15, -.5, 0]; aR = [-1.9 + Math.sin(t * 12) * .15, .5, 0]; }
    if (this.bag?.visible) { aL[2] += .40; aL[0] *= .45; } // left arm holds the underarm bag
    L(P.armL, ...aL); L(P.armR, ...aR);
    this.rig.position.y = Math.abs(Math.cos(this.ph)) * .055 * b * s; this.rig.rotation.x = k * .10; this.rig.rotation.z = a * .055 * b;
    const look = this.idle > 4 ? Math.sin(t * .5 + s * 9) * .5 : 0; L(P.head, br * .015 - k * .06 + (this.eat > 0 ? .15 + Math.sin(t * 12) * .06 : 0), look, -a * .04 * b);
    const tw = Math.sin(t * .9 + s * 7) > .96 ? Math.sin(t * 40) * .16 : 0; P.earL.rotation.z = tw; P.earR.rotation.z = -tw;
    const sq = 1 - this.land * .10 + br * .006; this.rig.scale.set(s * (2 - sq), s * sq, s * (2 - sq));
    if (P.backpack) P.backpack.rotation.x = Math.abs(a) * .03 * b;
    let d = this.yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 11);
  }
}

// ---- people: every body part is one mesh and all people share one material ----
// The model has 16 meshes in 10 materials. Per part they are merged once (positions, normals, paint kind, roughness and metalness per
// vertex); a person only adds its own vertex colours for shirt, pants, skin and hair, so a person is 6 draw calls instead of 16.
const PKINDS = ['cloth', 'skin', 'wood', 'metal', 'stone', 'plaster', 'leaf', 'roof', 'foil', 'mosaic'], SLOTS = ['shirt', 'pants', 'skin', 'hair'], MODELS = new WeakMap();
let personMat = null;
const part = k => k.isMesh && !k.children.length && !Array.isArray(k.material) && !!k.geometry.attributes.normal, holders = root => { const L = []; root.traverse(o => { if (!o.isMesh && o.children.some(part)) L.push(o); }); return L; };
function personModel(src) {
  let T = MODELS.get(src); if (T) return T; T = []; const col = new THREE.Color();
  for (const h of holders(src)) {
    const ms = h.children.filter(part); let n = 0, ni = 0; for (const m of ms) { n += m.geometry.attributes.position.count; ni += (m.geometry.index || m.geometry.attributes.position).count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), base = new Float32Array(n * 3), aK = new Float32Array(n * 4), aM = new Float32Array(n * 2), slot = new Uint8Array(n), idx = new (n > 65535 ? Uint32Array : Uint16Array)(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0, oi = 0, cast = false;
    for (const m of ms) {
      const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, c = g.attributes.color, mat = m.material, K = KINDS[mat.name], s = K?.[1]?.scale || 1, k = K?.[1]?.bump ?? .03, sl = SLOTS.indexOf(mat.name) + 1; m.updateMatrix(); nm.getNormalMatrix(m.matrix); cast ||= mat.name === 'shirt' || mat.name === 'pants';
      for (let i = 0; i < p.count; i++) {
        const j = o + i; v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z; v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); nor[j * 3] = v.x; nor[j * 3 + 1] = v.y; nor[j * 3 + 2] = v.z;
        col.setRGB(1, 1, 1); if (c && mat.vertexColors) col.fromBufferAttribute(c, i); if (!sl) col.multiply(mat.color); base[j * 3] = col.r; base[j * 3 + 1] = col.g; base[j * 3 + 2] = col.b; slot[j] = sl;
        aK[j * 4] = K ? PKINDS.indexOf(K[0]) + 1 : 0; aK[j * 4 + 1] = s; aK[j * 4 + 2] = k / s; aM[j * 2] = mat.roughness; aM[j * 2 + 1] = mat.metalness;
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.getX(i) + o; else for (let i = 0; i < p.count; i++) idx[oi++] = i + o; o += p.count;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aK', new THREE.BufferAttribute(aK, 4)); geo.setAttribute('aM', new THREE.BufferAttribute(aM, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    T.push({ geo, base, slot, cast, n: ms.length });
  }
  MODELS.set(src, T); return T;
}
export class Person {
  constructor(src, { shirt = '#fff', pants = '#2b3440', skin = '#b9794f', hair = '#15100e' }) {
    this.root = src.clone(true); this.root.position.set(0, 0, 0); this.p = {}; const C = { shirt, pants, skin, hair }, mats = {};
    const T = personModel(src), pal = SLOTS.map(k => new THREE.Color(C[k])); personMat ||= paintMix(new THREE.MeshStandardMaterial({ name: 'person', vertexColors: true, side: THREE.DoubleSide }), PKINDS);
    holders(this.root).forEach((h, i) => {
      const t = T[i], g = new THREE.BufferGeometry(), c = new Float32Array(t.base.length); for (const k of h.children.filter(part)) h.remove(k);
      for (let j = 0; j < t.slot.length; j++) { const q = t.slot[j] ? pal[t.slot[j] - 1] : null; c[j * 3] = t.base[j * 3] * (q ? q.r : 1); c[j * 3 + 1] = t.base[j * 3 + 1] * (q ? q.g : 1); c[j * 3 + 2] = t.base[j * 3 + 2] * (q ? q.b : 1); }
      for (const k in t.geo.attributes) g.setAttribute(k, t.geo.attributes[k]); g.setIndex(t.geo.index); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.boundingSphere = t.geo.boundingSphere; g.boundingBox = t.geo.boundingBox;
      const m = new THREE.Mesh(g, personMat); m.name = h.name + '_all'; m.castShadow = t.cast; m.layers.set(1); h.add(m);
    });
    this.root.traverse(o => {
      if (/^p_/.test(o.name)) this.p[o.name.slice(2)] = o;
      if (o.isMesh && o.material !== personMat) { const n = o.material.name; if (C[n]) { mats[n] ??= paint(Object.assign(o.material.clone(), { color: new THREE.Color(C[n]), userData: {} }), ...KINDS[n]); o.material = mats[n]; } o.castShadow = n === 'shirt' || n === 'pants'; o.layers.set(1); }
    });
    this.p.head.scale.setScalar(1.14); this.off = Math.random() * 9; this.route = null; this.wai = 0; this.home = 0;
  }
  update(dt, t, near) {
    const q = this.p, s = this.off, r = this.root;
    if (this.route) {
      const [x0, x1, sp] = this.route; r.position.x += sp * dt; if (r.position.x > x1 || r.position.x < x0) { this.route[2] *= -1; r.position.x = Math.min(x1, Math.max(x0, r.position.x)); }
      r.rotation.y = sp > 0 ? Math.PI / 2 : -Math.PI / 2; const a = Math.sin(t * 5.2 + s) * .5; q.legL.rotation.x = a; q.legR.rotation.x = -a; q.armL.rotation.x = -a * .8; q.armR.rotation.x = a * .8;
    } else {
      const b = Math.sin(t * 1.4 + s); q.head.rotation.x = b * .03; q.head.rotation.y = Math.sin(t * .4 + s) * .25; q.armL.rotation.x = q.armR.rotation.x = 0; q.armL.rotation.z = .05 + b * .02; q.armR.rotation.z = -.05 - b * .02;
      if (this.dance) { q.armL.rotation.x = -1.9 + Math.sin(t * 6.7 + s) * .5; q.armR.rotation.x = -1.9 - Math.sin(t * 6.7 + s) * .5; r.rotation.z = Math.sin(t * 6.7 + s) * .06; }
      if (this.wai > 0) { this.wai -= dt; q.armL.rotation.set(-1.15, 0, -.62); q.armR.rotation.set(-1.15, 0, .62); q.head.rotation.x = .3; }
      if (near) { let d = Math.atan2(near.x - r.position.x, near.z - r.position.z) - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, dt * 4); }
    }
  }
}
