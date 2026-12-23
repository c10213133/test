import * as THREE from 'three';
// Clownfish Guard: small fish, big temper. They shake, mark a lane on the sand, then dart along it. Roll or swim out of the lane.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NEED = 5, HOME = V(), WAVES = [ // [fish, shake time, dart speed]
  [1, 1.35, 8.5], [1, 1.2, 9.5], [1, 1.1, 10.5], [2, 1.25, 10], [2, 1.15, 11], [2, 1.05, 12], [3, 1.15, 12]];
let ui = null;
function makeUI() {
  const s = document.createElement('style'); s.textContent = '#guard{position:absolute;left:50%;top:max(16px,var(--st));transform:translateX(-50%);background:#0b2023d9;border-radius:10px;padding:9px 18px 11px;text-align:center;color:#cfe3e0;font-size:14px;white-space:nowrap}#guard b{display:block;color:#fff;font-size:20px;line-height:1.25;font-variant-numeric:tabular-nums}#guard span{display:inline-block;width:15px;height:15px;border-radius:50%;margin:5px 3px 0;background:#f2571e}#guard span.off{background:#3a5256}.guarding :is(#dpad,#bQ,#bF,#bB,#bR){display:none!important}@media(max-width:720px){#guard{left:calc(10px + var(--sl));top:calc(var(--tb,110px) + 8px);transform:none;padding:7px 14px 9px}#guard b{font-size:17px}.guarding #dive{display:none}}';
  document.head.append(s); ui = document.createElement('div'); ui.id = 'guard'; ui.hidden = true; ui.innerHTML = '<b></b><i style="font-style:normal">Patience</i><br><span></span><span></span><span></span>'; document.getElementById('hud').append(ui);
}
export function installGuard(w, z, home, h) {
  z.guardHome = home; const lanes = [], fish = []; const col = new THREE.Color();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false })); const N = 14; m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3)); const I = []; for (let k = 0; k < N; k++) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); m.geometry.setIndex(I); m.frustumCulled = false; m.renderOrder = 1; m.layers.set(1); m.visible = false; z.group.add(m); lanes.push(m);
    const f = { p: V(), v: V(), from: V(), dir: V(), st: 'home', t: 0, i }; f.p.copy(home); f.o = z.life.add('clownfish', i ? 4.4 : 5.6, l => { const o = l.o; o.visible = !!z.guard.on; o.position.copy(f.p); if (f.st === 'shake') o.position.x += Math.sin(f.t * 60) * .035; const d = f.face || f.dir; if (d.lengthSq() > .01) { o.rotation.order = 'YXZ'; o.rotation.y = Math.atan2(d.x, d.z); o.rotation.x = -Math.asin(clamp(d.y / d.length(), -1, 1)); } }, ['fish', { A: .02, K: 50, L: .13 }]); fish.push(f);
  }
  const lay = (m, a, d, len, wd) => { const p = m.geometry.attributes.position, sx = d.z, sz = -d.x, n = Math.hypot(sx, sz) || 1; for (let k = 0; k <= 14; k++) { const u = k / 14, x = a.x + d.x * len * u, q = a.z + d.z * len * u, c = wd * (u > .9 ? (1 - u) * 10 : 1); for (const s of [-1, 1]) { const X = x + sx / n * c * s, Z = q + sz / n * c * s; p.setXYZ(k * 2 + (s > 0 ? 1 : 0), X, h(X, Z) + .1, Z); } } p.needsUpdate = true; };
  const show = w.show.bind(w); w.show = id => { if (G.on && id !== z.id) G.stop(); show(id); };
  const G = z.guard = { on: false, dodged: 0, nips: 0, fish, need: NEED, roll: 0, cd: 0, danger: false };
  G.stop = () => { G.on = false; for (const m of lanes) m.visible = false; if (ui) ui.hidden = true; document.getElementById('hud').classList.remove('guarding'); document.getElementById('bJ').textContent = 'Jump'; const k = document.getElementById('dkeys'); if (k && G.keys) k.innerHTML = G.keys; };
  const reset = () => { G.dodged = G.nips = 0; G.wave = 0; G.wait = 1.6; G.left = 0; G.live = []; for (const f of fish) { f.st = 'home'; f.t = f.i; } };
  // called once a frame before the bear moves; may push the bear, returns nothing
  G.tick = (dt, api, D, b, t, live, dodge) => {
    if (!G.on && !live) return;
    if (!G.on) { G.on = true; G.tries = 0; reset(); if (!ui) makeUI(); G.told = false; b.l.set(home.x + 4.4, home.y + 1.35, home.z + 1.2); D.vel.set(0, 0, 0); const o = api.fol; o.l.copy(b.l).add(HOME.set(2.2, .3, 2.4)); const dx = home.x - b.l.x, dz = home.z - b.l.z; b.yaw = o.yaw = Math.atan2(dx, dz); api.yaw = b.yaw + Math.PI; api.place(); api.toast('Too close! The clownfish are guarding their anemone.', 3200); api.play('growl', 1.6); document.getElementById('hud').classList.add('guarding'); document.getElementById('bJ').textContent = 'Dodge'; const k = document.getElementById('dkeys'); if (k) { G.keys ??= k.innerHTML; k.innerHTML = '<span><kbd>WASD</kbd>Swim</span><span><kbd>Space</kbd>Dodge roll</span>'; } }
    const mood = api.st.temper || 'normal', soft = (mood === 'shy' ? .72 : mood === 'feisty' ? 1.3 : 1) * Math.pow(.86, G.tries); ui.hidden = !live; if (!live) return;
    // the roll: a quick sidestep, safe while it lasts
    G.cd = Math.max(0, G.cd - dt); G.roll = Math.max(0, G.roll - dt); G.safe = Math.max(0, (G.safe || 0) - dt);
    if (dodge && !G.cd) { let x = 0, q = 0; const n = Math.hypot(api.inp.x, api.inp.z), s = Math.sin(api.yaw), c = Math.cos(api.yaw); if (n > .15) { x = (api.inp.x * c + api.inp.z * s) / n; q = (-api.inp.x * s + api.inp.z * c) / n; G.side = api.inp.x < 0 ? -1 : 1; } else { G.side = -(G.side || 1); x = c * G.side; q = -s * G.side; } D.vel.x = x * 7.2; D.vel.z = q * 7.2; G.roll = .5; G.cd = .85; G.safe = .5; w.blow(b.root.position, 8); api.play('jump'); }
    // stay in the arena, at the height of the fish
    const dx = b.l.x - home.x, dz = b.l.z - home.z, r = Math.hypot(dx, dz) || 1, k = r > 6.8 ? 6.8 / r : r < 2.3 ? 2.3 / r : 1; if (k !== 1) { b.l.x = home.x + dx * k; b.l.z = home.z + dz * k; } G.y = Math.max(home.y + 1.15, h(b.l.x, b.l.z) + 1);
    // send the next darts
    G.wait -= dt; const wv = WAVES[Math.min(WAVES.length - 1, G.dodged * WAVES.length / NEED | 0)];
    if (G.wait <= 0 && fish.every(f => f.st === 'home') && G.dodged < NEED) { const n = Math.min(wv[0], NEED - G.dodged); for (let i = 0; i < n; i++) { const f = fish[i]; f.st = 'shake'; f.t = -i * .62; f.time = wv[1] / soft; f.sp = wv[2] * Math.sqrt(soft); f.lock = false; f.hit = false; f.near = 9; } G.wait = 1.1 / soft; }
    G.danger = false;
    for (const f of fish) {
      const m = lanes[f.i]; f.t += dt; const a = t * (1 + f.i * .2) + f.i * 2.1;
      if (f.st === 'home') { HOME.set(home.x + Math.cos(a) * (.8 + f.i * .15), home.y + .95 + Math.sin(t * 2 + f.i) * .18, home.z + Math.sin(a) * .8); f.face = V(-Math.sin(a), 0, Math.cos(a)); f.p.lerp(HOME, Math.min(1, dt * 4)); m.visible = false; }
      else if (f.st === 'shake') { // hover in front of the home, facing the bear, then freeze the aim
        const left = f.time - f.t, ang = Math.atan2(dx, dz) + [0, .5, -.5][f.i]; if (!f.lock) { HOME.set(home.x + Math.sin(ang) * 1.5, b.l.y - .05, home.z + Math.cos(ang) * 1.5); f.p.lerp(HOME, Math.min(1, dt * 7)); f.dir.set(b.l.x - f.p.x, 0, b.l.z - f.p.z).normalize(); f.face = f.dir; if (f.t > 0 && !f.said) { f.said = true; api.play('count'); } if (left < .42) { f.lock = true; api.play('ui'); } }
        m.visible = f.t > 0; if (f.t > 0) { lay(m, f.p, f.dir, 7.4, .42); col.set(f.lock ? '#ff3b1f' : '#ffd24a'); m.material.color.copy(col); m.material.opacity = f.lock ? .85 : .3 + .25 * Math.sin(f.t * 16); } if (f.lock) { G.danger = true; G.lane = f; }
        if (left <= 0) { f.st = 'dart'; f.t = 0; f.said = false; f.from.copy(f.p); api.play('step'); }
      } else if (f.st === 'dart') {
        f.p.addScaledVector(f.dir, f.sp * dt); m.material.opacity = Math.max(0, .85 - f.t * 2); const d = Math.hypot(f.p.x - b.l.x, f.p.z - b.l.z); f.near = Math.min(f.near, d);
        if (!f.hit && !G.safe && d < .68) { f.hit = true; G.nips++; G.safe = 1; G.shake = .45; D.vel.x += f.dir.x * 4; D.vel.z += f.dir.z * 4; D.air = Math.max(30, D.air - 3); w.blow(b.root.position, 14); api.play('growl', .6); api.toast(['Nip! Right on the paw.', 'Nip! That was my ear!', 'Nip! Big Bear backs away.'][Math.min(2, G.nips - 1)], 1500); }
        if (Math.hypot(f.p.x - f.from.x, f.p.z - f.from.z) > 7.6) { f.st = 'back'; f.t = 0; m.visible = false; if (!f.hit) { G.dodged++; api.play('stamp'); if (f.near < 1.5) api.toast(['Whoosh!', 'So close!', 'Nice roll!'][G.dodged % 3], 800); } }
      } else { HOME.set(home.x, home.y + 1.2, home.z); const v = HOME.clone().sub(f.p); f.face = v.lengthSq() > .1 ? v.clone() : f.face; f.p.addScaledVector(v.normalize(), dt * 7); if (Math.hypot(f.p.x - home.x, f.p.z - home.z) < .6) f.st = 'home'; }
    }
    ui.firstChild.textContent = `Dodged ${G.dodged} / ${NEED}`; ui.querySelectorAll('span').forEach((e, i) => e.classList.toggle('off', i >= 3 - G.nips)); api.hint(G.danger ? (api.touch ? 'Red lane! Tap Dodge' : 'Red lane! Press Space') : 'Leave the lane before it turns red');
    if (G.nips >= 3) { G.tries++; reset(); G.wait = 2.8; api.toast('The clownfish win this round. They calm down a little. Try again!', 3000); }
    else if (G.dodged >= NEED && fish.every(f => f.st === 'home')) { const clean = G.nips === 0 && !G.tries; G.stop(); api.toast(clean ? 'Not one nip! The clownfish are impressed.' : 'Truce! The clownfish let you go.', 3200); D.done = api.step; for (const q of [api.big, api.cub]) q.wave = 1.4; api.finish(); }
  };
}
