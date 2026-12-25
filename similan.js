// Similan island no. 8 (day L06): the bay with its white beach, the granite rocks, the way up to Sail Rock, and the ride there in the tender.
// SHORE and PATH are read by build_similan.py too (one line each, plain JSON): the ground a bear walks on is worked out from them here,
// and the rocks and slopes are sculpted round them there. After a change: python3 build_similan.py && python3 pack.py similan
import * as THREE from 'three';
import { KINDS } from './paint.js';
import { AIR, AIRDEF } from './look.js';
import { LITE } from './gpu.js';
import { floraMat, natU, Dolphins } from './nature.js';
import { ragaShip } from './raga.js';
export const SHORE = [[-150,-170],[-132,-90],[-118,-45],[-108,-12],[-98,10],[-84,20],[-68,19],[-56,15],[-42,16],[-30,12],[-18,7],[-8,1],[4,-2.5],[22,-5],[42,-5],[60,-1.5],[74,4],[90,9],[110,14],[136,21],[166,35],[198,52],[226,56],[248,34],[256,-60],[244,-170]];
export const PATH = [[-3,0.98,-8.5,2.4],[-10,1.5,-11.5,2.0],[-15.5,2.4,-18,1.7],[-15.5,3.8,-28,1.7],[-10.5,5.2,-37,1.7],[-15,6.6,-46,1.7],[-26,8.6,-49.5,1.7],[-37,11.2,-45,1.7],[-42,13.0,-35.5,1.7],[-46,14.6,-26,1.9],[-54,16.4,-18,2.2],[-56.5,17.8,-9.5,2.6],[-49,18.6,-5,3.0],[-40.5,18.8,-4.5,3.2],[-34.4,18.4,-2.8,2.6]];

const PI = Math.PI, TAU = PI * 2, V3 = THREE.Vector3, C = h => new THREE.Color(h), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mixn = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ZS = 7800; // the group's place, for both zones: the ride and the island are one piece of sea
Object.assign(KINDS, { si_wood: ['wood', { scale: 1.2 }], si_boat: ['skin', { bump: .004 }], si_plain: ['skin', { bump: .006 }], si_rope: ['cloth', { scale: 2 }] });

// ---- the ground: the same sums as in build_similan.py ----
const dense = (p, k) => { const n = p[0].length, q = [p[0].map((v, i) => 2 * v - p[1][i]), ...p, p[p.length - 1].map((v, i) => 2 * v - p[p.length - 2][i])], o = []; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = q.slice(i, i + 4); for (let j = 0; j < k; j++) { const f = j / k; o.push(Array.from({ length: n }, (_, e) => .5 * (2 * b[e] + (c[e] - a[e]) * f + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * f * f + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * f ** 3))); } } o.push(p[p.length - 1]); return o; };
const SH = dense(SHORE, 6), PA = dense(PATH, 10), LEN = [0]; for (let i = 1; i < PA.length; i++) LEN.push(LEN[i - 1] + Math.hypot(PA[i][0] - PA[i - 1][0], PA[i][2] - PA[i - 1][2]));
const near = { d: 0, x: 0, z: 0, y: 0, w: 0, s: 0 };
function onPath(x, z) { // nearest point of the way: distance, place, height, half width, metres from its start
  let b = 1e9, bi = 0, bt = 0; for (let i = 0; i < PA.length - 1; i++) { const p = PA[i], q = PA[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], t = clamp(((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz), 0, 1), d = (x - p[0] - dx * t) ** 2 + (z - p[2] - dz * t) ** 2; if (d < b) { b = d; bi = i; bt = t; } }
  const p = PA[bi], q = PA[bi + 1]; near.d = Math.sqrt(b); near.x = mixn(p[0], q[0], bt); near.y = mixn(p[1], q[1], bt); near.z = mixn(p[2], q[2], bt); near.w = mixn(p[3], q[3], bt); near.s = mixn(LEN[bi], LEN[bi + 1], bt); return near;
}
const edge = { x: 0, z: 0 }; // the nearest point of the waterline
export function inland(x, z) { let b = 1e9, s = 1; for (let i = 0; i < SH.length - 1; i++) { const p = SH[i], q = SH[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - p[0] - dx * t, ez = z - p[1] - dz * t, d = ex * ex + ez * ez; if (d < b) { b = d; s = dx * ez - dz * ex < 0 ? 1 : -1; edge.x = x - ex; edge.z = z - ez; } } return s * Math.sqrt(b); }
const DX = [-260, -120, -60, -30, -16, -9, 0], DY = [-30, -16, -7.5, -3, -1.3, -.62, 0], bed = d => { if (d > 0) return 1.5 * (1 - Math.exp(-d / 7)); let i = 1; while (i < DX.length - 1 && d > DX[i]) i++; return mixn(DY[i - 1], DY[i], clamp((d - DX[i - 1]) / (DX[i] - DX[i - 1]), 0, 1)); };
export function ground(x, z) { const p = onPath(x, z), k = 1 - smooth(p.w * .95, p.w + 2.4, p.d); if (k >= 1) return p.y; const b = bed(inland(x, z)); return b * (1 - k) + p.y * k; }
const BEACH = { x0: -7, x1: 58, in: 10.2, out: -9.4 }, STONE = [[-6.2, 2.6, 4.7]]; // the part of the beach to walk on; the boulder at its end
const inBeach = (x, z, d) => x > BEACH.x0 && x < BEACH.x1 && d < BEACH.in && d > BEACH.out;
// keeps a bear on the beach or on the way: it slides along the edge
function hold(l, r) {
  const p = onPath(l.x, l.z), px = p.x, pz = p.z, pd = p.d, room = p.w - r * .6; if (pd <= room) return; const d = inland(l.x, l.z);
  if (inBeach(l.x, l.z, d)) { for (const [x, z, R] of STONE) { const ex = l.x - x, ez = l.z - z, q = Math.hypot(ex, ez); if (q < R + r) { l.x = x + ex / q * (R + r); l.z = z + ez / q * (R + r); } } return; }
  const t = clamp(d, BEACH.out, BEACH.in), k = t / (Math.abs(d) < .01 ? .01 : d), bx = clamp(edge.x + (l.x - edge.x) * k, BEACH.x0, BEACH.x1), bz = edge.z + (l.z - edge.z) * k;
  if (pd - room < Math.hypot(bx - l.x, bz - l.z) || pd - room < .5) { l.x = px + (l.x - px) / pd * room; l.z = pz + (l.z - pz) / pd * room; } else { l.x = bx; l.z = bz; }
}

// ---- how high everything solid reaches, half a metre apart: the camera stays above it ----
const GX = -108, GZ = -66, GS = .5, GW = 450, GH = 260; let top = null;
function raster(list) { // [geometry, x, y, z]
  const H = new Float32Array(GW * GH).fill(-9); for (const [g, ox, oy, oz] of list) { const p = g.attributes.position, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], ax = (p.getX(a) + ox - GX) / GS, az = (p.getZ(a) + oz - GZ) / GS, bx = (p.getX(b) + ox - GX) / GS, bz = (p.getZ(b) + oz - GZ) / GS, cx = (p.getX(c) + ox - GX) / GS, cz = (p.getZ(c) + oz - GZ) / GS, D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-7) continue; const ay = p.getY(a) + oy, by = p.getY(b) + oy, cy = p.getY(c) + oy;
      for (let j = Math.max(0, Math.ceil(Math.min(az, bz, cz))), j1 = Math.min(GH - 1, Math.floor(Math.max(az, bz, cz))); j <= j1; j++) for (let k = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), k1 = Math.min(GW - 1, Math.floor(Math.max(ax, bx, cx))); k <= k1; k++) { const u = ((bz - cz) * (k - cx) + (cx - bx) * (j - cz)) / D, v = ((cz - az) * (k - cx) + (ax - cx) * (j - cz)) / D; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const y = u * ay + v * by + (1 - u - v) * cy, q = j * GW + k; if (y > H[q]) H[q] = y; } } }
  return H;
}
const topAt = (x, z) => { const i = Math.floor((x - GX) / GS), j = Math.floor((z - GZ) / GS); if (!top || i < 0 || j < 0 || i >= GW - 1 || j >= GH - 1) return -9; const q = j * GW + i; return Math.max(top[q], top[q + 1], top[q + GW], top[q + GW + 1]); };
export function camOk(x, y, z) {
  const p = onPath(x, z), d = p.d, w = p.w, py = p.y, s = p.s; if (d < w + .45 && y > py + .3 && y < py + 3.3) return true; const t = topAt(x, z); if (y < Math.max(t, 0) + .4) return false;
  if (inland(x, z) < 11.2) return true; return s > 104 && y > t + .4 && Math.hypot(x + 46, z + 3) < 19 && z > -17;
}

// ---- granite, sand and earth: one material. Everything is drawn in the place's own coordinates, so no two stones look the same ----
const U = { t: natU.t }, NOISE = 'float gh(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
const WAVE = 'float lap(vec2 p,float t){return .055*sin(t*.62+p.x*.09+2.2*sin(p.x*.031+p.y*.05))+.02*sin(t*1.1+p.x*.31);}'; // how far the sea runs up the sand
let granite = null, canopy = null;
function graniteMat() {
  if (granite) return granite; const m = granite = new THREE.MeshStandardMaterial({ name: 'granite', vertexColors: true, roughness: .9 }); m.userData.own = true; m.addEventListener('dispose', () => { granite = null; });
  m.onBeforeCompile = s => { s.uniforms.uNt = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;varying vec3 vNg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=(modelMatrix*vec4(position,1.)).xyz-vec3(0.,0.,' + ZS.toFixed(1) + ');vNg=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;varying vec3 vNg;uniform float uNt;float wet_;vec3 gb_;' + NOISE + WAVE)
      .replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb;
      {vec3 p=vOb,N=normalize(vNg);float dc=length(vViewPosition),nr=1.-smoothstep(7.,26.,dc),mid=1.-smoothstep(40.,120.,dc),rk=smoothstep(.35,.62,vColor.a+(gn(p*2.3)-.5)*.35);wet_=0.;gb_=vec3(0.);vec3 c=diffuseColor.rgb;
      float big=gn(p*.21),m1=gn(p*.83+7.),g1=gn(p*13.),g2=mix(.5,gn(p*41.),nr);
      if(rk>.01){ // stone
        vec2 h=vec2(p.x*.83+p.z*.56,p.z*.83-p.x*.56);float steep=1.-abs(N.y),wob=(gn(vec3(h*.9,p.y*.35))-.5)*1.5;
        float run=gn(vec3(h*1.15+wob,p.y*.07+3.)),fine=gn(vec3(h*3.7+wob*1.6,p.y*.16+9.));
        vec3 warm=mix(vec3(1.06,1.,.93),vec3(1.0,.95,.92),smoothstep(.35,.75,big)),r=c*warm*(.80+.36*m1);
        float under=smoothstep(.10,-.45,N.y),film=smoothstep(.30,.62,run*.55+big*.45+.22*(fine-.5)+.18*N.y-.30*under+.04);r=mix(r,vec3(dot(r,vec3(.333)))*vec3(.375,.37,.395),film*.86); // the black film of algae on the rain side, pale stone below
        r=mix(r,r*vec3(.52,.50,.50),smoothstep(.58,.74,fine)*smoothstep(.10,.5,steep)*.62);r=mix(r,min(r*1.55+.03,vec3(.9)),smoothstep(.60,.82,1.-run)*smoothstep(.1,.45,steep)*.45*(1.-.5*film)); // streaks, dark and washed
        r=mix(r,r*vec3(1.25,.82,.58),smoothstep(.58,.80,gn(p*.55+19.))*.42); // rust
        float li=gn(p*2.3+31.)*.55+gn(p*8.3+5.)*.30+.15*g1;r=mix(r,mix(vec3(.46,.48,.42),vec3(.50,.43,.26),smoothstep(.55,.70,gn(p*.6+2.)))*(.7+.5*g1),smoothstep(.60,.78,li)*mid*.24); // lichen
        float cr=abs(gn(vec3(h.x*.16+p.y*.10,p.y*.34-h.x*.07,h.y*.10+3.))-.5);r*=1.-.55*smoothstep(.009,.001,cr)*mid*smoothstep(.40,.60,m1); // a few long joints
        r*=mix(1.,.80+.40*g1,mid)*mix(1.,.72+.56*g2,nr);float gl=step(.80,g2)*nr;r+=gl*.05;
        r=mix(r,vec3(.17,.25,.09)*(.5+m1),smoothstep(.72,.92,N.y)*smoothstep(.55,.75,gn(p*1.3+11.))*smoothstep(3.,7.,p.y)*.30);
        float ft=p.y+.35*gn(vec3(h*.8,1.))-.18;r*=1.-.52*smoothstep(1.0,.35,ft);r=mix(r,vec3(.30,.33,.17)*(.4+.6*g1),smoothstep(.25,-.15,ft)*.65);wet_=smoothstep(.45,.1,ft)*.6;
        gb_=(vec3(gn(p*9.+.07),0.,gn(p.zyx*9.))-.5)*.34*nr+(vec3(m1,big,gn(p.zyx*.83))-.5)*.30;c=mix(c,r,rk);}
      if(rk<.99){ // coral sand, further in earth with old leaves
        float sand=smoothstep(.40,.62,vColor.b+.10),q=gn(vec3(p.x*1.1,0.,p.z*1.1)),f=gn(vec3(p.x*5.,1.,p.z*5.));vec3 r=c;
        r=mix(r*(.72+.5*q+.35*(f-.5)+.35*nr*(g2-.5)),r*(.95+.07*q+.05*(f-.5)+.09*nr*(g2-.5)),sand);
        r=mix(r,mix(vec3(.17,.095,.045),vec3(.25,.18,.075),smoothstep(.3,.7,gn(p*2.1)))*(.45+g1),(1.-sand)*smoothstep(.54,.74,gn(p*vec3(13.,3.,13.)+3.)*.7+.3*g2)*.55*mid);
        float lv=lap(p.xz,uNt),w1=smoothstep(.26,.03,p.y+.05*q-max(lv,-.01)-.03);r=mix(r,r*vec3(.80,.755,.68),w1*sand);wet_=max(wet_,w1*sand);
        float bx=gn(vec3(p.x*.9,4.,p.z*.9));gb_=mix(gb_,vec3(q-.5+(f-.5)*.5,0.,bx-.5)*.30*mid,1.-rk);c=mix(r,c,rk);}
      if(p.y<.02){ // under water: light runs over the bottom
        vec2 k=p.xz*1.25;float t=uNt*.9;
        k+=.6*vec2(sin(k.y*1.1+t*.8),cos(k.x-t*.7));float ca=smoothstep(.62,.97,(1.-abs(2.*gn(vec3(k*.8,t*.45))-1.))*.62+(1.-abs(2.*gn(vec3(k*1.5+7.,t*.55))-1.))*.38);float w=smoothstep(.02,-.25,p.y);c*=mix(vec3(1.),mix(vec3(.62,.86,.90),vec3(1.10,1.16,1.10),ca),w);c*=exp(vec3(1.5,.20,.15)*min(0.,p.y));}
      diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.28,wet_);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(gb_,0.)).xyz);'); }; m.customProgramCacheKey = () => 'granite'; return m;
}
function canopyMat() { // the roof of the jungle seen from outside: crowns are modelled, leaves and the holes between them are drawn
  if (canopy) return canopy; const m = canopy = new THREE.MeshStandardMaterial({ name: 'canopy', vertexColors: true, roughness: .92 }); m.userData.own = true; m.addEventListener('dispose', () => { canopy = null; });
  m.onBeforeCompile = s => { s.uniforms.uNt = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=(modelMatrix*vec4(position,1.)).xyz-vec3(0.,0.,' + ZS.toFixed(1) + ');');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;uniform float uNt;vec3 lb_;' + NOISE).replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb;
      {vec3 p=vOb;p.x+=.05*sin(uNt*.9+p.z*.3);float dc=length(vViewPosition),a=gn(p*.95),b=gn(p*2.3+5.),nr=1.-smoothstep(18.,60.,dc),e=mix(.5,gn(p*6.1+9.),nr),far=1.-smoothstep(120.,300.,dc);float k=a*.42+b*.36+e*.22;
      vec3 c=diffuseColor.rgb;c*=mix(.95,.34+1.32*smoothstep(.22,.80,k),.45+.55*far);c=mix(c,c*vec3(1.25,1.12,.62),smoothstep(.60,.80,b)*.4);c=mix(c,vec3(.018,.040,.022),smoothstep(.40,.26,k)*.75*far);diffuseColor.rgb=c;lb_=(vec3(b,e,a)-.5)*vec3(1.1,.5,1.1)*far;}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(lb_,0.)).xyz);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 L_=directionalLights[0].direction;reflectedLight.directDiffuse+=directionalLights[0].color*pow(max(0.,-dot(normalize(vViewPosition),L_)),4.)*diffuseColor.rgb*vec3(1.1,1.2,.5)*.22;}
      #endif`); }; m.customProgramCacheKey = () => 'canopy'; return m;
}
export function kitSimilan(w, root) { // models of this place: rock and jungle have materials of their own, leaves share the leaves' material
  w.prepKit({ traverse: f => root.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n === 'granite') o.material = graniteMat(); else if (n === 'canopy') o.material = canopyMat(); else if (n === 'flora') o.material = floraMat(); else f(o); }) }, {});
  const all = [...root.children], by = new Map(all.map(o => [o.name, o])); for (const o of all) { const lo = by.get(o.name + '_lo'); if (lo) o.traverse(k => { if (k.isMesh) lo.traverse(q => { if (q.isMesh) k.geometry.userData.far = q.geometry; }); }); w.kit.add(o); }
}

// ---- the sea: one sheet. How deep it is comes from a small picture of the distance to the shore; from clear to turquoise to blue ----
const BX = -130, BZ = -30, BW = 290, BD = 200;
function depthMap() { const n = 232, m = 160, D = new Uint8Array(n * m * 4); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const d = inland(BX + (i + .5) / n * BW, BZ + (j + .5) / m * BD), k = (j * n + i) * 4; D[k] = Math.round(clamp((d + 24) / 32, 0, 1) * 255); D[k + 1] = Math.round(clamp((d + 256) / 256, 0, 1) * 255); D[k + 3] = 255; } const t = new THREE.DataTexture(D, n, m); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function sea(w, g) {
  const u = w.skyU, m = new THREE.ShaderMaterial({ name: 'similan sea', transparent: true, depthWrite: false, fog: false, uniforms: { uAir: { value: AIR }, wn: { value: w.waterN }, dm: { value: depthMap() }, t: U.t, top: u.top, hor: u.hor, sun: { value: w.sun.color }, sd: u.sunD },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `#include <common>
uniform vec4 uAir[10];uniform sampler2D wn,dm;uniform float t;uniform vec3 top,hor,sun,sd;varying vec3 w;${NOISE.replace(/gh/g, 'sh').replace(/gn/g, 'sn')}${WAVE}
float deep(float d){return d>-9.?-d*.0689:d>-16.?.62+(-9.-d)*.0971:d>-30.?1.3+(-16.-d)*.1214:d>-60.?3.+(-30.-d)*.15:d>-120.?7.5+(-60.-d)*.1417:16.+(-120.-d)*.1;}
void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 q=vec2(w.x,w.z-${ZS.toFixed(1)}),v=(q-vec2(${BX}.,${BZ}.))/vec2(${BW}.,${BD}.);vec4 a0=texture2D(dm,clamp(v,.002,.998));vec2 o=max(abs(v-.5)-.498,0.);float s=a0.r<.02?a0.g*256.-256.:a0.r*32.-24.;s-=(o.x*${BW}.+o.y*${BD}.);
 float lv=lap(q,t),D=deep(s)+lv;if(D<0.)discard;
 float k=1./(1.+l*.03),k2=1./(1.+l*.006);vec2 a1=texture2D(wn,q*vec2(.15,.21)+vec2(t*.022,t*.016)).xy-.5,a2=texture2D(wn,q.yx*vec2(.023,.039)+vec2(-t*.009,t*.011)).xy-.5,a3=texture2D(wn,q.yx*vec2(.71,.93)+vec2(t*.05,-t*.037)).xy-.5,a=(a1*k*.8+a2*k2*.7+a3*1./(1.+l*.09)*.75)*smoothstep(-.1,1.2,D);
 vec3 n=normalize(vec3(a.x*.50,1.,a.y*.70)),r=reflect(d,n);r.y=abs(r.y);float f=.02+.86*pow(1.-max(dot(-d,n),0.),4.2);vec3 sky=mix(hor,top,pow(smoothstep(-.02,.72,r.y),.62));
 float rf=sn(vec3(q*.075,1.))*.62+sn(vec3(q*.21,5.))*.38,reef=smoothstep(.50,.62,rf)*smoothstep(1.2,2.8,D)*(1.-smoothstep(9.,15.,D)); // coral on the bottom
 vec3 body=mix(vec3(.10,.66,.63),vec3(.016,.40,.46),smoothstep(.4,4.4,D));body=mix(body,vec3(.006,.145,.27),smoothstep(5.,16.,D));body=mix(body,body*vec3(.35,.50,.58),reef*.72);body*=1.+.42*a.y+.25*a.x;
 float see=max(dot(-d,vec3(0.,1.,0.)),.16),al=1.-exp(-D*(.42+.26/see));f*=mix(.45,1.,smoothstep(.2,2.5,D));
 vec2 cq=q+.5*vec2(sin(q.y*1.3+t*.8),cos(q.x*1.2-t*.7));float ca=(1.-abs(2.*sn(vec3(cq*.95,t*.45))-1.))*.62+(1.-abs(2.*sn(vec3(cq*1.75+7.,t*.55))-1.))*.38;ca=smoothstep(.70,.98,ca)*.75*(1.-smoothstep(1.2,5.,D))*k2;body+=ca*vec3(.22,.34,.30); // the net of light
 vec3 c=mix(body,sky,clamp(f,0.,.9));float al2=mix(al,1.,clamp(f*1.1,0.,1.));al2=max(al2,ca*.28*smoothstep(.05,.5,D));
 vec3 e=normalize(vec3(r.x,r.y*.6,r.z)),z_=normalize(vec3(sd.x,sd.y*.6,sd.z));float g=max(dot(e,z_),0.);c+=sun*(pow(g,260.)*7.+pow(g,30.)*.35);
 float n1=sn(vec3(q*1.7,t*.35)),n2=sn(vec3(q*5.3,t*.5)),fo=smoothstep(.095,.012,D+(n1-.5)*.07)*(.60+.6*n2); // the seam of foam on the sand
 float ph=fract(s*.16-t*.085+sn(vec3(q*.06,3.))*1.7),br=smoothstep(.0,.06,ph)*smoothstep(.30,.08,ph)*smoothstep(-11.,-6.5,s)*smoothstep(-.4,-1.6,s)*smoothstep(.42,.66,n1*.6+n2*.4+.10);fo=clamp(fo+br*.62,0.,.95);
 c=mix(c,vec3(.93,.97,.97),fo);al2=max(al2,fo);c=mix(c,mix(uAir[1].rgb,uAir[0].rgb,.6),(1.-exp2(-l*.0030))*uAir[3].w*.62);
 gl_FragColor=vec4(c,clamp(al2,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-PI / 2), m); o.position.set(0, 0, 60); o.name = 'similan sea'; o.renderOrder = 1; o.userData.live = true; o.layers.set(1); g.add(o); return o;
}

// ---- drops: thrown by the bow, by a splash; they fly on their own after that ----
class Spray {
  constructor(g, n = LITE ? 240 : 420) { this.n = n; this.i = 0; const G = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.v = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.p.setUsage(THREE.DynamicDrawUsage); this.v.setUsage(THREE.DynamicDrawUsage); G.setAttribute('position', this.p); G.setAttribute('aV', this.v); const s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { s[i * 2] = -99; s[i * 2 + 1] = (i * .618) % 1; } this.s = new THREE.BufferAttribute(s, 2); this.s.setUsage(THREE.DynamicDrawUsage); G.setAttribute('aS', this.s); this.u = { t: { value: 0 }, h: { value: 800 } };
    this.o = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec4 aV;attribute vec2 aS;uniform float t,h;varying float a;void main(){float k=t-aS.x;vec3 p=position+aV.xyz*k*(1.-.18*k);p.y-=4.9*k*k;a=step(0.,k)*smoothstep(aV.w,aV.w*.35,k)*step(-.12,p.y);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=a>0.?clamp(h*(.035+.075*aS.y+.10*k)/max(.6,-q.z),1.,30.):0.;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.98,1.,smoothstep(.5,.10,d)*a*.62);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.o.frustumCulled = false; this.o.userData.live = true; this.o.renderOrder = 4; this.o.name = 'spray'; g.add(this.o); this.dirty = false; }
  add(x, y, z, vx, vy, vz, life = 1) { const i = this.i = (this.i + 1) % this.n; this.p.setXYZ(i, x, y, z); this.v.setXYZW(i, vx, vy, vz, life); this.s.array[i * 2] = this.u.t.value; this.dirty = true; }
  burst(x, z, n = 60, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.random(); this.add(x + Math.cos(a) * .3, .05, z + Math.sin(a) * .3, Math.cos(a) * (.6 + 1.7 * r) * k, (2.2 + 3.2 * Math.random()) * k, Math.sin(a) * (.6 + 1.7 * r) * k, 1.1 + .3 * Math.random()); } }
  tick(dt, h) { this.u.t.value += dt; this.u.h.value = h; if (this.dirty) { this.p.needsUpdate = this.v.needsUpdate = this.s.needsUpdate = true; this.dirty = false; } }
}
// a few copies moved by hand every frame: flying fish, crabs, bats
function flock(w, g, name, n, tail = '') { let src; w.get(name).traverse(k => { src ||= k.isMesh && k; }); let mat = src.material; if (tail) { mat = new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness: .8, side: THREE.DoubleSide }); mat.userData.own = true; mat.onBeforeCompile = s => { s.uniforms.uNt = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat id_=float(gl_InstanceID);' + tail); }; mat.customProgramCacheKey = () => 'flock ' + name; }
  const m = new THREE.InstancedMesh(src.geometry, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.userData.live = true; m.name = name; m.layers.set(1); m.receiveShadow = false; g.add(m); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new V3(), S = new V3(); return { m, set(i, x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.setScalar(s))); m.instanceMatrix.needsUpdate = true; } };
}
let tapped = 0; if (typeof document !== 'undefined') { document.getElementById('pr')?.addEventListener('click', () => { tapped = performance.now(); }); addEventListener('keydown', e => { if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) tapped = performance.now(); }); }

const RAGA = { x: 112, z: 74, yaw: -.62 }; // where she lies at anchor, bow to the open sea
const ship = (w, g, far) => ragaShip(w, g, RAGA.x, 0, RAGA.z, RAGA.yaw - PI / 2, { lights: false, far, open: !far }); // her own bow points to +x

// loose rocks along the shores to the right and at the end of the beach, dark ones on the bottom: five stones, turned and stretched, poured into two meshes
function shoreRocks(w, g, solid, roof) {
  let sd = 77; const R = (a = 0, b = 1) => { sd = sd * 16807 % 2147483647; return a + (b - a) * sd / 2147483647; }, geo = n => { let q; w.get(n).traverse(k => { if (k.isMesh) q = k.geometry; }); return q; }, L = [], S = SH.filter(p => p[0] > 62 && p[1] > 0);
  for (let i = 0; i < 120; i++) { const a = S[Math.floor(R(0, S.length - 1))], r = R(.8, 2.6) * (R() < .25 ? 1.3 : 1); L.push([a[0] + R(-6, 3), R(-.4, .5) * r * .6 + R(0, .6), a[1] + R(-7, 4), r, a[0] < 84]); } for (let i = 0; i < 16; i++) L.push([R(62, 76), R(.1, 1), R(-10, 3), R(.9, 2.5), true]);
  for (const [x, q, r] of [[73, -1, 4.2], [80, 4, 3.8], [67, -9, 3], [88, 7, 4.4]]) L.push([x, r * .25, q, r, true]); for (const [x, q, r] of [[8, 34, 1.6], [-2, 42, 2.1], [70, 30, 1.8], [30, 58, 2.4], [-12, 30, 1.9], [16, 47, 1.2]]) L.push([x, -r * .95, q, r, false]);
  for (const [x, q, r] of [[8, -32, 3.6], [12.5, -34, 2.4], [31, -38, 4.1], [36.5, -36.5, 2.6], [52, -44, 4.8], [57, -41, 3], [71, -31, 4], [22, -58, 4.6], [84, -26, 3.4], [47, -28, 2.8], [98, -24, 4.4]]) { let y = 99; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) y = Math.min(y, roof[Math.floor((q + j * r * .4 - GZ) / GS) * GW + Math.floor((x + i * r * .4 - GX) / GS)] ?? -9); if (y > 3) L.push([x, y + r * .42, q, r, false]); } // stones in the jungle on the hill, sunk into the crowns round them
  const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new V3(), Z = new V3(); for (const close of [true, false]) { const p = [], n = [], c = [], I = []; for (const [x, y, q, r, k] of L) { if (k !== close) continue; const G = geo('si_rock' + Math.floor(R(0, 5)) + (close ? '' : '_lo')), a = G.attributes, o = p.length / 3, tone = R(.82, 1.1); M.compose(P.set(x, y, q), Q.setFromEuler(E.set(R(-.2, .2), R(0, TAU), R(-.25, .25))), Z.set(r * R(.95, 1.25), r * R(.75, 1.05), r)); N3.getNormalMatrix(M); for (let i = 0; i < a.position.count; i++) { P.fromBufferAttribute(a.position, i).applyMatrix4(M); p.push(P.x, P.y, P.z); const f = clamp((P.y - y) / r * .5 + .55, 0, 1), t = tone * (.42 + .62 * f); c.push(.451 * t, .386 * t, .309 * t, 1); P.fromBufferAttribute(a.normal, i).applyMatrix3(N3).normalize(); n.push(P.x, P.y, P.z); } for (const i of G.index.array) I.push(i + o); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); G.setIndex(I); const o = new THREE.Mesh(G, graniteMat()); o.name = 'shore rocks'; o.receiveShadow = true; o.layers.set(1); g.add(o); if (close) solid.push([G, 0, 0, 0]); }
}

// people who rest beside the way: just outside the strip where the bears walk, so nobody gets caught on them
const VERGE = [[22, 1, 'traveller', 'back'], [44, 1, 'summer', 'phone'], [82, -1, 'guest', 'photo'], [96, -1, 'backpacker', 'hips']].map(([i, e, job, act], k) => { const p = PA[i], q = PA[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), o = e * (p[3] + .42); return [p[0] - dz / l * o, p[2] + dx / l * o, Math.atan2(-dx, -dz) + e * .5, { job, act, seed: 40 + k }]; });

export function* buildSimilan(w) {
  const g = new THREE.Group(); g.position.z = ZS; g.visible = false; g.userData.cell = 96; w.scene.add(g); const h = new THREE.Group(); h.position.z = ZS; h.visible = false; w.scene.add(h); yield;
  let sd = 5; const R = (a = 0, b = 1) => { sd = sd * 16807 % 2147483647; return a + (b - a) * sd / 2147483647; }; yield;
  // ---- the island ----
  const solid = [], fix = (n, x = 0, y = 0, z = 0, cast = true, wall = true) => { let m; w.get(n).traverse(k => { m ||= k.isMesh && k; }); const o = new THREE.Mesh(m.geometry, m.material); o.name = n; o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; o.layers.set(1); g.add(o); if (wall) solid.push([m.geometry, x, y, z]); return o; }; yield;
  const SAIL = [-48.4, 19.35, 2.3]; for (const n of ['si_massif0', 'si_massif1', 'si_slope0', 'si_slope1']) fix(n, 0, 0, 0, n !== 'si_massif1'); fix('si_cape', 0, 0, 0, false); fix('si_beach', 0, 0, 0, false); for (const n of ['si_hill0', 'si_hill1', 'si_hill2']) fix(n, 0, 0, 0, false, false); fix('si_sail', ...SAIL); yield;
  const roofs = ['si_hill0', 'si_hill1', 'si_hill2'].map(n => { let q; w.get(n).traverse(k => { if (k.isMesh) q = k.geometry; }); return [q, 0, 0, 0]; }), roof = raster(roofs); shoreRocks(w, g, solid, roof); top = raster(solid); yield; sea(w, g); yield;
  const away = new THREE.Group(); away.position.z = ZS; away.visible = false; w.scene.add(away); w.zone('simi6far', { group: away, off: [0, ZS] }); ship(w, away, true); yield; // what only the island sees: her light model, the tender at rest
  for (const [x, z, r] of [[17, 25, -2.0], [1, 35, -2.4]]) w.put('si_speed', g, x, 0, z, r, 1, false).traverse(k => { k.castShadow = false; }); yield;
  // ---- plants: a wall of leaves behind the sand and along the way ----
  const L = { si_tree: [], si_treeb: [], si_bush: [], si_under: [], si_screw: [], si_creep: [], si_litter: [] }, busy = VERGE.map(v => [v[0], v[1], .75]), room = (x, z, r) => { for (const [a, b, c] of busy) if (Math.hypot(a - x, b - z) < r + c) return false; return true; }; yield;
  const plant = (n, x, z, s, gap, sink = .12, y = null) => { if (gap && !room(x, z, gap)) return false; const t = y ?? topAt(x, z); if (t < .5) return false; { const ex = x + 37, ez = z + 3.5, D = Math.hypot(ex, ez), a = Math.atan2(ex, ez), tall = { si_tree: 5.6, si_treeb: 9, si_bush: 1.4, si_screw: 3.2 }[n] || .4; if (a > .2 && a < 2.05 && D < 60 && t + tall * s > 20.3 - 19.3 * D / 50) return false; } if (gap) busy.push([x, z, gap]); L[n].push([x, t - sink * s, z, R(0, TAU), s]); return true; }; yield;
  for (let i = 0; i < SH.length; i++) for (let k = 0; k < 9; k++) { // behind the beach
    const p = SH[i], q = SH[Math.min(i + 1, SH.length - 1)], f = R(), ex = mixn(p[0], q[0], f), ez = mixn(p[1], q[1], f); if (ex < -4 || ex > 84) continue; const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, d = R(11.6, 19), x = ex + dz / l * d, z = ez - dx / l * d, a = onPath(x, z); if (a.d < a.w + 1.7) continue;
    if (k < 2) plant('si_tree', x, z, R(.85, 1.25), 2.1); else if (k === 2) plant('si_screw', ex + dz / l * R(10.9, 12.5), ez - dx / l * R(10.9, 12.5), R(.9, 1.4), 1); else if (k < 7) { const e = R(11, 15.5); plant('si_bush', ex + dz / l * e, ez - dx / l * e, R(.75, 1.35), .75); } else { const e = R(10.6, 12.2); plant('si_creep', ex + dz / l * e, ez - dx / l * e, R(.8, 1.5), .5); } }
  yield;
  for (let i = 3; i < PA.length - 1; i++) { // along the way
    const p = PA[i], q = PA[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, s = LEN[i]; if (s > 112) break; const open = smooth(92, 112, s);
    for (const e of [-1, 1]) { const at = (o, f) => { const X = mixn(p[0], q[0], f) - dz / l * e * o, Z = mixn(p[2], q[2], f) + dx / l * e * o; return [X, Z]; }, ok = (x, z, r) => { const a = onPath(x, z); return a.d > a.w + r; };
      for (let k = 0; k < 2; k++) { const o = p[3] + R(1.0, 3.2), [x, z] = at(o, R()); if (ok(x, z, .85) && R() > open * .7) plant('si_bush', x, z, R(.55, 1.05), .55); } { const [x, z] = at(p[3] + R(.45, 1.5), R()); if (ok(x, z, .35)) plant('si_under', x, z, R(.55, .95), .3); } { const [x, z] = at(p[3] + R(-.1, 1.1), R()); if (ok(x, z, -.3)) plant('si_creep', x, z, R(.4, .8), .3, .05); }
      if (i % 2 === 0) { const [x, z] = at(p[3] + R(2.3, 5.5), R()); if (ok(x, z, 2.1) && R() > open) plant(i % 4 ? 'si_treeb' : 'si_tree', x, z, R(.85, 1.2), 1.5, .2); } if (i % 5 === 0) { const [x, z] = at(p[3] + R(1.2, 2.4), R()); if (ok(x, z, 1.0)) plant('si_screw', x, z, R(.8, 1.2), .8); } }
    if (i % 2 && s < 88) { const x = p[0] + R(-1.2, 1.2), z = p[2] + R(-1.2, 1.2), a = onPath(x, z); if (a.d < a.w - .3) L.si_litter.push([x, a.y + .02, z, R(0, TAU), R(.8, 1.3)]); } }
  yield;
  for (let i = 0; i < 1500; i++) { // the slope between the rocks and the way, and green in the clefts
    const x = R(-68, -8), z = R(-60, 6), a = onPath(x, z), t = topAt(x, z); if (a.d < a.w + 1.2 || t < 1.2 || Math.hypot(x + 46, z + 2) < 13) continue; const sl = Math.abs(topAt(x + .8, z) - topAt(x - .8, z)) + Math.abs(topAt(x, z + .8) - topAt(x, z - .8)); if (sl > 2.6) continue; if (i % 4 === 0 && sl < 1.7 && z < -6) plant(i % 8 ? 'si_treeb' : 'si_tree', x, z, R(.8, 1.25), 1.9, .3); else if (i % 4 < 3) plant('si_bush', x, z, R(.7, 1.4), .85, .2); else plant('si_creep', x, z, R(.9, 1.6), .7); } yield;
  for (const [x, z, s] of [[-37.5, 6.4, 1], [-31, -1, .9], [-52, 9.2, .8], [-41, 9.6, .7], [-29.5, 3.4, .8], [-55, 3.6, .8], [-24.8, -1.4, 1]]) plant('si_creep', x, z, s, 0, .16);
  yield;
  { const at = (x, z) => { const i = Math.floor((x - GX) / GS), j = Math.floor((z - GZ) / GS); return i < 0 || j < 0 || i >= GW || j >= GH ? -9 : roof[j * GW + i]; }, own = []; // single trees taller than the rest, their pale stems showing
    for (let i = 0; i < 900 && own.length < 120; i++) { const x = R(-30, 112), q = R(-62, 4), y = at(x, q), d = inland(x, q); if (y < 5 || d < 17 || onPath(x, q).d < 13) continue; if (own.some(o => Math.hypot(o[0] - x, o[1] - q) < 6.2)) continue; own.push([x, q]); L[i % 3 ? 'si_treeb' : 'si_tree'].push([x, y - (i % 3 ? 5.2 : 2.6), q, R(0, TAU), R(1.05, 1.7)]); } } yield;
  w.scatter('si_tree', g, L.si_tree, false); w.scatter('si_treeb', g, L.si_treeb, false); w.scatter('si_bush', g, L.si_bush, true, false); w.scatter('si_under', g, L.si_under, true, false); w.scatter('si_screw', g, L.si_screw, true, false); w.scatter('si_creep', g, L.si_creep, true, false); w.scatter('si_litter', g, L.si_litter, true, false); yield;
  // ---- steps, ropes, the board ----
  for (const n of ['si_steps', 'si_ropes']) w.put(n, g, 0, 0, 0); const SIGN = [-1.2, -13.6]; w.put('si_sign', g, SIGN[0], ground(SIGN[0], SIGN[1] + 1.2), SIGN[1], .35); { const c = Math.cos(.35), s = Math.sin(.35), y = ground(SIGN[0], SIGN[1] + 1.2); w.sign(g, 'Similan Islands', SIGN[0] + s * .085, y + 1.42, SIGN[1] + c * .085, .40, { bg: null, fg: '#fff3d8', r: .35, glow: .12, font: '700' }); w.sign(g, 'Sail Rock viewpoint', SIGN[0] + s * .085, y + .74, SIGN[1] + c * .085, .22, { bg: null, fg: '#ffe9b8', r: .35, glow: .12, font: '600' }); } yield;

  // ================= the island zone =================
  const END = PA[PA.length - 1], TOP = LEN[LEN.length - 1], goal = new V3(), BAY = new V3(74, 3, ZS + 20), P = (x, z, r, look) => w.person(g, x, z, r, look, ground(x, z)); yield;
  const z = w.zone('simi6', { group: g, with: ['simi6far'], off: [0, ZS], spawn: [41, bed(inland(41, 2.6)), 2.6, PI + 1.40], rects: [[-110, 110, -70, 80]], floor: 0, ground, hold, free: (x, q) => inBeach(x, q, inland(x, q)) && inland(x, q) > 1 && Math.hypot(x + 6.2, q - 2.6) > 5.4, camOk, pit: .10, label: 'Similan Island 8', way: PA, rock: (x, y, q) => { const p = onPath(x, q); return !(p.d < p.w + .3 && y > p.y + .1 && y < p.y + 3.3) && y < topAt(x, q) - .15; }, water: 1, rate: .3, capT: 1000, spots: { ranger6: [1.8, ground(1.8, -10.4), -10.4] }, aims: { bay6: ['Similan bay', goal, 0] }, lights: [] }); z.jeep = true; yield;
  { const y = ground(-8, -2.4); w.stamps(z, [[-1.4, ground(-1.4, -2.9), -2.9], [-42.0, ground(-42, -35.5), -35.5], [-55.4, ground(-55.4, -9.5), -9.5]]); } yield;
  const block = (x, q, r = .28) => z.cols.push([x - r, x + r, q - r, q + r, 99]); yield;
  const ranger = P(.6, -12.0, .5, { job: 'ranger', seed: 4 }); z.npc = { ranger6: ranger }; block(.6, -12.0); yield;
  { const V = [[12.5, -4.4, 2.2, { job: 'photographer', act: 'photo', seed: 11 }], [14.6, -7.6, -.5, { job: 'summer', act: 'pose', seed: 12 }], [27, -8.6, .6, { job: 'summer', act: 'selfie', seed: 14 }], [28.2, -9.2, .3, { job: 'traveller', act: 'laugh', seed: 15 }], [38, -11.4, .4, { job: 'guest', act: 'phone', seed: 16 }], [8.6, -9.2, .9, { job: 'mapreader', seed: 21 }], [18.4, -10.4, 2.6, { job: 'summer', act: 'laugh', seed: 22 }], [19.6, -9.6, -1.9, { job: 'guest', act: 'talk', seed: 23 }], [21.5, -3.2, .2, { job: 'summer', act: 'wave2', seed: 24 }], [23.2, .9, -2.9, { job: 'traveller', act: 'cheer', seed: 25 }], [32.6, -11.5, -.3, { job: 'granny', act: 'sit', seed: 26 }, -.28], [33.8, -11.6, .2, { job: 'grandpa', act: 'sit', seed: 27 }, -.28], [45.5, -9.4, -2.2, { job: 'backpacker', act: 'point', seed: 28 }], [49.6, -7.2, -1.6, { job: 'summer', act: 'photo', seed: 29 }], [35.4, -1.8, 2.5, { job: 'guest', act: 'photo', seed: 30 }], [54, -12.2, .3, { job: 'summer', act: 'drink', seed: 31 }],
    [-39.6, -7.0, 1.2, { job: 'traveller', act: 'photo', seed: 17 }], [-50.2, -8.6, .55, { job: 'backpacker', act: 'selfie', seed: 18 }]]; for (const [x, q, r, look, dy = 0] of V) { const p = P(x, q, r, look); p.root.position.y += dy; if (dy) p.still = true; block(x, q, .24); } } yield;
  for (const [x, q, r, look] of VERGE) w.person(g, x, q, r, look, Math.max(onPath(x, q).y - .04, topAt(x, q) < onPath(x, q).y + .5 ? topAt(x, q) - .03 : 0)); yield;
  { const d = P(47.5, 1.6, -1.2, { job: 'boatman', act: 'hold', props: [], seed: 9 }); block(47.5, 1.6); d.still = true; } yield;
  // the tender rests in the shallows behind them
  const moored = new THREE.Group(); moored.userData.rig = true; moored.position.set(47, .02, 8.6); moored.rotation.y = PI + .35; w.put('si_tender', moored, 0, 0, 0, 0); w.put('si_motor', moored, 0, .52, -2.3, 0).rotation.x = .5; away.add(moored); yield;
  // ---- small life: hermit crabs that pull in when a bear comes, a monitor lizard that crosses the way, fruit bats asleep and on the wing ----
  const crabs = flock(w, g, 'si_crab', 9, 'float on_=instanceMatrix[1][1];transformed.y+=step(position.y,.055)*abs(sin(uNt*17.+position.z*90.+id_))*.006;'), CR = Array.from({ length: 9 }, (_, i) => ({ x: -4 + i * 3.6 + R(-1, 1), z: 0, d: R(1.2, 6), yaw: R(0, TAU), in: 0, w: R(0, 3), s: R(.9, 1.5) })); CR.forEach(c => { for (let q = -14; q < 4; q += .3) if (inland(c.x, q) < c.d) { c.z = q; break; } }); yield;
  let lizard = null; { let src; w.get('si_monitor').traverse(k => { src ||= k.isMesh && k; }); const m = new THREE.MeshStandardMaterial({ name: 'monitor', vertexColors: true, roughness: .7 }), u = { value: 0 }; m.userData.own = true; m.onBeforeCompile = s => { s.uniforms.uW = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float z_=position.z,a_=sin(uW*7.+z_*4.2)*(.035+.12*max(0.,-z_-.3));transformed.x+=a_;float s_=sign(position.x)*(z_>0.?1.:-1.),l_=smoothstep(.07,.16,abs(position.x))*step(z_,.6)*step(-.4,z_);transformed.z+=l_*s_*sin(uW*7.)*.085;transformed.y+=l_*max(0.,s_*cos(uW*7.))*.05;}'); }; m.customProgramCacheKey = () => 'monitor'; lizard = new THREE.Mesh(src.geometry, m); lizard.name = 'monitor'; lizard.userData.live = true; lizard.castShadow = true; lizard.layers.set(1); lizard.u = u; g.add(lizard); } yield;
  const bark = w.std({ color: '#7d6b56', roughness: .9 }), asleep = [[-20.6, -47.4], [-31.5, -50.6], [-13.4, -40.6]], hang = []; for (const [x, q] of asleep) for (let i = 0; i < 4; i++) { const a = onPath(x + i * .33, q); { const X = x + .5, ax = X - 6.4, b0 = onPath(x, q).y, ay = Math.max(topAt(ax, q), b0 - 1.5) - .5, bx = X + .1 + i * .5, f = (bx - ax) / (X + 2.6 - ax); hang.push([bx, mixn(ay, b0 + 4.49, f) - .06, q - .12 + .3 * f, R(-.6, .6), R(.62, .8)]); } } w.scatter('si_bat', g, hang, true, false); for (const [x, q] of asleep) { const a = onPath(x, q), X = x + .5, ax = X - 6.4, ay = Math.max(topAt(ax, q), a.y - 1.5) - .5, top_ = a.y + 4.24, m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .17, 1, 7).translate(0, .5, 0), bark), d = new V3(X + 2.6 - ax, top_ + .25 - ay, .3); m.position.set(ax, ay, q - .12); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m); } yield;
  const bats = flock(w, g, 'si_batfly', 7, 'transformed.y+=abs(position.x)*sin(uNt*9.+id_*2.1)*.85-abs(position.x)*abs(position.x)*.4;');
  yield;
  const lz = { k: -1, wait: 3 }, SAY = [[() => true, 'Middle Bear: "The sand squeaks!" Big Bear: "That is my toes."', l => inland(l.x, l.z) > 1.2], [() => true, 'Middle Bear: "Who put that stone up there?" Big Bear: "Somebody with a very long ladder."', () => near.d < near.w && near.s > TOP - 9]]; let told = null, last = -1; yield;
  let last0 = 0; const life = (dt, t, l) => { last0 ||= t + 1; /* drawn once, so that its program is ready */
    let n = 0; CR.forEach((c, i) => { const d = Math.min(Math.hypot(c.x - l.x, c.z - l.z), 18); c.in += ((d < 2.1 ? 1 : 0) - c.in) * Math.min(1, dt * 9); c.w -= dt; if (c.w < 0) { c.w = R(1.2, 4); c.go = R() < .6; c.yaw += R(-1.4, 1.4); } if (c.go && c.in < .1) { const x = c.x + Math.sin(c.yaw) * dt * .22, q = c.z + Math.cos(c.yaw) * dt * .22, e = inland(x, q); if (e > .9 && e < 7.5 && x > -5 && x < 32) { c.x = x; c.z = q; } else c.yaw += 2; } if (d < 17) crabs.set(n++, c.x, ground(c.x, c.z) - c.in * .045, c.z, c.yaw, 0, 0, c.s * .8 * (1 - .12 * c.in)); }); if (!n) crabs.set(n++, l.x, -20, l.z); crabs.m.count = n; /* never none: its program stays ready */ 
    if (lz.k < 0) { lizard.visible = t < last0; lizard.position.set(l.x, -3, l.z); const p = onPath(l.x, l.z); if (p.d < p.w && p.s > 27 && p.s < 36 && (lz.wait -= dt) < 2.9) { lz.k = 0; lz.wait = 3; } } else { lz.k += dt / 6.2; const i = 45, p = PA[i], q = PA[i + 1], a = Math.atan2(q[0] - p[0], q[2] - p[2]) + PI / 2, o = mixn(-4.2, 4.6, lz.k); lizard.visible = true; lizard.position.set(p[0] + Math.sin(a) * o, 0, p[2] + Math.cos(a) * o); const c = onPath(lizard.position.x, lizard.position.z); lizard.position.y = c.d < c.w ? c.y + .02 : Math.min(c.y + .5, Math.max(topAt(lizard.position.x, lizard.position.z), c.y)) ; lizard.rotation.y = a; lizard.u.value += dt; if (lz.k >= 1) lz.k = -2; }
    for (let i = 0; i < 7; i++) { const a = t * (.16 + .013 * i) + i * 1.7, r = 15 + 3 * (i % 4); bats.set(i, -26 + Math.cos(a) * r * 1.3, 27 + 2.5 * Math.sin(t * .5 + i * 2) + i * .5, -30 + Math.sin(a) * r, -a, 0, .25, 1.25); }
  }; yield;
  z.play = (dt, api) => {
    const t = api.T(), l = api.act.l, inp = api.inp, id = api.step.id, q = onPath(l.x, l.z), on = q.d < q.w + .3, s = on ? q.s : 0; moored.position.y = .03 * Math.sin(t * .9); moored.rotation.z = .02 * Math.sin(t * .8);
    if (told !== api.S) { told = api.S; last = -1; lz.k = -1; } for (let i = 0; i < SAY.length; i++) if (last < i && api.mode === 'play' && !api.filming && SAY[i][2](l)) { last = i; api.toast(SAY[i][1], 4200); }
    onPath(l.x, l.z); life(dt, t, l);
    // the marker leads along the way; at the top it becomes the bay
    if (id === 'rock6') { const up = on && s > TOP - 13, A = z.aims.bay6; A[2] = up ? 900 : 0; A[0] = up ? 'Similan bay' : 'Sail Rock'; if (up) goal.copy(BAY); else { const e = on ? Math.min(TOP, s + 11) : 1; let i = 1; while (i < LEN.length - 1 && LEN[i] < e) i++; goal.set(PA[i][0], PA[i][1] + 1.5, ZS + PA[i][2]); } api.hint(up ? (api.touch ? 'Tap Photo: Raga lies at anchor in the bay' : 'Press F: Raga lies at anchor in the bay') : 'Up the wooden steps and along the ropes'); z.lead6 = up ? null : goal; z.top6 = up; } else { z.lead6 = null; z.top6 = false; }
    // water holds the legs, steps and stone slow them; a splash now and then
    const y = ground(l.x, l.z), k = y < -.1 ? mixn(.86, .52, smooth(.1, .55, -y)) : on && s > 14 ? .70 : 1, x0 = inp.x, z0 = inp.z, r0 = inp.run; inp.x *= k; inp.z *= k; if (y < -.15) inp.run = false; if (y < -.04 && Math.hypot(l.x - (z.sx ?? 0), l.z - (z.sz ?? 0)) > .55) { z.sx = l.x; z.sz = l.z; for (let i = 0; i < 7; i++) drops.add(l.x + R(-.3, .3), .03, l.z + R(-.3, .3), R(-.8, .8), R(.9, 2.1), R(-.8, .8), .7); if (Math.hypot(api.act.vel.x, api.act.vel.z) > .5) api.play('step', .8); } drops.tick(dt, w.renderer.domElement.height);
    for (const b of [api.big, api.cub]) { const d = ground(b.l.x, b.l.z); b.wet = Math.max(b.wet || 0, d < -.2 ? .8 : 0); }
    api.walk(dt); { const c = api.camera.position, e = c.z - ZS; if (api.mode !== 'photo' && z.rock(c.x, c.y, e)) { const p = onPath(c.x, e), m = Math.min(1, (p.w + .1) / (p.d || 1)); if (p.d < p.w + 4) { c.set(p.x + (c.x - p.x) * m, clamp(c.y, p.y + .5, p.y + 3.1), ZS + p.z + (e - p.z) * m); api.camera.lookAt(api.look); } } } /* squeezed against a wall: back over the way */ inp.x = x0; inp.z = z0; inp.run = r0; return true;
  }; yield;
  const drops = new Spray(g); yield;

  // ================= the ride =================
  yield* tender(w, h);
}

// ---- the tender: a jump aboard at the right moment of the swell, then across the bay with Big Bear at the tiller ----
function* tender(w, h) {
  const c0 = Math.cos(RAGA.yaw), s0 = Math.sin(RAGA.yaw), at = (x, z) => [RAGA.x + x * c0 + z * s0, RAGA.z - x * s0 + z * c0], R = (a, b) => a + Math.random() * (b - a); yield;
  ship(w, h, false); const PP = at(0, -17), DECK = .52; yield; // her stern platform
  const boat = new THREE.Group(); boat.userData.rig = true; h.add(boat); w.put('si_tender', boat, 0, 0, 0); const motor = w.put('si_motor', boat, 0, .52, -2.3); motor.userData.rig = true; yield;
  const man = w.person(boat, .66, .98, -PI / 2 - .5, { job: 'boatman', act: 'sit', hands: ['relax', 'grip'], props: [], seed: 9 }, .22); man.still = true; yield;
  // the way across: round her side, past the bow, to the white sand. Points: x, z
  const W = dense([at(0, -20.3), at(7.5, -20.2), at(12, -12), at(12.5, 4), at(9.5, 24), [86, 98], [84, 64], [67, 37], [40.5, 17]], 8), S = [0]; for (let i = 1; i < W.length; i++) S.push(S[i - 1] + Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1])); const LONG = S[S.length - 1]; yield;
  const line = (x, z) => { let b = 1e9, bi = 0, bt = 0; for (let i = 0; i < W.length - 1; i++) { const p = W[i], q = W[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = (x - p[0] - dx * t) ** 2 + (z - p[1] - dz * t) ** 2; if (d < b) { b = d; bi = i; bt = t; } } const p = W[bi], q = W[bi + 1], a = Math.atan2(q[0] - p[0], q[1] - p[1]); return { s: mixn(S[bi], S[bi + 1], bt), a, off: (x - mixn(p[0], q[0], bt)) * Math.cos(a) - (z - mixn(p[1], q[1], bt)) * Math.sin(a) }; }; yield;
  const spot = s => { let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; const t = clamp((s - S[i]) / (S[i + 1] - S[i]), 0, 1); return [mixn(W[i][0], W[i + 1][0], t), mixn(W[i][1], W[i + 1][1], t)]; };
  yield;
  { const a = spot(LONG * .72), q = line(...a); new Dolphins(w, h, { x: a[0] + Math.cos(q.a) * 12, z: a[1] - Math.sin(q.a) * 12, dir: q.a, y: 0, every: 13.5, span: 74 }); } yield;
  const spray = new Spray(h), fish = flock(w, h, 'si_fly', 9, 'transformed.y+=abs(position.x)*sin(uNt*34.+id_*2.)*.10;'), F = Array.from({ length: 9 }, () => ({ k: -1 })); yield;
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, -.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, v: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=vec2(position.x*2.,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t,v,s;varying vec2 u;${NOISE.replace(/gh/g, 'kh').replace(/gn/g, 'kn')}void main(){float x=abs(u.x),y=u.y,e=.13+.80*y;vec2 q=vec2(u.x*4.,y*17.+s);float w1=kn(vec3(q*1.3,t*.5)),r1=1.-abs(2.*kn(vec3(q*vec2(6.,3.2)+w1*2.6,t*.8))-1.),r2=1.-abs(2.*kn(vec3(q*vec2(15.,8.5)+w1*4.,t*1.2))-1.),n=kn(vec3(q*vec2(31.,19.),t*1.7));float lace=smoothstep(.45,1.,r1)*.6+smoothstep(.45,1.,r2)*.65;float arm=smoothstep(.20,.0,abs(x-e))*(1.-y)*smoothstep(.0,.05,y),mid=smoothstep(.22+.10*y,.0,x)*exp(-y*3.2);float a=(arm*.9+mid*1.25)*(.16*mid+lace*smoothstep(.22,.78,n)*1.25+smoothstep(.55,.9,mid)*.35*n)*v*.80;gl_FragColor=vec4(.93,.985,1.,clamp(a,0.,.88));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); wake.scale.set(8, 1, 17); wake.renderOrder = 2; wake.userData.live = true; wake.layers.set(1); wake.frustumCulled = false; h.add(wake);
  const face = RAGA.yaw + PI, A0 = at(-.55, -17.75), B0 = at(.65, -17.65), z = w.zone('tender6', { group: h, with: ['simi6'], off: [0, ZS], spawn: [A0[0], DECK, A0[1], face], rects: [[PP[0] - 60, PP[0] + 60, PP[1] - 60, PP[1] + 60]], floor: DECK, camOk: (x, y) => y > 1, pit: .2, label: 'Andaman Sea', water: 1, rate: .35, capT: 838, lights: [], play: null }); z.jeep = true;
  const D = z.tender = { st: 0, k: 0, x: 0, z: 0, yaw: 0, v: 0, ph: 0, ready: false, S: null, lines: 0, fish: 2, miss: 0 }, swell = t => .30 * Math.sin(t * 1.15) + .09 * Math.sin(t * 2.07 + 1), foc = new V3(), goal = new V3(), eye = new V3(), way = new V3();
  const SEAT = { big: [0, .02, -1.52], cub: [0, .27, 1.30] }, seatAt = (q, o) => { const c = Math.cos(D.yaw), s = Math.sin(D.yaw); return o.set(boat.position.x + q[0] * c + q[2] * s, boat.position.y + q[1] - q[2] * Math.sin(boat.rotation.x), boat.position.z - q[0] * s + q[2] * c); }, V = new V3();
  const lay = api => { D.S = api.S; D.st = 0; D.k = 0; D.v = 0; D.ph = 0; D.lines = 0; D.miss = 0; D.done = false; D.fish = 2; [D.x, D.z] = W[0]; D.yaw = RAGA.yaw + PI / 2; D.wet = 0; for (const f of F) f.k = -1; D.cam = 0; };
  z.play = (dt, api) => {
    const { big, cub, inp, mode } = api, t = api.T(), play = mode === 'play', photo = mode === 'photo'; if (D.S !== api.S || D.st === 3 && api.act.l.x === z.spawn[0] && api.act.l.z === z.spawn[2] || D.done && play && D.st === 3 && D.k > 1.5) lay(api);
    const sw = swell(t), dk = DECK; D.ready = false; if (D.st === 3) D.k += dt;
    // ---- the boat ----
    if (D.st < 3) { boat.position.set(D.x, sw * .75, D.z); boat.rotation.set(.03 * Math.sin(t * 1.15 + 1), D.yaw, .05 * Math.sin(t * 1.15 + .6), 'YXZ'); motor.rotation.y = 0; }
    else {
      const st = play ? inp.x : 0, th = play ? -inp.z : 0, q = line(D.x, D.z), end = LONG - q.s, want = D.done || photo ? 0 : Math.min(8.8 + (th > 0 ? 2.2 * th : 4.6 * th) + (inp.run && play ? 1.6 : 0), 2.6 + end * .42), auto = api.st.auto === false ? 0 : 1; D.v += (want - D.v) * Math.min(1, dt * (want < D.v ? 1.6 : .85));
      const ahead = q.a + clamp(-q.off * .085, -.7, .7), pull = Math.abs(q.off) > 13 ? 2.2 : st ? .35 : 1.35 * auto + .15; D.yaw -= st * 1.0 * Math.min(1, .3 + D.v / 8) * dt; D.yaw += wrap(ahead - D.yaw) * Math.min(1, dt * pull * Math.min(1, .25 + D.v / 7)); D.x += Math.sin(D.yaw) * D.v * dt; D.z += Math.cos(D.yaw) * D.v * dt;
      const lim = q.s < 62 ? 6.5 : 17; if (Math.abs(q.off) > lim) { const e = (Math.abs(q.off) - lim) * Math.sign(q.off) * Math.min(1, dt * 3); D.x -= Math.cos(q.a) * e; D.z += Math.sin(q.a) * e; }
      const k = clamp(D.v / 9, 0, 1.2), was = Math.sin(D.ph); D.ph += dt * (1.2 + D.v * .52); const now = Math.sin(D.ph), up = Math.max(0, now); boat.position.set(D.x, sw * mixn(.75, .2, Math.min(1, k)) + .20 * up * k + .05 * k, D.z); boat.rotation.set(-.055 * k - .085 * k * Math.cos(D.ph) * (now > -.2 ? 1 : .3), D.yaw, st * .16 * k + .03 * Math.sin(t * 1.7), 'YXZ'); motor.rotation.y = st * .45;
      const c = Math.cos(D.yaw), s = Math.sin(D.yaw), side = (o, f) => [D.x + o * c + f * s, D.z - o * s + f * c]; D.drip = (D.drip || 0) + dt * D.v * 3.2; while (D.drip > 1) { D.drip--; const e = Math.random() < .5 ? -1 : 1, [x, y] = side(e * .9, R(.6, 1.9)), f = R(.8, 2.3) * k; spray.add(x, .1, y, c * e * f + s * D.v * .45, R(.7, 1.7) * k, -s * e * f + c * D.v * .45, .8); }
      if (was > 0 && now <= 0 && k > .45) { for (let i = 0; i < 26; i++) { const e = i % 2 ? -1 : 1, [x, y] = side(e * .75, R(1.0, 2.2)), f = R(1.6, 4.2) * k; spray.add(x, .12, y, c * e * f + s * D.v * .5, R(1.7, 3.9) * k, -s * e * f + c * D.v * .5, 1.05); } api.play('step', 2.2); }
      wake.material.uniforms.v.value = clamp((D.v - 1) / 7, 0, 1); wake.material.uniforms.s.value = (wake.material.uniforms.s.value + D.v * dt) % 500; const [wx, wz] = side(0, -1.9); wake.position.set(wx, .035, wz); wake.rotation.y = D.yaw;
      // fish with wings break out beside the bow
      if ((D.fish -= dt) < 0 && end > 40) { D.fish = R(3.2, 4.6); const e = Math.random() < .5 ? -1 : 1; F.forEach((f, i) => { const [x, y] = side(e * R(3.2, 6.2), R(4, 9)); Object.assign(f, { k: -.07 * i, x, z: y, a: D.yaw + e * R(.05, .4), v: D.v + R(2, 4.6), T: R(1.5, 2.3), up: R(.5, 1.05) }); }); if (D.lines < 2 && q.s > 60) { D.lines = 2; api.toast('Middle Bear: "Fish with wings! FISH! WITH! WINGS!"', 3200); } }
      if (D.lines < 1 && D.k > .9) { D.lines = 1; api.toast(api.touch ? 'Boatman: "You drive, big one." Steer with the stick.' : 'Boatman: "You drive, big one." Steer with A and D.', 3600); }
      if (play && !D.done) { const m = Math.round(end / 5) * 5; if (m !== D.m) { D.m = m; api.hint(`White beach: ${m} m`); } if (end < 5) { D.done = true; D.k = 0; api.finish(); } }
    }
    fish.m.visible = D.st === 3 || (D.warm = (D.warm || 0) + 1) < 40; /* shown out of sight at first, so its program is ready */ F.forEach((f, i) => { if (f.k > -1 && f.k < 1) { const was = f.k; f.k += dt / (f.T || 1); if (was < 0 && f.k >= 0 || was < 1 && f.k >= 1) for (let j = 0; j < 4; j++) spray.add(f.x, .05, f.z, R(-.5, .5), R(.8, 1.7), R(-.5, .5), .5); } const on = f.k >= 0 && f.k < 1; if (on) { f.x += Math.sin(f.a) * f.v * dt; f.z += Math.cos(f.a) * f.v * dt; } fish.set(i, on ? f.x : 0, on ? .06 + f.up * Math.sin(f.k * PI) ** .7 : -50, on ? f.z : 0, f.a || 0, on ? -.45 * Math.cos(f.k * PI) : 0, 0, 1.25); });
    // ---- the jump ----
    if (D.st === 0) { D.ready = sw > .07; if (play && !api.filming) { api.prompt((api.touch ? '' : 'E  ') + (D.ready ? 'Jump now!' : 'Wait for the swell')); api.hint(D.ready ? 'The boat is up. Jump!' : 'Jump when the boat rises to the platform'); if (inp.jump || performance.now() - tapped < 200) { tapped = 0; D.st = 1; D.k = 0; D.miss = D.ready ? 0 : 1; api.play('jump'); api.prompt(''); } } else api.prompt(''); inp.jump = false; } else if (play) { api.prompt(''); inp.jump = false; }
    const hop = (b, k0, from, seat, miss) => { // one bear on its way: over the gap, or into it and out again
      const k = D.k - k0; b.vel.set(0, 0, 0); seatAt(seat, V); if (k <= 0) { b.l.set(from[0], dk, from[1]); b.ground = true; b.yaw = face; return false; } b.idle = 0;
      if (!miss) { const u = Math.min(1, k / .72); b.l.set(mixn(from[0], V.x, u), mixn(DECK, V.y, u) + 4 * .85 * u * (1 - u), mixn(from[1], V.z, u)); b.ground = u >= 1; b.yaw = u < .6 ? face : D.yaw; return u >= 1; }
      const G = at(.2, -19.05); if (k < .55) { const u = k / .55; b.l.set(mixn(from[0], G[0], u), mixn(DECK, -1.1, u * u) + .9 * u * (1 - u), mixn(from[1], G[1], u)); b.ground = false; return false; }
      if (!D.wet) { D.wet = 1; b.wet = 1; spray.burst(G[0], G[1], LITE ? 90 : 130, 1.25); api.play('splash'); api.toast('SPLASH! Boatman: "The sea is that way. Oh. You found it."', 3400); } if (k < 1.5) { b.l.set(G[0], -1.1 + .75 * smooth(.75, 1.4, k) + sw * .4, G[1]); b.wave = Math.max(b.wave, .5); return false; }
      const u = Math.min(1, (k - 1.5) / .8); b.wet = 1; b.l.set(mixn(G[0], V.x, u), mixn(-.35, V.y, u) + 4 * .6 * u * (1 - u), mixn(G[1], V.z, u)); b.ground = u >= 1; b.yaw = D.yaw; return u >= 1; };
    if (D.st === 0) { for (const [b, p] of [[big, A0], [cub, B0]]) { b.l.set(p[0], dk, p[1]); b.vel.set(0, 0, 0); b.ground = true; b.yaw = face; b.look = null; } }
    if (D.st === 1) { D.k += dt; const a = hop(big, 0, A0, SEAT.big, D.miss), b = hop(cub, D.miss ? 1.7 : .55, B0, SEAT.cub, 0); if (a && !D.a) { api.play('drop'); } D.a = a; if (a && b) { D.st = 3; D.k = 0; D.a = false; api.play('good'); if (!D.miss) api.toast('Middle Bear: "Again! Again!" Big Bear: "Never again."', 2600); } }
    if (D.st === 3) for (const [b, q] of [[big, SEAT.big], [cub, SEAT.cub]]) { seatAt(q, b.l); b.vel.set(0, 0, 0); b.ground = true; b.idle = 0; b.yaw = D.yaw; b.look = null; }
    api.place(); for (const b of [big, cub]) { const d = wrap(b.yaw - b.root.rotation.y); b.root.rotation.y += D.st === 3 ? d : d * Math.min(1, dt * 10); b.free = false; b.animate(dt, t); }
    if (D.st === 3) { const st = play ? inp.x : 0; big.p.legL.rotation.set(-1.35, 0, .16); big.p.legR.rotation.set(-1.35, 0, -.16); if (big.wave <= 0) { big.p.armL.rotation.set(-.55, 0, .25); big.p.armR.rotation.set(-.35, 0, -.35 + st * .3); } if (cub.wave <= 0) { const e = Math.sin(t * 2.3) * .12; cub.p.armL.rotation.set(-.4 + e, 0, 1.15); cub.p.armR.rotation.set(-.4 - e, 0, -1.15); } }
    spray.tick(dt, w.renderer.domElement.height);
    // ---- camera: from the side at the platform, behind the boat afterwards ----
    const cam = api.camera; big.root.visible = cub.root.visible = !photo; if (photo) { const b = api.act.root.position; cam.position.set(b.x, b.y + (api.act === big ? 1.5 : 1.0), b.z); cam.rotation.order = 'YXZ'; cam.rotation.set(clamp(-api.pitch, -.6, 1.2), api.yaw, 0); }
    else {
      const port = innerWidth < innerHeight; let R0 = 8.2, kk = 1 - Math.exp(-dt * (D.st === 3 ? mixn(1.6, 8, smooth(0, 2.2, D.k)) : 9)); if (D.st < 3) { const e = at(port ? 6.8 : 6.2, port ? -24.6 : -23.4), f = at(-.1, -18.9); goal.set(e[0], 2.75, ZS + e[1]); foc.set(f[0], 1.15 + (port ? .35 : 0), ZS + f[1]); api.yaw = D.yaw + PI; api.pitch = .2; }
      else { if (!api.dragging()) { api.yaw += wrap(D.yaw + PI - api.yaw) * Math.min(1, dt * 3.2); api.pitch += (.22 - api.pitch) * Math.min(1, dt * 1.6); } const e = clamp(api.pitch, .05, 1.1), c = Math.cos(D.yaw), s = Math.sin(D.yaw); foc.set(D.x + s * 1.6, 1.25, ZS + D.z + c * 1.6); goal.set(foc.x + Math.sin(api.yaw) * Math.cos(e) * R0, foc.y + Math.sin(e) * R0, foc.z + Math.cos(api.yaw) * Math.cos(e) * R0); }
      if (!D.cam) { D.cam = 1; kk = 1; } api.camP.lerp(goal, kk); api.look.lerp(foc, kk); eye.copy(api.camP); if (D.st === 3) eye.y += .06 * Math.sin(D.ph * 1.0) * clamp(D.v / 9, 0, 1); cam.rotation.order = 'XYZ'; cam.position.copy(eye); cam.lookAt(api.look);
    }
    { const f = (photo ? 46 : D.st === 3 ? 52 + clamp(D.v, 0, 12) * .7 : 46) + (innerWidth < innerHeight ? 14 : 0); if (Math.abs(cam.fov - f) > .1) { cam.fov += (f - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix(); } }
    w.update(dt, t, api.act.root.position); w.setTime(api.S.clock / 60); if (photo) api.checkAim(); api.marker(); if (play && D.st === 3 && !D.done) { api.way(way.set(8, 4, ZS - 6), `Beach\n${Math.round(LONG - line(D.x, D.z).s)} m`); } api.clock(); return true;
  };
}
