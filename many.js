import * as THREE from 'three';
import { LITE } from './gpu.js';
import { rim, CHIPPED } from './look.js';
import { paintMix, paintTable, tableKind, TABLE, KINDS, paintU } from './paint.js';
// Many of the same thing for little: models with fewer triangles for the distance, copies that are drawn only where they can be seen
// or throw a shadow into view, and all people of a place in two draw calls.
const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere(), _v = new THREE.Vector3();

// an attribute's first three numbers of every corner, as getX, getY, getZ would give them, but read in one go
// Working space that is used again and again while a day is built; tidy() gives it back
const desk = {}; const space = (k, T, n, clean) => { let a = desk[k]; if (!a || a.length < n) a = desk[k] = new T(Math.ceil(n * 1.3)); else if (clean) a.fill(0, 0, n); return a; }; export const tidy = () => { for (const k in desk) delete desk[k]; };
export const plainly = (a, k) => { const n = a.count, s = a.itemSize, r = a.array, o = space(k, Float64Array, n * 3); if (a.isInterleavedBufferAttribute || a.isFloat16BufferAttribute || a.normalized && !(r instanceof Int8Array || r instanceof Uint16Array)) { for (let i = 0; i < n; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } return o; }
  if (!a.normalized) { if (s === 3) { for (let i = 0, e = n * 3; i < e; i++) o[i] = r[i]; } else for (let i = 0, j = 0, e = n * 3; i < e; i += 3, j += s) { o[i] = r[j]; o[i + 1] = r[j + 1]; o[i + 2] = r[j + 2]; } }
  else if (r instanceof Int8Array) for (let i = 0, j = 0, e = n * 3; i < e; i += 3, j += s) { o[i] = Math.max(r[j] / 127, -1); o[i + 1] = Math.max(r[j + 1] / 127, -1); o[i + 2] = Math.max(r[j + 2] / 127, -1); }
  else for (let i = 0, j = 0, e = n * 3; i < e; i += 3, j += s) { o[i] = r[j] / 65535; o[i + 1] = r[j + 1] / 65535; o[i + 2] = r[j + 2] / 65535; }
  return o; };
// Fewer triangles for things a few steps away: corners that share a small cell and face the same way become one.
export function thin(g, cell) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, N_ = p.count, to = new Uint32Array(N_), PV = plainly(p, 'p'), NV = plainly(n, 'n'), CV = c && plainly(c, 'c'); let mask = 63; while (mask < N_ * 2) mask = mask * 2 + 1; const T = space('T', Int32Array, mask + 1, true), KX = space('x', Int32Array, N_), KY = space('y', Int32Array, N_), KZ = space('z', Int32Array, N_), S = space('S', Float64Array, N_ * 10, true); let m_ = 0;
  for (let i = 0; i < N_; i++) { const x = PV[i * 3], y = PV[i * 3 + 1], z = PV[i * 3 + 2], u = NV[i * 3], v = NV[i * 3 + 1], w = NV[i * 3 + 2], kx = Math.round(x / cell) * 3 + (u > .5 ? 1 : u < -.5 ? 2 : 0), ky = Math.round(y / cell) * 3 + (v > .6 ? 1 : v < -.6 ? 2 : 0), kz = Math.round(z / cell) * 3 + (w > .5 ? 1 : w < -.5 ? 2 : 0);
    let h = Math.imul(kx, 0x9E3779B1) ^ Math.imul(ky, 0x85EBCA6B) ^ Math.imul(kz, 0xC2B2AE35); h = (h ^ h >>> 15) & mask; let q; for (; ; h = h + 1 & mask) { q = T[h] - 1; if (q < 0) { q = m_++; T[h] = m_; KX[q] = kx; KY[q] = ky; KZ[q] = kz; break; } if (KX[q] === kx && KY[q] === ky && KZ[q] === kz) break; }
    const a = q * 10; to[i] = q; S[a] += x; S[a + 1] += y; S[a + 2] += z; S[a + 3] += u; S[a + 4] += v; S[a + 5] += w; if (c) { S[a + 6] += CV[i * 3]; S[a + 7] += CV[i * 3 + 1]; S[a + 8] += CV[i * 3 + 2]; } S[a + 9]++; }
  const P = new Float32Array(m_ * 3), N = new Float32Array(m_ * 3), C = new Float32Array(c ? m_ * 3 : 0), I = [], ix = g.index, m = ix ? ix.count : p.count; for (let i = 0; i < m_; i++) { const a = i * 10, l = Math.hypot(S[a + 3], S[a + 4], S[a + 5]) || 1; for (let j = 0; j < 3; j++) { P[i * 3 + j] = S[a + j] / S[a + 9]; N[i * 3 + j] = S[a + 3 + j] / l; if (c) C[i * 3 + j] = S[a + 6 + j] / S[a + 9]; } }
  for (let i = 0; i < m; i += 3) { const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], d = to[ix ? ix.getX(i + 2) : i + 2]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  const o = new THREE.BufferGeometry(); o.userData.to = to; o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (c) o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(I); return o;
}
// where a ray meets a mesh first, as Raycaster.intersectObject(mesh)[0] says it, but ten times faster on large models: the triangle is found
// here over plain numbers, and only this one is given to three.js
const RAY = new WeakMap(), _ri = new THREE.Matrix4(), _rr = new THREE.Ray();
export function firstHit(R, mesh) {
  const g = mesh.geometry, ix = g.index.array; let V = RAY.get(g); if (!V) RAY.set(g, V = Float64Array.from(plainly(g.attributes.position, 'p').subarray(0, g.attributes.position.count * 3)));
  _rr.copy(R.ray).applyMatrix4(_ri.copy(mesh.matrixWorld).invert()); const { x: ox, y: oy, z: oz } = _rr.origin, { x: dx, y: dy, z: dz } = _rr.direction; const side = mesh.material.side; let best = -1, near = Infinity;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ax = V[a], ay = V[a + 1], az = V[a + 2], ex = V[b] - ax, ey = V[b + 1] - ay, ez = V[b + 2] - az, fx = V[c] - ax, fy = V[c + 1] - ay, fz = V[c + 2] - az, px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det === 0 || side === 0 && det < 0 || side === 1 && det > 0) continue;
    const k = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * k; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) * k; if (v < 0 || u + v > 1) continue; const t = (fx * qx + fy * qy + fz * qz) * k; if (t >= 0 && t < near) { near = t; best = i; } }
  if (best < 0) return undefined; const { start, count } = g.drawRange; g.setDrawRange(best, 3); const hit = R.intersectObject(mesh, false)[0]; g.setDrawRange(start, count); return hit;
}
// joins meshes: every one brings its joint number and a function that fills its own attributes
export function join(list, names, bare) { // list: [{ g, m (matrix or null), j, set(i, out) }]
  let n = 0, ni = 0; for (const q of list) { n += q.g.attributes.position.count; ni += (q.g.index || q.g.attributes.position).count; }
  const A = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), aJ: new Uint8Array(n) }, S = { position: 3, normal: 3, color: 3, aJ: 1 }; for (const k in names) { A[k] = new Float32Array(n * names[k]); S[k] = names[k]; }
  const ED = names.aI && CHIPPED ? new Uint16Array(n * 4) : null, I = new (n > 65535 ? Uint32Array : Uint16Array)(ni), nm = new THREE.Matrix3(); let o = 0, oi = 0;
  for (const q of list) { const p = q.g.attributes.position, c = q.c, vc = q.vc && q.g.attributes.color, ix = q.g.index, P = plainly(p, 'p'), R = plainly(q.g.attributes.normal, 'n'), V = vc && plainly(vc, 'c'), e = q.m.elements, f = nm.getNormalMatrix(q.m).elements, cr = c ? c.r : 1, cg = c ? c.g : 1, cb = c ? c.b : 1, more = Object.keys(names);
    for (let i = 0, j = o * 3, all = p.count * 3; i < all; i += 3, j += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); A.position[j] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; A.position[j + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; A.position[j + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      const a = R[i], b = R[i + 1], d = R[i + 2], u = f[0] * a + f[3] * b + f[6] * d, v_ = f[1] * a + f[4] * b + f[7] * d, t = f[2] * a + f[5] * b + f[8] * d, l = 1 / (Math.sqrt(u * u + v_ * v_ + t * t) || 1); A.normal[j] = u * l; A.normal[j + 1] = v_ * l; A.normal[j + 2] = t * l;
      A.color[j] = V ? cr * V[i] : cr; A.color[j + 1] = V ? cg * V[i + 1] : cg; A.color[j + 2] = V ? cb * V[i + 2] : cb; }
    A.aJ.fill(q.j, o, o + p.count); for (const k of more) { const s = names[k], T = A[k], v = q[k]; for (let i = o * s, e = (o + p.count) * s; i < e; i += s) for (let j = 0; j < s; j++) T[i + j] = v[j]; }
    if (ED) rim(q.g, A.position, o, ED);
    if (ix) for (let i = 0, a = ix.array; i < a.length; i++) I[oi++] = a[i] + o; else for (let i = 0; i < p.count; i++) I[oi++] = i + o; o += p.count; }
  const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(A[k], S[k])); if (ED) g.setAttribute('aEd', new THREE.Float16BufferAttribute(ED, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); if (bare) { g.deleteAttribute('aJ'); if (!list.some(q => q.vc)) g.deleteAttribute('color'); } return g;
}

// ---- one material for a place, see paintTable ----
export class Mix {
  constructor() { this.src = []; this.kind = []; this.u = { a: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) }, b: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) }, c: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) } }; this.mats = {}; }
  slot(m, k) { let i = this.src.indexOf(m); if (i < 0) { if (this.src.length >= TABLE) return -1; i = this.src.push(m) - 1; this.kind[i] = k; this.refresh(i); } return i; }
  material(color, side, many) { return this.mats[(color ? 'c' : '') + side + (many ? 'm' : '')] ||= /* copies (many) have one of their own: three.js looks up the program anew, with 10 kB of garbage, each time a material changes between plain and copied meshes */ paintTable(new THREE.MeshStandardMaterial({ name: 'mix', vertexColors: !!color, side, emissive: 0 }), this.u); }
  refresh(i) { const m = this.src[i], k = this.kind[i], u = this.u, c = m.color, e = m.emissive, q = m.emissiveIntensity; u.a.value[i].set(k[0], k[1], k[2], m.roughness); u.b.value[i].set(c.r, c.g, c.b, m.metalness); u.c.value[i].set(e.r * q, e.g * q, e.b * q, 0); return m.transparent || !m.visible || m.map; }
  update(lost) { for (let i = 0; i < this.src.length; i++) if (this.src[i] && this.refresh(i)) { const m = this.src[i]; this.src[i] = null; lost(m); } }
}
// the table that takes this material: [mix, slot] or null
export function mixOf(group, m) { const k = tableKind(m); if (!k) return null; const L = group.userData.mix ||= []; for (const q of L) { const i = q.slot(m, k); if (i >= 0) return [q, i]; } const q = new Mix(); L.push(q); return [q, q.slot(m, k)]; }

// ---- scattered copies ----
// parts: the InstancedMeshes of one model; they share one list of places. Near copies use the model, far ones a light version.
// The shadow pass has a list of its own, always of light copies.
// what can throw a shadow into the map: the map looks along the sun, so the distance counts across that direction
const CAST = 25, _r = new THREE.Vector3(1, 0, 0), _u = new THREE.Vector3(0, 0, 1);
export const sunAxes = d => { _r.set(d.z, 0, -d.x).normalize(); _u.crossVectors(d, _r); };
export const casts = (x, y, z, r) => Math.abs(x * _r.x + y * _r.y + z * _r.z) < CAST + r && Math.abs(x * _u.x + y * _u.y + z * _u.z) < CAST + r;
export class Thicket {
  constructor(parts, group, mats, small, ground) {
    const n = this.n = mats.length; this.g = group; this.small = small; this.M = new Float32Array(n * 16); mats.forEach((m, i) => m.toArray(this.M, i * 16)); this.K = new Uint8Array(n); this.D = new Float32Array(n);
    const ball = new THREE.Sphere(), box = new THREE.Box3(); let tris = 0; for (const p of parts) { p.geometry.boundingBox || p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); tris += (p.geometry.index || p.geometry.attributes.position).count / 3; } box.getBoundingSphere(ball); this.r = ball.radius; this.S = new Float32Array(n * 4); this.ball = ball; for (let i = 0; i < n; i++) this.place(i);
    this.C = parts[0].instanceColor ? parts[0].instanceColor.array.slice() : null; this.stale = false; const set0 = parts[0]; if (parts.length === 1) { set0.setMatrixAt = (i, m) => { m.toArray(this.M, i * 16); this.place(i); this.stale = true; }; set0.setColorAt = (i, c) => { if (this.C) c.toArray(this.C, i * 3); this.stale = true; }; } // later changes go to the full list
    const set = (list, only) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), col = this.C ? new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3) : null; at.setUsage(THREE.DynamicDrawUsage); col?.setUsage(THREE.DynamicDrawUsage); const s = { at, col, list, all: 0, only }; for (const q of list) { q.instanceMatrix = at; if (col) q.instanceColor = col; if (only) { q.castShadow = true; q.onBeforeShadow = () => { q.count = s.all; }; q.onBeforeRender = () => { q.count = 0; }; } else q.castShadow = false; } return s; };
    this.casts = parts[0].castShadow; const copy = (g, p, cast) => { const q = new THREE.InstancedMesh(g, p.material, 0); q.receiveShadow = !cast; q.layers.mask = p.layers.mask; if (cast) q.layers.set(1); q.boundingSphere = p.boundingSphere; q.userData.live = true; q.name = p.name; p.parent.add(q); return q; }; let light = parts.map(p => p.geometry);
    this.lo = this.fa = null;
    this.tris = tris; const own = parts.length === 1 && parts[0].geometry.userData.far; if (own || (n > 1 || tris > 700) && (tris > 160 || n > 100 && tris > 40)) { // the light version, one mesh for each part that has triangles worth saving
      const lite = (p, cell) => { const g = p.geometry, c = (g.index || g.attributes.position).count / 3, P = g.userData.parts; return g.userData.far || ((g.userData.lite ||= {})[cell] ||= P ? g.userData.fuse(P.map(q => ({ ...q, g: q.g.userData.far || ((q.g.index || q.g.attributes.position).count > 90 ? thin(q.g, cell) : q.g) }))) : c > 40 && plain(g) ? thin(g, cell) : g); };
      const cell = ball.radius / (LITE ? (tris > 2500 && ball.radius > 5 ? 16 : tris > 1500 ? 7 : 11) : 16), L = parts.map((p, i) => { const l = lite(p, cell); light[i] = LITE && this.casts && tris > 1200 ? lite(p, ball.radius / (ball.radius > 5 ? 5 : 6)) : l; if (LITE && this.casts && p.material.name === 'mix' && light[i] === p.geometry.userData.far && light[i].index.count > 900) light[i] = light[i].userData.outline ||= thin(light[i], ball.radius / 7); /* a shadow needs no more than the outline */ return copy(l, p, false); });
      if (parts.some(p => p.geometry.userData.low)) { this.fa = set(L); this.lo = set(parts.map(p => copy(p.geometry.userData.low || lite(p, cell), p, false))); } else this.lo = set(L); } // a model with a light version of its own (name~lo in its file) shows that in the middle distance
    this.hi = set(parts); this.sh = this.casts ? set(parts.map((p, i) => copy(light[i], p, true)), true) : null;
  }
  place(i) { _m.fromArray(this.M, i * 16); _v.copy(this.ball.center).applyMatrix4(_m).toArray(this.S, i * 4); this.S[i * 4 + 3] = this.r * _m.getMaxScaleOnAxis(); }
  sort(eye, fr, focus, px, mirror) {
    this.stale = false; const C = this.C, HC = this.hi.col?.array, LC = this.lo?.col?.array, W = this.g.matrixWorld, { n, M, S, K, hi, lo } = this, near = LITE && this.tris > 2000 ? 2.5 + (this.r > 5 ? 2 : Math.min(this.r, 3) * 2) : (LITE ? 4 : 9) + this.r * (LITE ? 3.2 : 6) /* rich models change to their light version sooner */, wide = mirror && !this.small, fa = this.fa, away = LITE ? 9 + Math.min(this.r, 5) * 2 : 34 + this.r * 3; let a = 0, b = 0, h = 0, e = 0; const SM = this.sh?.at.array;
    for (let i = 0; i < n; i++) { const j = i * 4; _s.center.fromArray(S, j).applyMatrix4(W); const r = S[j + 3], c = _s.center, d = c.distanceTo(eye) - r; _s.radius = r + .4 + Math.max(0, d) * .05; let k = 0; if (r * px > d * (LITE ? 1.7 : 1.1) && (wide || fr.intersectsSphere(_s))) k |= 1; if (this.casts && (!LITE || r > .1 && r > c.distanceTo(focus) * .014) && casts(c.x - focus.x, c.y - focus.y, c.z - focus.z, r)) k |= 2; if (k && lo && d > near) k |= fa && d > away ? 8 : 4; K[i] = k; }
    const A = hi.at.array, B = lo?.at.array, E = fa?.at.array; for (let i = 0; i < n; i++) { const k = K[i], q = i * 16; if (k & 1) { const f = k & 4, F = k & 8, D = F ? E : f ? B : A, p = F ? e++ : f ? b++ : a++, o = p * 16; for (let j = 0; j < 16; j++) D[o + j] = M[q + j]; if (C) { const c = F ? fa.col.array : f ? LC : HC; for (let j = 0; j < 3; j++) c[p * 3 + j] = C[i * 3 + j]; } } if (k & 2) { const o = h++ * 16; for (let j = 0; j < 16; j++) SM[o + j] = M[q + j]; } }
    flush(hi, a); if (lo) flush(lo, b); if (fa) flush(fa, e); if (SM) flush(this.sh, h);
  }
}
export const plain = g => Object.keys(g.attributes).every(k => ['position', 'normal', 'color', 'uv'].includes(k)) && !g.attributes.position.isInterleavedBufferAttribute;
function flush(s, all) { s.all = all; for (const q of s.list) { q.count = all; q.visible = all > 0; } if (all) { s.at.clearUpdateRanges(); s.at.addUpdateRange(0, all * 16); s.at.needsUpdate = true; if (s.col && !s.only) { s.col.clearUpdateRanges(); s.col.addUpdateRange(0, all * 3); s.col.needsUpdate = true; } } }
export class Thickets { // looks again only when the eye or the bears have moved a little
  constructor() { this.last = null; this.p = new THREE.Vector3(1e9, 0, 0); this.q = new THREE.Quaternion(); this.f = new THREE.Vector3(1e9, 0, 0); this.fov = 0; }
  update(list, cam, focus, h, mirror, moving) {
    let stale = false; for (const t of list) if (t.stale) stale = true; if (list === this.last && !moving && !stale && cam.position.distanceToSquared(this.p) < .06 && focus.distanceToSquared(this.f) < .25 && Math.abs(cam.quaternion.dot(this.q)) > .99985 && Math.abs(cam.fov - this.fov) < 1.5 && this.a === cam.aspect && this.mirror === mirror) return; // half a step or two degrees; the frustum is a little wider than the view
    this.last = list; this.p.copy(cam.position); this.q.copy(cam.quaternion); this.f.copy(focus); this.fov = cam.fov; this.a = cam.aspect; this.mirror = mirror; cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const px = h / 2 / Math.tan(cam.fov * Math.PI / 360);
    for (const t of list) t.sort(cam.position, _f, focus, px, mirror);
  }
  again() { this.last = null; }
}

// ---- soft light around lamps, candles and bulbs after dark: one draw call where the glow pass is left out ----
const haloMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { n: paintU.night, h: { value: 500 }, lk: { value: 1 } },
  vertexShader: 'attribute vec4 aC;attribute vec2 aB;uniform float n,h,lk;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;p.xyz*=1.-min(.5,aC.w*1.1/max(d,.1));gl_Position=projectionMatrix*p;float r=aC.w*h*projectionMatrix[1][1]*.5/max(d,.1),k=aB.x*(aB.y+(1.-aB.y)*n)*n;gl_PointSize=min(400.,r*7.+h*.06);c=aC.rgb*lk*min(1.,k*.5)*smoothstep(h*.002,h*.018,r)*.8*(1.-smoothstep(120.,420.,d));if(d<.1||k<.05)gl_Position=vec4(2.,2.,2.,1.);}',
  fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=1.-r;gl_FragColor=vec4(c*(a*a*a*.75+a*a*.25),1.);}' });
let HM = null; export const haloU = () => HM && HM.uniforms, halosOn = v => { (HM ||= haloMat()).visible = v; }; // not needed where the picture has a glow pass
export class Halos {
  constructor() { this.L = new Map(); }
  add(root, m, base, min, g, mat) { // mat: from the mesh to root
    if (base < 1.25 || !m.emissive) return; g.boundingSphere || g.computeBoundingSphere(); const r = g.boundingSphere.radius * mat.getMaxScaleOnAxis(); if (r > 1.1 || r < .02) return;
    let q = this.L.get(root); if (!q) this.L.set(root, q = []); const p = new THREE.Vector3().copy(g.boundingSphere.center).applyMatrix4(mat), e = m.emissive, k = 1 / Math.max(e.r, e.g, e.b, .01); q.push([p.x, p.y, p.z, Math.pow(e.r * k, .9), Math.pow(e.g * k, .9), Math.pow(e.b * k, .9), r, base, min]);
  }
  build(waits) { for (const [root, q] of this.L) { if (waits?.(root)) continue; this.L.delete(root); const g = new THREE.BufferGeometry(), at = (f, n) => new THREE.Float32BufferAttribute(q.flatMap(f), n); g.setAttribute('position', at(a => a.slice(0, 3), 3)); g.setAttribute('aC', at(a => a.slice(3, 7), 4)); g.setAttribute('aB', at(a => a.slice(7), 2)); const o = new THREE.Points(g, HM ||= haloMat()); o.renderOrder = 7; o.layers.set(1); o.userData.live = true; o.name = 'halos'; root.add(o); } }
}
