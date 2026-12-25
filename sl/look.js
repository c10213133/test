import * as THREE from 'three';
// The painted look: one shared set of tileable brush-work pictures, painted by the graphics chip once at the start, and the few lines
// of shader that lay them over every surface. A pixel costs two reads and little arithmetic; the smaller copies of the pictures
// (mip levels) are calm and even, so all detail fades with distance by itself.
// Each picture: r = light and dark of the strokes (.5 = no change), g = hue (cool .. warm), b = accent (cracks, gaps, threads), a = where edges chip and dirt sits
export const LAYERS = ['macro', 'stone', 'plaster', 'wood', 'metal', 'roof', 'leaf', 'cloth', 'foil', 'mosaic', 'textile', 'earth', 'brick', 'thatch', 'concrete', 'noise', 'paving', 'planks', 'tiles', 'grass', 'porcelain', 'glazed', 'gilt'];
export const LAYER = Object.fromEntries(LAYERS.map((k, i) => [k, i]));
const PAINTER = `precision highp float;varying vec2 u;uniform float K;
float h1(vec2 p,float s){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+s*.3171);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 h4(vec2 p,float s){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)+s*.2137);q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float vn(vec2 p,vec2 n,float s){p*=n;vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h1(mod(i,n),s),h1(mod(i+vec2(1,0),n),s),f.x),mix(h1(mod(i+vec2(0,1),n),s),h1(mod(i+vec2(1,1),n),s),f.x),f.y);}
float fb(vec2 p,vec2 n,float s){return vn(p,n,s)*.5+vn(p,n*2.,s+1.)*.27+vn(p,n*4.,s+2.)*.15+vn(p,n*8.,s+3.)*.08;}
// overlapping dabs of a flat brush: x value, y hue, z streaks of the bristles, w how much paint
vec4 dabs(vec2 p,vec2 n,float s,float ang,float spread,vec2 size){vec2 g=p*n,i=floor(g),f=g-i;vec4 o=vec4(0.);float W=1e-4,C=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(float(x),float(y));vec2 id=mod(i+c,n);vec4 r=h4(id,s),r2=h4(id,s+9.);vec2 d=f-c-r.xy;float a=ang+(r.z-.5)*spread,ca=cos(a),sa=sin(a);d=vec2(ca*d.x+sa*d.y,ca*d.y-sa*d.x);d.y+=d.x*d.x*(r2.x-.5)*.5;
  vec2 e=abs(d)/(size*(.7+.5*r2.y));float br=vn(vec2(d.y*1.7+r2.z,d.x*.13+r2.w),vec2(9.,3.),s+3.);float m=smoothstep(1.,.72,e.y)*smoothstep(1.,.55,e.x+br*.42);float w=m*exp(r.w*7.);o+=vec4(r2.z,r2.w,br,0.)*w;W+=w;C=max(C,m);}
 return vec4(o.xyz/W,C);}
// distance to the nearest border between cells, x; y a number for the cell
vec2 cells(vec2 p,vec2 n,float s,float j){vec2 g=p*n,i=floor(g),f=g-i;float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(float(x),float(y));vec4 r=h4(mod(i+c,n),s);vec2 q=c+.5+(r.xy-.5)*j-f;float d=length(q);if(d<d1){d2=d1;d1=d;id=r.z;}else d2=min(d2,d);}return vec2(d2-d1,id);}
float crack(vec2 p,vec2 n,float s,float w){vec2 q=p+vec2(vn(p,n*3.,s+4.)-.5,vn(p,n*3.,s+5.)-.5)/n*.55+vec2(vn(p,n*9.,s+6.)-.5)/n*.12;float m=smoothstep(.52,.72,vn(p,n,s+7.));return (1.-smoothstep(w*.35,w,cells(q,n,s,1.).x))*m;}
float dots(vec2 p,vec2 n,float s,float k,float r){vec2 g=p*n,i=floor(g),f=g-i;vec4 q=h4(mod(i,n),s);vec2 d=f-.3-q.xy*.4;return step(q.z,k)*smoothstep(r,r*.6,length(d*vec2(1.,.8+q.w*.7))+(.5-vn(p,n*4.,s+2.))*r*.6);}
// one petal ring: x height of the petal under p, y its number; k petals between radius r0 and r1
vec2 petals(vec2 d,float k,float r0,float r1,float turn){float l=length(d),a=(atan(d.y,d.x)/6.28318+.5)*k+turn,i=floor(a),x=(fract(a)-.5)*2.;float t=(l-r0)/(r1-r0);float wd=.90*sqrt(clamp(1.-pow(abs(t*1.25-.62)*1.32,3.),0.,1.));float q=(1.-pow(abs(x)/max(wd,.02),2.6))*step(0.,t)*step(t,1.04);return vec2(sqrt(max(q,0.))*smoothstep(1.04,.86,t),mod(i,k));}
float leafy(vec2 d,float a,vec2 s){float c=cos(a),n=sin(a);d=vec2(c*d.x+n*d.y,c*d.y-n*d.x)/s;d.y+=d.x*d.x*.35-.12;float w=1.-d.x*d.x;return w<=0.?0.:sqrt(max(1.-d.y*d.y/(w*w),0.))*(1.-.35*smoothstep(.16,.0,abs(d.y)));}
// flowers and scrolls of broken porcelain: height, colour (0 green .. blue .. white .. pink .. 1 yellow), cover, heart
vec4 porc(vec2 p){float n=2.;vec2 g=p*vec2(4.,2.);float H=0.,C=.5,V=0.,hz=0.;float y2=p.y*2.,ro=floor(y2),r=y2-ro;
 // wide band: big flowers, plates in their middle, small ones and leaves between
 {vec2 q=vec2(p.x*4.,(r-.34)*2.);float i=floor(q.x);vec2 d=vec2(q.x-i-.5,q.y);float id=mod(i+ro*2.,4.);vec4 h=h4(vec2(id,ro),231.);float cA=id<1.?.72:id<2.?.98:id<3.?.24:.70,cB=id<1.?.98:id<2.?.70:id<3.?.98:.24;
  vec2 o=petals(d,10.,.17,.455,h.x),k=petals(d,8.,.085,.27,h.y);float pl=length(d);
  for(int s=0;s<4;s++){float sg=s<2?1.:-1.,su=mod(float(s),2.)*2.-1.;vec2 e=vec2(abs(d.x)-.5,d.y-sg*.40);float lf=leafy(vec2((d.x-su*.36),d.y-sg*.40),-su*sg*.8,vec2(.17,.075));if(lf*.7>H&&lf>.02){H=lf*.7;C=.04;V=1.;}}
  if(o.x>.05){H=.55+o.x*.4;C=cA;V=1.;if(o.x<.24)H=.2;}if(k.x>.05){H=.75+k.x*.45;C=cB;V=1.;if(k.x<.24)H=.45;}
  if(pl<.095){H=1.2-pl*2.;C=pl<.04?.98:pl<.062?.22:.5;V=1.;hz=pl<.04?1.:0.;}
  vec2 d2=vec2(abs(d.x)-.5,d.y);float l2=length(d2);vec2 k2=petals(d2,6.,.03,.105,.2);if(k2.x>.1&&H<.3){H=.4+k2.x*.4;C=.72;V=1.;}if(l2<.034){H=.9;C=.98;V=1.;hz=1.;}}
 // narrow band: a vine with leaves and buds
 {float v=(r-.835)*2.,x=p.x*4.,w=.085*sin(x*6.28318);float dv=abs(v-w);if(dv<.017&&r>.68&&r<.99){H=.6;C=.04;V=1.;}float i=floor(x*2.),f=x*2.-i-.5,s=mod(i,2.)*2.-1.;vec2 d=vec2(f*.5,v+s*.055);vec2 k=petals(d,6.,.025,.105,.0);float c=mod(i,4.);if(r>.68){if(k.x>.08){H=.5+k.x*.5;C=c<1.?.98:c<2.?.72:c<3.?.24:.5;V=1.;if(k.x<.26)H=.2;}if(length(d)<.03){H=1.;C=c<1.?.5:.98;V=1.;hz=1.;}
   for(int q=0;q<2;q++){float sg=float(q)*2.-1.;float lf=leafy(vec2(f*.5-sg*.165,v-s*.03),sg*s*.65,vec2(.085,.036));if(lf>.05&&H<.45){H=lf*.75;C=.04;V=1.;}}}}
 // strings of beads between the bands
 for(int s=0;s<2;s++){float yb=s<1?.665:.995;float dy=(r-yb);dy=dy-floor(dy+.5);vec2 d=vec2(fract(p.x*36.)-.5,dy*18.);float b=length(d);if(b<.46){H=.5+sqrt(max(.2116-b*b,0.))*1.1;C=mod(floor(p.x*36.),3.)<1.?.22:.5;V=.85;}else if(abs(d.y)<.62&&H<.3)H=-.1;}
 return vec4(H,C,V,hz);}
// carved flames and curls, gilded: height and how deep the ground lies
vec2 gild(vec2 p){vec2 g=p*vec2(3.,3.);float ro=floor(g.y);g.x+=mod(ro,2.)*.5*0.;vec2 i=floor(g),d=fract(g)-.5;float m=mod(i.x+i.y,2.)*2.-1.;d.x*=m;float l=length(d),a=atan(d.y,d.x)/6.28318;float H=0.;
 float arm=fract(log2(max(l,.01))*1.05+a),wd=abs(arm-.5)*2.;float cu=(1.-smoothstep(.34,.70,wd))*smoothstep(.40,.35,l);H=max(H,cu*(.65+.35*smoothstep(.45,.1,l)));if(l<.055)H=1.1-l*4.;vec2 fl=petals(d,11.,.345,.50,.3);H=max(H,fl.x*.62*smoothstep(.70,.46,wd+.0));
 for(int s=0;s<4;s++){float sx=mod(float(s),2.)*2.-1.,sy=s<2?1.:-1.;float f=leafy(d-vec2(sx*.43,sy*.36),sx*sy*.95,vec2(.17,.062));H=max(H,f*.85);f=leafy(d-vec2(sx*.31,sy*.45),sx*sy*.35,vec2(.13,.045));H=max(H,f*.75);}
 float fr=abs(fract(p.y*3.+.5)-.5);H=max(H,smoothstep(.030,.012,fr)*.9);vec2 bd=vec2(fract(p.x*30.)-.5,fr*10.);H=max(H,smoothstep(.46,.2,length(bd))*1.15);return vec2(H,1.-smoothstep(.05,.32,H));}
void main(){vec2 p=u;float R=.5,G=.5,B=0.,A=fb(p,vec2(6.),71.);
 vec4 a,b,c;
 if(K<.5){ // large drifts of colour, runs of rain water, where moss and dirt like to sit
  a=dabs(p,vec2(5.),1.,.5,2.2,vec2(.95,.5));b=dabs(p,vec2(11.),2.,.7,2.6,vec2(.9,.42));R=.5+(a.x-.5)*.14+(b.x-.5)*.08+(fb(p,vec2(4.),3.)-.5)*1.1;G=.5+(a.y-.5)*.16+(fb(p,vec2(3.),4.)-.5)*1.3;
  B=smoothstep(.5,.85,vn(p,vec2(26.,2.),5.)*.65+vn(p,vec2(60.,4.),6.)*.35);A=smoothstep(.22,.78,vn(p,vec2(4.),8.)*.6+vn(p,vec2(9.),9.)*.3+vn(p,vec2(20.),10.)*.1);}
 else if(K<1.5){a=dabs(p,vec2(4.),11.,.35,1.7,vec2(.95,.52));b=dabs(p,vec2(9.,11.),12.,.5,2.4,vec2(.95,.42));c=dabs(p,vec2(22.),13.,.6,3.,vec2(.8,.34));
  R=.5+(a.x-.5)*.30+(b.x-.5)*.22+(c.x-.5)*.16*c.w+(b.z-.5)*.12+(fb(p,vec2(5.),17.)-.5)*.4;G=.5+(a.y-.5)*.45+(b.y-.5)*.25;float k=crack(p,vec2(3.),14.,.07),k2=crack(p+vec2(.004,-.005),vec2(3.),14.,.07);float ch=dots(p,vec2(7.),15.,.16,.13),c2=dots(p+vec2(.0,-.008),vec2(7.),15.,.16,.13);B=max(k,ch*.55);R+=max(k2-k,0.)*.34+max(c2-ch,0.)*.38;}
 else if(K<2.5){a=dabs(p,vec2(5.,3.),21.,1.35,.9,vec2(1.,.46));b=dabs(p,vec2(12.,7.),22.,1.3,1.5,vec2(.98,.36));R=.5+(a.x-.5)*.34+(b.x-.5)*.28+(b.z-.5)*.16;G=.5+(a.y-.5)*.6+(b.y-.5)*.3;
  float pe=smoothstep(.70,.74,fb(p,vec2(4.),23.)+(b.z-.5)*.05),ps=smoothstep(.70,.74,fb(p+vec2(0.,.007),vec2(4.),23.)+(b.z-.5)*.05);float k=crack(p,vec2(3.),24.,.022);B=max(k*.55,pe*.25);R+=max(ps-pe,0.)*.45-pe*.05;}
 else if(K<3.5){ // grain runs along u, two boards high
  vec2 bd=vec2(floor(p.y*4.),fract(p.y*4.));float o=h1(vec2(bd.x,3.),31.);vec2 q=vec2(p.x+o,p.y);vec4 kn=h4(vec2(bd.x,7.),32.);vec2 kd=vec2(fract(q.x-kn.x+.5)-.5,(bd.y-.3-kn.y*.4)*.25);float kk=exp(-dot(kd*vec2(9.,26.),kd*vec2(9.,26.)));q.y+=kk*.03*sign(kd.y);
  a=dabs(q,vec2(3.,16.),33.,0.,.06,vec2(1.05,.62));float g1=vn(q,vec2(4.,64.),34.),g2=vn(q,vec2(9.,128.),35.);R=.5+(a.x-.5)*.44+(g1-.5)*.44+(g2-.5)*.22+(o-.5)*.22;G=.5+(a.y-.5)*.5+(o-.5)*.7;
  float kt=exp(-dot(kd*vec2(30.,60.),kd*vec2(30.,60.)));B=max(smoothstep(.80,.93,vn(q,vec2(5.,90.),36.))*.6,kt*.8);float sp=smoothstep(.05,.0,abs(p.y*4.-bd.x-.5)-.47);sp=1.-smoothstep(.0,.03,min(bd.y,1.-bd.y));B=max(B,sp*.75);R+=smoothstep(.03,.06,bd.y)*smoothstep(.16,.07,bd.y)*-.10+smoothstep(.97,.94,bd.y)*smoothstep(.84,.93,bd.y)*.20;}
 else if(K<4.5){a=dabs(p,vec2(4.),41.,.2,.6,vec2(1.,.5));b=dabs(p,vec2(7.,16.),42.,.15,.4,vec2(1.05,.36));R=.5+(a.x-.5)*.30+(b.x-.5)*.26+(b.z-.5)*.10;G=.5+(a.y-.5)*.6;float sc=smoothstep(.90,.97,vn(p+vec2(0.,p.x),vec2(5.,120.),43.))*smoothstep(.55,.7,vn(p,vec2(6.),44.));float ru=smoothstep(.70,.80,fb(p,vec2(7.),45.));R+=sc*.3;B=ru*.45;G+=ru*.35;}
 else if(K<5.5){ // rounded tiles in staggered rows, each with its own shade, a light lip and a shadow under it
  float n=8.,ro=floor(p.y*n),r=p.y*n-ro;float cx=p.x*n+mod(ro,2.)*.5,co=mod(floor(cx),n),x=fract(cx)-.5;vec4 h=h4(vec2(co,ro),51.);float lip=.16+.34*sqrt(max(0.,1.-4.*x*x))*.5;float under=r<.30-lip*.0?smoothstep(0.,1.,(1.-4.*x*x)):1.;
  float y=r-(.5-.5*sqrt(max(0.,1.-3.6*x*x)))*.38;float gap=1.-smoothstep(.0,.055,.5-abs(x));float sh=1.-smoothstep(.0,.16,y);b=dabs(p,vec2(12.,18.),52.,1.5,.8,vec2(.9,.4));
  R=.52+(h.x-.5)*.42+(b.x-.5)*.26+.24*smoothstep(.22,.10,abs(y-.16))-.30*sh-.10*y;G=.5+(h.y-.5)*.9+(b.y-.5)*.3;B=max(gap*.7,sh*.72);if(h.z>.93)B=max(B,smoothstep(.3,.28,y+x*.4+(b.z-.5)*.2));}
 else if(K<6.5){a=dabs(p,vec2(7.),61.,1.2,1.6,vec2(1.,.40));b=dabs(p,vec2(16.),62.,1.3,2.2,vec2(1.,.32));R=.5+(a.x-.5)*.5+(b.x-.5)*.42+(b.z-.5)*.1;G=.5+(a.y-.5)*.9+(b.y-.5)*.7;B=smoothstep(.62,.5,a.w)*.4;}
 else if(K<7.5){float q=p.x+.03*sin(p.y*12.566)+.02*sin(p.y*25.13+2.);float f=vn(vec2(q,p.y),vec2(9.,2.),71.)*.6+vn(vec2(q,p.y),vec2(19.,3.),72.)*.4;a=dabs(p,vec2(5.,4.),73.,1.4,.7,vec2(1.,.45));float w=sin(p.x*804.25)*sin(p.y*804.25);R=.5+(f-.5)*1.05+(a.x-.5)*.22+w*.04;G=.5+(a.y-.5)*.5+(f-.5)*.5;B=0.;}
 else if(K<8.5){ // squares of gold leaf, laid by hand
  vec2 g=p*8.;g+=(vec2(vn(p,vec2(8.),81.),vn(p,vec2(8.),82.))-.5)*.35;vec2 i=mod(floor(g),8.),f=fract(g);vec4 h=h4(i,83.);b=dabs(p,vec2(11.),84.,.6,3.,vec2(.95,.4));float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));R=.5+(h.x-.5)*.44+(b.x-.5)*.34+(b.z-.5)*.12+smoothstep(.10,.05,e)*smoothstep(.0,.04,e)*.2;G=.5+(h.y-.5)*.8;B=max((1.-smoothstep(.0,.035,e))*.6,smoothstep(.72,.78,fb(p,vec2(8.),85.))*.7);}
 else if(K<9.5){ // glazed flowers set in plaster: g names the colour of the flower, b the petals, a the heart
  vec2 g=p*4.,i=mod(floor(g),4.),f=fract(g)-.5;vec4 h=h4(i,91.);float t=atan(f.y,f.x)+h.z*.6,l=length(f),pe=l*(1.35+.35*cos(t*6.));b=dabs(p,vec2(14.),92.,.5,3.,vec2(.9,.4));float fl=smoothstep(.46,.42,pe),rim=smoothstep(.50,.46,pe)-fl;vec2 g2=fract(g+.5)-.5;float di=smoothstep(.13,.10,abs(g2.x)+abs(g2.y));
  R=.5+(b.x-.5)*.30+fl*(.18*smoothstep(.0,.35,l)-.05)+smoothstep(.03,.0,abs(pe-.40))*.16+(b.z-.5)*.1-rim*.35;G=di>.5?.9:floor(h.x*4.)/4.+.125;B=max(fl,di);A=smoothstep(.17,.13,l);}
 else if(K<10.5){ // woven bands of diamonds and zigzags
  float by=floor(p.y*4.),fy=fract(p.y*4.);float k=h1(vec2(by,3.),101.),n=8.+4.*floor(k*3.);float z=abs(fract(p.x*n+.5*by)-.5)*2.,d=abs(z-abs(fy-.5)*2.);float m=smoothstep(.10,.2,d)*smoothstep(.04,.1,fy)*smoothstep(.04,.1,1.-fy);a=dabs(p,vec2(6.,5.),102.,1.4,.8,vec2(1.,.45));float w=sin(p.x*804.25)*sin(p.y*804.25);R=.5+(a.x-.5)*.3+w*.07+(k-.5)*.25;G=.5+(k-.5)*.7+(a.y-.5)*.3;B=(1.-m)*(.8+.2*w);}
 else if(K<11.5){a=dabs(p,vec2(3.),111.,.2,1.2,vec2(1.05,.6));b=dabs(p,vec2(8.),112.,.1,1.4,vec2(1.,.5));R=.5+(a.x-.5)*.3+(b.x-.5)*.18+(b.z-.5)*.12;G=.5+(a.y-.5)*.7+(b.y-.5)*.4;float st=dots(p,vec2(17.),113.,.22,.2),s2=dots(p+vec2(-.003,-.005),vec2(17.),113.,.22,.2);R+=st*.22-max(s2-st,0.)*.4;B=max(s2-st,0.)*.6;}
 else if(K<12.5){float n=12.,ro=floor(p.y*n),r=fract(p.y*n);float cx=p.x*6.+mod(ro,2.)*.5,co=mod(floor(cx),6.),x=fract(cx);vec2 j=(vec2(vn(p,vec2(30.),121.),vn(p,vec2(30.),122.))-.5)*vec2(.05,.12);x+=j.x;r+=j.y;vec4 h=h4(vec2(co,ro),123.);float e=min(min(x,1.-x)*2.,min(r,1.-r));b=dabs(p,vec2(14.,22.),124.,.2,1.4,vec2(.95,.42));float jt=1.-smoothstep(.06,.12,e);
  R=.5+(h.x-.5)*.5+(b.x-.5)*.3+smoothstep(.72,.86,r)*(1.-jt)*.2-smoothstep(.3,.14,r)*.16;G=.5+(h.y-.5)*1.;B=jt;}
 else if(K<13.5){float rw=floor(p.y*5.),r=fract(p.y*5.+(vn(p,vec2(40.,5.),131.)-.5)*.3);a=dabs(p,vec2(40.,5.),132.,1.55,.35,vec2(1.1,.8));float g=vn(p,vec2(120.,9.),133.);R=.5+(a.x-.5)*.6+(g-.5)*.4+(r-.5)*.3;G=.5+(a.y-.5)*.8;B=smoothstep(.16,.0,r)*.7;}
 else if(K<14.5){a=dabs(p,vec2(3.),141.,.1,1.6,vec2(1.05,.6));b=dabs(p,vec2(8.),142.,.2,1.8,vec2(1.,.5));R=.5+(a.x-.5)*.22+(b.x-.5)*.16+(vn(p,vec2(128.),143.)-.5)*.20;G=.5+(a.y-.5)*.5;float k=crack(p,vec2(2.),144.,.03);B=max(k*.9,smoothstep(.72,.8,fb(p,vec2(5.),145.))*.28);}
 else if(K<15.5){vec2 q=floor(p*512.);R=h1(q,151.);G=h1(mod(q+vec2(37.,239.),512.),151.);B=vn(p,vec2(32.),152.);A=vn(p,vec2(32.),153.);}
 else if(K<16.5){ // paving: courses of cut stones, no two alike, worn round at the corners, moss and grit in the joints
  vec2 w=(vec2(fb(p,vec2(14.),161.),fb(p,vec2(14.),162.))-.5)*.016;float n=5.,yy=p.y*n+w.y*n+(vn(p,vec2(7.,5.),163.)-.5)*.10,ro=mod(floor(yy),n),r=fract(yy);float k=3.+step(.55,h1(vec2(ro,1.),164.)),sh=h1(vec2(ro,2.),165.);float xx=(p.x+w.x+sh)*k,c0=floor(xx),fx=xx-c0;float j0=(h1(vec2(mod(c0,k),ro),166.)-.5)*.34,j1=(h1(vec2(mod(c0+1.,k),ro),166.)-.5)*.34;float ce=c0;if(fx<j0){ce=c0-1.;}else if(fx>1.+j1){ce=c0+1.;}
  float a0=ce+(h1(vec2(mod(ce,k),ro),166.)-.5)*.34,a1=ce+1.+(h1(vec2(mod(ce+1.,k),ro),166.)-.5)*.34;vec4 h=h4(vec2(mod(ce,k),ro),167.);vec2 e2=vec2(min(xx-a0,a1-xx)/k,min(r,1.-r)/n);float rd=.022;vec2 qq=max(rd-e2,0.);float e=rd-length(qq);e=min(e,min(e2.x,e2.y));e-=.006;
  a=dabs(p,vec2(7.),168.,h.x*2.4,1.,vec2(1.,.45));b=dabs(p,vec2(17.),169.,.4+h.y,2.4,vec2(.9,.38));float st=smoothstep(-.001,.004,e);float lit=smoothstep(.020,.006,e)*st*((yy-floor(yy)>.5?1.:-.55)*(e2.y<e2.x?1.:.35));
  R=.5+(h.x-.5)*.34+(a.x-.5)*.26+(b.x-.5)*.24*b.w+(b.z-.5)*.08+lit*.30+(1.-r)*-.05;G=.5+(h.y-.5)*.95+(a.y-.5)*.35;float ck=crack(p,vec2(4.),170.,.035)*st,c2=crack(p+vec2(.003,-.004),vec2(4.),170.,.035);B=max(1.-st,ck*.8);R+=max(c2-ck,0.)*.25*st;float mo=smoothstep(.52,.70,fb(p,vec2(6.),171.));A=mix(A*.55,max(A,.65+.35*mo),smoothstep(.016,-.002,e+(b.x-.5)*.02));}
 else if(K<17.5){ // floor boards along u, nailed down
  float n=8.,ro=floor(p.y*n),r=fract(p.y*n);float o=h1(vec2(ro,3.),181.),x=fract(p.x+o),sg=x<.55?0.:1.;float ex=min(min(x,1.-x),abs(x-.55));vec4 h=h4(vec2(ro,sg),182.);vec2 q=vec2(p.x+h.x,p.y);vec2 kd=vec2(fract(q.x-h.y+.5)-.5,(r-.25-h.z*.5)/n);float kk=exp(-dot(kd*vec2(10.,60.),kd*vec2(10.,60.)));q.y+=kk*.022*sign(kd.y);
  a=dabs(q,vec2(3.,24.),183.,0.,.05,vec2(1.05,.65));float g1=vn(q,vec2(4.,96.),184.),g2=vn(q,vec2(10.,240.),185.);float ed=min(min(r,1.-r)/n,ex);float gp=1.-smoothstep(.0035,.0065,ed);R=.5+(h.w-.5)*.46+(a.x-.5)*.30+(g1-.5)*.42+(g2-.5)*.2+smoothstep(.012,.007,ed)*(1.-gp)*(r>.5?.26:-.10);G=.5+(h.z-.5)*.8+(a.y-.5)*.35;
  vec2 nd=vec2(ex-.018,(abs(r-.5)-.28)/n);float na=smoothstep(.0048,.0032,length(nd)),nl=smoothstep(.0048,.0032,length(nd+vec2(.0012,-.0012)*vec2(1.,sign(r-.5))));B=max(max(gp,na*.85),max(exp(-dot(kd*vec2(34.,130.),kd*vec2(34.,130.)))*.75,smoothstep(.82,.93,vn(q,vec2(5.,130.),186.))*.5));R+=max(nl-na,0.)*.4;}
 else if(K<18.5){float n=8.;vec2 g=p*n,i=floor(g),f=fract(g);vec4 h=h4(i,191.);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));b=dabs(p,vec2(12.),192.,.6,2.,vec2(1.,.42));float jt=1.-smoothstep(.022,.040,e);R=.5+(h.x-.5)*.30+(b.x-.5)*.16+smoothstep(.10,.05,e)*(1.-jt)*(f.y>.5||f.x<.2?.16:-.10)+smoothstep(.5,.1,abs(f.x+f.y-1.15))*.08;G=.5+(h.y-.5)*.6+(b.y-.5)*.2;float ck=crack(p,vec2(3.),193.,.025)*step(.7,h.z);B=max(jt*.8,ck*.6);}
 else if(K<19.5){a=dabs(p,vec2(4.),201.,.9,2.6,vec2(.95,.5));b=dabs(p,vec2(26.,20.),202.,1.45,.9,vec2(.9,.24));c=dabs(p,vec2(40.,30.),203.,1.6,1.1,vec2(.8,.2));R=.5+(a.x-.5)*.34+(b.x-.5)*.42*b.w+(c.x-.5)*.34*c.w;G=.5+(a.y-.5)*.8+(b.y-.5)*.4;B=smoothstep(.55,.35,b.w)*.45;float fl=dots(p,vec2(15.),204.,.10,.13);R+=fl*.5;G+=fl*.4;B*=1.-fl;}
 else if(K<20.5){vec4 q=porc(p);float hx=porc(p+vec2(.0032,.0)).x-porc(p-vec2(.0032,.0)).x,hy=porc(p+vec2(.0,.0032)).x-porc(p-vec2(.0,.0032)).x;b=dabs(p,vec2(26.),232.,.6,3.,vec2(.9,.5));vec2 ce=cells(p+vec2(.013),vec2(34.),233.,.9);float gr=1.-smoothstep(.04,.13,ce.x);
  float lit=clamp(hy*-.34+hx*.20,-.42,.42);R=.5+lit+(q.z>.5?(b.x-.5)*.12+smoothstep(.75,1.,q.x)*.05:(ce.y-.5)*.16-gr*.26);if(q.x<.22&&q.z>.5)R-=.24;G=q.z>.5?q.y+(b.x-.5)*.02:.5;B=q.z;A=q.w;}
 else if(K<21.5){ // glazed scales with a drawn-out point, wet light on each and a bright lip
  float n=8.,ro=floor(p.y*n),r=p.y*n-ro;float bx=1.,by=0.,id=0.;for(int s=0;s<2;s++){float ry=ro-float(s),cx=p.x*n+mod(ry+n,2.)*.5,x=fract(cx)-.5,v=r+float(s)-.66*pow(abs(x)*2.,1.5);if(v>=0.){by=v;bx=x;id=h1(vec2(mod(floor(cx),n),mod(ry+n,n)),241.);break;}}
  b=dabs(p,vec2(14.,20.),242.,1.5,.7,vec2(.9,.42));float lipL=smoothstep(.12,.05,by)*smoothstep(.0,.03,by),sh=smoothstep(.45,1.05,by);float st=smoothstep(.10,.03,abs(bx+.17+by*.05))*smoothstep(.1,.25,by)*smoothstep(.75,.45,by);R=.46+(id-.5)*.34+(b.x-.5)*.14+lipL*.34+st*.36-sh*.34;G=.5+(fract(id*7.3)-.5)*.8+(b.y-.5)*.2;B=max(sh*.8,(1.-smoothstep(.0,.03,by))*.7);A=.5;}
 else {vec2 q=gild(p);float hx=gild(p+vec2(.004,.0)).x-gild(p-vec2(.004,.0)).x,hy=gild(p+vec2(.0,.004)).x-gild(p-vec2(.0,.004)).x;b=dabs(p,vec2(15.),252.,.6,3.,vec2(.9,.42));R=.52+clamp(hy*-.42+hx*.24,-.40,.46)+(b.x-.5)*.16-q.y*.10;G=.5+(b.y-.5)*.6;B=q.y*.92;A=.5;}
 gl_FragColor=clamp(vec4(R,G,B,A),0.,1.);}`;
let AT = null;
export function atlas(renderer, fine) { // 23 pictures of 512 x 512 in one texture, 32 MB with their smaller copies
  if (AT) return AT.texture; const n = LAYERS.length, rt = AT = new THREE.WebGLArrayRenderTarget(512, 512, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const m = new THREE.ShaderMaterial({ uniforms: { K: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: PAINTER, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), c = new THREE.Camera(), old = renderer.getRenderTarget(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; q.frustumCulled = false; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
  rt.texture.anisotropy = fine ? 4 : 1; if (!fine) rt.texture.minFilter = THREE.LinearMipmapNearestFilter; for (let i = 0; i < n; i++) { m.uniforms.K.value = i; rt.texture.generateMipmaps = i === 0 || i === n - 1; renderer.setRenderTarget(rt, i); renderer.render(q, c); }
  renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh; m.dispose(); q.geometry.dispose(); return rt.texture;
}

// ---- laying the pictures on ----
// kind: picture, tiles per metre at scale 1, [contrast, hue, worn edges, dirt near the ground], what the accent does to the colour
const DARK = [.40, .36, .42];
export const SURF = {
  stone: ['stone', .42, [.55, 1, .8, 1], DARK], plaster: ['plaster', .30, [.55, 1, .35, 1], [.66, .58, .52]], wood: ['wood', .62, [1.1, .9, .75, .55], [.40, .32, .34]], metal: ['metal', .55, [.75, .8, 1, .5], [.74, .52, .38]],
  roof: ['roof', .62, [1.1, 1, .3, 0], [.38, .34, .46]], leaf: ['leaf', .9, [1.0, 1.3, 0, .3], [.5, .6, .62]], cloth: ['cloth', .7, [.85, .8, 0, .3], DARK], foil: ['foil', .26, [1.0, .9, .6, .25], [.62, .34, .20]],
  mosaic: ['mosaic', .29, [.9, 0, .5, .6], [.46, .7, 0]],
  porcelain: ['porcelain', .5, [1.15, 0, .2, 0], [.86, .5, .8]], glazed: ['glazed', .5, [1.15, 1, 0, -.75], [.30, .28, .40]], gilt: ['gilt', .8, [1.1, .7, .3, -.55], [.36, .15, .12]], textile: ['textile', .4, [.9, .7, 0, .2], [1.55, 1.22, .62]], earth: ['earth', .30, [.6, .9, 0, 0], [.55, .50, .50]], brick: ['brick', .8, [1.0, 1, .5, 1], [.62, .58, .60]],
  thatch: ['thatch', .5, [1.15, 1, .3, .3], [.42, .34, .36]], concrete: ['concrete', .34, [.7, .8, .5, 1], [.55, .52, .56]],
  paving: ['paving', .31, [1.0, .8, 0, 0], [.42, .39, .42]], planks: ['planks', .40, [1.0, .8, .5, 0], [.30, .22, .24]], tiles: ['tiles', .36, [.6, .6, .4, .3], [.66, .62, .62]], grass: ['grass', .45, [1.0, 1.3, 0, 0], [.52, .62, .55]],
  plain: ['concrete', .5, [.42, .6, .5, .45], [.80, .76, .76]], skin: ['plaster', .45, [.32, .45, 0, .2], [.88, .84, .82]] };
export const SKINDS = Object.keys(SURF), LAMP = new Float32Array(52), AIR = new Float32Array(40); // one block of numbers for the whole place, see mood()
const num = a => a.map(v => v.toFixed(3)).join(',');
export const surfOf = (kind, s = 1) => { const q = SURF[kind]; return q && { layer: LAYER[q[0]], scale: q[1] * s, pa: q[2], ac: q[3], i: SKINDS.indexOf(kind) }; };
export const SURF_V = `attribute vec4 aEd;varying vec4 vEd;varying vec4 vWq;varying vec3 vTn;
#ifndef AIR_
#define AIR_
uniform vec4 uAir[10];
#endif
void surfV(vec3 op,vec3 on,float baked,float rnd,float kind,float sc,out vec3 q,out float axis){
 vec4 w=vec4(position,1.);vec3 wn=normal;q=op;float r=rnd;
 #ifdef USE_INSTANCING
 vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));q*=s;w=instanceMatrix*w;wn=normalize(mat3(instanceMatrix)*(wn/(s*s)));r=fract(dot(instanceMatrix[3].xyz,vec3(.371,.733,.527)));q+=r*vec3(3.1,0.,5.3);
 #endif
 q+=(1.-baked)*r*vec3(3.1,0.,5.3);
 vEd=aEd.x+aEd.y+aEd.z<=0.?vec4(9.):aEd;vec3 a=abs(on);float ax=a.y>.72?1.:a.x>a.z?0.:2.,sw=0.;
 if(kind==3.)sw=vEd.x==9.?(ax==1.?0.:1.):mod(vEd.x+vEd.y,64.)<mod(vEd.z+vEd.w,64.)-.001?1.:0.; // the grain runs along the longer side
 if(kind==5.){if(a.y>.97){ax=1.;sw=abs(wn.x)>abs(wn.z)?1.:0.;}else{ax=a.x>a.z?0.:2.;q.y*=clamp(inversesqrt(max(1.-on.y*on.y,.05)),1.,3.);}}
 q*=sc;axis=ax+sw*4.;float y=w.y-uAir[9].w;vWq=vec4(w.x,y,w.z,wn.y);
 vTn=mix(vec3(.70,.71,.80),vec3(1.09,1.06,1.),smoothstep(-1.,1.,wn.y)*.75+.25*smoothstep(-1.,-.3,wn.y))*(1.+(r-.5)*.12)*mix(.94,1.05,smoothstep(0.,4.5,y));}
`;
// c colour, l picture, axis from surfV, pa and ac as in SURF; returns the height of the paint for relief and gloss
export const SURF_F = `varying vec4 vEd;varying vec4 vWq;varying vec3 vTn;
#ifndef AIR_
#define AIR_
uniform vec4 uAir[10];
#endif

vec2 surfUv(vec3 q,float axis){float a=mod(axis,4.);vec2 u=a<.5?q.zy:a<1.5?q.xz:q.xy;return axis>3.5?u.yx:u;}
vec3 china(float g){return g<.35?mix(vec3(.14,.56,.36),vec3(.13,.32,.84),smoothstep(.10,.18,g)):g<.62?mix(vec3(.13,.32,.84),vec3(1.08,1.04,.95),smoothstep(.35,.42,g)):mix(mix(vec3(1.08,1.04,.95),vec3(1.04,.36,.46),smoothstep(.62,.68,g)),vec3(1.12,.80,.24),smoothstep(.80,.90,g));}
float gW;vec3 gS;uniform vec4 uLamp[13];
float surf(inout vec3 c,vec3 q,float l,float axis,vec4 pa,vec3 ac){
bool top=abs(vWq.w)>.72;bool po=l==20.;float di=length(vViewPosition);vec2 u=surfUv(q,axis);vec4 t=texture(uAt,vec3(u,l)),m=po?textureLod(uAt,vec3(u*.25+.37,l),clamp(log2(di*.07),1.5,7.)):textureLod(uAt,vec3((top?vWq.xz:vec2(vWq.x+vWq.z,vWq.y))*.077,0.),2.);float gl=0.; // porcelain: the second read is the same picture four times as large, for the view from far away
 if(pa.y==0.){float k=max(c.r,max(c.g,c.b))*.88+.05;c=mix(c,mix(china(t.g),vec3(1.12,.86,.36),t.a*ac.y)*k,t.b*ac.x);if(po){c=mix(c,china(m.g)*k,m.b*.38*smoothstep(8.,40.,di));m=vec4(.5+(m.r-.5)*.9,.5,0.,0.);gl=t.b*ac.z;}t.g=.5;}else c*=mix(vec3(1.),ac,t.b);
 c*=vTn;float v=(t.r-.5)*pa.x+(m.r-.5)*.27;c=mix(c*vec3(.50,.51,.62),min(c*vec3(1.46,1.36,1.16)+.010,vec3(1.)),smoothstep(-.62,.62,v));
 c*=mix(vec3(.87,.94,1.06),vec3(1.13,1.02,.86),clamp(.5+(t.g-.5)*pa.y+(m.g-.5)*.6,0.,1.));
 float dw=max(pa.w,0.);gl=max(gl,-pa.w)*(1.-t.b*step(.01,-pa.w));float near=clamp(1.6-di*.06,0.,1.),e=min(min(vEd.x,vEd.y),min(vEd.z,vEd.w))+(t.a-.5)*.05;
 float g=vWq.y>-.3?exp2(-max(vWq.y,0.)*2.4):0.,d=dw*(top?0.:g*smoothstep(.25,.8,m.a*.7+g*.45+(t.a-.5)*.5));c=mix(c,c*mix(vec3(.46,.42,.42),vec3(.42,.50,.26),uAir[8].w*m.a),d*.85);if(!top)c*=1.-m.b*.20*dw;
 c=mix(c,min(c*1.45+.05,vec3(1.)),pa.z*near*smoothstep(.034,.004,e));
 gW=gl*.8;gS=vec3(0.);if(top&&uAir[8].x>0.&&vWq.y<.5){float w=smoothstep(.78,.22,m.a+(t.r-.5)*.22+t.b*-.12-uAir[8].x*.30)*min(1.,uAir[8].x*1.6);gW=w;c*=1.-w*.42;
  if(uAir[8].y>.05){vec3 d=normalize(vWq.xyz-uLamp[12].xyz),r=normalize(vec3(d.x+(t.r-.5)*.10,-d.y*.42,d.z+(m.r-.5)*.10));for(int i=0;i<6;i++){vec3 v=uLamp[i].xyz-vWq.xyz;float q=dot(v,v);v.y*=.42;float g=max(dot(r,normalize(v)),0.);g*=g;g*=g;g*=g;g*=g;g*=g;gS+=uLamp[i+6].rgb*(g*g*g*uLamp[i].w/(1.+q*.006));}gS*=(.22+w*1.1)*uAir[8].y;gS*=.5/(.5+max(gS.r,max(gS.g,gS.b)));}}
 return t.r-t.b*.4;}
`;
// distance to each edge of a flat four-sided face, so that corners can be chipped and light: [quads] of a geometry, worked out once
const QU = new WeakMap(), NQ = 13; // each: four corners, soft sides (bits), does u run along the first side, then up to three more corners [corner, the one of the four it lies on]
function quads(g) {
  let Q = QU.get(g); if (Q) return Q; Q = []; const done = () => { const r = Int32Array.from(Q); QU.set(g, r); return r; }, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, c = p.count; if (n > 9000 || n < 6) return done();
  const V = new Float64Array(c * 3), I = new Int32Array(n), id = new Int32Array(c), nr = g.attributes.normal; for (let i = 0; i < c; i++) { V[i * 3] = p.getX(i); V[i * 3 + 1] = p.getY(i); V[i * 3 + 2] = p.getZ(i); } if (ix) I.set(ix.array.subarray(0, n)); else for (let i = 0; i < n; i++) I[i] = i;
  let mask = 31; while (mask < n * 2) mask = mask * 2 + 1; const H = new Int32Array(mask + 1), KEY = new Float64Array(c); let M = 0; // corners at the same place
  for (let i = 0; i < c; i++) { const x = Math.round(V[i * 3] * 2e3), y = Math.round(V[i * 3 + 1] * 2e3), z = Math.round(V[i * 3 + 2] * 2e3), k = x * 7.31e7 + y * 8.7e3 + z; let h = Math.imul(k / 65536 | 0, 0x9E3779B1) ^ Math.imul(k | 0, 0x85EBCA6B); h = (h ^ h >>> 15) & mask; for (; ; h = h + 1 & mask) { const v = H[h] - 1; if (v < 0) { KEY[M] = k; H[h] = ++M; id[i] = M - 1; break; } if (KEY[v] === k) { id[i] = v; break; } } }
  const T = n / 3 | 0, N = new Float32Array(T * 3), E = H.fill(0), A_ = new Int32Array(T * 3 + 1), B_ = new Int32Array(T * 3 + 1), W_ = new Int32Array(T * 3 + 1); let ne = 0; // which triangle has the edge a -> b (the last one)
  const at = (a, b) => { let h = Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B); h = (h ^ h >>> 15) & mask; for (; ; h = h + 1 & mask) { const v = E[h]; if (!v || A_[v] === a && B_[v] === b) return h; } };
  for (let t = 0; t < T; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[d] - V[a], vy = V[d + 1] - V[a + 1], vz = V[d + 2] - V[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[t * 3] = x * l; N[t * 3 + 1] = y * l; N[t * 3 + 2] = z * l;
    for (let k = 0; k < 3; k++) { const e = id[I[t * 3 + k]], f = id[I[t * 3 + (k + 1) % 3]], h = at(e, f); let v = E[h]; if (!v) { v = E[h] = ++ne; A_[v] = e; B_[v] = f; } W_[v] = t; } }
  const dot = (a, b) => N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2], q = [0, 0, 0, 0];
  for (let t = 0; t + 1 < T; t++) { if (dot(t, t + 1) < .999) continue; const o = t * 3; let k = -1, z = -1;
    for (let i = 0; i < 3 && k < 0; i++) for (let j = 0; j < 3; j++) if (id[I[o + i]] === id[I[o + 3 + (j + 1) % 3]] && id[I[o + (i + 1) % 3]] === id[I[o + 3 + j]]) { k = i; z = I[o + 3 + (j + 2) % 3]; break; } if (k < 0) continue;
    q[0] = I[o + k]; q[1] = z; q[2] = I[o + (k + 1) % 3]; q[3] = I[o + (k + 2) % 3]; let far = 0; for (let i = 0; i < 4; i++) { const w = E[at(id[q[(i + 1) % 4]], id[q[i]])]; if (w && dot(W_[w], t) > .85) far |= 1 << i; } // a soft neighbour: that side is no edge
    // which side runs along the picture's u: side faces u = the level direction, tops u = x (in the object's own space)
    const a = q[0] * 3, b = q[1] * 3, ex = V[b] - V[a], ey = V[b + 1] - V[a + 1], ez = V[b + 2] - V[a + 2], flat = Math.abs(nr.getY(q[0])) > .72 ? Math.abs(ex) >= Math.abs(ez) : Math.hypot(ex, ez) >= Math.abs(ey); Q.push(q[0], q[1], q[2], q[3], far, flat ? 1 : 0); let m = 0;
    for (let i = 3; i < 6; i++) { const v = I[o + i]; if (q.includes(v)) continue; let k2 = 0, bd = 1e9; for (let j = 0; j < 4; j++) { const e = q[j] * 3, f = v * 3, d = (V[e] - V[f]) ** 2 + (V[e + 1] - V[f + 1]) ** 2 + (V[e + 2] - V[f + 2]) ** 2; if (d < bd) { bd = d; k2 = q[j]; } } Q.push(v, k2); m++; } for (; m < 3; m++) Q.push(-1, 0); t++; }
  return done();
}
// A: places of the corners of g where it stands now, its first corner at number `from`; writes the distances (metres, half floats) into E
export function rim(g, A, from, E) {
  const Q = quads(g), h = THREE.DataUtils.toHalfFloat, len = (a, b) => { const x = A[a] - A[b], y = A[a + 1] - A[b + 1], z = A[a + 2] - A[b + 2]; return Math.sqrt(x * x + y * y + z * z); }, H = v => h(v < 6e4 ? v : 6e4);
  for (let o = 0; o < Q.length; o += NQ) { const i0 = Q[o] + from, i1 = Q[o + 1] + from, i2 = Q[o + 2] + from, i3 = Q[o + 3] + from, a = i0 * 3, b = i1 * 3, c = i2 * 3, d = i3 * 3, u = (len(a, b) + len(c, d)) / 2, v = (len(b, c) + len(d, a)) / 2; if (u < .004 || v < .004) continue;
    const far = Q[o + 4], f0 = far & 1 ? 64 : 0, f1 = far & 2 ? 64 : 0, f2 = far & 4 ? 64 : 0, f3 = far & 8 ? 64 : 0, x = Q[o + 5] ? 0 : 2, y = 2 - x, x0 = H(f3), x0u = H(u + f3), x1 = H(f1), x1u = H(u + f1), y0 = H(f0), y0v = H(v + f0), y1 = H(f2), y1v = H(v + f2);
    let e = i0 * 4; E[e + x] = x0; E[e + x + 1] = x1u; E[e + y] = y0; E[e + y + 1] = y1v; e = i1 * 4; E[e + x] = x0u; E[e + x + 1] = x1; E[e + y] = y0; E[e + y + 1] = y1v; e = i2 * 4; E[e + x] = x0u; E[e + x + 1] = x1; E[e + y] = y0v; E[e + y + 1] = y1; e = i3 * 4; E[e + x] = x0; E[e + x + 1] = x1u; E[e + y] = y0v; E[e + y + 1] = y1;
    for (let k = 6; k < NQ && Q[o + k] >= 0; k += 2) { const t = (Q[o + k] + from) * 4, s = (Q[o + k + 1] + from) * 4; E.copyWithin(t, s, s + 4); } }
}
// The light, chipped edges have in truth been off since the day they were written: three.js copies the array it is given, and it was filled only after that, so all
// distances reached the chip as zero (= no edge). Everybody knows the game without them, so they stay off and cost nothing now: no work while a day is built,
// 8 bytes less for every corner. true turns them on everywhere.
export const CHIPPED = false;
export function edges(g, o) { const p = o.attributes.position, E = new Uint16Array(p.count * 4); if (CHIPPED) rim(g, p.array, 0, E); return new THREE.Float16BufferAttribute(E, 4); } // chatu.js pours its own meshes with these

// ---- light and air of a place ----
// AIR, ten times four numbers: 0 far haze + how fast it closes in, 1 near haze + where it starts, 2 sun as the eye sees it + glow, 3 colour of the glow + most haze,
// 4 up as the eye sees it + height of the eye, 5 mist near the ground: strength, how fast it thins upward,
// 8 wet ground, how bright the lamps lie on it, -, moss, 9 -, -, -, height of the ground
const S = THREE.ShaderChunk, AIRDEF = '\n#ifndef AIR_\n#define AIR_\nuniform vec4 uAir[10];\n#endif\n';
S.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n' + AIRDEF + '#endif'; /* AIR 9: x, y: the line bends in a film (x += k * z * z from the place y on); the shade is worked out before the bend, so it stays right */ S.project_vertex += '\n#ifdef USE_FOG\n{float bz=clamp(cameraPosition.z+dot(viewMatrix[2].xyz,mvPosition.xyz)-uAir[9].y,-170.,170.);mvPosition.xyz+=viewMatrix[0].xyz*(uAir[9].x*bz*bz);gl_Position=projectionMatrix*mvPosition;}\n#endif'; S.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
S.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;\n#define vFogDepth (-vFogV.z)\nuniform float fogNear;uniform float fogFar;\n' + AIRDEF + '#endif';
// light from behind draws a bright line round people and bears: n and v as the shader has them
export const RIM = `float rim_(vec3 n,vec3 p){float b=dot(normalize(p),uAir[2].xyz);return pow(1.-abs(dot(n,normalize(p))),3.)*smoothstep(-.1,.9,b)*uAir[2].w;}`;
export { AIRDEF };
export const HAZE = `if(uAir[0].w>0.){float fd=length(vFogV),fy=uAir[4].w+dot(vFogV,uAir[4].xyz),fk=1.-exp2(-max(fd-uAir[1].w,0.)*uAir[0].w*(1.+uAir[5].x*exp2(-max(fy,0.)*uAir[5].y))),fs=max(dot(vFogV/fd,uAir[2].xyz),0.);fs*=fs;gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uAir[1].rgb,uAir[0].rgb,fk)+uAir[3].rgb*(fs*fs*uAir[2].w),fk*uAir[3].w);}else `;
S.fog_fragment = '#ifdef USE_FOG\n' + HAZE + '{float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);}\n#endif';
THREE.UniformsLib.fog.uAir = { value: AIR }; for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms?.fogColor) THREE.ShaderLib[k].uniforms.uAir = { value: AIR };

// Clouds: painted once into a picture that comes round again on all sides. r low stratus (how thick), g lit from above, b fibres of high cirrus, a its thin veil
const CLOUDS = PAINTER.slice(0, PAINTER.indexOf('void main()')) + `
float bank(vec2 p){return fb(p,vec2(4.,13.),221.)*.62+fb(p+.17,vec2(9.,34.),223.)*.38;}
void main(){vec2 w=vec2(fb(u,vec2(5.,7.),213.),fb(u,vec2(5.,7.),214.))-.5,p=u+w*.07;float D=bank(p),up=D-bank(p+vec2(.0,.022));
 // fibres of ice, combed by the wind and bent where it turns; they lie in patches
 vec2 q=u+(vec2(fb(u,vec2(3.),231.),fb(u,vec2(3.),232.))-.5)*vec2(.08,.13);float f=fb(q,vec2(2.,26.),233.)*.42+fb(q,vec2(6.,90.),234.)*.58,pa=smoothstep(.42,.66,fb(u+w*.1,vec2(3.,4.),235.));
 gl_FragColor=vec4(clamp((D-.28)/.44,0.,1.),clamp(.5+up*4.,0.,1.),smoothstep(.38,.70,f)*pa,smoothstep(.36,.70,fb(q,vec2(3.,8.),236.)));}`;
let CT = null;
export function clouds(renderer) {
  if (CT) return CT.texture; const rt = CT = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter }), m = new THREE.ShaderMaterial({ uniforms: { K: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: CLOUDS, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), old = renderer.getRenderTarget(); q.frustumCulled = false; renderer.setRenderTarget(rt); renderer.render(q, new THREE.Camera()); renderer.setRenderTarget(old); m.dispose(); q.geometry.dispose(); return rt.texture;
}
export const SKY = `uniform vec3 top,hor,sunC,sunD,opp;uniform float night,t,cover,disk;uniform sampler2D cl;varying vec3 d;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=clamp(dot(v,sunD),0.,1.),s2=s*s,s8=s2*s2*s2*s2,an=sqrt(max(2.-2.*s,0.));
 // winter air: a pale blue that whitens slowly down to the horizon, whiter still on the side of the sun
 float az=dot(normalize(v.xz+1e-5),normalize(sunD.xz))*.5+.5;vec3 hc=mix(opp,hor,smoothstep(.0,.9,az));vec3 c=mix(hc,top,pow(smoothstep(-.02,.72,y),.78));c=mix(c,mix(hc,vec3(1.),.16*(1.-night)),exp(-y*9.)*.75);
 // the sun: a point too bright to have a rim, its glow in three steps, no disc
 c+=sunC*(exp(-an*3.2)*(.07+.13*disk)+exp(-an*11.)*(.26+.22*disk)+exp(-an*42.)*1.1)*(1.-night*.8);
 if(night<.86){c+=mix(vec3(1.),sunC,.5)*(26.*exp(-an*an*7200.)+2.2*exp(-an*an*900.))*(1.-night);
  if(disk>.02){vec3 h=vec3(an)-vec3(.380,.387,.394);vec3 ring=smoothstep(-.014,.006,h)*exp(-max(h,0.)*13.);float dog=exp(-pow((v.y-sunD.y)*34.,2.));c+=sunC*ring*(.055+dog*.26*exp(-max(h.y,0.)*22.))*disk*smoothstep(.0,.10,y);c+=sunC*exp(-pow((1.-dot(normalize(v.xz+1e-5),normalize(sunD.xz)))*2600.,1.))*exp(-abs(v.y-sunD.y)*9.)*.16*disk;}} // ice crystals: ring at 22 degrees, sun dogs, a pillar
 else{float m=smoothstep(.9987,.9990,s);vec3 q=v-sunD;c=mix(c,vec3(.95,.93,.84)*(1.12-.42*smoothstep(.40,.66,textureLod(cl,q.xy*4.6+vec2(.37,.61),1.).g))*(.72+.28*smoothstep(.9987,.9997,s)),m);}
 float el=asin(clamp(v.y,0.,1.)),a=atan(v.z,v.x);vec4 k=textureLod(cl,vec2(a*.31831+t*.0005,el*.80+.03),0.),k2=textureLod(cl,v.zx/(y+.17)*.15+vec2(t*.0004,.0),0.);
 float cv=smoothstep(.86-cover*.62,1.22-cover*.45,k.r+(k.g-.5)*.10)*smoothstep(.0,.05,y)*smoothstep(.86,.30,y),ve=clamp(k2.b*1.05+k2.a*.12,0.,1.)*smoothstep(.04,.24,y)*(.22+.60*cover);
 if(night>.02&&v.y>.03){vec2 g=vec2(a*46.,el*46.),i=floor(g);float r=h(i),sz=h(i+7.);vec2 f=fract(g)-.5-(vec2(h(i+3.),h(i+5.))-.5)*.6;f.x*=cos(el);c+=mix(vec3(1.,.86,.7),vec3(.75,.86,1.),sz)*step(.80,r)*smoothstep(.05+.09*sz*sz,.0,length(f))*(.7+.3*sin(t*1.7+r*90.))*night*(1.-cv)*smoothstep(.03,.35,v.y)*1.5;float mx=dot(v,normalize(vec3(.62,-.42,-.55)))+(k.g-.5)*.05,mb=exp(-mx*mx*26.),ml=textureLod(cl,vec2(mx*.9+a*.3,a*.42),2.).g;c+=(vec3(.055,.050,.085)*mb+vec3(.075,.055,.060)*mb*mb*ml)*night*smoothstep(.02,.4,y)*(1.-cv);
 vec2 g2=vec2(a*92.,el*92.),i2=floor(g2);float r2=h(i2+11.);c+=vec3(.8,.86,1.)*step(.86-mb*.12,r2)*smoothstep(.16,.0,length(fract(g2)-.5))*(.25+.45*mb)*night*(1.-cv)*smoothstep(.06,.4,v.y);}
 vec3 lit=mix(mix(hc,vec3(1.),.62)*mix(vec3(1.),sunC,.25),hc*1.15+.02,night),sha=mix(mix(mix(top,hc,.70),vec3(.80),.35),mix(top,hc,.4)*.8,night);vec3 cc=mix(sha,lit,smoothstep(.20,.80,k.g+s8*.25));cc+=sunC*(s8*.16+exp(-an*9.)*.35)*(1.-night*.7);
 c=mix(c,lit+sunC*(s8*.10+exp(-an*14.)*.5)*(1.-night),ve*(1.-cv)*.72);c=mix(c,mix(cc,hc,exp(-y*9.)*.6),cv*.80);
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

// ---- water for phones: deep colour, sky in it, a long broken path under the sun, the moon and the lamps; two reads of the wave picture ----
export const river = normals => new THREE.ShaderMaterial({ fog: false, uniforms: { uAir: { value: AIR }, wn: { value: normals }, t: { value: 0 }, deep: { value: new THREE.Color('#24352f') }, top: { value: null }, hor: { value: null }, sun: { value: null }, sd: { value: null }, night: { value: 0 }, lamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } },
  vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `#include <common>
uniform vec4 uAir[10];
uniform sampler2D wn;uniform float t,night;uniform vec3 deep,top,hor,sun,sd;uniform vec4 lamp[6];varying vec3 w;
void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;float k=1./(1.+l*.03),k2=1./(1.+l*.006);vec2 a1=texture2D(wn,w.xz*vec2(.13,.19)+vec2(t*.02,t*.014)).xy-.5,a2=texture2D(wn,w.zx*vec2(.021,.037)+vec2(-t*.009,t*.011)).xy-.5,a=a1*k+a2*k2;
 vec3 n=normalize(vec3(a.x*.46,1.,a.y*.72));vec3 r=reflect(d,n);r.y=abs(r.y);float f=.04+.86*pow(1.-max(dot(-d,n),0.),3.6);vec3 sky=mix(hor,top,pow(smoothstep(-.02,.72,r.y),.62));
 vec3 c=mix(deep*(1.+a.y*1.4)*mix(1.,.55,night),sky*mix(.92,1.1,night),clamp(f,0.,.94));c=mix(c,c*vec3(1.16,1.12,1.04)+hor*.05,smoothstep(.16,.42,a.x+a.y*.6));
 vec3 q=normalize(vec3(r.x,r.y*.55,r.z)),s=normalize(vec3(sd.x,sd.y*.55,sd.z));float g=max(dot(q,s),0.);c+=sun*(pow(g,240.)*8.+pow(g,26.)*.55)*mix(1.,.55,night);
 for(int i=0;i<6;i++){if(lamp[i].w>0.){vec3 v=lamp[i].xyz-w;float m=dot(v,v);v*=inversesqrt(m);v.y*=.5;c+=vec3(1.,.62,.26)*pow(max(dot(q,normalize(v)),0.),70.)*min(lamp[i].w*.10,2.2)/(1.+m*.004);}}
 c=mix(c,mix(uAir[1].rgb,uAir[0].rgb,.6),(1.-exp2(-l*.0035))*uAir[3].w*.6); // water keeps more of its depth than the land in the same air
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
// what floats in the light: moved by the graphics chip, always round the bears
export const motes = () => { const n = 150, p = new Float32Array(n * 3), s = new Float32Array(n * 2); let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { p[i * 3] = r() * 18; p[i * 3 + 1] = r() * 7; p[i * 3 + 2] = r() * 18; s[i * 2] = r(); s[i * 2 + 1] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(s, 2));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { t: { value: 0 }, h: { value: 640 }, c: { value: new THREE.Color('#ffe2a8') }, k: { value: .5 }, sz: { value: 1 }, fy: { value: 0 } },
    vertexShader: AIRDEF + 'attribute vec2 aR;uniform float t,h,sz,fy;varying float a;void main(){vec3 c=modelMatrix[3].xyz;vec3 p=position+vec3(t*.11+sin(t*.5+aR.x*40.)*.35,t*(.05+.09*aR.y)*(aR.x>.3?1.:-1.),t*.06+cos(t*.37+aR.y*50.)*.4);p.xz=mod(p.xz-c.xz,18.)-9.+c.xz;p.y=mod(p.y,7.)+c.y-.4;vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;gl_Position=projectionMatrix*m;gl_PointSize=min(h*sz*(.014+.030*aR.y*aR.y)/max(d,.3),h*.03);float s=max(dot(normalize(m.xyz),uAir[2].xyz),0.);a=(.35+.65*sin(t*(.6+aR.x)+aR.y*60.))*smoothstep(9.,6.,length(p.xz-c.xz))*smoothstep(.5,1.6,d)*(.45+1.8*s*s*s);}',
    fragmentShader: 'uniform vec3 c;uniform float k;varying float a;void main(){float d=length(gl_PointCoord-.5);float s=smoothstep(.5,.0,d);gl_FragColor=vec4(c*(s*s*max(a,0.)*k),1.);}' })); o.frustumCulled = false; return o; };
