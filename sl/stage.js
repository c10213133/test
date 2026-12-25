// What stands from the start and never goes: the quay behind the menu, the far bank, and the water that every other place copies (world.water2).
// The first download pays for it, so keep it small. Only models of kit.json and nature2.json are there at this moment.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { river } from './look.js';
import { paint } from './paint.js';
import { ridges } from './nature.js';
import { Train } from './train.js';
import { rnd } from './world.js';
const PI = Math.PI;
// where the two bears stand in the menu, the hour of the day there, and the lamps: [x, y, z, power] (at most six)
export const MENU = { x: 0, z: 0, hour: 15.6, lights: [] };

export function* stage(w) {
  const g = new THREE.Group(); g.userData.cell = 320; w.scene.add(g); w.nightMats ||= [];
  // a field of snow, the train waits behind the two, mountains far away
  const snow = paint(w.std({ color: '#eef3f9', roughness: .9 }), 'plaster', { scale: .3 }), G = new THREE.PlaneGeometry(420, 260, 84, 52).rotateX(-PI / 2), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z - 2); p.setY(i, (Math.sin(x * .31 + z * .2) * .16 + Math.sin(z * .47 - x * .13) * .14) * Math.min(1, Math.max(0, d - 3) / 6) * (Math.abs(z + 9.5) < 3 ? 0 : 1) + (z < -16 ? Math.min(9, (-16 - z) * .10) : 0)); } G.computeVertexNormals(); const f = new THREE.Mesh(G, snow); f.receiveShadow = true; g.add(f); yield;
  for (const s of [-1, 1]) w.box(g, 0, .10, -9.5 + s * .565, 300, .12, .07, w.std({ color: '#6a5348', roughness: .6, metalness: .3 }), false); ridges(g, { z: 0, r: 430, rows: [[1, 40, '#b4c6da'], [1.4, 84, '#c8d6e6']], seed: 9, y: -6 });
  const R = new THREE.Group(); R.position.set(6.2, 1.28, -9.5); R.rotation.y = PI / 2; g.add(R); const T = w.menuTrain = new Train(w, R, { z: 35.95, cars: 3 }); w.menuTick = dt => T.roll(dt, 0, false); yield;
  const fir = (x, z, h) => { const q = Math.max(0, -16 - z) * .1; for (let i = 0; i < 5; i++) { const t = i / 5, r = h * .23 * (1 - t) ** .85 + .1; for (const [m, k, u] of [[green, 1, 0], [snow, .82, h * .07]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r * k, h * .27, 8), m); c.position.set(x, q + h * (.2 + .8 * t) + u, z); c.rotation.y = i * 1.3 + x; c.castShadow = true; g.add(c); } } }, green = w.std({ color: '#35503f', roughness: .85 }); for (const [x, z, h] of [[-8, -19, 9], [-13, -23, 11], [-19, -20, 8], [-26, -26, 12], [4, -26, 10], [12, -22, 9], [20, -27, 12], [28, -21, 9], [-4, -30, 12], [36, -30, 12], [-36, -24, 10]]) fir(x, z, h); yield;
  // the place itself. boat: a group that a zone with rel: true rides on (thailand/icon.js); traffic: things that sail past, { o, v }
  w.zone('menu', { group: g, spawn: [0, 0, 0, 0], rects: [[-60, 60, -3.1, 14]], label: '' }); w.boat = new THREE.Group(); w.boat.position.set(0, -50, -60); g.add(w.boat); w.traffic = [];
  yield;
  // water: a picture of waves, the mirror for good machines and the painted river for phones
  const nt = w.tex(256, 256, (k, n) => { const im = k.createImageData(n, n), H = new Float32Array(n * n), W = Array.from({ length: 26 }, () => [Math.round(rnd(-17, 17)), Math.round(rnd(-17, 17)), rnd(0, 6.3)]); for (const [a, b, p] of W) { const f = 1 + Math.hypot(a, b) * .35, S = Float64Array.from({ length: n }, (_, i) => Math.sin(i / n * 2 * PI + p) / f); /* every wave fits the picture a whole number of times */ for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] += S[(a * x + b * y) & n - 1]; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = H[y * n + (x + 1) % n] - H[i], dy = H[((y + 1) % n) * n + x] - H[i], l = Math.sqrt(dx * dx + dy * dy + .3025), D = im.data; D[i * 4] = 128 - dx / l * 127; D[i * 4 + 1] = 128 - dy / l * 127; D[i * 4 + 2] = 128 + .55 / l * 127; D[i * 4 + 3] = 255; } k.putImageData(im, 0, 0); }, [1, 1]);
  w.waterN = nt; const wg = new THREE.PlaneGeometry(3000, 3000); w.water = new Water(wg, { textureWidth: 512, textureHeight: 512, waterNormals: nt, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x33483c, distortionScale: 1.5, fog: true, alpha: 1 }); w.water.material.uniforms.size.value = 5; w.mirror(w.water, [-600, 600, -155, -4.7]); // the part of the plane that is not under land
  w.waterLo = new THREE.Mesh(wg, river(nt)); for (const q of [w.water, w.waterLo]) { q.userData.live = true; q.rotation.x = -PI / 2; q.position.y = -30; g.add(q); } w.waterLo.visible = false;
}
