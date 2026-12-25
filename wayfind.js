// The marker leads round walls. For the goal of a step a map of distances is worked out once (a flood over half-metre cells of what can be walked on);
// from any place the way is then only a walk downhill on it. As long as the goal can be reached in a straight line nothing changes.
const C = .5, R = .4, FAR = 65535;
let zone = null, open = null, dist = null, Q = null, x0 = 0, z0 = 0, W = 0, H = 0, key = '', okGoal = false; const P = [0, 0, 0];
const at = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
function build(z) { // 1 where a bear can stand: water for a paddle boat, floor for paws
  zone = z; key = ''; open = null; if (z.via || z.hold || z.layer || z.dive || z.sea || z.drive || z.start || z.jeep) return; const wet = z.water_, rects = wet || z.rects, r = wet ? .95 : R; if (!rects?.length) return;
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of rects) { a = Math.min(a, q[0]); b = Math.max(b, q[1]); c = Math.min(c, q[2]); d = Math.max(d, q[3]); } W = Math.ceil((b - a) / C); H = Math.ceil((d - c) / C); x0 = a; z0 = c; if (W * H > 60000 || W * H < 9) return;
  open = new Uint8Array(W * H); const fill = (q, r, v) => { const i0 = Math.max(0, Math.ceil((q[0] - r - x0) / C - .5)), i1 = Math.min(W - 1, Math.floor((q[1] + r - x0) / C - .5)), j0 = Math.max(0, Math.ceil((q[2] - r - z0) / C - .5)), j1 = Math.min(H - 1, Math.floor((q[3] + r - z0) / C - .5)); for (let j = j0; j <= j1; j++) open.fill(v, j * W + i0, j * W + Math.max(i0, i1 + 1)); };
  for (const q of rects) fill(q, -r, 1); if (!wet) for (const q of z.cols) if (q[4] > (z.floor || 0) + .3) fill(q, R - .06, 0);
  if (!dist || dist.length < W * H) { dist = new Uint16Array(W * H); Q = new Int32Array(W * H); }
}
function flood(p) { // from the goal outwards; a goal inside a counter starts from the free cells round it
  dist.fill(FAR); okGoal = false; let h = 0, t = 0; const gi = Math.floor((p[0] - x0) / C), gj = Math.floor((p[2] - z0) / C); for (let r = 0; r < 7 && !t; r++) for (let j = gj - r; j <= gj + r; j++) for (let i = gi - r; i <= gi + r; i++) if (i >= 0 && j >= 0 && i < W && j < H && open[j * W + i] && dist[j * W + i] === FAR) { dist[j * W + i] = 0; Q[t++] = j * W + i; }
  okGoal = t > 0; while (h < t) { const k = Q[h++], i = k % W, d = dist[k] + 1; if (i > 0 && open[k - 1] && dist[k - 1] === FAR) { dist[k - 1] = d; Q[t++] = k - 1; } if (i < W - 1 && open[k + 1] && dist[k + 1] === FAR) { dist[k + 1] = d; Q[t++] = k + 1; } if (k >= W && open[k - W] && dist[k - W] === FAR) { dist[k - W] = d; Q[t++] = k - W; } if (k < W * (H - 1) && open[k + W] && dist[k + W] === FAR) { dist[k + W] = d; Q[t++] = k + W; } }
}
const sight = (a, b, c, d, end) => { const n = Math.ceil(Math.hypot(c - a, d - b) / .3); for (let i = 1; i < n - end; i++) { const k = at(a + (c - a) * i / n, b + (d - b) * i / n); if (k < 0 || !open[k]) return false; } return true; };
// the next corner on the way from l to p, or null when it lies straight ahead (or nothing is known)
export function next(z, l, p, name) {
  if (z !== zone) build(z); if (!open) return null; const k = name + p[0].toFixed(0) + p[2].toFixed(0); if (k !== key) { key = k; flood(p); } if (!okGoal || sight(l.x, l.z, p[0], p[2], 9)) return null;
  let c = at(l.x, l.z), best = FAR; if (c < 0) return null; if (dist[c] === FAR) { const m = c; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = m + j * W + i; if (q >= 0 && q < W * H && dist[q] < best) { best = dist[q]; c = q; } } if (best === FAR) return null; }
  let X = 0, Z = 0, n = 0, got = false; for (; n < 60; n++) { let b = c; const i = c % W; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (i + di < 0 || i + di >= W) continue; const q = c + dj * W + di; if (q < 0 || q >= W * H || !open[q]) continue; if (di && dj && (!open[c + di] || !open[c + dj * W])) continue; if (dist[q] < dist[b]) b = q; } if (b === c) break; c = b; const x = x0 + (c % W + .5) * C, y = z0 + (Math.floor(c / W) + .5) * C; if (n > 2 && !sight(l.x, l.z, x, y, 0)) break; X = x; Z = y; got = true; }
  if (!got) return null; P[0] = X; P[1] = p[1]; P[2] = Z; return P;
}
export const reset = () => { zone = null; };
