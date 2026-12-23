// All sound is synthesised here; the tune is original.
let ctx, master, mus, sfx, amb, timer, noiseBuf, step = 0, next = 0, mood = 'calm';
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
  setVol(vol.music, vol.sfx); next = ctx.currentTime + .1; timer = setInterval(sched, 60);
}
export function setVol(m, s) { vol.music = m; vol.sfx = s; if (ctx) { mus.gain.value = m * .34; sfx.gain.value = s; } }
export function setMood(m, water) { mood = m; if (ctx) amb.gain.setTargetAtTime(water ? .07 : .018, ctx.currentTime, 1); }
export function suspend(b) { if (ctx) b ? ctx.suspend() : ctx.resume(); }
function tone(f, t, len, v, type = 'triangle', out = mus) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); return o;
}
function hiss(t, len, v, freq, out = sfx, type = 'bandpass') {
  const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); n.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + len);
}
const N = n => 220 * 2 ** (n / 12);
const CH = [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]];
const MEL = [16, null, 19, 21, null, 19, 16, null, 14, null, 16, 12, null, null, 9, null, 12, null, 14, 16, null, 21, 19, null, 14, null, 11, null, 14, null, null, null];
function sched() {
  if (ctx.state !== 'running') { next = ctx.currentTime + .1; return; }
  const party = mood === 'party', dt = party ? .235 : .29;
  while (next < ctx.currentTime + .25) {
    const c = CH[(step >> 3) % 4], i = step % 8;
    if (i % 2 === 0) tone(N(c[(i / 2) % 4]), next, .9, .13, 'sine');
    if (i === 0 || i === 5) tone(N(c[0] - 12), next, .7, .26, 'triangle');
    const m = MEL[step % 32]; if (m != null && (step >> 5) % 4 !== 3) { tone(N(m), next, 1.1, .15); tone(N(m + 12), next, .4, .035, 'sine'); }
    if (party) { if (i % 4 === 0) { const o = tone(110, next, .16, .5, 'sine'); o.frequency.exponentialRampToValueAtTime(42, next + .12); } hiss(next, .04, .05, 7500, mus, 'highpass'); }
    else if (i % 4 === 2) hiss(next, .05, .035, 5200, mus);
    step++; next += dt;
  }
}
export function play(k, a = 1) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime;
  ({
    step: () => hiss(t, .06, .09 * a, 500 + Math.random() * 250),
    jump: () => { const o = tone(260, t, .16, .16, 'sine', sfx); o.frequency.exponentialRampToValueAtTime(520, t + .13); },
    ui: () => tone(740, t, .09, .1, 'sine', sfx),
    talk: () => tone(300 + Math.random() * 120, t, .07, .09, 'triangle', sfx),
    stamp: () => [0, 4, 7, 12].forEach((n, i) => tone(N(n + 12), t + i * .06, .35, .16, 'triangle', sfx)),
    eat: () => { [0, .13, .26].forEach(q => hiss(t + q, .07, .3, 1300)); tone(N(19), t + .4, .4, .15, 'sine', sfx); },
    task: () => [0, 7, 12, 16].forEach((n, i) => tone(N(n), t + i * .09, .6, .16, 'triangle', sfx)),
    shutter: () => { hiss(t, .03, .5, 3200); hiss(t + .07, .05, .35, 2100); },
    growl: () => { for (let i = 0; i < 2; i++) { const o = tone((a > 1 ? 250 : 92) + i * 5, t, .5, .22, 'sawtooth', sfx); o.frequency.linearRampToValueAtTime(a > 1 ? 190 : 62, t + .45); } },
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
    boom: () => { hiss(t, 1.1, .6 * a, 130, sfx, 'lowpass'); hiss(t + .15, .7, .09 * a, 3800); },
  })[k]?.();
}
