import * as THREE from 'three';
import { LITE } from './gpu.js';
import { paint } from './paint.js';
// Plants and animals from build_nature2.py, build_fauna2.py and build_sea2.py: how they are taken into the kit, their two materials
// (leaves that move in the wind, animals that graze, look about, flick an ear and walk) and herds that turn light in the distance.
const V3 = THREE.Vector3, PI = Math.PI;
export const natU = { t: { value: 0 }, wind: { value: 1 } };

// ---- leaves, trunks, pots: one material for everything that grows ----
// The colours are painted into the corners, the light only has to add the sun. The normals point out of the whole crown, not out of each
// leaf, so a tree reads as one round form; they must not be turned over for the back of a leaf. Seen against the sun leaves shine through.
let flora = null;
export function floraMat() {
  if (flora) return flora; const m = flora = new THREE.MeshStandardMaterial({ name: 'flora', vertexColors: true, roughness: .86, side: THREE.DoubleSide }); m.userData.own = true;
  m.onBeforeCompile = s => { s.uniforms.uNt = natU.t; s.uniforms.uNw = natU.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNt,uNw;').replace('#include <begin_vertex>', `#include <begin_vertex>
      {
      #ifdef USE_INSTANCING
      vec3 o_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      #else
      vec3 o_=modelMatrix[3].xyz;
      #endif
      float h_=max(0.,position.y),r_=length(position.xz),g_=sin(uNt*.55+o_.x*.05+o_.z*.04)*.5+.5,a_=uNt*1.25+o_.x*.21+o_.z*.17;
      float k_=uNw*step(.4,color.a),b_=h_*h_/(h_+3.)*.022*k_;transformed.x+=(sin(a_)*.6+g_)*b_;transformed.z+=cos(a_*.83)*b_*.6;
      float f_=min(r_,1.6)*(.010+.016*g_)*k_*step(.02,h_);transformed.y+=sin(uNt*3.1+position.x*2.3+position.z*1.9+o_.x)*f_;transformed.x+=sin(uNt*2.3+position.z*2.7+position.y*1.7)*f_*.7;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 L_=directionalLights[0].direction;float t_=max(0.,-dot(normal,L_))*.30+pow(max(0.,-dot(normalize(vViewPosition),L_)),6.)*.35;float g_=smoothstep(.0,.10,vColor.g-max(vColor.r,vColor.b)*.92);reflectedLight.directDiffuse+=directionalLights[0].color*t_*g_*diffuseColor.rgb*vec3(1.15,1.2,.5)*RECIPROCAL_PI*3.;}
      #endif`);
  }; m.customProgramCacheKey = () => 'flora'; return m;
}

// ---- animals ----
// The fourth colour channel names the part: 1 body with its coat pattern, .75 plain, .5 ear, .25 tail. aw = (how much it walks, a number of its own).
const COAT = {
  gir: `{vec3 g=vPp*vec3(3.1,2.7,2.7);g+=.35*vec3(pn(g*1.3),pn(g*1.3+4.),pn(g*1.3+9.));vec3 b=floor(g);float d1=9.,d2=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=b+vec3(x,y,z);vec3 o=c+vec3(p3(c),p3(c+7.1),p3(c+3.7));float d=distance(g,o);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
    float k=smoothstep(.07,.15,d2-d1)*smoothstep(.75,1.25,vPp.y)*(1.-smoothstep(2.1,2.25,vPp.z))*step(.9,vColor.a);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.27,.11),k*.92);}`,
  zeb: `{float n=pn(vPp*3.)*.16,leg=1.-smoothstep(.62,.86,vPp.y),nk=smoothstep(.45,.75,vPp.z);float a=mix(vPp.z*5.4+abs(vPp.y-1.05)*1.5*sign(-vPp.z-.15)*step(vPp.z,-.1),(vPp.y*.75-vPp.z*.75)*7.,nk);a=mix(a,vPp.y*8.5,leg);float s=sin((a+n)*6.283);float w=max(fwidth(a)*6.283,.12);
    float k=smoothstep(-w,w,s-.05)*step(.9,vColor.a)*(1.-smoothstep(1.16,1.24,vPp.z));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.10,.09,.09),k*.94);}`,
};
// hip height, stride; neck: start [y, z], direction [y, z], length over which it bends; down: how far it bends to graze; turn: how far it looks to the side; tail: height of its root
const KIND = {
  giraffe: { hip: 2.1, stride: .55, neck: [2.75, .6], dir: [.84, .54], len: 1.5, down: .72, turn: .30, tail: 2.6 }, zebra: { hip: .85, stride: .26, neck: [1.12, .40], dir: [.72, .69], len: .42, down: 1.55, turn: .45, tail: 1.2 },
  rhino: { hip: .85, stride: .22, neck: [1.24, .80], dir: [-.1, 1], len: .5, down: .34, turn: .24, tail: 1.4 }, elephant: { hip: 1.2, stride: .3, neck: [1.9, .85], dir: [.1, 1], len: .7, down: .16, turn: .22, tail: 1.9, trunk: 1 },
  deer: { hip: .72, stride: .2, neck: [.86, .28], dir: [.86, .5], len: .3, down: 1.75, turn: .7, tail: .92 }, lion: { rest: 1, neck: [.70, .45], dir: [.8, .6], len: .3, down: .08, turn: .5, tail: .4 }, small: { rest: 1, neck: [.28, .04], dir: [1, .2], len: .16, down: .05, turn: .5, tail: .1 }, dog: { hip: .4, stride: .1, neck: [.44, .16], dir: [.8, .6], len: .16, down: .12, turn: .6, tail: .48, wag: 1 }, stork: { rest: 1, neck: [.9, .12], dir: [.9, .4], len: .3, down: .9, turn: .5, tail: 0 } };
KIND.stag = KIND.deer; KIND.lioness = KIND.lion; KIND.cat = KIND.catb = KIND.catnap = KIND.dognap = KIND.monkey = KIND.small;
const beasts = {};
export function beastMat(name, mat) {
  const K = KIND[name] || KIND.small, key = mat + Object.keys(KIND).find(k => KIND[k] === K); if (beasts[key]) return beasts[key];
  const m = beasts[key] = paint(new THREE.MeshStandardMaterial({ name: 'beast2', vertexColors: true, roughness: .82, side: THREE.DoubleSide }), 'skin', mat === 'rhi' ? { scale: .9, bump: .016 } : { scale: 1, bump: .004 }), base = m.onBeforeCompile, k0 = m.customProgramCacheKey(), f = v => v.toFixed(3); m.userData.own = true;
  m.onBeforeCompile = s => { base.call(m, s); s.uniforms.uNt = natU.t;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uNt;attribute vec2 aw;vec3 bp_;mat3 rx_(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 ry_(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      {bp_=position;float ph=aw.y*6.283,wk=min(aw.x,1.),rn=clamp(aw.x-1.,0.,1.),t=uNt+aw.y*37.,part=color.a;
      vec3 pv=vec3(0.,${f(K.neck[0])},${f(K.neck[1])});float al=dot(position-pv,vec3(0.,${f(K.dir[0])},${f(K.dir[1])})),w=smoothstep(0.,${f(K.len)},al);
      float gz=smoothstep(.05,.45,sin(t*.17+ph))*(1.-wk),nod=sin(t*.9+ph)*.035+.05*wk*sin(t*4.);float a=${f(K.down)}*gz+nod+gz*.05*sin(t*2.6),b=${f(K.turn)}*(1.-gz)*(1.-wk*.7)*sin(t*.31+ph*2.)*smoothstep(-.4,.5,sin(t*.23+ph));
      mat3 r=ry_(b*w)*rx_(a*w);bp_=pv+r*(position-pv);objectNormal=r*objectNormal;
      ${K.trunk ? 'if(position.z>1.4&&position.y<1.7){float q=(1.7-position.y);bp_.x+=sin(t*.8+q*1.4)*q*q*.16;bp_.z+=(.5+.5*sin(t*.5))*q*q*.14;}' : ''}
      if(part<.62&&part>.4){float fl=pow(max(0.,sin(t*1.3+ph)),18.)*sin(t*26.);bp_+=objectNormal*fl*.03*${f(Math.min(1, K.neck[0]))};}
      if(part<.4){float d=max(0.,${f(K.tail)}-position.y);bp_.x+=sin(t*${K.wag ? '9.' : '1.7'}+ph+d*1.5)*(d*${K.wag ? '.0' : '.30'}+${K.rest ? '.03' : '.0'}+${K.wag ? '.45*max(0.,position.y-.48)' : '0.'});}
      ${K.rest ? `bp_*=1.+.012*sin(t*1.5)*vec3(1.,.6,0.)*(1.-w);` : `float k=smoothstep(${f(K.hip)},0.,position.y)*step(position.y,${f(K.hip)}),sg=sign(position.x)*sign(position.z),sp=t*${f(6.5 / Math.sqrt(K.hip))};bp_.z+=sin(sp)*sg*k*wk*(1.-rn)*${f(K.stride)};bp_.y+=(max(0.,cos(sp)*sg)*k*wk*${f(K.stride * .3)}+abs(sin(sp))*wk*(1.-k)*${f(K.hip * .02)})*(1.-rn);
      /* running in bounds: the hind legs gather under the body and push, a long leap with everything stretched, the forelegs catch it */
      if(rn>0.){float q=t*7.6+ph*3.,fr=step(0.,position.z),lg=sin(q+fr*2.3+sign(position.x)*.22);bp_.z+=rn*k*lg*${f(K.hip * .62)};bp_.y+=rn*k*max(0.,cos(q+fr*2.3))*${f(K.hip * .34)};float up=sin(q+.9),pa=-cos(q+.9)*.20*rn;mat3 pr=rx_(pa);bp_=pr*(bp_-vec3(0.,${f(K.hip)},0.))+vec3(0.,${f(K.hip)}+rn*max(0.,up)*${f(K.hip * .55)},0.);objectNormal=pr*objectNormal;}`}}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=bp_;');
    if (COAT[mat]) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + COAT[mat]);
  }; m.customProgramCacheKey = () => k0 + '|beast-' + key; return m;
}

// ---- into the kit ----
// Models named x_lo become the light version of x; a model with the name of an older one takes its place.
export function adopt(kit, root) {
  const all = [...root.children], by = new Map(all.map(o => [o.name, o]));
  for (const o of all) o.traverse(k => { if (!k.isMesh) return; const n = k.material.name; if (n === 'flora') k.material = floraMat(); else if (['plain', 'gir', 'zeb', 'rhi'].includes(n)) k.material = beastMat(o.name.replace('_lo', ''), n); k.geometry.computeBoundingBox(); });
  for (const o of all) { const lo = by.get(o.name + '_lo'); if (lo) { const a = [], b = []; o.traverse(k => k.isMesh && a.push(k)); lo.traverse(k => k.isMesh && b.push(k)); a.forEach((k, i) => { if (b[i]) { k.geometry.userData.far = b[i].geometry; if (o.name.startsWith('litter') || o.name.startsWith('petals')) k.geometry.userData.flat = true; } }); }
    const old = kit.children.find(q => q.name === o.name); if (old) kit.remove(old); kit.add(o); }
}
// copies of these take turns between several models
export const TURNS = { palm: ['palm', 'palmb', 'palmc'], raintree: ['raintree', 'raintreeb'], acacia: ['acacia', 'acaciab'] };

// ---- a herd: every animal has a place and may walk; near ones use the full model ----
export class Herd {
  constructor(w, g, name, list) { // list: [x, y, z, yaw, scale]
    const src = w.get(name), hi = []; src.traverse(k => k.isMesh && hi.push(k)); const n = this.n = list.length; this.M = Array.from({ length: n }, () => new THREE.Matrix4()); this.W = new Float32Array(n); this.P = new Float32Array(n).map((_, i) => (i * .618) % 1); this.r = 1; this.q = new THREE.Quaternion(); this.p = new V3(); this.s = new V3(); this.Y = new V3(0, 1, 0);
    const mk = (geo, mat, cast) => { const q = new THREE.BufferGeometry(); for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]); q.setIndex(geo.index); const aw = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); aw.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aw', aw); const m = new THREE.InstancedMesh(q, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.layers.set(1); m.count = 0; m.userData.live = true; g.add(m); return m; };
    this.hi = mk(hi[0].geometry, hi[0].material, true); this.lo = mk(hi[0].geometry.userData.far || hi[0].geometry, hi[0].material, false); hi[0].geometry.computeBoundingSphere(); this.r = hi[0].geometry.boundingSphere.radius; list.forEach((a, i) => this.set(i, ...a));
  }
  set(i, x, y, z, yaw = 0, s = 1, walk = 0) { this.M[i].compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.Y, yaw), this.s.set(s, s, s)); this.W[i] = walk; }
  update(cam, oz = 0) { // near and far copies, nothing for what is behind the eye
    const e = cam.matrixWorldInverse.elements, near = (LITE ? 9 : 20) + this.r * (LITE ? 2.6 : 5); let a = 0, b = 0;
    for (let i = 0; i < this.n; i++) { const m = this.M[i].elements, x = m[12], y = m[13], z = m[14] + oz, dz = -(e[2] * x + e[6] * y + e[10] * z + e[14]), dx = e[0] * x + e[4] * y + e[8] * z + e[12]; if (dz < -this.r * 2 || Math.abs(dx) > Math.max(0, dz) * 1.6 + this.r * 2.5 || dz > 260) continue; const h = dz < near ? this.hi : this.lo, k = dz < near ? a++ : b++, A = h.instanceMatrix.array; for (let j = 0; j < 16; j++) A[k * 16 + j] = m[j]; const w = h.geometry.attributes.aw.array; w[k * 2] = this.W[i]; w[k * 2 + 1] = this.P[i]; }
    for (const [h, c] of [[this.hi, a], [this.lo, b]]) { h.count = c; h.visible = c > 0; if (!c) continue; h.instanceMatrix.needsUpdate = true; h.geometry.attributes.aw.needsUpdate = true; }
  }
}
export function installNature(w) { w.turns = TURNS; const up = w.update.bind(w); w.update = (dt, t, f) => { natU.t.value = t % 3600; up(dt, t, f); }; }

// ---- grass that grows wherever the eye goes ----
// A few thousand tufts stand on a square that travels with the camera; the shader puts each on its own spot of the ground. map: a small
// picture of the place, colour of the ground and, in the fourth channel, how high the grass stands (0: none). One draw call, no shadows.
let blade = null;
export class Meadow {
  constructor(w, g, { x0, z0, w: W, d: D, n = 128, at, count = LITE ? 1500 : 3000, size = 1, y = 0 }) { // at(x, z) -> [r, g, b (linear), height]
    const H = Math.max(8, Math.round(n * D / W)), px = new Uint8Array(n * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < n; i++) { const q = at(x0 + (i + .5) / n * W, z0 + (j + .5) / H * D); for (let k = 0; k < 4; k++) px[(j * n + i) * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, k < 3 ? Math.sqrt(q[k]) : q[3]))); }
    const tex = new THREE.DataTexture(px, n, H); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    if (!blade) { blade = { p: [], c: [], i: [] }; for (let b = 0; b < 7; b++) { const a = b * 2.4, r = .04 + .028 * b, lean = .10 + .055 * b, h = .30 - .018 * b, w2 = .020, cx = Math.cos(a), sz = Math.sin(a), o = blade.p.length / 3; blade.p.push(cx * r - sz * w2, 0, sz * r + cx * w2, cx * r + sz * w2, 0, sz * r - cx * w2, cx * (r + lean), h, sz * (r + lean)); blade.c.push(0, 0, 1); blade.i.push(o, o + 1, o + 2); } }
    const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(blade.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(blade.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); G.setAttribute('tip', new THREE.Float32BufferAttribute(blade.c, 1)); G.setIndex(blade.i);
    const S = new Float32Array(count * 4); let s = 77; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < count; i++) S.set([R(), R(), R(), i < count * .45 ? 15 : 42], i * 4); G.setAttribute('sd', new THREE.InstancedBufferAttribute(S, 4)); G.instanceCount = count;
    const m = new THREE.MeshStandardMaterial({ name: 'meadow', roughness: .95, side: THREE.DoubleSide }); m.userData.own = true; const U = { uNt: natU.t, uMap: { value: tex }, uBox: { value: new THREE.Vector4(x0, z0, W, D) }, uEye: { value: new V3() }, uSz: { value: size } }; this.eye = U.uEye.value;
    m.onBeforeCompile = q => { Object.assign(q.uniforms, U);
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sd;attribute float tip;uniform float uNt,uSz;uniform vec3 uEye;uniform vec4 uBox;uniform sampler2D uMap;varying vec3 vG;').replace('#include <begin_vertex>', `
        vec2 e_=uEye.xz,c_=mod(sd.xy*sd.w-e_+sd.w*.5,sd.w)-sd.w*.5+e_;c_+=.8*vec2(sin(c_.y*1.7),cos(c_.x*1.9));vec4 k_=texture2D(uMap,(c_-uBox.xy)/uBox.zw);float in_=step(uBox.x,c_.x)*step(c_.x,uBox.x+uBox.z)*step(uBox.y,c_.y)*step(c_.y,uBox.y+uBox.w);
        float d_=distance(c_,e_),pat=sin(c_.x*.31+sin(c_.y*.23)*2.)*sin(c_.y*.27)*.5+.5,s_=uSz*k_.a*in_*(.55+.9*sd.z)*(.55+.75*pat)*(1.-smoothstep(.36,.49,d_/sd.w))*2.;if(k_.a<.06||s_<.12)s_=0.;
        float an=sd.z*40.;mat2 r_=mat2(cos(an),sin(an),-sin(an),cos(an));vec3 transformed=position*s_;transformed.xz=r_*transformed.xz;float gs=sin(uNt*.6+c_.x*.12)*.5+.5;transformed.x+=tip*s_*(sin(uNt*1.8+c_.x*.5+c_.y*.3)*.035+gs*.07);transformed.xz+=c_;transformed.y+=${y.toFixed(3)}-.01;
        vec3 gc=k_.rgb*k_.rgb;vG=mix(gc*.72,mix(gc*1.25,vec3(.62,.56,.24),.18+.34*sd.z*pat),tip);`);
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); }; m.customProgramCacheKey = () => 'meadow' + y;
    this.m = new THREE.Mesh(G, m); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.layers.set(1); this.m.userData.live = true; this.m.name = 'meadow'; g.add(this.m); const o = this; this.m.onBeforeRender = (r, sc, cam) => { cam.getWorldDirection(o.eye); const f = o.eye, l = Math.hypot(f.x, f.z) || 1, x = f.x / l, q = f.z / l; f.set(cam.position.x - g.position.x + x * 6, 0, cam.position.z - g.position.z + q * 6); };
  }
}

// ---- blue hills behind everything: rings of ridges, each paler than the one before ----
export function ridges(g, { x = 0, z = 0, r = 260, sx = 1, sz = 1, rows = [[1, 30, '#6f8f6a'], [1.35, 52, '#7f9fa4']], seed = 1, y = -4, gap }) {
  const P = [], K = [], I = [], c = new THREE.Color(), N = 72; rows.forEach(([k, h, col], j) => { const o = P.length / 3; for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, f = (s, q) => Math.sin(a * s + seed * q + j * 2.1), hh = h * Math.max(.12, .52 + .24 * f(3, 1.7) + .17 * f(7, 2.9) + .10 * f(17, 1.1) + .06 * f(31, .7)) * (gap ? gap(a) : 1); c.set(col); P.push(x + Math.cos(a) * r * k * sx, y, z + Math.sin(a) * r * k * sz, x + Math.cos(a) * r * k * sx * 1.03, y + hh, z + Math.sin(a) * r * k * sz * 1.03); K.push(c.r * 1.15, c.g * 1.12, c.b * 1.05, c.r * .92, c.g * .95, c.b); if (i < N) I.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3); } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.name = 'ridges'; g.add(m); return m;
}

// ---- markings of the large sea animals, drawn per pixel in the animal's own space so they stay crisp (used by sea() in day5.js) ----
const SK_FN = `float skh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 skc(vec2 q,float j){vec2 b=floor(q),r=vec2(9.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 c=b+vec2(x,y);float k=skh(c),d=distance(q,c+.5+j*(vec2(k,skh(c+7.3))-.5));if(d<r.x)r=vec2(d,k);}return r;}`;
const SKIN = {
  // rows of pale spots between upright bars; small and close together on the head
  skin_whale: `{vec3 p=vOb;float x=abs(p.x),th=atan(x,p.y-.05),bk=smoothstep(1.86,1.60,th+.10*sin(p.z*3.1)),hd=smoothstep(1.75,2.05,p.z);float fin=step(.62,x-p.z*.0)*step(p.z,1.5)*step(p.y,.0);
    vec2 a=vec2(p.z/.235,th/.185);a.x+=.5*mod(floor(a.y),2.);vec2 c1=skc(vec2(p.z,th*.85)/.105,.55);vec2 f=fract(a)-.5;float w=max(fwidth(p.z),fwidth(p.y))*4.+.02,s1=smoothstep(.27+w,.23-w,length(f*vec2(1.,.86))+.05*(skh(floor(a))-.5)),s2=smoothstep(.34+w,.28-w,c1.x+.10*c1.y);
    float bz=p.z/.47,bar=smoothstep(.085,.05,abs(fract(bz)-.5))*step(.35,skh(vec2(floor(bz),floor(th*2.4))))*(1.-hd)*smoothstep(1.8,1.4,th);float m=max(mix(s1,s2,hd),bar*.72)*bk*(1.-fin)*smoothstep(-3.9,-3.2,p.z);
    vec2 cf=skc(vec2(p.z,p.y+p.x*.7)/.17,.8);float s3=smoothstep(.30,.22,cf.x)*step(.3,cf.y)*step(.12,vColor.b-.0)*step(vColor.r,.35);if(fin>.5||p.y>.85||p.z<-3.5)m=s3*.8;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.80),clamp(m,0.,1.)*.88);}`,
  // two pale shoulder patches above; spots and five gill slits on the white side
  skin_manta: `{vec3 p=vOb;float x=abs(p.x),up=step(vColor.r,.32);float sh=smoothstep(.09,.02,abs(p.z-.34+.62*abs(x-.40)))*smoothstep(.10,.22,x)*smoothstep(1.0,.62,x);
    vec2 c=skc(vec2(p.x+sign(p.x)*.0,p.z)/.105,.8);float s=smoothstep(.30,.20,c.x)*step(.45,c.y)*smoothstep(-.02,-.10,p.z)*smoothstep(.75,.5,x)*smoothstep(-.66,-.55,p.z);float g=0.;for(int i=0;i<5;i++)g+=smoothstep(.013,.006,abs(p.z-(.30-.085*float(i))+.30*(x-.18)))*smoothstep(.10,.125,x)*smoothstep(.29,.26,x);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.85),sh*up*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.03,.045),max(s,g)*(1.-up)*step(p.z,.6)*.9);}`,
  skin_leop: `{vec3 p=vOb;float th=atan(p.x,p.y+.01),r=.17;vec2 q=abs(p.x)>.20?p.xz/.088:vec2(th*r,p.z)/.088;vec2 c=skc(q,.75);float w=fwidth(p.z)*9.+.03,s=smoothstep(.34+w,.27-w,c.x+.12*c.y)*smoothstep(.62,.72,vColor.r+.25*step(p.y,-.2)*0.+.02+vColor.b*.0+(.9-vColor.b)*.35)*step(vColor.b,.62);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.030,.018),s*.85);}`,
  // rays run back over every shell plate; scales with pale seams on head and flippers
  skin_shell: `{vec3 p=vOb;if(vColor.a>.9){if(p.y>-.055||length(vec2(p.x/.455,(p.z+.04)/.555))>.9){float x=abs(p.x);vec2 k=vec2(x,p.z),b=vec2(0.),cs[9];cs[0]=vec2(0.,.40);cs[1]=vec2(0.,.22);cs[2]=vec2(0.,.02);cs[3]=vec2(0.,-.18);cs[4]=vec2(0.,-.38);cs[5]=vec2(.225,.29);cs[6]=vec2(.225,.10);cs[7]=vec2(.225,-.10);cs[8]=vec2(.225,-.30);float d=9.,id=0.;for(int i=0;i<9;i++){float e=distance(k,cs[i])*(i<5?1.12:1.);if(e<d){d=e;b=cs[i];id=float(i);}}
      vec2 o=k-b-vec2(-.03,-.085);if(length(vec2(x/.455,(p.z+.04)/.555))>.80){o=k*1.5;id=11.;}float a=atan(o.x,o.y),n=sin(a*13.+id*2.7+sin(a*5.+id)*1.6)*.5+.5,n2=sin(a*29.+id+length(o)*30.)*.5+.5;float l=smoothstep(.0,.05,length(o));vec3 dk=vec3(.10,.030,.010),lt=vec3(.86,.52,.15);diffuseColor.rgb*=mix(vec3(1.),mix(dk/vec3(.45,.17,.03),lt/vec3(.45,.17,.03),smoothstep(.35,.75,n*.75+n2*.3)),l*.46);}}
    else{vec2 c=skc(vec2(p.z+p.y*.6,p.x+p.y*.8)/(p.y>-.01&&abs(p.x)<.14?.026:.044),.75);float seam=smoothstep(.36,.50,c.x);diffuseColor.rgb=mix(mix(vec3(.10,.035,.012),vec3(.34,.13,.035),c.y),vec3(.84,.66,.32),max(seam,step(vColor.a,.0)))*mix(.75,1.15,vColor.g);}}`,
};
export function skinOf(m) {
  const k = SKIN[m.name]; if (!k || m.userData.skin) return m; m.userData.skin = 1; const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
  m.onBeforeCompile = s => { prev?.call(m, s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;' + SK_FN).replace('#include <color_fragment>', '#include <color_fragment>\n' + k); };
  m.customProgramCacheKey = () => key + m.name; return m;
}
