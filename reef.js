import * as THREE from 'three';
import { LITE } from './gpu.js';
import { elsewhere } from './models.js';
import { CELL, NX, NY } from './reefpaint.js';
// What grows on a reef, painted once at the start of a dive day on two sheets, so that nothing is ever angular however close the lens comes:
// `skin`   the living crust of every rock and wall (three kinds of growth and its relief, tiled and laid on from three sides)
// `sheet`  corals as single painted heads, fans, branches and plates; a coral is a handful of small pictures standing in space, each
//          turned to the eye, so it has depth, a soft outline and hardly any triangles
// and schools that swim entirely on the graphics chip (`Swarm`).
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- the two sheets: painted in a worker (reefpaint.js), once; `sheets` is done when both are there ----
export { CELL };
export const skinU = { value: null }, sheetU = { value: null };
let sheets = null; export function paintSheets() {
  if (sheets) return sheets; const S = LITE ? 512 : 1024, C = LITE ? 384 : 512, fill = t => a => { t.image.data = a; t.needsUpdate = true; };
  { const t = skinU.value = new THREE.DataTexture(null, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 2 : 6; }
  { const t = sheetU.value = new THREE.DataTexture(null, C * NX, C * NY, THREE.RGFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 2 : 4; }
  return sheets = Promise.all([elsewhere('./reefpaint.js', 'crust', S).then(fill(skinU.value)), elsewhere('./reefpaint.js', 'sheet', C).then(fill(sheetU.value))]).catch(e => { sheets = null; throw e; });
}

// ---- corals put together from those pictures ----
// bill: a picture that turns to the eye round its middle (turn 1: stands up along the coral, 2: a round head, free in every direction); flat: a bent sheet that stays as it is
class Bunch {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.D = []; this.I = []; }
  uv(cell, u, v) { const i = CELL[cell], e = .006; return [((i % NX) + e + u * (1 - 2 * e)) / NX, 1 - ((i / NX | 0) + 1 - e - v * (1 - 2 * e)) / NY]; }
  bill(cell, x, y, z, w, h, turn = 1, { n = [0, 1, 0], s = 1, foot = false, flip = 0, roll = 0 } = {}) { const o = this.P.length / 3, l = Math.hypot(...n), c = Math.cos(roll), q = Math.sin(roll); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const a = (u - .5) * w, b = foot ? v * h : (v - .5) * h; this.P.push(x, y, z); this.N.push(n[0] / l, n[1] / l, n[2] / l); const t = s * (.80 + .24 * v); this.C.push(t, t, t); this.U.push(...this.uv(cell, flip ? 1 - u : u, v)); this.D.push(a * c - b * q, a * q + b * c, turn); } this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  flat(cell, f, nu, nv, s = 1, u0 = 0, u1 = 1, v0 = 0, v1 = 1) { const o = this.P.length / 3, e = .01, at = (u, v) => V(...f(u, v)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = at(u, v), n = at(Math.min(1, u + e), v).sub(at(Math.max(0, u - e), v)).cross(at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)))).normalize(); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(s, s, s); this.U.push(...this.uv(cell, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v)); this.D.push(0, 0, 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i; this.I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } return this; }
  cone(x, y0, z, r0, y1, r1, s = .5) { const o = this.P.length / 3, n = 7, uv = this.uv('foam', .5, .5); for (const [y, r, t] of [[y0, r0, .7], [(y0 + y1) / 2, (r0 + r1) * .36, .8], [y1, r1, 1]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; this.P.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); this.N.push(Math.cos(a), .1, Math.sin(a)); this.C.push(s * t, s * t, s * t); this.U.push(uv[0] + Math.cos(a) * .05, uv[1] + (y - y0) * .06); this.D.push(0, 0, 0); } for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = o + j * n + i, b = o + j * n + (i + 1) % n; this.I.push(a, a + n, b, b, a + n, b + n); } return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', this.P, 3); F('normal', this.N, 3); F('color', this.C, 3); F('cuv', this.U, 2); F('cd', this.D, 3); g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius = Math.max(.45, g.boundingSphere.radius + .12); return g; }
}
// name: [near model, model for the distance]; one unit is about the height of the coral, as in the older models
export function corals() {
  const R = prng(5), rr = (a, b) => a + (b - a) * R(), B = () => new Bunch(), O = {};
  { const b = B(); b.bill('tree', 0, -.05, 0, .62, .84, 1, { foot: true, s: .82, n: [0, .9, .2] }); const L = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, y = .10 + .045 * i, up = .15 + .10 * i + rr(-.35, .2); L.push([a, y, up, rr(.34, .46) - i * .008]); } for (const [a, y, up, s] of L) { const c = Math.cos(a), q = Math.sin(a), l = Math.hypot(1, up); b.bill(R() < .55 ? 'puff' : 'puff2', c * .03, y, q * .03, s, s * 1.05, 3, { foot: true, flip: R() < .5, n: [c / l, up / l, q / l], s: .80 + .55 * y }); } O.softcoral = [b.geo(), B().bill('tree', 0, -.05, 0, .84, .92, 1.25, { foot: true, n: [0, .8, .3] }).geo()]; }
  // a stand of overlapping fans, each a little bent
  { const fan = (b, cell, x, z, a, w, h, bend, s) => b.flat(cell, (u, v) => { const q = (u - .5) * w, c = bend * (q * q * 1.5 + v * v * .30); return [x + Math.cos(a) * q - Math.sin(a) * c, -.05 + v * h, z + Math.sin(a) * q + Math.cos(a) * c]; }, 4, 3, s); const b = B(); fan(b, 'fan', 0, 0, 0, 1.2, 1.2, .5, 1); fan(b, 'fan2', .20, .14, .45, .88, .84, -.5, .92); fan(b, 'fan', -.22, -.12, -.4, .92, .74, .6, .86); const d = new Bunch(); d.flat('fan', (u, v) => [(u - .5) * 1.2, -.05 + v * 1.2, 0], 1, 1); for (let i = 2; i < d.D.length; i += 3) d.D[i] = 0; O.seafan = [b.geo(), d.geo()]; }
  { const b = B(); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.bill('bush', Math.cos(a) * .13 * (i > 0), -.04, Math.sin(a) * .13 * (i > 0), .8, .95 - .1 * (i % 3), 1, { foot: true, flip: i % 2, s: .85 + .07 * (i % 3), n: [Math.cos(a), .7, Math.sin(a)], roll: (i - 2) * .16 }); } O.gorgon = [b.geo(), B().bill('bush', 0, -.04, 0, .95, 1, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .055 * i; b.bill('stag', Math.cos(a) * r, -.05, Math.sin(a) * r, .62, .56 - .025 * i, 1, { foot: true, flip: i % 2, n: [Math.cos(a) * .9, 1, Math.sin(a) * .9], s: 1.05 - .04 * i }); } O.staghorn = [b.geo(), B().bill('stag', 0, -.05, 0, .92, .56, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 4; i++) { const a = i * 1.57; b.bill('feather', Math.cos(a) * .05, -.02, Math.sin(a) * .05, .60, .56, 1, { foot: true, flip: i % 2, roll: (i - 1.5) * .35, n: [Math.cos(a), .8, Math.sin(a)] }); } O.featherstar = [b.geo(), B().bill('feather', 0, -.02, 0, .62, .56, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; b.bill('whip', Math.cos(a) * .10, -.05, Math.sin(a) * .10, .95, 1.15, 1, { foot: true, flip: i % 2, roll: (i - 1.5) * .12 }); } O.whip = [b.geo(), B().bill('whip', 0, -.05, 0, 1, 1.15, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .06 * i; b.bill('knob', Math.cos(a) * r, -.06, Math.sin(a) * r, .52, .40 - .02 * i, 1, { foot: true, flip: i % 2, n: [Math.cos(a) * .8, 1, Math.sin(a) * .8], s: 1.06 - .04 * i }); } O.cabbage = [b.geo(), B().bill('knob', 0, -.05, 0, .72, .42, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 3; i++) { const a = i * 2.1; b.bill('tuft', Math.cos(a) * .12, -.05, Math.sin(a) * .12, .62, .42, 1, { foot: true, flip: i % 2, n: [Math.cos(a) * .6, 1, Math.sin(a) * .6] }); } O.tuft = [b.geo(), B().bill('tuft', 0, -.05, 0, .72, .44, 1, { foot: true }).geo()]; }
  { const b = B(); for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .09 * Math.sqrt(i) * 1.5; b.bill('cup', Math.cos(a) * r, .05, Math.sin(a) * r, .30, .30, 2, { roll: a, n: [Math.cos(a) * .4, 1, Math.sin(a) * .4], s: 1.1 }); } O.cup = [b.geo(), B().bill('cup', 0, .06, 0, .55, .5, 2).geo()]; }
  // tables: storeys of round plates on a short foot
  { const table = (b, x, y, z, r, t, n) => b.flat('plate', (u, v) => { const X = (u - .5) * 2, Z = (v - .5) * 2, q = Math.min(1.4, X * X + Z * Z); return [x + X * r, y + q * .07 * r + X * t * r, z + Z * r]; }, n, n), b = B(); b.cone(0, -.2, 0, .24, .455, .16); b.cone(.12, -.1, .07, .11, .285, .12); b.cone(-.16, .1, -.10, .09, .60, .10); table(b, 0, .47, 0, .74, .05, 3); table(b, .40, .30, .24, .46, -.12, 2); table(b, -.36, .62, -.22, .42, .1, 2); const c = B(); c.cone(0, -.2, 0, .24, .45, .16); c.cone(-.16, .1, -.10, .09, .59, .10); table(c, 0, .47, 0, .74, .05, 1); table(c, -.3, .62, -.2, .42, .1, 1); O.tablecoral = [b.geo(), c.geo()];
    const shelf = (n, L) => { const q = B(); for (const [x, z, r] of L) q.flat('plate', (u, v) => { const X = (u - .5) * 2, Y = v; return [x + X * r, Y * r - .05, z - .10 * (X * X + Y * Y) + .05]; }, n, Math.max(1, n - 1), 1, 0, 1, .5, 1); return q.geo(); }; O.shelfcoral = [shelf(3, [[0, -.34, .44], [.22, .0, .52], [-.2, .28, .42], [.12, .55, .28]]), shelf(1, [[0, -.3, .5], [.05, .25, .5]])]; }
  return O;
}
// shader parts for sea(): where the corners of a picture go, and its outline
export const CARD_V = `{
#ifdef USE_INSTANCING
mat4 im_=modelMatrix*instanceMatrix;
#else
mat4 im_=modelMatrix;
#endif
vec3 c_=(im_*vec4(position,1.)).xyz;float s_=length(im_[1].xyz);vec3 uw=im_[1].xyz/s_,o_=vec3(0.),ax_=uw;if(cd.z>2.5)ax_=normalize(mat3(im_)*normal);float hs_=fract(sin(dot(c_.xz,vec2(12.98,78.23)))*4375.85);vCuv=cuv;if(cd.z>1.1&&cd.z<1.3)vCuv.x+=floor(hs_*3.)*.25;else if(cd.z>1.4&&cd.z<1.6)vCuv.x+=floor(hs_*2.)*.25;
if(cd.z>.5){vec3 v_=normalize(cameraPosition-c_),cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);bool rd_=cd.z>1.7&&cd.z<2.5;vec3 u2=normalize(mix(ax_,cu,rd_?.75:smoothstep(.72,.98,abs(dot(ax_,v_)))));vec3 r_=normalize(cross(u2,v_));u2=rd_?cross(v_,r_):u2;o_=(r_*cd.x+u2*cd.y)*s_+v_*(rd_?.04*s_:0.);}
float sw=(position.y+max(0.,cd.y))*uA*s_,sg=sin(uT*.62+c_.x*.11+c_.z*.08)*1.5;o_.x+=(sin(uT*1.1+c_.x*.6+position.x*5.)*.6+sg)*sw;o_.z+=(cos(uT*.9+c_.z*.6+position.z*5.)*.6+sg*.5)*sw*.7;
transformed=position+(transpose(mat3(im_))*o_)/(s_*s_);}`;
export const CARD_F = `{vec2 dx_=dFdx(vCuv)*vec2(${(LITE ? 1536 : 2048).toFixed(1)},${(LITE ? 1536 : 2048).toFixed(1)}),dy_=dFdy(vCuv)*vec2(${(LITE ? 1536 : 2048).toFixed(1)},${(LITE ? 1536 : 2048).toFixed(1)});float lv_=max(0.,.5*log2(max(dot(dx_,dx_),dot(dy_,dy_))+.0001));vec2 t_=texture2D(uSheet,vCuv).rg;if(t_.g*(1.+lv_*.20)<.44)discard;float l_=t_.r;vec3 k_=diffuseColor.rgb*l_*1.62;diffuseColor.rgb=mix(k_,mix(vec3(l_*.92),k_,.28),smoothstep(.85,.96,l_));vec3 vq_=normalize(vSea-cameraPosition);totalEmissiveRadiance+=diffuseColor.rgb*(uTop*.55+.2)*pow(max(0.,dot(vq_,uSD)),2.5)*uSun*.55*exp(vSea.y*.03);}`;

// ---- schools on the graphics chip ----
// Every fish knows its place in the school; the path of the school, the waves that run through it and the way it opens round a diver are
// worked out per corner, so a thousand fish cost one call and nothing on the processor.
export const swarmU = { a: { value: V(0, 99, 0) }, b: { value: V(0, 99, 0) } };
export function fishGeo(L, H, W, col, tail = .5, seg = 4) { // nose at +z; a slim body of four sides, a forked tail and a fin on the back; col(u from nose to tail, v from belly -1 to back 1)
  const P = [], C = [], N = [], I = [], c = new THREE.Color(), hs = [.12, .8, 1, .82, .22], put = (x, y, z, u, v, n) => { P.push(x, y, z); c.copy(col(u, v)); C.push(c.r, c.g, c.b); const l = Math.hypot(...n) || 1; N.push(n[0] / l, n[1] / l, n[2] / l); };
  for (let i = 0; i <= seg; i++) { const u = i / seg, k = u * 4, a = Math.min(3, k | 0), h = (hs[a] + (hs[a + 1] - hs[a]) * (k - a)) * H * .5, w = h / H * W, z = L * (.5 - u * .8); put(0, h, z, u, 1, [0, 1, 0]); put(w, 0, z, u, 0, [1, .1, 0]); put(0, -h, z, u, -1, [0, -1, 0]); put(-w, 0, z, u, 0, [-1, .1, 0]); if (i < seg) for (let j = 0; j < 4; j++) { const p = i * 4 + j, q = i * 4 + (j + 1) % 4; I.push(p, p + 4, q, q, p + 4, q + 4); } }
  const o = P.length / 3, z0 = -L * .28; put(0, H * .06, z0, 1, .3, [1, .2, 0]); put(0, H * tail, -L * .5, 1.1, 1, [1, .2, 0]); put(0, 0, -L * .40, 1.05, 0, [1, .2, 0]); put(0, -H * tail, -L * .5, 1.1, -1, [1, .2, 0]); put(0, -H * .06, z0, 1, -.3, [1, .2, 0]); I.push(o, o + 1, o + 2, o, o + 2, o + 4, o + 4, o + 2, o + 3); if (seg > 2) { put(0, H * .46, L * .12, .4, 1, [1, .3, 0]); put(0, H * .74, -L * .06, .6, 1.2, [1, .3, 0]); put(0, H * .34, -L * .20, .85, 1, [1, .3, 0]); I.push(o + 5, o + 6, o + 7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const K_ = h => new THREE.Color(h), mixc = (a, b, t) => K_(a).lerp(K_(b), Math.max(0, Math.min(1, t)));
export const SMALL = { // the light fish of the great schools
  glass: () => fishGeo(.085, .026, .012, (u, v) => u < .3 ? mixc('#e9d9c0', '#ffffff', .5 + v * .5) : mixc('#d98a5a', '#f2d9b4', .5 + v * .5), .4, 2),
  silver: () => fishGeo(.13, .034, .02, (u, v) => v > .4 ? K_('#4f7f98') : K_('#e8f4f6'), .55, 2),
  snapper: () => fishGeo(.25, .088, .044, (u, v) => u > .98 ? K_('#f7c41e') : v > .5 ? mixc('#d9a01e', '#f2c22e', u) : v < -.5 ? K_('#fff6e0') : mixc('#f7d23a', '#fff0a8', .35 + .3 * Math.sin(u * 9)), .52, LITE ? 3 : 4),
  fusilier: () => fishGeo(.27, .072, .04, (u, v) => u > .98 ? K_('#2b3140') : v > .5 ? mixc('#2f7fd0', '#f2cf2e', u * 1.3 - .3) : v < -.5 ? K_('#e8f6fa') : mixc('#4fb4e8', '#8fd8f0', u), .58, LITE ? 3 : 4),
  anthias: () => fishGeo(.105, .040, .02, (u, v) => u > .98 ? K_('#f7a23a') : mixc('#ff7a3a', '#ff5f8a', .5 - v * .4), .62, 2),
  chromis: () => fishGeo(.10, .044, .02, (u, v) => u > .98 ? K_('#f4f4ea') : mixc('#1f4f9a', '#5fb4f0', .5 - v * .5), .55, 2),
  trevally: () => fishGeo(.62, .22, .09, (u, v) => u > .98 ? K_('#30404c') : v > .5 ? K_('#4a6f86') : K_('#e2eef0'), .55, 4),
};
export const SWARM_N = `vec3 sP_,sX_,sY_,sZ_;float sF_;
vec3 sPath(float u){return uPc.xyz+vec3(cos(u)*uPr.x*(1.+.22*sin(u*2.+1.3)),sin(u*1.7+.6)*uPr.y,sin(u)*uPr.z*(1.+.18*cos(u*3.)));}
void swarm_(){float n_=float(gl_InstanceID);float a=aS.x,sg=uPp.x<0.?-1.:1.;float s_=uT*uPp.x/max(1.,max(uPr.x,uPr.z))+uPc.w;float u=s_-a*uPp.y*sg;vec3 p=sPath(u),q=sPath(u+.02*sg);vec3 f=q-p;float fl=length(f);f=fl>.0005?f/fl:vec3(sin(uPp.w),0.,cos(uPp.w));
vec3 r=normalize(vec3(f.z,0.,-f.x)+vec3(.0001,0.,0.));float br=1.+.14*sin(uT*.45+uPc.w+a*2.);vec3 off=(aS.y*r*uPq.x+vec3(0.,aS.z*uPq.y,0.)+f*aS.w*uPq.z)*br;p+=off;
vec3 w=vec3(sin(p.z*.9+uT*.8)+.5*sin(p.y*2.1+uT*1.3),.5*sin(p.x*.8+uT*.7),cos(p.x*.9+uT*.65)+.5*sin(p.y*1.7-uT))*uPq.w;p+=w+vec3(sin(uT*.9+n_*1.3),.6*sin(uT*.7+n_*2.1),cos(uT*.8+n_*1.7))*uPq.w*.28;
f=normalize(f+vec3(cos(p.z*.9+uT*.8),.25*cos(p.x*.8+uT*.7),-sin(p.x*.9+uT*.65))*uPp.z+vec3(sin(n_*3.1),.3*sin(n_*1.7),cos(n_*2.3))*uPp.z*.35);
vec3 pw=p+modelMatrix[3].xyz;for(int i=0;i<3;i++){vec3 d=pw-(i==0?uWa:i==1?uWb:cameraPosition);float l=length(d),k=max(0.,1.-l/3.4);p+=d/max(l,.05)*k*k*3.2*vec3(1.,.6,1.);f=normalize(f+d/max(l,.05)*k*1.6);}
sF_=pow(max(0.,sin(dot(p,vec3(.9,.5,.7))*1.1-uT*1.9+aS.w)),10.);sZ_=f;sX_=normalize(vec3(f.z,0.,-f.x)+vec3(.0001,0.,0.));sY_=cross(sZ_,sX_);float ro=sF_*.7;vec3 x2=sX_*cos(ro)+sY_*sin(ro);sY_=sY_*cos(ro)-sX_*sin(ro);sX_=x2;sP_=p;}`;
export const SWARM_V = `{float k_=1.+.35*sin(aS.x*91.),wv_=sin(uT*uF+float(gl_InstanceID)*1.7-position.z*uK)*uA*smoothstep(uL*.35,-uL*.5,position.z);transformed=sP_+(sX_*(position.x+wv_)+sY_*position.y+sZ_*position.z)*k_;vColor.rgb*=1.+uPs*sF_;}`;
// o: c middle, r size of the path [x, y, z], w how wide the school is [across, up, along], v speed, tail how much of the path it fills (6.28: a ring), wave, yaw for a school that stands still, flash
export function swarm(sea, g, kind, n, { c, r = [0, 0, 0], w = [2, 1, 2], v = 0, tail = .5, wave = .3, turn = .25, yaw = 0, s = 1, flash = 1.2, seed = 1, on } = {}) {
  if (LITE) n = Math.round(n * .7); const B = SMALL[kind](), R = prng(seed * 77 + n), q = new THREE.InstancedBufferGeometry(); for (const k in B.attributes) q.setAttribute(k, B.attributes[k]); q.setIndex(B.index); B.scale(s, s, s); B.computeBoundingBox(); const L = B.boundingBox.max.z - B.boundingBox.min.z, A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1); const k = .75 + .25 * R(); A.set([R(), x * k, y * k, z * k], i * 4); } q.setAttribute('aS', new THREE.InstancedBufferAttribute(A, 4)); q.instanceCount = n;
  const m = new THREE.MeshStandardMaterial({ name: 'swarm', vertexColors: true, roughness: .5, side: THREE.DoubleSide }); m.userData.own = true; const U = { uPc: { value: new THREE.Vector4(c.x, c.y, c.z, seed * 1.7) }, uPr: { value: V(...r) }, uPp: { value: new THREE.Vector4(v, tail, turn, yaw) }, uPq: { value: new THREE.Vector4(w[0], w[1], w[2], wave) }, uPs: { value: flash }, uWa: swarmU.a, uWb: swarmU.b };
  sea(m, 'swarm', { A: L * .10, K: 7 / L, L, F: 9, more: U }); const o = new THREE.Mesh(q, m); o.frustumCulled = true; q.boundingSphere = new THREE.Sphere(V(c.x, c.y, c.z), Math.max(r[0], r[2]) * 1.3 + Math.max(...w) * 1.3 + 2 + r[1]); o.layers.set(1); o.userData.live = true; o.name = 'swarm ' + kind; g.add(o); const all = n; o.tick = (e, far) => { const d = Math.max(0, e.distanceTo(q.boundingSphere.center) - q.boundingSphere.radius * .6); o.visible = d < far && !(on && !on()); q.instanceCount = d > 18 ? Math.ceil(all * .6) : all; }; o.U = U; return o;
}

// ---- the rest of the group: divers who swim their own round in the distance, breathing out every few seconds ----
// L: [middle x, y, z, radius x, radius z, where on the round, speed (- the other way), colour of the fins, torch]
export class Pack {
  constructor(w, g, z, sea, L) { const geo = n => { let q; w.get(n).traverse(o => { q ||= o.isMesh && o.geometry; }); return q; }, m = w.seaMats2 ||= {}; m.diver ||= (() => { const q = new THREE.MeshStandardMaterial({ name: 'diver', vertexColors: true, roughness: .6, side: THREE.DoubleSide }); q.userData.own = true; return sea(q, 'diver'); })();
    this.w = w; this.z = z; this.L = L.map((a, i) => ({ a, t: i * 1.37, p: V(), u: a[5] })); const n = L.length, mk = q => { const o = new THREE.InstancedMesh(q, m.diver, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.userData.live = true; o.layers.set(1); o.setColorAt(0, new THREE.Color()); o.instanceColor.setUsage(THREE.DynamicDrawUsage); g.add(o); return o; }; this.hi = mk(geo('diver')); this.lo = mk(geo('diver_lo')); this.C = L.map(a => new THREE.Color(a[7])); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.S = V(1.05, 1.05, 1.05);
    if (L.some(a => a[8])) { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.lamps = new THREE.Points(s, new THREE.PointsMaterial({ color: '#cfe8ff', size: .9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, map: spark() })); this.lamps.frustumCulled = false; this.lamps.userData.live = true; g.add(this.lamps); } }
  update(dt, t, cam) { let a = 0, b = 0; const { M, Q, E, S } = this; this.L.forEach((d, i) => { const [x, y, z, rx, rz, , v] = d.a; d.u += v * dt / Math.max(rx, rz); const c = Math.cos(d.u), s = Math.sin(d.u), px = x + c * rx, pz = z + s * rz, top = this.z.dive.top(px, pz) + 1.7, want = Math.max(y + Math.sin(t * .21 + i * 2) * .5, top); d.y = d.y === undefined ? want : d.y + (want - d.y) * Math.min(1, dt * .7); d.p.set(px, d.y, pz);
      E.set(.06 + Math.sin(t * .4 + i) * .06, Math.atan2(-s * rx * Math.sign(v), c * rz * Math.sign(v)), Math.sin(t * .5 + i * 3) * .1); M.compose(d.p, Q.setFromEuler(E), S); const far = d.p.distanceTo(cam); if (far < 55) { const h = far < 11 ? this.hi : this.lo, k = far < 11 ? a++ : b++; h.setMatrixAt(k, M); h.setColorAt(k, this.C[i]); }
      const T = 4.4 + i * .3, u = (t + i * 1.7) % T; if (far < 26 && u < 1.3 && this.w.blow) { d.b = (d.b || 0) + dt * 6; while (d.b > 1) { d.b--; P_.set(d.p.x + Math.sin(E.y) * .75, d.p.y - .1, d.p.z + Math.cos(E.y) * .75 + this.z.off[1]); this.w.blow(P_, 1, u < .3); } } if (this.lamps) this.lamps.geometry.attributes.position.setXYZ(i, d.p.x + Math.sin(E.y) * .5, d.p.y - .2, d.p.z + Math.cos(E.y) * .5); });
    for (const [h, c] of [[this.hi, a], [this.lo, b]]) { h.count = c; h.visible = c > 0 || (h.seen = (h.seen || 0) + 1) < 4; h.instanceMatrix.needsUpdate = h.instanceColor.needsUpdate = true; } if (this.lamps) this.lamps.geometry.attributes.position.needsUpdate = true; }
}
const P_ = V(); let sparkT = null; const spark = () => sparkT ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d'), G = k.createRadialGradient(16, 16, 0, 16, 16, 16); G.addColorStop(0, '#fff'); G.addColorStop(.25, '#ffffff99'); G.addColorStop(1, '#fff0'); k.fillStyle = G; k.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();

// ---- the way down: a buoy, a line with a slack bow in it, a weight on the bottom; the hull of the boat lies above it on the bright surface ----
export function line(w, g, sea, x, z, y0, boat) { const P = [], n = 16; for (let i = 0; i <= n; i++) { const u = i / n; P.push(V(x + Math.sin(u * PI) * .45, -.25 + (y0 + .25) * u, z + Math.sin(u * PI) * .3)); } const parts = [[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 20, .022, 5), '#e8e2cc'], [new THREE.SphereGeometry(.34, 12, 8).translate(x, -.12, z), '#ff7a1f'], [new THREE.CylinderGeometry(.28, .34, .34, 10).translate(x, y0 + .15, z), '#8a867c']];
  if (boat) { const h = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, PI / 2, PI / 2), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i); p.setXYZ(i, a * 5.2, p.getY(i) * .95, p.getZ(i) * 1.7 * (1 - .55 * Math.max(0, a) ** 2)); } h.rotateY(boat[2] || .6).translate(boat[0], .1, boat[1]); h.computeVertexNormals(); parts.push([h, '#31566e']); }
  for (const [q, c] of parts) { const m = new THREE.MeshStandardMaterial({ name: 'way', color: c, roughness: .8 }); m.userData.own = true; const o = new THREE.Mesh(q, sea(m)); o.userData.live = true; o.name = 'way down'; g.add(o); } }

// ---- bubbles: one square each; the shader draws a clear flattened ball with a bright edge ----
export const bubbleMat = (sm) => sm({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vQ;varying float vS;void main(){vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));vQ=position.xy;vS=s.x;c.xy+=position.xy*s*.036;gl_Position=projectionMatrix*c;}',
  fragmentShader: 'uniform vec3 uTop;uniform float uNight,uTI;varying vec2 vQ;varying float vS;void main(){float r=length(vQ);if(r>1.)discard;float n=sqrt(1.-r*r),rim=pow(1.-n,1.6);float hi=smoothstep(.34,.0,length(vQ-vec2(-.30,.42)))+.5*smoothstep(.2,.0,length(vQ-vec2(.34,-.48)));vec3 c=mix(uTop*1.15,vec3(1.),clamp(rim+hi,0.,1.))*mix(1.,.22+uTI*.5,uNight);gl_FragColor=vec4(c,clamp(.10+.62*rim+hi*.9+max(0.,vQ.y)*.10,0.,.95)*smoothstep(1.,.93,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
