// Talking with light on the night dive. The buddy draws a sign with the torch, the player draws it back with a finger (or the mouse).
// Real diver signals: a circle is "OK", slow side to side is "look here". The third one is Middle Bear's own.
import * as THREE from 'three';
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), V = new THREE.Vector3(), W = new THREE.Vector3(), EYE = new THREE.Color('#ff8a3c'), STILL = new THREE.Vector3();
const ROUNDS = [
  { id: 'circle', name: 'Circle  =  OK', ask: 'A circle means "All OK?" Draw one back', miss: 'Bigger, and all the way round', ok: '"OK!" Everybody is fine down here.', at: u => [Math.sin(u * PI * 2), -Math.cos(u * PI * 2)] },
  { id: 'sweep', name: 'Side to side  =  Look here!', ask: 'Now show them something: sweep your light side to side', miss: 'Wide and calm, left and right', ok: 'Look! A hundred tiny shrimp eyes.', at: u => [Math.sin(u * PI * 4) * 1.5, .06 * Math.sin(u * 40)] },
  { id: 'heart', name: 'Not in the dive book...', ask: 'Draw it back anyway', miss: 'Once around, back to the tip', ok: 'Message received. Loud and very clear.', at: u => { const a = u * PI * 2 + PI; return [Math.sin(a) ** 3 * -1.05, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16.5]; } },
];
let cv, k, S = null, aim = null, down = null;
const size = () => { const w = innerWidth, h = innerHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
function make() {
  cv = document.createElement('canvas'); cv.id = 'signs'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2;touch-action:none;cursor:crosshair'; k = cv.getContext('2d'); document.body.append(cv);
  const st = document.createElement('style'); st.textContent = '.signing :is(#pad,#dpad,#keys,#pr,#bn,#nav,#bR){display:none!important}'; document.head.append(st);
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!S || S.phase !== 'draw') return; down = e.pointerId; try { cv.setPointerCapture(down); } catch { } S.pts = [[e.clientX, e.clientY]]; aim = [e.clientX, e.clientY]; });
  cv.addEventListener('pointermove', e => { if (S?.phase === 'draw') aim = [e.clientX, e.clientY]; if (e.pointerId !== down || !S || S.phase !== 'draw') return; const p = S.pts, q = p[p.length - 1]; if (Math.hypot(e.clientX - q[0], e.clientY - q[1]) > 5) p.push([e.clientX, e.clientY]); });
  const up = e => { if (e.pointerId === down) { down = null; if (S?.phase === 'draw') S.lift = true; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
// how much of a sign is in this line?
export function read(id, p) {
  if (p.length < 6) return false; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; const w = x1 - x0, h = y1 - y0;
  if (id === 'sweep') { let turns = 0, d = 0, from = p[0][0], far = p[0][0]; for (const [x] of p) { if (!d) { if (Math.abs(x - from) > 40) { d = Math.sign(x - from); far = x; } continue; } if ((x - far) * d > 0) far = x; else if ((far - x) * d > 55) { turns++; d = -d; far = x; } } return turns >= 2 && w > h * 1.25; }
  if (Math.min(w, h) < 46) return false; let sum = 0; for (let i = 1; i < p.length; i++) { const a = Math.atan2(p[i - 1][1] - cy, p[i - 1][0] - cx), b = Math.atan2(p[i][1] - cy, p[i][0] - cx); sum += Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
  return Math.abs(sum) > (id === 'heart' ? 5.5 : 5.6);
}
export function stopSigns() { S = null; aim = down = null; document.body.classList.remove('signing'); if (cv) cv.hidden = true; }
// the player's torch looks where the finger is
export function signAim(dir, lamp, cam) { if (!S || !aim) return false; V.set(aim[0] / innerWidth * 2 - 1, 1 - aim[1] / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(9).add(cam.position).sub(lamp).normalize(); dir.copy(V); return true; }
function line(p, a, warm) { if (p.length < 2) return; k.lineCap = k.lineJoin = 'round'; for (const [w, c] of [[30, .10], [15, .22], [6, .55], [2.5, 1]]) { k.lineWidth = w; k.strokeStyle = (warm ? `rgba(255,214,140,` : `rgba(170,238,255,`) + a * c + ')'; k.beginPath(); k.moveTo(p[0][0], p[0][1]); for (const q of p) k.lineTo(q[0], q[1]); k.stroke(); } }
export function tickSigns(dt, api, w, z, b, o, act) {
  if (!cv) make(); if (!S) S = { n: 0, phase: 'show', t: -1.2, pts: [], bad: 0, done: false }; const live = api.mode === 'play'; cv.hidden = !live; document.body.classList.toggle('signing', live); if (!live) return false;
  size(); const X = innerWidth, Y = innerHeight, R = Math.min(X * .27, Y * .21), cx = X / 2, cy = Y * .47, r = ROUNDS[S.n], at = u => { const p = r.at(u); return [cx + p[0] * R, cy + p[1] * R]; }; S.t += dt; k.clearRect(0, 0, X, Y); k.globalCompositeOperation = 'lighter';
  const label = (t, a) => { k.globalCompositeOperation = 'source-over'; k.globalAlpha = clamp(a, 0, 1); k.font = `800 ${Math.min(26, X / 17)}px "Noto Sans",sans-serif`; k.textAlign = 'center'; k.lineWidth = 6; k.strokeStyle = 'rgba(4,20,34,.75)'; const y = cy + R + Math.min(64, Y * .1); k.strokeText(t, cx, y); k.fillStyle = '#fff'; k.fillText(t, cx, y); k.globalAlpha = 1; k.globalCompositeOperation = 'lighter'; };
  const ghost = a => { const p = []; for (let i = 0; i <= 60; i++) p.push(at(i / 60)); k.setLineDash([3, 13]); k.lineCap = 'round'; k.lineWidth = 4; k.strokeStyle = `rgba(200,240,255,${a})`; k.beginPath(); p.forEach((q, i) => i ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1])); k.stroke(); k.setLineDash([]); };
  if (S.phase === 'show') { // the buddy's light, from the lamp to the sign
    api.hint(o === api.cub ? 'Watch the light of Middle Bear' : 'Watch the light of Big Bear'); const T = 2.4, u = clamp(S.t / T, 0, 1); if (S.t > 0) { const n = Math.ceil(u * 60), p = []; for (let i = 0; i <= n; i++) p.push(at(Math.min(u, i / 60))); line(p, 1, true); const q = p[p.length - 1]; o.lamp?.getWorldPosition(V); V.project(api.camera); const lx = (V.x + 1) / 2 * X, ly = (1 - V.y) / 2 * Y, g = k.createRadialGradient(q[0], q[1], 0, q[0], q[1], 46); g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(.3, 'rgba(255,214,140,.4)'); g.addColorStop(1, 'rgba(255,214,140,0)');
        if (u < 1 && V.z < 1) { const d = Math.atan2(q[1] - ly, q[0] - lx) + PI / 2, c = Math.cos(d) * 26, s = Math.sin(d) * 26, f = k.createLinearGradient(lx, ly, q[0], q[1]); f.addColorStop(0, 'rgba(255,230,170,.42)'); f.addColorStop(1, 'rgba(255,230,170,.10)'); k.fillStyle = f; k.beginPath(); k.moveTo(lx, ly); k.lineTo(q[0] + c, q[1] + s); k.lineTo(q[0] - c, q[1] - s); k.fill(); } k.fillStyle = g; k.fillRect(q[0] - 46, q[1] - 46, 92, 92); }
    label(r.name, S.t * 2); if (S.t > T + .7) { S.phase = 'draw'; S.t = 0; S.pts = []; S.lift = false; } }
  else if (S.phase === 'draw') { api.hint(r.ask); ghost(.28 + .14 * Math.sin(S.t * 4)); label(S.hint || r.name, 1); if (!S.pts.length) { const q = at((S.t * .34) % 1); k.fillStyle = 'rgba(220,246,255,.8)'; k.beginPath(); k.arc(q[0], q[1], 11, 0, 7); k.fill(); } line(S.pts, 1);
    let good = read(r.id, S.pts); if (S.lift) { S.lift = false; if (!good) { if (S.bad >= 2 && S.pts.length > 8) good = true; else if (S.pts.length > 3) { S.bad++; S.hint = r.miss; api.play('ui'); } if (!good) S.pts = []; } }
    if (act || S.t > 40) { S.pts = []; for (let i = 0; i <= 60; i++) S.pts.push(at(i / 60)); good = true; }
    if (good) { S.phase = 'yes'; S.t = 0; S.bad = 0; S.hint = ''; S.lift = false; down = null; api.play('coin', S.n * 3); api.toast(r.ok, 2600); o.wave = 1.3; if (r.id === 'sweep') eyes(w, z, b); } }
  else { const a = clamp(1.5 - S.t, 0, 1), g = 1 + S.t * .16; line(S.pts.map(([x, y]) => [cx + (x - cx) * g, cy + (y - cy) * g]), a * (r.id === 'heart' ? 1 : .9), r.id === 'heart'); if (S.t > (r.id === 'circle' ? 1.7 : 2.9)) { S.n++; S.t = -.5; S.phase = 'show'; S.pts = []; aim = null; if (S.n >= ROUNDS.length) { stopSigns(); return true; } } }
  k.globalCompositeOperation = 'source-over'; return false;
}
// shrimps: pairs of eyes on the bottom that throw the torchlight back
function eyes(w, z, b) { for (let i = 0; i < 42; i++) { const a = Math.random() * 6.28, d = 1.6 + Math.random() * 6, x = b.l.x + Math.cos(a) * d, q = b.l.z + Math.sin(a) * d, y = z.dive.h(x, q) + .09, e = Math.random() * 6.28, l = 1.8 + Math.random() * 2.4; for (const s of [-.035, .035]) { W.set(x + Math.cos(e) * s, y, q + Math.sin(e) * s + z.off[1]); w.sparks.emit(W, STILL, EYE, l, 0, 2.1); } } }
