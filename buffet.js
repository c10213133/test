import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KINDS } from './paint.js';
// The meal on board: everything that stands on the counters of the upper deck. Models: build_buffet.py -> buffet.json (kitBuffet puts them into the kit).
//   buffet(w, g, z, at)   at = { bar, salad, drinks, table }, each [x, y, z, yaw]: middle of the counter top, front towards the guests (+z at yaw 0).
//                         table may also be a list of tables; the first one is where the bears sit down.
// Lengths used: bar 5.0 x .7, salad 2.0 x .7, drinks 1.6 x .6, table 1.8 x .8. A counter that is left out stays empty. Nothing here casts a shadow or blocks the way.
Object.assign(KINDS, { bffood: ['skin', { scale: 2.4, bump: .006 }], bfwet: ['skin', { scale: 2, bump: .004 }], bfdark: ['stone', { scale: 4, bump: .006 }], bfwood: ['wood', { scale: 2, bump: .01 }] });
const PI = Math.PI, HOT = ['spaghetti', 'fusilli', 'bolognese', 'rice', 'curry', 'greens', 'chicken', 'prawns', 'fish'];
// under the roof the light is blue and thin: food and dishes are a little brighter and warmer than their paint
const WARM = { bffood: [1.85, 1.50, 1.12], bfwet: [1.75, 1.42, 1.08], bfsteel: [1.50, 1.20, .88], bfdish: [1.55, 1.38, 1.18], bfwood: [1.6, 1.35, 1.1], bfdark: [1.6, 1.25, .9] };
export const kitBuffet = (w, extra) => { extra.traverse(o => { if (!o.isMesh) return; const c = WARM[o.material.name]; if (c) o.material.color.setRGB(...c); if (o.material.name === 'bfsteel') { o.material.metalness = .5; o.material.roughness = .24; } if (o.material.name === 'bfdark') o.material.roughness = .6; }); w.addKit(extra, {}); };
export function buffet(w, g, z, at) {
  if (!w.kit.getObjectByName('bf_chafer')) return null; // a day that did not load buffet.json has empty counters
  const all = new THREE.Group(); all.name = 'buffet'; g.add(all); const glass = [], fog = [], M = new THREE.Matrix4(), Q = new THREE.Matrix4(); let gm = null;
  const corner = ([x, y, zz, yaw]) => { const o = new THREE.Group(); o.position.set(x, y, zz); o.rotation.y = yaw || 0; all.add(o); o.updateMatrix(); return o; };
  const put = (o, n, x, y, zz, r = 0, s = 1) => { const m = w.get(n).clone(); m.position.set(x, y, zz); m.rotation.set(0, r, 0); m.scale.setScalar(s); if (/glass$/.test(n)) { m.updateMatrix(); M.multiplyMatrices(o.matrix, m.matrix); m.traverse(k => { if (k.isMesh) { gm = k.material; glass.push(k.geometry.clone().applyMatrix4(Q.multiplyMatrices(M, k === m ? Q.identity() : k.matrix))); } }); return; } m.traverse(k => { if (k.isMesh) { k.castShadow = false; k.receiveShadow = true; k.layers.set(1); } }); o.add(m); };
  if (at.bar) { const o = corner(at.bar), v = new THREE.Vector3(); put(o, 'bf_plates', -2.31, 0, .06); put(o, 'bf_cutlery', -2.31, 0, -.20, .2); sushi(put, o, 2.05, 0, .02);
    HOT.forEach((n, i) => { const x = -1.92 + i * .425; put(o, 'bf_chafer', x, 0, 0); put(o, 'bf_lid', x, 0, 0); put(o, 'bf_lidglass', x, 0, 0); put(o, 'bf_' + n, x, .160, 0, n === 'fish' ? 0 : i % 2 ? PI : 0); v.set(x, .17, -.02).applyMatrix4(o.matrix); if (i % 2 === 0 || n === 'greens') fog.push([v.x, v.y, v.z, .5]); }); }
  if (at.salad) { const o = corner(at.salad); put(o, 'bf_salad', -.30, 0, -.13); put(o, 'bf_bowls', -.36, 0, .205); put(o, 'bf_fruit', .68, 0, .02); }
  if (at.drinks) { const o = corner(at.drinks); put(o, 'bf_drinks', 0, 0, -.02); put(o, 'bf_drinkglass', 0, 0, -.02); }
  const T = at.table ? Array.isArray(at.table[0]) ? at.table : [at.table] : []; T.forEach((t, i) => put(corner(t), 'bf_basket', i ? 0 : .03, 0, i ? 0 : .22, .12 + i));
  if (glass.length) { gm.depthWrite = false; gm.opacity = .1; gm.side = THREE.DoubleSide; const m = new THREE.Mesh(mergeGeometries(glass), gm); m.name = 'glass'; m.renderOrder = 3; m.layers.set(1); all.add(m); }
  if (fog.length) all.add(steam(fog));
  z.meal = at; return all;
}
// three slates of gunkan: what lies where in each of the six rows, from the back
const GK = { p: 'prawn', s: 'salmon', e: 'egg', r: 'roe', w: 'weed' }, ROWS = [['eserses', .185, -.02, 1], ['srsesre', .185, -.02, -1], ['ppppppp', -.015, .03, 1], ['ppppppp', -.015, .03, -1], ['rwewrer', -.205, -.03, 1], ['wrwwesw', -.205, -.03, -1]];
function sushi(put, o, x0, y, z0) { put(o, 'bf_slates', x0, y, z0); ROWS.forEach(([L, d, t, s], r) => [...L].forEach((k, c) => { const x = (c - 3) * .092 + s * .011; put(o, 'gk_' + GK[k], x0 + x, y + .016, z0 - (d + s * .037 + x * Math.sin(t)), t + Math.sin(c * 7 + r * 3) * .16); })); }
// the two at the first table with their plates: they sit side by side on the far bench and eat. Built in the dark, taken away by end().
// const m = lunch(w, z, big, cub, off); m.tick(k, dt, t, camera) k: seconds, length m.t; m.end()
export function lunch(w, z, big, cub, off) {
  const t0 = z.meal?.table && (Array.isArray(z.meal.table[0]) ? z.meal.table[0] : z.meal.table); if (!t0 || !w.kit.getObjectByName('bp_plate')) return null;
  const [x, y, zz, yaw = 0] = t0, F = z.floor || 0, c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, zz - a * s + b * c], G = new THREE.Group(); G.position.set(x, y, zz); G.rotation.y = yaw; G.userData.live = true; z.group.add(G); const eaten = [];
  const dish = (px, L) => { const p = w.get('bp_plate').clone(); p.position.set(px, .002, -.20); G.add(p); L.forEach(([n, a, b, h, r, q]) => { const o = w.get('bp_' + n).clone(); o.position.set(px + a, h, -.20 + b); o.rotation.set(0, r, 0); o.scale.setScalar(q); G.add(o); const m = o.clone(); m.visible = false; G.add(m); eaten.push([o, q, px < 0 ? 0 : 1, m, 9]); }); };
  dish(-.34, [['spaghetti', -.045, -.030, .010, 0, .95], ['chicken', .055, .010, .012, .6, .9], ['greens', -.020, .060, .012, 2, .72]]); dish(.36, [['rice', -.030, -.025, .010, 1, .95], ['prawns', .035, .030, .014, 2.4, .72], ['sushi', .045, -.055, .012, .2, .62]]);
  G.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); const seats = [[big, -.36, -.84, F + .10], [cub, .36, -.80, F + .40]], hold = [big, cub].map(b => b.root.visible), V = new THREE.Vector3(), W = new THREE.Vector3(); let bite = 0, who = 0;
  return { t: 7.5, tick(k, dt, t, cam, port) {
    for (const [b, a, d, h] of seats) { const [px, pz] = at(a, d); b.l.set(px, h, pz); b.vel.set(0, 0, 0); b.ground = true; b.idle = 0; b.root.visible = true; b.yaw = b.root.rotation.y = yaw + (b === big ? .12 : -.14); b.root.position.copy(b.l).add(off); b.animate(dt, t); for (const [l, q] of [[b.p.legL, .2], [b.p.legR, -.2]]) { l.rotation.x = -1.42; l.rotation.y = q; } }
    if (k > bite) { bite += .62; const b = who++ % 2 ? cub : big; if (k < 6.2) { b.eat = .95; const L = eaten.filter(e => e[2] === (b === cub ? 1 : 0) && e[1] > .12); if (L.length) { const e = L[L.length - 1]; e[1] -= .48; e[4] = 0; } } else if (k < 6.9) b.wave = 1; }
    for (const [o, q] of eaten) { const e = Math.max(0, q), n = o.scale.x + (e - o.scale.x) * Math.min(1, dt * 12); o.scale.setScalar(Math.max(.001, n)); o.visible = n > .15; }
    for (const e of eaten) { const [o, , b, m] = e; e[4] += dt * 2.1; const f = e[4]; if (m.visible = f < 1) { const v = f * f * (3 - 2 * f); m.position.set(o.position.x + (seats[b][1] - o.position.x) * v, .05 + (b ? .33 : .66) * v + Math.sin(f * Math.PI) * .07, o.position.z - (b ? .22 : .20) * v); m.scale.setScalar(.42 * (1 - .5 * v)); m.rotation.y += dt * 2; } } // a bite on its way
    const u = Math.min(1, k / 7.5), e = u * u * (3 - 2 * u), far = port ? 2.75 : 2.25, [cx, cz] = at((port ? .26 : .75) - e * .35, far - e * .35), [lx, lz] = at(port ? -.05 : -.02, -.62); V.set(cx, y + 1.02 - e * .12, cz).add(off); W.set(lx, y + (port ? .20 : .26), lz).add(off); cam.rotation.order = 'XYZ'; cam.position.copy(V); cam.up.set(0, 1, 0); cam.lookAt(W); const f = port ? 46 : 38; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
  }, end() { G.removeFromParent(); big.root.visible = hold[0]; cub.root.visible = hold[1]; big.eat = cub.eat = big.wave = cub.wave = 0; } };
}
// light steam: six soft puffs over each hot dish, one draw call
function steam(L) {
  const N = 6, p = new Float32Array(L.length * N * 3), a = new Float32Array(L.length * N * 2); L.forEach(([x, y, z, s], i) => { for (let k = 0; k < N; k++) { p.set([x + Math.sin(k * 2.4) * .09, y, z + Math.cos(k * 2.4) * .1], (i * N + k) * 3); a.set([(k / N + i * .37) % 1, s], (i * N + k) * 2); } });
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('aS', new THREE.BufferAttribute(a, 2)); q.computeBoundingSphere(); q.boundingSphere.radius += 1;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 500 } },
    vertexShader: 'attribute vec2 aS;uniform float t,h;varying float k;void main(){float f=fract(aS.x+t*.19);vec3 q=position;q.y+=f*1.1*aS.y;q.x+=sin(f*5.+aS.x*20.)*.10*f*aS.y+f*f*.10;q.z+=cos(f*4.+aS.x*31.)*.10*f*aS.y;vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(h*.16,h*(.09+.34*f)*aS.y/max(.5,-v.z));k=smoothstep(0.,.18,f)*(1.-f)*smoothstep(.5,1.4,-v.z)*(1.-smoothstep(7.,11.,-v.z));}',
    fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=1.-r*r;gl_FragColor=vec4(.95,.94,.92,a*a*k*.17);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(q, m); o.renderOrder = 5; o.layers.set(1); o.userData.live = true; o.name = 'steam'; o.onBeforeRender = r => { m.uniforms.t.value = performance.now() / 1000 % 1000; m.uniforms.h.value = r.domElement.height; }; return o;
}
