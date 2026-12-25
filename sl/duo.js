import * as THREE from 'three';
// The two bears together, and water in their fur.
// Water: bear.wet (0..1) flattens and darkens the coat (a uniform in actors.js); wet bears drip, and shake themselves as soon as they stand still.
// Together: when nobody touches the controls they lift, share, lean or dance. The player's bear never leaves its place, any input ends it at once.
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, ramp = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));
const set = (o, x, y, z, w) => { const r = o.rotation; r.x += (x - r.x) * w; r.y += (y - r.y) * w; r.z += (z - r.z) * w; };
const LONG = { lift: 7.5, snack: 7, lean: 60, dance: 60 };

export function installDuo({ scene, big, cub, free, play }) {
  // ---- drops: one draw call, their flight is worked out in the shader ----
  const N = 240, g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(N * 3), 3), vel = new THREE.BufferAttribute(new Float32Array(N * 3), 3), info = new THREE.BufferAttribute(new Float32Array(N * 3).fill(-99), 3), U = { t: { value: 0 }, h: { value: 600 } };
  for (const [k, a] of [['position', at], ['vel', vel], ['info', info]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  const drops = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'attribute vec3 vel,info;uniform float t,h;varying float a;void main(){float k=t-info.x;a=k<0.||k>info.y?0.:1.-.5*k/info.y;vec4 q=viewMatrix*vec4(position+vel*k-vec3(0.,4.9*k*k,0.),1.);gl_Position=a>0.?projectionMatrix*q:vec4(2.,2.,2.,1.);gl_PointSize=max(1.5,h*projectionMatrix[1][1]*.5*info.z/max(.3,-q.z));}',
    fragmentShader: 'varying float a;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;float s=smoothstep(.22,.0,length(p-vec2(-.12,-.14)));gl_FragColor=vec4(mix(vec3(.62,.80,.90),vec3(1.),s+smoothstep(.3,.5,d)*.35),(.62+.38*s)*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  drops.frustumCulled = false; drops.visible = false; drops.layers.set(1); drops.renderOrder = 5; drops.userData.live = true; scene.add(drops); drops.onBeforeRender = r => { U.h.value = r.domElement.height; };
  let di = 0, last = -9; const drop = (x, y, z, vx, vy, vz, life, size) => { di = (di + 1) % N; at.setXYZ(di, x, y, z); vel.setXYZ(di, vx, vy, vz); info.setXYZ(di, U.t.value, life, size); at.needsUpdate = vel.needsUpdate = info.needsUpdate = true; last = U.t.value; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function water(b, dt, dry) {
    const u = b.uWet; if (b.wet <= 0) { u.value = 0; return; } if (dry) { u.value = 0; return; } b.wet = Math.max(0, b.wet - dt / 48); u.value = smooth(Math.min(1, b.wet * 1.15)); const s = b.scale, p = b.root.position, shake = b.job === 5 ? b.jw * Math.exp(-b.jt * 1.1) : 0; b.drip = (b.drip || 0) + dt * (b.wet * b.wet * 12 + shake * 170); let n = Math.min(8, b.drip | 0); b.drip -= n;
    while (n-- > 0) { const a = rnd(0, 6.283), c = Math.cos(a), q = Math.sin(a), y = rnd(.35, 1.5) * s; if (shake > .06) { const v = rnd(1.2, 3) * (.6 + .4 * s) * shake + .4; drop(p.x + c * .3 * s, p.y + y, p.z + q * .3 * s, c * v, rnd(.4, 2.2) * shake, q * v, .55 + .25 * s, rnd(.03, .075)); } else drop(p.x + c * .33 * s, p.y + y * .7, p.z + q * .33 * s, c * .12, -.1, q * .12, Math.sqrt(y * .7 / 4.9), rnd(.024, .042)); }
    if (shake > .25 && !b.spray) { b.spray = true; play('splash', .35); } if (b.job !== 5) b.spray = false; else if (b.jt > .5 && b.wet > .34) b.wet -= dt * .5; // most of the water goes in one good shake
  }
  const soak = (v = 1) => { for (const b of [big, cub]) { b.wet = Math.max(b.wet, v); b.due = true; b.wait = b === big ? .7 : 1.15; } };

  // ---- the snack: a slice of melon, one draw call each ----
  const slice = r => { const q = new THREE.CylinderGeometry(r, r, r * .24, 18, 1, false, PI / 2, PI).toNonIndexed(), n = q.attributes.position, c = new Float32Array(n.count * 3), k = new THREE.Color(); q.deleteAttribute('uv'); for (let i = 0; i < n.count; i++) { const rim = Math.hypot(n.getX(i), n.getZ(i)) > r * .9; k.set(rim ? '#3f8f45' : '#f0533f'); c.set([k.r, k.g, k.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q.rotateX(PI / 2); };
  const fruit = new THREE.MeshLambertMaterial({ vertexColors: true }), S = [.21, .155, .10].map(r => { const m = new THREE.Mesh(slice(r), fruit); m.visible = false; m.layers.set(1); m.userData.live = true; scene.add(m); return m; });
  const hide = () => { for (const m of S) m.visible = false; };

  let kind = null, k = 0, w = 0, wait = 5, lead = null, follow = null, tx = 0, tz = 0, ty = 0, yaw = 0, come = 0, turnN = 0, up = 0; const way = [0, 0, 0], AT = new V3(), rest = {};
  const begin = (what, act, fol, at) => { // where the other bear has to stand, seen from the player's bear
    const a = act.l; yaw = at ? Math.atan2(at.x, at.z) : act.root.rotation.y; let f = 0, r = 0; const B = act === big; if (what === 'lift') f = B ? .62 : -.62; else r = what === 'lean' ? (B ? .74 : -.74) : what === 'dance' ? .94 : .88; /* side by side as the camera sees them */
    for (const s of what === 'lift' ? [1] : [1, -1]) { const x = a.x + Math.sin(yaw) * f - Math.cos(yaw) * r * s, z = a.z + Math.cos(yaw) * f + Math.sin(yaw) * r * s; if (!free(x, z, a.y)) continue; tx = x; tz = z; kind = what; k = 0; w = 0; come = 1.6; lead = act; follow = fol; ty = s; if (what === 'dance') yaw = Math.atan2(x - a.x, z - a.z); act.yaw = yaw; act.job = fol.job = 0; act.jw = fol.jw = 0; return true; }
    return false;
  };
  const end = now => { if (!kind) return; if (kind === 'lift' && up > .15) { cub.l.y += up; cub.vel.y = 0; cub.ground = false; } hide(); up = 0; kind = null; wait = now ? 6 + Math.random() * 3 : 9 + Math.random() * 6; big.pair = cub.pair = null; };

  // called after both bears have been animated. pick: what fits here, or null. at: direction of what there is to see
  function tick(dt, t, still, act, fol, pick, dry) {
    U.t.value = t; water(big, dt, dry); water(cub, dt, dry); drops.visible = t - last < 1.2;
    if (!still) { end(true); if (wait < 4) wait = 4; return; }
    if (!kind) { if (act.job || fol.job || big.wet > .4 || big.wave > 0 || cub.wave > 0 || big.eat > 0 || big.five > 0 || !big.ground || !cub.ground) return; wait -= dt; if (wait > 0) return; const q = pick(AT); wait = 3; if (q) begin(q, act, fol, q === 'lift' || q === 'lean' ? (AT.lengthSq() ? AT : null) : null); return; }
    if (!big.pair) { const d = Math.hypot(tx - follow.l.x, tz - follow.l.z); come -= dt; if (d > .16 && come > 0) return; if (d > .8) return end(false); big.pair = cub.pair = kind; follow.vel.set(0, 0, 0); play('ui', .4); }
    k += dt; const T = LONG[kind], out = clamp((T - k) / .5, 0, 1); w = smooth(clamp(k / .45, 0, 1)) * smooth(out); if (k > T) return end(false); POSE[kind](t, k, w, dt);
  }
  const A = big.p, C = cub.p, s = big.scale, c = cub.scale, face = (b, y) => { b.yaw = y; };
  // move the shown bear, not the bear itself: b.l stays where it is
  const show = (b, x, y, z, w) => { const p = b.root.position; p.x += (x - p.x) * w; p.y += (y - p.y) * w; p.z += (z - p.z) * w; };
  const sit = (b, w) => { b.rig.position.y -= .37 * b.scale * w; set(b.p.legL, -1.46, .24, .02, w); set(b.p.legR, -1.46, -.24, -.02, w); };
  const POSE = {
    lift(t, k, w) { // bend down, up over the head, look round, down again
      face(big, yaw); face(cub, yaw); const u = ramp(k, .9, 1.7) * (1 - ramp(k, 6, 6.8)), bend = ramp(k, .25, .7) * (1 - ramp(k, .9, 1.5)) + ramp(k, 6, 6.6) * (1 - ramp(k, 6.8, 7.3)), g = w * Math.max(bend, u), sw = Math.sin(t * 1.5) * u, P = big.root.position, sy = Math.sin(yaw), cy = Math.cos(yaw);
      const a = mix(-.75, -2.62, u); set(A.armL, a, 0, -.16, g); set(A.armR, a, 0, .16, g); big.rig.rotation.x += (.42 * bend - .07 * u) * w; big.rig.position.y -= .10 * s * bend * w; set(A.head, mix(.35, -.42, u), sw * .1, 0, g); big.rig.rotation.z += sw * .035 * w;
      const f = mix(.60, .24, u), h = mix(0, 1.86 * s - .30 * c, u); show(cub, P.x + sy * f + cy * sw * .05, P.y + h, P.z + cy * f - sy * sw * .05, w * Math.max(ramp(k, .2, .8), u) * (1 - ramp(k, 6.9, 7.4))); up = h * w;
      if (u > .02) { const q = Math.sin(t * 2.3); set(C.legL, -.5 + q * .28, 0, .08, u * w); set(C.legR, -.5 - q * .28, 0, -.08, u * w); const pt = ramp(k, 2.3, 2.8) * (1 - ramp(k, 4.4, 4.9)); set(C.armR, mix(-.5, -1.75, pt), 0, mix(-.9, -.1, pt), u * w); set(C.armL, mix(-.5, -.3, pt), 0, .95, u * w); set(C.head, -.05, Math.sin(k * 1.25) * .75 * (1 - pt), 0, u * w); }
    },
    snack(t, k, w) { // one slice, broken in two, eaten together
      const act = lead, o = follow, d = Math.atan2(o.l.x - act.l.x, o.l.z - act.l.z); face(act, d); face(o, d + PI); const give = ramp(k, .5, .9) * (1 - ramp(k, 2.0, 2.4)), eat = ramp(k, 2.1, 2.5) * (1 - ramp(k, 5.6, 6)), chew = Math.sin(t * 13) * eat, hold = Math.max(give, eat, ramp(k, .3, .6) * (1 - ramp(k, 5.8, 6.2)));
      const pa = mix(-.95, -1.72, eat) + chew * .08, pb = mix(mix(-.6, -1.6, give), -1.72, eat) + chew * -.08; set(A.armL, pa, -.42 * eat, -.30, w * hold); set(A.armR, pa, .42 * eat, .30, w * hold); set(C.armL, pb, -.42 * eat, -.28, w * hold); set(C.armR, pb, .42 * eat, .28, w * hold); set(A.head, mix(.34, .10, eat) + chew * .07, 0, 0, w); set(C.head, mix(-.42, .06, eat) - chew * .07, 0, 0, w); big.rig.rotation.x += .16 * give * w; big.rig.scale.y *= 1 + chew * .006; cub.rig.position.y += Math.max(0, Math.sin(k * 7)) * .05 * give;
      const whole = k > .45 && k < 1.45, two = k >= 1.45 && k < 5.4, put = (m, b, f, y, r) => { const p = b.root.position, q = b.root.rotation.y; m.position.set(p.x + Math.sin(q) * f * b.scale, p.y + y * b.scale, p.z + Math.cos(q) * f * b.scale); m.rotation.set(0, q + PI / 2, r); m.scale.setScalar(k > 5 ? .55 : k > 4 ? .72 : k > 3 ? .87 : 1); };
      S[0].visible = whole; S[1].visible = S[2].visible = two; if (whole) put(S[0], big, .72, mix(.86, .78, give), 0); if (two) { put(S[1], big, mix(.72, .64, eat), mix(.82, 1.17, eat), .05); const j = ramp(k, 1.45, 1.8); put(S[2], cub, mix(.62, .56, eat), mix(1.05, 1.24, eat), -.05); S[2].position.lerp(S[1].position, 1 - j); }
      const pat = ramp(k, 5.7, 6) * (1 - ramp(k, 6.6, 7)); if (pat) { set(A.armR, -1.05 + Math.sin(t * 9) * .10, 0, .16, pat * w); big.rig.rotation.x += .20 * pat * w; set(C.head, .12 + Math.sin(t * 9) * .05, 0, 0, pat * w); }
    },
    lean(t, k, w) { // side by side on the floor, an arm round the small one, looking at the light
      face(big, yaw); face(cub, yaw); sit(big, w); sit(cub, w); const side = (lead === big ? 1 : 1) * ty, b = Math.sin(t * .9) * .015, n = ramp(k, .8, 1.8) * w, P = big.root.position, q = .74 - .04 * ramp(k, .5, 1.5), look = ramp(k, 5, 6) * (1 - ramp(k, 8, 9)) * (k < 9 ? 1 : 0);
      if (lead === big) show(cub, P.x - Math.cos(yaw) * q * side, cub.root.position.y, P.z + Math.sin(yaw) * q * side, w); else { const p = cub.root.position; show(big, p.x + Math.cos(yaw) * q * side, big.root.position.y, p.z - Math.sin(yaw) * q * side, w); }
      const near = side > 0 ? A.armR : A.armL, far = side > 0 ? A.armL : A.armR, h = side; big.rig.rotation.z += h * (.07 + b) * n; cub.rig.rotation.z -= h * (.24 + b) * n; set(near, .28, 0, -h * .62, n); set(far, -.62, 0, h * .22, n); set(A.head, -.04 + look * .22, -h * look * .62, h * .17, n); set(C.head, -.08 - look * .30, h * look * .8, -h * .16, n); set(side > 0 ? C.armL : C.armR, -.62, 0, h * .3, n);
    },
    dance(t, k, w) { // round each other, paws up, on the beat of the party
      const bt = t * 6.7 / 2, a = Math.sin(bt), hop = Math.abs(Math.sin(bt)), round = k * .55, mx = (lead.l.x + tx) / 2, mz = (lead.l.z + tz) / 2, P = lead.root.position, ox = P.x - lead.l.x, oz = P.z - lead.l.z, y = yaw + (lead === big ? PI : 0) + round, R = .50, spin = Math.floor(k / 7.5) !== Math.floor((k - 1.1) / 7.5) && k > 2 ? smooth((k % 7.5) / 1.1) * 2 * PI : 0, bar = Math.floor(k / 3.75) % 2;
      show(big, mx + ox + Math.sin(y) * R, big.root.position.y, mz + oz + Math.cos(y) * R, w); show(cub, mx + ox - Math.sin(y) * R, cub.root.position.y, mz + oz - Math.cos(y) * R, w); big.yaw = y + PI; cub.yaw = y; big.root.rotation.y = mix(big.root.rotation.y, big.root.rotation.y + Math.atan2(Math.sin(y + PI - big.root.rotation.y), Math.cos(y + PI - big.root.rotation.y)), w); const cy = y + spin; cub.root.rotation.y += Math.atan2(Math.sin(cy - cub.root.rotation.y), Math.cos(cy - cub.root.rotation.y)) * w;
      big.rig.position.y += hop * .045 * s * w; cub.rig.position.y += hop * .11 * c * w; big.rig.rotation.z += a * .10 * w; cub.rig.rotation.z -= a * .15 * w; set(big.p.legL, a > 0 ? -.35 * a : 0, 0, .04, w); set(big.p.legR, a < 0 ? .35 * a : 0, 0, -.04, w); set(cub.p.legL, a < 0 ? .5 * a : 0, 0, .04, w); set(cub.p.legR, a > 0 ? -.5 * a : 0, 0, -.04, w);
      if (bar || spin) { const e = a * .28; set(A.armL, -2.25 + e, 0, .30, w); set(A.armR, -2.25 - e, 0, -.30, w); set(C.armL, -2.5 - e, 0, .34, w); set(C.armR, -2.5 + e, 0, -.34, w); } else { set(A.armL, -.92 + a * .16, 0, -.14, w); set(A.armR, -.92 - a * .16, 0, .14, w); set(C.armL, -1.95 - a * .18, 0, -.10, w); set(C.armR, -1.95 + a * .18, 0, .10, w); }
      set(A.head, .16, 0, a * .12, w); set(C.head, -.26, 0, -a * .14, w);
    },
  };
  return { tick, soak, parts: [drops, ...S], stop: () => end(true), get on() { return kind; }, begin: (what, act, fol, at) => { end(true); return begin(what, act, fol, at); },
    lead() { if (!kind) return null; const dx = tx - follow.l.x, dz = tz - follow.l.z, d = Math.hypot(dx, dz); if (big.pair || d < .12) { way[0] = way[1] = way[2] = 0; return way; } way[0] = dx / d; way[1] = dz / d; way[2] = clamp(d * 4, .7, 2.6); return way; } };
}
