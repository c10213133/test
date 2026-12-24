import * as THREE from 'three';
import { riverTower } from './arunriver.js';
import { atlas, edges, clouds, SKY, river, motes } from './look.js';
import { lay, low, aim, lamps, Feet, Blobs, shafts, beams } from './mood.js';
import { ENV, LITE } from './gpu.js';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Person, Crowd } from './people.js';
import { crowds } from './crowds.js';
import { casts, Thicket, Thickets, mixOf, join, plain, Halos, haloU, sunAxes, thin } from './many.js';
import { riverfront, station, restRoom, hotelHall } from './streets.js';
import { paint, paintByName, paintU, plainPaint, facade } from './paint.js';

const PI = Math.PI, C = h => new THREE.Color(h);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _fr = new THREE.Frustum(), _bx = new THREE.Box3();
// does the ground-plan segment from a to b pass within r of the rectangle [x0, x1] x [z0, z1]?
function segRect(ax, az, bx, bz, x0, x1, z0, z1, r) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (let i = 0; i < 4; i++) { const p = i === 0 ? -dx : i === 1 ? dx : i === 2 ? -dz : dz, q = i === 0 ? ax - x0 + r : i === 1 ? x1 + r - ax : i === 2 ? az - z0 + r : z1 + r - az; if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
  return true;
}
let seed = 5; export const reseed = n => { seed = n; }; export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

// hour, zenith, horizon, sun colour, sun power, fill, exposure, night (0..1)
const TOD = [
  [0, '#050a1a', '#27243f', '#8fa6d8', .5, .5, 1.12, 1], [5.5, '#0b1530', '#4a4464', '#8fa6d8', .5, .55, 1.12, 1], [6.3, '#38598a', '#f0b48c', '#ffc08a', 1.2, .8, 1, .5],
  [8, '#3f83c9', '#d3e4ec', '#fff0d8', 2.8, 1, .82, 0], [15, '#3a7cc2', '#dfe6e0', '#ffeccb', 3.2, 1, .8, 0], [16.6, '#3f7dbd', '#f0dcb8', '#ffd79c', 3.2, .95, .82, 0],
  [17.6, '#46709f', '#fab87a', '#ffa659', 2.7, .85, .9, .2], [18.3, '#33406f', '#ee7f58', '#ff7a45', 1.0, .7, 1, .75], [19, '#131b3c', '#5c3a58', '#8fa6d8', .45, .55, 1.12, 1], [20.2, '#070c1f', '#2b2745', '#8fa6d8', .5, .5, 1.12, 1], [25, '#050a1a', '#27243f', '#8fa6d8', .5, .5, 1.12, 1]];

const TODC = TOD.map(t => [C(t[1]), C(t[2]), C(t[3])]), _top = C('#000'), _hor = C('#000'), _sun = C('#000'), WHITE = C('#fff'), SEA_DAY = C('#33483c'), SEA_NIGHT = C('#050b10');
const FLOATS = new Set(['ringA', 'ringB', 'frangi', 'r_float', 'r_float2']); // these drift, so world.bake() keeps each in one piece
const SMALL = matchMedia('(pointer:coarse)').matches;
const spare = function () { this.array = EMPTY[this.array.constructor.name]; }, EMPTY = { Float32Array: new Float32Array(0), Int8Array: new Int8Array(0), Uint8Array: new Uint8Array(0), Uint16Array: new Uint16Array(0) };
// position, normal, colour (when used) and the number of the material: all that a mesh needs to join the one material of its place
function bare(g, q) { const o = new THREE.BufferGeometry(), n = g.attributes.position.count, f = k => { const a = g.attributes[k], A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { A[i * 3] = a.getX(i); A[i * 3 + 1] = a.getY(i); A[i * 3 + 2] = a.getZ(i); } o.setAttribute(k, new THREE.BufferAttribute(A, 3)); }; f('position'); f('normal'); if (q.vc) f('color'); o.setAttribute('aI', new THREE.BufferAttribute(new Uint8Array(n).fill(q.slot), 1)); const I = new (n > 65535 ? Uint32Array : Uint16Array)(g.index ? g.index.count : n); for (let i = 0; i < I.length; i++) I[i] = g.index ? g.index.getX(i) : i; o.setIndex(new THREE.BufferAttribute(I, 1)); return o; }
export class World {
  constructor(scene, renderer, kit, cam) {
    this.cam = cam;
    this.scene = scene; this.renderer = renderer; this.kit = kit; this.feet = new Feet(); this.nightMats = []; this.zones = {}; this.people = []; this.anim = []; this.wind = { value: new THREE.Vector3(.3, 0, .15) };
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 160; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .05; this.sun.shadow.autoUpdate = false; // pre() decides when the shadow map is redrawn
    this.skins = []; /* the bears' skin, coloured only in the reflection */ this.stir = 0; this.fdt = 1 / 60; this.fn = 0; this.ticked = false; this.mirrorNow = true; this.fPrev = new THREE.Vector3(); this.cp = new THREE.Vector3(); this.cq = new THREE.Quaternion(); this.mir = null;
    this.hemi = new THREE.HemisphereLight('#fff', '#8a7a66', 1); scene.add(this.sun, this.sun.target, this.hemi);
    this.lights = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ffd7a8', 0, 26, 1.7); scene.add(l); return l; }); // always six, always on; one that is not needed has intensity 0, so no program ever has to be rebuilt
    this.spot = new THREE.SpotLight('#fff2d8', 0, 24, .52, .55, 1.2); scene.add(this.spot, this.spot.target); // the diver's torch, dark on land
    scene.fog = new THREE.Fog('#fff', 60, 900);
    this.fresh = true; scene.updateMatrixWorld = force => { if (!this.fresh) return; this.fresh = false; for (const c of scene.children) if (c.visible) c.updateMatrixWorld(force); this.crowd.sync(this.people, cam, this.fp); }; /* once a frame: the reflection draws the same moment again */ this.crowd = new Crowd(scene, { lite: LITE, cast: casts }); this.thick = new Thickets(); this.halos = new Halos(); this.fp = new THREE.Vector3(); // places that are not on show cost nothing
  }
  // the rest of the set-up, in steps so that the loading screen stays alive: for (const f of world.make()) { f(); await a moment }
  *make() {
    yield () => { paintU.at.value = atlas(this.renderer, !LITE); }; yield () => this.makeSky(); yield () => this.prepKit(); const T = { fac: [] }; for (const v of [0, 1]) yield () => T.fac.push(this.facadeMat(v)); yield () => { T.pave = { look: 'paving' }; T.planks = { look: 'planks' }; reseed(1069938080); this.texs = T; for (const t of T.fac.flatMap(m => [m.map, m.emissiveMap, m.normalMap])) t.onUpdate = () => { t.image.width = t.image.height = 1; }; /* 4 MB a canvas: the graphics chip has its own copy now */ };
    { const c = this.city(); let more = true; while (more) yield () => { more = !c.next().done; }; } yield () => this.setUp(); { const c = this.bakeSteps(); let more = true; while (more) yield () => { more = !c.next().done; }; }
  }
  setUp() {
    this.day1Seed = seed; const scene = this.scene; this.fire = new Fireworks(scene, this.lights[5]); // the rest of the first day: firstDay()
    this.motes = motes(); scene.add(this.motes); this.wi = 0;
  }
  *firstDay() { const s = seed; seed = this.day1Seed; this.onnut(); yield; this.hsr(); yield; this.lounge(); yield; this.flight(); yield; riverfront(this); seed = s; } // built and freed like every other day (days.js); the riverfront stays, it is behind the menu
  // ---- sky ----
  makeSky() {
    const u = this.skyU = { top: { value: C('#000') }, hor: { value: C('#000') }, sunC: { value: C('#fff') }, sunD: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, t: { value: 0 }, opp: { value: C('#000') }, cover: { value: 1 }, disk: { value: 0 }, cl: { value: clouds(this.renderer) } };
    const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: SKY });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); this.sky.scale.setScalar(1500); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.envScene = new THREE.Scene(); const e = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), m); this.envScene.add(e);
    this.envG = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial()); this.envG.position.y = -.6; this.envScene.add(this.envG);
    this.pm = new THREE.PMREMGenerator(this.renderer); this.envT = -9;
  }
  setTime(h, force) { // runs every frame: no new objects here
    const own = this.zone_; if (own?.hour) h = own.hour(h); // a place may run through its evening at its own pace, and tone() may tint the light
    let i = 0; while (i < TOD.length - 2 && TOD[i + 1][0] < h) i++; const a = TODC[i], b = TODC[i + 1], A = TOD[i], B = TOD[i + 1], f = Math.min(1, Math.max(0, (h - A[0]) / (B[0] - A[0])));
    _top.lerpColors(a[0], b[0], f); _hor.lerpColors(a[1], b[1], f); _sun.lerpColors(a[2], b[2], f); const n = this.night = paintU.night.value = A[7] + (B[7] - A[7]) * f, u = this.skyU; u.top.value.copy(_top); u.hor.value.copy(_hor); u.sunC.value.copy(_sun); u.night.value = n;
    const el = Math.sin((h - 6.1) / 12.2 * PI), day = h > 6.1 && h < 18.35, ang = (h - 6.1) / 12.2, D = this.dir ||= new THREE.Vector3();
    if (day) D.set(.75 - ang * 1.45, Math.max(.04, el * .95), -.62); else D.set(-.35, .62, -.5); low(this, day, D); D.normalize(); u.sunD.value.copy(D);
    this.sun.color.copy(_sun); this.sun.intensity = A[4] + (B[4] - A[4]) * f; this.hemi.color.copy(_top).lerp(WHITE, .55); this.hemi.groundColor.copy(_hor).multiplyScalar(.5); this.hemi.intensity = (A[5] + (B[5] - A[5]) * f) * .75; this.exposure = A[6] + (B[6] - A[6]) * f; lay(this, _top, _hor, _sun, n); own?.tone?.(this, h); beams(this, this.skyU.t.value);
    this.scene.fog.color.copy(_hor).lerp(_top, .25); if (n !== this.nightWas || this.nightMats.length !== this.nightN) { this.nightWas = n; this.nightN = this.nightMats.length; for (const m of this.nightMats) m.m.emissiveIntensity = m.base * (m.min + (1 - m.min) * n); }
    this.tint(this.water); if (this.waters) for (const q of this.waters) this.tint(q[0]);
    if (force || Math.abs(h - this.envT) > .22) { this.envT = h; this.envG.material.color.copy(_hor).multiplyScalar(.28); const rt = this.pm.fromScene(this.envScene, 0, .1, 20, { size: ENV }); this.rt?.dispose(); this.rt = rt; this.scene.environment = rt.texture; }
  }
  tint(wt) { const w = wt?.visible && wt.material.uniforms; if (!w?.sunColor) return; const n = this.night; w.sunDirection.value.copy(this.dir); w.sunColor.value.copy(_sun).multiplyScalar(n > .8 ? .25 : .8); w.waterColor.value.copy(this.waterLo.material.uniforms.deep.value); }
  // ---- kit helpers ----
  addKit(root, em) { this.prepKit(root, em); for (const o of [...root.children]) this.kit.add(o); }
  water2(g, slot, y, box) { // a local river surface for later levels
    const wg = new THREE.PlaneGeometry(1400, 1400), W = new Water(wg, { textureWidth: 512, textureHeight: 512, waterNormals: this.waterN, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: slot ? 0x3d5236 : 0x33483c, distortionScale: slot ? .7 : 1.5, fog: true, alpha: 1 }); W.material.uniforms.size.value = slot ? 7 : 5; this.mirror(W, box); const lo = new THREE.Mesh(wg, this.waterLo.material); for (const m of [W, lo]) { m.userData.live = true; m.rotation.x = -PI / 2; m.position.y = y ? y : slot ? 0 : -1.3; g.add(m); } W.visible = this.water.visible; lo.visible = !W.visible; (this.waters ||= []).push([W, lo]);
  }
  prepKit(root = this.kit, em0) {
    const em = em0 || { lit: [1.1, .5], window: [.9, .12], doorlit: [1.2, .4], shipwin: [1.3, .2], lampglow: [4, .05], candle: [3, .3], porcelain: [.34, 0], glazeRed: [.3, 0], glaze: [.18, 0], glass: [.2, 0], cable: [.35, 0], concrete: [.07, 0] }, done = new Set();
    root.traverse(o => { if (!o.isMesh || done.has(o.material)) return; const m = o.material; done.add(m); m.envMapIntensity = 1; paintByName(m); const e = em[m.name]; if (e) { m.emissive = m.color.clone(); if (['porcelain', 'glass', 'concrete', 'cream', 'goldleaf'].includes(m.name)) m.emissive = C('#ffb765'); if (m.name === 'lampglow') m.emissive = C('#ffb255'); this.nightMats.push({ m, base: e[0], min: e[1] }); } });
  }
  get(n) { const o = this.kit.getObjectByName(n); if (!o) throw new Error('model ' + n); return o; }
  foot(n) { // the part of a model that touches the ground: [x0, x1, z0, z1, height]
    const o = this.get(n); if (o.userData.foot !== undefined) return o.userData.foot; o.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), b = [1e9, -1e9, 1e9, -1e9, 0]; let lo = 1e9; const each = f => o.traverse(k => { if (!k.isMesh) return; M.multiplyMatrices(inv, k.matrixWorld); const p = k.geometry.attributes.position; for (let i = 0; i < p.count; i++) f(v.fromBufferAttribute(p, i).applyMatrix4(M)); });
    each(v => { if (v.y < lo) lo = v.y; if (v.y > b[4]) b[4] = v.y; }); each(v => { if (v.y < lo + .4) { b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.z); b[3] = Math.max(b[3], v.z); } }); return o.userData.foot = Math.abs(lo) < .12 && b[4] > .12 && b[1] - b[0] < 30 ? b : null;
  }
  put(n, g, x, y, z, r = 0, s = 1, small = true) { const o = this.get(n).clone(); o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); if (n !== 'stamp' && !FLOATS.has(n)) { const f = this.foot(n); if (f) { o.updateMatrix(); this.feet.add(g, o.matrix, ...f); } } if (FLOATS.has(n)) o.userData.rig = true; o.traverse(k => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; if (small) k.layers.set(1); } }); g.add(o); return o; }
scatter(n, g, list, small = true, cast = true) { const T = this.turns?.[n]; if (T && !small?.one) { T.forEach((q, i) => { const l = list.filter((_, k) => (k * 7 + (k >> 2)) % T.length === i); if (l.length) this.scatter(q, g, l, small ? { one: 1 } : { one: 1, big: 1 }); }); return; } if (small?.one) small = !small.big; // all copies of one model in one group end up in one list; plant() builds them before anything is drawn
    this.get(n); let q = (this.pend ||= []).find(q => q.n === n && q.g === g && q.small === small && q.cast === cast); if (!q) this.pend.push(q = { n, g, small, cast, list: [] }); q.list.push(...list);
  }
  plant() {
    this.own = null;
    const Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), P = this.pend; this.pend = [];
    for (const { n, g, small, cast, list } of P) {
      const src = this.get(n), mats = list.map(([x, y, z, r = 0, s = 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, r), new THREE.Vector3(s, s, s))), parts = [], raw = [], sets = new Map(), one = new THREE.Matrix4(), ft = this.foot(n), lk = this.kit.children.find(o => o.name === n.replace('~warm', '') + '~lo'), low = lk ? {} : null; lk?.traverse(k => { if (k.isMesh) low[k.material.name] = k.geometry; }); if (ft) for (const q of mats) this.feet.add(g, q, ...ft); let top = g; while (top.parent && top.parent !== this.scene) top = top.parent;
      src.traverse(k => { if (!k.isMesh) return; raw.push(k); const m = k.material, nm = this.nightMats.find(q => q.m === m); if (nm) for (const q of mats) this.halos.add(g, m, nm.base, nm.min, k.geometry, q); const x = plain(k.geometry) && k.geometry.attributes.normal ? mixOf(top, m) : null; if (!x) { parts.push([k.geometry, m]); return; } const vc = m.vertexColors && !!k.geometry.attributes.color, mat = x[0].material(vc, m.side), L = sets.get(mat) || []; L.push({ g: k.geometry, m: one, j: 0, vc, aI: [x[1]], mn: m.name.replace('~warm', '') }); sets.set(mat, L); });
      // a place that asks for it (group.userData.pour): a handful of copies becomes plain meshes, which bake() pours into the one mesh of their
      // corner of the place. No list of its own, no light version, but two or three draw calls less each.
      if (top.userData.pour && g === top) { const t1 = raw.reduce((a, k) => a + (k.geometry.index || k.geometry.attributes.position).count / 3, 0), sum = t1 * list.length;
        if ((sum <= top.userData.pour || list.length < 3 && t1 <= 3600) && raw.every(k => !k.material.transparent && plainPaint(k.material) && !k.children.length)) {
          const b = new THREE.Box3().setFromObject(src), big = b.getSize(_v).length() * Math.max(...list.map(q => q[4] || 1)) > 2.6; // the smallest things keep only the soft shade under them
          for (const q of mats) for (const k of raw) { const o = new THREE.Mesh(k.geometry, k.material); q.decompose(o.position, o.quaternion, o.scale); if (o.position.y < -300) continue; o.name = n; o.userData.pour = true; o.castShadow = cast && big; o.receiveShadow = true; if (small) o.layers.set(1); g.add(o); } continue; } }
      for (const [mat, L] of sets) { const f = q => join(q, { aI: 1 }, true), g = f(L); g.userData.parts = L; g.userData.fuse = f; if (low) { const l = L.filter(q => low[q.mn]).map(q => ({ ...q, g: low[q.mn] })); if (l.length) g.userData.low = f(l); } const fk = !low && sets.size === 1 && !parts.length && this.kit.children.find(o => o.name === n + '_far'); if (fk) { const l = []; fk.traverse(k => { const q = k.isMesh && L.find(q => q.mn === k.material.name.replace('~warm', '')); if (q) l.push({ ...q, g: k.geometry }); }); g.userData.far = f(l); } /* a light version made for it in its file */ parts.push([g, mat]); }
      const M = parts.map(([geo, mat]) => { const im = new THREE.InstancedMesh(geo, mat, list.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.name = n; im.castShadow = cast; im.receiveShadow = true; if (small) im.layers.set(1); im.computeBoundingSphere(); g.add(im); return im; });
      if ((list.length > 2 || M[0].geometry.userData.far || parts.reduce((a, [q]) => a + (q.index || q.attributes.position).count / 3, 0) > 700) && M.every(p => p.material.name === 'mix' || p.material.userData.own || !p.material.transparent && plainPaint(p.material))) (g.userData.thick ||= []).push(new Thicket(M, g, mats, small));
    }
  }
  far(o, cell) { if (LITE) o.traverse(k => { if (k.isMesh && (k.geometry.index || k.geometry.attributes.position).count > 300) { const u = k.geometry.userData; k.geometry = (u.lite ||= {})['far' + cell] ||= thin(k.geometry, cell); } }); return o; } // what is only ever seen from a distance needs fewer corners on a phone
  box(g, x, y, z, w, h, d, mat, cast = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); if (h > .12) this.feet.add(g, _m4.makeTranslation(x, y - h / 2, z), -w / 2, w / 2, -d / 2, d / 2, h); return m; }
  zone(id, o) { const z = this.zones[id] = Object.assign({ id, cols: [], rects: [], spots: {}, stamps: [], lights: [], group: new THREE.Group() }, o); return z; }
  col(z, x, zz, w, d, top = 9) { z.cols.push([x - w / 2, x + w / 2, zz - d / 2, zz + d / 2, top]); }
  person(g, x, z, r, look, y = 0) { const p = new Person(look); p.root.position.set(x, y, z); p.root.rotation.y = p.home = r; g.add(p.root); this.people.push(p); return p; }
  tex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
  sign(g, text, x, y, z, h, { bg = '#157a80', fg = '#fff', r = 0, glow = .5, font = '800' } = {}) {
    const c = document.createElement('canvas'), k = c.getContext('2d'), F = `${font} 84px "Noto Sans",system-ui,sans-serif`; k.font = F; const w = Math.ceil(k.measureText(text).width) + 90; c.width = w; c.height = 140; if (bg) { k.fillStyle = bg; k.fillRect(0, 0, w, 140); } k.font = F; k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, w / 2, 76);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: glow, roughness: .5, transparent: !bg, side: bg ? THREE.FrontSide : THREE.DoubleSide });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(h * w / 140, h), m); o.position.set(x, y, z); o.rotation.y = r; g.add(o); if (bg) { const b = new THREE.Mesh(new THREE.BoxGeometry(h * w / 140 + .08, h + .08, .06), new THREE.MeshStandardMaterial({ color: '#25262a', roughness: .5 })); b.position.z = -.04; o.add(b); } return o;
  }
  facadeMat(v) { const m = new THREE.MeshStandardMaterial({ ...facade(rnd, v), emissive: '#fff', vertexColors: true, roughness: v ? .85 : .4, metalness: v ? 0 : .15 }); if (SMALL) for (const t of [m.map, m.emissiveMap, m.normalMap]) { const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(t.image, 0, 0, 512, 512); t.image = c; } /* far walls on a small screen */ this.nightMats.push({ m, base: .95, min: 0 }); return m; }
  std(o) { // floors of cut stone and of boards are painted by the shared pictures: { ...world.texs.pave, tile: how many metres to a picture }
    const k = o.look; if (!k) return new THREE.MeshStandardMaterial(o); const { look, normalScale, tile, color, ...r } = o, m = new THREE.MeshStandardMaterial({ ...r, color: k === 'paving' ? '#b3a690' : '#a8713f' }); if (color) m.color.multiply(C(color)); return paint(m, k, { scale: Math.min(1.5, Math.max(.7, (k === 'paving' ? 5 : 3.4) / (tile || 4))), bump: .02 });
  }
  floor(g, x, z, w, d, map, scale, y = 0, extra = {}) { const geo = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / scale, uv.getY(i) * d / scale); const m = new THREE.Mesh(geo, this.std({ ...(map ? { ...map, tile: scale } : {}), normalScale: new THREE.Vector2(.9, .9), roughness: .8, ...extra })); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; }
  stamps(z, list) { list.forEach(([x, y, zz], i) => { const o = this.far(this.put('stamp', z.stampParent || z.group, x, y + .75, zz), .035); z.stamps.push({ id: z.id + i, o, x, y, z: zz }); }); }

  // ---- Bangkok riverfront ----
  *city() {
    const g = this.cityG = new THREE.Group(); g.userData.cell = 320; /* long and thin: fewer, larger pieces */ this.scene.add(g); const T = this.texs;
    this.floor(g, 300, 75, 1300, 158, T.pave, 7.5, 0, { roughness: .82 });
    const wall = paint(this.std({ color: '#a79f90', roughness: .85 }), 'stone', { scale: .7 }); this.box(g, 300, -2, -4.3, 1300, 4.2, .8, wall, false); const cap = paint(this.std({ color: '#d8d0c2', roughness: .6 }), 'stone', { scale: 1.6 });
    // balustrade
    const posts = [], P = new THREE.BoxGeometry(.24, .95, .24); for (let x = -118; x < 330; x += 2.4) if (!this.gap(x)) posts.push(x); const pi = new THREE.InstancedMesh(P, cap, posts.length), M = new THREE.Matrix4(); posts.forEach((x, i) => pi.setMatrixAt(i, M.makeTranslation(x, .47, -3.9))); pi.castShadow = true; pi.computeBoundingSphere(); g.add(pi);
    [[-119, 72], [82, 122], [134, 330]].forEach(([a, b]) => [.42, .95].forEach(y => this.box(g, (a + b) / 2, y, -3.9, b - a, y > .5 ? .12 : .08, y > .5 ? .34 : .1, cap)));
    // pontoons
    const dk = this.std({ ...T.planks, roughness: .75 }); for (const x of [77, 128]) { this.box(g, x, -.12, -4.1, 9, .24, 2.6, dk); }
    yield;
    // opposite bank + skyline
    this.box(g, 300, -2.2, -300, 1500, 5, 290, this.std({ color: '#77705f', roughness: .95 }), false);
    const { bld, done } = this.builder(g, { never: (x, z) => (z < -100 ? 'N' : z > 25 ? 'S' : '') + (x < -70 ? 'W' : x > 430 ? 'E' : ''), high: 14 });
    for (let i = 0; i < 120; i++) { const x = rnd(-350, 900); if (Math.abs(x - 300) < 75) continue; const near = rnd() < .5; near ? bld(x, rnd(-178, -170), rnd(10, 22), rnd(6, 15), rnd(9, 14), 1) : bld(x, rnd(-330, -210), rnd(16, 34), rnd(35, 190) * (rnd() > .55 ? 1 : .5), rnd(16, 30), rnd() > .4 ? 0 : 1); }
    for (let i = 0; i < 95; i++) { const x = rnd(-300, 900); const front = x > 175 || x < -140; bld(x, front && rnd() < .5 ? rnd(16, 24) : rnd(78, 150), rnd(14, 28), rnd() > .6 ? rnd(45, 150) : rnd(9, 34), rnd(12, 24), rnd() > .45 ? 0 : 1); }
    bld(-85, 52, 34, 84, 22, 0); bld(-52, 58, 22, 40, 20, 1); bld(98, 60, 20, 60, 20, 0); bld(122, 42, 46, 22, 20, 1);
    done();
    this.arun = riverTower(this, g, 300, .3, -205); this.bridge = this.put('bridge', g, 500, 0, -70, 0, 1, false); this.put('mall', g, 25, 0, 24, PI, 1, false); this.far(this.put('hotel', g, -85, 0, 26, PI, 1, false), .3);
    this.sign(g, 'ICONSIAM', 25, 19.5, 17.4, 4.2, { bg: null, fg: '#fff', r: PI, glow: 1.3 }); this.sign(g, 'SOOKSIAM', 25, 5.5, 16.6, 1.1, { bg: '#7a2430', r: PI, glow: .9 });
    this.sign(g, 'River City Pier 3', 122, 7.6, 28.7, 2.6, { bg: '#157a80', r: PI, glow: .9 });
    this.sign(g, 'River City ferry', 77, 2.9, -2.6, .55, {}); for (const x of [77]) for (const q of [-1.3, 1.3]) this.box(g, x + q, 1.35, -2.68, .08, 2.7, .08, cap);
    yield;
    // greenery and lamps
    const palms = [], lamps = [], pl = [], be = []; for (let x = -114; x < 330; x += 13) { if (Math.abs(x + 88) > 1) palms.push([x + rnd(-1, 1), 0, x > -35 && x < 85 ? 11.5 : 12.6, rnd(0, 6), rnd(.85, 1.2)]); lamps.push([x + 6, 0, -2.5, 0, 1]); if (x < 150) { pl.push([x + 3, 0, 11.7, 0, 1]); be.push([x + 6.5, 0, 9.6, 0, 1]); } }
    this.scatter('palm', g, palms, false); this.scatter('lamp', g, lamps, false); this.scatter('planter', g, pl); this.scatter('bench', g, be); const hedge = []; for (const x of [85]) for (let z = -2.4; z < 16; z += 2.3) hedge.push([x, 0, z, PI / 2, 1]); this.scatter('planter', g, hedge);
    const fence = (z, x) => this.col(z, x, 6, 1.4, 22, 1.5);
    let z; for (const [x, zz, r] of [[-50, 8, .9], [-46, 13.4, 1.9]]) this.far(this.put('tuktuk', g, x, 0, zz, r), .09).traverse(o => { if (o.material?.transparent) o.visible = false; }); /* seen from afar only: no panes */
    yield;
    // ICONSIAM
    z = this.zone('icon', { group: g, spawn: [66, 0, 2, -PI / 2], rects: [[-38, 84, -3.1, 17.8], [-29, 79, 14, 42.5]], label: 'ICONSIAM', water: 1, spots: { ferry: [77, 0, -2] }, lights: [[1, 5.6, 30, 70], [17, 5.6, 30, 70], [33, 5.6, 30, 70], [49, 5.6, 30, 70], [25, 5, 14, 40], [77, 3.4, -1, 25]] });
    z.npc = { ferry: this.person(g, 79.6, -2.2, -PI / 2, { job: 'crew', face: 'lung', hairdo: 'cap', seed: 2 }) }; fence(z, -39); fence(z, 85); this.furn(z, pl, be, -38, 84);
    const ST = [['noodle', 17, 'Boat noodles', '#7a2430'], ['moo', 33, 'Pork skewers & Thai tea', '#c9452b'], ['coco', 49, 'Coconut ice cream', '#157a80']]; z.taste = {};
    ST.forEach(([k, x, n, c], i) => {  this.col(z, x, 36, 3.2, 1.3, 1.06); this.person(g, x + .5, 37.1, PI, { job: ['cook', 'cook2', 'fruit', 'chef'][i], seed: 2 + i }); z.taste[k] = { p: [x, 0, 34.3], items: [this.put('f_' + k, g, x - .5, 1.07, 35.75, 0, 1.25)] }; if (k === 'moo') z.taste[k].items.push(this.put('f_tea', g, x + .45, 1.07, 35.75, 0, 1.25)); });
    this.floor(g, 25, 30.7, 109, 26, T.planks, 4.2, .02, { roughness: .55 });
    const pan = paint(this.std({ color: '#5d3a22', roughness: .7 }), 'wood'), pan2 = paint(this.std({ color: '#c79a55', roughness: .5, metalness: .3 }), 'metal'); for (let x = -26; x <= 76; x += 4) { this.box(g, x, 2.9, 43.6, .28, 5.8, .2, pan, false); this.box(g, x + 2, 4.6, 43.65, 3.4, .16, .12, pan2, false); this.box(g, x + 2, 1.1, 43.65, 3.4, .16, .12, pan2, false); }
    this.scatter('planter', g, [[-22, 0, 41.6], [72, 0, 41.6]]); [-22, 72].forEach(x => this.col(z, x, 41.6, 2.5, 1.2, 1.1)); this.col(z, 66, 27, 6, 3.6, .9); [[9, 38], [25, 37], [41, 38]].forEach(a => this.col(z, a[0], a[1], 3.2, 1.3, 1.06)); this.col(z, 1, 36, 3.2, 1.3, 1.06); this.col(z, -5, 24, 1.3, 3.2, 1.06); this.col(z, 71, 31, 1.3, 3.2, 1.06); this.col(z, -12, 40, 3.2, 1.3, 1.06); this.col(z, 64, 38.5, 3.2, 1.3, 1.06); for (let i = 0; i < 12; i++) { const x = -52 + i * 104 / 11; this.col(z, 25 + x, 24 + 4.5 * Math.cos(x / 55 * PI / 2) - (4.5 * Math.cos(x / 55 * PI / 2)) * 2 + 1, 1.1, 1.1); }
    this.col(z, 59, 38, 2.2, 1.2, .8); this.box(g, 59, .4, 38, 2.2, .8, 1.2, this.std({ ...T.planks, roughness: .7 })); this.col(z, -14, 33, 5.6, 2, .9);
    this.stamps(z, [[59, .8, 38], [-14, .95, 33], [-34, 0, 13], [25, 0, 40.8]]);
    const cols = ['#c94f4f', '#4f8a8b', '#e0b04c', '#6b6fa8', '#dfe5e0', '#b86a8c']; for (let i = 0; i < 6; i++) { const p = this.person(g, rnd(-35, 80), i % 3 === 0 ? rnd(20, 26) : rnd(.5, 7), 0, { job: i % 2 ? 'local' : 'tourist', shirt: cols[i % 6] }); p.route = [i % 3 === 0 ? -26 : -35, i % 3 === 0 ? 76 : 82, rnd(1, 1.6) * (i % 2 ? 1 : -1)]; }
    yield;
    // SOOKSIAM set dressing: lanterns and pennants overhead, woven hangings and shelves of goods on the back wall, seating, baskets, carts, jars
    { const D = (n, l, c) => { this.scatter(n, g, l); if (c) l.forEach(a => this.col(z, a[0], a[2], c[0], c[1], c[2])); }, lan = [], flg = []; for (let x = -25; x <= 75; x += 12.5) flg.push([x, 5.6, 18.6], [x + 3, 5.4, 26.5], [x, 5.2, 33.6]); D('flags', flg);
      [[-18, 22], [-10, 27], [-21, 30], [3, 21.5], [36, 21.5], [45, 24], [53, 21], [72, 21.5]].forEach(a => this.col(z, a[0], a[1], 1.8, 1.8, .8));
      D('basket', [1, 17, 33, 49].map(x => [x + 2.3, 0, 36.3, .4]).concat([[11.4, 0, 38.2, 1], [27.4, 0, 37.2, 2], [38.6, 0, 38.2, 3]]), [1.3, .9, .45]);
      [[-25.5, 27], [76.3, 36]].forEach(a => this.col(z, a[0], a[1], 1.8, 2.7, 9)); this.col(z, -5, 21, 1.9, .8, .7); this.col(z, 56.8, 38.8, 1.9, .8, .7); D('barrel', [[70.6, 0, 28.3, 0], [-9.6, 0, 40.4, 0]], [1.5, 1, .9]);
      D('jar', [[-27.7, 0, 19.5, 0], [77.4, 0, 19.5, 2], [-27.7, 0, 39.5, 1]], [1.3, .9, .9]); [[-27.8, 24], [-27.8, 34.5], [77.8, 25], [77.8, 32.5]].forEach(a => this.col(z, a[0], a[1], .8, .8, 1.2));
      const hm = paint(this.std({ color: '#fff', roughness: .9 }), 'textile', { scale: 1.5, bump: .02 }), bays = []; for (let x = -24; x <= 74; x += 4) bays.push(x);
      const hi = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 2.9).rotateY(PI), hm, bays.length); bays.forEach((x, i) => { hi.setMatrixAt(i, M.makeTranslation(x, 3.1, 43.58)); hi.setColorAt(i, C(['#7d2a30', '#9a6a22', '#255f58', '#7f3d5a', '#2f4670'][i % 5])); }); hi.computeBoundingSphere(); g.add(hi);
      this.box(g, 25, .3, 43.55, 106, .6, .14, paint(this.std({ color: '#6f6a5f', roughness: .6 }), 'mosaic', { scale: 1.6 }), false);
      // the big plaster pillars get a timber skirt, a brass ring and a woven band
      const PX = []; for (let i = 0; i < 12; i++) { const x = -52 + i * 104 / 11; PX.push([25 + x, 23 - 4.5 * Math.cos(x / 55 * PI / 2)]); }
      [[new THREE.CylinderGeometry(.52, .56, 1.1, 14, 1, true), pan, .55, 0], [new THREE.CylinderGeometry(.58, .58, .1, 14), pan2, 1.14, 0], [new THREE.CylinderGeometry(.485, .485, 1.5, 14, 1, true), hm, 2.9, 1]].forEach(([ge, m, y, tint]) => { const im = new THREE.InstancedMesh(ge, m, 12); PX.forEach((p, i) => { im.setMatrixAt(i, M.makeTranslation(p[0], y, p[1])); im.setColorAt(i, C(tint ? ['#9a6a22', '#255f58', '#7d2a30'][i % 3] : '#fff')); }); im.computeBoundingSphere(); g.add(im); }); }
    yield;
    // pier
    z = this.zone('pier', { group: g, spawn: [98, 0, 8, 2.2], rects: [[93.5, 150, -3.1, 17]], label: 'River City', water: 1, spots: { counter: [104, 0, 3.4], crew: [128, 0, -1.6] }, lights: [[104, 4.2, 3, 26], [128, 4.4, -1, 26], [116, 5, 8, 16], [142, 4.4, 4, 16]] });
     this.col(z, 104, 4.8, 3.4, 1, 1.15);
    z.npc = { counter: this.person(g, 104, 6.3, PI, { job: 'hostess', act: 'desk', lift: .13, face: 'mali', seed: 6 }), crew: this.person(g, 130.4, -1.9, -PI / 2, { job: 'crew', face: 'somchai', hairdo: 'cap', seed: 3 }) }; this.scatter('hightable', g, [[114, 0, 8], [120, 0, 7]]); this.col(z, 114, 8, .8, .8, 1.03); this.col(z, 120, 7, .8, .8, 1.03); fence(z, 92); this.furn(z, pl, be, 93, 150); this.stamps(z, [[120, 1.05, 7], [147, 0, 13.6]]);
    for (let i = 0; i < 5; i++) this.person(g, 113 + i * 2.2, rnd(9.2, 9.8) - (i % 2) * 3.4, rnd(0, 6), { job: 'guest', shirt: cols[(i + 2) % 6] });
    yield;
    // boat
    const b = this.boat = new THREE.Group(); g.add(b); b.position.set(128, 0, -9.6); this.put('cruise', b, 0, 0, 0, 0, 1, false); const Y = 3.42; this.boatY = Y;
    z = this.zone('boat', { group: g, stampParent: b, spawn: [2, Y, 1, PI / 2], rects: [[-14, 11.2, -3.95, 3.95]], label: 'Chao Phraya River', water: 1, rel: true, floor: Y, spots: { buffet: [-9.5, Y, -2] }, lights: [[-14, Y + 2.6, 0, 16], [-8, Y + 2.6, 0, 16], [4, Y + 3.2, 0, 13], [10, Y + 3.2, 0, 8]] });
    this.scatter('buffet', b, [[-9.5, Y, -3.3]]); this.col(z, -9.5, -3.3, 3.8, 1.2, Y + 1.03); this.scatter('hightable', b, [[0, Y, -2.8], [0, Y, 2.8], [5, Y, 2.8], [8.6, Y, -2.6]]); [[0, -2.8], [0, 2.8], [5, 2.8], [8.6, -2.6]].forEach(a => this.col(z, a[0], a[1], .8, .8, Y + 1.03)); this.scatter('ringbuoy', b, [[-17.2, Y + .75, 2.2, PI / 2], [-17.2, Y + .75, -2.2, PI / 2]]);
    z.npc = { buffet: this.person(b, -12.3, -3.2, .9, { job: 'chef', face: 'lek', seed: 4 }, Y) }; [[-1, -3.4, .5], [1, -2.4, -2], [6, 3.4, 2.6], [4, 3.2, 1.4], [9.6, -3.2, -.6], [-6, 3.2, 2.2], [-4.5, 3.4, -2.2]].forEach((a, i) => { const p = this.person(b, a[0], a[1], a[2], { job: ['guest', 'waiter', 'summer', 'guest', 'dancer', 'photographer', 'guest'][i], shirt: cols[i % 6], seed: 30 + i }, Y); p.party = true; this.col(z, a[0], a[1], .5, .5, 99); });
    this.stamps(z, [[5, Y + 1.05, 2.8], [-13.4, Y, 3.2]]);
    // string lights over the deck
    const bulbs = []; for (let k = 0; k < 3; k++) for (let i = 0; i <= 14; i++) { const q = i / 14; bulbs.push([-6 + q * 17.4, Y + 4.3 - Math.sin(q * PI) * .5 + (k === 1 ? .25 : 0), (k - 1) * 3.9 * (1 - q * .15)]); }
    const bm = this.std({ color: '#ffd59a', emissive: '#ffb255', emissiveIntensity: 2 }); this.nightMats.push({ m: bm, base: 2, min: .1 }); const bi = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 8, 6), bm, bulbs.length); bulbs.forEach((p, i) => bi.setMatrixAt(i, M.makeTranslation(...p))); bi.frustumCulled = false; b.add(bi); for (const q of [-4, 4]) this.box(b, 11.5, Y + 2.15, q * .9, .07, 4.3, .07, cap);
    // deck set dressing: palms in pots, a lounge corner on a woven runner, stores by the buffet, lanterns under the string lights
    { const D = (n, l, c) => { this.scatter(n, b, l); if (c) l.forEach(a => this.col(z, a[0], a[2], c[0], c[1], Y + c[2])); }; D('lantern', [0, 1, 2, 3, 4].map(i => [-4.6 + i * 3.6, Y + 4.5 - Math.sin((i * 3.6 + 1.4) / 17.4 * PI) * .5, 0, 0, .8]));
      this.box(b, 9.3, Y + .02, .3, 3.8, .03, 3.2, paint(this.std({ color: '#8a2f35', roughness: .9 }), 'textile', { scale: .6, bump: .02 }), false); }
    // river traffic
    this.traffic = [[-30, -60, 7], [140, -95, -6], [260, -30, -8], [380, -110, 6.5], [60, -120, -7]].map(([x, zz, v]) => { const o = this.put('longtail', g, x, 0, zz, v > 0 ? 0 : PI, 1.25, false); this.far(o, .3); return { o, v }; });
    yield;
    // water
    const nt = this.tex(256, 256, (k, w) => { const im = k.createImageData(w, w), H = new Float32Array(w * w), W = Array.from({ length: 26 }, () => [Math.round(rnd(-17, 17)), Math.round(rnd(-17, 17)), rnd(0, 6.3)]); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let s = 0; for (const [a, b2, p] of W) s += Math.sin((a * x + b2 * y) / w * 2 * PI + p) / (1 + Math.hypot(a, b2) * .35); H[y * w + x] = s; } for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = H[y * w + (x + 1) % w] - H[i], dy = H[((y + 1) % w) * w + x] - H[i], l = Math.hypot(dx, dy, .55); im.data.set([128 - dx / l * 127, 128 - dy / l * 127, 128 + .55 / l * 127, 255], i * 4); } k.putImageData(im, 0, 0); }, [1, 1]);
    this.waterN = nt; const wg = new THREE.PlaneGeometry(3000, 3000); this.water = new Water(wg, { textureWidth: 512, textureHeight: 512, waterNormals: nt, sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x33483c, distortionScale: 1.5, fog: true, alpha: 1 }); this.water.material.uniforms.size.value = 5; this.mirror(this.water, [-1200, 1800, -155, -4.7]); // the river between the quay wall and the far bank
    this.waterLo = new THREE.Mesh(wg, river(nt)); for (const w of [this.water, this.waterLo]) { w.userData.live = true; w.rotation.x = -PI / 2; w.position.y = -1.3; g.add(w); } this.waterLo.visible = false;
  }
  // far houses: boxes with a painted wall, and what gives each its outline: plinth, bays that stand out, piers, ledges, a roof of its own. One mesh for each of the two walls
  // never(x, z): sides nobody can see from where the player walks (letters N S E W); high: roofs above this height stay out as well
  builder(g, { never = () => '', high = 1e9 } = {}) { let gone = '';
    const T = this.texs, PC = [[], []]; // per wall: [positions, normals, uv, colours]
    for (const q of PC) q.push([], [], [], [], []);
    const face = (v, a, b, c, d, n, uv, k) => { const [P, N, U, K, I] = PC[v], o = P.length / 3; I.push(o, o + 1, o + 2, o, o + 2, o + 3); for (let i = 0; i < 4; i++) { P.push(...[a, b, c, d][i]); N.push(...n); U.push(...uv[i]); K.push(k.r, k.g, k.b); } }, PL = [[.002, .003], [.004, .003], [.004, .005], [.002, .005]];
    // a block standing on y0; tex: windows on it (offsets ou, ov), otherwise plain; skip: sides left out
    const block = (v, x, z, w, y0, y1, d, k, tex = null, skip = '', tx = 1) => { skip += gone; if (y1 > high && !skip.includes('T')) skip += 'T'; const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, q = (L, o = 0) => tex ? [[(tex[0] + o) / 8, (tex[1] + Math.round(y0 / 3)) / 8], [(tex[0] + o + Math.max(1, Math.round(L / 3))) / 8, (tex[1] + Math.round(y0 / 3)) / 8], [(tex[0] + o + Math.max(1, Math.round(L / 3))) / 8, (tex[1] + Math.round(y1 / 3)) / 8], [(tex[0] + o) / 8, (tex[1] + Math.round(y1 / 3)) / 8]] : PL;
      const a1 = x - w / 2 * tx, b1 = x + w / 2 * tx, c1 = z - d / 2 * tx, e1 = z + d / 2 * tx; if (!skip.includes('S')) face(v, [a, y0, e], [b, y0, e], [b1, y1, e1], [a1, y1, e1], [0, 0, 1], q(w), k); if (!skip.includes('N')) face(v, [b, y0, c], [a, y0, c], [a1, y1, c1], [b1, y1, c1], [0, 0, -1], q(w), k); if (!skip.includes('E')) face(v, [b, y0, e], [b, y0, c], [b1, y1, c1], [b1, y1, e1], [1, 0, 0], q(d), k); if (!skip.includes('W')) face(v, [a, y0, c], [a, y0, e], [a1, y1, e1], [a1, y1, c1], [-1, 0, 0], q(d), k); if (!skip.includes('T') && tx > .02) face(v, [a1, y1, e1], [b1, y1, e1], [b1, y1, c1], [a1, y1, c1], [0, 1, 0], PL, k); };
    const col = (h, s, l) => C('#fff').setHSL(h, s, l), ROOF = [col(.035, .5, .42), col(.47, .3, .36), col(.06, .35, .36)];
    const bld = (x, z, w, h, d, v, o) => { gone = never(x, z);
      const c = C('#fff').offsetHSL(rnd(-.05, .08), rnd(0, .12), rnd(-.18, 0)), ou = rnd(0, 8) | 0, ov = rnd(0, 8) | 0; let s = Math.abs(Math.sin(x * 12.99 + z * 78.23 + h) * 43758.5) % 1; const r = () => (s = (s * 9301 + .49297) % 1), t = [ou, ov], trim = c.clone().multiplyScalar(v ? 1.22 : 1.5), dark = c.clone().multiplyScalar(.62), warm = c.clone().lerp(ROOF[r() * 3 | 0], .5), y0 = o || 0;
      if (o === undefined && h > 30 && w > 9) { const five = () => { for (let i = 0; i < 5; i++) rnd(); }, h2 = h + rnd(3, 9); five(); const q = rnd() > .5, h3 = q ? h + rnd(12, 20) : 0; if (q) five(); /* as many numbers as ever, so everything placed after the houses stays where it was */ block(v, x, z, w * .62, h, h2, d * .62, c, t); block(v, x, z, w * .66, h2, h2 + .7, d * .66, trim); if (q) { block(v, x, z, w * .3, h2 + .7, h3, d * .3, c, t); block(v, x, z, w * .33, h3, h3 + 2.4 + r() * 5, d * .33, warm, null, '', .02); } else { block(v, x + w * .1, z, w * .22, h2 + .7, h2 + 3.4, d * .3, dark); block(v, x - w * .16, z, .35, h2 + .7, h2 + 7 + r() * 6, .35, dark); } }
      block(v, x, z, w, y0, h, d, c, t);
      block(v, x, z, w + .5, 0, Math.min(3.4, h * .4), d + .5, dark); block(v, x, z, w + 1.1, h - .5, h + .55, d + 1.1, trim); // street floor and cornice
      const big = h > 24, step = v ? 12 : 15; if (big) for (let y = step; y < h - 5; y += step) block(v, x, z, w + .45, y - .25, y + .25, d + .45, trim, null, 'T');
      if (v) { // plaster houses: bays with windows of their own, a tiled roof, a water tank or a garden shed on top
        if (w > 9.5) { const n = w > 17 ? 2 : 1, b = w > 17 ? 3.1 : 3; for (let i = 0; i < n; i++) { const p = x + (n > 1 ? (i - .5) * w * .56 : (r() - .5) * w * .4); block(v, p, z, b, 3.4, h - 1.6, d + 2.2, trim, [ou + 1, ov]); } }
        if (h < 24 && r() < .6) block(v, x, z, w + 1.6, h + .55, h + 2.2 + r() * 1.8, d + 1.6, ROOF[r() * 3 | 0], null, '', .35); else { const p = x + (r() - .5) * w * .5, q = z + (r() - .5) * d * .4; block(v, p, q, 2.6, h + .5, h + 3.1, 2.6, warm); block(v, x - (p - x) - .8, q, 1.8, h + .9, h + 2.4, 1.8, trim); r() < .4 && block(v, x, z + d * .3, w * .8, h + .55, h + 1.2, 1, C('#4f7a3a')); }
      } else { // glass towers: piers that run up the wall, wider at the corners
        const nx = Math.max(2, Math.round(w / 6)), nz = Math.max(2, Math.round(d / 6)); for (const s of [1, -1]) { for (let i = 1; i < nx; i++) block(v, x - w / 2 + w * i / nx, z + s * d / 2, .5, 3.4, h - .5, .7, trim, null, s > 0 ? 'TN' : 'TS'); for (const e of [1, -1]) block(v, x + e * w / 2, z + s * d / 2, 1.3, 3.4, h - .5, 1.3, trim, null, 'T'); } for (let i = 1; i < nz; i++) block(v, x, z - d / 2 + d * i / nz, w + .7, 3.4, h - .5, .5, trim, null, 'TNS'); if (!(h > 30 && w > 9)) { block(v, x, z, w * .4, h + .5, h + 2.8, d * .4, dark); r() < .5 && block(v, x + w * .3, z, .3, h + .5, h + 5, .3, dark); }
      } };
    return { bld, done: () => { PC.forEach(([P, N, U, K, I], i) => { if (!P.length) return; const q = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3]].forEach(([n, a, k]) => q.setAttribute(n, new THREE.Float32BufferAttribute(a, k))); q.setIndex(I); const m = new THREE.Mesh(q, T.fac[i]); m.castShadow = false; m.receiveShadow = true; g.add(m); }); } };
  }
  gap(x) { return (x > 72 && x < 82) || (x > 122 && x < 134); }
  furn(z, pl, be, a, b) { for (const p of pl) if (p[0] > a && p[0] < b) this.col(z, p[0], p[2], 2.5, 1.2, 1.1); for (const p of be) if (p[0] > a && p[0] < b) this.col(z, p[0], p[2], 1.9, .7, .5); }

  // ---- Bangkok hotel: lobby level, joined to the BTS by a skywalk above the street ----
  onnut() {
    const g = new THREE.Group(); g.position.z = 1250; this.scene.add(g); const T = this.texs, conc = paint(this.std({ color: '#c4bcae', roughness: .85 }), 'stone', { scale: .6 }), cap = paint(this.std({ color: '#d8d0c2', roughness: .7 }), 'stone', { scale: 1.4 }), wal = paint(this.std({ color: '#e2d3b8', roughness: .85 }), 'plaster', { scale: .7 }), wood = paint(this.std({ color: '#7a4d2e', roughness: .6 }), 'wood', {}), dk = paint(this.std({ color: '#33363c', roughness: .6 }), 'metal'), brass = paint(this.std({ color: '#d0a04a', roughness: .3, metalness: .8 }), 'metal'), glow = this.std({ color: '#ffe2b0', emissive: '#ffcf8a', emissiveIntensity: 1.3 }); this.nightMats.push({ m: glow, base: 1.3, min: .6 });
    this.floor(g, 0, 0, 58, 16, T.pave, 7, 0); this.box(g, 0, -.8, 0, 58, 1.56, 16, conc, false); this.floor(g, 4, 13.4, 34, 11, T.planks, 4.2, .02, { roughness: .35 }); this.floor(g, 0, -20, 700, 500, T.pave, 9, -9, { color: '#8d8a90' });
    for (let x = -24; x <= 24; x += 12) { this.box(g, x, -5.2, 0, 1.8, 7.6, 1.8, conc, false); this.box(g, x, -1.9, 0, 2.6, 1, 12, conc, false); }
    // lobby shell
    this.box(g, 4, 3, 18.9, 34, 6, .4, wal, false); for (const x of [-13, 21]) this.box(g, x, 3, 13.4, .4, 6, 11, wal, false); this.box(g, 4, 6.2, 13.4, 35, .5, 12, wal, false);this.box(g, 4, 5.55, 7.9, 34, .8, .5, wood); for (let x = -11; x <= 19; x += 5) {  } this.sign(g, 'BANGKOK HOTEL', 4, 7.6, 7.3, 1.5, { bg: '#25262a', r: PI, glow: .9 });
    // station side
    const roof = paint(this.std({ color: '#3f7f86', roughness: .5 }), 'roof', { scale: .6 }); for (const x of [-26, -14, -2, 10, 22]) { this.box(g, x, 2.6, -7.2, .6, 5.2, .6, conc); this.box(g, x, 5.4, -10, .5, .5, 9, conc, false); } const rf = this.box(g, 0, 6, -10.5, 58, .3, 11, roof, false); rf.rotation.x = -.05; this.sign(g, 'BTS  On Nut', -8, 4.4, -6.7, 1.1, { bg: '#1d6b45', glow: .9 }); this.sign(g, 'Exit 3', 6, 4.4, -6.7, .7, { bg: '#25262a', fg: '#ffd27a', glow: .9 });
    this.put('gate', g, -8, 0, -6.6, 0); for (const [a, b] of [[-29, -11], [-5, 29]]) { this.box(g, (a + b) / 2, .95, -7.4, b - a, .14, .3, cap); this.box(g, (a + b) / 2, .45, -7.4, b - a, .5, .1, dk); }
    this.floor(g, 0, -9.6, 58, 4.6, T.pave, 7, 0); this.box(g, 0, -1.6, -14.5, 400, 1.6, 6.5, conc, false); for (let x = -190; x <= 190; x += 24) this.box(g, x, -5.6, -14.5, 2.4, 7, 2.4, conc, false); this.bts = new THREE.Group(); g.add(this.bts);
    const z = this.zone('hotel', { group: g, off: [0, 1250], spawn: [-24, 0, 1, PI / 2], rects: [[-28, 28, -6.9, 7.6], [-12.4, 20.4, 4, 18.4]], label: 'Bangkok hotel', spots: { desk: [6, 0, 14.4], bts: [-8, 0, -4.9] }, lights: [[-4, 5, 13, 34], [6, 5, 15, 34], [16, 5, 13, 34], [-8, 4.6, -5, 30], [12, 5, -3, 18], [-20, 5, 2, 18]] }); this.col(z, 6, 15.7, 3.4, 1, 1.15); z.npc = { desk: this.person(g, 6, 16.8, PI, { job: 'desk', face: 'mali', hairdo: 'low', seed: 7 }), bts: this.person(g, -3.4, -5.9, -.7, { job: 'rail', shirt: '#7fae8f', face: 'lek', seed: 8 }) };
    for (const x of [-13, -6.5, 14.5, 21]) this.col(z, x, 8, 1.2, 1.2); [[-8, 13], [-8, 15], [-4.6, 14], [16.6, 12.4], [16.6, 14.4]].forEach(a => this.col(z, a[0], a[1], 1.1, 1.2, .5));
    const pl = [[-20, 0, 6.6], [-26, 0, 6.6], [25, 0, 6.6], [10, 0, 17.6], [2, 0, 17.6], [16, 0, -6], [24, 0, -6], [-19, 0, -6]]; pl.forEach(a => this.col(z, a[0], a[2], 2.5, 1.2, 1.1)); this.scatter('bench', g, [[20, 0, -5.8, PI], [-14.6, 0, -5.8, PI]]); this.col(z, 20, -5.8, 1.9, .7, .5); this.col(z, -14.6, -5.8, 1.9, .7, .5); this.box(g, 24, .5, 1, 1.6, 1, 1.6, wood); this.col(z, 24, 1, 1.6, 1.6, 1); this.scatter('lamp', g, [[-22, 0, -4.4], [14, 0, -4.4], [26, 0, 4]], false); this.stamps(z, [[24, 1, 1], [18.6, 0, 17]]);
    [[-14, 2, '#c94f4f'], [12, -2, '#6b6fa8'], [0, 3.6, '#e0b04c'], [18, 4, '#dfe5e0']].forEach((a, i) => { const p = this.person(g, a[0], a[1], 0, { job: ['officelady', 'officeman', 'traveller', 'pupil'][i], shirt: a[2], seed: 40 + i }); p.route = [-26, 26, (i % 2 ? 1 : -1) * (1.1 + i * .15)]; });
    this.scatter('palm', g, [[-34, -9, -4], [-36, -9, 12], [34, -9, 10], [36, -9, -2], [30, -9, 18]], false);
    // lobby set dressing: rugs, coffee tables, palms, floor lamps and lanterns; timber dado and framed woven panels on the plaster; ticket machines and bins by the gates
    { const D = (n, l, c) => { this.scatter(n, g, l); if (c) l.forEach(a => this.col(z, a[0], a[2], c[0], c[1], c[2])); }, tx = c => paint(this.std({ color: c, roughness: .9 }), 'textile', { scale: .6, bump: .02 });
 [[-12, 17.7], [20, 17.7], [-12, 9.8], [20, 9.8]].forEach(a => this.col(z, a[0], a[1], .8, .8, 1.2)); this.col(z, -6.3, 14, 1, 1, .5); this.col(z, 15, 13.4, 1, 1, .5); this.col(z, 1.1, -6.5, 1.8, .7, 1.8); D('bin', [[-11.6, 0, -6.35], [9, 0, -6.35]], [1.1, .5, .9]); }
    const { bld, done } = this.builder(g, { never: (x, z) => (z < -30 ? 'N' : z > 28 ? 'S' : '') + (x < -45 ? 'W' : x > 45 ? 'E' : ''), high: 22 }); for (let i = 0; i < 90; i++) { const x = rnd(-210, 210), back = rnd() > .4; bld(x, back ? rnd(48, 150) : rnd(-150, -36), rnd(12, 26), rnd() > .6 ? rnd(50, 130) : rnd(9, 30), rnd(12, 22), rnd() > .5 ? 0 : 1); } bld(4, 33.6, 40, 100, 26, 0); bld(-32, 30, 26, 26, 20, 1); bld(42, 30, 26, 34, 20, 1); done(); for (const c of g.children) if (c.isMesh && T.fac.includes(c.material)) c.position.y = -9; hotelHall(this, g, z);
  }
  // ---- high-speed rail platform ----
  hsr() {
    const g = new THREE.Group(); g.position.z = 600; this.scene.add(g); const T = this.texs, wht = paint(this.std({ color: '#d9dcd8', roughness: .55, metalness: .1 }), 'plaster', { scale: .7 }), dk = paint(this.std({ color: '#3a3f42', roughness: .8 }), 'stone', { scale: .6 }), yel = this.std({ color: '#e9b92e', roughness: .7 });
    this.floor(g, 0, 1, 90, 12, T.pave, 7, 0, { roughness: .45 }); this.box(g, 0, -.8, -5, 90, 1.6, .3, dk, false); this.box(g, 0, .012, -3.7, 90, .024, .35, yel, false); this.box(g, 0, -1.7, -14, 200, .4, 22, dk, false); this.box(g, 0, -1.4, -5.6, 200, .16, .1, wht); this.box(g, 0, -1.4, -7.1, 200, .16, .1, wht);
    this.box(g, 0, 3, 7, 90, 6, .3, paint(this.std({ color: '#c9cdc8', roughness: .7 }), 'plaster', { scale: .5 }), false);this.box(g, 0, 6.3, .5, 90, .25, 15, wht, false);
    const z = this.zone('hsr', { group: g, off: [0, 600], spawn: [-22, 0, 1.5, PI / 2], rects: [[-27, 27, -4.0, 5.6]], label: 'High-speed rail', indoor: 1, spots: { staff: [-11, 0, 2], door: [10.6, 0, -3.7] }, lights: [[-20, 5, 0, 45], [-8, 5, 1, 45], [4, 5, 0, 45], [14, 5, 0, 45]] }); this.col(z, -11, 3.6, 3.4, 1, 1.15); z.npc = { staff: this.person(g, -11, 4.7, PI, { job: 'rail', lift: .1, face: 'somchai', seed: 9 }) }; [-1, 8, 17].forEach(x => this.col(z, x, 5.4, 3.3, .9, .52)); this.col(z, 4, 2.6, .5, .4, .8); this.col(z, 19.5, 1, .5, .5, .8); this.col(z, 24, 3, 1.6, 1.6, 1); this.box(g, 24, .5, 3, 1.6, 1, 1.6, this.std({ color: '#157a80', roughness: .6 }));
    this.person(g, 3.4, 2.2, 2.6, { job: 'officeman', seed: 10 }); this.person(g, 18.8, .7, -2.6, { job: 'backpacker', shirt: '#c94f4f', seed: 11 }); this.stamps(z, [[24, 1, 3], [-25, 0, 4.6]]);
    // platform set dressing: ticket machines, bins, palms; tiled dado and backlit landscape panels (own painting, no lettering) on the long wall
    { const D = (n, l, c) => { this.scatter(n, g, l); if (c) l.forEach(a => this.col(z, a[0], a[2], c[0], c[1], c[2])); };
      [[-17.4, 5.4, 1.9, .8, 1.8]].forEach(a => this.col(z, ...a));
      this.box(g, 0, .6, 6.82, 90, 1.2, .06, paint(this.std({ color: '#2f7f86', roughness: .35 }), 'mosaic', { scale: 1.6 }), false); this.box(g, 0, 1.24, 6.8, 90, .08, .1, dk, false);
      const art = this.tex(512, 256, (k, W, H) => { const G = k.createLinearGradient(0, 0, 0, H); G.addColorStop(0, '#f2b77c'); G.addColorStop(.55, '#f6e6c4'); G.addColorStop(1, '#7fc0b8'); k.fillStyle = G; k.fillRect(0, 0, W, H); k.fillStyle = '#fff6d8'; k.beginPath(); k.arc(W * .7, H * .36, H * .15, 0, 7); k.fill();
        ['#cfa690', '#a98b80', '#6f917e', '#3f6e5c'].forEach((c, i) => { k.fillStyle = c; k.beginPath(); k.moveTo(0, H); for (let x = 0; x <= W; x += 8) k.lineTo(x, H * (.5 + i * .11) - Math.sin(x * .012 * (i + 1) + i * 2) * H * .07 - Math.sin(x * .031 + i) * H * .03); k.lineTo(W, H); k.fill(); });
        k.fillStyle = '#2d5148'; for (let i = 0; i < 9; i++) { const x = 30 + i * 58 + (i % 3) * 9, y = H * .9 - (i % 2) * 8; k.fillRect(x, y - 46, 3, 46); for (let a = 0; a < 6; a++) { k.beginPath(); k.ellipse(x + 1 + Math.cos(a * 1.05) * 13, y - 49 + Math.sin(a * 1.05) * 5, 14, 4, a * 1.05, 0, 7); k.fill(); } } });
      art.colorSpace = THREE.SRGBColorSpace; const am = this.std({ map: art, emissiveMap: art, emissive: '#fff', emissiveIntensity: .5, roughness: .4 }), pg = new THREE.PlaneGeometry(6, 2).rotateY(PI);
      for (const x of [-37, 18.5, 25.5, 4]) { this.box(g, x, 3.3, 6.83, 6.3, 2.3, .06, dk, false); const p = new THREE.Mesh(pg, am); p.position.set(x, 3.3, 6.79); g.add(p); } }
    station(this, g, z);
  }
  // ---- airport lounge ----
  lounge() {
    const g = new THREE.Group(); g.position.z = 900; this.scene.add(g); const T = this.texs, wal = paint(this.std({ color: '#dcd3c4', roughness: .85 }), 'plaster', { scale: .7 }), frame = this.std({ color: '#2b3033', roughness: .5 });
    this.floor(g, 0, 0, 34, 17, T.planks, 4.2, 0, { roughness: .4 }); const rug = this.floor(g, 1, -2.8, 15, 6, null, 3, .012, { color: '#2f6167', roughness: .95 }); rug.receiveShadow = true;
    this.box(g, 0, 2.6, 8.2, 34, 5.2, .3, wal, false); this.box(g, -17, 2.6, 0, .3, 5.2, 17, wal, false); this.box(g, 17, 2.6, 0, .3, 5.2, 17, wal, false); this.box(g, 0, 5.2, 0, 34, .2, 17, this.std({ color: '#efe9de', roughness: .9 }), false);
    this.box(g, 0, .2, -8, 34, .4, .25, frame); this.box(g, 0, 4.9, -8, 34, .5, .25, frame);
    this.floor(g, 0, -160, 700, 300, null, 1, -6, { color: '#a9aba6', roughness: .9 }); this.put('plane', g, 4, -2.2, -34, .35, 1, false); this.put('plane', g, -48, -2.2, -60, .5, 1, false); for (const [x, zz] of [[9, -31], [-2, -31], [2, -39]]) this.box(g, x, -5, zz, .5, 2.4, .8, frame);
    const z = this.zone('lounge', { group: g, off: [0, 900], spawn: [-11.6, 0, -1, PI / 2], rects: [[-16, 16, -7.2, 7.4]], label: 'Airport lounge', indoor: 1, spots: { gate: [13.4, 0, -3] }, lights: [[-9, 4.2, 4, 26], [0, 4.2, 4, 26], [9, 4.2, 4, 26], [13, 4, -4, 22]] }); z.taste = {};
    [['cocktail', -9, 'Cocktail bar', '#7a2430'], ['boba', 0, 'Bubble tea', '#8a5a2e'], ['sushi', 9, 'Sushi bar', '#157a80']].forEach(([k, x, n, c], i) => {  this.col(z, x, 5.6, 5.2, 1, 1.12); this.person(g, x + 1, 6.7, PI, { job: ['bartender', 'barista', 'sushi'][i], seed: 12 + i }); z.taste[k] = { p: [x, 0, 4.2], items: [-.7, 0, .7].map(q => this.put('f_' + k, g, x + q, 1.11, 5.35, PI, 1.2)) }; });
    const so = [[-6, 0, -5.4, 0], [-4.4, 0, -5.4, 0], [-6, 0, -1.4, PI], [-4.4, 0, -1.4, PI], [3, 0, -5.4, 0], [4.6, 0, -5.4, 0], [3, 0, -1.4, PI], [4.6, 0, -1.4, PI]]; so.forEach(a => this.col(z, a[0], a[2], 1.2, 1.1, .5)); this.col(z, -14.6, -6.6, 2.4, 1.1, 1.1); this.col(z, 10, -6.8, 2.4, 1.1, 1.1); this.col(z, 13.4, -4.6, 3.4, 1, 1.15); z.npc = { gate: this.person(g, 13.4, -5.7, 0, { job: 'air', shirt: '#3f5c9a', face: 'dao', seed: 15 }) }; this.person(g, 7.4, -.4, 2.8, { job: 'traveller', shirt: '#e0b04c', seed: 16 });
    this.stamps(z, [[-6, .5, -5.4], [15, 0, 3]]); restRoom(this, g, z);
  }
  cloudMat() { // the first day and the flight south use the same puffs
    if (this.puff) return this.puff;
    const was = seed, t = this.tex(128, 128, k => { for (let i = 0; i < 26; i++) { const x = rnd(34, 94), y = rnd(46, 84), r = rnd(14, 32), q = k.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 128, 128); } }); t.colorSpace = THREE.SRGBColorSpace; const m = this.puff = new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false, opacity: .85, color: '#fff1e2' }); this.cloudSeed = seed; seed = was; return m;
  }
  // ---- flight cutaway ----
  flight() {
    const g = new THREE.Group(); g.position.set(0, 300, 1500); this.scene.add(g); this.zone('sky', { group: g, off: [0, 1500], lights: [] }); this.flyer = this.put('plane', g, 0, 0, 0, 0, 1, false);
    const m = this.cloudMat(); seed = this.cloudSeed;
    this.clouds = Array.from({ length: 130 }, () => { const s = new THREE.Sprite(m); s.position.set(rnd(-230, 230), rnd(-34, -20), rnd(-230, 90)); s.scale.set(rnd(40, 90), rnd(22, 40), 1); g.add(s); return s; });
  }
  show(id) {
    const z = this.zones[id]; this.nightWas = -1; for (const k in this.zones) this.zones[k].group.visible = false; z.group.visible = true; for (const k of z.with || []) if (this.zones[k]) this.zones[k].group.visible = true; /* more scenery that belongs to it */ this.zone_ = z; this.mir = null; this.own = null; this.stir = 1; this.envT = -9; this.watch(1e9);
    this.light(z.lights); this.scene.fog.near = id === 'sky' ? 900 : 60; this.scene.fog.far = id === 'sky' ? 3000 : 1000;
  }
  // the lists that belong to the place on show; parts can move from one place to another, so it is asked again whenever the place changes
  parts() { const z = this.zone_, P = this.own; if (P && P.z === z) return P; const N = this.own = { z, thick: [], mix: [], groups: [z.group, ...(z.with || []).filter(k => this.zones[k]).map(k => this.zones[k].group)] }; for (const G of N.groups) G.traverse(o => { if (o.userData.thick) N.thick.push(...o.userData.thick); if (o.userData.mix) N.mix.push(...o.userData.mix); }); return N; }
  light(list) { this.lights.forEach((l, i) => { l.color.set('#ffd7a8'); l.userData.a = list[i] || null; if (!list[i]) l.intensity = 0; }); }
  // ---- static batching: after a day is built, the meshes that never move are merged per material and 48 m cell ----
  // Left alone: anything under userData.live, hidden things, instanced meshes, see-through materials, materials with their own shader code.
  // A group with userData.rig = true moves as one piece: its meshes are merged inside it. A merged mesh that game code later moves,
  // hides or re-skins is noticed by watch() within a second and put back as it was (with a console note: mark it live or rig instead).
  adopt() { // instanced meshes that a day made by itself get the same treatment as scatter()
    this.own = null;
    for (const id in this.zones) { const G = this.zones[id].group; if (G.userData.adopted) continue; G.userData.adopted = true; const T = G.userData.thick ||= [], had = new Set(), L = []; G.traverse(o => { for (const t of o.userData.thick || []) for (const s of [t.hi, t.lo, t.fa, t.sh]) for (const m of s?.list || []) had.add(m); });
      const walk = o => { if (!o.visible && o !== G || o.userData.live) return; if (o.isInstancedMesh && !had.has(o)) { const m = o.material, g = o.geometry, n = (g.index || g.attributes.position).count / 3 * o.count; if (o.count > 2 && n > 1500 && o.count === o.instanceMatrix.count && o.instanceMatrix.usage !== THREE.DynamicDrawUsage && !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && (plainPaint(m) || m.userData.own) && !Object.values(g.attributes).some(a => a.isInstancedBufferAttribute) && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender) L.push(o); } for (const k of o.children) walk(k); }; walk(G);
      for (const o of L) { const M = Array.from({ length: o.count }, (_, i) => { const m = new THREE.Matrix4(); o.getMatrixAt(i, m); return m; }); if (!o.boundingSphere) o.computeBoundingSphere(); T.push(new Thicket([o], o, M, !(o.layers.mask & 1))); } }
  }
  glow() { // lamps and candles that were put one by one, and strings of bulbs
    if (!this.nightMats.length) return; const N = new Map(this.nightMats.map(q => [q.m, q])), M = new THREE.Matrix4(), I = new THREE.Matrix4(), done = this.lamps ||= new WeakSet();
    for (const id in this.zones) { const G = this.zones[id].group; if (done.has(G)) continue; done.add(G); G.updateMatrixWorld(true);
      const walk = (o, R) => { if (!o.visible && o !== G) return; if (o === this.boat || o.userData.rig || o.userData.live) R = o; if (o.isMesh) { const q = N.get(o.material); if (q) { M.copy(R.matrixWorld).invert().multiply(o.matrixWorld); if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, I); this.halos.add(R, q.m, q.base, q.min, o.geometry, I.premultiply(M)); } else this.halos.add(R === o ? o.parent : R, q.m, q.base, q.min, o.geometry, R === o ? o.matrix : M); } } for (const k of o.children) walk(k, R); }; walk(G, G); }
  }
  bake() { for (const _ of this.bakeSteps()); }
  *bakeSteps() { // the same work zone by zone, with a pause after each (days.js)
    crowds(this); this.glow(); if (this.pend?.length) this.plant(); for (const id in this.zones) { const z = this.zones[id]; if (z.airy) continue; z.airy = true; this.feet.build(z.group, z.floor || 0); shafts(z); } this.feet.L.clear(); this.halos.build(); yield; this.adopt(); yield;
    for (const id in this.zones) { const z = this.zones[id]; for (const s of z.stamps) s.o.userData.rig = true; for (const k in z.taste || {}) for (const o of z.taste[k].items || []) o.userData.rig = true; for (const q of z.lotus || []) q.o.userData.rig = true; for (const q of z.traffic || []) if (q.o) q.o.userData.rig = true; if (z.boat?.isObject3D) z.boat.userData.rig = true; }
    for (const p of this.people) p.root.userData.live = true; for (const q of this.traffic) q.o.userData.rig = true; for (const o of [this.boat, this.bts, this.train, this.flyer]) if (o) o.userData.rig = true;
    for (const id in this.zones) { const g = this.zones[id].group; if (!g.userData.baked) { g.userData.baked = true; this.bakeGroup(g); yield; } } this.mir = null;
  }
  bakeGroup(G) {
    const cell = G.userData.cell || 48, half = cell > 48 ? .5 : 0; /* large cells sit around the middle of the place, not with their corner on it */ G.updateMatrixWorld(true); const buckets = new Map(), inv = new THREE.Matrix4(), M = new THREE.Matrix4(), c = new THREE.Vector3(), O = THREE.Object3D.prototype, nodes = new Map(), W = G.userData.watch = [];
    const sig = g => { let s = g.index ? 'i' : 'n'; for (const k of Object.keys(g.attributes).sort()) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute) return null; s += k + a.itemSize + a.array.constructor.name[0] + a.array.BYTES_PER_ELEMENT + (a.normalized ? 'n' : ''); } return s; };
    const walk = (o, R) => {
      if ((!o.visible && o !== G) || o.userData.live || o.isWater) return; if (o.userData.rig) R = o;
      if (o.isMesh && o !== R && !o.children.length && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.renderOrder === 0 && o.frustumCulled && !o.morphTargetInfluences && !o.customDepthMaterial && o.onBeforeRender === O.onBeforeRender && o.onAfterRender === O.onAfterRender) {
        const m = o.material, g = o.geometry, s = !Array.isArray(m) && !m.transparent && m.depthWrite && m.isMeshStandardMaterial && plainPaint(m) && g.attributes.position && !Object.keys(g.morphAttributes).length && o.matrixWorld.determinant() > 0 ? sig(g) : null;
        if (s) { const x = g.attributes.normal ? mixOf(G, m) : null, vc = m.vertexColors && !!g.attributes.color, mt = x ? x[0].material(vc, m.side) : null; if (!g.boundingSphere) g.computeBoundingSphere(); c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).applyMatrix4(inv.copy(R.matrixWorld).invert()); const big = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 30, key = R.id + '|' + (mt || m).uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + o.layers.mask + '|' + (mt ? 'mix' : s) + '|' + (big ? 'L' : Math.floor(c.x / cell + half) + ',' + Math.floor(c.z / cell + half)); let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push({ o, R, mt, vc, slot: x ? x[1] : 0, mesh: null, start: 0, count: 0, done: false }); }
      }
      for (const k of o.children) walk(k, R);
    };
    walk(G, G);
    const node = (o, q, mat) => { let n = nodes.get(o); if (!n) { n = { o, recs: [], mat, v: [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.scale.y, o.scale.z] }; nodes.set(o, n); W.push(n); } n.recs.push(q); };
    for (const list of buckets.values()) {
      if (list.length < 2 && !(list[0].mt && list[0].o.userData.pour)) continue; /* a poured copy alone in its corner still takes the material of the place */ const R = list[0].R, mt = list[0].mt, painted = mt || !!list[0].o.material.userData.painted, geos = []; inv.copy(R.matrixWorld).invert(); let total = 0;
      for (const q of list) {
        const o = q.o, g = mt ? bare(o.geometry, q) : o.geometry.clone(), p = g.attributes.position, n = g.attributes.normal;
        if (painted) { // the painted look is drawn in each object's own space: keep those coordinates beside the merged ones
          const a = new Float32Array(p.count * 4), b = new Int8Array(p.count * 4); const sd = Math.round(rnd(-1, 1) * 127), e = M.multiplyMatrices(inv, o.matrixWorld).elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]); for (let i = 0; i < p.count; i++) { a[i * 4] = p.getX(i) * sx; a[i * 4 + 1] = p.getY(i) * sy; a[i * 4 + 2] = p.getZ(i) * sz; b[i * 4 + 3] = sd; if (n) { b[i * 4] = Math.round(n.getX(i) * 127); b[i * 4 + 1] = Math.round(n.getY(i) * 127); b[i * 4 + 2] = Math.round(n.getZ(i) * 127); } }
          g.setAttribute('aPp', new THREE.BufferAttribute(a, 4)); g.setAttribute('aPn', new THREE.BufferAttribute(b, 4, true));
        }
        g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (painted && n) g.setAttribute('aEd', edges(o.geometry, g)); g.clearGroups(); q.start = total; q.count = p.count; total += p.count; geos.push(g);
      }
      const mg = mergeGeometries(geos, false); if (!mg) continue; if (mg.attributes.aEd) mg.attributes.aEd.isFloat16BufferAttribute = true; const first = list[0].o, m = new THREE.Mesh(mg, mt || first.material); m.name = 'baked'; m.castShadow = first.castShadow; m.receiveShadow = first.receiveShadow; m.layers.mask = first.layers.mask; m.userData.live = true; R.add(m); m.updateMatrixWorld(true); for (const k in mg.attributes) if (k !== 'position') mg.attributes[k].onUpload(spare); // the graphics chip has them now; unbake() only needs the positions
      for (const q of list) { const o = q.o, par = o.parent; q.mesh = m; par.children.splice(par.children.indexOf(o), 1); node(o, q, o.material); for (let a = par; a && a !== q.R; a = a.parent) node(a, q, null); } // o.parent stays, so its world position can still be read
    }
    this.baked = (this.baked || 0) + W.length;
  }
  watch(n) { // looks at a few merged originals each frame; one that changed goes back into the scene on its own
    const W = this.zone_.group.userData.watch; if (!W) return;
    for (let k = Math.min(n, W.length); k > 0 && W.length; k--) {
      const i = this.wi = (this.wi + 1) % W.length, q = W[i], o = q.o, v = q.v, p = o.position, r = o.quaternion, s = o.scale;
      if (o.visible && (!q.mat || o.material === q.mat) && p.x === v[0] && p.y === v[1] && p.z === v[2] && r.x === v[3] && r.y === v[4] && r.z === v[5] && r.w === v[6] && s.x === v[7] && s.y === v[8] && s.z === v[9]) continue;
      W[i] = W[W.length - 1]; W.pop(); for (const rec of q.recs) this.unbake(rec);
    }
  }
  unmix(mat) { for (const id in this.zones) for (const q of this.zones[id].group.userData.watch || []) if (q.mat === mat) { q.mat = 1; } } // a merged material turned see-through or got a picture: watch() puts its things back
  unbake(q) {
    if (q.done) return; q.done = true; const o = q.o, par = o.parent, a = q.mesh.geometry.attributes.position; if (par && !par.children.includes(o)) par.children.push(o);
    for (let i = q.start + 1; i < q.start + q.count; i++) a.setXYZ(i, a.getX(q.start), a.getY(q.start), a.getZ(q.start)); a.needsUpdate = true; this.mir = null;
    console.warn('bake: "' + (o.name || o.parent?.name || o.material?.name || '?') + '" changed after it was merged and was put back; mark it or its group userData.live (or rig) = true');
  }
  // ---- the two extra passes: sun shadow map and water reflection ----
  // Reflection: three's Water redraws the scene every frame. Here it is skipped while no water can be on screen, drawn without the
  // things that cannot show in it, and, like the shadow map, refreshed on alternate frames while the view and the scene hold still.
  // box: [x0, x1, z0, z1] in the water's own group, the part of the plane that can be seen (the rest lies under land).
  mirror(W, box) {
    const draw = W.onBeforeRender, w = this; W.userData.box = box || null;
    W.onBeforeRender = function (renderer, scene, camera) {
      if (camera !== w.cam) return draw.call(this, renderer, scene, camera);
      if (!w.mirrorNow) return; const e = this.matrixWorld.elements, b = this.userData.box, y = e[13];
      if (b) { _fr.setFromProjectionMatrix(_m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); _bx.min.set(b[0] + e[12], y - .2, b[2] + e[14]); _bx.max.set(b[1] + e[12], y + .2, b[3] + e[14]); if (!_fr.intersectsBox(_bx)) return; }
      const L = w.mir || (w.mir = w.mirrorList()), cx = camera.position.x, cz = camera.position.z;
      for (let i = 0; i < L.length; i++) { // a thing shows in the reflection only if it stands above the water and the line of sight to it crosses open water
        const q = L[i], o = q.o; q.h = false; if (!o.visible) continue; const c = _v.copy(q.c).applyMatrix4(o.matrixWorld);
        if (c.y + q.r < y || (b && !segRect(cx, cz, c.x, c.z, b[0] + e[12], b[1] + e[12], b[2] + e[14], b[3] + e[14], q.r))) { o.visible = false; q.h = true; }
      }
      for (const m of w.skins) m.colorWrite = true;
      try { draw.call(this, renderer, scene, camera); } finally { for (const m of w.skins) m.colorWrite = false; for (let i = 0; i < L.length; i++) if (L[i].h) L[i].o.visible = true; }
    };
  }
  mirrorList() { // every mesh of the zone on show that the mirror camera can see (layer 0), with its bounding sphere
    const L = []; this.zone_.group.updateMatrixWorld(true);
    this.zone_.group.traverse(o => { if (!o.isMesh || !(o.layers.mask & 1) || o.isWater) return; const s = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); L.push({ o, c: s.center, r: s.radius * o.matrixWorld.getMaxScaleOnAxis(), h: false }); });
    return L;
  }
  // Called once for every frame drawn, before the scene is rendered. While the bears, the people and the view hold still the shadow map and
  // the reflection take turns, each at 30 Hz or better; anything that moves (world.stir = seconds) brings the shadows back to every frame.
  pre() {
    { const u = haloU(); if (u) u.h.value = this.renderer.domElement.height; }
    this.fresh = true; if (this.pend?.length) this.plant(); aim(this.cam, this.dir); lamps(this);
    for (const q of this.parts().mix) q.update(this.lost ||= m => this.unmix(m));
    { const T = this.parts().thick; if (T.length) { for (const G of this.parts().groups) G.updateMatrixWorld(); sunAxes(this.dir); this.thick.update(T, this.cam, this.fp, this.renderer.domElement.height, this.water.visible, this.zone_.rel); } }
    const c = this.cam, sh = this.sun.shadow, n = Math.max(1, Math.min(4, Math.round(.034 / this.fdt))), f = ++this.fn, hot = this.stir > 0 || !this.ticked; this.ticked = false;
    if (hot || sh.map === null || f % n === (n >> 1)) sh.needsUpdate = true;
    this.mirrorNow = f % n === 0 || c.position.distanceToSquared(this.cp) > 2.5e-5 || 1 - Math.abs(c.quaternion.dot(this.cq)) > 5e-7;
    if (this.mirrorNow) { this.cp.copy(c.position); this.cq.copy(c.quaternion); }
  }
  reflect(on) { on = !!on; /* three only skips what is exactly false */ this.water.visible = on; this.waterLo.visible = !on; for (const [a, b] of this.waters || []) { a.visible = on; b.visible = !on; } }
  update(dt, t, focus) {
    const z = this.zone_, n = z.indoor ? Math.max(.45, this.night) : this.night; this.skyU.t.value = t; const ox = z.off?.[0] || 0, oz = z.off?.[1] || 0;
    for (const l of this.lights) { const a = l.userData.a; if (!a) continue; l.position.set(a[0] + ox + (z.rel ? this.boat.position.x : 0), a[1], a[2] + oz + (z.rel ? this.boat.position.z : 0)); l.intensity = a[3] * n * 1.5; }
    if (z.rel && this.zones.deck_) this.zones.deck_.group.position.copy(this.boat.position); this.wind.value.set(Math.sin(t * 1.3) * .5 + .3, 0, Math.cos(t * .9) * .4); if (z.water) { if (this.water.visible) this.water.material.uniforms.time.value = t * .55; if (this.waters) for (const q of this.waters) if (q[0].visible) q[0].material.uniforms.time.value = t * .55; { const q = this.waterLo.material.uniforms; q.t.value = t; for (let i = 0; i < 6; i++) { const l = this.lights[i], p = l.position; q.lamp.value[i].set(p.x, p.y, p.z, l.intensity); } } for (const a of this.traffic) { a.o.position.x += a.v * dt; if (a.o.position.x > 560) a.o.position.x = -150; if (a.o.position.x < -150) a.o.position.x = 560; a.o.rotation.z = Math.sin(t * 1.7 + a.v) * .03; a.o.position.y = -1 + Math.sin(t * 1.3 + a.v) * .08; } }
    if (z.id === 'sky') { for (const c of this.clouds) { c.position.x -= dt * 26; if (c.position.x < -230) c.position.x += 460; } this.flyer.rotation.x = Math.sin(t * .5) * .05; this.flyer.position.y = Math.sin(t * .8) * .5; }
    this.watch(48); this.ticked = true; this.fdt += (Math.min(dt, .05) - this.fdt) * .1; this.stir = Math.max(0, this.stir - dt); if (focus.distanceToSquared(this.fPrev) > 1e-6) this.stir = .5; this.fPrev.copy(focus); this.fp.copy(focus);
    const w = _v, cp = this.eye || this.cam.position, ce = this.cam.matrixWorld.elements; for (const p of this.people) { if (!p.root.parent.visible) { p.shown = false; continue; } p.shown = false; p.root.getWorldPosition(w); const d = w.distanceTo(focus); p.root.visible = d < 48 && Math.hypot(w.x - cp.x, w.z - cp.z) > 1.3 && z.group.visible && this.under(p.root, z.group); p.shown = p.root.visible; if (p.root.visible) { const near = d < 3.4 && !p.dance; if (d < 27 && (p.route || p.dance || p.wai > 0) && (w.x - cp.x) * ce[8] + (w.y - cp.y) * ce[9] + (w.z - cp.z) * ce[10] < 4) this.stir = .5; /* a moving person whose shadow can be in view */ p.update(dt, t, near ? (z.rel ? _r.copy(focus).sub(this.boat.position) : z.off ? _r.copy(focus).sub(z.group.position) : focus) : null); } }
    { // the shadow camera follows the bears in whole texels, so shadow edges do not crawl while they walk
      const d = this.dir, tx = 48 / this.sun.shadow.mapSize.x; _r.set(d.z, 0, -d.x).normalize(); _u.crossVectors(d, _r); const a = focus.dot(_r), b = focus.dot(_u);
      w.copy(focus).addScaledVector(_r, Math.round(a / tx) * tx - a).addScaledVector(_u, Math.round(b / tx) * tx - b); this.sun.target.position.copy(w); this.sun.position.copy(w).addScaledVector(d, 70);
    } (this.blobs ||= new Blobs(this.scene)).update(this); this.motes.position.copy(focus); this.motes.material.uniforms.t.value = t; this.motes.material.uniforms.h.value = this.renderer.domElement.height; this.sky.position.copy(focus); this.fire.update(dt);
  }
  under(o, g) { while (o) { if (o === g) return true; o = o.parent; } return false; }
}

const SPARK = C('#ffbf70'), GOLD = C('#ff9326'), WARM = C('#ffc873'), HOT = C('#fff0c8'), FIRE = ['#ff5a3c', '#ffc23d', '#46d6c8', '#ff6fb0', '#8fb7ff', '#fff0c8', '#a9e34b', '#c08bff'].map(c => C(c)), _c = C('#fff'), _q = new THREE.Quaternion();
export class Fireworks {
  // Every spark is one small strip, stretched along the way it has just flown; the shader works that way out, so nothing moves on the processor.
  // Long curved trails are a few strips one behind the other. A second draw puts the same sparks upside down on the water.
  constructor(scene, flash) {
    const n = this.n = 9000; this.i = 0; this.b = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = {}; for (const [k, s] of [['at', 3], ['vel', 3], ['col', 3], ['info', 4], ['seg', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.a[k] = a; }
    this.a.info.array.fill(-99); // info: start, life, weight, size (below 0: a puff of smoke lit by the burst). seg: seconds of trail, brightness at its end and at its head
    this.u = { t: { value: 0 }, px: { value: 1 }, res: { value: new THREE.Vector2(1, 1) }, wy: { value: -1 } };
    const mat = mirror => new THREE.ShaderMaterial({ uniforms: this.u, defines: mirror ? { MIRROR: 1 } : {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 at,vel,col,seg;attribute vec4 info;uniform float t,px,wy;uniform vec2 res;varying vec3 c;varying vec2 q,b;varying float a,s,L,r;
      vec3 way(float k){vec3 p=at+vel*(1.-exp(-1.7*k))/1.7;p.y-=2.1*k*k*info.z;return p;}
      #ifdef MIRROR
      vec3 water(vec3 p){p.y=wy-(p.y-wy)*.26;/* small waves draw a reflection up towards the horizon: there it is seen over the railing */p=mix(cameraPosition,p,clamp((cameraPosition.y-wy)/max(.01,cameraPosition.y-p.y),0.,1.));p.x+=sin(p.z*1.7+t*2.1)*.22+sin(p.z*.6-t*1.3)*.3;p.y=wy+.12;return p;}
      #else
      #define water(p) (p)
      #endif
      void main(){float k=t-info.x,l=k/info.y;s=info.w;gl_Position=vec4(2.,2.,2.,1.);if(k<0.||l>1.)return;
      vec3 h0=way(k);vec4 H=projectionMatrix*viewMatrix*vec4(water(h0),1.),B=projectionMatrix*viewMatrix*vec4(water(way(max(0.,k-seg.x))),1.);if(H.w<.2||B.w<.2)return;float D=max(1.,-(viewMatrix*vec4(h0,1.)).z);
      if(s<0.){a=smoothstep(0.,.10,l)*pow(1.-l,1.5)*(.34+.60*exp(-k*2.2));c=col;r=min(res.y*.24,px*310./D*-s*(.6+.4*l));}
      else{a=pow(1.-l,1.25)*(l>.6?.62+.38*sin(k*46.+at.x*9.+vel.x*50.):1.);c=mix(vec3(1.,.93,.80),col,smoothstep(.0,.07,l));a*=mix(.34,1.,smoothstep(0.,.45,k));r=px*310./D*(1.-l*.4)*s;if(seg.x>0.){float w=max(r,1.15);a*=r/w;r=w;}
      #ifdef MIRROR
      r*=1.9;
      #endif
      }
      vec2 P=H.xy/H.w*res*.5,Q=B.xy/B.w*res*.5,e=P-Q;L=length(e);e=L>.01?e/L:vec2(0.,1.);b=seg.yz;q=vec2(position.x*r,mix(-r,L+r,position.y));
      gl_Position=vec4((Q+e*q.y+vec2(-e.y,e.x)*q.x)*2./res,mix(B.z/B.w,H.z/H.w,position.y),1.);}`,
      fragmentShader: `uniform float t;varying vec3 c;varying vec2 q,b;varying float a,s,L,r;void main(){float y=clamp(q.y,0.,L),d=length(vec2(q.x,q.y-y))/r;if(d>1.)discard;float f=smoothstep(1.,0.,d),k=a*(L>.5?mix(b.x,b.y,y/L):b.y);
      #ifdef MIRROR
      k*=.85*(.55+.45*sin(gl_FragCoord.y*.55+gl_FragCoord.x*.06+t*3.));
      #endif
      vec3 o=s<0.?c*(f*f*(3.-2.*f)):c*(f*f*2.5)+(c*.75+vec3(.25,.23,.20))*pow(f,7.)*1.5;gl_FragColor=vec4(o*k,1.);}` });
    const add = m => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 3; scene.add(o); return o; };
    this.pts = add(mat(false)); this.low = flash ? add(mat(true)) : null; this.pts.onBeforeRender = r => r.getDrawingBufferSize(this.u.res.value);
    this.flash = flash; this.lit = 0; this.end = 0; this.time = 0; this.lastAt = new THREE.Vector3(0, 60, -150);
  }
  emit(p, v, c, life, gr, size = 1, late = 0, trail = 0, b0 = 1, b1 = 1) { const i = this.i = (this.i + 1) % this.n, a = this.a; a.at.setXYZ(i, p.x, p.y, p.z); a.vel.setXYZ(i, v.x, v.y, v.z); a.col.setXYZ(i, c.r, c.g, c.b); a.info.setXYZW(i, this.time + late, life, gr, size); a.seg.setXYZ(i, trail, b0, b1); if (!this.dirty) { this.dirty = true; this.from = i; } this.end = Math.max(this.end, this.time + late + life); }
  // one rocket. o: { x, z, h: height, kind, size: 1 is about 35 m from edge to edge, far: only backdrop, wait: seconds }
  launch(o, onBoom) { const h = o.h || rnd(56, 92), w = o.wait || 0; for (let i = 0; i < 30; i++) { const q = i / 30; _u.set(o.x + Math.sin(q * 9) * .3, h * (1 - (1 - q) ** 2), o.z); this.emit(_u, _v.set(rnd(-1, 1), h * 1.2 * (1 - q) + 3, rnd(-1, 1)), SPARK, .75, .9, .9, w + q, .22, .1, 1); } this.b.push({ t: this.time + 1 + w, x: o.x, y: h, z: o.z, onBoom, kind: o.kind ?? rnd(0, 7) | 0, size: o.size || 1, far: o.far }); }
  // kinds: 0 round, 1 ring round a heart, 2 two colours, 3 golden willow, 4 palm with thick arms, 5 round that crackles, 6 golden spider with a coloured heart
  burst(b) {
    const p = _w.set(b.x, b.y, b.z), kind = b.kind, c = FIRE[rnd(0, 8) | 0], c2 = FIRE[rnd(0, 8) | 0], sp = rnd(37, 45) * b.size, v = _v, z = b.size < .7 ? .8 : Math.sqrt(b.size);
    if (kind === 1) _q.setFromEuler(_e.set(rnd(-.9, .9), 0, rnd(-.9, .9)));
    // n arms at k times the speed, each a trail of m strips of g seconds that goes over from col to dim
    const arm = (n, k, col, life, gr, size, m, g, dim, slack = .07, ring = false) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; if (ring) v.set(Math.cos(i / n * 6.2832), 0, Math.sin(i / n * 6.2832)).applyQuaternion(_q); else v.set(Math.cos(a) * r, y, Math.sin(a) * r); v.multiplyScalar(sp * k * rnd(1 - slack, 1 + slack)); const f = life * rnd(.85, 1.1); for (let j = 0; j < m; j++) this.emit(p, v, j ? dim : col, f, gr, size * (1 - .5 * j / m), j * g, g, .75 * (1 - (j + 1) / m), j ? .75 * (1 - j / m) : 1); } };
    if (kind === 0) arm(150, 1, c, 2.9, .9, z, 2, .5, c); else if (kind === 1) { arm(56, 1.05, c, 2.6, .9, z * 1.15, 2, .22, c, .02, true); arm(90, .5, c2, 2.4, .9, z, 1, .6, c2); }
    else if (kind === 2) { arm(130, 1, c, 2.8, .9, z, 1, .6, c); arm(90, .56, c2, 3, .9, z, 1, .6, c2); } else if (kind === 3) arm(80, .92, WARM, 4.8, 2.1, z * 1.15, 5, .42, GOLD, .16); else if (kind === 4) arm(22, 1.12, WARM, 3.5, 1.5, z * 2.4, 6, .22, GOLD, .16);
    else if (kind === 5) { arm(120, .95, c, 2.2, .9, z, 1, .55, c); for (let i = 0; i < 100; i++) { v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(sp * rnd(.55, 1)); const l = rnd(1, 2.1); _u.copy(p).addScaledVector(v, (1 - Math.exp(-1.7 * l)) / 1.7); _u.y -= 1.9 * l * l; this.emit(_u, _r.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)), HOT, .26, .2, z * 1.7, l, .08, .3, 1); } }
    else { arm(90, 1.2, WARM, 3.4, 1.2, z * 1.1, 3, .42, GOLD, .12); arm(80, .5, c, 2.6, .9, z, 1, .5, c); }
    _c.copy(kind === 3 || kind === 4 ? GOLD : c).lerp(HOT, .15); _r.set(0, 0, 0); this.emit(p, _r, HOT, .55, 0, z * 11); // the bright heart, then smoke that keeps the light and drifts off
    for (let i = b.far ? 1 : 0; i < 2; i++) this.emit(_u.set(p.x + rnd(-7, 7) * b.size, p.y + rnd(-6, 4) * b.size, p.z - 4), _r.set(rnd(1, 4), rnd(-1, 1), 0), _c, 3.8, .02, -b.size * 34, .04);
    if (b.far) return; this.lastAt.copy(p); this.flash.position.copy(p); if (this.front) this.flash.position.lerp(this.front, .45); /* the light falls on what faces the boat: tower, water, bears */ this.flash.color.copy(kind === 3 || kind === 4 ? GOLD : c).lerp(HOT, .15); this.lit = 330 * Math.min(1.4, b.size); this.flash.distance = 480; this.flash.decay = 1.1;
  }
  update(dt) {
    this.time += dt; this.u.t.value = this.time; const B = this.b; if (B.length) { let k = 0; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.t > this.time) { B[k++] = b; continue; } this.burst(b); b.onBoom?.(); } B.length = k; }
    if (this.lit) { this.lit *= Math.exp(-dt * 4.5); this.flash.intensity = this.lit; if (this.lit < .05 || this.flash.userData.a) { this.lit = this.flash.intensity = 0; this.flash.distance = 26; this.flash.decay = 1.7; this.flash.color.set('#ffd7a8'); } } // the flash borrows the sixth lamp
    this.pts.visible = this.on !== false && this.time < this.end; if (this.low) this.low.visible = this.pts.visible && this.wet !== false;
    if (this.dirty) { // send only the sparks that are new
      const from = this.from, c = this.i - from + 1; for (const k in this.a) { const a = this.a[k], s = a.itemSize; if (a.updateRanges.length > 8) { a.clearUpdateRanges(); a.needsUpdate = true; continue; } if (c > 0) a.addUpdateRange(from * s, c * s); else { a.addUpdateRange(from * s, (this.n - from) * s); a.addUpdateRange(0, (this.i + 1) * s); } a.needsUpdate = true; } this.dirty = false;
    }
  }
}
