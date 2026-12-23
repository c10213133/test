import * as THREE from 'three';
import { LITE } from './gpu.js';
import { paintMix, paintTable, tableKind, TABLE, KINDS, paintU } from './paint.js';
// Many of the same thing for little: models with fewer triangles for the distance, copies that are drawn only where they can be seen
// or throw a shadow into view, and all people of a place in two draw calls.
const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere(), _v = new THREE.Vector3();

// Fewer triangles for things a few steps away: corners that share a small cell and face the same way become one.
export function thin(g, cell) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, map = new Map(), to = new Uint32Array(p.count), A = []; const nx = n.array;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = [x / cell, y / cell, z / cell].map(Math.round).join() + (n.getX(i) > .5 ? 'r' : n.getX(i) < -.5 ? 'l' : '') + (n.getY(i) > .6 ? 'u' : n.getY(i) < -.6 ? 'd' : '') + (n.getZ(i) > .5 ? 'f' : n.getZ(i) < -.5 ? 'b' : ''); let q = map.get(k); if (q === undefined) { map.set(k, q = A.length); A.push(new Float64Array(10)); } const a = A[q]; to[i] = q; a[0] += x; a[1] += y; a[2] += z; a[3] += n.getX(i); a[4] += n.getY(i); a[5] += n.getZ(i); if (c) { a[6] += c.getX(i); a[7] += c.getY(i); a[8] += c.getZ(i); } a[9]++; }
  const P = new Float32Array(A.length * 3), N = new Float32Array(A.length * 3), C = new Float32Array(A.length * 3), I = [], ix = g.index, m = ix ? ix.count : p.count; A.forEach((a, i) => { const l = Math.hypot(a[3], a[4], a[5]) || 1; for (let j = 0; j < 3; j++) { P[i * 3 + j] = a[j] / a[9]; N[i * 3 + j] = a[3 + j] / l; C[i * 3 + j] = a[6 + j] / a[9]; } });
  for (let i = 0; i < m; i += 3) { const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], d = to[ix ? ix.getX(i + 2) : i + 2]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  const o = new THREE.BufferGeometry(); o.userData.to = to; o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (c) o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(I); return o;
}
// joins meshes: every one brings its joint number and a function that fills its own attributes
export function join(list, names, bare) { // list: [{ g, m (matrix or null), j, set(i, out) }]
  let n = 0, ni = 0; for (const q of list) { n += q.g.attributes.position.count; ni += (q.g.index || q.g.attributes.position).count; }
  const A = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), aJ: new Uint8Array(n) }, S = { position: 3, normal: 3, color: 3, aJ: 1 }; for (const k in names) { A[k] = new Float32Array(n * names[k]); S[k] = names[k]; }
  const I = new (n > 65535 ? Uint32Array : Uint16Array)(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0, oi = 0;
  for (const q of list) { const p = q.g.attributes.position, r = q.g.attributes.normal, c = q.c, vc = q.vc && q.g.attributes.color, ix = q.g.index; nm.getNormalMatrix(q.m);
    for (let i = 0; i < p.count; i++) { const j = o + i; v.fromBufferAttribute(p, i).applyMatrix4(q.m).toArray(A.position, j * 3); v.fromBufferAttribute(r, i).applyMatrix3(nm).normalize().toArray(A.normal, j * 3); A.color[j * 3] = (c ? c.r : 1) * (vc ? vc.getX(i) : 1); A.color[j * 3 + 1] = (c ? c.g : 1) * (vc ? vc.getY(i) : 1); A.color[j * 3 + 2] = (c ? c.b : 1) * (vc ? vc.getZ(i) : 1); A.aJ[j] = q.j; for (const k in names) A[k].set(q[k], j * names[k]); }
    if (ix) for (let i = 0; i < ix.count; i++) I[oi++] = ix.getX(i) + o; else for (let i = 0; i < p.count; i++) I[oi++] = i + o; o += p.count; }
  const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(A[k], S[k])); g.setIndex(new THREE.BufferAttribute(I, 1)); if (bare) { g.deleteAttribute('aJ'); if (!list.some(q => q.vc)) g.deleteAttribute('color'); } return g;
}

// ---- one material for a place, see paintTable ----
export class Mix {
  constructor() { this.src = []; this.kind = []; this.u = { a: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) }, b: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) }, c: { value: Array.from({ length: TABLE }, () => new THREE.Vector4()) } }; this.mats = {}; }
  slot(m, k) { let i = this.src.indexOf(m); if (i < 0) { if (this.src.length >= TABLE) return -1; i = this.src.push(m) - 1; this.kind[i] = k; this.refresh(i); } return i; }
  material(color, side) { return this.mats[(color ? 'c' : '') + side] ||= paintTable(new THREE.MeshStandardMaterial({ name: 'mix', vertexColors: !!color, side, emissive: 0 }), this.u); }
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
const casts = (x, y, z, r) => Math.abs(x * _r.x + y * _r.y + z * _r.z) < CAST + r && Math.abs(x * _u.x + y * _u.y + z * _u.z) < CAST + r;
export class Thicket {
  constructor(parts, group, mats, small, ground) {
    const n = this.n = mats.length; this.g = group; this.small = small; this.M = new Float32Array(n * 16); mats.forEach((m, i) => m.toArray(this.M, i * 16)); this.K = new Uint8Array(n); this.D = new Float32Array(n);
    const ball = new THREE.Sphere(), box = new THREE.Box3(); let tris = 0; for (const p of parts) { p.geometry.boundingBox || p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); tris += (p.geometry.index || p.geometry.attributes.position).count / 3; } box.getBoundingSphere(ball); this.r = ball.radius; this.S = new Float32Array(n * 4); this.ball = ball; for (let i = 0; i < n; i++) this.place(i);
    this.C = parts[0].instanceColor ? parts[0].instanceColor.array.slice() : null; this.stale = false; const set0 = parts[0]; if (parts.length === 1) { set0.setMatrixAt = (i, m) => { m.toArray(this.M, i * 16); this.place(i); this.stale = true; }; set0.setColorAt = (i, c) => { if (this.C) c.toArray(this.C, i * 3); this.stale = true; }; } // later changes go to the full list
    const set = (list, only) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), col = this.C ? new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3) : null; at.setUsage(THREE.DynamicDrawUsage); col?.setUsage(THREE.DynamicDrawUsage); const s = { at, col, list, all: 0, only }; for (const q of list) { q.instanceMatrix = at; if (col) q.instanceColor = col; if (only) { q.castShadow = true; q.onBeforeShadow = () => { q.count = s.all; }; q.onBeforeRender = () => { q.count = 0; }; } else q.castShadow = false; } return s; };
    this.casts = parts[0].castShadow; const copy = (g, p, cast) => { const q = new THREE.InstancedMesh(g, p.material, 0); q.receiveShadow = !cast; q.layers.mask = p.layers.mask; if (cast) q.layers.set(1); q.boundingSphere = p.boundingSphere; q.userData.live = true; p.parent.add(q); return q; }; let light = parts.map(p => p.geometry);
    this.lo = null;
    if (n > 1 && (tris > 160 || n > 100 && tris > 40)) { // the light version, one mesh for each part that has triangles worth saving
      const cell = ball.radius / (LITE ? 11 : 16), L = parts.map((p, i) => { const g = p.geometry, c = (g.index || g.attributes.position).count / 3, P = g.userData.parts, l = g.userData.lite?.[cell] || (P ? g.userData.fuse(P.map(q => ({ ...q, g: (q.g.index || q.g.attributes.position).count > 90 ? thin(q.g, cell) : q.g }))) : c > 40 && plain(g) ? thin(g, cell) : g); (g.userData.lite ||= {})[cell] = l; light[i] = l; return copy(l, p, false); });
      this.lo = set(L); }
    this.hi = set(parts); this.sh = this.casts ? set(parts.map((p, i) => copy(light[i], p, true)), true) : null;
  }
  place(i) { _m.fromArray(this.M, i * 16); _v.copy(this.ball.center).applyMatrix4(_m).toArray(this.S, i * 4); this.S[i * 4 + 3] = this.r * _m.getMaxScaleOnAxis(); }
  sort(eye, fr, focus, px, mirror) {
    this.stale = false; const C = this.C, HC = this.hi.col?.array, LC = this.lo?.col?.array, W = this.g.matrixWorld, { n, M, S, K, hi, lo } = this, near = (LITE ? 4 : 9) + this.r * (LITE ? 3.2 : 6), wide = mirror && !this.small; let a = 0, b = 0, h = 0; const SM = this.sh?.at.array;
    for (let i = 0; i < n; i++) { const j = i * 4; _s.center.fromArray(S, j).applyMatrix4(W); const r = S[j + 3], c = _s.center, d = c.distanceTo(eye) - r; _s.radius = r + .4 + Math.max(0, d) * .05; let k = 0; if (r * px > d * (LITE ? 1.7 : 1.1) && (wide || fr.intersectsSphere(_s))) k |= 1; if (this.casts && (!LITE || r > .1 && r > c.distanceTo(focus) * .014) && casts(c.x - focus.x, c.y - focus.y, c.z - focus.z, r)) k |= 2; if (k && lo && d > near) k |= 4; K[i] = k; }
    const A = hi.at.array, B = lo?.at.array; for (let i = 0; i < n; i++) { const k = K[i], q = i * 16; if (k & 1) { const f = k & 4, D = f ? B : A, p = f ? b++ : a++, o = p * 16; for (let j = 0; j < 16; j++) D[o + j] = M[q + j]; if (C) { const c = f ? LC : HC; for (let j = 0; j < 3; j++) c[p * 3 + j] = C[i * 3 + j]; } } if (k & 2) { const o = h++ * 16; for (let j = 0; j < 16; j++) SM[o + j] = M[q + j]; } }
    flush(hi, a); if (lo) flush(lo, b); if (SM) flush(this.sh, h);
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

// ---- people ----
// The model has 16 meshes in 10 materials on 6 joints. They become one mesh; each corner knows its joint, its paint and which of the
// person's four colours it takes. Joints and colours of every person stand in one small texture, a row for each.
const PKINDS = ['cloth', 'skin', 'wood', 'metal', 'stone', 'plaster', 'leaf', 'roof', 'foil', 'mosaic'], SLOTS = ['shirt', 'pants', 'skin', 'hair'], CAP = 40, JP = 6, ROW = JP * 3 + 4;
export const part = k => k.isMesh && !k.children.length && !Array.isArray(k.material) && !!k.geometry.attributes.normal, holders = root => { const L = []; root.traverse(o => { if (!o.isMesh && o.children.some(part)) L.push(o); }); return L; };
let model = null;
export function personModel(src) {
  if (model) return model; const list = [], far = []; const H = holders(src); if (H.length > JP) console.error('person: too many joints');
  H.forEach((h, j) => { const ms = h.children.filter(part), cast = ms.some(m => m.material.name === 'shirt' || m.material.name === 'pants') ? 1 : 0;
    for (const m of ms) { m.updateMatrix(); const mat = m.material, K = KINDS[mat.name], s = K?.[1]?.scale || 1, k = K?.[1]?.bump ?? .03, sl = SLOTS.indexOf(mat.name) + 1, q = { g: m.geometry, m: m.matrix.clone(), j, c: sl ? null : mat.color, vc: mat.vertexColors, aK: [K ? PKINDS.indexOf(K[0]) + 1 : 0, s, k / s, 0], aM: [mat.roughness, mat.metalness], aT: [sl], aS: [cast] }; list.push(q); m.geometry.computeBoundingSphere(); far.push({ ...q, g: (m.geometry.index || m.geometry.attributes.position).count > 150 ? thin(m.geometry, m.geometry.boundingSphere.radius / (h.name === 'p_head' ? 3.6 : 2.8)) : m.geometry }); } });
  const A = { aK: 4, aM: 2, aT: 1, aS: 1 }; return model = [join(list, A), join(far, A)];
}
const HEAD = `uniform highp sampler2D uCrowd;attribute float aJ;attribute float aR;attribute float aT;mat4 jm_(){int j=int(aJ+.5)*3,r=int(aR+.5);return transpose(mat4(texelFetch(uCrowd,ivec2(j,r),0),texelFetch(uCrowd,ivec2(j+1,r),0),texelFetch(uCrowd,ivec2(j+2,r),0),vec4(0.,0.,0.,1.)));}`;
export class Crowd {
  constructor(scene) { this.scene = scene; this.data = new Float32Array(CAP * ROW * 4); this.tex = new THREE.DataTexture(this.data, ROW, CAP, THREE.RGBAFormat, THREE.FloatType); this.u = { uCrowd: { value: this.tex } }; this.sets = null; this.inv = new THREE.Matrix4(); }
  build(geos) {
    const mat = paintMix(new THREE.MeshStandardMaterial({ name: 'person', vertexColors: true, side: THREE.DoubleSide }), PKINDS, { head: HEAD, normal: 'mat4 J_=jm_();objectNormal=mat3(J_)*objectNormal;', begin: 'transformed=(jm_()*vec4(transformed,1.)).xyz;', colour: 'if(aT>.5)vColor.rgb*=texelFetch(uCrowd,ivec2(' + JP * 3 + '+int(aT+.5)-1,int(aR+.5)),0).rgb;', uniforms: this.u });
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;' + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(jm_()*vec4(transformed,1.)).xyz*aS;'); }; dm.customProgramCacheKey = () => 'crowd';
    this.sets = [geos[0], geos[1], geos[1]].map((g, i) => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); const at = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); at.setUsage(THREE.DynamicDrawUsage); o.setAttribute('aR', at); const m = new THREE.Mesh(o, mat); m.name = 'people'; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = i === 2; m.customDepthMaterial = dm; m.layers.set(1); const s = { m, at, all: 0 }; m.onBeforeShadow = () => { o.instanceCount = s.all; }; m.onBeforeRender = () => { o.instanceCount = i === 2 ? 0 : s.all; }; this.scene.add(m); return s; });
  }
  sync(people, cam, focus) { // after every matrix is up to date, before the frame is drawn
    if (!people.length) return; if (!this.sets) this.build(people[0].model); const D = this.data, [hi, lo, sh] = this.sets, ox = Math.round(focus.x), oy = Math.round(focus.y), oz = Math.round(focus.z); let row = 0; hi.all = lo.all = sh.all = 0;
    cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < people.length && row < CAP; i++) { const p = people[i]; if (!p.root.visible || !p.shown) continue; const e = p.root.matrixWorld.elements;
      let k; { _s.center.set(e[12], e[13] + .85, e[14]); _s.radius = 1.3; const d = _s.center.distanceTo(cam.position); k = (_f.intersectsSphere(_s) ? 1 : 0) | (casts(e[12] - focus.x, e[13] + .85 - focus.y, e[14] - focus.z, 1) ? 2 : 0) | (d > (LITE ? 7 : 13) ? 4 : 0); }
      if (!(k & 3)) continue; if (k & 1) { const s = k & 4 ? lo : hi; s.at.array[s.all++] = row; } if (k & 2) sh.at.array[sh.all++] = row; let o = row++ * ROW * 4;
      for (const h of p.joints) { const m = h.matrixWorld.elements; for (let c = 0; c < 3; c++) { D[o++] = m[c]; D[o++] = m[4 + c]; D[o++] = m[8 + c]; D[o++] = m[12 + c] - (c === 0 ? ox : c === 1 ? oy : oz); } } o = (row - 1) * ROW * 4 + JP * 12; for (const c of p.tint) { D[o++] = c.r; D[o++] = c.g; D[o++] = c.b; o++; } }
    if (row) this.tex.needsUpdate = true;
    for (const s of this.sets) { s.m.visible = s.all > 0; if (!s.all) continue; s.m.position.set(ox, oy, oz); s.m.updateMatrixWorld(true); s.at.needsUpdate = true; }
  }
}

// ---- soft light around lamps, candles and bulbs after dark: one draw call where the glow pass is left out ----
const haloMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { n: paintU.night, h: { value: 500 } },
  vertexShader: 'attribute vec4 aC;attribute vec2 aB;uniform float n,h;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;p.xyz*=1.-min(.5,aC.w*1.1/max(d,.1));gl_Position=projectionMatrix*p;float r=aC.w*h*projectionMatrix[1][1]*.5/max(d,.1),k=aB.x*(aB.y+(1.-aB.y)*n)*n;gl_PointSize=min(400.,r*7.+h*.06);c=aC.rgb*min(1.,k*.5)*smoothstep(h*.002,h*.018,r)*.8*(1.-smoothstep(120.,420.,d));if(d<.1||k<.05)gl_Position=vec4(2.,2.,2.,1.);}',
  fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=1.-r;gl_FragColor=vec4(c*(a*a*a*.75+a*a*.25),1.);}' });
let HM = null; export const haloU = () => HM && HM.uniforms;
export class Halos {
  constructor() { this.L = new Map(); }
  add(root, m, base, min, g, mat) { // mat: from the mesh to root
    if (!LITE || base < 1.25 || !m.emissive) return; g.boundingSphere || g.computeBoundingSphere(); const r = g.boundingSphere.radius * mat.getMaxScaleOnAxis(); if (r > 1.1 || r < .02) return;
    let q = this.L.get(root); if (!q) this.L.set(root, q = []); const p = new THREE.Vector3().copy(g.boundingSphere.center).applyMatrix4(mat), e = m.emissive, k = 1 / Math.max(e.r, e.g, e.b, .01); q.push([p.x, p.y, p.z, Math.pow(e.r * k, .9), Math.pow(e.g * k, .9), Math.pow(e.b * k, .9), r, base, min]);
  }
  build() { for (const [root, q] of this.L) { const g = new THREE.BufferGeometry(), at = (f, n) => new THREE.Float32BufferAttribute(q.flatMap(f), n); g.setAttribute('position', at(a => a.slice(0, 3), 3)); g.setAttribute('aC', at(a => a.slice(3, 7), 4)); g.setAttribute('aB', at(a => a.slice(7), 2)); const o = new THREE.Points(g, HM ||= haloMat()); o.renderOrder = 7; o.layers.set(1); o.userData.live = true; o.name = 'halos'; root.add(o); } this.L.clear(); }
}
