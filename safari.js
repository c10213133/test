import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './paint.js';
import { adopt, Herd } from './nature.js';
import { LITE } from './gpu.js';
// The open safari park of day 3, as one sees it from the car: a pale gravel track, trodden earth with hay and strips of grass, a wood with bamboo palings close
// all round, herds close to the road, giraffes that bend down to the visitors, ponds full of birds, and the big cats behind a double gate.
// Models: build_safari.py -> safari.json. day3.js owns the track, the crossings and the drive; this file dresses it and moves the rest.
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function kitSafari(w, root) {
  const m = paint(new THREE.MeshStandardMaterial({ name: 'park', vertexColors: true, roughness: .74, side: THREE.DoubleSide }), 'skin', { scale: .6, bump: .003 });
  root.traverse(o => { if (o.isMesh && o.material.name === 'park') o.material = m; }); adopt(w.kit, root);
}
// the colours of the ground, shared by the earth and the grass that grows on it: [r, g, b (linear), how high the grass stands]
const C = h => new THREE.Color(h), GA = C('#86a045'), GB = C('#a9a556'), GC = C('#5d8638'), GD = C('#b99a70'), q = C('#fff');
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const BARE = []; // [x, z, radius] trodden places: racks, gates, resting places
export function soil(x, y, t) { // t: metres from the middle of the track
  const k = no(x * .035 + 9, y * .035), e = no(x * .11, y * .11 + 5), f = no(x * .33 + 3, y * .33); q.copy(GA).lerp(GB, sm(.35, .8, k)).lerp(GC, sm(.45, .85, e) * .55);
  let b = sm(.36, .55, no(x * .06 + 31, y * .06 + 7) * .75 + f * .25) * .92; for (const a of BARE) b = Math.max(b, sm(a[2] * 1.15, a[2] * .55, Math.hypot(x - a[0], y - a[1]) + (f - .5) * 2.4)); b = Math.max(b, sm(13, 5, t + (f - .5) * 5 + (e - .5) * 9) * .95);
  q.lerp(GD, b * .85); return [q.r, q.g, q.b, (1 - b) * (.42 + .5 * k)];
}
// ---- track, ponds and the wood round the park: three things that want soft edges, drawn by the pixel over very few triangles ----
// One small picture of noise that repeats (r, g: clouds, b: pebbles and leaves), made here, with all its smaller sizes.
let NT = null;
function noiseTex() {
  if (NT) return NT; const n = 128, D = new Uint8Array(n * n * 4), wr = (x, y, m, k) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash((a + m) % m + k * 17, (b + m) % m + k * 31); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const st = v => 255 * clamp((v - .5) * 1.5 + .5, 0, 1); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n, b = y / n, f = k => wr(a * 5, b * 5, 5, k) * .5 + wr(a * 11, b * 11, 11, k + 1) * .3 + wr(a * 23, b * 23, 23, k + 2) * .2; D.set([st(f(1)), st(f(5)), st(wr(a * 26, b * 26, 26, 9) * .55 + wr(a * 58, b * 58, 58, 10) * .45), 255], (y * n + x) * 4); }
  NT = new THREE.DataTexture(D, n, n); NT.wrapS = NT.wrapT = THREE.RepeatWrapping; NT.magFilter = THREE.LinearFilter; NT.minFilter = THREE.LinearMipmapLinearFilter; NT.generateMipmaps = true; NT.anisotropy = 4; NT.needsUpdate = true; return NT;
}
// the track (one ribbon) and the ponds: [x, z, radius, mud: 1 | algae: 0]. Both lie on the ground, their edges fade into it
export function ways(w, g, TR, ponds) {
  const P = [], K = [], I = [], n = LITE ? 300 : 360, W = 5.6; for (let i = 0; i <= n; i++) { const s = i / n * TR.L; for (const e of [-1, 1]) { TR.at(s, e * W); P.push(TR.X, .02, TR.Z); K.push(e * W, s, 0, 0); } if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  for (const [x, z, r, mud] of ponds) { const o = P.length / 3, R = r * 1.5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + a * R, .03, z + b * R * .7); K.push(a * 1.5, b * 1.5, 1 + mud, r); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); G.setAttribute('wk', new THREE.Float32BufferAttribute(K, 4)); G.setIndex(I);
  const m = new THREE.MeshStandardMaterial({ name: 'ways', roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.userData.own = true; const c = h => { const q = C(h); return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`; };
  m.onBeforeCompile = q => { q.uniforms.uN = { value: noiseTex() };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wk;varying vec4 vK;varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=wk;vW=position.xz;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uN;varying vec4 vK;varying vec2 vW;float wR;').replace('#include <color_fragment>', `
      vec3 a_=texture2D(uN,vW*.021).rgb,b_=texture2D(uN,vW*.13+.37).rgb,d_=texture2D(uN,vW*.47).rgb;vec3 c_;float o_;wR=1.;
      if(vK.z<.5){float x_=vK.x+(a_.r-.5)*.5,e_=4.35+(b_.r-.5)*1.7+(d_.b-.5)*.9;o_=1.-smoothstep(e_-1.3,e_+.35,abs(vK.x));
        c_=mix(${c('#c6ad86')},${c('#a99878')},smoothstep(.3,.7,a_.g));c_=mix(c_,${c('#d8c49e')},smoothstep(.45,.75,b_.g)*.5);
        float r_=abs(abs(x_)-.86),t_=exp(-r_*r_*7.)*(.35+.75*b_.r);c_*=1.-.42*t_;c_=mix(c_,${c('#8f8a55')},exp(-x_*x_*9.)*smoothstep(.42,.75,b_.b+.25*(a_.r-.5))*.6);
        c_=mix(c_,${c('#a88a5e')},smoothstep(2.6,4.4,abs(x_))*.6);c_*=.84+.32*d_.b;}
      else{float l_=length(vK.xy)*(1.+(a_.r-.5)*.34)+(b_.r-.5)*.16,m_=step(1.5,vK.z);o_=1.-smoothstep(1.10,1.42,l_+(d_.b-.5)*.12);
        vec3 u_=mix(${c('#8d7450')},${c('#5f4a31')},smoothstep(1.25,1.0,l_))*(.8+.4*d_.b);float w_=1.-smoothstep(.985,1.03,l_);
        float g_=smoothstep(.34,.52,b_.g*.55+a_.g*.45+smoothstep(.55,1.,l_)*.22);vec3 v_=mix(${c('#4d5a35')},mix(${c('#889b45')},${c('#b4bc68')},d_.r)*(.82+.3*d_.b),g_);v_=mix(v_,mix(${c('#5a432c')},${c('#7a5e3f')},b_.r),m_);
        c_=mix(u_,v_,w_);wR=mix(1.,mix(.16,.85,mix(g_,.75,m_)),w_);}
      diffuseColor=vec4(c_,o_);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wR;'); }; m.customProgramCacheKey = () => 'ways';
  const o = new THREE.Mesh(G, m); o.receiveShadow = true; o.userData.live = true; o.frustumCulled = false; o.renderOrder = -3; g.add(o);
}
// ---- the wood that closes the park off: strips that stand round it one behind the other. The pixel cuts out crowns and trunks, lights the
// crowns from above and lets the haze thicken from strip to strip and towards the ground; the nearest strips have bamboo palings at the foot
export function treeline(w, g, TR) {
  const P = [], K = [], I = []; let sd = 0; const strip = (L, h, haze, pale, y0 = -.4) => { sd++; let u = sd * 37.3; const o = P.length / 3; L.forEach(([x, z, f = 1, pl = 1], i) => { if (i) u += Math.hypot(x - L[i - 1][0], z - L[i - 1][1]); const p = pale ? .45 + .5 * pl : 0; P.push(x, y0, z, x, y0 + h, z); K.push(u, 0, haze, h * f, u, h, haze, h * f); PL.push(p, p); if (i) { const k = o + i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); }, PL = [];
  const oval = (r, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI * 2; return [Math.cos(t) * r, -55 + Math.sin(t) * r * .84]; });
  strip(oval(214, 48), 25, .78, 0, -2); strip(oval(172, 56), 17, .56, 0, -1);
  // where the track bends, the strip at its side would fold over itself: those points are left out and the ends joined; a wide gap ends the strip, low and without paling
  const round = (R, ring) => { const n = R.length; for (let k = 0; k < 7; k++) { const Q = R.map(p => [p[0], p[1]]); for (let i = ring ? 0 : 1; i < n - (ring ? 0 : 1); i++) for (const j of [0, 1]) R[i][j] = Q[i][j] * .5 + (Q[(i + n - 1) % n][j] + Q[(i + 1) % n][j]) * .25; } }; // no sharp corners
  const belt = (off, ds, h, haze, pale) => { let R = []; const end = () => { const n = R.length; if (n > 6) { round(R, 0); for (const [i, k] of [[0, .12], [1, .5], [2, .8]]) for (const j of [i, n - 1 - i]) { R[j][2] *= k; if (i < 2) R[j][3] = -.9; } strip(R, h, haze, pale); } R = []; }, add = p => { const l = R[R.length - 1]; if (l && Math.hypot(p[0] - l[0], p[1] - l[1]) > 16) end(); R.push(p); };
    for (let s = 0; s < TR.L - .1; s += ds) { const e = Math.min(s, TR.L - s), o = off > 0 ? off + 9 * sm(46, 22, e) : off, t = TR.at(s, o), x = t.X, z = t.Z; if (off < 0 && s > 100 && s < 240) continue; /* the narrow bay inside stays open */ if (TR.dist(x, z) > Math.abs(o) - 1.2) add([x, z, .82 + .3 * hash(s, off), s > 146 && s < 226 ? -.9 : 1]); }
    if (R.length && Math.hypot(R[0][0] - R[R.length - 1][0], R[0][1] - R[R.length - 1][1]) < 16) { round(R, 1); R.push([...R[0]]); strip(R, h, haze, pale); } else end(); };
  const D = TR.L / 112; belt(46, D, 14.5, .34, 0); belt(-42, D, 13, .32, 0); belt(33, D, 10.5, .14, 1); belt(-31, D, 9.5, .14, 1);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('tk', new THREE.Float32BufferAttribute(K, 4)); G.setAttribute('tp', new THREE.Float32BufferAttribute(PL, 1)); G.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ name: 'wood', transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.userData.own = true; const c = h => { const q = C(h); return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`; };
  m.onBeforeCompile = q => { q.uniforms.uN = { value: noiseTex() };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tk;attribute float tp;varying vec4 vT;varying float vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=tk;vP=tp;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uN;varying vec4 vT;varying float vP;').replace('#include <color_fragment>', `
      vec2 p_=vT.xy;float h_=vT.w,y_=p_.y/h_;vec3 a_=texture2D(uN,vec2(p_.x*.0071,.13)).rgb,b_=texture2D(uN,vec2(p_.x*.031,.61)).rgb,l_=texture2D(uN,p_*vec2(.052,.075)).rgb,l2=texture2D(uN,(p_+vec2(.35,.75))*vec2(.052,.075)).rgb,s_=texture2D(uN,p_*.17).rgb;
      float t_=.50+.22*a_.r+.26*b_.g+.10*(l_.r-.5)+.07*(s_.b-.5),fw=max(fwidth(y_)*1.2,.012),o_=smoothstep(t_+fw,t_-fw,y_)*smoothstep(.26,.52,fwidth(p_.y)/max(fwidth(p_.x),1e-5));
      float k_=clamp(.42+(l_.r-l2.r)*2.6+(y_/t_-.6)*.55+(s_.b-.5)*.55,0.,1.);vec3 g_=mix(${c('#1f3319')},mix(${c('#4d6f2c')},${c('#7b8f3a')},a_.g),k_);g_=mix(g_,${c('#a9b75c')},smoothstep(.72,1.,k_)*.55);
      float d_=smoothstep(.34,.10,y_-.10*l_.g);vec3 u_=mix(${c('#26321d')},${c('#54662f')},smoothstep(.45,.75,s_.b)*.8);float tr=smoothstep(.60,.70,texture2D(uN,vec2(p_.x*.11,.37+p_.y*.004)).b);u_=mix(u_,${c('#8a7a5e')},tr*.55*step(.05,y_));g_=mix(g_,u_,d_);
      float n_=p_.x/.21,i_=floor(n_),f_=n_-i_,r_=fract(sin(i_*12.9898)*43758.5453),ph=vP*2.35+(r_-.5)*.34,fd=smoothstep(.9,.25,fwidth(n_)),q_=step(.02,vP)*smoothstep(ph+.03,ph-.03,p_.y-.4);
      vec3 z_=mix(${c('#7d6644')},${c('#c2a878')},mix(.5,r_,fd))*mix(.86,.45+.85*sin(3.1416*f_),fd)*(.62+.38*smoothstep(.3,1.6,p_.y))*(1.-.35*(smoothstep(.06,.0,abs(p_.y-1.0))+smoothstep(.06,.0,abs(p_.y-2.1))));g_=mix(g_,z_,q_);o_=max(o_,q_);
      float e_=smoothstep(1.,.0,y_);g_=mix(g_,${c('#c3cfae')},clamp(vT.z*(.72+.42*e_),0.,.93));if(o_<.01)discard;diffuseColor=vec4(g_,o_);`); }; m.customProgramCacheKey = () => 'parkwood';
  const o = new THREE.Mesh(G, m); o.userData.live = true; o.frustumCulled = false; o.renderOrder = -2; g.add(o);
}
export const GATES = [316, 331, 380]; // metres along the track: into the lock, out of it to the cats, out again
const OUT = 30, INN = -23; // how far the cats' ground reaches to both sides of the track
// ---- everything that stands. A(s, off) -> [x, z, yaw] on the track, off metres to the right of the driving direction ----
export function park(w, g, z, TR, A, herds, { SP, SP2, LR }) {
  const at = (s, off, dy = 0, k = 1) => { const t = A(s, off); return [t[0], 0, t[1], t[2] + dy, k]; }, text = (o, t, y, h, bg, d = .06) => { const c = Math.cos(o[3]), s = Math.sin(o[3]); w.sign(g, t, o[0] + s * d, y, o[2] + c * d, h, { bg, r: o[3], glow: .22 }); };
  // the way in, with the name of the place
  const E = at(16, 0); w.put('pkgate', g, E[0], 0, E[2], E[3], 1, false); text([...E.slice(0, 3), E[3] + PI], 'Safari Park', 3.72, .56, '#7a5230', .97); text(E, 'See you again', 3.72, .5, '#7a5230', .97);
  // ---- the cats' ground: fence on both sides, two gates to go in, one to go out
  const F = [], run = (P) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const u = (k + .5) / n; F.push([a[0] + dx * u, 0, a[1] + dy * u, Math.atan2(-dy, dx), l / n / 4]); } } };
  const [G0, G1, G2] = GATES, row = (s, o0, o1) => { const a = A(s, o0), b = A(s, o1); return [[a[0], a[1]], [b[0], b[1]]]; }, side = off => { const P = []; for (let s = G1; s <= G2 + .1; s += (G2 - G1) / 8) { const t = A(s, off); P.push([t[0], t[1]]); } return P; };
  run(side(OUT).reverse()); run(side(INN)); run(row(G1, INN, -5)); run(row(G1, 5, OUT)); run(row(G2, OUT, 5)); run(row(G2, -5, INN)); for (const o of [-6.2, 6.2]) { const P = []; for (let s = G0; s <= G1 + .1; s += 5) { const t = A(s, o); P.push([t[0], t[1]]); } run(o < 0 ? P : P.reverse()); } run(row(G0, 13, 5)); run(row(G0, -5, -13));
  w.scatter('pkfence', g, F, true, false);
  z.gates = [16, ...GATES].map(s => A(s, 0));
  const leaf = []; GATES.forEach((s, i) => { const t = at(s, 0); w.put('pkgate', g, t[0], 0, t[2], t[3], 1, false); text([...t.slice(0, 3), t[3] + PI], i < 2 ? ['Big cats ahead', 'Keep your paws inside'][i] : 'Thank you, drive on', 3.72, .5, ['#a5432a', '#a5432a', '#55683c'][i], .97);
    const o = new THREE.Group(); o.position.set(t[0], 0, t[2]); o.rotation.y = t[3]; g.add(o); const L = [w.put('pkleaf', o, 0, 0, .12), w.put('pkleaf', o, 0, 0, .12, PI)]; for (const l of L) l.userData.rig = true; o.userData.live = false; leaf.push({ s, L, k: 0 }); });
  const T0 = at(337, 8.6, .4); w.put('pktower', g, T0[0], 0, T0[2], T0[3], 1, false); const r1 = w.person(g, T0[0], T0[2], T0[3] - 2.2, { job: 'ranger', act: 'hips', seed: 7, lift: 0 }, 3.55); r1.turned = false;
  const PL = [at(357, 11.5, PI / 2 + .2), at(366, -11, -.5)]; for (const p of PL) w.put('pkplat', g, p[0], 0, p[2], p[3], 1, false); const CG = at(362, -6.8, .05); w.put('pkcage', g, CG[0], 0, CG[2], CG[3], 1, false);
  // tigers: two asleep on their platform, one by the rock, three that walk their rounds; lionesses on their feet round the pride
  const Y = 1.34; const lie = [[PL[0][0], Y, PL[0][2], PL[0][3] + .5, 1], [PL[1][0] - .3, Y, PL[1][2] + .2, PL[1][3] + 2.0, .95], at(349, -9.5, 1.3), at(373, 8.8, -1.9, .92)]; herds.tigerlie = new Herd(w, g, 'tigerlie', lie);
  const loops = [[at(341, -7.4), at(356, -8.6), at(357, -16), at(342, -15)], [at(352, 20), at(368, 9), at(376, 16), at(362, 24)], [at(369, -8.5), at(376, -9), at(375, -17), at(367, -18)]].map((P, i) => ({ P, v: .85 + i * .12, u: i * 9 })); herds.tiger = new Herd(w, g, 'tiger', [...loops.map(l => l.P[0]), at(344, -17, .8), at(371.5, 14, -1.2)]);
  const lw = [{ P: [at(338, 9.5), at(351, 7.6), at(352, 11), at(339, 13)], v: .8, u: 3 }]; herds.lionessw = new Herd(w, g, 'lionessw', [lw[0].P[0], [LR[0] + Math.cos(LR[2]) * 4.2, 0, LR[1] - Math.sin(LR[2]) * 4.2, LR[2] + .4, 1.05], at(360.4, -5.1, .35, .95), at(364.6, -4.9, PI - .3, .95)]);
  { const c = Math.cos(CG[3]), s = Math.sin(CG[3]), k = w.person(g, CG[0] - s * 1.0, CG[2] - c * 1.0, CG[3] + 1.2, { job: 'ranger', act: 'hips', seed: 23, lift: 0 }, .76); k.turned = false; }
  for (const l of [...loops, ...lw]) { l.L = [0]; l.P.forEach((p, i) => { const n = l.P[(i + 1) % l.P.length]; l.L.push(l.L[i] + Math.hypot(n[0] - p[0], n[2] - p[2])); }); }
  const stroll = (h, i, l, t) => { const len = l.L[l.P.length], s = (t * l.v + l.u) % len; let k = 0; while (k < l.P.length - 1 && l.L[k + 1] <= s) k++; const n = l.P.length, a = l.P[k], b = l.P[(k + 1) % n], c = l.P[(k + 2) % n], u = (s - l.L[k]) / (l.L[k + 1] - l.L[k]), y0 = Math.atan2(b[0] - a[0], b[2] - a[2]), y1 = Math.atan2(c[0] - b[0], c[2] - b[2]), e = sm(.72, 1, u) * .5, d = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)), p = l.P[(k + n - 1) % n], y9 = Math.atan2(a[0] - p[0], a[2] - p[2]), d2 = Math.atan2(Math.sin(y9 - y0), Math.cos(y9 - y0)), e2 = sm(.28, 0, u) * .5; h.set(i, a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u, y0 + d * e + d2 * e2, 1, 1); };
  // birds on the ponds: pelicans sit on the water and stand on the bank
  const PE = []; for (const [c, r, n] of [[SP, 9, 9], [SP2, 8, 6]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + 1, wet = i % 3 !== 2, k = wet ? .25 + .5 * hash(i, 3) : 1.12; PE.push([c[0] + Math.cos(a) * r * k, wet ? -.27 : 0, c[1] + Math.sin(a) * r * .7 * k, a * 2.1, 1.1 + .15 * hash(i, 5)]); } herds.pelican = new Herd(w, g, 'pelican', PE);
  const MA = []; for (const [c, y, n] of [[SP, .3, 7], [SP2, -.5, 6]]) { w.put('pkperch', g, c[0], 0, c[1], y, 1, false); const a = Math.cos(y), b = Math.sin(y), on = (x, z) => [c[0] + a * x + b * z, c[1] - b * x + a * z]; for (let i = 0; i < n; i++) { const top = i < 4, p = on(top ? -1.35 + .85 * i : (i - 4) * 1.5 - 5.2, top ? (i % 2 ? .4 : -.45) : 3.6 + .6 * hash(i, y)); MA.push([p[0], top ? 1.1 : -.12, p[1], i * 2.1 + y, .95 + .15 * hash(i, 8)]); } } herds.marabou = new Herd(w, g, 'marabou', MA);
  // straw roofs on steel posts for the giraffes, lower ones for zebras and deer; hay on the ground
  w.scatter('pkshade', g, [at(116.8, 13.2), at(123.2, 15.6, 1), at(121.5, 21.5, 2), at(114.6, 19.6, 3), at(129.6, 16.6, 4), at(43, -13.6, 1, .66), at(36.6, -16.6, 2, .66), at(180.6, 14.6, 3, .66), at(424, -13.4, 2, .66), at(276, 12.6, 1, .66)], false);
  w.scatter('pkhay', g, [[118.6, 9.6], [112, 11], [126, 10.8], [121, 18.6], [104, 8], [41.5, -11.4], [47, -14.6], [37, -13.6], [33.6, 9.2], [58, 8], [178.4, 11.2], [183, 13.4], [214, 8.2], [244, 9.8], [276.5, 9.8], [421, -11.2], [427, -14.8], [434, -7.6], [462, 8.4], [500, -8.6], [526, 8.8]].map(([s, o], i) => at(s, o, i * 1.3, 1 + .5 * hash(i, 6))), true, false);
  // hay racks where the herds gather, boards, cars of the park with their guests
  for (const [s, o, y] of [[36, 11, .3], [113, -9.5, 1.2], [214, 10.5, .2], [432, -10, .4]]) { const t = at(s, o, y); w.put('pkrack', g, t[0], 0, t[2], t[3], 1, false); }
  for (const [s, o, t, bg] of [[88, 6.0, 'Giraffes', '#b5702a'], [222, -6.0, 'Rhinos', '#55683c'], [302, 6.2, 'Close the windows', '#a5432a']]) { const p = at(s, o, PI + (o > 0 ? .35 : -.35)); w.put('pksign', g, p[0], 0, p[2], p[3], 1, false); text(p, t, 1.46, .42, bg); }
  const crew = (o, car, L) => { const c = Math.cos(o[3]), s = Math.sin(o[3]); for (const [x, y, zz, r, job, act, seed] of L) { const p = w.person(g, o[0] + c * x + s * zz, o[2] - s * x + c * zz, o[3] + r, { job, act, seed, lift: 0 }, y - .90); p.still = p.chair = true; } };
  const GUEST = ['tourist', 'kidgirl', 'uncle', 'tourist', 'kidboy', 'summer', 'tourist']; let c_ = 0; for (const [q, o, open] of CARS) { const t = at(q, o, .03 * (c_ % 2 ? 1 : -1)); w.put(open ? 'pktruck' : 'pkvan', g, t[0], 0, t[2], t[3], 1, false); if (open) crew(t, 0, [[-.45, .32], [.45, .32], [-.45, -.53], [.45, -1.38], [-.4, -1.38], [.42, -.53]].slice(0, LITE ? 5 : 6).map(([x, zz], i) => { const k = GUEST[(i + c_ * 2) % 7]; return [x, 1.12, zz, (o > 0 ? 1 : -1) * (.25 + .5 * hash(i, c_)), k, ['sit', 'wave', 'sit', 'sit', 'sit', 'wave2'][i], 40 + c_ * 7 + i]; })); c_++; }
  w.put('pkvan', g, -14.5, 0, 22.4, 1.35, 1, false); w.put('pktruck', g, 13.5, 0, 22.6, -1.7, 1, false); w.put('pkvan', g, -5.5, 0, 23.4, 1.62, 1, false);
  // giraffes that come to the car: they stand beside the track and bend down when somebody stops or passes slowly
  const near = [[104, 5.3], [118, 5.1], [134, -5.2]].map(([s, o], i) => ({ s, o, k: 0, i })); herds.nosy = new Herd(w, g, 'giraffe', near.map(n => at(n.s, n.o, n.o > 0 ? -PI / 2 : PI / 2, .92)));
  if (LITE) for (const k of ['tigerlie', 'tiger', 'lionessw', 'pelican', 'marabou', 'nosy']) herds[k].far = 110;
  let T1 = 0; z.park = (dt, t, D, drive) => { T1 += dt; loops.forEach((l, i) => stroll(herds.tiger, i, l, T1)); lw.forEach((l, i) => stroll(herds.lionessw, i, l, T1));
    const L = TR.L, d = s => drive ? ((s - D.s) % L + L + L / 2) % L - L / 2 : 99;
    for (const n of near) { const a = d(n.s), w1 = sm(17, 6, Math.abs(a - 1.5)); n.k += clamp(w1 - n.k, -dt * .7, dt * .9); const p = at(n.s, n.o - Math.sign(n.o) * .5 * n.k, (n.o > 0 ? -PI / 2 : PI / 2) - clamp(a * .05, -.35, .35) * n.k * Math.sign(n.o) * -1, .92); herds.nosy.set(n.i, p[0], 0, p[2], p[3], p[4], -Math.max(.001, n.k)); }
    leaf.forEach((g_, i) => { const a = d(g_.s), open = i === 0 ? a < 26 && a > -5 : i === 1 ? a < 19 && a > -6 : a < 24 && a > -7; g_.k += clamp((open ? 1 : 0) - g_.k, -dt * .8, dt * 1.15); const x = 3.45 * sm(0, 1, g_.k); g_.L[0].position.x = x; g_.L[1].position.x = -x; }); };
}
// grazers along the whole way, five to twelve metres from the track, alone and in small bands: [metres along the track, metres aside, turn, size]
const RUNS = [ // from, to, metres between two bands, who
  [20, 66, 6.5, ['zebra', 'zebra', 'deer']], [82, 100, 6, ['zebra', 'giraffe']], [100, 146, 8.5, ['giraffe', 'zebra', 'giraffe', 'deerlie']], [146, 196, 6, ['deer', 'deerlie', 'zebra', 'deer']], [214, 262, 7.5, ['rhino', 'deer', 'deerlie']], [262, 292, 6, ['deer', 'zebra', 'deerlie']],
  [402, 416, 7, ['rhino', 'deer']], [416, 478, 6.5, ['zebra', 'giraffe', 'zebra', 'deerlie']], [478, 546, 6.5, ['deer', 'zebra', 'deerlie', 'deer']]];
export const CARS = [[29, 6.9, 1], [121, -6.4, 0], [152, 6.9, 1], [190, -6.7, 0], [243, -6.6, 0], [270, 6.8, 1], [412, -6.8, 0], [448, 6.9, 1], [508, -6.7, 0]]; // [along, aside, 1: open truck, 0: striped van]
export const GRAZE = { zebra: [[177, 21, 1.2], [180, 25, 2.4], [185, 20, .3], [188, 27, -1]], giraffe: [[98, 13, -.6], [109, -14, 1.6], [138, 12.5, .5], [146, 15, 2.1], [181, 24, .8], [240, 24, 2]], rhino: [[252, 9.4, 1.8]], deer: [], deerlie: [] };
{ let i = 0; const SZ = { zebra: [3, 1.9], deer: [4, 1.4], deerlie: [2, 1.7], giraffe: [1, 3], rhino: [1, 3] }, taken = [[36, 11, 5], [113, -9.5, 5], [214, 10.5, 5], [432, -10, 5], [104, 5.3, 4], [118, 5.1, 4], [134, -5.2, 4], [88, 6, 2.4], [222, -6, 2.4], [237, 16, 10], [285, -15, 11], [168, -15, 10], ...CARS.map(c => [c[0], c[1], 5])];
  for (const [a, b, d, who] of RUNS) for (let s = a; s < b; s += d) for (const e of [1, -1]) { i++; const k = who[(i * 7 + (e > 0 ? 0 : 1)) % who.length], [n, gap] = SZ[k], o = e * (5.9 + 3.4 * hash(i, 1) + (k === 'giraffe' ? 1.6 : 0)); if (taken.some(t => Math.abs(t[0] - s) < t[2] && Math.abs(t[1] - o) < t[2])) continue; const m = 1 + Math.floor(hash(i, 2) * n), y = hash(i, 3) * 6.28; for (let q = 0; q < m; q++) GRAZE[k].push([s + (q % 2 ? 1 : -1) * gap * .5 * Math.ceil(q / 2) * 1.3 + .4 * hash(i, q + 9), o + e * (q ? gap * (.4 + .5 * (q % 3)) : 0), y + (hash(i, q + 4) - .5) * 2.2, .86 + .2 * hash(i, q + 14)]); } }
