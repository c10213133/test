import * as THREE from 'three';
import { LITE, ENV } from './gpu.js';
import { thin, join } from './many.js';
import { paint, paintByName, paintMix, KINDS } from './paint.js';
import { RIM, AIRDEF, AIR } from './look.js';
// ---- one bear, three draw calls ----
// A bear is a tree of joints (body, head, arms, bag, hat ...). Its hard parts are one mesh, its skin another, its coat a third; every
// vertex knows its joint, and the joints' matrices go along as uniforms. Hiding a joint (hat.visible = false) folds its vertices away.
const JN = 14, JOINT = { head: `uniform mat4 uJ[${JN}];attribute float aJ;`, normal: 'mat4 J_=uJ[int(aJ+.5)];objectNormal=mat3(J_)*objectNormal;', begin: 'transformed=(uJ[int(aJ+.5)]*vec4(transformed,1.)).xyz;' };
const _inv = new THREE.Matrix4();
export class Joints extends THREE.Object3D { // last child of the root, so everything it reads has been moved already
  constructor(root, list) { super(); this.root = root; this.list = list; this.J = { value: Array.from({ length: JN }, () => new THREE.Matrix4()) }; this.matrixAutoUpdate = false; }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force); _inv.copy(this.matrixWorld).invert(); const L = this.list, J = this.J.value;
    for (let i = 0; i < L.length; i++) { let v = true; for (let o = L[i]; o && o !== this.root; o = o.parent) if (!o.visible || o.off /* something else is worn in its place, see outfits.js */) { v = false; break; } if (v) J[i].multiplyMatrices(_inv, L[i].matrixWorld); else { J[i].makeScale(0, 0, 0); } }
  }
}
// a bear close to the lens turns into a fine net that can be seen through (uSee 1: all there). The test is part of the bears' own programs from the start.
const seeThrough = (m, U) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uSee = U; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uSee;\nvoid main() {\nif(uSee<.99&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uSee)discard;'); }; m.customProgramCacheKey = () => k + 'see'; return m; };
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
export function furMaterial(density, J, shared, uN, uWet) { // uN: live layer count. uWet: 0 dry, 1 soaked: shorter, hanging, darker, in strands
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uWet = uWet; s.uniforms.uDen = { value: density }; s.uniforms.uAir = { value: AIR }; s.uniforms.uN = uN; s.uniforms.uWind = shared.wind; s.uniforms.uJ = J;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${JOINT.head}attribute vec2 aF;uniform float uN,uWet; uniform vec3 uWind; varying float vSh; varying float vF; varying vec3 vBase;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + JOINT.normal)
      .replace('#include <begin_vertex>', `vBase=position; vSh=1.-float(gl_InstanceID)/max(1.,uN-1.);
      vF=smoothstep(.06,.2,position.z)*aF.y; float fl=aF.x*mix(1.,mix(1.,.16,smoothstep(.06,.2,position.z)),aF.y);
      vec3 transformed=position+normal*vSh*fl; float bend=vSh*vSh*fl;
      transformed-=normal*vSh*fl*(.40+.25*sin(position.x*31.+position.y*7.)*sin(position.z*29.))*uWet; transformed.y-=bend*(.55+.35*uWet); transformed+=uWind*bend*(.6+.4*sin(position.y*14.+position.x*9.))*(1.-.8*uWet);${JOINT.begin}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uDen;uniform float uWet; varying float vF; varying float vSh; varying vec3 vBase;
      float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vBase*uDen; vec3 cell=floor(q); float r=fh(cell); float d=length(fract(q)-.5);
      if(vSh>.01 && (r<vSh*.92*(1.-.7*vF) || d>.72*(1.-vSh*.62))) discard;
      float clump=fh(floor(vBase*uDen*.16));
      float streak=fh(floor(vec3(vBase.x*uDen*.5,vBase.y*uDen*.09,vBase.z*uDen*.5)));
      float sk=mix(smoothstep(.0,1.,vSh),.55+.35*vSh,vF); diffuseColor.rgb*=mix(vec3(.34,.36,.50),vec3(1.30,1.20,1.04),sk)*(mix(.80,.92,vF)+mix(.30,.14,vF)*r)*(.82+.24*clump+.16*streak)*(1.-uWet*(.30+.38*streak));`)
      .replace('#include <opaque_fragment>', `
      float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); outgoingLight+=rim*vSh*(.05+diffuseColor.rgb*.55)*irradiance_hint();outgoingLight+=uWet*smoothstep(.55,1.,streak)*(.12+rim)*irradiance_hint()*.8;outgoingLight+=uAir[3].rgb*(rim_(normal,-vViewPosition)*vSh*vSh*.55);
      #include <opaque_fragment>`)
      .replace('void main() {', `${AIRDEF}${RIM}vec3 irradiance_hint(){ return ambientLightColor*.5+vec3(.05); }\nvoid main() {`);
    if (LITE) {
      s.vertexShader = s.vertexShader.replace('#include <shadowmap_pars_vertex>', '#include <shadowmap_pars_vertex>\n' + LIGHT_V).replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n' + LIGHT_V2);
      s.fragmentShader = s.fragmentShader.replace('uniform float uDen;', 'varying vec3 vLit;uniform float uDen;').replace('#include <lights_physical_fragment>', '').replace('#include <lights_fragment_begin>', 'reflectedLight.indirectDiffuse=vLit*diffuseColor.rgb;reflectedLight.indirectSpecular=vLit*.028;').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
    }
  };
  m.customProgramCacheKey = () => 'bearfur'; return m;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = k => k * k * (3 - 2 * k), turn = (o, x, y, z, k) => { const r = o.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
const JOBTIME = [0, 2.2, 2.6, 2, 2.4, 1.7, 9, 4.6];
export const BKINDS = ['cloth', 'metal', 'plush', 'leather', 'weave', 'stitch', 'stitchring', 'wood', 'stone'];

export class Bear {
  constructor(src, pre, scale, shared, layers) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.scale = scale; this.pre = pre;
    const body = src.getObjectByName(pre + '_body').clone(true); body.position.x = 0; body.position.z = 0; this.rig.add(body); this.rig.scale.setScalar(scale);
    this.p = {}; this.furs = []; this.furN = { value: layers }; this.uWet = { value: 0 }; this.uSee = { value: 1 }; this.furMax = layers; this.furLen = .07 * (pre === 'B' ? 1.15 : 1) * scale;
    const glass = []; body.traverse(o => {
      const n = o.name.replace(pre + '_', ''); if (['body', 'head', 'earL', 'earR', 'legL', 'legR', 'armL', 'armR', 'backpack'].includes(n) && !this.p[n]) this.p[n] = o;
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.transparent) { paintByName(o.material); if (o.material.side === 2 && !Object.hasOwn(o.material, 'onBeforeCompile')) glass.push(o); } }
    });
    for (const o of glass) { const [a, b] = o.material.userData.pair ||= [1, 0].map(side => { const m = o.material.clone(); m.side = side; return m; }), f = new THREE.Mesh(o.geometry, b); o.material = a; f.castShadow = f.receiveShadow = true; f.layers.mask = o.layers.mask; o.add(f); } // back and front of the glass as two meshes: three.js does the same with one, but sets up its program twice in every frame
    this.bag = body.getObjectByName(pre + '_bag'); this.mask = body.getObjectByName(pre + '_mask'); this.strap = body.getObjectByName(pre + '_strap'); this.hat = body.getObjectByName(pre + '_hat'); this.maskUp = this.mask.position.clone(); this.gear({});
    this.maskModel = this.mask.clone(); this.weld(body, shared);
    for (const e of [this.p.earL, this.p.earR]) e.userData.p0 = e.position.clone(); this.rest = {}; for (const k in this.p) this.rest[k] = { r: this.p[k].rotation.clone(), y: this.p[k].position.y };
    this.pos = this.root.position; this.vel = new THREE.Vector3(); this.yaw = 0; this.ph = 0; this.ground = true; this.idle = 0; this.wave = 0; this.eat = 0; this.land = 0;
    this.five = 0; this.run = 0; this.f0 = 0; this.y0 = 0; this.vy0 = 0; this.l0 = 0; this.air0 = false; this.look = null; this.gaze = { x: 0, y: 0, w: 0 }; this.free = false; this.job = 0; this.jt = this.jw = this.jl = 0; this.wait = 4; this.wet = 0; this.due = false; this.pair = null;
    this.S = new Float32Array([0, 0, 95, 15, 0, 0, 80, 14, 0, 0, 330, 19, 0, 0, 130, 9, 0, 0, 90, 8, 0, 0, 210, 12]); // lean, roll, squash, hat, sway, flap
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
    this.hard = mesh(join(parts, { aK: 4, aM: 2, aE: 3 }), seeThrough(paintMix(new THREE.MeshStandardMaterial({ name: 'bearparts', vertexColors: true }), BKINDS, { ...JOINT, uniforms: { uJ: J }, patches, glow: true }), this.uSee), 'hard', 0); this.hard.castShadow = false; this.cloth = U => [seeThrough(paintMix(new THREE.MeshStandardMaterial({ name: 'bearparts', vertexColors: true }), BKINDS, { ...JOINT, uniforms: { uJ: U }, patches, glow: true }), this.uSee), depthMat(U), ball]; /* the same program with other joints: for the things in the wardrobe */
    const cast = parts.filter(q => (q.g.boundingSphere || (q.g.computeBoundingSphere(), q.g.boundingSphere)).radius > .06).map(q => ({ g: thin(q.g, .04), m: q.m, j: q.j, aS: [1] })); // simple stand-ins that only throw the shadow of hat, bag and pack
    const lean = join(parts.map(q => ({ ...q, g: thin(q.g, Math.max(.004, q.g.boundingSphere.radius / 15)) })), { aK: 4, aM: 2, aE: 3 }); lean.boundingSphere = ball; this.hards = [this.hard.geometry, lean]; // the same for a few steps away
    const full = join(fur, { aF: 2 }), few = join(fur.map(q => ({ ...q, g: thin(q.g, q.aF[1] ? .045 : .055) })), { aF: 2 }), shells = g => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.boundingSphere = ball; return o; };
    for (const q of fur) q.aS = [0]; this.skin = mesh(join([...fur.map(q => LITE ? { ...q, g: thin(q.g, q.aF[1] ? .045 : .055) } : q), ...cast], { aS: 1 }), seeThrough(skinMaterial(J), this.uSee), 'skin', -2); this.geos = [shells(full), shells(few)]; // skin, then the coat from the tips inward, then the rest of the scene
    { const g = this.skin.geometry, body = g.index.count - cast.reduce((n, q) => n + q.g.index.count, 0); this.skin.onBeforeRender = () => g.setDrawRange(0, body); this.skin.onBeforeShadow = () => g.setDrawRange(0, Infinity); }
    const c = mesh(this.geos[0], seeThrough(furMaterial(pre === 'B' ? 46 : 52, J, shared, this.furN, this.uWet), this.uSee), 'coat', -1); c.castShadow = false; c.layers.set(1); this.furs = [c]; Object.defineProperty(c, 'count', { get: () => c.geometry.instanceCount, set: n => { for (const g of this.geos) g.instanceCount = n; } }); c.count = this.furN.value; this.root.add(R);
  }
  wrap(on) { // temple sarong
    if (on && !this.skirt) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d'); k.fillStyle = this.pre === 'A' ? '#1f5c62' : '#7a2d55'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#e8c878'; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { k.beginPath(); k.ellipse(16 + i * 32 + (j % 2) * 16, 24 + j * 30, 7, 4, .7, 0, 7); k.ellipse(16 + i * 32 + (j % 2) * 16, 24 + j * 30, 7, 4, -.7, 0, 7); k.fill(); } k.fillRect(0, 108, 256, 8); k.fillRect(0, 120, 256, 3); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; t.colorSpace = THREE.SRGBColorSpace; const pr = [[.475, .20], [.47, .30], [.455, .45], [.44, .60], [.41, .66]].map(p => new THREE.Vector2(...p)); this.skirt = new THREE.Mesh(new THREE.LatheGeometry(pr, 36), paint(new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: 2 }), 'cloth')); this.skirt.scale.z = .93; this.skirt.castShadow = true; this.rig.add(this.skirt); }
    this.wrapped = !!on; if (this.skirt) this.skirt.visible = !!on;
  }
  // what the bear wears. mask: 'up' on the forehead, 'eyes' for diving, false for none
  gear({ mask = this.pre === 'B' ? 'up' : false, land = true } = {}) {
    const hs = this.pre === 'B' ? 1.2 : 1; this.mask.visible = this.strap.visible = !!mask; this.mask.position.copy(this.maskUp); this.mask.rotation.x = 0;
    if (mask === 'eyes') { this.mask.position.y -= .165 * hs; this.mask.position.z += .150 * hs; this.mask.rotation.x = .72; }
    this.dry = land; for (const o of [this.hat, this.p.backpack, this.bag]) if (o) o.visible = land;
  }
  lie(on) { this.lying = on; for (const o of [this.p.backpack, this.hat, this.bag]) if (o) o.visible = !on; if (!on) { this.rig.rotation.set(0, 0, 0); this.rig.position.set(0, 0, 0); } }
  setLayers(n) { this.furMax = n; this.furN.value = n; for (const f of this.furs) f.count = n; }
  // Fewer shells when the coat is small on screen: about 1.25 shells for each pixel of fur length, so the gaps stay under a pixel.
  // px: pixels per radian of view (buffer height / 2 / tan(fov / 2)). Steps of two with a dead band, so it does not flicker.
  lod(cam, px) {
    const d = Math.max(.3, cam.position.distanceTo(this.root.position) - 1.3 * this.scale), want = Math.min(this.furMax, Math.max(6, Math.ceil(this.furLen / d * px * 1.25) + 3)), n = this.furN.value, g = this.geos, c = this.furs[0], ppm = px / d, lim = LITE ? 420 : 150; if (c.geometry === g[0] ? ppm < lim : ppm > lim * 1.2) { const i = c.geometry === g[0] ? 1 : 0; c.geometry = g[i]; this.hard.geometry = this.hards[i]; this.worn?.detail(i); } // pixels per metre
    if (want === n || (want < this.furMax && Math.abs(want - n) < 2)) return; this.furN.value = want; for (const f of this.furs) f.count = want;
  }
  // ---- movement with weight. The controls move the bear in the same frame; everything here is only laid over that movement. ----
  // Springs [value, speed, stiffness, damping] make things follow late: body lean, squash, hat, bag, backpack, ears.
  spring(i, goal, dt) { const S = this.S, v = S[i], a = (goal - v) * S[i + 2] - S[i + 1] * S[i + 3]; S[i + 1] += a * dt; return S[i] = v + S[i + 1] * dt; }
  animate(dt, t) {
    const s = this.scale, P = this.p, rig = this.rig;
    if (this.lying) { const b = Math.sin(t * 1.3 + s * 4); rig.rotation.x = -Math.PI / 2; rig.position.x = 0; rig.position.y = .50 * s; rig.scale.set(s, s, s * (1 + b * .012)); P.body.rotation.set(0, 0, 0); P.armL.rotation.set(0, 0, .5); P.armR.rotation.set(0, 0, -.5); P.legL.rotation.set(0, 0, .1); P.legR.rotation.set(0, 0, -.1); P.head.rotation.set(0, b * .04, 0); return; }
    const h = Math.min(.034, Math.max(.001, dt)), vx = this.vel.x, vz = this.vel.z, v = Math.hypot(vx, vz), ease = Math.min(1, dt * 16), still = v < .2, B = this.pre === 'B';
    // ---- what the body feels: pushing off, braking, turning, jumping, landing ----
    const yaw = this.root.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw); let dy = yaw - this.y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.y0 = yaw; if (Math.abs(dy) > 1) dy = 0;
    const fwd = vx * sy + vz * cy, push = clamp((fwd - this.f0) / h, -40, 40), rate = dt > 0 ? clamp(dy / h, -7, 7) : 0; this.f0 = fwd;
    const lean = this.spring(0, clamp(push * .012, -.2, .2), h), roll = this.spring(4, clamp(-rate * (.35 + v) * .02, -.24, .24), h), air = !this.ground, vy = this.vel.y;
    if (air && !this.air0 && vy > 1.5) { this.S[8] = -.13; this.S[9] = 1.6 + vy * .12; } // gather, then stretch: both within the first instants of the leap
    if (this.land > this.l0 + .3) { this.S[9] -= 1.1 + Math.min(9, -this.vy0) * .34; this.S[13] += 3.2; this.S[17] -= 3; } // the weight arrives
    this.air0 = air; this.l0 = this.land; this.vy0 = vy; const q = this.spring(8, air ? clamp(Math.abs(vy) * .014 - .02, -.02, .07) : 0, h);
    // ---- gait: a waddling walk, and a gallop of its own from a jog on ----
    const run = this.run += ((v > 5 ? 1 : v < 3.9 ? 0 : (v - 3.9) / 1.1) - this.run) * Math.min(1, dt * 9), go = Math.min(1, v / 1.6);
    this.ph += dt * v * (2.1 - .62 * run) / Math.sqrt(s); this.idle = still ? this.idle + dt : 0; this.land = Math.max(0, this.land - dt * 5); this.wave = Math.max(0, this.wave - dt); this.eat = Math.max(0, this.eat - dt); this.five = Math.max(0, this.five - dt);
    const a = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(t * 1.9 + s * 5), swing = (.62 + .42 * run) * go;
    // up and down twice per stride: low when a foot takes the weight, floating between the leaps of a run
    let y = (Math.abs(c) * (.05 + .05 * run) - .012) * go * s, x = -a * .022 * go * (1 - run * .7) * s, pitch = (.05 * go + .15 * run) * (air ? .5 : 1) + lean + Math.sin(this.ph * 2 + .6) * .035 * run * go, bank = roll + a * (.075 - .035 * run) * go, sq = q + br * .006 + (Math.abs(c) - .6) * .03 * go;
    let hx = -pitch * .7 + br * .018 - a * a * .03 * go, hy = clamp(rate * .11, -.45, .45), hz = -bank * .75; const tw = a * (.13 + .07 * run) * go; // shoulders turn against the hips
    let lx = a * swing, rx = -a * swing, lz = .02, rz = -.02, ly = 0;
    let ax = -a * (.55 + .5 * run) * go, bx = a * (.55 + .5 * run) * go, az = .08 + .10 * go + br * .02, bz = -az, ay = 0, by = 0;
    if (air) { const up = clamp(vy / 4, -1, 1); lx = -.75 * up - .25; rx = .55 * up - .25; ax = -.6 - .5 * (1 - up); bx = ax; az = .95 + .35 * (1 - up); bz = -az; pitch += -.10 * up; hx += .12 * up; } // knees up on the way up, arms and feet reach for the ground on the way down
    // ---- looking: at what is interesting nearby ----
    const g = this.gaze; const L = this.free ? this.look : null; if (g.w > .01 || L) { g.w += ((L && v < 4.5 ? 1 : 0) - g.w) * Math.min(1, dt * 5); if (L) { const p = this.root.position, ex = L.x - p.x, ez = L.z - p.z, d = Math.hypot(ex, ez); let w = Math.atan2(ex, ez) - yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); const far = Math.abs(w) > 1.9 ? 0 : 1; g.y += (clamp(w, -.95, .95) * far - g.y) * Math.min(1, dt * 6); g.x += (clamp(-Math.atan2(L.y - p.y - 1.25 * s, Math.max(.4, d)), -.6, .4) * far - g.x) * Math.min(1, dt * 6); } hy += g.y * g.w; hx += g.x * g.w; }
    else if (this.idle > 4) hy += Math.sin(t * .5 + s * 9) * .4 * Math.min(1, this.idle - 4);
    // ---- with nothing to do: small acts, one at a time ----
    const W = this.act(dt, h), k = this.job, u = this.jt, n = this.free && !(this.wave > 0 || this.eat > 0 || this.five > 0 || air) ? W : 0;
    if (n > .001) switch (k) {
      case 1: { const r = Math.sin(t * 24) * .13; bx = mix(bx, -2.55 + r, n); bz = mix(bz, .28 + r * .5, n); hz += -.26 * n; hx += .08 * n; hy *= 1 - n; bank += .035 * n; lz += .03 * n; break; } // scratch behind the ear
      case 2: { const o = Math.sin(Math.min(1, u / 2.6) * Math.PI); ax = mix(ax, -2.5 * o, n); bx = mix(bx, -2.35 * o, n); az = mix(az, .5 + .3 * o, n); bz = mix(bz, -.5 - .3 * o, n); hx -= .42 * o * n; pitch -= .10 * o * n; sq += .055 * o * n; break; } // a yawn with the whole body
      case 3: { const r = Math.sin(clamp((u - .5) / 1, 0, 1) * Math.PI * 4) * .07; ax = mix(ax, -2.72, n); bx = mix(bx, -2.72, n); az = mix(az, -.10, n); bz = mix(bz, .10, n); hx += (.10 + r) * n; if (this.hat) this.S[12] += r * n * .3; break; } // both paws at the hat
      case 4: { const r = Math.sin(t * 15) * .03; pitch += .34 * n; hx += (.22 + r) * n; ax = mix(ax, .35, n); bx = mix(bx, .35, n); lx += -.10 * n; y -= .02 * s * n; hy *= 1 - n; break; } // down to a flower
      case 5: { const f = Math.exp(-u * 1.6) * Math.sin(u * 34) * n; hy += f * .55; bank += f * .10; ax += .2 * n; az += Math.abs(f) * .8; bz -= Math.abs(f) * .8; this.S[17] += f * 2.2; y -= .015 * s * n; break; } // shake the water off
      case 6: { y -= .37 * s * n; lx = mix(lx, -1.46, n); rx = mix(rx, -1.46, n); ly = .24 * n; ax = mix(ax, -.55, n); bx = mix(bx, -.55, n); az = mix(az, .16, n); bz = mix(bz, -.16, n); pitch -= .06 * n; hz += Math.sin(t * .7 + s) * .06 * n; break; } // sit down and wait
      case 7: { bank += Math.sin(u * 1.3) * .07 * n; x += Math.sin(u * 1.3) * .035 * s * n; hz -= Math.sin(u * 1.3) * .05 * n; rx += Math.max(0, Math.sin(u * 13)) * -.22 * n * (u > 1.4 ? 1 : 0); break; } // from one foot to the other, and a tapping toe
    }
    if (this.wide) { az += this.wide; bz -= this.wide; } if (this.hold && !(k && n > .3)) { bx = this.hold[0] + br * .03 + a * .06 * go; bz = this.hold[1]; by = 0; } // a ring round the hips, something in the paw
    // ---- with the whole body: waving, eating, high five ----
    if (this.wave > 0) { const w = Math.min(1, this.wave * 5), r = Math.sin(t * 10.5); bx = mix(bx, -2.75, w); bz = mix(bz, -.32 + r * .38, w); az = mix(az, .34 - r * .08, w); bank += (.07 + r * .045) * w; hz += (-.10 - r * .05) * w; y += Math.abs(Math.cos(t * 5.25)) * .022 * s * w * (1 - go); sq += r * .010 * w; hx -= .06 * w; }
    if (this.eat > 0) { const r = Math.sin(t * 12); ax = bx = -1.9 + r * .15; ay = -.5; by = .5; az = bz = 0; hx += .15 + r * .06; sq += Math.max(0, r) * .008; }
    if (this.five > 0) { const f = 1 - this.five / 1.1, r = f < .32 ? smooth(f / .32) : 1 - smooth((f - .32) / .68), hit = Math.exp(-Math.abs(f - .34) * 26); if (B) { bx = mix(bx, -2.9, r); bz = mix(bz, .05, r); sq += .05 * r; hx -= .3 * r; } else { bx = mix(bx, -1.25, r); bz = mix(bz, .10, r); pitch += .20 * r; y -= .03 * s * r; hx += .10 * r; } ax = mix(ax, .5, r); bank -= .06 * r; sq -= hit * .03; }
    if (this.bag?.visible && !this.bag.off) { az += .40; ax *= .45; } // left arm holds the underarm bag
    // ---- lay it on: legs and arms follow quickly, a wave or a landing never has to wait ----
    turn(P.legL, lx, ly, lz, ease); turn(P.legR, rx, -ly, rz, ease); turn(P.armL, ax, ay, az, ease); turn(P.armR, bx, by, bz, ease); turn(P.head, hx, hy - tw * .8 * go, hz, Math.min(1, dt * 12));
    P.body.rotation.y = tw; P.legL.rotation.y -= tw * .9 * ease; P.legR.rotation.y -= tw * .9 * ease; // the hips stay behind the shoulders
    rig.position.x = x; rig.position.y = y; rig.rotation.x = pitch; rig.rotation.z = bank; const sh = clamp(sq, -.24, .16); rig.scale.set(s * (1 - sh * .62), s * (1 + sh), s * (1 - sh * .62));
    // ---- what hangs on the bear comes along late ----
    const jolt = Math.abs(c) * go, hat = this.spring(12, clamp(-push * .006 - pitch * .10, -.16, .16), h), sway = this.spring(16, clamp(-rate * .05 + a * .05 * go, -.3, .3), h), flap = this.spring(20, clamp(push * .012 + (air ? -vy * .05 : 0) + jolt * .10 * (1 + run), -.5, .5), h);
    if (this.hat) { this.hat.rotation.x = hat; this.hat.rotation.z = sway * .35; } if (P.backpack) { P.backpack.rotation.x = flap * .28; P.backpack.rotation.z = -sway * .5; P.backpack.position.y = this.rest.backpack.y - jolt * .014 * go; } if (this.bag) { this.bag.rotation.x = flap * .8; this.bag.rotation.z = sway * 1.1; }
    { const u = this.hat?.visible && !this.hat.off || this.flat ? 1 : 0; if ((this.under || 0) !== u) { this.under = u; for (const o of [P.earL, P.earR]) { o.position.copy(o.userData.p0); o.scale.setScalar(u ? .85 : 1); if (u) { o.position.y -= .12 * (B ? 1.2 : 1); o.position.x *= 1.05; } } } } // the ears lie flat under the brim
    const te = Math.sin(t * .9 + s * 7) > .96 ? Math.sin(t * 40) * .16 : 0; P.earL.rotation.z = te - flap * .5 + sway * .5; P.earR.rotation.z = -te + flap * .5 + sway * .5; P.earL.rotation.x = P.earR.rotation.x = -flap * .55;
    let d = this.yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 11); this.free = false;
  }
  // which small act, and how much of it shows (0..1). A first step ends it at once.
  act(dt, h) {
    if (!this.free || this.pair || this.idle < .05) { this.jw *= Math.exp(-dt * 20); if (this.jw < .02) { this.jw = 0; this.job = 0; } this.wait = this.due ? .6 : 5 + Math.random() * 4; return this.jw; }
    if (!this.job) { this.wait -= dt; if (this.wait < 0) { const r = Math.random(); this.jt = 0; this.job = this.due ? 5 : this.idle > 13 ? 6 : r < .2 ? 1 : r < .4 ? 2 : r < .6 && this.hat?.visible && !this.hat.off ? 3 : r < .75 ? 4 : 7; this.due = false; this.jl = JOBTIME[this.job]; } return 0; }
    this.jt += dt; const on = this.jt < this.jl ? 1 : 0; this.jw += (on - this.jw) * Math.min(1, dt * (on ? 7 : 6)); if (!on && this.jw < .02) { this.jw = 0; this.job = 0; this.wait = 2 + Math.random() * 5; } return this.jw;
  }
}
