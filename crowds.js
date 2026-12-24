import { Walk, Circle, DATA } from './people.js';
// Life between the people: who talks with whom, who walks together, who serves, eats, prays, sweeps, dances. Placed once per zone, when it is built.
// Nothing here draws a random number, so the rest of the world stays as it is. All places are in the space of the zone.
const PI = Math.PI, E = PI / 2;
const FREE = { hands: ['relax', 'relax'], props: [] }, calm = { ...FREE, act: 'idle' };
class Scene {
  constructor(w, z, g, y) { this.w = w; this.z = z; this.g = g; this.y = y; this.n = [...z.id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 1023, 7); }
  // one person. o.sit: on a chair; o.free: no obstacle
  one(x, zz, r, job, o = {}) { const { sit, free, flip, chair, ...look } = o; const p = this.w.person(this.g, x, zz, r, { job, seed: this.n++, lift: 0, ...look }, this.y - (sit ? .28 : 0)); if (sit) { p.still = true; p.chair = true; } if (flip) p.flip = flip; if (!free && !sit) this.w.col(this.z, x, zz, .5, .5, 99); return p; }
  // somebody who is already there: found by the job and the place, moved with the obstacle that stands for them
  move(job, x0, z0, x, zz, r, o = {}) { const p = this.w.people.find(p => p.root.parent === this.g && p.job === job && Math.hypot(p.root.position.x - x0, p.root.position.z - z0) < .6); if (!p) return null; const c = this.z.cols.find(c => Math.abs((c[0] + c[1]) / 2 - x0) < .2 && Math.abs((c[2] + c[3]) / 2 - z0) < .2 && c[1] - c[0] < .8); p.root.position.x = x; p.root.position.z = zz; p.root.rotation.y = p.home = r; if (c) { c[0] = x - .25; c[1] = x + .25; c[2] = zz - .25; c[3] = zz + .25; } if (o.act) p.act = o.act; if (o.sit) { p.still = p.chair = true; p.root.position.y = this.y - .28; if (c) this.z.cols.splice(this.z.cols.indexOf(c), 1); } return p; }
  // [x, z, job, look] ... turned to their middle and talking
  ring(L, o) { const cx = L.reduce((a, q) => a + q[0], 0) / L.length, cz = L.reduce((a, q) => a + q[1], 0) / L.length; return this.talk(L.map(q => this.one(q[0], q[1], Math.atan2(cx - q[0], cz - q[1]), q[2], { ...calm, ...q[3] })), o); }
  talk(L, o) { L = L.filter(Boolean); if (L.length > 1) new Circle(L, o); return L; }
  // a photographer and those who pose, d metres apart; r: the way the photographer looks
  photo(x, zz, r, d, jobs, o) { const s = Math.sin(r), c = Math.cos(r), n = jobs.length; const a = this.one(x, zz, r, 'photographer', { act: 'photo', ...o }); jobs.forEach((j, i) => { const q = (i - (n - 1) / 2) * .66; this.one(x + s * d + c * q, zz + c * d - s * q, r + PI + (n > 1 ? (i - (n - 1) / 2) * .25 : 0), j, { ...FREE, act: i % 2 ? 'wave2' : 'pose' }); }); return a; }
  // people on a way together: [job, metres behind, metres to the left, look]
  walk(pts, sp, L, o) { const W = new Walk(pts, sp, o); return L.map(([job, lag, lane, look]) => { const q = W.at(lag, lane), p = this.one(q[0], q[1], q[2], job, { free: 1, ...look }); p.route = W; p.lag = lag; p.lane = lane; return p; }); }
  family(pts, o, a = 'summer', b = 'photographer') { const [m, k, f] = this.walk(pts, .72, [[a, 0, .52, FREE], ['schoolboy', .06, 0, FREE], [b, 0, -.54, FREE]], o); m.hand = k; k.hand = m; f.act = 'idle'; k.act = 'idle'; m.act = 'idle'; new Circle([m, k, f], { gay: .1 }); return [m, k, f]; }
  // two or more at a table: [x, z, r, job, act]
  table(L) { return this.talk(L.map(([x, zz, r, job, act]) => this.one(x, zz, r, job, { sit: 1, act, ...(act === 'eat' ? { hands: ['relax', 'rod'], props: ['spoon'] } : act === 'drink' ? { hands: ['relax', 'cup'], props: ['cup'] } : FREE) })), { gay: .3 }); }
}
const PLAN = {
  icon(s) {
    s.ring([[59.4, -2.5, 'officelady'], [60.4, -2.3, 'traveller', FREE]], { sight: { x: 52, y: 4, z: -70 } }); s.photo(51.6, .1, PI, 2.5, ['summer', 'local']);
    s.family([[24, 7.2], [60, 7.2], [60, 8.5], [24, 8.5]], { s: 30 }); s.one(15.2, 34.7, .1, 'shopper', { act: 'take' }); s.one(50.8, 34.7, -.1, 'summer', { act: 'take', ...FREE });
    s.ring([[26.2, 32.6, 'pupil'], [27.1, 32.9, 'schoolboy'], [26.5, 33.5, 'pupil']]); s.one(42, 19, .6, 'sweeper');
  },
  pier(s) { // one group round a high table, one by the water
    s.talk([s.move('guest', 113, 9.5, 113.25, 7.8, 1.3), s.move('guest', 115.2, 6.1, 114.7, 7.7, -1.2), s.move('guest', 117.4, 9.5, 114, 8.85, PI)], { sight: { x: 128, y: 4, z: -9 } }); s.talk([s.move('guest', 119.6, 6.1, 123, 6.9, 1.3), s.move('guest', 121.8, 9.5, 123.9, 7.2, -1.8)], { gay: .35 });
  },
  boat(s) { s.talk([s.move('summer', 6, 3.4, 6, 3.4, -1.7), s.move('guest', 4, 3.2, 4, 3.2, 1.45)], { sight: { x: 5, y: 9, z: 40 }, gay: .35 }); s.move('photographer', -6, 3.2, -6.3, 3.2, E, { act: 'photo' }); s.move('guest', -4.5, 3.4, -4.4, 3.3, -E, { act: 'pose' }); },
  palace(s) {
    s.walk([[-21, 9.2], [-12.6, 9.2], [-12.6, 14.4], [-21, 14.4]], .5, [0, 1.15, 2.3, 3.45].map(l => ['alms', l, 0]), { s: 6 }); s.one(-16.6, 15.6, PI, 'local', { ...FREE, act: 'wai' }); s.one(-17.6, 15.7, PI, 'granny', { act: 'wai', ...FREE });
    s.photo(-6.6, 17.2, PI, 2.9, ['summer', 'local']); s.family([[-20, 19.4], [-8, 19.4], [-8, 21.8], [-20, 21.8]], { s: 3 }); s.ring([[16, 23.9, 'guide', { act: 'flag', hands: undefined, props: undefined }], [17.4, 24.6, 'tourist'], [17, 25.9, 'traveller', FREE], [15.4, 25.3, 'mapreader', { act: 'map', hands: undefined, props: undefined }]], { sight: { x: 24, y: 9, z: 5 }, gay: .15 }); s.one(-26, 21, 1, 'sweeper');
  },
  watpho(s) {
    s.one(-31, -3.2, E, 'dancer', {}); s.one(-31, -5, E, 'dancer', { flip: -1 }); s.ring([[-30.6, -8.6, 'granny'], [-29.7, -8.9, 'schoolboy']], { sight: { x: -31, y: 1.3, z: -4 } }); s.one(30.4, -4.4, -.8, 'monksweep');
    s.ring([[30.6, -9.4, 'guide', { act: 'present' }], [31.6, -8.7, 'tourist'], [30.8, -8.2, 'officelady']], { sight: { x: 20, y: 5, z: -3 }, gay: .12 });
  },
  tien(s) {
    s.talk([s.one(-34, -2.5, PI, 'fisher'), s.one(-35.7, -2.5, PI, 'fisher')], { gay: .3 }); s.one(-38.1, 9.1, .1, 'shopper', { act: 'take' }); s.one(-29.3, 9.1, -.1, 'tourist', { ...FREE, act: 'take' });
    s.one(-49.4, 11, PI, 'florist'); s.one(-49.3, 9.5, 0, 'summer', { ...FREE, act: 'take' }); s.family([[-46, 1], [-30, 1], [-30, 2.8], [-46, 2.8]], { s: 8 }, 'local', 'local');
  },
  dinner(s) { // the terrace in the evening
    s.table([[23, 3.55, 0, 'guest', 'eat'], [24, 5.25, PI, 'officelady', 'drink']]); s.table([[29.5, 5.25, PI, 'local', 'eat'], [28.5, 3.55, 0, 'summer', 'eat']]); s.move('summer', 23, 5.9, 33, 4.6, 2.4); s.move('waiter', 29.6, 5.9, 26.3, 6.2, -2.4);
  },
  arun(s) {
    s.walk([[-6.5, -8], [-6.5, -26.4], [-8.3, -26.4], [-8.3, -8]], .5, [0, 1.15, 2.3].map(l => ['alms', l, 0]), { s: 4 }); s.one(7.4, -9.4, -.6, 'monksweep'); s.photo(8.4, 12.9, PI, 2.8, ['tourist', 'summer']);
    s.ring([[-9.6, 12.2, 'granny'], [-8.6, 12.6, 'grandpa', FREE], [-9.2, 13.2, 'pupil']], { sight: { x: 0, y: 22, z: -62 } }); s.family([[-3.2, -12], [-3.2, -34], [3.2, -34], [3.2, -12]], { s: 2 });
  },
  ayut(s) {
    const R = s.walk([[-3.6, -21], [3.6, -21], [3.6, 5], [-3.6, 5]], .66, [['teacher', 0, 0], ['pupil', 1.1, .27, FREE], ['schoolboy', 1.1, -.27, FREE], ['schoolboy', 2, .27, FREE], ['pupil', 2, -.27, FREE]], { s: 14, stops: [[33.4, 6, { x: 0, y: 14, z: 30 }]] }); for (const [a, b] of [[1, 2], [3, 4]]) { R[a].hand = R[b]; R[b].hand = R[a]; R[a].act = R[b].act = 'idle'; } new Circle(R, { gay: .35, sight: { x: 0, y: 14, z: 30 } });
    s.ring([[-13.4, -21.6, 'schoolboy'], [-12.4, -21.4, 'pupil'], [-13, -20.6, 'schoolboy']], { gay: .4 }); s.move('photographer', 27.2, -2.6, 26.2, -.4, PI, { act: 'photo' }); s.move('summer', 26, -3, 26.2, -3.2, 0, { act: 'pose' }); s.one(-31, -18, .8, 'sweeper');
  },
  talat(s) { s.talk([s.one(2.7, 11.5, -E, 'pupil', { ...calm }), s.one(2.9, 12.4, -E - .2, 'traveller', { ...calm })], { sight: { x: -2.4, y: 1.3, z: 11.3 }, gay: .35 }); s.ring([[5.6, -5.4, 'officelady'], [6.5, -5, 'local']]); s.one(-1.9, -10.4, E, 'photographer', { act: 'photo' }); },
  yao(s) {
    s.one(3.3, 12.6, E, 'shopper', { act: 'take' }); s.one(3.3, -17.4, E, 'officelady', { ...FREE, act: 'take' }); s.one(-3.2, -22, -E, 'local', { ...FREE, act: 'take' }); s.ring([[-3.3, 5.4, 'tourist'], [-3, 6.2, 'summer', { act: 'drink', hands: ['relax', 'cup'], props: ['cup'] }]], { gay: .4 });
    s.ring([[3, -7.7, 'pupil'], [2.6, -8.5, 'schoolboy']]); s.family([[-1.3, 15], [-1.3, -24], [1.3, -24], [1.3, 15]], { s: 5 }, 'summer', 'local');
  },
  chatu(s) { s.one(-12.6, 3.4, PI, 'shopper', { act: 'take' }); s.one(12.7, 3.4, PI, 'tourist', { ...FREE, act: 'take' }); s.ring([[-9.9, 11.8, 'shopper', { props: undefined, hands: undefined }], [-9, 11.5, 'summer']]); s.family([[-7, 4], [-7, 12.4], [7, 12.4], [7, 4]], { s: 6 }, 'tourist', 'local'); },
  torkor(s) { s.one(-11.5, 6, PI, 'shopper', { act: 'take' }); s.one(7, 6, PI, 'officelady', { ...FREE, act: 'take' }); s.family([[-13, 0], [2, 0], [2, -1.3], [-13, -1.3]], { s: 6 }, 'local', 'local'); s.ring([[1.7, -4.3, 'granny'], [2.6, -4.6, 'shopper', { props: undefined, hands: undefined }]]); },
  safari(s) { s.ring([[8, 12.2, 'summer'], [8.9, 12.4, 'photographer'], [8.4, 13, 'schoolboy']], { sight: { x: 7, y: 1.6, z: 2 }, gay: .3 }); },
  float(s) { s.ring([[-53.8, 13.2, 'tourist'], [-52.9, 13.6, 'summer']], { sight: { x: -40, y: 1.5, z: 0 } }); },
  hotel3(s) { s.table([[-4.8, 4.45, PI, 'traveller', 'drink'], [-4, 2.95, 0, 'summer', 'eat']]); s.table([[-.2, .85, 0, 'officelady', 'eat']]); },
  dinner3(s) { s.talk([s.move('guest', -7, 7.1, -6.62, 6.78, PI, { sit: 1, act: 'sit' }), s.move('guest', -5.6, 7.1, -5.78, 6.78, PI, { sit: 1, act: 'sit' }), s.one(-6.62, 5.22, 0, 'summer', { sit: 1, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] })], { gay: .35 }); s.talk([s.move('guest', -2.4, -3.6, -2.22, -3.18, 0, { sit: 1, act: 'sit' }), s.one(-1.38, -1.62, PI, 'officelady', { sit: 1, act: 'drink', hands: ['relax', 'cup'], props: ['cup'] })]); },
  sea4(s) { s.talk([s.move('guest', -23.2, 4.7, -23.22, 4.18, PI, { sit: 1, act: 'sit' }), s.one(-22.38, 2.62, 0, 'summer', { sit: 1, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] })], { gay: .3 }); s.talk([s.move('guest', -12.9, 4.9, -13.02, 4.38, PI, { sit: 1, act: 'sit' }), s.one(-12.18, 2.82, 0, 'local', { sit: 1, act: 'eat', hands: ['relax', 'rod'], props: ['spoon'] })]); },
  cafe4(s) { s.talk([s.move('officelady', -5.4, 4.3, -5.02, 4.08, PI, { sit: 1, act: 'sit' }), s.one(-4.18, 2.52, 0, 'traveller', { sit: 1, act: 'drink', hands: ['relax', 'cup'], props: ['cup'] })], { gay: .3 }); },
  pier4(s) { s.one(18.2, -3, PI, 'fisher'); s.ring([[29.9, 1, 'summer'], [30.8, 1.3, 'tourist']], { sight: { x: 26, y: 2, z: -60 }, gay: .3 }); },
};
export function crowds(w) { if (!DATA) return; for (const id in PLAN) { const z = w.zones[id]; if (!z || z.lively) continue; z.lively = true; const g = id === 'boat' ? w.boat : z.group; PLAN[id](new Scene(w, z, g, z.floor || 0)); } }
