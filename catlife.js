import * as THREE from 'three';
import { blueCat, step, face, MEOW, CHIRP, PURR } from './bluecat.js';
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export function kitCat(w, g) { const M = {}; g.traverse(o => { if (o.isMesh) M[o.name.replace(/_\d+$/, '')] = M[o.parent?.name] = o; }); w.cat_ = () => blueCat(n => M[n]); }
const set = (o, x, y, z, k) => { const r = o.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
export function kneel(b, k, hug = 0, t = 0) { if (k <= 0) return; b.rig.position.y -= .37 * b.scale * k; set(b.p.legL, -1.46, .26, .02, k); set(b.p.legR, -1.46, -.26, -.02, k); const a = -.95 - .25 * hug + Math.sin(t * 5) * .10 * hug; set(b.p.armL, a, -.10 - .55 * hug, .55 - .75 * hug, k); set(b.p.armR, a - Math.sin(t * 5) * .16 * hug, .10 + .55 * hug, -.55 + .75 * hug, k); set(b.p.head, .30 + .12 * hug, Math.sin(t * 1.4) * .12 * hug, .14 * hug, k); b.rig.rotation.x += .10 * hug * k; }
export function homeCat(w, g, z) {
const cat = w.cat_(), R = cat.root, p = R.position; g.add(R); R.scale.setScalar(.88); const at = new V3(), eye = new V3(), A = new V3(), B = new V3(); let S = null, last = -9, k = 0, st = '', sk = 0, purr = 0, jump = null, still = 0; z.cat = cat;
const CASE = [-2.6, .50, .42], SOFA = [3.72, .50, 2.95], go = (s) => { st = s; sk = 0; };
const leap = (x, y, q, then, yaw) => { jump = { a: p.clone(), b: new V3(x, y, q), k: 0, then, yaw }; cat.go('walk'); };
const push = () => { for (const c of z.cols) if (p.y < .1 && p.x > c[0] - .2 && p.x < c[1] + .2 && p.z > c[2] - .2 && p.z < c[3] + .2) { const d = [p.x - c[0] + .2, c[1] + .2 - p.x, p.z - c[2] + .2, c[3] + .2 - p.z], i = d.indexOf(Math.min(...d)); if (i === 0) p.x = c[0] - .2; else if (i === 1) p.x = c[1] + .2; else if (i === 2) p.z = c[2] - .2; else p.z = c[3] + .2; } };
const L = (b, y) => at.set(b.root.position.x, b.root.position.y + y, b.root.position.z);
const purrs = (api, dt, every) => { if ((purr -= dt) < 0) { purr = every; api.sing(PURR); } };
const yaw0 = z.spawn[3], fx = Math.sin(yaw0), fz = Math.cos(yaw0), rx = -Math.cos(yaw0), rz = Math.sin(yaw0), spot = (f, r) => [z.spawn[0] + fx * f + rx * r, z.spawn[2] + fz * f + rz * r], KNEE = spot(.75, .95), RUG = spot(4.3, .75), LAP = spot(1.26, 1.0);
const T_END = 9;
function meet(dt, api) {
const t = api.T(), c = api.cub, moved = Math.hypot(api.inp.x, api.inp.z) > .1 && !api.filming; if (moved && k > .6) { go('near'); return false; }
const d = sm(k, 2.0, 2.7) * (1 - sm(k, 7.8, 8.6)), hug = sm(k, 3.5, 4.1) * (1 - sm(k, 7.0, 7.6)); c.l.set(KNEE[0], 0, KNEE[1]); c.vel.set(0, 0, 0); api.big.look = c.look = L.v ||= new V3(); L.v.copy(cat.head(A)); api.walk(dt, true); c.l.set(KNEE[0], 0, KNEE[1]); c.root.position.x = KNEE[0]; c.root.position.z = 19750 + KNEE[1]; { const w = (k < 1.1 ? yaw0 : Math.atan2(p.x - KNEE[0], p.z - KNEE[1])) - (cat.cy ??= yaw0); cat.cy += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 7); c.yaw = c.root.rotation.y = cat.cy; }
if (k > 1.2 && k < 2.1) c.wave = .3; else c.wave = Math.min(c.wave, .05); kneel(c, d, hug, t); { const b = api.big, q = sm(k, 4.4, 5.2) * (1 - sm(k, 7.2, 8)); b.rig.rotation.x += .18 * q; set(b.p.armR, -.95, 0, .10, q); }
if (k < 1.5) { cat.go('sit'); cat.v = 0; p.set(RUG[0], 0, RUG[1]); R.rotation.y = yaw0 + PI - .9 * (1 - sm(k, .7, 1.4)); cat.look = k > .7 ? L(c, .7) : null; if (k > .95 && !cat.said) { cat.said = 1; api.sing(MEOW); } }
else if (k < 3.6) { cat.go('walk'); cat.look = L(c, .6); step(cat, LAP[0], LAP[1], 3.1, dt, .05); if (Math.hypot(p.x - LAP[0], p.z - LAP[1]) < .12 && k < 3.3) k = Math.max(k, 3.3); if (k > 3.3 && cat.said === 1) { cat.said = 2; api.sing(CHIRP); } }
else { cat.v *= Math.exp(-dt * 9); face(cat, KNEE[0], KNEE[1], dt); cat.go('walk'); cat.want = sm(k, 4.1, 4.5) * .96; cat.look = null; cat.nod = -.18 + Math.sin(k * 3.1) * .16; cat.tilt = Math.sin(k * 3.1 + 1) * .30; const q = Math.sin(k * 1.55) * .05; p.x = LAP[0] + rx * q; p.z = LAP[1] + rz * q; purrs(api, dt, 2.6); if (k > 5 && !cat.met) { cat.met = 1; api.sticker?.({ id: 'cathome', name: 'Somebody waited by the door' }); } }
if (k > T_END) go('near'); return true;
}
z.catTick = (dt, api, id) => {
const t = api.T(), c = api.cub; if (S !== api.S || t - last > 1.2) { S = api.S; k = 0; jump = null; cat.cy = yaw0; cat.said = cat.met = 0; cat.want = cat.nod = cat.tilt = cat.stretch = 0; go(id === 'wall' && !S.eaten.some(q => q.startsWith('w_')) ? 'meet' : id === 'lamp10' ? 'lap' : 'near'); if (st !== 'meet') { cat.go('sit'); p.set(c.l.x + .8, 0, c.l.z - .6); push(); } } last = t; k += dt; sk += dt; let done = false;
if (st === 'meet') done = meet(dt, api);
else {
cat.nod = cat.tilt = 0; const rest = Math.hypot(c.vel.x, c.vel.z) < .2; still = rest ? still + dt : 0;
if (id === 'sofa10' && st !== 'sofa') { go('sofa'); } if (id === 'lamp10' && st !== 'lap' && st !== 'up') go('up');
if (jump) { jump.k += dt / .46; const u = Math.min(1, jump.k); p.lerpVectors(jump.a, jump.b, u); p.y += Math.sin(u * PI) * .28; if (jump.yaw !== undefined) R.rotation.y += Math.atan2(Math.sin(jump.yaw - R.rotation.y), Math.cos(jump.yaw - R.rotation.y)) * Math.min(1, dt * 8); cat.v = 1.8; if (u >= 1) { const f = jump.then; jump = null; cat.v = 0; f?.(); } }
else if (st === 'near') {
const d = Math.hypot(c.l.x - p.x, c.l.z - p.z); cat.want = 0; if (d > (cat.pose === 'sit' ? 1.7 : 1.05)) { cat.go('walk'); step(cat, c.l.x, c.l.z, d > 2.6 ? 3 : 1.7, dt, .85); push(); cat.look = L(c, .7); } else { cat.v = 0; cat.go('sit'); face(cat, c.l.x, c.l.z, dt * .5); cat.look = still > 3.5 && Math.sin(t * .4) > .2 ? A.set(-1.5, 1.75, 19745.1) : L(c, .8); }
if (still > 12) go('case'); }
else if (st === 'case') { cat.go(sk > 90 ? 'curl' : 'walk'); const x = CASE[0] + .1, q = CASE[2] + .98; if (still < .3) go('near'); else { cat.look = null; if (step(cat, x, q, 1.3, dt, .08) < .14 || sk > 7) leap(...CASE, () => { cat.go('curl'); cat.want = 1; go('nap'); }, .6); push(); } }
else if (st === 'nap') { cat.want = 1; cat.look = null; if (Math.hypot(c.vel.x, c.vel.z) > 1 && Math.hypot(c.l.x - p.x, c.l.z - p.z) > 3.4) { cat.want = 0; leap(CASE[0] + .3, 0, CASE[2] + 1.0, () => { go('near'); }); } purrs(api, dt, 7); }
else if (st === 'sofa') { if (cat.pose === 'loaf') { cat.look = L(c, .8); cat.want = 0; } else { cat.want = 0; if (p.y > .2 && p.x < 0) { p.y = 0; p.x = CASE[0] + .3; p.z = CASE[2] + 1; } cat.go('walk'); cat.look = null; if (step(cat, SOFA[0], 2.0, 2.4, dt, .1) < .2 || sk > 6) leap(...SOFA, () => cat.go('loaf'), PI + .35); } }
else if (st === 'up') { cat.go('loaf'); if (p.y < .2) p.set(...SOFA); cat.look = L(c, .7); if (sk > 1.4) { lap(c); leap(at.x, at.y, at.z - 19750, () => { go('lap'); }, PI - .5); } }
else if (st === 'lap') { lap(c); p.set(at.x, at.y, at.z - 19750); R.rotation.y = PI - .5; const dark = api.mode !== 'play'; if (sk < 1.6 && !dark) { cat.go('sit'); cat.want = 0; cat.look = L(c, .8); } else { cat.go('curl'); cat.want = dark ? 0 : 1; } purrs(api, dt, 2.9); }
}
cat.busy = st === 'meet' || !!jump || cat.v > .2; cat.tick(dt, t); cat.lod(api.camera); return done;
};
const lap = c => { const y = c.root.rotation.y; at.set(c.root.position.x + Math.sin(y) * .34, c.root.position.y + .30, c.root.position.z + Math.cos(y) * .34); };
z.catPet = (c, t) => { if (st !== 'lap') return; set(c.p.armR, -.95 + Math.sin(t * 1.7) * .16, .30, -.05, 1); set(c.p.armL, -.80, -.35, .10, 1); set(c.p.head, .34, 0, -.12, .8); };
return cat;
}
export function cafeCat(w, g, z, [x, y, q], r) {
const cat = w.cat_(), R = cat.root, A = new V3(); g.add(R); R.scale.setScalar(.88); R.position.set(x, y, q); R.rotation.y = r; cat.go('curl'); cat.shut = cat.want = 1; let k = -1, told = false;
return (dt, api) => { const c = api.cub, d = Math.hypot(c.l.x - x, c.l.z - q); if (d < 2.6 && k < 0 && !api.filming) { k = 0; api.sing(CHIRP.map(n => [n[0], n[1], n[2], n[3] * .6, n[4], n[5]])); } if (k >= 0) k += dt; if (d > 4 && k > 12) k = -1; const up = k >= 0 && k < 7; if (up) { cat.go('loaf'); cat.look = A.set(c.root.position.x, c.root.position.y + .7, c.root.position.z); cat.want = k > 3 && k < 4 || k < .4 ? 1 : 0; if (k > 1) c.look = R.getWorldPosition(new V3()); } else { cat.go('curl'); cat.want = 1; cat.look = null; } if (k > 1.6 && !told) { told = true; api.sticker?.({ id: 'catdouble', name: 'Not her. But very close' }); } cat.tick(dt, api.T()); cat.lod(api.camera); };
}
export function plunger(w, g, zz, from) {
const N = 110, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.036, 1), new THREE.MeshBasicMaterial({ color: '#e6fbff' }), N), M = new THREE.Matrix4(), D = Array.from({ length: N }, (_, i) => { const a = i * 2.4, v = .5 + (i * 37 % 17) / 7; return [Math.cos(a) * v, 2 + (i * 53 % 19) / 4.6, Math.sin(a) * v, .6 + (i * 29 % 11) / 9]; }); im.frustumCulled = false; im.visible = false; im.userData.live = true; im.layers.set(1); g.add(im); let hit = 9, row = 0, was = 0;
return (P, api, dt, t, sp) => {
const b = api.big, s = b.scale, r = b.rig, R = b.root, u = clamp(P.fly, 0, 1); if (P.fly < 1) hit = 9; P.up = P.fly < 1 ? 0 : Math.min(1, (P.up || 0) + dt / 1.1);
if (u < 1) {
const x = from[0] + (P.x - from[0]) * u, q = from[1] + (P.z - from[1]) * u, h = Math.sin(Math.min(1, u * 1.08) * PI) * 1.9 * (1 - .15 * u) - u * u * .5, k = sm(u, .12, .4); R.position.set(x, h, zz + q); R.rotation.y = b.yaw = -PI / 2; r.rotation.x = .35 * k + u * .5; set(b.p.legL, -1.9, 0, .12, k); set(b.p.legR, -1.9, 0, -.12, k); set(b.p.armL, -1.5, -.4, .1, k); set(b.p.armR, -1.5, .4, -.1, k); if (u < .12) { set(b.p.armL, -2.6, 0, .4, 1); set(b.p.armR, -2.6, 0, -.4, 1); } was = 0; im.visible = false; return; }
if (!was) { was = 1; hit = 0; api.play('splash', 1.3); P.cvx = -3.2; P.cvz = 1.6; b.wet = api.cub.wet = 1; api.toast('Big Bear: "Cannonball!"', 1900); }
hit += dt; im.visible = hit < 1.3; if (im.visible) { for (let i = 0; i < N; i++) { const d = D[i], y = d[1] * hit - 4.9 * hit * hit, k = y < -.2 ? 0 : d[3]; M.makeScale(k, k * 1.3, k).setPosition(P.jx + d[0] * hit, y, P.jz + d[2] * hit); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; } else { P.jx = P.x; P.jz = P.z; }
const y = R.rotation.y, up = sm(P.up, .25, 1), bob = Math.sin(t * 1.6) * .03, L = .82 * s; R.position.set(P.x + Math.sin(y) * L, -.30 - .9 * (1 - up) + bob, zz + P.z + Math.cos(y) * L); r.rotation.set(-PI / 2 + .10 + Math.sin(t * 1.6 + 1) * .03, 0, Math.sin(t * 1.1) * .05); r.position.y = 0;
row += dt * (.9 + sp * 1.7); const go = clamp(sp / .7, 0, 1), a = row * 2.1, k = .5 + .5 * go; b.p.armL.rotation.set(-1.6 - 1.25 * Math.cos(a), 0, .55 + .45 * Math.sin(a) * k); b.p.armR.rotation.set(-1.6 - 1.25 * Math.cos(a), 0, -.55 - .45 * Math.sin(a) * k); b.p.legL.rotation.set(-.12 + Math.sin(t * 7) * .20 * go, 0, .10); b.p.legR.rotation.set(-.12 - Math.sin(t * 7) * .20 * go, 0, -.10); b.p.head.rotation.set(.30, Math.sin(t * .6) * .15, 0);
};
}
