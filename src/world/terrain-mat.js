// Ground + water materials. One texture array (12 CC0 layers), one noise texture, one additive light map. All markings are analytic, so they stay crisp and never z-fight.
import * as THREE from 'three';
import {hash,smooth} from '../core/util.js';

export function layerArray(img){const S=512,N=12;const c=document.createElement('canvas');c.width=S*4;c.height=S*3;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,S*4,S*3);const D=new Uint8Array(S*S*4*N);
  for(let k=0;k<N;k++)D.set(x.getImageData((k%4)*S,(k/4|0)*S,S,S).data,k*S*S*4);c.width=c.height=1;
  const t=new THREE.DataArrayTexture(D,S,S,N);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t}

// RG: fbm / second fbm, BA: tileable normal xy
export function noiseTex(){const S=256,f=(seed,x,y,p)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v),h=(a,b)=>hash((a%p+p)%p,(b%p+p)%p,seed);return(h(i,j)*(1-s)+h(i+1,j)*s)*(1-t)+(h(i,j+1)*(1-s)+h(i+1,j+1)*s)*t};
  const fbm=(seed,x,y,p,o)=>{let a=.5,r=0,n=0;for(let k=0;k<o;k++){r+=a*f(seed+k,x*p,y*p,p);n+=a;a*=.55;p*=2}return r/n};
  const H=new Float32Array(S*S),D=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++)H[y*S+x]=fbm(31,x/S,y/S,8,3);
  const st=v=>Math.max(0,Math.min(255,((v-.5)*1.7+.5)*255));
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=(y*S+x)*4;D[i]=st(fbm(3,x/S,y/S,4,6));D[i+1]=st(fbm(17,x/S,y/S,6,5));D[i+2]=128+Math.max(-127,Math.min(127,(H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S])*900));D[i+3]=128+Math.max(-127,Math.min(127,(H[((y+1)%S)*S+x]-H[((y+S-1)%S)*S+x])*900))}
  const t=new THREE.DataTexture(D,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}

const PARS=`
precision highp sampler2DArray;
uniform sampler2DArray uLay;uniform sampler2D uNoi;uniform sampler2D uLM;uniform float uNightT,uWetT,uTimeT;uniform vec3 uSkyC,uSkyT,uSunD,uSunC;uniform vec4 uLB;uniform float uLampT;
in vec3 vWP;in vec3 vWN;flat in vec4 vM;in float vMix;in vec4 vTi;in vec4 vP;
const float SC[12]=float[12](.22,.2,.278,.17,.3,.42,.3,.16,.13,.2,.4,.09);
const float ORG[12]=float[12](1.,.3,0.,.8,0.,0.,0.,1.,1.,1.,0.,1.);
float gFlat,gPud,gRef;vec2 gB;
float ln(float d,float h){float f=fwidth(d)*.75+1e-4;return(1.-smoothstep(h-f*.5,h+f,abs(d)))*min(1.,h*2./f+.15);}
float bx(vec2 p,vec2 b){vec2 q=abs(p)-b;return max(q.x,q.y);}
float cov(float d){float f=fwidth(d)*.75+1e-4;return 1.-smoothstep(-f*.4,f,d);}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 lay(float l,vec2 uv,vec2 gx,vec2 gy){int i=int(l+.5);float s=SC[i];vec3 c=textureGrad(uLay,vec3(uv*s,l),gx*s,gy*s).rgb;
#ifdef HQ
  if(ORG[i]>0.){vec2 r=vec2(uv.y,-uv.x)*s*.31+.37;vec3 b=textureGrad(uLay,vec3(r,l),vec2(gx.y,-gx.x)*s*.31,vec2(gy.y,-gy.x)*s*.31).rgb;c=mix(c,sqrt(c*b)*1.03,.62*ORG[i]);}
#endif
  return c;}
// arrow pointing to +y, turn: 0 straight, +1 straight+right, -1 straight+left
float arrow(vec2 p,float turn){float d=bx(p-vec2(0.,-.2),vec2(.09,1.7));vec2 q=p-vec2(0.,1.5);d=min(d,max(abs(q.x)*.9+q.y*.38-.36,-q.y));
  if(turn!=0.){p.x*=turn;d=min(d,bx(p-vec2(.38,-.1),vec2(.38,.09)));q=vec2(p.y+.1,p.x-.72);d=min(d,max(abs(q.x)*.9+q.y*.45-.36,-q.y));}return d;}
float lakeE(vec2 w){vec2 q=(w-vec2(14.,-290.))/vec2(46.,25.);float t=atan(q.y,q.x+1e-5);return(length(q)-(1.+.1*sin(2.*t+1.)+.08*sin(3.*t+.5)))*30.;}
float park(vec2 w,float e,out float plz){float d=abs(e-6.);
  if(e>6.){vec2 p=abs(w-vec2(0.,-246.75)+6.*vec2(sin(w.y*.045),sin(w.x*.04+1.)))-vec2(74.,61.25);float o=length(max(p,0.))+min(max(p.x,p.y),0.)-32.;
   d=min(min(d,abs(o)),min(abs(w.y+226.-9.*sin((w.x-8.)*.045)),min(abs(w.x+68.-9.*sin(w.y*.05)),abs(w.x-80.-8.*sin(w.y*.045+2.)))));}
  plz=length(w-vec2(8.,-226.))-13.;return min(d-1.8,plz);}
float fieldD(vec2 w,out vec2 q){q=vec2(-14.-w.x+(-168.-w.y),w.x+14.+(-168.-w.y))*.7071;float fan=max(length(q)-24.,max(-q.x-1.5,-q.y-1.5));vec2 a=abs(q-9.5);return max(fan,6.5-max(a.x,a.y));}
float green(vec2 q){return min(min(abs(q.y-5.*sin(q.x*.06))-1.7,abs(q.x)-1.7),min(length(q)-8.,abs(abs(q.x)-abs(q.y)*1.3-14.)-1.3));}
`;
const FRAG=`
{
 vec2 w=vWP.xz;vec3 an=abs(vWN);vec2 uv=an.y>.55?w:(an.x>an.z?vWP.zy:vWP.xy);if(vM.w<3.5&&vP.x>.5&&vM.w<.5)uv=uv.yx;
 vec2 gx=dFdx(uv),gy=dFdy(uv);float kind=vM.w;float wear=vTi.a;
 vec4 n1=texture2D(uNoi,w*.0117);vec4 n2=texture2D(uNoi,w*.093+.3);
 vec3 c=lay(vM.x,uv,gx,gy);
 float t=vMix;if(vM.y!=vM.x){t=clamp((vMix+(n2.r*.65+n1.g*.35-.5)*.9-.5)*4.+.5,0.,1.);if(t>.003)c=mix(c,lay(vM.y,uv,gx,gy),t);}
 c*=vTi.rgb*1.275;
 float paint=0.;vec3 pc=vec3(.74,.73,.69);float road=0.,ygr=0.;
 float pudBase=.12;
 if(kind>7.5){ // carriageway: u across (+ = direction of travel a->b), v along from the junction box
  float u=vP.x,v=vP.y;float hw0=floor(vP.z/64.+.001),W=vP.z-hw0*64.;float nb=floor(vP.w/1024.),LN=vP.w-nb*1024.;float bits=kind-8.;bool za=mod(bits,2.)>.5,zb=bits>1.5;
  float au=abs(u),hw=W*.5;road=1.;float e0=za?5.2:.6,e1=zb?5.2:.6;float in01=step(e0,v)*step(v,LN-e1);
  float side=u>0.?1.:-1.;float ve=u>0.?LN-v:v;bool stopS=u>0.?zb:za; // distance to the junction ahead for this lane
  if(W>15.){ygr=ln(au-.17,.065);paint=max(ygr,ln(au-hw+.28,.05));float dv=ln(au-hw+4.,.06);float ds=smoothstep(0.,fwidth(v)+.05,abs(fract(v/6.)-.5)*6.-1.5);paint=max(paint,dv*max(ds*step(12.,min(v,LN-v)),step(min(v,LN-v),12.)));
   if(stopS){float lx=au-hw;vec2 a=vec2((lx+2.1)*1.,10.5-ve);vec2 b=vec2((lx+5.8),10.5-ve);if(abs(a.y)<3.){paint=max(paint,cov(arrow(a,1.)));paint=max(paint,cov(arrow(b,-1.)));}}
  }else{paint=ln(au-.15,.06);ygr=paint;
   float vb=v+hw0-15.25;if(vb>-.06&&vb<nb*7.5+.06){paint=max(paint,ln(au-hw+2.35,.05));float q=abs(fract(vb/7.5+.5)-.5)*7.5;paint=max(paint,ln(q,.05)*step(hw-2.35,au)*step(au,hw-.25));}
  }
  paint*=in01;
  if(stopS){paint=max(paint,cov(bx(vec2(au-hw*.5-.05,ve-5.),vec2(hw*.5-.35,.2)))*step(.2,au));}
  float vz=min(za?v:99.,zb?LN-v:99.);if(vz<3.9){float s=fract(u*.8+.5);float f=fwidth(u)*.8;float st=mix(smoothstep(0.,f+.02,.24-abs(s-.5)),.48,clamp(f*1.6-.3,0.,1.));st*=cov(abs(vz-2.2)-1.3);st=max(st,ln(abs(vz-2.2)-1.45,.1));paint=max(paint,st*step(au,hw-.3));ygr=0.;}
  // wheel tracks, oil line, gutter dirt
  float lane=W>15.?abs(abs(au-hw+4.)-1.9):abs(au-1.9);c*=1.-.1*smoothstep(.55,.1,abs(lane-.78));c*=1.-.16*smoothstep(.5,.0,lane)*n2.g;
  float gut=smoothstep(1.,.0,hw-au);c=mix(c,c*vec3(.62,.58,.5),gut*(.35+.65*n2.r));pudBase+=.16*smoothstep(2.2,.2,hw-au);
 }else if(kind>.5&&kind<1.5){road=1.;}
 else if(kind>1.5&&kind<2.5){road=1.;float r=mod(vP.y,17.);float col=abs(fract(vP.x/2.7)-.5)*2.7;float bay=max(step(r,5.2),step(11.8,r));paint=max(ln(1.35-col,.05)*bay,max(ln(r-5.2,.05)*0.,ln(mod(vP.y+8.5,17.)-8.5,.05)));paint*=step(vP.z,abs(vP.x))*-1.+1.;}
 else if(kind>2.5&&kind<3.5||kind>6.5&&kind<7.5){float pz=9.,e=9.,d;vec2 fq;if(kind<3.5){e=lakeE(w);d=park(w,e,pz);}else{d=green(vP.xy);pz=length(vP.xy)-8.;}
  float aa=fwidth(d)+.03;float on=1.-smoothstep(-aa,aa,d+(n2.g-.5)*.3*step(0.,pz));
  if(kind<3.5){float fd=fieldD(w,fq);float fa=1.-smoothstep(-.1,.15,fd+(n2.r-.5)*.5);if(fa>0.&&on<1.)c=mix(c,lay(9.,uv,gx,gy)*vec3(1.2,.86,.7),fa);
   if(length(fq)<60.&&min(fq.x,fq.y)>-.2)paint=max(max(ln(fq.x,.05)*step(0.,fq.y),ln(fq.y,.05)*step(0.,fq.x)),max(cov(bx(fq-vec2(16.,0.),vec2(.25))),cov(bx(fq-vec2(0.,16.),vec2(.25)))));c=mix(c,pc,paint*.7*(.5+n2.r*.5));paint=0.;}
  if(on>0.){vec3 g=mix(lay(0.,uv,gx,gy)*vec3(1.2,1.16,1.08),lay(9.,uv,gx,gy),.25);if(pz<0.){float R=kind<3.5?13.:8.;float r=pz+R;g=lay(6.,uv,gx,gy)*vec3(1.25,1.16,1.02);float ring=max(max(ln(r-R+.4,.3),ln(r-R*.62,.2)),ln(r-R*.3,.2));g=mix(g,vec3(.33,.16,.1)*(.7+n2.r*.6),ring*.85);}c=mix(c,g,on);}
  c*=1.-.32*smoothstep(.45,.0,abs(d))*(1.-on*.5)*step(0.,pz);c*=1.-.35*smoothstep(1.6,0.,e);
  float lawn=1.-on;c*=mix(vec3(1.),mix(vec3(.72,.76,.66),vec3(1.18,1.1,1.),n1.r),lawn);}
 // large scale variation
 float org=ORG[int(vM.x+.5)];c*=mix(.93,1.,org*.2+.6)+(n1.r-.5)*mix(.22,.5,org)+(n2.r-.5)*.16;
 if(road>.5){ // asphalt life: patches, cracks, stains, manholes
  vec2 pc0=floor(w/vec2(9.,13.));vec2 pf=w-(pc0+.5)*vec2(9.,13.);float h=h21(pc0+7.);if(h<.16+wear*.38){vec2 sz=vec2(.9+2.2*fract(h*37.),1.+4.*fract(h*91.));float d=bx(pf-(vec2(fract(h*53.),fract(h*71.))-.5)*2.,sz);float m=cov(d);c=mix(c,c*mix(.62,1.28,step(.6,fract(h*17.))),m*.85);c*=1.-.45*ln(d,.05);}
  c=mix(c,lay(1.,uv+3.7,gx,gy)*vTi.rgb*1.2,smoothstep(.62-wear*.35,.8-wear*.3,n1.g)*.9);
  vec2 oc=floor(w/6.5);float oh=h21(oc+31.);vec2 of=w-(oc+.2+.6*vec2(fract(oh*29.),fract(oh*47.)))*6.5;if(oh<.34)c*=1.-.5*smoothstep(.8,.1,length(of)+(n2.r-.5)*1.1);
  if(kind<1.5||kind>7.5){float hw2=(vP.z-floor(vP.z/64.+.001)*64.)*.5;float LN2=vP.w-floor(vP.w/1024.)*1024.;vec2 mf=kind<1.5?vP.xy-vec2(1.3,-.9):vec2(vP.x-(hw2>7.?-1.1:1.2),vP.y-LN2*.42);float r=length(mf);if(r<.6){float m=cov(r-.38);float g=max(ln(r-.38,.025),ln(fract(mf.x*7.)-.5,.12)*step(r,.32));c=mix(c,vec3(.11,.105,.1)*(1.-.55*g),m);c*=1.-.4*ln(r-.46,.08);paint*=1.-m;}}
  float wp=smoothstep(.28,.5,n2.g*.6+n1.r*.4+(.36-wear*.42));wp*=.62+.38*n2.r;paint*=wp;c=mix(c,mix(pc,vec3(.72,.42,.05),clamp(ygr*1.5,0.,1.)),paint*.88);
 }
 float lf=fwidth(w.x)+fwidth(w.y);if(wear>.62&&lf<.12){ // litter
  vec2 lc=floor(w/1.7);float lh=h21(lc+91.);if(lh<(wear-.55)*.55){vec2 q=w-(lc+.2+.6*vec2(fract(lh*131.),fract(lh*71.)))*1.7;float a=lh*400.;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;float m=cov(bx(q,vec2(.05+.09*fract(lh*19.),.04+.06*fract(lh*43.))));vec3 lcx=fract(lh*61.)<.5?vec3(.55,.53,.48):fract(lh*61.)<.7?vec3(.32,.22,.12):fract(lh*61.)<.85?vec3(.42,.08,.05):vec3(.08,.16,.3);c=mix(c,lcx,m*.85*smoothstep(.12,.05,lf));}}
 float soft=(vM.x>6.5&&vM.x<9.5&&!(vM.x>8.5&&t>.5))?1.:0.;
 gFlat=smoothstep(.8,.97,vWN.y);float ps=n1.g*.55+n2.r*.45;gPud=smoothstep(.66-pudBase-.12*uWetT,.72-pudBase-.12*uWetT+.02,ps)*smoothstep(.25,.7,uWetT)*gFlat*(1.-soft*.75)*(1.-step(3.5,kind)*step(kind,4.5));
 c*=1.-.35*uWetT;c=mix(c,c*vec3(.5,.52,.55),gPud);
 diffuseColor.rgb=max(c,vec3(.004));
 gWet=uWetT*(1.-soft*.8);
 float hgt=dot(diffuseColor.rgb,vec3(.33));gB=vec2(dFdx(hgt),dFdy(hgt))*(1.-gPud)*smoothstep(26.,5.,length(cameraPosition-vWP));
}`;
const OUT=`
{
 vec3 V=normalize(cameraPosition-vWP);vec2 w=vWP.xz;
 vec2 luv=(w-uLB.xy)*uLB.zw;vec3 lm=texture2D(uLM,luv).rgb;lm*=lm;
 outgoingLight+=diffuseColor.rgb*lm*uLampT*5.5;gRef=0.;
 {vec3 H=normalize(V+uSunD);float nh=max(dot(normalize(vWN),H),0.),fr=pow(1.-max(dot(V,H),0.),5.);outgoingLight+=uSunC*reflectedLight.directDiffuse*(.5*pow(nh,18.)+1.6*fr*pow(nh,40.))*(1.-gWet)*(1.-uNightT);}
 if(gWet>.01){vec4 rn=texture2D(uNoi,w*.21+vec2(uTimeT*.03,uTimeT*.021));vec2 rp=(rn.ba-.5)*mix(.35,.12,gPud);vec3 N=normalize(vWN+vec3(rp.x,0.,rp.y));float f=pow(1.-max(dot(N,V),0.),4.);float k=gWet*(.03+.5*f)*mix(.35,1.,gPud)+gPud*.05;
  vec3 R=reflect(-V,N);outgoingLight=mix(outgoingLight,mix(uSkyC,uSkyT,clamp(R.y*1.3,0.,1.))*.9,clamp(k,0.,.8));gRef=clamp(k*1.5,0.,.85)*gFlat;
  vec2 dir=normalize(w-cameraPosition.xz+1e-3);vec3 g=vec3(0.);for(int i=1;i<4;i++){vec3 q=texture2D(uLM,luv+(dir*float(i)*4.5+rp*7.)*uLB.zw).rgb;g+=q*q;}
  outgoingLight+=g*uLampT*gWet*mix(.22,1.1,gPud)*(.12+f);
  outgoingLight+=uSunC*.35*pow(max(dot(R,uSunD),0.),mix(60.,500.,gPud))*mix(.25,2.,gPud)*gWet*(1.-uNightT);}
}
`;
export function groundMaterial(U){const m=new THREE.MeshLambertMaterial({color:0xffffff});m.name='ground';m.defines={HQ:1,BD_NOLAMP:1};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nin vec4 aT;in vec4 aM;in vec4 aP;out vec3 vWP;out vec3 vWN;flat out vec4 vM;out float vMix;out vec4 vTi;out vec4 vP;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;vM=vec4(aM.x,aM.y,0.,aM.w);vMix=aM.z/255.;vTi=aT;vP=aP;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS+'float gWet;').replace('#include <map_fragment>',FRAG).replace('#include <normal_fragment_maps>','{vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);vec3 r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1);vec3 gd=sign(dt)*(gB.x*r1+gB.y*r2)*.1;vec3 nn=abs(dt)*normal-gd;float ll=length(nn);if(ll>1e-9)normal=nn/ll;}').replace('#include <opaque_fragment>',OUT+'#include <opaque_fragment>\ngl_FragColor.a=1.-gRef;')};
  m.customProgramCacheKey=()=>'ground'+(m.defines.HQ||0);return m}

/* ---------------------------------------------------------------- water */
export const WAVES=[[.045,.021,.9,.16],[-.031,.052,1.15,.11],[.09,-.07,1.7,.05]];   // kx,kz,omega,amp
export const waveAmp=d=>smooth(0,5,d);
const wg=WAVES.map(([a,b,w,k])=>`h+=${k.toFixed(3)}*sin(p.x*${a.toFixed(4)}+p.y*${b.toFixed(4)}+uTimeT*${w.toFixed(3)});`).join('');
export function waterMaterial(U){const m=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:true});m.name='water';
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nin float aD;uniform float uTimeT;out float vD;out vec3 vWP;float wave(vec2 p){float h=0.;${wg}return h;}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>\nvD=aD;transformed.y+=wave(position.xz)*smoothstep(0.,5.,aD);vWP=transformed;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform sampler2D uNoi,uLM;uniform float uNightT,uWetT,uTimeT;uniform vec3 uSkyC,uSkyT,uSunD,uSunC;uniform vec4 uLB;uniform float uLampT;in float vD;in vec3 vWP;`)
      .replace('#include <map_fragment>',`
 vec2 w=vWP.xz;vec3 V=cameraPosition-vWP;float dist=length(V);V/=dist;float pond=step(vD,-50.);float D=mix(vD,1.1,pond);float calm=mix(1.,.35,pond);
 vec4 a=texture2D(uNoi,w*.031+vec2(uTimeT*.011,uTimeT*.007)),b=texture2D(uNoi,w*.083-vec2(uTimeT*.017,-uTimeT*.013)),e=texture2D(uNoi,w*.0063+uTimeT*.0012);
 vec2 nn=((a.ba-.5)*.8+(b.ba-.5)*.7+(e.ba-.5)*.5)*calm/(1.+dist*.004);vec3 N=normalize(vec3(nn.x,1.3,nn.y));
 float day=1.-uNightT;float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);F=min(F,.82);
 vec3 deep=mix(vec3(.012,.085,.12),vec3(.03,.045,.03),pond),shal=mix(vec3(.05,.3,.29),vec3(.05,.07,.035),pond);float dd=clamp(D/5.,0.,1.);vec3 c=mix(shal,deep,sqrt(dd))*mix(.07,1.,day)*(.85+.3*e.r)*mix(1.,.6,uWetT);
 vec3 R=reflect(-V,N);c=mix(c,mix(uSkyC,uSkyT,clamp(R.y*1.4,0.,1.))*.92,F);
 c+=uSunC*pow(max(dot(R,uSunD),0.),260.)*1.1*day*(1.-uWetT*.8);
 // city lights smeared on the surface at night
 vec2 dir=normalize(w-cameraPosition.xz+1e-3);vec3 g=vec3(0.);for(int i=0;i<4;i++){vec2 q=clamp((w+dir*(6.+float(i*i)*17.)+nn*40.-uLB.xy)*uLB.zw,.002,.998);vec3 l=texture2D(uLM,q).rgb;g+=l*l;}c+=g*uLampT*1.3*(.25+F);
 // shore foam: breathing swash line + broken crests
 float sw=.16+.12*sin(uTimeT*.7+e.r*9.+w.x*.03);float fo=smoothstep(sw+.22,sw,D+(a.r-.5)*.34);float band=smoothstep(.86,.98,sin(D*5.2+uTimeT*.75+a.g*4.)*.5+.5)*smoothstep(1.7,.4,D)*smoothstep(.42,.6,b.r);float cap=smoothstep(.8,.95,a.r*.5+b.g*.5)*smoothstep(1.5,5.,D)*.14;
 fo=clamp(max(fo*smoothstep(.2,.5,b.r+.2),max(band*.8,cap)),0.,1.)*(1.-pond);c=mix(c,vec3(.82,.88,.88)*mix(.09,.95,day),fo*.85);
 diffuseColor.rgb=c;diffuseColor.a=mix(clamp(smoothstep(-.02,.1,D)*(.35+D*.5)+F*.5+fo,0.,1.),.86,pond);
`)};return m}
