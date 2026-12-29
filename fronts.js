import * as THREE from 'three';
import { Block, tiles } from './streets.js';
const PI = Math.PI, sides = [1, -1];
export function riverDeck(w, g, z) {
const B = new Block(w, g, z, { cast: false }), T = '#4f7f76', S = '#c9a674', K = '#8a4a34', Y = .6; tiles(w, g, 11.9, 36.4, -3.5, 11.2, .7, (i, j) => { const a = Math.min(i, 34 - i), b = Math.min(j, 20 - j), m = Math.min(a, b); if (m === 1) return (i + j) % 2 ? T : S; if (m === 3 && (i + j) % 4 === 0) return K; if (j > 8 && j < 12 && m > 3) { const q = (i + 40) % 6, d = Math.abs(q - 3) + Math.abs(j - 10); return d === 1 ? T : d === 0 ? S : null; } return null; }, Y + .014, .5, 'planks');
const L = [[12.5, Y, -2.9], [18.6, Y, -3.1, 1], [28.5, Y, -3.1, 2], [36, Y, 7.4, 3], [19.4, Y, 10.8, 1]]; B.many('lantC', L); L.forEach(a => B.col(a[0], a[2], .9, .7, 1.4)); B.many('trofL', [[23.6, Y, -3.3, 0], [32.2, Y, -3.3, 0]]); for (const x of [23.6, 32.2]) B.col(x, -3.3, 3, .8, 1.6); B.many('potG', [[12.5, Y, 5.4, 0, .9], [35.8, Y, 3.6, 2, .95]]); B.col(12.5, 5.4, 1.1, 1.1, 1.8).col(35.8, 3.6, 1.2, 1.1, 1.8);
B.many('fest', [[24, Y, 2.35, 0, 1]], true, false); for (const x of [18, 30]) B.col(x, 2.35, .35, .35); B.done();
}
export function seaTown(w, g, z) {
for (const [x, q] of [[47.2, -6.2], [47.2, 17.6]]) w.put('ha_row', g, x, .02, q, -PI / 2, 1, false).traverse(o => { o.castShadow = false; }); w.scatter('ha_shed', g, [[31, .04, -12.4, 0]], false, false); w.put('ha_truck', g, 38.2, .02, -5.4, -1.9, 1); w.col(z, 38.2, -5.4, 5, 2.4, 1.6);
w.scatter('ha_pole', g, [[44.2, 0, -14, 0], [44.2, 0, 0, 0], [44.2, 0, 14, 0], [44.2, 0, 28, 0]], false); w.scatter('ha_wire', g, [[44.2, 0, -7, PI / 2], [44.2, 0, 7, PI / 2], [44.2, 0, 21, PI / 2]], false, false); w.col(z, 44.2, 0, .4, .4); w.col(z, 44.2, 14, .4, .4);
w.put('ha_row~lo', g, 66, .02, 6.6, -PI / 2, 1.04, false).traverse(o => { o.castShadow = false; });
w.put('ha_crates', g, 24.6, 0, -7.4, .2); w.put('ha_net', g, 27.6, 0, -7.3, 2);
}
