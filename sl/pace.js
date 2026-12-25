// Keeps the frame rate steady by changing how many pixels are drawn, a small step at a time.
// It looks at the time between frames only: no timer queries and no read-backs, which make phones wait.
const STEP = .89, N = 60;
export function firstGuess(gl, touch) { // millions of pixels this device should draw comfortably, and the starting level
  let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { }
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, big = Math.min(screen.width, screen.height) > 700;
  if (touch) { let mp = 1.5; /* a phone screen has 2.5 to 3 million pixels: far fewer look like coarse grain. Pace steps down where the phone cannot keep up */ if (/Mali-(T|4|G3|G5)|Adreno.*\b[2-5]\d\d\b|Adreno.*\b6[01]\d\b|PowerVR/i.test(name) || mem <= 3 || cores <= 4 && !/Apple/i.test(name)) mp = .62; else if (/Adreno.*\b(7[3-9]\d|8\d\d)\b|Mali-G7[1-9]\d|Immortalis|Xclipse/i.test(name)) mp = 1.7; if (big) mp *= 1.6; return { mp, lvl: 1 }; }
  if (/SwiftShader|llvmpipe|Basic Render/i.test(name)) return { mp: .5, lvl: 0 };
  if (/Intel/i.test(name) && !/Arc|Xe/i.test(name) || mem <= 4 || cores <= 2) return { mp: 1.3, lvl: 1 };
  return { mp: /Intel|Radeon\(TM\) Graphics|Vega/i.test(name) ? 2.2 : 6, lvl: 2 };
}
export class Pace {
  // apply(pr): draw with this pixel ratio from the next frame on. level(d): one step of detail down or up, asked for only while the screen is dark
  constructor({ touch, apply, level, keep }) { this.touch = touch; this.apply = apply; this.level = level; this.keep = keep; this.t = new Float32Array(N); this.s = new Float32Array(N); this.n = 0; this.pr = 1; this.min = .8; this.max = 2; this.goal = 1 / 60; this.period = 1 / 60; this.good = 0; this.need = 5; this.wait = 0; this.from = 0; this.tries = 0; this.was = 0; this.up = -99; this.now = 0; this.want = 0; this.on = false; this.last = 0; }
  set(pr, min, max) { this.min = Math.min(min, max); this.max = max; this.pr = Math.min(max, Math.max(this.min, pr)); this.reset(); }
  reset() { this.n = 0; this.wait = 20; this.tries = 0; }
  // screens of 100 Hz and more on phones: draw every second frame, which is steady and keeps the phone cool
  skip(ms) { if (this.touch && this.period < .0101 && ms - this.last < 14.5) return true; this.last = ms; return false; }
  beat(raw) { if (raw < .0101 && raw > .003) { if (++this.fast > 40) this.period = 1 / 120; } else this.fast = 0; }
  frame(raw, quiet) {
    if (!this.on) return; this.now += raw; if (raw > .25) { this.reset(); return; } if (this.wait > 0) { this.wait--; return; }
    this.t[this.n++] = raw; if (this.want && quiet) { const w = this.want; this.want = 0; this.up = this.now; this.go(w); return; } if (this.n < N) return; this.n = 0;
    this.s.set(this.t); this.s.sort(); const mid = this.s[N >> 1]; let bad = 0; for (let i = 0; i < N; i++) if (this.t[i] > this.goal * 1.5) bad++;
    if (this.goal > .03 && mid < .025) { this.goal = 1 / 60; this.tries = 0; } // full speed is back (low power mode was turned off)
    const slow = mid > this.goal * 1.25; if (!slow && bad > N * .2 && !this.twice) { this.twice = 1; this.good = 0; return; } /* a few long frames, but the usual one is in time: wait for a second look before the picture changes */ if (bad <= N * .2) this.twice = 0;
    if (slow || bad > N * .2) { // too slow
      this.good = 0; this.want = 0; if (this.now - this.up < 12) { this.need = Math.min(900, this.need * 5); this.up = -99; }
      if (!this.tries) { this.from = this.pr; this.was = mid; } this.tries++;
      if (this.tries > 3 && mid > this.was * .9) { // fewer pixels change nothing: the browser is holding the rate (low power mode) or the processor is the limit
        if (mid > .029 && mid < .038) { this.goal = 1 / 30; this.go(this.from); } else { this.drop = 1; this.go(Math.max(this.min, this.from * STEP)); } this.tries = 0; this.wait = 240; return; }
      if (this.pr > this.min + .01) this.go(this.pr * (slow ? Math.max(STEP * STEP, Math.min(STEP, Math.sqrt(this.goal * 1.08 / mid))) : STEP)); /* far too slow: one step of the right size instead of two that are seen */ else this.drop = 1;
    } else { // in low power mode (goal 1/30) the picture stays as it is: spare room cannot be seen from here
      this.tries = 0; if (bad <= 2) this.good += N * this.goal; if (this.goal < .03 && this.good > this.need) { this.good = 0; if (this.pr < this.max - .01) this.want = this.pr / STEP; else this.lift = 1; } }
  }
  go(pr) { pr = Math.min(this.max, Math.max(this.min, pr)); this.n = 0; this.wait = 12; if (Math.abs(pr - this.pr) < .005) return; this.pr = pr; this.apply(pr); this.keep(pr); }
  dark() { if (!this.on) return; if (this.drop) this.level(-1); else if (this.lift && this.now > 60) this.level(1); this.drop = this.lift = 0; if (this.want) { const w = this.want; this.want = 0; this.up = this.now; this.go(w); } this.reset(); }
}
