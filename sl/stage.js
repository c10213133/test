// What stands from the start and never goes: the quay behind the menu, the far bank, and the water that every other place copies (world.water2).
// The first download pays for it, so keep it small. Only models of kit.json and nature2.json are there at this moment.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { river } from './look.js';
import { Grow, horizon } from './land.js';
import { Train, snowfall } from './train.js';
import { rnd } from './world.js';
const PI = Math.PI;
// where the two bears stand in the menu, the hour of the day there, and the lamps: [x, y, z, power] (at most six)
export const MENU = { x: 0, z: 0, hour: 15.6, lights: [] };

export function* stage(w) {
  const g = new THREE.Group(); g.userData.cell = 320; w.scene.add(g); w.nightMats ||= [];
  // a field of snow, the train waits behind the two, mountains far away
  // grown with the tools of land.js: dunes, a line with its banks (x along the rails), a wood behind
  const b = new Grow(5), rail = -9.5, wave = (x, z) => Math.sin(x * .31 + z * .2) * .13 + Math.sin(z * .47 - x * .13) * .11 + Math.sin(x * .9 + Math.sin(z * .7) * 1.4) * .05; b.ground(Object.assign((x, z) => { const d = Math.hypot(x, z - 2), a = Math.abs(z - rail), k = Math.min(1, Math.max(0, d - 2.5) / 5); return a < 1.3 ? .03 : a < 3.6 ? .05 + .42 * Math.sin((a - 1.3) / 2.3 * PI) * (.8 + .4 * Math.sin(x * 1.3) * Math.sin(x * .37)) + wave(x, z) * k * .4 : wave(x, z) * k + (z < -15 ? Math.min(14, (-15 - z) * .14) : 0); }, { k: (x, z) => Math.abs(z - rail) < .5 ? .42 : Math.abs(z - rail) < 1.3 ? .7 : 1 }), [-210, -150, -110, -80, -60, -46, -36, -28, -22, -17.5, -14, -11, -8.6, -6.6, -5, -3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6, 5, 6.6, 8.6, 11, 14, 17.5, 22, 28, 36, 46, 60, 80, 110, 150, 210], 110, -125, 40); yield;
  const f = b.f, r = b.r; for (const [x, z, h] of [[-7, -16.5, 8.5], [-11.5, -18.5, 10.5], [-17, -16, 7.5], [-24, -20, 11], [9, -17.5, 8.5], [14.5, -20, 11], [21, -17, 8], [30, -20, 11]]) b.spruce(x, z, h); for (const [x, z, h] of [[-3.2, -18.5, 9.5], [3.4, -17, 8], [-14.5, -21, 10], [18, -22, 10], [6.4, -21, 10.5]]) b.bare(x, z, h, x < 4); yield;
  for (let i = 0; i < 210; i++) { const x = r.u(-75, 75), z = -21 - r() * 42; b.tree(['fir0', 'alder', 'fir1', 'birch', 'alder'][r.i(5)], x, z, r.u(6.5, 12)); } for (let i = 0; i < 16; i++) b.wall(i % 2 ? 'wood0' : 'wood1', (i % 8 - 3.5) * 26, f(0, -70 - (i >> 3) * 24) - .5, -70 - (i >> 3) * 24, 30, 13, 0, .96); for (let i = 0; i < 34; i++) { const x = r.u(3.5, 30) * (r() < .5 ? -1 : 1), z = r.u(-6, 0); b.reeds(x, z, r.u(.6, 1.3)); } for (let i = 0; i < 12; i++) b.shrub(r.u(5, 26) * (r() < .5 ? -1 : 1), r.u(-6.2, -2), r.u(.8, 1.7)); b.prints('paw', [[-12, 1], [-6, -3], [-3, -5.6], [4, -5.8], [12, -3], [20, -4]]); b.mesh(g, 'snowfield'); yield;
  const q = new Grow(2), Q = new THREE.Group(); q.rails(0, 0, -150, 150); Q.position.set(0, 1.28, rail); Q.rotation.y = PI / 2; g.add(Q); q.mesh(Q, 'rails'); horizon(g);
  const R = new THREE.Group(); R.position.set(6.2, 1.28, -9.5); R.rotation.y = PI / 2; g.add(R); const T = w.menuTrain = new Train(w, R, { z: 35.95, cars: 3 }); const S = snowfall(g, 420); w.menuTick = dt => { T.roll(dt, 0, false); S.u.t.value += dt; S.u.eye.value.copy(w.cam.position); S.u.h.value = w.renderer.domElement.height; }; yield;
  yield;
  // the place itself. boat: a group that a zone with rel: true rides on (thailand/icon.js); traffic: things that sail past, { o, v }
  w.zone('menu', { group: g, spawn: [0, 0, 0, 0], rects: [[-60, 60, -3.1, 14]], label: '' }); w.boat = new THREE.Group(); w.boat.position.set(0, -50, -60); g.add(w.boat); w.traffic = [];
  yield;
  // water: a picture of waves, the mirror for good machines and the painted river for phones
  const nt = w.tex(256, 256, (k, n) => { const im = k.createImageData(n, n), H = new Float32Array(n * n), W = Array.from({ length: 26 }, () => [Math.round(rnd(-17, 17)), Math.round(rnd(-17, 17)), rnd(0, 6.3)]); for (const [a, b, p] of W) { const f = 1 + Math.hypot(a, b) * .35, S = Float64Array.from({ length: n }, (_, i) => Math.sin(i / n * 2 * PI + p) / f); /* every wave fits the picture a whole number of times */ for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] += S[(a * x + b * y) & n - 1]; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = H[y * n + (x + 1) % n] - H[i], dy = H[((y + 1) % n) * n + x] - H[i], l = Math.sqrt(dx * dx + dy * dy + .3025), D = im.data; D[i * 4] = 128 - dx / l * 127; D[i * 4 + 1] = 128 - dy / l * 127; D[i * 4 + 2] = 128 + .55 / l * 127; D[i * 4 + 3] = 255; } k.putImageData(im, 0, 0); }, [1, 1]);
  w.waterN = nt; const wg = new THREE.PlaneGeometry(3000, 3000); w.water = new Water(wg, { textureWidth: 512, textureHeight: 512, waterNormals: nt, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x33483c, distortionScale: 1.5, fog: true, alpha: 1 }); w.water.material.uniforms.size.value = 5; w.mirror(w.water, [-600, 600, -155, -4.7]); // the part of the plane that is not under land
  w.waterLo = new THREE.Mesh(wg, river(nt)); for (const q of [w.water, w.waterLo]) { q.userData.live = true; q.rotation.x = -PI / 2; q.position.y = -30; g.add(q); } w.waterLo.visible = false;
}
