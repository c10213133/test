import * as THREE from 'three';
import { RIM, AIRDEF, SURF, SURF_V, SURF_F, SKINDS, AIR, LAMP, surfOf } from './look.js';
// Hand-painted surface look: every material gets brush strokes, cracks or grain in object space,
// warm highlights and cool shadows, plus matching relief so the strokes also catch real light.
export const paintU = { hi: { value: 1 }, night: { value: 0 }, at: { value: null }, air: { value: AIR }, lamp: { value: LAMP } };
const HEAD = `
uniform float uPHi; varying vec3 vPp; varying vec3 vPn;
float p3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
uniform sampler2DArray uAt;
float pn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 r=textureLod(uAt,vec3((i.xy+f.xy+vec2(37.,239.)*i.z+.5)/512.,15.),0.).rg;return mix(r.x,r.y,f.z);} // one read of the shared noise picture; its second channel is the next slice
float pf(vec3 p){float s=pn(p)*.58+pn(p*2.3+5.)*.28;return s+(uPHi>.5?pn(p*5.1+9.)*.14:.07);}
vec3 pbump(vec3 pos,vec3 n,float h,float k){vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k;vec3 v=abs(d)*n-g;float l=dot(v,v);return l>1e-20?v*inversesqrt(l):n;}
float gH; vec3 gT;`;
// each kind writes gH (height 0..1, also drives light and shade) and gT (tint)
const KIND = {
  // short velvet pile: fine fibres, soft clumps and a light edge where the pile turns away from the eye
  plush: `float f1=pn(q*vec3(74.,40.,74.)),f2=pn(q*vec3(33.,66.,33.)+7.);gH=f1*.26+f2*.20+pf(q*9.)*.24+.2;gT=mix(vec3(.90,.90,1.02),vec3(1.08,1.03,.94),pn(q*5.+3.));
    float rm_=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.4);diffuseColor.rgb+=diffuseColor.rgb*rm_*.6+rm_*.012;`,
  // pebbled leather, and tight woven webbing
  leather: `float c=pn(q*95.),d=pn(q*41.+3.);gH=.40+c*.10+d*.12+pn(q*6.)*.08;gT=mix(vec3(.92,.94,1.06),vec3(1.1,1.04,.94),pn(q*3.));`,
  weave: `float u=q.x+q.z,v=q.y*1.0+(q.x-q.z)*.5;float a=sin(u*150.)*sin(v*150.);gH=.46+a*.10+pn(q*30.)*.08;gT=mix(vec3(.9,.92,1.04),vec3(1.1,1.04,.92),pn(q*4.));`,
  // sewn thread: dashes along a seam (stitchring: dashes round the model's own up axis, for hat brims)
  stitch: `if(fract((q.x+q.y*1.3+q.z*.7)*52.)>.62)discard;gH=.6;gT=vec3(1.);`,
  stitchring: `if(fract(atan(q.z,q.x)*length(q.xz)*46.)>.6)discard;gH=.6;gT=vec3(1.);`,
  // combed hair: locks and fine strands fanning out from the crown of a head (model space of p_head)
  hair: `vec3 d=vPp-vec3(.03,.30,-.03);float a=atan(d.x,d.z);float st=pn(vec3(cos(a)*11.,sin(a)*11.,d.y*5.+length(d.xz)*4.)),fi=pn(vec3(cos(a)*34.,sin(a)*34.,d.y*9.+3.));gH=st*.36+fi*.22+.22;gT=mix(vec3(.9,.92,1.08),vec3(1.16,1.05,.9),pn(q*6.));`,
};
const FAR = 'float far=smoothstep(.12,.9,length(fwidth(q))*2.);gH=mix(gH,.5,far);vec3 sh_=diffuseColor.rgb*vec3(.60,.64,.80),hi_=min(diffuseColor.rgb*vec3(1.30,1.22,1.06)+.012,vec3(1.));diffuseColor.rgb=mix(sh_,hi_,smoothstep(.16,.84,gH))*mix(vec3(1.),gT,.8);';
/* the pictures have 256 steps of height: seen from close by they would show as terraces, so the relief fades there */
const known = u => { u.uPHi = paintU.hi; u.uAt = paintU.at; u.uAir = paintU.air; u.uLamp = paintU.lamp; };
// Every surface kind is the same program: which picture, how large and how strong are numbers of the material
function surface(m, kind, s, k) {
  const q = surfOf(kind, s), uPs = { value: new THREE.Vector4(q.layer, q.scale, k, q.i) }, uPa = { value: new THREE.Vector4(...q.pa) }, uPc = { value: new THREE.Vector3(...q.ac) };
  m.onBeforeCompile = sh => {
    known(sh.uniforms); sh.uniforms.uPs = uPs; sh.uniforms.uPa = uPa; sh.uniforms.uPc = uPc;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPp;attribute vec4 aPn;varying vec3 vPp;varying vec3 vPn;uniform vec4 uPs;flat varying float vAx;' + SURF_V).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=position;vPp=mix(aPp.xyz,position,aPp.w);vPn=mix(aPn.xyz,normal,aPp.w);vec3 sq_;float ax_;surfV(vPp,vPn,aPp.w,aPp.w>.5?.5:aPn.w*.5+.5,uPs.x,uPs.y,sq_,ax_);vSq=sq_;vAx=ax_;').replace('varying vec4 vEd;', 'varying vec4 vEd;varying vec3 vSq;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD + 'varying vec3 vSq;uniform vec4 uPs,uPa;uniform vec3 uPc;flat varying float vAx;' + SURF_F)
      .replace('#include <color_fragment>', '#include <color_fragment>\ngH=surf(diffuseColor.rgb,vSq,uPs.x,vAx,uPa,uPc);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gS;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uPHi>.5)normal=pbump(-vViewPosition,normal,gH,uPs.z*smoothstep(1.4,4.5,length(vViewPosition)));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+(.5-gH)*.35,.05,1.),.16,gW);');
  };
  m.customProgramCacheKey = () => 'surface'; FN.set(m, m.onBeforeCompile); return m;
}
// some names in the models' lists are older than the pictures made for them
const REAL = { deck: ['planks'], brick: ['brick'], brickdark: ['brick'], thatch: ['thatch', { bump: .04 }], road: ['concrete'], concrete: ['concrete'], stucco: ['plaster', { scale: .8 }] }, _q = {};
function better(m, kind, o) { // wide ground painted as 'skin' or 'leaf' gets earth, grass or concrete by its colour
  const s = o.scale || 1; if ((kind !== 'skin' && kind !== 'leaf') || s > .42 || m.vertexColors && !o.ground) return [kind, o]; m.color.getHSL(_q); const g = _q.h > .16 && _q.h < .45 && _q.s > .12; return [o.ground || g ? 'grass' : kind === 'leaf' ? 'leaf' : _q.s < .2 ? 'concrete' : 'earth', { ...o, scale: 1 }];
}
export function paint(m, kind, o = {}) {
  [kind, o] = better(m, kind, o);
  if (!KIND[kind] && !SURF[kind] || m.userData.painted) return m; m.userData.painted = kind; const s = o.scale || 1, k = (o.bump ?? .03) * (/^(wood|metal)$/.test(kind) ? .5 : /^(porcelain|glazed|gilt)$/.test(kind) ? .3 : 1); if (!o.patch) PK.set(m, [kind, s, k / s]); if (SURF[kind]) return surface(m, kind, s, k / s);
  // o.patch = [z, y, colour]: the material colour stays in front of z and below y (a muzzle); the rest takes the second colour
  // numbers that differ from material to material are uniforms, so all materials of one kind share one program
  const uPs = { value: new THREE.Vector2(s, k / s) }, uPa = o.patch && { value: new THREE.Vector2(o.patch[0], o.patch[1]) }, uPc = o.patch && { value: new THREE.Color(o.patch[2]) }, pre = o.patch ? 'float pm_=smoothstep(-.010,.010,min(vPp.z-uPa.x,uPa.y-vPp.y)+(pn(vPp*26.)-.5)*.034);diffuseColor.rgb=mix(uPc,diffuseColor.rgb,pm_);' : '';
  m.onBeforeCompile = sh => {
    known(sh.uniforms); sh.uniforms.uPs = uPs; if (o.patch) { sh.uniforms.uPa = uPa; sh.uniforms.uPc = uPc; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPp;attribute vec4 aPn;varying vec3 vPp;varying vec3 vPn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=position;vPp=mix(aPp.xyz,position,aPp.w);vPn=mix(aPn.xyz,normal,aPn.w);'); // merged meshes (world.bake) carry their object-space position and normal in aPp, aPn with w = 0; all other meshes have no such attribute and read the default w = 1
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD + 'uniform vec2 uPs;' + (o.patch ? 'uniform vec2 uPa;uniform vec3 uPc;' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        {vec3 q=vPp*uPs.x;${pre}${KIND[kind]}
        ${FAR}}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif(uPHi>.5)normal=pbump(-vViewPosition,normal,gH,uPs.y);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(.5-gH)*.35,.05,1.);');
  };
  m.customProgramCacheKey = () => 'paint-' + kind + pre.length; FN.set(m, m.onBeforeCompile); return m;
}
const PK = new WeakMap(), FN = new WeakMap(), NONE = THREE.Material.prototype.onBeforeCompile;
export const plainPaint = m => m.onBeforeCompile === NONE || FN.get(m) === m.onBeforeCompile; // no shader code of its own beyond the paint
// One material for meshes merged across several painted kinds (see Person): the kind, its scale and relief, roughness and metalness
// come per vertex. aK = (0 for unpainted or 1 + index in kinds, scale, bump / scale, 0), aM = (roughness, metalness).
// o.head / o.begin / o.normal: extra vertex code (see Bear); o.patches: [z, y, colour] for kinds whose aK.w is 1 + index; o.glow: vec3 aE is light the thing gives off
export function paintMix(m, kinds, o = {}) {
  const P = (o.patches || []).map(p => { const c = new THREE.Color(p[2]); return [new THREE.Vector2(p[0], p[1]), c]; }), uPq = { value: P.map(p => p[0]) }, uPd = { value: P.map(p => p[1]) };
  const pre = P.length ? `if(vK.w>.5){int pi_=int(vK.w-.5);vec2 pq_=uPq[pi_];float pm_=smoothstep(-.010,.010,min(vPp.z-pq_.x,pq_.y-vPp.y)+(pn(vPp*26.)-.5)*.034);diffuseColor.rgb=mix(uPd[pi_],diffuseColor.rgb,pm_);}` : '';
  m.onBeforeCompile = sh => {
    known(sh.uniforms); if (P.length) { sh.uniforms.uPq = uPq; sh.uniforms.uPd = uPd; } Object.assign(sh.uniforms, o.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK;attribute vec2 aM;varying vec3 vPp;varying vec3 vPn;varying vec4 vK;varying vec2 vM;' + (o.glow ? 'attribute vec3 aE;varying vec3 vE;' : '') + (o.head || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=position;vPn=normal;vK=aK;vM=aM;' + (o.glow ? 'vE=aE;' : '') + (o.begin || '')).replace('#include <color_vertex>', '#include <color_vertex>\n' + (o.colour || '')).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.normal || ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD + AIRDEF + RIM + 'varying vec4 vK;varying vec2 vM;' + (o.glow ? 'varying vec3 vE;' : '') + (P.length ? `uniform vec2 uPq[${P.length}];uniform vec3 uPd[${P.length}];` : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        gH=.5;gT=vec3(1.);${pre}if(vK.x>.5){vec3 q=vPp*vK.y;float l_=-1.,a_=1.;vec3 c_=vec3(.4,.36,.42);${kinds.map((k, i) => `if(vK.x<${i + 1}.5){${SURF[k] ? `l_=${surfOf(k).layer}.;q*=${SURF[k][1].toFixed(2)};a_=${SURF[k][2][0].toFixed(2)};` : KIND[k]}}`).join('else ')}
        if(l_>-.5){vec3 n_=abs(vPn);vec4 t_=textureLod(uAt,vec3(n_.x>max(n_.y,n_.z)?q.zy:n_.y>n_.z?q.xz:q.xy,l_),clamp(log2(length(vViewPosition)*.45*vK.y),0.,6.));gH=.5+(t_.r-.5)*a_-t_.b*.1;gT=mix(vec3(.88,.94,1.06),vec3(1.12,1.03,.90),t_.g);diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.60,.64,.80),min(diffuseColor.rgb*vec3(1.30,1.22,1.06)+.012,vec3(1.)),smoothstep(.0,1.,gH))*gT;}else{${FAR}}}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uAir[3].rgb*(rim_(normal,-vViewPosition)*.5);' + (o.glow ? '\ntotalEmissiveRadiance+=vE;' : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uPHi>.5&&vK.x>.5)normal=pbump(-vViewPosition,normal,gH,vK.z);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vM.x;if(vK.x>.5)roughnessFactor=clamp(roughnessFactor+(.5-gH)*.35,.05,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vM.y;');
  };
  m.customProgramCacheKey = () => 'paintmix-' + kinds.join() + P.length + (o.glow ? 'g' : '') + (o.colour ? 'c' : o.head ? 'j' : ''); return m;
}
// One material for a whole place: corners carry the number (aI) of the material they came from, and a table of uniforms holds its
// paint, scale, relief, roughness, colour, metalness and glow. The table follows the original materials, so they can still be changed.
export const TABLE = 40;
export function tableKind(m) { // [kind number, scale, relief] when a material can live in a table, else null
  if (m.type !== 'MeshStandardMaterial' || m.map || m.normalMap || m.bumpMap || m.emissiveMap || m.roughnessMap || m.metalnessMap || m.alphaMap || m.aoMap || m.envMap || m.transparent || m.alphaTest || m.flatShading || m.wireframe || m.polygonOffset || !m.depthWrite || !m.depthTest || !m.fog || !m.toneMapped || !m.visible || m.envMapIntensity !== 1 || m.side === THREE.BackSide) return null;
  if (m.onBeforeCompile === NONE) return m.roughness < .2 || m.metalness > .7 || m.emissive.r + m.emissive.g + m.emissive.b > 0 ? [0, 1, 0] : [SKINDS.indexOf('plain') + 1, 1, .008]; /* nothing is left as one flat colour */ const p = PK.get(m); if (!p || FN.get(m) !== m.onBeforeCompile) return null; const i = SKINDS.indexOf(p[0]); return i < 0 ? null : [i + 1, p[1], p[2]];
}
const LIST = SKINDS.map(k => surfOf(k)), glsl = a => a.map(v => v.toFixed(3)).join(',');
export function paintTable(m, T) { // T: { a, b, c } three uniform arrays of vec4
  m.onBeforeCompile = sh => {
    known(sh.uniforms); sh.uniforms.uTa = T.a; sh.uniforms.uTb = T.b; sh.uniforms.uTc = T.c;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uTa[${TABLE}],uTb[${TABLE}],uTc[${TABLE}];attribute float aI;attribute vec4 aPp;attribute vec4 aPn;varying vec3 vPp;flat varying vec4 vTa;flat varying vec4 vTb;flat varying vec4 vTc;flat varying vec4 vTd;flat varying vec3 vTe;
      const vec4 PA_[${LIST.length + 1}]=vec4[${LIST.length + 1}](vec4(0.),${LIST.map(q => `vec4(${glsl(q.pa)})`).join()});const vec4 AC_[${LIST.length + 1}]=vec4[${LIST.length + 1}](vec4(1.,1.,1.,-1.),${LIST.map(q => `vec4(${glsl([...q.ac, q.layer])})`).join()});const float SC_[${LIST.length + 1}]=float[${LIST.length + 1}](1.,${LIST.map(q => q.scale.toFixed(3)).join()});` + SURF_V)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=mix(aPp.xyz,position,aPp.w);{int i_=int(aI+.5);vTa=uTa[i_];vTb=uTb[i_];int k_=int(vTa.x+.5);vTd=PA_[k_];vTe=AC_[k_].rgb;vTa.x=AC_[k_].w;vec3 q_;float a_;surfV(vPp,mix(aPn.xyz,normal,aPp.w),aPp.w,aPp.w>.5?.5:aPn.w*.5+.5,vTa.x,vTa.y*SC_[k_],q_,a_);if(vTa.x==3.&&mod(a_,4.)==1.&&min(mod(vEd.x+vEd.y,64.),mod(vEd.z+vEd.w,64.))>2.2&&vEd.x!=9.){vTa.x=17.;q_*=.42/(vTa.y*SC_[k_]);}/* a wide level face of wood is a floor of boards */vPp=q_;vTc=vec4(uTc[i_].rgb,a_);}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD.replace('varying vec3 vPn;', '') + 'flat varying vec4 vTa;flat varying vec4 vTb;flat varying vec4 vTc;flat varying vec4 vTd;flat varying vec3 vTe;' + SURF_F)
      .replace('#include <color_fragment>', `diffuseColor.rgb*=vTb.rgb;\n#include <color_fragment>\ngH=.5;gW=0.;gS=vec3(0.);if(vTa.x>-.5)gH=surf(diffuseColor.rgb,vPp,vTa.x,vTc.w,vTd,vTe);else diffuseColor.rgb*=vTn;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vTc.rgb+gS;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uPHi>.5&&vTa.x>-.5)normal=pbump(-vViewPosition,normal,gH,vTa.z*smoothstep(1.4,4.5,length(vViewPosition)));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(vTa.w+(.5-gH)*.35,.05,1.),.16,gW);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vTb.w;');
  };
  m.customProgramCacheKey = () => 'painttable'; return m;
}
export const KINDS = { s_snow: ['plaster', { scale: .35 }], s_wood: ['wood'], s_oak: ['wood', { scale: .9, bump: .006 }], s_varn: ['wood', { scale: .8, bump: .006 }], s_soft: ['cloth', { scale: .6 }], s_iron: ['metal'], s_paint: ['plaster', { scale: .7, bump: .01 }], t_stone: ['stone', { scale: .9 }], t_wall: ['plaster', { scale: .5 }], t_tile: ['roof', { scale: .8 }], t_wood: ['wood'], t_cloth: ['cloth', { scale: .5 }], t_leaf: ['leaf', { bump: .012 }], /* the names temple_lib.py gives */ porcelain: ['porcelain'], glazeRed: ['glazed'], glaze: ['glazed'], gilt: ['gilt'], concrete: ['stone', { scale: .5 }], cable: ['metal'], road: ['stone'], stone: ['stone', { scale: 1.2 }], wood: ['wood'], wall: ['plaster', { scale: .6 }], dark: ['metal'], frame: ['metal'], gold: ['metal'], cream: ['plaster', { scale: .5 }], rooftile: ['roof'], boatwhite: ['plaster'], hull: ['wood', { scale: .5 }], deck: ['wood', { scale: .8 }], longhull: ['wood', { scale: .7 }], awning: ['cloth', { scale: .4 }], leaf: ['leaf', { bump: .012 }], bark: ['wood', { scale: 1.4 }], coconut: ['stone', { scale: 3 }], bamboo: ['wood', { scale: 2 }], awnA: ['cloth', { scale: .5 }], awnB: ['cloth', { scale: .5 }], tukblue: ['metal', { bump: .006 }], tukseat: ['cloth', { scale: .7 }], seat: ['cloth'], sofa: ['cloth', { scale: .7 }], pack: ['metal', { bump: .006 }], shirt: ['cloth'], pants: ['cloth'], skin: ['skin', { bump: .004 }], hair: ['hair', { bump: .012 }], shoe: ['metal'], khaki: ['cloth', { scale: 1.6, bump: .012 }], khakiDark: ['cloth', { scale: 2, bump: .012 }], hatcloth: ['cloth', { scale: 1.2, bump: .010 }], hatunder: ['cloth', { scale: 1.2, bump: .010 }], cord: ['wood', { scale: 3, bump: .004 }], goldleaf: ['foil', { bump: .010 }], tileOrange: ['roof', { scale: .8 }], tileGreen: ['roof', { scale: .8 }], tileBlue: ['roof', { scale: .8 }], lacquer: ['plaster', { scale: .7 }], pediment: ['mosaic', { scale: 2 }], pedred: ['mosaic', { scale: 2 }], tilewall: ['mosaic', { scale: 1.6 }], greenglass: ['mosaic', { scale: 2 }], plankwall: ['wood'], plankteal: ['wood'], tin: ['metal'], rattan: ['wood', { scale: 2.5 }], mattress: ['cloth', { scale: .8 }], pillow: ['cloth'], runner: ['cloth'], cushion: ['cloth', { scale: .3 }], bronze: ['metal', { scale: 2, bump: .006 }], gskinguardG: ['mosaic', { scale: 1.6, bump: .01 }], gskinguardW: ['stone', { scale: 1.4 }], garmguardG: ['mosaic', { scale: 2, bump: .01 }], garmguardW: ['mosaic', { scale: 2, bump: .01 }], scarf: ['cloth', { scale: 1.4, bump: .014 }], straw: ['wood', { scale: 2 }],
  faceA: ['plush', { bump: .006, patch: [.23, .215, '#1d1a1c'] }], faceB: ['plush', { bump: .006, patch: [.276, .258, '#64523f'] }], bagblack: ['leather', { bump: .0025 }], bagstrap: ['weave', { bump: .002 }], bagedge: ['leather', { bump: .002 }], charmfur: ['plush', { scale: 1.6, bump: .008 }], charmcream: ['plush', { scale: 1.6, bump: .006 }], charmwhite: ['plush', { scale: 1.6, bump: .006 }], charmnavy: ['plush', { scale: 1.6, bump: .006 }],
  packstitch: ['stitch'], hatstitch: ['stitchring'], bagstitch: ['stitch'], strap: ['weave', { bump: .003 }],
  sole: ['stone', { scale: 6, bump: .004 }],
  lidA: ['plush', { bump: .004 }], lidB: ['plush', { bump: .004 }] };
export const paintByName = m => REAL[m.name] ? paint(m, ...REAL[m.name]) : KINDS[m.name] ? paint(m, ...KINDS[m.name]) : m;

// ---- painted tiling textures: colour + height, height becomes a normal map ----
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export function normalFrom(c, k) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, [o, g] = cv(w, h), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) { const r = y * w, u = (y + 1) % h * w, o_ = (y + h - 1) % h * w; for (let x = 0; x < w; x++) { const dx = (s[(r + (x + 1) % w) * 4] / 255 - s[(r + (x + w - 1) % w) * 4] / 255) * k, dy = (s[(u + x) * 4] / 255 - s[(o_ + x) * 4] / 255) * k, l = Math.sqrt(dx * dx + dy * dy + 1), i = (r + x) * 4; D[i] = 128 - dx / l * 127; D[i + 1] = 128 + dy / l * 127; D[i + 2] = 128 + 127 / l; D[i + 3] = 255; } } g.putImageData(im, 0, 0); return tex(o);
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
export function slabs(rnd, W = 1024) {
  const [c, k] = cv(W), [hc, hk] = cv(W); k.fillStyle = '#3c3a40'; k.fillRect(0, 0, W, W); hk.fillStyle = '#202020'; hk.fillRect(0, 0, W, W); const rows = 6, rh = W / rows;
  const wrap = f => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) { k.save(); hk.save(); k.translate(dx, dy); hk.translate(dx, dy); f(); k.restore(); hk.restore(); } };
  for (let r = 0; r < rows; r++) { let x = r % 2 ? rh * .6 : 0; const end = x + W; const list = []; while (x < end - 40) { let w = rnd(rh * .9, rh * 1.7); if (end - x - w < rh * .7) w = end - x; list.push([x, w]); x += w; }
    for (const [x0, w] of list) {
      const j = () => rnd(-7, 7), g = 6, P = [[x0 + g + j() * .5, r * rh + g + j() * .5], [x0 + w * .5, r * rh + g + j() * .7], [x0 + w - g + j() * .5, r * rh + g + j() * .5], [x0 + w - g + j() * .6, (r + 1) * rh - g + j() * .5], [x0 + w * .45, (r + 1) * rh - g + j() * .7], [x0 + g + j() * .6, (r + 1) * rh - g + j() * .5]];
      const cool = rnd() < .26, hue = cool ? rnd(195, 222) : rnd(28, 42), sat = cool ? rnd(3, 7) : rnd(7, 17), L = rnd(50, 64), hh = rnd(150, 215) | 0, strokes = Array.from({ length: 34 }, () => [rnd(x0, x0 + w), rnd(r * rh, (r + 1) * rh), rnd(26, 90), rnd(-.5, .5), rnd(5, 17), rnd(-11, 12)]), cr = rnd() < .45 ? [rnd(x0 + 20, x0 + w - 20), r * rh + 8] : null, cp = cr && Array.from({ length: 6 }, () => [rnd(-18, 18), rnd(12, 28)]);
      const path = q => { q.beginPath(); P.forEach(([a, b], i) => i ? q.lineTo(a, b) : q.moveTo(a, b)); q.closePath(); };
      wrap(() => {
        path(k); k.save(); const gr = k.createLinearGradient(0, r * rh, 0, (r + 1) * rh); gr.addColorStop(0, hsl(hue, sat, L + 9)); gr.addColorStop(1, hsl(hue + 8, sat + 3, L - 9)); k.fillStyle = gr; k.fill(); k.clip(); k.lineCap = 'round';
        for (const [a, b, l, t, th, d] of strokes) { k.strokeStyle = hsl(d > 0 ? hue + 6 : hue + 24, sat + 5, L + d, .28); k.lineWidth = th; k.beginPath(); k.moveTo(a, b); k.quadraticCurveTo(a + l * .5, b + t * l * .3 - 6, a + l, b + t * l); k.stroke(); }
        if (cr) { k.strokeStyle = 'rgba(38,34,44,.62)'; k.lineWidth = 3; k.beginPath(); let [a, b] = cr; k.moveTo(a, b); for (const [u, v] of cp) k.lineTo(a += u, b += v); k.stroke(); k.strokeStyle = hsl(hue, sat, L + 18, .5); k.lineWidth = 2; k.beginPath(); [a, b] = cr; k.moveTo(a + 3, b); for (const [u, v] of cp) k.lineTo((a += u) + 3, b += v); k.stroke(); }
        k.lineJoin = 'round'; k.lineWidth = 15; k.strokeStyle = 'rgba(44,38,46,.34)'; k.beginPath(); k.moveTo(...P[2]); k.lineTo(...P[3]); k.lineTo(...P[4]); k.lineTo(...P[5]); k.stroke(); k.lineWidth = 9; k.strokeStyle = hsl(44, 42, 84, .62); k.beginPath(); k.moveTo(...P[5]); k.lineTo(...P[0]); k.lineTo(...P[1]); k.lineTo(...P[2]); k.stroke(); k.restore();
        path(hk); hk.fillStyle = `rgb(${hh},${hh},${hh})`; hk.fill(); hk.save(); hk.clip(); for (const [a, b, l, t, th, d] of strokes) { hk.strokeStyle = d > 0 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)'; hk.lineWidth = th; hk.beginPath(); hk.moveTo(a, b); hk.lineTo(a + l, b + t * l); hk.stroke(); } hk.lineWidth = 12; hk.strokeStyle = 'rgba(40,40,40,.45)'; path(hk); hk.stroke(); if (cr) { hk.strokeStyle = 'rgba(0,0,0,.6)'; hk.lineWidth = 4; hk.beginPath(); let [a, b] = cr; hk.moveTo(a, b); for (const [u, v] of cp) hk.lineTo(a += u, b += v); hk.stroke(); } hk.restore();
      });
    } }
  for (let i = 0; i < 90; i++) { const r = (rnd(0, rows) | 0) * rh, x = rnd(0, W), n = rnd(4, 9) | 0; for (let q = 0; q < n; q++) { k.fillStyle = hsl(rnd(78, 105), rnd(28, 42), rnd(26, 42), .7); k.beginPath(); k.ellipse(x + q * 7 + rnd(-3, 3), r + rnd(-4, 5), rnd(3, 8), rnd(2, 5), 0, 0, 7); k.fill(); } }
  return { map: tex(c, 1), normalMap: normalFrom(hc, 2.6) };
}
export function planks(rnd, W = 1024) {
  const [c, k] = cv(W), [hc, hk] = cv(W), n = 7, h = W / n; hk.fillStyle = '#111'; hk.fillRect(0, 0, W, W); k.fillStyle = '#24150f'; k.fillRect(0, 0, W, W);
  for (let i = 0; i < n; i++) { const cut = rnd(150, W - 150); for (const [a, b] of [[0, cut - 4], [cut, W]]) { const y = i * h + 4, H = h - 8, hue = rnd(20, 32), L = rnd(33, 45); k.save(); k.beginPath(); k.rect(a, y, b - a, H); k.clip(); const g = k.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, hsl(hue + 5, 44, L + 11)); g.addColorStop(.35, hsl(hue, 45, L)); g.addColorStop(1, hsl(hue - 6, 42, L - 11)); k.fillStyle = g; k.fillRect(a, y, b - a, H); const v = rnd(150, 210) | 0; hk.fillStyle = `rgb(${v},${v},${v})`; hk.fillRect(a, y, b - a, H);
      const kx = rnd(a + 60, b - 60), ky = y + rnd(H * .3, H * .7), kn = rnd() < .6; for (let j = 0; j < 26; j++) { const yy = y + j / 26 * H, d = rnd() < .5, w = rnd(1.5, 5); k.lineWidth = w; k.strokeStyle = d ? hsl(hue - 6, 50, L - 17, .42) : hsl(hue + 9, 56, L + 20, .30); hk.lineWidth = w; hk.strokeStyle = d ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.14)'; const bend = kn ? Math.sign(yy - ky || 1) * 22 * Math.exp(-Math.abs(yy - ky) / 24) : 0; for (const q of [k, hk]) { q.beginPath(); q.moveTo(a, yy); q.bezierCurveTo(kx - 90, yy, kx - 40, yy + bend, kx, yy + bend); q.bezierCurveTo(kx + 40, yy + bend, kx + 90, yy, b, yy + rnd(-3, 3)); q.stroke(); } }
      if (kn) { k.fillStyle = hsl(hue - 8, 48, L - 21); k.beginPath(); k.ellipse(kx, ky, 16, 9, 0, 0, 7); k.fill(); k.strokeStyle = hsl(hue + 6, 50, L + 12, .6); k.lineWidth = 3; k.stroke(); } k.fillStyle = hsl(40, 70, 76, .42); k.fillRect(a, y, b - a, 5); k.fillStyle = 'rgba(18,8,20,.42)'; k.fillRect(a, y + H - 9, b - a, 9); for (const nx of [a + 16, b - 16]) { k.fillStyle = '#1d1720'; k.beginPath(); k.arc(nx, y + H * .5, 5, 0, 7); k.fill(); k.fillStyle = '#b7a995'; k.beginPath(); k.arc(nx - 1.5, y + H * .5 - 2, 2, 0, 7); k.fill(); } k.restore(); } }
  return { map: tex(c, 1), normalMap: normalFrom(hc, 1.7) };
}
// two walls for far houses, 8 x 8 cells of 3 m. Every column has its own job (windows with shutters, balconies, a stair with a pipe; glass, blinds, a solid pier), so a tower has a rhythm
export function facade(rnd, style, W = 1024) {
  const N = 8, u = W / N, [c, k] = cv(W), [e, ek] = cv(W), [hc, hk] = cv(W); const base = style ? [34, 30, 72] : [200, 20, 46], R = (q, f, x, y, w, h) => { q.fillStyle = f; q.fillRect(x, y, w, h); }; R(k, hsl(...base), 0, 0, W, W); R(ek, '#000', 0, 0, W, W); R(hk, '#b0b0b0', 0, 0, W, W);
  for (let i = 0; i < 700; i++) { const d = rnd(-9, 9); k.strokeStyle = hsl(base[0] + d, base[1] + 6, base[2] + d, .2); k.lineWidth = rnd(6, 22); const x = rnd(0, W), y = rnd(0, W); k.beginPath(); k.moveTo(x, y); k.lineTo(x + rnd(-14, 14), y + rnd(30, 110)); k.stroke(); }
  const JOB = style ? 'wbwsbwwp' : 'ggpgggpg', SH = [[172, 34, 34], [12, 48, 42], [206, 32, 42]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x * u, Y = y * u, j = JOB[x], on = rnd() > .68, cool = rnd() > .85, hue = cool ? 205 : rnd(30, 44); let wx = X + 26, ww = 76, wy = Y + 24, wh = 74;
    if (!style) { wx = X + (j === 'p' ? 40 : 5); ww = j === 'p' ? 48 : 118; wy = Y + 14; wh = 92; } else if (j === 'b') { wx = X + 14; ww = 100; wy = Y + 18; wh = 98; } else if (j === 's') { wx = X + 46; ww = 30; wy = Y + 8; wh = 104; }
    R(k, 'rgba(30,24,44,.40)', wx - 5, wy + 5, ww + 13, wh + 9); R(k, style ? hsl(30, 32, 88) : hsl(205, 16, 64), wx - 6, wy - 6, ww + 12, wh + 12); R(hk, '#e8e8e8', wx - 6, wy - 6, ww + 12, wh + 12); R(hk, '#404040', wx, wy, ww, wh);
    const g = k.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, hsl(202, 40, 58)); g.addColorStop(.45, hsl(210, 36, 32)); g.addColorStop(1, hsl(222, 38, 20)); R(k, g, wx, wy, ww, wh); k.fillStyle = 'rgba(220,240,255,.24)'; k.beginPath(); k.moveTo(wx + 8, wy + wh); k.lineTo(wx + ww * .5, wy); k.lineTo(wx + ww * .72, wy); k.lineTo(wx + 26, wy + wh); k.fill();
    const cu = rnd(); // by day one sees curtains and blinds, by night the room behind them
    if (cu < .42) { const cw = ww * rnd(.15, .32), cc = hsl(rnd(18, 48), rnd(24, 52), rnd(58, 82), .9); for (const q of [wx, wx + ww - cw]) { R(k, cc, q, wy, cw, wh); for (let i = 0; i < 3; i++) R(k, 'rgba(60,30,30,.22)', q + cw * (i + .5) / 3, wy, 3, wh); } } else if (cu < .66) { const bh = wh * rnd(.2, .65); R(k, hsl(38, 26, style ? 84 : 72, .92), wx, wy, ww, bh); for (let q = 6; q < bh; q += 8) R(k, 'rgba(70,50,50,.25)', wx, wy + q, ww, 2); }
    if (on) { const q = ek.createRadialGradient(wx + ww * rnd(.3, .7), wy + wh * .3, 4, wx + ww / 2, wy + wh / 2, ww * .8); q.addColorStop(0, hsl(hue, 90, 76)); q.addColorStop(1, hsl(hue - 8, 80, 30)); R(ek, q, wx, wy, ww, wh); if (cu < .42) { const cw = ww * rnd(.16, .34); R(ek, 'rgba(60,18,10,.62)', wx, wy, cw, wh); R(ek, 'rgba(60,18,10,.62)', wx + ww - cw, wy, cw, wh); } else if (cu < .66) R(ek, 'rgba(30,14,10,.6)', wx, wy, ww, wh * .4); if (rnd() < .3) { ek.fillStyle = 'rgba(10,6,14,.85)'; const px = wx + ww * rnd(.3, .6); ek.fillRect(px, wy + wh * .5, 14, wh * .5); ek.beginPath(); ek.arc(px + 7, wy + wh * .43, 8, 0, 7); ek.fill(); } }
    for (const q of [k, ek]) { q.fillStyle = q === k ? (style ? hsl(28, 26, 74) : hsl(205, 14, 52)) : '#000'; q.fillRect(wx + ww / 2 - 3, wy, 6, wh); if (!style) q.fillRect(wx, wy + wh * .66, ww, 5); }
    if (!style) { R(k, hsl(200, 16, 60), X, Y + u - 12, u, 6); R(k, 'rgba(16,20,36,.45)', X, Y + u - 6, u, 6); if (j === 'p') for (const q of [X, X + 96]) { R(k, hsl(32, 20, 58), q, Y, 30, u); R(k, hsl(34, 26, 74), q + 4, Y, 5, u); R(k, 'rgba(20,16,36,.4)', q + 25, Y, 6, u); R(hk, '#e0e0e0', q, Y, 30, u); } }
    else if (j === 'b') { for (const q of [k, ek]) { q.globalAlpha = q === k ? 1 : .8; for (let i = 0; i < 12; i++) R(q, q === k ? '#3a3f4c' : '#000', X + 6 + i * 10.4, Y + 78, 3, 38); q.globalAlpha = 1; } R(k, '#4a4f5c', X + 3, Y + 74, 122, 5); R(k, hsl(32, 34, 90), X, Y + 114, u, 9); R(k, 'rgba(34,22,40,.5)', X, Y + 122, u, 6); R(hk, '#fff', X, Y + 74, u, 48); if (rnd() < .5) { for (let q = 0; q < 14; q++) { k.fillStyle = hsl(rnd(84, 130), 42, rnd(26, 44)); k.beginPath(); k.arc(X + (rnd() < .5 ? 22 : 100) + rnd(-12, 12), Y + rnd(72, 104), rnd(5, 11), 0, 7); k.fill(); } } else if (rnd() < .6) for (let q = 0; q < 4; q++) R(k, hsl(rnd(0, 360), 46, 58), X + 20 + q * 22, Y + 80, 17, rnd(18, 32)); }
    else if (j === 's') { R(k, hsl(24, 20, 48), X + 100, Y, 8, u); R(k, 'rgba(30,20,40,.35)', X + 108, Y, 5, u); R(k, hsl(24, 20, 36), X + 97, Y + 60, 14, 6); }
    else { const h = SH[x % 3]; if (j === 'w') for (const q of [wx - 20, wx + ww + 4]) { R(k, hsl(...h), q, wy - 2, 16, wh + 4); for (let i = 5; i < wh; i += 8) R(k, 'rgba(10,10,20,.32)', q + 2, wy + i, 12, 3); }
      R(k, hsl(32, 34, 90), wx - 12, wy + wh + 6, ww + 24, 9); R(k, 'rgba(34,22,40,.42)', wx - 9, wy + wh + 15, ww + 18, 8); if (rnd() < .3) { R(k, hsl(30, 8, 84), wx + ww - 32, wy + wh - 5, 36, 25); k.fillStyle = '#57535c'; k.beginPath(); k.arc(wx + ww - 14, wy + wh + 7, 9, 0, 7); k.fill(); } if (rnd() < .22) for (let q = 0; q < 9; q++) { k.fillStyle = hsl(rnd(90, 125), 38, 34); k.beginPath(); k.arc(wx + rnd(0, ww), wy + wh + rnd(-6, 5), rnd(5, 10), 0, 7); k.fill(); } }
    if (style && y % 4 === 3) { R(k, hsl(32, 32, 86), X, Y + u - 9, u, 7); R(k, 'rgba(34,22,40,.4)', X, Y + u - 2, u, 2); }
  }
  R(k, hsl(...base), 0, W - 8, 8, 8); R(ek, '#000', 0, W - 8, 8, 8); R(hk, '#b0b0b0', 0, W - 8, 8, 8); // plain corner for ledges and roofs, see builder() in world.js
  return { map: tex(c, 1), emissiveMap: tex(e, 1), normalMap: normalFrom(hc, 1.5) };
}
// final colour pass: cool shadows, warm lights, richer colour, soft vignette
