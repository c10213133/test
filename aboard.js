import * as THREE from 'three';
// Walking through the dive ship without a cut: cabin, corridor, dive deck, dining deck, saloon, side deck, bow, sun deck.
// One Ship stands in a group of its own (zone 'ship_', it belongs to every zone that uses her) in her own coordinates: x towards the bow, y up from
// the water, z to starboard. new Ship(w, [x, y, z]) builds her; ship.aboard(zone, group) makes a zone walk on her; ship.at[id] = { p, r } says
// where she stands while zone id is on show (cabin6 and sun6 have coordinates of their own).
// Only the rooms near the bears are drawn: see seen(). Doors open by themselves. The lens stays on the bears' side of every wall: PLANES.
const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mixn = (a, b, t) => a + (b - a) * t, C = h => new THREE.Color(h), $ = i => document.getElementById(i);
export const D0 = .52, D1 = 1.3, D2 = 4.1, SUN = 6.77; // floors: stern platform, main deck, upper deck, sun deck
export const CAB = { x: -3.25, y: D1, z: 2.17, r: PI / 2 }, CH = [-12.2, SUN, .2]; // where the cabin of cabin.js and its circle of deck chairs stand on board
export const box = (x0, x1, z0, z1, top = 99) => [x0, x1, z0, z1, top], man = (L, x, z) => L.push(box(x - .25, x + .25, z - .25, z + .25));
const SX0 = -11.5, SX1 = -7.6, SZ = -2.74; // the stairs run along the port side, one flight above the other
// from the cabin's own coordinates to the ship's and back
export const toShip = (x, z) => [CAB.x + z, CAB.z - x], toCab = (x, z) => [CAB.z - z, x - CAB.x];
const cab = ([x0, x1, z0, z1, top]) => box(CAB.x + z0, CAB.x + z1, CAB.z - x1, CAB.z - x0, top > 2 ? 99 : D1 + top);

// ---- walls and things, one list for each floor ----
const MAIN = [ // platform, dive deck, corridor, cabin
  box(-7.48, -7.32, -4.2, -.50), box(-7.48, -7.32, .50, 4.2), box(-11.1, -7.3, -4.2, -2.62), box(-11.45, -11, -2.8, -2.62), box(-15.3, -13.15, 3.93, 4.3), box(-13.2, -11.8, 4.0, 4.3), box(-11.85, -7, 3.93, 4.3), box(-15.3, -11.5, -4.3, -3.93), box(-15.3, -14.98, -2.78, 2.78),
  box(-14.66, -11.45, 2.2, 2.92), box(-13.45, -12.42, -2.92, -2.2), box(-15.1, -14.2, -1.38, 2.9), box(-13.17, -11.93, -.44, .44), box(-8, -7.4, -2.55, -.62), box(-10.52, -7.75, 2.9, 4.2), box(-11.1, -10.9, 1.85, 2.05),
  box(-16.75, -15.1, -2.86, -2.80), box(-16.75, -15.1, -3.94, -3.88), box(-16.75, -15.1, 2.80, 2.86), box(-16.75, -15.1, 3.88, 3.94), box(-15.6, -15.1, -2.8, 2.8), box(-18.6, -18.3, -2.6, -2.2), box(-18.6, -18.3, 2.2, 2.6),
  box(-7.4, 7, -4.2, -.58), box(-7.4, -5.33, .58, 4.2), box(-5.4, -2.41, .58, .70), box(-1.57, -1.0, .58, .70), box(-1.05, 7, .58, 4.2), box(6.3, 7, -1, 1), box(-5.4, -1, 4.02, 4.3)];
const ROOM = [[-.34, 1.55, -2.10, .08, .57], [-.83, -.38, -2.10, -1.62, .6], [-1.90, .27, 1.74, 2.20, .8], [-1.68, -1.22, -.02, .82, .3], [-.94, -.50, 1.58, 2.02, .22]].map(cab);
const DOOR0 = box(-2.42, -1.56, .56, .72); // stands there when the day has no cabin
const UPPER = [ // dining deck, saloon, side deck, bow
  box(-4.66, -4.5, -4.2, -1.27), box(-4.66, -4.5, 0, 3.12), box(-15.2, -4.6, 3.94, 4.3), box(-15.2, 5, -4.3, -3.9), box(-4.6, 5, 4.0, 4.3), box(-15.3, -14.36, -4, 4), box(-5.25, -4.6, -3.4, -1.45), box(-6.45, -4.6, -4, -3.3), box(-5.36, -4.6, .76, 2.80), box(-11.32, -6.18, 3.16, 4),
  box(-11.9, -10.1, -.41, .41), box(-9.2, -7.4, -.41, .41), box(-14.24, -13.46, -1.1, 1.1), box(-14.15, -12.25, 2.58, 3.32), box(-14.25, -12.55, -3.32, -2.58),
  box(-11.85, -10.15, .60, .92, D2 + .46), box(-11.85, -10.15, -.92, -.60, D2 + .46), box(-9.15, -7.45, .60, .92, D2 + .46), box(-9.15, -7.45, -.92, -.60, D2 + .46), box(-13.25, -12.93, -1.05, 1.05, D2 + .46), box(-14.1, -12.3, 1.99, 2.31, D2 + .46), box(-14.2, -12.6, -2.31, -1.99, D2 + .46), box(-14.5, -12.08, 3.51, 4, D2 + .47), box(-14.5, -12.48, -4, -3.51, D2 + .47),
  box(-12.17, -11.83, 1.78, 2.12, D2 + .6), box(-12.11, -11.99, -1.36, -1.24), box(-12.11, -11.99, 1.24, 1.36), box(-6.96, -6.84, 1.64, 1.76), box(-6.68, -6.56, -3.8, -3.68), box(-11.45, -7.45, -2.74, -2.60),
  box(-4.6, 5.8, 3.04, 3.16), box(-4.6, 5.8, -3.16, -3.04), box(4.12, 4.4, -3.1, 3.1), box(6.4, 7.05, -2.75, 2.75), box(6.4, 7.24, -2.0, 2.0), box(5.7, 6.4, 2.6, 3.0), box(5.7, 6.4, -3.0, -2.6), box(6.4, 6.75, 2.6, 2.85), box(6.4, 6.75, -2.85, -2.6),
  box(-1.65, 2.25, 2.02, 3.1, D2 + .5), box(-1.65, 2.65, -3.1, -2.02, D2 + .5), box(2.66, 3.7, -2.05, 1.45, D2 + .5), box(-.22, 1.02, .82, 1.48, D2 + .46), box(-.02, 1.22, -1.52, -.88, D2 + .46), box(2.45, 3.4, 1.9, 2.8), box(-4.48, -2.08, 2.38, 3.05),
  ...[[5, 6, 4.02], [6, 6.8, 3.92], [6.8, 7.2, 3.8], [7.2, 7.95, 3.6], [7.95, 8.3, 3.15], [8.3, 8.7, 2.5], [8.62, 9.0, .60]].flatMap(([a, b, z]) => [box(a, b, z, 4.6), box(a, b, -4.6, -z)]), box(9.0, 10.15, .56, .66), box(9.0, 10.15, -.66, -.56),
  ...Array.from({ length: 16 }, (_, i) => { const x = 9.05 + i * .5, z = Math.max(.1, 3.95 * (1 - Math.pow(Math.max(0, (x + .5 - 2) / 15.4), 2.35)) - .16); return [box(x, x + .5, z, 5), box(x, x + .5, -5, -z)]; }).flat(), box(16.2, 18, -3, 3),
  box(11.72, 12.88, -.55, .55, 4.1), box(14.2, 15.0, -.62, .62), box(14.9, 16.4, -.1, .1), ...[13.4, 10.6].flatMap(x => [1.3, -1.3].map(z => box(x - .36, x + .36, z - .1, z + .1))), box(10.78, 11.02, -1.12, -.66)];
const arc = (r, a, w) => Array.from({ length: 11 }, (_, i) => { const q = -a + 2 * a * i / 10; return [-1.2 + Math.cos(q) * r, Math.sin(q) * r, w]; });
const TOP = [ // sun deck
  box(-15.6, -15.02, -4.4, 4.4), box(-15.4, 4, 3.98, 4.5), box(-15.4, 4, -4.5, -3.98), box(1.9, 4, -4, 4), box(-11.62, -7.45, -2.74, -2.6), box(-11.64, -11.48, -4, -2.6), ...arc(1.3, 1.25, .2).map(([x, z, w]) => box(x - w, x + w, z - w, z + w)), ...arc(2.3, 1.05, .28).map(([x, z, w]) => box(x - w, x + w, z - w, z + w, SUN + .46)), box(-4.0, -3.2, -.45, .45, SUN + .6), box(-1.7, -1.5, -.1, .1),
  ...[-5.8, -2.6, .2].flatMap(x => [3.3, -3.3].map(z => box(x - .08, x + .08, z - .08, z + .08))), box(-11.3, -10.5, 3.3, 4), box(-12.3, -11.5, 3.3, 4), box(-13.3, -12.5, 3.3, 4), ...[[-9.3, 2.9], [-8.2, 3], [-5, 2.5], [-5, -2.5], [-3.9, 2.65], [-3.9, -2.65]].map(([x, z]) => box(x - .36, x + .36, z - .32, z + .32, SUN + .46)), box(-14.6, -14.1, 3.1, 3.6, SUN + .1)];
const FLIGHT = [box(-12, -7.3, SZ, -2.6), box(-12, -7.3, -4.3, -3.93)];
const fore = x => 3.12 + .0675 * (x - 3), low0 = x => D1 + clamp((x - SX0) / (SX1 - SX0), 0, 1) * (D2 - D1), low1 = x => D2 + clamp((x - SX0) / (SX1 - SX0), 0, 1) * (SUN - D2);
const mainY = x => x > -15.12 ? D1 : x < -16.05 ? D0 : D1 - (-15.12 - x) / .93 * (D1 - D0), upY = x => x < 8.98 ? D2 : x < 10.12 ? mixn(D2, fore(10.12), (x - 8.98) / 1.14) : fore(x);
// ---- where the lens may be ----
// [axis, place, from, to, from, to, holes...]: a wall, seen as a rectangle in the two other axes (x y z without the first); a hole may name a door that has to be open
const st = [SX0 - .3, SX1 + .1, -4, SZ + .1], PLANES = [
  ['y', 1.26, -15.2, 9, -4.1, 4.1], ['y', 3.80, -15, 7, -4.1, 4.1, st], ['y', 4.16, -15, 9, -4.1, 4.1, st], ['y', 3.64, -7.3, 6.5, -.62, .62], ['y', 6.44, -15.3, 8.4, -4.2, 4.2, st], ['y', 6.84, -15.3, 6, -4.2, 4.2, st], ['y', 8.92, -6.5, 3, -3.5, 3.5], ['y', 3.55, 9, 17, -3.6, 3.6],
  ['x', -7.44, 1.2, 3.95, -4.2, 4.2, [1.2, 3.32, -.48, .48, 'hatch']], ['x', -7.30, 1.2, 3.95, -4.2, 4.2, [1.2, 3.32, -.48, .48, 'hatch']], ['x', -4.68, 4.1, 6.6, -4.2, 4.2, [4.1, 6.12, -1.26, 0, 'glass'], [4.1, 6.12, 3.16, 3.95]], ['x', -4.42, 4.1, 6.6, -4.2, 4.2, [4.1, 6.12, -1.26, 0, 'glass'], [4.1, 6.12, 3.16, 3.95]], ['x', 4.05, 4.1, 6.6, -3.05, 3.05], ['x', 7.30, 4.1, 6.6, -2.9, 2.9], ['x', 6.3, 1.2, 3.8, -4, 4],
  ['z', 3.0, -4.5, 4.2, 4.1, 6.6], ['z', -3.0, -4.5, 4.2, 4.1, 6.6], ['z', 3.18, -4.5, 6.9, 4.1, 6.6], ['z', -3.18, -4.5, 6.9, 4.1, 6.6], ['z', .56, -7.3, 6.5, 1.2, 3.8, [-2.38, -1.60, 1.2, 3.3, 'cabin']], ['z', -.56, -7.3, 6.5, 1.2, 3.8],
  ['z', 3.95, -10.9, -7.3, 1.2, 3.95], ['z', -3.95, -11.3, -7.3, 1.2, 3.95], ['z', 4.0, -15.2, -10.9, 1.2, 2.55], ['z', -4.0, -15.2, -10.9, 1.2, 2.55], ['x', -15.12, 1.2, 2.55, -2.8, 2.8], ['z', 4.0, -15, 9, 4.1, 5.42], ['z', -4.0, -15, 9, 4.1, 5.42], ['x', -14.95, 4.1, 5.42, -4.1, 4.1], ['z', 4.05, -15, 4, 6.7, 7.75], ['z', -4.05, -15, 4, 6.7, 7.75], ['x', 9.05, 4.1, 4.95, -4, 4, [4.1, 5, -.6, .6]]], AX = { x: 0, y: 1, z: 2 };
const O = [0, 0, 0], Q = [0, 0, 0];
function clear(doors) { // from O to Q nothing in between
  for (const p of PLANES) { const a = AX[p[0]], d0 = O[a] - p[1], d1 = Q[a] - p[1]; if (d0 * d1 > 0) continue; const t = d0 / (d0 - d1 || 1e-9), i = a ? 0 : 1, j = a === 2 ? 1 : 2, u = O[i] + (Q[i] - O[i]) * t, v = O[j] + (Q[j] - O[j]) * t; if (u < p[2] || u > p[3] || v < p[4] || v > p[5]) continue; let ok = false; for (let k = 6; k < p.length; k++) { const h = p[k]; if (u > h[0] && u < h[1] && v > h[2] && v < h[3] && (!h[4] || doors[h[4]] > .45)) ok = true; } if (!ok) return false; }
  return true;
}

export class Ship {
  constructor(w, at, { cabin = null, chairs = null } = {}) {
    const S = this, G = S.g = new THREE.Group(); S.w = w; w.ship = S; G.position.set(...at); G.visible = false; G.userData.cell = 400; w.scene.add(G); w.zone('ship_', { group: G }); S.place = {}; S.part = {}; S.now = {}; S.open = { cabin: 0, hatch: 0, glass: 0 }; S.lay = { cols: MAIN, floor: D1, st: 0, room: 'dive' };
    for (const n of ['rhull0', 'rhull1', 'rhull2', 'rtop0', 'rtop1', 'rtop2', 'rsun', 'rflight', 'rdeck', 'rgear', 'rdine', 'rsaloon', 'rcorr']) { const o = new THREE.Group(), m = w.get(n).clone(); o.name = n; o.userData.rig = true; m.traverse(k => { if (k.isMesh) { k.castShadow = /^r(hull[02]|top|sun)/.test(n); k.receiveShadow = true; } }); o.add(m); G.add(o); S.part[n] = o; }
    const glass = w.ragaGlass ||= new THREE.MeshStandardMaterial({ color: '#cfe6ea', transparent: true, opacity: .16, roughness: .08, depthWrite: false }), rig = (n, p, x, y, z, r = 0) => { const o = new THREE.Group(), m = w.get(n).clone(); m.traverse(k => { if (k.isMesh) k.receiveShadow = true; }); o.add(m); o.position.set(x, y, z); o.rotation.y = r; o.userData.rig = true; o.name = n; p.add(o); return o; };
    S.leaves = [rig('rdoor', G, -4.43, D2, -.96), rig('rdoor', G, -4.43, D2, -.32, PI)]; for (const l of S.leaves) w.get('rpane').traverse(k => { if (k.isMesh) { const m = new THREE.Mesh(k.geometry, glass); m.renderOrder = 3; m.userData.live = true; m.name = 'pane'; l.add(m); } });
    S.hatch = rig('rhatch', G, -7.40, D1, .5); S.bell = rig('rbell', G, 10.9, 5.04, -.70);
    S.room = new THREE.Group(); S.room.position.set(CAB.x, CAB.y, CAB.z); S.room.rotation.y = CAB.r; S.room.name = 'cabin'; G.add(S.room); S.part.cabin = S.room; S.hasCabin = !!cabin;
    if (!cabin) { const o = rig('rhatch', S.part.rcorr, -2.42, D1, .60, PI / 2); o.scale.set(1, 1.01, .84); o.userData.rig = false; const p = w.get('rplate2').clone(); p.position.set(-1.99, D1 + 1.42, .56); p.rotation.y = PI; S.part.rcorr.add(p); }
    S.chairs = new THREE.Group(); G.add(S.chairs); S.part.chairs = S.chairs; if (!chairs) { const m = w.get('rchairs').clone(); S.chairs.add(m); }
    // the way she stands is set whenever a place is shown
    const show = w.show; w.show = function (id) { const r = show.call(this, id), p = S.place[id]; if (p) { G.position.set(...p.p); G.rotation.y = p.r || 0; G.updateMatrixWorld(true); } return r; };
  }
  stand(id, p, r = 0) { this.place[id] = { p, r }; const z = this.w.zones[id]; if (z) z.with = [...(z.with || []), 'ship_']; }
  // what is drawn: names of parts
  see(names) { const T = this.part; for (const n in T) T[n].visible = names === 1 || names.includes(n); const N = this.now; N.glass = names === 1 || names.includes('rsaloon') || names.includes('rdine'); for (const l of this.leaves) l.visible = N.glass; this.hatch.visible = names === 1 || names.includes('rcorr') || names.includes('rdeck'); this.bell.visible = names === 1 || names.includes('rhull2'); }
  lamps(r) { return { cabin: [[-.60, 1.35, -1.75, 1.6], [.65, 1.90, 1.15, 2.6], [-1.0, 1.90, 1.0, 2.4], [.6, .20, .45, .7], [-.62, .20, -.8, .7], [-1.48, 1.62, -.65, 4.2]].map(([x, y, z, k]) => [...((q) => [q[0], y + D1, q[1]])(toShip(x, z)), k]), corr: [[-6.6, 3.3, 0, 3], [-4.2, 3.3, 0, 3], [-1.9, 3.3, 0, 3.4], [.4, 3.3, 0, 3], [3, 3.3, 0, 3], [-9.6, 3.5, .6, 6]],
    dive: [[-12.6, 3.5, 1.2, 9], [-9.6, 3.5, .6, 9], [-13.5, 6.1, 0, 10], [-9.5, 6.1, 1.2, 11], [-6.2, 6.1, -1.6, 11], [-16.8, 2.4, 0, 7]], dine: [[-12.6, 3.5, 1.2, 9], [-9.6, 3.5, .6, 9], [-13.5, 6.1, 0, 10], [-9.5, 6.1, 1.2, 11], [-6.2, 6.1, -1.6, 11], [-1, 6.1, 0, 12]], saloon: [[-3, 6.2, -1.6, 7], [-3, 6.2, 1.6, 7], [.4, 6.2, -1.6, 7], [.4, 6.2, 1.6, 7], [2.9, 5.2, 2.0, 4], [-6.2, 6.1, -.6, 9]], out: [[-4, 6.3, 3.6, 8], [2, 6.3, 3.6, 8], [7.9, 6.2, 0, 9], [11, 5.2, 0, 7], [2, 6.3, -3.6, 8], [15, 5.2, 0, 6]], sun: [[-13, 7.6, 1.2, 8], [-10, 7.6, 1.2, 8], [-5.6, 8.7, 2, 9], [-1, 8.7, 0, 10], [-5.6, 8.7, -2, 9], [-8, 8, -3, 7]] }[r]; }

  aboard(z, g) {
    const S = this, w = S.w, main = [...MAIN, ...(S.hasCabin ? ROOM : [DOOR0])], upper = [...UPPER], top = [...TOP], lay = S.lay; z.decks = { low: main, high: upper, sun: top }; z.floor ??= D1; z.cols = z.floor > 3 ? upper : main; z.rects = [[-18.45, 17, -4.05, 4.05]]; z.pit = .3; z.ship = S; g.userData.cell = 12; S.stand(z.id, [0, 0, z.off[1]]);
    z.at = {}; for (const n of ['dive', 'dine', 'saloon', 'food', 'sun', 'bow']) { const o = z.at[n] = new THREE.Group(); o.name = 'at_' + n; g.add(o); } z.at.food.userData.rig = true;
    // the floor under somebody, the walls round them, and the room they are in
    // everybody remembers the floor they are on (l.lv) and changes it only by a flight of stairs: a jump under the ceiling stays below it
    const baseOf = (lv, x) => lv === 2 ? SUN : lv ? upY(x) : mainY(x);
    z.layer = l => {
      const x = l.x, y = l.y, foot = x > SX0 && x < SX1 && l.z < SZ + .02, a = low0(x), b = low1(x);
      if (foot) { if (!l.fl || Math.abs(y - (l.fl === 2 ? b : a)) > 2.2) l.fl = l.lv === 0 ? 1 : l.lv === 2 ? 2 : l.lv === 1 && Math.abs(y - D2) < 1.7 && (x < SX0 + .6 || x > SX1 - .6) ? x < -9.5 ? 2 : 1 : y > a + 1.95 ? 2 : 1; const up = l.fl === 2; l.lv = up ? (y > 5.4 ? 2 : 1) : y > 2.7 ? 1 : 0; lay.st = l.fl; lay.floor = up ? b : a; lay.cols = FLIGHT; lay.room = up ? 'flight2' : 'flight1'; return lay; }
      if (l.fl) { l.lv = l.fl === 2 ? (y > 5.4 ? 2 : 1) : y > 2.7 ? 1 : 0; l.fl = 0; } if (l.lv === undefined || y < baseOf(l.lv, x) - .7 || y > baseOf(l.lv, x) + 2.6) l.lv = y > 6.2 ? 2 : y > (x > 9 ? 2.4 : 3.2) ? 1 : 0; // set down somewhere else by a scene
      lay.st = 0; const lv = l.lv; lay.floor = baseOf(lv, x); if (lv === 2) { lay.cols = top; lay.room = 'sun'; } else if (lv) { lay.cols = upper; lay.room = x < -4.58 ? 'dine' : x > 7.1 ? 'bow' : Math.abs(l.z) < 3.1 ? 'saloon' : 'side'; } else { lay.cols = main; lay.room = x < -7.4 ? 'dive' : l.z > .63 ? 'cabin' : 'corr'; } return lay;
    };
    z.top = (x, zz) => { const r = lay.room; if (r === 'cabin') return D1 + 2.26; if (r === 'corr') return x < -7.4 ? 3.64 : 3.58; if (r === 'dive') return x < -15.25 ? 9 : 3.64; if (r === 'flight1') return Math.min(6.28, Math.max(3.4, low1(x) - .5)); if (r === 'flight2' || r === 'sun') return x > -6.7 && x < 3.2 ? z.lens.x < -6.2 ? 7.8 : 8.3 : 99; if (r === 'bow') return x < 8.7 ? 6.28 : 99; return r === 'side' ? 6.05 : 6.28; };
    z.camOk = (x, y, zz, gap = .16) => {
      const L = z.lens, r = lay.room; if (r === 'cabin') { const [a, b] = toCab(x, zz), h = y - D1; return a > -3.7 && a < 3.4 && b > -3.7 && b < 4.2 && h < 2.28 && h > .2 && !(b < -1.0 && h < .75 && a > -.4); }
      O[0] = L.x; O[1] = Math.max(L.y + .7, Math.min(L.y + 1.45, z.top(L.x, L.z))); O[2] = L.z; const d = Math.hypot(x - O[0], y - O[1], zz - O[2]) || 1, k = 1 + gap / d; Q[0] = O[0] + (x - O[0]) * k; Q[1] = O[1] + (y - O[1]) * k; Q[2] = O[2] + (zz - O[2]) * k;
      if (x > SX0 && x < SX1 && zz < SZ + .1 && zz > -4) { const a = low0(x), b = low1(x); if (!(y > b + .35 || (y > a + .4 && y < b - .38))) return false; if (y > b + .35 && lay.st !== 2 && r !== 'sun') return false; } // between the two flights, or above both
      if (r === 'dine' && (Math.abs(zz) > 3.86 || x < -14.8)) return false; // not out over the water
      if (r === 'flight1' && L.x > -10.7 && x < -12) return false; // on the stairs: from the stairs, not from below the ceiling
      if (x > -8.05 && x < -7.4 && zz < -.55 && y < 3.5 && y > 1) return false; return y > .9 && clear(S.open);
    };
    z.keepCam = (p, f, off) => { for (let i = 0; i < 12 && !z.camOk(p.x - off.x, p.y, p.z - off.z, .05); i++) { p.lerp(f, .25); p.y = Math.min(p.y, z.top(p.x - off.x, p.z - off.z)); } }; // pressed against a wall: never through it, rather into the fur
    z.lens = { x: 0, y: 0, z: 0 }; const lay0 = z.layer; z.layer = l => { z.lens = l; lay0(l); const r = lay.room; lay.head = r === 'bow' || r === 'sun' || r === 'flight2' || r === 'dive' && l.x < -15.3 ? 9 : .95; return lay; }; // head: how high a jump may go under the roof
    // ---- the second bear walks where the first one has walked, whenever a wall, a door or a floor lies between them ----
    const N = 160, TR = new Float32Array(3 * N), way = [0, 0, 0]; let tn = 0, tf = 0, lead = null, jam = 0, slow = 0; way[2] = -1; const was = { x: 0, z: 0 };
    z.lead = () => way[2] < 0 ? null : way; z.fresh_ = () => { tn = tf = 0; lead = null; };
    const at = k => (k % N) * 3, room = l => { lay0(l); return lay.room; };
    z.trail = (a, f, dt = .016) => {
      const A = a.l, F = f.l; if (lead !== a) { lead = a; tn = tf = 0; } if (tn && Math.hypot(A.x - TR[at(tn - 1)], A.z - TR[at(tn - 1) + 2]) > 3) tn = tf = 0; // moved by a scene
      if (!tn || Math.hypot(A.x - TR[at(tn - 1)], A.z - TR[at(tn - 1) + 2]) > .22) { const j = at(tn); TR[j] = A.x; TR[j + 1] = A.y; TR[j + 2] = A.z; tn++; if (tn - tf > N - 2) tf = tn - N + 2; }
      const d = Math.hypot(A.x - F.x, A.z - F.z), dy = Math.abs(A.y - F.y); way[2] = -1; O[0] = F.x; O[1] = F.y + 1; O[2] = F.z; Q[0] = A.x; Q[1] = A.y + 1; Q[2] = A.z; const ra = room(A), ca = lay.cols, rf = room(F), open = dy < .5 && (ra === rf || clear(S.open)) && !block(ca, F, A);
      { const mv = Math.hypot(F.x - was.x, F.z - was.z); slow = open && d > 2.3 && mv < .5 * dt ? slow + dt : Math.max(0, slow - dt * (d > 2.3 ? .4 : 4)); } if (open && slow < .35 && ra !== 'flight1' && ra !== 'flight2') { was.x = F.x; was.z = F.z; let m = 1e9; for (let k = Math.max(0, tn - 40); k < tn; k++) { const j = at(k), e = Math.hypot(TR[j] - F.x, TR[j + 2] - F.z) ; if (e <= m + .05 && Math.abs(TR[j + 1] - F.y) < .6) { m = Math.min(m, e); tf = k; } } jam = 0; return; } // in sight of each other: the usual way of walking together
      if (d < 1.15 && dy < .9) { way[0] = way[1] = way[2] = 0; jam = 0; return; }
      while (tf < tn - 1) { const j = at(tf); if (Math.hypot(TR[j] - F.x, TR[j + 2] - F.z) < .34) tf++; else break; } const j = at(tf), dx = TR[j] - F.x, dz = TR[j + 2] - F.z, l = Math.hypot(dx, dz) || 1, left = (tn - tf) * .22 + l;
      jam = Math.hypot(F.x - was.x, F.z - was.z) < .4 * dt ? jam + dt : 0; was.x = F.x; was.z = F.z;
      let k = tn - 1; for (let s = 0; k > 0 && s < 2.7; k--) { const a1 = at(k), b1 = at(k - 1); s += Math.hypot(TR[a1] - TR[b1], TR[a1 + 1] - TR[b1 + 1], TR[a1 + 2] - TR[b1 + 2]); } if (tf < k || l > 2.2 || Math.abs(TR[j + 1] - F.y) > .9 || jam > .4) { // never more than three and a half metres of the way behind: the rest is made up in one stride
        const q = at(jam > .4 && tf >= k ? Math.min(tn - 1, tf + 3) : Math.max(tf, k, 0)), g = Math.hypot(TR[q] - F.x, TR[q + 2] - F.z), m = g < 1 ? 1 : jam > .4 || g > 3 ? 1 : .6; F.set(mixn(F.x, TR[q], m), TR[q + 1], mixn(F.z, TR[q + 2], m)); if (m === 1) tf = Math.max(tf, k, 0) + (jam > .4 ? 3 : 0); tf = Math.min(tf, tn - 1); jam = 0; if (g > .02) f.yaw = Math.atan2(dx, dz); }
      way[0] = dx / l; way[1] = dz / l; way[2] = clamp((left - .9) * 3.4, 1.6, 9.8);
    };
    // ---- every frame ----
    const mood = { k: 0 }; let shown = '', dip = 1.7; z.dip = 1.7;
    z.inside = r => r === 'cabin' || r === 'corr' || r === 'saloon';
    z.live = (dt, api) => {
      const a = api.act, f = api.fol, film = api.filming, T = api.T(), op = S.open, near = (x, y, q, r) => [a, f].some(b => Math.abs(b.l.y - y) < 1.4 && Math.hypot(b.l.x - x, b.l.z - q) < r), ease = (k, on, s = 3.2) => { op[k] += clamp((on ? 1 : 0) - op[k], -dt * s, dt * s); };
      ease('cabin', S.hasCabin && near(-1.99, D1, .62, 1.35)); ease('hatch', near(-7.4, D1, 0, 1.75)); ease('glass', near(-4.55, D2, -.64, 1.7)); const e = k => { const q = op[k]; return q * q * (3 - 2 * q); };
      if (z.pod && z.dolphins?.m) { const M = z.dolphins.m.instanceMatrix.array; let x = 0, q = 0; for (let i = 0; i < 4; i++) { x += M[i * 16 + 12] / 4; q += M[i * 16 + 14] / 4; } z.pod.set(x + z.off[0], .8, q + z.off[1]); } // the lens goes with them
      if (S.leaf) S.leaf.rotation.y = 1.40 * e('cabin'); S.hatch.rotation.y = 1.5 * e('hatch'); S.leaves[0].position.z = -.96 - .66 * e('glass'); S.leaves[1].position.z = -.32 + .66 * e('glass'); S.drapes?.(dt); S.ring = Math.max(0, (S.ring || 0) - dt * .45); S.bell.rotation.z = Math.sin(T * 9) * .5 * S.ring * S.ring;
      if (!film) z.trail(a, f, dt); z.layer(a.l); const r = lay.room, inn = z.inside(r); mood.k += ((inn ? 1 : 0) - mood.k) * Math.min(1, dt * 3.4); z.indoor = inn ? 1 : 0; const want = r === 'sun' || r === 'bow' || r === 'flight2' || (r === 'dive' && a.l.x < -15.3) ? api.camera.position.x - z.off[0] > -6.7 && r === 'sun' ? .9 : .25 : r === 'corr' || r === 'saloon' || r === 'flight1' ? 1.15 : 1.7; z.cover = want > 1; dip += (want - dip) * Math.min(1, dt * 2.5); z.dip = dip;
      const cam = api.camera.position, cx = cam.x - z.off[0], cz = cam.z - z.off[1], cy = cam.y; let V = 1, x = a.l.x, zz = a.l.z;
      if (!film) V = r === 'cabin' ? ['cabin', ...(op.cabin > .02 && cz > .5 ? ['rcorr'] : [])] : r === 'corr' ? ['rcorr', ...(op.cabin > .01 ? ['cabin'] : []), ...(op.hatch > .01 ? ['rdeck', 'rgear', 'rhull0', 'rtop0', 'rflight'] : [])] : r === 'dive' ? ['rdeck', 'rgear', 'rhull0', 'rtop0', 'rflight', ...(op.hatch > .01 ? ['rcorr'] : []), ...(x < -14.6 || cx < -15 ? ['rdine', 'rhull1', 'rtop1'] : [])] : r === 'flight1' ? ['rdeck', 'rtop0', 'rflight', ...(x > -10.8 ? ['rdine'] : []), ...(x < -10.4 ? ['rgear', 'rhull0', 'rtop1'] : [])]
        : r === 'dine' ? ['rdine', 'rflight', 'rdeck', 'rtop0', 'rsaloon', ...(cx < -14.8 || Math.abs(cz) > 3.9 ? ['rhull0', 'rtop1'] : []), ...(zz > 2.9 && x > -7 ? ['rtop1', 'rhull1', 'rtop2'] : [])] : r === 'saloon' ? ['rsaloon', 'rdine', 'rtop0', 'rflight', 'rhull0'] : r === 'side' ? ['rtop0', 'rtop1', 'rtop2', 'rhull1', 'rhull2', ...(x < 0 ? ['rdine', 'rflight', 'rhull0'] : [])] : r === 'bow' ? ['rtop1', 'rtop2', 'rhull1', 'rhull2', 'rsun'] : ['rsun', 'chairs', 'rflight', 'rtop0', 'rtop1', 'rtop2', 'rhull0', 'rhull2', ...(x > -13 && x < -5 && zz < 0 || r === 'flight2' ? ['rdine'] : [])];
      const key = V === 1 ? '*' : V.join(); if (key !== shown || z.again) { shown = key; z.again = false; S.see(V); const H = n => V === 1 || V.includes(n); z.at.dive.visible = H('rgear'); z.at.dine.visible = H('rdine'); z.at.saloon.visible = H('rsaloon'); z.at.food.visible = V === 1 || r === 'dine' || r === 'flight1' && x > -9; if (r === 'dive') z.at.dine.visible = false; z.at.sun.visible = H('chairs'); z.at.bow.visible = H('rhull2'); w.stir = .5; }
      if (r === 'saloon') { const o = x < -1.2 || op.glass > .02;  if (z.at.food.visible !== o) z.at.food.visible = o; }
      if (r !== z.lampsOf) { z.lampsOf = r; const n = { flight1: 'dine', flight2: 'sun', side: 'out', bow: 'out' }[r] || r; w.light(z.lights = S.lamps(n)); }
      if (S.walls) { const [a1, b1] = toCab(cx, cz); if (!film && (r === 'cabin' || cz > .66 && r === 'corr')) S.walls(a1, cy - D1, b1); else S.walls(0, 1, 0, false); }
    };
    z.tone = world => { // under a roof the sun comes back from the teak; inside there are only lamps and what falls through the windows
      const k = mood.k, H = world.hemi, r = z.lampsOf, open = r === 'sun' || r === 'bow' ? 0 : 1; H.intensity *= 1 + .22 * open * (1 - k); H.groundColor.lerp(BOUNCE, .55 * open); if (k > .01) { world.sun.intensity *= 1 - k * (r === 'cabin' ? .15 : .96); H.color.lerp(WARM, .6 * k); H.groundColor.lerp(FLOOR, .5 * k); H.intensity *= 1 + .30 * k; }
    };
    z.join = {}; if (S.hasCabin) z.join.cabin6 = { yaw: PI / 2, p: l => { const [x, q] = toShip(l.x, l.z); l.set(x, l.y + D1, q); } };
    // the marker shows the way round walls: the next door or stair on the way to a place
    z.via = p => {
      const l = z.lens = z.ship_act || { x: 0, y: D1, z: 0 }, from = room(l), y = p[1] || D1, to = p[0] < -7.4 || y > 3 ? 'dive' : 'x'; if (from === 'cabin') return [-1.99, D1, .1]; if (from === 'corr' && !(p[0] > -7.4 && y < 3)) return [-8.2, D1, 0];
      if (y > 6 && from !== 'sun') { if (from === 'flight2') return [-7.0, SUN, -3.3]; if (from === 'dine') return l.x < -11.5 && l.z < -2.4 ? [-7.3, SUN, -3.33] : [-12.0, D2, -3.2]; } if (y > 3 && y < 6 && l.y < 3.9) return from === 'dive' && Math.hypot(l.x + 12, l.z + 3.3) > 1 ? [-12.0, D1, -3.3] : [-7.0, D2, -3.3];
      if (y > 3 && y < 6 && (from === 'sun' || from === 'flight2')) return from === 'sun' && Math.hypot(l.x + 7, l.z + 3.3) > 1 ? [-7.0, SUN, -3.3] : [-12.0, D2, -3.3]; if (y < 3 && l.y > 3.5 && to === 'dive') return from === 'dine' ? [-7.0, D2, -3.3] : from === 'flight1' ? [-12.0, D1, -3.3] : from === 'saloon' ? [-5.4, D2, -.6] : from === 'sun' ? [-7, SUN, -3.3] : from === 'flight2' ? [-12, D2, -3.3] : [-5.4, D2, 3.5]; return p;
    };
    things(S, z); z.play = (dt, api) => { z.ship_act = api.act.l; if (z.rest?.(dt, api)) return true; z.live(dt, api); return false; }; return z;
  }
  // those who live on board: somebody reads in the saloon, somebody writes the log of the dives
  folk(w, z) {
    const g = z.at.saloon, up = z.decks.high, sit = (x, q, r, job, seed, o) => { const p = w.person(g, x, q, r, { job, seed, hands: ['relax', 'relax'], props: [], ...o }, D2 - .27); p.still = p.flat = p.chair = true; return p; }; sit(-1.1, -2.42, 0, 'traveller', 71, { act: 'phone', hands: undefined, props: undefined, shirt: '#e8d9b0' }); sit(3.05, .9, -PI / 2, 'summer', 72, { act: 'sit' });
    const d = w.person(g, -3.2, 2.12, 0, { job: 'photographer', seed: 73, act: 'desk', props: [], hands: ['relax', 'relax'] }, D2); d.still = true; man(up, -3.2, 2.12);
  }
}
const BOUNCE = C('#c99a62'), WARM = C('#ece4d8'), FLOOR = C('#a08468');
// does something taller than a step lie on the straight line between two bears on one floor?
function block(L, a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .25); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; for (const q of L) if (q[4] > a.y + .3 && x > q[0] - .12 && x < q[1] + .12 && z > q[2] - .12 && z < q[3] + .12) return true; } return false; }

// ---- small things to do on board. No list, no duty ----
function things(S, z) {
  const T = z.things = [], w = S.w, say = {}, V = new THREE.Vector3(); let rest = null;
  const add = (p, r, label, run, o = {}) => T.push({ p, r, label, run, ...o }), line = (api, k, L) => api.toast(L[(say[k] = (say[k] ?? -1) + 1) % L.length], 3000);
  // sitting or lying: both together until somebody steers
  const settle = (api, kind, A, B, look, out) => { rest = { kind, A, B, look, out, k: 0, still: true }; api.big.vel.set(0, 0, 0); api.cub.vel.set(0, 0, 0); if (kind === 'lie') for (const b of [api.big, api.cub]) b.lie(true); api.yaw = A[3] + (kind === 'lie' ? -2.35 : .5); api.pitch = kind === 'lie' ? .5 : .12; api.play('step', 1); }; // the lens comes round to look into their faces
  const pose = (b, q, k, t) => { b.l.set(q[0], q[1], q[2]); b.vel.set(0, 0, 0); b.ground = true; b.idle = 0; b.yaw = b.root.rotation.y = q[3]; };
  z.resting = () => rest; z.getUp = api => { if (!rest) return; const r = rest; rest = null; for (const b of [api.big, api.cub]) { if (b.lying) b.lie(false); b.p.legL.rotation.set(0, 0, 0); b.p.legR.rotation.set(0, 0, 0); b.rig.position.set(0, 0, 0); b.rig.rotation.set(0, 0, 0); } api.big.l.set(...r.out[0]); api.cub.l.set(...r.out[1]); z.fresh_(); };
  z.rest = (dt, api) => {
    if (!rest || api.mode !== 'play') { if (rest && api.step !== rest.step && rest.step) z.getUp(api); return false; } rest.step ??= api.step; if (rest.step !== api.step) { z.getUp(api); return false; }
    rest.k += dt; const go = Math.hypot(api.inp.x, api.inp.z) > .25 || api.inp.jump; if (go && rest.k > .5) { api.inp.jump = false; z.getUp(api); return false; } const ix = api.inp.x, iz = api.inp.z; api.inp.x = api.inp.z = 0; api.inp.jump = false; const t = api.T();
    z.live(dt, api); z.lead_ = z.lead; z.lead = () => HOLD; pose(api.big, rest.A); pose(api.cub, rest.B); api.walk(dt, true); z.lead = z.lead_; api.inp.x = ix; api.inp.z = iz;
    for (const [b, q, i] of [[api.big, rest.A, 0], [api.cub, rest.B, 1]]) { pose(b, q); b.root.position.copy(b.l).add(api.off); if (rest.kind === 'sit') { const e = q[4] || .1; b.rig.rotation.x = -e; b.p.legL.rotation.set(-1.42 + e * .4 + .04 * Math.sin(t * .8 + i), .16, .04); b.p.legR.rotation.set(-1.42 + e * .4 - .04 * Math.sin(t * .8 + i), -.16, -.04); b.p.armL.rotation.set(-.5, 0, .35); b.p.armR.rotation.set(-.55, 0, -.32); b.p.head.rotation.set(.04 + .03 * Math.sin(t * .5 + i * 2), .22 * Math.sin(t * .33 + i * 2), .05 * Math.sin(t * .6 + i)); } }
    api.marker(); api.prompt(rest.k > .5 ? 'Get up' : null); return true;
  };
  const F = D2, both = (x, q, y, r, d, e) => { const c = Math.cos(r), s = Math.sin(r); return [[x + c * d, y[0], q - s * d, r, e], [x - c * d, y[1], q + s * d, r, e]]; };
  const sofa = (x, q, r, out) => add([x + Math.sin(r) * .75, F, q + Math.cos(r) * .75], 1.25, 'Sit on the sofa', api => { const [a, b] = both(x, q, [F + .06, F + .32], r, .42, .16); settle(api, 'sit', a, b, null, out); line(api, 'sofa', ['Middle Bear: "It swallowed my bottom."', 'Big Bear: "I live here now."']); });
  sofa(.4, 2.45, PI, [[.0, F, 1.72], [-.75, F, 1.6]]); sofa(1.2, -2.45, 0, [[1.55, F, -1.75], [2.1, F, -1.7]]);
  add([-5.75, F, -2.0], 1.5, 'Pour tea or juice', api => { api.yaw = -PI / 2 - .5; api.pitch = .22; api.big.eat = api.cub.eat = 1.9; api.play('eat'); line(api, 'tea', ['Middle Bear: "Orange juice. Cold paws, happy bear."', 'Big Bear: "Tea. No sugar. Two sugars."', 'Middle Bear: "Green one now. For science."']); });
  add([10.35, 3.62, -.75], 1.2, 'Ring the bell', api => { S.ring = 1; api.play('stamp'); setTimeout(() => api.play('stamp'), 420); api.act.wave = .9; line(api, 'bell', ['Middle Bear: "Ding! Lunch!"', 'Big Bear: "That is not what the bell is for."']); });
  add([13.6, 3.84, 0], 1.5, 'Look for dolphins', api => { z.dolphins?.call?.(api.T()); z.pod = V.set(25 + z.off[0], .8, -20 + z.off[1]).clone(); api.moment({ at: z.pod, t: 4.4, lens: 30, push: 1, turn: .95 }); api.play('wave'); line(api, 'dolphin', ['Middle Bear: "There! And there! And THERE!"', 'Big Bear: "They race the ship. They win."']); });
  const chair = api => { const [ox, , oz] = CH, y = SUN; settle(api, 'sit', [ox + .42, y + .16, oz + .02, PI, .5], [ox - .40, y + .44, oz + .10, PI, .5], null, [[ox + .5, y, oz - 1.25], [ox - .4, y, oz - 1.2]]); line(api, 'chair', ['Big Bear: "Wake me for lunch."', 'Middle Bear: "The clouds look like fish."']); };
  add([CH[0], SUN, CH[2] - 1.0], 1.35, 'Sit in the deck chairs', chair); add([CH[0], SUN, CH[2] + .9], 1.1, 'Sit in the deck chairs', chair);
  if (S.hasCabin) { const c = (x, y, q) => { const p = toShip(x, q); return [p[0], D1 + y, p[1]]; };
    add(c(-.75, 0, -.6), 1.15, 'Lie on the bed', api => { const a = c(.97, .572 - .17, -.17), b = c(.06, .60, -.92); settle(api, 'lie', [...a, PI / 2], [...b, PI / 2], null, [c(-.70, 0, .45), c(-.75, 0, 1.1)]); line(api, 'bed', ['Middle Bear: "Five minutes. Bear minutes."', 'Big Bear: "Zzz."']); });
    add(c(-1.35, 0, -.65), .75, 'Curtain', api => { S.curtain = !S.curtain; api.play('step', .8); api.act.wave = .5; line(api, 'curtain', ['Big Bear: "Cosy."', 'Middle Bear: "Hello, sea!"']); }, { say: () => S.curtain ? 'Open the curtain' : 'Close the curtain' }); }
  // the nearest one, for the button of the game
  z.thing = l => { if (rest) return null; let best = null, d = 9; for (const q of T) { if (Math.abs(q.p[1] - l.y) > 1.1) continue; const e = Math.hypot(q.p[0] - l.x, q.p[2] - l.z); if (e < q.r && e < d) { d = e; best = q; } } return best; };
}
const HOLD = [0, 0, 0];
