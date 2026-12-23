// Real cabins for the few vehicles close to the lens: interior, turning steering wheel, live gauges, see-through glass with rain and wiped sectors.
// The body in the shared batch drops its opaque glass while a cabin is attached (data texel 11.w). Everything else keeps the cheap dark glass.
import {PROBE_GLSL} from '../render/probe.js';
import * as THREE from 'three';
import {convert} from './parts.js';
import {W} from './material.js';
const LIMIT=[1,1,2,3],RANGE=[7,11,16,22];   // cabins per quality tier and distance (the car being driven always has one)
const COCK=/*glsl*/`
uniform vec3 uWc;uniform vec3 uWa;uniform float uSteer;varying float vS;varying vec3 vK;varying float vZ;
vec3 rotA(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}`;
function interiorMaterial(tex){const m=new THREE.MeshLambertMaterial({map:tex,side:THREE.DoubleSide});m.name='cabin';
  const u=m.userData.u={uWc:{value:new THREE.Vector3()},uWa:{value:new THREE.Vector3(0,0,-1)},uSteer:{value:0},uKmh:{value:0},uRpm:{value:0},uDash:{value:0},uSkyF:{value:new THREE.Color()},uTrim:{value:new THREE.Vector4(0,0,0,0)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 vcol;'+COCK)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvS=floor(vcol.a*255.+.5);vK=vcol.rgb;vZ=uWc.z-position.z;if(vS>.5&&vS<1.5)objectNormal=rotA(objectNormal,uWa,uSteer);')
      .replace('#include <begin_vertex>','vec3 transformed=position;if(vS>.5&&vS<1.5)transformed=rotA(position-uWc,uWa,uSteer)+uWc;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uKmh;uniform float uRpm;uniform float uDash;uniform vec3 uSkyF;uniform vec4 uTrim;varying float vZ;varying float vS;varying vec3 vK;')
      .replace('#include <map_fragment>',/*glsl*/`#include <map_fragment>
if(vS<1.5){if(uTrim.w>.5&&vS<.5){float tl=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,uTrim.rgb*(.3+min(tl,.5)*1.6),.88*smoothstep(.02,.1,vZ));}   // chosen upholstery behind the wheel: seats, door cards, bench
diffuseColor.rgb*=mix(1.,.16,smoothstep(.5,.75,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))));diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.8))*vK.r*1.5;totalEmissiveRadiance+=diffuseColor.rgb*(uSkyF*.75+vec3(.05,.055,.07)*uDash);}
else{vec3 face=diffuseColor.rgb;totalEmissiveRadiance+=face*(.16+uDash*.55)*step(2.5,vS);
 if(vS>2.5){vec2 q=vK.rg-.5;float f=vS<3.5?clamp(uKmh/320.,0.,1.):clamp(uRpm/8.,0.,1.),a=(135.+270.*f)*.0174533;vec2 d=vec2(cos(a),sin(a));float al=dot(q,d),pp=abs(q.x*d.y-q.y*d.x),w=fwidth(pp)+.001;
  float n=smoothstep(.013+w,.013-w,pp)*step(-.07,al)*step(al,.4);float hub=smoothstep(.05+w,.05-w,length(q));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.05,.02),n);totalEmissiveRadiance+=vec3(1.,.09,.03)*n*(.35+uDash*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),hub);totalEmissiveRadiance*=1.-hub;}}`)};
  m.customProgramCacheKey=()=>'cabin4';return m}
const GV=/*glsl*/`varying vec3 vP;varying vec3 vN;varying vec3 vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const GF=/*glsl*/`
uniform samplerCube uEnv;uniform float uEnvOn;uniform float uT;uniform float uNight;uniform float uWet;uniform float uRainG;uniform vec3 uSkyTop;uniform vec3 uSkyHor;uniform float uTint;uniform float uDirt;
${PROBE_GLSL}
uniform vec4 uPv[2];uniform vec4 uDoor;uniform float uWork;varying vec3 vP;varying vec3 vN;varying vec3 vW;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){if((vP.x>0.?uDoor.z:uDoor.w)>.5&&vP.z>uDoor.x&&vP.z<uDoor.y&&abs(normalize(cross(dFdx(vP),dFdy(vP))).x)>.29)discard;vec3 V=normalize(cameraPosition-vW),N=normalize(vN);bool inside=dot(N,V)<0.;if(inside)N=-N;vec3 R=reflect(-V,N);float nv=clamp(dot(N,V),0.,1.),fr=.05+.95*pow(1.-nv,5.);
 vec3 sky=mix(uSkyHor,uSkyTop,pow(clamp(R.y,0.,1.),.55));if(uEnvOn>.5)sky=mix(sky,texture(uEnv,R).rgb,.75);sky*=smoothstep(-.25,.15,R.y)*.85+.15;if(uLocOn>.5)sky=streetEnv(R,vW,0.);
 float k=inside?fr*.3:min(1.,fr*1.25);vec3 c=sky*k;float a=mix(inside?.05:.26,.9,uTint)+k*(1.-mix(.26,.9,uTint));
 float d=uDirt*.35;c+=vec3(.16,.13,.09)*uSkyHor*d;a+=d*(1.-a);
 if(uRainG>.02){vec2 g=vec2(vP.x+vP.z*.7,vP.y-vP.z*.35);
  float clr=1.;for(int i=0;i<2;i++){vec3 q=vP-uPv[i].xyz;float l=length(q);if(uPv[i].w>0.&&l<uPv[i].w&&l>.08)clr=mix(1.,.16,uWork);}
  float dr=0.,hi=0.;for(int L=0;L<2;L++){float s=L==0?62.:118.;vec2 u=g*s,id=floor(u),f=fract(u)-.5;float r=h1(id+float(L)*17.),life=fract(uT*(.11+.2*r)+r*7.);vec2 o=(vec2(h1(id+3.1),h1(id+8.7))-.5)*.5;f-=o;float rad=.34*r*smoothstep(0.,.08,life)*(1.-smoothstep(.75,1.,life))*step(1.-uRainG*.85*clr,h1(id+5.5));float m=smoothstep(rad,rad*.55,length(f))*step(.02,rad);dr=max(dr,m);hi=max(hi,m*smoothstep(.1,.32,f.y/max(rad,.01)*.35+.12));}
  vec3 dc=mix(uSkyHor*.35,uSkyHor*.95+vec3(.02),hi);c=mix(c,dc*.55,dr*.55);a=mix(a,max(a,.5),dr*.75);}
 gl_FragColor=vec4(c,clamp(a,0.,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createCabins(G,view){
  const A=G.assets,meta={...A.meta.cabins},packs={...A.packs.cabins},D=view.dataTex.image.data,tex=A.meta.cabins?A.tex('cabins'):null,lib=new Map(),pool=[],cand=[];for(const [id,m] of Object.entries(A.meta.vehicles||{}))if(m.cab&&A.packs.vehicles?.['cab_'+id]){meta[id]=m.cab;packs['cab_'+id]=A.packs.vehicles['cab_'+id]}
  /** cabin, inner shell and glass of one body geometry, built on first use */
  function geos(id){let g=lib.get(id);if(g)return g;const hi=view.geos.get('hi_'+id),c=hi.attributes.vcol.array,ix=hi.index.array,gl=[],sh=[];const S=i=>c[i*4+3];
    for(let i=0;i<ix.length;i+=3){const s=S(ix[i]);if(s===1||s===19)gl.push(ix[i],ix[i+1],ix[i+2]);else if(s!==13&&s!==6&&!meta[id].open)sh.push(ix[i],ix[i+1],ix[i+2])}
    const part=l=>{const q=new THREE.BufferGeometry();for(const k of ['position','normal'])q.setAttribute(k,hi.attributes[k]);q.setIndex(new THREE.BufferAttribute(hi.attributes.position.count>65535?new Uint32Array(l):new Uint16Array(l),1));return q};
    // swept sectors: pivot + reach of every wiper
    const pv=new Map(),t=hi.attributes.uv.array,p=hi.attributes.position.array,ws=view.meta[id].ws;for(let i=0;i<p.length/3;i++)if(S(i)===13&&ws){const y=(c[i*4]*256+c[i*4+1])/65535*4,k=t[i*2].toFixed(3)+'|'+y.toFixed(3);let e=pv.get(k);if(!e)pv.set(k,e=new THREE.Vector4(t[i*2]*4-2,y,(ws.d-ws.n[0]*y)/ws.n[1],0));e.w=Math.max(e.w,Math.hypot(p[i*3]-e.x,p[i*3+1]-e.y,p[i*3+2]-e.z))}
    const P=[...pv.values()].slice(0,2);while(P.length<2)P.push(new THREE.Vector4(0,-9,0,0));
    g={cab:convert([packs['cab_'+id]]),shell:part(sh),glass:part(gl),pv:P,m:meta[id]};lib.set(id,g);return g}
  const shellMat=new THREE.MeshLambertMaterial({color:0x77787a,emissive:0x77787a,emissiveIntensity:1,side:THREE.BackSide});shellMat.name='cabin-shell';const shellU={value:new THREE.Color()};shellMat.onBeforeCompile=s=>{s.uniforms.uSkyF=shellU;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uSkyF;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=uSkyF*.42;')};
  const TC=new THREE.Color();
  function build(){const U=view.U,o=new THREE.Group();o.name='cabin';o.matrixAutoUpdate=false;const gm=new THREE.ShaderMaterial({name:'cabin-glass',vertexShader:GV,fragmentShader:GF,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      uniforms:{uLocA:U.uLocA,uLocB:U.uLocB,uLocPA:U.uLocPA,uLocPB:U.uLocPB,uLocMix:U.uLocMix,uLocOn:U.uLocOn,uEnv:U.uEnv,uEnvOn:U.uEnvOn,uT:U.uT,uNight:U.uNight,uWet:U.uWet,uSkyTop:U.uSkyTop,uSkyHor:U.uSkyHor,uRainG:{value:0},uTint:{value:0},uDirt:{value:0},uDoor:{value:new THREE.Vector4()},uPv:{value:[]},uWork:{value:0}}});
    const im=interiorMaterial(tex),e=new THREE.BufferGeometry(),c={o,v:null,id:'',cab:new THREE.Mesh(e,im),shell:new THREE.Mesh(e,shellMat),glass:new THREE.Mesh(e,gm)};
    for(const m of [c.cab,c.shell,c.glass]){m.matrixAutoUpdate=false;m.frustumCulled=false;m.raycast=()=>{};o.add(m)}c.cab.receiveShadow=c.shell.receiveShadow=true;c.glass.renderOrder=4;o.visible=false;return c}
  const make=()=>{const c=build();G.scene.add(c.o);pool.push(c);return c};
  const trim=(u,h)=>{if(h){TC.set(h);u.uTrim.value.set(TC.r,TC.g,TC.b,1)}else u.uTrim.value.w=0};
  /** cabin of a shop preview (own materials, not in the pool); null when the body has none */
  function still(id,mods={}){if(!tex||!meta[id])return null;const g=geos(id),c=build(),u=c.cab.material.userData.u,q=c.glass.material.uniforms;c.cab.geometry=g.cab;c.shell.geometry=g.shell;c.glass.geometry=g.glass;u.uWc.value.fromArray(g.m.wheel);u.uWa.value.fromArray(g.m.axis);u.uDash.value=.3;u.uRpm.value=.75;u.uSkyF.value.setRGB(.62,.62,.62);shellU.value.setRGB(.62,.62,.62);q.uPv.value=g.pv;q.uTint.value=Math.min(1,+mods.tint||0);trim(u,mods.trim);c.o.visible=true;c.o.matrixAutoUpdate=true;return{object:c.o,dispose(){c.o.removeFromParent();c.cab.material.dispose();c.glass.material.dispose()}}}
  const flag=(v,b)=>{if(!v||!v.w)return;const o=v.w.row*W*4+47;if(D[o]!==b){D[o]=b;view.dataTex.needsUpdate=true}};
  function drop(c){flag(c.v,0);if(c.v){c.v.cab=null;c.v.dirty=true}c.v=null;c.o.visible=false}
  function take(v){const c=pool.find(q=>!q.v)||make(),g=geos(v.M.geo);c.v=v;v.cab=c;v.dirty=true;if(c.id!==v.M.geo){c.id=v.M.geo;c.cab.geometry=g.cab;c.shell.geometry=g.shell;c.glass.geometry=g.glass;const u=c.cab.material.userData.u;u.uWc.value.fromArray(g.m.wheel);u.uWa.value.fromArray(g.m.axis);c.glass.material.uniforms.uPv.value=g.pv}flag(v,1);c.o.visible=true;return c}
  const ok=v=>v.w&&v.w.vis&&!v.w.far&&!v.wrecked&&!v.sunk&&meta[v.M.geo];
  let kmh=0,rpm=0,out=0;
  return{still,meta,has:v=>!!(v&&meta[v.M?.geo]),pool,
    update(list,dt){if(!tex)return;const q=G.render?.quality?.tier??2,lim=LIMIT[q]??2,rg=RANGE[q]??16;cand.length=0;for(const v of list){if(!ok(v)){if(v.cab)drop(v.cab);continue}const d=v.isPlayer||v===G.player?.entering||v===G.player?.leaving?-1:v.camD*(v.cab?.85:1);if(d<rg)cand.push([d,v])}
      cand.sort((a,b)=>a[0]-b[0]);if(cand.length>lim)cand.length=lim;for(const c of pool)if(c.v&&(c.v.removed||!cand.some(e=>e[1]===c.v)))drop(c);
      const rain=G.sky?.rain||0,night=G.sky?.night||0;for(const [,v] of cand){const c=v.cab||take(v);flag(v,1);trim(c.cab.material.userData.u,v.mods?.trim);c.o.matrix.copy(v.object.matrix);c.o.matrixWorldNeedsUpdate=true;const u=c.cab.material.userData.u,g=c.glass.material.uniforms;
        u.uSteer.value+=((v.steerA||0)*6.5-u.uSteer.value)*Math.min(1,dt*14);u.uKmh.value+=(Math.abs(v.speed||0)*3.6-u.uKmh.value)*Math.min(1,dt*10);const r=v.engineOn?.75+(v.rpm||0)*6.6:0;u.uRpm.value+=(r-u.uRpm.value)*Math.min(1,dt*12);u.uDash.value=v.engineOn?.25+night*.75:0;u.uSkyF.value.copy(view.U.uSkyHor.value);shellU.value.copy(view.U.uSkyHor.value);
        {const o=v.w.row*W*4+48;const f=D[o+3];g.uDoor.value.set(D[o+1],D[o+2],f&1,f>>1)}g.uRainG.value=Math.min(1,rain*1.3);g.uTint.value=Math.min(1,+v.mods?.tint||0);g.uDirt.value=v.dirt||0;g.uWork.value+=((v.wipeOn?1:0)-g.uWork.value)*Math.min(1,dt*1.5)}},
    detach(v){if(v.cab)drop(v.cab)}}}
