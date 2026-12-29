const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), body = document.body;
export const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)');
export const view = { w: innerWidth, h: innerHeight }; addEventListener('resize', () => { view.w = innerWidth; view.h = innerHeight; });
export const buzz = ms => { if (coarse) try { navigator.vibrate?.(ms); } catch { } };
let eat = false; addEventListener('pointerdown', () => { eat = false; body.classList.remove('kb'); }, true); addEventListener('keydown', () => body.classList.add('kb'), true);
addEventListener('click', e => { if (eat && e.isTrusted && e.detail) { eat = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
const lift = () => document.querySelectorAll('.dn').forEach(e => e.classList.remove('dn')); addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
export function fast(id, hum = 8) {
const el = $(id); el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
el.addEventListener('pointerdown', e => { if (e.button) return; eat = true; el.classList.add('dn'); if (hum) buzz(hum); el.click(); });
}
const card = { b: 100, r: 230, l: 10 }, pad = { t: 1e9, l: 1e9 }, gauge = { h: 0 }; let seen_ = null, told = true, push = 0; const said = $('toast'), box = { b: 0, l: 0, r: 0 }; new MutationObserver(() => { told = true; }).observe(said, { attributes: true, attributeFilter: ['class'], childList: true });
const find = () => { const d = $('dive'), p = $('dpad'); if (!d || seen_) return; seen_ = new ResizeObserver(() => { gauge.h = d.offsetHeight ? d.offsetHeight + 12 : 0; if (p.offsetWidth) { pad.t = p.offsetTop; pad.l = p.offsetLeft; } else pad.t = pad.l = 1e9; }); seen_.observe(d); seen_.observe(p); };
new ResizeObserver(() => { const t = $('task'), b = t.offsetTop + t.offsetHeight; if (b) { card.b = b; card.r = t.offsetLeft + t.offsetWidth; card.l = t.offsetLeft; card.t = t.offsetTop; } if (b) $('hud').style.setProperty('--tb', b + 'px'); }).observe($('task'));
const way = $('way'); let txt = '', half = 30, tall = 44, side = 1, edge = null;
export function mark(camera, p, label) {
if (way.hidden) way.hidden = false; const { w: W, h: H } = view; p.applyMatrix4(camera.matrixWorldInverse); const x = p.x, z = p.z, back = z > -.2; let X = 0, Y = H * .42, out = back;
if (!back) { p.applyMatrix4(camera.projectionMatrix); X = (p.x + 1) / 2 * W; Y = (1 - p.y) / 2 * H; out = X < 12 || X > W - 12; }
if (Math.abs(x) > .2 * Math.abs(z) || !back) side = x < 0 ? -1 : 1;
const s = back && z > Math.abs(x) * 1.2 ? label + '\nbehind you' : label; if (s !== txt) { find(); txt = s; way.lastChild.textContent = s; half = way.offsetWidth / 2; tall = way.offsetHeight / 2; }
if (out) X = side < 0 ? 0 : W; const e = out ? side : 0; if (e !== edge) { edge = e; way.className = e ? (e < 0 ? 'edge l' : 'edge') : ''; }
const port = W < H, flat = !port && H < 460 && coarse, notch = Math.max(0, card.l - (W > 640 ? 16 : 10)), flip = $('hud').classList.contains('flipping'), under = card.b + tall + 6 + (flip && port ? 90 : gauge.h); X = clamp(X, half + 8 + notch, W - half - 8 - notch);
if (flat) { if (X - half < 156 + notch && under + tall > H - 146) X = 156 + notch + half; }
let top = H * (port ? .3 : .36) + tall * .4; if (X - half < card.r + 4) top = Math.max(top, under); if (X + half > W - (port ? 74 : 150 + notch)) top = Math.max(top, (port ? 248 + (card.t || 10) : 126) + tall); if (flip && !port) top = Math.max(top, 108 + tall);
if (told) { told = false; box.b = said.classList.contains('on') ? said.offsetTop + said.offsetHeight : 0; box.t = said.offsetTop; box.l = said.offsetLeft - said.offsetWidth / 2; box.r = box.l + said.offsetWidth; }
const more = box.b && !flat && X - half < box.r && X + half > box.l ? Math.max(0, box.b + tall + 8 - top) : 0; push += (more - push) * .25; top += push;
const low = flat && X - half < 156 + notch ? H - 146 - tall : X + half > pad.l - 6 && !flat ? Math.min(pad.t - tall - 8, H * .6) : flat ? H - 96 - tall : H * .6; Y = clamp(Y, top, Math.max(top, low)); if (flat && box.b && X - half < box.r && X + half > box.l) Y = Math.min(Y, box.t - tall - 8); if (X + half > pad.l - 6 && Y + tall > pad.t - 8) X = pad.l - 6 - half; way.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) translate(-50%,-50%)`;
}
export function guide({ save, store, toast }) {
const seen = save.seen ||= {}; if (Object.keys(save.done || {}).length || save.run?.step > 1) seen.move = seen.look = seen.act = 1; const box = $('toast'), t0 = { walked: 0, quiet: 0, best: 1e9, key: '', show: 0, now: null };
const drop = () => { t0.show = 0; t0.now = null; box.classList.remove('on'); };
const done = k => { if (!seen[k]) { seen[k] = 1; store(true); } if (t0.now === k && t0.show > 0) drop(); };
const tip = (k, s) => { if (seen[k] || t0.show > 0 || box.classList.contains('on')) return false; seen[k] = 1; store(true); t0.now = k; t0.show = 5; toast(s, 5000); return true; };
return {
done, tip, once: (k, s, ms = 4200) => { if (seen[k]) return false; seen[k] = 1; store(true); toast(s, ms); return true; }, drop: () => { if (t0.show > 0) drop(); },
tick(dt, q) {
t0.show = Math.max(0, t0.show - dt); if (q.moving) t0.walked += dt; if (q.run) done('run');
if (!seen.move && t0.walked > .6) done('move');
const T = coarse; if (q.busy) { t0.quiet = 0; if (t0.show > 0) drop(); return; }
if (q.dive) { if (T) tip('dive', 'Hold Up or Down to change depth'); }
else if (q.near) tip('act', T ? 'Tap the orange button' : 'Press E');
else if (!q.moving && t0.walked < .3) tip('move', T ? 'Slide your left thumb to walk' : 'Use WASD to move');
else if (t0.walked > 2.5 && !tip('look', T ? 'Drag on the right to look around' : 'Drag to look around')) { if (q.step.photo) tip('photo', T ? 'Tap Photo to raise the camera' : 'Press F to raise the camera'); else if (q.dist > 25) tip('run', T ? 'Tap Run to go faster' : 'Hold Shift to go faster'); else if (t0.walked > 50 && !q.solo) tip('swap', 'Swap bears: Middle Bear jumps higher'); }
const key = q.S.step + ':' + q.S.eaten.length + ':' + q.S.stamps.length + ':' + q.S.lv; if (key !== t0.key) { t0.key = key; t0.quiet = 0; t0.best = 1e9; } if (q.dist < t0.best - 2) { t0.best = q.dist; t0.quiet = 0; } if (q.near) t0.quiet = Math.min(t0.quiet, 12);
t0.quiet += dt; if (t0.quiet > 25 && !box.classList.contains('on')) { t0.quiet = -15; t0.best = 1e9; const P = $('pr'), C = $('task'), e = q.near ? P : way.hidden ? C : way, k = q.near || way.hidden ? 0 : q.step.photo ? 'np' : 'nw'; if (k && !(seen[k] > 1)) { seen[k] = (seen[k] || 0) + 1; store(true); toast(k === 'np' ? 'Turn to the orange marker, then ' + (T ? 'tap Photo' : 'press F') : 'Follow the orange marker', 3600); } e.classList.remove('see', 'new'); requestAnimationFrame(() => e.classList.add('see')); if (e === way) edge = null; buzz(20); }
},
};
}
