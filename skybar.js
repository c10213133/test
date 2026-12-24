import * as THREE from 'three';
import { paint, KINDS } from './paint.js';
import { AIR } from './look.js';
import { LITE } from './gpu.js';
import { floraMat, natU } from './nature.js';
// The rooftop bar with the glowing tree (day 4). Models: build_bar.py. Made here, because they move: the tree (a woven lid, two rings of
// bamboo tubes with light inside, a trunk of strands), the hundreds of hanging strands, the lights of the city.
// Evening: before the sunset photo the tree is quiet; when the step after it begins, dusk falls in four seconds and the tree lights up.
// Six colours run round the crown (HUE); the tree, the six lamps of the place, the haze and the edges of the canopy all take theirs from it.
const PI = Math.PI, TAU = PI * 2, C = h => new THREE.Color(h), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mixn = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const ZB = 11050, TX = 0, TZ = -9.2; // the group's place; the middle of tree and bar
Object.assign(KINDS, { b_deck: ['wood', { scale: 1.1 }], b_wood: ['wood', { scale: 1.3 }], b_metal: ['metal', { bump: .012 }], b_cush: ['cloth', { scale: 1.2 }], b_leafy: ['leaf', { scale: .8 }], b_cream: ['skin', { bump: .006 }] });

// ---- the colours of the tree ----
const HUE = Array.from({ length: 6 }, () => new THREE.Vector3()), U = { hue: { value: HUE }, t: { value: 0 }, on: { value: 0 }, day: { value: new THREE.Vector3(1, 1, 1) }, px: { value: .002 } };
const STAGES = [['#ff9a34', '#ffb347', '#ff8426', '#ffa23c', '#ffc05c', '#ff8e2c'], ['#ff3a1e', '#ff6a24', '#ff2436', '#ff4a2a', '#ff7a30', '#ff2a48'], ['#ff2a86', '#d62ac4', '#ff4a94', '#b43aff', '#ff2a6a', '#ea34b4'], ['#ff3420', '#ffb224', '#62e23c', '#24d2dc', '#4660ff', '#d83cff'], ['#ffc234', '#b4e436', '#46e06c', '#ffd850', '#7ce846', '#34d294'], ['#2e9cff', '#34d0ff', '#5a5cff', '#2ad6d2', '#6a78ff', '#28aaff'], ['#ff3420', '#ffb224', '#62e23c', '#24d2dc', '#4660ff', '#d83cff']].map(l => l.map(C));
const HOLD = 6.5, FADE = 2.6, QUIET = STAGES[0];
function colours(t, on) { // t: seconds since the tree woke
  const s = HOLD + FADE, i = Math.floor(t / s), f = smooth(HOLD / s, 1, t / s - i), a = STAGES[i % STAGES.length], b = STAGES[(i + 1) % STAGES.length], turn = t * .16;
  for (let k = 0; k < 6; k++) { const q = ((k + turn) % 6 + 6) % 6, n = Math.floor(q), g = q - n, m = (n + 1) % 6, h = HUE[k]; const R = c => mixn(mixn(a[n][c], a[m][c], g), mixn(b[n][c], b[m][c], g), f); h.set(mixn(QUIET[k].r, R('r'), on), mixn(QUIET[k].g, R('g'), on), mixn(QUIET[k].b, R('b'), on)); }
}
const hueAt = (x, z, o) => { let q = Math.atan2(x - TX, z - TZ) / TAU * 6; q = (q % 6 + 6) % 6; const n = Math.floor(q) % 6, f = q - Math.floor(q), a = HUE[n], b = HUE[(n + 1) % 6]; return o.setRGB(mixn(a.x, b.x, f), mixn(a.y, b.y, f), mixn(a.z, b.z, f)); };
// the light runs up the trunk, round the crown and down the strands; a slow breath goes through it afterwards
const GLSL = `uniform vec3 uHue[6];uniform float uT,uOn;
vec3 hue_(vec2 p){float q=atan(p.x,p.y)*.9549297;q=mod(q+6.,6.);int n=int(q);float f=q-float(n);f=f*f*(3.-2.*f);return mix(uHue[n%6],uHue[(n+1)%6],f);}
float wake_(float d){return mix(.10,1.,smoothstep(0.,.16,uOn*1.18-d));}`;

const buf = () => ({ p: [], n: [], c: [], g: [], i: [] }), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
// a stick or tube from a to b: colours and glow at both ends
function stick(B, a, b, r0, r1, n, c0, c1, g0, g1, cap = 0, rows = 1) {
  _a.fromArray(a); _b.fromArray(b); _t.subVectors(_b, _a).normalize(); _x.set(0, 1, 0); if (Math.abs(_t.y) > .9) _x.set(1, 0, 0); _x.cross(_t).normalize(); _y.crossVectors(_t, _x); const o = B.p.length / 3;
  for (let k = 0; k <= rows; k++) { const f = k / rows, r = mixn(r0, r1, f); for (let i = 0; i < n; i++) { const q = i / n * TAU, u = Math.cos(q), v = Math.sin(q), nx = _x.x * u + _y.x * v, ny = _x.y * u + _y.y * v, nz = _x.z * u + _y.z * v; B.p.push(mixn(a[0], b[0], f) + nx * r, mixn(a[1], b[1], f) + ny * r, mixn(a[2], b[2], f) + nz * r); B.n.push(nx, ny, nz); B.c.push(mixn(c0.r, c1.r, f), mixn(c0.g, c1.g, f), mixn(c0.b, c1.b, f)); B.g.push(mixn(g0, g1, f)); } }
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const p = o + k * n + i, q = o + k * n + (i + 1) % n; B.i.push(p, q, q + n, p, q + n, p + n); }
  if (cap) { const e = o + (cap < 0 ? 0 : rows * n), m = B.p.length / 3, s = cap < 0 ? -1 : 1, P = cap < 0 ? a : b, c = cap < 0 ? c0 : c1; for (let i = 0; i < n; i++) { B.p.push(B.p[(e + i) * 3], B.p[(e + i) * 3 + 1], B.p[(e + i) * 3 + 2]); B.n.push(_t.x * s, _t.y * s, _t.z * s); B.c.push(c.r * 1.5, c.g * 1.5, c.b * 1.5); B.g.push(cap < 0 ? g0 * 1.5 : g1 * 1.5); } B.p.push(...P); B.n.push(_t.x * s, _t.y * s, _t.z * s); B.c.push(c.r, c.g, c.b); B.g.push((cap < 0 ? g0 : g1) * 2.2); for (let i = 0; i < n; i++) s > 0 ? B.i.push(m + i, m + (i + 1) % n, m + n) : B.i.push(m + (i + 1) % n, m + i, m + n); }
}
function ringed(B, prof, n, cols, glow, wob = 0, flip = 0) { // a surface turned round the axis: [radius, height] from the first to the last
  const o = B.p.length / 3, m = prof.length; for (let k = 0; k < m; k++) { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(m - 1, k + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, s = flip ? -1 : 1; for (let i = 0; i <= n; i++) { const q = i / n * TAU, w = 1 + wob * Math.sin(q * 5 + k) * .5 + wob * Math.sin(q * 11 + k * 2) * .5, r = prof[k][0] * w; B.p.push(TX + Math.sin(q) * r, prof[k][1], TZ + Math.cos(q) * r); B.n.push(Math.sin(q) * dy / l * s, -dr / l * s, Math.cos(q) * dy / l * s); const c = cols[k]; B.c.push(c.r, c.g, c.b); B.g.push(glow[k]); } }
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < n; i++) { const p = o + k * (n + 1) + i, q = p + 1, r = p + n + 1; flip ? B.i.push(p, r + 1, q, p, r, r + 1) : B.i.push(p, q, r + 1, p, r + 1, r); }
}
const geo = B => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(B.g, 1)); g.setIndex(B.i); return g; };

export const CROWN = { r: 4.5, lo: 5.2, under: 6.3, hi: 8.3 };
function crown(rnd) {
  const B = buf(), D = C('#2e1d14'), W1 = C('#6b472b'), W2 = C('#a67c4c'), W3 = C('#4a2f1e'), BA = C('#6a4826'), BB = C('#a57c44'), c = new THREE.Color(), c2 = new THREE.Color(), at = (q, r, y) => [TX + Math.sin(q) * r, y, TZ + Math.cos(q) * r];
  // the lid: a dark shallow dome, and a weave of sticks over it that reach past the rim
  ringed(B, [[4.75, 7.36], [4.5, 7.62], [3.5, 7.95], [2, 8.16], [.02, 8.24]], 40, [W3, D, D, W3, W3], [.10, .02, 0, 0, 0], .02); ringed(B, [[4.75, 7.36], [4.1, 7.28]], 40, [D, D], [.35, .8], .02, 1);
  const top = r => 8.26 - .055 * r * r * (.62 + .10 * r) * .62; // height of the lid at radius r
  for (let i = 0; i < 96; i++) { const q = i / 96 * TAU + rnd(-.03, .03), r1 = 4.85 + rnd(-.1, .28), r0 = i % 4 ? rnd(1.2, 3) : .1, lean = rnd(-.16, .16); c.copy(W1).lerp(W2, rnd()); c2.copy(c).multiplyScalar(.7); stick(B, at(q + lean, r0, top(r0) + .05), at(q, r1, top(4.6) - .10 + rnd(-.03, .07)), .035, .045 + rnd(0, .02), 4, c2, c, 0, .05, 1); }
  for (let k = 0; k < 7; k++) for (let i = 0; i < 30; i++) { const r = .9 + k * .62 + rnd(-.1, .1), q = (i + rnd(-.3, .3)) / 30 * TAU, w = .13 + .34 / (k + 1.4), y = top(r) + .08 + (i % 2) * .05; if (k < 2 && i % 2) continue; c.copy(W3).lerp(W2, rnd(.1, .9)); stick(B, at(q - w, r + rnd(-.18, .18), y), at(q + w, r + rnd(-.18, .18), y + rnd(-.03, .05)), .04, .032, 4, c, c, 0, 0); }
  // light inside: a drum behind the tubes, brightest low down
  ringed(B, [[3.92, 5.55], [4.02, 6.1], [4.05, 6.7], [4.05, 7.3]], 36, [BB, BB, BB, BB], [1.5, 1.15, .95, .75]); ringed(B, [[3.90, 5.55], [3.90, 6.3]], 36, [BA, BA], [1.1, .55], 0, 1);
  // upper band: short close sticks; a rope round them
  for (let i = 0; i < 132; i++) { const q = i / 132 * TAU + rnd(-.006, .006), r = 4.45 + rnd(-.05, .05), y1 = 7.34 + rnd(-.04, .06), y0 = 6.52 + rnd(-.07, .07), w = .066 + rnd(0, .014); c.copy(BA).lerp(BB, rnd()); c2.copy(c).multiplyScalar(.62); stick(B, at(q, r, y0), at(q, r - .02, y1), w, w, 5, c, c2, .34, .10, -1, LITE ? 1 : 2); }
  for (const [y, r] of [[7.12, 4.55], [6.74, 4.55]]) for (let i = 0; i < 40; i++) stick(B, at(i / 40 * TAU, r, y), at((i + 1.05) / 40 * TAU, r, y + .02), .035, .035, 4, W3, W1, .04, .04);
  // second ring: hanging tubes of uneven length, light falls out of their ends; a third row behind fills the gaps
  for (let i = 0; i < 104; i++) { const q = i / 104 * TAU + rnd(-.012, .012), r = 4.28 + rnd(-.07, .09), y0 = 5.72 - .30 * Math.abs(Math.sin(i * .9)) - rnd(0, .34), w = .080 + rnd(0, .022); c.copy(BA).lerp(BB, rnd(.2, 1)); c2.copy(c).multiplyScalar(.7); stick(B, at(q, r + rnd(-.03, .03), y0), at(q, r, 6.62), w, w * .96, 6, c, c2, .62, .16, -1, 2); }
  for (let i = 0; i < 76; i++) { const q = (i + .5) / 76 * TAU + rnd(-.02, .02), r = 3.86 + rnd(-.1, .1), y0 = 5.62 - rnd(0, .42), w = .072; c.copy(BA).lerp(BB, rnd()); stick(B, at(q, r, y0), at(q, r, 6.5), w, w, 5, c, c, .85, .4, -1, 1); }
  // the underside: ribs like an umbrella, a soft light between them
  ringed(B, [[3.95, 6.28], [2.6, 6.42], [1.2, 6.36], [.25, 5.9]], 36, [BA, W3, W3, BB], [.75, .32, .40, 1.2], 0, 1);
  for (let i = 0; i < 22; i++) { const q = (i + .3) / 22 * TAU; stick(B, at(q, .3, 5.95), at(q, 3.95, 6.22), .05, .035, 4, W1, W3, .5, .12); }
  return geo(B);
}
function crownMat() {
  const m = new THREE.MeshStandardMaterial({ name: 'jelly', vertexColors: true, roughness: .72 }); m.onBeforeCompile = s => { s.uniforms.uHue = U.hue; s.uniforms.uT = U.t; s.uniforms.uOn = U.on;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG;varying vec3 vGl;\n' + GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec2 q_=position.xz-vec2(${TX.toFixed(2)},${TZ.toFixed(2)});float a_=atan(q_.x,q_.y),r_=length(q_);vec3 h_=hue_(q_);float w_=wake_(.45+.10*abs(a_)+.05*(position.y-5.)),b_=.86+.14*sin(uT*.9+a_*3.)+.10*sin(uT*2.1-a_*5.+position.y*3.);vGl=mix(h_,vec3(dot(h_,vec3(.33)))*1.6+.1,smoothstep(1.,2.6,aG)*.35)*aG*w_*mix(1.,b_,uOn);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vGl*1.5;'); }; m.customProgramCacheKey = () => 'jelly'; m.userData.own = true; return m;
}
// Strands: ribbons one pixel wide or a little more, turned to the eye in the vertex program, with small bright points along them. All in one mesh, nothing see-through.
function strands(rnd) {
  const P = [], A = [], D = [], I = [], S = 7; let v = 0; const N = LITE ? 345 : 620;
  // P: foot of the strand (x, y, z); A: along 0..1, side, length, number; D: half width, curl, wave of light, points (1) or thread (0)
  const thread = (x, y, z, L, w, curl, d, id, seg = S) => { for (let k = 0; k <= seg; k++) for (const s of [-1, 1]) { P.push(x, y, z); A.push(k / seg, s, L, id); D.push(w * (1 - .45 * k / seg), curl, d, 0); } for (let k = 0; k < seg; k++) { const o = v + k * 2; I.push(o, o + 1, o + 3, o, o + 3, o + 2); } v += (seg + 1) * 2; };
  const spark = (x, y, z, L, t, curl, d, id, r) => { for (let k = 0; k < 4; k++) { P.push(x, y, z); A.push(t, k, L, id); D.push(r, curl, d, 1); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  for (let i = 0; i < N; i++) { const r = .35 + 3.45 * Math.sqrt((i + .5) / N), q = i * 2.39996 + rnd(-.2, .2), x = TX + Math.sin(q) * r, z = TZ + Math.cos(q) * r, front = r > 2.2, L = r < 1.3 ? rnd(2.3, 3.8) : front ? rnd(2.2, 3.7) * (rnd() < .2 ? .7 : 1) : rnd(2.4, 3.8), curl = rnd() < .3 ? rnd(.10, .26) : rnd(0, .05), id = rnd(0, 100); thread(x, 6.3, z, L, .0062, curl, .80, id); const n = LITE ? 4 : 5; for (let k = 0; k < n; k++) spark(x, 6.3, z, L, (k + rnd(.3, 1)) / n, curl, .80, id, rnd(.013, .024)); spark(x, 6.3, z, L, 1, curl, .80, id, .03); }
  // the trunk: a slender bundle, a little twisted, that opens under the crown
  const n = 74; for (let i = 0; i < n; i++) { const q = i * 2.39996, r = .10 + .26 * Math.sqrt(i / n), seg = 14, o = v, id = rnd(0, 9); for (let k = 0; k <= seg; k++) { const t = k / seg, y = 2.12 + t * 4.15, R = r * (1.05 - .55 * Math.sin(PI * Math.min(1, t * 1.15)) + 2.6 * Math.pow(t, 6)), a = q + t * 2.2 + .25 * Math.sin(t * 7 + i); for (const s of [-1, 1]) { P.push(TX + Math.sin(a) * R, y, TZ + Math.cos(a) * R); A.push(t, s, 0, id); D.push(i < 9 ? .034 : .012 + .008 * (i % 3), 0, t * .42, 2); } } for (let k = 0; k < seg; k++) { const p = o + k * 2; I.push(p, p + 1, p + 3, p, p + 3, p + 2); } v = P.length / 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(TX, 5, TZ), 6); return g;
}
const strandMat = () => new THREE.ShaderMaterial({ name: 'strands', side: THREE.DoubleSide, fog: false, uniforms: { uHue: U.hue, uT: U.t, uOn: U.on, uDay: U.day, uPx: U.px }, vertexShader: GLSL + `
  attribute vec4 aA,aD;uniform vec3 uDay;uniform float uPx;varying vec3 vC;
  void main(){vec3 p=position;float t=aA.x,id=aA.w,L=aA.z;vec2 q=p.xz-vec2(${TX.toFixed(2)},${TZ.toFixed(2)});vec3 h=hue_(q+normalize(q+1e-3)*.3);
   float g=sin(uT*.55+p.x*.35+p.z*.2),b=t*t*L*.055;
   if(aD.w<1.5){p.y-=t*L;p.x+=b*(g+.55*sin(uT*1.25+id+t*2.))+sin(t*9.+id)*aD.y*t;p.z+=b*(.7*cos(uT*.8+id*1.3+p.x*.4)+.3*g)+cos(t*9.+id)*aD.y*t;p.y+=abs(aD.y)*t*t*.5;}
   else{p.x+=.03*sin(uT*.7+p.y*1.3)*t;p.z+=.03*cos(uT*.6+p.y*1.1)*t;}
   vec4 v=modelViewMatrix*vec4(p,1.);float d=max(.1,-v.z),w=aD.x,wk=wake_(aD.z+.22*t*step(aD.w,1.5));
   float run=fract(t*.9-uT*.16+id*.61),lit=.42+1.5*smoothstep(.78,.98,run)*step(aD.w,1.5);vec3 base=vec3(1.,.62,.34)*uDay*mix(1.15,.35,uOn)*(aD.w>1.5?.5:1.);
   if(aD.w>.5&&aD.w<1.5){float tw=.65+.5*sin(uT*(1.3+fract(id)*2.)+id*7.+t*20.);w=max(w*(.8+.4*tw),uPx*d*.95);float a=aA.y*1.5707963;v.xy+=vec2(cos(a),sin(a))*w;vC=(h*1.5+.55)*(.4+tw)*wk+base*.8;}
   else{float m=max(w,uPx*d*.55);v.x+=aA.y*m;float thin=clamp(w/m,.35,1.);if(aD.w>1.5)lit=1.15+.5*sin(uT*2.4-p.y*2.2+id);vC=h*lit*wk*mix(thin,1.,uOn*.5)+base*thin+(aD.w>1.5?vec3(.16)*wk:vec3(0.));}
   gl_Position=projectionMatrix*v;}`, fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });

// ---- everything green in a few large pieces: patches of leaves poured together, each corner knows how much it swings ----
let vine = null;
function vineMat() {
  if (vine) return vine; const f = floraMat(), m = new THREE.MeshStandardMaterial({ name: 'vines', vertexColors: true, roughness: .86, side: THREE.DoubleSide }); m.userData.own = true;
  m.onBeforeCompile = s => { f.onBeforeCompile(s); const a = s.vertexShader.indexOf('float h_=max(0.,position.y)'), b = s.vertexShader.indexOf('}', s.vertexShader.indexOf('f_*.7;', a)); if (a < 0 || b < 0) console.error('skybar.js: flora shader changed'); else s.vertexShader = s.vertexShader.slice(0, a) + 'float w_=color.a*uNw,g_=sin(uNt*.6+position.x*.4+position.z*.3);transformed.x+=w_*.10*(g_+.4*sin(uNt*1.7+position.x*2.+position.y));transformed.z+=w_*.08*(cos(uNt*.75+position.z*.5)+.4*g_);transformed.y+=(.010+.02*w_)*sin(uNt*2.6+position.x*4.3+position.z*3.7+position.y*5.);' + s.vertexShader.slice(b); };
  m.customProgramCacheKey = () => 'vines'; m.addEventListener('dispose', () => { vine = null; }); return vine = m;
}
function grow(w, g, name, L) { // L: [model, x, y, z, turn, size, height, swing (0 still, 1 hangs from its top)]
  let n = 0, ni = 0; const S = []; for (const q of L) w.get(q[0]).traverse(k => { if (k.isMesh) { S.push([k, q]); n += k.geometry.attributes.position.count; ni += k.geometry.index.count; } });
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), K = new Uint8Array(n * 4), I = new (n > 65535 ? Uint32Array : Uint16Array)(ni), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(); let o = 0, oi = 0;
  for (const [k, [, x, y, z, r = 0, sc = 1, hy = 1, sw = 0]] of S) { const G = k.geometry, a = G.attributes, c = Math.cos(r), d = Math.sin(r); G.computeBoundingBox(); const y0 = G.boundingBox.min.y, y1 = G.boundingBox.max.y; M.compose(p.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), s.set(sc, sc * hy, sc)); const br = .92 + .16 * ((Math.sin(x * 12.9 + z * 78.2 + y * 3.1) * 43758.5) % 1), v = a.color;
    for (let i = 0; i < a.position.count; i++) { const j = o + i; p.fromBufferAttribute(a.position, i); const t = (p.y - y0) / (y1 - y0 || 1); p.applyMatrix4(M).toArray(P, j * 3); const nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i); N[j * 4] = Math.round((nx * c + nz * d) * 127); N[j * 4 + 1] = Math.round(ny * 127); N[j * 4 + 2] = Math.round((nz * c - nx * d) * 127); for (let e = 0; e < 3; e++) K[j * 4 + e] = Math.min(255, Math.round((v ? v.getComponent(i, e) : .5) * br * 255)); K[j * 4 + 3] = Math.round(255 * clamp(sw > 0 ? (1 - t) * (1 - t) * sw : -sw * t, 0, 1)); }
    for (let i = 0; i < G.index.count; i++) I[oi++] = G.index.getX(i) + o; o += a.position.count; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('color', new THREE.BufferAttribute(K, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1)); const m = new THREE.Mesh(G, vineMat()); m.name = name; m.receiveShadow = true; m.userData.live = true; m.layers.set(1); g.add(m); return m;
}
function cityLights(g, rnd, spots) { // thousands of windows and street lamps far below: points of one or two pixels
  const P = [], K = [], c = new THREE.Color(), W = ['#ffb45a', '#ffd9a0', '#ff8a3a', '#fff2dc', '#9fd0ff', '#ff5a3a'], n = LITE ? 2600 : 4200, put = (x, y, z, s, k) => { c.set(k); P.push(x, y, z); K.push(c.r, c.g, c.b, s); };
  for (let i = 0; i < n; i++) { const e = i % 5, a = rnd(0, TAU), r = 90 + 1100 * Math.pow(rnd(), .8); let x = Math.sin(a) * r, z = Math.cos(a) * r; if (e < 3) { const st = 70 + 60 * (i % 3); if (e < 2) x = Math.round(x / st) * st + rnd(-2, 2); else z = Math.round(z / st) * st + rnd(-2, 2); } if (Math.abs((x + 150) * .7 - (z + 420) * .71) < 60 && e !== 4) continue; put(x, -132 + (e === 4 ? rnd(2, 60) : rnd(0, 6)), z, e < 3 ? rnd(1.1, 1.9) : rnd(.7, 1.6), W[e < 3 ? i % 2 : (i * 7) % 5]); }
  for (const [x, y, z] of spots) put(x, y, z, 3, '#ff3a24');
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); const u = { n: { value: 0 }, t: U.t, h: { value: 800 } };
  const m = new THREE.Points(G, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, vertexShader: 'attribute vec4 aK;uniform float n,t,h;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z,k=fract(position.x*.37+position.z*.71);float s=h/780.;gl_PointSize=max(1.,aK.w*s*(1.3+260./max(d,60.)));c=aK.rgb*n*(.75+.25*sin(t*(1.+k*3.)+k*40.))*(1.-smoothstep(500.,1500.,d)*.75)*smoothstep(k*.6,k*.6+.3,n);if(n<.02)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(1.-r*r*.8)*step(r,1.),1.);}' })); m.name = 'city lights'; m.frustumCulled = false; m.userData.live = true; m.renderOrder = 2; m.layers.set(1); g.add(m); return u;
}

// ---- the plan of the place ----
const EDGE = [[13.7, -8.05], [11, -8.05], [9, -8.02], [5, -7.25], [1, -6.45], [-3, -5.7], [-6.4, -5.05], [-9, -4.75]];  // left parapet: z, x
const leftX = z => { for (let i = 1; i < EDGE.length; i++) if (z >= EDGE[i][0]) { const [a, b] = EDGE[i - 1], [c, d] = EDGE[i]; return d + (b - d) * clamp((z - c) / (a - c), 0, 1); } return -4.75; };
const rightX = z => z > 5.2 ? 99 : z > -3 ? 6 + (z + 3) * .108 : mixn(4.75, 6, clamp((z + 4.9) / 1.9, 0, 1));                 // right side, up to the stairs
const RISE = .132, TREAD = .28, N1 = 30, H1 = RISE * N1, H2 = H1 * 2, ZF = 5.4, ZT = ZF - TREAD * N1, BAR = 4.62;
const roof = [[15.6, 3.6], [12.7, 3.9], [11.1, 4.6], [9.6, 6.2], [8.3, 7.8], [7.1, 9.3], [5.8, 10.1], [3.8, 10.9], [1.1, 11.5], [-2.6, 12.2], [-13, 12.9]], roofY = z => { for (let i = 1; i < roof.length; i++) if (z >= roof[i][0]) { const [a, b] = roof[i - 1], [c, d] = roof[i]; return d + (b - d) * clamp((z - c) / (a - c), 0, 1); } return 12.9; };
function camOk(x, y, z) {
  const r = Math.hypot(x - TX, z - TZ); if (r < 5.1 && y > 4.9 && y < 8.7) return false; if (r < 4.3 && y > 2.2) return false; if (r < 1.9 && y < 2.4) return false; // crown, strands, shelf
  if (x > .8 && x < 2.7 && z > -1.1 && z < 1.05 && y < 2.2) return false; if (x > 5 && y > roofY(z) - .5 + clamp((x - 6) / 4, 0, 1) * (z < 9 ? 1.3 : .5) * (x > 14 ? .4 : 1)) return false; if (y < 1.35 && (x < leftX(z) + .1 || z < -13)) return false; if (z > 17.4) return false; if (z > 13.4 && (Math.abs(x) > 2.7 || y > 3.15)) return false; if (z > 15 && y > 2.9) return false;
  if (x > 9.6 && z < 7.6 && y < H2 + .15) return false; if (x > 8.2 && z < 7.6 && z > 5.2 && y < H2 + .15) return false; if (x > 4.8 && z < -4.2 && y < 5.5) return false; if (x > 5.9 && z < -2.7 && z > -5 && y < H1 + .15) return false; if (x > 15.4) return y > H2 + 1.2; if (x > 7 && z > 13.6 && y < 8) return false;
  if (x > 9.15 && z < ZF && y < H2 + .9 && z > -5) return false;
  if (z > ZT - .3 && z < ZF + .3) { if (x > 6.9 && x < 8.45 && y < (ZF - z) / TREAD * RISE + .35) return false; if (x > 8.4 && x < 9.85 && y < H1 + (z - ZT) / TREAD * RISE + .35) return false; }
  return true;
}
const DRUM = -.28, HIGH = .01;

export function* buildSkybar(w, { at, std, mk, mats }, rnd) {
  const g = at(ZB), T = w.texs, still = o => { o.traverse(k => { k.castShadow = false; }); return o; }, box = (x0, x1, z0, z1, top) => z.cols.push([x0, x1, z0, z1, top]); g.userData.cell = 96;
  const kit = n => w.get(n); for (const [n, e, base, min] of [['b_glow', '#ffab52', 1.7, .55], ['b_line', '#dfe8ff', 1.25, .12], ['b_edge', '#dfe8ff', .9, .25]]) { let m = null; w.kit.traverse(o => { if (o.isMesh && o.material.name === n) m = o.material; }); if (!m) continue; m.emissive.set(e); m.color.multiplyScalar(n === 'b_glow' ? .5 : .7); w.nightMats.push({ m, base, min }); if (n === 'b_edge') g.userData.edge = m; }
  // ---- the floor: a wedge like the bow of a ship, the lounge to the right, the way out of the lift ----
  const floor = (pts, y, mat) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), q = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-PI / 2), mat); q.position.y = y; q.receiveShadow = true; g.add(q); return q; };
  const boards = std({ ...T.planks, tile: 3, color: '#a98266', roughness: .42 }); floor([[-8.2, 14], [-3.4, 14], [-3.4, 18.2], [3.4, 18.2], [3.4, 14.2], [15.9, 14.2], [15.9, 7], [9.9, 7], [9.9, -4], [5.2, -8.9], [4.5, -11], [3.3, -12.9], [1.6, -14.1], [0, -14.4], [-1.6, -14.1], [-3.3, -12.9], [-4.4, -11], [-4.8, -9], [-5.8, -3], [-7.3, 5], [-8.1, 9]], 0, boards);
  const Z = { group: g, off: [0, ZB], spawn: [0, 0, 8.2, PI], pit: .11, rects: [[-8, 15.65, -8.6, 17.6]], label: 'Tichuca Rooftop Bar', rate: .1, capT: 1092, spots: {}, lights: [[0, 4.6, -5.2, 0], [-4.4, 4.2, -6, 0], [4.4, 4.4, -6, 0], [0, 3.6, 2.2, 0], [11.8, 3.1, 10.6, 0], [11.6, 10.4, -1, 0]], camOk,
    aims: { sunset3: ['Bangkok sunset', new THREE.Vector3(-94, 40, ZB - 350), 700], glow3: ['The glowing tree', new THREE.Vector3(TX, 5.9, ZB + TZ), 60] } };
  const z = w.zone('skybar3', Z); z.taste = {}; z.npc = {};
  for (const n of ['parapet', 'tbcounter', 'backbar', 'tbstairs', 'tbupper', 'tbwalls', 'tbposts']) { const o = w.put(n, g, 0, 0, 0, 0, 1); if (!['tbupper', 'tbwalls', 'tbposts'].includes(n)) o.traverse(k => { k.castShadow = false; }); }
  { const o = w.put('canopy', g, 0, 0, 0, 0, 1, false); o.traverse(k => { k.castShadow = false; }); const t = w.put('towers', g, 0, 0, 0, 0, 1, false); t.traverse(k => { k.castShadow = false; k.layers.set(1); }); }
  still(w.put('tbgate', g, 0, 0, 15.6)); still(w.put('tblift', g, 0, 0, 18.0, PI)); for (const n of ['pane', 'upane']) kit(n).traverse(k => { if (k.isMesh) { const m = new THREE.Mesh(k.geometry, mats.glass); m.name = n; m.layers.set(1); m.renderOrder = 3; g.add(m); } });
  yield;
  // ---- the tree ----
  { const c = new THREE.Mesh(crown(rnd), crownMat()), s = new THREE.Mesh(strands(rnd), strandMat()), hat = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.5, .4, 20), mats.dkwood); c.name = 'crown'; s.name = 'strands'; hat.position.set(TX, 7.0, TZ); hat.scale.setScalar(.97); hat.castShadow = true; hat.receiveShadow = false; for (const o of [c, s, hat]) { o.userData.live = true; o.layers.set(1); g.add(o); } c.receiveShadow = false; }
  yield;
  // ---- seats, tables and people ----
  const P = (x, q, r, look, y = 0) => w.person(g, x, q, r, look, y), sit = (x, q, r, look, y) => { const p = P(x, q, r, { hands: ['relax', 'grip'], props: [], act: 'eat', ...look }, y); p.still = p.flat = true; return p; }, SHIRT = ['#e8d9b0', '#c94f4f', '#4f8a8b', '#dfe5e0', '#6b6fa8', '#d98a3a', '#2f4a6a', '#b86a8c'];
  const stools = [], drums = [], cheer = []; for (const a of [-.98, -.76, -.54, .02, .54, .76, .98]) { const x = TX + Math.sin(a) * 5.06, q = TZ + Math.cos(a) * 5.06; stools.push([x, 0, q, a, 1]); box(x - .22, x + .22, q - .22, q + .22, 99); }
  [[-.98, 'summer', 1], [-.76, 'guest', 2], [.02, 'officelady', 3], [.54, 'guest', 4], [.76, 'traveller', 6]].forEach(([a, job, i]) => sit(TX + Math.sin(a) * 5.06, TZ + Math.cos(a) * 5.06, a + PI + (i === 2 ? .5 : i === 1 ? -.4 : 0), { job, shirt: SHIRT[i], seed: 300 + i }, HIGH));
  const tables = [['slice', -4.9, 3.2, [.3, 1.9, 3.5, 5.0], 3], ['slice2', -3.4, -1.5, [.5, 2.6, 4.3], 3], ['slice', 4.3, 3.0, [.9, 2.5, 4.0, 5.6], 3], ['slice2', 4.3, -2.0, [1.2, 3.3, 5.4], 2], ['slice2', -5.9, 8.2, [.8, 2.6, 4.6], 2]], by = { slice: [], slice2: [] }; let k = 0;
  for (const [n, x, q, S, m] of tables) { by[n].push([x, 0, q, k * 1.3, 1]); box(x - .5, x + .5, q - .5, q + .5, .69); S.forEach((a, i) => { const sx = x + Math.sin(a) * 1.0, sz = q + Math.cos(a) * 1.0; drums.push([sx, 0, sz, a, 1]); box(sx - .2, sx + .2, sz - .2, sz + .2, i < m ? 99 : .45); if (i < m) { const p = sit(sx, sz, a + PI, { job: ['guest', 'summer', 'traveller', 'officeman', 'officelady'][k % 5], shirt: SHIRT[k % 8], seed: 320 + k, act: k % 3 ? 'eat' : 'sit', hands: k % 3 ? ['relax', 'grip'] : ['relax', 'relax'] }, DRUM); k++; } }); }
  w.scatter('logstool', g, stools, true, false); w.scatter('drumseat', g, drums, true, false); for (const n in by) w.scatter(n, g, by[n], true, false);
  w.put('djdesk', g, 1.75, 0, .3, 0); box(1.0, 2.5, -.1, .75, 99); { const p = z.dj = P(1.75, -.55, 0, { job: 'backpacker', hairdo: 'messy', face: 'kofi', act: 'desk', props: [], hands: ['relax', 'relax'], shirt: '#23303f', seed: 341, lift: .16 }); box(1.4, 2.1, -.85, -.1, 99); cheer.push(p); }
  for (const [a, act, i] of [[-.80, 'shake', 1], [-.27, 'desk', 2], [.30, 'shake', 5], [.82, 'idle', 7]]) P(TX + Math.sin(a) * 2.75, TZ + Math.cos(a) * 2.75, a, { job: 'bartender', act, ...(act === 'shake' ? {} : { props: [], hands: ['relax', 'relax'] }), seed: i });
  { const S = [[-1.9, 3.4, PI + .5, 'photographer', 1], [5.6, 10.3, -2.4, 'summer', 1], [4.8, 9.5, .7, 'officeman', 1], [-6.3, -.3, -PI / 2 + .25, 'guest', 0], [-6.1, .75, -PI / 2 - .3, 'traveller', 0], [1.9, 5.2, PI + .2, 'traveller', 1]]; S.forEach(([x, q, r, job, c], i) => { const p = P(x, q, r, { job, shirt: SHIRT[(i * 3 + 1) % 8], seed: 350 + i }); if (c && i) cheer.push(p); box(x - .2, x + .2, q - .2, q + .2, 99); if (!i) z.shooter = p; }); const t = P(-4, 5.5, PI / 2, { job: 'waiter', seed: 6 }); t.route = [-3.4, 1.5, .8]; }
  yield;
  // ---- the lounge under the canopy ----
  { const so = [['rsofa', 11.9, 8.5, 0], ['rsofa', 14.6, 10.7, -PI / 2]], ch = [[10.0, 10.2, PI / 2 - .3], [11.5, 12.7, PI + .2], [13.1, 12.9, PI - .2]]; for (const [n, x, q, r] of so) { still(w.put(n, g, x, 0, q, r)); r ? box(x - .5, x + .5, q - 1.05, q + 1.05, .5) : box(x - 1.05, x + 1.05, q - .5, q + .5, .5); } w.scatter('rchairb', g, ch.map(a => [a[0], 0, a[1], a[2], 1]), true, false); ch.forEach(a => box(a[0] - .42, a[0] + .42, a[1] - .42, a[1] + .42, .5));
    still(w.put('oval', g, 12.1, 0, 10.7, .25)); box(11.3, 12.9, 10.25, 11.15, .46); still(w.put('tbstatue', g, 14.75, 0, 13.2, PI + .7)); box(14.35, 15.15, 12.8, 13.6, 99); [[11.45, 8.5, .1, 'guest'], [12.4, 8.5, -.1, 'summer'], [11.5, 12.7, PI + .2, 'officelady']].forEach(([x, q, r, job], i) => sit(x, q, r, { job, shirt: SHIRT[(i * 3 + 2) % 8], seed: 360 + i, act: i % 2 ? 'eat' : 'sit' }, DRUM));
    // upper deck
    w.scatter('slice', g, [[11.4, H2 + .03, -5.6, 0, 1], [13.9, H2 + .03, 3.6, 2, 1]], true, false); still(w.put('rsofa', g, 14.9, H2 + .03, -1.4, -PI / 2)); w.scatter('drumseat', g, [[12.4, H2 + .03, -5.5, 0], [11.6, H2 + .03, -6.6, 0], [13.9, H2 + .03, 4.6, 0], [14.9, H2 + .03, 3.5, 0]], true, false); box(10.9, 11.9, -6.1, -5.1, H2 + .7); box(12.2, 12.6, -5.7, -5.3, H2 + .45); box(11.4, 11.8, -6.8, -6.4, H2 + .45); box(13.4, 14.4, 3.1, 4.1, H2 + .7); box(13.7, 14.1, 4.4, 4.8, H2 + .45); box(14.7, 15.1, 3.3, 3.7, H2 + .45); box(14.4, 15.4, -2.5, -.3, H2 + .5);
    sit(14.9, -1.9, -PI / 2, { job: 'summer', shirt: '#f0e2cf', seed: 371 }, H2 + DRUM); sit(14.9, -.95, -PI / 2, { job: 'guest', shirt: '#4f8a8b', seed: 372, act: 'sit' }, H2 + DRUM); sit(13.9, 4.6, PI, { job: 'traveller', shirt: '#d98a3a', seed: 373 }, H2 + DRUM); [[10.5, -2.4, -PI / 2 - .5, 'photographer'], [10.5, 3.0, -PI / 2, 'officelady']].forEach(([x, q, r, job], i) => { P(x, q, r, { job, seed: 380 + i }, H2 + .02); box(x - .2, x + .2, q - .2, q + .2, 99); }); }
  // ---- the two drinks ----
  [['d_pine', -.27], ['d_red', .28]].forEach(([n, a]) => { z.taste[n] = { p: [TX + Math.sin(a) * 5.3, 0, TZ + Math.cos(a) * 5.3], items: [-.055, .055].map((d, i) => still(w.put(n, g, TX + Math.sin(a + d) * 4.16, 1.115, TZ + Math.cos(a + d) * 4.16, a + i * .7, 1.25))) }; });
  yield;
  // ---- where one can walk ----
  for (let q = -8.6; q < 13.6; q += .8) box(-9, Math.min(leftX(q), leftX(q + .8)) + .40, q, q + .8, 99); box(-9, -3.05, 13.55, 18, 99); box(3.05, 8, 13.55, 18, 99); box(8, 16, 13.75, 18, 99);
  box(-3.7, 3.7, -9.4, TZ + 2.6, 99); box(-2.9, 2.9, -9, TZ + 3.4, 99); box(-1.7, 1.7, -9, TZ + 4.1, 99); box(4.95, 9.9, -9.5, -4.95, 99); // bar, green block
  for (let i = 0; i < N1; i++) { const a = ZF - i * TREAD, b = ZT + i * TREAD; box(7.1, 8.38, a - TREAD, a, (i + 1) * RISE); box(8.46, 9.76, b, b + TREAD, H1 + (i + 1) * RISE); }
  box(6.2, 9.8, -4.95, ZT, H1); box(8.4, 9.95, ZF, 7.45, H2); box(9.86, 15.8, -8, 7.45, H2);
  box(7.02, 7.1, ZT, ZF, 99); box(8.38, 8.46, ZT + .02, ZF, 99); box(6.12, 6.2, -4.95, ZT + .05, 99); box(6.12, 9.86, -5.05, -4.95, 99); box(6.12, 7.1, ZT, ZT + .06, 99); box(9.76, 9.86, -8, ZF, 99); box(9.8, 15.8, -8.1, -7.95, 99); box(15.75, 15.9, -8, 7.5, 99); box(8.36, 15.8, 7.42, 7.54, 99); box(8.36, 8.44, ZF, 7.5, 99); box(6.2, 7.02, -3, ZF - .5, 99);
  for (const [x, q] of [[8.5, 8.1], [15.3, 8.1], [8.5, 13.6]]) box(x - .25, x + .25, q - .25, q + .25, 99); for (const s of [-1, 1]) box(s * 2.5 - .22, s * 2.5 + .22, 15.4, 15.8, 99);
  // ---- green ----
  const L1 = [], L2 = [], L3 = [], L4 = [], iv = (L, x, y, q, r, s) => L.push(['ivy' + Math.floor(rnd(0, 2.99)), x, y, q, r, s * rnd(.97, 1.06)]), wall = (L, x0, z0, x1, z1, y0, y1, r, s) => { const len = Math.hypot(x1 - x0, z1 - z0), nx = Math.max(1, Math.round(len / (1.65 * s))), ny = Math.max(1, Math.round((y1 - y0) / (1.6 * s))); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const f = (i + .5) / nx; iv(L, x0 + (x1 - x0) * f, y0 + (y1 - y0) * j / ny, z0 + (z1 - z0) * f, r, s); } };
  wall(L1, 10.55, -4.3, 10.55, 5.3, 0, 7.6, -PI / 2, 1.75); wall(L1, 9.95, -7.9, 9.95, -4.4, 4.5, 7.8, -PI / 2, 1.5); wall(L1, 5.3, -9.4, 5.3, -4.5, .1, 4.7, -PI / 2, 1.3); wall(L1, 5.3, -4.4, 9.8, -4.4, .2, 3.7, 0, 1.5); // beside the stairs and the bar
  for (let i = 0; i < 9; i++) L1.push(['hedge', 5.9 + (i % 3) * 1.6, 4.45, -9 + Math.floor(i / 3) * 1.9, i * 1.7, 1.25]); for (const [x, q, s] of [[5.1, -4.3, .8], [6.6, -2.2, 1], [6.7, -.6, .9], [6.85, 1.0, .8], [6.9, 2.6, .8], [6.95, 4.1, .7]]) L1.push(['hedge', x, 0, q, q, s]);
  for (const [n, x, q, s] of [['monstera', 6.5, -3.4, 1.2], ['monstera', 6.6, 1.8, 1], ['elephantear', 6.7, .2, 1.2], ['fern', 6.8, 3.4, 1.1], ['areca', 8.9, -1.0, 1.3], ['banana', 9.0, 2.2, 1.2], ['monstera', 8.0, -3.9, 1.2], ['monstera', 5.4, -4.0, 1]]) L1.push([n, x, 0, q, q * 3, s, 1, -.25]);
  for (const [x, y, q, r, s] of [[5.2, .9, -8.6, -PI / 2, 1], [5.15, .8, -7.2, -PI / 2, 1.05], [5.2, 1.0, -5.6, -PI / 2, 1], [9.8, 4.6, -7.2, -PI / 2, .9], [9.8, 4.4, -5.4, -PI / 2, 1], [10.12, 3.4, -2.2, -PI / 2, 1.1], [10.12, 3.6, .6, -PI / 2, 1.1], [10.12, 3.3, 3.2, -PI / 2, 1.1]]) L1.push(['creepC', x, y - .4, q, r, s, .9, .5]);
  wall(L2, 9.9, 7.52, 15.7, 7.52, 0, 7.7, 0, 1.8); wall(L2, 8.4, 7.5, 9.9, 7.5, 0, 7.4, 0, 1.45); wall(L4, -8, 13.78, -3.2, 13.78, 0, 2.9, PI, 1.5); wall(L4, 3.2, 13.78, 8.2, 13.78, 0, 2.9, PI, 1.5); wall(L4, -3.08, 18, -3.08, 14, 0, 3.2, PI / 2, 1.7); wall(L4, 3.08, 14, 3.08, 18, 0, 3.2, -PI / 2, 1.7); wall(L4, -3, 17.9, -1.7, 17.9, 0, 3.2, PI, 1.5); wall(L4, 2.0, 17.9, 3.1, 17.9, 0, 3.2, PI, 1.0);
  for (let i = 0; i < 8; i++) { const s = i < 4 ? -1 : 1; L4.push(['hedge', s * (3.7 + (i % 4) * 1.3), 2.75, 14, i, 1.1]); } for (const [x, q, y] of [[-2.7, 15.4, 1.35], [-1.9, 15.7, 1.9], [-1.15, 15.3, 2.25], [1.15, 15.7, 2.3], [1.95, 15.3, 1.8], [2.7, 15.6, 1.3], [0, 15.1, 2.85], [-.5, 15.9, 2.75], [.55, 15.8, 2.8]]) L4.push([y < 1.7 ? 'creepB' : 'creepB', x, y, q, x * .3, 1, (3.5 - y) / 1.9, 1]);
  const EDGL = [[8.8, 3.6, 15.3], [8.4, 3.6, 14], [7.9, 3.9, 12.7], [7.4, 4.6, 11.1], [7, 6.2, 9.6], [6.6, 7.8, 8.3], [6.3, 9.3, 7.1], [6, 10.1, 5.8], [5.7, 10.9, 3.8], [5.5, 11.5, 1.1], [5.4, 12.2, -2.6], [5.5, 12.6, -5.8], [5.2, 12.9, -9.5], [4.7, 13, -12.3]], hang = (L, x, y, q, H, r) => { const n = H > 3.6 ? 'creepC' : H > 2.3 ? 'creepA' : 'creepB', h = { creepA: 3, creepB: 1.9, creepC: 4.4 }[n]; L.push([n, x, y - H, q, r, 1.15, H / h / 1.15, 1]); };
  EDGL.forEach(([x, y, q], i) => { const H = i < 4 ? 1.1 + (i % 2) * .5 : i < 8 ? 2.2 + (i % 3) * .8 : 2.6 + (i * 7 % 4) * .5; hang(i < 7 ? L2 : L3, x + .1, y + .1, q, H, -PI / 2 + .2 * i); if (i > 3 && i < 13) { const n = EDGL[i + 1], m = i < 7 ? L2 : L3; hang(m, (x + n[0]) / 2 + .1, (y + n[1]) / 2 + .1, (q + n[2]) / 2, H * .7, -PI / 2 - .3); } });
  [[15.9, 3.9, 13], [16.3, 4.6, 10.6], [16.4, 6, 8.8]].forEach(([x, y, q], i) => hang(L2, x - .6, y + .2, q, 1.5 + i * .3, -PI / 2)); for (const [x, q, h, L] of [[8.5, 8.1, 9.2, L2], [15.3, 8.1, 8, L2], [8.5, 13.6, 4.7, L2], [15.3, 13.6, 4.5, L2]]) for (let y = 0; y < h - 1; y += 3.9) L.push(['winding', x, y, q, y, 1, Math.min(1, (h - y) / 4)]); for (const [x, q] of [[15.45, -7.6], [15.45, 1.2]]) L3.push(['winding', x, H2, q, 0, 1, 1.1]); for (const s of [-1, 1]) L4.push(['winding', s * 2.5, 0, 15.6, s, .9, .95]);
  const pots = [[-7.0, 11.6, 'areca', 1.2], [7.2, 12.7, 'areca', 1.15], [-7.2, 5.9, 'monstera', 1], [-4.1, -5.6, 'fern', 1], [9.2, 8.6, 'monstera', 1.1], [14.7, 8.5, 'monstera', 1.1], [-3.9, 12.9, 'fern', 1.2], [3.8, 12.8, 'monstera', 1.1], [9.3, 12.9, 'fern', 1.1]], up = [[15.1, 6.7, 'monstera', 1.1], [15.1, 2.3, 'monstera', 1], [15.1, -7.2, 'areca', .95], [15.1, .9, 'fern', 1]]; w.scatter('bpot', g, [...pots.map(a => [a[0], 0, a[1], a[0], 1]), ...up.map(a => [a[0], H2 + .03, a[1], a[0], .9])], true, false); for (const [x, q, n, s] of pots) { (q > 12 && x < 5 ? L4 : L2).push([n, x, .52, q, x * 3, s, 1, -.25]); box(x - .36, x + .36, q - .36, q + .36, 99); } for (const [x, q, n, s] of up) { L3.push([n, x, H2 + .5, q, x * 3, s, 1, -.25]); box(x - .34, x + .34, q - .34, q + .34, 99); }
  grow(w, g, 'green1', L1); yield; grow(w, g, 'green2', L2); grow(w, g, 'green3', L3); grow(w, g, 'green4', L4); yield;
  // ---- the city far below ----
  const red = []; { const c = new THREE.Group(); c.position.y = -135; g.add(c); const { bld, done } = w.builder(c, { never: (x, z) => Math.hypot(x, z) < 40 ? '' : (x > 25 ? 'E' : x < -25 ? 'W' : '') + (z > 25 ? 'S' : z < -25 ? 'N' : ''), high: 148 }); bld(4, 2, 21, 133.4, 31, 0, 1); for (let i = 0; i < 170; i++) { const a = rnd(0, TAU), r = 60 + 620 * Math.pow(rnd(), .8), x = Math.sin(a) * r, q = Math.cos(a) * r; if (Math.abs((x + 150) * .7 - (q + 420) * .71) < 50) continue; const sun = Math.abs(Math.atan2(-x, -q) - .27) < .22, tall = !sun && rnd() > .74, h = Math.min(sun ? 92 : 162, rnd(14, 52) + (tall ? rnd(34, 105) : 0)); if (Math.hypot(x, q) < 95 && h > 110) continue; bld(x, q, rnd(14, 30), h, rnd(14, 28), i % 2); if (h > 118) red.push([x, h - 134 + 1.5, q]); } done(); w.floor(c, 0, 0, 2600, 2600, null, 1, 0, { color: '#6c6672' }); const rv = new THREE.Mesh(new THREE.PlaneGeometry(2200, 84).rotateX(-PI / 2).rotateY(-.79), w.waterLo.material); rv.position.set(-150, .6, -420); rv.userData.live = true; c.add(rv); }
  red.push([-88 + 5, 31.6, -88]); const CL = cityLights(g, rnd, red);
  w.stamps(z, [[13.6, 0, 11.9], [-6.9, 0, 10.1], [13.4, H2, -7.0]]);

  // ---- the evening ----
  const LT = [40, 26, 26, 20, 13, 17], WARM = [16, 9, 9, 7, 15, 9], hour0 = 17.66, lampC = new THREE.Color(), avg = new THREE.Color(), blue = C('#101c4c'), far = C('#3c3f86'), warm = C('#ffd7a8'); let k0 = 0, wake = 0, shown = false; z.dusk = 0; z.tune = null; z.sink = 0;
  z.hour = h => { const d = z.dusk; return mixn(hour0 + clamp((h - 18) * .9, 0, .24), 19.25, smooth(0, .92, d)); }; // the light of the evening runs by itself: golden until the photo, then dusk
  z.tone = (w, h) => { const d = z.dusk, s = (h - 18.35) / .16; w.sun.intensity *= 1 - .98 * Math.exp(-s * s); z.sink = smooth(17.95, 18.34, h) * .17; const on = U.on.value, u = w.skyU, q = smooth(.35, 1, d);
    avg.setRGB(0, 0, 0); for (const c of HUE) { avg.r += c.x / 6; avg.g += c.y / 6; avg.b += c.z / 6; } w.hemi.color.lerp(avg, .30 * on); w.hemi.groundColor.lerp(avg, .42 * on); w.hemi.intensity *= 1 + .35 * smooth(0, .3, w.night) * (1 - on) + (1.05 * clamp(.46 / Math.max(.05, avg.r * .3 + avg.g * .59 + avg.b * .11), 1, 1.9) + .1) * on; w.exposure *= 1 + .10 * on;
    if (q > 0) { u.top.value.lerp(blue, .55 * q); u.hor.value.lerp(far, .6 * q); u.opp.value.lerp(blue, .5 * q); for (let i = 0; i < 3; i++) { const c = i ? i > 1 ? 'b' : 'g' : 'r'; AIR[i] = mixn(AIR[i], far[c] * .55, .75 * q); AIR[4 + i] = mixn(AIR[4 + i], blue[c], .7 * q); } }
    U.day.value.set(w.hemi.color.r, w.hemi.color.g, w.hemi.color.b).multiplyScalar(w.hemi.intensity * .5); CL.n.value = clamp(smooth(.3, 1, w.night), 0, 1); };
  // a second bear finds its way up the stairs: it walks where the first one has walked
  const TR = new Float32Array(3 * 96); let tn = 0, tf = 0, lead = null; const way = [0, 0, 0]; z.lead = () => way[2] < 0 ? null : way;
  const trail = (a, f) => { const A = a.l, F = f.l; if (lead !== a) { lead = a; tn = tf = 0; } const i = (tn - 1) % 96 * 3; if (!tn || Math.hypot(A.x - TR[i], A.z - TR[i + 2]) > .32) { const j = tn % 96 * 3; TR[j] = A.x; TR[j + 1] = A.y; TR[j + 2] = A.z; tn++; if (tn - tf > 95) tf = tn - 95; }
    way[2] = -1; if (A.y < .25 && F.y < .25) { tf = tn; return; } const d = Math.hypot(A.x - F.x, A.z - F.z), dy = Math.abs(A.y - F.y); if (d < 1.5 && dy < .8) { tf = Math.max(tf, tn - 4); way[0] = way[1] = 0; way[2] = 0; return; }
    while (tf < tn - 1) { const j = tf % 96 * 3; if (Math.hypot(TR[j] - F.x, TR[j + 2] - F.z) < .42) tf++; else break; } const j = tf % 96 * 3, dx = TR[j] - F.x, dz = TR[j + 2] - F.z, l = Math.hypot(dx, dz) || 1; if (l > 2.6 || Math.abs(TR[j + 1] - F.y) > 1.2) { tf = Math.max(tf, tn - 5); const q = tf % 96 * 3; F.set(TR[q], TR[q + 1], TR[q + 2]); return; } way[0] = dx / l; way[1] = dz / l; way[2] = clamp((tn - tf) * .32 * 2.4, 2.6, 8.4); };
  const keep = b => { const l = b.l, r = b.scale > .8 ? .36 : .23; if (l.y < 1.6) { const a = leftX(l.z) + .42 + r; if (l.x < a) l.x = a; if (l.x < 7.02 && l.z < 5.2) { const c = rightX(l.z) - r; if (l.x > c) l.x = Math.max(a, c); } const dx = l.x - TX, dz = l.z - TZ, d = Math.hypot(dx, dz), R = BAR + r; if (d < R && l.x < 5) { l.x = TX + dx / d * R; l.z = TZ + dz / d * R; } } };
  z.play = (dt, api) => {
    const id = api.step.id, dark = id !== 'drinks3' && id !== 'sunset3', t = api.T(); if (!shown || !dark && z.dusk) { shown = true; if (!dark) z.dusk = wake = 0; for (const p of cheer) p.dance = false; k0 = 0; }
    if (dark && z.dusk < 1) { z.dusk = Math.min(1, z.dusk + dt / 4); api.S.clock = Math.max(api.S.clock, mixn(1092, 1122, z.dusk)); } z.capT = dark ? 1150 : 1092; const d = z.dusk; if (d > .5) wake += dt; if (d > .62 && !k0) { k0 = 1; for (const p of cheer) p.dance = true; api.play('task'); } z.tune = d > .45 ? 'neon' : null;
    const on = smooth(.42, .95, d); U.on.value = on; U.t.value = t % 3600; colours(wake, on); CL.h.value = w.renderer.domElement.height; U.px.value = 2 * Math.tan(api.camera.fov * PI / 360) / CL.h.value;
    for (let i = 0; i < 6; i++) { const a = z.lights[i], l = w.lights[i]; a[3] = mixn(WARM[i], LT[i], on); hueAt(a[0], a[2] + .01, lampC); if (i === 4) lampC.lerp(warm, .65); l.color.copy(warm).lerp(lampC, on * (i === 5 ? .7 : .92)); }
    const e = g.userData.edge; if (e) { avg.setRGB((HUE[0].x + HUE[1].x) / 2, (HUE[0].y + HUE[1].y) / 2, (HUE[0].z + HUE[1].z) / 2); e.emissive.set('#dfe8ff').lerp(avg, .65 * on); }
    keep(api.big); keep(api.cub); trail(api.act, api.fol); return false;
  };
}
// models of this place: the greens share the leaves' own material, the rest goes into the one material of the place
export function kitBar(w, root) { w.prepKit({ traverse: f => root.traverse(o => { if (o.isMesh && o.material.name === 'flora') o.material = floraMat(); else f(o); }) }, {}); for (const o of [...root.children]) w.kit.add(o); }
