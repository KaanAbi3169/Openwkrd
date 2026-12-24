// One Phong-based material for every vehicle part. Per-vehicle data lives in a float texture (W texels per row):
// 0 paint rgb, finish | 1 paint2 rgb, livery | 2 rim rgb, tint | 3 head, brake, reverse, siren | 4 dirt, burnt, bent, decal cell | 5 hx, y0, y1, hz | 6 cage origin | 7 1/cage size, mask of parts not drawn with the body | 8 glass 0..1 cracked, 2 gone (front, rear, left, right) | 9 broken lamps (front left, front right, rear left, rear right) | 10 blink left, blink right, plate cell, scratches | 11 windscreen normal y, plane distance, wiper phase, cabin attached (glass dropped) | 12 tyre type | 13 centre of the cracks in the windscreen, seed, bullet holes | 14..21 bullet holes xyz + radius. The shape of a bent body is in uDef (deform.js)
// slot 13 = wiper: uv = pivot x, sweep angle; colour rg = pivot y (packed by tools/build-cars.mjs)
import * as THREE from 'three';import {PROBE_GLSL} from '../render/probe.js';import {BEND_GLSL,CRACK_GLSL,NODES} from './deform.js';
export const W=22,ROWS=128,PREVIEW0=112;
export const FINISH={gloss:0,matte:1,metal:2,pearl:3};
export const LIV={none:0,police:1,medic:2,taxi:3,company:4,bus:5,racing:6,side:7,twotone:8,checker:9,flames:10};
const VP=/*glsl*/`
uniform highp sampler2D uVeh;
#ifndef USE_BATCHING
uniform vec2 uRow;
#endif
flat varying vec4 vT0;flat varying vec4 vT4;flat varying vec4 vT5;flat varying vec2 vRK;varying vec4 vLP;varying vec2 vDm;varying vec3 vCol;flat varying float vSlot;varying vec2 vTx;
vec4 vd(int r,int i){return texelFetch(uVeh,ivec2(i,r),0);}
${BEND_GLSL}`;
const VC=/*glsl*/`
#ifdef USE_BATCHING
vec3 bdc=getBatchingColor(getIndirectIndex(gl_DrawID));vec2 rk=bdc.rg;
#else
vec2 rk=uRow;
#endif
int vr=int(rk.x+.5);vRK=rk;vT0=vd(vr,0);vT4=vd(vr,4);vT5=vd(vr,5);vSlot=floor(vcol.a*255.+.5);float dside=floor(vSlot/32.);vSlot-=dside*32.;vCol=vcol.rgb;vTx=uv;
`;
// kinds (rk.y): 0 body, 1 wheel, 2 add-on, 3 part in body space (doors, bonnet, engine bay), 4 low-poly body
const VB=/*glsl*/`
vec3 objectNormal=vec3(normal),bdP=vec3(position);vLP=vec4(position,0.);vDm=vec2(0.);bool gone=false,sheet=rk.y<.5||rk.y>2.5;
if(sheet&&dside>.5){int t=int(dside+.5);if(t>6)t=position.x>0.?7:8;gone=((int(vd(vr,7).w+.5)>>(t-1))&1)==1;if(gone&&rk.y>3.5){gone=false;vDm.y=1.;}}
if(vSlot>12.5&&vSlot<13.5){vec4 w=vd(vr,11);float nz=sqrt(max(.01,1.-w.x*w.x));vec3 n=vec3(0.,w.x,nz),pv=vec3(uv.x*4.-2.,(vcol.r*65280.+vcol.g*255.)/65535.*4.,0.);pv.z=(w.y-w.x*pv.y)/nz;float a=(uv.y*4.-2.)*w.z,c=cos(a),s=sin(a);vec3 q=position-pv;bdP=pv+q*c+cross(n,q)*s+n*(dot(n,q)*(1.-c)+.012*smoothstep(0.,.08,w.z));}
if(sheet&&vT4.z>.5){vec2 b=bend(bdP,objectNormal,vr,vd(vr,6).xyz,vd(vr,7).xyz);vDm.x=b.x;vLP.w=min(1.,b.y+b.x*.2);}
if(gone)bdP=vec3(0.);
`;
const FP=/*glsl*/`
uniform highp sampler2D uVeh;uniform sampler2D uAtlas;uniform sampler2D uAtlasM;uniform sampler2D uAtlas2;uniform sampler2D uDecal;uniform samplerCube uEnv;uniform float uEnvOn;uniform float uT;uniform float uNight;uniform float uWet;uniform vec3 uSkyTop;uniform vec3 uSkyHor;uniform vec3 uGnd;
flat varying vec4 vT0;flat varying vec4 vT4;flat varying vec4 vT5;flat varying vec2 vRK;varying vec4 vLP;varying vec2 vDm;varying vec3 vCol;flat varying float vSlot;varying vec2 vTx;
float bdAO,bdRefl,bdF0,bdSpec,bdShin,bdMetal;vec3 bdPaint;
vec4 vd(int i){return texelFetch(uVeh,ivec2(i,int(vRK.x+.5)),0);}
${PROBE_GLSL}
${CRACK_GLSL}
float bdTread=0.;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec4 decal(float cell,vec2 u){u=clamp(u,0.,1.);vec2 o=vec2(mod(cell,2.),floor(cell*.5));return textureLod(uDecal,(o*vec2(512.,64.)+vec2(4.,3.)+u*vec2(504.,58.))/1024.,clamp(log2(length(vViewPosition)*.1),0.,2.5));}
float inR(vec2 u){vec2 a=step(vec2(0.),u)*step(u,vec2(1.));return a.x*a.y;}
// sky + skyline gradient that slides with the world position: cheap, always plausible reflections
vec3 envC(vec3 d,vec3 w,float lod){if(uLocOn>.5)return streetEnv(d,w,lod);if(uEnvOn>1.5)return textureLod(uEnv,d,lod).rgb;vec3 sky=mix(uSkyHor,uSkyTop,pow(clamp(d.y,0.,1.),.55));
 if(uEnvOn>.5)sky=mix(sky,texture(uEnv,d).rgb,.75);
 float a=atan(d.x,d.z)*3.4+(w.x*d.z-w.z*d.x)*.035;float c=floor(a),f=fract(a);float h=mix(.06,.34,h21(vec2(c,7.)));h=mix(h,mix(.06,.34,h21(vec2(c+1.,7.))),smoothstep(.93,1.,f));
 float b=smoothstep(h+.02,h-.02,d.y)*step(-.02,d.y);vec3 bl=uSkyHor*.32+vec3(.012);vec2 wu=vec2(a*7.,d.y*42.),wf=abs(fract(wu)-.5);float wa=max(fwidth(d.x)+fwidth(d.z),fwidth(d.y)*2.)*20.;float wn=step(.6,h21(floor(wu)))*smoothstep(.42,.28,wf.x)*smoothstep(.42,.28,wf.y);bl+=mix(wn,.16,smoothstep(.25,.9,wa))*uNight*vec3(.85,.62,.36)*.42;
 vec3 g=uGnd*(.75+.25*vn(w.xz*.7+d.xz*3.));vec3 r=mix(sky,bl,b);return mix(g,r,smoothstep(-.05,.02,d.y));}
void livery(inout vec3 c,vec3 p,vec3 n,float L){vec3 s2=vd(1).rgb;float hx=vT5.x,y0=vT5.y,y1=vT5.z,hz=vT5.w,H=y1-y0;float side=step(.45,abs(n.x)),sx=p.x>0.?1.:-1.,top=step(.6,n.y);float v=(p.y-y0)/H,u=p.z/hz;
 if(L<1.5){float b=step(.36,v)*step(v,.62)*side;vec3 blue=vec3(.01,.09,.42);c=mix(c,blue,b);float g=step(.3,v)*step(v,.36)*side;c=mix(c,vec3(.55,.85,.02),g);
  float ck=step(.5,fract(p.z*1.6))*step(.36,v)*step(v,.62)*side*step(.52,abs(u+.02));c=mix(c,vec3(.55,.85,.02),ck);
  vec2 q=vec2(.5-sx*(p.z-.05)*.62,(.62-v)/.26);float t=decal(0.,q).a*inR(q)*side;c=mix(c,vec3(.95),t);
  float hd=top*step(.42,u)*step(v,.8);vec2 k=vec2(.5-p.x*.72,(p.z-hz*.52)/(hz*.2));t=decal(0.,vec2(1.-k.x,k.y)).a*inR(k)*hd;c=mix(c,blue,t);c=mix(c,blue,top*step(u,-.68)*step(v,.8)*step(abs(p.x),hx*.55));}
 else if(L<2.5){float b=step(.2,v)*step(v,.3);c=mix(c,vec3(.72,.02,.02),b*step(abs(n.y),.6));float ck=step(.3,v)*step(v,.36)*step(.5,fract(p.z*1.8))*side;c=mix(c,vec3(.85,.75,.02),ck);vec2 q=vec2(.5-sx*(p.z+hz*.42)*.55,(.93-v)/.13);c=mix(c,vec3(.72,.02,.02),decal(7.,q).a*inR(q)*side);}
 else if(L<3.5){float y=(v-.44)/.05;float ck=step(0.,y)*step(y,2.)*mod(floor(p.z*7.)+floor(y),2.)*side;c=mix(c,vec3(.02),ck);vec2 q=vec2(.5-sx*(p.z-.05)*.6,(.42-v)/.18);c=mix(c,vec3(.02),decal(10.,q).a*inR(q)*side);}
 else if(L<4.5){float tall=step(2.,H);float cz=tall*-hz*.3,wd=mix(1.9,3.1,tall),v0=mix(.36,.52,tall),vh=mix(.2,wd/8.7/H,tall);vec2 q=vec2(.5-sx*(p.z-cz)/wd,(v0+vh-v)/vh);vec4 d=decal(vT4.w,q);c=mix(c,d.rgb,d.a*inR(q)*side);float b=step(.28,v)*step(v,.33)*side;c=mix(c,s2,b*.9);}
 else if(L<5.5){float w=step(v,.17+.1*sin(u*3.+.6));c=mix(c,s2,w);float b=step(.88,v)*step(v,.93);c=mix(c,s2,b);vec2 q=vec2(.5-sx*(p.z+hz*.25)*.3,(.42-v)/.115);c=mix(c,s2*.5,decal(6.,q).a*inR(q)*side);}
 else if(L<6.5){float a=abs(p.x);float b=step(.09,a)*step(a,.33)*(1.-side);c=mix(c,s2,b);}
 else if(L<7.5){float w=v-.34-.12*u-.05*sin(u*4.);float b=smoothstep(.0,.01,w)*smoothstep(.17,.16,w+u*.08)*side;c=mix(c,s2,b);b=smoothstep(.0,.01,w+.05)*smoothstep(.025,.015,w+.05)*side;c=mix(c,s2,b);}
 else if(L<8.5){float w=v-.45+.06*u;c=mix(s2,c,smoothstep(-.004,.004,w));c=mix(c,vec3(.75),smoothstep(.012,.006,abs(w)));}
 else if(L<9.5){vec2 k=floor(vec2(p.x,p.z)*4.5);float f=step(h21(k),smoothstep(-.1,-.75,u)*1.3);float b=mod(k.x+k.y,2.)*max(f,step(u,-.6));if(side>.5){k=floor(p.zy*vec2(5.,5.));b=mod(k.x+k.y,2.)*step(h21(k),smoothstep(.25,-.7,u)*1.4);}c=mix(c,s2,b);}
 else{float n1=vn(vec2(p.z*1.6,(p.y+abs(p.x)*(1.-side))*7.));float f=u-.05-n1*.9+.25;float a=smoothstep(.0,.02,f);c=mix(c,mix(vec3(1.,.62,.02),vec3(.75,.04,.0),smoothstep(.45,.0,f)),a);}}
`;
const FM=/*glsl*/`
{float s=vSlot;vec3 p=vLP.xyz;bdRefl=0.;bdF0=.04;bdSpec=.12;bdShin=18.;bdMetal=0.;vec3 alb=vCol;bdPaint=vT0.rgb;float isP=0.;
 vec3 ln=cross(dFdx(p),dFdy(p));ln/=max(length(ln),1e-12);if(dot(ln,p-vec3(0.,.8,p.z*.8))<0.)ln=-ln;
 bdAO=1.;float ao=vCol.r;
 if(s<.5){vec3 pc=vT0.rgb;float L=vd(1).a;if(L>.5&&(vRK.y<.5||vRK.y>2.5))livery(pc,p,ln,L);bdAO=ao;isP=1.;alb=pc*ao;bdPaint=pc;}
 else if(s<1.5){float tn=vd(2).a;alb=mix(vec3(.045,.055,.065),vec3(.004),tn);alb*=.6+.6*smoothstep(.2,1.,(p.y-vT5.y)/(vT5.z-vT5.y));bdAO=ao;bdRefl=1.;bdF0=.1;bdSpec=.22;bdShin=1400.;if(vd(11).w>.5)discard;
  if(vT4.z>.5){float pn=floor(vCol.g*7.083+.5);vec4 G=vd(8);float g=pn<.5?G.x:pn<1.5?G.y:pn<2.5?G.z:pn<3.5?G.w:pn<4.5?min(G.z,.9):pn<5.5?min(G.w,.9):0.;
   if(g>1.5){alb=vec3(.006);bdRefl=0.;bdSpec=0.;}else if(g>.01){vec4 k=vd(13);float ck=pn<.5?cracks(vec2(p.x,p.y*1.4),k.xy*vec2(1.,1.4),g,k.z):cracks(pn<1.5?p.xy:p.zy,pn<1.5?vec2(k.z*.6-.3,vT5.z*.8):vec2(k.z*.5-.1,vT5.z*.78),g,k.z+pn*.13);alb=mix(alb,vec3(.5,.55,.57),ck*.85);bdRefl*=1.-ck*.75;}}}
 else if(s>7.5&&s<8.5||s>19.5&&s<23.5){bool tx=s>19.;vec3 t=tx?texture2D(uAtlas,vTx).rgb:vCol;alb=t*(tx?1.1:.4);bdAO=tx?.35+.65*ao:1.;bdRefl=.55;bdF0=.07;bdSpec=.9;bdShin=140.;vec4 l=vd(3),b=vd(10);float lum=dot(t,vec3(.34));float bl=p.x>0.?b.x:b.y;vec3 e=vec3(0.);
  float warm=step(t.b*2.2,t.r)*step(.12,t.r),red=step(t.g*2.6,t.r)*step(.06,t.r)*step(p.z,0.),org=(1.-red)*warm,wh=(1.-red)*(1.-org);
  if(s>22.5)e=vec3(1.,.36,.02)*bl*(1.+lum*4.);else if(s>21.5)e=vec3(l.z*(.8+lum*3.));else if(s>19.5&&s<20.5)e=l.x*vec3(1.,.95,.85)*(.55+lum*5.);
  else{if(p.z>0.)e+=wh*l.x*vec3(1.,.95,.85)*(1.+lum*5.);else e+=wh*l.z*(.4+lum*2.);
  e+=red*vec3(1.,.035,.02)*(l.x*.45+l.y*2.6)*(.35+lum*4.);e+=org*vec3(1.,.36,.02)*bl*3.;}
  if(vT4.z>.5){vec4 B=vd(9);float bk=p.z>0.?(p.x>0.?B.x:B.y):(p.x>0.?B.z:B.w);if(bk>.5){float q=step(.5,vn(p.xy*42.+p.z*20.));e*=.0;alb=mix(alb*.5,vec3(.012),q);bdRefl*=.15+.5*(1.-q);bdSpec*=1.-q;}}totalEmissiveRadiance+=e*(1.-vT4.y);}
 else if(s<3.5){vec3 t=texture2D(uAtlas,vTx).rgb,k=texture2D(uAtlasM,vTx).rgb;vec4 r=vd(2);float m=smoothstep(.35,.75,k.b)*smoothstep(.04,.2,t.r),disc=step(length((vTx-vec2(.3672,.1592))*vec2(1.,1.)),.046);bdAO=ao;alb=mix(t*1.15+.004,mix(t.r*r.rgb*1.7,t,disc),m)*ao;bdRefl=mix(.12*(1.-k.g),.95,m);bdF0=mix(.04,.45,m);bdMetal=m*.85;bdPaint=mix(r.rgb,vec3(.6),disc);bdSpec=m*.9+.05;bdShin=mix(10.,60.,m);
  if(vCol.g>.6&&m<.5){float q=vCol.g;alb=mix(vec3(.017),vec3(.026,.025,.024),smoothstep(.9,.97,q))*mix(.55,1.,ao);bdTread=1.;bdRefl=.05;bdSpec=.16;bdShin=14.;}}
 else if(s>15.5&&s<16.5){float q=vCol.g;float ring=.5+.5*sin(q*900.);alb=vec3(.42,.42,.43)*(.8+.2*ring)*mix(.5,1.,ao);bdPaint=vec3(.6);bdMetal=.8;bdRefl=.55;bdF0=.5;bdSpec=.8;bdShin=40.;if(q<.36){alb=vec3(.07,.065,.06);bdMetal=0.;bdRefl=.05;bdF0=.04;}
  else{float an=atan(p.y,p.z);vec2 h=vec2(fract(an*2.8648+(q>.72?.5:0.))-.5,(q-(q>.72?.83:.55))*4.);if(length(h*vec2(1.6,1.))<.2)alb*=.12;}}
 else if(s<5.5){float a=vd(3).a;alb=(vCol.b-vCol.r<.1?vCol*vec3(.03,.1,.75):vCol)*.5;bdRefl=.6;bdF0=.06;bdSpec=1.;bdShin=120.;float ph=fract(uT*1.55+(p.x>0.?.5:0.));float f=step(ph,.42)*step(.35,fract(ph*7.15));totalEmissiveRadiance+=vec3(.05,.22,1.)*a*(f*9.+.4);}
 else if(s<6.5){float c=vd(10).z;vec2 o=vec2(mod(c,8.),floor(c*.125));alb=texture2D(uDecal,(o*vec2(128.,32.)+vec2(1.)+vTx*vec2(126.,30.))/1024.+vec2(0.,.5)).rgb;bdRefl=.1;}
 else if(s<7.5){alb=vCol*.6;totalEmissiveRadiance+=vCol*(.12+uNight*1.3)*(1.-vT4.y);bdRefl=.2;}
 else if(s<9.5){if(decal(1.,vTx).a<.5)discard;alb=vec3(.01);}
 else if(s<10.5){vec3 t=texture2D(uAtlas2,vTx).rgb*vCol;float mx=max(t.r,max(t.g,t.b)),mn=min(t.r,min(t.g,t.b));float sat=(mx-mn)/max(mx,.02);float k=smoothstep(.35,.6,sat)*smoothstep(.02,.06,mx);vec3 pc=t.r>t.b?vd(1).rgb:vT0.rgb;alb=mix(t,pc*min(mx*1.7,1.1),k);isP=k;bdPaint=pc;bdRefl=.25*(1.-k);bdMetal=(1.-k)*smoothstep(.12,.4,mx)*.4;if(vRK.y>.5&&vRK.y<1.5)alb=mix(t*.6,vec3(mx)*vd(2).rgb*2.,smoothstep(.08,.2,mx));}
 else if(s<11.5){vec3 pc=vd(1).rgb;float L=vd(1).a;if(L>3.5&&L<4.5)livery(pc,p,ln,L);alb=pc*vCol;isP=1.;bdPaint=pc;}
 else if(s>12.5&&s<13.5){alb=vec3(.012);bdRefl=.12;bdShin=40.;}
 else if(s>17.5&&s<18.5){vec3 t=texture2D(uAtlas2,vTx).rgb;float k=smoothstep(.02,.1,t.r-t.b)*step(t.g*1.05,t.r);alb=t*vCol;bdAO=ao;bdRefl=mix(.12,.75,k);bdF0=.045;bdSpec=mix(.2,.9,k);bdShin=mix(24.,160.,k);}   // varnished wood and leather
 else if(s>18.5&&s<19.5)discard;   // clear screens of open boats: only drawn by the cabin pass
 else if(s>16.5&&s<17.5){alb=vCol*vd(2).rgb*1.35*mix(.55,1.,ao);bdPaint=alb;bdAO=ao;bdMetal=.8;bdRefl=.8;bdF0=.5;bdSpec=.85;bdShin=70.;}
 else if(s>13.5){vec3 t=texture2D(uAtlas,vTx).rgb,k=texture2D(uAtlasM,vTx).rgb;bdAO=ao;float mt=k.b;if(s>23.5){float mx=max(t.r,max(t.g,t.b)),mn=min(t.r,min(t.g,t.b)),q=smoothstep(.45,.75,(mx-mn)/max(mx,.02))*smoothstep(.02,.07,mx);vec3 pc=t.b>t.r?vd(1).rgb:vT0.rgb;t=mix(t,pc*min(mx*(vTx.y<.5?1.65:1.1),1.05),q);isP=q;bdPaint=mix(t,pc,q);mt*=1.-q;}else bdPaint=t;
  alb=t*ao;float gl=1.-k.g;bdMetal=mt*.85;bdRefl=gl*gl*.9+mt*.3;bdF0=mix(.04,.5,mt);bdSpec=gl*.7+.04;bdShin=mix(8.,140.,gl*gl);}
 float fin=vT0.a;
 if(isP>.01){float R=fin<.5?.9:fin<1.5?.07:fin<2.5?.85:1.;bdRefl=mix(bdRefl,R,isP);bdF0=mix(bdF0,fin<.5?.055:fin<1.5?.03:fin<2.5?.2:.12,isP);bdMetal=mix(bdMetal,fin<1.5?0.:fin<2.5?.6:.35,isP);bdSpec=mix(bdSpec,fin>.5&&fin<1.5?.1:1.1,isP);bdShin=mix(bdShin,fin>.5&&fin<1.5?9.:150.,isP);
  if(fin>1.5&&fin<2.5)alb*=.86+.28*vn(p.zy*90.+p.x*70.);}
 float low=1.-smoothstep(.0,.55,(p.y-vT5.y)/max(.3,vT5.z-vT5.y));float d=vT4.x*(.35+.75*low)*(.45+.8*vn(p.zy*5.+p.x*4.));if(s>.5&&s<1.5)d*=.45;d=clamp(d,0.,.85);alb=mix(alb,vec3(.16,.12,.075),d);bdRefl*=1.-d;bdSpec*=1.-d;
 float sc=0.;if(vLP.w>.01){vec3 an=abs(ln);vec2 g=an.y>.7?vec2(p.x,p.z):an.x>an.z?vec2(p.z,p.y):vec2(p.x,p.y);   // dragged along the other surface: streaks, bare metal only where it is worst
  float st=vn(vec2(g.x*2.6,g.y*74.))*.62+vn(vec2(g.x*11.,g.y*190.))*.38,pt=vn(g*3.1+4.)*.55+vn(g*8.3)*.45;sc=vLP.w*smoothstep(.42,.75,st*.6+pt*.55)*isP;alb=mix(alb,mix(alb*.42+.05,vec3(.27,.265,.26),smoothstep(.62,.78,st)*vLP.w),sc*.8);bdRefl*=1.-max(sc*.85,vLP.w*.3);bdSpec*=1.-sc*.6;}
 // key marks and scrapes: a few hair-thin lines, denser around dents, plus dull scuffed patches
 float sx=vd(10).w;if(sx>.01&&isP>.3){float hz=abs(ln.y)>.7?p.x:p.y,amt=clamp(sx*.5+vLP.w*.5,0.,.9),fw=length(vViewPosition);
  float L1=0.;for(int k=0;k<2;k++){float s1=k==0?1.:-1.;vec2 g=vec2(p.z*(2.3+float(k)),hz*31.+p.z*s1*(1.5+float(k)*2.)+vn(vec2(p.z*2.5,hz*3.+float(k)*9.))*1.5);float row=floor(g.y),x=g.x+h21(vec2(row,3.+float(k)))*9.,rn=h21(vec2(row,floor(x)));float f=abs(fract(g.y)-.5),e=fract(x),w=.01+.022*h21(vec2(row,floor(x)+5.)),aa=fwidth(g.y);
   L1=max(L1,smoothstep(w+aa,w*.4,f)*smoothstep(.02,.3,e)*smoothstep(.75,.5,e)*step(1.-amt*.15,rn));}
  L1*=smoothstep(16.,5.,fw);float sc2=smoothstep(.6,.8,vn(vec2(p.z*2.6,hz*7.)+7.))*smoothstep(.3,.9,amt)*(.25+.55*vn(vec2(p.z*22.,hz*190.)))*.55;
  alb=mix(alb,mix(alb*.45+.16,alb*.35,step(.45,bdPaint.g)),L1*.7*isP);alb=mix(alb,vec3(.2,.195,.19),sc2*isP);bdRefl*=1.-max(L1*.6,sc2);}
 if(vT4.z>.5){float nh=vd(13).w;if(nh>.5&&length(vViewPosition)<30.)for(int i=0;i<8;i++){if(float(i)>=nh)break;vec4 h=vd(14+i);float r=length(p-h.xyz)/h.w;if(r<3.2){alb=mix(alb,vec3(.42,.42,.43),smoothstep(2.6,1.5,r+vn(p.zy*160.)*.8));alb=mix(alb,vec3(.004),smoothstep(1.25,1.,r));bdRefl*=smoothstep(1.,3.2,r);bdSpec*=smoothstep(.9,1.4,r);}}}
 if(vDm.y>.5){alb=vec3(.012);bdRefl=0.;bdSpec=.02;isP=0.;}
 float bu=vT4.y;if(bu>.01){float k=vn(p.zy*6.+p.x*5.);alb=mix(alb,mix(vec3(.012),vec3(.09,.045,.025),k*k),bu);bdRefl*=1.-bu;bdSpec*=1.-bu*.9;}
 alb*=mix(1.,.82,uWet*isP);if(isP>.5||s<1.5)bdRefl=min(1.2,bdRefl+uWet*.25*(1.-bu));
 diffuseColor.rgb=alb*(1.-bdMetal*.55);}
`;
const FN=/*glsl*/`
if(bdTread>.5){float q=vCol.g,dist=length(vViewPosition);if(dist<9.){vec3 p=vLP.xyz;float an=atan(p.y,p.z),h;
  // tread: three grooves around, sipes across that are offset per rib; side wall: rings and a ribbed band
  float ty=vd(12).x;   // 0 road 1 sport 2 slick 3 rain 4 terrain
  float x=p.x*(ty>3.5?9.:ty>2.5?22.:17.),rib=floor(x+.5);float gr=1.-smoothstep(.0,.09,abs(fract(x+.5)-.5));
  float sp=abs(fract(an*(ty>3.5?5.5:ty>2.5?13.:9.5)+rib*(ty>3.5?.5:.37)+x*(ty>2.5&&ty<3.5?.6:.22))-.5);float tr=min(1.-gr,smoothstep(.03,ty>3.5?.2:.1,sp));if(ty>1.5&&ty<2.5)tr=1.;else if(ty>.5&&ty<1.5)tr=max(tr,step(1.5,abs(rib)));
  float rg=smoothstep(.0,.012,abs(q-.80))*smoothstep(.0,.01,abs(q-.88));float bd=step(.82,q)*step(q,.86)*.35*step(.5,fract(an*24.));
  float t=smoothstep(.93,.96,q);h=mix(rg+bd,tr*1.6,t);float k=smoothstep(9.,3.,dist)*.0035;
  vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1);vec3 gd=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)*k;normal=normalize(abs(dt)*normal-gd);
  diffuseColor.rgb*=mix(1.,mix(.35,1.05,tr),t*smoothstep(9.,4.,dist));}}
if(vDm.x>.02){vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(fn,normal)<0.)fn=-fn;normal=normalize(mix(normal,fn,clamp(vDm.x*1.5,0.,.7)));}   // creased metal shows its facets
if(vLP.w>.01){vec3 q=vLP.xyz*9.;normal=normalize(normal+(vec3(vn(q.zy+3.),vn(q.xz),vn(q.yx+7.))-.5)*vLP.w*.55);}
`;
const FE=/*glsl*/`
{vec3 V=normalize(vViewPosition);vec3 Rw=inverseTransformDirection(reflect(-V,normal),viewMatrix);float nv=clamp(dot(normal,V),0.,1.);float fr=bdF0+(1.-bdF0)*pow(1.-nv,5.);vec3 wp=(-vViewPosition)*mat3(viewMatrix)+cameraPosition;float isC=step(vSlot,.5)+step(10.5,vSlot)*step(vSlot,11.5)+step(23.5,vSlot);float rough=isC>.5?(vT0.a>.5&&vT0.a<1.5?4.5:0.):clamp(4.-bdShin*.02,0.,4.);
 rough=max(max(rough,isC*.9),min(4.5,log2(max(length(fwidth(Rw))*150.,1.))));   // one pixel mirrors a whole patch of the street on tight curves: take the matching mip, otherwise creases sparkle
 vec3 e=envC(Rw,wp,rough);
 if(isC>.5&&vT0.a<.5||vT0.a>1.5&&isC>.5){float cc=.045+.955*pow(1.-nv,5.);   // clear coat over a rough flake layer
  vec3 nw=inverseTransformDirection(normal,viewMatrix);vec3 base=envC(normalize(mix(Rw,nw,.35)),wp,4.)*bdPaint*1.5;outgoingLight+=base*bdMetal*bdRefl*.55*bdAO;outgoingLight*=1.-cc*bdRefl*.8;}
 vec3 tint=mix(vec3(1.),bdPaint*1.6,isC>.5?0.:bdMetal);if(vT0.a>2.5&&vSlot<.5)tint=mix(tint,bdPaint.gbr*1.8+.1,(1.-nv)*.8);
 outgoingLight+=e*tint*bdRefl*(isC>.5?max(fr*(vT0.a>1.5?.45:1.),.062)*1.2:fr+bdMetal*.28)*bdAO*bdAO;}
`;
export function makeMaterial(G,U){
  const m=new THREE.MeshPhongMaterial({color:0xffffff,specular:0xffffff,shininess:80});m.name='vehicle';
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,m.userData.u||{});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 vcol;\n').replace('#include <batching_pars_vertex>','#include <batching_pars_vertex>\n'+VP).replace('#include <color_vertex>',VC).replace('#include <beginnormal_vertex>',VB).replace('#include <begin_vertex>','vec3 transformed=bdP;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vViewPosition;\n'+FP).replace('#include <map_fragment>',FM).replace('#include <color_fragment>','').replace('#include <normal_fragment_maps>',FN).replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\nmaterial.specularColor=vec3(.05+bdF0)*bdSpec;material.specularShininess=bdShin;').replace('#include <envmap_fragment>',FE).replace('#include <specularmap_fragment>','float specularStrength=1.;').replace('#include <lights_phong_pars_fragment>',THREE.ShaderChunk.lights_phong_pars_fragment.replace('varying vec3 vViewPosition;',''))};
  m.customProgramCacheKey=()=>'vehicle8';return m}

/* ---- decals: 16 text cells 512x64 (top half) and 128 plate cells 128x32 (bottom half) ---- */
const LET='ABCDEFGHKLMNPRSTUVWXYZ';
export function makeDecals(){const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');const F='"Arial Black",Arial,"Helvetica Neue",sans-serif';
  const txt=(i,s,col,{font='900 50px '+F,sub=null,sp=null}={})=>{const X=(i%2)*512,Y=(i>>1)*64;x.save();x.beginPath();x.rect(X+2,Y+2,508,60);x.clip();x.fillStyle=col;x.textAlign='center';x.textBaseline='middle';x.font=font;const w=x.measureText(s).width;x.translate(X+256,Y+(sub?24:33));x.scale(Math.min(sp||9,488/w),sub?.8:1);x.fillText(s,0,0);x.restore();if(sub){x.fillStyle=col;x.textAlign='center';x.textBaseline='alphabetic';x.font='700 15px '+F;x.fillText(sub,X+256,Y+58)}};
  txt(0,'POLIZEI','#fff',{font:'900 58px '+F});txt(1,'TAXI','#000',{font:'900 60px '+F,sp:1.6});
  txt(2,'BRÖSEL & SOHN','#b3261e',{sub:'UMZÜGE · ENTRÜMPELUNG · SCHWEIGEN'});txt(3,'PAKETPFEIL','#0b6b3a',{sub:'HEUTE BESTELLT. IRGENDWANN DA.'});txt(4,'FISCH-KUTTE','#12508f',{sub:'FRISCH VOM FREIHAFEN'});txt(5,'ROHR-REX','#c65a1e',{sub:'SANITÄR · NOTDIENST 24 H'});
  txt(6,'LINIE 9 · VARRO VERKEHR','#111',{font:'900 40px '+F});txt(7,'NOTARZT','#b00',{font:'900 56px '+F,sp:1.4});txt(8,'VARROBRÄU','#5a3a10',{sub:'SEIT GESTERN'});txt(9,'WÄSCHEREI BLÜTE','#4b2a7a',{sub:'WIR KRIEGEN ALLES SAUBER'});txt(10,'BIENE-TAXI','#000',{sub:'FUNK 777 · KEINE QUITTUNG'});
  const plate=(i,s)=>{const X=(i%8)*128,Y=512+(i>>3)*32;x.fillStyle='#f2f1ea';x.fillRect(X,Y,128,32);x.fillStyle='#1b3f94';x.fillRect(X,Y,11,32);x.fillStyle='#ffc21a';x.fillRect(X+3,Y+5,5,5);x.strokeStyle='#15161a';x.lineWidth=2;x.strokeRect(X+1,Y+1,126,30);x.fillStyle='#15161a';x.textAlign='center';x.textBaseline='middle';x.font='700 23px "Arial Narrow",Arial,sans-serif';x.save();const w=x.measureText(s).width;x.translate(X+69,Y+17);x.scale(Math.min(1.05,106/w),1);x.fillText(s,0,0);x.restore()};
  const names=[];let sd=77;const R=n=>{sd=(sd*16807)%2147483647;return sd%n};for(let i=0;i<112;i++){names[i]=`PV ${LET[R(22)]}${LET[R(22)]} ${100+R(899)}`;plate(i,names[i])}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;t.minFilter=THREE.LinearMipmapLinearFilter;
  const custom=new Map();let nx=112;return{tex:t,names,/** cell for a custom text (16 slots, oldest reused) */cell(s){s=String(s).toUpperCase().slice(0,10);if(custom.has(s))return custom.get(s);const i=nx;nx=nx>=127?112:nx+1;for(const [k,v] of custom)if(v===i)custom.delete(k);custom.set(s,i);plate(i,s);t.needsUpdate=true;return i}}}
export function makeData(){const d=new Float32Array(W*ROWS*4),t=new THREE.DataTexture(d,W,ROWS,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t}
/** displacement cages, one row per vehicle */
export function makeCages(){const t=new THREE.DataTexture(new Float32Array(NODES*ROWS*4),NODES,ROWS,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t}
/** depth material of the shadow proxies: they bend like the bodies they stand for */
export function makeShadowDepth(U){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.name='vehicle-shadow-depth';m.onBeforeCompile=s=>{s.uniforms.uVeh=U.uVeh;s.uniforms.uDef=U.uDef;
    s.vertexShader=s.vertexShader.replace('#include <batching_pars_vertex>',`#include <batching_pars_vertex>\nuniform highp sampler2D uVeh;\nvec4 vd(int r,int i){return texelFetch(uVeh,ivec2(i,r),0);}\n${BEND_GLSL}`).replace('#include <begin_vertex>','vec3 transformed=vec3(position);\n#ifdef USE_BATCHING_COLOR\n{int r=int(getBatchingColor(getIndirectIndex(gl_DrawID)).r+.5);if(vd(r,4).z>.5){vec3 n=vec3(normal);bend(transformed,n,r,vd(r,6).xyz,vd(r,7).xyz);}}\n#endif')};
  m.customProgramCacheKey=()=>'vehshadow1';return m}
