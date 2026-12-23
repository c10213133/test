import * as THREE from 'three';
import { LITE, ENV } from './gpu.js';
import { thin, join } from './many.js';
import { paint, paintByName, paintMix, KINDS } from './paint.js';
import { personModel, holders, part } from './many.js';

// ---- one bear, three draw calls ----
// A bear is a tree of joints (body, head, arms, bag, hat ...). Its hard parts are one mesh, its skin another, its coat a third; every
// vertex knows its joint, and the joints' matrices go along as uniforms. Hiding a joint (hat.visible = false) folds its vertices away.
const JN = 14, JOINT = { head: `uniform mat4 uJ[${JN}];attribute float aJ;`, normal: 'mat4 J_=uJ[int(aJ+.5)];objectNormal=mat3(J_)*objectNormal;', begin: 'transformed=(uJ[int(aJ+.5)]*vec4(transformed,1.)).xyz;' };
const _inv = new THREE.Matrix4();
class Joints extends THREE.Object3D { // last child of the root, so everything it reads has been moved already
  constructor(root, list) { super(); this.root = root; this.list = list; this.J = { value: Array.from({ length: JN }, () => new THREE.Matrix4()) }; this.matrixAutoUpdate = false; }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force); _inv.copy(this.matrixWorld).invert(); const L = this.list, J = this.J.value;
    for (let i = 0; i < L.length; i++) { let v = true; for (let o = L[i]; o && o !== this.root; o = o.parent) if (!o.visible) { v = false; break; } if (v) J[i].multiplyMatrices(_inv, L[i].matrixWorld); else { J[i].makeScale(0, 0, 0); } }
  }
}
const depthMat = (J, inset) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uJ = J; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + JOINT.head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + JOINT.begin); }; m.customProgramCacheKey = () => 'joints'; return m; };
// the skin under the coat only hides what is behind it and casts the shadow: it writes no colour, except into the reflection
function skinMaterial(J) {
  const m = new THREE.MeshStandardMaterial({ name: 'fur', vertexColors: true, color: 0x777777, roughness: .92, colorWrite: false }); m.onBeforeCompile = s => { s.uniforms.uJ = J; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;' + JOINT.head).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + JOINT.normal).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed-=normal*.006;' + JOINT.begin + 'transformed*=1.-aS;'); }; m.customProgramCacheKey = () => 'bearskin'; return m;
}
// ---- shell fur: the coat mesh is redrawn N times, each layer pushed outward and thinned into strands ----
// LITE: the light is worked out per corner of the mesh (its corners lie closer together than the texels of the shadow map), so a pixel
// of fur is a few lines of arithmetic without a single texture read.
const LIGHT_V = `
  #include <packing>
  #include <lights_pars_begin>
  varying vec3 vLit;uniform sampler2D envMap;uniform float envMapIntensity;uniform mat3 envMapRotation;
  #define ENVMAP_TYPE_CUBE_UV
  #define CUBEUV_TEXEL_WIDTH ${(1 / (3 * Math.max(ENV, 112))).toFixed(8)}
  #define CUBEUV_TEXEL_HEIGHT ${(1 / (4 * ENV)).toFixed(8)}
  #define CUBEUV_MAX_MIP ${Math.log2(ENV).toFixed(1)}
  #include <cube_uv_reflection_fragment>
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  float sT_(vec2 p,float z){return step(z,unpackRGBAToDepth(texture2D(directionalShadowMap[0],p)));}
  float sun_(vec4 c,vec2 sz,float bias){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;vec2 p=c.xy*sz,f=fract(p),o=(floor(p)-.5)/sz,t=1./sz;float s=0.;for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec2 w=vec2(i==0?1.-f.x:i==1?1.:f.x,j==0?1.-f.y:j==1?1.:f.y);s+=w.x*w.y*sT_(o+vec2(i,j)*t,c.z);}return s*.25;}
  #endif`, LIGHT_V2 = `
  {vec3 N=normalize(transformedNormal),P=mvPosition.xyz,E=vec3(0.);IncidentLight l_;
  #pragma unroll_loop_start
  for(int i=0;i<NUM_POINT_LIGHTS;i++){if(pointLights[i].color!=vec3(0.)){getPointLightInfo(pointLights[i],P,l_);E+=max(dot(N,l_.direction),0.)*l_.color;}}
  #pragma unroll_loop_end
  #if NUM_SPOT_LIGHTS > 0
  if(spotLights[0].color!=vec3(0.)){getSpotLightInfo(spotLights[0],P,l_);E+=max(dot(N,l_.direction),0.)*l_.color;}
  #endif
  float d_=max(dot(N,directionalLights[0].direction),0.);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if(d_>0.)d_*=sun_(vDirectionalShadowCoord[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias);
  #endif
  E+=d_*directionalLights[0].color+ambientLightColor+getHemisphereLightIrradiance(hemisphereLights[0],N);
  vLit=E*RECIPROCAL_PI+textureCubeUV(envMap,envMapRotation*inverseTransformDirection(N,viewMatrix),1.).rgb*envMapIntensity;}`;
export function furMaterial(density, J, shared, uN) { // uN: live layer count
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uDen = { value: density }; s.uniforms.uN = uN; s.uniforms.uWind = shared.wind; s.uniforms.uJ = J;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${JOINT.head}attribute vec2 aF;uniform float uN; uniform vec3 uWind; varying float vSh; varying float vF; varying vec3 vBase;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + JOINT.normal)
      .replace('#include <begin_vertex>', `vBase=position; vSh=1.-float(gl_InstanceID)/max(1.,uN-1.);
      vF=smoothstep(.06,.2,position.z)*aF.y; float fl=aF.x*mix(1.,mix(1.,.16,smoothstep(.06,.2,position.z)),aF.y);
      vec3 transformed=position+normal*vSh*fl; float bend=vSh*vSh*fl;
      transformed.y-=bend*.55; transformed+=uWind*bend*(.6+.4*sin(position.y*14.+position.x*9.));${JOINT.begin}`);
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
    if (LITE) {
      s.vertexShader = s.vertexShader.replace('#include <shadowmap_pars_vertex>', '#include <shadowmap_pars_vertex>\n' + LIGHT_V).replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n' + LIGHT_V2);
      s.fragmentShader = s.fragmentShader.replace('uniform float uDen;', 'varying vec3 vLit;uniform float uDen;').replace('#include <lights_physical_fragment>', '').replace('#include <lights_fragment_begin>', 'reflectedLight.indirectDiffuse=vLit*diffuseColor.rgb;reflectedLight.indirectSpecular=vLit*.028;').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
    }
  };
  m.customProgramCacheKey = () => 'bearfur'; return m;
}
const BKINDS = ['cloth', 'metal', 'plush', 'leather', 'weave', 'stitch', 'stitchring', 'wood', 'stone'];

export class Bear {
  constructor(src, pre, scale, shared, layers) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.scale = scale; this.pre = pre;
    const body = src.getObjectByName(pre + '_body').clone(true); body.position.x = 0; body.position.z = 0; this.rig.add(body); this.rig.scale.setScalar(scale);
    this.p = {}; this.furs = []; this.furN = { value: layers }; this.furMax = layers; this.furLen = .07 * (pre === 'B' ? 1.15 : 1) * scale;
    body.traverse(o => {
      const n = o.name.replace(pre + '_', ''); if (['body', 'head', 'earL', 'earR', 'legL', 'legR', 'armL', 'armR', 'backpack'].includes(n) && !this.p[n]) this.p[n] = o;
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.transparent) paintByName(o.material); }
    });
    this.bag = body.getObjectByName(pre + '_bag'); this.mask = body.getObjectByName(pre + '_mask'); this.strap = body.getObjectByName(pre + '_strap'); this.hat = body.getObjectByName(pre + '_hat'); this.maskUp = this.mask.position.clone(); this.gear({});
    this.maskModel = this.mask.clone(); this.weld(body, shared);
    this.rest = {}; for (const k in this.p) this.rest[k] = { r: this.p[k].rotation.clone(), y: this.p[k].position.y };
    this.pos = this.root.position; this.vel = new THREE.Vector3(); this.yaw = 0; this.ph = 0; this.ground = true; this.idle = 0; this.wave = 0; this.eat = 0; this.land = 0;
  }
  weld(body, shared) {
    const pre = this.pre, joints = [], parts = [], fur = [], patches = [], one = new THREE.Matrix4(); this.rig.updateMatrixWorld(true);
    const node = o => { const q = new THREE.Object3D(); q.name = o.name; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.visible = o.visible; const p = o.parent; p.children[p.children.indexOf(o)] = q; q.parent = p; o.parent = null; for (const c of [...o.children]) q.add(c); return q; };
    const meshes = []; body.traverse(o => { if (o.isMesh && !o.material.transparent) meshes.push(o); });
    for (const o of meshes) {
      let j = o.parent, M = one; if (o === body || o === this.strap) { const q = node(o); if (o === body) { body = this.p.body = q; } else this.strap = q; j = q; } else { o.updateMatrix(); M = o.matrix.clone(); o.parent.remove(o); }
      let i = joints.indexOf(j); if (i < 0) i = joints.push(j) - 1; const m = o.material, K = KINDS[m.name];
      if (m.name === 'fur') { const head = /head|ear/.test(o.name + j.name); fur.push({ g: o.geometry, m: M, j: i, vc: true, aF: [(head ? .05 : .07) * (pre === 'B' ? 1.15 : 1), /head/.test(o.name + j.name) ? 1 : 0] }); continue; }
      const s = K?.[1]?.scale || 1, k = K?.[1]?.bump ?? .03, pt = K?.[1]?.patch; if (pt) patches.push(pt); const blue = pre === 'A' && m.name === 'eye', e = blue ? new THREE.Color('#10508f').multiplyScalar(.55) : m.emissive.clone().multiplyScalar(m.emissiveIntensity); // Big Bear has blue eyes
      parts.push({ g: o.geometry, m: M, j: i, c: blue ? new THREE.Color('#3d9df0') : m.color, aK: [K ? BKINDS.indexOf(K[0]) + 1 : 0, s, k / s, pt ? patches.length : 0], aM: [m.roughness, m.metalness], aE: [e.r, e.g, e.b] }); if (K && !BKINDS.includes(K[0])) console.error('bear kind ' + K[0]);
    }
    if (joints.length > JN) console.error('bear: too many joints'); const R = new Joints(this.root, joints), J = R.J, ball = new THREE.Sphere(new THREE.Vector3(0, .8 * this.scale, 0), 2.6 * this.scale); this.joints = R;
    const mesh = (g, m, name, order) => { const o = new THREE.Mesh(g, m); g.boundingSphere = ball; o.name = name; o.castShadow = o.receiveShadow = true; o.renderOrder = order; o.customDepthMaterial = DM; R.add(o); return o; }, DM = depthMat(J);
    // vertex colours of the model are kept for the coat only; the hard parts have flat colours
    this.hard = mesh(join(parts, { aK: 4, aM: 2, aE: 3 }), paintMix(new THREE.MeshStandardMaterial({ name: 'bearparts', vertexColors: true }), BKINDS, { ...JOINT, uniforms: { uJ: J }, patches, glow: true }), 'hard', 0); this.hard.castShadow = false;
    const cast = parts.filter(q => (q.g.boundingSphere || (q.g.computeBoundingSphere(), q.g.boundingSphere)).radius > .06).map(q => ({ g: thin(q.g, .04), m: q.m, j: q.j, aS: [1] })); // simple stand-ins that only throw the shadow of hat, bag and pack
    const lean = join(parts.map(q => ({ ...q, g: thin(q.g, Math.max(.004, q.g.boundingSphere.radius / 15)) })), { aK: 4, aM: 2, aE: 3 }); lean.boundingSphere = ball; this.hards = [this.hard.geometry, lean]; // the same for a few steps away
    const full = join(fur, { aF: 2 }), few = join(fur.map(q => ({ ...q, g: thin(q.g, q.aF[1] ? .045 : .055) })), { aF: 2 }), shells = g => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.boundingSphere = ball; return o; };
    for (const q of fur) q.aS = [0]; this.skin = mesh(join([...fur.map(q => LITE ? { ...q, g: thin(q.g, q.aF[1] ? .045 : .055) } : q), ...cast], { aS: 1 }), skinMaterial(J), 'skin', -2); this.geos = [shells(full), shells(few)]; // skin, then the coat from the tips inward, then the rest of the scene
    { const g = this.skin.geometry, body = g.index.count - cast.reduce((n, q) => n + q.g.index.count, 0); this.skin.onBeforeRender = () => g.setDrawRange(0, body); this.skin.onBeforeShadow = () => g.setDrawRange(0, Infinity); }
    const c = mesh(this.geos[0], furMaterial(pre === 'B' ? 46 : 52, J, shared, this.furN), 'coat', -1); c.castShadow = false; c.layers.set(1); this.furs = [c]; Object.defineProperty(c, 'count', { get: () => c.geometry.instanceCount, set: n => { for (const g of this.geos) g.instanceCount = n; } }); c.count = this.furN.value; this.root.add(R);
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
    const d = Math.max(.3, cam.position.distanceTo(this.root.position) - 1.3 * this.scale), want = Math.min(this.furMax, Math.max(6, Math.ceil(this.furLen / d * px * 1.25) + 3)), n = this.furN.value, g = this.geos, c = this.furs[0], ppm = px / d, lim = LITE ? 420 : 150; if (c.geometry === g[0] ? ppm < lim : ppm > lim * 1.2) { const i = c.geometry === g[0] ? 1 : 0; c.geometry = g[i]; this.hard.geometry = this.hards[i]; } // pixels per metre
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

// ---- people: all of them are two draw calls (near and far), see Crowd in many.js. A person here is only a tree of joints and four colours. ----
export class Person {
  constructor(src, { shirt = '#fff', pants = '#2b3440', skin = '#b9794f', hair = '#15100e' }) {
    this.model = personModel(src); this.root = src.clone(true); this.root.position.set(0, 0, 0); this.p = {}; this.tint = [shirt, pants, skin, hair].map(c => new THREE.Color(c));
    this.joints = holders(this.root); for (const h of this.joints) for (const k of h.children.filter(part)) h.remove(k);
    this.root.traverse(o => { if (/^p_/.test(o.name)) this.p[o.name.slice(2)] = o; if (o.isMesh) o.layers.set(1); });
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
