// One material for every wall, window, roof, railing and door of the city: texture array + parallax reveals + interior mapping.
import * as THREE from 'three';
// wall layers 0-23, window/door layers 24-63 (cells of assets/facade.webp, see tools/facades.mjs)
export const W={plain:0,stucco:1,crumble:2,patch:3,brick:4,pale:5,old:6,ashlar:7,panel:8,conc:9,corr:10,rust:11,clap:12,tile:13,slate:14,gravel:15,shutter:16,wood:17,grunge:18,hedge:19,mosaic:20,facade:21,awning:22,fins:23};
const REP=[2,3.5,3,3.2,1.5,1.9,1.7,3,2.7,2.5,2.7,1.8,1.8,2.7,2.7,2.5,2,1.8,11,1.5,1.6,2,1.7,3];   // metres per texture repeat
export const F={slum:24,board:25,ac:26,low:27,tall:28,shut:29,arch:30,arcade:31,glass:32,fins:33,grid:34,ribbon:35,resi:36,lobby:37,pan:38,villa:39,house:40,garage:41,high:42,dock:43,work:44,deco:45,balc:46,neon:47,shop:48,shop2:49,shutter:50,hosp:51,police:52,bars:53,graf1:54,graf2:55,graf3:56,vent:57,dHome:58,dApt:59,dGlass:60,dSteel:61,kiosk:62,attic:63};
// surface type (aL.z & 15): glow = lit at night, neon = flickers, bulbs = chasing lamps, screen = animated LED wall, beacon = red blink, uv = wall texture mapped by aUV, inside = lit vestibule
export const T={none:0,glow:1,neon:2,bulbs:3,screen:4,beacon:5,water:6,uv:7,inside:8,led:9};
// per window layer: [room type 0 flat 1 shop 2 office 3 hall 4 dark, lit fraction, cell w, cell h]
const WI=Array.from({length:40},()=>[0,.5,2.8,3.3]);const wi=(l,...v)=>l.forEach(i=>WI[i-24]=v);
wi([25],4,0,2.8,3.3);wi([31,48,49,62],1,.86,3.4,3.4);wi([37],2,.93,3.6,3.6);wi([32,33,34,35],2,.46,3.2,3.3);wi([51],2,.62,3.4,3.6);wi([52],2,.6,3.4,3.6);wi([53],2,.4,3.2,3.6);wi([42],3,.5,4.5,6.2);wi([43,44,50],4,.35,4.5,6.2);wi([41],4,.2,3,2.8);wi([57,54,55,56],4,0,3,3);wi([58,59,61],3,.8,1.4,2.4);wi([60],3,.95,1.3,2.5);wi([38],0,.6,3.6,3.4);
export function facadeArray(img){const N=2048,S=256,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,N,N).data;const o=new Uint8Array(N*N*4);let p=0;for(let l=0;l<64;l++){const X=(l%8)*S*4,Y=(l>>3)*S;for(let y=S-1;y>=0;y--){const q=(Y+y)*N*4+X;o.set(d.subarray(q,q+S*4),p);p+=S*4}}c.width=c.height=1;
  const t=new THREE.DataArrayTexture(o,S,S,64);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
const VP=`
attribute vec4 aL;attribute vec4 aC;attribute vec2 aUV;uniform float uRep[24];uniform vec4 uWI[40];
flat varying vec4 bL;flat varying vec4 bI;varying vec2 bUV;varying vec2 bWU;varying vec4 bC;varying vec3 bP;varying vec3 bN;
`;
const VM=`
{vec4 wp=vec4(transformed,1.);vec3 wn=normal;
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
#endif
bP=(modelMatrix*wp).xyz;bN=normalize(wn);bL=vec4(aL.x,aL.y,mod(aL.z,16.),aL.w);float alt=floor(aL.z/16.);bUV=aUV;bC=aC;
vec3 Tn=abs(bN.y)>.98?vec3(1.,0.,0.):normalize(vec3(bN.z,0.,-bN.x));vec3 Sn=cross(bN,Tn);float rp=uRep[int(aL.y+.5)];
bWU=bL.z>6.5&&bL.z<7.5?aUV:vec2(dot(bP,Tn),dot(bP,Sn))/rp;bI=aL.x>23.5?uWI[int(aL.x+.5)-24]:vec4(0.,0.,3.,3.);bI.x+=alt*10.;}
`;
const FP=`
uniform sampler2DArray uTex;uniform float uNight,uWet,uTime,uNear;uniform vec3 uFogColor,uSkyTop,uSunDir,uSunColor;
#ifdef BENV
uniform samplerCube uEnv;
#endif
flat varying vec4 bL;flat varying vec4 bI;varying vec2 bUV;varying vec2 bWU;varying vec4 bC;varying vec3 bP;varying vec3 bN;
float bh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 bHue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
`;
const FM=`
vec3 bEm=vec3(0.);vec2 bB=vec2(0.);
{vec3 N=normalize(bN);vec3 V=cameraPosition-bP;float dist=length(V);V/=dist;float sd=bL.w,ty=bL.z;
vec3 Tn=abs(N.y)>.98?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),Sn=cross(N,Tn);
vec3 tint=bC.rgb*bC.rgb*(.9+.1*bC.rgb);float ao=bC.a;
vec3 wl=texture(uTex,vec3(bWU,bL.y)).rgb*2.5;wl=mix(vec3(dot(wl,vec3(.3,.59,.11))),wl,.74);vec2 gu=vec2(dot(bP,Tn),dot(bP,Sn));
float gr=texture(uTex,vec3(gu*.083+sd*.0371,18.)).r;gr=mix(gr,texture(uTex,vec3(gu.x*.31,gu.y*.045+sd*.07,18.)).r,.45);
if(dist<26.&&bL.x<.5||dist<26.&&bL.x>23.){float dk=smoothstep(26.,8.,dist),d1=texture(uTex,vec3(gu*1.37+.21,9.)).g,d2=texture(uTex,vec3(gu.yx*.61+.4,1.)).g;wl*=mix(1.,.45+d1*1.05,dk*.75)*mix(1.,.5+d2*.95,dk*.5);}   // fine grain where the 256 px photo runs out of detail
float drip=texture(uTex,vec3(gu.x*.55,gu.y*.021+.3,18.)).r;
vec3 wallc=wl*tint*mix(.66,1.12,sqrt(gr))*mix(.8,1.04,smoothstep(.15,.55,drip));vec3 col=wallc;float day=1.-uNight;
if(bL.x>.5){
 vec2 uv=bUV,dx=dFdx(uv),dy=dFdy(uv);float fw=max(length(dx),length(dy));vec2 cell=floor(uv);
 float layer=bL.x,alt=floor(bI.x/10.),rt=bI.x-alt*10.,h0=bh(cell+sd*7.13),h1=bh(cell.yx*1.7+sd*3.1+9.),h2=bh(cell*2.3+sd+31.);
 if(alt>.5){float q=bh(cell+sd*1.9+77.);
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
 if(g>.02){
  float lf=bI.y,on=step(h0,lf*smoothstep(.12+.5*h1,.3+.5*h1,uNight));if(fw>.4){float cs=exp2(ceil(log2(fw/.4)));vec2 cc2=floor(uv/cs);on=step(bh(cc2+sd*7.13),lf*.8)*uNight;h1=bh(cc2.yx+sd);h2=bh(cc2*2.3+sd+31.);}
  bool shop=rt>.5&&rt<1.5,office=rt>1.5&&rt<2.5;
  vec3 lc=shop?mix(vec3(1.,.74,.42),vec3(.92,.96,1.),step(.5,fract(sd*.137))):office?mix(vec3(.8,.93,1.),vec3(1.,.8,.52),step(.5,h1)):h1<.09?vec3(.35,.55,1.)*(.8+.3*sin(uTime*7.+h0*40.)*sin(uTime*3.1+h0*9.)):mix(vec3(1.,.55,.24),vec3(1.,.8,.5),h2);
  float li=shop?1.15:office?.8:.55+.75*h2;vec3 room;float cur=0.;
  if(dist<uNear*1.6&&rt<3.5){vec2 sz=bI.zw;float D=shop?3.2:office?4.5:3.4;vec2 pf=fract(guv);vec3 o=vec3(pf*sz,0.),d=vec3(-vt,vn);
   vec3 iv=1./(abs(d)+1e-4);float tx=shop?1e3:(d.x>0.?sz.x-o.x:o.x)*iv.x,tyy=(d.y>0.?sz.y-o.y:o.y)*iv.y,tz=D*iv.z,tm=min(min(tx,tyy),tz);vec3 h=o+d*tm;float dep=h.z/D;
   vec3 wc=shop?vec3(.78,.74,.68):mix(vec3(.8,.72,.6),mix(vec3(.55,.65,.6),vec3(.8,.55,.45),h1),h2*.7);
   if(tm==tz){room=wc;if(shop){vec2 s=vec2((h.x+cell.x*sz.x)*3.6+bh(vec2(floor(h.y*2.3),sd))*9.,h.y*2.3);vec2 si=floor(s),sf=fract(s);float q=bh(si+sd),q2=bh(si+5.),grp=bh(vec2(floor(si.x/5.),si.y)+sd);vec3 gc=mix(vec3(.72,.68,.6),bHue(grp),.32)*(.45+.5*q2);if(h.y<2.4)room=mix(vec3(.3,.26,.22),gc,step(.1,sf.y)*step(sf.y,.5+.4*q2)*step(.08+.35*q2,sf.x)*step(.34,q));}
    else{if(h.y<.95&&abs(h.x-sz.x*.5)<sz.x*(.2+.2*h0))room*=vec3(.42,.33,.28);else if(h.y>1.3&&h.y<2.2&&abs(h.x-sz.x*(.3+.4*h1))<.45)room=mix(room,bHue(h2)*.6+.1,.8);}}
   else if(tm==tx)room=wc*.8;else if(d.y>0.){room=vec3(.9);if(abs(h.x-sz.x*.5)<.3&&abs(h.z-1.6)<.9)room=vec3(2.6);}else room=office?vec3(.25,.27,.3):vec3(.4,.27,.17);
   room*=1.-.45*dep;
   if(rt<.5){float cx=abs(pf.x-.5);float w=.5-.5*fract(h1*7.);if(h2<.55&&h2>.2)cur=smoothstep(0.,.02,cx-(.10+w*.3));else if(h2<=.2)cur=smoothstep(0.,.02,pf.y-(.25+.5*h1));}
   else if(office&&h2<.4)cur=smoothstep(0.,.02,pf.y-(.35+.6*h1))*(.75+.25*step(.5,fract(pf.y*26.)));
  }else{room=vec3(.62,.55,.45);if(rt<.5&&h2<.5)room*=.7;}
  if(rt>3.5)room=vec3(.05);
  vec3 cc=mix(vec3(.85,.8,.7),mix(vec3(.6,.25,.2),vec3(.35,.45,.55),h0),step(.6,h1)*.7);room=mix(room,cc*.62,cur);
  vec3 bent=normalize(N+Tn*(h0-.5)*.05+Sn*(h1-.5)*.05);vec3 R=reflect(-V,bent);float fr=.1+.9*pow(1.-max(dot(V,bent),0.),4.);if(office||rt>.5&&bL.x>36.5&&bL.x<37.5)fr=max(fr,.42);
  float sil=.05+.3*bh(floor(R.xz*7.)+3.);vec3 sky=mix(uFogColor*1.05,uSkyTop,clamp(R.y*1.7,0.,1.));
#ifdef BENV
  sky=textureCube(uEnv,R).rgb*1.7;
#else
  sky=mix(uFogColor*vec3(.36,.38,.42),sky,smoothstep(-.015,.015,R.y-sil*step(-.2,R.y)));
#endif

  float sp=pow(max(dot(R,uSunDir),0.),220.);
  bEm=fc*(room*lc*li*1.35*on+room*.11*day*(uFogColor+.25))*(1.-fr*.8)+sky*fr*mix(vec3(1.),fc,.35)+uSunColor*sp*.9*day;bEm*=g;
  col+=g*fc*room*cur*.3;
 }
}
if(ty>.5){vec3 e=tint;
 if(ty<1.5)bEm+=e*2.1*smoothstep(.1,.5,uNight);
 else if(ty<2.5){float s=sd*.73;float fl=1.;if(fract(sd*.317)>.72)fl=1.-.85*step(.9,fract(uTime*.13+s))*step(.45,fract(sin(floor(uTime*13.+s))*43.7));bEm+=e*(.12+2.5*fl*smoothstep(.05,.5,uNight));}
 else if(ty<3.5){vec2 q=fract(bUV)-.5;float dt=smoothstep(.36,.2,length(q));float ph=step(.5,fract((floor(bUV.x)+floor(bUV.y))/3.-uTime*1.6+.01));col*=.35;bEm+=e*dt*(.25+(.5+2.4*ph)*(.25+.75*uNight));}
 else if(ty<4.5){vec2 q=bUV;float md=fract(sd*.171+floor(uTime*.14+sd*.31)*.37),tt=uTime+sd;vec2 c=(floor(q*64.)+.5)/64.;vec3 a;
  if(md<.25)a=bHue(fract(c.y*.35+c.x*.2+tt*.09))*smoothstep(.1,.5,abs(fract(c.x*2.+c.y*2.-tt*.45)-.5)*1.6);
  else if(md<.5){float r=length(c-vec2(.5));a=mix(vec3(.05,.02,.12),bHue(fract(sd*.21+r*.4-tt*.1)),smoothstep(.06,.0,abs(fract(r*3.-tt*.5)-.5)-.18));}
  else if(md<.75){float b=bh(vec2(floor(c.x*12.),floor(tt*5.)));a=mix(vec3(.02,.03,.08),bHue(fract(.5+c.y*.35+sd*.1)),step(c.y,.15+.75*b));}
  else a=mix(bHue(fract(sd*.33))*.9,vec3(1.,.95,.85),smoothstep(.02,0.,abs(c.y-.5-.22*sin(c.x*7.+tt*1.4))-.07));
  vec2 px=abs(fract(q*64.)-.5);a*=dist<22.?smoothstep(.5,.3,max(px.x,px.y))*1.25:1.;col=vec3(.02);bEm=a*mix(.75,1.55,uNight);}
 else if(ty<5.5)bEm+=vec3(3.,.12,.05)*smoothstep(.75,1.,sin(uTime*2.4+sd))*(.35+.65*uNight);
 else if(ty<6.5){vec2 q=gu*1.3;float w=sin(q.x+uTime+sin(q.y*1.7+uTime*.7))*sin(q.y*1.3-uTime*.8+sin(q.x*1.1));w=pow(1.-abs(w),6.);col=vec3(.05,.42,.5)+w*.35;float fr=pow(1.-max(dot(V,N),0.),3.);bEm=uSkyTop*fr*.6+vec3(.03,.5,.6)*uNight*(.7+.8*w);}
 else if(ty>7.5&&ty<8.5)bEm+=col*mix(.28,1.05,uNight)*vec3(1.,.8,.55);
 else if(ty>8.5)bEm+=e*2.4*(.35+.65*step(.4,fract(bUV.x*.5-uTime*.6)))*smoothstep(.05,.5,uNight);
}
col*=ao*mix(1.,.68,uWet*(.55+.45*clamp(1.-N.y,0.,1.)));
if(N.y>.9&&uWet>.01){float fr=pow(1.-max(dot(V,N),0.),4.)*uWet;bEm+=uFogColor*fr*.5;}
diffuseColor.rgb=col;if(dist<uNear*.6){float hg=dot(wl,vec3(.33))*(1.-step(.5,bL.x)*.999)+dot(col,vec3(.33))*step(.5,bL.x);bB=vec2(dFdx(hg),dFdy(hg))*smoothstep(uNear*.6,uNear*.15,dist);}}
`;
export function makeMaterial(G,tex){const su=(G.sky&&G.sky.uniforms)||{};const own=(k,v)=>su[k]||{value:v};
  const U={uTex:{value:tex},uRep:{value:REP},uWI:{value:WI.map(v=>new THREE.Vector4(...v))},uNear:{value:70},uNight:own('uNight',0),uWet:own('uWet',0),uTime:own('uTime',0),uFogColor:own('uFogColor',new THREE.Color(.5,.65,.8)),uSkyTop:own('uSkyTop',new THREE.Color(.15,.32,.6)),uSunDir:own('uSunDir',new THREE.Vector3(.4,.7,.5).normalize()),uSunColor:own('uSunColor',new THREE.Color(3,2.8,2.4))};
  const m=new THREE.MeshLambertMaterial({color:0xffffff});if(su.uEnv&&su.uEnv.value){U.uEnv=su.uEnv;m.defines={BENV:1}}m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+VP).replace('#include <begin_vertex>','#include <begin_vertex>'+VM);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+FP).replace('#include <map_fragment>',FM).replace('#include <normal_fragment_maps>','{vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);vec3 r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1);vec3 nn=abs(dt)*normal-sign(dt)*(bB.x*r1+bB.y*r2)*.034;float ll=length(nn);if(ll>1e-9)normal=nn/ll;}').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=bEm;')};m.customProgramCacheKey=()=>'bld5';m.userData.U=U;m.userData.own=!su.uNight;return m}
/** signs: textured quads, aS = [mode, seed]; mode 0 painted (lamp lit) 1 light box 2 neon letters 3 metal letters 4 billboard 5 roof paint */
export function makeSignMaterial(G,tex,U){const m=new THREE.MeshLambertMaterial({map:tex,alphaTest:.32,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  m.onBeforeCompile=s=>{s.uniforms.uNight=U.uNight;s.uniforms.uTime=U.uTime;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aS;flat varying vec2 vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nflat varying vec2 vS;uniform float uNight,uTime;').replace('#include <emissivemap_fragment>',`{float n=smoothstep(.05,.45,uNight),k=vS.x<.5?.55:vS.x<1.5?1.25:vS.x<2.5?2.3:vS.x<3.5?1.:vS.x<4.5?.8:0.;float fl=1.;if(vS.x>1.5&&vS.x<2.5||vS.x>.5&&vS.x<1.5&&fract(vS.y*.317)>.8){float s=vS.y*.73;fl=1.-.8*step(.93,fract(uTime*.11+s))*step(.45,fract(sin(floor(uTime*14.+s))*43.7));}
 totalEmissiveRadiance+=diffuseColor.rgb*(k*n*fl+(vS.x>.5&&vS.x<2.5?.18:0.));}`)};m.customProgramCacheKey=()=>'bldsign1';return m}
