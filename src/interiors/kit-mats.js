// Procedural tileable material array (one sampler2DArray for every interior) + the three interior shaders.
import * as THREE from 'three';
const S=256,PI=Math.PI;
// name: [tile size in metres, default tint, gloss 0..1, painter(u,v,x,y)->grey or [r,g,b]]
const N=new Float32Array(S*S);{let a=1234567;for(let i=0;i<N.length;i++){a=Math.imul(a^a>>>15,2246822519)+i|0;N[i]=((a^a>>>13)>>>0)/4294967296}}
const nz=(x,y)=>N[((y&(S-1))*S)+(x&(S-1))];
const sm=(x,y,c)=>{const n=S/c;let i=Math.floor(x/c),j=Math.floor(y/c),f=x/c-i,g=y/c-j;f=f*f*(3-2*f);g=g*g*(3-2*g);const w=(a,b)=>nz(((a%n)+n)%n*7+c,((b%n)+n)%n*13+c);return(w(i,j)*(1-f)+w(i+1,j)*f)*(1-g)+(w(i,j+1)*(1-f)+w(i+1,j+1)*f)*g};
const fbm=(x,y)=>sm(x,y,64)*.5+sm(x,y,32)*.25+sm(x,y,16)*.15+sm(x,y,8)*.1;
const mod=(a,b)=>((a%b)+b)%b,gap=(v,p,w)=>{const m=mod(v,p);return m<w||m>=p-w*0?1:0};
const wood=(along,across,id)=>{const g=sm(along+id*37,across*8+id*91,16)*.5+sm(along*2+id*11,across*16,8)*.5;return .74+.2*g+(nz(id*17,id*5)-.5)*.2};
const MATS={
 plain:[1,'#cccccc',0,(u,v,x,y)=>1],
 parquet:[1.6,'#a9744a',.45,(u,v,x,y)=>{const r=Math.floor(y/32),o=(r%2)*64,c=Math.floor(mod(x+o,S)/128),m=mod(x+o,128),q=y%32;return m<1.5||q<1.5?.5:wood(x,y,r*3+c+1)}],
 planks:[2,'#8f6a48',.18,(u,v,x,y)=>{const r=Math.floor(y/42.67),q=y%42.67,o=nz(r*9,3)*S,m=mod(x+o,S);return q<2||m<2?.42:wood(x,y,r+1)}],
 herring:[1.2,'#9a6c42',.45,(u,v,x,y)=>{const w=32,a=Math.floor(x/w),b=Math.floor(y/w),k=mod(a+b,4),h=k<2;const id=h?(a-k)*7+b*3:a*5+(b-(k-2))*11;const ex=h?mod(x-(a-k)*w,64):x%w,ey=h?y%w:mod(y-(b-(k-2))*w,64);return ex<1.5||ey<1.5?.5:h?wood(x,y,mod(id,29)+1):wood(y,x,mod(id,31)+1)}],
 tiles:[1.2,'#d9dcd8',.5,(u,v,x,y)=>{const p=64,m=x%p,q=y%p;return m<2||q<2?.55:.92+.06*fbm(x,y)+(nz(x>>6,y>>6)-.5)*.05}],
 checker:[1.2,'#ffffff',.55,(u,v,x,y)=>{const p=64,m=x%p,q=y%p;if(m<1||q<1)return .4;return((x>>6)+(y>>6))%2?.16+.05*fbm(x,y):.84+.08*fbm(x,y)}],
 bigtile:[2.4,'#cfc8ba',.6,(u,v,x,y)=>{const m=x%128,q=y%128;return m<1||q<1?.62:.84+.14*fbm(x,y)+(nz(x>>7,(y>>7)+9)-.5)*.05}],
 marble:[2.4,'#ece7df',.85,(u,v,x,y)=>{const f=fbm(x,y),w=Math.abs(Math.sin((x+y*2)/S*PI*2+f*11)),t=Math.abs(Math.sin((x*3-y)/S*PI*2+sm(x,y,32)*9));const k=1-.36*Math.pow(1-w,7)-.16*Math.pow(1-t,9);const e=x%128<1||y%128<1?.8:1;return[k*e,k*e*.99,k*e*.97]}],
 carpet:[1,'#7c5a4e',0,(u,v,x,y)=>.76+.24*nz(x,y)+(sm(x,y,8)-.5)*.1],
 concrete:[3,'#a09d96',.12,(u,v,x,y)=>.66+.34*fbm(x,y)+(nz(x,y)-.5)*.08-(nz(x>>1,y>>1)>.992?.2:0)],
 brick:[1.3,'#a65a44',0,(u,v,x,y)=>{const r=Math.floor(y/21.34),o=(r%2)*32,m=mod(x+o,64),q=y%21.34;if(m<3||q<3)return[1.05,1.25,1.35].map(k=>k*(.62+.1*nz(x,y)));const i=Math.floor(mod(x+o,S)/64);return .68+.3*nz(i*5+1,r*7+2)+(nz(x,y)-.5)*.14}],
 stripes:[1,'#b9a884',0,(u,v,x,y)=>((x>>5)%2?.97:.84)-((x%32)<1?.14:0)+(nz(x,y)-.5)*.03],
 damask:[1,'#7a3340',.05,(u,v,x,y)=>{const f=(a,b)=>{const p=mod(a,128)/64-1,q=mod(b,128)/64-1,r=Math.hypot(p,q*.8),t=Math.atan2(q,p);return r<.42+.26*Math.cos(t*4)*Math.cos(t*2)&&r>.12?1:0};return .82+.2*Math.max(f(x,y),f(x+64,y+64))+(nz(x,y)-.5)*.03}],
 plaster:[3,'#d8d2c4',0,(u,v,x,y)=>.92+.1*fbm(x,y)+(nz(x,y)-.5)*.03],
 woodpanel:[1.2,'#6f4a30',.35,(u,v,x,y)=>{const m=x%85.33,q=y%S;const id=Math.floor(x/85.33)+3;if(m<3)return .45;const b=m<12||m>76?.92:1;const e=m>11&&m<14?.7:1;return wood(q,x,id)*b*e}],
 metal:[1.5,'#a7adb5',.6,(u,v,x,y)=>.86+.1*sm(x*1,y*16,8)+(nz(3,y)-.5)*.1],
 ceiltile:[1.2,'#e4e3dd',0,(u,v,x,y)=>{const m=x%128,q=y%128;if(m<3||q<3)return .72;return .95-(nz(x>>1,y>>1)>.93?.16:0)}],
 fabric:[.5,'#8c8f96',0,(u,v,x,y)=>.8+.2*(((x>>2)+(y>>2))%2)*.6+(nz(x>>1,y>>1)-.5)*.12],
 terrazzo:[1.6,'#d8d0c2',.6,(u,v,x,y)=>{const c=8,i=Math.floor(x/c),j=Math.floor(y/c),px=nz(i*3+1,j*5)*c,py=nz(i*7,j*3+2)*c,d=Math.hypot(x%c-px,y%c-py),k=nz(i,j*11+4);return d<c*.36&&k>.45?(k>.8?[.55,.42,.36]:k>.62?[.42,.46,.44]:[.78,.62,.42]):.95+.04*nz(x,y)}],
 grime:[3.2,'#b8ac8e',0,(u,v,x,y)=>{const f=fbm(x,y);const s=f<.42?(f-.42)*1.3:0;return .9+.12*sm(x,y,8)+s-(nz(x>>1,y>>1)>.985?.12:0)}],
 subway:[.9,'#e8ebe6',.6,(u,v,x,y)=>{const r=Math.floor(y/32),o=(r%2)*32,m=mod(x+o,64),q=y%32;return m<2||q<2?.62:m<5||q<5?1.04:.94+(nz(Math.floor(mod(x+o,S)/64),r)-.5)*.05}],
 rubber:[.8,'#4a4d52',.1,(u,v,x,y)=>{const d=Math.hypot(x%32-16,y%32-16);return d<9?1:d<11?.7:.82+.08*nz(x,y)}],
 padded:[1.2,'#7a2430',.3,(u,v,x,y)=>{const a=mod(x+y,64)/64,b=mod(x-y,64)/64;const e=Math.min(a,1-a,b,1-b);return .55+.5*Math.pow(Math.min(1,e*3.2),.5)}],
 osb:[1.6,'#c49a63',0,(u,v,x,y)=>{const a=sm(x*2,y*7,8),b=sm(x*7,y*2,8);return .66+.38*(nz(x>>5,y>>4)>.5?a:b)}],
 corrugated:[1,'#9aa3a8',.35,(u,v,x,y)=>.72+.3*Math.sin(x/32*PI*2)*.5+.12+.06*fbm(x,y)],
};
export const NAMES=Object.keys(MATS),LAYER={},TILE=[],TINT={},GLOSS={};NAMES.forEach((n,i)=>{LAYER[n]=i;TILE[i]=MATS[n][0];TINT[n]=MATS[n][1];GLOSS[n]=MATS[n][2]});
const data=new Uint8Array(S*S*4*NAMES.length);let done=0;let tex=null;
export function paintNext(){if(done>=NAMES.length)return false;const f=MATS[NAMES[done]][3];let p=done*S*S*4;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const c=f(x/S,y/S,x,y);const a=typeof c==='number';for(let k=0;k<3;k++){const v=(a?c:c[k])*.8;data[p+k]=v<0?0:v>1?255:v*255}data[p+3]=255;p+=4}done++;return true}
export function texture(){if(!tex){while(paintNext());tex=new THREE.DataArrayTexture(data,S,S,NAMES.length);tex.format=THREE.RGBAFormat;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.colorSpace=THREE.NoColorSpace;tex.needsUpdate=true}return tex}

/* ---- shaders ---- */
export const U={uPower:{value:1},uDay:{value:new THREE.Color(1,1,1)},uAmb:{value:new THREE.Color(.05,.05,.06)},uAlarm:{value:0},uTime:{value:0},uNight:{value:0},uSkyA:{value:new THREE.Color(.3,.5,.8)},uSkyB:{value:new THREE.Color(.8,.85,.9)},uWet:{value:0},
  uBlob:{value:Array.from({length:8},()=>new THREE.Vector4(0,-99,0,0))},uL:{value:Array.from({length:4},()=>new THREE.Vector4(0,-99,0,1))},uLc:{value:Array.from({length:4},()=>new THREE.Vector3())}};
const VS=`attribute vec4 aLit;attribute vec4 aMat;attribute vec4 aCol;varying vec3 vC;varying vec4 vL;varying vec4 vM;varying vec2 vU;varying vec3 vW;varying vec3 vN;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vC=aCol.rgb*aCol.rgb;vL=aLit*aLit*4.;vM=aMat*vec4(255.,1.,1.,1.);vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const COMMON=`uniform float uPower,uAlarm,uTime,uNight,uWet;uniform vec3 uDay,uAmb,uSkyA,uSkyB;varying vec3 vW;varying vec3 vN;`;
const END=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export const matSolid=()=>new THREE.ShaderMaterial({name:'interior',uniforms:{...U,uTex:{value:texture()}},vertexShader:VS,fragmentShader:COMMON+`precision highp sampler2DArray;uniform sampler2DArray uTex;uniform vec4 uBlob[8];uniform vec4 uL[4];uniform vec3 uLc[4];varying vec3 vC;varying vec4 vL;varying vec4 vM;varying vec2 vU;
void main(){vec3 n=normalize(vN);vec3 t=texture(uTex,vec3(vU,floor(vM.x+.5))).rgb*1.25;vec3 alb=vC*t*t;alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.78);vec3 lit=vL.rgb*uPower+uDay*vL.a+uAmb;
 if(n.y>.9){for(int i=0;i<8;i++){vec4 b=uBlob[i];if(b.w>0.&&abs(vW.y-b.y)<.35){vec2 d=vW.xz-b.xz;lit*=1.-.62*(1.-smoothstep(.05,b.w,length(d)));}}}
 lit+=vec3(.9,.03,.02)*uAlarm*(.55+.45*sin(uTime*6.+vW.x*.4));
 lit*=1.12/(1.+.3*dot(lit,vec3(.33)));vec3 c=alb*lit;float g=vM.y;
 if(g>.03){vec3 V=normalize(vW-cameraPosition);vec3 R=reflect(V,n);float fr=.25+.75*pow(1.-max(0.,-dot(V,n)),3.);float tl=dot(t,vec3(.33));for(int i=0;i<4;i++){vec3 L=uL[i].xyz-vW;float dl=length(L);float s=max(0.,dot(R,L/dl));c+=uLc[i]*uPower*(pow(s,30.+220.*g)*1.1+pow(s,9.)*.12)*g*fr*tl*smoothstep(uL[i].w*2.,0.,dl);}
  c+=mix(uAmb*2.,(uDay*.35+uAmb),step(0.,R.y))*g*fr*.35*tl;}
 float e=vM.z;c=mix(c,vC*t*(.35+1.35*uPower),e);gl_FragColor=vec4(c,1.);`+END+`}`});
export const matGlass=()=>new THREE.ShaderMaterial({name:'interiorGlass',uniforms:U,vertexShader:VS,transparent:true,depthWrite:false,side:THREE.DoubleSide,fragmentShader:COMMON+`uniform vec4 uL[4];uniform vec3 uLc[4];varying vec3 vC;varying vec4 vL;varying vec4 vM;varying vec2 vU;
void main(){vec3 n=normalize(vN);vec3 V=normalize(vW-cameraPosition);if(dot(n,V)>0.)n=-n;vec3 R=reflect(V,n);float fr=pow(1.-max(0.,-dot(V,n)),3.);vec3 c=vC*(vL.rgb*uPower+uDay*vL.a+uAmb);float a=vM.z+fr*.35;for(int i=0;i<4;i++){float s=pow(max(0.,dot(R,normalize(uL[i].xyz-vW))),120.);c+=uLc[i]*uPower*s;a+=s*.6;}
 a+=.05*step(.93,fract((vW.x+vW.z)*.55+vW.y*.4));gl_FragColor=vec4(c,min(a,.85));`+END+`}`});
export const matShade=()=>new THREE.ShaderMaterial({name:'interiorShade',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`attribute vec4 aS;varying vec4 vS;varying vec2 vU;void main(){vU=uv;vS=aS;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 vS;varying vec2 vU;void main(){vec2 q=max(abs(vU)-vS.xy,0.);float d=length(q)/vS.z;float a=1.-smoothstep(0.,1.,d);gl_FragColor=vec4(.02,.012,.008,a*vS.w);}`});
export const matText=map=>new THREE.ShaderMaterial({name:'interiorText',uniforms:{...U,uMap:{value:map}},transparent:false,vertexShader:VS,fragmentShader:COMMON+`uniform sampler2D uMap;varying vec4 vL;varying vec4 vM;varying vec2 vU;
void main(){vec4 t=texture2D(uMap,vU);if(t.a<.45)discard;t.rgb/=t.a;vec3 lit=vL.rgb*uPower+uDay*vL.a+uAmb;gl_FragColor=vec4(mix(t.rgb*lit,t.rgb*(.12+1.25*uPower),vM.z),1.);`+END+`}`});
// Windows: procedural world behind the pane. aW = outward normal xz, view id, eye height offset above street
export const matWindow=()=>new THREE.ShaderMaterial({name:'interiorWindow',uniforms:U,vertexShader:`attribute vec4 aW;varying vec4 vO;varying vec3 vW;varying vec3 vN;varying vec2 vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vO=aW;vU=uv;vN=vec3(aW.x,0.,aW.y);gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:COMMON+`varying vec4 vO;varying vec2 vU;float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sky(vec3 d){float t=clamp(d.y*1.6+.1,0.,1.);vec3 c=mix(uSkyB,uSkyA,pow(t,.6));float cl=sin(d.x*7.+sin(d.y*19.)*1.3+uTime*.01)*sin(d.y*23.+d.x*5.);c+=smoothstep(.35,.95,cl)*.13*(1.-uNight)*vec3(1.);c+=uNight*step(.9975,h2(floor(d.xy*220.)))*.7*step(.12,d.y);return c;}
vec3 facade(vec2 p,float id,float k){vec3 b=mix(vec3(.52,.36,.27),vec3(.62,.58,.5),h1(id+3.))*(.7+.5*h1(id+9.));vec2 c=vec2(1.9,3.2);vec2 g=floor(p/c),f=fract(p/c);float w=step(.24,f.x)*step(f.x,.76)*step(.28,f.y)*step(f.y,.8);float on=step(.55,h2(g+id*7.));vec3 day=uSkyB*.95+.05;vec3 col=b*day*k*(.86+.14*step(.08,f.y));vec3 gl=mix(vec3(.1,.14,.18)+uSkyA*.35,mix(vec3(.02,.03,.05),vec3(1.,.72,.36)*(.6+.6*h2(g+3.)),on),uNight);if(p.y<3.4){vec3 ac=.12+.5*vec3(h1(id+1.),h1(id+5.)*.7,h1(id+7.)*.6);w=step(.08,f.x)*step(f.x,.92)*step(.45,p.y)*step(p.y,2.35);gl=mix(vec3(.05,.07,.08)+uSkyA*.12+vec3(.1,.07,.04)*h2(floor(p*vec2(2.5,3.))+id),vec3(1.,.68,.36)*(.25+.65*on)+.04,uNight*.9);col=ac*day*.55;if(p.y>2.4&&p.y<3.)col=mix(ac,vec3(.82,.78,.7),step(.5,fract(p.x*1.6))*step(.5,h1(id+11.)))*day*(.75+.4*(p.y-2.4));if(p.y>3.)col=vec3(.6,.57,.5)*day;}
 else{float fe=step(.62,h1(id+21.))*step(3.8,p.x)*step(p.x,7.6);if(fe>.5){float yy=fract(p.y/3.2);float st=abs(fract((p.x-3.8)/3.8+(mod(g.y,2.)<.5?0.:1.)*0.)-(mod(g.y,2.)<.5?yy:1.-yy));if(yy<.05||(yy<.36&&(yy>.33||fract(p.x*5.)<.12))||st<.035)return vec3(.05)*day;}}
 return mix(col,gl,w);}
void main(){vec3 d=normalize(vW-cameraPosition);vec3 n=vN;vec3 t=vec3(n.z,0.,-n.x);float dn=max(.02,dot(d,n));float u0=dot(vW,t),y0=vW.y+vO.w;float dx=dot(d,t)/dn,dy=d.y/dn;vec3 q=vec3(dx,dy,1.);vec3 sd=normalize(q);vec3 c=sky(sd);float v=vO.z;
 if(v<.5||v>2.5){float D=v>2.5?7.:17.;float u=u0+dx*D,y=y0+dy*D;float id=floor(u/13.);float H=v>2.5?2.3:9.+floor(h1(id)*4.)*3.2;
   float dg=dy<0.?-y0/dy:1e5;if(y<H&&y>0.)c=v>2.5?mix(vec3(.45,.22,.15),vec3(.3),step(.92,fract(y*4.)))*uSkyB*.9:facade(vec2(mod(u,13.),y),id,1.);
   else if(y<=0.){vec2 g=vec2(u0+dx*dg,dg);vec3 a=vec3(.2,.2,.21);if(g.y<4.2||g.y>13.5)a=vec3(.48,.46,.43)*(.9+.1*step(.04,fract(g.x*.6))*step(.04,fract(g.y*.6)));else a+=.5*step(abs(g.y-8.8),.09)*step(.45,fract(g.x*.18));c=a*(uSkyB*.9+.03)+uNight*vec3(.35,.24,.1)*exp(-pow(abs(mod(g.x,16.)-8.),2.)*.06)*a*4.;}
   if(v<.5&&abs(D-17.)<.1){float lx=mod(u0+dx*4.+3.,19.)-9.5,ly=y0+dy*4.;if(abs(lx)<.05&&ly<5.&&ly>0.)c=vec3(.08)*(uSkyB+.1);}}
 else if(v<1.5){for(int i=0;i<3;i++){float D=i==0?900.:i==1?320.:130.;float wd=i==0?38.:i==1?26.:24.;float u=u0+dx*D,y=y0+dy*D;float id=floor(u/wd)+float(i)*57.;float H=(i==0?70.:i==1?64.:34.)*(.35+h1(id)*1.1);float f=fract(u/wd);if(y<H&&f>.08&&f<.92&&y>0.){vec3 b=facade(vec2(f*wd,y+.0001),id,1.)*.9;float hz=i==0?.72:i==1?.4:.12;c=mix(b,uSkyB,hz*(1.-uNight*.6));}else if(y<=0.&&i==2){c=vec3(.16,.17,.18)*(uSkyB+.05);vec2 g=vec2(u0+dx*(-y0/dy),-y0/dy);float r=step(.86,fract(g.x/60.))+step(.86,fract(g.y/60.));c=mix(c,vec3(1.,.6,.25)*.5,min(1.,r)*uNight*.8);}}}
 else{float y=dy;if(y<0.){float g=-y0/dy;vec2 p=vec2(u0+dx*g,g);if(g<26.)c=vec3(.86,.73,.5)*(uSkyB*.9+.04)*(.93+.07*sin(p.x*3.+sin(p.y*2.)*2.));else{float w=sin(p.y*.5+sin(p.x*.13)*2.+uTime*1.1)*.5+.5;c=mix(vec3(.05,.32,.42),uSkyB,.2+.5*exp(dy*9.))*(uSkyB*.8+.05)+.08*pow(w,9.)*uSkyB;if(g<31.)c=mix(c,vec3(.95)*uSkyB,.7*step(.5,fract(p.y*.4+sin(p.x*.3+uTime)*.3)));}}}
 vec3 V=d;float fr=pow(max(0.,1.-dn),3.);c=mix(c,uAmb*3.+.04,fr*.5);c*=mix(1.,.82,uWet);gl_FragColor=vec4(c,1.);`+END+`}`});
