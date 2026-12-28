import * as THREE from 'three';
import { LITE, Post, VIG, corners, packExposure, warm, glimpse } from './gpu.js';
import { Pace, firstGuess } from './pace.js';
import { paintU } from './paint.js';
import { halosOn } from './many.js';
import { DAYS, LEVELS, TALK, FOOD, REG, useFood } from './levels.js';
import { World, rnd } from './world.js';
import { adopt as adoptNature, installNature } from './nature.js';
import { openPeople } from './people.js';
import { handOver } from './crowds.js';
import { fetchModel, openModel, openFolk, ready, prefetch, breathe as slice, elsewhere } from './models.js';
import * as D from './days.js';
import { Bear, SOFT, tufts } from './actors.js';
import { canalZ } from './day2.js';
import { installBites } from './bites.js';
import { installBonus } from './bonus.js';
import { installOutfits } from './outfits.js';
import * as A from './audio.js';
import { fast, view, mark, guide, buzz, calm } from './hud.js';
import { cheer, dayDone } from './flow.js';
import { installLife } from './life.js';
import { installShots, SHOTS, MOMENTS } from './shots.js';
import { installDuo } from './duo.js';
import { next as next_, reset as newWay } from './wayfind.js';

const $ = i => document.getElementById(i), V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'bears-trip-v1';
let LV = LEVELS.L01; // level being played
const save = Object.assign({ set: { music: .6, sfx: .8, cam: 1, q: 'auto', inv: false }, done: {}, run: null }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
{ // saves from before the levels had their present names keep their stars and the open trip
  const now = k => /^\d{4}$/.test(k) ? 'L' + String(k[0] === '1' ? 1 : +k.slice(2) + 1).padStart(2, '0') : k; for (const k of Object.keys(save.done)) { const n = now(k); if (n !== k) { save.done[n] ||= save.done[k]; delete save.done[k]; } } if (save.run?.lv) save.run.lv = now(save.run.lv);
}
const OLD = { 鄭王廟: 'Wat Arun', 拉瑪八世橋: 'Rama VIII Bridge', 跨年煙火: 'New Year fireworks', 旅途隨拍: 'Travel snap' }; if (save.run && save.run.v !== 2) save.run = null; /* the trip got shorter, so old step numbers no longer fit */ save.run?.album?.forEach(p => { p.n = OLD[p.n] || p.n; });
let storeT = 0; const store = later => { clearTimeout(storeT); if (later === true) { storeT = setTimeout(store, 400); return; } try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }; // while playing the album is written a moment later, not in the frame of the tap
addEventListener('pagehide', () => store());
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');

// ---------- renderer ----------
const canvas = $('c'); let renderer;
try { /* a canvas without alpha: half covered pixels of fur must not let the page shine through */ const context = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: LITE, powerPreference: 'high-performance' }); renderer = new THREE.WebGLRenderer({ canvas, context }); if (LITE && !(context.getParameter(context.SAMPLES) > 1)) SOFT.value = .5; } catch { window.BOOT?.stop('This browser has WebGL turned off. Try another browser, or turn on hardware acceleration.'); throw new Error('no webgl'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.debug.checkShaderErrors = !window.FILES && !window.FAST; // asking every program for its log makes the phone wait; the released game does not
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .08, 3200); camera.layers.enable(1);
let post = null, Q = {}, qKey = '', world, big, cub, act, fol; const dark = corners(); scene.add(dark);
// detail per level; pr: the most pixels per point. Between that and the least the pixel ratio follows the frame rate (pace.js)
const LEVELS_Q = touch ? [{ pr: 1.35, fur: 8, sh: 1024 }, { pr: 2, fur: 12, sh: 1024 }, { pr: 2, fur: 18, sh: 2048, water: true, bloom: true }] : [{ pr: 1, fur: 8, sh: 1024 }, { pr: 1.35, fur: 12, sh: 1024, water: true, bloom: true }, { pr: 2, fur: 26, sh: 2048, water: true, bloom: true }];
const guess = firstGuess(renderer.getContext(), touch); let autoLvl = save.pace?.lvl ?? guess.lvl;
const pace = new Pace({ touch, apply: pr => { renderer.setPixelRatio(pr); resize(); }, level: d => { const l = clamp(autoLvl + d, 0, touch ? 1 : 2); if (l !== autoLvl) { autoLvl = l; save.pace = { lvl: l }; store(); applyQuality(); } }, keep: pr => { save.pace = { lvl: autoLvl, pr: +pr.toFixed(3) }; } });
function applyQuality() {
  const auto = save.set.q === 'auto', l = auto ? autoLvl : { low: 0, mid: 1, high: 2 }[save.set.q], css = innerWidth * innerHeight / 1e6; Q = LEVELS_Q[l]; const top = Math.min(devicePixelRatio, Q.pr);
  pace.on = auto; pace.set(auto ? save.pace?.pr ?? Math.sqrt(guess.mp / css) : touch && l < 2 ? Math.min(top, 1.35) : top, touch ? .8 : Math.min(.75, top), top); renderer.setPixelRatio(pace.pr);
  const sh = world.sun.shadow; world.reflect(!!Q.water); if (sh.mapSize.x !== Q.sh) { sh.mapSize.set(Q.sh, Q.sh); sh.map?.dispose(); sh.map = null; } big.setLayers(Q.fur); cub.setLayers(Q.fur); paintU.hi.value = l > 0 ? 1 : 0;
  const want = !LITE || Q.bloom ? (Q.bloom ? 2 : 1) : 0; if (want !== (post ? post.bloom ? 2 : 1 : 0)) { post?.dispose(); post = want ? new Post(renderer, want === 2, paintU.night) : null; } dark.visible = !post; halosOn(want !== 2); qKey = `${l}${want}`;
  resize();
}
function resize() { const w = innerWidth, h = innerHeight; FR = null; dirty = true; /* a new canvas is empty: draw at once, also while paused */ renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post?.setSize(canvas.width, canvas.height); if (world) world.fire.u.px.value = renderer.getPixelRatio() * h / 760; }
addEventListener('resize', resize); addEventListener('orientationchange', () => { for (const t of [120, 500]) setTimeout(() => dispatchEvent(new Event('resize')), t); });
const busy = b => b.root.visible && (b.vel.x * b.vel.x + b.vel.y * b.vel.y + b.vel.z * b.vel.z > 1e-4 || b.wave > 0 || b.eat > 0 || b.land > 0);
function render() { if (mode === 'photo' && S) { fitLens(lensNew ? -1 : lensT); lensNew = false; lensT = 0; } if (busy(big) || busy(cub) || mode === 'cut' || mode === 'spa' || mode === 'bite') world.stir = .5; world.pre(); { const px = canvas.height / 2 / Math.tan(camera.fov * Math.PI / 360); big.lod(camera, px); cub.lod(camera, px); } renderer.toneMappingExposure = packExposure(world.exposure * (world.zone_.indoor ? 1.1 : 1), world.night); post ? post.render(scene, camera) : renderer.render(scene, camera); }
// behind the dark screen: programs, textures and buffers of the place that comes next, so that nothing is left to prepare while playing
let hold = 0, lost = false, dirty = false, building = false; /* a day is being built behind the dark screen: nothing else may take the processor's time */ let joys = null; /* small chance meetings, see joys.js */ const stage = async () => { if (!S) return; joys ||= (await import('./joys.js')).installJoys({ api, save, store, free: freeAt, sing: A.sing }); await joys.ready(S.lv); };
const prepare = async () => { try { await stage(); } catch { /* then without them */ } if (!window.__hold) await warm(renderer, scene, camera, world.zone_.group, [big.root, cub.root, world.fire.pts, world.fire.low, ...(joys ? [joys.root] : []), ...duo.parts, ...world.parts().groups.slice(1)], post?.rt || null, qKey, render); };

// ---------- state ----------
let FR = null; const frR = () => FR ||= $('fr').getBoundingClientRect(); // photo frame, measured once
let mode = 'load', S = null, step = null, zone = null, camYaw = 0, camPit = .22, camD = 4.6, fov = 52, cutFn = null, back = 'menu', capture = null, boomAt = -9, fwOn = false, nextFw = 0, T = 0;
const off = new V3(), camP = new V3(), inp = { x: 0, z: 0, run: false, jump: false };
const loc = b => b.l;
const setOff = () => zone.rel ? off.copy(world.boat.position).setY(0) : off.set(zone.off?.[0] || 0, 0, zone.off?.[1] || 0);
// the page is written to only when something changed
let clkM = -1; const clockUI = () => { const m = Math.floor(S.clock) % 1440; if (m !== clkM) { clkM = m; $('clk').textContent = hhmm(m); } }, putAt = (e, x, y) => { x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2; if (e.px_ !== x) e.style.left = (e.px_ = x) + 'px'; if (e.py_ !== y) e.style.top = (e.py_ = y) + 'px'; };
const hhmm = m => { m = Math.floor(m) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const show = (...ids) => { for (const i of ['menu', 'days', 'setup', 'hud', 'pause', 'end', 'photo', 'talk', 'skip', 'spa', 'bite']) $(i).hidden = !ids.includes(i); for (const [c, k] of [['shot', 'photo'], ['relax', 'spa'], ['chat', 'talk']]) document.body.classList.toggle(c, ids.includes(k)); };
// soft: small talk that never pushes away a line that is still being read. What somebody says is read to the end: the next line waits its turn (two at most).
let toastT, lineAt = 0, lineMs = 0; const line = [], SAID = /["\u201c]|^Saved to|^Both bears|^Clink/; function toast(s, ms = 2600, soft = false) {
  const b = $('toast'), on = b.classList.contains('on'), now = performance.now(), left = lineAt + Math.min(lineMs, 700 + b.textContent.length * 38) - now; if (soft && on) return false;
  if (on && left > 250 && SAID.test(s) && SAID.test(b.textContent) && s !== b.textContent) { if (line.length > 1) line.shift(); line.push([s, ms]); clearTimeout(toastT); toastT = setTimeout(quiet, left); return true; }
  ms = Math.max(ms, Math.min(5200, 1000 + s.length * 44)); lineAt = now; lineMs = ms; b.textContent = s; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(quiet, ms); return true; }
function quiet() { const q = line.shift(); $('toast').classList.remove('on'); if (q && (mode === 'play' || mode === 'cut')) toast(...q); }
let duo = null; /* wet fur and scenes for two, see duo.js */ const PAIR = [null, null]; let film = null; // opening shots, see shots.js
const DAYNO = /^Day \d+/, premiere = id => !!film?.fresh(id), filmDay = t => (t || '').match(DAYNO)?.[0] || DAYS.find(d => d.id === S?.lv)?.d.replace(/\D*(\d+).*/, 'Day $1') || '';
function roll() { const c = LV.caps[zone.id], n = (c?.[0] || zone.label || '').replace(/^Day \d+ +/, ''), t = c?.[1] || LV.intro || ''; return film.open(zone.id, zone, n, t.replace(/^Day \d+, /, ''), filmDay(t)); }
async function fade(a, b, fn) { $('f1').textContent = a || ''; $('f2').textContent = b || ''; $('fade').classList.add('on'); await wait(260); hold++; try { pace.dark(); await fn?.(); await prepare(); } finally { hold--; } await wait(a ? 850 : 60); $('fade').classList.remove('on'); }

// the next place may not be built yet: behind the dark screen the rest of its work is done, with the loading picture when it takes longer
async function place_(id) {
  if (D.stands(id)) return true; const t = $('f2').textContent, slow = performance.now() + 600; building = true; try { await D.stand(id, p => { if (performance.now() > slow) { $('fp').hidden = false; $('fp').style.setProperty('--p', Math.round(p * 100)); } }); return true; } catch (e) { console.error(e); menuScene(); go('menu'); return false; } finally { building = false; $('fp').hidden = true; $('f2').textContent = t; }
}
function enter(id) {
  if (!D.stands(id)) D.now(id);
  film.stop(); duo.stop(); bonus?.stop(); joys?.stop(true); shore = null; for (const b of [big, cub]) { b.wet = 0; b.due = false; b.uWet.value = 0; } if (id === 'deck8') duo.soak(.85);  zone = world.zones[id]; newWay(); wayK = null; world.show(id); setOff(); const [x, y, z, r] = zone.spawn; for (const b of [big, cub]) { b.vel.set(0, 0, 0); b.root.visible = true; b.yaw = b.root.rotation.y = r; b.idle = b.job = b.jw = 0; } act.l.set(x, y, z); fol.l.set(x - Math.sin(r) * 1.3 + Math.cos(r) * .5, y, z - Math.cos(r) * 1.3 - Math.sin(r) * .5);
  camYaw = r + Math.PI; camPit = zone.pit ?? .2; /* a place may ask for a lower camera, to show a high landmark */ place(); snapCam(); for (const s of zone.stamps) s.o.visible = !S.stamps.includes(s.id); A.setMood(id, zone.water); for (const b of [big, cub]) { b.wrap(zone.sarong && !(id === 'palace' && S.step === 0)); b.lie(false); } if (zone.drive) { Object.assign(zone.drive, { x: 0, off: 0, v: 0, yaw: 0, got: 0, bump: 0 }); zone.lotus.forEach(q => { q.o.visible = true; }); zone.boat.position.set(0, 0, canalZ(0)); }
  if (id === 'boat') { world.boat.position.set(128, 0, world.berth); setOff(); place(); snapCam(); }
}
const place = () => { for (const b of [big, cub]) b.root.position.copy(b.l).add(off); };
function begin(i) {
  if (mode !== 'photo') $('keys').hidden = $('pad').hidden = false; S.step = i; step = LV.steps[i]; S.sid = step.id; stepT = 0; for (const k of step.gives || []) if (!S.eaten.includes(k)) S.eaten.push(k); if (step.at) S.clock = LV.multi ? step.at : Math.max(step.at, S.clock); if (step.zone !== zone?.id || mode === 'menu') enter(step.zone); hud(); S.tasteDone = S.tasteDone || [];
  { const t = $('task'); t.classList.remove('new'); requestAnimationFrame(() => t.classList.add('new')); } $('task').hidden = !!step.free; $('bE').hidden = !step.free; if (step.free) { guides.once('stroll', 'Go anywhere you like. Doors open by themselves.', 4600); return; } /* a walk without tasks does not touch the saved trip */
  save.run = { ...S, v: 2 }; store(true); if (i >= LV.steps.length - 3) fetchAhead(nextDay(S.lv)); // close to the end: tomorrow can start without a wait
}
function hud() { $('tt').textContent = step.task + (step.count?.length > 1 ? ` (${step.count.filter(k => S.eaten.includes(k)).length}\u00a0/\u00a0${step.count.length})` : ''); $('th').textContent = step.hint; $('loc').textContent = zone.label || ''; $('sc').textContent = `${S.stamps.length} / ${LV.stamps}`; }
// a still of the last picture over the canvas that melts away
function still_() { const c = document.createElement('canvas'), k = canvas; c.width = k.width; c.height = k.height; render(); c.getContext('2d').drawImage(k, 0, 0); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;transition:opacity .7s'; k.after(c); return () => { requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = 0; setTimeout(() => c.remove(), 800); })); }; }
async function finish() {
  const s = step; A.play('task'); if (s.by && S.clock > s.by && !st.relax) { S.late++; toast('A little late, but you made it'); } const n = LV.steps[S.step + 1]?.free ? null : LV.steps[S.step + 1]; if (s.free) return setup(S.lv, 'end'); mode = 'cut'; big.wave = cub.wave = 1.2; const stay = cheer(s, n, { scene, big, cub, zone, toast, calm: matchMedia('(prefers-reduced-motion:reduce)').matches }); if (stay) await wait(stay);
  if (s.id === 'train') await trainLeaves(world.train, 600, -7); if (s.id === 'bts') await trainLeaves(world.bts, 1250, -10.6, [16, 1.9, 9.6, 8.9]); if (s.id === 'gate') { await fly(); }
  if (s.id === 'dress') { big.wrap(true); cub.wrap(true); toast('Sarongs on. Very smart.'); }
  if (s.id === 'whale') await onDeck();
  if (s.id === 'lunch8' || s.id === 'dinner4') await mealTime(s.id === 'dinner4' ? 'Big Bear: "A restaurant that floats. Finally."' : 'Big Bear: "Diving makes everything taste better."');
  if (s.id === 'sail4') { zone.depart(); await cutscene(12.6, (k, dt) => zone.play(dt, api)); }
  if (s.quiet) { await fade(...s.quiet, () => wait(900)); }
  if (!n) { if (S.lv === 'L11' && !calm.matches) { film.moment({ at: seeA.set(2.6, 1.1, 19752.7), t: 6, push: -1.5, lift: .55, turn: .6, lens: 44, hold: 1, modes: 'play cut end' }); await wait(2600); } return ending(); } // the last page: the camera leaves the sofa slowly
  const J = n && n.zone !== s.zone && world.zones[n.zone]?.join?.[s.zone]; if (J) { // the next place is the room next door: same picture, other coordinates
    const P = [big, cub].map(b => [b.l.clone(), b.yaw, b.lying]), cy = camYaw, cp = camPit, v = still_(); begin(S.step + 1); (save.shots ||= {})[n.zone] = 1; [big, cub].forEach((b, i) => { J.p(P[i][0]); b.l.copy(P[i][0]); b.yaw = b.root.rotation.y = P[i][1] + J.yaw; b.ground = true; }); camYaw = cy + J.yaw; camPit = cp; place(); snapCam(); show('hud'); mode = 'play'; v(); return; }
  if (n && n.zone !== s.zone) { const cap = premiere(n.zone) ? ['', ''] : LV.caps[n.zone]; await fade(cap[0], cap[1], async () => { if (!await place_(n.zone)) return; begin(S.step + 1); show('hud'); }); if (!S) return; mode = 'play'; roll(); }
  else if (n) { begin(S.step + 1); show('hud'); mode = 'play'; }
}
const cutscene = (dur, fn) => new Promise(r => { let k = 0; show('skip'); cutFn = dt => { k += dt; fn(k, dt); if (k >= dur) { cutFn = null; $('skip').hidden = true; r(); } }; $('skip').onclick = () => { k = dur; }; });
// lunch on board: they sit down with their plates for a few seconds. Any touch or key goes on.
async function mealTime(line) {
  let m = null; const { lunch } = await import('./buffet.js'), was = [big, cub].map(b => [b.l.clone(), b.root.rotation.y]); $('toast').classList.remove('on'); await fade('', '', () => { m = lunch(world, zone, big, cub, off); m?.tick(0, .016, T, camera, view.w < view.h); }); if (!m) return;
  const go = () => $('skip').onclick?.(), ac = new AbortController(), o = { signal: ac.signal }; setTimeout(() => { addEventListener('pointerdown', go, o); addEventListener('keydown', go, o); }, 350); toast(line, 3800);
  await cutscene(m.t, (k, dt) => { m.tick(k, dt, T, camera, view.w < view.h); if (Math.floor(k / 1.24) !== Math.floor((k - dt) / 1.24) && k < 6) A.play('eat'); }); ac.abort();
  await fade('', '', () => { m.end(); [big, cub].forEach((b, i) => { b.l.copy(was[i][0]); b.yaw = b.root.rotation.y = was[i][1]; }); place(); snapCam(); }); show('hud');
}
async function trainLeaves(tr, oz, tz, high) { /* high: x, height, distance of the lens and the height it looks at */ big.root.visible = cub.root.visible = false; const p = tr.position; await cutscene(4.6, k => { p.x = Math.max(0, k - .8) ** 2 * 2.6; tr.userData.shut?.(Math.min(1, k / .7)); high ? camera.position.set(high[0], high[1], oz + tz + high[2]) : camera.position.set(17, 1.7, oz + tz + 10.5); camera.lookAt(high ? 4 + p.x * .5 : 8 + p.x * .35, high ? high[3] : 1.3, oz + tz); }); await fade('', '', () => { p.x = 0; tr.userData.shut?.(0); }); }
async function fly() {
  await fade('To Bangkok', 'Departing 10:05', async () => { if (!await place_('sky')) return; world.show('sky'); zone = world.zones.sky; off.set(0, 0, 1500); big.root.visible = cub.root.visible = false; }); A.setMood('sky', true);
  await cutscene(11, k => { const a = -.75 + k * .13; camera.position.set(Math.sin(a) * 44, 306 + Math.sin(k * .25) * 6, 1500 + Math.cos(a) * 44); camera.lookAt(0, 300, 1500); });
}

// ---------- dialogue and interaction ----------
let facing = null, say = null; function talk(k, done) { const [n, lines] = TALK[k]; let i = -1; mode = 'talk'; const go = () => { i++; if (i >= lines.length) { $('talk').hidden = true; document.body.classList.remove('chat'); say = null; mode = 'play'; done(); return; } $('tn').textContent = n; $('tx').textContent = lines[i]; $('talk').hidden = false; document.body.classList.add('chat'); A.play('talk'); }; sayT0 = performance.now(); say = go; $('pr').hidden = true; { const w = zone.npc?.[k]?.root.position, p = act.root.position; facing = w && Math.abs(wrap(Math.atan2(p.x - w.x, p.z - w.z) - camYaw)) > .75 ? Math.atan2(p.x - w.x, p.z - w.z) : null; } /* somebody who stands behind the lens or beside the picture: it comes round behind the bear */ go(); $('talk').focus({ preventScroll: true }); }
let sayT0 = 0; const next = () => { if (performance.now() - sayT0 > 160) say?.(); }; $('talk').onclick = next; // a double tap on Talk does not skip the first line
const NEAR = { k: 'thing', say: '', run: null }, thing = () => { const q = zone.thing(act.l); if (!q) return null; NEAR.say = q.say ? q.say() : q.label; NEAR.run = q.run; return NEAR; };
let near = null; const tmp = new V3();
function targetPos() { if (step.free) return null; if (step.count) { let b = null, d = 1e9; for (const k of step.count) if (!S.eaten.includes(k)) { const p = zone.taste[k].p, q = Math.hypot(p[0] - act.l.x, p[2] - act.l.z); if (q < d) { d = q; b = { k, p, d: q }; } } return b; } if (step.photo || step.drive) return null; const p = zone.spots[step.target]; return { k: step.target, p, d: Math.hypot(p[0] - act.l.x, p[2] - act.l.z) }; }
function interact() {
  if (mode === 'play' && zone.resting?.()) return zone.getUp(api); if (mode !== 'play' || !near) return; if (near.run) { const n = near; near = null; return n.run(api); } const k = near.k, np = near.p; near = null; if (S.eaten.includes(k)) return; act.yaw = Math.atan2(np[0] - act.l.x, np[2] - act.l.z); const face = step.count ? null : zone.npc?.[k]; if (face) { face.wai = 1.6; const w = face.root.position; act.yaw = Math.atan2(w.x - act.l.x, w.z - act.l.z); }
  if (step.count) { if (save.set.bites !== false && bites.has(S.lv, k)) { inp.x = inp.z = 0; inp.jump = false; bites.open(S.lv, k, () => { upd(); eat(k); }); } else eat(k); }
  else if (step.prompt || k === 'door') finish(); else talk(k, () => { if (step.spa) return spa(); if (k === 'buffet') { big.eat = cub.eat = 2.2; A.play('eat'); } finish(); });
}
function eat(k) {
  S.eaten.push(k); const f = zone.taste[k]; handOver(world, zone, f.p, f.items, act, act === cub ? .5 : 1); f.items.forEach(o => o.visible = false); setTimeout(() => f.items.forEach(o => o.visible = true), 9000); if (zone.verb || step.verb) { act.wave = .8; A.play('stamp'); } else { big.eat = cub.eat = 1.8; A.play('eat'); } toast(FOOD[k][1], 3400); S.clock += zone.id === 'icon' ? 14 : zone.id === 'tien' ? 25 : zone.id === 'watpho' ? 3 : 6; hud(); save.run = { ...S }; store(true); buzz(14); if (step.count.every(q => S.eaten.includes(q))) { mode = 'cut'; setTimeout(finish, 1000); }
}

// ---------- photo mode ----------
const AIM = { arun: ['Wat Arun', new V3(300, 34, -205)], bridge: ['Rama VIII Bridge', new V3(500, 66, -120)] }; let aimed = null; const aim = k => zone.aims?.[k] || AIM[k];
// half the size of each subject in metres: the lens zooms so that it fills the frame nicely from wherever the bear stands
const SIZE = { arun: 40, bridge: 62, fire: 44, chedi: 15, buddha: 13, prang: 40, giraffe: 5.2, rhino: 3.6, lion: 3.2, oldcar: 2.5, mural: 4.6, neon: 11, flowers: 3, prang3: 14, head3: 1.5, chedis3: 13, lights3: 60, glow3: 5.6, turtle: 1.05, clown: .95, octopus: .9, manta: 2.1, garden: 4.5, seahorse: .8, whale: 5, batfish: 2.4, moray: .9, wreck: 8, island8: 34, cloud: 34, stars: 3.2, bay6: 52 }, SIZES = { 'L02sunset': 40, 'L09sunset': 46, 'L10sunset': 46 };
let lens = 46, zm = 1, lensNew = false; const lv = new V3();
function fitLens(dt) { // vertical field of view for this subject, distance and frame
  const k = step?.photo, at = k && (k === 'fire' ? world.fire.lastAt : aim(k)?.[1]), size = SIZES[S.lv + k] || SIZE[k]; let want = 50;
  if (at && size) { const d = Math.max(.6, lv.copy(at).sub(camera.position).length()), r = frR(), fh = r.height / innerHeight || .6; want = 2 * Math.atan(size / d / .74 / fh) * 180 / Math.PI; }
  want = clamp(want * zm, 9, 88); lens = dt < 0 ? want : lens + (want - lens) * Math.min(1, dt * 7); fov = lens; camera.fov = lens; camera.updateProjectionMatrix();
}
function photo(on) { if (on && mode === 'play') { mode = 'photo'; if (zone.nook_ && step.photo && Math.hypot(act.l.x - zone.nook_[1][0], act.l.z - zone.nook_[1][2]) < 2.7) { const w = zone.nook_[1]; act.l.x = w[0]; act.l.z = w[2]; place(); } /* right at the window, not at the wall beside it */ hidT = T + .1; sideT = 0; show('hud', 'photo'); FR = null; guides.done('photo'); guides.drop(); $('toast').classList.remove('on'); $('task').hidden = true; zm = 1; lensNew = true; $('pr').hidden = true; camPit = -.05; fov = 46; aimAt(); $('keys').hidden = $('pad').hidden = true; $('pS').focus({ preventScroll: true }); } else if (!on && mode === 'photo') { document.body.classList.remove('shot'); aside(false); mode = 'play'; show('hud'); $('task').hidden = !!step?.free; act.yaw = act.root.rotation.y = camYaw - Math.PI; /* the camera is behind the bear again at once */ camPit = .2; fov = 52; act.root.visible = fol.root.visible = true; $('keys').hidden = $('pad').hidden = false; } }
function aimAt() { // raise the camera already facing the subject
  const a = step.photo && (aim(step.photo)?.[1] || world.fire.lastAt); if (!a) return; const p = act.root.position, x = a.x - p.x, z = a.z - p.z; camYaw = Math.atan2(-x, -z); camPit = -Math.atan2(a.y - p.y - 1.6, Math.hypot(x, z));
}
// In photo mode people right in front of the lens step aside, and three rays now and then tell whether the subject can be seen at all.
const ray = new THREE.Raycaster(); let hidT = 0, sideT = 0, hid = false; ray.layers.enableAll();
function aside(on) { const c = camera.position; for (const p of world.people) { const e = p.root.matrixWorld.elements, dx = e[12] - c.x, dz = e[14] - c.z, d = Math.hypot(dx, dz), s = on && (d < 2.3 || !!step?.photo && d < 6 && Math.abs(wrap(Math.atan2(-dx, -dz) - camYaw)) < .24); if (p.aside !== s) p.aside = s; } }
function covered(k) { const a = aim(k)?.[1]; if (!a || k === 'garden' || zone.id === 'boat') return false; const size = (SIZES[S.lv + k] || SIZE[k] || 2) * .45; ray.camera = camera; for (let i = 0; i < 3; i++) { aimV.copy(a); if (i) aimV.y += size * (i - 1.4); aimV.sub(camera.position); const d = aimV.length(); ray.set(camera.position, aimV.normalize()); ray.near = .3; ray.far = Math.max(1, d - size * 2.4 - 1); const h = ray.intersectObjects(world.parts().groups.filter(g => g.visible), true).find(q => { const m = q.object.material; if (q.object.isPoints || q.object.isSprite || m?.transparent) return false; for (let o = q.object; o; o = o.parent) if (!o.visible) return false; return true; }); if (!h) return false; } return true; }
const aimV = new V3(); function checkAim() {
  if (T > sideT) { sideT = T + .3; aside(true); }
  aimed = null; const dir = camera.getWorldDirection(tmp), v = aimV, lim = Math.max(.07, Math.atan(Math.tan(fov * Math.PI / 360) * (frR().height / innerHeight || .6)) * .62); if (zone.id === 'boat') { for (const k in AIM) { v.copy(AIM[k][1]).sub(camera.position); if (v.length() < 330 && v.normalize().angleTo(dir) < lim) aimed = k; } if (T - boomAt < 2.2 && act.l.x > -6.5 && v.copy(world.fire.lastAt).sub(camera.position).normalize().angleTo(dir) < lim * 1.5) aimed = 'fire'; }
  for (const k in zone.aims || {}) { const [, p, far] = zone.aims[k]; v.copy(p).sub(camera.position); if (v.length() < far && v.normalize().angleTo(dir) < lim) aimed = k; }
  let far = 0; const want = !aimed && zone.aims?.[step.photo]; if (want && v.copy(want[1]).sub(camera.position).length() >= want[2]) far = want[2] ? `Go closer: ${Math.round(v.length())} m, ${want[2]} m is near enough` : $('th').textContent;
  $('fr').classList.toggle('ok', !!aimed); if (!aimed) hid = false; else if (T > hidT && aimed !== 'fire') { hidT = T + .9; hid = covered(aimed); } $('fl2').textContent = aimed ? (aimed === 'fire' ? 'New Year fireworks' : aim(aimed)[0]) + (hid ? '. Something is in the way' : '') : (step.photo ? (step.photo === 'fire' && act.l.x <= -6.5) ? 'The awning is in the way. Walk to the front deck.' : far || 'Find: ' + (step.photo === 'fire' ? 'fireworks' : aim(step.photo)[0]) : '');
}
// a photo of a landmark: the lens stays on it for a moment, comes closer and wanders up, before the trip goes on
let gaze = null, lensT = 0; const skipLook = () => { if (gaze) gaze.k = 9; if (shore) shore.k = Math.max(shore.k, 3.6); };
function closer(a, go) { if (calm.matches || a === 'fire') { setTimeout(go, 600); return; } gaze = { k: 0, a, go, z: zm }; $('photo').hidden = true; }
function gazeTick(dt) {
  const q = gaze; if (!q || mode === 'pause') return; if (mode === 'menu' || !S) { gaze = null; return; } q.k += dt; if (mode !== 'photo' || q.k > 2.7) { gaze = null; q.go(); return; }
  const u = clamp((q.k - .25) / 2.1, 0, 1), e = u * u * (3 - 2 * u), at = aim(q.a)?.[1]; zm = q.z * (1 - .56 * e); if (!at || zone.sea) return; const size = SIZES[S.lv + q.a] || SIZE[q.a] || 3, x = at.x - camera.position.x, z = at.z - camera.position.z, y = at.y + size * (.62 * e - .06) - camera.position.y, m = Math.min(1, dt * 4), w = Math.atan2(-x, -z) - camYaw; camYaw += Math.atan2(Math.sin(w), Math.cos(w)) * m; camPit += (-Math.atan2(y, Math.hypot(x, z)) - camPit) * m;
}
function shoot() { if (gaze) { gaze.k = 9; return; } if (mode !== 'photo' || capture) return; const a = aimed; A.play('shutter'); buzz(25); capture = url => { const f = $('fl'); f.style.transition = 'none'; f.style.opacity = .85; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); const name = a ? (a === 'fire' ? 'New Year fireworks' : aim(a)[0]) : 'Travel snap'; S.album = S.album.filter(p => !a || p.n !== name); S.album.push({ n: name, u: url }); if (S.album.length > 6) S.album.splice(Math.max(0, S.album.findIndex(p => p.n === 'Travel snap')), 1); toast('Saved to album: ' + name); if (a && a === step.photo && !S.over) { closer(a, () => { photo(false); if (a === 'fire') { grand(); setTimeout(ending, 5200); } else finish(); }); } }; }
function grab() { // exactly what is inside the frame
  const f = frR(), kx = canvas.width / innerWidth, ky = canvas.height / innerHeight, c = document.createElement('canvas'), land = f.width > f.height; c.width = land ? 480 : 320; c.height = Math.round(c.width * f.height / f.width) || 320; c.getContext('2d').drawImage(canvas, f.left * kx, f.top * ky, f.width * kx, f.height * ky, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82);
}

// ---------- finale ----------
// The fireworks of New Year stand behind and above Wat Arun as seen from the boat: `out` metres away on the line to the tower, `side` metres to the right of it.
const fwO = {}; function over(out, side, o) { const bx = world.boat.position.x + 3, bz = world.boat.position.z, dx = 300 - bx, dz = -205 - bz, d = Math.hypot(dx, dz) || 1; return { ...o, x: bx + dx / d * out - dz / d * side, z: bz + dz / d * out + dx / d * side }; }
const fwAt = (side, y) => { const o = over(200, side, fwO); return new V3(o.x, y, o.z); };
// many at once, spread over three depths: the middle one golden, the others in every sort
function salvo(n) { for (let i = 0; i < n; i++) { const e = i % 2 ? -(i + 1 >> 1) : i >> 1, far = i > 6; world.fire.launch(over(far ? 370 : 245 + (i % 3) * 18, e * (far ? 34 : 21) + rnd(-5, 5), { h: far ? rnd(125, 165) : 122 - Math.abs(e) * 9 + rnd(-5, 5), kind: i ? [3, 0, 6, 1, 4, 2][i % 6] : 6, size: i ? rnd(2, 2.7) : 3.2, wait: i * .24, far }), () => { boomAt = T; A.play('boom', rnd(.6, 1)); }); } }
function midnight() { salvo(5); film.moment({ at: fwAt(4, 62), t: 4.4, turn: 1, lens: 44, tall: 52, lift: .5, push: 6 }); }
function grand() { nextFw = T + 1.8; salvo(10); big.wave = cub.wave = 0; film.moment({ at: fwAt(4, 62), t: 3, turn: 1, lens: 44, tall: 52, lift: .5, push: 6, hold: 1, modes: 'play cut end' }); } // the last picture of the day
async function countdown() { fwOn = 'count'; S.clock = 1439; toast('Almost midnight!', 2000); await wait(2400); for (let i = 10; i > 0; i--) { while (mode === 'pause') await wait(200); if (!S || zone.id !== 'boat') { fwOn = false; $('cnt').hidden = true; return; } $('cnt').hidden = false; $('cnt').classList.remove('ny'); $('cnt').textContent = i; A.play('count'); await wait(1000); } $('cnt').textContent = 'Happy New Year!'; $('cnt').classList.add('ny'); S.clock = 1440; fwOn = true; nextFw = T + 2.6; midnight(); A.play('task'); world.people.forEach(p => { if (p.party) p.dance = true; }); big.wave = cub.wave = 5; toast('Happy New Year!', 4000); await wait(2600); $('cnt').hidden = true; }
function ending() {
  $('eT').textContent = LV.end; $('eP').textContent = LV.next; $('eF').hidden = S.lv !== 'L01';
  if (!S || S.over) return; S.over = true; const stars = [true, S.stamps.length >= 10, S.late === 0], n = stars.filter(Boolean).length; mode = 'end'; show('end'); const star = o => `<svg class="${o ? '' : 'off'}" viewBox="0 0 24 24" fill="#d9430d"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`;
  $('st').innerHTML = stars.map(star).join(''); $('res').innerHTML = [['Tasks done', (n => `${n} / ${n}`)(LV.steps.filter(s => !s.free).length)], ['Travel stamps', `${S.stamps.length} / ${LV.stamps}`], [LV.star3?.[0] || 'On time', LV.star3 ? (S.late ? `${S.late} ${LV.star3[2]}` : LV.star3[1]) : S.late ? 'Late ' + S.late + (S.late > 1 ? ' times' : ' time') : 'Always']].map(r => `<div>${r[0]}<b>${r[1]}</b></div>`).join('');
  $('alb').replaceChildren(...S.album.slice(-6).map(p => { const f = document.createElement('figure'), i = new Image(); i.src = p.u; i.alt = p.n; f.append(i, p.n); return f; })); { const o = save.done[S.lv]; save.done[S.lv] = { stars: Math.max(n, o?.stars || 0), stamps: Math.max(S.stamps.length, o?.stamps || 0) }; } save.run = null; dayDone(S.lv, { save, S, DAYS, LEVELS, start }).focus({ preventScroll: true }); store(); $('end').scrollTop = 0;
}

// ---------- movement ----------
function move(b, dt, wx, wz, speed, jump) {
  const l = b.l, r = b === big ? .36 : .23, going = Math.hypot(wx, wz) > .1, k = Math.min(1, dt * (b.ground ? (going ? 21 : 15) : 6)); if (going && b.ground && Math.hypot(b.vel.x, b.vel.z) < .3) { b.vel.x = wx * speed * .3; b.vel.z = wz * speed * .3; } /* the first frame already takes a step */ b.vel.x += (wx * speed - b.vel.x) * k; b.vel.z += (wz * speed - b.vel.z) * k; if (going) b.yaw = Math.atan2(wx, wz);
  if (jump && b.ground) { b.vel.y = b === big ? 5.3 : 6.75; b.ground = false; A.play('jump'); } b.vel.y -= 14.5 * dt;
  const ox = l.x, oz = l.z; l.x += b.vel.x * dt; l.z += b.vel.z * dt; const RC = zone.rects, LY = zone.layer?.(l), CO = LY ? LY.cols : zone.cols; let inside = false; for (let i = 0; i < RC.length; i++) { const q = RC[i]; if (l.x > q[0] + r && l.x < q[1] - r && l.z > q[2] + r && l.z < q[3] - r) inside = true; }
  if (!inside) { const f = (x, z) => zone.rects.some(([a, c, d, e]) => x > a + r && x < c - r && z > d + r && z < e - r); if (f(l.x, oz)) l.z = oz; else if (f(ox, l.z)) l.x = ox; else { l.x = ox; l.z = oz; } }
  let caught = false, fl = LY ? LY.floor : zone.ground ? 0 : zone.floor || 0; for (let i = 0; i < CO.length; i++) { const q = CO[i], a = q[0], c = q[1], d = q[2], e = q[3], top = q[4]; if (l.x < a - r || l.x > c + r || l.z < d - r || l.z > e + r) continue; if (l.y >= top - .14) { if (l.x > a - r * .5 && l.x < c + r * .5 && l.z > d - r * .5 && l.z < e + r * .5) fl = Math.max(fl, top); } else if (c - a < .85 && e - d < .85) { // people and posts are round: a bear slides past them, and squeezes through when it stays caught between them
      if (b.jam > .7) continue; const cx = (a + c) / 2, cz = (d + e) / 2, R = Math.max(c - a, e - d) / 2 + r; let nx = l.x - cx, nz = l.z - cz, L = Math.hypot(nx, nz); if (L >= R) continue; if (L < .01) { nx = 1; nz = 0; L = 1; } nx /= L; nz /= L;
      const into = -(b.vel.x * nx + b.vel.z * nz), side = b.vel.x * -nz + b.vel.z * nx < 0 ? -1 : 1, sl = into > .4 ? into * .55 * dt * side : 0, X = cx + nx * R - nz * sl, Z = cz + nz * R + nx * sl; let ok = false; for (let j = 0; j < RC.length; j++) { const g = RC[j]; if (X > g[0] + r && X < g[1] - r && Z > g[2] + r && Z < g[3] - r) ok = true; }
      if (ok) { l.x = X; l.z = Z; } else { l.x = ox; l.z = oz; } caught = true;
    } else { const p = [l.x - (a - r), c + r - l.x, l.z - (d - r), e + r - l.z], m = Math.min(...p), i = p.indexOf(m); if (i === 0) l.x = a - r; else if (i === 1) l.x = c + r; else if (i === 2) l.z = d - r; else l.z = e + r; b.blocked = .25; } }
  if (b.jam > .7) { b.jam += dt; if (b.jam > 1.3) b.jam = 0; } else if (caught && going) { // no headway for most of a second: also when it slides to and fro
    if (!(b.jt > 0)) { b.jx = l.x; b.jz = l.z; b.jt = 0; } b.jt += dt; b.jam = 0; if (b.jt > .75) { if (Math.hypot(l.x - b.jx, l.z - b.jz) < speed * .22) b.jam = .71; b.jt = 0; } b.jc = .3; } else if (b.jc > 0) { b.jc -= dt; b.jt += dt; } else b.jt = 0;
  if (zone.hold) { zone.hold(l, r); fl = zone.ground(l.x, l.z); } /* a place with hills: its own ground and edges */
  if ((LY || zone.ground) && b.ground && l.y > fl && l.y < fl + .3 && b.vel.y <= 0) l.y = fl; /* down a slope */ l.y += b.vel.y * dt; if (LY && l.y > LY.floor + LY.head && b.vel.y > 0) { l.y = LY.floor + LY.head; b.vel.y = 0; } if (l.y <= fl) { if (!b.ground && b.vel.y < -3) { b.land = 1; A.play('step', 2); } l.y = fl; b.vel.y = 0; b.ground = true; } else if (l.y > fl + .06) b.ground = false;
  const st = Math.floor(b.ph / Math.PI); if (st !== b.st && b.ground && Math.hypot(b.vel.x, b.vel.z) > .8) { b.st = st; A.play('step', b === big ? 1 : .5); }
}
function follow(dt) {
  const L = bonus?.lead() || zone.lead?.(); if (L) { fol.going = false; move(fol, dt, L[0], L[1], L[2], L[2] && !zone.layer && fol.blocked > 0 && fol.ground && Math.random() < .1); fol.blocked = Math.max(0, (fol.blocked || 0) - dt); return; } // racing
  const D = duo.lead(); if (D) { fol.going = false; move(fol, dt, D[0], D[1], D[2], false); return; } // coming over for a scene for two
  const b = fol, dx = act.l.x - b.l.x, dz = act.l.z - b.l.z, d = Math.hypot(dx, dz), gap = 1.35; b.blocked = Math.max(0, (b.blocked || 0) - dt); if (d > 15) { b.l.copy(act.l); b.l.x -= Math.sin(act.yaw); b.l.z -= Math.cos(act.yaw); return; }
  const go = d > gap + (b.going ? 0 : .7); b.going = go; const sp = go ? clamp((d - gap) * 3.2, 1.2, inp.run ? 10 : 7.4) : 0; move(b, dt, go ? dx / d : 0, go ? dz / d : 0, sp, go && !zone.layer && b.blocked > 0 && b.ground && Math.random() < .1); if (!go && b.idle > .6) b.yaw = Math.atan2(dx, dz);
}
function swap() { if (mode !== 'play') return;[act, fol] = [fol, act]; act.wave = .7; A.play('ui'); guides.done('swap'); const n = save.seen.swaps = (save.seen.swaps || 0) + 1; if (n < 4) { toast(act === big ? 'Big Bear: runs faster' : 'Middle Bear: jumps higher', 1500); store(true); } }
function greet() { if (mode !== 'play') return; act.wave = 1.4; A.play('growl', act === big ? 1 : 2); setTimeout(() => { fol.wave = 1.2; A.play('growl', fol === big ? 1 : 2); }, 420); }

// ---------- camera ----------
function camOk(p) { const x = p.x - off.x, z = p.z - off.z; if (zone.camOk) return zone.camOk(x, p.y, z); if (zone.id === 'deck') return x < -2.35 && (p.y < 3.85 || x < -13) && Math.abs(z) < 5; if (zone.id === 'hsr') return z < 6.6 && z > -4.4 && p.y < 5.6; if (zone.id === 'lounge') return Math.abs(x) < 16.6 && z < 7.6 && z > -7.6 && p.y < 4.9; if (zone.id === 'palace') return Math.abs(x) < 37 && z < 29 && z > -31 && !(x > 12.5 && x < 35.5 && z < 14.5 && z > -27); if (zone.id === 'watpho') return Math.abs(x) < 33.4 && z > -11.6 && z < 12.7 && !(z < 2 && z > -5.3 && x > -23 && x < 26); if (zone.id === 'tien') return z < 17 && x > -59 && x < 11; if (zone.id === 'dinner') return z < 11 && (z < 3.6 || p.y < 6.2) && x > 10 && x < 38; if (zone.id === 'arun') return z < 26 && Math.abs(x) < 44; if (zone.id === 'massage') return Math.abs(x) < 5.8 && Math.abs(z) < 4.8 && p.y < 3.6; return z < 17 || p.y > 30; }
// The lens orbits a smoothed point above the bear. Turning is applied at once; only distance and lift are eased, so a finger never waits for the picture.
const look = new V3(), goal = new V3(), camLast = new V3(), camFrom = new V3(), co = new V3(), shift = new V3(), aimP = new V3(); let camR = 4.6, camSide = 0, camLift = 0, camMix = 0, spin = 0;
const pivot = o => { const p = act.root.position; return o.set(p.x, p.y + 1 + .55 * act.scale + (view.w < view.h ? .22 : 0), p.z); };
const orbit = (o, f, e, d) => { o.set(f.x + Math.sin(camYaw) * Math.cos(e) * d, f.y + Math.sin(e) * d, f.z + Math.cos(camYaw) * Math.cos(e) * d); if (zone.top) { zone.layer?.(act.l); o.y = Math.min(o.y, zone.top(o.x - off.x, o.z - off.z)); } return o; }; // under a low ceiling the lens slides along it
const lensOk = o => o.y > act.root.position.y - act.l.y + (zone.layer ? zone.layer(act.l).floor : zone.floor || 0) + .25 && camOk(o);
function reach(f, e) { const max = camD * (view.w < view.h ? 1.1 : 1); const least = zone.top ? .35 : .9; let ok = 0; for (let d = zone.top ? .35 : .7; d <= max + .01; d += zone.top ? .15 : .2) { if (!lensOk(orbit(co, f, e, d))) break; ok = d; } if (ok < .9 && !zone.top) for (let d = max; d > .9; d -= .2) if (lensOk(orbit(co, f, e, d))) return d; return ok || least; } // inside the ship: rather very near than behind a wall
function frameCam(f, dt) { // dt < 0: no easing
  const e0 = clamp(camPit, -.25, 1.15); let best = reach(f, e0), up = 0; if (best < 2.2) for (let k = .2; k <= .7 && best < 2.2; k += .15) { const r = reach(f, Math.min(1.3, e0 + k)); if (r > best + .25) { best = r; up = k; } } // in a corner the camera rises instead of pressing into the fur
  if (dt < 0) { camLift = up; camR = best; } else { camLift += (up - camLift) * (1 - Math.exp(-dt * (up > camLift ? 6 : 1.6))); const e = Math.min(1.3, e0 + camLift); best = reach(f, e); camR += (best - camR) * (1 - Math.exp(-dt * (best < camR ? 18 : 2.6))); }
  const e = Math.min(1.3, e0 + camLift); orbit(camP, f, e, camR); for (let i = 0, m = zone.top ? .35 : .9; i < (zone.top ? 30 : 12) && camR > m && !lensOk(camP); i++) { camR = Math.max(m, camR - .15); orbit(camP, f, e, camR); }
  const near = clamp((2.2 - camR) / 1, 0, 1) * act.scale * .62, tight = !lensOk(camP); let want = 0; if (near) for (const s of Math.abs(camSide) < .04 ? [sideWas, -sideWas] : [Math.sign(camSide)]) if (tight || lensOk(co.set(camP.x + Math.cos(camYaw) * near * s, camP.y + near * .3, camP.z - Math.sin(camYaw) * near * s))) { want = near * s; sideWas = s; break; } // very close: look past the shoulder, not at the hat. It never changes sides while it is there: that would be a swing
  camSide += (want - camSide) * (dt < 0 ? 1 : 1 - Math.exp(-dt * 4)); shift.set(Math.cos(camYaw) * camSide, Math.abs(camSide) * .3, -Math.sin(camYaw) * camSide); if (lensOk(co.copy(camP).add(shift)) || tight) camP.copy(co); else shift.set(0, 0, 0); zone.keepCam?.(camP, f, off);
}
let sideWas = 1, low = 0; const sightOn = () => { aimP.copy(look).addScaledVector(shift, .4); const dip = zone.dip || low; if (dip) aimP.y -= dip * (view.w < view.h ? 1 : .35) * clamp((camR - 1.6) / 2.6, 0, 1) * clamp(1.4 - camPit * 1.6, 0, 1); return aimP; }; // zone.dip: under a low ceiling the picture shows more deck and less roof; low: the same for every room with a ceiling. With the lens close behind, it looks over the hat instead
const roofed = () => zone.dip || view.w > view.h || lensOk(co.set(look.x, look.y + 2.7, look.z)) ? 0 : .55; // a ceiling close above, on a tall screen
function snapCam() { pivot(look); frameCam(look, -1); low = roofed(); camLast.copy(camP); camMix = 0; camera.position.copy(camP); camera.lookAt(sightOn()); }
let lookT = -9; // last time the player turned the camera by hand
// The camera stays behind the bear. Sideways on the stick turns the bear and the camera together, so its back is always in view;
// pulling the stick back turns the bear round once and the camera swings in behind. After a look around by hand it takes over again.
let chase = 0, turn = 0, round = null; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), way = [0, 0];
function steer(dt) { // the stick as a direction in the world: fills way with x, z
  way[0] = way[1] = 0; const m = Math.min(1, Math.hypot(inp.x, inp.z)); if (m < .08) { round = null; turn *= Math.exp(-dt * 12); return; }
  const a = Math.atan2(inp.x, -inp.z), free = T - lookT < (touch ? .7 : 1.1); chase = st.auto === false ? 0 : clamp(chase + dt * (free ? -9 : 3), 0, 1);
  if (round !== null && (Math.abs(a) < 1.8 || !chase)) round = null; if (round === null && Math.abs(a) > 2.05 && chase > .5) round = camYaw - a; // towards the lens
  let d; if (round !== null) { d = round; const q = wrap(round - camYaw); camYaw += clamp(q * (1 - Math.exp(-dt * 6)), -6 * dt, 6 * dt) * chase; turn = 0; }
  else { const b = Math.abs(a), k = clamp((b - .12) / 1.1, 0, 1), want = Math.sign(a) * k * k * (3 - 2 * k) * 2.7 * (.55 + .45 * m) * chase; turn += (want - turn) * (1 - Math.exp(-dt * 14)); camYaw -= turn * dt; d = camYaw - a * (1 - .62 * chase); }
  camPit += ((zone.pit ?? .2) - camPit) * Math.min(1, dt * 1.4) * chase; way[0] = -Math.sin(d) * m; way[1] = -Math.cos(d) * m;
}
// A bear close in front of the lens turns see-through (uSee, actors.js), closer still it is not drawn at all.
function netted() {
  for (const b of [act, fol]) { const q = b.root.position, s = b.scale, h = 1.5 * s + .15, d = Math.hypot(camP.x - q.x, camP.y - clamp(camP.y, q.y, q.y + h), camP.z - q.z); let v = clamp((d - (.55 * s + .2)) / (.75 * s + .1), 0, 1);
    if (b === big && b === fol && v > .3) { const ax = look.x - camP.x, az = look.z - camP.z, L = ax * ax + az * az || 1, k = ((q.x - camP.x) * ax + (q.z - camP.z) * az) / L; if (k > 0 && k < .86) { const e = Math.hypot(q.x - camP.x - ax * k, q.z - camP.z - az * k); v = Math.min(v, .3 + clamp((e - .4) / .35, 0, 1)); } } // Big Bear between the lens and Middle Bear
    see[b === big ? 0 : 1] = .16 + .84 * v; b.root.visible = d > .5 * s + .2; }
}
const see = [1, 1]; function net(dt) { for (let i = 0; i < 2; i++) { const b = i ? cub : big, u = b.uSee, v = mode === 'play' || mode === 'talk' ? see[i] : 1; if (u.value !== v) { u.value += (v - u.value) * Math.min(1, dt * 9); if (Math.abs(u.value - v) < .012) u.value = v; } see[i] = 1; if (b.skirt) b.skirt.visible = b.wrapped && u.value > .55; } }
function cam(dt) {
  if (facing !== null) { if (mode !== 'talk' || ptr.size) facing = null; else { const d = wrap(facing - camYaw); camYaw += clamp(d * (1 - Math.exp(-dt * 5)), -4 * dt, 4 * dt); if (Math.abs(d) < .02) facing = null; } }
  if (spin) { if (!ptr.size) camYaw += spin * dt; spin *= Math.exp(-dt * 9); if (Math.abs(spin) < .03) spin = 0; }
  if (mode === 'photo') { const h = act === big ? 1.62 : 1.05; act.root.visible = false; fol.root.visible = false; camera.position.set(act.root.position.x, act.root.position.y + h, act.root.position.z); const p = clamp(-camPit, -.6, 1.2); camera.rotation.order = 'YXZ'; camera.rotation.set(p, camYaw, 0); }
  else { if (camLast.distanceToSquared(camP) > 1e-4) { camFrom.copy(camP); camMix = 1; } /* another camera was here: glide over */ pivot(goal); { const k = 1 - Math.exp(-dt * 16); look.x += (goal.x - look.x) * k; look.z += (goal.z - look.z) * k; look.y += (goal.y - look.y) * (1 - Math.exp(-dt * 9)); } frameCam(look, dt); if (camMix > 0) { camMix = Math.max(0, camMix - dt * 2.4); camP.lerp(camFrom, camMix * camMix * (3 - 2 * camMix)); } camLast.copy(camP); camera.position.copy(camP); camera.lookAt(sightOn()); low += (roofed() - low) * (1 - Math.exp(-dt * 2)); netted(); }
  const w = innerWidth < innerHeight ? 14 : 0, g = (mode === 'photo' ? fov : 52 + clamp((3.1 - camR) / 1.6, 0, 1) * 9 /* pressed close: a wider lens */ + (calm.matches ? 0 : Math.hypot(act.vel.x, act.vel.z) * .6)) + w; if (Math.abs(camera.fov - g) > .05) { camera.fov += (g - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
}

// ---------- what a day's own mechanic can use: zone.play(dt, api) returns true when it handled the frame ----------
let bonus = null; // small random surprises, see bonus.js
const freeAt = (x, z, y = 0) => (!zone.free || zone.free(x, z)) && zone.rects.some(([a, c, d, e]) => x > a + .45 && x < c - .45 && z > d + .45 && z < e - .45) && !(zone.layer ? zone.layer({ x, y, z }).cols : zone.cols).some(([a, c, d, e, top]) => top > y + .12 && x > a - .45 && x < c + .45 && z > d - .45 && z < e + .45);
function bonusButton(label, f) { const b = $('bn'); b.hidden = !label; if (label) { b.textContent = label; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); f(); }; b.onclick = e => { if (e.detail === 0 && !b.hidden) f(); }; } }
let stepT = 0; // seconds since this task began
const api = {
  quiet: (far = 6) => { const s = save.seen || {}; return stepT > 9 && wayD > far && s.move && s.act && !$('toast').classList.contains('on') && !film.on && !step.stop; }, // nothing to read, nothing to learn, nobody to talk to
  once: (k, s, ms) => guides.once(k, s, ms),
  target: () => mode === 'play' && step ? targetPos() : null, bonusOn: () => !!bonus?.now,
  THREE, get S() { return S; }, get step() { return step; }, get zone() { return zone; }, get mode() { return mode; }, set mode(v) { mode = v; }, get act() { return act; }, get fol() { return fol; }, get big() { return big; }, get cub() { return cub; }, inp, camera, camP, look, touch, T: () => T, world: () => world,
  get yaw() { return camYaw; }, set yaw(v) { camYaw = v; }, get pitch() { return camPit; }, set pitch(v) { camPit = v; }, dragging: () => T - lookT < 1.1, off, st: save.set,
  steer: dt => { steer(dt); return way; }, finish: () => finish(), ashore: o => ashore(o), walk: (dt, posed) => walk(dt, posed), moment: s => film.moment(s), get filming() { return film.film; }, get filmFar() { return film.far; }, toast, hud, place: () => place(), play: (k, a) => A.play(k, a), clamp, hhmm, marker: () => marker(), way: (p, s) => { camera.updateMatrixWorld(); mark(camera, p, s); }, fast, view, checkAim: () => checkAim(), stamp(s) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); store(true); buzz(18); },
  swap: () => { [act, fol] = [fol, act]; }, hint: s => { if ($('th').textContent !== s) $('th').textContent = s; }, clock: () => { clockUI(); }, prompt(s) { const p = $('pr'); p.hidden = !s; if (s && p.textContent !== s) p.textContent = s; }, fade: (a, b, f) => fade(a, b, f), show,
};
// ---------- driving the longtail boat ----------
function drive(dt) {
  const D = zone.drive, b = zone.boat, go = mode === 'play'; const th = film.film ? .5 : go ? -inp.z : 0, /* the boat is already on its way while the opening shot runs beside it */ st_ = go ? inp.x : 0; const top = inp.run ? 14.5 : 10.5; D.v += ((th > .1 ? top * th : th < -.1 ? -2.5 : 0) - D.v) * Math.min(1, dt * 1.7);
  const dir = Math.atan2(canalZ(D.x + 3) - canalZ(D.x - 3), 6); D.yaw += (st_ * .95 * Math.min(1, .35 + Math.abs(D.v) / 7) + (st.auto === false ? 0 : (dir - D.yaw) * (st_ ? .25 : .9))) * dt; D.yaw = clamp(D.yaw, dir - .9, dir + .9); // the current nudges the bow downstream
  let wz = canalZ(D.x) + D.off; D.x = Math.max(-6, D.x + Math.cos(D.yaw) * D.v * dt); wz += Math.sin(D.yaw) * D.v * dt; D.off = wz - canalZ(D.x); D.bump = Math.max(0, D.bump - dt);
  if (Math.abs(D.off) > D.half) { D.off = Math.sign(D.off) * D.half; D.v *= Math.exp(-dt * 2.5); if (!D.bump && Math.abs(D.v) > 3) { D.bump = 1.2; A.play('boom', .15); toast('Mind the bank!', 1000); } }
  wz = canalZ(D.x) + D.off; b.position.set(D.x, Math.sin(T * 1.9) * .05, wz); b.rotation.set(st_ * .06 + Math.sin(T * 1.4) * .02, -D.yaw, D.v * .006);   for (const t of zone.traffic) { t.x -= t.v * dt; if (t.x < D.x - 60) t.x += 330; const q = canalZ(t.x) + t.s * (t.x > D.x + 14 ? 1 : 1.1); t.o.position.set(t.x, Math.sin(T * 1.7 + t.v) * .05, q); t.o.rotation.y = Math.PI - Math.atan2(canalZ(t.x + 2) - canalZ(t.x - 2), 4); if (!D.bump && Math.abs(t.x - D.x) < 6 && Math.abs(q - wz) < 1.9) { D.bump = 1.5; D.v *= .3; D.off -= .8; A.play('boom', .3); toast('Watch out for boats!', 1200); } }
  const near_ = (x, z, r) => { const c = Math.cos(D.yaw), s = Math.sin(D.yaw), dx = x - D.x, dz = z - wz, f = dx * c + dz * s, l = -dx * s + dz * c; return Math.abs(f) < 6 && Math.abs(l) < r; };
  for (const q of zone.lotus) { q.o.rotation.y += dt; q.o.position.y = .25 + Math.sin(T * 2 + q.x) * .08; if (q.o.visible && near_(q.x, q.z, 1.7)) { q.o.visible = false; D.got++; A.play('stamp'); $('th').textContent = `Lotus flowers: ${D.got} / ${zone.lotus.length}`; } }
  for (const s of zone.stamps) if (s.o.visible) { s.o.rotation.y += dt * 1.8; if (near_(s.x, s.z, 1.9)) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); store(); } }
  const c = Math.cos(D.yaw), s = Math.sin(D.yaw), seat = (bear, f, l) => { bear.l.set(D.x + c * f - s * l, b.position.y + .12, wz + s * f + c * l); bear.vel.set(0, 0, 0); bear.ground = true; bear.yaw = Math.PI / 2 - D.yaw; bear.root.rotation.y = bear.yaw; }; seat(big, -3.6, 0); seat(cub, 2.6, 0); place(); big.animate(dt, T); cub.animate(dt, T); big.p.armR.rotation.x = -1.1 + st_ * .3;
  zone.ride?.(D, D.x, wz); A.engine(mode === 'pause' ? 0 : .25 + Math.abs(D.v) / 12);
  S.clock = Math.max(S.clock, 870 + clamp(D.x / D.len, 0, 1) * 80);
  if (mode === 'photo') { const h = 1.7; act.root.visible = fol.root.visible = false; camera.position.set(act.root.position.x, act.root.position.y + h, act.root.position.z); camera.rotation.order = 'YXZ'; camera.rotation.set(clamp(-camPit, -.6, 1.2), camYaw, 0); }
  else { if (T - lookT > 1.1) { let d = -Math.PI / 2 - D.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * 2.4); camPit += (.17 - camPit) * Math.min(1, dt * 1.5); } const R = 10.6, e = clamp(camPit, .05, 1), f = tmp.set(D.x + c * 1.7, 1.75, 3100 + wz + s * 1.7); goal.set(f.x + Math.sin(camYaw) * Math.cos(e) * R, f.y + Math.sin(e) * R, f.z + Math.cos(camYaw) * Math.cos(e) * R); { const m = 3100 + canalZ(goal.x); const gz = goal.z; goal.z = clamp(gz, m - 5.4, m + 5.4); goal.y += Math.abs(gz - goal.z) * .8; } /* the lens stays over the water */ const k = 1 - Math.exp(-dt * 7); camP.lerp(goal, k); look.lerp(f, k); camera.position.copy(camP); camera.lookAt(look); }
  $('pr').hidden = true; near = null; world.update(dt, T, act.root.position); world.setTime(S.clock / 60); if (mode === 'photo') checkAim(); clockUI();
  if (mode !== 'play') $('way').hidden = true; else { pv.set(D.x + 45, 2.6, 3100 + canalZ(D.x + 45)); camera.updateMatrixWorld(); mark(camera, pv, Math.max(0, Math.round(D.len - D.x)) + ' m'); }
  if (D.x >= D.len && mode === 'play') { toast(`Lotus flowers: ${D.got} / ${zone.lotus.length}`); finish(); }
}
// ---------- massage: breathe out when the ring closes ----------
let spaS = null;
function spa() { mode = 'spa'; show('hud', 'spa'); $('pr').hidden = $('way').hidden = true; $('keys').hidden = $('pad').hidden = true; big.wrap(false); cub.wrap(false); big.l.set(-1.3, .2, -1.05); cub.l.set(1.3, .2, -1.7); for (const b of [big, cub]) { b.yaw = b.root.rotation.y = 0; b.lie(true); } place(); zone.npc.therapist.root.position.set(-2.4, 0, -1.8); zone.npc.therapist.dance = false; $('toast').classList.remove('on'); spaS = { n: 0, k: 0, good: 0, dur: 3, wait: 1 }; $('spT').textContent = touch ? 'Tap when the ring meets the circle' : 'Press Space when the ring meets the circle'; }
function breathe() { const q = spaS; if (!q || q.wait > 0) return; const e = Math.abs(q.k - 1); const ok = e < .13; q.good += ok ? 1 : 0; A.play(ok ? 'stamp' : 'step'); $('spT').textContent = ok ? ['Aaah.', 'Melting.', 'So good.', 'Perfect.', 'Zzz.', 'Bliss.'][q.n % 6] : q.k < 1 ? 'A little early. No rush.' : 'A little late. Just breathe.'; q.wait = 1.1; q.n++; q.k = 0; }
function spaTick(dt) {
  const q = spaS; big.animate(dt, T); cub.animate(dt, T); const t = zone.npc.therapist.p; world.update(dt, T, act.root.position); for (const p of [zone.npc.therapist, zone.helper]) { p.p.armL.rotation.x = -1.2 + Math.sin(T * 2.2) * .22; p.p.armR.rotation.x = -1.2 + Math.sin(T * 2.2 + 1.5) * .22; p.p.head.rotation.x = .35; }
  const a = Math.sin(T * .12) * .25; camera.position.set(Math.sin(a) * 3.6, 2.5, 4100 + 1.9); camera.lookAt(0, .35, 4100 - 1.9); if (Math.abs(camera.fov - 50) > .1) { camera.fov = 50 + (innerWidth < innerHeight ? 14 : 0); camera.updateProjectionMatrix(); }
  if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0 && q.n >= 6) { spaS = null; big.lie(false); cub.lie(false); $('keys').hidden = $('pad').hidden = false; S.clock = 1260; mode = 'cut'; toast(`Relaxed ${q.good} breaths out of 6`); show('hud'); setTimeout(finish, 800); return; } }
  else { q.k += dt / q.dur; if (q.k > 1.25) breathe(); } $('ring').style.transform = `scale(${q.wait > 0 ? 2.6 : 1 + (1 - q.k) * 1.6})`; $('ring').style.opacity = q.wait > 0 ? 0 : 1; $('spN').textContent = `${Math.min(6, q.n + (q.wait > 0 ? 0 : 1))} / 6`; world.setTime(S.clock / 60); clockUI();
}

// ---------- main loop ----------
let last = 0, beat = 0, hudC = null; const pv = new V3(), guides = guide({ save, store, toast });
const RATE = { hsr: .16, lounge: .55, hotel: .5, icon: .42, pier: .5 }, CAPT = { hsr: 370, lounge: 612, hotel: 1015, icon: 1138, pier: 1238 };
function tick(dt) { film.before(); play(dt); film.after(dt, mode, !!aimed); if (S && step) joys?.tick(dt); if (mode === 'play') highlight(); lensT = Math.min(.5, lensT + dt); gazeTick(dt); finder(dt); if (world.bears) net(dt); }
let litS = null, litK = ''; // the first look at a highlight, see MOMENTS in shots.js
function highlight() { const m = MOMENTS[S?.lv + step?.id]; if (!m || film.on || litS === S && litK === step.id) return; const a = aim(step.photo); if (!a || a[1].distanceTo(act.root.position) > m.near || act.l.x < (m.front ?? -1e9)) return; /* front: not from under the awning */ const p = act.root.position; if (Math.hypot(inp.x, inp.z) > .05 || act.idle < .5 || ptr.size || T - lookT < 1 || Math.abs(wrap(Math.atan2(p.x - a[1].x, p.z - a[1].z) - camYaw)) > .5) return; /* only while the player rests and has it ahead: the picture never swings round by itself */ litS = S; litK = step.id; film.moment({ ...m, at: a[1] }); }
function finder(dt) { // dark corners close in round the photo frame, a little more when the subject is in it
  const v = VIG.value, on = mode === 'photo' && !gaze, k = Math.min(1, dt * (on ? 5 : 9)); let x = .5, y = .5, z = 1, w = .34; if (on) { const r = frR(), W = view.w, H = view.h; if (r.width) { x = (r.left + r.width / 2) / W; y = 1 - (r.top + r.height / 2) / H; z = .80 / Math.hypot(r.width / W / 2, r.height / H / 2 * .86); w = aimed ? .74 : .6; } } if (Math.abs(v.w - w) + Math.abs(v.z - z) < .002) return; v.x += (x - v.x) * k; v.y += (y - v.y) * k; v.z += (z - v.z) * k; v.w += (w - v.w) * k; }
function play(dt) {
  A.special(mode === 'bite' ? 'cook' : S && mode !== 'menu' && mode !== 'end' ? zone?.guard?.on ? 'guard' : zone?.flip?.on ? 'sneak' : fwOn === true && zone?.id === 'boat' ? 'party' : step?.id === 'whale' ? 'whale' : zone?.tune || null : null);
  T += dt; outfits?.tick(dt, T); if (mode === 'play' && zone?.sea) bonus?.swim(dt); if (mode === 'wear') { room.tick(dt); return; } if (mode === 'pause' || !$('setup').hidden && S) return; const live = mode === 'play' || mode === 'photo' || mode === 'talk';
  if (mode === 'bite') { bites.tick(dt); return; }
  if (cutFn) { cutFn(dt); world.update(dt, T, camera.position); if (zone.id === 'hsr') world.setTime(S.clock / 60); return; }
  if (mode === 'menu') { world.update(dt, T, big.root.position); for (const b of [big, cub]) { if (!b.ground) { b.vel.y -= 14.5 * dt; b.l.y += b.vel.y * dt; if (b.l.y <= 0) { b.land = 1; b.l.y = b.vel.y = 0; b.ground = true; } } b.free = true; b.look = null; } place(); big.animate(dt, T); cub.animate(dt, T);
    /* a slow arc round the two of them: the city slides past behind, the lens rises and sinks like a breath */ const port = view.w < view.h, low = view.h <= 460, q = calm.matches ? 0 : 1, a = q * Math.sin(T * .11), b = q * Math.sin(T * .067 + 1.2), cx = port ? 262.95 : low ? 262.9 : 261.7; camera.position.set(cx - .3 + a * (port ? 1.5 : 2.3), 1.32 + b * .32, (port ? 5.1 : low ? 4.9 : 3.9) - Math.abs(a) * .35); camera.lookAt(cx + a * .25, (port ? 1.35 : low ? 1.05 : 1.5) + b * .06, -.8); return; }
  if (!S || !step) return;
  if (zone.id === 'boat') { world.fire.front = world.boat.position; const b = world.boat.position, lim = S.step < 11 ? 262 : S.step === 11 ? 330 : 372, sp = b.x < lim ? 5.2 * Math.min(1, (lim - b.x) / 12 + .06) : 0; b.x += sp * dt; b.z += (-62 - b.z) * Math.min(1, dt * .07); b.y = Math.sin(T * .8) * .05; if (!fwOn) S.clock = Math.max(S.clock, Math.min(1430, 1245 + (b.x - 128) / 287 * 185)); setOff(); if (step.photo === 'fire' && !fwOn && live) countdown(); }
  else if (live && mode !== 'talk' && !film.film && !step.free) S.clock = Math.min(S.clock + dt * (RATE[zone.id] || zone.rate || .4), CAPT[zone.id] || zone.capT || 1439);
  if (fwOn === true && T > nextFw) { nextFw = T + rnd(.35, .95); const r = rnd(), n = r > .82 ? 3 : 1; for (let i = 0; i < n; i++) world.fire.launch(over(rnd(225, 285), rnd(-62, 62), { h: rnd(82, 132), size: rnd(1.8, 2.7) }), () => { boomAt = T; A.play('boom', rnd(.5, 1)); }); /* layers: small ones over the river beside the tower, pale ones far behind */ if (r < .3) world.fire.launch(over(rnd(110, 140), rnd(28, 60) * (r < .15 ? -1 : 1), { h: rnd(24, 44), size: .62, kind: r < .15 ? 0 : 5, far: 1 })); else if (r < .6) world.fire.launch(over(rnd(350, 420), rnd(-180, 180), { h: rnd(100, 170), size: 1.8, far: 1 })); A.play('launch'); }
  if (mode === 'play' && !film.film) { const f = zone.flip?.on || zone.guard?.on; stepT += dt; guides.tick(dt, { step, S, near, dist: wayD, moving: Math.hypot(inp.x, inp.z) > .15, run: inp.run, dive: !!zone.sea, busy: f || step.stop || step.glow || step.signs, solo: !!zone.drive }); const c = (zone.drive || step.zone === 'safari' && step.id !== 'jeep' ? 'ride' : '') + (step.photo ? ' snap' : ''); if (c !== hudC) { $('hud').classList.remove('ride', 'snap'); for (const k of c.split(' ')) if (k) $('hud').classList.add(k); hudC = c; } }
  if (shore) return shoreTick(dt); if (mode === 'spa') return spaTick(dt); if (zone.drive) return drive(dt); if (zone.play && zone.play(dt, api)) { world.stir = .5; return; } // a day's own mechanic may move anything: shadows every frame
  walk(dt);
}
// what catches a bear's eye: a stamp, the person or dish it is sent to, now and then the other bear
const seeA = new V3(), seeB = new V3(); let seeT = 0, seeN = 0;
function notice(dt) {
  if ((seeT -= dt) > 0) return; seeT = .3; seeN++; for (const [b, o, v] of EYES) { let q = 6.5, hit = false; b.look = null;
    for (const s of zone.stamps) if (s.o.visible) { const e = Math.hypot(s.x - b.l.x, s.z - b.l.z); if (e < q) { q = e; hit = true; v.set(s.x, s.y + .75, s.z); } }
    if (!hit && !step.photo && !step.drive && zone.spots && (step.count || zone.spots[step.target])) { const t = targetPos(); if (t && Math.hypot(t.p[0] - b.l.x, t.p[2] - b.l.z) < 6.5) { hit = true; const w = !step.count && zone.npc?.[t.k]?.root.position; w ? v.set(w.x, (t.p[1] || 0) + 1.35, w.z) : v.set(t.p[0], (t.p[1] || 0) + .8, t.p[2]); } }
    if (!hit && b.idle > 1 && (seeN + (b === big ? 7 : 0)) % 20 < 7 && Math.hypot(o.l.x - b.l.x, o.l.z - b.l.z) < 4) { hit = true; v.set(o.l.x, o.l.y + 1.3 * o.scale, o.l.z); }
    if (hit) b.look = v.add(off); }
}
// what the two do when nobody steers: dance at the party, lean on each other at a sunset, a lift to see a landmark, else share a snack
let pairN = 0; function together(at) {
  at.set(0, 0, 0); if (zone.id === 'boat') { if (!step.photo || fwOn === true) return 'dance'; } const a = step.photo && step.photo !== 'fire' && aim(step.photo); if (a) at.copy(a[1]).sub(act.root.position).setY(0); if (a && /sunset|golden/.test(step.id)) return 'lean';
  pairN++; if (a && pairN % 3) return 'lift'; if (zone.indoor || zone.sea) return 'snack'; return pairN % 2 ? 'snack' : 'lift';
}
// a short stay beside the water after a swim: the scene has its own camera, the bears shake themselves dry, then the step is done
let shore = null; const shA = new V3(), shB = new V3();
function ashore(o, then = finish) { mode = 'cut'; $('way').hidden = $('pr').hidden = true; show('hud'); shore = { ...o, k: 0, then }; big.vel.set(0, 0, 0); cub.vel.set(0, 0, 0); for (const [b, p] of [[big, o.big], [cub, o.cub]]) { b.l.set(p[0], o.y, p[1]); b.ground = true; b.lying = false; b.root.visible = true; b.root.rotation.set(0, o.yaw, 0); b.yaw = o.yaw; b.idle = 1; b.job = b.jw = b.wave = b.eat = 0; } duo.soak(1); place(); }
function shoreTick(dt) {
  const s = shore; s.k += dt; big.free = cub.free = true; big.look = cub.look = null; place(); big.animate(dt, T); cub.animate(dt, T); duo.tick(dt, T, false, act, fol, together, false); const u = Math.min(1, s.k / 3.6), e = u * u * (3 - 2 * u), port = view.w < view.h; shA.set(...s.eye).add(off); shB.set(...s.to).add(off); shA.lerp(shB, e * .14 - (port ? .12 : 0)); camera.rotation.order = 'XYZ'; camera.position.copy(shA); camera.lookAt(shB); const f = port ? 58 : 46; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  world.update(dt, T, big.root.position); world.setTime(S.clock / 60); clockUI(); if (s.k > 3.8 && s.then) { const f = s.then; s.then = null; f(); } // the picture stays until the next place is there
}
const onDeck = () => new Promise(ok => { // after the last dive on the live-aboard
  fade('', '', async () => { if (!await place_('deck')) return; enter('deck'); for (const b of [big, cub]) b.gear({ land: false }); ashore({ big: [-9.9, -.35], cub: [-10.9, .55], yaw: -Math.PI / 2, eye: [-13.9, 3.1, .15], to: [-10.1, 1.95, .1], y: 1.3 }, ok); });
});
const EYES = [[null, null, seeA], [null, null, seeB]];
function walk(dt, posed = false) { // posed: the scene puts the bears into a pose of its own, so no idle acts
  let x = 0, z = 0; if (mode === 'play') { steer(dt); x = way[0]; z = way[1]; }
  const push = touch ? clamp((Math.hypot(inp.x, inp.z) - .72) / .28, 0, 1) : 0; /* the last quarter of the stick goes from walk to jog */ move(act, dt, x, z, act === big ? (inp.run ? 8.8 : 3.7 + 2.7 * push) : (inp.run ? 7.6 : 3.4 + 2.2 * push), mode === 'play' && inp.jump); inp.jump = false; follow(dt); place(); { const d = act.yaw - act.root.rotation.y; act.root.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 9); } bonus?.tick(dt); if (!posed && !zone.fa && !zone.pool?.on) { big.free = cub.free = true; EYES[0][0] = EYES[1][1] = big; EYES[0][1] = EYES[1][0] = cub; notice(dt); } else big.look = cub.look = null; big.animate(dt, T); cub.animate(dt, T); duo.tick(dt, T, mode === 'play' && !posed && !zone.fa && !zone.pool?.on && !film.film && !bonus?.lead() && !api.joy && act.idle > .05 && !inp.jump, act, fol, together, !!zone.sea);
  for (const s of zone.stamps) if (s.o.visible) { s.o.rotation.y += dt * 1.8; s.o.position.y = s.y + .72 + Math.sin(T * 2.4 + s.x) * .08; for (const b of [act, fol]) if (Math.hypot(b.l.x - s.x, b.l.z - s.z) < .95 && Math.abs(b.l.y - s.y) < .75) { s.o.visible = false; S.stamps.push(s.id); (save.found ||= {})[S.lv] = [...S.stamps]; A.play('stamp'); toast(`Travel stamp found  ${S.stamps.length} / ${LV.stamps}`); hud(); save.run = { ...S }; store(true); buzz(18); break; } }
  near = null; if (mode === 'play') { const t = targetPos(); if (t && t.d < 2.7 && !(zone.layer && (Math.abs(t.p[1] - act.l.y) > 1.5 || zone.via && zone.via(t.p) !== t.p))) near = t; if (!near && zone.thing && !film.film) near = thing(); } const pr = $('pr'); if (!!near === pr.hidden) { pr.hidden = !near; } if (near) { const s = (touch ? '' : 'E  ') + (near.run ? near.say : step.prompt ? step.prompt : step.count ? (step.verb || zone.verb || 'Try the') + ' ' + FOOD[near.k][0] : near.k === 'door' ? 'Board train' : near.k === 'buffet' ? 'Get food' : 'Talk'); if (pr.textContent !== s) pr.textContent = s; }
  cam(dt); world.update(dt, T, act.root.position); world.setTime(S.clock / 60); if (mode === 'photo') checkAim(); marker(); clockUI();
}
let wayD = 1e9, wayK = null, wayAt = 0; const wv = new V3(), FIRE = { at: null, n: 'Fireworks', d: 99 }, FRONT = { k: 'front', p: [3, 3.42, 1], d: 0, n: 'Front deck' };
// what the marker stands for. Of several goals it keeps the one it has until another is clearly nearer, so it does not flit about.
function goalNow() {
  if (step.photo === 'fire') { if (act.l.x < 1) { FRONT.n = 'Front deck'; FRONT.p = [3, zone.floor, 1]; FRONT.d = Math.hypot(FRONT.p[0] - act.l.x, FRONT.p[2] - act.l.z); return FRONT; } if (fwOn !== true) return null; FIRE.at ||= new V3(); FIRE.at.copy(fwAt(4, 62)); return FIRE; }
  if (step.photo) { const a = aim(step.photo), w = a && a[2] === 0 && zone.nook_; if (w) { FRONT.n = w[0]; FRONT.p = w[1]; FRONT.d = Math.hypot(w[1][0] - act.l.x, w[1][2] - act.l.z); return FRONT; } /* the right window first */ return a ? { at: a[1], n: a[0], far: a[2], d: Math.hypot(a[1].x - act.root.position.x, a[1].z - act.root.position.z) } : null; }
  const t = targetPos(); if (!t || !step.count) return t; if (wayK && t.k !== wayK && step.count.includes(wayK) && !S.eaten.includes(wayK) && zone.taste[wayK]) { const p = zone.taste[wayK].p, d = Math.hypot(p[0] - act.l.x, p[2] - act.l.z); if (t.d > 2.7 && t.d > d * .7) return { k: wayK, p, d }; } wayK = t.k; return t;
}
const AP = [0, 0, 0];
function marker() {
  const t = mode === 'play' ? goalNow() : null; wayD = t ? t.d : 1e9; if (!t || (!t.at && t !== FRONT && t.d < 2.7)) { $('way').hidden = true; wayAt = 0; return; }
  let lead = null; if (!t.at) { const v = zone.via ? zone.via(t.p) : t.p; if (v !== t.p) lead = v; else lead = next_(zone, act.l, t.p, step.id + t.k); } else if (t.far && t.d > t.far * .9) { lead = zone.track_?.(); if (!lead) { AP[0] = t.at.x - off.x; AP[2] = t.at.z - off.z; AP[1] = act.l.y; lead = next_(zone, act.l, AP, step.id); } }
  if (lead) pv.set(lead[0], lead[1] + 1.7, lead[2]).add(off); else if (t.at) pv.copy(t.at); else pv.set(t.p[0], t.p[1] + 2.5, t.p[2]).add(off);
  if (wayAt === step.id && lead) { wv.lerp(pv, .14); pv.copy(wv); } else wv.copy(pv); wayAt = lead ? step.id : 0; /* round a corner it glides, it does not jump */
  camera.updateMatrixWorld(); mark(camera, pv, (t.n ? t.n + '\n' : '') + Math.round(t.d) + ' m');
}
// how long a picture may stay: the menu moves gently and is content with 30 a second, behind a full page of text nearly nothing is needed, and a paused game is a still
const lazy = () => dirty ? 0 : mode === 'pause' ? 700 : mode === 'menu' ? !$('days').hidden || !$('setup').hidden ? 160 : 32 : 0;
// the rest of the day is built beside the game, only where nobody can feel it: a little while something moves, more while the bears stand and wait, all of it in a pause
let unmoved = 0, restT = 0; // for how long nobody has steered, looked round or swum
const spare = () => { if (mode === 'pause') return 200; if (mode === 'photo' || gaze || capture) return 0; if (mode === 'talk') return 28; const n = performance.now(), v = act.vel; if (mode !== 'play' || film.film || ptr.size || stickId !== null || Math.abs(spin) >= .01 || Object.keys(keys).length || v.x * v.x + v.z * v.z > .09) unmoved = 0; else unmoved += Math.min(100, n - restT); restT = n; return unmoved > 5000 ? 45 : unmoved > 1200 ? 15 : 5; };
function frame(ms) {
  requestAnimationFrame(frame); pace.beat((ms - beat) / 1000 || 0); beat = ms; if (ms - last < lazy() - 4) return; if (pace.skip(ms)) return;
  const raw = (ms - last) / 1000 || 0, dt = Math.min(raw, .05); last = ms; if (window.__hold || lost || building) return; tick(dt); if (hold) return; dirty = false; render(); if (D.left()) { const ms = spare(); D.idle(ms, unmoved > 5000); } if (capture) { const f = capture; capture = null; f(grab()); }
  if (mode === 'play' || mode === 'bite') pace.frame(raw, act.idle > .3 || mode === 'bite');
}

// ---------- input ----------
const keys = {}; const upd = () => { inp.x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); inp.z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); inp.run = !!(keys.ShiftLeft || keys.ShiftRight || sprint); };
let sprint = false; const setRun = on => { sprint = on; $('bR').setAttribute('aria-pressed', on); upd2(); if (on) guides.done('run'); }, upd2 = () => { inp.run = !!(keys.ShiftLeft || keys.ShiftRight || sprint); };
addEventListener('keydown', e => {
  if (e.target.matches?.('input,select')) return; if (['menu', 'end', 'load', 'wear'].includes(mode)) { if (e.code === 'Escape' && !$('days').hidden) go('menu'); return; } if (/Arrow|Space/.test(e.code) && mode !== 'pause') e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; upd(); if (film.skip() && !/Key[WASD]|Arrow|Shift/.test(e.code)) return; if (mode === 'bite') { bites.key(e.code, true); return; }
  if (mode === 'spa') { if (['Space', 'KeyE', 'Enter'].includes(e.code)) breathe(); return; }
  if (mode === 'talk') { if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); say?.(); } return; } if (mode === 'photo') { if (['Space', 'KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); shoot(); } if (['KeyF', 'Escape'].includes(e.code)) photo(false); return; }
  ({ Space: () => inp.jump = true, KeyE: interact, KeyQ: swap, KeyF: () => photo(true), KeyB: greet, KeyR: () => setRun(!sprint), Escape: () => mode === 'pause' ? resume() : pause(), KeyP: () => mode === 'pause' ? resume() : pause() })[e.code]?.();
}); addEventListener('keyup', e => { delete keys[e.code]; upd(); if (mode === 'bite') bites.key(e.code, false); }); addEventListener('blur', () => { if (matchMedia('(pointer: coarse)').matches) return; /* phone browsers lose focus for a moment during a swipe: that is no reason to stop */ for (const k in keys) delete keys[k]; upd(); setTimeout(() => { if (mode === 'play' && S && !document.hasFocus()) pause(); }, 400); });
// really leaving the page always pauses; a finger that was down is forgotten
document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(() => { if (!document.hidden) return; letGo(); ptr.clear(); if (mode === 'play' && S) pause(); }, 700); });
document.addEventListener('visibilitychange', () => A.suspend(document.hidden));
for (const k of ['touchstart', 'touchmove']) document.addEventListener(k, e => { if (e.cancelable && !$('hud').hidden && $('pause').hidden && (k === 'touchmove' || e.target === canvas || e.target.closest?.('#pad') && !e.target.closest('button'))) e.preventDefault(); }, { passive: false }); // no long-press menus or page swipes while steering
const ptr = new Map(); let stickId = null, pinch = 0, sx = 0, sy = 0, hx = 0, hy = 0, moveT = 0; const stick = $('stick'), nub = stick.firstElementChild, REACH = 54, DEAD = 7;
// the stick appears where the thumb lands; its resting place is measured only when the screen changes, never while a finger moves
const rest = () => { if (stick.offsetWidth) { hx = stick.offsetLeft + stick.offsetWidth / 2; hy = stick.offsetTop + stick.offsetHeight / 2; } }; new ResizeObserver(rest).observe($('pad'));
function press(e) {
  canvas.setPointerCapture(e.pointerId); film.skip(); skipLook(); if (mode === 'talk') return next();
  if (e.pointerType !== 'mouse' && mode !== 'photo' && stickId === null && e.clientX < view.w * .45 && e.clientY > view.h * (view.w < view.h ? .38 : .25)) { stickId = e.pointerId; sx = e.clientX; sy = e.clientY; inp.x = inp.z = 0; if (!hx) rest(); stick.classList.add('on'); stick.style.transform = `translate3d(${sx - hx}px,${sy - hy}px,0)`; return; }
  spin = 0; ptr.set(e.pointerId, [e.clientX, e.clientY]);
}
canvas.addEventListener('pointerdown', press); $('fade').addEventListener('pointerdown', press); // a thumb that is already down when a scene opens just keeps steering
function stickMove(e) {
  let dx = e.clientX - sx, dy = e.clientY - sy, l = Math.hypot(dx, dy); if (l > REACH * 1.3) { const k = 1 - REACH * 1.3 / l; sx += dx * k; sy += dy * k; dx -= dx * k; dy -= dy * k; l = REACH * 1.3; stick.style.transform = `translate3d(${sx - hx}px,${sy - hy}px,0)`; } // the base follows a thumb that wanders off
  const m = clamp((l - DEAD) / (REACH - DEAD), 0, 1), k = l ? m / l : 0; inp.x = dx * k; inp.z = dy * k; const n = Math.min(1, 44 / (l || 1)); nub.style.transform = `translate3d(${dx * n}px,${dy * n}px,0)`;
}
for (const k of ['touchend', 'touchcancel']) document.addEventListener(k, e => { if (!e.touches.length) ptr.clear(); }, { passive: true }); // a finger the app took away must not keep the camera waiting
const letGo = () => { stickId = null; inp.x = inp.z = 0; nub.style.transform = stick.style.transform = ''; stick.classList.remove('on'); };
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stickId) return stickMove(e); const p = ptr.get(e.pointerId); if (!p) return;
  if (ptr.size === 2) { const o = [...ptr.entries()].find(q => q[0] !== e.pointerId)[1], d = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (pinch) zoom((pinch - d) * .01); pinch = d; spin = 0; }
  else { const f = save.set.cam * (mode === 'photo' ? .6 * fov / 46 : 1), t = e.pointerType !== 'mouse', dx = e.clientX - p[0], d = -dx * (t ? .0078 : .0052) * f; lookT = T; camYaw += d; camPit = clamp(camPit + (e.clientY - p[1]) * (t ? .006 : .0052) * f * (save.set.inv ? -1 : 1), mode === 'photo' ? -1.2 : -.2, mode === 'photo' ? .6 : 1.1); const dt = Math.max(4, e.timeStamp - moveT); moveT = e.timeStamp; if (t && mode === 'play' && !calm.matches) spin += (clamp(d / dt * 1000, -6, 6) - spin) * .5; if (Math.abs(dx) > 6) guides.done('look'); }
  p[0] = e.clientX; p[1] = e.clientY;
});
const up = e => { if (e.pointerId === stickId) letGo(); if (ptr.delete(e.pointerId) && e.timeStamp - moveT > 50) spin = 0; pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const zoom = d => { if (mode === 'photo') zm = clamp(zm * (1 + d * .16), .35, 1.9); else camD = clamp(camD + d, 2.4, 8); }; canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.sign(e.deltaY) * .4); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
const on = (i, f) => $(i).addEventListener('click', () => { A.initAudio(); A.play('ui'); f(); $(i).blur(); });
on('pr', interact); on('bE', () => { if (mode === 'play') { photo(false); finish(); } }); on('bR', () => setRun(!sprint)); on('bQ', swap); on('bF', () => photo(true)); on('bB', greet); $('bJ').addEventListener('click', () => { inp.jump = true; }); for (const i of ['pr', 'bR', 'bQ', 'bF', 'bB', 'bJ', 'pX', 'pS', 'talk']) fast(i); fast('spa', 0); $('talk').addEventListener('contextmenu', e => e.preventDefault()); on('spa', breathe); on('pX', () => photo(false)); on('pS', shoot);

// ---------- screens ----------
function pause() { if (!['play', 'photo'].includes(mode)) return; photo(false); mode = 'pause'; back = 'play';  $('pT').textContent = 'Paused'; $('pN').hidden = $('pM').hidden = $('pJ').hidden = false; $('pR').textContent = 'Resume'; show('hud', 'pause'); $('pR').focus(); }
function resume() { store(); if (back === 'menu') { mode = 'menu'; go('menu'); } else { mode = 'play'; show('hud'); } }
function menuScene() { S = null; joys?.stop(true); step = null; fwOn = false; $('cnt').hidden = true; zone = world.zones.pier; world.show('pier'); off.set(0, 0, 0); act = big; fol = cub; world.light([[260.4, 2.7, 4.4, 7.5], [265, 2.2, 3.4, 5]]); big.l.set(262.1, 0, 0); cub.l.set(263.35, 0, .25); for (const b of [big, cub]) { b.vel.set(0, 0, 0); b.ground = true; b.root.visible = true; } big.yaw = .12; cub.yaw = -.18; place(); world.setTime(18.12, true); camera.fov = innerWidth < innerHeight ? 62 : 50; camera.updateProjectionMatrix(); }
function go(s) { mode = 'menu'; show(s); if (s === 'menu') { $('mCont').hidden = !save.run; $('mNew').textContent = save.run ? 'Start over' : 'Start trip'; $('mNew').classList.toggle('alt', !!save.run); (save.run ? $('mCont') : $('mNew')).focus({ preventScroll: true }); } if (s === 'days') days(); }
const freeWalks = id => (LEVELS[id]?.chapters || []).filter(c => LEVELS[id].steps[c[0]]?.free); // chapters without tasks
function days() { $('dl').innerHTML = DAYS.map(d => { const r = save.done[d.id]; return `<${d.open ? 'button' : 'div'} class="day ${d.open ? 'go' : 'lock'}" ${d.open ? `data-go="${d.id}"` : ''}><b>${d.d}</b><span><strong>${d.title}</strong><em>${d.place}</em>${d.plan.join('<br>')}<br><u>${d.open ? (r ? `Complete: ${r.stars} of 3 stars, ${r.stamps} / ${LEVELS[d.id]?.stamps} stamps` : 'Ready to play') : 'Coming soon'}</u></span></${d.open ? 'button' : 'div'}>` + freeWalks(d.id).map(([i, n, , note]) => `<button class="day go walk" data-walk="${d.id},${i}"><b>Free<small>walk</small></b><span><strong>${n}</strong>${note}<br><u>Go on board</u></span></button>`).join(''); }).join(''); $('dl').querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { A.initAudio(); setup(b.dataset.go, 'days'); }; }); $('dl').querySelectorAll('[data-walk]').forEach(b => { const [id, i] = b.dataset.walk.split(','); b.onclick = () => { A.initAudio(); A.play('ui'); start(false, id, +i); }; }); }
let setLv = 'L01', setBack = 'days';
function setup(id, from) { // choose where in the day to begin, and how strict the day is
  setLv = id; setBack = from; const d = DAYS.find(q => q.id === id); if (from !== 'pause') mode = 'menu'; show('setup'); $('uT').textContent = `${d.d}  ${d.title}`; $('uR').checked = !!st.relax; $('uGl').hidden = id !== 'L06'; $('uG').value = st.temper || 'normal'; $('uK').checked = st.keep !== false; $('uF').checked = st.bites !== false; const f = save.found?.[id]?.length || 0; $('uN').textContent = `${f} / ${LEVELS[id].stamps} found`;
  const W = freeWalks(id); $('uL').replaceChildren(...[...W, ...LEVELS[id].chapters.filter(c => !W.includes(c))].map(([i, n, t, note]) => { const b = document.createElement('button'), w = LEVELS[id].steps[i].free; b.className = w ? 'chap walk' : 'chap'; b.innerHTML = `<b>${w ? 'Free' : t}</b><span><strong>${n}</strong>${note}</span>`; b.onclick = () => { A.initAudio(); A.play('ui'); start(false, id, i); }; return b; })); $('uL').firstChild.focus({ preventScroll: true });
}
// ---------- loading a day ----------
const goodLine = () => { const c = navigator.connection; return !c || !(c.saveData || /2g|3g/.test(c.effectiveType || '')); }; // Safari does not say, so it counts as good
const nextDay = id => DAYS.filter(d => d.open)[DAYS.filter(d => d.open).findIndex(d => d.id === String(id)) + 1]?.id;
const fetchAhead = id => { if (id && goodLine()) D.ahead(String(id)); };
// while the bears are playing: on wifi (or where the browser does not say) tomorrow's files come one by one into the browser's store
const wifi = () => { const c = navigator.connection; return goodLine() && (!c?.type || c.type === 'wifi' || c.type === 'ethernet'); }; let storedFor = ''; setInterval(() => { if (!S || mode !== 'play' || storedFor === S.lv || document.hidden || !wifi()) return; const lv = storedFor = S.lv, n = nextDay(lv); if (n) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => D.store(String(n), () => S?.lv === lv && wifi())), 20000); }, 9000);
const TIPS = ['Tip: Middle Bear jumps higher, Big Bear runs faster.', 'Tip: every day hides a few travel stamps.', 'Tip: wave at people. Some wave back.', 'Tip: photos fill the album at the end of the day.', 'Tip: you can start from any scene in Choose a day.'];
function park() { S = null; step = null; fwOn = false; zone = world.zones.pier; world.show('pier'); off.set(0, 0, 0); } // nothing of the old day may be on show while it is taken down
async function ensure(id, at) { // the scenes of day id, built when it starts as far as place `at`; the day before it makes room
  id = String(id); const t = $('f2').textContent; let shown = -1; const slow = performance.now() + 700, pct = p => { const n = Math.min(99, Math.round(p * 100)); if (n !== shown && performance.now() > slow) { $('f2').textContent = `Loading this day  ${n}%`; $('fp').hidden = false; $('fp').style.setProperty('--p', n); shown = n; } if ($('f3').textContent === '' && performance.now() > slow) $('f3').textContent = TIPS[Math.random() * TIPS.length | 0]; };
  building = true; try { for (;;) try { if (!folkHere) { D.ahead(id); await folk(); } await D.open(id, pct, park, at); break; } catch (e) { console.warn(e); if (await outdated()) return new Promise(() => { }); if (e.broken || !await askRetry()) throw new Error('back to the menu'); } } finally { building = false; }
  $('f2').textContent = t; $('f3').textContent = ''; $('fp').hidden = true; world.reflect(Q.water);
}
// a page left open over a release asks for files that have changed since: start afresh with the new version
const outdated = async () => { if (!window.FILES) return false; try { const v = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json(); if (v.build === BUILD) return false; location.replace(location.pathname + '?v=' + v.build); return true; } catch { return false; } };
const askRetry = () => new Promise(done => { const box = $('f4'), t = $('f2').textContent; $('f3').textContent = ''; $('fp').hidden = true; $('f2').textContent = navigator.onLine === false ? 'You are offline. This day is not on your phone yet.' : 'The download stopped. Nothing is lost.'; box.hidden = false; const go = v => () => { box.hidden = true; $('f2').textContent = t; removeEventListener('online', yes); done(v); }, yes = go(true); $('f4y').onclick = yes; $('f4n').onclick = go(false); addEventListener('online', yes); });
async function start(cont, id = 'L01', at = 0) {
  bites.abort();
  if (mode === 'spa') { spaS = null; big.lie(false); cub.lie(false); } $('keys').hidden = $('pad').hidden = false;
  mode = 'cut'; const r = cont && save.run; if (r) id = save.run.lv || 'L01'; id = String(id); LV = LEVELS[id]; useFood(id); const ch = LV.chapters.find(c => c[0] === at), kept = st.keep !== false ? [...(save.found?.[id] || [])] : [];
  const f = { v: 2, lv: id, step: at, clock: 0, stamps: kept, eaten: LV.steps[at]?.free ? [] : LV.steps.slice(0, at).flatMap(s => s.count || []), album: [], late: 0, over: false };
  let failed = false; await fade(r ? 'Continue' : at ? ch?.[1] || LV.day : LV.day, r ? '' : at ? ch?.[2] || '' : LV.intro, async () => { const k = r ? LV.steps.findIndex(s => s.id === r.sid) : at; try { await ensure(id, LV.steps[k >= 0 ? k : Math.min(r.step, LV.steps.length - 1)].zone); } catch (e) { failed = true; menuScene(); go('menu'); return; } zone = null; fwOn = false; $('cnt').hidden = true; world.people.forEach(p => { p.dance = false; p.root.rotation.z = 0; }); act = big; fol = cub; S = r ? { ...f, ...save.run, lv: id } : f; if (r) { const k = LV.steps.findIndex(s => s.id === r.sid); S.step = k >= 0 ? k : Math.min(S.step, LV.steps.length - 1); } /* the plan of a day may have changed since */ const h = LV.steps.slice(0, S.step + 1).reverse().find(s => s.at); S.clock = LV.multi ? h.at : Math.max(S.clock, h.at); begin(S.step); if (zone.id === 'boat') { world.boat.position.x = [128, 262, 330, 372][S.step - 10] || 128; setOff(); place(); snapCam(); } world.setTime(S.clock / 60, true); show('hud'); }); if (failed) return; mode = 'play'; if (!step.free) roll(); if (goodLine() && st.bites !== false && S.lv !== 'L01') setTimeout(() => { if (!table) prefetch('bites.json').catch(() => { }); }, 6000);
}
// what throws a trip away asks once more, on the same button
const sure = (i, f, on_ = () => true) => { let t = 0; on(i, () => { const b = $(i), was = b.dataset.t ||= b.textContent; if (!on_() || performance.now() - t < 4000) { t = 0; b.textContent = was; delete b.dataset.t; return f(); } t = performance.now(); b.textContent = 'Sure? Tap again'; setTimeout(() => { if (t && performance.now() - t > 3900) { t = 0; b.textContent = was; delete b.dataset.t; } }, 4000); }); };
sure('mNew', () => start(false), () => !!save.run); on('mCont', () => start(true)); on('mDays', () => go('days')); on('mSet', () => { back = 'menu'; mode = 'menu'; $('pT').textContent = 'Settings'; $('pN').hidden = $('pM').hidden = $('pJ').hidden = true; $('pR').textContent = 'Done'; show('pause'); }); document.querySelector('[data-back]').onclick = () => go('menu');
on('bP', () => { if (stickId === null && !ptr.size) pause(); }); /* not while a thumb is steering or looking */ on('pR', resume); sure('pN', () => start(false, S.lv), () => S.step > 0); on('pJ', () => setup(S.lv, 'pause')); on('pM', () => { menuScene(); go('menu'); }); on('eD', () => { menuScene(); go('days'); }); on('eN', () => setup(S.lv, 'end')); on('uB', () => { if (setBack === 'pause') { mode = 'pause'; back = 'play'; show('hud', 'pause'); } else { if (S) menuScene(); go('days'); } }); on('eF', () => { mode = 'play'; show('hud'); });
const st = save.set; for (const [i, k] of [['sM', 'music'], ['sS', 'sfx'], ['sC', 'cam']]) { $(i).value = st[k]; $(i).oninput = e => { st[k] = +e.target.value; A.setVol(st.music, st.sfx); store(); }; } $('sQ').value = st.q; $('sQ').onchange = e => { st.q = e.target.value; store(); applyQuality(); }; $('sI').checked = st.inv; $('sI').onchange = e => { st.inv = e.target.checked; store(); }; $('uG').onchange = e => { st.temper = e.target.value; store(); }; $('uR').onchange = e => { st.relax = e.target.checked; store(); }; $('uK').onchange = e => { st.keep = e.target.checked; store(); }; for (const i of ['sF', 'uF']) { $(i).checked = st.bites !== false; $(i).onchange = e => { st.bites = $('sF').checked = $('uF').checked = e.target.checked; store(); }; } $('sA').checked = st.auto !== false; $('sA').onchange = e => { st.auto = e.target.checked; store(); }; A.setVol(st.music, st.sfx);

// ---------- the wardrobe (wardrobe.js, outfits.js) ----------
let outfits = null, room = null; async function dressing(from) { // from: menu, play or pause, and back there again
  if (mode === 'cut' || mode === 'wear' || hold || from === 'play' && (mode !== 'play' || step?.stop || zone?.drive && !step)) return; const was = mode; letGo(); ptr.clear(); mode = 'cut'; let bad = false;
  await fade('', '', async () => { try { const { installWardrobe } = await import('./wardrobe.js'); room ||= installWardrobe({ scene, camera, renderer, world, big, cub, outfits, save, play: (k, a) => A.play(k, a), T: () => T, render, count: () => bonus.count(), busy: () => hold > 0 || mode !== 'wear', leave: (b, f) => leaveRoom(b, f), keep: u => { if (S?.album && !S.over) { S.album = S.album.filter(p => p.n !== 'Dressed up'); S.album.push({ n: 'Dressed up', u }); if (S.album.length > 6) S.album.shift(); store(true); } } }); show(); await room.open(from); mode = 'wear'; } catch (e) { console.warn(e); bad = true; } });
  if (bad) { mode = was; from === 'menu' ? go('menu') : from === 'pause' ? show('hud', 'pause') : show('hud'); toast('The wardrobe is stuck. Is there a connection?'); }
}
const leaveRoom = (b, f) => { mode = 'cut'; fade('', '', () => { f(); if (b === 'menu') menuScene(); }).then(() => { if (b === 'menu') go('menu'); else if (b === 'pause') { mode = 'pause'; show('hud', 'pause'); } else { mode = 'play'; show('hud'); } }); };
on('mWear', () => dressing('menu')); on('pW', () => dressing(back === 'menu' ? 'menu' : 'pause')); api.wardrobe = from => { A.initAudio(); dressing(from); };

// ---------- food games (bites.js) ----------
let bites = null;
let table = false; const bitesHost = () => ({ world, scene, camera, big, cub, touch, play: (k, a) => A.play(k, a), show, fade, T: () => T, clock: () => S.clock, setMode: v => { mode = v; near = null; if (v === 'bite') $('pr').hidden = $('way').hidden = true; }, pixels: () => canvas.height, warm: () => { try { renderer.compile(scene, camera); } catch { } }, load: f => fetchModel(f).then(openModel).then(g => { table = true; return g; }) });

// ---------- boot ----------
// nobody but the bears is in the menu, so it does not wait for the people: they come beside it, and the first day waits for them if it must
let crowd_ = null, folkHere = false; const folk = () => crowd_ ||= fetchModel('people.json').then(openFolk).then(s => { openPeople(s); folkHere = true; }).catch(e => { crowd_ = null; throw e; });
const nearPeople = async () => { for (let i = 0; i < 4; i++) try { await wait(600 + i * 9000); await folk(); const s = await fetchModel('people_near.json', null, true); while (mode === 'cut') await wait(700); return openPeople(await openFolk(s)); } catch { /* until then the usual versions are shown */ } };
async function boot() {
  const got = {}, FIRST = { 'kit.json': 103494, 'bears.json': 294474, 'nature2.json': 89803, 'arunriver.json': 91580 }, all = Object.values(FIRST).reduce((a, b) => a + b, 0), bar = p => $('bar').style.setProperty('--p', p);
  const load = f => fetchModel(f, n => { got[f] = Math.min(n, FIRST[f]); bar(Object.values(got).reduce((a, b) => a + b, 0) / all * 80); }).then(ready); /* unpacked beside the next download */
  const fonts = Promise.race([(window.FONT || Promise.resolve()).then(() => document.fonts.load('800 84px "Noto Sans"', 'ABCabc0123')).catch(() => { }), wait(Math.max(300, 3000 - performance.now()))]);
  folk().catch(() => { }); const hair = elsewhere('./pelt.js', 'pelt', 20); let kit, bears, green, tower; for (;;) try { [kit, bears, green, tower] = await Promise.all([load('kit.json'), load('bears.json'), load('nature2.json'), load('arunriver.json'), fonts]); break; } catch (e) { console.warn(e); await window.BOOT.again(navigator.onLine === false ? 'You are offline. Come back online and try again.' : 'The download stopped. Try again?'); }
  $('ltxt').textContent = 'Packing the bags'; bar(84); await wait(0); kit = await openModel(kit); await slice(); adoptNature(kit, await openModel(green)); green = null; await slice(); for (const o of [...(await openModel(tower)).children]) kit.add(o); tower = null; await slice(); bears = await openModel(bears); await slice(); bar(88); await wait(0);
  world = new World(scene, renderer, kit, camera); installNature(world); for (const f of world.make()) { f(); await slice(); } bar(94); await wait(0);
  const sh = { wind: world.wind }; tufts(await hair); big = new Bear(bears, 'A', .95, sh, 26); await slice(); cub = new Bear(bears, 'B', .40, sh, 26); world.bears = [big, cub]; for (const b of [big, cub]) { b.l = new V3(); scene.add(b.root); world.skins.push(b.skin.material); }
  act = big; fol = cub; bites = installBites(bitesHost()); installLife(world, big, cub); duo = installDuo({ scene, big, cub, play: (k, a) => A.play(k, a), free: (x, z, y) => freeAt(x, z, y) }); film = installShots({ camera, calm, save, store, bears: () => { PAIR[0] = act; PAIR[1] = fol; return PAIR; }, inp, onLook: p => { world.eye = p; } }); bonus = installBonus({ scene, camera, renderer, api, save, store, big, cub, play: (k, a) => A.play(k, a), button: bonusButton, free: freeAt }); outfits = installOutfits({ api, save, store, big, cub }); api.outfits = outfits; D.installDays(world, big, cub); applyQuality(); menuScene(); tick(.016); bar(97); await wait(0); if (!window.__hold) { scene.updateMatrixWorld(); await glimpse(renderer, scene, camera, post?.rt || null); world.fresh = true; } render(); bar(100); $('load').hidden = true; go('menu'); window.BOOT.done(); nearPeople(); setTimeout(() => bonus.ready(post?.rt || null), 400); setTimeout(() => bites.others().catch(() => { }), 9000); requestAnimationFrame(t => { last = t; frame(t); });
  window.claude?.hot?.snapshot?.(() => ({})); window.__game = { world, camera, film, duo, ashore, get shore() { return shore; }, get gaze() { return gaze; }, photoOn: v => photo(v), roll, save, salvo, grand, midnight, shotT: id => SHOTS[id] && SHOTS[id].t + (SHOTS[id].first?.t || 0), get bonus() { return bonus; }, get outfits() { return outfits; }, get room() { return room; }, dressing, get joys() { return joys; }, stage, freeAt, api, get S() { return S; }, get zone() { return zone; }, get mode() { return mode; }, set mode(v) { mode = v; }, get act() { return act; }, big, cub, get STEPS() { return LV.steps; }, spa: () => spaS, breathe, ensure, LEVELS, tick, render, enter, begin, start, interact, bites, biteSkip: () => bites.jump(), eat, set: save.set, photo, shoot, finish, near: () => near, inp, keys, view: (y, p, d) => { camYaw = y; camPit = p; if (d) camD = d; }, snapCam, cam, hud, ending, targetPos, setClock: v => { S.clock = v; }, fw: v => { fwOn = v; }, talkNext: () => say?.(), endCut: () => $('skip').onclick?.(), low: () => { save.set.q = 'low'; applyQuality(); }, high: () => { save.set.q = 'high'; applyQuality(); } };
  if (sessionStorage.getItem('carry-on')) { sessionStorage.removeItem('carry-on'); if (save.run) start(true); addEventListener('pointerdown', () => A.initAudio(), { once: true }); } // back from a lost picture
  setTimeout(() => { if (mode !== 'menu') return; const id = save.run?.lv || DAYS.find(d => d.open && !save.done[d.id])?.id; fetchAhead(id); }, 1200);
}
// The phone took the graphics memory away: three.js cannot rebuild everything, a fresh page can.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (lost) return; lost = true; if (S && !S.over) { save.run = { ...S, v: 2 }; store(); } const go = () => { try { sessionStorage.setItem('carry-on', '1'); } catch { } location.reload(); }; $('lostB').onclick = go; $('lost').hidden = false; $('lostB').focus({ preventScroll: true }); });
boot().catch(e => { console.error(e); window.BOOT?.stop('Could not start the game. (' + (e.message || e) + ')'); });
