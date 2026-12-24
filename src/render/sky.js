// Sky, clock, weather, light values, fog, rain, environment map.
// G.sky = {time, night 0..1, sunDir, wet 0..1, rain 0..1, weather, setWeather(w,secs=20,holdHours=4), uniforms, envMap, light, flash}
// Shared uniforms (put the SAME object into your material: shader.uniforms.uNight=G.sky.uniforms.uNight):
//   uTime s · uNight 0 day..1 night (window glow, neon) · uLamp 0/1 with soft flicker-free ramp (street lamps, headlights) · uWet 0..1 (darken albedo ×(1-.35·wet), lower roughness)
//   uRain 0..1 · uFogColor linear rgb horizon colour · uFogSun vec4 (dir to glow, haze 1/m) · uFogSunCol · uSunDir (current key light, moon at night) · uSunColor (linear × intensity)
//   uSkyTop zenith colour · uWind vec2 m/s · uFlash 0..1 lightning · uEnv = envMap (cube texture, works as material.envMap for Lambert/Phong/Standard)
import * as THREE from 'three';
import {FOG,FOG_GLSL} from './shading.js';import {createSkyline} from './skyline.js';import {clamp,lerp,smooth,makeRng} from '../core/util.js';
const lin=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
// hour, zenith, horizon, horizon glow towards sun, glow strength, key light, intensity, hemi sky, hemi ground, hemi intensity, exposure, cloud lit, cloud shade
const K=[
 [0,   '#090c14','#33302c','#5a4636',.10,'#a9b8d2',.6,'#7f8a9a','#4a4038',1.25,1.3,'#3a3a40','#14161c'],
 [4.6, '#0c111c','#3a3631','#66503c',.15,'#a9b8d2',.55,'#808b9b','#4a4038',1.28, 1.3,'#404148','#171a22'],
 [5.6, '#34425f','#94806f','#e8965a',.45,'#ff9a66',.35, '#8f9cab','#564c44',1.39,1.26, '#b98a7c','#4a4c60'],
 [6.4, '#5f7a94','#c3a688','#ffab66',.85,'#ffad70',3.4, '#a3adb6','#6e6050',1.78, 1.14,'#efc2a0','#7f7d8c'],
 [8,   '#5f8ab4','#b6c5d0','#ffe2b8',.45,'#ffe6c8',5.6, '#a6b8c8','#787060',2.05,1.04, '#fbf4e8','#98a6b4'],
 [12,  '#5a8abb','#b2c6d6','#fff4e0',.28,'#fff6e8',5.3, '#a9bccd','#7e7768',2.24, 1.0,'#fefcf8','#a0afbc'],
 [16,  '#5c88b4','#b9c5cc','#ffe8bc',.42,'#ffebcc',6.0, '#a6b7c6','#7c7262',2.14, 1.03,'#fdf6e8','#98a4b0'],
 [18.2,'#5f82aa','#cbb698','#ffbc70',.9,'#ffc486',5.0, '#a0acba','#786854',1.91,1.1,'#f8d6a6','#8a8896'],
 [19.5,'#50597a','#c08c68','#ff8a42',1.2,'#ff9e60',3.4,'#939aa8','#665648',1.52,1.16, '#ee9c76','#665d78'],
 [20.2,'#33405c','#77675f','#f07a4c',.6, '#ff7a58',.4, '#8691a2','#50483f',1.32,1.24, '#a08078','#42444f'],
 [21.2,'#131927','#433a35','#7a5644',.25,'#a9b8d2',.4, '#7d8898','#4a4038',1.31, 1.28,'#48424a','#1b1d26'],
 [22.5,'#0a0e17','#35312c','#5a4636',.10,'#a9b8d2',.6,'#7f8a9a','#4a4038',1.25,1.3,'#3b3b42','#14161c']
].map(k=>[k[0],...lin(k[1]),...lin(k[2]),...lin(k[3]),k[4],...lin(k[5]),k[6],...lin(k[7]),...lin(k[8]),k[9],k[10],...lin(k[11]),...lin(k[12])]);
K.push([24,...K[0].slice(1)]);const NK=K[0].length;
//            cover  dark  sunMul fogEnd(m) haze(1/m) rain wet wind storm  (world is ~1900 m corner to corner: clear air shows all of it)
const WX={clear:[.5,   0,   1,    2300, .0021,   0,  0,  2.2, 0],
  cloudy:       [.70,  .34, .42,  2000, .0027,   0,  0,  4,   0],
  rain:         [1.06,  .66, .13,  1200, .0038,   .7, 1,  6,   0],
  fog:          [.90,  .46, .16,  300, .0095,   0,  .35,1,   0],
  storm:        [1.2,  .9, .06,  1000, .0038,   1,  1,  11,  1]};
const NEXT={clear:[['clear',3.5],['cloudy',4],['fog',.6]],cloudy:[['clear',5],['rain',3],['storm',.9],['fog',.7]],rain:[['cloudy',4],['clear',2],['storm',1]],fog:[['clear',3],['cloudy',2]],storm:[['rain',3],['cloudy',3]]};
const SUNRISE=5.8,SUNSET=20.1;

function noiseTex(){ // tileable: r = billowy fbm, g = finer fbm, b = curled isotropic wisps (cirrus; must stay isotropic: a stretched pattern on the cloud plane converges into rays), a = 1
  const N=256,rng=makeRng(77),out=new Uint8Array(N*N*4);
  const layer=(px,py)=>{const g=new Float32Array(px*py);for(let i=0;i<g.length;i++)g[i]=rng();return(u,v)=>{const x=u*px,y=v*py,i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const I=(i+1)%px,J=(j+1)%py;return(g[j*px+i]*(1-a)+g[j*px+I]*a)*(1-b)+(g[J*px+i]*(1-a)+g[J*px+I]*a)*b}};
  const A=[4,8,16,32,64].map(p=>layer(p,p)),B=[16,32,64,128].map(p=>layer(p,p)),C=[5,11,23,47].map(p=>layer(p,p)),D=[layer(4,4),layer(4,4)];
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N;let a=0,w=.5,s=0;for(const f of A){const n=f(u,v);a+=(1-Math.abs(n*2-1)*.55-(1-n)*.45)*w;s+=w;w*=.52}a/=s;let b=0;w=.5;s=0;for(const f of B){b+=f(u,v)*w;s+=w;w*=.5}b/=s;const wu=(u+D[0](u,v)*.22)%1,wv=(v+D[1](u,v)*.22)%1;let c=0;w=.5;s=0;for(const f of C){c+=(1-Math.abs(f(wu,wv)*2-1))*w;s+=w;w*=.55}c/=s;
    out[k++]=clamp((a-.28)*1.9)*255;out[k++]=clamp((b-.2)*1.65)*255;out[k++]=clamp((c-.35)*1.9)*255;out[k++]=255}
  const t=new THREE.DataTexture(out,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}

const SKY_VS=`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;gl_Position.z*=.999999;}`;
const SKY_FS=`varying vec3 vD;uniform sampler2D tN;uniform vec3 uTop,uFogColor,uLit,uShade,uSunC,uSunD,uMoonD,uGround;uniform vec2 uOff;uniform float uCover,uStars,uDark,uFlash,uDisc,uMoon,uTime,uNight,uMist;
${FOG_GLSL}
#include <common>
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec3 hz=bdFogColor(uFogColor,d);
 float g=1.-exp(-h*5.2);g=mix(g,smoothstep(0.,.5,h),.25);vec3 c=mix(hz,uTop,g);
 float s=max(dot(d,uSunD),0.);float veil=1.-uDark;
 vec3 glow=uSunC*(pow(s,24.)*.10+pow(s,220.)*.45);c+=glow*veil*uDisc;
 // clouds: two scrolling taps on a curved ceiling + one lighting tap towards the sun
 float a=0.;vec3 cc=vec3(0.);
 if(d.y>.012){vec2 uv=d.xz/(d.y+.13)*.12+uOff;vec4 n1=texture2D(tN,uv),n2=texture2D(tN,uv*3.1+uOff*.7);float n=n1.r*.72+n2.g*.28;float th=1.-uCover;
  a=smoothstep(th,th+.24,n);vec2 sd=uSunD.xz*.012+vec2(1e-4);float m=texture2D(tN,uv+sd).r*.72+n2.g*.28;float lit=clamp(.62+(n-m)*3.2-(n-th)*.55,0.,1.);
  cc=mix(uShade,uLit,lit)+uSunC*pow(s,10.)*(1.-a*.75)*.10*veil*uDisc;
  vec2 cu=mat2(.8,.6,-.6,.8)*uv;float ci=texture2D(tN,cu*.8+uOff*.35+.37).b*.6+texture2D(tN,cu*2.3+.11).b*.4;ci=smoothstep(.56,1.,ci)*.30*(1.-uDark);c=mix(c,uLit*.96+glow*.5,ci*smoothstep(.03,.25,d.y));
  cc=mix(hz,cc,smoothstep(.0,.2,d.y)*.8+.18);a*=smoothstep(.012,.085,d.y)*.96;}
 float clr=1.-a;
 if(uStars>.01&&d.y>0.){vec3 q=d*120.,ip=floor(q),fp=fract(q)-.5;float r=h31(ip);if(r>.955){float st=smoothstep(.27,.0,length(fp-(vec3(h31(ip+7.),h31(ip+3.),h31(ip+11.))-.5)*.4));float br=pow((r-.955)/.045,3.);st*=.12+br*1.7;st*=.75+.25*sin(uTime*(2.+r*3.)+r*900.);c+=vec3(.82,.9,1.)*st*uStars*clr*smoothstep(.02,.3,d.y);}}
 float md=dot(d,uMoonD);if(uMoon>.01&&md>.99){vec3 mx=normalize(cross(uMoonD,vec3(0.,1.,0.))),my=cross(mx,uMoonD);vec2 p=vec2(dot(d,mx),dot(d,my))/.038;float r=length(p);
  c+=vec3(.42,.5,.75)*exp(-r*1.25)*.32*uMoon*clr;float disc=smoothstep(1.02,.94,r);if(disc>0.){float cr=texture2D(tN,p*.16+.3).r*.6+texture2D(tN,p*.35+.1).g*.4;float ph=smoothstep(-.35,.5,dot(vec3(p,sqrt(max(0.,1.-r*r))),normalize(vec3(-.55,.3,.75))));c=mix(c,vec3(1.,.97,.88)*(.65+cr*.85)*(.06+ph*1.5),disc*uMoon*clr);}}
 c=mix(c,cc,a);
 float disc=smoothstep(.99935,.9996,s);c+=uSunC*disc*3.4*uDisc*veil*(1.-a*.92);
 c=mix(c,hz,uMist*(1.-.45*smoothstep(.1,.8,h)));
 c+=vec3(.75,.8,1.)*uFlash*(.35+a*1.4);
#ifdef ENV
 if(d.y<-.02)c=mix(hz,uGround*.55,smoothstep(-.02,-.12,d.y));
 c=min(c,vec3(9.));
#endif
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const RAIN_VS=`attribute vec4 seed;uniform vec3 uFall,uVel;uniform vec4 uPlane;uniform float uRain,uT;varying vec2 vQ;varying float vA;varying float vK;
void main(){vQ=position.xy;vK=step(.72,seed.w);vec3 w;float on=step(fract(seed.w*37.7),uRain);
 if(vK<.5){vec3 B=vec3(22.,13.,22.);w=cameraPosition+mod(seed.xyz*B+uFall-cameraPosition,B)-B*.5;vec3 v=normalize(uVel),e=cameraPosition-w;float dist=length(e);vec3 s=normalize(cross(v,e));
  w+=v*position.y*.34+s*position.x*max(.0055,dist*.0011);vA=smoothstep(.7,2.2,dist)*(1.-smoothstep(9.,14.,dist))*.62;}
 else{float t=uT*2.6+seed.y*9.,cy=floor(t),f=t-cy;vec2 q=fract(seed.xz+vec2(cy*.7548,cy*.5698));vec2 xz=(q-.5)*24.;vec2 bc=cameraPosition.xz+uPlane.xy*9.;w=vec3(bc.x+xz.x,0.,bc.y+xz.y);w.y=uPlane.z;
  vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));float z=.02+f*.06;w+=r*position.x*z+vec3(0.,(position.y+1.)*z*.75+.02,0.);vA=(1.-f)*.6;}
 gl_Position=on>.5?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);}`;
const RAIN_FS=`varying vec2 vQ;varying float vA;varying float vK;uniform vec3 uCol;
#include <common>
void main(){float a;if(vK<.5)a=(1.-abs(vQ.x))*(1.-vQ.y*vQ.y);else{float y=(vQ.y+1.)*.5,r=length(vec2(vQ.x,y));a=smoothstep(.15,.85,r)*smoothstep(1.,.85,r)*(1.-y)*(.35+.65*abs(vQ.x));}a=clamp(a,0.,1.);
 gl_FragColor=vec4(uCol,a*vA);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export default function create(G){
  const V=()=>new THREE.Vector3(),u=v=>({value:v}),scene=G.scene,rng=makeRng((Date.now()^0x5bd1)>>>0);
  const uniforms={uTime:u(0),uNight:u(0),uLamp:u(0),uWet:u(0),uRain:u(0),uFogColor:u(new THREE.Color()),uFogSun:u(FOG.sun),uFogSunCol:u(FOG.col),uSunDir:u(V().set(0,1,0)),uSunColor:u(new THREE.Color()),uSkyTop:u(new THREE.Color()),uWind:u(new THREE.Vector2(2,1)),uFlash:u(0),uEnv:u(null)};
  const light={dir:uniforms.uSunDir.value,color:new THREE.Color(),intensity:3,shadow:1,hemiSky:new THREE.Color(),hemiGnd:new THREE.Color(),hemiI:2,exposure:1,bloom:.4,threshold:1.1};
  /* dome */
  const U={tN:u(noiseTex()),uTop:uniforms.uSkyTop,uFogColor:uniforms.uFogColor,uLit:u(new THREE.Color()),uShade:u(new THREE.Color()),uSunC:u(new THREE.Color()),uSunD:u(V()),uMoonD:u(V()),uGround:u(new THREE.Color()),uOff:u(new THREE.Vector2(.13,.42)),uCover:u(.4),uMist:u(0),uStars:u(0),uDark:u(0),uFlash:uniforms.uFlash,uDisc:u(1),uMoon:u(0),uTime:uniforms.uTime,uNight:uniforms.uNight,bdFogSun:u(FOG.sun),bdFogCol:u(FOG.col)};
  const mk=d=>new THREE.ShaderMaterial({vertexShader:SKY_VS,fragmentShader:SKY_FS,uniforms:U,side:THREE.BackSide,depthWrite:false,defines:d,fog:false});
  const geo=new THREE.SphereGeometry(5,40,24),dome=new THREE.Mesh(geo,mk({}));dome.name='sky';dome.frustumCulled=false;dome.renderOrder=900;dome.matrixAutoUpdate=false;scene.add(dome);
  /* environment cube */
  const envRT=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),envScene=new THREE.Scene(),envCam=new THREE.CubeCamera(.5,2200,envRT);
  const envDome=new THREE.Mesh(geo,mk({ENV:1}));envDome.frustumCulled=false;envScene.add(envDome);envRT.texture.name='bordstein-env';
  uniforms.uEnv.value=envRT.texture;scene.environment=envRT.texture;scene.environmentIntensity=.4;const line=createSkyline(G,uniforms,light);scene.add(line.main);envScene.add(line.env);const envPos=V();let envAt=-1e9,envHour=-9,envWx=0;let envFace=6,envReady=false;
  /** one side of the environment cube; a refresh takes six frames, so no single frame carries all of it */
  const envShot=r=>{const t=envRT.texture,tg=r.getRenderTarget(),need=r.shadowMap.needsUpdate;t.generateMipmaps=envFace===5;r.shadowMap.needsUpdate=false;try{r.setRenderTarget(envRT,envFace);r.render(envScene,envCam.children[envFace])}finally{t.generateMipmaps=true;r.setRenderTarget(tg);r.shadowMap.needsUpdate=need}if(++envFace>5)t.needsPMREMUpdate=true};
  /* rain */
  const MAXR=2000,rg=new THREE.InstancedBufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));rg.setIndex([0,1,2,0,2,3]);{const a=new Float32Array(MAXR*4),q=makeRng(5);for(let i=0;i<a.length;i++)a[i]=q();rg.setAttribute('seed',new THREE.InstancedBufferAttribute(a,4))}rg.instanceCount=700;
  const RU={uFall:u(V()),uVel:u(V().set(2,-17,1)),uPlane:u(new THREE.Vector4()),uRain:uniforms.uRain,uT:uniforms.uTime,uCol:u(new THREE.Color())};
  const rain=new THREE.Mesh(rg,new THREE.ShaderMaterial({vertexShader:RAIN_VS,fragmentShader:RAIN_FS,uniforms:RU,transparent:true,depthWrite:false,side:THREE.DoubleSide}));rain.name='rain';rain.frustumCulled=false;rain.renderOrder=50;rain.visible=false;scene.add(rain);
  /* weather state */
  const cur=WX.clear.slice(),from=WX.clear.slice();let to=WX.clear,wt=1,wd=1,nextAt=0;
  const sky={time:8,night:0,wet:0,rain:0,weather:'clear',sunDir:light.dir,uniforms,light,envMap:envRT.texture,flash:0,auto:true,
    setWeather(w,secs=20,hold=4){if(!WX[w])return false;const ch=w!==sky.weather;for(let i=0;i<cur.length;i++)from[i]=cur[i];to=WX[w];wt=0;wd=Math.max(0,secs);sky.weather=w;nextAt=clock()+(hold||4);if(wd===0){for(let i=0;i<cur.length;i++)cur[i]=to[i];wt=1;sky.wet=Math.max(sky.wet*(to[5]>0||to[6]>0?1:0),to[6]);envAt=-1e9}if(ch)G.bus.emit('weather',{weather:w});return true},
    refreshEnv(){envAt=-1e9;envReady=false},
    /** Lightning now (missions may call it). */
    lightning(dist=300+rng()*1500){bolt=1;boltN=2+Math.floor(rng()*3);boltT=0;thunders.push({t:dist/340,vol:clamp(1.15-dist/2200,.25,1)})}};
  const clock=()=>(G.state.d.day||1)*24+G.state.d.time;
  let bolt=0,boltN=0,boltT=0,stormT=6,lastH=-1,inside=false;const thunders=[],k=new Float32Array(NK),tmp=new THREE.Color(),W=light.color,fallB=[22,13,22];
  let rainLoop=null;
  const mixGray=(c,dark,cool)=>{const l=c.r*.25+c.g*.6+c.b*.15;c.r=lerp(c.r,l*.93,dark*1.15);c.g=lerp(c.g,l*.99,dark*1.15);c.b=lerp(c.b,l*1.08*cool,dark*1.15)};
  function compute(){
    const t=((G.state.d.time%24)+24)%24;sky.time=t;let i=0;while(K[i+1][0]<t)i++;const A=K[i],B=K[i+1];let f=(t-A[0])/(B[0]-A[0]);f=f*f*(3-2*f)*.5+f*.5;for(let j=1;j<NK;j++)k[j]=A[j]+(B[j]-A[j])*f;
    const [cover,dark,sunMul,fogEnd,haze]=cur,sd=U.uSunD.value,md=U.uMoonD.value;
    const a=(t-SUNRISE)/(SUNSET-SUNRISE)*Math.PI;sd.set(Math.cos(a),Math.sin(a)*1.05,.46).normalize();const nt=((t-SUNSET+24)%24)/(24-SUNSET+SUNRISE)*Math.PI;md.set(Math.cos(nt)*.9,Math.sin(nt)*.75,-.55).normalize();
    const sy=t>SUNRISE-3&&t<SUNSET+3?sd.y:-1,day=sy>0&&t>SUNRISE&&t<SUNSET;
    sky.night=clamp(1-smooth(-.02,.17,day?sd.y:-Math.min(1,Math.min(Math.abs(t-SUNRISE),Math.abs(t-SUNSET))*.5))+dark*.22*(1));
    const lamp=smooth(.45,.62,sky.night+dark*.12);
    // key light: sun by day, moon by night; never lower than ~7 deg so shadows stay inside the map
    const src=day?sd:md;light.dir.set(src.x,Math.max(src.y,.13),src.z).normalize();const fade=day?smooth(.0,.05,sd.y):smooth(.02,.16,md.y);
    W.setRGB(k[11],k[12],k[13]);mixGray(W,dark*.6,1);light.intensity=k[14]*fade*(day?sunMul:lerp(1,sunMul,.75));light.shadow=clamp(day?.45+sunMul*.6:.8*sunMul+.1);
    uniforms.uSunColor.value.copy(W).multiplyScalar(light.intensity);
    U.uTop.value.setRGB(k[1],k[2],k[3]);U.uFogColor.value.setRGB(k[4],k[5],k[6]);
    const top=U.uTop.value,hz=U.uFogColor.value;mixGray(hz,dark,1);tmp.copy(hz);tmp.multiplyScalar(.72);top.lerp(tmp,clamp(dark*1.25));const dm=1-dark*(.34+dark*.46)*(1-sky.night*.65);top.multiplyScalar(dm);hz.multiplyScalar(dm);
    const gl=k[10]*(1-dark*.92)*(.6+.4*sunMul);FOG.col.set(k[7],k[8],k[9]).multiplyScalar(gl*.62);const gd=t>2&&t<SUNSET+1.6?sd:md;const gy=Math.max(gd.y,0);tmp.r=Math.hypot(gd.x,gd.z)||1;const ch=Math.sqrt(1-gy*gy);FOG.sun.set(gd.x/tmp.r*ch,gy,gd.z/tmp.r*ch,haze/(1+Math.max(0,(G.camera3?G.camera3.position.y:0)-25)/70));   // the haze lies in the streets: thinner seen from above
    light.hemiSky.setRGB(k[15],k[16],k[17]);mixGray(light.hemiSky,dark*.8,1);light.hemiGnd.setRGB(k[18],k[19],k[20]);light.hemiI=k[21]*(1-dark*.3*(1-sky.night))*lerp(1,1.12,cover*(day?1:0));light.exposure=k[22]*(1+dark*(.10+.22*sky.night));
    light.bloom=lerp(.26,.42,sky.night);light.threshold=lerp(1.15,.85,sky.night);
    U.uLit.value.setRGB(k[23],k[24],k[25]);U.uShade.value.setRGB(k[26],k[27],k[28]);mixGray(U.uLit.value,dark,1);U.uLit.value.multiplyScalar(1-dark*.84);U.uShade.value.multiplyScalar(1-dark*.72);
    U.uSunC.value.setRGB(k[11],k[12],k[13]).multiplyScalar(2.6);U.uDisc.value=smooth(-.03,.03,day?sd.y:-1)*(1-clamp(dark*1.5));U.uMoon.value=(day?0:smooth(-.02,.08,md.y))*(1-dark);
    U.uStars.value=smooth(.8,1,1-smooth(-.12,.02,day?sd.y:-Math.min(1,Math.min(Math.abs(t-SUNRISE),Math.abs(t-SUNSET))*.16)))*(1-dark*.8);U.uDark.value=clamp(dark*1.5);U.uCover.value=cover;U.uMist.value=clamp((haze-.0024)/.0065)*.95;U.uGround.value.copy(light.hemiGnd).multiplyScalar(.2+.3*(1-sky.night));
    uniforms.uNight.value=sky.night;uniforms.uLamp.value=lamp;uniforms.uWet.value=sky.wet;uniforms.uWind.value.set(cur[7]*.86,cur[7]*.5);
    // fog
    const F=scene.fog;if(F){F.color.copy(hz);F.far=fogEnd;F.near=fogEnd*.12}
    RU.uCol.value.copy(hz).multiplyScalar(1.25).addScalar(.10)}
  function lightning(dt){
    sky.flash=0;if(bolt>0){boltT+=dt;const p=boltT/.11;if(p>=boltN*1.6+3)bolt=0;else sky.flash=p<boltN*1.6?(((p/1.6)%1)<.55?1:.15):Math.exp(-(p-boltN*1.6)*1.5)*.8}
    uniforms.uFlash.value=sky.flash;if(sky.flash>0){light.hemiI+=sky.flash*2.6;light.hemiSky.lerp(tmp.setRGB(.8,.87,1),sky.flash*.7)}
    if(cur[8]>.6&&!inside&&(stormT-=dt)<0){stormT=5+rng()*13;sky.lightning()}
    for(let i=thunders.length-1;i>=0;i--){const x=thunders[i];if((x.t-=dt)<=0){thunders.splice(i,1);G.audio?.play?.('thunder',{vol:x.vol*(inside?.35:1),rate:.85+rng()*.3})}}}
  function interior(){ // neutral studio-like light: warm key from above without shadow, strong fill, no fog/rain
    light.dir.set(.28,.9,.33).normalize();W.setRGB(1,.93,.84);light.intensity=1.35;light.shadow=0;light.hemiSky.setRGB(.95,.95,1);light.hemiGnd.setRGB(.62,.55,.49);light.hemiI=2.05;light.exposure=1;light.bloom=.35;light.threshold=1.05;
    const F=scene.fog;if(F){F.color.setRGB(.012,.013,.016);F.near=4000;F.far=9000}FOG.col.set(0,0,0);FOG.sun.w=0}
  sky.update=dt=>{const d=G.state.d;d.time+=dt/60;if(d.time>=24){d.time-=24;d.day=(d.day||1)+1;G.bus.emit('newDay',{day:d.day})}
    const h=Math.floor(d.time);if(h!==lastH){if(lastH>=0)G.bus.emit('hour',{h,day:d.day});lastH=h}
    if(sky.auto&&(clock()>=nextAt||nextAt-clock()>60)){if(!nextAt)nextAt=clock()+4+rng()*4;else{const l=NEXT[sky.weather];let s=0;for(const x of l)s+=x[1];s*=rng();let w=l[0][0];for(const x of l)if((s-=x[1])<=0){w=x[0];break}sky.setWeather(w,30,2.5+rng()*5)}}};
  sky.always=dt=>{
    uniforms.uTime.value=(uniforms.uTime.value+dt)%3600;inside=!!(G.interiors&&G.interiors.current);
    if(wt<1){wt=Math.min(1,wt+dt/(wd||1e-3));const e=wt*wt*(3-2*wt);for(let i=0;i<cur.length;i++)cur[i]=from[i]+(to[i]-from[i])*e}
    const tw=cur[6]*(cur[5]>.05?1:to[6]);sky.wet+=clamp(tw-sky.wet,-dt/80,dt/14);sky.rain=cur[5];uniforms.uRain.value=cur[5];
    U.uOff.value.x=(U.uOff.value.x+dt*cur[7]*.00042)%1;U.uOff.value.y=(U.uOff.value.y+dt*cur[7]*.00021)%1;
    compute();if(inside)interior();lightning(dt);dome.visible=!inside;line.main.visible=!inside&&!(G.buildings&&G.buildings.farSkyline);rain.visible=!inside&&cur[5]>.02;scene.environmentIntensity=inside?.3:lerp(.4,.55,sky.night);
    if(rain.visible){const v=RU.uVel.value.set(cur[7]*.5,-17,cur[7]*.3),q=RU.uFall.value;q.set((q.x+v.x*dt)%fallB[0],(q.y+v.y*dt)%fallB[1],(q.z+v.z*dt)%fallB[2])}
    if(!sky.noRainSound){const vol=G.started&&!G.paused?cur[5]*(inside?.22:.8):0;if(vol>.02&&!rainLoop)rainLoop=G.audio?.loop?.('rain',{vol})||null;if(rainLoop&&Math.abs((sky._rv??-1)-vol)>.02){sky._rv=vol;if(vol<=.02){rainLoop.stop?.();rainLoop=null;sky._rv=-1}else rainLoop.set?.({vol})}}};
  /** called by render.draw just before the main pass */
  sky.beforeRender=(r,q)=>{
    if(!inside)line.sync(q.drawDist,scene.fog);const cp=G.camera3.position;
    if(rain.visible){rg.instanceCount=Math.min(MAXR,q.rain);const c=G.camera3,e=c.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l;RU.uPlane.value.set(fx,fz,Math.max((G.city.SEA??-1.2)+.02,G.collision.groundAt(c.position.x+fx*9,c.position.z+fz*9)),0)}
    if(inside)return;const now=uniforms.uTime.value,h=sky.time;let dh=Math.abs(h-envHour);if(dh>12)dh=24-dh;const wx=cur[1]*4+cur[0];
    if(envAt<-1e8||dh>.6||(dh>.2||Math.abs(wx-envWx)>.35||envPos.distanceToSquared(cp)>14400)&&Math.abs(now-envAt)>12){if(sky.flash>0&&envAt>-1e8)return;envAt=now;envHour=h;envWx=wx;envPos.copy(cp);envCam.position.copy(cp);envCam.position.y+=5;envCam.updateMatrixWorld(true);if(envCam.coordinateSystem!==r.coordinateSystem){envCam.coordinateSystem=r.coordinateSystem;envCam.updateCoordinateSystem()}envFace=0;if(!envReady){while(envFace<6)envShot(r);envReady=true}}
    if(envFace<6)envShot(r)};
  sky.init=()=>{lastH=Math.floor(G.state.d.time);const w=G.Q.get('weather'),t=G.Q.get('time');if(w)sky.setWeather(w,0,999);if(t!=null)G.state.d.time=+t;sky.always(0)};
  sky.onStart=()=>{lastH=Math.floor(G.state.d.time);const w=G.Q.get('weather'),t=G.Q.get('time');if(t!=null)G.state.d.time=+t;if(!w){sky.setWeather('clear',0,5+rng()*4);sky.wet=0}envAt=-1e9};
  return sky}
