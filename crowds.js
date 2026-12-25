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
const X0 = -5.9; // the left lane of the weekend market
const PLAN = {
  palace(s) {
    s.walk([[-21, 9.2], [-12.6, 9.2], [-12.6, 14.4], [-21, 14.4]], .5, [0, 1.15, 2.3, 3.45].map(l => ['alms', l, 0]), { s: 6 }); s.one(-16.6, 15.6, PI, 'local', { ...FREE, act: 'wai' }); s.one(-17.6, 15.7, PI, 'granny', { act: 'wai', ...FREE });
    s.photo(-6.6, 17.2, PI, 2.9, ['summer', 'local']); s.family([[-20, 19.4], [-8, 19.4], [-8, 21.8], [-20, 21.8]], { s: 3 }); s.ring([[16, 23.9, 'guide', { act: 'flag', hands: undefined, props: undefined }], [17.4, 24.6, 'tourist'], [17, 25.9, 'traveller', FREE], [15.4, 25.3, 'mapreader', { act: 'map', hands: undefined, props: undefined }]], { sight: { x: 24, y: 9, z: 5 }, gay: .15 }); s.one(-26, 21, 1, 'sweeper');
  },
  watpho(s) {
    s.one(-31, -3.2, E, 'dancer', {}); s.one(-31, -5, E, 'dancer', { flip: -1 }); s.ring([[-30.6, -8.6, 'granny'], [-29.7, -8.9, 'schoolboy']], { sight: { x: -31, y: 1.3, z: -4 } }); s.one(30.4, -4.4, -.8, 'monksweep');
    s.ring([[30.6, -9.4, 'guide', { act: 'present' }], [31.6, -8.7, 'tourist'], [30.8, -8.2, 'officelady']], { sight: { x: 20, y: 5, z: -3 }, gay: .12 });
  },
  tien(s) { // the street, the hall, the pier
    s.one(-39.4, 24.0, .1, 'shopper', { act: 'take' }); s.one(-29.9, 24.0, -.1, 'tourist', { ...FREE, act: 'take' }); for (const [x, j, k] of [[-55.6, 'granny', 1], [-47.4, 'seller', 0], [-32.4, 'granny', 0], [-12.2, 'seller', 1], [-7.6, 'cook2', 0]]) s.one(x, 15.75 - k * .1, 0, j, { free: 1, act: k ? 'fan' : 'offer', lift: .12 });
    s.one(-51, 17.75, PI, 'local', { ...FREE, act: 'take' }); s.one(-46.6, 17.75, PI, 'shopper', { act: 'point' }); s.one(-11.8, 17.75, PI, 'officelady', { ...FREE, act: 'take' }); s.one(-26, 24.75, 0, 'grandpa', { ...FREE, act: 'take' });
    const t = (x, z, r, j, a) => { const p = s.one(x, z, r, j, { sit: 1, act: a }); p.root.position.y += .02; return p; }; s.talk([t(-45.6, 25.5, E, 'tourist', 'eat'), t(-44.0, 25.55, -E, 'summer', 'drink')], { gay: .4 }); t(-36.4, 25.5, E, 'officeman', 'eat');
    s.walk([[-20.7, 17], [-20.7, -1.4], [-19.3, -1.4], [-19.3, 17]], .7, [['traveller', 0, 0, FREE], ['summer', 1.1, .1, FREE], ['monksweep', 9, 0, FREE], ['backpacker', 18, 0], ['local', 26, 0, FREE]], { s: 6 }); s.family([[-52, 19.2], [-24, 19.2], [-24, 20.6], [-52, 20.6]], { s: 14 }, 'local', 'local', 'lochild');
    s.one(-22.8, 10.3, E, 'seller', { free: 1, act: 'arms', lift: .1 }); s.one(-17.2, 3.75, -E, 'fruit', { free: 1, act: 'offer', lift: .1 }); s.ring([[-23.7, -7.9, 'tourist'], [-22.9, -8.1, 'photographer']], { sight: { x: 0, y: 30, z: -150 }, gay: .2 }); s.one(-25.2, -2.0, 0, 'monksweep', { ...FREE, act: 'idle' });  },
  dinner(s) { // the terrace in the evening
    s.table([[23.08, 3.45, 0, 'guest', 'eat'], [23.92, 5.35, PI, 'officelady', 'drink']]); s.table([[29.42, 5.35, PI, 'local', 'eat'], [28.58, 3.45, 0, 'summer', 'eat']]); s.move('summer', 23, 5.9, 33, 1.9, 2.4); s.move('waiter', 29.6, 5.9, 28.4, 9.1, PI);
    s.table([[16.18, -.25, PI, 'guest', 'drink'], [17.02, -2.15, 0, 'summer', 'eat']]); s.table([[33.88, 6.35, PI, 'traveller', 'eat'], [34.72, 4.45, 0, 'officelady', 'drink']]); s.table([[18.78, 5.35, PI, 'tourist', 'eat'], [19.62, 3.45, 0, 'local', 'drink']]); s.table([[20.78, 8.65, PI, 'shopper', 'eat'], [21.62, 6.75, 0, 'guest', 'eat']]); s.table([[26.82, 8.65, PI, 'officeman', 'drink'], [25.98, 6.75, 0, 'officelady', 'eat']]); s.table([[31.18, 8.85, PI, 'granny', 'eat'], [32.02, 6.95, 0, 'local', 'eat']]);
  },
  massage(s) { // two guests with their feet in warm water; one foot is being cared for
    s.one(1.1, 3.95, PI, 'summer', { sit: 1, act: 'sit', ...FREE }); s.one(4.4, 3.95, PI, 'traveller', { sit: 1, act: 'drink', hands: ['relax', 'cup'], props: ['cup'] });
  },
  arun(s) {
    s.walk([[-6.5, -8], [-6.5, -26.4], [-8.3, -26.4], [-8.3, -8]], .5, [0, 1.15, 2.3].map(l => ['alms', l, 0]), { s: 4 }); s.one(7.4, -9.4, -.6, 'monksweep'); s.photo(8.4, 12.9, PI, 2.8, ['tourist', 'summer']);
    s.ring([[-9.6, 12.2, 'granny'], [-8.6, 12.6, 'grandpa', FREE], [-9.2, 13.2, 'pupil']], { sight: { x: 0, y: 22, z: -62 } }); s.family([[-3.2, -12], [-3.2, -34], [3.2, -34], [3.2, -12]], { s: 2 });
  },
  ayut(s) {
    const R = s.walk([[-3.6, -21], [3.6, -21], [3.6, 5], [-3.6, 5]], .66, [['teacher', 0, 0], ['pupil', 1.1, .27, FREE], ['schoolboy', 1.1, -.27, FREE], ['schoolboy', 2, .27, FREE], ['pupil', 2, -.27, FREE]], { s: 14, stops: [[33.4, 6, { x: -7, y: 12, z: 30 }]] }); for (const [a, b] of [[1, 2], [3, 4]]) { R[a].hand = R[b]; R[b].hand = R[a]; R[a].act = R[b].act = 'idle'; } new Circle(R, { gay: .35, sight: { x: -7, y: 12, z: 30 } });
    s.ring([[-13.4, -21.6, 'schoolboy'], [-12.4, -21.4, 'pupil'], [-13, -20.6, 'schoolboy']], { gay: .4 }); s.move('photographer', 27.2, -2.6, 26.2, -.4, PI, { act: 'photo' }); s.move('summer', 26, -3, 26.2, -3.2, 0, { act: 'pose' }); s.one(-31, -18, .8, 'sweeper');
  },
  talat(s) { s.talk([s.one(1.8, 11.3, -E, 'pupil', { ...calm }), s.one(1.95, 12.2, -E - .2, 'traveller', { ...calm })], { sight: { x: -1.95, y: 1.3, z: 11.2 }, gay: .35 }); s.ring([[12, -6.2, 'officelady'], [12.4, -7.1, 'local']]); s.one(-1.9, -11.6, E, 'photographer', { act: 'photo' }); s.walk([[-.55, 20], [-.55, -19], [-.35, -19], [-.35, 20]], .5, [['backpacker', 0, 0], ['summer', 1.1, .15, FREE], ['local', 17, 0, FREE], ['traveller', 28, 0, FREE]], { s: 9 }); },
  yao(s) { // the walk between the carts is full: two streams, queues, people on plastic stools; the middle stays open enough for two bears
    const F = FREE, TS = ['#e8e4d8', '#c8503a', '#3f7a8a', '#e0b04c', '#2f3f5a', '#8ab0a0', '#d88aa0', '#6a7a4a'], cs = ['traveller', 'summer', 'local', 'backpacker', 'officelady', 'tourist', 'photographer', 'pupil'], ca = i => [cs[i % 8], { ...F, act: 'idle', shirt: TS[(i * 3) % 8] }], flat = p => { p.flat = true; return p; };
    s.walk([[-3.0, 22], [-3.0, -30], [-3.3, -30], [-3.3, 22]], .55, Array.from({ length: 12 }, (_, i) => { const [j, o] = ca(i); return [j, i * 4.4 + (i % 2) * 1.3, (i % 3 - 1) * .16, o]; }), { s: 6 }).forEach(flat);
    s.walk([[.9, -30], [.9, 21], [.6, 21], [.6, -30]], .6, Array.from({ length: 9 }, (_, i) => { const [j, o] = ca(i + 3); return [j, i * 5.7 + (i % 2) * 1.1, (i % 3 - 1) * .15, o]; }), { s: 2 }).forEach(flat);
    s.family([[-2.5, 19], [-2.5, -26], [-2.2, -26], [-2.2, 19]], { s: 9 }, 'summer', 'local');
    // at the carts
    [[-3.6, 15.2, -E], [-3.55, 14.0, -E], [-3.55, 9.4, -E], [-3.55, -3.9, -E], [-3.55, -5.2, -E], [-3.6, -21, -E], [-3.55, -22.3, -E], [-3.6, -27, -E], [1.5, 15.1, E], [1.5, 13.7, E], [1.5, -13.3, E], [1.5, -11.9, E], [1.5, -24.7, E], [1.5, -26.1, E]].forEach(([x, z, r], i) => { const [j, o] = i % 4 === 3 ? ['shopper', { shirt: TS[i % 8] }] : ca(i + 1); flat(s.one(x, z, r, j, i % 5 === 2 ? { act: 'drink', hands: ['relax', 'cup'], props: ['cup'] } : { ...o, act: i % 3 === 2 ? 'point' : 'take' })); });
    // at the folding tables, on stools
    [[-5.1, 3.2, .1], [-5.2, .6, 1.4], [-5.2, -15.4, .2], [-5.1, -17.9, 1.5]].forEach(([x, z, a], n) => [[-.35, .66], [.35, .66], [-.35, -.66], [.35, -.66]].forEach(([u, v], i) => { if ((n + i) % 5 === 4) return; const c = Math.cos(a), q = Math.sin(a), p = s.one(x + u * c + v * q, z - u * q + v * c, a + (v > 0 ? PI : 0), cs[(n * 3 + i) % 8], i % 2 ? { sit: 1, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] } : { sit: 1, ...F, act: 'sit' }); flat(p); }));
    // on the pavement behind the carts
    [[-6.7, 5.2, 0], [-6.6, -1.6, 2.6], [-6.8, -12, .4], [-6.7, -20, PI], [-6.8, 13, 2.8]].forEach(([x, z, r], i) => flat(s.one(x, z, r, ...ca(i + 5))));
  },
  chatu(s) { // the ring road is packed; a seller in most booths, people in holiday clothes who look at the goods
    const F = FREE, TS = ['#e8e4d8', '#c8503a', '#3f7a8a', '#e0b04c', '#2f3f5a', '#8ab0a0', '#d88aa0', '#6a7a4a'], sell = (x, z, r, job, o) => { const p = s.one(x, z, r, job, { free: 1, ...o }); p.flat = true; return p; }, cs = ['local', 'summer', 'lotank', 'local', 'tourist', 'lotee'], ca = i => [cs[i % 6], { ...F, act: 'idle', shirt: TS[(i * 3) % 8], pants: ['#4a5a78', '#c8b48a', '#3a3a42', '#7a6a50'][i % 4] }];
    s.walk([[-1.25, 22], [-1.25, 6.6], [-4.3, 3.6], [-4.3, -3.6], [-1.9, -4.4], [2.4, -4.2], [4.3, -1], [3.6, 3.4], [1.25, 6.6], [1.25, 22]], .74, Array.from({ length: 19 }, (_, i) => { const [j, o] = i % 5 === 3 ? ['shopper', { shirt: TS[i % 8] }] : ca(i); return [j, Math.floor(i / 2) * 3.0 + (i % 2) * .3, (i % 2 ? .42 : -.3) + (i % 3) * .1, o]; }), { s: 13 });
    s.family([[.6, 22], [.6, 7], [4.8, 4.2], [4.8, -4.2], [-4.9, -4.2], [-4.9, 4.2], [-.6, 7], [-.6, 22]], { s: 30 }, 'tourist', 'local');
    // at the stalls under the parasols
    [[2.0, 10.3, E], [-2.0, 10.9, -E], [2.0, 13.5, E], [-2.0, 16.4, -E], [2.0, 7.7, E], [-2.0, 8.0, -E]].forEach(([x, z, r], i) => { const [j, o] = ca(i + 1); s.one(x, z, r, j, i === 5 ? { act: 'drink', hands: ['relax', 'cup'], props: ['cup'] } : { ...o, act: 'take' }); });
    [[4.05, 13.4, 'fruit'], [-4.05, 7.4, 'fruit'], [-4.05, 13.4, 'cook2'], [4.05, 7.4, 'seller'], [4.05, 16.5, 'cook2'], [-4.05, 19.5, 'cook2'], [4.05, 10.4, 'cook'], [-4.05, 10.4, 'seller'], [-4.05, 16.5, 'vendor'], [4.05, 19.5, 'granny']].forEach(([x, z, j], i) => sell(x, z, x > 0 ? -E : E, j, i % 3 === 1 ? { act: 'offer' } : {}));
    // the clock tower is where everybody meets
    s.ring([[-2.6, 3.2, 'traveller', { shirt: TS[2] }], [-1.7, 3.5, 'backpacker'], [-2.2, 4.1, 'summer']], { gay: .4 }); s.photo(5.7, 1.6, -E - .3, 2.2, ['summer', 'local']); s.one(-2.9, -1.6, -E, 'mapreader', { act: 'map' });
    // sellers behind their tables: talking, fanning, on the phone
    const W = -8.0, R = 8.0, PH = { act: 'phone', hands: ['relax', 'phone'], props: ['phone'] };
    [[W, -7.2, E], [W, -9.6, E, 'seller', { act: 'offer' }], [W, -12, E], [W, -14.4, E, 'granny', { act: 'fan' }], [W, -19.2, E], [W, -21.6, E, 'seller', PH], [R, -7.2, -E, 'fruit'], [R, -9.6, -E], [R, -12, -E, 'seller', { act: 'offer' }], [R, -16.8, -E, 'vendor', PH], [R, -19.2, -E, 'granny'], [R, -21.6, -E],
      [2.05, -7.2, -E], [2.05, -9.6, -E, 'vendor', PH], [2.05, -16.8, -E, 'fruit'], [2.05, -21.6, -E, 'granny'], [-2.05, -7.2, E, 'aunt', { act: 'fan' }], [-2.05, -9.6, E], [-2.05, -16.8, E, 'seller', { act: 'offer' }], [-2.05, -19.2, E, 'florist'], [-3.85, -9.6, -E], [-3.85, -19.2, -E, 'fruit'], [3.85, -7.2, E, 'seller', { act: 'fan' }], [3.85, -19.2, E], [-5.9, -26.05, 0, 'fruit'], [-1.2, -26.05, 0, 'seller', { act: 'offer' }], [1.2, -26.05, 0, 'florist'], [5.9, -26.05, 0, 'aunt', PH]].forEach(([x, z, r, j, o], i) => sell(x, z, r, j || (i % 3 ? 'seller' : 'vendor'), { shirt: TS[(i * 5) % 8], ...o }));
    // looking at the goods, close to the booths
    [[-.86, -8.3, -E], [.86, -11.6, E], [X0 - .86, -12.9, -E], [-X0 + .86, -17.4, E], [-3.2, -15.26, PI], [3.4, -13.54, 0], [-3.4, -24.86, PI], [3.0, -24.86, PI], [-.86, -18.4, -E], [X0 + .86, -20.2, E]].forEach(([x, z, r], i) => { const [j, o] = i % 4 === 1 ? ['shopper', { shirt: TS[i % 8] }] : ca(i); s.one(x, z, r, j, { ...o, act: i % 4 === 2 ? 'point' : 'take' }).flat = true; });
    for (const p of [...s.walk([[5.7, -5], [5.7, -23.6], [6.1, -23.6], [6.1, -5]], .6, [['backpacker', 0, 0], ['summer', 1.4, .1, F]], { s: 4 }), ...s.walk([[-5.7, -5], [-5.7, -23.8], [-.2, -23.8], [-.2, -5.2], [.2, -5.2], [.2, -24.2], [-6.1, -24.2], [-6.1, -5]], .6, [['shopper', 0, 0, { shirt: TS[1] }], ['traveller', 1.3, .2, F], ['summer', 24, 0, F]], { s: 9 })]) p.flat = true;
  },
  torkor(s) { const TS = ['#c8503a', '#3f7a8a', '#e0b04c', '#2f3f5a', '#8ab0a0', '#d88aa0'], J = ['shopper', 'officelady', 'local', 'granny', 'summer', 'traveller', 'tourist', 'shopper'], f = p => { p.flat = true; return p; };
    s.family([[-13, -.3], [2, -.3], [2, -1.6], [-13, -1.6]], { s: 6 }, 'local', 'local', 'lochild'); s.ring([[1.7, -4.3, 'granny'], [2.6, -4.6, 'shopper', { props: undefined, hands: undefined }]]);
    // at the counters, bags in the hand
    [[-12.2, 5.85, PI], [-8.2, 5.85, PI], [7.2, 5.85, PI], [12, 5.85, PI], [-6.4, 8.1, 0], [6.6, 8.1, 0], [-12, .2, 0], [-6.6, .2, 0], [12.2, .2, 0], [-11, -1.75, PI], [6, -1.75, PI], [5.6, -7.4, 0], [11.4, -7.4, 0], [-11.4, -9.1, PI], [8.4, -9.1, PI]].forEach(([x, z, r], i) => { const j = J[(i * 3) % 8]; f(s.one(x, z, r, j, { ...(j === 'shopper' ? {} : FREE), act: i % 4 === 2 ? 'point' : 'take', shirt: TS[(i * 5) % 6] })); });
    [[-10.6, 10.6, PI, 'fruit'], [-7.4, 10.6, PI, 'cook'], [7.6, 10.6, PI, 'seller'], [11, 10.6, PI, 'cook2']].forEach(([x, z, r, j]) => f(s.one(x, z, r, j, { free: 1 }))); },
  safari(s) { s.ring([[8, 12.2, 'summer'], [8.9, 12.4, 'photographer'], [8.4, 13, 'schoolboy']], { sight: { x: 7, y: 1.6, z: 2 }, gay: .3 }); },
  float(s) { s.ring([[-53.8, 13.2, 'tourist'], [-52.9, 13.6, 'summer']], { sight: { x: -40, y: 1.5, z: 0 } }); },
  hotel3(s) { s.table([[-4.8, 4.45, PI, 'traveller', 'drink'], [-4, 2.95, 0, 'summer', 'eat']]); s.table([[-.2, .85, 0, 'officelady', 'eat']]); },
  dinner3(s) { s.talk([s.move('guest', -7, 7.1, -6.62, 6.78, PI, { sit: 1, act: 'sit' }), s.move('guest', -5.6, 7.1, -5.78, 6.78, PI, { sit: 1, act: 'sit' }), s.one(-6.62, 5.22, 0, 'summer', { sit: 1, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] })], { gay: .35 }); s.talk([s.move('guest', -2.4, -3.6, -2.22, -3.18, 0, { sit: 1, act: 'sit' }), s.one(-1.38, -1.62, PI, 'officelady', { sit: 1, act: 'drink', hands: ['relax', 'cup'], props: ['cup'] })]); },
  // ---- days 5 to 11 ----
  cafe4(s) {
    s.talk([s.move('officelady', -5.4, 4.3, -5.02, 4.08, PI, { sit: 1, act: 'sit' }), s.if(-4.18, 2.52, 0, 'traveller', { sit: 1, ...DRINK })], { gay: .3 });
    s.pair(-4.8, .6, [[-.38, .88, PI, 'tee', { act: 'sit' }], [.42, .88, PI, 'tank', DRINK]]); s.pair(-1.6, 1.6, [[0, .88, PI, 'maxi', EAT]]);
    s.if(.9, -3.05, PI + .1, 'commuter', { ...FREE, act: 'phone', hands: ['relax', 'phone'], props: ['phone'] });
  },
  pool4(s) {
    s.lounge([[-10.4, -1.6, E, 'tank'], [-10.4, .95, E, 'uncle']]); s.edge([[-4.6, 7.0, PI, 'sundress2'], [-1.8, 7.0, PI, 'kidboy']]);
    s.swim([[-3.6, 1.6, 1.2, 'tank', 'wave'], [-2.5, 2.3, -2.2, 'kidgirl', 'wave2'], [1.8, 3.6, 2.4, 'tee', 'idle']], -1.12); s.group([[-3.2, -7.9, 'maxi'], [-2.2, -7.7, 'tee', DRINK]], { sight: { x: -20, y: 6, z: 10 } });
  },
  pier4(s) {
    s.one(18.2, -3, PI, 'fisher'); s.ring([[29.9, 1, 'summer'], [30.8, 1.3, 'tourist']], { sight: { x: 26, y: 2, z: -60 }, gay: .3 });
    s.group([[12.0, -2.5, 'divew', LOOSE], [13.0, -2.7, 'tee'], [12.6, -1.9, 'divem', LOOSE]], { gay: .3 }); s.sofa([[9.55, 6.62, PI, 'tunic'], [10.4, 6.62, PI, 'grandpa']]); s.group([[21.3, -2.6, 'backpacker'], [22.2, -2.8, 'tank']], { sight: { x: 10, y: 4, z: -12 } });
  },
  din4(s) { s.aboard(); }, deck(s) { s.aboard(); }, deck8(s) { s.aboard(); },
  pier8(s) {
    s.group([[12.4, 2.7, 'divew', LOOSE], [13.4, 2.8, 'divem', LOOSE], [12.9, 1.9, 'tee']], { gay: .4 }); s.group([[-12.3, -2.8, 'divem', LOOSE], [-11.3, -2.9, 'divew', LOOSE]], { sight: { x: -20, y: 3, z: 8 } });
    s.sofa([[22.55, -4.98, 0, 'granny'], [23.35, -4.98, 0, 'uncle']]); s.group([[22.0, 10.4, 'tunic'], [23.0, 10.6, 'local'], [22.5, 11.4, 'kidboy']], { gay: .3 }); s.family([[19.5, 13], [38, 13], [38, 14.6], [19.5, 14.6]], { s: 6 }, 'maxi', 'uncle', 'kidgirl');
    s.if(38.4, -.7, 0, 'shopaunt', { act: 'take' }); s.if(36.0, 15.6, PI, 'driver', { act: 'back' });
  },
  roof8(s) { // the hour before the sun goes down: everybody has come up
    const B = s.w.people.some(p => p.job === 'bartender' && s.w.under(p.root, s.g)); if (!B) s.w.person(s.g, 9.5, -2.7, 0, { job: 'bartender', seed: 4 }, .1);
    s.sofa([[9.4, 13.62, PI, 'sundress2', DRINK], [10.5, 13.62, PI, 'uncle']]); s.sofa([[17.4, 13.62, PI, 'maxi'], [18.6, 13.62, PI, 'tee', DRINK]]); s.lounge([[-4.7, -2.75, -E, 'tank'], [3.9, -2.75, E, 'tee']]);
    s.pair(-11.4, 2.2, [[-.42, .9, PI, 'gown', DRINK], [.42, .9, PI, 'blazer', { act: 'sit' }], [0, -.9, 0, 'tunic2', EAT]]); s.pair(-16.4, 3.6, [[-.45, .9, PI, 'officeman', { act: 'sit' }], [.45, -.9, 0, 'sundress', DRINK]]); s.pair(-17, 10.2, [[-.42, .9, PI, 'uncle', EAT], [.42, .9, PI, 'maxi', DRINK]]); s.pair(-24.6, 10, [[-.42, -.9, 0, 'tourist', EAT], [.42, -.9, 0, 'kidgirl', { act: 'sit' }]]);
    s.group([[-6.6, -3.0, 'sundress2', DRINK], [-7.6, -2.8, 'blazer', DRINK]], { sight: { x: 0, y: 3, z: -60 }, gay: .4 }); s.group([[17.5, 4.0, 'tank', DRINK], [18.5, 4.3, 'tee'], [18.1, 3.4, 'maxi']], { sight: { x: 0, y: 3, z: -60 }, gay: .4 }); s.if(-14.4, 6.4, 1.2, 'waiter');
  },
  day9(s) { // breakfast, then the pool
    s.pair(-17, 10.2, [[-.42, .9, PI, 'maxi', EAT], [.42, .9, PI, 'kidboy', EAT], [0, -.9, 0, 'uncle', DRINK]]); s.pair(-21.6, 4.9, [[-.42, .9, PI, 'tunic2', DRINK], [.42, -.9, 0, 'tee', EAT]]); s.pair(-16.4, 3.6, [[-.42, .9, PI, 'granny', DRINK], [.42, .9, PI, 'grandpa', EAT]]);
    s.if(-17.2, 12.9, -E, 'waiter'); s.lounge([[-4.7, -2.75, -E, 'sundress2'], [-2.3, -2.9, E, 'uncle'], [3.9, -2.75, E, 'tank']]); s.sofa([[17.4, 13.62, PI, 'tee', PHONE], [18.6, 13.62, PI, 'tank']]); s.group([[-10.9, 5.6, 'tourist'], [-11.9, 5.9, 'maxi']], { sight: { x: 0, y: 3, z: -60 } }); s.family([[-1.6, 4.2], [2.2, 4.2], [2.2, 10.4], [-1.6, 10.4]], { s: 4 }, 'sundress', 'tee', 'kidgirl');
  },
  pool9(s) { s.swim([[-15.4, -4.4, 2.2, 'tank', 'wave'], [-14.4, -4.7, 1.2, 'kidboy', 'wave2'], [15.2, -4.2, -1.8, 'tee', 'idle'], [16.2, -4.6, -2.0, 'maxi', 'idle']], -1.2); },
  eve9(s) { s.swim([[14.9, -4.5, -1.9, 'tank', 'idle'], [15.8, -5.2, -1.4, 'tee', 'idle'], [-9.8, -6.4, 1.3, 'uncle', 'wave'], [-10.7, -7.0, 1.0, 'kidgirl', 'wave2'], [4.9, -7.0, .4, 'sundress2', 'idle']], -1.2); },
  star9(s) { s.group([[5.4, 3.4, 'gown'], [6.3, 3.6, 'blazer']], { sight: { x: 0, y: 14, z: -40 } }); s.edge([[3.4, 5.2, PI, 'tunic2']]); s.group([[-4.6, 3.3, 'tee', LOOSE], [-3.8, 4.2, 'tank', LOOSE], [-4.9, 4.4, 'kidboy']], { sight: { x: 0, y: 14, z: -40 }, gay: .3 }); },
  cab1(s) { s.cabin(); }, cab2(s) { s.cabin(); },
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
