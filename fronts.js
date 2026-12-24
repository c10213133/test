import * as THREE from 'three';
import { Block, tiles } from './streets.js';
// House fronts and terrace furniture (models: build_front2.py -> front3.json).
const PI = Math.PI, sides = [1, -1];
// ---- terraces ----
export function riverDeck(w, g, z) { // supper by the river (floor at .6)
  const B = new Block(w, g, z, { cast: false }), T = '#4f7f76', S = '#c9a674', K = '#8a4a34', Y = .6; tiles(w, g, 11.9, 36.4, -3.5, 11.2, .7, (i, j) => { const a = Math.min(i, 34 - i), b = Math.min(j, 20 - j), m = Math.min(a, b); if (m === 1) return (i + j) % 2 ? T : S; if (m === 3 && (i + j) % 4 === 0) return K; if (j > 8 && j < 12 && m > 3) { const q = (i + 40) % 6, d = Math.abs(q - 3) + Math.abs(j - 10); return d === 1 ? T : d === 0 ? S : null; } return null; }, Y + .014, .5, 'planks');
  const L = [[12.5, Y, -2.9], [18.6, Y, -3.1, 1], [28.5, Y, -3.1, 2], [36, Y, 7.4, 3], [19.4, Y, 10.8, 1]]; B.many('lantC', L); L.forEach(a => B.col(a[0], a[2], .9, .7, 1.4)); B.many('trofL', [[23.6, Y, -3.3, 0], [32.2, Y, -3.3, 0]]); for (const x of [23.6, 32.2]) B.col(x, -3.3, 3, .8, 1.6); B.many('potG', [[12.5, Y, 5.4, 0, .9], [35.8, Y, 3.6, 2, .95]]); B.col(12.5, 5.4, 1.1, 1.1, 1.8).col(35.8, 3.6, 1.2, 1.1, 1.8);
  B.many('fest', [[24, Y, 2.35, 0, 1]], true, false); for (const x of [18, 30]) B.col(x, 2.35, .35, .35); B.done();
}
export function seaTown(w, g, z) { // houses behind the long pier; they look towards the water
  const B = new Block(w, g, z); B.many('klA', [[46, 0, -9, -PI / 2], [62, 0, -34, -PI / 2, 1.05]], false).many('klB', [[48, 0, 25, -PI / 2], [61, 0, 4, -PI / 2, 1.06]], false); B.many('potG', [[43.2, 0, -5.4, 0, 1], [43.4, 0, 16.4, 2, 1.1], [18.2, 0, 16.6, 1, 1]]); B.col(43.2, -5.4, 1.3, 1.2, 1.2).col(43.4, 16.4, 1.4, 1.3, 1.2).col(18.2, 16.6, 1.3, 1.2, 1.2); B.many('trofL', [[36, 0, 17.4, PI], [28.2, 0, -6.6, 0]]); B.col(36, 17.4, 3, .8, 1).col(28.2, -6.6, 3, .8, 1); B.done();
}
