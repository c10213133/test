// The coats of the bears. Every point of a part (its own units; u v w = -1 .. 1 across, up, to the front) is told by a pattern how much of the
// main colour it has; the light colour does the rest. Putting on a coat writes vertex colours (the long hair in its three versions, the skin
// that the water mirrors) and the short hair of face, lids and inner ears: no new program, no new buffer, a few milliseconds.
import * as THREE from 'three';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const wob = (x, y, z) => .05 * Math.sin(x * 19 + y * 7) + .05 * Math.sin(y * 17 + z * 11 + 1) + .03 * Math.sin(z * 31 + x * 23); // no edge of a coat is a ruler's line
const PAT = {
  // dark head with a light muzzle, a cape round chest and shoulders, arms and hips; light belly, back and paws
  cape(part, u, v, w) { const q = wob(u, v, w), A = Math.abs(u); if (part === 'ear') return 1; if (part === 'arm') return sm(-.45, -.2, v + q); if (part === 'leg') return sm(-.25, .05, v + q); if (part === 'head') return Math.max(sm(.28, .12, w + q), sm(-.95, -.7, v + q));
    const chest = sm(-.05, .25, w) * sm(.30, .44, v + q * .9 - .16 * (1 - Math.min(1, A * 1.6)) + .10 * A), cape = sm(.34, .46, v + q * .9), hips = sm(-.38, -.52, v + q * .9 + .10 * A); return Math.max(chest, sm(.25, -.05, w) * Math.max(cape, hips)); },
  // one colour, with a light chest and belly
  chest(part, u, v, w) { if (part !== 'body') return 1; const q = wob(u, v, w); return Math.max(sm(.30, .05, w + q * .5), sm(.62, .98, Math.hypot(u / .92, (v + .10) / .80) + q)); },
  all: () => 1
};
// the winter coat, Big Bear's own: straight numbers, not derived like those of the other coats
const WINTER = { p: 'cape', main: [.062, .029, .015], light: [.80, .765, .70], short: new THREE.Color(.118, .060, .034), face: new THREE.Color('#efe4d2'), lid: new THREE.Color(.075, .036, .020), inner: new THREE.Color('#8a5f4a') };
const made = new Map(), PINK = new THREE.Color('#c98f7c'), three = c => [c.r, c.g, c.b];
function recipe(c) { // the short hair is as bright as the long hair round it, which catches more light: twice as much for dark hair, hardly more for light hair
  const key = c.p + c.a + c.b; let R = made.get(key); if (R) return R; const m = new THREE.Color(c.a), l = new THREE.Color(c.b), y = m.r * .3 + m.g * .59 + m.b * .11, k = mix(1.95, 1.08, sm(0, .24, y));
  R = { p: PAT[c.p] ? c.p : 'all', main: three(m), light: three(l), short: m.clone().multiplyScalar(k), face: l.clone().multiplyScalar(1.03), lid: m.clone().multiplyScalar(mix(1.22, .80, sm(.02, .35, y))), inner: m.clone().multiplyScalar(1.3).lerp(PINK, .5) }; if (R.p === 'all') R.face.lerp(m, .35);
  for (const q of ['short', 'face', 'inner']) for (const x of ['r', 'g', 'b']) R[q][x] = Math.min(.92, R[q][x]); if (made.size > 40) made.clear(); made.set(key, R); return R;
}
const plain = g => { const a = g.attributes.color, n = a.count, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } return o; };
function spots(q, p) { // how much main colour each corner of this piece has; kept, for the pattern is asked for again
  const K = q.K ||= {}; if (K[p]) return K[p]; const P = q.g.attributes.position, n = P.count, o = new Float32Array(n), part = (/ear|arm|leg|head/.exec(q.name) || ['body'])[0], b = new THREE.Box3().setFromBufferAttribute(P), m = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).multiplyScalar(.5);
  for (let i = 0; i < n; i++) o[i] = Math.min(1, Math.max(0, PAT[p](part, (P.getX(i) - m.x) / h.x, (P.getY(i) - m.y) / h.y, (P.getZ(i) - m.z) / h.z))); return K[p] = o;
}
export const study = b => { for (const q of b.pelts) { q.own = plain(q.g); for (const p in PAT) spots(q, p); } }; // while loading, so that the first change is as quick as the next
let T = new Float32Array(0), N = new Float32Array(0);
export function dye(b, coat) { // b: Bear, coat: see Bear.setCoat
  const old = coat ? coat.p === 'old' : b.pre === 'B', R = old ? null : coat ? recipe(coat) : WINTER;
  for (const q of b.pelts) { const n = q.g.attributes.position.count; let S;
    if (old) S = q.own; else { if (T.length < n * 3) T = new Float32Array(n * 3); S = T; const K = spots(q, R.p), m = R.main.map(Math.log), d = R.light.map((x, j) => Math.log(x) - m[j]); for (let i = 0; i < n; i++) { const k = 1 - K[i]; for (let j = 0; j < 3; j++) S[i * 3 + j] = k === 0 ? R.main[j] : k === 1 ? R.light[j] : Math.exp(m[j] + d[j] * k); } }
    q.to.forEach((t, w) => { const C = b.geos[w].attributes.color, A = C.array, at = t.at * 3; C.needsUpdate = true; if (!t.map) { for (let i = 0; i < n * 3; i++) A[at + i] = S[i]; return; } // the lighter versions: the mean of the corners that became one
      const M = t.map; if (N.length < t.n) N = new Float32Array(t.n); N.fill(0, 0, t.n); A.fill(0, at, at + t.n * 3); for (let i = 0; i < n; i++) { const o = M[i], a = at + o * 3; N[o]++; A[a] += S[i * 3]; A[a + 1] += S[i * 3 + 1]; A[a + 2] += S[i * 3 + 2]; } for (let o = 0; o < t.n; o++) { const a = at + o * 3, d = 1 / N[o]; A[a] *= d; A[a + 1] *= d; A[a + 2] *= d; } }); }
  b.short.copy(old ? b.short0 : R.short); if (old) b.cheek.set(0, 0, 0, 0); else b.cheek.set(R.short.r, R.short.g, R.short.b, 1);
  b.faces.forEach((L, w) => { const a = b.hards[w].attributes, C = a.color, K = a.aK; for (const f of L) { const c = old ? f.own : R[f.role]; for (let i = f.at; i < f.at + f.n; i++) { C.setXYZ(i, c.r, c.g, c.b); if (f.role === 'face') K.setX(i, old ? f.kind : 0); } } C.needsUpdate = K.needsUpdate = true; });
}
