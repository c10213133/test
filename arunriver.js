import * as THREE from 'three';
import { paintU } from './paint.js';
import { AIRDEF, RIM } from './look.js';
// Wat Arun across the river: one mesh, one draw call, put together from the small pieces of arunriver.json (arun_river.py).
// The pieces hold a full and a light version; which triangles are drawn follows from the size of the tower on the screen (the photo lens
// shows the full one). The fourth colour channel says how much floodlight a spot gets; it glows with the night value, no lamp is needed.
const PI = Math.PI, HALF = PI / 2, SIDES = [0, HALF, -HALF], V = new THREE.Vector3();
const PLACES = front => [['rvMain', SIDES.map(r => [0, 0, 0, r])], ['rvTop', [[0, 0, 0, 0]]], ['rvMondop', [-25.2, 25.2].flatMap(x => SIDES.map(r => [x, 1.2, 0, r]))],
  ['rvCorner', [-24, 24].flatMap(x => SIDES.map(r => [x, 1.2, 24, r]))], ['rvCorner', [-24, 24].flatMap(x => SIDES.map(r => [x, 1.2, -24, r])), 1],
  ...(front ? [['rvFront', [[0, 0, 0, 0]]], ['rvTree', [[-60, 36, 1.1], [-37, 36.5, .9], [37, 36, 1], [58, 35.5, 1.15], [69, 37, .9]].map(([x, z, s], i) => [x, 0, z, i * 2.4, s])], ['rvPalm', [[-68, 37, 1], [-47, 37.5, .9], [-43, 36, 1.1], [-19, 37.5, .85], [-15, 36.5, 1], [15, 37, .95], [18.5, 36, .8], [46, 37.5, 1.05], [50, 36, .9]].map(([x, z, s], i) => [x, 0, z, i * 1.7, s])]] : [])];
const made = new Map(); let mat = null;
function build(kit, front) {
  const parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), get = n => { let g = null; kit.getObjectByName(n)?.traverse(o => { if (o.isMesh) g = o.geometry; }); return g; }; let nv = 0, ni = 0; const sizes = [];
  for (const lt of [false, true]) { for (const [n, L, back] of PLACES(front)) { const g = get(lt || back ? n + '_lt' : n); if (!g) return null; for (const [x, y, z, r, s = 1] of L) { parts.push([g, m.compose(V.set(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s)).clone(), nv]); nv += g.attributes.position.count; ni += g.index.count; } } sizes.push(ni); }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let k = 0;
  for (const [g, M, at] of parts) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index;
    for (let i = 0; i < p.count; i++) { const j = at + i; V.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, j * 3); V.fromBufferAttribute(n, i).transformDirection(M); N[j * 4] = V.x * 127; N[j * 4 + 1] = V.y * 127; N[j * 4 + 2] = V.z * 127; C[j * 4] = Math.sqrt(c.getX(i)) * 255; C[j * 4 + 1] = Math.sqrt(c.getY(i)) * 255; C[j * 4 + 2] = Math.sqrt(c.getZ(i)) * 255; C[j * 4 + 3] = (c.itemSize > 3 ? 1 - c.getW(i) : 0) * 255; }
    for (let i = 0; i < ix.count; i++) I[k++] = at + ix.getX(i); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); o.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); o.setIndex(new THREE.BufferAttribute(I, 1)); o.computeBoundingSphere(); o.computeBoundingBox(); o.userData.ends = sizes; return o;
}
function material() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6, metalness: 0, name: 'arunriver' });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = paintU.night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;varying vec4 vC;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=vec4(aC.rgb*aC.rgb,aC.a);vO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + AIRDEF + RIM + 'uniform float uNight;varying vec4 vC;varying vec3 vO;')
      .replace('#include <color_fragment>', `diffuseColor.rgb*=vC.rgb;
        {vec3 w=fwidth(vO);float f=1.-smoothstep(.25,.8,max(w.x,max(w.y,w.z))*2.4);if(f>0.){vec3 c=floor(vO*2.4+.01);float h=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*4375.85);diffuseColor.rgb*=1.+(h-.5)*.36*f;}}`) // broken porcelain, seen through the lens
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float g=vC.a,e=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.),lamp=step(.985,g);
        totalEmissiveRadiance+=uAir[3].rgb*(rim_(normal,-vViewPosition)*.5)+uNight*(diffuseColor.rgb*mix(vec3(.62,.40,.30),vec3(1.80,.98,.36),smoothstep(.1,.85,g))*g*1.25+vec3(1.,.62,.22)*e*g*.30+lamp*vec3(1.3,.72,.26));}`);
  };
  m.customProgramCacheKey = () => 'arunriver'; return m;
}
export function riverTower(w, g, x, y, z, r = 0, s = 1.2, front = true) {
  if (!made.has(front)) { const q = build(w.kit, front); if (!q) return null; made.set(front, q); }
  const geo = made.get(front), [full, all] = geo.userData.ends, o = new THREE.Mesh(geo, mat ||= material()); o.name = 'arunRiver'; o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.castShadow = false; o.receiveShadow = false; o.userData.live = true; // stays a mesh of its own
  o.onBeforeRender = (_, __, cam) => { const e = o.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[14] - c[14]), k = cam === w.cam && cam.projectionMatrix.elements[5] * 30 * s / d * w.renderer.domElement.height; if (k > 110) geo.setDrawRange(0, full); else geo.setDrawRange(full, all - full); }; // k: height of the tower in dots of the screen; the mirror of the water always gets the light one
  g.add(o); return o;
}
