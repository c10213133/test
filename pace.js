const STEP = .89, N = 60;
export function firstGuess(gl, touch) {
let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { }
const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, big = Math.min(screen.width, screen.height) > 700;
if (touch) { let mp = .62; if (/Mali-(T|4|G3|G5)|Adreno.*\b[2-5]\d\d\b|Adreno.*\b6[01]\d\b|PowerVR/i.test(name) || mem <= 3 || cores <= 4 && !/Apple/i.test(name)) mp = .40; else if (/Adreno.*\b(7[3-9]\d|8\d\d)\b|Mali-G7[1-9]\d|Immortalis|Xclipse/i.test(name)) mp = .8; if (big) mp *= 1.6; return { mp, lvl: 1 }; }
if (/SwiftShader|llvmpipe|Basic Render/i.test(name)) return { mp: .5, lvl: 0 };
if (/Intel/i.test(name) && !/Arc|Xe/i.test(name) || mem <= 4 || cores <= 2) return { mp: 1.3, lvl: 1 };
return { mp: /Intel|Radeon\(TM\) Graphics|Vega/i.test(name) ? 2.2 : 6, lvl: 2 };
}
export class Pace {
constructor({ touch, apply, level, keep }) { this.touch = touch; this.apply = apply; this.level = level; this.keep = keep; this.t = new Float32Array(N); this.s = new Float32Array(N); this.n = 0; this.pr = 1; this.min = .8; this.max = 2; this.goal = 1 / 60; this.period = 1 / 60; this.good = 0; this.need = 5; this.wait = 0; this.from = 0; this.tries = 0; this.was = 0; this.up = -99; this.now = 0; this.want = 0; this.on = false; this.last = 0; this.ask = 0; this.blank = false; this.gaps = 0; this.asked = -99; this.k = 0; this.odd = false; this.resting = false; }
set(pr, min, max) { if (this.full) { this.full = max; max *= .78; } this.min = Math.min(min, max); this.max = max; this.pr = Math.min(max, Math.max(this.min, pr)); this.reset(); }
brace(on) { if (!this.on || on === !!this.full) return; if (on) { this.full = this.max; this.max = Math.max(this.min, this.max * .78); this.want = 0; if (this.pr > this.max) this.go(this.max); } else { this.max = this.full; this.full = 0; } }
reset(all = true) { this.n = 0; this.wait = 20; if (all) this.tries = 0; }
rest(on) { if (this.resting !== on) { this.resting = on; this.n = 0; this.wait = Math.max(this.wait, 8); } }
empty() { this.blank = true; return true; }
gap(raw) {
if (raw < .0265) { this.gaps = 0; this.ask = 0; if (this.goal > .03) { this.goal = 1 / 60; this.tries = 0; } }
else if (raw < .038 && ++this.gaps >= 4) { this.ask = 0; if (this.goal < .03) { this.goal = 1 / 30; this.want = this.good = this.drop = 0; if (this.tries) this.go(this.from); this.tries = 0; } }
}
probe() { this.ask = 6; this.gaps = 0; this.asked = this.now; this.n = 0; }
skip(ms) {
if (this.touch && this.period < .0101 && ms - this.last < 14.5 || this.resting && ms - this.last < 30) return this.empty();
if (this.ask > 0 && ++this.k % 8 === 0) { this.ask--; return this.empty(); } this.last = ms; return false; }
beat(raw) { if (this.blank) { this.blank = false; this.gap(raw); } if (raw < .0101 && raw > .003) { if (++this.fast > 40) this.period = 1 / 120; } else this.fast = 0; }
frame(raw, quiet) {
if (!this.on) return; this.now += raw; if (raw > .25) { this.reset(false); return; } if (this.ask > 0 || this.resting) { this.n = 0; return; } if (this.wait > 0) { this.wait--; return; }
this.t[this.n++] = raw; if (this.want && quiet) { const w = this.want; this.want = 0; this.up = this.now; this.go(w); return; } if (this.n < N) return; this.n = 0;
this.s.set(this.t); this.s.sort(); const mid = this.s[N >> 1]; let bad = 0; for (let i = 0; i < N; i++) if (this.t[i] > this.goal * 1.5) bad++;
if (this.goal > .03 && mid < .025) { this.goal = 1 / 60; this.tries = 0; }
const slow = mid > this.goal * 1.25; if (!slow && bad > N * .2 && !this.twice) { this.twice = 1; this.good = 0; return; } if (bad <= N * .2) this.twice = 0;
if (slow && this.goal < .03 && mid > .029 && mid < .038 && this.now - this.asked > 20) { this.probe(); return; }
if (slow || bad > N * .2) {
this.good = 0; this.want = 0; if (this.now - this.up < 12) { this.need = Math.min(900, this.need * 5); this.up = -99; }
if (!this.tries) { this.from = this.pr; this.was = mid; } this.tries++;
if (this.tries > 3 && mid > this.was * .9) {
if (mid > .029 && mid < .038) { this.goal = 1 / 30; this.go(this.from); } else { this.drop = 1; this.go(Math.max(this.min, this.from * STEP)); } this.tries = 0; this.wait = 240; return; }
if (this.pr > this.min + .01) this.go(this.pr * (slow ? Math.max(STEP * STEP, Math.min(STEP, Math.sqrt(this.goal * 1.08 / mid))) : STEP)); else this.drop = 1;
} else {
this.tries = 0; if (bad <= 2) this.good += N * this.goal; if (this.goal < .03 && this.good > this.need) { this.good = 0; if (this.pr < this.max - .01) this.want = this.pr / STEP; else this.lift = 1; } }
}
go(pr) { pr = Math.min(this.max, Math.max(this.min, pr)); this.n = 0; this.wait = 12; if (Math.abs(pr - this.pr) < .005) return; this.pr = pr; this.apply(pr); this.keep(pr); }
dark() { if (!this.on) return; if (this.drop) this.level(-1); else if (this.lift && this.now > 60) this.level(1); this.drop = this.lift = 0; if (this.want) { const w = this.want; this.want = 0; this.up = this.now; this.go(w); } this.reset(false); }
}
