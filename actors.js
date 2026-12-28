import * as THREE from 'three';
import { LITE, ENV } from './gpu.js';
import { thin, join } from './many.js';
import { paint, paintByName, paintMix, KINDS } from './paint.js';
import { RIM, AIRDEF, AIR } from './look.js';
import { dye, study } from './coats.js';
// ---- one bear, three draw calls ----
// A bear is a tree of joints (body, head, arms, bag, hat ...). Its hard parts are one mesh, its skin another, its coat a third; every
// vertex knows its joint, and the joints' matrices go along as uniforms. Hiding a joint (hat.visible = false) folds its vertices away.
const JN = 14, JOINT = { head: `uniform mat4 uJ[${JN}];attribute float aJ;`, normal: 'mat4 J_=uJ[int(aJ+.5)];objectNormal=mat3(J_)*objectNormal;', begin: 'transformed=(uJ[int(aJ+.5)]*vec4(transformed,1.)).xyz;' };
const _inv = new THREE.Matrix4();
// ---- only the side that the lens can see ----
// A coat is drawn up to 18 times, and more than half of each layer lies on the far side of the bear or, close to the lens, outside the picture.
// For every joint the triangles that can be seen are kept in a list; it is made anew when the lens has moved so far round that joint
// that a triangle could turn into view (each one is let in a little earlier than needed, so nothing is ever missing).
const EASE = .11;
class Side {
  constructor(g, soft, calm) { // calm: how quiet each joint is (0 body, 1 head, more: what swings): the quiet ones stand first in the list, so that a step writes only its end anew. soft: hair stands along the normals of the corners
    const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aJ.array, own = g.index.array.slice(), n = own.length / 3, ord = Array.from({ length: n }, (_, t) => t).sort((a, b) => calm[A[own[a * 3]]] - calm[A[own[b * 3]]] || A[own[a * 3]] - A[own[b * 3]] || a - b);
    this.T = new Uint16Array(n * 3); this.F = new Float32Array(n * 8); this.pick = new Uint16Array(n * 3); this.G = []; this.g = g; this.on = false; this.n = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), u = new THREE.Vector3(); let G = null;
    ord.forEach((t, o) => { const i = own[t * 3], j = own[t * 3 + 1], k = own[t * 3 + 2]; this.T.set([i, j, k], o * 3); a.fromArray(P, i * 3); b.fromArray(P, j * 3); c.fromArray(P, k * 3); m.copy(a).add(b).add(c).divideScalar(3); const r = Math.max(m.distanceTo(a), m.distanceTo(b), m.distanceTo(c)); b.sub(a); c.sub(a); u.crossVectors(b, c); const flat = u.length() < 1e-12; u.normalize(); let lean = 0; for (const q of [i, j, k]) lean = Math.max(lean, u.distanceTo(a.fromArray(N, q * 3)));
      this.F.set([m.x, m.y, m.z, u.x, u.y, u.z, flat ? 9 : soft ? Math.min(1, lean + .10) : .01, r + (soft ? .1 : .01)], o * 8); if (!G || G.j !== A[i]) this.G.push(G = { j: A[i], from: o, to: o, n: 0, x: 0, y: 0, z: 0, r: 0, e: new Float64Array(3).fill(1e9), p: new Float64Array(16).fill(1e9), clip: false, gone: false }); G.to = o + 1; });
    for (const q of this.G) { for (let t = q.from; t < q.to; t++) { q.x += this.F[t * 8]; q.y += this.F[t * 8 + 1]; q.z += this.F[t * 8 + 2]; } const d = 1 / (q.to - q.from); q.x *= d; q.y *= d; q.z *= d; for (let t = q.from; t < q.to; t++) q.r = Math.max(q.r, Math.hypot(this.F[t * 8] - q.x, this.F[t * 8 + 1] - q.y, this.F[t * 8 + 2] - q.z)); }
    g.index.setUsage(THREE.DynamicDrawUsage);
  }
  // E: the lens in the space of each joint (three numbers), W: four planes of the picture there (sixteen), clip: near enough for the planes to matter
  look(E, W, gone, clip) {
    let dirty = -1; const F = this.F, T = this.T, D = this.pick;
    for (let i = 0; i < this.G.length; i++) {
      const q = this.G[i], j = q.j; if (gone[j] === 1) { if (!q.gone || q.n) { q.gone = true; q.n = 0; if (dirty < 0) dirty = i; } continue; }
      const ax = E[j * 3], ay = E[j * 3 + 1], az = E[j * 3 + 2], e = q.e; let fresh = q.gone || q.clip !== clip;
      if (!fresh) { const ux = ax - q.x, uy = ay - q.y, uz = az - q.z, d = Math.max(.02, Math.sqrt(ux * ux + uy * uy + uz * uz) - q.r) * EASE; fresh = Math.abs(ax - e[0]) + Math.abs(ay - e[1]) + Math.abs(az - e[2]) > d; }
      if (!fresh && clip) for (let k = 0; k < 4 && !fresh; k++) { const o = j * 16 + k * 4, p = k * 4, u = W[o] - q.p[p], v = W[o + 1] - q.p[p + 1], w = W[o + 2] - q.p[p + 2]; fresh = Math.abs(u * q.x + v * q.y + w * q.z + W[o + 3] - q.p[p + 3]) + (Math.abs(u) + Math.abs(v) + Math.abs(w)) * q.r > .07; }
      if (!fresh) continue; if (dirty < 0) dirty = i; q.gone = false; q.clip = clip; e[0] = ax; e[1] = ay; e[2] = az; if (clip) for (let k = 0; k < 16; k++) q.p[k] = W[j * 16 + k];
      let n = q.from * 3; const from = n; for (let t = q.from; t < q.to; t++) { const f = t * 8, x = F[f], y = F[f + 1], z = F[f + 2], s = F[f + 6] + EASE, dx = ax - x, dy = ay - y, dz = az - z, h = dx * F[f + 3] + dy * F[f + 4] + dz * F[f + 5];
        if (h < 0 && h * h > s * s * (dx * dx + dy * dy + dz * dz)) continue;
        if (clip) { const r = -F[f + 7] - .08, o = j * 16; if (W[o] * x + W[o + 1] * y + W[o + 2] * z + W[o + 3] < r || W[o + 4] * x + W[o + 5] * y + W[o + 6] * z + W[o + 7] < r || W[o + 8] * x + W[o + 9] * y + W[o + 10] * z + W[o + 11] < r || W[o + 12] * x + W[o + 13] * y + W[o + 14] * z + W[o + 15] < r) continue; }
        const c = t * 3; D[n++] = T[c]; D[n++] = T[c + 1]; D[n++] = T[c + 2]; }
      q.n = n - from;
    }
    if (dirty >= 0) this.lay(dirty);
  }
  lay(k = 0) { const ix = this.g.index, I = ix.array, D = this.pick, G = this.G; let n = 0; for (let g = 0; g < k; g++) n += G[g].n; const a = n; for (let g = k; g < G.length; g++) { const q = G[g]; for (let i = q.from * 3, e = i + q.n; i < e; i++) I[n++] = D[i]; } this.n = n; if (n > a) { ix.addUpdateRange(a, n - a); ix.needsUpdate = true; } this.g.setDrawRange(0, n); }
  all() { for (const q of this.G) { q.e.fill(1e9); q.gone = false; q.n = (q.to - q.from) * 3; this.pick.set(this.T.subarray(q.from * 3, q.to * 3), q.from * 3); } this.lay(); }
}
const _eye = new THREE.Vector3(), _pl = Array.from({ length: 4 }, () => new THREE.Vector4());
export class Joints extends THREE.Object3D { // last child of the root, so everything it reads has been moved already
  constructor(root, list) { super(); this.root = root; this.list = list; this.J = { value: Array.from({ length: JN }, () => new THREE.Matrix4()) }; this.matrixAutoUpdate = false; }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force); _inv.copy(this.matrixWorld).invert(); const L = this.list, J = this.J.value;
    for (let i = 0; i < L.length; i++) { let v = true; for (let o = L[i]; o && o !== this.root; o = o.parent) if (!o.visible || o.off /* something else is worn in its place, see outfits.js */) { v = false; break; } if (v) J[i].multiplyMatrices(_inv, L[i].matrixWorld); else { J[i].makeScale(0, 0, 0); } }
    if (this.cam) this.sides_();
  }
  // where the lens stands, seen from every joint; then each mesh in use picks its triangles
  sides_() {
    const c = this.cam, J = this.J.value, n = this.list.length, E = this.E ||= new Float64Array(JN * 3), W = this.W ||= new Float64Array(JN * 16), gone = this.gone ||= new Uint8Array(JN); _eye.setFromMatrixPosition(c.matrixWorld); const clip = this.near === true;
    if (clip) { const m = _inv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(this.matrixWorld).elements; _pl[0].set(m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]); _pl[1].set(m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]); _pl[2].set(m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]); _pl[3].set(m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]); }
    _inv.copy(this.matrixWorld).invert(); _eye.applyMatrix4(_inv);
    for (let i = 0; i < n; i++) { const M = J[i], e = M.elements; gone[i] = e[0] === 0 && e[5] === 0 && e[10] === 0 && e[1] === 0 && e[2] === 0 ? 1 : 0; if (gone[i]) continue; _inv.copy(M).invert(); const q = _inv.elements, x = _eye.x, y = _eye.y, z = _eye.z; E[i * 3] = q[0] * x + q[4] * y + q[8] * z + q[12]; E[i * 3 + 1] = q[1] * x + q[5] * y + q[9] * z + q[13]; E[i * 3 + 2] = q[2] * x + q[6] * y + q[10] * z + q[14];
      if (clip) for (let k = 0; k < 4; k++) { const p = _pl[k], o = i * 16 + k * 4, a = p.x * e[0] + p.y * e[1] + p.z * e[2], b = p.x * e[4] + p.y * e[5] + p.z * e[6], d = p.x * e[8] + p.y * e[9] + p.z * e[10], w = p.x * e[12] + p.y * e[13] + p.z * e[14] + p.w, l = 1 / Math.sqrt(a * a + b * b + d * d); W[o] = a * l; W[o + 1] = b * l; W[o + 2] = d * l; W[o + 3] = w * l; } }
    for (const s of this.sides) if (s.on) s.look(E, W, gone, clip);
  }
}
// a bear close to the lens becomes smoothly transparent (uSee 1: all there): it is then drawn after everything solid and mixed in by the
// chip's own constant (blendAlpha), so no program changes and there is no net of dots. The setting is made in lod(), once a frame.
const seeThrough = m => { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.defines = { ...m.defines, SOLID_: '' }; return m; };
const depthMat = (J, inset) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uJ = J; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + JOINT.head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + JOINT.begin); }; m.customProgramCacheKey = () => 'joints'; return m; };
// the skin under the coat only hides what is behind it and casts the shadow: it writes no colour, except into the reflection
function skinMaterial(J) {
  const m = new THREE.MeshStandardMaterial({ name: 'fur', vertexColors: true, color: 0x777777, roughness: .92, colorWrite: false }); m.onBeforeCompile = s => { s.uniforms.uJ = J; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + JOINT.head).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + JOINT.normal).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed-=normal*.006;' + JOINT.begin); }; m.customProgramCacheKey = () => 'bearskin'; return m;
}
// ---- shell fur: the coat mesh is redrawn N times, each layer pushed outward and thinned into strands ----
// LITE: the light is worked out per corner of the mesh (its corners lie closer together than the texels of the shadow map), so a pixel
// of fur is a few lines of arithmetic without a single texture read.
const LIGHT_V = `
  #include <packing>
  #include <lights_pars_begin>
  varying vec3 vLit,vShe;uniform sampler2D envMap;uniform float envMapIntensity;uniform mat3 envMapRotation;
  #define ENVMAP_TYPE_CUBE_UV
  #define CUBEUV_TEXEL_WIDTH ${(1 / (3 * Math.max(ENV, 112))).toFixed(8)}
  #define CUBEUV_TEXEL_HEIGHT ${(1 / (4 * ENV)).toFixed(8)}
  #define CUBEUV_MAX_MIP ${Math.log2(ENV).toFixed(1)}
  #include <cube_uv_reflection_fragment>
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  float sT_(vec2 p,float z){return step(z,unpackRGBAToDepth(texture2D(directionalShadowMap[0],p)));}
  float sun_(vec4 c,vec2 sz,float bias){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;vec2 p=c.xy*sz,f=fract(p),o=(floor(p)-.5)/sz,t=1./sz;float s=0.;for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec2 g=f-.5,w=vec2(i==0?.5*(.5-g.x)*(.5-g.x):i==1?.75-g.x*g.x:.5*(.5+g.x)*(.5+g.x),j==0?.5*(.5-g.y)*(.5-g.y):j==1?.75-g.y*g.y:.5*(.5+g.y)*(.5+g.y));s+=w.x*w.y*sT_(o+vec2(i,j)*t,c.z);}return s;}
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
  // light that runs along the hair: brightest where the hair stands across the half way between eye and sun
  {vec3 H=normalize(directionalLights[0].direction+normalize(-P)),Q=normalize(N-viewMatrix[1].xyz*(1.1*vSh));float h=dot(Q,H),s=max(1.-h*h,0.);s*=s;s*=s;vShe=directionalLights[0].color*(d_*.5+.5*step(.001,d_))*(s*s*.10+s*.035);}
  E+=d_*directionalLights[0].color+ambientLightColor+getHemisphereLightIrradiance(hemisphereLights[0],N);
  vLit=E*RECIPROCAL_PI+textureCubeUV(envMap,envMapRotation*inverseTransformDirection(N,viewMatrix),1.).rgb*envMapIntensity;}`;
// The coat is a field of fine tufts in a cube that repeats: r how high the tuft at this place stands, g its own tone. One read of it for each
// layer, with smaller copies, so that hair finer than a pixel turns into a soft cover instead of sparkling.
const PELT = 20; let TUFT = null;
export function tufts(D) { // D: the points from pelt.js; the page keeps no copy once the graphics chip has them
  const N = PELT * 4, t = TUFT = new THREE.Data3DTexture(D, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.source.data = { width: N, height: N, depth: N, data: null }; };
}
export const SOFT = { value: .05 }; // cover under which nothing is drawn: .5 where the picture has no samples to soften edges with (see game.js)
export function furMaterial(density, J, shared, uN, uWet, uFine) { // uN: live layer count. uWet: 0 dry, 1 soaked: shorter, hanging, darker, in strands
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    s.uniforms.uWet = uWet; s.uniforms.uFine = uFine; /* 1: very close to the lens, hairs a third as wide and shorter */ s.uniforms.uDen = { value: density }; s.uniforms.uAir = { value: AIR }; s.uniforms.uN = uN; s.uniforms.uWind = shared.wind; s.uniforms.uJ = J; s.uniforms.uTuft = { value: TUFT }; s.uniforms.uSoft = SOFT;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${JOINT.head}attribute vec2 aF;uniform float uN,uWet,uDen,uFine; uniform vec3 uWind; varying float vSh; varying float vF; varying float vCl; varying vec3 vQ;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + JOINT.normal)
      .replace('#include <begin_vertex>', `{float s_=float(gl_InstanceID)/max(1.,uN-1.);vSh=1.-s_*mix(1.,s_,.55);} // the layers stand closer at the tips, where the outline is
      
      vF=smoothstep(.06,.2,position.z)*aF.y; float fl=aF.x*mix(1.,mix(1.,.16,smoothstep(.06,.2,position.z)),aF.y)*(1.-.52*uFine);
      {vec3 p=position;vec3 lay=vec3(sin(p.y*17.+p.z*9.)+.6*sin(p.z*37.+p.x*13.),.9+.5*sin(p.x*21.+p.z*15.),sin(p.x*15.-p.y*11.)+.6*sin(p.y*33.+p.x*17.)); // tufts lie over to one side, a hand's breadth all the same way
      vQ=(p+lay*(vSh*vSh*fl*.30))*uDen*(1.+1.9*uFine);vCl=.5+.25*sin(p.x*41.+sin(p.y*23.)*2.)*sin(p.y*37.+p.z*19.)+.25*sin(p.z*43.+sin(p.x*29.)*2.);}
      vec3 transformed=position+normal*vSh*fl; float bend=vSh*vSh*fl;
      transformed-=normal*vSh*fl*(.40+.25*sin(position.x*31.+position.y*7.)*sin(position.z*29.))*uWet; transformed.y-=bend*(.55+.35*uWet); transformed+=uWind*bend*(.6+.4*sin(position.y*14.+position.x*9.))*(1.-.8*uWet);${JOINT.begin}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uDen,uSoft;uniform float uWet; varying float vF; varying float vSh; varying float vCl; varying vec3 vQ;uniform mediump sampler3D uTuft;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float nv_=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      vec3 dx_=dFdx(vQ),dy_=dFdy(vQ);float l1=dot(dx_,dx_),l2=dot(dy_,dy_),l3=dot(dx_,dy_),l4=.5*(l1+l2),l5=sqrt(max(l4*l4-l1*l2+l3*l3,0.)),l6=max(l4-l5,l4*.012),fp=sqrt(l6)*pow((l4+l5)/l6,.16)*${PELT}.; // tufts to a pixel, along the outline where the coat turns away: hairs stay hairs there
      vec4 tu=textureLod(uTuft,vQ,log2(max(fp*4.,1.)));float T=vSh*(.90+.16*(1.-nv_))*(1.-.7*vF),far=smoothstep(.40,1.10,fp);
      float a_=vSh<.01?1.:mix(clamp((tu.r-T)/max(fp*.55,.07)+.5,0.,1.),1.-smoothstep(-.05,.74,T),far);a_=floor(a_*4.+.5)*.25;if(a_<uSoft)discard;diffuseColor.a=a_; // whole samples: between them some chips scatter dots
      float streak=mix(tu.g,.5,far),r=.62+.38*(streak-.5);
      float sk=mix(smoothstep(.0,1.,vSh),.55+.35*vSh,vF); diffuseColor.rgb*=mix(mix(vec3(.34,.36,.50),vec3(.56,.53,.50),smoothstep(.15,.55,diffuseColor.g)),vec3(1.30,1.20,1.04),sk)*(mix(.80,.92,vF)+mix(.30,.14,vF)*r)*(.82+.24*vCl+.16*streak)*(1.-uWet*(.30+.38*streak));`)
      .replace('#include <opaque_fragment>', `
      float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); outgoingLight+=rim*vSh*(.05+diffuseColor.rgb*.55)*irradiance_hint();outgoingLight+=uWet*smoothstep(.55,1.,streak)*(.12+rim)*irradiance_hint()*.8;outgoingLight+=uAir[3].rgb*(rim_(normal,-vViewPosition)*vSh*vSh*.55);
      #include <opaque_fragment>`)
      .replace('void main() {', `${AIRDEF}${RIM}vec3 irradiance_hint(){ return ambientLightColor*.5+vec3(.05); }\nvoid main() {`);
    if (LITE) {
      s.vertexShader = s.vertexShader.replace('#include <shadowmap_pars_vertex>', '#include <shadowmap_pars_vertex>\n' + LIGHT_V).replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n' + LIGHT_V2);
      s.fragmentShader = s.fragmentShader.replace('uniform float uDen,', 'varying vec3 vLit,vShe;uniform float uDen,').replace('#include <lights_physical_fragment>', '').replace('#include <lights_fragment_begin>', 'reflectedLight.indirectDiffuse=vLit*diffuseColor.rgb;reflectedLight.indirectSpecular=vLit*.028+vShe*(vSh*vSh*(.45+1.1*streak))*(diffuseColor.rgb*1.5+.010);').replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
    }
  };
  m.customProgramCacheKey = () => 'bearfur'; return m;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = k => k * k * (3 - 2 * k), turn = (o, x, y, z, k) => { const r = o.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
// at the corners of the jaw the long hair stood a finger's breadth over the light muzzle, a brown spot with steps: there it lies lower
function jaw(g, s) { const p = g.attributes.position, n = g.attributes.normal, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = z / s < .1 ? 9 : Math.hypot(Math.abs(x) / s - .175, y / s - .055) / .13, k = d < 1 ? .05 * s * smooth(1 - d) : 0; P[i * 3] = x - n.getX(i) * k; P[i * 3 + 1] = y - n.getY(i) * k; P[i * 3 + 2] = z - n.getZ(i) * k; } const q = g.clone(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); return q; }
const ROLE = { faceA: 'face', faceB: 'face', lidA: 'lid', lidB: 'lid', innerA: 'inner', innerB: 'inner' };
const JOBTIME = [0, 2.2, 2.6, 2, 2.4, 1.7, 9, 4.6];
export const BKINDS = ['cloth', 'metal', 'plush', 'leather', 'weave', 'stitch', 'stitchring', 'wood', 'stone'];

export class Bear {
  constructor(src, pre, scale, shared, layers) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.scale = scale; this.pre = pre;
    const body = src.getObjectByName(pre + '_body').clone(true); body.position.x = 0; body.position.z = 0; this.rig.add(body); this.rig.scale.setScalar(scale);
    this.p = {}; this.furs = []; this.furN = { value: layers }; this.uWet = { value: 0 }; this.uSee = { value: 1 }; this.uFine = { value: 0 }; this.furMax = layers; this.fine = this.fineH = 0; this.sided = null; this.furLen = .07 * (pre === 'B' ? 1.15 : 1) * scale;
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
      if (m.name === 'fur') { const head = /head|ear/.test(o.name + j.name); if (/_head/.test(o.name)) o.geometry = jaw(o.geometry, pre === 'B' ? 1.2 : 1); fur.push({ g: o.geometry, m: M, j: i, vc: true, name: o.name + ' ' + j.name, aF: [(head ? .05 : .07) * (pre === 'B' ? 1.15 : 1), /head/.test(o.name + j.name) ? 1 : 0] }); continue; }
      const s = K?.[1]?.scale || 1, k = K?.[1]?.bump ?? .03, pt = K?.[1]?.patch; if (pt) patches.push([pt[0], pt[1], this.short = new THREE.Color(pt[2])]); const blue = pre === 'A' && m.name === 'eye', e = blue ? new THREE.Color('#10508f').multiplyScalar(.55) : m.emissive.clone().multiplyScalar(m.emissiveIntensity); // Big Bear has blue eyes
      parts.push({ g: o.geometry, m: M, j: i, c: blue ? new THREE.Color('#3d9df0') : m.color, aK: [K ? BKINDS.indexOf(K[0]) + 1 : 0, s, k / s, pt ? patches.length : 0], aM: [m.roughness, m.metalness], aE: [e.r, e.g, e.b], role: ROLE[m.name] }); if (K && !BKINDS.includes(K[0])) console.error('bear kind ' + K[0]);
    }
    if (joints.length > JN) console.error('bear: too many joints'); const R = new Joints(this.root, joints), J = R.J, ball = new THREE.Sphere(new THREE.Vector3(0, .8 * this.scale, 0), 2.6 * this.scale); this.joints = R;
    const mesh = (g, m, name, order) => { const o = new THREE.Mesh(g, m); g.boundingSphere = ball; o.name = name; o.castShadow = o.receiveShadow = true; o.renderOrder = order; o.customDepthMaterial = DM; R.add(o); return o; }, DM = depthMat(J);
    // vertex colours of the model are kept for the coat only; the hard parts have flat colours
    this.cheek = new THREE.Vector4(); const skinned = U => seeThrough(paintMix(new THREE.MeshStandardMaterial({ name: 'bearparts', vertexColors: true }), BKINDS, { ...JOINT, uniforms: { uJ: U }, patches, glow: true, cheeks: this.cheek })); this.cloth = U => [skinned(U), depthMat(U), ball]; /* the same program with other joints: for the things in the wardrobe */
    // each in three versions: near the lens, usual, and small in the picture
    for (const q of parts) q.g.boundingSphere || q.g.computeBoundingSphere(); const T3 = (g, a) => { const o = thin(g, a); return o.index.count ? o : g; }, P3 = [0, 15, 6].map(k => parts.map(q => k ? { ...q, g: T3(q.g, Math.max(.004, q.g.boundingSphere.radius / k)) } : q)); this.hards = P3.map(L => join(L, { aK: 4, aM: 2, aE: 3 })); for (const g of this.hards) g.boundingSphere = ball;
    this.hard = mesh(this.hards[0], skinned(J), 'hard', -3); /* first: no hair is worked out that pack, hat and face will cover */ this.hard.castShadow = false;
    // the shadow is that of a plain body of its own: few triangles, in front of the usual coat in the index of the skin
    const shells = (g, ix = g.index) => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(ix); o.boundingSphere = ball; return o; }, shade = [...fur.map(q => ({ ...q, g: thin(q.g, .13) })), ...parts.filter(q => q.g.boundingSphere.radius > .3).map(q => ({ g: thin(q.g, Math.max(.10, q.g.boundingSphere.radius / 4)), m: q.m, j: q.j, aF: [0, 0] }))].filter(q => q.g.index.count), dark = shade.reduce((n, q) => n + q.g.index.count, 0);
    const lots = [[0, 0], [.045, .055], [.056, .068]].map(([a, b]) => fur.map(q => a ? { ...q, g: thin(q.g, q.aF[1] ? a : b) } : q)), [full, few, far] = lots.map((L, i) => join(i === 1 ? [...L, ...shade] : L, { aF: 2 })), F = few.index.array, bare = F.length - dark, I = new Uint16Array(F.length); I.set(F.subarray(bare)); I.set(F.subarray(0, bare), dark); few.setIndex(new THREE.BufferAttribute(F.slice(0, bare), 1));
    this.geos = [shells(full), shells(few), shells(far)]; const under = shells(few, new THREE.BufferAttribute(I, 1)); under.instanceCount = 1; this.skin = mesh(under, seeThrough(skinMaterial(J)), 'skin', -2); // skin, then the coat from the tips inward, then the rest of the scene
    this.skin.onBeforeRender = () => under.setDrawRange(dark, bare); this.skin.onBeforeShadow = () => under.setDrawRange(0, dark);
    const calm = joints.map(j => /_body$/.test(j.name) ? 0 : /_head$|_hat$|_strap$|_mask$/.test(j.name) ? 1 : /_backpack/.test(j.name) ? 2 : 3); this.sideC = this.geos.map(g => new Side(g, true, calm)); this.sideH = this.hards.map(g => new Side(g, false, calm)); R.sides = [...this.sideC, ...this.sideH]; for (const q of R.sides) q.all(); for (const g of [...this.geos, ...this.hards, under]) g.userData.stay = true;
    const c = mesh(this.geos[0], seeThrough(furMaterial(pre === 'B' ? 3.7 : 5.6, J, shared, this.furN, this.uWet, this.uFine)), 'coat', -1); c.castShadow = false; c.layers.set(1); this.furs = [c]; Object.defineProperty(c, 'count', { get: () => c.geometry.instanceCount, set: n => { for (const g of this.geos) g.instanceCount = n; } }); c.count = this.furN.value; this.root.add(R);
    // where each piece of fur and of bare skin lies in the buffers: a coat is changed by writing colours there, see coats.js
    this.pelts = fur.map(q => ({ g: q.g, name: q.name, to: [] })); lots.forEach((L, w) => { let at = 0; L.forEach((q, k) => { const n = q.g.attributes.position.count; this.pelts[k].to.push({ map: w ? q.g.userData.to : null, n, at }); at += n; }); });
    this.faces = P3.map(L => { let at = 0; const o = []; for (const q of L) { const n = q.g.attributes.position.count; if (q.role) o.push({ role: q.role, at, n, own: q.c, kind: q.aK[0] }); at += n; } return o; }); this.short0 = this.short.clone(); study(this); this.setCoat(null);
    this.pack = parts.filter(q => /_backpack$/.test(joints[q.j].name)); // its straps press the hair down, see outfits.js
  }
  // coat: { p: 'cape' | 'chest' | 'all' | 'old', a: '#main', b: '#light' }; 'old': the colours of the model; null: the usual coat of this bear. At once, without a new program
  setCoat(coat) { this.coat = coat || null; dye(this, coat); }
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
  setLayers(n) { if (this.pre === 'B') n = n > 12 ? 12 : n < 10 ? n - 1 : n; /* a small bear has a short coat */ this.furMax = n; this.furN.value = n; for (const f of this.furs) f.count = n; }
  // Fewer shells when the coat is small on screen: about 1.25 shells for each pixel of fur length, so the gaps stay under a pixel.
  // px: pixels per radian of view (buffer height / 2 / tan(fov / 2)). Steps of two with a dead band, so it does not flicker.
  lod(cam, px) {
    { const v = this.uSee.value, on = v < .995; for (const [o, a, b] of [[this.furs[0], -1, 800], [this.hard, -3, 801], [this.worn?.mesh || this.hard, -3, 801], [this.skin, -2, 802]] /* the coat from its tips inward, then what is worn: so the face does not shine through the back of the head */) { const m = o.material; o.renderOrder = on ? b : a; m.blendSrc = on ? THREE.ConstantAlphaFactor : THREE.OneFactor; m.blendDst = on ? THREE.OneMinusConstantAlphaFactor : THREE.ZeroFactor; m.blendAlpha = on ? v : 1; } }
    const d = Math.max(.3, cam.position.distanceTo(this.root.position) - 1.3 * this.scale), want = Math.min(this.furMax, Math.max(6, Math.ceil(this.furLen / d * px * 1.25) + 3)), n = this.furN.value, g = this.geos, c = this.furs[0], ppm = px / d, was = this.fine, k = LITE ? 1 : .13, i = this.fine = ppm > 850 * k * (was < 1 ? 1 : 1.2) ? 0 : ppm > 150 * k * (was < 2 ? 1 : 1.2) ? 1 : 2, wh = this.fineH, h = this.fineH = ppm > 420 * k * (wh < 1 ? 1 : 1.2) ? 0 : ppm > 90 * k * (wh < 2 ? 1 : 1.2) ? 1 : 2; if (i !== was) c.geometry = g[i]; if (h !== wh) this.hard.geometry = this.hards[h]; this.worn?.detail(h ? 1 : 0); // pixels per metre
    { const R = this.joints, on = !window.__whole; cam.updateMatrixWorld(); R.cam = on ? cam : null; R.near = d < 1.6; if (this.sided !== on || i !== was || h !== wh) { this.sided = on; for (let k = 0; k < 3; k++) { const a = on && k === i, b = on && k === h; if (this.sideC[k].on && !a || !on) this.sideC[k].all(); if (this.sideH[k].on && !b || !on) this.sideH[k].all(); this.sideC[k].on = a; this.sideH[k].on = b; } } }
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
