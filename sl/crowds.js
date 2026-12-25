import * as THREE from 'three';
import { Walk, Circle, DATA } from './people.js';
// Life between the people: who talks with whom, who walks together, who serves, eats, prays, sweeps, dances. Placed once per zone, when it is built.
// Nothing here draws a random number, so the rest of the world stays as it is. All places are in the space of the zone.
const PI = Math.PI, E = PI / 2;
const FREE = { hands: ['relax', 'relax'], props: [] }, calm = { ...FREE, act: 'idle' };
export class Scene {
  constructor(w, z, g, y) { this.w = w; this.z = z; this.g = g; this.y = y; this.n = [...z.id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 1023, 7); }
  // one person. o.sit: on a chair; o.free: no obstacle
  one(x, zz, r, job, o = {}) { const { sit, free, flip, chair, ...look } = o; const p = this.w.person(this.g, x, zz, r, { job, seed: this.n++, lift: 0, ...look }, this.y - (sit ? .28 : 0)); if (sit) { p.still = true; p.chair = true; } if (flip) p.flip = flip; if (!free && !sit) this.w.col(this.z, x, zz, .5, .5, 99); return p; }
  // somebody who is already there: found by the job and the place, moved with the obstacle that stands for them
  move(job, x0, z0, x, zz, r, o = {}) { const p = this.w.people.find(p => p.root.parent === this.g && p.job === job && Math.hypot(p.root.position.x - x0, p.root.position.z - z0) < .6); if (!p) return null; const c = this.z.cols.find(c => Math.abs((c[0] + c[1]) / 2 - x0) < .2 && Math.abs((c[2] + c[3]) / 2 - z0) < .2 && c[1] - c[0] < .8); p.root.position.x = x; p.root.position.z = zz; p.root.rotation.y = p.home = r; if (c) { c[0] = x - .25; c[1] = x + .25; c[2] = zz - .25; c[3] = zz + .25; } if (o.act) p.act = o.act; if (o.sit) { p.still = p.chair = true; p.root.position.y = this.y - .28; if (c) this.z.cols.splice(this.z.cols.indexOf(c), 1); } return p; }
  // is there room for somebody? not in a wall or in goods, not on a stamp, at the start, at a place to talk or to buy, not on somebody else, not outside
  room(x, zz, sit) { const z = this.z, H = (a, b, d) => Math.hypot(a - x, b - zz) < d; if (z.rects.length && !z.rects.some(r => x > r[0] - .7 && x < r[1] + .7 && zz > r[2] - .7 && zz < r[3] + .7)) return !!sit; if (!sit && z.cols.some(c => c[4] > this.y + .2 && x > c[0] - .24 && x < c[1] + .24 && zz > c[2] - .24 && zz < c[3] + .24)) return false;
    if (z.stamps.some(q => H(q.x, q.z, 1)) || (z.spawn && H(z.spawn[0], z.spawn[2], 1.7))) return false; for (const k in z.spots) if (H(z.spots[k][0], z.spots[k][2], 1.05)) return false; for (const k in z.taste || {}) if (H(z.taste[k].p[0], z.taste[k].p[2], 1.05)) return false; return !this.w.people.some(p => p.root.parent === this.g && !p.route && H(p.root.position.x, p.root.position.z, sit ? .4 : .55) && Math.abs(p.root.position.y - this.y) < 1); }
  // the same as one() and ring() for places that other hands may still change: whoever has no room there is left out
  if(x, zz, r, job, o = {}) { return this.room(x, zz, o.sit) ? this.one(x, zz, r, job, o) : null; }
  group(L, o) { const cx = L.reduce((a, q) => a + q[0], 0) / L.length, cz = L.reduce((a, q) => a + q[1], 0) / L.length; return this.talk(L.map(q => this.if(q[0], q[1], Math.atan2(cx - q[0], cz - q[1]), q[2], { ...calm, ...q[3] })), o); }
  // [x, z, job, look] ... turned to their middle and talking
  ring(L, o) { const cx = L.reduce((a, q) => a + q[0], 0) / L.length, cz = L.reduce((a, q) => a + q[1], 0) / L.length; return this.talk(L.map(q => this.one(q[0], q[1], Math.atan2(cx - q[0], cz - q[1]), q[2], { ...calm, ...q[3] })), o); }
  talk(L, o) { L = L.filter(Boolean); if (L.length > 1) new Circle(L, o); return L; }
  // a photographer and those who pose, d metres apart; r: the way the photographer looks
  photo(x, zz, r, d, jobs, o) { const s = Math.sin(r), c = Math.cos(r), n = jobs.length; const a = this.one(x, zz, r, 'photographer', { act: 'photo', ...o }); jobs.forEach((j, i) => { const q = (i - (n - 1) / 2) * .66; this.one(x + s * d + c * q, zz + c * d - s * q, r + PI + (n > 1 ? (i - (n - 1) / 2) * .25 : 0), j, { ...FREE, act: i % 2 ? 'wave2' : 'pose' }); }); return a; }
  // people on a way together: [job, metres behind, metres to the left, look]
  walk(pts, sp, L, o) { const W = new Walk(pts, sp, o); return L.map(([job, lag, lane, look]) => { const q = W.at(lag, lane), p = this.one(q[0], q[1], q[2], job, { free: 1, ...look }); p.route = W; p.lag = lag; p.lane = lane; return p; }); }
  family(pts, o, a = 'summer', b = 'photographer', c = 'child') { const [m, k, f] = this.walk(pts, .72, [[a, 0, .52, FREE], [c, .06, 0, FREE], [b, 0, -.54, FREE]], o); m.hand = k; k.hand = m; f.act = 'idle'; k.act = 'idle'; m.act = 'idle'; new Circle([m, k, f], { gay: .1 }); return [m, k, f]; }
  // chairs round the table in the middle x, z: [aside, away, r, job, look]; a sofa, a couch, the edge of a couch, people up to the chest in the pool, passengers
  pair(x, zz, L) { return this.sofa(L.map(q => [x + q[0], zz + q[1], q[2], q[3], q[4]])); }
  sofa(L) { return this.talk(L.map(([x, zz, r, job, o]) => this.if(x, zz, r, job, { sit: 1, ...FREE, act: 'sit', ...o })), { gay: .3 }); }
  lounge(L) { for (const [x, zz, r, job] of L) this.if(x + Math.sin(r) * .12, zz, r, job, { sit: 1, ...FREE, act: 'sit' }); }
  edge(L) { this.lounge(L); }
  swim(L, y) { return this.talk(L.map(([x, zz, r, job, act]) => { const p = this.w.person(this.g, x, zz, r, { job, seed: this.n++, lift: 0, ...FREE, act }, y); p.turned = false; p.wet = true; return p; }), { gay: .4 }); }
  aboard() { const w = this.w, P = w.people.filter(p => w.under(p.root, this.g) && !p.grp && !p.route), at = p => p.root.position, used = new Set(); for (const p of P) { if (used.has(p)) continue; const L = P.filter(q => !used.has(q) && q.root.parent === p.root.parent && Math.abs(at(q).y - at(p).y) < .5 && Math.hypot(at(q).x - at(p).x, at(q).z - at(p).z) < 2.3); if (L.length > 1) { for (const q of L) used.add(q); this.talk(L, { gay: .35 }); } } }
  cabin() { const w = this.w, a = w.people.find(p => p.job === 'air' && p.act === 'carry' && Math.abs(p.root.position.x - 8.72) < .1); if (!a) return; /* one cabin serves both flights */ const g = a.root.parent; if (g.userData.full) return; g.userData.full = true; const P = w.people.filter(p => p.root.parent === g); [[-7, 1.1, 'tee', PHONE], [-7, -1.7, 'uncle'], [-5.6, -1.1, 'maxi'], [-4.2, 1.7, 'kidboy'], [-4.2, 1.1, 'tunic2'], [-2.8, -1.7, 'officeman', PHONE], [2.8, -1.1, 'tank'], [4.2, 1.1, 'grandpa'], [5.6, -1.7, 'tunic'], [7, 1.7, 'backpacker', { hands: ['relax', 'relax'], props: [], act: 'sit' }]].forEach(([x, z, job, o]) => { if (P.some(p => Math.hypot(p.root.position.x - x, p.root.position.z - z) < .45)) return; const p = w.person(g, x + .02, z, E, { job, seed: this.n++, lift: 0, ...FREE, act: 'sit', ...o }, -.28); p.still = p.chair = true; }); }
  // two or more at a table: [x, z, r, job, act]
  table(L) { return this.talk(L.map(([x, zz, r, job, act]) => this.one(x, zz, r, job, { sit: 1, act, ...(act === 'eat' ? { hands: ['relax', 'rod'], props: ['spoon'] } : act === 'drink' ? { hands: ['relax', 'cup'], props: ['cup'] } : FREE) })), { gay: .3 }); }
}
const DRINK = { act: 'drink', hands: ['relax', 'cup'], props: ['cup'] }, EAT = { act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] }, PHONE = { act: 'phone', hands: ['relax', 'phone'], props: ['phone'] }, LOOSE = { act: 'idle' };
const PLAN = {
  // one entry for every place. Coordinates as in the zone; keep doors, ways and stamps free (t_check.py)
  kushiro(s) {
    s.one(.9, -22.6, -2.2, 'coatman', { ...FREE, act: 'photo' }); s.one(-1.5, -24.4, .9, 'coatlady', { ...FREE, act: 'pose' }); s.ring([[.4, 5, 'coatman'], [1.1, 5.9, 'coatlady', FREE], [.2, 6.6, 'hoodie', FREE]], { gay: .3 });
    s.walk([[2.3, 30], [2.3, -4], [.3, -4], [.3, 30]], .7, [['coatlady', 0, 0, FREE], ['coatman', .4, .6, FREE]], { s: 4 }); s.one(-.2, -14, -E, 'hoodie', { ...FREE, act: 'photo' });
  },
  ride(s) {
    const sit = (x, z, r, job, o) => s.one(x, z, r, job, { sit: 1, ...FREE, act: 'sit', ...o }), L = [];
    for (const [z, a, b] of [[-23, 'coatlady', 'coatman'], [-17, 'coatman', 'coatlady'], [-13, 'hoodie', 0]]) { if (a) L.push(sit(-.92, z - .25, -E, a)); if (b) L.push(sit(-.92, z + .25, -E, b)); }
    for (const [x, z, a, b] of [[1.18, -21, 'hoodie', 'coatlady'], [1.18, -15, 'hoodie', 'coatman'], [-1.18, 3, 'coatlady', 'coatman'], [1.18, 5, 'coatman', 0], [-1.18, 27, 'hoodie', 'coatlady'], [1.18, 23, 'coatlady', 'coatman'], [1.18, 15, 'coatman', 'hoodie'], [-1.18, 13, 0, 'coatlady']]) { const p = [a && sit(x, z - .62, 0, a), b && sit(x, z + .62, PI, b)].filter(Boolean); if (p.length > 1) s.talk(p, { gay: .35 }); }
    s.one(-1.05, -4.6, 0, 'hoodie', { ...FREE, act: 'idle', free: 1 });
  },
  shibecha(s) { s.ring([[2.6, 6, 'coatman'], [3.4, 6.8, 'coatlady', FREE], [2.5, 7.6, 'hoodie', FREE]], { gay: .3 }); s.one(.9, -25.4, -2.0, 'coatman', { ...FREE, act: 'photo' }); },
};
export function crowds(w) { if (!DATA) return; for (const id in PLAN) { const z = w.zones[id]; if (!z || z.lively) continue; z.lively = true; PLAN[id](new Scene(w, z, z.group, z.floor || 0)); } for (const id in w.zones) link(w, w.zones[id]); }
// everybody who stands in the way of a bear learns where there is room to step aside; the small obstacle that stands for them moves along
function link(w, z) {
  if (z.linked || !z.group) return; z.linked = true; const G = z.id === 'boat' ? w.boat : z.group, npc = new Set(Object.values(z.npc || {})), y0 = z.floor || 0;
  const room = (x, y, own) => { const R = z.rects; let ok = false; for (let i = 0; i < R.length && !ok; i++) ok = x > R[i][0] + .12 && x < R[i][1] - .12 && y > R[i][2] + .12 && y < R[i][3] - .12; if (!ok) return false; const C = z.cols; for (let i = 0; i < C.length; i++) { const c = C[i]; if (c !== own && c[4] > y0 + .2 && x > c[0] - .26 && x < c[1] + .26 && y > c[2] - .26 && y < c[3] + .26) return false; } for (const s of z.stamps) if (Math.hypot(s.x - x, s.z - y) < .7) return false; return !(z.free && !z.free(x, y)); };
  for (const p of w.people) { if (p.root.parent !== G) continue; p.room = room; if (p.route || p.still || p.chair || p.lift > 0 || p.party || npc.has(p)) continue; const x = p.root.position.x, q = p.root.position.z, c = z.cols.find(c => c[1] - c[0] < .85 && c[3] - c[2] < .85 && Math.abs((c[0] + c[1]) / 2 - x) < .2 && Math.abs((c[2] + c[3]) / 2 - q) < .2); if (c && Math.abs(p.root.position.y - y0) < .1) p.post = { x, z: q, c, w: (c[1] - c[0]) / 2, reach: (c[1] - c[0]) / 2 + .43 }; }
}
// the seller holds out what the bears have just bought or ordered; it goes from hand to paw. o: the thing on the counter, b: the bear
const SELLS = /cook|seller|fruit|aunt|vendor|florist|chef|sushi|barista|bartender|waiter|hostess|desk|crew|boatman/, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(); let gift = null;
export function handOver(w, z, place, items, b, tall = .95) {
  const o = items?.[0]; if (!o || gift) return; o.updateWorldMatrix(true, true); const vis = o.visible; o.visible = true; const at = new THREE.Box3().setFromObject(o).getCenter(_a).clone(); /* some goods carry their place in their corners */ if (!isFinite(at.x)) { o.visible = vis; return; } let best = null, d = 4.6; for (const p of w.people) if (p.shown && !p.route && !p.chair && p.org && w.under(p.root, z.group) && (p.lift > 0 || SELLS.test(p.job))) { p.root.getWorldPosition(_b); const q = _b.distanceTo(at); if (q < d) { d = q; best = p; } } if (!best) { o.visible = vis; return; }
  const c = o.clone(); o.visible = vis; if (o.parent) { o.matrixWorld.decompose(c.position, c.quaternion, c.scale); } c.traverse(k => { k.visible = true; if (k.isMesh) k.castShadow = false; }); const B = new THREE.Box3().setFromObject(c), s = B.getSize(_b), m = B.getCenter(_c); if (!(s.x > 0)) return; const g = new THREE.Group(); c.position.sub(m); g.add(c); g.userData.live = true; const k = Math.min(1, .32 / Math.max(s.x, s.y, s.z)); g.scale.setScalar(k); w.scene.add(g); best.gives = 2.6; best.glad = 0; gift = { g, p: best, t: 0, b, tall, h: s.y * k / 2 };
}
export function tickGift(dt) { const G = gift; if (!G) return; G.t += dt; const u = G.t; if (u > 2.5 || !G.p.root.parent) { G.g.removeFromParent(); gift = null; return; } if (!G.p.palm(1, _a) && !G.last) return; _a.y += G.h + .02; const e = Math.min(1, Math.max(0, (u - 1.15) / .75)), k = e * e * (3 - 2 * e), r = G.b.root.position, y = G.b.root.rotation.y; _b.set(r.x + Math.sin(y) * .42, r.y + G.tall, r.z + Math.cos(y) * .42); G.g.position.lerpVectors(_a, _b, k); G.g.rotation.y = u * .6; G.g.visible = u > .12; if (u > 2.1) G.g.scale.multiplyScalar(Math.max(.01, 1 - dt * 7)); }
