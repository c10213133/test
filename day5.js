import * as THREE from 'three';
import { LITE } from './gpu.js';
import { thin } from './many.js';
import { paint, paintU } from './paint.js';
import { rnd, reseed, Fireworks } from './world.js';
import { skinOf, Dolphins } from './nature.js';
import { installDive } from './dive.js';
import { installGuard } from './clown.js';
// 5-Day 8: liveaboard deck, West of Eden, Numchai Bay by night, Koh Bon, Richelieu Rock.
// Every reef here is our own layout, inspired by the character of the real sites.
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// One set of uniforms describes the water of the site being dived; dive.js fills it in.
export const seaU = { t: { value: 0 }, sun: { value: 1 }, glow: { value: .1 }, vis: { value: 46 }, night: { value: 0 }, floor: { value: -30 }, hor: { value: C('#1c86a8') }, deep: { value: C('#0b3f5c') }, top: { value: C('#7fdcec') },
  px: { value: 600 }, cur: { value: new THREE.Vector2(.16, .07) }, tp: { value: V() }, td: { value: V(0, 0, -1) }, ti: { value: 0 }, sd: { value: V(.2, 1, .1).normalize() } };
const seaUni = () => ({ uT: seaU.t, uSun: seaU.sun, uGlow: seaU.glow, uVis: seaU.vis, uNight: seaU.night, uFloor: seaU.floor, uHor: seaU.hor, uDeep: seaU.deep, uTop: seaU.top, uSD: seaU.sd });
const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const fbm = (x, z) => vn(x, z) * .55 + vn(x * 2.1 + 7, z * 2.1) * .3 + vn(x * 4.3, z * 4.3 + 3) * .15;

// ---- water optics shared by every underwater shader ----
// seaCol: the colour of open water in a direction (bright overhead, deep blue below). seaFog: how much of it
// lies in front of something. seaAbs: what the water takes out of the light on the way - red first.
const SEA_UNI = 'uniform float uT,uSun,uGlow,uVis,uNight,uFloor;uniform vec3 uHor,uDeep,uTop,uSD;';
const SEA_FN = `
vec3 seaCol(vec3 d){float dn=clamp(-cameraPosition.y/40.,0.,1.);vec3 mid=mix(uHor,uDeep,dn*.5);vec3 c=mix(mid,uDeep,smoothstep(.05,-.85,d.y));float s_=max(dot(d,uSD),0.);s_*=s_;return mix(c,uTop,pow(clamp(d.y,0.,1.),1.4)*(.7-dn*.3))+uTop*s_*s_*.22*uSun*exp(cameraPosition.y*.05);}
float seaFog(float d){return 1.-exp(-pow(d/uVis,1.6)*2.3);}
vec3 seaAbs(float d,float dep){return exp(-vec3(.017,.0065,.003)*(d*mix(1.3,.8,uNight)+dep*smoothstep(5.,18.,d)*.4*(1.-uNight)));}
float sH(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float sN2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sH(i),sH(i+vec2(1.,0.)),f.x),mix(sH(i+vec2(0.,1.)),sH(i+vec2(1.,1.)),f.x),f.y);}
float sH3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sN3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(sH3(i),sH3(i+vec3(1,0,0)),f.x),mix(sH3(i+vec3(0,1,0)),sH3(i+vec3(1,1,0)),f.x),f.y),mix(mix(sH3(i+vec3(0,0,1)),sH3(i+vec3(1,0,1)),f.x),mix(sH3(i+vec3(0,1,1)),sH3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const CAUS = `
float caus(vec2 p){p*=.5;float t=uT*.45;vec2 i=p;float c=1.;for(int n=0;n<3;n++){float q=t*(1.-.35*float(n));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)*180.),p.y/(cos(i.y+q)*180.))+.0001)*.004;}return clamp(pow(abs(1.35-pow(abs(c*.62),1.3)),5.),0.,1.);}`;
// living rock: hardly a hand of bare stone. Sheets of sponge and crust in four colours with pale growing edges and pores, turf on top,
// orange cup coral under the ledges
const TURF = (p, end = 'diffuseColor.rgb=g_;') => `{vec3 wn_=inverseTransformDirection(normalize(vNormal),viewMatrix),q_=vLoc+.25*sin(vLoc.yzx*2.3);float cd_=length(vSea-cameraPosition),n1=sN3(q_*1.25),n2=sN3(q_*1.6+17.),n3=sN3(q_*5.2),n4=.5;if(cd_<10.)n4=mix(sN3(q_*21.),.5,smoothstep(5.,10.,cd_));float a1=n1*.76+n3*.2+n4*.06-.01,a2=n2*.76+n3*.2+n4*.06-.01,w_=.045+.0045*cd_;vec3 c_=diffuseColor.rgb;float sh=dot(c_,vec3(.4,.5,.1))*1.75,po=(.80+.42*n3)*(.62+.76*n4)+.35*smoothstep(.70,.86,n4);
  float k1=smoothstep(.47,.47+w_,a1),k2=smoothstep(.55,.55+w_,a2),k3=smoothstep(.66,.66+w_,a1),k4=smoothstep(.36,.36-w_,a2)*(1.-k1);
  c_=mix(c_,(${p[0]}+${p[1]})*.58*sh*po,.62);vec3 g_=mix(c_,${p[0]}*sh*po,k1*.95);g_=mix(g_,${p[1]}*sh*po,k4*.9);g_=mix(g_,${p[2]}*sh*po,k2*.92);g_=mix(g_,${p[3]}*sh*po,k3*.94);
  float e_=max(max(smoothstep(.030,.0,abs(a1-.485))*(1.-k2),smoothstep(.030,.0,abs(a2-.565))*(1.-k3)),smoothstep(.026,.0,abs(a1-.672)));g_+=g_*e_*.26;
  g_=mix(g_,vec3(.30,.33,.15)*sh*po,smoothstep(.55,.95,wn_.y)*smoothstep(.45,.6,n3*.5+n2*.5)*.6);g_=mix(g_,vec3(.95,.34,.06)*(.25+sh),smoothstep(-.05,-.55,wn_.y)*smoothstep(.44,.52,n2)*.8);${end}}`;
const GROW = { garden: ['#a97a4a', '#7f5a86', '#b9964a', '#8a8f52'], bon: ['#c9a03a', '#8a7a4a', '#c97a3a', '#a86a7a'], soft: ['#8a3fa8', '#d9742e', '#d9458f', '#e8b03a'], night: ['#a05a3a', '#7a4a86', '#b98a3a', '#a83a4a'] };
// sea floor: rippled sand where vReef is low, rubble and turf where it is high
const GROUND = p => `float gd_=length(vSea-cameraPosition),rf_=1.-smoothstep(14.,38.,gd_);float sd_=1.-smoothstep(.22,.55,vReef+(sN3(vLoc*.9)-.5)*.25);
  vec2 q_=vLoc.xz+1.3*vec2(sN3(vLoc*.21),sN3(vLoc*.21+31.));float ph_=dot(q_,vec2(.87,.5))*8.5+sN2(q_*.6)*2.6;float rp_=sin(ph_)*.5+.5;rp_=rp_*rp_*(3.-2.*rp_);
  {vec3 c_=diffuseColor.rgb;vec3 snd_=c_*mix(1.,.80+.27*rp_,rf_)*(.94+.12*sN3(vLoc*17.));
  if(sd_<.99)${TURF(p, 'diffuseColor.rgb=mix(g_,snd_,sd_);')}else diffuseColor.rgb=snd_;}`;
const MOVE = {
  none: '',
  fish: 'float ph=float(gl_InstanceID)*1.7; transformed.x+=sin(uT*uF+ph-position.z*uK)*uA*smoothstep(uL*.35,-uL*.5,position.z);',
  sway: 'vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float sw=position.y*position.y*uA,sg=sin(uT*.62+ip.x*.11+ip.z*.08)*1.5; transformed.x+=(sin(uT*1.1+ip.x*.4+position.y*1.3)+sg)*sw; transformed.z+=(cos(uT*.9+ip.z*.4+position.y)+sg*.5)*sw*.7;',
  tentacle: 'float sw=max(0.,position.y-.05)*uA; transformed.x+=sin(uT*1.9+position.x*9.+position.z*5.)*sw; transformed.z+=cos(uT*1.6+position.z*9.)*sw;',
  manta: 'float ax=abs(position.x),gd_=mix(.3,1.,smoothstep(-.35,.45,sin(uT*.19+uK))); transformed.y+=sin(uT*1.15-ax*.95)*ax*ax*uA*gd_; transformed.y+=sin(uT*1.15)*.05*gd_;',
  shark: 'transformed.x+=sin(uT*.85+position.z*.6)*uA*smoothstep(uL*.3,-uL*.5,position.z)+uB*position.z*position.z;',
};
// Wraps a material in the water: motion, caustics that fade with depth, colour absorption and blue haze.
export function sea(m, move = 'none', { A = .05, K = 9, L = .3, F = 9, turf = 0, ground = 0, grain = 0, crust = [.72, .42, .60] } = {}) {
  skinOf(m); const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '', cr = `vec3(${crust.map(v => v.toFixed(3)).join(',')})`; m.fog = false;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, seaUni(), { uA: { value: A }, uK: { value: K }, uL: { value: L }, uF: { value: F }, uB: m.userData.bend ||= { value: 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT,uA,uK,uL,uF,uB;varying vec3 vSea;varying vec3 vLoc;${ground ? 'attribute float reef;varying float vReef;' : ''}`).replace('#include <project_vertex>', `${MOVE[move].replace('modelMatrix*instanceMatrix', '\n#ifdef USE_INSTANCING\nmodelMatrix*instanceMatrix\n#else\nmodelMatrix\n#endif\n')}
      vec4 sp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nsp_=instanceMatrix*sp_;\n#endif\nvLoc=sp_.xyz;vSea=(modelMatrix*sp_).xyz;${ground ? 'vReef=reef;' : ''}\n#include <project_vertex>`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${SEA_UNI}varying vec3 vSea;varying vec3 vLoc;${ground ? 'varying float vReef;' : ''}${SEA_FN}${CAUS}`);
    if (turf || ground) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${(turf ? TURF : GROUND)((turf || ground).map(h => { const c = C(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(3)).join(',')})`; }))}`);
    if (grain) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{float e_=length(vSea-cameraPosition);if(e_<9.){float k_=sN3(vLoc*${grain.toFixed(1)});diffuseColor.rgb*=mix(1.,.70+.62*smoothstep(.35,.7,k_),1.-smoothstep(5.,9.,e_));}}`);
    if (ground) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(.87,0.,.5,0.)).xyz*cos(ph_)*.26*sd_*rf_);');
    s.fragmentShader = f.replace('#include <opaque_fragment>', `{float d_=length(vSea-cameraPosition);vec3 vd_=(vSea-cameraPosition)/max(d_,.001);float up_=clamp(inverseTransformDirection(normal,viewMatrix).y*.8+.35,0.,1.);
      outgoingLight+=diffuseColor.rgb*(uGlow+caus(vLoc.xz+vLoc.y*.35)*up_*uSun*exp(vSea.y*.10));outgoingLight+=diffuseColor.rgb*vec3(1.,.80,.56)*exp(-d_*d_*.012)*.50*(1.-uNight)*(.45+.55*clamp(dot(normal,normalize(vViewPosition)),0.,1.));outgoingLight*=seaAbs(d_,max(0.,-vSea.y));
      float hz_=smoothstep(uFloor+7.,uFloor,vSea.y);float fg_=seaFog(d_*(1.+hz_*.3));outgoingLight=mix(outgoingLight,seaCol(vd_)*(1.+hz_*.10*(1.-smoothstep(.4,.9,fg_))),fg_);}\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => key + '|sea-' + move + turf + ground + grain + cr; return m;
}

// A light copy of a model for the distance: vertices snapped to a coarse grid and merged.
function decimate(geo, n = 8) {
  geo.computeBoundingBox(); const bb = geo.boundingBox, sz = bb.getSize(V()), cs = Math.max(sz.x, sz.y, sz.z) / n || 1, p = geo.attributes.position, nr = geo.attributes.normal, cl = geo.attributes.color, ix = geo.index, map = new Map(), acc = [], rem = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) { const k = Math.round((p.getX(i) - bb.min.x) / cs) + Math.round((p.getY(i) - bb.min.y) / cs) * 64 + Math.round((p.getZ(i) - bb.min.z) / cs) * 4096; let j = map.get(k); if (j === undefined) { j = acc.length; map.set(k, j); acc.push(new Float32Array(10)); }
    const a = acc[j]; a[0] += p.getX(i); a[1] += p.getY(i); a[2] += p.getZ(i); a[3] += nr.getX(i); a[4] += nr.getY(i); a[5] += nr.getZ(i); if (cl) { a[6] += cl.getX(i); a[7] += cl.getY(i); a[8] += cl.getZ(i); } a[9]++; rem[i] = j; }
  const P = new Float32Array(acc.length * 3), N = new Float32Array(acc.length * 3), K = new Float32Array(acc.length * 3), I = [], seen = new Set(), cnt = ix ? ix.count : p.count, at = i => rem[ix ? ix.getX(i) : i];
  acc.forEach((a, j) => { const l = Math.hypot(a[3], a[4], a[5]); P.set([a[0] / a[9], a[1] / a[9], a[2] / a[9]], j * 3); N.set(l > .05 ? [a[3] / l, a[4] / l, a[5] / l] : [0, 1, 0], j * 3); K.set([a[6] / a[9], a[7] / a[9], a[8] / a[9]], j * 3); });
  for (let i = 0; i < cnt; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (a === b || b === c || a === c) continue; const s = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s); I.push(a, b, c); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (cl) { let q = K, k = cl.itemSize; if (k === 4) { q = new Float32Array(acc.length * 4).fill(1); for (let j = 0; j < acc.length; j++) for (let e = 0; e < 3; e++) q[j * 4 + e] = K[j * 3 + e]; } o.setAttribute('color', new THREE.BufferAttribute(q, k)); /* same number of channels, so the same program */ } o.setIndex(I); return o;
}

// Many copies of one coral or rock. Each frame the copies in view are sorted into a detailed mesh (near) and a
// light one (far); small things drop out first with distance, so the reef can be dense without a heavy frame.
class Lod {
  constructor(g, hiGeo, loGeo, mat, list, { cast = false, castHi = false, near = 11, thin = 34, radius } = {}) {
    const n = this.n = list.length, M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = V(0, 1, 0), P = V(), S = V(); hiGeo.computeBoundingSphere(); const bs = hiGeo.boundingSphere;
    this.M = new Float32Array(n * 16); this.K = new Float32Array(n * 3).fill(1); this.X = new Float32Array(n * 4); this.cast = cast; this.near = near; this.thin = thin;
    list.forEach(([x, y, z, nr, r, s, sy = 1, col], i) => { q.setFromUnitVectors(UP, nr || UP).multiply(q2.setFromAxisAngle(UP, r)); M.compose(P.set(x, y, z), q, S.set(s, s * sy, s)); M.toArray(this.M, i * 16); P.copy(bs.center).applyMatrix4(M); this.X.set([P.x, P.y, P.z, (radius || bs.radius) * s], i * 4); if (col) this.K.set([col.r, col.g, col.b], i * 3); });
    const mk = (geo, cap) => { const im = new THREE.InstancedMesh(geo, mat, cap); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.count = 0; im.receiveShadow = true; im.castShadow = cast; g.add(im); return im; };
    this.hi = mk(hiGeo, n); if (castHi) this.hi.castShadow = true; this.lo = loGeo === hiGeo ? null : mk(loGeo, n);
  }
  update(cx, cy, cz, dx, dy, dz, far, cosH, nearK) {
    const { M, K, X, n, hi, lo } = this, hm = hi.instanceMatrix.array, hc = hi.instanceColor.array, lm = lo ? lo.instanceMatrix.array : hm, lc = lo ? lo.instanceColor.array : hc; let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const j = i * 4, ex = X[j] - cx, ey = X[j + 1] - cy, ez = X[j + 2] - cz, r = X[j + 3], d = Math.sqrt(ex * ex + ey * ey + ez * ez); if (d > far + r * .5 || d > r * this.thin + 4) continue;
      const inView = ex * dx + ey * dy + ez * dz >= d * cosH - r * 2 - 1; if (!inView && (!this.cast || d > 28)) continue;
      let o, dst, col; if (!lo || (inView && d < (this.near + Math.min(9, r * 3)) * nearK)) { o = a++ * 16; dst = hm; col = hc; } else { o = b++ * 16; dst = lm; col = lc; } const s = i * 16; for (let k = 0; k < 16; k++) dst[o + k] = M[s + k]; const c3 = o / 16 * 3, s3 = i * 3; col[c3] = K[s3]; col[c3 + 1] = K[s3 + 1]; col[c3 + 2] = K[s3 + 2]; }
    this.flush(hi, a); if (lo) this.flush(lo, b);
  }
  flush(im, c) { im.count = c; im.visible = c > 0 || (im.seen = (im.seen || 0) + 1) < 4; /* drawn empty a few times, so its program is ready before it is needed */ if (!c) return; for (let k = 0; k < 2; k++) { const q = k ? im.instanceColor : im.instanceMatrix, r = q.rg ||= { start: 0, count: 0 }; r.count = c * q.itemSize; q.updateRanges.length = 0; q.updateRanges.push(r); q.needsUpdate = true; } }
}

// ---- fish ----
// behaviour and tail beat per species
const FISH = { snapper: ['hover', 6], anthias: ['hover', 11], batfish: ['hover', 4], fusilier: ['stream', 9], trevally: ['stream', 6.5], barracuda: ['ring', 4.5], parrotfish: ['graze', 6], coralgrouper: ['graze', 4], clownfish: ['home', 12], goby: ['goby', 8], bannerfish: ['hover', 6], butterflyfish: ['graze', 8], surgeonfish: ['hover', 7], gardeneel: ['goby', 2] };
const hsh = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
// A shoal. stream: a ribbon that follows a winding path and banks through the turns. ring: a slow carousel.
// hover: a cloud hanging in the current that darts, breathes in and out, and sinks to the coral when divers come close.
// graze: single fish working along the bottom with feeding stops. home: residents of an anemone. shell: cleaners
// around a boulder. goby: sits on the sand and vanishes into its burrow.
class School {
  constructor(w, g, zone, name, n, c, R, H, speed, s = 1, o = {}) {
    if (LITE && n > 60) n = Math.round(40 + (n - 40) * .55); // fewer fish in the large shoals of a phone
    let geo = o.geo, mat = o.mat; if (!geo) w.get(name).traverse(q => { if (q.isMesh && !geo) { geo = q.geometry; mat = q.material; } }); geo.computeBoundingBox(); const L = geo.boundingBox.max.z - geo.boundingBox.min.z, rr = zone.rr;
    w.seaMats ||= {}; const m = w.seaMats[name] ||= sea(mat.clone(), 'fish', { A: o.A ?? L * .13, K: 7 / L, L, F: FISH[name]?.[1] || 8 }); this.geo = geo; this.far = geo.userData.far ||= (geo.index ? geo.index.count : 0) > 420 ? decimate(geo, 9) : geo; this.m = new THREE.InstancedMesh(geo, m, n); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.layers.set(1); g.add(this.m);
    Object.assign(this, { zone, name, n, c, R, H, sp: speed, o, mode: o.mode || FISH[name]?.[0] || 'hover', s: rr() * 6.28, seed: rr() * 9, fresh: false, big: null });
    this.K = new Float32Array(n * 8); this.P = new Float32Array(n * 3); this.Q = new Float32Array(n * 4); this.d = [];
    for (let i = 0; i < n; i++) { this.K.set([rr(), .45 + rr() * .75, rr() * 2 - 1, .8 + rr() * .45, s * (.8 + rr() * .4), rr() * 2 - 1, rr(), rr()], i * 8); this.d.push({ p: V(c.x, c.y, c.z) }); }
    if (o.spots) o.spots.forEach((q, i) => { this.P.set(q.slice(0, 3), i * 3); this.Q[i * 4] = q[3]; this.d[i].p.set(q[0], q[1], q[2]); });
  }
  update(dt, t, who, floor, cam, dir, vis, cosH, curYaw) {
    const { c, R, H, n, K, P, Q, mode, o } = this, sp = this.sp, ex = c.x - cam.x, ey = c.y - cam.y, ez = c.z - cam.z, dist = Math.sqrt(ex * ex + ey * ey + ez * ez), rad = R * 1.5 + H + 3;
    if (o.on && !o.on()) { this.m.visible = false; this.fresh = false; return; }
    this.s += sp / Math.max(R, 1) * dt; const seen = dist - rad < vis && (dist < rad + 3 || ex * dir.x + ey * dir.y + ez * dir.z > dist * cosH - rad); this.m.visible = seen; if (seen) this.m.geometry = dist - rad * .6 > (LITE ? 3 : 7) ? this.far : this.geo; if (!seen) { this.fresh = false; return; }
    const snap = !this.fresh, show = this.m.count = dist - rad > 22 ? Math.ceil(n * .6) : n, A = this.m.instanceMatrix.array, big = this.big ||= this.zone.dive.rocks.filter(r => r[3] > 1.6), S = this.s, kd = Math.min(1, dt * 2.6), ky = Math.min(1, dt * 4), kr = Math.min(1, dt * 3), idt = 1 / Math.max(dt, .001); this.fresh = true;
    const br = 1 + .1 * Math.sin(t * .45 + this.seed), drift = sp ? 1 : 0, hx = c.x + Math.cos(S) * R * .35 * drift, hz = c.z + Math.sin(S * 1.3) * R * .35 * drift, hv = Math.atan2(-Math.sin(S), Math.cos(S * 1.3) * 1.3) + (sp < 0 ? PI : 0), lag = Math.min(1.4, .25 + n * .012) * Math.sign(sp || 1), wid = Math.min(R * .2, .6 + n * .012);
    for (let i = 0; i < show; i++) {
      const k = i * 8, a0 = K[k], r = K[k + 1], yy = K[k + 2], kk = K[k + 3], sz = K[k + 4], u1 = K[k + 5], u2 = K[k + 6], u3 = K[k + 7], p = i * 3, q = i * 4; let tx, ty, tz, yawT = NaN, pitT = NaN, sc = sz, fast = false;
      if (mode === 'stream') { const u = S - a0 * lag, v = u + .03 * Math.sign(sp || 1), x0 = Math.cos(u) * R * (1 + .22 * Math.sin(u * 2 + 1.3)), z0 = Math.sin(u) * R * .82 * (1 + .18 * Math.cos(u * 3)), x1 = Math.cos(v) * R * (1 + .22 * Math.sin(v * 2 + 1.3)), z1 = Math.sin(v) * R * .82 * (1 + .18 * Math.cos(v * 3)), l = Math.hypot(x1 - x0, z1 - z0) || 1, sx = -(z1 - z0) / l, sz2 = (x1 - x0) / l, off = u1 * wid + Math.sin(t * .9 + i) * .18;
        tx = c.x + x0 + sx * off; tz = c.z + z0 + sz2 * off; ty = c.y + Math.sin(u * 1.7 + .6) * H * .55 + yy * H * .5 + Math.sin(t * .7 + i * 1.3) * .12; }
      else if (mode === 'ring') { const a = a0 * 6.28 + S * kk, rr2 = R * (.7 + r * .35) + Math.sin(t * .5 + i) * .5; tx = c.x + Math.cos(a) * rr2; tz = c.z + Math.sin(a) * rr2; ty = c.y + yy * H + Math.sin(t * .4 + i * 1.3) * .25; }
      else if (mode === 'graze') { const T = 6 + 5 * u3, cyc = t / T + a0 * 7, nc = Math.floor(cyc), u = cyc - nc, a = a0 * 6.28 + (nc * .6 + Math.min(u, .6)) * T * sp * kk / (R * r), stop = smooth(.6, .68, u) * (1 - smooth(.93, 1, u)); tx = c.x + Math.cos(a) * R * r; tz = c.z + Math.sin(a) * R * r;
        ty = floor(tx, tz) + .45 + .3 * u2 - stop * (.16 + Math.abs(Math.sin(t * 7 + i)) * .05) + Math.sin(t * .8 + i) * .08 * (1 - stop); if (stop > .3) pitT = .55 * stop; }
      else if (mode === 'home') { const T = 1.6 + u3 * 2.2, cyc = t / T + a0 * 5, nc = Math.floor(cyc), e = smooth(0, .45, cyc - nc), rx = R * (.35 + .65 * r), ax = (hsh(i, nc) - .5) * 2 * rx, az = (hsh(i + 9, nc) - .5) * 2 * rx, ay = hsh(i + 17, nc) * H, bx = (hsh(i, nc - 1) - .5) * 2 * rx, bz = (hsh(i + 9, nc - 1) - .5) * 2 * rx, by = hsh(i + 17, nc - 1) * H;
        tx = c.x + bx + (ax - bx) * e; ty = c.y + .12 + by + (ay - by) * e; tz = c.z + bz + (az - bz) * e; fast = true;
        if (i < 2) for (let j = 0; j < who.length; j++) { const b = who[j], gx = b.x - c.x, gy = b.y - c.y, gz = b.z - c.z, gd = Math.hypot(gx, gy, gz); if (gd < 2.6 && gd > .3) { const f = (.5 + i * .12) / gd; tx = c.x + gx * f + Math.sin(t * 5 + i) * .06; ty = c.y + .25 + gy * f; tz = c.z + gz * f; yawT = Math.atan2(gx, gz); break; } } }
      else if (mode === 'shell') { const a = a0 * 6.28 + Math.sin(t * .31 * kk + i) * 1.4 + t * .12 * kk, el = yy * .8 + Math.sin(t * .47 + i * 3) * .3, rr2 = R * (1 + .05 * Math.sin(t * 2 + i)); tx = c.x + Math.cos(a) * Math.cos(el) * rr2; ty = c.y + Math.sin(el) * rr2 * .8; tz = c.z + Math.sin(a) * Math.cos(el) * rr2; fast = true; }
      else if (mode === 'goby') { let near = 9; for (let j = 0; j < who.length; j++) near = Math.min(near, Math.hypot(who[j].x - P[p], who[j].y - P[p + 1], who[j].z - P[p + 2])); near -= o.wary || 0; Q[q + 3] = near < 1.7 ? Math.min(1, Q[q + 3] + dt * 7) : near > 2.6 ? Math.max(0, Q[q + 3] - dt * .35) : Q[q + 3]; sc = sz * (1 - Q[q + 3]); tx = P[p]; ty = P[p + 1]; tz = P[p + 2]; yawT = Q[q] + Math.sin(t * .6 + i * 2) * .02; pitT = -.25; }
      else { const T = 3 + 4 * u3, u = (t / T + a0) % 1, dart = u < .09 ? Math.sin(u / .09 * PI) : 0, a = a0 * 6.28, rr2 = R * r * .72 * br; tx = hx + Math.cos(a) * rr2 + Math.sin(t * (.5 + u2 * .4) + i * 2.1) * .22 + Math.sin(Q[q]) * dart * .45; tz = hz + Math.sin(a) * rr2 + Math.cos(t * (.45 + u2 * .4) + i * 1.3) * .22 + Math.cos(Q[q]) * dart * .45;
        ty = c.y + yy * H * br + Math.sin(t * .63 + i * 1.7) * .12; yawT = (o.lead ? o.lead.rotation.y : drift ? hv : curYaw) + Math.sin(t * .3 + i * 1.9) * .4 + u1 * .25; if (dart > 0) fast = true; }
      if (mode !== 'goby') {
        let push = false; for (let j = 0; j < who.length; j++) { const b = who[j], gx = tx - b.x, gy = ty - b.y, gz = tz - b.z, gd = Math.sqrt(gx * gx + gy * gy + gz * gz); if (gd < 2.6 && gd > .01 && mode !== 'home') { const f = (2.6 - gd) / gd; tx += gx * f; ty += gy * f * .6; tz += gz * f; push = true; }
          if (mode === 'hover' && gd < 4.2) { const f = (4.2 - gd) / 4.2 * (o.shy ?? .35); ty += (floor(tx, tz) + .35 - ty) * f; tx += (c.x - tx) * f * .3; tz += (c.z - tz) * f * .3; } }
        if (mode === 'stream' || mode === 'ring' || mode === 'hover') for (let j = 0; j < big.length; j++) { const b = big[j], gx = tx - b[0], gy = (ty - b[1]) * 1.15, gz = tz - b[2], R2 = b[3] + .35, d2 = gx * gx + gy * gy + gz * gz; if (d2 < R2 * R2) { const gd = Math.sqrt(d2) || 1, f = (R2 - gd) / gd; tx += gx * f; ty += gy * f; tz += gz * f; } }
        ty = Math.min(-.6, Math.max(ty, floor(tx, tz) + (mode === 'home' ? .08 : .3)));
        if (snap) { P[p] = tx; P[p + 1] = ty; P[p + 2] = tz; if (yawT !== yawT) Q[q] = hv; } const ox = P[p], oy = P[p + 1], oz = P[p + 2], kp = push || fast ? Math.min(1, dt * 6) : kd; P[p] += (tx - ox) * kp; P[p + 1] += (ty - oy) * kp; P[p + 2] += (tz - oz) * kp;
        const vx = (P[p] - ox) * idt, vy = (P[p + 1] - oy) * idt, vz = (P[p + 2] - oz) * idt, vh = Math.sqrt(vx * vx + vz * vz); if (yawT !== yawT || (vh > .5 && mode !== 'home')) yawT = vh > .06 ? Math.atan2(vx, vz) : Q[q]; if (pitT !== pitT) pitT = vh > .06 ? clamp(-Math.atan2(vy, vh) * .8, -.6, .6) : 0;
      }
      const dy = wrap(yawT - Q[q]); Q[q] += dy * ky; Q[q + 1] += (pitT - Q[q + 1]) * kr; Q[q + 2] += (clamp(-dy * 1.3, -.6, .6) - Q[q + 2]) * kr;
      const cy = Math.cos(Q[q]), sy = Math.sin(Q[q]), cx = Math.cos(Q[q + 1]), sx = Math.sin(Q[q + 1]), cz = Math.cos(Q[q + 2]), sz3 = Math.sin(Q[q + 2]), m = i * 16;
      A[m] = (cy * cz + sy * sx * sz3) * sc; A[m + 1] = cx * sz3 * sc; A[m + 2] = (cy * sx * sz3 - sy * cz) * sc; A[m + 4] = (sy * sx * cz - cy * sz3) * sc; A[m + 5] = cx * cz * sc; A[m + 6] = (sy * sz3 + cy * sx * cz) * sc; A[m + 8] = sy * cx * sc; A[m + 9] = -sx * sc; A[m + 10] = cy * cx * sc;
      A[m + 12] = P[p]; A[m + 13] = P[p + 1] - (mode === 'goby' ? Q[q + 3] * .08 : 0); A[m + 14] = P[p + 2]; A[m + 15] = 1; this.d[i].p.set(P[p], P[p + 1], P[p + 2]);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

export function* buildDay5(w, extra) {
  reseed(505); // the same reef every time, whatever was played before
  w.addKit(extra, { shipwin: [1.3, .35] });
  const at = z => { const g = new THREE.Group(); g.position.z = z; g.visible = false; w.scene.add(g); return g; }, std = o => w.std(o);
  w.seaU = seaU; w.sparks = new Fireworks(w.scene); w.sparks.u.px.value = .055;
  // Big Bear: navy fins. Middle Bear: white fins with a pink heel.
  const finLook = (f, who) => f.traverse(o => { if (!o.isMesh) return; const heel = o.material.name === 'finheel'; if (!heel && o.material.name !== 'finmat') return; if (who === 'A') { o.material = std({ color: heel ? '#16274a' : '#1d3566', roughness: .45 }); return; } if (heel) { o.material = std({ color: '#d9739a', roughness: .45 }); return; }
    const g = o.geometry = o.geometry.clone(), p = g.attributes.position, c = new Float32Array(p.count * 3), pink = C('#d9739a'), white = C('#f7f5f1'); for (let i = 0; i < p.count; i++) { const q = p.getY(i) > -.235 ? pink : white; c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.material = std({ vertexColors: true, roughness: .45 }); });
  yield;
  // ---- liveaboard dive deck ----
  let g = at(5000); w.water2(g, 2, .001); w.put('liveaboard', g, 0, 0, 0, 0, 1, false);
  [[70, -120, .4, 1.1], [-130, -90, 2, .8], [20, 170, 3.4, 1.3], [170, 60, 5, .9]].forEach(a => w.put('island', g, a[0], 0, a[1], a[2], a[3], false));
  const tanks = []; for (let i = 0; i < 9; i++) for (const s of [1, -1]) tanks.push([-10.2 + i * 1.0, 1.2, s * 2.55, 0, 1]); w.scatter('tank', g, tanks.filter((_, i) => i !== 8 && i !== 9));
  let z = w.zone('deck', { group: g, off: [0, 5000], floor: 1.2, spawn: [-4.9, 1.2, .5, -PI / 2], rects: [[-11, -2, -2.35, 2.35]], camOk: (x, y, q) => x < -1.7 && y > 1.5 && (x < -12 || y < 3.5), label: 'Day 6  Dive deck', water: 1, rate: .3, capT: 690, verb: 'Put on the', spots: { guide: [-4.4, 1.2, -1.5], stride: [-10.4, 1.2, -1.2] }, lights: [[-6, 3.6, 0, 22], [-10, 3.4, 0, 14]] }); z.taste = {};
  const tbl = paint(std({ color: '#7a4d2e', roughness: .6 }), 'wood'); w.box(g, -7.4, 1.62, 0, 1.5, .84, .8, tbl); w.col(z, -7.4, 0, 1.5, .8, 2.04); z.taste.gmask = { p: [-7.4, 1.2, 1.1], items: [] }; z.taste.gtank = { p: [-6.2, 1.2, 1.8], items: [w.put('tank', g, -6.2, 1.2, 2.55, 0, 1)] }; z.taste.gfins = { p: [-6.2, 1.2, -1.8], items: [] };
  [[-.25, '#1d3566'], [.25, '#cc6a8f']].forEach(([q, c]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(.13, .03, 8, 20).scale(1.3, .8, 1), std({ color: c, roughness: .3 })); m.rotation.x = -PI / 2; m.position.set(-7.4 + q * 1.4, 2.08, .1); m.layers.set(1); g.add(m); z.taste.gmask.items.push(m); });
  [['#1d3566', -.5], ['#cc6a8f', 0]].forEach(([c, q]) => { for (const e of [0, .2]) { const f = w.put('fin', g, -6.4 + q + e, 1.72, -2.35, 0, .8); f.rotation.x = -PI / 2; finLook(f, q === 0 ? 'B' : 'A'); z.taste.gfins.items.push(f); } });
  z.npc = { guide: w.person(g, -3.2, -1.9, -1.2, { job: 'diver', face: 'chai', hairdo: 'messy', seed: 2 }, 1.2) }; w.person(g, -8.8, 1.9, 2.6, { job: 'photographer', face: 'tom', seed: 3 }, 1.2); w.col(z, -3.2, -1.9, .5, .5, 9); w.col(z, -8.8, 1.9, .5, .5, 9); w.stamps(z, [[-2.6, 1.2, 2], [-7.4, 2.04, -.1]]);
  w.sign(g, 'DIVE DECK', -1.35, 3.3, 0, .45, { bg: '#157a80', r: -PI / 2 });

  yield;
  new Dolphins(w, g, { x: -20, z: -4, dir: .25, y: 0, every: 30 });

  // ---- reef builder ----
  const rockMs = {}, rockMat = (col, kind) => rockMs[col + kind] ||= sea(std({ color: C(col).lerp(C('#ffffff'), .72), vertexColors: true, roughness: .95, name: 'rockM' }), 'none', { turf: GROW[kind] });
  const coralM = {}; const cm = (name, tint) => { const k = name + (tint || ''); if (coralM[k]) return coralM[k]; let m; w.get(name).traverse(o => { if (o.isMesh && !m) m = o.material.clone(); }); m.roughness = .85; m.side = THREE.DoubleSide; if (tint) m.color.set(tint); const mv = { softcoral: ['sway', { A: .10 }], seafan: ['sway', { A: .035 }], whip: ['sway', { A: .09 }], urchin: ['sway', { A: .02 }], featherstar: ['tentacle', { A: .22 }], anemone: ['tentacle', { A: .30 }] }[name] || ['none']; return coralM[k] = sea(m, mv[0], { ...mv[1], grain: { softcoral: 42, tablecoral: 30, sponge: 24, tubesponge: 44, leather: 36, braincoral: 30, cabbage: 26, shelfcoral: 26 }[name] || 0 }); };
  const meshOf = n => { let q; w.kit.getObjectByName(n)?.traverse(o => { if (o.isMesh && !q) q = o; }); return q; }, geoOf = n => meshOf(n).geometry;
  // light models for the distance: the artist's `_lo` version when there is one, otherwise made here
  const LOQ = { seafan: 12, staghorn: 7, tablecoral: 8, softcoral: 7, searock1: 6, searock2: 6, searock3: 6, featherstar: 5, anemone: 6, whip: 8, sponge: 6, braincoral: 6, clam: 5, starfish: 5, tubesponge: 6, cabbage: 6, shelfcoral: 6, leather: 6, urchin: 5 }, loC = {}, loOf = n => loC[n] ||= LITE && n === 'seafan' ? decimate(geoOf(n), 15) : meshOf(n + '_lo')?.geometry || decimate(geoOf(n), LOQ[n] || 8);
  const RAY = new THREE.Raycaster(), rockAt = (r, d, P, Nn) => { const m = (rockAt[r.v] ||= new THREE.Mesh(geoOf('searock' + (r.v + 1)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))), c = Math.cos(r.rot), s = Math.sin(r.rot), sy = r.s * r.sy, dy = d.y * r.s / sy, lx = d.x * c - d.z * s, lz = d.x * s + d.z * c, l = Math.hypot(lx, dy, lz); RAY.ray.direction.set(-lx / l, -dy / l, -lz / l); RAY.ray.origin.set(lx / l * 3, dy / l * 3, lz / l * 3); const h = RAY.intersectObject(m)[0]; if (!h) return false; const p = h.point; P.set(r.x + (p.x * c + p.z * s) * r.s, r.y + p.y * sy, r.z + (-p.x * s + p.z * c) * r.s); const n = h.face.normal; Nn.set(n.x * c + n.z * s, n.y / r.sy, -n.x * s + n.z * c).normalize(); return true; }, rP = V(), rN = V(); // direction d from the middle of rock r -> point and normal
  const rubG = new THREE.IcosahedronGeometry(1, 1).scale(1, .5, .8), rubM = {}; rubG.computeVertexNormals();
  const gobyG = (() => { const q = new THREE.SphereGeometry(.5, 6, 4).scale(.17, .15, 1).translate(0, .075, 0), p = q.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const band = Math.sin(p.getZ(i) * 19) > .2 ? .55 : 1, top = p.getY(i) > .09 ? .8 : 1; c.set([.86 * band * top, .78 * band * top, .62 * band], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; })(), gobyM = std({ vertexColors: true, roughness: .8 });
  // where each animal likes to grow. zone: part of a boulder (top, side, also under the overhang). clump: colony size.
  const HAB = { tablecoral: { zone: 'top', up: 1 }, staghorn: { clump: 9, spread: 1.5 }, braincoral: {}, sponge: {}, seafan: { zone: 'side', fan: 1 }, softcoral: { zone: 'side', under: 1, clump: 6, spread: 1.1 }, whip: { clump: 4, spread: .8 }, featherstar: { zone: 'top' }, anemone: { zone: 'top' }, clam: {}, starfish: { sand: 1 }, tubesponge: { clump: 3, spread: .7 }, cabbage: { clump: 4, spread: 1.2 }, shelfcoral: { zone: 'side' }, leather: { clump: 3, spread: 1 }, urchin: { clump: 5, spread: .8 } };
  // corals big enough to keep the camera out of: [radius, height of the middle] per unit of size
  const BLOCK = { tablecoral: [.8, .45], seafan: [.6, .6], sponge: [.45, .45], softcoral: [.3, .35], staghorn: [.5, .3], braincoral: [.38, .15], anemone: [.42, .2] };
  function* site(id, gz, h, opt) { // call it with yield*: it pauses between its parts
    const R = prng(gz + 17), rr = (a = 0, b = 1) => a + (b - a) * R(), gs = () => (R() + R() + R() - 1.5) * 1.15, g = at(gz), night = !!opt.night, sx = rr(0, 50), crust = opt.crust || [.72, .42, .60], cur = opt.cur ?? .52, UP = V(0, 1, 0);
    const z = w.zone(id, { group: g, off: [0, gz], rects: [], lights: [], sea: opt.sea, dive: { h, rocks: [], soft: [], lods: [], bound: opt.bound || 58, curYaw: cur + PI }, ...opt.zone }); z.rr = rr;
    // room to move around the start, the stamps and the animals to photograph
    const keep = [...(opt.keep || []), [z.spawn[0], z.spawn[2], 3.2], ...(opt.stamps || []).map(s => [s[0], s[2], 1.9])], busy = (x, zz) => keep.some(k => Math.hypot(x - k[0], zz - k[1]) < (k[3] ?? Math.min(k[2], 1.5)));
    const RK = []; for (const r of opt.rocks) { const o = Array.isArray(r) ? { x: r[0], z: r[1], s: r[2], sink: r[3] } : r; if (!o.fixed && keep.some(k => Math.hypot(o.x - k[0], o.z - k[1]) < o.s + k[2])) continue; const sy = o.sy ?? rr(.82, 1.05); if (!o.fixed) { const gx = h(o.x + 1, o.z) - h(o.x - 1, o.z), gz = h(o.x, o.z + 1) - h(o.x, o.z - 1), gl = Math.hypot(gx, gz) / 2, k = o.s * .55 * clamp((gl - .6) / 1.2, 0, 1) / (gl * 2 || 1); o.x += gx * k; o.z += gz * k; /* on a steep wall a block is set into the wall */ } RK.push({ x: o.x, z: o.z, s: o.s, sy, y: h(o.x, o.z) + o.s * (.55 - (o.sink ?? .35)) + (o.lift || 0), v: (rr() * 3) | 0, rot: rr(0, 6.28) }); }
    for (const r of RK) z.dive.rocks.push([r.x, r.y, r.z, r.s * .98, 1.25 / r.sy]);
    // maps on a 1 m grid: how reefy the ground is (0 sand .. 1 rock and coral), closeness to boulders, height of the top surface
    const GN = 129, G0 = -64, gi = (x, zz) => clamp(Math.round(x - G0), 0, GN - 1) + clamp(Math.round(zz - G0), 0, GN - 1) * GN, mkG = new Float32Array(GN * GN), rnG = new Float32Array(GN * GN), topG = new Float32Array(GN * GN); let low = 0;
    for (let j = 0; j < GN; j++) { if (j % 16 === 15) yield; for (let i = 0; i < GN; i++) { const x = G0 + i, zz = G0 + j, y = h(x, zz); let rn = 0, top = y; for (const r of RK) { const d = Math.hypot(x - r.x, zz - r.z); rn = Math.max(rn, 1 - clamp((d - r.s * .85) / (1 + r.s * .45), 0, 1)); if (d < r.s * .95) top = Math.max(top, r.y + r.s * r.sy * .77 * Math.sqrt(1 - (d / (r.s * .95)) ** 2)); }
      const ny = 1 / Math.hypot(h(x - .5, zz) - h(x + .5, zz), 1, h(x, zz - .5) - h(x, zz + .5)), sl = clamp((1 - ny) * 4, 0, 1), k = i + j * GN; low = Math.min(low, y);
      mkG[k] = clamp((fbm(x * .085 + sx, zz * .085 + sx * .7) - (opt.sandLevel ?? .5)) * 5 + rn * 1.3 + sl * 1.2 + ((opt.reefy?.(x, zz, y) || 0) - (opt.sandy?.(x, zz, y) || 0)) * 3, 0, 1); rnG[k] = rn; topG[k] = top; } }
    const mask = (x, zz) => mkG[gi(x, zz)]; z.dive.top = (x, zz) => topG[gi(x, zz)]; z.sea.floor = low + 1;
    yield;
    // sea floor
    { const N = LITE ? 108 : 130, S = 150, geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-PI / 2), p = geo.attributes.position, col = new Float32Array(p.count * 3), rf = new Float32Array(p.count), a = C(opt.sand || '#cdbd97'), b = C(opt.rock || '#7d7466'), c = C('#5d6a4e'), q = C();
      for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), zz = p.getZ(i), k = gi(x, zz), m = mkG[k], e = smooth(.2, .6, m); q.copy(a).lerp(b, e).lerp(c, fbm(x * .13 + 5, zz * .13) * .5 * e).multiplyScalar((1 - .42 * rnG[k] ** 2) * (.9 + .2 * fbm(x * .31 + 9, zz * .31))); col.set([q.r, q.g, q.b], i * 3); rf[i] = m; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('reef', new THREE.BufferAttribute(rf, 1)); const m = new THREE.Mesh(geo, sea(std({ vertexColors: true, roughness: 1 }), 'none', { ground: GROW[opt.grow || (night ? 'night' : 'garden')] })); m.receiveShadow = true; g.add(m); }
    yield;
    const nrm = (x, zz) => V(h(x - .5, zz) - h(x + .5, zz), 1, h(x, zz - .5) - h(x, zz + .5)).normalize();
    const lod = (hi, lo, mat, list, o) => { if (!list.length) return; const l = new Lod(g, hi, lo, mat, list, o); z.dive.lods.push(l); return l; };
    const inst = (geo, mat, list, tints) => lod(geo, geo, mat, list.map((a, i) => [...a.slice(0, 7), tints ? C(tints[i % tints.length]) : null]), {});
    const rm = rockMat(opt.rockCol || '#8d8578', opt.grow || (night ? 'night' : 'garden')), RN = 'searock', tall = r => opt.fineRock && r.s > 1.5; for (let v = 0; v < 3; v++) lod(geoOf(RN + (v + 1) + 'b'), loOf(RN + (v + 1)), rm, RK.filter(r => r.v === v && tall(r)).map(r => [r.x, r.y, r.z, null, r.rot, r.s, r.sy]), { cast: !night, near: 9, thin: 60 }); /* the finer cut where divers come close to a high rock */ for (let v = 0; v < 3; v++) lod(geoOf(RN + (v + 1)), loOf(RN + (v + 1)), rm, RK.filter(r => r.v === v && !tall(r)).map(r => [r.x, r.y, r.z, null, r.rot, r.s, r.sy]), { cast: !night, near: 12, thin: 60 });
    const inRock = (x, y, zz, skip, pad = 0) => { for (const r of RK) { if (r === skip) continue; const dx = x - r.x, dy = (y - r.y) / (r.sy * .8), dz = zz - r.z, q = r.s * .95 + pad; if (dx * dx + dy * dy + dz * dz < q * q) return true; } return false; };
    const cum = []; let tot = 0; const byWay = (x, zz) => !opt.way || opt.way.some(q => Math.hypot(x - q[0], zz - q[1]) < q[2]); for (const r of RK) cum.push(tot += r.s * r.s * (byWay(r.x, r.z) ? 1 : .22)); const pickRock = () => { const u = rr() * tot; let i = 0; while (cum[i] < u) i++; return RK[i]; };
    // plant corals in colonies: on the tops, sides and overhangs of boulders, and on reef ground - never evenly, never on open sand
    for (const [name, n, s0, s1, tints, onRock = .4, minY = -99, maxY = 0, o] of opt.coral) {
      yield;
      const H = { ...(HAB[name] || {}), ...o }, L = [], size = () => { let s = s0 + (s1 - s0) * rr() ** 1.7; if (rr() < .07) s *= 1.35; return s; }, tint = () => tints ? C(tints[(rr() * tints.length) | 0]) : null, add = (x, y, zz, nr, s, c) => { L.push([x, y, zz, nr, H.fan ? cur + rr(-.35, .35) : rr(0, 6.28), s, 1, c ? c.clone().offsetHSL(rr(-.02, .02), 0, rr(-.06, .06)) : null]); const B = BLOCK[name]; if (B && B[0] * s > .42) z.dive.soft.push([x + nr.x * B[1] * s, y + nr.y * B[1] * s, zz + nr.z * B[1] * s, B[0] * s]); };
      let guard = 0; while (L.length < n && guard++ < n * 40) { let c = tint(); const hue = (x, zz) => tints && name === 'softcoral' ? C(tints[Math.min(tints.length - 1, fbm(x * .16 + sx, zz * .16) * 1.5 * tints.length - tints.length * .25 | 0)] || tints[0]) : c;
        if (rr() < onRock && RK.length) { const r = pickRock(); c = hue(r.x, r.z); const th0 = rr(0, 6.28), ph0 = H.zone === 'top' ? rr(0, .7) : H.zone === 'side' ? rr(.75, H.under ? 2.0 : 1.45) : rr(.1, 1.25), k = H.clump ? 1 + ((rr() * H.clump * .7) | 0) : 1;
          for (let j = 0; j < k && L.length < n; j++) { const th = th0 + (j ? rr(-.9, .9) / Math.max(1, r.s * .6) : 0), ph = clamp(ph0 + (j ? rr(-.3, .3) : 0), .02, 2.1), d = V(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)); if (!rockAt(r, d, rP, rN)) continue; if (H.zone !== 'side' && rN.y < .15) continue; const x = rP.x - rN.x * .02 * r.s, y = rP.y - rN.y * .02 * r.s, zz = rP.z - rN.z * .02 * r.s;
            if (y < minY || y > maxY || y < h(x, zz) + .05 || busy(x, zz) || inRock(x, y, zz, r, -.1)) continue; d.lerp(rN, .7).normalize(); add(x, y, zz, H.up ? UP : name === 'shelfcoral' ? V(rN.x, 0, rN.z).normalize() : H.fan ? d.lerp(UP, .55).normalize() : d.y < 0 ? d.lerp(UP, .1).normalize() : d.lerp(UP, .35).normalize(), size() * (j ? rr(.6, 1) : 1), c); } }
        else { const x0 = rr(-46, 46), z0 = rr(-46, 46), m0 = mask(x0, z0); c = hue(x0, z0); if (!byWay(x0, z0) && rr() < .6) continue; if (H.sand ? m0 > .15 : rr() > m0 * m0) continue; const k = H.clump ? 2 + ((rr() * H.clump) | 0) : 1, sp = H.spread || 1.6;
          for (let j = 0; j < k && L.length < n; j++) { const x = x0 + (j ? gs() * sp : 0), zz = z0 + (j ? gs() * sp : 0), y = h(x, zz), m = mask(x, zz); if (y < minY || y > maxY || busy(x, zz) || (H.sand ? m > .25 : m < .3) || (opt.clear && opt.clear(x, zz)) || inRock(x, y + .1, zz, null, .1)) continue; add(x, y - .04, zz, H.fan ? UP : nrm(x, zz).lerp(UP, .5).normalize(), size() * (j ? rr(.55, 1) : 1), c); } } }
      lod(geoOf(name), loOf(name), cm(name), L, { near: name === 'softcoral' ? 5 : 7, thin: LITE ? 29 : 62, castHi: !night && (name === 'tablecoral' || name === 'sponge') }); }
    yield;
    // rubble where reef meets sand
    { const L = [], n = opt.rubble ?? 520; let guard = 0; while (L.length < n && guard++ < n * 20) { const x = rr(-48, 48), zz = rr(-48, 48), m = mask(x, zz); if (m < .1 ? rr() > .06 : m > .6) continue; const s = rr(.04, .1) + rr() ** 3 * .16; L.push([x, h(x, zz) + s * .15, zz, null, rr(0, 6.28), s, rr(.6, 1.2), C(opt.sand || '#cdbd97').lerp(C(opt.rock || '#7d7466'), rr(0, .6)).offsetHSL(0, 0, rr(-.04, .1))]); }
      lod(rubG, rubG, rubM[id] = sea(std({ color: '#fff', roughness: 1 })), L, { thin: 55 }); }
    z.schools = opt.schools.map(a => new School(w, g, z, ...a));
    // gobies on the sand beside the rocks
    { const spots = []; let guard = 0; while (spots.length < (opt.gobies ?? 22) && guard++ < 3000) { const x = rr(-40, 40), zz = rr(-40, 40), k = gi(x, zz); if (mkG[k] < .22 && rnG[k] > .05 && rnG[k] < .7 && !busy(x, zz)) spots.push([x, h(x, zz) + .01, zz, rr(0, 6.28)]); } if (spots.length) z.schools.push(new School(w, g, z, 'goby', spots.length, V(0, h(0, 0), 0), 60, 9, 0, .1, { geo: gobyG, mat: gobyM, spots, A: .004 }));
      // garden eels: a whole field of them on open sand, all looking into the current; they sink away when a diver comes near
      const eels = []; guard = 0; const [ex, ez, er] = opt.eels || [0, 0, 0]; while (er && eels.length < 46 && guard++ < 2000) { const a = rr(0, 6.28), q = er * Math.sqrt(rr()), x = ex + Math.cos(a) * q, zz = ez + Math.sin(a) * q; if (mkG[gi(x, zz)] < .3 && !busy(x, zz)) eels.push([x, h(x, zz) - .02, zz, cur + PI + rr(-.3, .3)]); } if (eels.length) z.schools.push(new School(w, g, z, 'gardeneel', eels.length, V(ex, h(ex, ez), ez), er + 2, 3, 0, 1.5, { spots: eels, A: .012, wary: 2.2 })); }
    z.life = []; z.life.add = (name, s, fn, mv) => { const o = w.get(name).clone(); o.scale.setScalar(s); o.traverse(k => { if (k.isMesh) { const key = name + '-m' + (mv?.[1]?.K ?? ''); w.seaMats ||= {}; k.material = w.seaMats[key] ||= sea(k.material.clone(), ...(mv || ['none'])); k.castShadow = !night; if (!k.geometry.userData.wide) { k.geometry.computeBoundingSphere(); k.geometry.boundingSphere.radius *= 1.45; k.geometry.userData.wide = 1; } k.layers.set(1); } }); g.add(o); const L = { o, fn }, far = []; o.traverse(k => { if (k.isMesh && k.geometry.userData.far) far.push([k, k.geometry, k.geometry.userData.far]); }); if (far.length) L.far = far; if (mv?.[0] === 'shark') { let b; o.traverse(k => { b ||= k.isMesh && k.material.userData.bend; }); L.bend = b; L.curl = mv[1].curl ?? .12; L.most = mv[1].most ?? .02; } z.life.push(L); return o; };
    if (opt.stamps) w.stamps(z, opt.stamps);
    return { g, z, h, inst, nrm, mask, rr };
  }
  // Animals steer toward where they are going: heavy ones turn slowly and bank into the turn.
  const move = (l, p, dt, m = 1) => { const o = l.o; if (l.p) { const dx = p.x - l.p.x, dy = p.y - l.p.y, dz = p.z - l.p.z; if (dx * dx + dy * dy + dz * dz > 1e-8) { const q = wrap(Math.atan2(dx, dz) - o.rotation.y), pit = -Math.atan2(dy, Math.hypot(dx, dz)); o.rotation.order = 'YXZ'; o.rotation.y += q * Math.min(1, dt * 3 * m); if (l.bend) l.bend.value += (clamp(q * l.curl, -l.most, l.most) - l.bend.value) * Math.min(1, dt * .8); o.rotation.x += (pit - o.rotation.x) * Math.min(1, dt * 2 * m); o.rotation.z += (clamp(-q * (.9 + (1 - m) * 1.4), -.6, .6) - o.rotation.z) * Math.min(1, dt * 2.5 * m); } } else l.p = V(); l.p.copy(p); o.position.copy(p); };
  w.moveLife = move;
  const PINK = ['#c456e6', '#9a58f0', '#f070b4', '#ee5aa6', '#f59a6a', '#b672f2', '#e84fc0'], REEF = ['#e8c79a', '#d9a27a', '#b9c98a', '#c7a3c9', '#8fb7a6', '#e6b45c'];

  yield;
  // ---- 1. West of Eden: piles of granite boulders with a swim-through, hard coral gardens, sand channels ----
  { const h = (x, z) => -9.5 - clamp((x + 46) * .135, -2, 14) + (fbm(x * .07 + 3, z * .07) - .5) * 4.2 + (fbm(x * .3, z * .3) - .5) * .7, R = prng(11), rr = (a, b) => a + (b - a) * R(), rocks = [];
    const pile = (cx, cz, n, big) => { rocks.push({ x: cx, z: cz, s: big, sink: .28 }); for (let i = 1; i < n; i++) { const a = rr(0, 6.28), s = big * rr(.4, .78), d = (big + s) * rr(.62, .8); rocks.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, s, sink: rr(.2, .4) }); } };
    pile(-27, -26, 5, 5.2); pile(25, -3, 5, 5.8); pile(-31, 23, 4, 4.4); pile(10, 27, 5, 5); pile(31, -31, 4, 6); pile(-3, -34, 4, 4.6); pile(37, 23, 3, 5); for (let i = 0; i < 16; i++) rocks.push([rr(-44, 44), rr(-44, 44), rr(.8, 1.9)]);
    rocks.push({ x: -.8, z: -14, s: 3.4, sink: .1, sy: 1, fixed: 1 }, { x: 8.8, z: -14, s: 3.4, sink: .1, sy: 1, fixed: 1 }, { x: 4, z: -14.2, s: 4.3, sink: .1, sy: .8, lift: 2.9, fixed: 1 }, { x: 13.4, z: -17, s: 2.6, fixed: 1 }, { x: -5.6, z: -17.5, s: 2.4, fixed: 1 }); // the swim-through: two pillars and a capstone
    const cl = V(-11, 0, 3); cl.y = h(-11, 3) + .1; for (const [a, d, q] of [[-2.7, 9.6, 1.5], [-2.1, 10.2, 2.1], [-1.5, 9.8, 1.2], [-.8, 10.4, 1.9], [-.2, 9.7, 1.3], [2.6, 10, 1.6], [3.1, 9.7, 1.1]]) rocks.push({ x: -11 + Math.cos(a) * d, z: 3 + Math.sin(a) * d, s: q, sink: .3, fixed: 1 });
    const { g, z } = yield* site('eden', 5400, h, { keep: [[-11, 3, 8, 7.4]], sandy: (x, zz) => smooth(9.5, 7, Math.hypot(x + 11, zz - 3)), rocks, rockCol: '#9c9486', crust: [.74, .50, .56], sea: { top: '#7fdcec', hor: '#1c86a8', deep: '#0b3f5c', far: 46, sun: 1.25, glow: .13 },
      stamps: [[4, h(4, -9) + 2.2, -9.4], [-24, h(-24, -14) + 1.2, -14], [22, h(22, 14) + 1.4, 14]],
      coral: [['tablecoral', 90, .6, 2.0, REEF, .25, -17], ['staghorn', 230, .6, 1.5, ['#cfa77a', '#7f9fd6', '#d8c08a', '#b98fd0'], .1, -16], ['braincoral', 80, .5, 1.9, REEF, .2], ['sponge', 30, .7, 1.8, ['#c98a6a', '#b0808e', '#d0a468'], .2, -99, -13], ['seafan', 46, .8, 1.7, ['#e0572e', '#d98a2e', '#a83a5e'], .85], ['softcoral', 170, .45, 1.3, PINK, .8], ['featherstar', 50, .5, .9, ['#f0c62e', '#2e2a3a', '#d9542e'], .85], ['whip', 30, .7, 1.3, ['#e8d9b0', '#d9542e'], .1, -99, -15], ['clam', 14, .7, 1.2, null, 0], ['starfish', 18, .8, 1.3, ['#3a62c9', '#d9542e'], 0], ['cabbage', 60, .7, 1.7, REEF, .3], ['shelfcoral', 60, .5, 1.2, REEF, 1], ['leather', 44, .7, 1.7, REEF, .35], ['tubesponge', 36, .8, 1.5, ['#ffffff', '#f0c860', '#e8a0c0'], .4], ['urchin', 26, .8, 1.3, null, .3]],
      eels: [13, 14, 6], schools: [['bannerfish', 14, V(-9, -11.5, 8), 3.2, .8, .3, 1.1], ['butterflyfish', 12, V(-9, -12, 6), 8, 1, .5], ['surgeonfish', 26, V(3, -12.5, 4), 4.5, 1, .4], ['snapper', 110, V(6, -12.5, -4), 5, 1.6, .5], ['fusilier', 120, V(-10, -7, -8), 13, 1.8, 2.2], ['batfish', 12, V(-4, -8, 12), 5, 1.2, .35], ['parrotfish', 9, V(-10, -12, 4), 9, 1, .8], ['anthias', 150, V(4, h(4, -14) + 8.6, -14), 5, 1.3, 0, 1, { shy: 1 }], ['anthias', 9, V(8.8, h(8.8, -14) + 1.5, -14), 3.75, 0, 0, .8, { mode: 'shell' }]],
      zone: { spawn: [-14, -6.5, 16, PI], label: 'Day 6  West of Eden' } });
    const tp = V(), TF = [['fl', 1, 1], ['fr', -1, 1], ['bl', 1, .35], ['br', -1, .35]]; z.aims = { turtle: ['Hawksbill turtle', V(), 11], clown: ['Clownfish', V(cl.x, cl.y + .5, cl.z + 5400), 9] };
    // the turtle rows with its front flippers: a power stroke, then a long glide; now and then it rests
    z.life.add('turtle', 1.5, (l, t, dt) => { const u = (t / 3.1) % 1, rest = smooth(.82, .9, (t / 47) % 1), pw = u < .34 ? -Math.cos(u / .34 * PI) : u < .56 ? 1 - (u - .34) / .22 * 1.25 : -.25 - smooth(.8, 1, u) * .75, f = pw * (1 - rest * .85); l.a = (l.a ?? 1) + dt * .085 * (.5 + 1.25 * Math.exp(-(((u - .24) / .16) ** 2))) * (1 - rest * .9);
      tp.set(-2 + Math.cos(l.a) * 13, 0, 3 + Math.sin(l.a) * 9); l.y = (l.y ?? -10) + (Math.max(z.dive.top(tp.x, tp.z) + 2.6, -10.5) - (l.y ?? -10)) * Math.min(1, dt * .8); tp.y = l.y + Math.sin(t * .5) * .3; w.moveLife(l, tp, dt, .7);
      for (const [n, s, k] of TF) { const q = l.o.getObjectByName('turtle_' + n); if (q) { q.rotation.z = (k === 1 ? f * .62 : Math.sin(t * .9) * .12) * s; q.rotation.y = k === 1 ? -s * (pw + 1) * .16 : 0; } } z.aims.turtle[1].set(tp.x, tp.y + .1, tp.z + 5400); });
    { const lp = V(); z.life.add('leopardshark', 1.05, (l, t, dt) => { l.a = (l.a ?? 2.4) - dt * .07; lp.set(6 + Math.cos(l.a) * 17, 0, 9 + Math.sin(l.a) * 12); l.y = (l.y ?? -10) + (z.dive.top(lp.x, lp.z) + .55 - (l.y ?? -10)) * Math.min(1, dt * .9); lp.y = l.y; w.moveLife(l, lp, dt, .4); }, ['shark', { A: .16, L: 3, K: 2, curl: .5, most: .10 }]); }
    z.life.add('anemone', 1.9, l => l.o.position.copy(cl), ['tentacle', { A: .3 }]);
    { // the anemone's neighbours: one low reef of rocks that lean on each other, open to the front, and corals that really sit on them
      const P = prng(77), q = (a, b) => a + (b - a) * P(), at = (d, a) => [cl.x + Math.cos(a) * d, cl.z + Math.sin(a) * d], lod = (n, l, m) => l.length && z.dive.lods.push(new Lod(g, geoOf(n), loOf(n), m || cm(n), l, { near: 8, thin: 60 })), RK = {}, solid = [], ray = new THREE.Raycaster(), dn = V(0, -1, 0);
      for (const [n, d, a, s, k] of [['searock2', 1.35, 3.0, 1.0, .2], ['searock1', 1.75, 2.25, .95, .2], ['searock3', 1.75, 3.8, .9, .25], ['searock2', 1.55, 1.5, .75, .16], ['searock1', 1.5, 4.55, .7, .16], ['searock2', 2.5, 2.8, .8, .22], ['searock1', 2.35, 1.1, .45, .1], ['searock2', 2.3, 5.1, .42, .1]]) { const [x, zz] = at(d, a), r = q(0, 6.28), m = new THREE.Mesh(geoOf(n), new THREE.MeshBasicMaterial({ side: 2 })); m.position.set(x, h(x, zz) - k, zz); m.rotation.y = r; m.scale.setScalar(s); m.updateMatrixWorld(); solid.push(m); (RK[n] ||= []).push([x, h(x, zz) - k, zz, null, r, s, 1, null]); }
      for (const n in RK) lod(n, RK[n], rockMat('#9c9486', 'garden'));
      const G = {}, grow = [['softcoral', 7, .55, 1.0, ['#ff8a4a', '#e84fc0', '#ffb03c']], ['anemone', 5, .8, 1.3, ['#ffffff', '#ffe6d0']], ['cabbage', 4, .6, .95, ['#d9b06a', '#b98fd0']], ['staghorn', 5, .6, .95, ['#d8c08a', '#7f9fd6', '#b98fd0']], ['tubesponge', 3, .6, .9, ['#ffffff', '#f0c860']], ], used = [];
      for (const [n, k, s0, s1, cs] of grow) for (let i = 0, t = 0; i < k && t < 60; t++) { const a = q(1.0, 5.2), d = q(1.0, 2.7), [x, zz] = at(d, a), s = q(s0, s1); if (used.some(u => Math.hypot(u[0] - x, u[1] - zz) < .24 + s * .16)) continue; ray.set(V(x, h(x, zz) + 5, zz), dn); const hit = ray.intersectObjects(solid)[0], y = Math.max(h(x, zz), hit?.point.y ?? -99); if (y - h(x, zz) < .06 && P() < .7) continue; const nr = y > h(x, zz) + .05 && hit ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : V(0, 1, 0); if (nr.y < 0) nr.negate(); nr.lerp(V(0, 1, 0), .5).normalize(); used.push([x, zz]); i++; (G[n] ||= []).push([x, y - .03, zz, nr, q(0, 6.28), s, 1, C(cs[Math.floor(P() * cs.length)])]); }
      for (const n in G) lod(n, G[n]); }
    z.schools.push(new School(w, g, z, 'clownfish', 6, V(cl.x, cl.y + .2, cl.z), .36, .3, 0, 1.9, { A: .004, on: () => !z.guard?.on })); installGuard(w, z, cl, h); }

  yield;
  // ---- 2. Numchai Bay after dark: a small sheltered bay, boulders in an arc, a sand patch in the middle ----
  { const h = (x, z) => -10.5 + (fbm(x * .06, z * .06 + 9) - .5) * 5 + (fbm(x * .28, z * .28) - .5) * .7, R = prng(23), rr = (a, b) => a + (b - a) * R(), rocks = []; for (let i = 0; i < 20; i++) { const a = rr(-.4, 3.6), d = rr(11, 24); rocks.push([2 + Math.cos(a) * d, -1 - Math.sin(a) * d * .8, i < 6 ? rr(2.4, 3.8) : rr(.9, 2.2)]); } for (let i = 0; i < 12; i++) rocks.push([rr(-34, 34), rr(-34, 34), rr(.8, 1.8)]);
    const op = V(5, 0, -7), { g, z } = yield* site('numchai', 5800, h, { night: 1, bound: 42, keep: [[5.35, -6.25, 4.4], [0, 8, 3]], rocks: [...rocks, { x: 5, z: -7, s: 1.7, sy: 1, fixed: 1 }], sandy: (x, zz) => smooth(9, 4, Math.hypot(x - 1, zz - 5)) * .8, sea: { top: '#1a4a68', hor: '#0a2436', deep: '#030d16', far: 26, sun: 0, glow: .045, night: 1 },
      stamps: [[-12, h(-12, -10) + 1.1, -10], [14, h(14, 8) + 1.1, 8]], rubble: 360,
      coral: [['tablecoral', 40, .6, 1.6, REEF, .25], ['staghorn', 110, .6, 1.4, REEF, .1], ['braincoral', 50, .5, 1.7, REEF, .2], ['softcoral', 150, .5, 1.4, PINK, .75], ['featherstar', 70, .6, 1.1, ['#f0c62e', '#d9542e', '#e8e0d0'], .85], ['seafan', 24, .8, 1.4, ['#e0572e', '#a83a5e'], .85], ['starfish', 18, .8, 1.3, ['#3a62c9', '#d9542e'], 0], ['cabbage', 24, .7, 1.5, REEF, .3], ['shelfcoral', 24, .5, 1.2, REEF, 1], ['tubesponge', 20, .8, 1.4, ['#ffffff', '#f0c860'], .4], ['urchin', 30, .8, 1.4, null, .3]],
      fineRock: 1, schools: [['snapper', 34, V(-6, -8.5, -2), 5, 1, .12], ['parrotfish', 5, V(8, -10, 6), 4, .3, .05]], zone: { spawn: [0, -6.2, 9, PI], label: 'Day 6  Numchai Bay' } });
    const rk = z.dive.rocks.find(r => r[0] === 5 && r[2] === -7), lp = V(), big = z.dive.rocks.reduce((a, b) => b[3] > a[3] ? b : a); op.set(5 + .35, rk[1] + rk[3] * .80, -7 + .75); z.aims = { octopus: ['Reef octopus', V(op.x, op.y + .2, op.z + 5800), 9] };
    z.life.add('octopus', 1.7, (l, t) => { l.o.position.copy(op); l.o.rotation.y = .3 + Math.sin(t * .3) * .2; const b = 1 + Math.sin(t * 1.6) * .03; l.o.scale.set(1.7 * b, 1.7 * (2 - b), 1.7 * b); });
    z.life.add('lionfish', 1.6, (l, t, dt) => { const a = t * .09 + Math.sin(t * .23) * .5; lp.set(-5 + Math.cos(a) * 3, 0, -4 + Math.sin(a) * 3); lp.y = z.dive.top(lp.x, lp.z) + 1.5 + Math.sin(t * .4) * .25; w.moveLife(l, lp, dt, .5); });
    z.life.add('moray', 1.3, (l, t) => { l.o.position.set(big[0] + big[3] * .78, big[1] + .2, big[2]); l.o.rotation.y = PI / 2 + Math.sin(t * .5) * .25; l.o.rotation.x = Math.sin(t * .8) * .05; }); }

  yield;
  // ---- 3. Koh Bon: one long ridge, stepped on the south side, a wall on the north, sinking into the blue ----
  { const crest = x => 2.2 * Math.sin(x * .07), h = (x, z) => { const d = z - crest(x), wd = d < 0 ? 6.2 : 11.5, k = clamp((50 - x) / 60, 0, 1) ** .8, y = 21 * Math.exp(-((d / wd) ** 2)) * k; return -31 + y + (Math.round(y / 3) * 3 - y) * .3 + (fbm(x * .09, z * .09) - .5) * 3.6 + (fbm(x * .33, z * .33) - .5) * .9; };
    const R = prng(37), rr = (a, b) => a + (b - a) * R(), rocks = []; for (let i = 0; i < 38; i++) { const x = rr(-46, 40); rocks.push([x, crest(x) + (R() + R() + R() - 1.5) * 6, rr(.9, 3.3)]); } for (let i = 0; i < 8; i++) rocks.push([rr(-44, 44), rr(16, 40) * (i % 2 ? 1 : -1), rr(1, 2.4)]); for (let i = 0; i < 18; i++) { const x = -42 + i * 4.6 + rr(-1, 1), q = crest(x) + (i % 2 ? rr(5, 8) : -rr(4, 6)); if (Math.hypot(x + 26, q - 8) > 7) rocks.push({ x, z: q, s: rr(3, 4.6), sink: rr(.62, .8), sy: rr(.95, 1.2) }); }
    const { g, z } = yield* site('bon', 6200, h, { grow: 'bon', rocks, rock: '#8b7f63', rockCol: '#948a70', crust: [.80, .62, .30], reefy: (x, zz, y) => smooth(-27, -19, y) * .7, sandy: (x, zz, y) => smooth(-27.5, -30, y), sea: { top: '#74d2ea', hor: '#1673a0', deep: '#062844', far: 54, sun: 1.1, glow: .11 },
      stamps: [[0, h(0, 0) + 1.2, 0], [20, h(20, -5) + 1.4, -5]],
      coral: [['softcoral', 420, .5, 1.5, ['#f0c62e', '#f2a93a', '#e8d27a', '#d9849a'], .4, -25], ['seafan', 60, .8, 1.8, ['#d98a2e', '#a83a5e', '#e0572e'], .7, -27], ['staghorn', 110, .6, 1.2, REEF, .15, -20], ['tablecoral', 40, .6, 1.5, REEF, .3, -18], ['whip', 70, .7, 1.5, ['#e8d9b0', '#d9542e'], .15, -30, -18], ['sponge', 30, .7, 1.6, ['#c98a6a', '#b0808e'], .2, -29, -17], ['featherstar', 50, .5, .9, ['#2e2a3a', '#f0c62e'], .85, -26], ['braincoral', 40, .5, 1.5, REEF, .2, -22], ['shelfcoral', 50, .5, 1.2, REEF, 1, -26], ['tubesponge', 40, .8, 1.6, ['#ffffff', '#f0c860', '#f08a50'], .5, -27], ['leather', 40, .7, 1.8, REEF, .4, -22], ['cabbage', 40, .7, 1.6, REEF, .35, -22]],
      schools: [['bannerfish', 24, V(-18, -9.5, 4), 4, 1.3, .3, 1.1], ['surgeonfish', 30, V(-24, -10, 4), 5, 1.2, .5], ['fusilier', 160, V(-4, -9, 0), 15, 2.6, 2.6], ['trevally', 26, V(12, -12, -4), 13, 2, 3.2], ['batfish', 10, V(-16, -8.5, -4), 5, 1, .3], ['snapper', 90, V(-20, -11, 3), 5, 1.4, .45], ['anthias', 120, V(-30, h(-30, crest(-30)) + 1.6, crest(-30)), 6, 1.1, 0, 1, { shy: 1 }]], zone: { spawn: [-26, -6.5, 8, PI * .75], label: 'Day 7  Koh Bon' } });
    z.aims = { manta: ['Manta ray', V(), 17] };
    // mantas glide a wide figure of eight over the ridge, slowing over the cleaning station at its top
    const fly = (k, r, hgt, sp, first) => { const p = V(); z.life.add('manta', first ? 1.15 : .95, (l, t, dt) => { l.a = (l.a ?? k) + dt * sp * (.55 + .45 * smooth(.15, .7, Math.abs(Math.sin(l.a ?? k)))); const a = l.a; p.set(4 + Math.sin(a) * r, 0, Math.sin(a * 2) * r * .42); l.y = (l.y ?? hgt) + (Math.max(hgt + Math.sin(a * 2 + k) * 1.6, z.dive.top(p.x, p.z) + 2.4) - (l.y ?? hgt)) * Math.min(1, dt * .7); p.y = l.y; w.moveLife(l, p, dt, .45); if (first) z.aims.manta[1].set(p.x, p.y, p.z + 6200); }, ['manta', { A: .17, K: k }]); }; { const cu = V(); z.life.add('cuttlefish', .8, (l, t, dt) => { const a = t * .05; cu.set(-20 + Math.cos(a) * 3, 0, 3 + Math.sin(a) * 2.2); cu.y = z.dive.top(cu.x, cu.z) + 1.1 + Math.sin(t * .7) * .1; l.o.position.copy(cu); l.o.rotation.y = -a + Math.sin(t * .4) * .3; }); } fly(2.6, 19, -8.2, .16, true); fly(5.2, 24, -11, .12); }

  yield;
  // ---- 4. Richelieu Rock: a horseshoe pinnacle wrapped in purple and pink soft coral ----
  { const ring = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), open = clamp((Math.abs(a) - .55) * 2.2, 0, 1); return 17 * Math.exp(-(((r - 17) / 5.6) ** 2)) * open; }, h = (x, z) => -26 + Math.max(ring(x, z), 21 * Math.exp(-((Math.hypot(x + 17, z + 2) / 7.4) ** 2))) + (fbm(x * .1, z * .1) - .5) * 4.2 + (fbm(x * .36, z * .36) - .5) * 1.1;
    const R = prng(53), rr = (a, b) => a + (b - a) * R(), rocks = []; for (let i = 0; i < 50; i++) { const a = rr(.7, 5.6), r = rr(12.5, 21.5); rocks.push([Math.cos(a) * r, Math.sin(a) * r, rr(1, 3.3)]); } rocks.push([6, 2, 2.2], [2, -6, 1.6]); for (let i = 0; i < 26; i++) { const a = .75 + i / 25 * 4.8 + rr(-.08, .08), r = i % 2 ? rr(19.5, 22.5) : rr(11.5, 13.8), x = Math.cos(a) * r, q = Math.sin(a) * r; if (Math.hypot(x + 9.5, q - 9.2) > 7.5 && Math.hypot(x - 14, q - 8) > 8) rocks.push({ x, z: q, s: rr(3.4, 5), sink: rr(.62, .8), sy: rr(.95, 1.2) }); }
    const { g, z } = yield* site('rich', 6600, h, { grow: 'soft', way: [[10, 8, 9], [2, 10, 9], [-6, 10, 9], [-14, 6, 10], [-15, -4, 10]], keep: [[-9.5, 9.2, 3.2, 2.7]], rocks, bound: 50, sand: '#bfb08c', rock: '#6e6276', rockCol: '#857a8c', crust: [.78, .30, .70], reefy: (x, zz, y) => smooth(-23, -15, y), sandy: (x, zz, y) => smooth(-23, -25.5, y), sea: { top: '#79d3e4', hor: '#1a7c97', deep: '#0a3448', far: 48, sun: 1.25, glow: .20, back: [-.72, .52, -.46] },
      stamps: [[-17, h(-17, -2) + 1.6, -2], [9, h(9, 14) + 1.5, 14], [0, h(0, 0) + 1.2, 0]],
      coral: [['softcoral', 800, .8, 2.7, ['#f070b4', '#e84fc0', '#c456e6', '#ff8a4a', '#ffb03c', '#9a58f0', '#ee5aa6', '#ff6a5a'], .62, -22.5, -4.4, { clump: 13, spread: 1.7 }], ['seafan', 80, 1.2, 2.8, ['#e8452e', '#f08a2e', '#d93a6e', '#a05aee'], .8, -24], ['anemone', 40, .9, 1.5, null, .5, -20], ['featherstar', 70, .5, .9, ['#f0c62e', '#2e2a3a', '#e8e0d0'], .85, -22], ['whip', 40, .7, 1.4, ['#d9542e', '#e8d9b0'], .1, -27, -17], ['staghorn', 40, .6, 1, REEF, .2, -22], ['sponge', 24, .7, 1.6, ['#8a5a6e', '#a765e0'], .2, -27, -15], ['starfish', 14, .8, 1.3, ['#3a62c9'], 0, -27], ['shelfcoral', 40, .5, 1.2, REEF, 1, -25], ['tubesponge', 40, .8, 1.5, ['#ffffff', '#f0c860'], .5, -25], ['urchin', 24, .8, 1.3, null, .4, -22]],
      schools: [['anthias', 90, V(-6, -13, 12), 5, 2.6, 0, 1.15, { shy: 1 }], ['anthias', 80, V(4, -14, 15), 5, 2.4, 0, 1.15, { shy: 1 }], ['anthias', 80, V(-14, -11, -8), 5, 3, 0, 1.15, { shy: 1 }], ['bannerfish', 20, V(-12, -11, 10), 4, 1.2, .3, 1.1], ['butterflyfish', 12, V(-13, -12, 6), 8, 1.5, .5], ['anthias', 130, V(-15, -9, 2), 8, 4.2, 0, 1.1, { shy: .8 }], ['snapper', 110, V(2, -14, 6), 7, 2.4, .5], ['barracuda', 44, V(-2, -7.5, -2), 16, 1.6, 2.6], ['trevally', 24, V(8, -12, -10), 14, 2.4, 3.4], ['coralgrouper', 14, V(-13, -13, 4), 9, 2.5, .3], ['fusilier', 110, V(-8, -8, -10), 14, 2, 2.4]], zone: { spawn: [14, -7, 8, -2.2], label: 'Day 8  Richelieu Rock' } });
    const sh = V(-9.5, 0, 9.2); sh.y = h(sh.x, sh.z); z.aims = { garden: ['Purple soft corals', V(-15, h(-15, -4) - .5, 6600 - 4), 16], seahorse: ['Tiger tail seahorse', V(sh.x, sh.y + 1.05, sh.z + 6600), 8], whale: ['Whale shark', V(), 24] };
    z.life.add('seafan', 1.15, l => { l.o.position.copy(sh); l.o.rotation.y = .7; }, ['sway', { A: .02 }]); z.life[z.life.length - 1].o.traverse(o => { if (o.isMesh) { o.material = cm('seafan', '#c94b6a'); } }); z.life.add('seahorse', 2.6, (l, t) => { l.o.position.set(sh.x + .22, sh.y + .72 + Math.sin(t * .8) * .02, sh.z + .26); l.o.rotation.y = .9 + Math.sin(t * .5) * .3; });
    // the whale shark arrives from the blue in a slow, heavy arc, young trevally riding its bow wave
    const wp = V(), pc = V(0, -50, 0); z.whale = 0; const ws = z.life.add('whaleshark', 1.1, (l, t, dt) => { z.whale = Math.min(1, z.whale + (z.whaleOn ? dt * .06 : 0)); const a = t * .085, r = 58 - 33 * z.whale; wp.set(Math.cos(a) * r, -8.4 + Math.sin(a * 2.3) * 1.2, Math.sin(a) * r); l.o.visible = z.whale > .02; w.moveLife(l, wp, dt, .3); pc.set(wp.x + Math.sin(l.o.rotation.y) * 5.2, wp.y - 1.2, wp.z + Math.cos(l.o.rotation.y) * 5.2); z.aims.whale[1].set(wp.x, wp.y, wp.z + 6600); }, ['shark', { A: .55, L: 8 }]);
    z.schools.push(new School(w, g, z, 'trevally', 7, pc, 1.3, .5, 0, .34, { mode: 'hover', lead: ws, on: () => z.whale > .02 })); }

  yield;
  // ---- the water itself: open-water backdrop, the surface from below, sun shafts, drifting particles, torch beam ----
  const fxU = { ...seaUni(), uPx: seaU.px, uCur: seaU.cur, uTP: seaU.tp, uTD: seaU.td, uTI: seaU.ti }, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', fx = w.seaFx = new THREE.Group(); fx.visible = false; w.scene.add(fx);
  const sm = o => new THREE.ShaderMaterial({ uniforms: fxU, ...o }), fxAdd = (m, order) => { m.frustumCulled = false; m.renderOrder = order; fx.add(m); return m; }, glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // looking any way into open water: brighter overhead, darker below, a soft glow toward the sun
  fxAdd(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), sm({ side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
    fragmentShader: SEA_UNI + 'varying vec3 vD;' + SEA_FN + 'void main(){vec3 d=normalize(vD);vec3 c=seaCol(d);float s=max(dot(d,uSD),0.);c+=uTop*pow(s,24.)*.30*uSun*exp(cameraPosition.y*.06);gl_FragColor=vec4(c,1.);' + END })), -10);
  // the surface from below: straight up the sky shows through a bright round window, beyond it the surface mirrors the deep
  const surf = fxAdd(new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(PI / 2), sm({ side: THREE.DoubleSide, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: SEA_UNI + 'varying vec3 p;' + SEA_FN + `
float wv(vec2 q){float s=0.;for(int i=0;i<4;i++){float a=float(i)*1.9;s+=sin(dot(q,vec2(cos(a),sin(a)))*(1.1+float(i)*.7)+uT*(1.1+float(i)*.35));}return s*.25;}
void main(){vec3 v=p-cameraPosition;float d=length(v);v/=d;float a=wv(p.xz*.55),b=wv(p.xz*1.7+a),day=1.-uNight;float ct=v.y+(a*.6+b*.4)*.085,win=smoothstep(.60,.72,ct),gl=pow(clamp(.5+.5*(a+b*.6),0.,1.),5.);
vec3 rd=normalize(vec3(v.x,v.y*1.9,v.z));float s=max(dot(rd,uSD),0.),sun=pow(s,60.)*2.5+pow(s,8.)*.45;
vec3 sky=mix(uTop*1.3,vec3(1.),.15*day)+vec3(.9,1.,1.)*gl*mix(.08,.55,day)+vec3(1.,.96,.84)*sun*(.5+gl)*mix(.3,1.,day);vec3 refl=seaCol(vec3(v.x,-v.y,v.z))*(1.+gl*.35);
vec3 k=mix(refl,sky,win)+uTop*smoothstep(.06,0.,abs(ct-.66))*.22*day;gl_FragColor=vec4(mix(k,seaCol(v),seaFog(d)),1.);` + END })), -5);
  // sun shafts: ribbons of light that turn to face the diver, wander with the waves and fade with depth
  const NR = LITE ? 14 : 26, rg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0)), ra = new Float32Array(NR * 4); for (let i = 0; i < NR; i++) ra.set([Math.random() * 64, Math.random() * 64, Math.random(), .5 + Math.random() * 1.2], i * 4); rg.setAttribute('aO', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = NR;
  const rays = fxAdd(new THREE.Mesh(rg, sm({ ...glow, vertexShader: 'attribute vec4 aO;uniform vec3 uSD;varying vec2 vU;varying float vK,vD,vE;void main(){vec3 c=cameraPosition;float B=64.;vec2 xz=mod(aO.xy-c.xz+B*.5,B)-B*.5+c.xz;vE=1.-smoothstep(B*.3,B*.48,length(xz-c.xz));vec3 L=normalize(vec3(-uSD.x*.45,-1.,-uSD.z*.45));float len=mix(13.,30.,fract(aO.z*7.3));vec3 a=vec3(xz.x,-.05,xz.y)+L*len*position.y;vec3 sd=normalize(cross(L,a-c));vec3 q=a+sd*position.x*aO.w*3.2*(1.+position.y*1.5);vU=vec2(position.x+.5,position.y);vK=aO.z;vD=length(q-c);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
    fragmentShader: SEA_UNI + 'varying vec2 vU;varying float vK,vD,vE;' + SEA_FN + 'void main(){float ac=1.-abs(vU.x*2.-1.);ac=ac*ac*ac*(ac*(ac*6.-15.)+10.);float st=.72+.28*sin(vU.x*7.+vK*40.+uT*.22);float al=smoothstep(0.,.05,vU.y)*pow(clamp(1.-vU.y,0.,1.),1.5);float fl=.5+.5*sin(uT*(.45+fract(vK*3.1)*.5)+vK*50.);float a=ac*st*al*fl*vE*smoothstep(.8,4.,vD)*(1.-seaFog(vD))*uSun*' + (LITE ? '.05' : '.08') + ';gl_FragColor=vec4(mix(uTop,vec3(1.),.35)*a,1.);' + END })), 3);
  // marine snow: specks that drift with the current and light up in the torch beam
  const NS = 1100, sg = new THREE.BufferGeometry(), sa = new Float32Array(NS * 4).map(() => Math.random()); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); sg.setAttribute('aP', new THREE.BufferAttribute(sa, 4));
  const snow = fxAdd(new THREE.Points(sg, sm({ ...glow, vertexShader: 'attribute vec4 aP;uniform float uT,uPx,uNight,uTI;uniform vec2 uCur;uniform vec3 uTP,uTD;varying float vA;void main(){vec3 c=cameraPosition;float B=16.;vec3 q=aP.xyz*B+vec3(uCur.x,-.01,uCur.y)*uT+.12*sin(uT*.6+aP.w*40.+aP.yzx*19.);vec3 p=mod(q-c+B*.5,B)-B*.5+c;float d=length(p-c);vec4 m=viewMatrix*vec4(p,1.);float sz=mix(.010,.040,fract(aP.w*13.7));sz*=sz>.034?1.6:1.;gl_PointSize=max(1.,uPx*sz/max(.25,-m.z));vec3 tv=p-uTP;float td=length(tv);float lamp=uTI*smoothstep(.80,.94,dot(tv/td,uTD))/(1.+td*td*.05);vA=smoothstep(.3,1.3,d)*(1.-smoothstep(B*.3,B*.5,d))*step(p.y,-.15)*mix(.24*exp(p.y*.03)+lamp*.3,.012+lamp*1.2,uNight);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform vec3 uTop;varying float vA;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(uTop,vec3(1.,.97,.9),.6)*smoothstep(.5,.05,r)*vA,1.);' + END })), 4);
  // the torch beam as a faint cone in the water
  w.beam = fxAdd(new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -.5, 0).rotateX(-PI / 2), sm({ ...glow, vertexShader: 'varying vec3 vN,vV;varying float vZ;void main(){vZ=position.z;vec4 wp=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-wp.xyz);gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader: 'uniform float uTI;varying vec3 vN,vV;varying float vZ;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(e,1.6)*pow(clamp(1.-vZ,0.,1.),1.8)*smoothstep(0.,.04,vZ)*uTI*.085;gl_FragColor=vec4(vec3(1.,.95,.82)*a,1.);' + END })), 5); w.beam.scale.set(3.3, 3.3, 9); w.beam.visible = false;

  yield;
  // ---- diver kit, torch, bubbles ----
  w.kitBear = b => { if (b.scuba) return; const A = b.pre === 'A', body = b.p.body; b.scuba = w.get('scuba').clone(); b.scuba.position.set(0, 0, 0); body.add(b.scuba); const hs = A ? 1 : 1.2; b.reg = w.get('regulator').clone(); b.reg.position.set(0, .085 * hs, .455 * hs); b.p.head.add(b.reg); b.fins = ['L', 'R'].map((k, i) => { const f = w.get('fin').clone(); f.position.set((i ? -1 : 1) * .01, -.36, .02); f.scale.setScalar(1.25); finLook(f, b.pre); b.p['leg' + k].add(f); return f; });
    b.lamp = w.get('torch').clone(); b.lamp.position.set(-.07, -.58, .03); b.lamp.rotation.x = PI / 2; b.lamp.scale.setScalar(1.5); b.lamp.visible = false; b.p.armR.add(b.lamp);
    for (const o of [b.scuba, b.reg, b.lamp, ...b.fins]) o.traverse(k => { if (k.isMesh) { if (LITE && k.material.name !== 'gearnavy' && k.geometry.index?.count > 500) k.geometry = k.geometry.userData.few ||= thin(k.geometry, .011); /* small on a phone: seams and hose rounds in fewer steps */ k.layers.set(1); k.castShadow = o === b.scuba && k.material.name === 'gearnavy'; } }); };
  w.torch = w.spot; w.fill = w.lights[5]; // borrowed lamps, see world.js
  // bubbles: small ones wobble up slowly, big ones rise fast and flatten into caps; all of them swell as the pressure drops
  const NB = 240, bP = new Float32Array(NB * 6); let bi = 0;
  w.bub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.03, 1), sm({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN,vV;void main(){vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(instanceMatrix)*normal);vV=normalize(cameraPosition-wp.xyz);gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader: 'uniform vec3 uTop;uniform float uNight,uTI;varying vec3 vN,vV;void main(){vec3 n=normalize(vN);float f=clamp(1.-abs(dot(n,normalize(vV))),0.,1.);float rim=pow(f,2.2);vec3 c=mix(uTop*1.2,vec3(1.),rim)*mix(1.,.22+uTI*.5,uNight);gl_FragColor=vec4(c,.10+.8*rim+max(0.,n.y)*.14);' + END }), NB); w.bub.frustumCulled = false; w.bub.visible = false; w.bub.layers.set(1); w.bub.count = 0; w.scene.add(w.bub);
  w.blow = (p, n = 7, big = 0) => { for (let i = 0; i < n; i++) { bi = (bi + 1) % NB; const o = bi * 6, u = Math.random(); bP[o] = p.x + (Math.random() - .5) * .1; bP[o + 1] = p.y + Math.random() * .08; bP[o + 2] = p.z + (Math.random() - .5) * .1; bP[o + 3] = big ? 1.3 + u * 1.1 : .22 + u * u * 1.0; bP[o + 4] = Math.max(.5, -p.y); bP[o + 5] = Math.random() * 6.28; } };
  const cd = V(), cl2 = V();
  w.seaTick = (dt, t, who, z) => {
    const cam = w.cam, D = z.dive, lowQ = paintU.hi.value < .5, vis = z.sea.far, th = Math.tan(cam.fov * PI / 360), cosH = Math.cos(Math.min(1.5, Math.atan(th * Math.hypot(1, cam.aspect)) + .12)); seaU.t.value = t; cam.getWorldDirection(cd); cl2.copy(cam.position); cl2.z -= z.off[1]; seaU.px.value = w.renderer.domElement.height / (2 * th);
    for (let i = 0; i < D.lods.length; i++) D.lods[i].update(cl2.x, cl2.y, cl2.z, cd.x, cd.y, cd.z, vis * (LITE ? .74 : .92), cosH, lowQ ? .5 : LITE ? .62 : 1);
    for (let i = 0; i < z.schools.length; i++) z.schools[i].update(dt, t, who, D.h, cl2, cd, vis, cosH, D.curYaw); for (let i = 0; i < z.life.length; i++) { const l = z.life[i]; l.fn(l, t, dt); if (l.far) { const p = l.o.position, d = Math.hypot(p.x - cl2.x, p.y - cl2.y, p.z - cl2.z) > (LITE ? 9 : 16) * Math.max(1, l.o.scale.x * .8) + (l.bend ? 6 : 0); if (d !== l.is) { l.is = d; for (const f of l.far) f[0].geometry = d ? f[2] : f[1]; } } }
    surf.position.set(cam.position.x, 0, cam.position.z); rays.visible = !z.sea.night; snow.geometry.setDrawRange(0, lowQ ? 500 : NS); if (z.sea.back) seaU.sd.value.set(...z.sea.back); else seaU.sd.value.set(w.dir.x, Math.max(.6, w.dir.y), w.dir.z).normalize();
    const A = w.bub.instanceMatrix.array; let nb = 0; for (let i = 0; i < NB; i++) { const o = i * 6, s0 = bP[o + 3]; if (!s0) continue; let y = bP[o + 1]; if (y > -.12) { bP[o + 3] = 0; continue; } const s = s0 * Math.cbrt((10 + bP[o + 4]) / (10 - y)), ph = bP[o + 5], wb = (.04 + .09 * s) * dt * 3; y = bP[o + 1] = y + dt * (.38 + .5 * Math.sqrt(s)); bP[o] += Math.cos(t * (6.5 - s * 1.4) + ph) * wb; bP[o + 2] += Math.sin(t * (5.7 - s * 1.2) + ph * 1.7) * wb;
      const q = 1 + .16 * Math.sin(t * 12 + ph), m = nb++ * 16; A.fill(0, m, m + 16); A[m] = s * q; A[m + 5] = s / (1 + .35 * s) * (2 - q); A[m + 10] = s / q; A[m + 12] = bP[o]; A[m + 13] = y; A[m + 14] = bP[o + 2]; A[m + 15] = 1; }
    w.bub.count = nb; w.bub.instanceMatrix.needsUpdate = true; w.sparks.update(dt);
  };
  w.reef = { site, sea, fbm, School, Lod, cm, geoOf, loOf };
  installDive(w);
}
