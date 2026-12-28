// The field of tufts that the coat of the bears is made of, see tufts() in actors.js: C x C x C tufts in a cube of (4 C)^3 points that repeats, two
// bytes each: how high the tuft at this place stands, and its own tone. Worked out once, by a worker beside the downloads.
export function pelt(C) {
  const N = C * 4, F = new Float32Array(N * N * N), D = new Uint8Array(N * N * N * 2), k = 4, R2 = 10.24, m = 4; let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (let z = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const X = (x + r()) * k, Y = (y + r()) * k, Z = (z + r()) * k, h = .56 + .44 * Math.pow(r(), .7), t = r() * 255 | 0, a = Math.floor(X), b = Math.floor(Y), c = Math.floor(Z);
    for (let w = c - m; w <= c + m; w++) { const dz = w + .5 - Z, Dz = dz * dz; if (Dz > R2) continue; const iw = (w + N) % N * N; for (let v = b - m; v <= b + m; v++) { const dy = v + .5 - Y, Dy = Dz + dy * dy; if (Dy > R2) continue; const iv = (iw + (v + N) % N) * N; for (let u = a - m; u <= a + m; u++) { const dx = u + .5 - X, d = Dy + dx * dx; if (d > R2) continue; const f = h * (1 - d / R2), i = iv + (u + N) % N; if (f > F[i]) { F[i] = f; D[i * 2] = f * 255; D[i * 2 + 1] = t; } } } } }
  return D;
}
