// The train and the land it runs through. The train always points to -z; in the ride it stands still and the land goes by (dist, v).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as A from './audio.js';
import { normalFrom } from './paint.js';
const PI = Math.PI, V = new THREE.Vector3(), M = new THREE.Matrix4(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LOCO = -35.95, CARS = [-20, 0, 20, 40, 60]; // middles, measured from the middle of car 2

// a kit model as one plain geometry with corner colours; skip / only: names of materials
export function mono(w, name, only, skip) {
  const L = [], o = w.get(name); o.updateWorldMatrix(true, true); const inv = M.copy(o.matrixWorld).invert().clone(), nm = new THREE.Matrix3();
  o.traverse(k => { if (!k.isMesh || only && !only.includes(k.material.name) || skip && skip.includes(k.material.name)) return; const g = k.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, m = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld), P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), C = new Float32Array(p.count * 3); nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, i * 3); V.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(nm).normalize().toArray(N, i * 3); if (c) { C[i * 3] = c.getX(i); C[i * 3 + 1] = c.getY(i); C[i * 3 + 2] = c.getZ(i); } else C.fill(1, i * 3, i * 3 + 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i)); L.push(q); });
  return L.length ? L.length > 1 ? mergeGeometries(L) : L[0] : null;
}
export const live = o => { o.userData.live = true; return o; };

// ---- smoke, steam: soft round clouds, all of one source in one draw call. The shader moves them -----------------------------------
const PUFF = { v: `attribute vec4 q;uniform float t,run,life,rise,size,grow,on,side;uniform vec3 at;varying vec2 u;varying float a,s;varying vec3 w;
  void main(){u=position.xy;s=q.x;float k=fract(t/life+q.x),g=k*life;float e=1.-exp(-g*1.1);vec3 p=at+vec3((q.y-.5)*(.25+g*.55)+side*e*1.6,rise*e+(q.z-.5)*g*.35,run*g+(q.w-.5)*g*.7);float r=size+grow*g;
  a=on*smoothstep(0.,.05,k)*pow(1.-k,1.35);vec4 c=viewMatrix*vec4((modelMatrix*vec4(p,1.)).xyz,1.);float z=q.w*6.3+g*.35;vec2 o=mat2(cos(z),sin(z),-sin(z),cos(z))*position.xy;c.xy+=o*r;w=p;gl_Position=a<.004?vec4(2.,2.,2.,1.):projectionMatrix*c;}`,
  f: `uniform vec3 dark,lit;varying vec2 u;varying float a,s;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
  void main(){float d=length(u);if(d>1.)discard;float m=n(u*2.2+s*40.)*.6+n(u*5.1+s*90.)*.4,b=smoothstep(1.,.15,d+(m-.5)*.75);vec3 c=mix(dark,lit,clamp(.35+u.y*.35+m*.55,0.,1.));gl_FragColor=vec4(c,b*a*.62);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` };
export function puffs(g, n, o) {
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); const q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { q[i * 4] = i / n; for (let k = 1; k < 4; k++) q[i * 4 + k] = (Math.sin(i * 91.7 + k * 47.3) * 43758.5 % 1 + 1) % 1; } G.setAttribute('q', new THREE.InstancedBufferAttribute(q, 4)); G.instanceCount = n;
  const U = { t: { value: 0 }, run: { value: 0 }, on: { value: 1 }, side: { value: 0 }, life: { value: o.life }, rise: { value: o.rise }, size: { value: o.size }, grow: { value: o.grow }, at: { value: new THREE.Vector3(...o.at) }, dark: { value: new THREE.Color(o.dark) }, lit: { value: new THREE.Color(o.lit) } };
  const m = live(new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: U, vertexShader: PUFF.v, fragmentShader: PUFF.f, transparent: true, depthWrite: false }))); m.frustumCulled = false; m.renderOrder = 4; g.add(m); m.u = U; return m;
}
// ---- falling snow in a box round the lens; none of it inside the cars -------------------------------------------------------------
export function snowfall(g, n, inside) {
  const G = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1; G.setAttribute('position', new THREE.BufferAttribute(P, 3)); const U = { t: { value: 0 }, run: { value: 0 }, eye: { value: new THREE.Vector3() }, h: { value: 800 }, off: { value: 0 } };
  const m = live(new THREE.Points(G, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `uniform float t,run,h,off;uniform vec3 eye;varying float a;void main(){vec3 B=vec3(26.,14.,36.),p=position*B;p.y-=t*(.8+position.x*.7);p.x+=sin(t*.7+position.z*40.)*.6+t*.3;p.z+=run;p=eye+mod(p-eye,B)-B*.5;${inside ? 'float zz=p.z-off;if(abs(p.x)<1.98&&p.y>-.5&&p.y<2.95&&zz>-29.6&&zz<69.6){gl_Position=vec4(2.,2.,2.,1.);return;}' : ''}vec4 c=viewMatrix*vec4(p,1.);a=smoothstep(18.,6.,-c.z)*.85;gl_PointSize=clamp(h*.030*(.6+position.y)/-c.z,1.2,9.);gl_Position=projectionMatrix*c;}`, fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,d)*a);}' }))); m.frustumCulled = false; m.renderOrder = 5; g.add(m); m.u = U; return m;
}

// ---- the train: paint -------------------------------------------------------------------------------------------------------------
// One kind of material for everything: colours of the corners x a painted picture, and four numbers in every corner: roughness, metal, own light, frost.
const LOOK = { e_sheet: [.44, .12, 0, .69], e_boil: [.56, .15, 0, 0], e_soot: [.90, 0, 0, .8], e_oil: [.30, .62, 0, 0], e_steel: [.36, .55, 0, 0], e_cast: [.62, .3, 0, .6], e_rub: [.86, 0, 0, .4], e_brass: [.34, .85, 0, 0], e_cop: [.44, .7, 0, 0], e_glass: [.06, 0, 0, .1], e_lens: [.1, 0, 0, 0], e_lamp: [.2, 0, 1, 0], e_red: [.14, 0, .12, 0], e_fire: [.8, 0, .7, 0], e_coat: [.40, 0, 0, .3], e_roof: [.74, 0, 0, .86], e_under: [.78, .1, 0, .8], e_ice: [.1, 0, .03, 0], e_snow: [1, 0, 0, 0], e_paint: [.44, 0, 0, .6], e_coal: [.42, .1, 0, .5], s_brass: [.32, .7, 0, 0], s_paint: [.4, 0, 0, 0] };
const YB = 1.1; // the origin of the cars lies 1.1 m over the rails
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const picture = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function ironArt() { // painted sheet iron, 1.1 m a picture: flat black gone grey, runs of lime and oil, chips; and its shallow dents
  const r = seeded(77), W = 512, [c, k] = canvas(W, W), [h, q] = canvas(256, 256), all = (g, S, f) => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); f(g); g.restore(); } };
  k.fillStyle = '#b9b9ba'; k.fillRect(0, 0, W, W); q.fillStyle = '#808080'; q.fillRect(0, 0, 256, 256);
  const blob = (g, S, x, y, R, col) => all(g, S, g => { const G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, col + ')'); G.addColorStop(1, col.replace(/[\d.]+$/, '0') + ')'); g.fillStyle = G; g.fillRect(x - R, y - R, 2 * R, 2 * R); });
  for (let i = 0; i < 46; i++) blob(k, W, r() * W, r() * W, 30 + r() * 90, i % 2 ? 'rgba(232,228,220,.16' : 'rgba(70,72,78,.17'); for (let i = 0; i < 20; i++) blob(k, W, r() * W, r() * W, 14 + r() * 26, 'rgba(150,112,82,.13');
  for (let i = 0; i < 64; i++) { const x = r() * W, y = r() * W, l = 40 + r() * 190, w = 1 + r() * 6, li = r() < .6; all(k, W, g => { const G = g.createLinearGradient(0, y, 0, y + l); G.addColorStop(0, li ? 'rgba(236,234,228,.30)' : 'rgba(40,38,38,.36)'); G.addColorStop(1, 'rgba(120,120,120,0)'); g.fillStyle = G; g.globalAlpha = .4; for (const q of [1, .66, .33]) g.fillRect(x + w * (1 - q) / 2, y, w * q, l); g.globalAlpha = 1; }); }
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * W; k.fillStyle = r() < .5 ? 'rgba(245,240,232,.34)' : 'rgba(30,28,28,.4)'; k.fillRect(x, y, 1 + r() * 2.4, 1 + r() * 2.4); }
  for (let i = 0; i < 26; i++) { k.strokeStyle = 'rgba(235,232,226,.20)'; k.lineWidth = .8; k.beginPath(); const x = r() * W, y = r() * W; k.moveTo(x, y); k.lineTo(x + (r() - .5) * 60, y + (r() - .5) * 30); k.stroke(); }
  for (let i = 0; i < 26; i++) blob(q, 256, r() * 256, r() * 256, 26 + r() * 46, r() < .5 ? 'rgba(170,170,170,.42' : 'rgba(84,84,84,.42'); for (let i = 0; i < 300; i++) { q.fillStyle = r() < .5 ? 'rgba(150,150,150,.3)' : 'rgba(100,100,100,.3)'; q.fillRect(r() * 256, r() * 256, 1.5, 1.5); }
  return { map: picture(c, 1), normalMap: normalFrom(h, .9) };
}
const PX = 256, TOP = 2.34, SPOT = { plate: [6, 838, 440, 110], tag: [456, 838, 110, 54], board: [576, 838, 442, 88], no: i => [456 + i * 92, 936, 84, 84], small: [6, 956, 200, 60] }; // the picture of the coaches: 4 m of side wall (256 dots a metre), a band for roof and underparts, plates and boards
function coachArt() {
  const r = seeded(31), W = 1024, [c, k] = canvas(W, W), [h, q] = canvas(512, 512), Y = y => (TOP - y) * PX; q.fillStyle = '#808080'; q.fillRect(0, 0, 512, 512); q.scale(.5, .5);
  const g0 = k.createLinearGradient(0, 0, 0, 702); for (const [a, b] of [[0, '#44302b'], [.25, '#4a322c'], [.6, '#452c27'], [.85, '#3a2622'], [1, '#33241f']]) g0.addColorStop(a, b); k.fillStyle = g0; k.fillRect(0, 0, W, 702);
  const wrap = f => { for (const x of [-W, 0, W]) { k.save(); k.translate(x, 0); f(); k.restore(); } };
  k.save(); k.beginPath(); k.rect(0, 0, W, 702); k.clip(); for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * 700, R = 30 + r() * 110, li = r() < .5; wrap(() => { const G = k.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, li ? 'rgba(120,84,72,.10)' : 'rgba(16,8,8,.13)'); G.addColorStop(1, 'rgba(60,40,36,0)'); k.fillStyle = G; k.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  k.fillStyle = '#7d1b18'; k.fillRect(0, Y(.79), W, .054 * PX); k.fillStyle = 'rgba(220,140,120,.22)'; k.fillRect(0, Y(.79), W, 1.2); k.fillStyle = 'rgba(30,6,6,.5)'; k.fillRect(0, Y(.736) - 1, W, 2); // the red line under the windows
  for (let i = 0; i < 90; i++) { const x = r() * W, y = i % 3 ? Y(.88) + r() * 40 : r() * 80, l = 50 + r() * 230, w = 1.5 + r() * 7, li = r() < .55; wrap(() => { const G = k.createLinearGradient(0, y, 0, y + l); G.addColorStop(0, li ? 'rgba(190,176,164,.17)' : 'rgba(14,8,8,.26)'); G.addColorStop(1, 'rgba(90,70,60,0)'); k.fillStyle = G; k.globalAlpha = .4; for (const e of [1.5, 1, .5]) k.fillRect(x + w * (1.5 - e) / 2, y, w * e, l); k.globalAlpha = 1; }); }
  const line = (x0, y0, x1, y1) => { k.strokeStyle = 'rgba(12,6,6,.75)'; k.lineWidth = 2; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); k.strokeStyle = 'rgba(190,150,136,.20)'; k.lineWidth = 1; k.beginPath(); k.moveTo(x0 + 1.6, y0 + 1.6); k.lineTo(x1 + 1.6, y1 + 1.6); k.stroke(); q.strokeStyle = '#404040'; q.lineWidth = 3.4; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); };
  for (const x of [1, 512]) line(x, Y(2.12), x, 702); line(0, Y(2.12), W, Y(2.12)); line(0, Y(-.26), W, Y(-.26)); line(0, Y(.62), W, Y(.62));
  const rivet = (x, y) => { k.fillStyle = 'rgba(10,4,4,.55)'; k.beginPath(); k.arc(x + .8, y + 1.4, 3.1, 0, 7); k.fill(); k.fillStyle = '#50362f'; k.beginPath(); k.arc(x, y, 2.6, 0, 7); k.fill(); k.fillStyle = 'rgba(224,190,176,.42)'; k.beginPath(); k.arc(x - .7, y - 1, 1.1, 0, 7); k.fill(); q.fillStyle = '#b0b0b0'; q.beginPath(); q.arc(x, y, 3.4, 0, 7); q.fill(); q.fillStyle = '#e8e8e8'; q.beginPath(); q.arc(x, y, 1.8, 0, 7); q.fill(); };
  for (let x = 10; x < W; x += 20.48) for (const y of [2.06, .56, -.20, -.33]) rivet(x, Y(y)); for (const x of [-9, 9, 503, 521]) for (let y = Y(1.98); y < Y(.86); y += 20.48) rivet((x + W) % W, y); for (const x of [-9, 9, 503, 521]) for (let y = Y(.46); y < Y(-.12); y += 20.48) rivet((x + W) % W, y);
  { const G = k.createLinearGradient(0, Y(.35), 0, 702); G.addColorStop(0, 'rgba(190,190,196,0)'); G.addColorStop(1, 'rgba(196,200,208,.34)'); k.fillStyle = G; k.fillRect(0, Y(.35), W, 400); for (let i = 0; i < 420; i++) { const y = 702 - r() * r() * 190; k.fillStyle = `rgba(226,232,240,${(.1 + r() * .3).toFixed(2)})`; k.beginPath(); k.ellipse(r() * W, y, 1 + r() * 4, .8 + r() * 2, 0, 0, 7); k.fill(); } } k.restore(); // thrown up snow
  // what one sees through the window of a car whose inside is not built: lamps, the seats, the windows of the far side, heads
  for (const [n, m] of [[0, 256], [1, 768]]) { const x0 = m - 199, w = 398, y0 = Y(1.94), H = 1.05 * PX; k.save(); k.beginPath(); k.rect(x0, y0, w, H); k.clip(); const G = k.createLinearGradient(0, y0, 0, y0 + H); G.addColorStop(0, '#4f3c28'); G.addColorStop(.3, '#33221a'); G.addColorStop(1, '#120c0b'); k.fillStyle = G; k.fillRect(x0, y0, w, H);
    for (const d of [-150, 20, 190]) { const X = m + d + n * 26; const S = k.createLinearGradient(0, y0 + 50, 0, y0 + 170); S.addColorStop(0, '#74879a'); S.addColorStop(1, '#8f9ba6'); k.fillStyle = S; k.fillRect(X - 66, y0 + 56, 120, 104); k.fillStyle = 'rgba(70,60,60,.5)'; k.fillRect(X - 66, y0 + 88, 120, 4); } k.fillStyle = 'rgba(206,164,84,.85)'; k.fillRect(x0, y0 + 24, w, 5); k.fillStyle = 'rgba(150,110,60,.5)'; for (let x = x0; x < x0 + w; x += 13) k.fillRect(x, y0 + 16, 2, 14);
    for (const d of [-90, 120]) { const L = k.createRadialGradient(m + d, y0 + 8, 2, m + d, y0 + 8, 74); L.addColorStop(0, 'rgba(255,240,200,1)'); L.addColorStop(.2, 'rgba(255,214,140,.7)'); L.addColorStop(1, 'rgba(255,190,110,0)'); k.fillStyle = L; k.fillRect(x0, y0, w, 90); }
    for (const [d, col] of [[-172, '#16223a'], [-20, '#131d32'], [132, '#16223a']]) { k.fillStyle = '#3e2c1c'; k.beginPath(); k.roundRect(m + d - 14, y0 + 118, 72, 170, 10); k.fill(); k.fillStyle = col; k.beginPath(); k.roundRect(m + d - 8, y0 + 128, 60, 160, 8); k.fill(); k.fillStyle = 'rgba(255,255,255,.10)'; k.fillRect(m + d - 8, y0 + 130, 60, 14); }
    for (const e of [-1, 1]) { const C0 = m + e * 172, C = k.createLinearGradient(C0 - 30, 0, C0 + 30, 0); for (let i = 0; i <= 6; i++) C.addColorStop(i / 6, i % 2 ? '#6d5433' : '#3f2f1d'); k.fillStyle = C; k.beginPath(); k.moveTo(C0 - 30, y0 + 28); k.lineTo(C0 + 30, y0 + 28); k.quadraticCurveTo(C0 + 24, y0 + 150, C0 + e * 14 + 12, y0 + 196); k.lineTo(C0 + e * 14 - 12, y0 + 196); k.quadraticCurveTo(C0 - 24, y0 + 150, C0 - 30, y0 + 28); k.fill(); }
    const V = k.createLinearGradient(x0, y0, x0 + w, y0 + H); V.addColorStop(0, 'rgba(200,220,240,.34)'); V.addColorStop(.36, 'rgba(200,220,240,.10)'); V.addColorStop(.38, 'rgba(200,220,240,.26)'); V.addColorStop(.55, 'rgba(200,220,240,.05)'); V.addColorStop(1, 'rgba(200,220,240,.16)'); k.fillStyle = V; k.fillRect(x0, y0, w, H);
    for (const [X, y] of [[x0, y0 + H], [x0 + w, y0 + H], [x0, y0], [x0 + w, y0]]) { const F = k.createRadialGradient(X, y, 4, X, y, 74); F.addColorStop(0, 'rgba(236,244,252,.6)'); F.addColorStop(1, 'rgba(236,244,252,0)'); k.fillStyle = F; k.fillRect(X - 74, y - 74, 148, 148); } k.restore(); }
  // roof and underparts: nearly white, the corners carry the colour
  k.save(); k.beginPath(); k.rect(0, 702, W, 130); k.clip(); k.fillStyle = '#c4c2c0'; k.fillRect(0, 702, W, 130); for (let i = 0; i < 170; i++) { const x = r() * W, w = 10 + r() * 60, G = k.createLinearGradient(x, 0, x + w, 0), d = r() < .5 ? '80,76,74' : '250,248,246'; G.addColorStop(0, `rgba(${d},0)`); G.addColorStop(.5, `rgba(${d},.045)`); G.addColorStop(1, `rgba(${d},0)`); k.fillStyle = G; k.fillRect(x, 702, w, 130); } for (let i = 0; i < 340; i++) { k.fillStyle = r() < .5 ? 'rgba(50,46,44,.25)' : 'rgba(255,255,255,.22)'; k.fillRect(r() * W, 702 + r() * 130, 1 + r() * 5, 1 + r() * 3); } k.restore();
  // plates
  k.fillStyle = '#17181a'; k.fillRect(0, 832, W, 192); const F = '"Noto Sans",system-ui,sans-serif', frame = ([x, y, w, H], bg, rim, lw) => { k.fillStyle = bg; k.fillRect(x, y, w, H); k.strokeStyle = rim; k.lineWidth = lw; k.strokeRect(x + lw, y + lw, w - 2 * lw, H - 2 * lw); q.strokeStyle = '#f0f0f0'; q.lineWidth = lw; q.strokeRect(x + lw, y + lw, w - 2 * lw, H - 2 * lw); }, word = ([x, y, w, H], t, col, f, up = 0) => { for (const [z, s] of [[k, col], [q, '#f8f8f8']]) { z.fillStyle = s; z.font = f; z.textAlign = 'center'; z.textBaseline = 'middle'; z.fillText(t, x + w / 2, y + H / 2 + up, w * .92); } };
  frame(SPOT.plate, '#121314', '#d9ae58', 5); word(SPOT.plate, 'C11 171', '#ecc673', '700 86px ' + F, 5); frame(SPOT.small, '#121314', '#c39a4c', 2.5); for (let i = 0; i < 3; i++) { k.fillStyle = '#cba354'; k.fillRect(36, 971 + i * 13, 140 - i % 2 * 40, 4); }
  frame(SPOT.tag, '#e9e6de', '#1c1c1c', 3); word(SPOT.tag, '釧', '#1c1c1c', '700 42px ' + F, 2); frame(SPOT.board, '#efece2', '#7c1d18', 4); word(SPOT.board, '釧路 ⇔ 標茶', '#1d1a1a', '700 50px ' + F, 3); for (let i = 0; i < 5; i++) { const b = SPOT.no(i); k.fillStyle = '#432b26'; k.fillRect(...b); k.fillStyle = '#efe9da'; k.beginPath(); k.arc(b[0] + 42, b[1] + 42, 38, 0, 7); k.fill(); k.strokeStyle = '#8a1f1a'; k.lineWidth = 4; k.beginPath(); k.arc(b[0] + 42, b[1] + 42, 33, 0, 7); k.stroke(); word(b, String(i + 1), '#7c1d18', '700 46px ' + F, 3); }
  return { map: picture(c, 1), normalMap: normalFrom(h, 1.5) };
}
const JOINTS = 26, REST = () => { const a = new Float32Array(JOINTS * 4); for (let i = 0; i < JOINTS; i++) a[i * 4] = 1; return a; };
function trainMat(art, uJ) { // the corner numbers aM: roughness, metal, own light, frost; aJ: which moving part
  const m = new THREE.MeshStandardMaterial({ name: 'train', vertexColors: true, map: art.map, normalMap: art.normalMap, normalScale: new THREE.Vector2(.55, .55), roughness: 1, metalness: 1, envMapIntensity: 1.15 });
  m.onBeforeCompile = s => { s.uniforms.uJ = { value: uJ }; s.uniforms.uN = { value: noiseArt() };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aM;attribute float aJ;uniform vec4 uJ[${JOINTS}];varying vec4 vM;varying vec4 vF;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec4 j_=uJ[int(aJ+.5)];objectNormal.yz=vec2(j_.x*objectNormal.y+j_.y*objectNormal.z,j_.x*objectNormal.z-j_.y*objectNormal.y);vM=aM;vF=vec4(objectNormal.y,position);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.yz=vec2(j_.x*transformed.y+j_.y*transformed.z+j_.z,j_.x*transformed.z-j_.y*transformed.y+j_.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uN;varying vec4 vM;varying vec4 vF;float gG;')
      .replace('#include <map_fragment>', 'vec4 mt=texture2D(map,vMapUv);gG=mt.g;float sn=step(.98,vM.x);mt.rgb=mix(mt.rgb,vec3(.95,.97,1.),sn);diffuseColor*=mt;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fr=0.;if(vM.w>.01){float h_=texture2D(uN,vF.yw*vec2(.19,.13)+.37).r*.62+texture2D(uN,vF.wy*.61).r*.38,c_=vM.w+vF.x*.30-.98;fr=smoothstep(.45,.85,vF.x)*max(smoothstep(.0,.055,h_-.60+c_)*.96,vM.w*.34*h_);}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.87,.95),fr);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(vM.x*(.72+gG*.62),.9,fr),.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y*(1.-fr);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vM.z*3.;'); };
  m.customProgramCacheKey = () => 'train'; return m;
}
// ---- the train: shapes. Everything of the engine, wheels and rods too, is one mesh; the coaches share one ----------------------------
class Pour {
  constructor(uv) { this.P = []; this.N = []; this.C = []; this.U = []; this.M = []; this.J = []; this.I = []; this.uv = uv; }
  add(w, name, { j = 0, y = 0, z = 0, x = 0, flip = false, turn = false, k = 1 } = {}) {
    w.get(name).traverse(o => { if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, L = LOOK[o.material.name] || LOOK.e_paint, b = this.P.length / 3, sx = flip || turn ? -1 : 1, sz = turn ? -1 : 1; o.updateWorldMatrix(true, false);
      const W = M.copy(o.matrixWorld), nm = new THREE.Matrix3().getNormalMatrix(W);
      for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(W); const X = V.x * sx + x, Y = V.y + y, Z = V.z * sz + z; V.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); const a = V.x * sx, d = V.y, e = V.z * sz; this.P.push(X, Y, Z); this.N.push(a, d, e); { let r = c.getX(i) * k, g = c.getY(i) * k, b = c.getZ(i) * k; if (this.soil) { const f = this.soil(o.material.name, X, Y, Z, j); r += (f[0] - r) * f[3]; g += (f[1] - g) * f[3]; b += (f[2] - b) * f[3]; } this.C.push(r, g, b); } this.M.push(...L); this.J.push(j); this.uv(this.U, o.material.name, X, Y, Z, Math.abs(a), Math.abs(d), Math.abs(e)); }
      const q = g.index.array; for (let i = 0; i < q.length; i += 3) flip ? this.I.push(q[i] + b, q[i + 2] + b, q[i + 1] + b) : this.I.push(q[i] + b, q[i + 1] + b, q[i + 2] + b); }); return this;
  }
  quad(P, n, [x, y, w, h], look, col = [1, 1, 1]) { const b = this.P.length / 3, S = 1024; P.forEach((p, i) => { this.P.push(...p); this.N.push(...n); this.C.push(...col); this.M.push(...look); this.J.push(0); this.U.push((x + (i === 1 || i === 2 ? w : 0)) / S, 1 - (y + (i < 2 ? h : 0)) / S); }); this.I.push(b, b + 1, b + 2, b, b + 2, b + 3); return this; } // corners: left low, right low, right up, left up, seen from outside
  plate(x, y, z, w, h, side, spot, look = [.42, .2, .05, 0]) { const a = w / 2, b = h / 2; return this.quad(side === 'f' ? [[x + a, y - b, z], [x - a, y - b, z], [x - a, y + b, z], [x + a, y + b, z]] : side === 'b' ? [[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]] : [[x, y - b, z + a * side], [x, y - b, z - a * side], [x, y + b, z - a * side], [x, y + b, z + a * side]], side === 'f' ? [0, 0, -1] : side === 'b' ? [0, 0, 1] : [side, 0, 0], spot, look); }
  done() { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', this.P, 3); A('normal', this.N, 3); A('color', this.C, 3); A('uv', this.U, 2); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(this.M.map(v => Math.round(v * 255))), 4, true)); A('aJ', this.J, 1); g.setIndex(new THREE.BufferAttribute(this.P.length / 3 > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.computeBoundingSphere(); return g; }
}
// far away and in the shadow only the first part of the triangles is drawn: the shapes without their rivets, pipes and frames
function twoWays(o, few, half, far) {
  const g = o.geometry, all = g.index.count; o.onBeforeRender = (r, s, c) => { V.setFromMatrixPosition(c.matrixWorld); o.worldToLocal(V); const d = Math.hypot(V.x, V.y, Math.max(0, Math.abs(V.z) - half)) * Math.tan(c.fov * PI / 360) * 1.9; g.setDrawRange(0, d > far ? few : all); }; o.onBeforeShadow = () => g.setDrawRange(0, few); return o;
}
const CR = .305, AX = [-4.98, -2.45, -.55, 1.35, 3.15, 4.85], ROD = 2.15, EL = 1.21;
const _s = [0, 0, 0, 0], soil = (m, x, y, z, j) => { // colour and how much of it: brown dust low down, rust round the ash pan, lime under the plugs, dull ash on the boiler
  const n = .5 + .5 * Math.sin(z * 5.1 + y * 3.7 + Math.sin(z * 11.3 + x * 4)), low = clamp(1 - y / 1.35, 0, 1), set = (r, g, b, a) => { _s[0] = r; _s[1] = g; _s[2] = b; _s[3] = a; return _s; };
  if (m === 'e_boil') return y < 2.75 && z > -.1 && n > .72 ? set(.22, .21, .19, .34) : set(.085, .078, .072, .22 + .28 * n * clamp((3 - y) / 1.2, 0, 1)); if (m === 'e_cast' || m === 'e_under' || m === 'e_rub') return !j && z > .9 && z < 3.2 && Math.abs(x) < .9 ? set(.125, .070, .044, .25 + .35 * n) : set(.125, .108, .092, .18 + .42 * low); if (m === 'e_steel') return set(.14, .115, .095, .25 * low); if (m === 'e_sheet') return set(.10, .09, .08, .04 + (y < 1.7 ? .22 * n : .10 * n)); return set(0, 0, 0, 0);
};
function engineGeo(w) {
  const p = new Pour((U, m, x, y, z, a, b, c) => { const k = 1 / 1.1; if (m === 'e_oil') { U.push(z * .17 + x * .11, y * .17); return; } if (m === 'e_boil' && y > 1.35) U.push(z * k, Math.atan2(x, y - 2.2) * .75 * k); else if (a > b && a > c) U.push(z * k, y * k); else if (b > c) U.push(x * k, z * k); else U.push(x * k, y * k); }), G = 1;
  p.soil = soil; p.add(w, 'c11').add(w, 'headmark', { turn: true, y: 1.72, z: -5.82 }); [1, 2, 3].forEach(i => p.add(w, 'c11w', { j: i + 1, y: .76, z: AX[i], k: G })); [0, 4, 5].forEach(i => p.add(w, 'c11s', { j: i ? i + 1 : 1, y: .43, z: AX[i], k: G }));
  for (const s of [0, 1]) { const q = (n, i, y, z) => p.add(w, n, { j: 7 + s * 8 + i, y, z, flip: !!s, k: .9 }); q('c11rod', 0, .76 + CR, AX[2]); q('c11m', 1, .76 + CR, AX[2]); q('c11h', 2, .79, -2.68); q('c11e', 3, .76, AX[2]); q('c11c', 4, .76, AX[2] + .11); q('c11l', 5, 1.06, -1.65); q('c11v', 6, 1.29, -2.96); q('c11k', 7, 1.29, -2.96); p.add(w, 'c11u', { j: 23 + s, y: .48, z: -2.76, flip: !!s, k: .9 }); }
  const few = p.I.length; p.add(w, 'c11d'); const g = p.done(); g.userData.few = few; return g;
}
function coachGeo(w) {
  const band = y => 1 - (708 + 118 * clamp((y + 1.15) / 4.4, 0, 1)) / 1024, p = new Pour((U, m, x, y, z, a, b, c) => { if (m === 'e_coat') { const q = Math.abs(z), e = q > 9 ? q + .66 : q > 8.3 ? 8.22 : q; U.push((e * Math.sign(z) + 8) / 4, 1 - (TOP - y) * PX / 1024); } else U.push((c > a && c > b ? x : z + 8) / 4, band(y + (b > .7 ? x * .4 : 0))); });
  p.add(w, 'coach'); const few = p.I.length; p.add(w, 'coachd'); const g = p.done(); g.userData.few = few; return g;
}
function kitOf(w) { // shapes and paint, once for all places
  if (w.trainKit) return w.trainKit; const iron = ironArt(), wood = coachArt(), J = REST(); return w.trainKit = { engine: engineGeo(w), coach: coachGeo(w), J, iron: trainMat(iron, J), coat: trainMat(wood, REST()), glass: new THREE.MeshStandardMaterial({ color: '#1c2a36', roughness: .05, metalness: 0, envMapIntensity: 1.6, transparent: true, opacity: .20, depthWrite: false }) };
}
// ---- smoke, steam and whirled snow of the train: all in one draw call, moved here, sorted from far to near ----------------------------
let NOISE = null; const noiseArt = () => { // soft lumps (r) and their slope (g, b)
  if (NOISE) return NOISE; const S = 128, h = new Float32Array(S * S), c = document.createElement('canvas'); c.width = c.height = S; const k = c.getContext('2d'), im = k.createImageData(S, S), H = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5; return v - Math.floor(v); };
  for (let o = 0, f = 4, a = .55; o < 4; o++, f *= 2, a *= .5) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * f, v = y / S * f, i = Math.floor(u), j = Math.floor(v); let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const g = (x_, y_) => H(x_ % f, y_ % f, o); const n = (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q; h[y * S + x] += a * (o ? Math.min(1, 1.7 * Math.sqrt((2 * n - 1) ** 2 + .004)) : n); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, a = h[y * S + x], dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[(y + 1) % S * S + x] - h[(y + S - 1) % S * S + x]; im.data[i] = clamp(a * 255, 0, 255); im.data[i + 1] = clamp(128 + dx * 900, 0, 255); im.data[i + 2] = clamp(128 + dy * 900, 0, 255); im.data[i + 3] = 255; } k.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; return NOISE = t;
};
const WHITE = new THREE.Color(1, 1, 1), SMOKE = 0, STEAM = 1, VALVE = 2, SNOWD = 3;
class Clouds {
  constructor(w, g, n) {
    this.w = w; this.n = n; const f = k => this[k] = new Float32Array(n); 'x y z vx vy vz age life size grow kind seed key amp'.split(' ').forEach(f); this.life.fill(1); this.age.fill(9); this.ord = Uint16Array.from({ length: n }, (_, i) => i); this.next = 0; this.eye = new THREE.Vector3(0, 2, -60); this.r = seeded(4711);
    const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.A.setUsage(THREE.DynamicDrawUsage); this.B.setUsage(THREE.DynamicDrawUsage); G.setAttribute('a', this.A); G.setAttribute('b', this.B); G.instanceCount = 0; this.G = G;
    const U = this.u = { n: { value: noiseArt() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, fogC: { value: new THREE.Color() } };
    const m = this.mesh = live(new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 a,b;varying vec2 u;varying vec4 q;varying float f;void main(){u=position.xy;q=b;vec4 c=modelViewMatrix*vec4(a.xyz,1.);float z=b.z*6.3+b.w,s=sin(z),k=cos(z);c.xy+=position.xy*a.w;q.w=z;f=1.-exp(-max(0.,-c.z-20.)*.0035);if(-c.z<a.w*.6+.6)q.x*=smoothstep(.2,a.w*.6+.6,-c.z);gl_Position=b.x<.004?vec4(2.,2.,2.,1.):projectionMatrix*c;}`,
      fragmentShader: `uniform sampler2D n;uniform vec3 sun,sc,sky,fogC;varying vec2 u;varying vec4 q;varying float f;void main(){float d=length(u);if(d>1.)discard;float s=sin(q.w),k=cos(q.w);vec2 r=mat2(k,s,-s,k)*u,o=vec2(q.z*7.3,q.z*3.1);vec3 a=texture2D(n,r*.17+o).rgb,b=texture2D(n,r*.55+o.yx).rgb;float h=a.r*.7+b.r*.3;float m=smoothstep(1.,.42,d+(.64-h)*1.35);if(m<.01)discard;
        vec2 g=(a.gb-.5)*1.7+(b.gb-.5)*.5;g=mat2(k,-s,s,k)*g;vec3 N=normalize(vec3(u*1.25-g*1.25,sqrt(max(0.,1.-d*d))*.8+.1));float l=smoothstep(-.45,1.,dot(N,sun))*(.45+.85*h);l=mix(.62,l,smoothstep(.1,.9,m));float t=q.y;vec3 c=mix(vec3(.030,.031,.034),vec3(.86,.88,.90),t)*(sky*(.42+.26*N.y+.3*h)+sc*l*(1.25+.45*l));c=mix(c,fogC,f*.6);gl_FragColor=vec4(c,m*q.x);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }))); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
    m.onBeforeRender = (r, s, c) => { this.eye.setFromMatrixPosition(c.matrixWorld); m.worldToLocal(this.eye); if (w.dir) U.sun.value.copy(w.dir).transformDirection(c.matrixWorldInverse); U.sc.value.copy(w.sun.color).lerp(WHITE, .7).multiplyScalar(w.sun.intensity * .36); U.sky.value.copy(w.hemi.color).lerp(WHITE, .25).multiplyScalar(w.hemi.intensity * .42); if (s.fog) U.fogC.value.copy(s.fog.color); };
  }
  puff(kind, x, y, z, vx, vy, vz, life, size, grow, amp) { const i = this.next; this.next = (i + 1) % this.n; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.age[i] = 0; this.life[i] = life; this.size[i] = size; this.grow[i] = grow; this.kind[i] = kind; this.seed[i] = this.r(); this.amp[i] = amp; }
  step(dt, back) { // back: how fast the air goes by
    const { x, y, z, vx, vy, vz, age, life, size, grow, kind, seed, key, amp, ord, n } = this, e = this.eye;
    for (let i = 0; i < n; i++) { if (age[i] >= life[i]) { key[i] = -1; continue; } age[i] += dt; const k = kind[i], f = Math.exp(-dt * (k === SMOKE ? 1.05 : k === SNOWD ? 1.6 : 2.6)), B = k === SNOWD ? back * .55 : back * .94; vx[i] *= f; vy[i] = vy[i] * f + (k === SMOKE ? .75 : k === SNOWD ? -.12 : .5) * dt; vz[i] = B + (vz[i] - B) * Math.exp(-dt * (k === SNOWD ? 3 : 5)); x[i] += (vx[i] + (k === SMOKE ? .45 : .1)) * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; key[i] = (x[i] - e.x) ** 2 + (y[i] - e.y) ** 2 + (z[i] - e.z) ** 2; }
    for (let i = 1; i < n; i++) { const o = ord[i], d = key[o]; let j = i - 1; while (j >= 0 && key[ord[j]] < d) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = o; }
    const a = this.A.array, b = this.B.array; let m = 0; for (let j = 0; j < n; j++) { const i = ord[j]; if (key[i] < 0) break; const q = age[i] / life[i], k = kind[i], t = age[i], o = m * 4; a[o] = x[i]; a[o + 1] = y[i]; a[o + 2] = z[i]; a[o + 3] = size[i] + grow[i] * (k === SMOKE ? 1.7 * (1 - Math.exp(-t * .95)) + t * .28 : t); b[o] = amp[i] * Math.min(1, .15 + t * (k === SMOKE ? 22 : 9)) * Math.max(0, 1 - q) ** (k === SMOKE ? 1.15 : 1.5); b[o + 1] = k === SMOKE ? .05 + .50 * sm(.0, 1.5, t + seed[i] * .5) + .36 * sm(1.0, 4.2, t + seed[i]) : k === SNOWD ? 1 : .96; b[o + 2] = seed[i]; b[o + 3] = t * (seed[i] - .5) * .7; m++; }
    this.G.instanceCount = m; this.A.needsUpdate = this.B.needsUpdate = true;
  }
}
// ---- the outside of the train -----------------------------------------------------------------------------------------------------
export class Train {
  constructor(w, g, { x = 0, z = 0, cars = 5 } = {}) { // z: where the middle of car 2 stands
    const R = this.root = new THREE.Group(); R.position.set(x, 0, z); g.add(R); this.w = w; this.v = 0; this.dist = 0; this.beat = 0; const K = this.kit = kitOf(w), mesh = (geo, mat, to, y, zz, sh = true) => { const o = live(new THREE.Mesh(geo, mat)); o.position.set(0, y, zz); o.castShadow = sh; o.receiveShadow = true; to.add(o); return o; };
    const E = this.engine = new THREE.Group(); R.add(E); twoWays(mesh(K.engine, K.iron, E, -YB, LOCO), K.engine.userData.few, 6.2, 34);
    { const p = new Pour(); p.plate(0, 2.51, -5.235, .72, .18, 'f', SPOT.plate); for (const s of [-1, 1]) p.plate(s * 1.392, 2.03, .30, .60, .15, s, SPOT.plate).plate(s * 1.392, 1.83, .30, .22, .066, s, SPOT.small).plate(s * 1.392, 1.93, 2.95, .19, .093, s, SPOT.tag); mesh(p.done(), K.coat, E, -YB, LOCO, false); }
    this.coaches = CARS.slice(0, cars).map(c => twoWays(mesh(K.coach, K.coat, R, 0, c), K.coach.userData.few, 9.5, 24));
    // boards and numbers of all cars; behind the windows a picture of the inside where no inside is built
    const real = !x && !z, p = new Pour(), P = [], N = [], I = [], ins = [], inner = (to, s, q, m) => to.plate(s * 1.80, 1.415, q, 1.56, 1.06, s, [m - 199, (TOP - 1.945) * PX, 398, 1.06 * PX], [.10, 0, .16, 0]); CARS.slice(0, cars).forEach((c, i) => { for (const s of [-1, 1]) { p.plate(s * 1.906, .30, c, .95, .19, s, SPOT.board, [.45, 0, .02, 0]); for (const e of [-1, 1]) p.plate(s * 1.906, 1.44, c + e * 8.065, .27, .27, s, SPOT.no(i), [.45, 0, .02, 0]);
      for (let b = 0; b < 8; b++) { const q = c - 7 + 2 * b, m = b % 2 ? 768 : 256; if (!real || i > 2) inner(p, s, q, m); else { inner(ins[i] ||= new Pour(), s, q - c, m); const f = P.length / 3, X = s * 1.86; P.push(X, .9, q + .77 * s, X, .9, q - .77 * s, X, 1.93, q - .77 * s, X, 1.93, q + .77 * s); for (let k = 0; k < 4; k++) N.push(s, 0, 0); I.push(f, f + 1, f + 2, f, f + 2, f + 3); } } } });
    ins.forEach((q, i) => { const o = mesh(q.done(), K.coat, this.coaches[i], 0, 0, false), was = this.coaches[i].onBeforeRender; o.visible = false; this.coaches[i].onBeforeRender = (r, S, c) => { was(r, S, c); o.visible = Math.abs(V.z) >= 34; }; });
    const more = mesh(p.done(), K.coat, this.coaches[0], 0, -CARS[0], false); if (P.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setIndex(I); const o = mesh(G, K.glass, more, 0, 0, false); o.receiveShadow = false; o.renderOrder = 2; }
    this.air = new Clouds(w, R, 168); this.rail = 0; this.wait = 0; this.hiss = 0; this.dust = 0; this.now = 0; this.a = 0; this.gear(0); for (let i = 0; i < 70; i++) this.blow(.08, 0);
  }
  // where every moving part stands when the wheels have turned by a. The right side runs a quarter turn behind
  gear(a) {
    const u = this.kit.J, set = (j, c, s, y0, z0, y1, z1) => { j *= 4; u[j] = c; u[j + 1] = s; u[j + 2] = y1 - c * y0 - s * z0; u[j + 3] = z1 - c * z0 + s * y0; }; const c = Math.cos(a), s = Math.sin(a), b = a * .76 / .43, cb = Math.cos(b), sb = Math.sin(b);
    set(1, cb, sb, .43, AX[0], .43, AX[0]); for (let i = 1; i < 4; i++) set(i + 1, c, s, .76, AX[i], .76, AX[i]); for (let i = 4; i < 6; i++) set(i + 1, cb, sb, .43, AX[i], .43, AX[i]);
    for (let k = 0; k < 2; k++) { const c = Math.cos(a - k * PI / 2), s = Math.sin(a - k * PI / 2), o = 7 + k * 8, py = .76 + CR * c, pz = AX[2] - CR * s, zh = pz - Math.sqrt(ROD * ROD - (py - .79) ** 2); set(o, 1, 0, .76 + CR, AX[2], py, pz); set(o + 1, (pz - zh) / ROD, (py - .79) / ROD, .76 + CR, AX[2], py, pz); set(o + 2, 1, 0, .79, -2.68, .79, zh); set(o + 3, c, s, .76, AX[2], .76, AX[2]);
      const ey = .76 + s * .11, ez = AX[2] + c * .11; let f = 0, fy = .76, fz = -1.65; for (let i = 0; i < 3; i++) { fz = ez - Math.sqrt(EL * EL - (ey - fy) ** 2); f = clamp((fz + 1.65) / .30, -.9, .9); fy = 1.06 - .30 * Math.sqrt(1 - f * f); } set(o + 4, (ez - fz) / EL, (ey - fy) / EL, .76, AX[2] + .11, ey, ez); set(o + 5, Math.sqrt(1 - f * f), f, 1.06, -1.65, 1.06, -1.65);
      const zt = -2.96 + .12 * f + .10 * (zh + 2.68), az = zh - .08; let l = 0, ly = .51, lz = 0; for (let i = 0; i < 4; i++) { lz = az - Math.sqrt(Math.max(0, .04 - (ly - .48) ** 2)); l = clamp((lz - zt) / .78, -.9, .9); ly = 1.29 - .78 * Math.sqrt(1 - l * l); }
      set(o + 6, 1, 0, 1.29, -2.96, 1.29, zt); set(o + 7, Math.sqrt(1 - l * l), l, 1.29, -2.96, 1.29, zt); set(23 + k, (az - lz) / .2, -(ly - .48) / .2, .48, -2.76, .48, az); }
  }
  // smoke in the beat of the engine: four strokes to a turn; steam at the cylinders, the safety valve, snow whirled up along the train
  blow(dt, v) {
    const A_ = this.air, r = A_.r, t = this.now += dt, still = v < .4; let n = 0; if (still) { this.wait -= dt; if (this.wait < 0) { this.wait = .16 + r() * .10; n = 1; } } else { this.beat += v * dt / .76 * (2 / PI) * (v > 7 ? .85 : 1); if (this.beat >= 1) { this.beat %= 1; n = 2; } }
    for (let i = 0; i < n; i++) A_.puff(SMOKE, (r() - .5) * .16, 2.46 + r() * .12, LOCO - 4.32 + (r() - .5) * .14 + i * v * .055, (r() - .5) * .5, still ? 2.0 + r() * .5 : 6.0 + r() * 1.4 - Math.min(3.0, v * .24), 0, still ? 4.4 : (v > 7 ? 4.6 : 5.6) + r(), still ? .16 : .34 + r() * .08, still ? .52 : 1.02 + r() * .35, still ? .42 : .95);
    if ((this.hiss -= dt) < 0) { const go = v > .1 && v < 7; this.hiss = go ? .05 : still ? .16 : .24; const s = r() < .5 ? -1 : 1; A_.puff(STEAM, s * (go ? 1.05 : 1.15), -.72, LOCO - (r() < .6 ? 4.45 : 3.5), s * (go ? 2.8 + r() * 1.6 : .7 + r() * .5), go ? .3 : .15, go ? -1.2 * r() : 0, go ? 1.7 : 1.5, .10, go ? .95 : .42, go ? .62 : .34); if (still && Math.sin(t * .7) > .1) A_.puff(VALVE, (r() < .5 ? -.14 : .14), 2.18, LOCO + .62, (r() - .5) * .3, 3.6 + r(), .1, 1.1, .05, .42, .5); }
    if (v > 4 && (this.dust -= dt) < 0) { this.dust = .05; const s = r() < .5 ? -1 : 1, z = LOCO - 5 + r() ** 1.7 * 100; A_.puff(SNOWD, s * (1.45 + r() * .5), -1.2, z, s * (.5 + r() * .8), .7 + r() * .7, 0, 1.5, .22, .75, .34); }
    A_.step(dt, v);
  }
  // what the wheels do; land: the ground moves instead of the train
  roll(dt, t, land) { this.dist += this.v * dt; this.gear(this.dist / .76); this.blow(Math.min(dt, .1), this.v); }
  sound(near, dt) { A.chuff?.(this.v, near); this.rail += this.v * dt; if (this.v > 3 && this.rail > 25) { this.rail = 0; A.play('rail', near); } }
}
