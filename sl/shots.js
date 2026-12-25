import * as THREE from 'three';
// Opening shots and moments. The game plays on underneath: its own camera is worked out every frame as always, and a shot only lays
// another camera over the finished frame. So the end of a shot is exactly the play camera, and the controls never wait for a shot.
//
// A place: { t: seconds, p: path, l: look points, lens: [degrees], ... }. Points are [right, up, forward] in metres, seen from the bears
// when they arrive (0, 0, 0 is the ground under the leading bear). The play camera is added as the last point by itself; it is near [0, 2.6, -4.6].
// p: at equal speed along the curve; l: spread evenly over the time. lens: height of view, a wide portrait screen adds 14 by itself.
// tall: the same fields again for a portrait screen. ride: the frame moves with the bears. wave: when Middle Bear waves (0..1 of the time).
// first: a picture before it, in the place's own coordinates [x, y, z]; it ends with a cut to the shot above.
// grow: a pull-back that starts slowly and gets faster, so that things seem to shrink at one steady rate.
// still: which moment stands for the whole shot when motion is reduced.
export const SHOTS = {
  kushiro: { first: { t: 5.2, p: [[-2.7, .35, -26.0], [-2.3, .55, -27.2], [-1.7, 1.0, -28.6]], l: [[-4.9, 1.2, -19], [-4.8, 1.9, -20], [-4.6, 2.3, -21]], lens: [40, 44], wide: 12 }, t: 4.8, p: [[1.7, 2.3, 22], [1.4, 2.1, 9]], l: [[-2.6, 1.7, 40], [-1.2, 1.5, 34]], lens: [38, 48] }, // from below into the face of the engine under its steam, then back along the platform
  ride: { first: { t: 6, p: [[-4.3, .1, -61], [-4.7, .4, -53], [-5.0, 1.0, -40], [-4.8, 1.6, -29], [-3.3, 1.5, -21]], l: [[-.4, 1.5, -41], [-.2, 1.5, -39], [0, 1.4, -34], [0, 1.4, -22], [1, 1.3, -14]], lens: [36, 46, 50], wide: 12 }, t: 4.6, p: [[.3, 1.1, 7.5], [-.25, 1.75, 2.5]], l: [[0, 1.3, 30], [0, 1.4, 24]], lens: [56, 52] }, // beside the running engine, along the red car, then a cut to the inside
  shibecha: { first: { t: 5, p: [[-8.8, -.3, -30.5], [-8.0, .7, -31.2], [-6.9, 2.0, -32]], l: [[-5.0, 1.7, -20], [-4.9, 2.2, -20], [-4.4, 2.0, -18]], lens: [38, 42], wide: 12 }, t: 3.8, p: [[1.6, 3.4, -9], [.6, 2.7, -6]], l: [[-6, 2.4, 14], [-2.5, 1.7, 12]], lens: [50, 52] },
};

// Highlights inside a place: the first time the subject of this step is within `near` metres. lens: height of view, push: metres closer.
export const MOMENTS = {
};
// ---- the line under the wheels: what the ride does to a camera. rock() is told once a frame how far the train has come; quake() shakes a lens that rides along
export const RAIL = { on: 0, x: 0, y: 0, r: 0, p: 0 };
export function rock(dist, v) { const s = Math.min(1, v / 11), j = dist % 25, i = (dist + 11.2) % 25, hit = Math.exp(-j * .9) * Math.sin(j * 2.6) + .6 * Math.exp(-i * .9) * Math.sin(i * 2.6), R = RAIL; R.on = 2; R.r = s * (.0040 * Math.sin(dist * .17) + .0024 * Math.sin(dist * .41 + 1)); R.x = s * (.011 * Math.sin(dist * .13 + .6) + .005 * Math.sin(dist * .37)); R.y = s * (.0035 * Math.sin(dist * .83) + .011 * hit); R.p = s * .0022 * hit; }
const still = matchMedia('(prefers-reduced-motion:reduce)');
export function quake(c, a = 1) { if (still.matches || !a) return; c.position.x += RAIL.x * a; c.position.y += RAIL.y * a; c.rotateZ(RAIL.r * a); c.rotateX(RAIL.p * a); c.updateMatrixWorld(); }
// ---- a film of several shots: cuts = [{ t: seconds, on(): at the cut, f(e, k, dt, run): e 0..1 eased, k seconds, run: metres the land has gone by since the cut }]
export function reel(api, cuts, tick) { let i = -1, t0 = 0; return api.cutscene(cuts.reduce((a, c) => a + c.t, 0), (k, dt) => { while (i < 0 || i < cuts.length - 1 && k >= t0 + cuts[i].t) { if (i >= 0) t0 += cuts[i].t; i++; cuts[i].on?.(); if (k < t0 + cuts[i].t) cuts[i].f(0, 0, 0); } const c = cuts[i], q = clamp((k - t0) / c.t, 0, 1); tick(dt, c); c.f(c.even ? q : q * q * (3 - 2 * q), k - t0, dt); }); }
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = k => k * k * (3 - 2 * k), $ = i => document.getElementById(i);
// slow in, steady, slow out: the speed rises along a cosine for the first part and falls the same way at the end
const A_ = .34, NORM = 1 - A_, ease = s => { const r = x => x / 2 - Math.sin(Math.PI * x / A_) * A_ / (2 * Math.PI); return s <= 0 ? 0 : s >= 1 ? 1 : (s < A_ ? r(s) : s > 1 - A_ ? NORM - r(1 - s) : A_ / 2 + s - A_) / NORM; };

export function installShots({ camera, calm, save, store, bears, inp, onLook }) {
  const pos = new V3(), quat = new THREE.Quaternion(), P = new V3(), L = new V3(), E = new V3(), base = new V3(), d0 = new V3(), dir = new V3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), M = new THREE.Matrix4(), up = new V3(0, 1, 0), W = new THREE.Euler(), T = new V3();
  const path = new THREE.CatmullRomCurve3([new V3(), new V3()], false, 'centripetal'), eye = new THREE.CatmullRomCurve3([new V3(), new V3()], false, 'centripetal'); path.arcLengthDivisions = 60;
  let fov = 50, on = null, laid = false, k = 0, len = 4, yaw = 0, lens = [], end = null, armed = false, out = 0, veil = null, title = null, waved = false;
  const O = { x: 0, z: 0 };
  const css = document.createElement('style'); css.textContent = `#film{position:fixed;left:calc(clamp(22px,5vw,60px) + var(--sl));right:22px;bottom:calc(clamp(34px,9vh,84px) + var(--sb));z-index:4;color:#fff;pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .7s,transform 1.1s cubic-bezier(.2,.7,.2,1);text-shadow:0 1px 14px #0009,0 0 3px #0006}#film.on{opacity:1;transform:none}#film small{display:block;font-size:15px;font-weight:700;letter-spacing:.02em}#film b{display:block;font-size:clamp(34px,6.4vw,64px);font-weight:900;line-height:1.08;letter-spacing:-.015em}#film span{display:block;margin-top:6px;font-size:16px;font-weight:500}#veil{position:fixed;inset:0;background:var(--deep);z-index:4;pointer-events:none;opacity:0}.film #hud{opacity:0}.film :is(#hud,#hud *){pointer-events:none!important}#hud{transition:opacity .22s}`; document.head.append(css);
  title = document.createElement('div'); title.id = 'film'; title.innerHTML = '<small></small><b></b><span></span>'; document.body.append(title); veil = document.createElement('div'); veil.id = 'veil'; veil.hidden = true; document.body.append(veil);
  const at = (a, o) => o.set(base.x + a[2] * Math.sin(yaw) - a[0] * Math.cos(yaw), base.y + a[1], base.z + a[2] * Math.cos(yaw) + a[0] * Math.sin(yaw)); // [right, up, forward] to the world
  const key = (list, u) => { const n = list.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return list[i] + (list[i + 1] - list[i]) * smooth(f); };
  const put = (p, q, f) => { camera.position.copy(p); camera.quaternion.copy(q); if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); };
  const face = (from, to, o) => { M.lookAt(from, to, up); return o.setFromRotationMatrix(M); };
  const stop = () => { if (!on) return; on = null; onLook?.(null); out = 0; document.body.classList.remove('film'); title.classList.remove('on'); if (!veil.hidden) veil.hidden = true; };

  const home = [0, 0], own = a => new V3(a[0] + home[0], a[1], a[2] + home[1]);
  function lay(s, tall) { // makes the path of one picture ready
    const f = s.then ? own : a => at(a, new V3()); path.points = s.p.map(f); eye.points = s.l.map(f); if (!s.then) { path.points.push(new V3()); eye.points.push(new V3()); } else path.updateArcLengths(); end = null; len = calm.matches ? 2.4 : s.t; on = s; k = 0;
    lens = [...(s.lens || [46])]; if (tall) for (let i = 0; i < lens.length; i++) lens[i] += s.wide ?? 14; if (!s.then) lens.push(0);
  }
  // the first look at a place. name, line: what the picture says
  function open(id, zone, name, line, day) {
    let s = SHOTS[id]; const seen = save.shots ||= {}; if (!s || seen[id]) return false; seen[id] = 1; store(true); const tall = innerWidth < innerHeight; if (tall && s.tall) s = { ...s, ...s.tall };
    const lead = bears()[0].root.position; stop(); base.copy(lead); if (zone.floor) base.y = zone.floor; yaw = zone.spawn[3]; d0.copy(lead); home[0] = zone.off?.[0] || 0; home[1] = zone.off?.[1] || 0; lay(s.first && !calm.matches ? { ...s.first, then: s } : s, tall); out = 0; waved = false; armed = !(Math.hypot(inp.x, inp.z) > .1);
    title.children[0].textContent = day || ''; title.children[1].textContent = name || ''; title.children[2].textContent = line || ''; title.classList.remove('on'); document.body.classList.add('film'); if (calm.matches) { veil.hidden = false; veil.style.opacity = 0; } return true;
  }
  // a short accent: the camera turns to something, comes a little closer, and goes back. The bears can walk on; steering or looking ends it softly.
  function moment(s) { if (on?.p || calm.matches) return false; stop(); on = s; k = 0; out = 0; len = s.t || 1.8; armed = !(Math.hypot(inp.x, inp.z) > .1); return true; }

  const before = () => { // the play camera comes back before the game works out its next frame
    if (laid) { put(pos, quat, fov || camera.fov); laid = false; } if (on?.p && !armed) { O.x = inp.x; O.z = inp.z; if (Math.hypot(O.x, O.z) < .1) armed = true; else inp.x = inp.z = 0; } };
  let hand = 0, tired = 0; // photo mode: the slow breathing of two paws round a camera, calmer while the subject is in the frame
  const hold = (dt, aimed) => { hand += dt; if (calm.matches) return; tired += ((aimed ? .45 : 1) - tired) * Math.min(1, dt * 3); const A = tired * camera.fov / 50, t = hand; pos.copy(camera.position); quat.copy(camera.quaternion); fov = 0; laid = true; W.set(A * (.0052 * Math.sin(t * 1.45) + .0016 * Math.sin(t * 3.7 + 1)), A * (.0038 * Math.sin(t * .83 + 2) + .0014 * Math.sin(t * 2.9)), A * .0035 * Math.sin(t * .61)); camera.quaternion.multiply(Q.setFromEuler(W)); camera.updateMatrixWorld(); };
  const after = (dt, mode) => {
    if (!on) return; if (on.p && !armed) { inp.x = O.x; inp.z = O.z; } if (on.p ? mode !== 'play' : !(on.modes || 'play').includes(mode)) return stop();
    pos.copy(camera.position); quat.copy(camera.quaternion); fov = camera.fov; laid = true; const lead = bears()[0], steer = armed && Math.hypot(inp.x, inp.z) > .1; if (!armed && Math.hypot(inp.x, inp.z) < .1) armed = true;
    if (!on.p) { // a moment
      k += dt; if (steer && !on.keep) out = Math.max(out, .001); if (out) out += dt; const w = smooth(clamp(k / (len * (on.hold ? .9 : .38)), 0, 1)) * (on.hold ? 1 : smooth(clamp((len - k) / (len * .42), 0, 1))) * (1 - smooth(clamp(out / .3, 0, 1))); if (k >= len && !on.hold || out > .3) { laid = false; return stop(); }
      T.copy(on.at); T.y += (on.up || 0) + (on.rise ? on.rise[0] + (on.rise[1] - on.rise[0]) * smooth(clamp(k / len, 0, 1)) : 0); dir.copy(T).sub(pos); const far = dir.length(); dir.normalize(); face(pos, T, Q); P.copy(pos).addScaledVector(dir, Math.min(on.push || 0, far * .3) * w); P.y += (on.lift || 0) * w; R.copy(quat).slerp(Q, w * (on.turn ?? .9)); put(P, R, fov + ((!on.lens ? fov : innerWidth < innerHeight ? on.tall || on.lens + 14 : on.lens) - fov) * w); return; }
    if (steer) return cut(); k += dt; if (k >= len && on.then) lay(on.then, innerWidth < innerHeight); if (k >= len) { laid = false; return stop(); }
    if (k > .35 && !title.classList.contains('on') && k < len - 1) title.classList.add('on'); if (k > len - .9 && !on.then) title.classList.remove('on'); if (on.wave && !waved && k > on.wave * len) { waved = true; bears()[1].wave = 1.1; }
    if (calm.matches) { const u = on.still ?? .25; frame(u, lead); veil.style.opacity = clamp((k - len + .35) / .3, 0, 1).toFixed(2); if (k > len - .03) { veil.hidden = true; } return; }
    frame(ease(k / len), lead);
  };
  function frame(u, lead) { // u: 0..1 along the way, 1 is the play camera
    if (on.ride) { d0.subVectors(lead.root.position, d0); if (d0.lengthSq() < 4) { for (let i = 0; i < path.points.length; i++) path.points[i].add(d0); for (let i = 0; i < eye.points.length; i++) eye.points[i].add(d0); base.add(d0); if (end) end.add(d0); } d0.copy(lead.root.position); }
    if (on.then) { path.getPointAt(u, P); eye.getPoint(u, L); face(P, L, Q); put(P, Q, key(lens, u)); onLook?.(P); return; }
    dir.set(0, 0, -1).applyQuaternion(quat); const n = path.points.length - 1, D = Math.max(2, Math.hypot(pos.x - lead.root.position.x, pos.z - lead.root.position.z) + 1.5);
    if (!end) { end = E.copy(pos); path.points[n].copy(pos); eye.points[eye.points.length - 1].copy(pos).addScaledVector(dir, D); path.updateArcLengths(); }
    path.getPointAt(on.grow ? (Math.exp(on.grow * u) - 1) / (Math.exp(on.grow) - 1) : u, P); eye.getPoint(u, L); P.addScaledVector(T.subVectors(pos, end), u); // the play camera may have moved on a little since the start
    face(P, L, Q); const w = smooth(clamp((u - .72) / .28, 0, 1)); if (w) Q.slerp(quat, w); lens[lens.length - 1] = fov; put(P, Q, key(lens, u)); onLook?.(P);
  }
  // a tap or a key: at once in the play camera; from nearby it glides over within a blink
  function cut() { const near = P.distanceTo(pos) < 5; if (!on?.p) return stop(); T.copy(P); stop(); if (!near) { put(pos, quat, fov); laid = false; return; } glide.p.copy(T); glide.k = .22; }
  const glide = { p: new V3(), k: 0 };
  return { open, moment, fresh: id => !!SHOTS[id] && !save.shots?.[id], before, stop, get on() { return !!on; }, get film() { return !!on?.p; }, get far() { return !!on?.then; }, get u() { return k / len; }, get k() { return k; },
    after(dt, mode, aimed) { after(dt, mode); if (mode === 'photo') hold(dt, aimed); else if (RAIL.on > 0 && !on && glide.k <= 0 && !calm.matches && (mode === 'play' || mode === 'talk')) { pos.copy(camera.position); quat.copy(camera.quaternion); fov = 0; laid = true; quake(camera, .8); } if (RAIL.on > 0) RAIL.on--; /* on board the picture sways a little with the rails */ if (glide.k > 0) { glide.k -= dt; if (!on && glide.k > 0 && mode === 'play') { pos.copy(camera.position); quat.copy(camera.quaternion); fov = camera.fov; laid = true; const w = smooth(glide.k / .22); P.copy(pos).lerp(glide.p, w); put(P, quat, fov); } } },
    skip() { if (!on) return false; if (on.p) { if (laid) cut(); else stop(); return true; } if (!out) out = .001; return false; } };
}
