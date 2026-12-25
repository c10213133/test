// All sound is synthesised; the music lives in music.js.
import { makePlayer, SCENE } from './music.js';
let ctx, master, mus, sfx, amb, timer, noiseBuf, band = null, mood = 'city', extra = null;
const vol = { music: .6, sfx: .8 };
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  mus = ctx.createGain(); sfx = ctx.createGain(); amb = ctx.createGain();
  mus.connect(master); sfx.connect(master); amb.connect(sfx); amb.gain.value = 0;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; n.connect(f).connect(amb); n.start();
  setVol(vol.music, vol.sfx); band = makePlayer(ctx, mus); band.set(extra || mood, .1); timer = setInterval(() => { if (ctx.state === 'running') band.tick(document.hidden ? 1.4 : .3); }, 60);
}
export function setVol(m, s) { vol.music = m; vol.sfx = s; if (ctx) { mus.gain.value = m * .62; sfx.gain.value = s; } }
// the song belongs to the scene; a mini game can borrow the band for a while
export function setMood(id, water) { mood = SCENE[id] || (id in SCENE ? id : 'city'); band?.set(extra || mood); if (ctx) amb.gain.setTargetAtTime(water ? .07 : .018, ctx.currentTime, 1); }
export function special(name) { if (name === extra) return; extra = name; band?.set(extra || mood, .8); }
export const song = () => band?.name;
export function suspend(b) { if (ctx) (b ? ctx.suspend() : ctx.resume())?.catch?.(() => { }); }
let seenT = -1, seenAt = 0; // iOS may also say 'running' while its clock stands still: then it is stopped and started
export function wake() { if (!ctx || document.hidden) return; const now = performance.now(); if (ctx.state !== 'running') { ctx.resume().catch(() => { }); seenT = -1; return; } if (ctx.currentTime !== seenT) { seenT = ctx.currentTime; seenAt = now; } else if (now - seenAt > 400) { seenT = -1; ctx.suspend().then(() => ctx.resume()).catch(() => { }); } }
for (const k of ['touchend', 'pointerup', 'keydown']) addEventListener(k, wake, { capture: true, passive: true }); addEventListener('pageshow', () => suspend(false)); addEventListener('focus', () => suspend(false));
function tone(f, t, len, v, type = 'triangle', out = mus) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); return o;
}
function hiss(t, len, v, freq, out = sfx, type = 'bandpass') {
  const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); n.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + len);
}
// the long-tail engine: a rough diesel beat and the hiss of the screw; falls silent by itself when nobody calls it any more. v: 0 idle .. 1.4
let eng = null;
export function engine(v) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (eng && t - eng.at < .05) return;
  if (!eng) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), b = ctx.createGain(), o = [0, 1, 2].map(i => { const q = ctx.createOscillator(); q.type = i === 2 ? 'square' : 'sawtooth'; q.connect(i === 2 ? b.gain : f); q.start(); return q; }); f.type = 'lowpass'; f.Q.value = 2; b.gain.value = .6; f.connect(b).connect(g).connect(sfx); g.gain.value = 0; eng = { g, f, o, at: 0 }; }
  eng.at = t; const r = 30 + 34 * v; eng.o[0].frequency.setTargetAtTime(r * 2, t, .15); eng.o[1].frequency.setTargetAtTime(r * 3.02, t, .15); eng.o[2].frequency.setTargetAtTime(r / 2, t, .15); eng.f.frequency.setTargetAtTime(260 + 420 * v, t, .1); const G = eng.g.gain; G.cancelScheduledValues(t); G.setTargetAtTime(v ? .018 + .030 * v : 0, t, .12); G.setTargetAtTime(0, t + .4, .25);
}
const N = n => 220 * 2 ** (n / 12);
export function play(k, a = 1) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime;
  ({
    step: () => hiss(t, .06, .09 * a, 500 + Math.random() * 250),
    jump: () => { const o = tone(260, t, .16, .16, 'sine', sfx); o.frequency.exponentialRampToValueAtTime(520, t + .13); },
    ui: () => tone(740, t, .09, .1, 'sine', sfx),
    talk: () => tone(300 + Math.random() * 120, t, .07, .09, 'triangle', sfx),
    coin: () => [12, 19].forEach((n, i) => tone(N(n + Math.min(7, a || 0)), t + i * .055, .16, .13, 'triangle', sfx)),
    pop: () => { tone(520, t, .05, .3, 'square', sfx); tone(180, t + .02, .12, .3, 'sine', sfx); },
    clap: () => { tone(260, t, .04, .35, 'square', sfx); tone(1400, t, .03, .2, 'sawtooth', sfx); },
    stamp: () => [0, 4, 7, 12].forEach((n, i) => tone(N(n + 12), t + i * .06, .35, .16, 'triangle', sfx)),
    eat: () => { [0, .13, .26].forEach(q => hiss(t + q, .07, .3, 1300)); tone(N(19), t + .4, .4, .15, 'sine', sfx); },
    task: () => [0, 7, 12, 16].forEach((n, i) => tone(N(n), t + i * .09, .6, .16, 'triangle', sfx)),
    shutter: () => { hiss(t, .03, .5, 3200); hiss(t + .07, .05, .35, 2100); },
    growl: () => { for (let i = 0; i < 2; i++) { const o = tone((a > 1 ? 250 : 92) + i * 5, t, .5, .22, 'sawtooth', sfx); o.frequency.linearRampToValueAtTime(a > 1 ? 190 : 62, t + .45); } },
    whistle: () => { const L = a > 1 ? [[0, .5], [.75, 2.1]] : [[0, 1.5]]; for (const [q, len] of L) { for (const [f, v] of [[392, .10], [466, .09], [587, .07], [784, .03]]) { const o = tone(f * .94, t + q, len, v, 'sawtooth', sfx); o.frequency.linearRampToValueAtTime(f, t + q + .16); o.frequency.setValueAtTime(f, t + q + len * .75); o.frequency.linearRampToValueAtTime(f * .93, t + q + len); } hiss(t + q, len, .16, 2600); } },
    rail: () => [0, .16, .55, .71].forEach(q => { hiss(t + q, .05, .14 * a, 900); tone(118, t + q, .05, .08 * a, 'square', sfx); }),
    till: () => { tone(1320, t, .25, .12, 'triangle', sfx); tone(1980, t + .07, .5, .12, 'triangle', sfx); hiss(t, .05, .2, 3000); },
    crane: () => { for (let i = 0; i < 3; i++) { const o = tone(640, t + i * .28, .2, .09, 'sawtooth', sfx); o.frequency.linearRampToValueAtTime(860, t + i * .28 + .07); o.frequency.linearRampToValueAtTime(600, t + i * .28 + .2); } },
    count: () => tone(880, t, .18, .22, 'sine', sfx),
    breathe: () => { hiss(t, 1.1, .10, 700, sfx, 'bandpass'); for (let i = 0; i < 7; i++) { const o = tone(240 + Math.random() * 260, t + 1.0 + i * .09, .09, .05, 'sine', sfx); o.frequency.linearRampToValueAtTime(620, t + 1.08 + i * .09); } },
    sizzle: () => { hiss(t, .45, .13 * a, 5200, sfx, 'highpass'); hiss(t + .05, .3, .08 * a, 2600); },
    pour: () => { hiss(t, .16, .05 * a, 1500); const o = tone(300 + 420 * a + Math.random() * 60, t, .13, .045, 'sine', sfx); o.frequency.linearRampToValueAtTime(420 + 460 * a, t + .12); },
    chop: () => { hiss(t, .05, .4, 2400); const o = tone(210, t, .12, .35, 'triangle', sfx); o.frequency.exponentialRampToValueAtTime(90, t + .1); },
    pound: () => { const o = tone(150, t, .2, .5 * a, 'sine', sfx); o.frequency.exponentialRampToValueAtTime(58, t + .13); hiss(t, .06, .16 * a, 900); },
    drop: () => { const o = tone(620, t, .15, .2, 'sine', sfx); o.frequency.exponentialRampToValueAtTime(210, t + .12); hiss(t + .02, .05, .07, 1100); },
    toss: () => hiss(t, .28, .07 * a, 1000 + Math.random() * 400),
    good: () => [7, 12].forEach((n, i) => tone(N(n + 7), t + i * .07, .28, .13, 'triangle', sfx)),
    perfect: () => [0, 4, 7, 12, 16].forEach((n, i) => tone(N(n + 19), t + i * .045, .4, .11, i > 2 ? 'sine' : 'triangle', sfx)),
    oops: () => { const o = tone(330, t, .3, .13, 'triangle', sfx); o.frequency.exponentialRampToValueAtTime(185, t + .26); },
    launch: () => { const o = tone(500, t, .7, .035, 'sine', sfx); o.frequency.linearRampToValueAtTime(1500, t + .7); },
    splash: () => { hiss(t, .5, .5 * a, 900, sfx, 'lowpass'); hiss(t + .04, .35, .22 * a, 3200); for (let i = 0; i < 5; i++) { const o = tone(300 + Math.random() * 300, t + .3 + i * .08, .1, .06, 'sine', sfx); o.frequency.linearRampToValueAtTime(760, t + .4 + i * .08); } },
    horn: () => [0, 1.5].forEach(q => [98, 123.5, 147].forEach((n, i) => { const o = tone(n, t + q, 1.25, .10 * a, i ? 'triangle' : 'sawtooth', sfx); o.detune.value = i * 4; })), // a ship: two long notes
    boom: () => { hiss(t, 1.1, .6 * a, 130, sfx, 'lowpass'); hiss(t + .15, .7, .09 * a, 3800); },
  })[k]?.();
}

// the engine at work: four beats to a turn of the wheels, each a burst of steam. v: metres a second, near: 0 .. 1
let puffAt = 0, puffN = 0; export function chuff(v, near = 1) { if (!ctx || ctx.state !== 'running' || v < .15) return; const t = ctx.currentTime, gap = Math.max(.105, 4.77 / v / 4); if (t < puffAt) return; puffAt = Math.max(t, puffAt + gap); if (puffAt - t > gap * 1.5) puffAt = t + gap; const s = puffN++ % 4 ? .75 : 1, k = near * s * (v < 7 ? 1 : .6); hiss(t, Math.min(.28, gap * 1.1), .30 * k, 420 + v * 14); hiss(t, Math.min(.12, gap), .12 * k, 1500); }
