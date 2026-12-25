import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, KINDS } from './paint.js';
import { LITE } from './gpu.js';
// The high-speed rail platform, the first place of the game. Models: build_hsr.py -> hsr.json, everything in the space of the place:
// x along the platform, y = 0 its floor, the train at -z, the open side with the view at +z. Bays of the roof are 12 m long.
// Made here: the floor (one plane, its tiles, lines and reflections are drawn by its own program), the sheet of signs, wires, the view.
const PI = Math.PI, C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q0 = ['plain', { bump: .004 }]; Object.assign(KINDS, { h_white: Q0, h_steel: Q0, h_dark: Q0, /* h_panel and h_silver: smooth sheet, no brush */ h_body: ['plain', { bump: 0, scale: .4 }], h_conc: ['concrete', { scale: 1 }], h_tile: Q0 });
const Z0 = -4.92, Z1 = 10.72, ZT = -6.7, ZG = 600;                     // edges of the platform, middle of the train, the group's place
const NOSE = -39.7, CARS = [-12.7, 12.3, 37.3, 62.3], DOORS = [NOSE + 11.9, ...CARS.flatMap(x => [x + 1.7, x + 23.3])];
const BAYS = [-60, -48, -36, -24, -12, 0, 12, 24, 36, 48, 60, 72], RICH = LITE ? [-24, -12, 0] : [-48, -36, -24, -12, 0, 12, 24, 36], FINE = LITE ? [-24, -12, 0, 12, 24] : [-48, -36, -24, -12, 0, 12, 24, 36];
const WELL = [-4.2, 8.6, 3, 7], LAMPS = [-1.6, 7.4];

export function kitPlatform(w, root) {
  const glow = new THREE.MeshBasicMaterial({ name: 'h_glow', vertexColors: true }), glass = new THREE.MeshStandardMaterial({ name: 'h_glass', color: '#9fc7bd', roughness: .06, metalness: 0, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false });
  w.prepKit({ traverse: f => root.traverse(o => { if (!o.isMesh) return; if (o.material.name === 'h_glow') o.material = glow; else if (o.material.name === 'h_glass') o.material = glass; else f(o); }) }, {}); for (const o of [...root.children]) w.kit.add(o);
  w.platform = () => platform(w, glow, glass);
}

// ---- the floor ----
const lin = h => { const c = C(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }, F = v => v.toFixed(3);
function floorMat(shift) {
  const m = new THREE.MeshStandardMaterial({ name: 'platform floor', color: '#fff', roughness: .46 }); m.userData.own = true; m.customProgramCacheKey = () => 'platform floor';
  m.onBeforeCompile = s => { s.uniforms.uTrain = shift;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying vec3 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vQ;varying vec3 vEye;uniform float uTrain;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vv(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float ln_(float d,float w,float f){return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.*w/f);}
float band(float x,float a,float b,float f){return clamp((x-a)/f+.5,0.,1.)*clamp((b-x)/f+.5,0.,1.);}
float gGl,gRo;vec2 gDo;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec2 p=vQ.xz,fw=fwidth(p)+1e-4;float e=min(p.y-(${F(Z0)}),${F(Z1)}-p.y),fe=fw.y,fm=max(fw.x,fw.y),near_=1.-smoothstep(.010,.05,fm);gDo=vec2(0.);
 vec2 g=p/.6,id=floor(g),q=(fract(g)-.5)*.6;float r=hh(id),big=vv(p*.21+3.);
 vec3 c=mix(${lin('#727d87')},${lin('#7f8991')},r*.55+big*.45);c=mix(c,${lin('#6b7680')},step(.95,r)*.6);c*=.90+.16*vv(p*3.1)+.10*(hh(floor(p*170.))-.5)*near_*2.;
 float j=max(ln_(.3-abs(q.x),.0055,fw.x),ln_(.3-abs(q.y),.0055,fw.y));c=mix(c,${lin('#3a4046')},j*.85);c*=1.-.10*smoothstep(.05,.0,.3-max(abs(q.x),abs(q.y)))*near_;gRo=.44+.05*r+.10*vv(p*1.7+9.)+j*.3;gGl=(1.-j)*(.95+.07*hh(id+7.))*(.72+.4*vv(p*.9+4.));
 // the edge: white line, granite, yellow line, tactile strip
 vec3 k=mix(${lin('#6e7378')},${lin('#85898c')},vv(p*2.3))*(.88+.26*hh(floor(p*95.))*near_+.13*(1.-near_));k=mix(k,${lin('#3a4046')},ln_(mod(p.x,2.4)-1.2,.006,fw.x)*.8);
 k=mix(k,${lin('#e6e6e0')},band(e,-1.,.13,fe)*.95);float yl=band(e,1.28,1.45,fe);k=mix(k,${lin('#eeb21c')}*(.86+.2*vv(p*vec2(4.,9.))),yl*(.96-.25*smoothstep(.72,.9,vv(p*vec2(7.,11.)))));
 vec2 t=(fract(p/.06)-.5)*2.,tt=(fract(vec2(p.x,e-1.46)/.30)-.5)*.30;float ta=band(e,1.46,2.06,fe),dm=smoothstep(.72,.45,length(t))*smoothstep(.02,.008,fm);vec3 tc=mix(${lin('#8d9498')},${lin('#a4a9a9')},hh(floor(p/.3)));tc*=1.+dm*.22-.06*(1.-dm);tc=mix(tc,${lin('#50575c')},max(ln_(.15-abs(tt.x),.004,fw.x),ln_(.15-abs(tt.y),.004,fe))*.7);
 gDo=t*ta*smoothstep(.4,.62,length(t))*smoothstep(.76,.66,length(t))*smoothstep(.02,.008,fm)*step(1.46,e);
 float in_=clamp((e-1.46)/fe+.5,0.,1.);c=mix(k,c,in_);c=mix(c,tc,ta);gGl=mix(.45,gGl,in_)*(1.-ta*.65)*(1.-yl*.4);gRo=mix(.55,gRo,in_)+ta*.12;
 // orange lines where people queue
 if(p.y<3.){float o=0.;${DOORS.map(x => `{float a=p.x-(${F(x)});o=max(o,band(a,.55,4.4,fw.x)*max(max(ln_(e-2.35,.03,fe),ln_(e-2.95,.03,fe)),ln_(e-3.55,.03,fe)));o=max(o,ln_(a-.58,.03,fw.x)*band(e,2.32,2.98,fe));}`).join('')}c=mix(c,${lin('#e8672a')}*(.85+.2*vv(p*6.)),o*(.92-.3*smoothstep(.6,.85,vv(p*9.))));}
 // the soft shade of what stands above
 c*=mix(.80,1.,smoothstep(0.,.5,e));diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRo,.2,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(gDo.x*.55,0.,gDo.y*.55,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `{vec3 d=normalize(vQ-vEye);float wv=(vv(vQ.xz*1.7)-.5)*.020,cs=max(-d.y,.02);vec3 R=normalize(vec3(d.x+wv,-d.y,d.z+(vv(vQ.zx*1.7+5.)-.5)*.020));float fr=.035+.60*pow(1.-cs,3.6);vec3 L=vec3(0.);
 float a=4.74/R.y;vec2 h=vQ.xz+R.xz*a;float bl=.10+a*.030;
 ${LAMPS.map(z => `{float z_=abs(h.y-(${F(z)})),x_=abs(mod(h.x,2.4)-1.2);float x2=abs(x_-1.2);L+=vec3(1.,.98,.93)*3.2*smoothstep(.16+bl,max(.16-bl,0.),z_)*(.16/(.16+bl*.55))*mix(smoothstep(.75+bl,.75-bl,x_),.62,smoothstep(.3,1.2,bl));}`).join('')}
 L+=${lin('#5b6678')}*.35;
 if(R.z<0.){float b=(${F(Z0)}-vQ.z)/R.z,y=R.y*b,x=vQ.x+R.x*b-uTrain,bb=.03+b*.05;{float nz=clamp((x-(${F(NOSE)}))/7.,0.,1.),tp=2.4*sqrt(nz),bd=smoothstep(tp+.05,tp*.72-.05,y)*smoothstep(0.,.12,nz);vec3 c=mix(${lin('#d9d8d2')}*.62,${lin('#1b1d24')},band(y,.46,.66,bb));c=mix(c,${lin('#ea6a1e')}*.9,band(y,.12,.46,bb));float wn=smoothstep(.31+bb,.31-bb,abs(mod(x-.6,1.02)-.51))*band(y,.9,1.56,bb*1.5);c=mix(c,${lin('#ffe6bd')}*1.1,wn*.75*step(.99,nz));L=mix(L,c,bd);}}
 else{float b=(15.-vQ.z)/max(R.z,.001),y=R.y*b;L=mix(L,mix(${lin('#f0a98a')},${lin('#6f7fae')},smoothstep(1.,7.,y))*1.15,smoothstep(.9,1.4,y)*smoothstep(7.,5.2,y));}
 totalEmissiveRadiance+=L*fr*gGl;}`);
  };
  return m;
}
function floor(g, shift) {
  const P = [], I = [], R = [[-66, WELL[0], Z0, Z1], [WELL[1], 78, Z0, Z1], [WELL[0], WELL[1], Z0, WELL[2]], [WELL[0], WELL[1], WELL[3], Z1]]; for (const [a, b, c, d] of R) { const o = P.length / 3; P.push(a, 0, c, a, 0, d, b, 0, d, b, 0, c); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setIndex(I); const m = new THREE.Mesh(q, floorMat(shift)); m.name = 'platform floor'; m.receiveShadow = true; m.userData.live = true; g.add(m); return m;
}

// ---- one sheet with everything that is written ----
const SW = 1024, SH = 1024, RED = '#ff4a26', CELL = { board: [0, 0, 1024, 432], n7: [0, 440, 208, 96], n8: [216, 440, 208, 96], n6: [432, 440, 208, 96], exit: [0, 544, 512, 96], lift: [520, 544, 256, 96], p1B: [0, 648, 1000, 128], p1A: [0, 784, 1000, 128], desk: [648, 440, 368, 96], plate: [784, 544, 96, 96], gap: [0, 920, 700, 90] };
function sheet(w) {
  const dots = (k, text, x, y, wd, hd, col = RED) => { // red LED digits: a small picture of the text, one round lamp per pixel
    const p = 5.5, W = Math.floor(wd / p), H = Math.floor(hd / p), c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d', { willReadFrequently: true }); q.font = `800 ${H + 1}px "Noto Sans",system-ui,sans-serif`; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.textAlign = 'center'; q.fillText(text, W / 2, H / 2 + 1, W); const D = q.getImageData(0, 0, W, H).data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const on = D[(j * W + i) * 4 + 3] > 110; k.fillStyle = on ? col : 'rgba(120,40,30,.20)'; k.beginPath(); k.arc(x + (i + .5) * p, y + (j + .5) * p, on ? 2.6 : 1.5, 0, 7); k.fill(); } };
  const t = w.tex(SW, SH, k => {
    const font = (s, b = 700) => k.font = `${b} ${s}px "Noto Sans",system-ui,sans-serif`, box = (c, bg) => { const [x, y, a, b] = CELL[c]; k.fillStyle = bg; k.fillRect(x, y, a, b); return [x, y, a, b]; }; k.textBaseline = 'middle';
    { box('board', '#0c0c0e'); const rows = [[14, 'Arrival train'], [292, 'Next train']], cols = [[24, 330, 'TRAIN'], [372, 290, 'DESTINATION'], [680, 176, 'DEPARTURE'], [874, 126, 'DELAY']]; for (const [y, l] of rows) { cols.forEach(([x, a, n], i) => { font(20, 600); k.textAlign = 'left'; k.fillStyle = '#d9dadc'; k.fillText(i ? n : l, x + 2, y + 13); k.fillStyle = '#050506'; k.fillRect(x, y + 28, a, 82); }); }
      dots(k, 'CAR 1 - 12', 30, 46, 318, 70); dots(k, 'AIRPORT', 378, 46, 278, 70); dots(k, '06:05', 686, 46, 164, 70); dots(k, '--', 880, 46, 114, 70); dots(k, '- - -', 30, 324, 318, 70); dots(k, '- - -', 378, 324, 278, 70); dots(k, '--:--', 686, 324, 164, 70); dots(k, '--', 880, 324, 114, 70);
      k.fillStyle = '#f2f2f0'; font(74, 700); k.fillText('1B', 26, 212); font(50, 500); k.fillText('Platform', 138, 214); k.fillStyle = '#050506'; k.fillRect(372, 150, 628, 118); dots(k, 'PLEASE MIND THE GAP', 380, 172, 612, 74, '#ffb12e'); k.strokeStyle = '#34363b'; k.lineWidth = 3; for (const y of [138, 280]) { k.beginPath(); k.moveTo(16, y); k.lineTo(1008, y); k.stroke(); } }
    for (const [c, n] of [['n6', '6'], ['n7', '7'], ['n8', '8']]) { const [x, y, a, b] = box(c, '#1d232b'); k.fillStyle = '#f4f5f3'; font(82); k.textAlign = 'center'; k.fillText(n, x + 58, y + b / 2 + 4); k.fillStyle = '#b87e06'; k.fillRect(x + 112, y + 10, 86, b - 20); k.fillStyle = '#000'; font(40, 800); k.fillText('Car', x + 155, y + b / 2 + 2); }
    { const [x, y, a, b] = box('exit', '#b07c00'); k.fillStyle = '#000'; font(74, 800); k.textAlign = 'center'; k.fillText('Exit', x + a * .62, y + b / 2 + 3); k.lineWidth = 9; k.strokeStyle = '#17191c'; k.beginPath(); k.moveTo(x + 60, y + 20); k.lineTo(x + 60, y + 74); k.moveTo(x + 38, y + 54); k.lineTo(x + 60, y + 76); k.lineTo(x + 82, y + 54); k.stroke(); k.beginPath(); k.moveTo(x + 118, y + 24); for (let i = 0; i < 4; i++) { k.lineTo(x + 134 + i * 22, y + 24 + i * 14); k.lineTo(x + 134 + i * 22, y + 38 + i * 14); } k.stroke(); }
    { const [x, y, a, b] = box('lift', '#1b2430'); k.strokeStyle = k.fillStyle = '#f2f3f1'; k.lineWidth = 5; k.strokeRect(x + 16, y + 16, 48, 64); for (const s of [-1, 1]) { k.beginPath(); k.moveTo(x + 40, y + 48 + s * 26); k.lineTo(x + 26, y + 48 + s * 8); k.lineTo(x + 54, y + 48 + s * 8); k.fill(); } font(42, 700); k.textAlign = 'left'; k.fillText('Lift', x + 88, y + 50); }
    for (const [c, n] of [['p1B', '1B'], ['p1A', '1A']]) { const [x, y, a, b] = box(c, '#2a323f'); k.save(); k.translate(x + a, y); k.rotate(PI / 2); /* upright on the pillar: 128 wide, 1000 high */ k.fillStyle = '#f3f4f2'; font(74, 700); k.textAlign = 'center'; k.fillText(n, 64, 70); font(20, 600); k.fillText('Platform', 64, 128); k.fillStyle = '#e8672a'; k.fillRect(14, 156, 100, 7); k.strokeStyle = '#f3f4f2'; k.lineWidth = 3; k.beginPath(); k.moveTo(34, 214); k.lineTo(34, 606); k.stroke(); for (let i = 0; i < 8; i++) { k.fillStyle = i === 3 ? '#e8672a' : '#f3f4f2'; k.beginPath(); k.arc(34, 220 + i * 54, i === 3 ? 10 : 7, 0, 7); k.fill(); k.fillStyle = 'rgba(243,244,242,.55)'; k.fillRect(54, 216 + i * 54, 34 + (i * 13) % 26, 7); } k.restore(); }
    { const [x, y, a, b] = box('desk', '#2a2f36'); k.fillStyle = '#eef0ee'; font(48, 700); k.textAlign = 'center'; k.fillText('Tickets', x + a / 2, y + b / 2 + 3); k.fillStyle = '#e8672a'; k.fillRect(x + 20, y + b - 9, a - 40, 5); }
    { const [x, y, a, b] = box('plate', '#17181c'); k.fillStyle = '#d23a22'; k.fillRect(x + 6, y + 6, a - 12, 26); k.fillStyle = '#fff'; font(18, 700); k.textAlign = 'center'; k.fillText('Car', x + 48, y + 20); font(56, 800); k.fillText('7', x + 48, y + 64); }
    { const [x, y, a, b] = box('gap', '#e9b81e'); k.fillStyle = '#17191c'; font(46, 800); k.textAlign = 'center'; k.fillText('Mind the gap', x + a / 2, y + b / 2 + 2); }
  }); t.colorSpace = THREE.SRGBColorSpace; const m = w.std({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .7, roughness: .4 }); w.nightMats.push({ m, base: .95, min: .7 }); m.name = 'platform signs'; return m;
}
function sign(c, wd, hd, x, y, z, r = 0, turn = 0) { // turn: the cell stands on its side
  const [a, b, u, v] = CELL[c], q = new THREE.PlaneGeometry(wd, hd), t = q.attributes.uv; for (let i = 0; i < 4; i++) { let s = t.getX(i), k = t.getY(i); if (turn) [s, k] = [k, 1 - s]; t.setXY(i, (a + 1 + s * (u - 2)) / SW, 1 - (b + 1 + (1 - k) * (v - 2)) / SH); } q.rotateY(r).translate(x, y, z); return q;
}

// walls with rows of windows, some of them lit, without a picture and without more corners
function townMat() {
  const m = new THREE.MeshStandardMaterial({ name: 'town', vertexColors: true, roughness: .92 }); m.userData.own = true; m.customProgramCacheKey = () => 'town';
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH;varying vec3 vTp;varying vec3 vTn;varying float vTh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp=position;vTn=normal;vTh=aH;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTp;varying vec3 vTn;varying float vTh;vec3 tE;float th(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
tE=vec3(0.);if(vTh>.5&&abs(vTn.y)<.5){float h=floor(vTh+.5),k=fract(h*.371),u=abs(vTn.x)>.5?vTp.z:vTp.x;vec2 g=vec2(u/mix(2.6,4.4,k),(vTp.y+11.)/3.2),f=fract(g),w=fwidth(g);vec2 i=floor(g);
 float strip_=step(.72,fract(h*.617)),a=mix(.17,.03,strip_);float in_=clamp((f.x-a)/w.x+.5,0.,1.)*clamp((1.-a-f.x)/w.x+.5,0.,1.)*clamp((f.y-.28)/w.y+.5,0.,1.)*clamp((.80-f.y)/w.y+.5,0.,1.);
 float full=(1.-2.*a)*.52,far_=smoothstep(.35,.9,max(w.x,w.y));in_=mix(in_,full,far_);float r=th(vec3(i,h)),on=step(.80,r)*step(.5,i.y);
 diffuseColor.rgb*=mix(1.06,.55,in_);diffuseColor.rgb*=1.-.13*(1.-far_)*clamp(1.-f.y/.10,0.,1.);tE=mix(vec3(1.,.66,.32),vec3(.78,.86,1.),step(.95,r))*in_*mix(on*(.5+2.2*(r-.8)),.10,far_)*.95;}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=tE;'); };
  return m;
}
// ---- the view at dawn: a town far below, two sheets of haze, lights that are still on ----
function* view(w, g) {
  const mark = (q, v) => q.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(v), 1)); // the number of a house; 0: no windows
  let s = 11; const r = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; }, G = [], pts = [], pc = [], c = new THREE.Color();
  let house = 0; const box = (x, y0, y1, z, wd, dp, k, top = 1.12) => { const q = new THREE.BoxGeometry(wd, y1 - y0, dp).translate(x, (y0 + y1) / 2, z).toNonIndexed(), n = q.attributes.normal, p = q.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.set(k); const f = .78 + .30 * Math.abs(n.getX(i)) * (n.getX(i) > 0 ? 1.2 : .6) + .2 * n.getY(i), h = .82 + (top - .82) * (p.getY(i) - y0) / (y1 - y0); a.set([c.r * f * h, c.g * f * h, c.b * f * h], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); mark(q, house); G.push(q); };
  const lamp = (x, y, z, k, sz) => { c.set(k); pts.push(x, y, z); pc.push(c.r, c.g, c.b, sz); }, Y = -11, WALL = ['#8f8a98', '#a3949a', '#7f8296', '#b09c9a', '#747a90', '#998fa4'];
  const roofs = (x, y, q, a, b, tall) => { const k = (r() * 5) | 0, c0 = '#7b7d90', c1 = '#64687c'; if (tall && k < 3) { const h2 = r(4, 9); box(x, y, y + h2, q, a * .74, b * .74, WALL[k]); y += h2; a *= .74; b *= .74; } house = 0; box(x, y, y + .9, q, a + .7, b + .7, c0); // a cornice round the top, then what stands on it
    if (tall && k === 0) { const p = new THREE.CylinderGeometry(.1, a * .52, 5, 4, 1).rotateY(PI / 4).scale(1, 1, b / a).translate(x, y + 3.3, q).toNonIndexed(); p.deleteAttribute('uv'); const n = p.attributes.position.count, v = new Float32Array(n * 3); c.set('#8a6f72'); for (let i = 0; i < n; i++) v.set([c.r, c.g, c.b], i * 3); p.setAttribute('color', new THREE.BufferAttribute(v, 3)); mark(p, 0); G.push(p); } // a hipped roof
    else { box(x + a * r(-.25, .25), y + .9, y + r(3, 5), q, a * .30, b * .4, c1); box(x - a * .28, y + .9, y + 2.6, q - b * .2, 2.2, 2.2, '#a9adb8'); if (tall) box(x + a * .2, y + 1, y + r(8, 13), q, .35, .35, c1); } };
  for (let i = 0; i < 96; i++) { if (i % 16 === 15) yield; const far = i % 3, z = far === 0 ? r(120, 170) : far === 1 ? r(190, 270) : r(300, 420), x = r(-1, 1) * (z * 1.5 + 90) + 20, tall = r() > .72, h = tall ? r(20, 36) + far * 6 : r(6, 14) + far * 3, wd = tall ? r(9, 15) : r(14, 30), dp = r(12, 18); house = i + 1; box(x, Y, Y + h, z, wd, dp, WALL[(r() * 6) | 0]); roofs(x, Y + h, z, wd, dp, tall);
    const n = tall ? 5 : 2; for (let k = 0; k < n; k++) lamp(x + (Math.floor(r(0, 6)) / 5 - .5) * wd * .82, Y + 3 + Math.floor(r(0, (h - 4) / 3)) * 3, z - dp / 2 - .4, r() > .3 ? '#ffd08a' : '#dfe9ff', r(.8, 1.5)); if (tall) lamp(x, Y + h + 1, z - 3, '#ff4030', 1.6); }
  for (let i = 0; i < 40; i++) { if (i % 16 === 0) yield; const e = i % 2 ? 1 : -1, x = 20 + e * r(190, 430), q = r(-230, 110), tall = r() > .7, h = tall ? r(20, 34) : r(6, 16), wd = r(14, 30); { const dq = r(14, 26); house = i + 201; box(x, Y, Y + h, q, wd, dq, WALL[(r() * 6) | 0]); roofs(x, Y + h, q, wd, dq, tall); } for (let k = 0; k < 2; k++) lamp(x - e * (wd / 2 + .4), Y + 3 + r(0, h - 5), q + r(-6, 6), r() > .3 ? '#ffd08a' : '#dfe9ff', r(.9, 1.6)); } // and at both ends of the line
  yield; house = 0; box(20, Y - 1, Y, 100, 1500, 1100, '#6d7672'); /* the plain */ box(20, -2.6, -1.72, -7, 900, 45, '#6f7276'); for (const q of [15.4, -44]) box(20, -1.72, -.4, q, 900, .4, '#5d6165'); for (const q of [-7.4, -6, 11.8, 13.2, -12.6, -11.2, -17.4, -16]) box(20, -1.5, -1.3, q, 900, .09, '#a9aeb2'); // the line goes on upon its viaduct
  for (let i = 0; i < 32; i++) { const z = r(34, 112), x = r(-1, 1) * (z * 1.6 + 60) + 15, q = new THREE.IcosahedronGeometry(r(3.2, 6), 1).scale(1.35, .8, 1), p = q.attributes.position, n = q.attributes.normal, a = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const h = Math.sin(p.getX(k) * 2.1 + i) * Math.cos(p.getZ(k) * 2.7) * .35; p.setXYZ(k, p.getX(k) + h, p.getY(k) + h * .8, p.getZ(k) + h); c.set(i % 3 ? '#41574c' : '#506651').multiplyScalar(.6 + .55 * Math.max(0, n.getY(k) * .5 + .5)); a.set([c.r, c.g, c.b], k * 3); } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); q.computeVertexNormals(); q.translate(x, Y + 2, z); mark(q, 0); G.push(q); }
  box(20, -5.2, -3.6, 128, 900, 9, '#8d94a0', 1.2); for (let x = -330; x < 380; x += 34) box(x, Y, -5.2, 128, 3, 4, '#7c8290'); for (let x = -330; x < 380; x += 17) { box(x, -3.6, 2.6, 124, .28, .28, '#6d7280'); lamp(x, 2.7, 123.6, '#ffc67a', 2.1); } // a road on stilts
  for (let i = 0; i < 70; i++) lamp(r(-150, 190), Y + 5, r(44, 112), i % 4 ? '#ffc67a' : '#e6efff', r(1.2, 2));
  yield; const m = new THREE.Mesh(mergeGeometries(G), townMat()); m.name = 'town'; m.userData.live = true; m.layers.set(1); g.add(m);
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); q.setAttribute('aK', new THREE.Float32BufferAttribute(pc, 4)); const u = { h: { value: 800 } };
  const o = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: 'attribute vec4 aK;uniform float h;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.5,aK.w*h/800.*(1.2+190./max(-p.z,30.)));c=aK.rgb*1.1;}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*max(0.,1.-r)*max(0.,1.-r)*1.8,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); o.name = 'town lights'; o.userData.live = true; o.layers.set(1); o.renderOrder = 2; o.onBeforeRender = n => { u.h.value = n.domElement.height; }; g.add(o);
}

export function camOk(x, y, z) {
  if (z < -4.6 || z > 10.6 || y > 4.42 || y < .1 || x < -40 || x > 60) return false; if (x > -13.5 && x < -8.5 && z > 4.5 && z < 7.6) return false; if (x > 11.6 && x < 15.2 && z > 3 && z < 7) return false;
  if (x > -5.5 && x < 8.9 && z > 2.7 && z < 7.3 && y < 1.3) return false; if (Math.abs(x + 6.6) < .35 && (Math.abs(z - 2.6) < .5 || Math.abs(z - 7.4) < .5) && y < 3.3) return false; if (Math.abs(x + 12) < .5 && z > 1 && z < 4.2 && y > 2.7) return false; return true;
}

function* platform(w, glow, glass) {
  const g = new THREE.Group(); g.position.z = ZG; w.scene.add(g); const lit = [], pane = [], signs = [], shift = { value: 0 }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), at = (x, y, z, r) => M.compose(V(x, y, z), Q.setFromAxisAngle(UP, r), V(1, 1, 1)); yield;
  const z = w.zone('hsr', { group: g, off: [0, ZG], spawn: [-22, 0, 1.5, PI / 2], rects: [[-35, 27, -4.15, 9.9]], label: 'High-speed rail', indoor: 1, camOk, spots: { staff: [-11, 0, 1.9], door: [10.6, 0, -3.7] }, tone: L => { for (const l of L.lights) l.color.set('#ecf0fb'); }, lights: [[-24, 4.3, -.6, 34], [-14, 4.3, .4, 34], [-4, 4.3, -.6, 34], [6, 4.3, -.6, 34], [16, 4.3, .2, 34], [-11, 4.3, 7.6, 30]] }); yield;
  // what glows and what is clear goes into one mesh each, the rest is merged by world.bake()
  const only = (q, keep) => { const o = new THREE.BufferGeometry(); for (const k of keep) o.setAttribute(k, q.attributes[k]); o.setIndex(q.index); return o.clone(); }; yield;
  const put = (n, x = 0, y = 0, zz = 0, r = 0, cast = false, to = g, L = lit, P = pane) => { at(x, y, zz, r); w.get(n).traverse(k => { if (!k.isMesh) return; if (k.material === glow) L.push(only(k.geometry, ['position', 'color']).applyMatrix4(M)); else if (k.material === glass) P.push(only(k.geometry, ['position', 'normal']).applyMatrix4(M)); else { const o = new THREE.Mesh(k.geometry, k.material); o.name = n; o.position.set(x, y, zz); o.rotation.y = r; o.castShadow = cast; o.receiveShadow = true; to.add(o); } }); }; yield;
  const mesh = (L, m, to = g) => { if (!L.length) return null; const o = new THREE.Mesh(mergeGeometries(L), m); o.userData.live = true; o.layers.set(1); to.add(o); return o; }; yield;
  floor(g, shift); yield;
  // ---- hall ----
  for (const n of ['cross', 'tree', 'outer', 'centre']) w.scatter('h_' + n, g, FINE.map(x => [x, 0, 0]), true, false); yield; // the round steel: near bays in full, the others with fewer sides
  for (const x of BAYS) { const f = RICH.includes(x) ? '' : '_f'; for (const n of ['cross', 'tree', 'outer', 'centre']) if (!FINE.includes(x)) put('h_' + n + '_f', x); for (const n of ['skin', 'silver', 'frame', 'wall', 'parapet', 'lip']) put('h_' + n + f, x); for (const q of LAMPS) put('h_trough' + f, x, 0, q); put('h_lip' + f, x, 0, 5.8, PI); put('h_track_f', x, 0, ZT); put('h_track' + (!LITE && Math.abs(x + 12) < 14 ? '' : '_f'), x, 0, 12.5); } yield;
  for (const x of BAYS) if (x > -40 && x < 60) for (const n of ['cross', 'tree', 'skin', 'silver', 'centre', 'trough']) put('h_' + n + '_f', x, 0, -28.62 + (n === 'trough' ? 1.6 : 0), PI); yield; // the other half of the hall
  for (const x of [-30, -6, 18, 42, 66]) put('h_mast', x); yield;
  { const L = [], wire = (z, y, r) => { const q = new THREE.CylinderGeometry(r, r, 200, 4).rotateZ(PI / 2).translate(20, y, z); q.deleteAttribute('uv'); L.push(q); }; for (const q of [ZT, 12.5]) { wire(q, 4.40, .012); wire(q, 5.46, .014); for (let x = -64; x < 100; x += 6) { const d = new THREE.CylinderGeometry(.007, .007, 1.06, 3).translate(x, 4.93, q); d.deleteAttribute('uv'); L.push(d); } } const o = new THREE.Mesh(mergeGeometries(L), w.std({ color: '#30343a', roughness: .5 })); o.name = 'wires'; g.add(o); } yield;
  // ---- on the platform ----
  const col = (x, q, a, b, t) => w.col(z, x, q, a, b, t); yield;
  put('h_shaft', -11, 0, 6.1, PI); col(-11, 6.1, 4.5, 2.6); put('h_podium', -11, 0, 3.0, PI, true); col(-11, 3.0, 1.0, .55, 1.2); yield;
  put('h_well'); put('h_wellg'); col(2.2, 5, 13.0, 4.2); col(-4.9, 4, 1.4, 1.7); put('h_lift', 13.4, 0, 5); put('h_liftg', 13.4, 0, 5); col(13.4, 5, 3, 3.4); yield;
  for (const [x, q] of [[-6.6, 2.6], [-6.6, 7.4], [20.6, 2.4]]) { put('h_post', x, 0, q, PI / 2, true); col(x, q, .3, .56); const c = q > 5 ? 'p1A' : 'p1B'; for (const s of [-1, 1]) signs.push(sign(c, .38, 2.96, x + s * .114, 1.62, q, s * PI / 2, 1)); } yield;
  for (const [x, q, r] of [[-19.4, 5.0, PI], [-19.4, 6.0, 0], [18.2, 5.0, PI], [18.2, 6.0, 0], [-25.6, 6.6, PI]]) col(x, q, 2.5, .8, .5); w.scatter('h_seat', g, [[-19.4, 0, 5.0, PI], [-19.4, 0, 6.0, 0], [18.2, 0, 5.0, PI], [18.2, 0, 6.0, 0], [-25.6, 0, 6.6, PI]]); yield;
  for (const [x, q] of [[-15.2, 5.4], [-15.2, 5.95], [16.0, 5.5]]) { put('h_bin', x, 0, q, PI, true); col(x, q, .5, .5, 1); } yield;
  put('h_cab', 24, 0, 3, 0, true); col(24, 3, 1.6, 1.6, 1); for (const x of [-27, -8.4, 3, 15.6]) put('h_eye', x, 0, -1.6, PI / 2); yield;
  for (const [x, c] of [[-11, 'n7'], [10.6, 'n7'], [14, 'n8'], [35.6, 'n8']]) { put('h_plaque', x, 0, -1.6, PI / 2); for (const s of [-1, 1]) signs.push(sign(c, .92, .40, x + s * .053, 4.22, -1.6, s * PI / 2)); } yield;
  put('h_board', -12, 3.56, 2.62, PI / 2); put('h_board', 12, 3.56, 1.6, PI / 2); for (const [x, q] of [[-12, 2.62], [12, 1.6]]) for (const s of [-1, 1]) signs.push(sign('board', 2.56, 1.08, x + s * .163, 3.56, q, s * PI / 2)); yield;
  signs.push(sign('exit', 1.5, .28, -4.94, 3.6, 4, -PI / 2), sign('lift', .8, .3, 11.90, 2.95, 5, -PI / 2), sign('desk', .62, .16, -11, .80, 2.765, PI)); yield;
  for (const [x, q, r, k] of [[2.4, -1.0, .3, 1], [-20.8, 4.0, .2, 0], [16.9, 4.1, -.3, 2], [20.2, .8, .9, 0], [-27.0, 5.5, .5, 1]]) { put('h_case' + k, x, 0, q, r, true); col(x, q, .45, .4, .8); } yield;
  { const [a, b, c] = [-4.95, 4, 3.6]; w.box(g, a + .05, c, b, .06, .36, 1.6, paint(w.std({ color: '#3a4149', roughness: .5 }), 'metal'), false); for (const s of [-.6, .6]) w.box(g, a + .05, 4.4, b + s, .03, 1.3, .03, paint(w.std({ color: '#8b9398', roughness: .4 }), 'metal'), false); } yield;
  const steps = new THREE.Group(); { const P = new THREE.Group(); put('h_step', 0, 0, 0, 0, false, P); for (const o of [...P.children]) { o.userData.live = true; steps.add(o); } } g.add(steps); { let t = 0; const o = steps.children[0]; o.onBeforeRender = () => { const k = (performance.now() / 1000 * .5) % .35; steps.position.set(-4.35 + k, .012 - (k + .85) * 0 - k * .5774, 0); }; } yield;
  // ---- the train ----
  const tr = w.train = new THREE.Group(); tr.userData.rig = true; g.add(tr); const tl = [], tp = [], ts = [], th = [...CARS.slice(0, 2)]; yield;
  const front = new THREE.Group(); front.userData.rig = true; /* one mesh of its own: out of view most of the time */ tr.add(front); put('t_nose', NOSE, 0, ZT, 0, false, front, tl, tp); put('t_rear', NOSE, 0, ZT, 0, false, tr, tl, tp); put('t_noseg', NOSE, 0, ZT, 0, false, tr, tl, tp); put('t_inn', NOSE, 0, ZT, 0, false, tr, tl, tp); yield;
  CARS.forEach((x, i) => { if (i > 1) { put('t_far', x, 0, ZT, 0, false, tr, tl, tp); return; } put(i ? 't_carp' : 't_car', x, 0, ZT, 0, false, tr, tl, tp); put('t_carg', x, 0, ZT, 0, false, tr, tl, tp); put('t_in', x, 0, ZT, 0, false, tr, tl, tp); }); yield;
  { const B = new THREE.Group(); put('t_leafn', NOSE, 0, ZT, 0, false, B); for (const x of th) put('t_leaf', x, 0, ZT, 0, false, B); const G = B.children.map(o => { const q = o.geometry.clone(); q.translate(o.position.x, 0, ZT); return q; }), leaf = new THREE.Mesh(mergeGeometries(G), B.children[0].material); leaf.name = 'leaves'; leaf.userData.live = true; leaf.receiveShadow = true; tr.add(leaf); leaf.position.x = .97; tr.userData.shut = k => { leaf.position.x = .97 * (1 - k * k * (3 - 2 * k)); shift.value = tr.position.x; }; } yield;
  for (const x of DOORS.slice(0, 5)) if (Math.abs(x - 10.6) < .1 || Math.abs(x + 11) < .1) ts.push(sign('plate', .26, .26, x - .78, 1.42, ZT + 1.665).rotateX(0)); yield;
  // ---- one mesh each for light, glass and writing ----
  mesh(lit, glow).name = 'lamps'; mesh(tl, glow, tr).name = 'train inside'; const wr = sheet(w); mesh(signs, wr).name = 'signs'; mesh(ts, wr, tr); for (const o of [mesh(pane, glass), mesh(tp, glass, tr)]) { o.name = 'panes'; o.renderOrder = 3; } yield;
  yield* view(w, g); yield;
  // ---- people ----
  const P = (x, q, r, look, y = 0) => { const p = w.person(g, x, q, r, look, y); return p; }, sit = (x, q, r, look) => { const p = P(x, q, r, { ...look, act: 'sit', props: [], hands: ['relax', 'relax'] }, -.28); p.still = p.chair = true; return p; }; yield;
  z.npc = { staff: P(-11, 3.85, PI, { job: 'air', shirt: '#232833', pants: '#1b1f28', accent: '#e8672a', trim: '#e6e8ea', seed: 9 }) }; col(-11, 3.85, .6, .5); yield;
  const NO = { props: [], hands: ['relax', 'relax'] }; yield; // coats, scarves and hoods: it is a winter morning
  sit(-20.25, 4.98, PI, { job: 'coatlady', seed: 12 }); sit(-18.55, 4.98, PI, { job: 'hoodie', act: 'sit', seed: 13, ...NO }); sit(17.35, 4.98, PI, { job: 'coatman', act: 'sit', seed: 14, ...NO }); sit(-26.4, 6.58, PI, { job: 'hoodie', seed: 15 }); yield;
  for (const [x, q, r, look] of [[1.8, -1.2, PI - .2, { job: 'coatman', seed: 10 }], [5.4, -.2, PI + .3, { job: 'coatlady', seed: 21 }], [19.6, .5, 2.6, { job: 'hoodie', seed: 11 }], [-1.4, 8.6, 0, { job: 'coatlady', seed: 23, act: 'idle', ...NO }], [10.2, 1.9, .4, { job: 'coatman', seed: 24, act: 'idle', ...NO }]]) { P(x, q, r, look); col(x, q, .5, .5); } yield;
  for (const [x, q, s, job, k, x0, x1] of [[-2, -1.9, 1.1, 'coatlady', 31, -14, 26], [22, .7, -1.05, 'coatman', 32, -13, 26], [6, 8.7, 1.1, 'hoodie', 33, -33, 26]]) { const p = P(x, q, 0, { job, seed: k, ...NO, act: 'idle' }); p.route = [x0, x1, s]; } yield;
  w.stamps(z, [[24, 1, 3], [-25, 0, 4.6]]);
}
