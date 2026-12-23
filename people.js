import * as THREE from 'three';
// People. build_people.py makes the pieces (bodies in their clothes, heads, hair), people.json carries them, each in three versions.
// All people of a place are one mesh: every corner knows its two joints and the row of its person in a small texture that holds the
// joints and the six colours. Two draw calls in all: the picture and the shadow. Cloth patterns are drawn in the pixel program, so they
// stay sharp on few triangles. See PEOPLE.md for jobs, looks and motions.
export const NJ = 13, TI = 6, NF = 7, ROW = NJ * 3 + TI + 1 + NF, CAP = 64, JN = ['hips', 'torso', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const UP = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 0, 11], SLOT = ['shirt', 'pants', 'skin', 'hair', 'accent', 'trim'];
export let DATA = null; // { builds, bodies, jobs ... } once people.json is there
// A piece has three versions: near, usual, far. people.json brings the two light ones, people_near.json follows when the game runs.
// A version is unpacked when somebody wears it for the first time.
const pieces = new Map(), listeners = new Set(); // name -> [near, usual, far], each { n, ni, get() }
export function openPeople(s) {
  const j = typeof s === 'string' ? JSON.parse(s) : s, d = j.data; let at = 0; for (const name in j.pieces) { let L = pieces.get(name); if (!L) pieces.set(name, L = [null, null, null]); j.pieces[name].forEach(([n, ni], i) => { const from = at; at += ni + n * 14; let v = null; L[(j.first || 0) + i] = { n, ni, get: () => v ||= unpack(d, from, n, ni) }; }); }
  if (j.builds) { DATA = j; delete j.data; delete j.pieces; } for (const f of listeners) f(); return DATA;
}
const M = [16384, 16384, 16384, 256, 256, 256, 256, 256, 256, 4096, 4096, 256, 64, 64], K = 14;
// text -> corners ready to be copied: P place, N normal, C paint and slot, B joints, weight and blink, U place on the cloth (mm), kind and row
function unpack(d, at, n, ni) {
  const ix = new Uint16Array(ni), c = new Int32Array(n * K); let top = 0; for (let i = 0; i < ni; i++) { let q = d.charCodeAt(at++); q -= q > 92 ? 36 : 35; ix[i] = top - q; if (q === 0) top++; }
  for (let k = 0; k < K; k++) { let v = 0; const m = M[k]; for (let i = k; i < c.length; i += K) { let q = d.charCodeAt(at++); q -= q > 92 ? 36 : 35; v += q & 1 ? -(q + 1) / 2 : q / 2; if (v < 0) v += m; else if (v >= m) v -= m; c[i] = v; } }
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), B = new Uint8Array(n * 4), U = new Int16Array(n * 4);
  for (let i = 0; i < n; i++) { const q = i * K, o = i * 4; P[i * 3] = c[q] * 2e-4 - 1.4; P[i * 3 + 1] = c[q + 1] * 2e-4 - 1; P[i * 3 + 2] = c[q + 2] * 2e-4 - 1.4;
    let x = (c[q + 3] - 127) / 127, y = (c[q + 4] - 127) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a >= 0 ? 1 : -1); y = (1 - Math.abs(a)) * (y >= 0 ? 1 : -1); } const l = 127 / Math.hypot(x, y, z); N[o] = Math.round(x * l); N[o + 1] = Math.round(y * l); N[o + 2] = Math.round(z * l);
    C[o] = c[q + 5]; C[o + 1] = c[q + 6]; C[o + 2] = c[q + 7]; C[o + 3] = c[q + 8] >> 5; B[o] = c[q + 11] >> 4; B[o + 1] = c[q + 11] & 15; B[o + 2] = c[q + 12] * 4; B[o + 3] = c[q + 13] * 4; U[o] = (c[q + 9] + 2048) % 4096 - 2048; U[o + 1] = (c[q + 10] + 2048) % 4096 - 2048; U[o + 2] = c[q + 8] & 31; }
  return { n, ni, P, N, C, B, U, i: ix };
}

// ---- the paint: what each kind of surface looks like ----
const VERT = `uniform highp sampler2D uFolk;attribute vec4 aC;attribute vec4 aB;attribute vec4 aU;varying vec3 vCo;varying vec2 vU;flat varying int vKi;flat varying vec3 vAc;flat varying vec3 vTr;flat varying int vRo;varying vec3 vPp;
mat4 jm_(int j,int r){j*=3;return transpose(mat4(texelFetch(uFolk,ivec2(j,r),0),texelFetch(uFolk,ivec2(j+1,r),0),texelFetch(uFolk,ivec2(j+2,r),0),vec4(0.,0.,0.,1.)));}
mat4 sk_(){int r=int(aU.w+.5);mat4 a=jm_(int(aB.x+.5),r);float w=aB.z/252.;return w<.004?a:a*(1.-w)+jm_(int(aB.y+.5),r)*w;}`;
const FRAG = `uniform highp sampler2D uFolk;flat varying int vRo;varying vec3 vCo;varying vec2 vU;flat varying int vKi;flat varying vec3 vAc;flat varying vec3 vTr;varying vec3 vPp;uniform float uFine;float gR=.8,gM=0.,gE=0.,gS=1.,gF=.18,gH=0.;vec3 gC=vec3(1.);
float h1(vec2 p){p=fract(p*vec2(.1031,.1973)+.17);p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x*7.);}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
float ell(vec2 p,vec2 c,vec2 r,float a){return 1.-smoothstep(1.-a,1.+a,length((p-c)/r));}
float flw(vec2 p,float n,float r,float a){float t=atan(p.y,p.x),l=length(p);return 1.-smoothstep(-a,a,l-r*(.62+.38*abs(cos(t*n*.5))));}
float S_(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
// the face: eyes, brows, nose, mouth and cheeks drawn from a few numbers of the person, so it is sharp at any distance; p in head metres
vec3 face(vec3 c,vec2 p,vec3 hair){vec4 m=texelFetch(uFolk,ivec2(${NJ * 3 + TI},vRo),0),A=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 1},vRo),0),B=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 2},vRo),0),D=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 3},vRo),0),G=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 4},vRo),0),H=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 5},vRo),0);
 vec4 K=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 6},vRo),0),Y=texelFetch(uFolk,ivec2(${NJ * 3 + TI + 7},vRo),0);m.y=max(m.y,K.y);vec2 fw=fwidth(p);float a=clamp(max(fw.x,fw.y)*.75,.0003,.004),q=abs(p.x),side=sign(p.x);vec3 skin=c;
 c*=mix(vec3(1.),vec3(1.,.60,.56),.55*G.x*exp(-pow((q-.054)/.0170,2.)-pow((p.y+.030)/.0125,2.)));c*=mix(vec3(1.),vec3(1.,.66,.62),.40*G.x*exp(-pow(p.x/.0095,2.)-pow((p.y+.0225)/.0080,2.)));
 if(D.w>0.){float n=n1(p*430.);c=mix(c,c*vec3(.66,.44,.36),S_(.68,.78,n)*exp(-pow((q-.032)/.026,2.)-pow((p.y+.024)/.011,2.))*D.w);}
 if(G.z>0.)c*=1.-.24*G.z*S_(-.034,-.055,p.y)*S_(0.,.010,length(vec2(p.x/1.5,p.y-D.x))-.008);
 c=mix(c,c*vec3(.72,.52,.48),.55*S_(.0022,0.,abs(p.y+.0318-.0022*pow(p.x/.007,2.)))*S_(.0085,.0050,q));
 vec2 e=vec2((q-A.x)/A.z,(p.y-A.y)/A.w);float gz=K.w*side,near=S_(.0014,.0005,a);e=vec2(e.x+Y.x*e.y,e.y-Y.x*e.x);vec2 ei=vec2(e.x-gz,e.y);if(e.y>0.)e.y/=1.-Y.y;if(Y.z>0.)c*=1.-.16*Y.z*S_(.10,.0,abs(length(e)-1.42))*S_(-.35,-.8,e.y)*S_(1.1,.7,abs(e.x));float r=length(e),w=a/A.z,o=1.-m.x,sx=(p.x-side*A.x)/A.z-K.w;
 float open_=step(.5,o),lid=e.y+.35-1.6*o,inn=S_(1.+w,1.-w,r)*S_(.06,-.06,lid)*step(.12,o),ri=length(vec2((ei.x+.01)/.955,ei.y/.995)),an=atan(ei.y,ei.x+.02);
 vec3 I=H.rgb,k=mix(I*.55,I*2.6,S_(.15,-.75,e.y)*.85);k*=mix(1.,.72+.56*n1(vec2(an*7.+9.,ri*3.))+.35*n1(vec2(an*23.+40.,1.)),near*.85);k+=I*2.2*S_(.62,.74,ri)*S_(.93,.84,ri)*S_(-.15,-.75,ei.y);k=mix(k,vec3(.010,.006,.005),S_(.60,.52,length(vec2((ei.x+.02)/.92,ei.y/.94))));k=mix(k,I*.18,S_(.86,.99,ri));k=mix(vec3(.93,.90,.86),k,S_(1.+w,1.-w,ri));k*=1.-.45*S_(.35,1.,e.y);
 k=mix(k,vec3(1.25),S_(1.12,.90,length(vec2((sx+.26)/.30,(ei.y-.40+Y.y*.35)/.27))));k=mix(k,vec3(.8),.8*S_(1.2,.8,length(vec2((sx-.30)/.13,(e.y+.42)/.12))));float ld=S_(1.62,1.16,r)*S_(.0,.35,e.y)*S_(1.25,.8,abs(e.x));c*=1.-.10*ld*open_;c=mix(c,c*vec3(.66,.46,.42),.62*S_(.055+w,.0,abs(r-1.40-.10*e.x))*S_(.15,.45,e.y)*S_(1.15,.75,abs(e.x))*open_);c=mix(c,c*vec3(.80,.62,.58),.45*S_(.07+w,0.,abs(r-1.10))*S_(-.35,-.7,e.y)*open_);
 k*=1.-.35*S_(.95,.55,1.-abs(e.y-.62))*step(.3,e.y);c=mix(c,k,inn);gE=mix(gE,.30,inn);gR=mix(gR,.55,inn);
 vec3 dk=vec3(.030,.016,.012);float open=step(.5,o),th=.085+.10*H.w*S_(-.6,.9,e.x);c=mix(c,dk,S_(1.+th+w,1.+th-w,r)*S_(1.-2.*w,1.,r)*S_(-.10,.35,e.y)*open);
 c=mix(c,dk,S_(.10+w,.0,abs(e.y-.52-.55*(e.x-.80))-.05*(1.35-e.x))*S_(.72,.80,e.x)*S_(1.34,1.26,e.x)*H.w*open);
 c=mix(c,dk,S_(.10+w,.10-w,abs(e.y+.15-.42*(1.-e.x*e.x)))*S_(1.10,1.,abs(e.x))*step(o,.35));
 float bx=(q-(A.x-.0135))/B.w,yb=B.x+m.z+B.z*(bx-.5)*.010+.0055*(1.-pow(2.*bx-1.,2.)),bt=B.y*(.62+.38*sin(clamp(bx*1.1+.25,0.,1.)*3.1416));if(B.y>.0004){float hs=n1(vec2(bx*34.-(p.y-yb)/bt*3.2*sign(1.),7.)),bd=length(vec2(max(0.,max(-bx,bx-1.))*B.w,p.y-yb));bt*=mix(1.,.93+.16*n1(vec2(bx*30.,2.)),near);c=mix(c,hair*mix(1.15,1.0+.7*hs,near*.6),S_(bt+a,bt-a,bd)*mix(1.,.90+.15*hs,near*.7));}
 if(G.y>0.)c=mix(c,hair*1.1,S_(1.+a*160.,1.-a*160.,length(vec2((q-.0098)/.0130,(p.y-D.x-.0105+.10*(q-.009)+.25*max(0.,q-.012))/.0054)))*G.y);
 float t=p.x/D.y,ym=D.x+D.z*t*t+K.z*t,en=S_(1.06,.98,abs(t));
 if(m.y>.05){float op=m.y*.0165*pow(clamp(1.-t*t,0.,1.),.6);vec3 v=mix(vec3(.16,.022,.022),vec3(.62,.16,.15),S_(1.1,.9,length(vec2(p.x/(D.y*.62),(p.y-D.x+m.y*.0165)/.0075))));v=mix(v,vec3(.95,.92,.86),S_(-a,a,p.y-ym+.0042)*step(.3,m.y));c=mix(c,v,S_(-a,a,ym-p.y)*S_(-a,a,p.y-ym+op)*en);}
 if(K.x>0.){vec2 dm=vec2(q-D.y-.0092,p.y-D.x-.0062);c*=1.-.20*K.x*S_(.0016,.0002,abs(length(dm+vec2(.0075,0.))-.0075))*S_(.0052,.0020,abs(dm.y))*step(-.004,dm.x);c*=1.+.05*K.x*S_(.0045,.0,length(dm-vec2(.004,.001)));}float lw=.00135*(1.15-.35*t*t);c=mix(c,skin*vec3(.30,.13,.12),S_(lw+a,lw-a,abs(p.y-ym))*en);c=mix(c,skin*vec3(.62,.40,.38),S_(.0021+a,.0008,length(vec2(q-D.y*1.02,p.y-D.x-D.z*1.05))));c=mix(c,c*vec3(1.16,1.05,1.03)+.008,.8*near*exp(-pow(p.x/(D.y*.42),2.)-pow((p.y-D.x+.0046+.014*m.y)/.0013,2.)));c*=1.-.13*exp(-pow(p.x/(D.y*.55),2.)-pow((p.y-D.x+.0085+.012*m.y)/.0032,2.));
 if(G.w>0.){float lx=q-(A.x+A.z*1.32),ly=p.y-A.y;c=mix(c,skin*vec3(.55,.36,.33),.75*G.w*S_(0.,.001,lx)*S_(.0085,.0070,lx)*(S_(.0010+a,.0010-a,abs(ly-.0045-lx*.18))+S_(.0010+a,.0010-a,abs(ly+.0031+lx*.12))));}
 return c;}
vec3 folk(vec3 c){vec2 u=vU,fw=fwidth(vU)+1e-6;float f=max(fw.x,fw.y);int k=vKi;
 if(k==1){gR=.60;gE=.10;gS=.45;gF=.85;gC=vec3(1.25,.55,.40);}
 else if(k==20){gR=.60;gE=.10;gS=.22;gF=.85;gC=vec3(1.25,.55,.40);c=face(c,vU*.1,vAc);}
 else if(k==2){float v=1.-smoothstep(.0008,.004,f);float v2=1.-smoothstep(.0004,.0012,f),s=mix(.5,n1(vec2(u.x*900.,u.y*13.)),v2)*.6+n1(vec2(u.x*330.,u.y*7.+4.))*.4;float t=mix(.5,n1(vec2(u.x*2100.,u.y*21.+2.)),1.-smoothstep(.0002,.0006,f)),b=n1(vec2(u.x*120.+3.,u.y*4.));c*=mix(1.,(.70+.42*s+.22*t)*(.86+.28*b),v);c+=vec3(.012,.008,.006)*s*t*v;gR=.44;gF=.35;gC=vec3(1.1,.95,.85);}
 else if(k==16){gR=.12;gE=.30;}
 else if(k==5){gR=.30;gM=.85;}
 else if(k==15){float v=1.-smoothstep(.002,.008,f);vec2 q=fract(u*55.)-.5;c*=mix(1.,.72+.5*smoothstep(.42,.12,length(q)),v);gR=.30;gM=.75;}
 else if(k==4){gR=.52;c*=.90+.20*n1(u*170.)*(1.-smoothstep(.002,.01,f));}
 else if(k==17)gR=.62;
 else if(k==24){float a=fw.x*1.2,r=length(u)*1.;c*=1.-.35*S_(.0,.25,r-.62)*S_(1.,.8,r)+.12;vec2 q=abs(u)-.24;c*=mix(1.,.22,S_(.13+a,.13-a,length(q)));c=mix(c,vec3(.75,.70,.62),S_(.06+a,.06-a,abs(abs(u.x)-.24))*S_(.26,.20,abs(u.y))*.7);gR=.35;}
 else if(k==0)gR=.6;
 else{gR=.86;gF=.30;float w=1.-smoothstep(.0006,.0026,f);
  if(k==6){vec2 q=abs(fract(u/.052)-.5)*2.;float a=f/.026;float x=smoothstep(.5-a,.5+a,q.x),y=smoothstep(.5-a,.5+a,q.y);c=mix(c,vAc*(.35+.65*dot(c,vec3(.4))),.72*(x+y)*.5);c*=1.-.20*(ln(q.x-.98,.05,a)+ln(q.y-.98,.05,a));}
  else if(k==7){float a=f*1.2;float s=ln(abs(u.x)-.032,.0030,a)+ln(abs(u.x)-.024,.0014,a);float e=min(abs(fract(u.y/.30)-.5)*.30,1.);s+=ln(e-.014,.0045,a)+ln(e-.026,.0018,a);c=mix(c,vAc*(.3+.7*c),clamp(s,0.,1.)*.9);w*=1.4;}
  else if(k==8){float P=.115,y=mod(u.y,P)/P,a=f/P*1.4;vec2 q=vec2((fract(u.x/.092)-.5)*.092/P,y-.42);if(mod(floor(u.y/P),2.)>.5)q.x=-q.x;float e=max(ell(q,vec2(0.,.0),vec2(.20,.135),a*5.),ell(q,vec2(.205,.055),vec2(.095,.105),a*8.));e=max(e,ln(q.x+.11,.040,a)*step(q.y,0.)*step(-.24,q.y));e=max(e,ln(q.x-.10,.040,a)*step(q.y,0.)*step(-.24,q.y));e=max(e,ln(q.x-.285-.12*(q.y+.05)*(q.y+.05)*8.,.026,a)*step(q.y,.05)*step(-.20,q.y));e*=1.-ell(q,vec2(.13,.06),vec2(.05,.075),a*8.)*.45;
   float z=abs(y-.86-.045*(abs(fract(u.x/.023)-.5)*4.-1.));float o=ln(z,.016,a)+ln(y-.76,.010,a)+ln(y-.97,.012,a)+ell(vec2((fract(u.x/.023)-.5)*.023/P,y-.05),vec2(0.),vec2(.035),.4);c=mix(c,vTr*(.45+.55*dot(c,vec3(.5))+.15),clamp(max(e,o),0.,1.)*.92);}
  else if(k==9){vec2 g=u/.085;vec2 i=floor(g),q=fract(g)-.5;float a=f/.085*1.6;float o=flw(q,8.,.36,a),m=flw(q,8.,.22,a),z=1.-smoothstep(.07-a,.07+a,length(q));vec2 d=fract(g+.5)-.5;float s=flw(d,4.,.19,a),t=1.-smoothstep(.045-a,.045+a,length(d)),l=ln(abs(d.x)+abs(d.y)-.36,.016,a);c=mix(c,vTr*(.4+.6*dot(c,vec3(.5))+.2),clamp(o+l*.8,0.,1.)*.9);c=mix(c,vAc,m*.9);c=mix(c,vTr,z);c=mix(c,vAc*1.1,s*.85);c=mix(c,vTr*1.1,t);}
  else if(k==10){float y=u.y,a=f*1.2;float L=dot(c,vec3(.5));vec2 q=vec2(fract(u.x/.022)-.5,fract(y/.022)-.5);float d=abs(q.x)+abs(q.y);float body=(1.-smoothstep(.20-a*30.,.20+a*30.,d))*step(.15,y);c=mix(c,c*1.35+vTr*.10,body*.55);
   float g=0.;if(y<.15){float tx=abs(fract(u.x/.030)-.5)*2.;g=max(g,ln(y-.006,.0045,a));g=max(g,ln(y-.024,.0018,a));g=max(g,ln(y-.092,.0020,a));g=max(g,ln(y-.142,.0030,a));g=max(g,(1.-smoothstep(-a,a,y-.100-.036*(1.-tx)))*step(.0975,y));vec2 r=vec2((fract(u.x/.045)-.5)*.045,y-.058);float dm=abs(r.x)+abs(r.y);g=max(g,ln(dm-.0215,.0022,a));g=max(g,1.-smoothstep(.009-a,.009+a,dm));g=max(g,ln(dm-.030,.0011,a));c*=.72;}
   c=mix(c,vTr*(.35+1.1*L),g*.95);gR=.55;}
  else if(k==11){float t=sin((u.x+u.y)*2600.)*.5+.5;c*=mix(1.,.80+.36*t,1.-smoothstep(.0004,.0014,f));c*=.90+.20*n1(u*26.);}
  else if(k==12){vec2 q=u*210.;float a=sin(q.x)*sin(q.y);c*=mix(1.,.78+.30*smoothstep(-.6,.6,a),1.-smoothstep(.002,.007,f));c*=.93+.14*n1(u*60.);gR=.8;}
  else if(k==13){c*=mix(1.,.86+.22*(.5+.5*sin(u.x*1100.)),1.-smoothstep(.0012,.0035,f));}
  else if(k==14){vec2 g=u/.060;vec2 i=floor(g);float a=f/.060*1.6;for(int n=0;n<2;n++){vec2 g2=g+float(n)*vec2(.5,.37);vec2 i2=floor(g2);float r=h1(i2+float(n)*7.);vec2 q=fract(g2)-.5-(vec2(r,fract(r*7.3))-.5)*.34;float an=r*6.28;q=mat2(cos(an),sin(an),-sin(an),cos(an))*q;float s=.20+.13*fract(r*3.7);float lf=ell(q,vec2(s*1.15,.02),vec2(s*.62,s*.24),.10+a*3.)+ell(q,vec2(-s*.8,s*.8),vec2(s*.24,s*.5),.10+a*3.);c=mix(c,c*vec3(.42,.58,.46),clamp(lf,0.,1.)*.85);float o=flw(q,5.,s,a);vec3 fc=r<.5?vAc:vTr;c=mix(c,fc*(1.12-.5*length(q)/s),o);c=mix(c,vec3(.95,.72,.22),1.-smoothstep(.055-a,.055+a,length(q)));}}
  else if(k==21||k==22){float a=fw.x*1.2,s=S_(.05+a,.05-a,abs(abs(u.x)-.70))*S_(.0009+fw.y,.0009-fw.y,abs(abs(fract(u.y/.0062)-.5)*.0062)-.0017+.0009);float v=1.-smoothstep(.0009,.0030,fw.y);c*=1.-.16*v*S_(.12,.0,abs(abs(u.x)-.70));c=mix(c,min(vec3(1.),c*1.5+.10),s*v);gH=(1.-S_(.75,1.,abs(u.x)))*.5+s*v*.5;if(k==22)gR=.52;w*=float(k==21);}
  else if(k==23||k==25){float d=min(u.x,u.y),l=u.x<u.y?u.y:u.x,v=1.-smoothstep(.0009,.0030,f);if(k==25){float t=sin((u.x+u.y)*2600.)*.5+.5;c*=mix(1.,.80+.36*t,1.-smoothstep(.0004,.0014,f));}float s=S_(.0009+f,.0009-f*.5,abs(d-.0095))*S_(.0030,.0022,abs(fract(l/.0075)-.5)*.0075);c*=1.-.14*v*S_(.004,.0,abs(d-.0095));c=mix(c,min(vec3(1.),c*1.45+.08),s*v);c*=1.-.10*S_(.006,.0,d);gH=S_(0.,.010,d)*.6;}
  else if(k==18){c=mix(c,vTr*(.4+.6*c),ln((fract(u.x/.016)-.5)*.016,.0009,f)*.7);}
  else if(k==19){vec2 g=u/.026;g.x+=step(1.,mod(g.y,2.))*.5;vec2 q=fract(g)-.5;c=mix(c,vec3(.95,.92,.85),(1.-smoothstep(.20-f*50.,.20+f*50.,length(q)))*.9);}
  float wv=.5+.5*sin(u.x*3300.)*sin(u.y*3300.),w2=1.-smoothstep(.0002,.0008,f);if(k!=22)c*=mix(1.,.92+.16*wv,w2);c*=.94+.12*n1(u*19.+vPp.z*7.);
 }return c;}`;
export function folkMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ name: 'people', side: THREE.DoubleSide, roughness: .8, metalness: 0 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <beginnormal_vertex>', 'mat4 S_=sk_();vec3 objectNormal=normalize(mat3(S_)*normal);')
      .replace('#include <begin_vertex>', `vec3 p0=position;float sw=aB.w/252.;if(sw>.003){float mv=texelFetch(uFolk,ivec2(${NJ * 3 + TI},int(aU.w+.5)),0).w;p0.x+=mv*sw*.055;p0.z+=mv*sw*.022*sin(position.x*9.+position.y*7.);}vec3 transformed=(S_*vec4(p0,1.)).xyz;{int r=int(aU.w+.5);vec3 c=pow(aC.rgb/255.*1.6,vec3(2.2));int s=int(aC.a+.5);if(s>0)c*=texelFetch(uFolk,ivec2(${NJ * 3 - 1}+s,r),0).rgb;vCo=c;vAc=texelFetch(uFolk,ivec2(${NJ * 3 + 4},r),0).rgb;vTr=texelFetch(uFolk,ivec2(${NJ * 3 + 5},r),0).rgb;vU=aU.xy*.001;vKi=int(aU.z+.5);vRo=r;if(vKi==20)vAc=texelFetch(uFolk,ivec2(${NJ * 3 + 3},r),0).rgb;vPp=position;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <color_fragment>', 'diffuseColor.rgb=folk(vCo);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=gS;material.specularF90*=gS;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uFine>.5&&gH>0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dd=dot(sx,r1);normal=normalize(abs(dd)*normal-sign(dd)*(dFdx(gH)*r1+dFdy(gH)*r2)*.0008);}`)
      .replace('#include <opaque_fragment>', 'float rim_=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=rim_*gF*gC*(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*.45);\n#include <opaque_fragment>').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*gE;'); };
  m.customProgramCacheKey = () => 'people'; return m;
}

// ---- one mesh for everybody ----
const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere(), HERO = 11000;
export class Crowd {
  constructor(scene, o = {}) { this.scene = scene; this.lite = !!o.lite; this.data = new Float32Array(CAP * ROW * 4); this.tex = new THREE.DataTexture(this.data, ROW, CAP, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.u = { uFolk: { value: this.tex }, uFine: { value: o.lite ? 0 : 1 } }; this.cast = o.cast || null; this.sets = null; this.key = ''; listeners.add(() => { this.key = ''; this.hero?.fill(null); }); this.heroes = o.heroes || (this.lite ? 2 : 3); this.stats = {}; }
  build(n) { // room for n corners beyond the hero places
    const N = this.room = n + HERO * this.heroes; this.free = HERO * this.heroes; this.at = new Map(); this.rows = new Map(); this.hero = Array(this.heroes).fill(null); this.key = '';
    this.A = { P: [new Float32Array(N * 3), 3, 'position'], N: [new Int8Array(N * 4), 4, 'normal', true], C: [new Uint8Array(N * 4), 4, 'aC'], B: [new Uint8Array(N * 4), 4, 'aB'], U: [new Int16Array(N * 4), 4, 'aU'] };
    for (const s of this.sets || []) { s.m.removeFromParent(); s.g.dispose(); } const a = {}; for (const k in this.A) { const [r, size, name, norm] = this.A[k], q = a[name] = this.A[k][4] = new THREE.BufferAttribute(r, size, !!norm); q.setUsage(THREE.DynamicDrawUsage); }
    this.mat ||= folkMaterial(this.u); if (!this.dm) { const dm = this.dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', 'vec3 transformed=(sk_()*vec4(position,1.)).xyz;'); }; dm.customProgramCacheKey = () => 'peopleshadow'; }
    this.sets = [0, 1].map(i => { const g = new THREE.BufferGeometry(); for (const k in a) g.setAttribute(k, a[k]); const ix = new THREE.BufferAttribute(new Uint32Array(i ? 45000 : 150000), 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); const m = new THREE.Mesh(g, this.mat); m.name = i ? 'people shadow' : 'people'; m.frustumCulled = false; m.receiveShadow = !i; m.castShadow = !!i; m.customDepthMaterial = this.dm; m.layers.set(1); const s = { m, g, ix, n: 0 }; if (i) { m.onBeforeShadow = () => g.setDrawRange(0, s.n); m.onBeforeRender = () => g.setDrawRange(0, 0); } this.scene.add(m); return s; });
  }
  put(p, l, at) { // copies version l of a person to corner at
    const row = this.rows.get(p), I = []; let o = at; for (const { q, s, o: c, fit, all } of p.parts) { const v = (q[l] || q[1]).get(); for (const k in this.A) this.A[k][0].set(v[k], o * this.A[k][1]); if (all) { const P = this.A.P[0]; for (let i = o * 3, e = i + v.n * 3; i < e; i += 3) { P[i] *= all[0]; P[i + 1] *= P[i + 1] < .1 ? 1 : all[1]; P[i + 2] *= all[0]; } }
      if (c) { const P = this.A.P[0]; for (let i = o * 3, e = i + v.n * 3; i < e; i += 3) { P[i] = P[i] * s * (fit ? fit[0] : 1) + c[0]; P[i + 1] = P[i + 1] * s + c[1]; P[i + 2] = P[i + 2] * s * (fit ? fit[1] : 1) + c[2]; } } const u = this.A.U[0]; for (let i = o * 4 + 3, e = (o + v.n) * 4; i < e; i += 4) u[i] = row; const ix = new Uint32Array(v.ni); for (let i = 0; i < v.ni; i++) ix[i] = v.i[i] + o; I.push(ix); o += v.n; }
    for (const k in this.A) { const a = this.A[k][4]; a.addUpdateRange(at * a.itemSize, (o - at) * a.itemSize); a.needsUpdate = true; } return { I, n: o - at };
  }
  add(s, ix, at) { if (at + ix.length > s.ix.array.length) { const o = s.ix.array; s.ix = new THREE.BufferAttribute(new Uint32Array(Math.ceil((at + ix.length) * 1.5)), 1); s.ix.array.set(o.subarray(0, at)); s.ix.setUsage(THREE.DynamicDrawUsage); s.g.setIndex(s.ix); } s.ix.array.set(ix, at); return at + ix.length; }
  size(p, l) { let n = 0; for (const { q } of p.parts) n += (q[l] || q[1]).n; return n; }
  // looks who is in view and which version each one needs; the corners are copied once, afterwards only the short list of triangles changes
  sync(people, cam, focus) {
    if (!people.length || !DATA) return; const L = this.list ||= []; let n = 0; cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const ox = Math.round(focus.x), oy = Math.round(focus.y), oz = Math.round(focus.z), zoom = 1 / Math.tan(cam.fov * Math.PI / 360) / 1.9;
    for (const p of people) { if (!p.root.visible || p.shown === false) { p.lod = -1; continue; } const e = p.root.matrixWorld.elements; _s.center.set(e[12], e[13] + .85, e[14]); _s.radius = 1.7; const d = _s.center.distanceTo(cam.position) / zoom, sees = _f.intersectsSphere(_s), casts = this.cast ? this.cast(e[12] - focus.x, e[13] + .85 - focus.y, e[14] - focus.z, 1) : d < 22; if (!sees && !casts) { p.lod = -1; continue; } p.dist = d; p.sees = sees; p.casts = casts; L[n++] = p; } L.length = n; L.sort((a, b) => a.dist - b.dist);
    if (!this.sets) this.build(60000); const near = this.lite ? 5.2 : 7.5, mid = this.lite ? 9.5 : 16; let h = 0; // a version is kept a little longer than it is taken, so nobody flickers between two
    if (this.rows.size + n > CAP) { for (const p of this.rows.keys()) if (!L.includes(p)) { this.build(this.room - HERO * this.heroes); break; } } // new place: start again
    for (let i = 0; i < n; i++) { const p = L[i], o = p.lod ?? -1; let l = this.force != null ? this.force : p.sees ? (h < this.heroes && p.dist < near * (o === 0 ? 1.12 : 1) ? 0 : p.dist < mid * (o >= 0 && o < 2 ? 1.1 : 1) ? 1 : 2) : 3; if (l === 0) h++; p.lod = l; if (!this.rows.has(p)) { if (this.rows.size >= CAP) { p.lod = -1; continue; } this.rows.set(p, this.rows.size); } }
    let key = ''; for (let i = 0; i < n; i++) if (L[i].lod >= 0) key += this.rows.get(L[i]) + (L[i].casts ? 'abcd' : 'ABCD')[L[i].lod];
    if (key !== this.key) { this.key = key; let a = 0, b = 0;
      for (let turn = 0; turn < 2; turn++) { let full = false; a = b = 0; // the second turn only when the room was too small
        for (let i = 0; i < n && !full; i++) { const p = L[i], l = p.lod; if (l < 0) continue;
          const get = v => { let q = this.at.get(p); if (!q) this.at.set(p, q = []); if (q[v]) return q[v]; const c = this.size(p, v); if (this.free + c > this.room) { full = true; return null; } q[v] = this.put(p, v, this.free); this.free += c; return q[v]; };
          let g = null; if (l === 0) { let k = this.hero.findIndex(x => x && x.p === p); if (k < 0) { k = this.hero.findIndex(x => !x || x.p.lod !== 0 || !L.includes(x.p)); this.hero[k] = { p, g: this.put(p, 0, k * HERO) }; } g = this.hero[k].g; } else if (l < 3) g = get(l);
          if (g) for (const ix of g.I) a = this.add(this.sets[0], ix, a); if (p.casts && !full) { const c = get(2); if (c) for (const ix of c.I) b = this.add(this.sets[1], ix, b); } }
        if (!full) break; const rows = this.rows; this.build(this.room * 2); this.rows = rows; this.key = key; }
      for (const [i, c] of [[0, a], [1, b]]) { const s = this.sets[i]; s.n = c; s.ix.clearUpdateRanges(); s.ix.addUpdateRange(0, c); s.ix.needsUpdate = true; if (!i) s.g.setDrawRange(0, c); s.m.visible = c > 0; } this.stats = { tris: a / 3, shadow: b / 3, people: n }; }
    if (!n) return; const D = this.data; for (let i = 0; i < n; i++) if (L[i].lod >= 0) L[i].write(D, this.rows.get(L[i]) * ROW * 4, ox, oy, oz); this.tex.needsUpdate = true; for (const s of this.sets) { s.m.position.set(ox, oy, oz); s.m.updateMatrixWorld(true); }
  }
}

// ---- a person ----
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turn = a => Math.atan2(sin(a), cos(a));
class Joint { constructor(x, y, z) { this.position = new THREE.Vector3(x, y, z); this.rotation = new THREE.Euler(); this.scale = new THREE.Vector3(1, 1, 1); this.visible = true; } }
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
let count = 0;
export class Person {
  constructor(look = {}) {
    const seed = this.seed = look.seed ?? count++, pick = (a, k) => Array.isArray(a) ? a[hash(seed + '-' + k) % a.length] : a; const D = DATA, job = look.job || 'folk', J = D.jobs[pick(D.jobs[job] ? job : 'folk', 'j')], V = J.of ? D.jobs[pick(J.of, 'of')] : J, g = k => look[k] ?? V[k] ?? J[k];
    this.job = job; this.root = new THREE.Group(); this.root.name = 'person'; const body = pick(g('body'), 'b'), B = D.bodies[body], kin = D.builds[B].fem > .5 ? 'w' : 'm', who = pick(g('face') || D.faces[kin], 'f'), F = D.people[who], face = F.shape, hair = pick(g('hairdo') || D.hairs[kin], 'h'); const [wx, hy] = (() => { const q = F.size, r = hash(seed + 'w') % 100 / 100; return [(look.wide || 1) * q[0] * (.95 + .13 * r), (look.tall || 1) * q[1] * (.97 + .06 * ((r * 7.3) % 1))]; })();
    const H = look.hands || V.hands || ['relax', 'relax'], b = D.builds[B], jt = b.joints.map(([x, y, z]) => [x * wx, y * hy, z * wx]), part = (n, s, o) => { const q = pieces.get(n); if (!q) throw new Error('no piece ' + n); return { q, s, o }; };
    this.parts = [{ ...part('b_' + body, 1, null), all: [wx, hy] }, part('f_' + face, b.head, jt[2]), { ...part('h_' + hair, b.head, jt[2]), fit: F.fit }, part('g_' + H[0] + 'L', b.hand, jt[5]), part('g_' + H[1] + 'R', b.hand, jt[8]), ...[...(look.props || V.props || []), ...(F.wears ? [F.wears] : [])].map(n => { const p = part('p_' + n, 1, null); const j = p.q[2].get().B[0]; p.o = j === 1 ? [jt[1][0], jt[1][1], jt[1][2] + (wx - 1) * .13] : jt[j]; if (j === 2) p.s = b.head; return p; })];
    const T = { shirt: '#ffffff', pants: '#2b3440', skin: '#c08457', hair: '#1d1310', accent: '#c9402f', trim: '#d9a441' }; this.who = who; this.f = Float32Array.from(F.f); this.tint = SLOT.map(k => new THREE.Color(pick(!look[k] && F[k] ? F[k] : look[k] && (!V.own?.includes(k) || look.force) ? look[k] : V.tint?.[k] ?? look[k] ?? T[k], k)));
    this.k = (look.size || 1) * b.k * (1 + ((hash(seed + 'k') % 100) / 100 - .5) * .05); this.root.scale.setScalar(1); this.b = b; this.abs = jt; this.J = JN.map((n, i) => { const [x, y, z] = jt[i], u = UP[i] < 0 ? [0, 0, 0] : jt[UP[i]]; return new Joint(x - u[0], y - u[1], z - u[2]); }); this.p = {}; JN.forEach((n, i) => { this.p[n] = this.J[i]; }); 
    this.off = (hash(seed + 'o') % 1000) / 1000 * 40; this.route = null; this.wai = 0; this.home = 0; this.act = look.act || V.act || J.act || 'idle'; this.blink = 0; this.next = 1 + this.off % 3; this.talk = 0; this.look = 0; this.nod = 0; this.chat = 0; this.mouth = 0; this.brow = 0; this.gaze = 0; this.sway_ = 0; this.swv = 0; this.lx = 0; this.glad = 0; this.want = new Float32Array(NJ * 3); this.hipy = 0; this.sway = this.off % 2 > 1 ? 1 : -1; this.first = true; this.W = new Float64Array(NJ * 12); this.hold = V.hold || J.hold || 0; this.lift = look.lift ?? V.lift ?? 0;
  }
  // joints -> rows of three texels each, relative to (ox, oy, oz)
  write(D, o, ox, oy, oz) {
    const M = this.W, J = this.J, e = this.root.matrixWorld.elements, k = this.k, up = this.route ? 0 : this.lift;
    for (let i = 0; i < NJ; i++) { const j = J[i], r = j.rotation, a = cos(r.x), b = sin(r.x), c = cos(r.y), d = sin(r.y), f = cos(r.z), g = sin(r.z), s = j.scale.x; // Euler XYZ
      const r0 = c * f * s, r1 = -c * g * s, r2 = d * s, r3 = (a * g + b * f * d) * s, r4 = (a * f - b * g * d) * s, r5 = -b * c * s, r6 = (b * g - a * f * d) * s, r7 = (b * f + a * g * d) * s, r8 = a * c * s, p = j.position; let x = p.x, y = p.y, z = p.z; if (!i) y += this.hipy;
      const q = i * 12, u = UP[i] * 12; if (u < 0) { const A = e[0] * k, B = e[4] * k, C = e[8] * k, E = e[1] * k, F = e[5] * k, G = e[9] * k, H = e[2] * k, I = e[6] * k, K = e[10] * k; M[q] = A * r0 + B * r3 + C * r6; M[q + 1] = A * r1 + B * r4 + C * r7; M[q + 2] = A * r2 + B * r5 + C * r8; M[q + 3] = A * x + B * y + C * z + e[12] - ox; M[q + 4] = E * r0 + F * r3 + G * r6; M[q + 5] = E * r1 + F * r4 + G * r7; M[q + 6] = E * r2 + F * r5 + G * r8; M[q + 7] = E * x + F * y + G * z + e[13] + up - oy; M[q + 8] = H * r0 + I * r3 + K * r6; M[q + 9] = H * r1 + I * r4 + K * r7; M[q + 10] = H * r2 + I * r5 + K * r8; M[q + 11] = H * x + I * y + K * z + e[14] - oz; }
      else for (let n = 0; n < 12; n += 4) { const A = M[u + n], B = M[u + n + 1], C = M[u + n + 2]; M[q + n] = A * r0 + B * r3 + C * r6; M[q + n + 1] = A * r1 + B * r4 + C * r7; M[q + n + 2] = A * r2 + B * r5 + C * r8; M[q + n + 3] = A * x + B * y + C * z + M[u + n + 3]; } }
    for (let i = 0; i < NJ; i++) { const a = this.abs[i]; for (let n = 0; n < 12; n += 4) { const q = i * 12 + n, A = M[q], B = M[q + 1], C = M[q + 2]; D[o++] = A; D[o++] = B; D[o++] = C; D[o++] = M[q + 3] - A * a[0] - B * a[1] - C * a[2]; } } // the corners stand where the joints stood at rest
    for (const c of this.tint) { D[o++] = c.r; D[o++] = c.g; D[o++] = c.b; o++; } D[o] = Math.max(this.blink, this.glad > 0 ? 1 : 0); D[o + 1] = this.mouth; D[o + 2] = this.brow; D[o + 3] = this.sway_; o += 4; const f = this.f; for (let i = 0; i < 28; i++) D[o++] = f[i]; D[o - 5] = this.gaze;
  }
  set(j, x, y, z) { const w = this.want; w[j * 3] = x; w[j * 3 + 1] = y; w[j * 3 + 2] = z; }
  // near: the bears' place in the space of the root's parent when they stand close, else null
  update(dt, t, near) {
    const s = this.off, r = this.root, T = t + s, w = this.want, br = sin(T * 1.55), sh = sin(T * .31) * .8 + sin(T * .13 + 2) * .4; let act = this.act, spd = 9, walk = false; w.fill(0); this.hipy = 0;
    this.next -= dt; if (this.next < 0) this.next = 1.6 + 3.4 * Math.abs(sin(T * 12.9)); this.blink = this.next < .16 ? Math.min(1, 1.6 - Math.abs(this.next - .08) / .05) : 0; if (this.blink < 0) this.blink = 0; this.glad = Math.max(0, this.glad - dt); const say = near && this.chat > 0 && !(this.wai > 0); this.mouth += ((say ? Math.max(0, sin(T * 11) * .55 + sin(T * 6.3) * .45) * .95 : this.dance || this.glad > 0 ? .8 : 0) - this.mouth) * Math.min(1, dt * 18); this.brow += ((say ? .0022 * sin(T * 1.9) + .0015 : near ? .0018 : 0) - this.brow) * Math.min(1, dt * 5);
    if (this.route) {
      const R = this.route, [x0, x1, sp] = R; r.position.x += sp * dt; if (r.position.x > x1 || r.position.x < x0) { R[2] *= -1; r.position.x = clamp(r.position.x, x0, x1); } r.rotation.y += turn((R[2] > 0 ? Math.PI / 2 : -Math.PI / 2) - r.rotation.y) * Math.min(1, dt * 5); walk = true; spd = 20;
      const ph = T * (2.6 + Math.abs(sp) * 2.0) / Math.sqrt(this.k), a = sin(ph), A = clamp(Math.abs(sp) * .36, .22, .46), kn = q => Math.max(0, q); this.hipy = (Math.abs(cos(ph)) - .6) * .018;
      this.set(0, .02, a * .07, a * .015); this.set(1, .03 + br * .008, -a * .13, -a * .015); this.set(2, -.02, a * .05, 0); this.set(9, -a * A - .04, 0, .02); this.set(11, a * A - .04, 0, -.02); this.set(10, .10 + .75 * A / .4 * kn(cos(ph)), 0, 0); this.set(12, .10 + .75 * A / .4 * kn(-cos(ph)), 0, 0);
      this.set(3, a * A * .95 + .05, 0, .06); this.set(6, -a * A * .95 + .05, 0, -.06); this.set(4, -.42 - .18 * a, 0, 0); this.set(7, -.42 + .18 * a, 0, 0);
    } else { // standing: the weight on one leg, breathing, looking about
      const d = this.sway * (.8 + .5 * sh); this.set(0, 0, .05 * d, .030 * d); this.set(1, .02 + br * .012, -.05 * d, -.046 * d); this.set(2, .02 - br * .012, sin(T * .37) * .30 * (near ? .2 : 1), .02 * d); this.set(9, -.05 * Math.max(0, d), .13, .015 - .030 * d); this.set(11, -.05 * Math.max(0, -d), -.13, -.015 - .030 * d); this.set(10, .12 * Math.max(0, d), 0, 0); this.set(12, .12 * Math.max(0, -d), 0, 0);
      this.set(3, .05 + br * .010, 0, .065 + br * .012); this.set(6, .05 + br * .010, 0, -.065 - br * .012); this.set(4, -.30, 0, -.04); this.set(7, -.30, 0, .04);
    }
    if (this.dance) act = 'party'; const hi = this.wai > 0; if (hi) { this.wai -= dt; act = 'wai'; spd = 11; if (near) this.chat = 9; if (this.wai < .5) this.glad = .9; } else if (this.chat > 0) { this.chat = near ? this.chat - dt : 0; if (CHATS.has(act)) act = 'talk'; } if (ACT[act]) ACT[act](this, T, br, walk); else if (this.hold && !walk) ACT.hold(this, T, br, walk);
    let hy = 0, hx = 0; if (near) { let d = turn(Math.atan2(near.x - r.position.x, near.z - r.position.z) - r.rotation.y); const lim = this.still ? 9 : .5; if (Math.abs(d) > lim) r.rotation.y += (d - Math.sign(d) * lim * .8) * Math.min(1, dt * 3); hy = clamp(d, -.95, .95) - w[4] - w[1]; hx = .10; this.talk = Math.min(1, this.talk + dt * 2); } else { this.talk = Math.max(0, this.talk - dt); if (!this.still && !walk && this.turned !== false && Math.abs(turn(this.home - r.rotation.y)) > .02) r.rotation.y += turn(this.home - r.rotation.y) * Math.min(1, dt * 1.2); }
    this.look += (hy - this.look) * Math.min(1, dt * 6); this.nod += (hx - this.nod) * Math.min(1, dt * 6); if (near) w[7] *= .2; if (!hi) { w[7] += this.look * .8; w[4] += this.look * .2; w[6] += this.nod; }
    // the eyes go first, the head follows; now and then a glance elsewhere
    const seek = near ? clamp((hy - this.look) * 1.1, -1, 1) * .22 + .05 * sin(T * .9) : (sin(T * .83) > .55 ? .20 : sin(T * .61 + 1) < -.62 ? -.20 : 0); this.gaze += (seek - this.gaze) * Math.min(1, dt * 14);
    // a spring for ribbons, earrings, towels and plaits, moved by the turns of body and head
    const q0 = this.J[0].rotation._y + this.J[1].rotation._z * 3 + r.rotation.y + this.J[2].rotation._y * .6, push = clamp((q0 - this.lx) / Math.max(.001, dt), -4, 4); this.lx = q0; if (!this.first && dt < .1) { this.swv += (-this.sway_ * 46 - this.swv * 5.2 - push * 5 + (walk ? 5 * sin(T * 6) : .7 * sin(T * 1.3))) * dt; this.sway_ = clamp(this.sway_ + this.swv * dt, -1, 1); }
    const e = this.first ? 1 : Math.min(1, dt * spd); this.first = false; for (let i = 0; i < NJ; i++) { const q = this.J[i].rotation; q._x += (w[i * 3] - q._x) * e; q._y += (w[i * 3 + 1] - q._y) * e; q._z += (w[i * 3 + 2] - q._z) * e; }
  }
}
// ---- what they do. Arms: x negative = forwards and up; the lower arm bends with x negative ----
const CHATS = new Set(['idle', 'back', 'arms', 'desk', 'present', 'strap', 'clip', 'phone']);
// poses of arm, lower arm and hand for the left side, found with folk/ik.py
const P3 = { photo: [-1.13, -.43, -.10, -1.89, 0, -.32, .57, .62, .24], low: [-.23, 0, -.01, -1.45, 0, -.72, -.28, .09, .10], wai: [-.29, -.50, -.07, -1.65, 0, -.48, -.70, -.82, .57], bow: [-.61, -.48, -.11, -1.87, 0, -.54, -.08, -.50, .88], neck: [.09, .45, .22, -1.85, 0, -.11, .34, 1.18, -.98], strum: [-.17, -.44, .18, -1.21, 0, -.45, .09, -.07, -.60], write: [-.44, 0, .04, -1.50, 0, -.66, .45, -.89, -.37], phone: [-.27, 0, .03, -1.70, 0, -.57, -.90, .66, .21], cross: [-.42, -.06, -.15, -1.13, 0, -1.15, -.03, -.23, -.42], bless: [-.23, 0, -.02, -1.54, 0, -.85, -.46, .51, -.37], strap: [-.07, 0, .22, -2.06, 0, -.69, -1.21, .72, .23], eat: [-.93, -.39, .03, -1.90, 0, -.37, .72, 1.15, -.73], carry: [-.23, 0, .06, -1.11, 0, -.56, -.22, .5, -.11] };
const arm = (p, side, a, b, k = 0) => { const A = P3[a], B = P3[b || a], m = side ? -1 : 1, j = side ? 6 : 3; for (let i = 0; i < 3; i++) p.set(j + i, A[i * 3] + (B[i * 3] - A[i * 3]) * k, m * (A[i * 3 + 1] + (B[i * 3 + 1] - A[i * 3 + 1]) * k), m * (A[i * 3 + 2] + (B[i * 3 + 2] - A[i * 3 + 2]) * k)); };
const both = (p, a, b, k) => { arm(p, 0, a, b, k); arm(p, 1, a, b, k); };
const legs = (p, a = -1.5, k = 1.45) => { p.hipy = .90 / p.k - p.abs[9][1]; /* every place to sit was made for hips at .90 */ p.set(0, 0, 0, 0); p.set(9, a, .16, 0); p.set(11, a, -.16, 0); p.set(10, k, 0, 0); p.set(12, k, 0, 0); };
export const ACT = {
  hold(p, T, br) { p.set(6, -.12 + br * .015, 0, -.12); p.set(7, -.95 + br * .02, .15, .10); p.set(8, -.1, 0, 0); },
  wai(p, T) { const b = clamp(p.wai * 2, 0, 1); p.set(1, .05 + .12 * b, 0, 0); p.set(2, .10 + .26 * b, 0, 0); both(p, 'wai', 'bow', b); },
  stir(p, T, br) { const a = T * 3.4; p.set(1, .14 + .02 * sin(a), .10 * sin(a), 0); p.set(2, .22, -.05 - .06 * sin(T * .5), 0); p.set(6, -.62 + .13 * sin(a), 0, -.16 + .10 * cos(a)); p.set(7, -.85 + .12 * cos(a), .1, .22); p.set(8, .15 + .1 * sin(a), 0, 0); p.set(3, -.35, 0, .10); p.set(4, -1.05, 0, -.25); },
  chop(p, T) { const c = Math.pow(Math.abs(sin(T * 5.2)), .6), on = sin(T * .55) > -.5 ? 1 : 0; p.set(1, .20, 0, 0); p.set(2, .30, 0, 0); p.set(6, -.42, 0, -.06); p.set(7, -1.10 - .32 * c * on, .1, .25); p.set(8, .2 + .2 * c * on, 0, 0); p.set(3, -.45, 0, .04); p.set(4, -1.0, 0, -.40); },
  fan(p, T) { p.set(1, .12, .06, 0); p.set(2, .16, 0, 0); p.set(6, -.48, 0, -.10); p.set(7, -1.05, .1 + .10 * sin(T * 7), .15 + .32 * sin(T * 7)); p.set(8, 0, 0, .25 * sin(T * 7 - .7)); p.set(3, -.10, 0, .10); p.set(4, -.8, 0, -.3); },
  sweep(p, T) { const a = sin(T * 2.1); p.set(0, 0, a * .10, 0); p.set(1, .24, a * .22, 0); p.set(2, .18, -a * .15, 0); p.set(3, -.55 + a * .10, 0, -.10 + a * .12); p.set(4, -1.00, 0, -.55); p.set(6, -.60 + a * .12, 0, .05 + a * .16); p.set(7, -.55, 0, .30); p.set(8, .75, 0, 0); },
  wave(p, T) { p.set(6, -.35, 0, -.55); p.set(7, -2.05, 0, .10 + .38 * sin(T * 7)); p.set(2, -.03, 0, -.08); },
  photo(p, T) { const u = clamp(sin(T * .45) * 2.2 + .9, 0, 1); both(p, 'low', 'photo', u); p.set(2, .20 * (1 - u) + .02, 0, 0); },
  phone(p, T) { arm(p, 1, 'phone'); p.set(2, .30 + .03 * sin(T * .8), -.12, .03); p.set(1, .05, 0, 0); },
  play(p, T) { arm(p, 0, 'neck'); arm(p, 1, 'strum'); p.want[7 * 3] += .10 * sin(T * 8.4); p.want[7 * 3 + 2] += .10 * sin(T * 8.4); p.want[5 * 3] += .08 * sin(T * 1.7); p.set(2, .14 + .05 * sin(T * 4.2), .20, .08 + .05 * sin(T * 2.1)); p.set(0, 0, 0, .03 * sin(T * 2.1)); },
  sit(p, T, br) { legs(p); p.set(3, -.42 + br * .01, 0, .05); p.set(4, -.75, 0, -.25); p.set(6, -.42 + br * .01, 0, -.05); p.set(7, -.75, 0, .25); },
  eat(p, T) { legs(p); const a = Math.max(0, sin(T * 1.25)), b = a * a * (3 - 2 * a); p.set(1, .12, 0, 0); arm(p, 1, 'low', 'eat', b); p.set(3, -.45, 0, .06); p.set(4, -.95, 0, -.30); p.set(2, .20 - .10 * b, .12 * sin(T * .4) * (1 - b), 0); },
  cookSit(p, T, br) { ACT.stir(p, T, br); legs(p); },
  drive(p, T) { legs(p, -1.45, 1.2); const a = .05 * sin(T * .9); p.set(3, -.85 + a, 0, 0); p.set(4, -.72, 0, -.12); p.set(6, -.85 - a, 0, 0); p.set(7, -.72, 0, .12); p.set(1, .04, a, 0); },
  row(p, T) { const a = sin(T * 2.0), b = cos(T * 2.0); legs(p, -1.3, 1.3); p.set(1, .16 + .10 * a, .20, 0); p.set(3, -.62 + .20 * a, 0, -.12); p.set(4, -1.10 - .15 * b, 0, -.50); p.set(6, -.55 + .24 * a, 0, -.12); p.set(7, -.55 - .15 * b, 0, .10); p.set(8, .55 + .25 * b, 0, 0); },
  massage(p, T) { const a = sin(T * 2.2), b = sin(T * 2.2 + 1.5); p.set(1, .42 + .04 * a, 0, 0); p.set(2, .15, 0, 0); p.set(3, -1.05 + .10 * a, 0, -.04); p.set(4, -.28 - .16 * a, 0, -.10); p.set(6, -1.05 + .10 * b, 0, .04); p.set(7, -.28 - .16 * b, 0, .10); },
  serve(p, T, br, walk) { p.set(3, -.35, 0, .16); p.set(4, -1.95 + br * .02, 0, .12); p.set(5, -.80, 0, -.12); if (!walk) { p.set(6, .62, 0, -.14); p.set(7, -.30, 0, .72); } },
  carry(p, T, br, walk) { p.set(3, -.42 + br * .01, 0, .04); p.set(4, -1.22, 0, -.40); p.set(6, -.42 + br * .01, 0, -.04); p.set(7, -1.22, 0, .40); },
  desk(p, T, br) { const g = Math.max(0, sin(T * .7)) * (.6 + .4 * sin(T * 3)); p.set(3, -.48, 0, .02); p.set(4, -1.0 + .06 * sin(T * 6) * (1 - g), 0, -.42); p.set(6, -.48 - .12 * g, 0, -.02); p.set(7, -1.0 - .35 * g + .06 * sin(T * 6.6) * (1 - g), 0, .42 - .5 * g); p.set(1, .05, 0, 0); },
  talk(p, T, br) { const a = sin(T * 1.7) * .5 + .5, b = sin(T * 1.1 + 2) * .5 + .5; p.set(6, -.32 - .15 * a, 0, -.10); p.set(7, -1.05 - .35 * a, .1, .10 - .25 * a); p.set(3, -.22 - .12 * b, 0, .10); p.set(4, -.85 - .35 * b, 0, -.10 + .2 * b); p.set(8, 0, 0, -.2 + .4 * a); p.set(2, .03 + .05 * sin(T * 2.3), .10 * sin(T * .9), .04 * sin(T * 1.3)); },
  shake(p, T) { const on = sin(T * .5) > -.2, a = on ? sin(T * 15) : 0; p.set(6, -.75 + .05 * a, 0, -.12); p.set(7, -1.55 + .16 * a, 0, .25); p.set(8, 0, 0, .1 * a); p.set(3, -.40, 0, .05); p.set(4, -1.05, 0, -.45); p.set(1, 0, .04 * a, 0); },
  clip(p, T, br) { p.set(3, -.35, 0, .05); p.set(4, -1.45, 0, -.45); p.set(2, .24 + .05 * sin(T * .6), .10, 0); arm(p, 1, 'write'); p.want[7 * 3 + 2] += .03 * sin(T * 5); },
  flag(p, T, br, walk) { p.set(6, -.30, 0, -.16); p.set(7, -2.05 + .05 * sin(T * 1.3), 0, -.10 + .08 * sin(T * 1.9)); p.set(8, 1.0, 0, 0); if (!walk) { p.set(3, -.15, 0, .12); p.set(4, -.8, 0, .1); } },
  cane(p, T, br, walk) { p.set(1, .10 + br * .01, 0, 0); p.set(6, -.42, 0, -.10); p.set(7, -.30, 0, .02); p.set(8, .70, 0, 0); if (!walk) { p.set(3, .28, 0, .06); p.set(4, -.55, 0, -.55); } },
  arms(p, T, br) { both(p, 'cross'); p.want[7 * 3] -= .12; p.want[6 * 3] -= .05; p.set(1, -.02 + br * .012, 0, 0); },
  back(p, T, br) { p.set(3, .38, 0, .10); p.set(4, -.55, 0, -.75); p.set(6, .38, 0, -.10); p.set(7, -.55, 0, .75); p.set(1, -.03 + br * .012, 0, 0); },
  strap(p, T, br) { both(p, 'strap'); p.want[4 * 3] += br * .01; },
  present(p, T, br) { p.set(6, -.42, 0, -.42 - .08 * sin(T * 1.2)); p.set(7, -1.0, 0, -.25); p.set(8, 0, 0, -.35); },
  bless(p, T, br) { arm(p, 1, 'bless'); p.set(3, -.10, 0, .05); p.set(4, -.95, 0, -.35); p.set(1, .01 + br * .01, 0, 0); },
  party(p, T) { const b = T * 6.7, a = sin(b); p.hipy = -.02 + .02 * Math.abs(a); p.set(0, 0, .10 * a, .07 * a); p.set(1, 0, -.12 * a, -.06 * a); p.set(2, .05, 0, .07 * a); p.set(3, -2.1 + .35 * a, 0, .25); p.set(4, -.75 - .3 * a, 0, 0); p.set(6, -2.1 - .35 * a, 0, -.25); p.set(7, -.75 + .3 * a, 0, 0); p.set(9, -.16 + .10 * a, .12, 0); p.set(11, -.16 - .10 * a, -.12, 0); p.set(10, .30 - .15 * a, 0, 0); p.set(12, .30 + .15 * a, 0, 0); },
  ram(p, T) { const a = sin(T * .9), b = sin(T * 1.8); p.hipy = -.045 - .015 * b; p.set(0, 0, .15 * a, .03 * a); p.set(1, -.02, -.10 * a, -.06 * a); p.set(2, .04, .20 * a, .12 * a); p.set(9, -.42, .30, .05); p.set(10, .55, 0, 0); p.set(11, -.36, -.35, -.05); p.set(12, .60, 0, 0); p.set(3, -.55 - .25 * a, 0, .95); p.set(4, -1.05, 0, .85 + .25 * b); p.set(5, 0, 0, .9); p.set(6, -.70 + .25 * a, 0, -.75); p.set(7, -1.35, 0, .30 - .25 * b); p.set(8, 0, 0, -.9); },
};
