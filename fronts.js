import * as THREE from 'three';
import { Block, tiles } from './streets.js';
// House fronts and terrace furniture (models: build_front2.py). front2.json comes with the first day, front3.json with the days that follow.
const PI = Math.PI, sides = [1, -1];
// ---- first day ----
export function hotelFront(w, B) { // B: the block of the hotel zone, so signs and glow stay one mesh
  B.put('hotF', 4, 6.45, 19.9, PI, 1, false); B.put('hotC', 4, 5.12, 7.64, PI, 1, false); B.many('btsC', [-26, -14, -2, 10, 22].map(x => [x, 0, -7.2]), false);
}
export function mallFront(B) { B.put('mallF', 25, 0, 24, PI, 1, false); }
export function pierFront(B) { B.put('pierF', 122, 0, 28.95, PI, 1, false); }
// ---- terraces ----
// seats on a rug; r = 0: open towards +z
function lounge(B, L, solid) { B.many('seatL', L.map(([x, y, z, r]) => [x, y, z, r])); for (const [x, , z, r] of L) { const c = Math.cos(r), s = Math.sin(r), at = (a, b, ww, d, top) => { const t = Math.abs(s) > .7; solid(x + a * c + b * s, z - a * s + b * c, t ? d : ww, t ? ww : d, top); }; at(-.2, -1.15, 2.7, .9, .9); at(-1.72, .35, .9, 1.7, .9); at(.15, .15, 1, 1, .6); at(1.75, -1.1, .4, .4, .8); at(1.35, .95, .8, .8, .35); } }
const ring = (x, z, cx, cz) => Math.abs(x - cx) + Math.abs(z - cz);
export function roofTerrace(w, g, inA, solid) { // the hotel roof above the sea: patterned floor, two lounges, tall pots, lanterns on a wire
  const B = new Block(w, g, { cols: [] }), T = '#6f9f94', K = '#cc8f6c', S = '#d4b684', O = '#dcb878';
  tiles(w, g, -28.35, 28.35, .95, 15.35, .9, (i, j, x, z) => { if (x < -10 && z > 7.2) return null; const e = z - inA(Math.max(-21.2, Math.min(21.2, x))); if (e < .95) return null; if (e < 1.75) return (i + j) % 2 ? T : '#e6cfa0'; if (e < 2.6) return (i % 4 === 0) ? O : null; if (j === 15) return (i + j) % 2 ? K : S; for (const [a, b, r] of [[0, 7.6, 1], [9.9, 8.1, .8], [18.9, 7.2, .8], [-6.3, 5.4, .7]]) { const d = ring(x, z, a, b) / r; if (d < .8) return O; if (d > 1.7 && d < 2.8) return T; if (d > 3.6 && d < 4.7) return K; if (d < 4.7) return d < 1.7 ? S : null; } return i % 5 === 0 && j % 5 === 2 ? S : null; }, .012, .6);
  lounge(B, [[9.8, .01, 12.6, PI], [17.9, .01, 12.6, PI]], solid); const P = [[-4.6, 0, 8.2, 0, 1], [3.7, 0, 8.7, 2, .95], [13.9, 0, 11.2, 4, 1], [21.6, 0, 12.6, 1, 1.1], [-8.9, 0, 3.4, 3, .9]]; B.many('potG', P); P.forEach(a => solid(a[0], a[2], 1.3, 1.2, 1.2));
  B.many('trofL', [[13.9, 0, 13.6, PI / 2], [5.7, 0, 13.6, PI / 2]]); for (const x of [13.9, 5.7]) solid(x, 13.6, .8, 3, 1); B.many('lantC', [[6.6, 0, 5.8], [16.2, 0, 4.7, 2], [-2.6, 0, 1.9, 1], [20.2, 0, 10.3, 3]]); for (const [x, z] of [[6.6, 5.8], [16.2, 4.7], [-2.6, 1.9], [20.2, 10.3]]) solid(x, z, .9, .7, .8);
  B.many('fest', [[10, 0, 10.1, 0], [22, 0, 10.1, 0]], true, false); for (const x of [4, 16]) solid(x, 10.1, .35, .35); solid(28, 10.1, .35, .35); B.done();
}
export function riverDeck(w, g, z) { // supper by the river (floor at .6)
  const B = new Block(w, g, z, { cast: false }), T = '#4f7f76', S = '#c9a674', K = '#8a4a34', Y = .6; tiles(w, g, 11.9, 36.4, -3.5, 11.2, .7, (i, j) => { const a = Math.min(i, 34 - i), b = Math.min(j, 20 - j), m = Math.min(a, b); if (m === 1) return (i + j) % 2 ? T : S; if (m === 3 && (i + j) % 4 === 0) return K; if (j > 8 && j < 12 && m > 3) { const q = (i + 40) % 6, d = Math.abs(q - 3) + Math.abs(j - 10); return d === 1 ? T : d === 0 ? S : null; } return null; }, Y + .014, .5, 'planks');
  const L = [[12.5, Y, -2.9], [18.6, Y, -3.1, 1], [28.5, Y, -3.1, 2], [36, Y, 7.4, 3], [19.4, Y, 10.8, 1]]; B.many('lantC', L); L.forEach(a => B.col(a[0], a[2], .9, .7, 1.4)); B.many('trofL', [[23.6, Y, -3.3, 0], [32.2, Y, -3.3, 0]]); for (const x of [23.6, 32.2]) B.col(x, -3.3, 3, .8, 1.6); B.many('potG', [[12.5, Y, 5.4, 0, .9], [35.8, Y, 3.6, 2, .95]]); B.col(12.5, 5.4, 1.1, 1.1, 1.8).col(35.8, 3.6, 1.2, 1.1, 1.8);
  B.many('fest', [[24, Y, 2.35, 0, 1]], true, false); for (const x of [18, 30]) B.col(x, 2.35, .35, .35); B.done();
}
export function seaTown(w, g, z) { // houses behind the long pier; they look towards the water
  const B = new Block(w, g, z); B.many('klA', [[46, 0, -9, -PI / 2], [62, 0, -34, -PI / 2, 1.05]], false).many('klB', [[48, 0, 25, -PI / 2], [61, 0, 4, -PI / 2, 1.06]], false); B.many('potG', [[43.2, 0, -5.4, 0, 1], [43.4, 0, 16.4, 2, 1.1], [18.2, 0, 16.6, 1, 1]]); B.col(43.2, -5.4, 1.3, 1.2, 1.2).col(43.4, 16.4, 1.4, 1.3, 1.2).col(18.2, 16.6, 1.3, 1.2, 1.2); B.many('trofL', [[36, 0, 17.4, PI], [28.2, 0, -6.6, 0]]); B.col(36, 17.4, 3, .8, 1).col(28.2, -6.6, 3, .8, 1); B.done();
}
// ---- aircraft: sides, seats and end walls of the cabin, wing outside ----
export function cabin(w, g, bays, seats) {
  const B = new Block(w, g, { cols: [] }, { cast: false }); B.many('bayN', bays, false).many('seatN', seats); B.many('cabE', [[9.05, 0, 0, -PI / 2], [-9.05, 0, 0, PI / 2]], false); B.put('wingN', 5.4, -.35, -2.35, 0, 1, false); B.done();
}
export function cabinRow(w, g) { // the short scene of the flight south: one row by the window
  const B = new Block(w, g, { cols: [] }, { cast: false, warm: .035 }); B.many('bayN', [-2.8, -1.4, 0, 1.4, 2.8].map(x => [x, 0, -2.05, 0]), false); B.put('cabE', -3.7, 0, 0, PI / 2, 1, false); for (const x of [-.24, -1.62]) { const o = B.put('seatN', x, 0, -1.14); o.scale?.set(1.12, 1, 1.28); } B.done();
}
