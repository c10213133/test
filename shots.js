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
  hsr: { t: 5.2, p: [[-5.5, 1.05, -21.8], [-5.2, 1.35, -14], [-3.4, 1.9, -8.2]], l: [[-6.6, 2.0, -9], [-3.4, 2.3, 2], [-.6, 1.9, 13]], lens: [44, 50], tall: { p: [[-5.3, 1.05, -23], [-5.0, 1.4, -14.6], [-3.0, 2.0, -8]], l: [[-7.2, 1.9, -9], [-3.6, 2.6, 2], [-.5, 2.0, 13]], lens: [46, 52] } }, // along the train's nose and under the steel trees to the two bears
  lounge: { t: 4, p: [[-3.5, 1.5, 8], [-2.5, 1.7, 1]], l: [[-16, 2, 12], [-6, 1.6, 12]], lens: [44, 48] },
  hotel: { t: 4.2, p: [[-8, 10, -9], [-4, 6.5, -9]], l: [[6, 3, 14], [1, 2, 8]], lens: [44, 48] },
  icon: { t: 6.2, p: [[16, 7, -96], [12, 6.5, -62], [5, 4.6, -26], [1, 2.8, -8]], l: [[2, 30, 30], [2, 24, 24], [1, 13, 18], [.6, 5, 16]], lens: [54, 52, 48], tall: { p: [[13, 8, -128], [10, 7.5, -84], [4, 5, -32], [.6, 2.8, -8]], l: [[2, 34, 30], [2, 27, 24], [1, 14, 18], [.6, 5, 16]], lens: [50, 50, 48] } }, // the whole front from the river, over the fountains to the door
  pier: { t: 4.6, p: [[13, 5.4, 7], [6, 3.4, -1]], l: [[5, 3.6, 34], [2, 2.4, 16]], lens: [44, 48] }, // over the heads of the guests to the ship with her lit rooms
  boat: { t: 5, ride: 1, p: [[-13, -2.1, 11], [-11, -.6, 4], [-6, 2.4, -1.6]], l: [[-176, 26, 172], [-90, 14, 100], [-6, 2, 14]], lens: [30, 42, 50], tall: { lens: [24, 38, 50] } },
  palace: { t: 5.4, p: [[-1.9, .9, 9.2], [-1.5, 1.35, 4.6], [-1.4, 2.2, -1.2]], l: [[-6.4, 3.9, 12.6], [-2.4, 4.6, 18], [0, 3.6, 18]], lens: [34, 42, 50], tall: { lens: [28, 38, 50] } }, // under the gaze of the green giant, then back until the chapel stands between the two guards
  watpho: { t: 4.4, p: [[2.2, 1.3, 6], [1.9, 1.7, 2]], l: [[-1.5, 8, 17], [-1.4, 5, 15]], lens: [40, 50] },
  tien: { t: 5, p: [[-3.6, 7.2, 13], [-2.6, 6.4, 6], [-.8, 4.2, -1.6]], l: [[2, 4.4, 34], [.6, 3, 24], [0, 2, 13]], lens: [40, 46, 50] }, // under the wires and the paper flags, down over the heads of the crowd
  canal: { t: 5, ride: 1, p: [[3.2, .6, 16], [4.6, 1.0, 8], [3.6, 1.8, 0], [1.2, 2.8, -5.5]], l: [[-.4, 1.4, 0], [-.6, 1.3, -1], [-.4, 1.3, 5], [0, 1.4, 12]], lens: [34, 44, 50] }, // low over the water: the painted bow comes, passes, and the lens turns after it
  arun: { t: 6.2, grow: 2.7, p: [[-6.2, 3.3, 71.4], [-4.6, 4.2, 66.5], [-1, 8.5, 48], [1.6, 8, 18], [1.5, 4.4, 1]], l: [[-9.4, 4.2, 78], [-7, 6.5, 80], [-2, 17, 88], [0, 25, 90], [0, 18, 60]], lens: [46, 48, 48], still: .8 },
  dinner: { t: 4.4, p: [[-6, 1.3, 9], [-3, 1.6, 3]], l: [[-14, 20, 158], [-8, 11, 110]], lens: [32, 44] },
  massage: { t: 3.6, p: [[-3.5, .5, 3], [-2.4, 1.2, 0]], l: [[2, .6, 4], [0, 1.2, 4]], lens: [40, 48] },
  safari: { t: 4.8, p: [[-9.5, .8, 11.5], [-5.6, 1.5, 6], [-2.8, 2.2, -1]], l: [[-.4, 1.2, 14.8], [1, 1.6, 15], [-.4, 1.8, 13]], lens: [34, 44, 50] }, // along the fence past the waiting jeep, the plain opens behind it
  torkor: { t: 4.6, p: [[-7.5, 1.9, .5], [-4, 2.2, -.3]], l: [[-1, 1.4, 1.8], [2, 1.5, 3.5]], lens: [38, 46] }, // down the front aisle, one bright island of fruit after the other
  chatu: { t: 5.2, p: [[-3.6, 8.6, 6], [-2.4, 6.4, 1.6], [-.6, 3.2, -2.4]], l: [[0, 8.6, 17], [0, 5, 17], [0, 2.2, 12]], lens: [46, 50, 52], tall: { p: [[-3.4, 9, -3], [-2.2, 6.6, -3.4], [-.4, 3.4, -4]], l: [[0, 9, 17], [0, 5.4, 17], [0, 2.4, 12]], lens: [46, 50, 52] } },
  talat: { t: 4.8, p: [[-.75, .7, 14], [-.7, .95, 7], [.9, 1.7, .4]], l: [[-1.5, .8, 20], [-.6, 1.3, 17], [0, 1.9, 12]], lens: [36, 44, 50] }, // low past the greasy engines, then up to the end of the lane
  yao: { t: 4.8, p: [[0, 10, 13.5], [0, 7.4, 6.6], [0, 5.2, 0]], l: [[0, 5.5, 42], [0, 4.6, 32], [0, 3, 18]], lens: [44, 50] },
  hotel3: { t: 3.8, p: [[1.7, 1.5, 4.4], [1.3, 1.7, .4]], l: [[4.4, .8, 7.6], [1.4, 1.3, 7]], lens: [40, 48] },
  float: { t: 4.4, p: [[-10, -.3, 14], [-7.5, 1.2, 3]], l: [[-6, 2, 40], [-3, 2, 20]], lens: [42, 48] },
  ayut: { t: 5.2, p: [[4.4, .35, 16], [3.2, .8, 8.5], [2.4, 1.7, .4]], l: [[-2, 5.5, 40], [-1.4, 5.4, 44], [0, 4.6, 36]], lens: [34, 42, 48], tall: { l: [[-1, 9, 40], [-1, 8, 44], [0, 5, 36]], lens: [30, 40, 48] } }, // out of the grass and the old bricks, the towers rise
  skybar3: { t: 5, p: [[.35, 1.5, -11.2], [.1, 1.65, -8.4], [-.5, 2.1, -6.6]], l: [[0, 2.6, 4], [0, 4.4, 14], [0, 4.6, 17]], lens: [50, 48, 50], tall: { lens: [46, 44, 48] } }, // out of the lift, under the creepers, the whole tree
  hotaru3: { first: { t: 7.6, p: [[3.7, 1.5, 11.4], [3.0, 1.75, 8.6], [2.2, 1.95, 6.2], [1.45, 2.1, 4.6], [.95, 2.05, 3.1], [.55, 1.76, 1.62]], l: [[3.15, 2.45, 6.4], [3.1, 2.6, 6.0], [2.0, 2.1, 2.5], [.9, 1.9, -3], [.2, 1.4, -.6], [.0, 1.10, .35]], lens: [40, 46, 50, 42] }, t: 3, p: [[-1.5, 1.45, 1.6], [-1.1, 1.9, -1.4]], l: [[-3.2, 1.6, 9], [-1.4, 1.6, 8]], lens: [46, 50] }, // name, through the curtain, past the lantern, down to the hands of the chef; then the two guests
  cafe4: { t: 3.6, p: [[-3, 1, 5], [-2.4, 1.4, 0]], l: [[3, 1.4, 8], [1, 1.4, 7]], lens: [40, 48] },
  pool4: { t: 4.2, p: [[8.4, .8, 13], [6.4, 1.3, 5]], l: [[13, 4, 50], [5, 3, 30]], lens: [44, 48] },
  air4: { t: 5, p: [[-7, 1.2, 9], [-13, 2.2, -2], [-20, 3.6, -14]], l: [[-1, 1.2, -3], [0, .6, 0], [2, 0, 2]], lens: [36, 42, 46] },
  din4: { first: { t: 4.2, p: [[-33, 1.6, -15], [-31, 2.4, -14], [-27, 3.4, -12]], l: [[-8, 4.6, 0], [-7, 4.4, 0], [-6, 4.2, 0]], lens: [42, 46] }, t: 2.6, p: [[-1.3, 1.8, 1.6]], l: [[-.6, .9, 8]], lens: [46] },
  pier4: { t: 4.4, p: [[-10, -.3, 0], [-6, 1.6, -4]], l: [[-2, 3, 16], [0, 2, 10]], lens: [42, 48] },
  cabin6: { t: 5, p: [[.55, .92, .30], [1.1, 1.2, .75], [1.75, 1.6, .9]], l: [[.62, .66, -.88], [.5, .72, -1.3], [.35, .8, -1.8]], lens: [30, 38, 46] }, // close to two sleepers, then back over the quilt to the swan of towels
  sun6: { t: 5.2, p: [[-.7, 1.30, 3.2], [-2.4, 1.5, 2.6], [-3.3, 2.0, .1], [-2.0, 2.2, -2.6]], l: [[-.42, 1.15, 0], [-.42, 1.2, 0], [-.4, 1.4, .1], [-.35, 1.7, 2.2]], lens: [44, 48, 50] },
  deck: { first: { t: 3.8, p: [[21, 2.2, 12.5], [30, 3.4, 26], [36, 6, 41]], l: [[14, 3.2, 1], [6, 3.6, 0], [0, 4.4, 0]], lens: [40, 46] }, t: 2.4, p: [[-1.1, 1.75, 1.4]], l: [[.3, .9, 7]], lens: [44] }, // out at sea: the bow with her name, then all of her; a cut, and back between the bears
  tender6: { t: 4.4, p: [[-13, 4.5, 14], [-8, 3.2, 9]], l: [[0, 3, -8], [0, 1.4, 1]], lens: [40, 44] },
  simi6: { t: 5.2, p: [[3.6, .30, -8.6], [2.9, .55, -7], [1.2, 1.5, -5.6]], l: [[-9, 9, 60], [-6, 7, 50], [-1, 4, 30]], lens: [26, 38, 50], tall: { lens: [22, 36, 50] } }, // down on the clear water: first the rock like a sail, then the bay
  eden: { t: 5, p: [[4, .6, 4], [3, 1.6, -2]], l: [[0, -4, 12], [0, -1, 6]], lens: [48, 54] },
  numchai: { t: 4.8, p: [[2.6, -1.3, 7.5], [3.4, -.4, 3.5], [2.2, .8, -1.6]], l: [[-1.6, -1.8, 10.5], [-.8, -1.2, 9.5], [0, -.8, 7]], lens: [40, 48, 54] }, // over the corals in the light of the torch
  bon: { t: 5, p: [[-4.4, -2.2, 6.5], [-3.6, -.8, 2], [-1.8, 1, -2.4]], l: [[2, .6, 15], [1, .2, 11], [0, -.4, 8]], lens: [42, 50, 54], tall: { l: [[2, -2.4, 15], [1, -1.6, 11], [0, -.8, 8]] } }, // along the wall, out into the blue where the mantas pass
  rich: { t: 4.6, p: [[-3, -1.6, 7], [-3.4, .8, 0]], l: [[4, -3.4, 16], [0, -1, 8]], lens: [46, 54] },
  tachai: { t: 4.6, p: [[5, .4, 4], [3, 1.4, -2]], l: [[0, -3, 13], [0, -1, 7]], lens: [46, 54] },
  wreck: { t: 5.2, p: [[1.5, 6.4, 7.5], [.6, 5.6, 3], [-.6, 3, -3]], l: [[-.4, -6, 12.5], [0, -4, 13], [0, -1, 10]], lens: [46, 52, 54] }, // from high above the hull, then sinking to the bears
  deck8: { first: { t: 3.8, p: [[31, 1.3, -3], [33, 2.8, -17], [35, 6.5, -40]], l: [[15, 3.4, 0], [7, 4, 0], [0, 4.4, 0]], lens: [38, 46] }, t: 2.4, p: [[-1.3, 1.8, 1.6]], l: [[-.6, .9, 8]], lens: [44] },
  pier8: { first: { t: 3, p: [[13, 2.0, 1.4], [4, 2.4, 2.9]], l: [[-3, 3, -7], [-10, 3.2, -8]], lens: [46] }, t: 3.4, p: [[9, .3, 4], [6, 1.7, -1]], l: [[-2, 3, 26], [0, 2, 14]], lens: [40, 48] },
  roof8: { t: 4.8, p: [[1.3, .5, 11], [1.35, .9, 5], [1.2, 1.7, .8]], l: [[-6, 3.4, 90], [-3, 3, 70], [0, 2, 24]], lens: [30, 40, 48] }, // the sun over the edge of the pool, then back between the parasols
  day9: { t: 4.2, p: [[9, 7, -7.4], [4.4, 4.6, -6.4]], l: [[0, 1, 6], [0, 1.5, 6]], lens: [44, 50] },
  pool9: { t: 4.2, p: [[1.5, 1.7, 5], [1.5, 2, .6]], l: [[-2, 1.2, 18], [0, 1.2, 9]], lens: [44, 50], ride: 1 },
  eve9: { t: 4.2, ride: 1, p: [[-3.4, 1.8, 7], [-3, 1.9, 1]], l: [[1, 1.4, 20], [0, 1.2, 10]], lens: [42, 50] },
  star9: { t: 4.6, p: [[1.7, 1, 4], [1.6, 1.6, 0]], l: [[0, 16, 22], [0, 5, 16]], lens: [48, 50] },
  morn10: { t: 4, p: [[1.5, 1.6, 9], [1.2, 1.7, 2]], l: [[-10, 2, 60], [0, 2, 30]], lens: [40, 48] },
  cab1: { t: 4, p: [[-.3, 1.6, -1], [-.25, 1.75, -2.2]], l: [[-6, 1, 3], [-2, 1.2, 5]], lens: [36, 48] },
  cab2: { t: 4.6, p: [[.14, 1.05, 6.4], [.55, 1.9, 3.0], [.6, 2.05, .6]], l: [[-1.2, 1.3, 12], [0, 1.35, 12], [0, 1.3, 9]], lens: [38, 46, 50] },
  home10: { t: 4, p: [[3.5, 1.5, 3], [2, 1.5, 0]], l: [[7, 1.8, 8], [2, 1.4, 5]], lens: [42, 48] },
};

// Highlights inside a place: the first time the subject of this step is within `near` metres. lens: height of view, push: metres closer.
export const MOMENTS = {
  '1231photoArun': { near: 330, front: -2, t: 3.4, lens: 14, tall: 21, turn: 1, rise: [-18, 10], push: 7 }, // Wat Arun in its floodlight, from the water up to the crown
  '0101sunset': { near: 400, t: 3.4, lens: 13, tall: 19, turn: 1, rise: [-24, 14] }, // the great prang against the evening, from its foot up to the crown
  '0102giraffe': { near: 36, t: 2, lens: 34, push: 1.5 },
  '0105whale': { near: 25, t: 2.6, lens: 46, push: 1, turn: 1 },
};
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
    after(dt, mode, aimed) { after(dt, mode); if (mode === 'photo') hold(dt, aimed); if (glide.k > 0) { glide.k -= dt; if (!on && glide.k > 0 && mode === 'play') { pos.copy(camera.position); quat.copy(camera.quaternion); fov = camera.fov; laid = true; const w = smooth(glide.k / .22); P.copy(pos).lerp(glide.p, w); put(P, quat, fov); } } },
    skip() { if (!on) return false; if (on.p) { if (laid) cut(); else stop(); return true; } if (!out) out = .001; return false; } };
}
