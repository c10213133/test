import * as THREE from 'three';
import { paint } from './paint.js';
import { rnd, reseed } from './world.js';
// Day 9, morning: Tachai Island reef and the Boonsung Wreck. Uses the reef builder and the divers of day5.js.
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, C = h => new THREE.Color(h);
export function* buildMorningDives(w, extra) {
  reseed(808); w.addKit(extra, {}); const { site, sea, fbm } = w.reef, PINK = ['#e46aa8', '#f08a5c', '#a765e0', '#f0c62e'], REEF = ['#e8c79a', '#d9a27a', '#b9c98a', '#c7a3c9', '#8fb7a6'];
  yield;
  { const h = (x, z) => -8.5 - Math.min(13, Math.max(-1, (z + 30) * .16)) + (fbm(x * .07 + 11, z * .07) - .5) * 4 + (fbm(x * .3, z * .3) - .5) * .6, rocks = []; for (let i = 0; i < 22; i++) rocks.push([rnd(-42, 42), rnd(-42, 42), i < 6 ? rnd(2.6, 4.6) : rnd(1, 2.4)]);
    const { z } = yield* site('tachai', 7000, h, { rocks: rocks.filter(r => Math.hypot(r[0] - 2, r[1] - 14) > r[2] + 3), sea: { top: '#8fe4ec', hor: '#2a97ae', deep: '#0d4a62', far: 46, sun: 1.0, glow: .13 },
      coral: [['staghorn', 150, .7, 1.5, ['#cfa77a', '#7f9fd6', '#d8c08a', '#b98fd0']], ['tablecoral', 56, .7, 1.6, REEF], ['softcoral', 90, .5, 1.1, PINK, .6], ['braincoral', 50, .7, 1.6, REEF], ['clam', 16, .7, 1.2, null, 0], ['featherstar', 30, .5, .9, ['#f0c62e', '#d9542e'], .8]],
      schools: [['batfish', 22, V(4, -9, 4), 6, 1.4, .8], ['snapper', 120, V(-8, -12, -2), 6, 1.6, 1], ['fusilier', 120, V(6, -7, -8), 13, 2, 2.4], ['parrotfish', 10, V(8, -12, 6), 10, 1, .7], ['trevally', 16, V(0, -9, 0), 16, 1.5, 3]], zone: { spawn: [2, -6.2, 18, PI], label: 'Day 9  Tachai Island' } });
    const p = z.schools[0]; z.aims = { batfish: ['Batfish school', V(0, 0, 0), 11] }; z.life.push({ o: null, fn: () => { const q = z.aims.batfish[1]; q.set(0, 0, 0); for (const f of p.d) q.add(f.p); q.multiplyScalar(1 / p.d.length); q.z += 7000; } }); w.stamps(z, [[-18, h(-18, -8) + 1.2, -8], [20, h(20, 10) + 1.2, 10]]); }
  yield;
  { const h = (x, z) => -19 + (fbm(x * .05, z * .05 + 4) - .5) * 2.2 + (fbm(x * .3, z * .3) - .5) * .4, rocks = []; for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), r = rnd(20, 38); rocks.push([Math.cos(a) * r, Math.sin(a) * r, rnd(.8, 1.8)]); }
    const { g, z } = yield* site('wreck', 7400, h, { rocks, bound: 46, sand: '#c2b48f', sea: { top: '#7cc9c4', hor: '#2b8088', deep: '#0f4149', far: 32, sun: .8, glow: .12 },
      coral: [['softcoral', 46, .4, .9, PINK, .5], ['whip', 30, .6, 1.2, ['#e8d9b0', '#d9542e'], .1], ['starfish', 20, .8, 1.3, ['#d9542e', '#3a62c9'], .1], ['featherstar', 26, .5, .9, ['#2e2a3a', '#f0c62e'], .7]],
      schools: [['snapper', 230, V(2, -15, 0), 7, 2.4, 1.1], ['trevally', 22, V(0, -13, 0), 15, 2, 3], ['batfish', 14, V(-8, -14, 5), 5, 1.2, .7], ['barracuda', 26, V(6, -11, -6), 12, 1.2, 2.2]], zone: { spawn: [-20, -10, 14, 2.2], label: 'Day 9  Boonsung Wreck' } });
    const mats = {}, wm = m => mats[m.name] ||= sea(paint(m.clone(), 'stone', { scale: 1.1, bump: .05 })), put = (n, x, y, zz, rx, ry, rz) => { const o = w.get(n).clone(); o.traverse(k => { if (k.isMesh) { k.material = wm(k.material); k.castShadow = k.receiveShadow = true; } }); o.position.set(x, h(x, zz) + y, zz); o.rotation.set(rx, ry, rz); g.add(o); return o; };
    put('wreck_hull', 0, .4, 0, .16, .35, 0); put('wreck_house', 13.5, .6, 6, .5, -.5, .12); put('wreck_ladder', -9, .5, -10, 0, .9, .10); put('wreck_wheel', 6, 1.2, -9, .3, .6, .9); put('wreck_scrap', -9, 0, 6.5, 0, 1, 0); put('wreck_scrap', 10, 0, -4, 0, 2.6, 0); put('wreck_scrap', 2, 0, 11, 0, 4, 0);
    const c = Math.cos(.35), s = Math.sin(.35); for (let x = -7; x <= 7; x += 3.5) for (const q of [-1.8, 1.8]) z.dive.rocks.push([x * c + q * s, h(0, 0) + 2.2, -x * s + q * c, 2.7]); z.dive.rocks.push([13.5, h(13.5, 6) + 1.8, 6, 3.3]); for (let i = -2; i <= 2; i++) z.dive.rocks.push([-9 + Math.cos(.9) * i * 3.2, h(-9, -10) + 1.3, -10 - Math.sin(.9) * i * 3.2, 1.5]);
    const m = V(4.6, h(0, 0) + 3.2, 4.6); z.aims = { moray: ['Honeycomb moray', V(m.x, m.y + .2, m.z + 7400 + .4), 6], wreck: ['Boonsung Wreck', V(0, h(0, 0) + 3, 7400), 22] };
    z.life.add('moray', 1.7, (l, t) => { l.o.position.copy(m); l.o.rotation.y = .35 + Math.sin(t * .5) * .3; l.o.rotation.x = Math.sin(t * .7) * .06; }); const lp = V(0, 0, 0); z.life.add('lionfish', 1.6, (l, t, dt) => w.moveLife(l, lp.set(-9 + Math.cos(t * .1) * 2, h(-9, 7) + 1.9, 7 + Math.sin(t * .1) * 2), dt, .5)); w.stamps(z, [[0, h(0, 0) + 5.6, 0], [-12, h(-12, -14) + 1.2, -14]]); }
  for (const id of ['tachai', 'wreck']) w.zones[id].play = w.divePlay;
}
