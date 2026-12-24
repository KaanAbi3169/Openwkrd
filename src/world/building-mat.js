// One material for every wall, window, roof, railing and door of the city: texture array + parallax reveals + interior mapping.
import * as THREE from 'three';
// wall layers 0-23, window/door layers 24-63 (cells of assets/facade.webp, see tools/facades.mjs)
export const W={plain:0,stucco:1,crumble:2,patch:3,brick:4,pale:5,old:6,ashlar:7,panel:8,conc:9,corr:10,rust:11,clap:12,tile:13,slate:14,gravel:15,shutter:16,wood:17,grunge:18,hedge:19,mosaic:20,facade:21,awning:22,fins:23};
const REP=[2,3.5,3,3.2,1.5,1.9,1.7,3,2.7,2.5,2.7,1.8,1.25,2.7,2.7,2.5,2,1.8,11,1.5,1.6,2,1.7,3];   // metres per texture repeat
export const F={slum:24,board:25,ac:26,low:27,tall:28,shut:29,arch:30,arcade:31,glass:32,fins:33,grid:34,ribbon:35,resi:36,lobby:37,pan:38,villa:39,house:40,garage:41,high:42,dock:43,work:44,deco:45,balc:46,neon:47,shop:48,shop2:49,shutter:50,hosp:51,police:52,bars:53,graf1:54,graf2:55,graf3:56,vent:57,dHome:58,dApt:59,dGlass:60,dSteel:61,kiosk:62,attic:63};
// surface type (aL.z & 15): glow = lit at night, neon = flickers, bulbs = chasing lamps, screen = animated LED wall, beacon = red blink, uv = wall texture mapped by aUV, inside = lit vestibule, view = pane that looks into a room picture (aUV: 10 x picture + metres across, metres up)
export const T={none:0,glow:1,neon:2,bulbs:3,screen:4,beacon:5,water:6,uv:7,inside:8,led:9,view:10};
// per window layer: [room type 0 flat 1 shop 2 office 3 hall 4 dark, lit fraction, cell w, cell h]
const WI=Array.from({length:40},()=>[0,.5,2.8,3.3]);const wi=(l,...v)=>l.forEach(i=>WI[i-24]=v);
wi([25],4,0,2.8,3.3);wi([31,48,49,62],1,.86,3.4,3.4);wi([37],2,.93,3.6,3.6);wi([32,33,34,35],2,.46,3.2,3.3);wi([51],2,.62,3.4,3.6);wi([52],2,.6,3.4,3.6);wi([53],2,.4,3.2,3.6);wi([42],3,.5,4.5,6.2);wi([43,44,50],4,.35,4.5,6.2);wi([41],4,.2,3,2.8);wi([57,54,55,56],4,0,3,3);wi([58,59,61],3,.8,1.4,2.4);wi([60],3,.95,1.3,2.5);wi([38],0,.6,3.6,3.4);
export function facadeArray(img){const N=2048,S=256,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,N,N).data;const o=new Uint8Array(N*N*4);let p=0;for(let l=0;l<64;l++){const X=(l%8)*S*4,Y=(l>>3)*S;for(let y=S-1;y>=0;y--){const q=(Y+y)*N*4+X;o.set(d.subarray(q,q+S*4),p);p+=S*4}}c.width=c.height=1;
  for(const[l,k]of[[2,.42],[3,.7],[6,.72],[12,.55],[14,.6]]){const a=l*S*S*4,e=a+S*S*4,m=[0,0,0];for(let i=a;i<e;i+=4)for(let j=0;j<3;j++)m[j]+=o[i+j];for(let j=0;j<3;j++)m[j]/=S*S;for(let i=a;i<e;i+=4)for(let j=0;j<3;j++)o[i+j]=m[j]+(o[i+j]-m[j])*k}   // the photos of flaked plaster read as camouflage from across the street
  const t=new THREE.DataArrayTexture(o,S,S,64);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
// scanned relief per wall layer: [layer of wall_d*.webp or -1, metres per repeat, brick mask in G, how much of the old photo's structure stays]
const DT=Array.from({length:24},()=>[-1,1,0,1]);for(const[l,...v]of[[W.brick,0,3,1,0],[W.pale,1,1.9,1,0],[W.old,2,2,1,0],[W.stucco,3,2,0,.25],[W.plain,3,1.3,0,.3],[W.facade,3,1.6,0,.6],[W.ashlar,5,2.2,0,1],[W.panel,5,2.6,0,1],[W.conc,5,2.4,0,.6],[W.crumble,4,1.6,-1,1],[W.patch,4,1.8,-1,1]])DT[l]=v;
const VP=`
#ifdef W3D
attribute vec2 aPt;attribute vec4 iA;attribute vec4 iC;attribute vec4 iF;attribute vec4 iT;attribute vec4 iK;flat varying vec2 bPt0;varying vec3 bQ;varying float bAO;flat varying vec3 bFc;flat varying vec3 bTc;flat varying vec3 bRt;flat varying vec3 bOut;
#else
attribute vec4 aL;attribute vec4 aC;attribute vec2 aUV;attribute vec2 aW;
#endif
flat varying vec2 bW;flat varying float bRm;flat varying vec4 bD;uniform vec4 uDt[24];uniform float uRep[24];uniform vec4 uWI[40];
flat varying vec4 bL;flat varying vec4 bI;varying vec2 bUV;varying vec2 bWU;varying vec4 bC;varying vec3 bP;varying vec3 bN;
`;
const VM=`
#ifdef W3D
{bP=(instanceMatrix*vec4(transformed,1.)).xyz;bN=wN0;bL=vec4(iA.x,iA.y,0.,iA.z);bUV=position.xy+iK.xy;bC=iC;bW=vec2(mod(iK.z,100.),iK.w);bRm=floor(iK.z/100.);bPt0=vec2(aPt.x,iF.w);bQ=position;bAO=aPt.y/255.;bFc=iF.rgb;bTc=iT.rgb;
vec3 Tn=abs(bN.y)>.98?vec3(1.,0.,0.):normalize(vec3(bN.z,0.,-bN.x));vec3 Sn=cross(bN,Tn);bWU=vec2(dot(bP,Tn),dot(bP,Sn))/uRep[int(iA.y+.5)];bI=uWI[int(iA.x+.5)-24];bI.zw=bW;bD=uDt[int(iA.y+.5)];}
#else
{vec4 wp=vec4(transformed,1.);vec3 wn=normal;
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
#endif
bP=(modelMatrix*wp).xyz;bN=normalize(wn);bL=vec4(aL.x,aL.y,mod(aL.z,16.),aL.w);float alt=floor(aL.z/16.);bUV=aUV;bC=aC;
vec3 Tn=abs(bN.y)>.98?vec3(1.,0.,0.):normalize(vec3(bN.z,0.,-bN.x));vec3 Sn=cross(bN,Tn);float rp=uRep[int(aL.y+.5)];
bWU=bL.z>6.5&&bL.z<7.5?aUV:vec2(dot(bP,Tn),dot(bP,Sn))/rp;bI=aL.x>23.5?uWI[int(aL.x+.5)-24]:vec4(0.,0.,3.,3.);bI.x+=alt*10.;bD=uDt[int(aL.y+.5)];bW=vec2(mod(aW.x,100.),aW.y);bRm=floor(aW.x/100.);}
#endif
`;
const FP=`
uniform sampler2DArray uTex;uniform float uNight,uWet,uTime,uNear;uniform vec3 uFogColor,uSkyTop,uSunDir,uSunColor;
#ifdef BENV
uniform samplerCube uEnv;
#endif
flat varying vec4 bL;flat varying vec4 bI;varying vec2 bUV;varying vec2 bWU;varying vec4 bC;varying vec3 bP;varying vec3 bN;flat varying vec2 bW;flat varying float bRm;flat varying vec4 bD;
#ifdef WDET
precision highp sampler2DArray;uniform sampler2DArray uRoom;uniform sampler2DArray uWDet;
#endif
#ifdef W3D
flat varying vec2 bPt0;varying vec3 bQ;varying float bAO;flat varying vec3 bFc;flat varying vec3 bTc;flat varying vec3 bRt;flat varying vec3 bOut;
#endif
uniform sampler2D uOp;uniform vec4 uW;
float wh(ivec2 c,int s){uint h=uint(c.x)*0x8da6b343u^uint(c.y)*0xd8163841u^uint(s)*0xcb1ab31fu;h^=h>>13;h*=0x5bd1e995u;h^=h>>15;return float(h&0xffffu)/65535.;}
float bh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 bHue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
`;
const FM=`
vec3 bEm=vec3(0.);vec2 bB=vec2(0.);vec3 bNo=vec3(0.);float bSV=1.;
{vec3 N=normalize(bN);vec3 V=cameraPosition-bP;float dist=length(V);V/=dist;float sd=bL.w,ty=bL.z;
vec3 Tn=abs(N.y)>.98?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),Sn=cross(N,Tn);
vec3 tint=bC.rgb*bC.rgb*(.9+.1*bC.rgb);float ao=bC.a;
vec3 wl=texture(uTex,vec3(bWU,bL.y)).rgb*2.5;wl=mix(vec3(dot(wl,vec3(.3,.59,.11))),wl,.74);vec2 gu=vec2(dot(bP,Tn),dot(bP,Sn));
float gr=texture(uTex,vec3(gu*.083+sd*.0371,18.)).r;gr=mix(gr,texture(uTex,vec3(gu.x*.17,gu.y*.11+sd*.07,18.)).r,.45);
if(dist<26.&&bL.x<.5||dist<26.&&bL.x>23.){float dk=smoothstep(26.,8.,dist),d1=texture(uTex,vec3(gu*1.37+.21,9.)).g,d2=texture(uTex,vec3(gu.yx*.61+.4,1.)).g;wl*=mix(1.,.45+d1*1.05,dk*.75)*mix(1.,.5+d2*.95,dk*.5);}   // fine grain where the 256 px photo runs out of detail
float drip=texture(uTex,vec3(gu.x*.41,gu.y*.06+.3,18.)).r;
#ifdef WDET
if(bD.x>-.5){vec3 mean=textureLod(uTex,vec3(.5,.5,bL.y),8.).rgb*2.5;mean=mix(vec3(dot(mean,vec3(.3,.59,.11))),mean,.8);vec4 dt=texture(uWDet,vec3(gu/bD.y+sd*.137,bD.x));float lm=dt.r*dt.r*4.,big=texture(uWDet,vec3(gu/bD.y*.19+sd*.31,bD.x)).r;big=big*big*4.;
 if(bD.z>.5){vec3 bc=mean*mix(vec3(1.),vec3(1.12,.96,.9),clamp(lm*.6,0.,1.));wl=mix(mean*vec3(.92,.98,1.02)*1.08+.07,bc,smoothstep(.1,.6,dt.g))*mix(.35,1.,min(lm,1.))*max(1.,lm*.9);}
 else wl=mix(mean,wl,bD.w)*mix(1.,lm,bD.z<-.5?.42:.85);
 wl*=mix(1.,clamp(big,.5,1.5),.3);vec2 nx=dt.ba*2.-1.;bNo=(Tn*nx.x+Sn*nx.y)*(bD.z>.5?1.25:.9);}
#endif

float pt0=bL.y>11.5&&bL.y<12.5?.38:1.;   // painted boards are kept clean
vec3 wallc=wl*tint*mix(1.-.4*pt0,1.+.14*pt0,sqrt(gr))*mix(1.,mix(.66,1.04,smoothstep(.12,.62,drip))*mix(.8,1.03,smoothstep(.2,.6,texture(uTex,vec3(gu.x*.773+.37,gu.y*.045+.1,18.)).r)),pt0*smoothstep(.3,.75,texture(uTex,vec3(gu.x*.031+sd*.117,gu.y*.017+sd*.23,18.)).r)*smoothstep(150.,40.,dist));vec3 col=wallc;float day=1.-uNight;bool cut=false;
#ifdef W3D
int pt=int(bPt0.x+.5);ao*=mix(.38,1.,bAO);
if(pt==2){col=bFc*bFc*mix(.72,1.05,sqrt(gr))*mix(.8,1.02,smoothstep(.1,.6,drip));bNo*=.12;}
else if(pt==3){vec3 st=bD.z>.5?mix(vec3(.50,.45,.37),vec3(.36,.33,.29),fract(sd*.37)):tint*textureLod(uTex,vec3(.5,.5,bL.y),8.).rgb*2.7;
#ifdef WDET
 vec4 d5=texture(uWDet,vec3(gu/1.7,5.));st*=mix(1.,d5.r*d5.r*4.,.9);vec2 n5=d5.ba*2.-1.;bNo=(Tn*n5.x+Sn*n5.y)*.8;
#endif
 col=st*mix(.6,1.1,sqrt(gr));}
else if(pt==4){col=vec3(.06,.06,.062)*mix(.7,1.5,gr);bNo*=.1;}
else if(pt==5){col=bTc*bTc*1.35*mix(.65,1.1,sqrt(gr));bNo*=.12;}
else if(pt==6){col=(bL.x>49.5&&bL.x<50.5?bTc*bTc*.3+vec3(.25,.25,.24):vec3(.42,.42,.40))*mix(.55,1.05,sqrt(gr));bNo*=.1;}
else if(pt==7){col=texture(uTex,vec3(gu*.9,17.)).rgb*vec3(.8,.6,.42);bNo*=.2;}
if(pt==1&&bPt0.y>.5)discard;   // a furnished shop with its own pane stands behind (world/shopfit.js)
if(pt==1){vec2 uv=bUV,dx=dFdx(uv),dy=dFdy(uv);float fw=max(length(dx),length(dy));vec2 cell=floor(uv);float layer=bL.x,rt=bI.x,h0=bh(cell+sd*7.13),h1=bh(cell.yx*1.7+sd*3.1+9.),h2=bh(cell*2.3+sd+31.),vn=max(dot(V,N),.06);vec2 vt=vec2(dot(V,Tn),dot(V,Sn)),guv=uv;float g=1.;vec3 fc=vec3(.72,.76,.74);bool leaf=false;col=vec3(0.);bNo=vec3(0.);ao=bC.a;
#else
if(bL.x>.5&&bW.x>0.&&uW.w>0.){vec2 c0=floor(bUV);vec3 cc=bP+Tn*((c0.x+.5-bUV.x)*bW.x)+Sn*((c0.y+.5-bUV.y)*bW.y);
 if(distance(cc,uW.xyz)<uW.w){float al=floor(bI.x/10.),q=wh(ivec2(c0),int(sd+.5));int l=int(bL.x+.5);if(al>.5){if(al<1.5){if(q<.08)l=25;else if(q<.30)l=26;}else if(al<2.5){if(q<.4)l=29;}else if(al<3.5){if(q<.2)l=26;}else if(al<4.5){if(q<.3)l=50;}}
  vec4 op=texelFetch(uOp,ivec2(l-24,0),0);if(op.z>0.){cut=true;vec2 p=bUV-c0;float sp=texelFetch(uOp,ivec2(l-24,1),0).x;
   vec2 wm=fwidth(bUV)*.55;op+=vec4(wm,-wm);   // half a pixel of wall over the reveal, or the sky shines through the joint
   if(p.x>op.x&&p.x<op.z&&p.y>op.y&&p.y<op.w){if(sp>0.&&p.y>sp){vec2 e=(p-vec2((op.x+op.z)*.5,sp))/vec2((op.z-op.x)*.5,op.w-sp);if(dot(e,e)<1.)discard;}else discard;}}}}
if(bL.x>.5&&!cut){
 vec2 uv=bUV,dx=dFdx(uv),dy=dFdy(uv);float fw=max(length(dx),length(dy));vec2 cell=floor(uv);
 float layer=bL.x,alt=floor(bI.x/10.),rt=bI.x-alt*10.,h0=bh(cell+sd*7.13),h1=bh(cell.yx*1.7+sd*3.1+9.),h2=bh(cell*2.3+sd+31.);
 if(alt>.5){float q=wh(ivec2(cell),int(sd+.5));
  if(alt<1.5){if(q<.08)layer=25.;else if(q<.30)layer=26.;}       // slum: boarded up, AC box
  else if(alt<2.5){if(q<.4)layer=29.;}                            // shutters mixed in
  else if(alt<3.5){if(q<.2)layer=26.;}                            // AC boxes
  else if(alt<4.5){if(q<.3)layer=50.;}                            // some shops closed
 }
 float vn=max(dot(V,N),.06);vec2 vt=vec2(dot(V,Tn),dot(V,Sn));vec4 t=textureGrad(uTex,vec3(uv,layer),dx,dy);
 float g=smoothstep(.56,.42,t.a),f=smoothstep(.95,.78,t.a)*(1.-g);vec3 fc=t.rgb;vec2 guv=uv;
 bool leaf=layer>57.5&&layer<61.5;
 vec3 fr0=leaf&&layer!=60.?t.rgb*tint:t.rgb;if(!leaf){fr0=mix(vec3(dot(fr0,vec3(.3,.59,.11))),fr0,.68)*mix(.5,1.05,sqrt(gr))*mix(.72,1.03,smoothstep(.1,.6,drip));}   // painted parts age like the wall
 col=mix(wallc*t.rgb*2.,fr0,f)*(1.-g);
 if(dist<uNear&&g>.02&&!leaf){vec2 o=clamp(-vt/vn,-2.5,2.5)*.13/bI.zw;vec4 t2=textureGrad(uTex,vec3(uv+o,layer),dx,dy);float g2=smoothstep(.56,.42,t2.a);
  vec3 rev=mix(t2.rgb,wallc,step(.85,t2.a))*(o.y>0.&&abs(o.y)>abs(o.x)?.38:.62);col+=rev*g*(1.-g2);g*=g2;fc=t2.rgb;guv=uv+o;}
#endif
 if(g>.02){
  float lf=bI.y,on=step(h0,lf*smoothstep(.12+.5*h1,.3+.5*h1,uNight));if(fw>.4){float cs=exp2(ceil(log2(fw/.4)));vec2 cc2=floor(uv/cs);on=step(bh(cc2+sd*7.13),lf*.8)*uNight;h1=bh(cc2.yx+sd);h2=bh(cc2*2.3+sd+31.);}
  bool shop=rt>.5&&rt<1.5,office=rt>1.5&&rt<2.5;
  vec3 lc=shop?mix(vec3(1.,.74,.42),vec3(.92,.96,1.),step(.5,fract(sd*.137))):office?mix(vec3(.8,.93,1.),vec3(1.,.8,.52),step(.5,h1)):h1<.09?vec3(.35,.55,1.)*(.8+.3*sin(uTime*7.+h0*40.)*sin(uTime*3.1+h0*9.)):mix(vec3(1.,.55,.24),vec3(1.,.8,.5),h2);
  float li=shop?1.15:office?.8:.55+.75*h2;vec3 room;float cur=0.;float dl=.11;
#ifdef WDET
  if(bL.x>59.5&&bL.x<60.5)on=max(on,.55);
  bool pic=rt<2.5&&dist<uNear*1.6;if(pic){dl=.34;lc=mix(vec3(1.),lc,.3);if(shop||bL.x>36.5&&bL.x<37.5)on=max(on,step(h0,.93)*mix(.62,1.,uNight));}
#endif
  if(dist<uNear*1.6&&rt<3.5){vec2 sz=bI.zw;float D=shop?3.2:office?4.5:3.4;vec2 pf=fract(guv);vec3 o=vec3(pf*sz,0.),d=vec3(-vt,vn);
   vec3 iv=1./(abs(d)+1e-4);float tx=shop?1e3:(d.x>0.?sz.x-o.x:o.x)*iv.x,tyy=(d.y>0.?sz.y-o.y:o.y)*iv.y,tz=D*iv.z,tm=min(min(tx,tyy),tz);vec3 h=o+d*tm;float dep=h.z/D;
#ifdef WDET
   if(pic){D=sz.x;float v1=bh(cell*1.3+sd*2.7+4.),v2=bh(cell.yx*3.1+sd*1.9+17.);if(shop)D*=mix(.72,1.3,v1);   // neighbouring shop windows: other depth, crop and goods
    tm=min(min((d.x>0.?sz.x-o.x:o.x)*iv.x,tyy),D*iv.z);h=o+d*tm;vec2 q=vec2(h.x/sz.x,h.y/sz.y)-.5;if(fract(cell.x*.5+floor(cell.y)*.5+sd*.5)>.4)q.x=-q.x;if(shop){float zm=mix(.8,1.,v2);q=q*zm+vec2((v1-.5)*(1.-zm),(zm-1.)*.35);}
    float rm=shop||bL.x>36.5&&bL.x<37.5?(bRm>.5?bRm-1.:floor(fract(sd*.171)*6.)):office?10.+step(.72,h2):6.+floor(h1*3.99);float bl=rm>.5&&rm<1.5&&h.z<D-.01&&h.y>1.?18.:.8;room=textureGrad(uRoom,vec3(.5+q/(1.+h.z/D),rm),dx*bl,dy*bl).rgb*mix(1.05,.8,uNight);
    if(shop){float mx=max(room.r,max(room.g,room.b)),mn=min(room.r,min(room.g,room.b)),sat=smoothstep(.25,.6,(mx-mn)/(mx+.02));float hue=(room.g-mn)/(mx-mn+.01);sat*=1.-step(room.g,room.r)*step(room.b,room.g)*smoothstep(.2,.32,hue)*(1.-smoothstep(.78,.9,hue));if(d.y<0.&&tyy<=tm+.001)sat=0.;   // wood and floors keep their colour
     bool goods=rm<.5||rm>4.5;if(rm>1.5&&rm<2.5)sat*=.0;   // printed packs keep their colours
     float an=(v2-.5)*(goods?4.4:.35)*sat,cs=cos(an),sn=sin(an);vec3 k=vec3(.57735);room=max(room*cs+cross(k,room)*sn+k*dot(k,room)*(1.-cs),0.);room*=mix(vec3(1.),mix(vec3(1.05,.96,.84),vec3(.86,.96,1.04),v1),.55*(1.-sat));}}
   else{
#endif
   vec3 wc=shop?vec3(.78,.74,.68):mix(vec3(.8,.72,.6),mix(vec3(.55,.65,.6),vec3(.8,.55,.45),h1),h2*.7);
   if(tm==tz){room=wc;if(shop){vec2 s=vec2((h.x+cell.x*sz.x)*3.6+bh(vec2(floor(h.y*2.3),sd))*9.,h.y*2.3);vec2 si=floor(s),sf=fract(s);float q=bh(si+sd),q2=bh(si+5.),grp=bh(vec2(floor(si.x/5.),si.y)+sd);vec3 gc=mix(vec3(.72,.68,.6),bHue(grp),.32)*(.45+.5*q2);if(h.y<2.4)room=mix(vec3(.3,.26,.22),gc,step(.1,sf.y)*step(sf.y,.5+.4*q2)*step(.08+.35*q2,sf.x)*step(.34,q));}
    else{if(h.y<.95&&abs(h.x-sz.x*.5)<sz.x*(.2+.2*h0))room*=vec3(.42,.33,.28);else if(h.y>1.3&&h.y<2.2&&abs(h.x-sz.x*(.3+.4*h1))<.45)room=mix(room,bHue(h2)*.6+.1,.8);}}
   else if(tm==tx)room=wc*.8;else if(d.y>0.){room=vec3(.9);if(abs(h.x-sz.x*.5)<.3&&abs(h.z-1.6)<.9)room=vec3(2.6);}else room=office?vec3(.25,.27,.3):vec3(.4,.27,.17);
   room*=1.-.45*dep;
#ifdef WDET
   }
#endif
   if(rt<.5){float cx=abs(pf.x-.5);float w=.5-.5*fract(h1*7.);if(h2<.55&&h2>.2)cur=smoothstep(0.,.02,cx-(.10+w*.3));else if(h2<=.2)cur=smoothstep(0.,.02,pf.y-(.25+.5*h1));}
   else if(office&&h2<.4)cur=smoothstep(0.,.02,pf.y-(.35+.6*h1))*(.75+.25*step(.5,fract(pf.y*26.)));
  }else{room=vec3(.62,.55,.45);if(rt<.5&&h2<.5)room*=.7;}
#ifdef WDET
  if(leaf&&layer>59.5&&layer<60.5&&dist<uNear*1.6){float sg=step(.5,bC.g);vec2 pq=fract(guv);vec3 o=vec3(1.7+(sg>.5?1.-pq.x:pq.x-1.)*1.3,pq.y*2.5,.07),d=vec3(-vt,vn);vec3 iv=1./(abs(d)+1e-4);
   float tm=min(min((d.x>0.?3.4-o.x:o.x)*iv.x,(d.y>0.?3.4-o.y:o.y)*iv.y),3.4*iv.z);vec3 h=o+d*tm;room=textureLod(uRoom,vec3(.5+(h.xy/3.4-.5)/(1.+h.z/3.4),floor(bC.r*12.75)),clamp(log2(dist*.22),0.,5.)).rgb;lc=vec3(1.);li=.7;on=1.;cur=0.;}
#endif
  if(rt>3.5)room=vec3(.05);
  vec3 cc=mix(vec3(.85,.8,.7),mix(vec3(.6,.25,.2),vec3(.35,.45,.55),h0),step(.6,h1)*.7);room=mix(room,cc*.62,cur);
  vec3 bent=normalize(N+Tn*(h0-.5)*.05+Sn*(h1-.5)*.05);vec3 R=reflect(-V,bent);float fr=.1+.9*pow(1.-max(dot(V,bent),0.),4.);if(office||rt>.5&&bL.x>36.5&&bL.x<37.5)fr=max(fr,.42);
  if(shop)fr=max(fr,.17);float sil=.05+.3*bh(floor(R.xz*7.)+3.);vec3 sky=mix(uFogColor*1.05,uSkyTop,clamp(R.y*1.7,0.,1.));
#ifdef BENV
  sky=textureCube(uEnv,R).rgb*mix(1.7,.55-.42*on,uNight);sky*=mix(vec3(1.),mix(vec3(.2,.21,.22),vec3(1.),smoothstep(-.02,.03,R.y-sil)),day);   // the environment picture holds lit windows: over a lit room they looked like floating squares
#else
  sky=mix(uFogColor*vec3(.36,.38,.42),sky,smoothstep(-.015,.015,R.y-sil*step(-.2,R.y)));
#endif

  float sp=pow(max(dot(R,uSunDir),0.),220.);
  bEm=fc*(room*lc*li*(shop?mix(1.35,.8,uNight):1.35)*on+room*dl*day*(uFogColor+.25)+room*vec3(.018,.022,.032)*uNight)*(1.-fr*.8)+sky*fr*mix(vec3(1.),fc,.35)+uSunColor*sp*.9*day;bEm*=g;
  col+=g*fc*room*cur*.3;
 }
}
#ifdef W3D
// sun through the opening: the wall around it throws its shadow into the reveal
if(bQ.z<-.004){float so=dot(uSunDir,bOut);vec4 op=texelFetch(uOp,ivec2(int(bL.x+.5)-24,0),0);if(so<=0.01)bSV=0.;else{float k=-bQ.z/so;vec2 q=bQ.xy+vec2(dot(uSunDir,bRt),uSunDir.y)*k/bW,s=vec2(.02)+(-bQ.z)*.05/bW;vec2 a=smoothstep(op.xy-s,op.xy+s,q)*(1.-smoothstep(op.zw-s,op.zw+s,q));bSV=a.x*a.y;}}
#endif
if(ty>.5){vec3 e=tint;
 if(ty<1.5)bEm+=e*2.1*smoothstep(.1,.5,uNight);
 else if(ty<2.5){float s=sd*.73;float fl=1.;if(fract(sd*.317)>.72)fl=1.-.85*step(.9,fract(uTime*.13+s))*step(.45,fract(sin(floor(uTime*13.+s))*43.7));bEm+=e*(.12+2.5*fl*smoothstep(.05,.5,uNight));}
 else if(ty<3.5){vec2 q=fract(bUV)-.5;float dt=smoothstep(.36,.2,length(q));float ph=step(.5,fract((floor(bUV.x)+floor(bUV.y))/3.-uTime*1.6+.01));col*=.35;bEm+=e*dt*(.25+(.5+2.4*ph)*(.25+.75*uNight));}
 else if(ty<4.5){vec2 q=bUV;float md=fract(sd*.171+floor(uTime*.14+sd*.31)*.37),tt=uTime+sd;vec2 c=(floor(q*64.)+.5)/64.;vec3 a;
  // two printed colours per screen, slow movement: adverts, not a disco
  float pk=floor(fract(sd*.33)*5.);vec3 pa=pk<1.?vec3(.52,.05,.04):pk<2.?vec3(.03,.09,.24):pk<3.?vec3(.03,.2,.13):pk<4.?vec3(.62,.3,.05):vec3(.05,.05,.06),pb=pk<1.?vec3(.95,.86,.7):pk<2.?vec3(.55,.72,.85):pk<3.?vec3(.9,.8,.45):pk<4.?vec3(.09,.05,.03):vec3(.85,.16,.08);
  if(md<.25){float sw=smoothstep(.0,.5,abs(fract(c.x*.5+c.y*.25-tt*.05)-.5));a=mix(pa,pa*2.1,sw);a=mix(a,pb,step(abs(c.y-.5),.16)*step(.12,c.x)*step(c.x,.88)*step(.22,bh(vec2(floor(c.x*9.),sd))));}
  else if(md<.5){float r=length(c-vec2(.5,.5));a=mix(pa,pb,smoothstep(.02,0.,abs(r-.3-.03*sin(tt*.8))-.06)+smoothstep(.13,.11,r));}
  else if(md<.75){float b=.5+.5*sin(floor(c.x*9.)*2.4+tt*1.1);a=mix(pa*.45,pb,step(c.y,.12+.6*b)*step(.14,fract(c.x*9.)));}
  else a=mix(pa,pb,smoothstep(.02,0.,abs(c.y-.5-.16*sin(c.x*5.+tt*.7))-.09));
  vec2 px=abs(fract(q*64.)-.5);a*=dist<22.?smoothstep(.5,.3,max(px.x,px.y))*1.25:1.;col=vec3(.02);bEm=a*mix(.75,1.55,uNight);}
 else if(ty<5.5)bEm+=vec3(3.,.12,.05)*smoothstep(.75,1.,sin(uTime*2.4+sd))*(.35+.65*uNight);
 else if(ty<6.5){vec2 q=gu*1.3;float w=sin(q.x+uTime+sin(q.y*1.7+uTime*.7))*sin(q.y*1.3-uTime*.8+sin(q.x*1.1));w=pow(1.-abs(w),6.);col=vec3(.05,.42,.5)+w*.35;float fr=pow(1.-max(dot(V,N),0.),3.);bEm=uSkyTop*fr*.6+vec3(.03,.5,.6)*uNight*(.7+.8*w);}
 else if(ty>7.5&&ty<8.5)bEm+=col*mix(.28,1.05,uNight)*vec3(1.,.8,.55);
 else if(ty>9.5){vec3 rm=vec3(.5,.46,.4);
#ifdef WDET
  float lr=floor(bUV.x/10.);vec3 o=vec3(bUV.x-lr*10.,bUV.y,0.),d=vec3(dot(-V,Tn),dot(-V,Sn),max(dot(V,N),.06));d.z=max(d.z,.06);vec3 iv=1./(abs(d)+1e-4);float tm=min(min((d.x>0.?3.4-o.x:o.x)*iv.x,(d.y>0.?3.4-o.y:o.y)*iv.y),3.4*iv.z);vec3 h=o+d*tm;
  rm=textureLod(uRoom,vec3(.5+(h.xy/3.4-.5)/(1.+h.z/3.4),lr),clamp(log2(dist*.22),0.,5.)).rgb;
#endif
  col=vec3(0.);bEm+=rm*mix(.62,1.,uNight);}
 else if(ty>8.5)bEm+=e*2.4*(.35+.65*step(.4,fract(bUV.x*.5-uTime*.6)))*smoothstep(.05,.5,uNight);
}
if(ty<.5){float l=dot(col,vec3(.3,.59,.11));col=mix(vec3(l)*vec3(1.05,1.,.9),col,1.-.34*clamp((col.r-max(col.g,col.b))/(col.r+.03),0.,1.));}   // sun-bleached, dusty brick
col*=ao*mix(1.,.68,uWet*(.55+.45*clamp(1.-N.y,0.,1.)));
if(N.y>.9&&uWet>.01){float fr=pow(1.-max(dot(V,N),0.),4.)*uWet;bEm+=uFogColor*fr*.5;}
diffuseColor.rgb=col;if(dist<uNear*.6){float hg=dot(wl,vec3(.33))*(1.-step(.5,bL.x)*.999)+dot(col,vec3(.33))*step(.5,bL.x);
#ifdef W3D
hg=0.;
#endif
#ifdef WDET
if(bD.x>-.5&&(cut||bL.x<.5))hg*=bD.w*.5;
#endif
bB=vec2(dFdx(hg),dFdy(hg))*smoothstep(uNear*.6,uNear*.15,dist);}}
`;
export function makeMaterial(G,tex){const su=(G.sky&&G.sky.uniforms)||{};const own=(k,v)=>su[k]||{value:v};
  const U={uTex:{value:tex},uRep:{value:REP},uWI:{value:WI.map(v=>new THREE.Vector4(...v))},uNear:{value:70},uDt:{value:DT.map(v=>new THREE.Vector4(...v))},uWDet:{value:null},uRoom:{value:null},uW:{value:new THREE.Vector4(0,0,0,0)},uOp:{value:new THREE.DataTexture(new Float32Array(40*2*4),40,2,THREE.RGBAFormat,THREE.FloatType)},uNight:own('uNight',0),uWet:own('uWet',0),uTime:own('uTime',0),uFogColor:own('uFogColor',new THREE.Color(.5,.65,.8)),uSkyTop:own('uSkyTop',new THREE.Color(.15,.32,.6)),uSunDir:own('uSunDir',new THREE.Vector3(.4,.7,.5).normalize()),uSunColor:own('uSunColor',new THREE.Color(3,2.8,2.4))};
  const mk=w3=>{const m=new THREE.MeshLambertMaterial({color:0xffffff});m.defines=w3?{W3D:1}:{};if(su.uEnv&&su.uEnv.value){U.uEnv=su.uEnv;m.defines.BENV=1}m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+VP).replace('#include <begin_vertex>','#include <begin_vertex>'+VM);if(w3)s.vertexShader=s.vertexShader.replace('#include <defaultnormal_vertex>','vec3 wR=normalize(instanceMatrix[0].xyz),wO=instanceMatrix[2].xyz,wN0=normalize(wR*normal.x+vec3(0.,normal.y,0.)+wO*normal.z);vec3 transformedNormal=normalize((viewMatrix*vec4(wN0,0.)).xyz);bRt=wR;bOut=wO;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+FP).replace('#include <map_fragment>',FM).replace('#include <normal_fragment_maps>','{vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);vec3 r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1);vec3 nn=abs(dt)*normal-sign(dt)*(bB.x*r1+bB.y*r2)*.034;float ll=length(nn);if(ll>1e-9)normal=nn/ll;normal=normalize(normal+(viewMatrix*vec4(bNo,0.)).xyz);}').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=bSV;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=bEm;')};m.customProgramCacheKey=()=>'bld8'+(w3?'w':'');return m};const m=mk(false);m.userData.U=U;m.userData.own=!su.uNight;m.userData.mk=mk;return m}
/** signs: textured quads, aS = [mode, seed]; mode 0 painted (lamp lit) 1 light box 2 neon letters 3 metal letters 4 billboard 5 roof paint */
export function makeSignMaterial(G,tex,U){const m=new THREE.MeshLambertMaterial({map:tex,alphaTest:.32,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  m.onBeforeCompile=s=>{s.uniforms.uNight=U.uNight;s.uniforms.uTime=U.uTime;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aS;flat varying vec2 vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nflat varying vec2 vS;uniform float uNight,uTime;').replace('#include <emissivemap_fragment>',`{float n=smoothstep(.05,.45,uNight),k=vS.x<.5?.55:vS.x<1.5?1.25:vS.x<2.5?2.3:vS.x<3.5?1.:vS.x<4.5?.8:0.;float fl=1.;if(vS.x>1.5&&vS.x<2.5||vS.x>.5&&vS.x<1.5&&fract(vS.y*.317)>.8){float s=vS.y*.73;fl=1.-.8*step(.93,fract(uTime*.11+s))*step(.45,fract(sin(floor(uTime*14.+s))*43.7));}
 totalEmissiveRadiance+=diffuseColor.rgb*(k*n*fl+(vS.x>.5&&vS.x<2.5?.18:0.));}`)};m.customProgramCacheKey=()=>'bldsign1';return m}
