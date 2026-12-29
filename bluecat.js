import * as THREE from 'three';
import { furMaterial } from './actors.js';
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
const V = (x, y, z) => new V3(x, y, z);
const POSE = {
walk: { at: [0, .352, .186], r: [0, 0, 0], tail: V(0, .24, -.21), tip: V(.003, .37, -.30), legs: [V(.058, .172, .11), V(-.058, .172, .11), V(.058, .162, -.165), V(-.058, .162, -.165)], shade: [.30, .52] },
sit: { at: [0, .405, .084], r: [0, 0, 0], tail: V(.02, .04, -.185), tip: V(.175, .034, -.02), legs: [V(.044, .235, .075), V(-.044, .235, .075)], shade: [.42, .50] },
loaf: { at: [0, .262, .152], r: [.06, 0, 0], tail: V(.03, .05, -.22), tip: V(.16, .035, -.05), legs: [], shade: [.40, .58] },
curl: { at: [-.095, .128, .090], r: [.42, .35, .20], tail: V(.16, .055, .13), tip: V(-.03, .034, .22), legs: [], shade: [.54, .54] },
};
const EYE = V(0, .011, .0815), NECK = V(0, -.055, -.03);
function material() {
const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide, name: 'bluecat' }), J = Array.from({ length: 14 }, () => new THREE.Matrix4()); m.userData.J = J;
m.onBeforeCompile = s => {
s.uniforms.J = { value: J };
s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 jw;uniform mat4 J[14];varying vec3 vB;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nint ji=int(jw.x+.5);mat4 jm=J[ji]*jw.y+J[ji==13?0:ji>7?1:ji==3?2:0]*(1.-jw.y);objectNormal=mat3(jm)*objectNormal;vB=position;').replace('#include <begin_vertex>', 'vec3 transformed=(jm*vec4(position,1.)).xyz;');
s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;float bh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float bn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
.replace('#include <color_fragment>', '#include <color_fragment>\nfloat gy=max(vColor.r,max(vColor.g,vColor.b)),sat=(gy-min(vColor.r,min(vColor.g,vColor.b)))/max(gy,.001),coat=step(.012,gy)*(1.-smoothstep(.62,.75,sat))*(1.-smoothstep(.75,.85,gy));vec3 q=vB*vec3(1.,.62,.52);float fur=bn(q*240.)*.6+bn(q*520.+7.)*.4;diffuseColor.rgb*=1.+coat*(fur-.5)*.62;')
.replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);outgoingLight+=coat*rim*(.35+.5*fur)*diffuseColor.rgb*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.02))*.55;outgoingLight+=smoothstep(.75,.85,gy)*(1.-smoothstep(.12,.25,sat))*vec3(.40,.41,.43);outgoingLight+=smoothstep(.55,.8,sat)*diffuseColor.rgb*.42;\n#include <opaque_fragment>');
};
m.customProgramCacheKey = () => 'bluecat'; return m;
}
function coat(J) {
const n = { value: 7 }, m = furMaterial(12.5, { value: J }, { wind: { value: new V3() } }, n, { value: 0 }, { value: 0 }), was = m.onBeforeCompile; m.name = 'catfur'; m.userData.n = n;
m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace(/uJ\[14\];attribute float aJ;/, 'uJ[14];attribute vec2 jw;').replace('mat4 J_=uJ[int(aJ+.5)];', 'int ji=int(jw.x+.5);mat4 J_=uJ[ji]*jw.y+uJ[ji==13?0:ji>7?1:ji==3?2:0]*(1.-jw.y);').replace('uJ[int(aJ+.5)]*vec4', 'J_*vec4').replace('transformed.y-=bend*(.55+.35*uWet)', 'transformed.y-=bend*.22');
s.fragmentShader = s.fragmentShader.replace('vec3(1.30,1.20,1.04)', 'vec3(1.28,1.38,1.56)').replace('mix(vec3(.34,.36,.50),vec3(.56,.53,.50),smoothstep(.15,.55,diffuseColor.g))', 'vec3(.52,.57,.67)'); };
m.customProgramCacheKey = () => 'catfur'; return m;
}
const HARD = j => j === 8 || j > 9 && j < 13;
function shells(g) {
const A = g.attributes, I = g.index.array, n = A.position.count, f = new Float32Array(n * 2), soft = [], bare = [], hx = g.userData.head; for (let i = 0; i < n; i++) { const w = A.jw.getX(i); let L = .0165; if (i < hx.n) { const x = hx.x[i * 3], y = hx.x[i * 3 + 1], z = hx.x[i * 3 + 2], r = Math.hypot(x * .8, y + .02); L = .0145 - .0085 * clamp((z - .035) / .05, 0, 1) * clamp((.075 - r) / .045, 0, 1); { const e = Math.hypot(Math.abs(x) - .0415, y - .011); if (z > .03) L *= .12 + .88 * clamp((e - .020) / .022, 0, 1); const o = Math.hypot(x * .9, (y + .028) * 1.4); if (z > .05) L *= .25 + .75 * clamp((o - .018) / .024, 0, 1); } if (w === 9) L = .0055; if (A.color.getX(i) > A.color.getZ(i) * 1.02) L = .001; } else L -= .008 * clamp((.06 - A.position.getY(i)) / .04, 0, 1); f[i * 2] = L; }
for (let t = 0; t < I.length; t += 3) (HARD(A.jw.getX(I[t])) ? bare : soft).push(I[t], I[t + 1], I[t + 2]); const o = new THREE.InstancedBufferGeometry(), b = new THREE.BufferGeometry(); for (const k in A) { o.setAttribute(k, A[k]); b.setAttribute(k, A[k]); } o.setAttribute('aF', new THREE.BufferAttribute(f, 2)); o.setIndex(soft); b.setIndex(bare); o.instanceCount = 7; o.boundingSphere = b.boundingSphere = g.boundingSphere; return [o, b];
}
function join(head, body, P) {
const M = new THREE.Matrix4().compose(V(...P.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...P.r, 'YXZ')), V(1.13, 1.13, 1.13)), G = [[head, M], [body, null]], n = G.reduce((a, [g]) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), j = new Float32Array(n * 2), ix = []; let o = 0; const v = new V3();
for (const [g, m] of G) { const A = g.attributes, N = A.position.count, nn = A.normal.array instanceof Int8Array ? 1 : 0; for (let i = 0; i < N; i++) { const k = o + i; v.fromBufferAttribute(A.position, i); if (m) v.applyMatrix4(m); v.toArray(p, k * 3); v.fromBufferAttribute(A.normal, i); if (m) v.transformDirection(m); v.normalize().toArray(q, k * 3); c[k * 3] = A.color.getX(i); c[k * 3 + 1] = A.color.getY(i); c[k * 3 + 2] = A.color.getZ(i); const w = Math.round(A.color.getW(i) * 4095); j[k * 2] = w >> 8; j[k * 2 + 1] = (w & 255) / 255; } for (const i of g.index.array) ix.push(i + o); o += N; }
const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', q, 3], ['color', c, 3], ['jw', j, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(ix); g.userData.head = { n: head.attributes.position.count, x: Float32Array.from({ length: head.attributes.position.count * 3 }, (_, i) => head.attributes.position.getComponent(i / 3 | 0, i % 3)) }; g.boundingSphere = new THREE.Sphere(V(0, .25, 0), .7); return g;
}
export function blueCat(kit) {
const head = kit('head').geometry, mat = material(), J = mat.userData.J, fur = coat(J), root = new THREE.Group(), shape = {}; root.name = 'bluecat'; root.userData.live = true;
for (const k in POSE) { const g = join(head, kit(k).geometry, POSE[k]), [soft, bare] = shells(g), m = shape[k] = new THREE.Group(); m.far = new THREE.Mesh(g, mat); m.bare = new THREE.Mesh(bare, mat); m.fur = new THREE.Mesh(soft, fur); m.fur.renderOrder = -1; m.fur.frustumCulled = false; for (const q of [m.far, m.bare, m.fur]) { q.receiveShadow = true; q.layers.set(1); m.add(q); } m.far.visible = false; m.visible = false; root.add(m); }
const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const k = cv.getContext('2d'), g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#00000088'); g.addColorStop(.5, '#00000055'); g.addColorStop(1, '#0000'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); }
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); blob.position.y = .012; blob.layers.set(1); blob.renderOrder = 1; root.add(blob);
const T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), HM = new THREE.Matrix4(), HI = new THREE.Matrix4(), v = new V3(), I = new THREE.Matrix4();
const spin = (out, p, x, y, z, parent) => { T1.makeRotationFromEuler(E.set(x, y, z, 'YXZ')); T1.setPosition(p.x, p.y, p.z); T2.makeTranslation(-p.x, -p.y, -p.z); out.multiplyMatrices(T1, T2); if (parent) out.premultiply(parent); };
const inHead = (out, p, x, back = 0) => { T1.makeRotationX(x).setPosition(p.x, p.y, p.z - back); T2.makeTranslation(-p.x, -p.y, -p.z); out.multiplyMatrices(HM, T1).multiply(T2).multiply(HI).premultiply(J[1]); };
const cat = {
root, mat, pose: 'sit', shut: 0, want: 0, look: null, hx: 0, hy: 0, hz: 0, ph: 0, v: 0, wag: 1, paw: 0, stretch: 0, breath: 1, blink: 2, ear: 3, nod: 0,
go(p) { if (p === cat.pose && shape[p].visible) return; for (const k in shape) shape[k].visible = k === p; cat.pose = p; cat.pop = .22; blob.scale.set(POSE[p].shade[0] * 1.5, 1, POSE[p].shade[1] * 1.45); },
head(o) { return root.localToWorld(o.set(...POSE[cat.pose].at)); },
tick(dt, t) {
const P = POSE[cat.pose], asleep = cat.pose === 'curl'; cat.ph += dt * (cat.v * 9 + (cat.v > .05 ? 3 : 0)); const go = clamp(cat.v / 1.1, 0, 1), s = Math.sin(cat.ph), run = clamp((cat.v - 1.6) / 1.5, 0, 1);
if ((cat.blink -= dt) < 0) cat.blink = 3 + Math.random() * 4; const slow = cat.blink < .9 && !cat.want ? Math.sin(cat.blink / .9 * PI) : 0; cat.shut = ease(cat.shut, Math.max(cat.want, slow), dt, 9);
let wx = 0, wy = 0; if (cat.look && !asleep) { root.worldToLocal(v.copy(cat.look)); v.sub(V.t.set(...P.at)); wy = clamp(Math.atan2(v.x, v.z), -1.15, 1.15); wx = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -.75, .4); }
cat.hx = ease(cat.hx, wx + cat.nod, dt, 5); cat.hy = ease(cat.hy, wy, dt, 5); cat.hz = ease(cat.hz, cat.tilt || 0, dt, 4);
HM.makeRotationFromEuler(E.set(...P.r, 'YXZ')); HM.setPosition(...P.at).scale(V.s); HI.copy(HM).invert(); v.copy(NECK).applyMatrix4(HM); spin(J[1], v, cat.hx + s * .03 * go, cat.hy, cat.hz + (asleep ? 0 : Math.sin(t * .7) * .03));
{ const q = clamp((cat.shut - .62) / .3, 0, 1); inHead(J[8], EYE, .98 + 1.27 * cat.shut, q * .030); inHead(J[10], EYE, 0, q * .034); inHead(J[11], EYE, 0, (1 - clamp(q * 1.6 - .6, 0, 1)) * .034); } if ((cat.ear -= dt) < 0) cat.ear = 2 + Math.random() * 5; inHead(J[9], V.t.set(0, .055, -.012), cat.ear < .3 ? Math.sin(cat.ear * 42) * .16 : 0);
const w = cat.wag, lying = cat.pose !== 'walk'; if (lying) { spin(J[2], P.tail, 0, 0, 0); spin(J[3], P.tip, 0, (Math.max(0, Math.sin(t * 1.3 * w)) ** 2) * (asleep ? .10 : .42), (Math.max(0, Math.sin(t * 1.3 * w + .5)) ** 3) * (asleep ? .05 : .22), J[2]); } else { spin(J[2], P.tail, -.10 - run * .75, 0, Math.sin(t * 2.1 * w) * .14 + s * .05 * go); spin(J[3], P.tip, .15 - run * .3, 0, Math.sin(t * 2.1 * w - .9) * .32, J[2]); }
const L = P.legs, a = .62 * go + run * .25; if (L.length === 4) { const q = cat.stretch, d = [s, -s, run > .3 ? -s * .9 : -s, run > .3 ? s * .9 : s]; for (let i = 0; i < 4; i++) spin(J[4 + i], L[i], (run > .3 && i < 2 ? Math.sin(cat.ph + (i ? .5 : 0)) : d[i]) * a - (i < 2 ? q * 1.05 : -q * -.52), 0, 0); } else for (let i = 0; i < 4; i++) L[i] ? spin(J[4 + i], L[i], i ? 0 : -cat.paw * .7, 0, 0) : J[4 + i].copy(I);
cat.pop = Math.max(0, (cat.pop || 0) - dt); const k = cat.pop / .22, br = Math.sin(t * (asleep ? 1.5 : 2.3)) * .014 * cat.breath, m = shape[cat.pose]; m.scale.set(1 + k * .10 - br * .3, 1 - k * .16 + br, 1 + k * .05); m.position.y = Math.abs(s) * .012 * go + run * Math.max(0, Math.sin(cat.ph)) * .05; m.rotation.x = cat.stretch * .52; if (cat.stretch) m.position.y -= .045 * cat.stretch; m.rotation.z = 0; J[12].copy(J[1]); spin(J[13], V.t.set(0, .20, -.045), Math.sin(cat.ph * 2 - .6) * .07 * go, 0, Math.sin(cat.ph - .9) * (.24 * go + .08 * run));
},
lod(cam) { const d = cam.getWorldPosition(v).distanceTo(root.getWorldPosition(V.t)) * cam.fov / 50, n = d < 2.6 ? 8 : d < 4.2 ? 7 : d < 6 ? 5 : 0; for (const k in shape) { const m = shape[k]; m.far.visible = !n; m.bare.visible = m.fur.visible = !!n; if (n) m.fur.geometry.instanceCount = n; } if (n) fur.userData.n.value = n; },
}; V.t = new V3(); V.s = V(1.13, 1.13, 1.13); cat.go('sit'); return cat;
}
export function step(cat, x, z, speed, dt, near = .06) {
const p = cat.root.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), to = d > near ? Math.min(speed, .5 + d * 2.6) : 0; cat.v = ease(cat.v, to, dt, 7); if (d > near) { const w = Math.atan2(dx, dz) - cat.root.rotation.y, a = Math.atan2(Math.sin(w), Math.cos(w)), g = cat.v * dt * Math.max(.15, Math.cos(a)); cat.root.rotation.y += a * Math.min(1, dt * 8); p.x += dx / d * Math.min(g, d); p.z += dz / d * Math.min(g, d); } return d;
}
export const face = (cat, x, z, dt) => { const p = cat.root.position, w = Math.atan2(x - p.x, z - p.z) - cat.root.rotation.y; cat.root.rotation.y += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 6); };
export const MEOW = [[560, 0, .12, .05, 'triangle', 760], [760, .10, .34, .085, 'triangle', 470], [1520, .10, .26, .02, 'sine', 960]], CHIRP = [[620, 0, .10, .06, 'triangle', 900], [780, .11, .14, .05, 'triangle', 1050]], PURR = Array.from({ length: 22 }, (_, i) => [i % 11 < 6 ? 52 : 46, i * .055 + (i > 10 ? .12 : 0), .06, .055 * (1 - Math.abs(i % 11 - 5) / 9), 'sawtooth', 44]);
