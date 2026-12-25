// Small chance meetings, one or two to a place, each at home exactly there: a cat that comes along for a while, a kingfisher over the
// canal, a gecko that calls its name. Never a task: nothing asks for it, nothing is lost without it, nothing stands in the way.
// This file is the stage: it is fetched behind the dark screen, the joys themselves lie in joys_31.js, joys_town.js and joys_sea.js.
// A joy: { zone: id or [ids], name: the sticker, from: seconds after arrival, life: seconds, need: models, when(): may it begin,
//   start(e): false when there is no room, tick(e, dt): true when it is over, end(e) }. e.t runs from 0; e.o holds its things.
// Cost: while no joy is on, nothing is drawn. All things share four materials, made ready with the place.
import * as THREE from 'three';
import { fetchModel, openModel } from './models.js';
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a = 0, b = 1) => a + Math.random() * (b - a), smooth = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const SETS = { 1231: [() => import('./joys_31.js'), 'joys_31.json'], '0101': [() => import('./joys_town.js'), 'joys_town.json'], '0104': [() => import('./joys_sea.js'), 'joys_sea.json'] };
SETS['0102'] = SETS['0103'] = SETS['0101']; for (const k of ['0105', '0108', '0109', '0110']) SETS[k] = SETS['0104'];

export function installJoys({ api, save, store, free, sing }) {
  const world = api.world(), root = new THREE.Group(); root.name = 'joys'; root.userData.live = true; root.visible = false; world.scene.add(root);
  // ---- materials and pictures ----
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, name: 'joy' });
  const pic = f => { const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const disc = (k, stops, x = 64, y = 64, r = 63) => { const g = k.createRadialGradient(x, y, 0, x, y, r); for (const [a, c] of stops) g.addColorStop(a, c); k.fillStyle = g; k.fillRect(0, 0, 128, 128); };
  const DRAW = {
    glow: k => disc(k, [[0, '#fff'], [.12, '#fffc'], [.4, '#fff4'], [1, '#fff0']]),
    bubble: k => { disc(k, [[0, '#fff0'], [.78, '#fff1'], [.92, '#9fe8ff88'], [.965, '#ffc4f0cc'], [.99, '#fff0']]); disc(k, [[0, '#ffffffee'], [1, '#fff0']], 42, 40, 15); disc(k, [[0, '#ffffff99'], [1, '#fff0']], 88, 90, 9); },
    glory: k => { disc(k, [[0, '#0000'], [.30, '#0000'], [.38, '#5a78ff77'], [.46, '#4ad0c088'], [.54, '#ffe27a99'], [.62, '#ff8a5a88'], [.72, '#ff5a7a33'], [.80, '#0000']]); k.fillStyle = '#22405a88'; k.fillRect(54, 62, 20, 4); k.fillRect(62, 52, 4, 24); k.fillRect(54, 59, 3, 10); },
    shade: k => disc(k, [[0, '#000000aa'], [.45, '#00000070'], [1, '#0000']]),
  }, pics = {}, tex = n => pics[n] ||= pic(DRAW[n]);
  const card = new THREE.MeshBasicMaterial({ map: tex('glow'), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), dark = new THREE.MeshBasicMaterial({ map: tex('shade'), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const many = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.frustumCulled = false; o.count = 0; o.visible = false; root.add(o); return o; };
  const NC = 40, ND = 90, cards = many(new THREE.PlaneGeometry(1, 1), card, NC), shades = many(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), dark, 6), dots = many(new THREE.OctahedronGeometry(.5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ND); cards.renderOrder = 6; shades.renderOrder = 1;
  const first = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('color', new THREE.Uint16BufferAttribute(12, 4, true)), std); first.receiveShadow = true; first.visible = false; root.add(first); { const o = many(first.geometry, std, 1); o.receiveShadow = true; }
  root.traverse(o => o.layers.set(1));
  let e = null;
  // ---- models ----
  const kit = new Map(), props = new Set(); let list = [], lv = null;
  const plain = o => { o.traverse(k => { k.layers.set(1); if (k.isMesh) { k.receiveShadow = true; k.castShadow = false; } }); return o; };
  function get(n) { // one copy of each model is enough
    let o = kit.get(n); if (!o) return null; if (o.isBufferGeometry) { const g = o; o = new THREE.Mesh(g, std); o.name = n; kit.set(n, o); } if (!o.parent) root.add(plain(o)); if (e?.used.has(n)) return o; e?.used.add(n); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.dir = null; o.v = 0; o.wag = 0; o.visible = true; for (const k of o.children) k.visible = true; return o;
  }
  function prop(n, src) { let o = kit.get(n); if (!o) { o = world.get(src).clone(); o.userData = {}; kit.set(n, o); props.add(n); } return get(n); } // a second copy of a model of the game
  // a shape from code: [geometry, colour or f(x, y, z) => colour] ...
  const C = new THREE.Color(); function shape(n, L) { if (kit.has(n)) return; const P = [], N = [], K = []; for (const [g0, c] of L) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); C.set(typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i)) : c); K.push(C.r, C.g, C.b, 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); /* four numbers, like the packed models: the same shader for all */ kit.set(n, g); }
  // ---- loose bits: petals, sparks, drops. v: speed, g: pull down, k: life in seconds ----
  const bits = Array.from({ length: ND }, () => ({ p: new V3(), v: new V3(), c: new THREE.Color(), k: 0, s: 0, g: 0, d: 0, l: 1 })); let bi = 0, bitsOn = false;
  function bit(x, y, z, vx, vy, vz, color, o = {}) { const b = bits[bi = (bi + 1) % ND]; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.c.set(color).multiplyScalar(o.lum || 1); b.l = b.k = o.life || 1; b.s = o.size || .06; b.g = o.g ?? 5; b.d = o.drag || 0; bitsOn = true; return b; }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), P = new V3(), E = new THREE.Euler(), A = new V3(), B = new V3();
  function drawBits(dt) { let n = 0; for (const b of bits) { if (b.k <= 0) continue; b.k -= dt; if (b.k <= 0) continue; b.v.y -= b.g * dt; if (b.d) b.v.multiplyScalar(Math.exp(-b.d * dt)); b.p.addScaledVector(b.v, dt); const u = b.k / b.l; M.compose(b.p, Q.setFromEuler(E.set(b.k * 5, b.k * 4, 0)), S.setScalar(b.s * Math.min(1, u * 2.4))); dots.setMatrixAt(n, M); dots.setColorAt(n++, b.c); } dots.count = n; dots.visible = n > 0; bitsOn = n > 0; if (n) dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true; }
  // ---- soft pictures that face the eye (each frame anew): show(x, y, z, size, colour, light) and shade(x, y, z, size) ----
  let nc = 0, ns = 0; const show = (x, y, z, s, color = '#fff', lum = 1, sy = s, rot = 0) => { if (nc >= NC) return; Q.copy(api.camera.quaternion); if (rot) Q.multiply(B4.setFromAxisAngle(Z, rot)); M.compose(P.set(x, y, z), Q, S.set(s, sy, 1)); cards.setMatrixAt(nc, M); cards.setColorAt(nc++, C.set(color).multiplyScalar(lum)); }, Z = new V3(0, 0, 1), B4 = new THREE.Quaternion();
  const shade = (x, y, z, s) => { if (ns < 6) { M.makeScale(s, 1, s).setPosition(x, y + .015, z); shades.setMatrixAt(ns++, M); } };
  // many of one small shape in one draw: c.n = 0, c.put(...) for each, c.done()
  const crowds = {}; function crowd(n, cnt, geo, lit) { let c = crowds[n]; if (!c) { const o = many(geo(), lit ? std : dots.material, cnt); o.layers.set(1); o.receiveShadow = !!lit; c = crowds[n] = { o, n: 0, put(x, y, z, rx, ry, rz, sx, sy, color) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sy)); E.order = 'XYZ'; o.setMatrixAt(c.n, M); o.setColorAt(c.n++, C.set(color)); }, done() { o.count = c.n; o.visible = c.n > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } }; } return c; }
  // ---- where things may be ----
  const act = () => api.act.l, floor = (x, z) => api.zone.ground ? api.zone.ground(x, z) : act().y, open = (x, z) => free(x, z, act().y);
  const ahead = (d, side = 0, o = new V3()) => { const s = Math.sin(api.yaw + PI), c = Math.cos(api.yaw + PI), a = act(); return o.set(a.x + s * d - c * side, a.y, a.z + c * d + s * side); }; // d metres into the picture, side metres to the right
  // a free place d0 to d1 metres ahead, beside the leading bear: far enough out that it does not hide the spot, near enough to be in the picture
  const spot = (d0, d1, w = 0, o = new V3()) => { const s0 = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 30; i++) { const d = rnd(d0, d1), k = innerWidth < innerHeight ? rnd(.15, .27) : rnd(.17, .42); ahead(d, (i & 1 ? -s0 : s0) * k * (4.6 + d), o); if (open(o.x, o.z)) return o; } return null; };
  // the point on level y that the camera sees at (x, y of the screen, -1..1); null above the horizon
  const onLevel = (sx, sy, y, o = new V3()) => { const c = api.camera, p = c.position; near.set(sx, sy, .5).unproject(c).sub(p); if (near.y > -.01) return null; const k = (y - p.y) / near.y; return o.copy(p).addScaledVector(near, k).sub(api.off); };
  const inView = v => { near.copy(v).add(api.off).project(api.camera); const a = Math.abs(near.x), y = near.y; return near.z < 1 && a < .85 && y > -.6 && y < .85 && !(a < .3 && y < .1); }; // seen now, and not behind the bear
  const wide = () => innerWidth < innerHeight ? .62 : 1; // half the picture is narrow on a phone held upright
  // ---- moving ----
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function go4(o, x, z, v, dt, near = .05) { // on four legs towards a place; the legs swing with the way made
    const p = o.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), to = d > near ? v : 0; o.v = (o.v || 0) + (to - (o.v || 0)) * Math.min(1, dt * 6); if (d > near) o.rotation.y = turn(o.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 9)); const s = o.v * dt; if (d > near) { p.x += dx / d * Math.min(s, d); p.z += dz / d * Math.min(s, d); } p.y = floor(p.x, p.z); o.ph = (o.ph || 0) + s / o.scale.x * 15; const a = Math.min(1, o.v / 1.2) * .62;
    for (let i = 0; i < 4; i++) { const l = o.getObjectByName('leg' + i); if (l) l.rotation.x = Math.sin(o.ph + (i === 0 || i === 3 ? 0 : PI)) * a; } p.y += Math.abs(Math.sin(o.ph)) * .012 * a * o.scale.x; const t = o.getObjectByName('tail'); if (t) { t.rotation.z = Math.sin(api.T() * (o.wag || 2.2)) * (o.wag ? .5 : .28); } return d;
  }
  const glance = (o, at, dt) => { const h = o.getObjectByName('head'); if (h) { const y = at ? Math.atan2(at.x - o.position.x, at.z - o.position.z) - o.rotation.y : 0; h.rotation.y += (clamp(Math.atan2(Math.sin(y), Math.cos(y)), -.9, .9) - h.rotation.y) * Math.min(1, dt * 5); h.rotation.x += ((at ? -.28 : 0) - h.rotation.x) * Math.min(1, dt * 5); } };
  const flap = (o, t, rate = 24, amp = .9, rest = .15) => { const w = Math.sin(t * rate) * amp + rest; const l = o.getObjectByName('wingL'), r = o.getObjectByName('wingR'); if (l) l.rotation.z = w; if (r) r.rotation.z = -w; }, wings = (o, on) => { for (const n of ['wingL', 'wingR']) { const w = o.getObjectByName(n); if (w) w.visible = on; } };
  const fly = (o, to, v, dt, bank = 4) => { const p = o.position; A.copy(to).sub(p); const d = A.length(); if (d > 1e-3) { A.divideScalar(d); o.dir ||= A.clone(); o.dir.lerp(A, Math.min(1, dt * bank)).normalize(); p.addScaledVector(o.dir, Math.min(d, v * dt)); o.rotation.set(-Math.asin(clamp(o.dir.y, -1, 1)) * .8, Math.atan2(o.dir.x, o.dir.z), 0, 'YXZ'); } return d; };
  const headOf = (b, o) => { b.p.head.getWorldPosition(o); return root.worldToLocal(o); };
  // ---- sticker ----
  const css = document.createElement('style'); css.textContent = `#joy{position:absolute;left:calc(14px + var(--sl));top:44%;max-width:min(58vw,260px);background:#fffaf0;color:#3a2a20;font-weight:700;font-size:15px;line-height:1.25;border-radius:14px 14px 14px 4px;padding:8px 14px 8px 34px;box-shadow:0 2px 10px #0004;transform:translateX(-120%) rotate(-6deg);opacity:0;transition:transform .45s cubic-bezier(.2,1.4,.4,1),opacity .3s;pointer-events:none}#joy.on{transform:rotate(-2deg);opacity:1}#joy:before{content:"";position:absolute;left:11px;top:calc(50% - 8px);width:16px;height:16px;background:#ff9a5a;clip-path:polygon(50% 0,63% 33%,100% 36%,71% 59%,81% 96%,50% 75%,19% 96%,29% 59%,0 36%,37% 33%)}#joy small{display:block;font-weight:500;font-size:12px;opacity:.75}:is(.shot,.film,.chat) #joy{display:none}@media(max-height:460px){#joy{font-size:14px;padding-block:6px}}@media(prefers-reduced-motion:reduce){#joy{transition:opacity .3s;transform:none}}`; document.head.append(css);
  const pill = document.createElement('div'); pill.id = 'joy'; pill.innerHTML = '<span></span><small></small>'; document.getElementById('hud')?.append(pill); let pillT;
  function sticker(j) { const all = save.joys ||= {}, fresh = !all[j.id]; all[j.id] = (all[j.id] || 0) + 1; if (fresh) store(); pill.children[0].textContent = j.name; pill.children[1].textContent = fresh ? `Little moments: ${Object.keys(all).length}` : 'Seen again'; pill.classList.add('on'); clearTimeout(pillT); pillT = setTimeout(() => pill.classList.remove('on'), 3400); if (fresh) api.play('good'); }
  // ---- the run of things ----
  let zid = null, t = 0, next = 1e9, left = 0; const seen = new V3(), near = new V3();
  const K = { THREE, V3, kit, PI, clamp, rnd, smooth, turn, api, world, root, act, get, prop, shape, crowd, bits, bit, show, shade, floor, open, ahead, spot, inView, onLevel, wide, flat, go4, glance, flap, wings, fly, headOf, sing: L => sing(L), std, get e() { return e; },
    get big() { return api.big; }, get cub() { return api.cub; }, wave(b = api.cub, k = .9) { b.wave = Math.max(b.wave, k); }, hop(b = api.cub) { if (b.ground && b.vel && !api.zone.drive) { b.vel.y = 3.1; b.ground = false; } }, look(v) { e.eye = v; }, sticker: j => sticker(j) };
  function stop(leave) { if (leave) { zid = null; api.joyDue = false; } if (!e) return; e.j.end?.(e, K); e = null; for (const o of root.children) o.visible = false; cards.count = shades.count = dots.count = 0; bitsOn = false; for (const b of bits) b.k = 0; card.map = tex('glow'); root.visible = false; api.joy = api.joyDue = false; }
  function go(id) { const j = list.find(q => q.id === id); if (!j || j.need?.some(n => !kit.has(n))) return false; stop(); api.off && root.position.copy(api.off); const q = e = { j, id, t: 0, used: new Set(), eye: null, look: 0 }; root.updateMatrixWorld(); if (j.start(q, K) === false) { e = null; for (const o of root.children) o.visible = false; return false; } if (j.pic) card.map = tex(j.pic); card.blending = j.over ? THREE.NormalBlending : THREE.AdditiveBlending; root.visible = true; api.joy = true; return true; }
  function pick() { const L = list.filter(j => j.zones.includes(zid) && !done.has(j.id) && (!!j.spa === (api.mode === 'spa')) && (!j.when || j.when(K))); L.sort((a, b) => (save.joys?.[a.id] || 0) - (save.joys?.[b.id] || 0) || Math.random() - .5); for (const j of L) if (go(j.id)) { done.add(j.id); return true; } return false; }
  const done = new Set();
  function tick(dt) {
    const z = api.zone; if (!z) return; if (z.id !== zid) { stop(); zid = z.id; t = 0; left = 2; done.clear(); const L = list.filter(j => j.zones.includes(zid)); next = L.length ? Math.min(...L.map(j => j.from ?? 11)) + rnd(0, 5) : 1e9; pill.classList.remove('on'); }
    if (api.filming) return; const m = api.mode; if (m !== 'play' && m !== 'photo' && !(m === 'spa' && (!e || e.j.spa))) { if (e && m !== 'talk') stop(); return; }
    t += dt; api.joyDue = left === 2 && next < 1e8 && t < 40; /* what belongs to this place comes before the surprises that come anywhere */ if (!e) { if (t > next && left > 0 && !api.bonusOn?.() && (m === 'spa' || api.quiet(api.zone.id === 'hotel3' ? 0 : 3) /* a small room: food is always near */)) { if (pick()) { left--; next = 1e9; } else next = t + 4; } return; }
    root.position.copy(api.off); nc = ns = 0; e.t += dt; const over = e.j.tick(e, dt, K) || e.t > (e.j.life || 12); if (!e) return; if (bitsOn || dots.visible) drawBits(dt);
    cards.count = nc; cards.visible = nc > 0; if (nc) cards.instanceMatrix.needsUpdate = cards.instanceColor.needsUpdate = true; shades.count = ns; shades.visible = ns > 0; if (ns) shades.instanceMatrix.needsUpdate = true;
    if (e.eye && m === 'play') { near.copy(e.eye).add(api.off); api.cub.look = near; if (e.t > .5) api.big.look = near; if (!e.told) { seen.copy(near).project(api.camera); if (seen.z < 1 && Math.abs(seen.x) < .92 && Math.abs(seen.y) < .9) e.look += dt; if (e.look > (e.j.wait ?? .7)) { e.told = true; sticker(e.j); } } }
    if (over) { stop(); next = t + rnd(24, 40); }
  }
  // behind the dark screen: the joys of this day; their models may come a little later, that costs no hitch, because the materials are ready
  async function ready(id) {
    if (lv === id) return; lv = id; stop(true); list = []; for (const n of props) { kit.get(n)?.removeFromParent(); kit.delete(n); } props.clear(); const s = SETS[id]; if (!s) return; const m = await s[0](); if (lv !== id) return;
    m.make?.(K); list = Object.entries(m.JOYS).map(([k, j]) => ({ ...j, id: k, zones: [j.zone].flat() })); zid = null;
    if (s[1] && !kit.has(s[1])) { kit.set(s[1], 1); fetchModel(s[1]).then(openModel).then(g => { for (const o of [...g.children]) { o.traverse(k => { if (k.isMesh) k.material = std; if (k !== o) k.name = k.name.replace(/_\d+$/, ''); }); o.name = o.name.slice(2); o.parent.remove(o); kit.set(o.name, o); } }).catch(() => kit.delete(s[1])); }
  }
  return { root, ready, tick, go, stop, K, kit, get list() { return list; }, get now() { return e; }, get seen() { return Object.keys(save.joys || {}).length; } };
}
