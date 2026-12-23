import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Grade, paintU } from './paint.js';
import { DAYS, LEVELS, TALK, FOOD, REG, useFood } from './levels.js';
import { World, rnd } from './world.js';
import { Bear } from './actors.js';
import { canalZ } from './day2.js';
import { installBites } from './bites.js';
import { installBonus } from './bonus.js';
import * as A from './audio.js';

const $ = i => document.getElementById(i), V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'bears-trip-v1', TOTAL = 9910972;
let LV = LEVELS[1231]; // level being played
async function loadGLB(f, prog) { // models are GLB files stored as base64 text, so they also load on a public link
  const r = await fetch('./' + f + (window.FILES?.[f] ? '?v=' + FILES[f] : '')); if (!r.ok) throw new Error(f + ' ' + r.status); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); prog(n += value.length); }
  const s = atob(JSON.parse(await new Blob(parts).text()).join('')), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new GLTFLoader().parseAsync(u.buffer, '');
}
const save = Object.assign({ set: { music: .6, sfx: .8, cam: 1, q: 'auto', inv: false }, done: {}, run: null }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const OLD = { 鄭王廟: 'Wat Arun', 拉瑪八世橋: 'Rama VIII Bridge', 跨年煙火: 'New Year fireworks', 旅途隨拍: 'Travel snap' }; if (save.run && save.run.v !== 2) save.run = null; /* the trip got shorter, so old step numbers no longer fit */ save.run?.album?.forEach(p => { p.n = OLD[p.n] || p.n; });
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');

// ---------- renderer ----------
const canvas = $('c'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { $('ltxt').textContent = 'This browser has WebGL turned off. Try another browser, or turn on hardware acceleration.'; throw new Error('no webgl'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .08, 3200); camera.layers.enable(1);
let composer, bloom, Q = {}, autoLvl = touch ? 1 : 2, world, big, cub, act, fol;
function applyQuality() {
  const l = save.set.q === 'auto' ? autoLvl : { low: 0, mid: 1, high: 2 }[save.set.q]; Q = [{ pr: 1, fur: 7, sh: 1024, water: false, bloom: false }, { pr: 1.35, fur: 12, sh: 1024, water: !touch, bloom: true }, { pr: 2, fur: 26, sh: 2048, water: true, bloom: true }][l];
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); world.reflect(Q.water); world.sun.shadow.mapSize.set(Q.sh, Q.sh); world.sun.shadow.map?.dispose(); world.sun.shadow.map = null; big.setLayers(Q.fur); cub.setLayers(Q.fur);
  composer?.dispose(); composer = null;
  if (Q.bloom) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, .95); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(Grade)); } paintU.hi.value = l > 0 ? 1 : 0;
  resize();
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); } if (world) world.fire.u.px.value = renderer.getPixelRatio() * h / 760; }
addEventListener('resize', resize);
const busy = b => b.root.visible && (b.vel.x * b.vel.x + b.vel.y * b.vel.y + b.vel.z * b.vel.z > 1e-4 || b.wave > 0 || b.eat > 0 || b.land > 0);
function render() { if (mode === 'photo' && S) { fitLens(lensNew ? -1 : 1 / 60); lensNew = false; } if (busy(big) || busy(cub) || mode === 'cut' || mode === 'spa' || mode === 'bite') world.stir = .5; world.pre(); { const px = canvas.height / 2 / Math.tan(camera.fov * Math.PI / 360); big.lod(camera, px); cub.lod(camera, px); } renderer.toneMappingExposure = world.exposure * (world.zone_.indoor ? 1.1 : 1); if (bloom) bloom.strength = .12 + .34 * world.night; composer ? composer.render() : renderer.render(scene, camera); }

// ---------- state ----------
let mode = 'load', S = null, step = null, zone = null, camYaw = 0, camPit = .22, camD = 4.6, fov = 52, cutFn = null, back = 'menu', capture = null, boomAt = -9, fwOn = false, nextFw = 0, T = 0;
const off = new V3(), camP = new V3(), inp = { x: 0, z: 0, run: false, jump: false };
const loc = b => b.l;
const setOff = () => zone.rel ? off.copy(world.boat.position).setY(0) : off.set(zone.off?.[0] || 0, 0, zone.off?.[1] || 0);
const hhmm = m => { m = Math.floor(m) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const show = (...ids) => { for (const i of ['menu', 'days', 'setup', 'hud', 'pause', 'end', 'photo', 'talk', 'skip', 'spa', 'bite']) $(i).hidden = !ids.includes(i); };
let toastT; function toast(s, ms = 2600) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
async function fade(a, b, fn) { $('f1').textContent = a || ''; $('f2').textContent = b || ''; $('fade').classList.add('on'); await wait(480); await fn?.(); await wait(a ? 1100 : 150); $('fade').classList.remove('on'); }

function enter(id) {
  zone = world.zones[id]; world.show(id); setOff(); const [x, y, z, r] = zone.spawn; for (const b of [big, cub]) { b.vel.set(0, 0, 0); b.root.visible = true; b.yaw = b.root.rotation.y = r; } act.l.set(x, y, z); fol.l.set(x - Math.sin(r) * 1.3 + Math.cos(r) * .5, y, z - Math.cos(r) * 1.3 - Math.sin(r) * .5);
  camYaw = r + Math.PI; camPit = .2; place(); snapCam(); for (const s of zone.stamps) s.o.visible = !S.stamps.includes(s.id); A.setMood(id, zone.water); for (const b of [big, cub]) { b.wrap(zone.sarong && !(id === 'palace' && S.step === 0)); b.lie(false); } if (zone.drive) { Object.assign(zone.drive, { x: 0, off: 0, v: 0, yaw: 0, got: 0, bump: 0 }); zone.lotus.forEach(q => { q.o.visible = true; }); zone.boat.position.set(0, 0, canalZ(0)); }
  if (id === 'boat') { world.boat.position.set(128, 0, -9.6); setOff(); place(); snapCam(); }
}
const place = () => { for (const b of [big, cub]) b.root.position.copy(b.l).add(off); };
function begin(i) {
  S.step = i; step = LV.steps[i]; for (const k of step.gives || []) if (!S.eaten.includes(k)) S.eaten.push(k); if (step.at) S.clock = LV.multi ? step.at : Math.max(step.at, S.clock); if (step.zone !== zone?.id || mode === 'menu') enter(step.zone); hud(); S.tasteDone = S.tasteDone || [];
  save.run = { ...S, v: 2 }; store();
}
function hud() { $('tt').textContent = step.task + (step.count ? ` (${step.count.filter(k => S.eaten.includes(k)).length}\u00a0/\u00a0${step.count.length})` : ''); $('th').textContent = step.hint; $('loc').textContent = zone.label || ''; $('sc').textContent = `${S.stamps.length} / ${LV.stamps}`; }
async function finish() {
  const s = step; A.play('task'); if (s.by && S.clock > s.by && !st.relax) { S.late++; toast('A little late, but you made it'); } const n = LV.steps[S.step + 1]; mode = 'cut'; big.wave = cub.wave = 1.2;
  if (s.id === 'train') await trainLeaves(world.train, 600, -7); if (s.id === 'bts') await trainLeaves(world.bts, 1250, -13.7); if (s.id === 'gate') { await fly(); }
  if (s.id === 'dress') { big.wrap(true); cub.wrap(true); toast('Sarongs on. Very smart.'); }
  if (s.quiet) { await fade(...s.quiet, () => wait(1500)); }
  if (!n) return ending();
  if (n && n.zone !== s.zone) { const cap = LV.caps[n.zone]; await fade(cap[0], cap[1], () => { begin(S.step + 1); show('hud'); }); mode = 'play'; }
  else if (n) { begin(S.step + 1); show('hud'); mode = 'play'; }
}
const cutscene = (dur, fn) => new Promise(r => { let k = 0; show('skip'); cutFn = dt => { k += dt; fn(k, dt); if (k >= dur) { cutFn = null; $('skip').hidden = true; r(); } }; $('skip').onclick = () => { k = dur; }; });
async function trainLeaves(tr, oz, tz) { big.root.visible = cub.root.visible = false; const p = tr.position; await cutscene(4.6, k => { p.x = Math.max(0, k - .8) ** 2 * 2.6; camera.position.set(17, 1.7, oz + tz + 10.5); camera.lookAt(8 + p.x * .35, 1.3, oz + tz); }); await fade('', '', () => { p.x = 0; }); }
async function fly() {
  await fade('To Bangkok', 'Departing 10:05', () => { world.show('sky'); zone = world.zones.sky; off.set(0, 0, 1500); big.root.visible = cub.root.visible = false; }); A.setMood('sky', true);
  await cutscene(11, k => { const a = -.75 + k * .13; camera.position.set(Math.sin(a) * 44, 306 + Math.sin(k * .25) * 6, 1500 + Math.cos(a) * 44); camera.lookAt(0, 300, 1500); });
}

// ---------- dialogue and interaction ----------
let say = null; function talk(k, done) { const [n, lines] = TALK[k]; let i = -1; mode = 'talk'; const go = () => { i++; if (i >= lines.length) { $('talk').hidden = true; say = null; mode = 'play'; done(); return; } $('tn').textContent = n; $('tx').textContent = lines[i]; $('talk').hidden = false; A.play('talk'); }; say = go; $('pr').hidden = true; go(); $('talk').focus({ preventScroll: true }); }
$('talk').onclick = () => say?.();
let near = null; const tmp = new V3();
function targetPos() { if (step.count) { let b = null, d = 1e9; for (const k of step.count) if (!S.eaten.includes(k)) { const p = zone.taste[k].p, q = Math.hypot(p[0] - act.l.x, p[2] - act.l.z); if (q < d) { d = q; b = { k, p, d: q }; } } return b; } if (step.photo || step.drive) return null; const p = zone.spots[step.target]; return { k: step.target, p, d: Math.hypot(p[0] - act.l.x, p[2] - act.l.z) }; }
function interact() {
  if (mode !== 'play' || !near) return; const k = near.k, np = near.p; near = null; if (S.eaten.includes(k)) return; act.yaw = Math.atan2(np[0] - act.l.x, np[2] - act.l.z); const face = step.count ? null : zone.npc?.[k]; if (face) { face.wai = 1.6; const w = face.root.position; act.yaw = Math.atan2(w.x - act.l.x, w.z - act.l.z); }
  if (step.count) { if (save.set.bites !== false && bites.has(S.lv, k)) { inp.x = inp.z = 0; inp.jump = false; bites.open(S.lv, k, () => { upd(); eat(k); }); } else eat(k); }
  else if (step.prompt || k === 'door') finish(); else talk(k, () => { if (step.spa) return spa(); if (k === 'buffet') { big.eat = cub.eat = 2.2; A.play('eat'); } finish(); });
}
function eat(k) {
  S.eaten.push(k); const f = zone.taste[k]; f.items.forEach(o => o.visible = false); setTimeout(() => f.items.forEach(o => o.visible = true), 9000); if (zone.verb) { act.wave = .8; A.play('stamp'); } else { big.eat = cub.eat = 1.8; A.play('eat'); } toast(FOOD[k][1], 3400); S.clock += zone.id === 'icon' ? 14 : zone.id === 'tien' ? 25 : zone.id === 'watpho' ? 3 : 6; hud(); save.run = { ...S }; store(); if (step.count.every(q => S.eaten.includes(q))) { mode = 'cut'; setTimeout(finish, 1700); }
}

// ---------- photo mode ----------
const AIM = { arun: ['Wat Arun', new V3(300, 34, -205)], bridge: ['Rama VIII Bridge', new V3(500, 66, -120)] }; let aimed = null; const aim = k => zone.aims?.[k] || AIM[k];
// half the size of each subject in metres: the lens zooms so that it fills the frame nicely from wherever the bear stands
const SIZE = { arun: 40, bridge: 62, fire: 70, chedi: 15, buddha: 13, prang: 40, giraffe: 5.2, rhino: 3.6, lion: 3.2, oldcar: 2.5, mural: 4.6, neon: 11, flowers: 3, prang3: 14, head3: 1.5, chedis3: 13, sunset3: 62, turtle: 1.05, clown: .95, octopus: .9, manta: 2.1, garden: 4.5, seahorse: .8, whale: 5, batfish: 2.4, moray: .9, wreck: 8, island8: 34, cloud: 34, stars: 3.2 }, SIZES = { '0101sunset': 40, '0108sunset': 46, '0109sunset': 46 };
let lens = 46, zm = 1, lensNew = false; const lv = new V3();
function fitLens(dt) { // vertical field of view for this subject, distance and frame
  const k = step?.photo, at = k && (k === 'fire' ? world.fire.lastAt : aim(k)?.[1]), size = SIZES[S.lv + k] || SIZE[k]; let want = 50;
  if (at && size) { const d = Math.max(.6, lv.copy(at).sub(camera.position).length()), r = $('fr').getBoundingClientRect(), fh = r.height / innerHeight || .6; want = 2 * Math.atan(size / d / .74 / fh) * 180 / Math.PI; }
  want = clamp(want * zm, 9, 88); lens = dt < 0 ? want : lens + (want - lens) * Math.min(1, dt * 7); fov = lens; camera.fov = lens; camera.updateProjectionMatrix();
}
function photo(on) { if (on && mode === 'play') { mode = 'photo'; show('hud', 'photo'); document.body.classList.add('shot'); $('task').hidden = true; zm = 1; lensNew = true; $('pr').hidden = true; camPit = -.05; fov = 46; aimAt(); $('keys').hidden = $('pad').hidden = true; $('pS').focus({ preventScroll: true }); } else if (!on && mode === 'photo') { document.body.classList.remove('shot'); mode = 'play'; show('hud'); $('task').hidden = false; camPit = .2; fov = 52; act.root.visible = fol.root.visible = true; $('keys').hidden = $('pad').hidden = false; } }
function aimAt() { // raise the camera already facing the subject
  const a = step.photo && (aim(step.photo)?.[1] || world.fire.lastAt); if (!a) return; const p = act.root.position, x = a.x - p.x, z = a.z - p.z; camYaw = Math.atan2(-x, -z); camPit = -Math.atan2(a.y - p.y - 1.6, Math.hypot(x, z));
}
function checkAim() {
  aimed = null; const dir = camera.getWorldDirection(tmp), v = new V3(), lim = Math.max(.07, Math.atan(Math.tan(fov * Math.PI / 360) * ($('fr').getBoundingClientRect().height / innerHeight || .6)) * .62); if (zone.id === 'boat') { for (const k in AIM) { v.copy(AIM[k][1]).sub(camera.position); if (v.length() < 330 && v.normalize().angleTo(dir) < lim) aimed = k; } if (T - boomAt < 2.2 && act.l.x > -5 && v.copy(world.fire.lastAt).sub(camera.position).normalize().angleTo(dir) < lim * 1.5) aimed = 'fire'; }
  for (const k in zone.aims || {}) { const [, p, far] = zone.aims[k]; v.copy(p).sub(camera.position); if (v.length() < far && v.normalize().angleTo(dir) < lim) aimed = k; }
  $('fr').classList.toggle('ok', !!aimed); $('fl2').textContent = aimed ? (aimed === 'fire' ? 'New Year fireworks' : aim(aimed)[0]) : (step.photo ? (step.photo === 'fire' && act.l.x <= -5) ? 'The awning is in the way. Walk to the front deck.' : 'Find: ' + (step.photo === 'fire' ? 'fireworks' : aim(step.photo)[0]) : '');
}
function shoot() { if (mode !== 'photo' || capture) return; const a = aimed; A.play('shutter'); capture = url => { const f = $('fl'); f.style.transition = 'none'; f.style.opacity = .85; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); const name = a ? (a === 'fire' ? 'New Year fireworks' : aim(a)[0]) : 'Travel snap'; S.album = S.album.filter(p => !a || p.n !== name); S.album.push({ n: name, u: url }); if (S.album.length > 6) S.album.splice(Math.max(0, S.album.findIndex(p => p.n === 'Travel snap')), 1); toast('Saved to album: ' + name); if (a && a === step.photo && !S.over) { setTimeout(() => { photo(false); if (a === 'fire') setTimeout(ending, 4200); else finish(); }, 900); } }; }
function grab() { // exactly what is inside the frame
  const f = $('fr').getBoundingClientRect(), kx = canvas.width / innerWidth, ky = canvas.height / innerHeight, c = document.createElement('canvas'), land = f.width > f.height; c.width = land ? 480 : 320; c.height = Math.round(c.width * f.height / f.width) || 320; c.getContext('2d').drawImage(canvas, f.left * kx, f.top * ky, f.width * kx, f.height * ky, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82);
}

// ---------- finale ----------
async function countdown() { fwOn = 'count'; S.clock = 1439; toast('Almost midnight!', 2000); await wait(2400); for (let i = 10; i > 0; i--) { while (mode === 'pause') await wait(200); if (!S || zone.id !== 'boat') { fwOn = false; $('cnt').hidden = true; return; } $('cnt').hidden = false; $('cnt').classList.remove('ny'); $('cnt').textContent = i; A.play('count'); await wait(1000); } $('cnt').textContent = 'Happy New Year!'; $('cnt').classList.add('ny'); S.clock = 1440; fwOn = true; nextFw = T; A.play('task'); world.people.forEach(p => { if (p.party) p.dance = true; }); big.wave = cub.wave = 5; toast('Happy New Year!', 4000); await wait(2600); $('cnt').hidden = true; }
function ending() {
  $('eT').textContent = LV.end; $('eP').textContent = LV.next; $('eF').hidden = S.lv !== '1231';
  if (!S || S.over) return; S.over = true; const stars = [true, S.stamps.length >= 10, S.late === 0], n = stars.filter(Boolean).length; mode = 'end'; show('end'); const star = o => `<svg class="${o ? '' : 'off'}" viewBox="0 0 24 24" fill="#d9430d"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`;
  $('st').innerHTML = stars.map(star).join(''); $('res').innerHTML = [['Tasks done', `${LV.steps.length} / ${LV.steps.length}`], ['Travel stamps', `${S.stamps.length} / ${LV.stamps}`], [LV.star3?.[0] || 'On time', LV.star3 ? (S.late ? `${S.late} ${LV.star3[2]}` : LV.star3[1]) : S.late ? 'Late ' + S.late + (S.late > 1 ? ' times' : ' time') : 'Always on time']].map(r => `<div>${r[0]}<b>${r[1]}</b></div>`).join('');
  $('alb').replaceChildren(...S.album.slice(-6).map(p => { const f = document.createElement('figure'), i = new Image(); i.src = p.u; i.alt = p.n; f.append(i, p.n); return f; })); { const o = save.done[S.lv]; save.done[S.lv] = { stars: Math.max(n, o?.stars || 0), stamps: Math.max(S.stamps.length, o?.stamps || 0) }; } save.run = null; store(); $('eD').focus({ preventScroll: true }); $('end').scrollTop = 0;
}

// ---------- movement ----------
function move(b, dt, wx, wz, speed, jump) {
  const l = b.l, r = b === big ? .36 : .23, k = Math.min(1, dt * (b.ground ? 11 : 4)); b.vel.x += (wx * speed - b.vel.x) * k; b.vel.z += (wz * speed - b.vel.z) * k; if (Math.hypot(wx, wz) > .1) b.yaw = Math.atan2(wx, wz);
  if (jump && b.ground) { b.vel.y = b === big ? 5.3 : 6.75; b.ground = false; A.play('jump'); } b.vel.y -= 14.5 * dt;
  const ox = l.x, oz = l.z; l.x += b.vel.x * dt; l.z += b.vel.z * dt; let inside = false; for (const [a, c, d, e] of zone.rects) if (l.x > a + r && l.x < c - r && l.z > d + r && l.z < e - r) inside = true;
  if (!inside) { const f = (x, z) => zone.rects.some(([a, c, d, e]) => x > a + r && x < c - r && z > d + r && z < e - r); if (f(l.x, oz)) l.z = oz; else if (f(ox, l.z)) l.x = ox; else { l.x = ox; l.z = oz; } }
  let fl = zone.floor || 0; for (const [a, c, d, e, top] of zone.cols) { if (l.x < a - r || l.x > c + r || l.z < d - r || l.z > e + r) continue; if (l.y >= top - .14) { if (l.x > a - r * .5 && l.x < c + r * .5 && l.z > d - r * .5 && l.z < e + r * .5) fl = Math.max(fl, top); } else { const p = [l.x - (a - r), c + r - l.x, l.z - (d - r), e + r - l.z], m = Math.min(...p), i = p.indexOf(m); if (i === 0) l.x = a - r; else if (i === 1) l.x = c + r; else if (i === 2) l.z = d - r; else l.z = e + r; b.blocked = .25; } }
  l.y += b.vel.y * dt; if (l.y <= fl) { if (!b.ground && b.vel.y < -3) { b.land = 1; A.play('step', 2); } l.y = fl; b.vel.y = 0; b.ground = true; } else if (l.y > fl + .06) b.ground = false;
  const st = Math.floor(b.ph / Math.PI); if (st !== b.st && b.ground && Math.hypot(b.vel.x, b.vel.z) > .8) { b.st = st; A.play('step', b === big ? 1 : .5); }
}
function follow(dt) {
  const L = bonus?.lead(); if (L) { fol.going = false; move(fol, dt, L[0], L[1], L[2], L[2] && fol.blocked > 0 && fol.ground && Math.random() < .1); fol.blocked = Math.max(0, (fol.blocked || 0) - dt); return; } // racing
  const b = fol, dx = act.l.x - b.l.x, dz = act.l.z - b.l.z, d = Math.hypot(dx, dz), gap = 1.35; b.blocked = Math.max(0, (b.blocked || 0) - dt); if (d > 15) { b.l.copy(act.l); b.l.x -= Math.sin(act.yaw); b.l.z -= Math.cos(act.yaw); return; }
  const go = d > gap + (b.going ? 0 : .7); b.going = go; const sp = go ? clamp((d - gap) * 3.2, 1.2, inp.run ? 10 : 7.4) : 0; move(b, dt, go ? dx / d : 0, go ? dz / d : 0, sp, go && b.blocked > 0 && b.ground && Math.random() < .1); if (!go && b.idle > .6) b.yaw = Math.atan2(dx, dz);
}
function swap() { if (mode !== 'play') return;[act, fol] = [fol, act]; act.wave = .7; A.play('ui'); toast(act === big ? 'Big Bear: runs faster' : 'Middle Bear: jumps higher', 1500); }
function greet() { if (mode !== 'play') return; act.wave = 1.4; A.play('growl', act === big ? 1 : 2); setTimeout(() => { fol.wave = 1.2; A.play('growl', fol === big ? 1 : 2); }, 420); }

// ---------- camera ----------
function camOk(p) { const x = p.x - off.x, z = p.z - off.z; if (zone.camOk) return zone.camOk(x, p.y, z); if (zone.id === 'hsr') return z < 6.6 && z > -4.4 && p.y < 5.6; if (zone.id === 'hotel') return z > -6.6 && Math.abs(x) < 28.5 && (z < 6.8 || (z < 18.3 && x > -12.4 && x < 20.4 && p.y < 5.5)); if (zone.id === 'lounge') return Math.abs(x) < 16.6 && z < 7.6 && z > -7.6 && p.y < 4.9; if (zone.id === 'boat') return !(x < -5.6 && p.y > 6.2) && x > -16.4 && (Math.abs(z) < 4.1 || p.y > zone.floor + 1.5); if (zone.id === 'icon' && z > 15.5) return p.y < 6.5 && z < 43.4 && x > -29.5 && x < 79.5; if (zone.id === 'palace') return Math.abs(x) < 37 && z < 29 && z > -31 && !(x > 12.5 && x < 35.5 && z < 14.5 && z > -27); if (zone.id === 'watpho') return Math.abs(x) < 33.4 && z > -11.6 && z < 12.7 && !(z < 2 && z > -5.3 && x > -23 && x < 26); if (zone.id === 'tien') return z < 17 && x > -59 && x < 11; if (zone.id === 'dinner') return z < 11 && (z < 3.6 || p.y < 6.2) && x > 10 && x < 38; if (zone.id === 'arun') return z < 26 && Math.abs(x) < 44; if (zone.id === 'massage') return Math.abs(x) < 5.8 && Math.abs(z) < 4.8 && p.y < 3.6; return z < 17 || p.y > 30; }
function camGoal(o) { const h = 1.0 + .55 * act.scale, f = tmp.set(act.root.position.x, act.root.position.y + h, act.root.position.z); let d = camD; const e = clamp(camPit, -.25, 1.15); for (; d > .9; d -= .2) { o.set(f.x + Math.sin(camYaw) * Math.cos(e) * d, f.y + Math.sin(e) * d, f.z + Math.cos(camYaw) * Math.cos(e) * d); if (camOk(o) && o.y > act.root.position.y - act.l.y + (zone.floor || 0) + .25) break; } return f; }
const look = new V3(), goal = new V3(); function snapCam() { const f = camGoal(camP); look.copy(f); camera.position.copy(camP); camera.lookAt(look); }
let lookT = -9; // last time the player turned the camera by hand
function autoCam(dt) { // swing in behind the bear while it moves; walking toward the lens leaves the view alone
  if (st.auto === false || mode !== 'play' || ptr.size || T - lookT < 1.1) return; const v = Math.hypot(act.vel.x, act.vel.z); if (v < .6) return;
  let d = Math.atan2(act.vel.x, act.vel.z) + Math.PI - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const k = Math.min(1, v / 5);
  camYaw += Math.sin(Math.abs(d) > 2.6 ? 0 : d) * dt * (1.1 + 1.1 * k); camPit += (.2 - camPit) * Math.min(1, dt * 1.4 * k);
}
function cam(dt) {
  autoCam(dt);
  if (mode === 'photo') { const h = act === big ? 1.62 : 1.05; act.root.visible = false; fol.root.visible = false; camera.position.set(act.root.position.x, act.root.position.y + h, act.root.position.z); const p = clamp(-camPit, -.6, 1.2); camera.rotation.order = 'YXZ'; camera.rotation.set(p, camYaw, 0); }
  else { const f = camGoal(goal), k = 1 - Math.exp(-dt * 12); camP.lerp(goal, k); look.lerp(f, 1 - Math.exp(-dt * 16)); camera.position.copy(camP); camera.lookAt(look); }
  const w = innerWidth < innerHeight ? 14 : 0, g = (mode === 'photo' ? fov : 52 + Math.hypot(act.vel.x, act.vel.z) * .6) + w; if (Math.abs(camera.fov - g) > .05) { camera.fov += (g - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
}

// ---------- what a day's own mechanic can use: zone.play(dt, api) returns true when it handled the frame ----------
let bonus = null; // small random surprises, see bonus.js
const freeAt = (x, z, y = 0) => zone.rects.some(([a, c, d, e]) => x > a + .45 && x < c - .45 && z > d + .45 && z < e - .45) && !zone.cols.some(([a, c, d, e, top]) => top > y + .12 && x > a - .45 && x < c + .45 && z > d - .45 && z < e + .45);
function bonusButton(label, f) { const b = $('bn'); b.hidden = !label; if (label) { b.textContent = label; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); f(); }; b.onclick = e => { if (e.detail === 0 && !b.hidden) f(); }; } }
const api = {
  target: () => mode === 'play' && step ? targetPos() : null,
  THREE, get S() { return S; }, get step() { return step; }, get zone() { return zone; }, get mode() { return mode; }, set mode(v) { mode = v; }, get act() { return act; }, get fol() { return fol; }, get big() { return big; }, get cub() { return cub; }, inp, camera, camP, look, touch, T: () => T, world: () => world,
  get yaw() { return camYaw; }, set yaw(v) { camYaw = v; }, get pitch() { return camPit; }, set pitch(v) { camPit = v; }, dragging: () => ptr.size > 0 || T - lookT < 1.1, off, st: save.set,
  finish: () => finish(), walk: dt => walk(dt), toast, hud, place: () => place(), play: (k, a) => A.play(k, a), clamp, hhmm, marker: () => marker(), checkAim: () => checkAim(), stamp(s) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); store(); },
  swap: () => { [act, fol] = [fol, act]; }, hint: s => { if ($('th').textContent !== s) $('th').textContent = s; }, clock: () => { $('clk').textContent = hhmm(S.clock); }, prompt(s) { const p = $('pr'); p.hidden = !s; if (s && p.textContent !== s) p.textContent = s; }, fade: (a, b, f) => fade(a, b, f), show,
};
// ---------- driving the longtail boat ----------
function drive(dt) {
  const D = zone.drive, b = zone.boat, go = mode === 'play'; const th = go ? -inp.z : 0, st_ = go ? inp.x : 0; const top = inp.run ? 13 : 9.5; D.v += ((th > .1 ? top * th : th < -.1 ? -2.5 : 0) - D.v) * Math.min(1, dt * .9);
  const dir = Math.atan2(canalZ(D.x + 3) - canalZ(D.x - 3), 6); D.yaw += (st_ * .95 * Math.min(1, .35 + Math.abs(D.v) / 7) + (st.auto === false ? 0 : (dir - D.yaw) * (st_ ? .25 : .9))) * dt; D.yaw = clamp(D.yaw, dir - .9, dir + .9); // the current nudges the bow downstream
  let wz = canalZ(D.x) + D.off; D.x = Math.max(-6, D.x + Math.cos(D.yaw) * D.v * dt); wz += Math.sin(D.yaw) * D.v * dt; D.off = wz - canalZ(D.x); D.bump = Math.max(0, D.bump - dt);
  if (Math.abs(D.off) > D.half) { D.off = Math.sign(D.off) * D.half; D.v *= Math.exp(-dt * 2.5); if (!D.bump && Math.abs(D.v) > 3) { D.bump = 1.2; A.play('boom', .15); toast('Mind the bank!', 1000); } }
  wz = canalZ(D.x) + D.off; b.position.set(D.x, Math.sin(T * 1.9) * .05, wz); b.rotation.set(st_ * .06 + Math.sin(T * 1.4) * .02, -D.yaw, D.v * .006); zone.wake.material.opacity = clamp(D.v / 26, 0, .4);
  for (const t of zone.traffic) { t.x -= t.v * dt; if (t.x < D.x - 60) t.x += 330; const q = canalZ(t.x) + t.s * (t.x > D.x + 14 ? 1 : 1.1); t.o.position.set(t.x, Math.sin(T * 1.7 + t.v) * .05, q); t.o.rotation.y = Math.PI - Math.atan2(canalZ(t.x + 2) - canalZ(t.x - 2), 4); if (!D.bump && Math.abs(t.x - D.x) < 6 && Math.abs(q - wz) < 1.9) { D.bump = 1.5; D.v *= .3; D.off -= .8; A.play('boom', .3); toast('Watch out for boats!', 1200); } }
  const near_ = (x, z, r) => { const c = Math.cos(D.yaw), s = Math.sin(D.yaw), dx = x - D.x, dz = z - wz, f = dx * c + dz * s, l = -dx * s + dz * c; return Math.abs(f) < 6 && Math.abs(l) < r; };
  for (const q of zone.lotus) { q.o.rotation.y += dt; q.o.position.y = .25 + Math.sin(T * 2 + q.x) * .08; if (q.o.visible && near_(q.x, q.z, 1.7)) { q.o.visible = false; D.got++; A.play('stamp'); $('th').textContent = `Lotus flowers: ${D.got} / ${zone.lotus.length}`; } }
  for (const s of zone.stamps) if (s.o.visible) { s.o.rotation.y += dt * 1.8; if (near_(s.x, s.z, 1.9)) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); store(); } }
  const c = Math.cos(D.yaw), s = Math.sin(D.yaw), seat = (bear, f, l) => { bear.l.set(D.x + c * f - s * l, b.position.y + .12, wz + s * f + c * l); bear.vel.set(0, 0, 0); bear.ground = true; bear.yaw = Math.PI / 2 - D.yaw; bear.root.rotation.y = bear.yaw; }; seat(big, -3.6, 0); seat(cub, 2.6, 0); place(); big.animate(dt, T); cub.animate(dt, T); big.p.armR.rotation.x = -1.1 + st_ * .3;
  S.clock = Math.max(S.clock, 870 + clamp(D.x / D.len, 0, 1) * 80);
  if (mode === 'photo') { const h = 1.7; act.root.visible = fol.root.visible = false; camera.position.set(act.root.position.x, act.root.position.y + h, act.root.position.z); camera.rotation.order = 'YXZ'; camera.rotation.set(clamp(-camPit, -.6, 1.2), camYaw, 0); }
  else { if (!ptr.size && T - lookT > 1.1) { let d = -Math.PI / 2 - D.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * 2.4); camPit += (.24 - camPit) * Math.min(1, dt * 1.5); } const R = 11.5, e = clamp(camPit, .05, 1), f = tmp.set(D.x + c * 1.5, 1.5, 3100 + wz + s * 1.5); goal.set(f.x + Math.sin(camYaw) * Math.cos(e) * R, f.y + Math.sin(e) * R, f.z + Math.cos(camYaw) * Math.cos(e) * R); const k = 1 - Math.exp(-dt * 7); camP.lerp(goal, k); look.lerp(f, k); camera.position.copy(camP); camera.lookAt(look); }
  $('pr').hidden = true; near = null; world.update(dt, T, act.root.position); world.setTime(S.clock / 60); if (mode === 'photo') checkAim(); $('clk').textContent = hhmm(S.clock);
  const w = $('way'); w.hidden = mode !== 'play'; if (mode === 'play') { pv.set(D.x + 45, 2.6, 3100 + canalZ(D.x + 45)); camera.updateMatrixWorld(); pv.project(camera); w.style.left = clamp((pv.x + 1) / 2 * innerWidth, 40, innerWidth - 40) + 'px'; w.style.top = clamp((1 - pv.y) / 2 * innerHeight, innerHeight * .26, innerHeight * .6) + 'px'; const s = Math.max(0, Math.round(D.len - D.x)) + ' m'; if (w.textContent !== s) w.textContent = s; }
  if (D.x >= D.len && mode === 'play') { toast(`Lotus flowers: ${D.got} / ${zone.lotus.length}`); finish(); }
}
// ---------- massage: breathe out when the ring closes ----------
let spaS = null;
function spa() { mode = 'spa'; show('hud', 'spa'); $('pr').hidden = $('way').hidden = true; $('keys').hidden = $('pad').hidden = true; big.wrap(false); cub.wrap(false); big.l.set(-1.3, .2, -1.05); cub.l.set(1.3, .2, -1.7); for (const b of [big, cub]) { b.yaw = b.root.rotation.y = 0; b.lie(true); } place(); zone.npc.therapist.root.position.set(-2.4, 0, -1.8); zone.npc.therapist.dance = false; $('toast').classList.remove('on'); spaS = { n: 0, k: 0, good: 0, dur: 3, wait: 1 }; $('spT').textContent = touch ? 'Tap when the ring meets the circle' : 'Press Space when the ring meets the circle'; }
function breathe() { const q = spaS; if (!q || q.wait > 0) return; const e = Math.abs(q.k - 1); const ok = e < .13; q.good += ok ? 1 : 0; A.play(ok ? 'stamp' : 'step'); $('spT').textContent = ok ? ['Aaah.', 'Melting.', 'So good.', 'Perfect.', 'Zzz.', 'Bliss.'][q.n % 6] : q.k < 1 ? 'A little early. No rush.' : 'A little late. Just breathe.'; q.wait = 1.1; q.n++; q.k = 0; }
function spaTick(dt) {
  const q = spaS; big.animate(dt, T); cub.animate(dt, T); const t = zone.npc.therapist.p; world.update(dt, T, act.root.position); for (const p of [zone.npc.therapist, zone.helper]) { p.p.armL.rotation.x = -1.2 + Math.sin(T * 2.2) * .22; p.p.armR.rotation.x = -1.2 + Math.sin(T * 2.2 + 1.5) * .22; p.p.head.rotation.x = .35; }
  const a = Math.sin(T * .12) * .25; camera.position.set(Math.sin(a) * 3.6, 2.5, 4100 + 1.9); camera.lookAt(0, .35, 4100 - 1.9); if (Math.abs(camera.fov - 50) > .1) { camera.fov = 50 + (innerWidth < innerHeight ? 14 : 0); camera.updateProjectionMatrix(); }
  if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0 && q.n >= 6) { spaS = null; big.lie(false); cub.lie(false); $('keys').hidden = $('pad').hidden = false; S.clock = 1260; mode = 'cut'; toast(`Relaxed ${q.good} breaths out of 6`); show('hud'); setTimeout(finish, 1200); return; } }
  else { q.k += dt / q.dur; if (q.k > 1.25) breathe(); } $('ring').style.transform = `scale(${q.wait > 0 ? 2.6 : 1 + (1 - q.k) * 1.6})`; $('ring').style.opacity = q.wait > 0 ? 0 : 1; $('spN').textContent = `${Math.min(6, q.n + (q.wait > 0 ? 0 : 1))} / 6`; world.setTime(S.clock / 60); $('clk').textContent = hhmm(S.clock);
}

// ---------- main loop ----------
let last = 0, slow = 0, cnt = 0; const pv = new V3();
function tick(dt) {
  A.special(mode === 'bite' ? 'cook' : S && mode !== 'menu' && mode !== 'end' ? zone?.guard?.on ? 'guard' : zone?.flip?.on ? 'sneak' : fwOn === true && zone?.id === 'boat' ? 'party' : step?.id === 'whale' ? 'whale' : null : null);
  T += dt; bonus?.dress(!zone?.dive && mode !== 'spa' && !big.lying); if (mode === 'pause' || !$('setup').hidden && S) return; const live = mode === 'play' || mode === 'photo' || mode === 'talk';
  if (mode === 'bite') { bites.tick(dt); return; }
  if (cutFn) { cutFn(dt); world.update(dt, T, camera.position); if (zone.id === 'hsr') world.setTime(S.clock / 60); return; }
  if (mode === 'menu') { world.update(dt, T, big.root.position); big.animate(dt, T); cub.animate(dt, T); const a = Math.sin(T * .07) * .16, port = innerWidth < innerHeight; camera.position.set(262.6 + Math.sin(a) * 6 + (port ? 0 : -.9), 1.35, 3.4 + (port ? 1.6 : 0)); camera.lookAt(port ? 263.4 : 261.9, port ? 1.6 : 1.75, -4); return; }
  if (!S || !step) return;
  if (zone.id === 'boat') { const b = world.boat.position, lim = S.step < 11 ? 262 : S.step === 11 ? 330 : 415, sp = b.x < lim ? 5.2 * Math.min(1, (lim - b.x) / 12 + .06) : 0; b.x += sp * dt; b.z += (-62 - b.z) * Math.min(1, dt * .07); b.y = Math.sin(T * .8) * .05; if (!fwOn) S.clock = Math.max(S.clock, Math.min(1430, 1245 + (b.x - 128) / 287 * 185)); setOff(); if (step.photo === 'fire' && !fwOn && live) countdown(); }
  else if (live && mode !== 'talk') S.clock = Math.min(S.clock + dt * ({ hsr: .16, lounge: .55, hotel: .5, icon: .42, pier: .5 }[zone.id] || zone.rate || .4), { hsr: 370, lounge: 612, hotel: 1015, icon: 1138, pier: 1238 }[zone.id] || zone.capT || 1439);
  if (fwOn === true && T > nextFw) { nextFw = T + rnd(.22, .75); const n = rnd() > .8 ? 3 : 1; for (let i = 0; i < n; i++) world.fire.launch({ x: world.boat.position.x + rnd(-75, 85), z: rnd(-175, -120) }, () => { boomAt = T; A.play('boom', rnd(.5, 1)); }); A.play('launch'); }
  if (mode === 'spa') return spaTick(dt); if (zone.drive) return drive(dt); if (zone.play && zone.play(dt, api)) { world.stir = .5; return; } // a day's own mechanic may move anything: shadows every frame
  walk(dt);
}
function walk(dt) {
  let x = 0, z = 0; if (mode === 'play') { const s = Math.sin(camYaw), c = Math.cos(camYaw), m = Math.min(1, Math.hypot(inp.x, inp.z)); if (m > .08) { const n = Math.hypot(inp.x, inp.z); x = (inp.x * c + inp.z * s) / n * m; z = (-inp.x * s + inp.z * c) / n * m; } }
  const run = inp.run || (touch && Math.hypot(inp.x, inp.z) > .92); move(act, dt, x, z, act === big ? (inp.run ? 8.8 : run ? 6.4 : 3.7) : (inp.run ? 7.6 : run ? 5.6 : 3.4), mode === 'play' && inp.jump); inp.jump = false; follow(dt); place(); bonus?.tick(dt); big.animate(dt, T); cub.animate(dt, T);
  for (const s of zone.stamps) if (s.o.visible) { s.o.rotation.y += dt * 1.8; s.o.position.y = s.y + .72 + Math.sin(T * 2.4 + s.x) * .08; for (const b of [act, fol]) if (Math.hypot(b.l.x - s.x, b.l.z - s.z) < .95 && Math.abs(b.l.y - s.y) < .75) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); save.run = { ...S }; store(); break; } }
  near = null; if (mode === 'play') { const t = targetPos(); if (t && t.d < 2.7) near = t; } const pr = $('pr'); if (!!near === pr.hidden) { pr.hidden = !near; } if (near) { const s = (touch ? '' : 'E  ') + (step.prompt ? step.prompt : step.count ? (zone.verb || 'Try the') + ' ' + FOOD[near.k][0] : near.k === 'door' ? 'Board train' : near.k === 'buffet' ? 'Get food' : 'Talk'); if (pr.textContent !== s) pr.textContent = s; }
  cam(dt); world.update(dt, T, act.root.position); world.setTime(S.clock / 60); if (mode === 'photo') checkAim(); marker(); $('clk').textContent = hhmm(S.clock);
}
function marker() {
  const w = $('way'), t = mode === 'play' && (step.photo ? (aim(step.photo) ? { at: aim(step.photo)[1], n: aim(step.photo)[0] } : null) : targetPos()); if (!t || (t.d !== undefined && t.d < 2.7)) { w.hidden = true; return; } w.hidden = false; camera.updateMatrixWorld();
  if (t.at) pv.copy(t.at); else pv.set(t.p[0], t.p[1] + 2.5, t.p[2]).add(off); pv.project(camera); let x = pv.x, y = pv.y; if (pv.z > 1) { x = -x; y = -.6; const m = Math.max(Math.abs(x), .001); x = x / m * .9; } const W = innerWidth, H = innerHeight; w.style.left = clamp((x + 1) / 2 * W, 40, W - 40) + 'px'; w.style.top = clamp((1 - y) / 2 * H, H * .26, H * .7) + 'px'; const s = t.n || Math.round(t.d) + ' m'; if (w.textContent !== s) w.textContent = s;
}
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000 || 0, dt = Math.min(raw, .05); last = ms; if (window.__hold) return; tick(dt); render(); if (capture) { const f = capture; capture = null; f(grab()); }
  if (save.set.q === 'auto' && mode === 'play' && raw < .4) { slow += raw; if (++cnt === 90) { if (slow / 90 > 1 / 34 && autoLvl > 0) { autoLvl--; applyQuality(); } cnt = 0; slow = 0; } }
}

// ---------- input ----------
const keys = {}; const upd = () => { inp.x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); inp.z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); inp.run = !!(keys.ShiftLeft || keys.ShiftRight || sprint); };
let sprint = false; const setRun = on => { sprint = on; $('bR').setAttribute('aria-pressed', on); upd2(); }, upd2 = () => { inp.run = !!(keys.ShiftLeft || keys.ShiftRight || sprint); };
addEventListener('keydown', e => {
  if (e.target.matches?.('input,select')) return; if (['menu', 'end', 'load'].includes(mode)) { if (e.code === 'Escape' && !$('days').hidden) go('menu'); return; } if (/Arrow|Space/.test(e.code) && mode !== 'pause') e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; upd(); if (mode === 'bite') { bites.key(e.code, true); return; }
  if (mode === 'spa') { if (['Space', 'KeyE', 'Enter'].includes(e.code)) breathe(); return; }
  if (mode === 'talk') { if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); say?.(); } return; } if (mode === 'photo') { if (['Space', 'KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); shoot(); } if (['KeyF', 'Escape'].includes(e.code)) photo(false); return; }
  ({ Space: () => inp.jump = true, KeyE: interact, KeyQ: swap, KeyF: () => photo(true), KeyB: greet, KeyR: () => setRun(!sprint), Escape: () => mode === 'pause' ? resume() : pause(), KeyP: () => mode === 'pause' ? resume() : pause() })[e.code]?.();
}); addEventListener('keyup', e => { delete keys[e.code]; upd(); if (mode === 'bite') bites.key(e.code, false); }); addEventListener('blur', () => { if (matchMedia('(pointer: coarse)').matches) return; /* phone browsers lose focus for a moment during a swipe: that is no reason to stop */ for (const k in keys) delete keys[k]; upd(); setTimeout(() => { if (mode === 'play' && S && !document.hasFocus()) pause(); }, 400); });
// really leaving the page always pauses; a finger that was down is forgotten
document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(() => { if (!document.hidden) return; stickId = null; ptr.clear(); inp.x = inp.z = 0; nub.style.transform = ''; if (mode === 'play' && S) pause(); }, 700); });
document.addEventListener('visibilitychange', () => A.suspend(document.hidden));
for (const k of ['touchstart', 'touchmove']) document.addEventListener(k, e => { if (e.cancelable && !$('hud').hidden && $('pause').hidden && (k === 'touchmove' || e.target === canvas || e.target.closest?.('#pad') && !e.target.closest('button'))) e.preventDefault(); }, { passive: false }); // no long-press menus or page swipes while steering
const ptr = new Map(); let stickId = null, pinch = 0; const stick = $('stick'), nub = stick.firstElementChild;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse' && mode === 'play' && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .4 && stickId === null) { stickId = e.pointerId; stickMove(e); return; } ptr.set(e.pointerId, [e.clientX, e.clientY]); });
function stickMove(e) { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.x - r.width / 2) / 52, y = (e.clientY - r.y - r.height / 2) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.x = x; inp.z = y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; }
canvas.addEventListener('pointermove', e => { if (e.pointerId === stickId) return stickMove(e); const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 2) { const o = [...ptr.entries()].find(q => q[0] !== e.pointerId)[1], d = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (pinch) zoom((pinch - d) * .01); pinch = d; } else { const k = .0052 * save.set.cam * (mode === 'photo' ? .6 * fov / 46 : 1); lookT = T; camYaw -= (e.clientX - p[0]) * k; camPit = clamp(camPit + (e.clientY - p[1]) * k * (save.set.inv ? -1 : 1), mode === 'photo' ? -1.2 : -.2, mode === 'photo' ? .6 : 1.1); } p[0] = e.clientX; p[1] = e.clientY; });
const up = e => { if (e.pointerId === stickId) { stickId = null; inp.x = inp.z = 0; nub.style.transform = ''; } ptr.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const zoom = d => { if (mode === 'photo') zm = clamp(zm * (1 + d * .16), .35, 1.9); else camD = clamp(camD + d, 2.4, 8); }; canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.sign(e.deltaY) * .4); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
const on = (i, f) => $(i).addEventListener('click', () => { A.initAudio(); A.play('ui'); f(); $(i).blur(); });
on('pr', interact); on('bR', () => setRun(!sprint)); on('bQ', swap); on('bF', () => photo(true)); on('bB', greet); $('bJ').addEventListener('pointerdown', e => { e.preventDefault(); inp.jump = true; }); on('spa', breathe); on('pX', () => photo(false)); on('pS', shoot);

// ---------- screens ----------
function pause() { if (!['play', 'photo'].includes(mode)) return; photo(false); mode = 'pause'; back = 'play'; bonus?.menu($('wO')); $('pT').textContent = 'Paused'; $('pN').hidden = $('pM').hidden = $('pJ').hidden = false; $('pR').textContent = 'Resume'; show('hud', 'pause'); $('pR').focus(); }
function resume() { store(); if (back === 'menu') { mode = 'menu'; go('menu'); } else { mode = 'play'; show('hud'); } }
function menuScene() { S = null; step = null; fwOn = false; $('cnt').hidden = true; zone = world.zones.pier; world.show('pier'); off.set(0, 0, 0); act = big; fol = cub; world.lights.forEach((l, i) => { l.visible = i < 2; l.userData.a = [[260.4, 2.7, 4.4, 7.5], [265, 2.2, 3.4, 5]][i]; }); big.l.set(262.1, 0, 0); cub.l.set(263.35, 0, .25); for (const b of [big, cub]) { b.vel.set(0, 0, 0); b.ground = true; b.root.visible = true; } big.yaw = .12; cub.yaw = -.18; place(); world.setTime(18.12, true); camera.fov = innerWidth < innerHeight ? 62 : 50; camera.updateProjectionMatrix(); }
function go(s) { mode = 'menu'; show(s); if (s === 'menu') { $('mCont').hidden = !save.run; $('mNew').textContent = save.run ? 'Start over' : 'Start trip'; $('mNew').classList.toggle('alt', !!save.run); (save.run ? $('mCont') : $('mNew')).focus({ preventScroll: true }); } if (s === 'days') days(); }
function days() { $('dl').innerHTML = DAYS.map(d => { const r = save.done[d.id]; return `<${d.open ? 'button' : 'div'} class="day ${d.open ? 'go' : 'lock'}" ${d.open ? `data-go="${d.id}"` : ''}><b>${d.d}</b><span><strong>${d.title}</strong><em>${d.place}</em>${d.plan.join('<br>')}<br><u>${d.open ? (r ? `Complete: ${r.stars} of 3 stars, ${r.stamps} / ${LEVELS[d.id]?.stamps} stamps` : 'Ready to play') : 'Coming soon'}</u></span></${d.open ? 'button' : 'div'}>`; }).join(''); $('dl').querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { A.initAudio(); setup(b.dataset.go, 'days'); }; }); }
let setLv = 1231, setBack = 'days';
function setup(id, from) { // choose where in the day to begin, and how strict the day is
  setLv = id; setBack = from; const d = DAYS.find(q => q.id === id); if (from !== 'pause') mode = 'menu'; show('setup'); $('uT').textContent = `${d.d}  ${d.title}`; $('uR').checked = !!st.relax; $('uGl').hidden = id !== '0105'; $('uG').value = st.temper || 'normal'; $('uK').checked = st.keep !== false; $('uF').checked = st.bites !== false; const f = save.found?.[id]?.length || 0; $('uN').textContent = `${f} / ${LEVELS[id].stamps} found`;
  $('uL').replaceChildren(...LEVELS[id].chapters.map(([i, n, t, note], k) => { const b = document.createElement('button'); b.className = 'chap'; b.innerHTML = `<b>${t}</b><span><strong>${n}</strong>${note}</span>`; b.onclick = () => { A.initAudio(); A.play('ui'); start(false, id, i); }; return b; })); $('uL').firstChild.focus({ preventScroll: true });
}
const built = { 1231: true }; async function ensure(id) { // later days load their own scenes and models the first time they are opened
  if (built[id]) return; for (const n of REG[id].needs || []) await ensure(n); const R = REG[id], t = $('f2').textContent, pct = p => { $('f2').textContent = `Loading this day  ${Math.min(99, Math.round(p / R.size * 100))}%`; }; pct(0);
  const [build, g] = await Promise.all([R.build(), R.json ? loadGLB(R.json, pct) : null]); await wait(30); build(world, g?.scene); built[id] = true; world.bake(); world.reflect(Q.water); $('f2').textContent = t;
}
async function start(cont, id = 1231, at = 0) {
  bites.abort();
  if (mode === 'spa') { spaS = null; big.lie(false); cub.lie(false); } $('keys').hidden = $('pad').hidden = false;
  mode = 'cut'; const r = cont && save.run; if (r) id = save.run.lv || '1231'; id = String(id); LV = LEVELS[id]; useFood(id); const ch = LV.chapters.find(c => c[0] === at), kept = st.keep !== false ? [...(save.found?.[id] || [])] : [];
  const f = { lv: id, step: at, clock: 0, stamps: kept, eaten: LV.steps.slice(0, at).flatMap(s => s.count || []), album: [], late: 0, over: false };
  await fade(r ? 'Continue' : at ? ch?.[1] || LV.day : LV.day, r ? '' : at ? ch?.[2] || '' : LV.intro, async () => { await ensure(id); zone = null; fwOn = false; $('cnt').hidden = true; world.people.forEach(p => { p.dance = false; p.root.rotation.z = 0; }); act = big; fol = cub; S = r ? { ...f, ...save.run, lv: id } : f; const h = LV.steps.slice(0, S.step + 1).reverse().find(s => s.at); S.clock = LV.multi ? h.at : Math.max(S.clock, h.at); begin(S.step); if (zone.id === 'boat') { world.boat.position.x = [128, 262, 330, 415][S.step - 10] || 128; setOff(); place(); snapCam(); } world.setTime(S.clock / 60, true); show('hud'); }); mode = 'play'; if (!r) toast(touch ? 'Use the stick to move. The camera follows you.' : 'Use WASD to move. The camera follows you.', 4000);
}
on('mNew', () => start(false)); on('mCont', () => start(true)); on('mDays', () => go('days')); on('mSet', () => { bonus?.menu($('wO')); back = 'menu'; mode = 'menu'; $('pT').textContent = 'Settings'; $('pN').hidden = $('pM').hidden = $('pJ').hidden = true; $('pR').textContent = 'Done'; show('pause'); }); document.querySelector('[data-back]').onclick = () => go('menu');
on('bP', () => { if (stickId === null && !ptr.size) pause(); }); /* not while a thumb is steering or looking */ on('pR', resume); on('pN', () => start(false, S.lv)); on('pJ', () => setup(S.lv, 'pause')); on('pM', () => { menuScene(); go('menu'); }); on('eD', () => { menuScene(); go('days'); }); on('eN', () => setup(S.lv, 'end')); on('uB', () => { if (setBack === 'pause') { mode = 'pause'; back = 'play'; show('hud', 'pause'); } else { if (S) menuScene(); go('days'); } }); on('eF', () => { mode = 'play'; show('hud'); });
const st = save.set; for (const [i, k] of [['sM', 'music'], ['sS', 'sfx'], ['sC', 'cam']]) { $(i).value = st[k]; $(i).oninput = e => { st[k] = +e.target.value; A.setVol(st.music, st.sfx); store(); }; } $('sQ').value = st.q; $('sQ').onchange = e => { st.q = e.target.value; store(); applyQuality(); }; $('sI').checked = st.inv; $('sI').onchange = e => { st.inv = e.target.checked; store(); }; $('uG').onchange = e => { st.temper = e.target.value; store(); }; $('uR').onchange = e => { st.relax = e.target.checked; store(); }; $('uK').onchange = e => { st.keep = e.target.checked; store(); }; for (const i of ['sF', 'uF']) { $(i).checked = st.bites !== false; $(i).onchange = e => { st.bites = $('sF').checked = $('uF').checked = e.target.checked; store(); }; } $('sA').checked = st.auto !== false; $('sA').onchange = e => { st.auto = e.target.checked; store(); }; A.setVol(st.music, st.sfx);

// ---------- food games (bites.js) ----------
let bites = null;
const bitesHost = () => ({ world, scene, camera, big, cub, touch, play: (k, a) => A.play(k, a), show, fade, T: () => T, clock: () => S.clock, setMode: v => { mode = v; near = null; if (v === 'bite') $('pr').hidden = $('way').hidden = true; }, pixels: () => canvas.height, load: f => loadGLB(f, () => { }).then(g => g.scene) });

// ---------- boot ----------
(async () => {
  try {
    const got = {}; const prog = () => { $('bar').style.width = Math.min(96, Object.values(got).reduce((a, b) => a + b, 0) / TOTAL * 100) + '%'; }; const load = f => loadGLB(f, n => { got[f] = n; prog(); });
    const fonts = Promise.race([document.fonts.load('800 84px "Noto Sans"', 'ABCabc0123').catch(() => { }), wait(3500)]);
    const [kit, bears] = await Promise.all([load('kit.json'), load('bears.json'), fonts]); $('ltxt').textContent = 'Setting up Bangkok'; await wait(30);
    world = new World(scene, renderer, kit.scene, camera); const sh = { wind: world.wind }; big = new Bear(bears.scene, 'A', .95, sh, 26); cub = new Bear(bears.scene, 'B', .40, sh, 26); for (const b of [big, cub]) { b.l = new V3(); scene.add(b.root); for (const f of b.furs) f.layers.set(1); }
    act = big; fol = cub; bites = installBites(bitesHost()); bonus = installBonus({ scene, camera, renderer, api, save, store, big, cub, play: (k, a) => A.play(k, a), button: bonusButton, free: freeAt }); applyQuality(); menuScene(); tick(.016); render(); $('bar').style.width = '100%'; $('load').hidden = true; go('menu'); requestAnimationFrame(t => { last = t; frame(t); });
    window.claude?.hot?.snapshot?.(() => ({})); window.__game = { world, camera, get bonus() { return bonus; }, freeAt, api, get S() { return S; }, get zone() { return zone; }, get mode() { return mode; }, set mode(v) { mode = v; }, get act() { return act; }, big, cub, get STEPS() { return LV.steps; }, spa: () => spaS, breathe, ensure, LEVELS, tick, render, enter, begin, start, interact, bites, biteSkip: () => bites.jump(), eat, set: save.set, photo, shoot, finish, near: () => near, inp, keys, view: (y, p, d) => { camYaw = y; camPit = p; if (d) camD = d; }, snapCam, cam, hud, ending, targetPos, setClock: v => { S.clock = v; }, fw: v => { fwOn = v; }, talkNext: () => say?.(), endCut: () => $('skip').onclick?.(), low: () => { save.set.q = 'low'; applyQuality(); }, high: () => { save.set.q = 'high'; applyQuality(); } };
  } catch (e) { console.error(e); $('ltxt').textContent = 'Could not load the game. Please refresh the page. (' + (e.message || e) + ')'; }
})();
