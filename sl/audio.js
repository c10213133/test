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
    whistle: () => { const L = a > 1 ? [[0, .55], [.85, 2.3]] : [[0, 1.6]], o_ = bed ? bed.out : sfx, d = ctx.createBiquadFilter(); d.type = 'lowpass'; d.frequency.value = 2100; d.connect(o_); // five bells of brass, blown sharp from below; steam round the tone; the valley gives it back
      for (const [q, len] of L) { for (const [f, v] of [[370, .085], [440, .080], [554, .070], [659, .042], [880, .018]]) for (const e of [-3, 4]) { const o = tone(f * .90, t + q, len, v * .5, 'sawtooth', d); o.detune.value = e; o.frequency.linearRampToValueAtTime(f, t + q + .20); o.frequency.setValueAtTime(f, t + q + len * .72); o.frequency.linearRampToValueAtTime(f * .90, t + q + len); } hiss(t + q, len, .10, 2400, o_); hiss(t + q + len * .9, .5, .05, 3600, o_, 'highpass'); } },
    vent: () => { const o_ = bed ? bed.out : sfx; [0, 1.15, 2.2].forEach((q, i) => { hiss(t + q, .95, .15 * a, 3000 - i * 500, o_); hiss(t + q, .7, .16 * a, 700, o_, 'lowpass'); }); }, // drain cocks open: steam from the cylinders
    hiss_: () => { const o_ = bed ? bed.out : sfx; hiss(t, 1.3, .07 * a, 3600, o_, 'highpass'); hiss(t + .05, .8, .06 * a, 900, o_); },
    chime: () => [[0, 659], [.42, 523], [.84, 587], [1.26, 392]].forEach(([q, f]) => { for (const [m, v, l] of [[1, .055, 1.9], [2.76, .016, .8], [5.4, .006, .3]]) tone(f * m, t + q, l, v * a, 'sine', sfx); }), // the platform speaks up: a small tune of our own
    rub: () => { const f = 820 + 420 * a + Math.random() * 120, o = tone(f, t, .16, .022, 'sine', sfx); o.frequency.linearRampToValueAtTime(f * 1.28, t + .14); hiss(t, .15, .05 * a, 1500); },
    rail: () => { const m = inside_, y = a * (.8 + .4 * Math.random()); [0, .16, .56, .72].forEach((q, i) => { const k = y * (i % 2 ? .75 : 1); if (m) { const o = tone(92, t + q, .11, .16 * Math.min(1, k * 2), 'sine', sfx); o.frequency.exponentialRampToValueAtTime(52, t + q + .09); const o2 = tone(236, t + q, .06, .07 * Math.min(1, k * 2), 'triangle', sfx); o2.frequency.exponentialRampToValueAtTime(150, t + q + .05); hiss(t + q, .05, .05 * Math.min(1, k * 2), 420, sfx, 'lowpass'); } else { hiss(t + q, .045, .12 * k, 1100); const o = tone(150, t + q, .07, .07 * k, 'triangle', sfx); o.frequency.exponentialRampToValueAtTime(80, t + q + .06); } }); }, // two bogies over a joint; inside only the dull knock under the floor
    till: () => { tone(1320, t, .25, .12, 'triangle', sfx); tone(1980, t + .07, .5, .12, 'triangle', sfx); hiss(t, .05, .2, 3000); },
    crane: () => { const b = ctx.createBiquadFilter(), q0 = ctx.createGain(), am = ctx.createOscillator(), ag = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = 1050; b.Q.value = 1.6; q0.gain.value = .7; am.type = 'triangle'; am.frequency.value = 34; ag.gain.value = .5; am.connect(ag).connect(q0.gain); b.connect(q0).connect(bed ? bed.out : sfx); am.start(t); am.stop(t + 3.2); for (const [q, f, l, v] of [[0, 560, .42, .20], [.50, 900, .16, .13], [.70, 930, .16, .12], [1.25, 590, .42, .15], [1.72, 940, .15, .10], [1.92, 960, .15, .09]]) { const o = tone(f, t + q, l, v * a, 'sawtooth', b); o.frequency.linearRampToValueAtTime(f * 1.22, t + q + l * .35); o.frequency.linearRampToValueAtTime(f * .92, t + q + l); } }, // one calls, the other answers twice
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

// ---- the ride as one landscape of sound. scape() is told about once a frame what there is to hear and fades to silence by itself when nobody calls it any more ----
// v: metres a second; near 0..1: how close the engine is; inside: walls and glass in between; brake, crowd, wind, steam, stove: 0..1
let bed = null, scAt = 0, inside_ = false;
function makeBed() {
  const loop = (type, f, q, o) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; n.playbackRate.value = .7 + Math.random() * .5; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; n.connect(b).connect(g).connect(o); n.start(0, Math.random()); return { g: g.gain, f: b.frequency, b, n }; };
  const lfo = (f, d, to) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = d; o.connect(g).connect(to); o.start(); };
  const out = ctx.createBiquadFilter(), g = ctx.createGain(); out.type = 'lowpass'; out.frequency.value = 9000; out.Q.value = .4; g.gain.value = 1.7; out.connect(g).connect(sfx); // everything that comes from the engine goes through this: far away and behind walls it is dull
  const far = ctx.createConvolver(), len = ctx.sampleRate * 1.7 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.38 - .3 * k); d[i] = lp * (1 - k) ** 3.2 * (i < 700 ? i / 700 : 1); } } far.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .5; out.connect(far); far.connect(wet).connect(sfx); // the valley answers
  const B = { out, wet: wet.gain, rumble: loop('lowpass', 95, .8, sfx), roll: loop('bandpass', 260, .6, sfx), steam: loop('bandpass', 3400, .5, out), wind: loop('bandpass', 430, 1.4, sfx), air: loop('highpass', 2600, .4, sfx), c1: loop('bandpass', 380, 5, sfx), c2: loop('bandpass', 760, 6, sfx), c3: loop('bandpass', 1500, 6, sfx) };
  lfo(.13, 150, B.wind.f); lfo(.31, 60, B.wind.f); const fl = (p, a, b) => { lfo(a, 70, p.f); lfo(b, 45, p.f); }; fl(B.c1, 2.3, 3.7); fl(B.c2, 3.1, 1.9); fl(B.c3, 2.7, 4.3);
  B.sq = [2260, 2875, 3410].map((f, i) => { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; q.gain.value = 0; o.connect(q).connect(out); lfo(5.3 + i * 1.7, 9, o.frequency); o.start(); return q.gain; }); return B;
}
export function scape({ v = 0, near = 1, inside = false, brake = 0, crowd = 0, wind = 0, steam = 0, stove = 0 }) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - scAt < .09) return; const dt = Math.min(.3, t - scAt); scAt = t; bed ||= makeBed(); inside_ = inside; const B = bed, s = Math.min(1, v / 13), set = (p, x, k = .22) => { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, k); if (x > .0001) p.setTargetAtTime(0, t + .7, .35); };
  B.out.frequency.setTargetAtTime(inside ? 950 : 1300 + 8200 * near * near, t, .12); B.wet.setTargetAtTime(inside ? .12 : .30 + .5 * (1 - near), t, .2);
  set(B.rumble.g, (inside ? .22 : .26 * near) * s); B.rumble.f.setTargetAtTime(70 + 55 * s, t, .3); set(B.roll.g, (inside ? .13 : .15 * near) * s * s); B.roll.f.setTargetAtTime((inside ? 330 : 300) + 60 * Math.sin(t * .9), t, .3); set(B.steam.g, .022 * steam * (1 - .75 * s)); set(B.wind.g, wind * (.09 + .10 * s)); set(B.air.g, wind * .010 * (.4 + s));
  const w = crowd * (.7 + .3 * Math.sin(t * .7) * Math.sin(t * .31)); set(B.c1.g, .15 * w, .4); set(B.c2.g, .10 * w * (.5 + .5 * Math.abs(Math.sin(t * 1.3))), .15); set(B.c3.g, .036 * w * (.4 + .6 * Math.abs(Math.sin(t * 1.9 + 1))), .12);
  for (let i = 0; i < 3; i++) set(B.sq[i], brake * [.0065, .0042, .0022][i] * (inside ? 2.2 : 1) * (.6 + .4 * Math.sin(t * (3 + i))), .1);
  if (stove > .03) { if (Math.random() < 3.2 * dt) hiss(t + Math.random() * .08, .012 + Math.random() * .03, (.06 + .16 * Math.random() ** 3) * stove, 1800 + 3200 * Math.random()); if (Math.random() < .5 * dt) { const o = tone(170 + 90 * Math.random(), t, .05, .06 * stove, 'triangle', sfx); o.frequency.exponentialRampToValueAtTime(80, t + .04); } }
}
// the engine at work: four beats to a turn of the wheels, no two alike, each a soft push of steam with a body and a breath after it. v: metres a second, near: 0 .. 1
function puff(t, len, v, f, q, type, atk) { const n = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); n.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f * 1.25, t); b.frequency.exponentialRampToValueAtTime(f * .7, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(b).connect(g).connect(bed ? bed.out : sfx); n.start(t, Math.random() * 1.5); n.stop(t + len + .02); }
let puffAt = 0, puffN = 0; export function chuff(v, near = 1) {
  if (!ctx || ctx.state !== 'running' || v < .15) return; const t = ctx.currentTime, gap = Math.max(.092, 4.77 / v / 4); if (t < puffAt) return; puffAt = Math.max(t, puffAt + gap); if (puffAt - t > gap * 1.5) puffAt = t + gap;
  const s = [1, .74, .88, .66][puffN++ % 4] * (.9 + .2 * Math.random()), load = v < 6 ? 1 : v < 9 ? .72 : .5, k = near * s * load, L = Math.min(.42, gap * 1.5), u = t + .01;
  puff(u, L * .8, .55 * k, 150 + v * 5, .9, 'lowpass', .012); puff(u, L, .30 * k, 430 + v * 16, .8, 'bandpass', .014); if (!inside_) { puff(u + .01, Math.min(.5, gap * 1.9), .075 * k, 1900, .5, 'bandpass', .03); if (v < 5) puff(u + .06, .5, .035 * k, 4200, .4, 'highpass', .12); }
}
