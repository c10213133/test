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
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNt,uNw;').replace('#include <common>', '#include <common>\nvarying vec3 vBk;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vBk=position;{
      #ifdef USE_INSTANCING
      vec3 o_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      #else
      vec3 o_=modelMatrix[3].xyz;
      #endif
      float h_=max(0.,position.y),r_=length(position.xz),g_=sin(uNt*.55+o_.x*.05+o_.z*.04)*.5+.5,a_=uNt*1.25+o_.x*.21+o_.z*.17;
      float k_=uNw*step(.4,color.a),b_=h_*h_/(h_+3.)*.022*k_;transformed.x+=(sin(a_)*.6+g_)*b_;transformed.z+=cos(a_*.83)*b_*.6;
      float f_=min(r_,1.6)*(.010+.016*g_)*k_*step(.02,h_);transformed.y+=sin(uNt*3.1+position.x*2.3+position.z*1.9+o_.x)*f_;transformed.x+=sin(uNt*2.3+position.z*2.7+position.y*1.7)*f_*.7;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBk;float bk1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float bk2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bk1(i),bk1(i+vec2(1,0)),f.x),mix(bk1(i+vec2(0,1)),bk1(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {float mx_=max(vColor.r,max(vColor.g,vColor.b)),k_=step(vColor.b,vColor.r)*step(vColor.g,vColor.r)*step(mx_,vColor.b*3.2+.02)*step(mx_,.62);if(k_>.5){float n_=bk2(vec2((vBk.x+vBk.z*.8)*17.+sin(vBk.y*2.1)*.7,vBk.y*2.6)),m_=bk2(vec2((vBk.x-vBk.z)*41.,vBk.y*7.));diffuseColor.rgb*=.66+.46*n_+.24*m_;}}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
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
  tig: `{float w1=pn(vPp*vec3(3.,4.,3.))*1.1,x=abs(vPp.x),a=vPp.z*(4.6)+w1+(vPp.y-.6)*.9*sign(vPp.z+.1),s=sin(a*6.283),br=pn(vPp*vec3(9.,5.,9.)),wt=.52+.30*smoothstep(.1,.0,x)-.55*smoothstep(.45,.15,vPp.y)*0.;float w=max(fwidth(a)*6.283,.10);
    float k=smoothstep(wt-w,wt+w,s+.35*(br-.5))*step(.9,vColor.a)*smoothstep(.72,.55,min(vColor.b*1.25,1.));float hd=smoothstep(.86,1.0,vPp.z)*smoothstep(.8,.95,vPp.y);k*=1.-hd*.75;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.012,.010),k*.95);}`,
  zeb: `{float n=pn(vPp*3.)*.16,leg=1.-smoothstep(.62,.86,vPp.y),nk=smoothstep(.45,.75,vPp.z);float a=mix(vPp.z*5.4+abs(vPp.y-1.05)*1.5*sign(-vPp.z-.15)*step(vPp.z,-.1),(vPp.y*.75-vPp.z*.75)*7.,nk);a=mix(a,vPp.y*8.5,leg);float s=sin((a+n)*6.283);float w=max(fwidth(a)*6.283,.12);
    float k=smoothstep(-w,w,s-.05)*step(.9,vColor.a)*(1.-smoothstep(1.16,1.24,vPp.z));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.10,.09,.09),k*.94);}`,
};
// hip height, stride; neck: start [y, z], direction [y, z], length over which it bends; down: how far it bends to graze; turn: how far it looks to the side; tail: height of its root
const KIND = {
  giraffe: { hip: 2.1, stride: .55, neck: [2.75, .6], dir: [.84, .54], len: 1.5, down: .72, turn: .30, tail: 2.6 }, zebra: { hip: .85, stride: .26, neck: [1.12, .40], dir: [.72, .69], len: .42, down: 1.55, turn: .45, tail: 1.2 },
  tiger: { hip: .66, stride: .20, neck: [.95, .55], dir: [.45, .9], len: .4, down: .30, turn: .42, tail: .72 }, rhino: { hip: .85, stride: .22, neck: [1.24, .80], dir: [-.1, 1], len: .5, down: .34, turn: .24, tail: 1.4 }, elephant: { hip: 1.2, stride: .3, neck: [1.9, .85], dir: [.1, 1], len: .7, down: .16, turn: .22, tail: 1.9, trunk: 1 },
  deer: { hip: .72, stride: .2, neck: [.86, .28], dir: [.86, .5], len: .3, down: 1.75, turn: .7, tail: .92 }, lion: { rest: 1, neck: [.70, .45], dir: [.8, .6], len: .3, down: .08, turn: .5, tail: .4 }, small: { rest: 1, neck: [.28, .04], dir: [1, .2], len: .16, down: .05, turn: .5, tail: .1 }, dog: { hip: .4, stride: .1, neck: [.44, .16], dir: [.8, .6], len: .16, down: .12, turn: .6, tail: .48, wag: 1 }, stork: { rest: 1, neck: [.9, .12], dir: [.9, .4], len: .3, down: .9, turn: .5, tail: 0 } };
KIND.stag = KIND.deer; KIND.lionessw = KIND.tiger; KIND.tigerlie = KIND.lion; KIND.deerlie = { rest: 1, neck: [.40, .30], dir: [.86, .5], len: .3, down: .12, turn: .9, tail: .3 }; KIND.pelican = { rest: 1, neck: [.56, .26], dir: [.9, .4], len: .26, down: .55, turn: .8, tail: 0 }; KIND.lioness = KIND.lion; KIND.cat = KIND.catb = KIND.catnap = KIND.dognap = KIND.monkey = KIND.small;
const beasts = {};
export function beastMat(name, mat) {
  const K = KIND[name] || KIND.small, key = mat + Object.keys(KIND).find(k => KIND[k] === K); if (beasts[key]) return beasts[key];
  const m = beasts[key] = paint(new THREE.MeshStandardMaterial({ name: 'beast2', vertexColors: true, roughness: .82, side: THREE.DoubleSide }), 'skin', mat === 'rhi' ? { scale: 2.2, bump: .006 } : { scale: 1, bump: .004 }), base = m.onBeforeCompile, k0 = m.customProgramCacheKey(), f = v => v.toFixed(3); m.userData.own = true; if (mat === 'rhi') m.color.set('#a59d98');
  m.onBeforeCompile = s => { base.call(m, s); s.uniforms.uNt = natU.t;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uNt;attribute vec2 aw;vec3 bp_;mat3 rx_(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 ry_(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      {bp_=position;float ph=aw.y*6.283,wk=clamp(aw.x,0.,1.),lean_=clamp(-aw.x,0.,1.),rn=clamp(aw.x-1.,0.,1.),t=uNt+aw.y*37.,part=color.a;
      vec3 pv=vec3(0.,${f(K.neck[0])},${f(K.neck[1])});float al=dot(position-pv,vec3(0.,${f(K.dir[0])},${f(K.dir[1])})),w=smoothstep(0.,${f(K.len)},al);
      float gz=smoothstep(.05,.45,sin(t*.17+ph))*(1.-wk)*(1.-lean_)+1.35*lean_,nod=sin(t*.9+ph)*.035+.05*wk*sin(t*4.);float a=${f(K.down)}*gz+nod+gz*.05*sin(t*2.6),b=${f(K.turn)}*max(0.,1.-gz)*(1.-wk*.7)*sin(t*.31+ph*2.)*smoothstep(-.4,.5,sin(t*.23+ph));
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

// ---- limestone: streaks that the rain has drawn, layers, a dark wet foot; one material for every island and cape ----
let karst = null;
function karstMat() {
  if (karst) return karst; const m = karst = new THREE.MeshStandardMaterial({ name: 'karst', vertexColors: true, roughness: .92, side: THREE.DoubleSide }); m.userData.own = true;
  m.onBeforeCompile = s => { s.uniforms.uNt = natU.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOb;uniform float uNt;float kh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 p=vOb;float rk=smoothstep(.06,-.03,vColor.g-vColor.r),a=p.x*.83+p.z*.71,b=p.z*.83-p.x*.71;float st=kn(vec2(a*2.1,p.y*.22))*.5+kn(vec2(b*3.7+9.,p.y*.30))*.5,s2=kn(vec2(a*6.3+b*2.,p.y*.5));float ly=kn(vec2(p.y*2.4+kn(vec2(a,b)*.4)*2.,3.));
      vec3 c=diffuseColor.rgb;c=mix(c,vec3(.23,.21,.20)*(.5+c.r),smoothstep(.56,.72,st)*.72);c=mix(c,vec3(.62,.36,.15)*(.3+c.r),smoothstep(.55,.72,s2)*smoothstep(.35,.6,1.-st)*.55);c=mix(c,min(c*1.5+.05,vec3(1.)),smoothstep(.62,.78,1.-st)*.5);c*=.84+.30*ly;
      float gr=kn(vec2(a*3.,b*3.+p.y*2.6));vec3 v=diffuseColor.rgb*(.62+.76*gr);diffuseColor.rgb=mix(v,c,rk);float w=smoothstep(.55,.12,p.y+.25*kn(vec2(a*2.,b*2.)));diffuseColor.rgb*=1.-.55*w;
      float fo=smoothstep(.16,.05,abs(p.y-.06-.05*sin(uNt*.9+a*1.3)-.10*kn(vec2(a*3.+uNt*.3,b*3.))));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.97,.97),fo*.85);}`); };
  m.customProgramCacheKey = () => 'karst'; return m;
}
// ---- the edge of the sea: a ribbon along a shoreline, with waves that run up, break white, and leave wet sand ----
// pts: [x, z] along the shore, land on the left hand; wide: metres from deep water (negative) to dry sand
export function surf(g, pts, { y = .02, out = 16, up = 5, slope = .05, closed = false, color = '#5fd0c8', wave = 1 } = {}) {
  const P = [], U = [], I = [], n = pts.length, R = [-1, -.6, -.3, -.12, 0, .35, 1]; let l = 0; for (let i = 0; i < n; i++) { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.hypot(dx, dz) || 1; if (i) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); for (const r of R) { const d = r < 0 ? r * out : r * up; P.push(pts[i][0] + dz / k * d, y + Math.max(0, d) * slope, pts[i][1] - dx / k * d); U.push(d, l); } } const w = R.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = ((i + 1) % n) * w + j; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ name: 'surf', color, roughness: .35, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.userData.own = true;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uNt: natU.t, uOu: { value: out }, uUp: { value: up }, uWv: { value: wave } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSf=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSf;uniform float uNt,uOu,uUp,uWv;float sh_(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float sn_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh_(i),sh_(i+vec2(1,0)),f.x),mix(sh_(i+vec2(0,1)),sh_(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {float d=vSf.x+(sn_(vec2(vSf.y*.11,1.))-.5)*2.4,run=uUp*.62*(.5+.5*sin(uNt*.55+sn_(vec2(vSf.y*.05,4.))*5.))-.4,n=sn_(vec2(vSf.y*1.7,d*1.7-uNt*.5)),n2=sn_(vec2(vSf.y*5.,d*5.+uNt*.4));
      float wet=smoothstep(uUp*.70,uUp*.45,d),water=smoothstep(run+.25,run-.15,d);float edge=smoothstep(.55,.0,abs(d-run+.25)-.25*n)*(.55+.45*n2);
      float ph=fract(d/9.-uNt*.075*uWv+sn_(vec2(vSf.y*.06,9.))*.6),br=smoothstep(.0,.10,ph)*smoothstep(.42,.12,ph)*smoothstep(-uOu*.95,-uOu*.45,d)*smoothstep(run+.2,run-1.5,d)*step(.30,n*.6+n2*.4+.18*smoothstep(-9.,-2.,d));float fo=clamp(edge+br*.9,0.,1.);
      float al=max(water*smoothstep(-uOu,-uOu*.35,d)*mix(.62,.30,smoothstep(-4.,run,d)),wet*.30);diffuseColor.rgb=mix(mix(vec3(.30,.22,.13),diffuseColor.rgb,water),vec3(.96,.99,1.),fo);diffuseColor.a=max(al,fo*.92);if(diffuseColor.a<.02)discard;}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.28,.9,step(.8,diffuseColor.r));'); };
  m.customProgramCacheKey = () => 'surf'; const o = new THREE.Mesh(G, m); o.renderOrder = 1; o.receiveShadow = true; o.name = 'surf'; o.userData.live = true; g.add(o); return o;
}

// ---- into the kit ----
// Models named x_lo become the light version of x; a model with the name of an older one takes its place.
export function adopt(kit, root) {
  const all = [...root.children], by = new Map(all.map(o => [o.name, o]));
  for (const o of all) o.traverse(k => { if (!k.isMesh) return; const n = k.material.name; if (n === 'flora') k.material = floraMat(); else if (n === 'karst') k.material = karstMat(); else if (['plain', 'gir', 'zeb', 'rhi', 'tig'].includes(n)) k.material = beastMat(o.name.replace('_lo', ''), n); k.geometry.computeBoundingBox(); });
  for (const o of all) { const lo = by.get(o.name + '_lo'); if (lo) { const a = [], b = []; o.traverse(k => k.isMesh && a.push(k)); lo.traverse(k => k.isMesh && b.push(k)); a.forEach((k, i) => { if (b[i]) { k.geometry.userData.far = b[i].geometry; if (o.name.startsWith('litter') || o.name.startsWith('petals')) k.geometry.userData.flat = true; } }); }
    const old = kit.children.find(q => q.name === o.name); if (old) kit.remove(old); kit.add(o); const twin = ALSO[o.name]; if (twin) { const t = o.clone(); t.name = twin; kit.add(t); } }
}
const ALSO = { h_islet1: 'a_islet1', h_islet2: 'a_islet2', h_headland: 'a_headland' }; // the same rock under the name another day uses
// copies of these take turns between several models
export const TURNS = { palm: ['palm', 'palmb', 'palmc'], raintree: ['raintree', 'raintreeb'], topiary: ['topiary', 'topiaryb'], acacia: ['acacia', 'acaciab'] };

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
    for (let i = 0; i < this.n; i++) { const m = this.M[i].elements, x = m[12], y = m[13], z = m[14] + oz, dz = -(e[2] * x + e[6] * y + e[10] * z + e[14]), dx = e[0] * x + e[4] * y + e[8] * z + e[12]; if (dz < -this.r * 2 || Math.abs(dx) > Math.max(0, dz) * 1.6 + this.r * 2.5 || dz > (this.far || 260)) continue; const h = dz < near ? this.hi : this.lo, k = dz < near ? a++ : b++, A = h.instanceMatrix.array; for (let j = 0; j < 16; j++) A[k * 16 + j] = m[j]; const w = h.geometry.attributes.aw.array; w[k * 2] = this.W[i]; w[k * 2 + 1] = this.P[i]; }
    for (const [h, c] of [[this.hi, a], [this.lo, b]]) { h.count = c; h.visible = c > 0; if (!c) continue; h.instanceMatrix.needsUpdate = true; h.geometry.attributes.aw.needsUpdate = true; }
  }
}
export function installNature(w) { w.turns = TURNS; const up = w.update.bind(w); w.update = (dt, t, f) => { natU.t.value = t % 3600; up(dt, t, f); if (w.leapers) for (const l of w.leapers) l.update(t, w.cam); }; }

// ---- grass that grows wherever the eye goes ----
// A few thousand tufts stand on a square that travels with the camera; the shader puts each on its own spot of the ground. map: a small
// picture of the place, colour of the ground and, in the fourth channel, how high the grass stands (0: none). One draw call, no shadows.
let blade = null;
export class Meadow {
  static *map({ x0, z0, w: W, d: D, n = 128, at }) { // what grows where, a few rows at a time
    const H = Math.max(8, Math.round(n * D / W)), px = new Uint8Array(n * H * 4); for (let j = 0; j < H; j++) { if (j % 12 === 11) yield; for (let i = 0; i < n; i++) { const q = at(x0 + (i + .5) / n * W, z0 + (j + .5) / H * D); for (let k = 0; k < 4; k++) px[(j * n + i) * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, k < 3 ? Math.sqrt(q[k]) : q[3]))); } }
    yield px;
  }
  static *grow(w, g, o) { for (const px of Meadow.map(o)) { if (px) return new Meadow(w, g, { ...o, px }); yield; } } // the same as new Meadow(), in slices
  constructor(w, g, { x0, z0, w: W, d: D, n = 128, at, px, dense = 1, count = LITE ? Math.round(1500 * dense) : 3000, size = 1, y = 0 }) { // at(x, z) -> [r, g, b (linear), height]
    if (!px) for (const q of Meadow.map({ x0, z0, w: W, d: D, n, at })) if (q) px = q; const H = px.length / n / 4;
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

// ---- beds: a group of plants that belong together. L: [x, y, z, radius, kind]. Tall in the middle, leaves around, small things at the edge ----
const BEDS = { // [plant, share, from, to (part of the radius), smallest, largest size]
  bank: [['banana', .10, 0, .5, .8, 1.15], ['areca', .08, 0, .5, .8, 1.2], ['elephantear', .16, .2, .9, .8, 1.3], ['fern', .22, .3, 1, .8, 1.4], ['hibiscus', .10, .2, .8, .8, 1.1], ['reeds', .10, .4, 1, .6, .9], ['grass', .24, .4, 1.1, 1, 1.8]],
  garden: [['frangitree', .05, 0, .3, .8, 1.05], ['hibiscus', .14, .1, .7, .9, 1.2], ['ixora', .18, .3, .9, .9, 1.2], ['bougain', .08, 0, .6, .8, 1.1], ['fern', .18, .4, 1, .7, 1.2], ['monstera', .12, .2, .9, .7, 1], ['grass', .15, .6, 1.1, .8, 1.3], ['petals', .10, .5, 1.1, .8, 1.2]],
  ruin: [['bush3', .12, 0, .7, .5, .9], ['tuft', .34, .1, 1.1, .7, 1.3], ['grass', .30, .2, 1.1, .8, 1.5], ['wildflower', .14, .3, 1.1, .8, 1.3], ['litter', .10, .1, .9, .7, 1.1]],
  shore: [['beachpalm', .10, 0, .5, .85, 1.15], ['grass', .28, .2, 1, 1, 1.8], ['bush3', .10, 0, .5, .5, .9], ['coconutfall', .12, .2, 1, .9, 1.2], ['beachbits', .40, .4, 1.4, .8, 1.3]] };
export function beds(w, g, L, seed = 3) {
  let s = seed * 7919 + 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, P = {}; for (const [x, y, z, r, kind, dense = 1] of L) for (const [n, share, a, b, s0, s1] of BEDS[kind]) { if (!w.kit.getObjectByName(n)) continue; const q = share * r * r * 2.6 * dense, c = Math.floor(q) + (R() < q % 1 ? 1 : 0); for (let i = 0; i < c; i++) { const t = R() * 6.283, d = r * (a + (b - a) * Math.sqrt(R())), k = s0 + (s1 - s0) * R(); (P[n] ||= []).push([x + Math.cos(t) * d, y, z + Math.sin(t) * d, R() * 6.283, k]); } }
  for (const n in P) w.scatter(n, g, P[n], !['beachpalm', 'frangitree'].includes(n), !LITE); return P; /* a phone draws them once: their contact shade is painted on the ground */
}

// ---- one great tree: the full model near by, the light one (name + '_far') from afar; the light one always throws the shadow ----
export function greatTree(w, g, n, x, y, z, r = 0, s = 1, near = 16) {
  const geo = q => { let f; w.get(q).traverse(k => { f ||= k.isMesh && k.geometry; }); return f; }, at = new V3(x, y, z), eye = new V3(), hi = new THREE.Mesh(geo(n), floraMat()), lo = new THREE.Mesh(geo(n + '_far'), floraMat()); hi.name = n; lo.name = n + '_far'; at.y += 3 * s; g.updateWorldMatrix(true, false); const c = at.applyMatrix4(g.matrixWorld);
  for (const m of [hi, lo]) { m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(s); m.receiveShadow = true; m.userData.live = true; const G = m.geometry, all = G.index.count; m.onBeforeRender = (_, __, cam) => { G.setDrawRange(0, (eye.setFromMatrixPosition(cam.matrixWorld).distanceTo(c) < near) === (m === hi) ? all : 0); }; if (m === lo) { m.castShadow = true; m.onBeforeShadow = () => G.setDrawRange(0, all); } g.add(m); }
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
  skin_moray: `{vec3 p=vOb;float t=p.y*.8+p.z*.75,a=atan(p.x,p.y-p.z*.72+.0);vec2 c=skc(vec2(t,a*.075+p.x*.4)/.040,.7);float w=fwidth(t)*22.+.04,k=smoothstep(.40-w,.50+w,c.x);float k2=smoothstep(.30,.42,skc(vec2(t,p.x*1.2)/.022,.7).x)*smoothstep(.56,.64,p.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.035,.02),(1.-max(k,k2*.0))*.9);}`,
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

// ---- dolphins that keep a boat company: they rise, hang for a moment, turn over and fall back, and the water flies up twice ----
// line: [x, z] where they pass closest, dir: heading, y: height of the water. All motion is a function of time; the spray is one cloud of points.
export class Dolphins {
  constructor(w, g, { x = 0, z = -20, dir = 0, y = 0, n = 4, every = 34, span = 78 } = {}) {
    const src = w.kit.getObjectByName('dolphin'); if (!src) return; let mesh; src.traverse(k => { mesh ||= k.isMesh && k; }); const far = mesh.geometry.userData.far || mesh.geometry, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, envMapIntensity: .6, name: 'dolphin' }); mat.userData.own = true; const U = this.U = { uNt: natU.t };
    mat.onBeforeCompile = s => { s.uniforms.uNt = natU.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bd;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=-bd*position.z*position.z*.22;transformed.y+=max(0.,-position.z)*max(0.,-position.z)*bd*.12;'); }; mat.customProgramCacheKey = () => 'dolphin';
    const G = new THREE.BufferGeometry(); for (const k in mesh.geometry.attributes) G.setAttribute(k, mesh.geometry.attributes[k]); G.setIndex(mesh.geometry.index); this.bd = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); this.bd.setUsage(THREE.DynamicDrawUsage); G.setAttribute('bd', this.bd); this.m = new THREE.InstancedMesh(G, mat, n); this.m.frustumCulled = false; this.m.userData.live = true; this.m.name = 'dolphins'; g.add(this.m); this.g = g; Object.assign(this, { n, x, z, dir, y, every, span });
    const N = n * 46, S = new Float32Array(N * 4), H = this.hit = new Float32Array(n * 2 * 4).fill(-99), A = new Float32Array(N * 3); let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N; i++) S.set([R(), R(), R(), i % (n * 2)], i * 4); const P = new THREE.BufferGeometry(); P.setAttribute('position', new THREE.BufferAttribute(A, 3)); P.setAttribute('sd', new THREE.BufferAttribute(S, 4)); this.hits = Array.from({ length: n * 2 }, () => new THREE.Vector4(0, 0, 0, -99));
    this.p = new THREE.Points(P, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNt: natU.t, uH: { value: this.hits }, uPx: { value: 700 } }, vertexShader: `attribute vec4 sd;uniform vec4 uH[${n * 2}];uniform float uNt,uPx;varying float vA;void main(){vec4 h=uH[int(sd.w+.5)];float t=uNt-h.w,a=sd.x*6.283,r=sd.y;vec3 p=h.xyz+vec3(cos(a)*r*1.6*t+cos(a)*.35,(1.4+3.4*sd.z*(1.-r*.6))*t-4.9*t*t,sin(a)*r*1.6*t+sin(a)*.35);vA=step(0.,t)*smoothstep(1.35,.5,t)*step(h.y-.1,p.y);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=vA>0.?clamp(uPx*(.05+.10*sd.z*r+.05*t)/max(.5,-q.z),1.,40.):0.;}`, fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.95,.98,1.,smoothstep(.5,.12,d)*vA*.8);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.p.frustumCulled = false; this.p.userData.live = true; this.p.renderOrder = 3; g.add(this.p);
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.v = new V3(); this.o = new V3(1, 1, 1); this.up = new Uint8Array(n); (w.leapers ||= []).push(this);
  }
  call(t) { this.late = (t % this.every) - 3.4; Object.assign(this, { x: 27, z: -9, dir: .2 }); } // they come when somebody looks over the bow
  update(t, cam) {
    if (!this.m || !this.g.visible) return; const T = (t - (this.late || 0) + this.every) % this.every, live = T < this.span / 6.2; this.m.visible = live; this.p.visible = live || T < this.span / 6.2 + 2; if (!live) return; const c = Math.cos(this.dir), s = Math.sin(this.dir);
    for (let i = 0; i < this.n; i++) { const along = -this.span / 2 + T * 6.2 - (i % 2) * 2.6 - i * 1.3, side = (i % 3) * 2.1 - (i & 1) * .8, f = T * 2.05 + i * 1.9, up = Math.sin(f), high = up > 0 ? 1.55 + .35 * Math.sin(i * 3.1 + Math.floor(f / 6.283) * 2.3) : .8, x = this.x + s * along + c * side, z = this.z + c * along - s * side, y = this.y - .25 + up * high, vy = Math.cos(f) * 2.05 * high; this.bd.array[i] = up > 0 ? .55 * up : -.25 * up;
      this.m.setMatrixAt(i, this.M.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(-Math.atan2(vy, 6.2) * 1.15, this.dir, Math.sin(f * .5 + i) * .16)), this.o)); const above = y > this.y - .1; if (above !== !!this.up[i]) { this.up[i] = above ? 1 : 0; this.hits[i * 2 + this.up[i]].set(x + s * .6, this.y, z + c * .6, natU.t.value); } }
    this.m.instanceMatrix.needsUpdate = true; this.bd.needsUpdate = true;
  }
}
