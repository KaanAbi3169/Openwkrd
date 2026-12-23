// Furnished shops behind the display windows close to the camera: real 3D goods with path traced light baked in (tools/shops.blend.py), seen through a pane
// that mirrors the street. Everything farther away keeps the picture of the same room (building-mat.js), so the switch is hard to notice.
import * as THREE from 'three';import {leanArray} from './terrain-mat.js';import {PROBE_GLSL} from '../render/probe.js';
const RANGE=[0,15,22,30],COUNT=[0,6,10,16],TRIS=[0,42e3,9e4,18e4],LAYERS=new Set([48,49,62,37]),S0=3.4,BACK=.14;
const pixels=S=>([im])=>{const c=document.createElement('canvas');c.width=S*3;c.height=S*2;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(im,0,0,S*3,S*2);const D=new Uint8Array(S*S*4*6);for(let k=0;k<6;k++){const d=x.getImageData(k%3*S,(k/3|0)*S,S,S).data;for(let y=0;y<S;y++)D.set(d.subarray((S-1-y)*S*4,(S-y)*S*4),(k*S+y)*S*4)}c.width=c.height=1;return D};
/** picture behind this window cell: the same rule as rm in building-mat.js */
const roomOf=q=>q.room>.5?q.room-1:Math.floor(((q.seed*.171)%1)*6);
export function createShopfit(G,U,data,cells,group){
  const packs=G.assets.packs.shopfit;if(!packs)return{pick(){},stale:()=>false,tris:()=>0};
  const key=c=>c.cu+'|'+c.cv,byQuad=new Map();for(const c of cells){if(!LAYERS.has(c.l))continue;c.room=roomOf(c.q);if(!(c.room>=0&&c.room<6))continue;let m=byQuad.get(c.q);if(!m)byQuad.set(c.q,m=new Map());m.set(key(c),c);c.shop=m}
  const uFit={value:null},uDay={value:new THREE.Vector4(1,1,1,1)};let ready=false,fresh=false,shown=0;
  const room=[];for(let k=0;k<6;k++){const g=packs['fit_'+k].clone();const aE=new THREE.InstancedBufferAttribute(new Uint8Array(COUNT[3]*4),4);aE.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aE',aE);
    const m=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uFit=uFit;s.uniforms.uNight=U.uNight;s.uniforms.uFogC=U.uFogColor;
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float _w;attribute vec4 aE;varying vec3 vF;').replace('#include <begin_vertex>',`vec3 transformed=position*5.-vec3(.5,.5,4.);vF=vec3(uv,aE.z);if(_w>.5&&(_w<1.5?aE.x:aE.y)>.5)transformed=vec3(0.);if(aE.w==1.||aE.w==3.)transformed.x=max(transformed.x,.24);if(aE.w>1.5)transformed.x=min(transformed.x,3.16);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray uFit;uniform float uNight;uniform vec3 uFogC;varying vec3 vF;').replace('#include <map_fragment>',`vec3 rc=texture(uFit,vec3(vF.xy,${k}.)).rgb;float day=1.-uNight;diffuseColor.rgb=rc*(mix(vec3(1.),vec3(1.,.87,.71),.2+.25*fract(vF.z*.137))*mix(1.5,.95,uNight)+.4*day*(uFogC+.25));`)};
    m.defines={USE_UV:''};m.customProgramCacheKey=()=>'shopfit'+k;const im=new THREE.InstancedMesh(g,m,COUNT[3]);im.name='shopfit';im.frustumCulled=false;im.matrixAutoUpdate=false;im.count=0;im.visible=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(im);room.push({im,aE,tris:g.index.count/3,n:0})}
  // panes: the glass triangles of the shop front models
  const loc=()=>G.vehicles&&G.vehicles.view&&G.vehicles.view.U,LU={};for(const k of ['uLocA','uLocB','uLocPA','uLocPB','uLocMix','uLocOn'])LU[k]={value:k==='uLocOn'||k==='uLocMix'?0:k==='uLocPA'||k==='uLocPB'?new THREE.Vector3():null};
  const pm=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});const env=U.uEnv;if(env)pm.defines={BENV:1};
  pm.onBeforeCompile=s=>{Object.assign(s.uniforms,LU,{uNight:U.uNight,uFogC:U.uFogColor,uSkyTop:U.uSkyTop,uSunDir:U.uSunDir,uSunColor:U.uSunColor});if(env)s.uniforms.uEnv=env;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\n{vec4 w=instanceMatrix*vec4(position,1.);vW=w.xyz;vO=normalize(instanceMatrix[2].xyz);vQ=position.xy;}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
#ifdef BENV
uniform samplerCube uEnv;
#endif
uniform float uNight;uniform vec3 uFogC,uSkyTop,uSunDir,uSunColor;varying vec3 vW;varying vec3 vO;varying vec2 vQ;${PROBE_GLSL}`).replace('#include <map_fragment>',`
vec3 V=normalize(cameraPosition-vW),N=normalize(vO+vec3(sin(vW.y*1.7+vW.x*.9),sin(vW.x*1.3+vW.z*1.1)*.6,sin(vW.y*1.3+vW.z*.7))*.006),R=reflect(-V,N);float nv=max(dot(V,N),0.),fr=.07+.93*pow(1.-nv,5.);
vec3 sky=mix(uFogC,uSkyTop,clamp(R.y*1.7,0.,1.));
#ifdef BENV
sky=textureCube(uEnv,R).rgb;
#endif
if(uLocOn>.5)sky=streetEnv(R,vW,0.);
float dirt=(.025+.05*smoothstep(.45,.1,vQ.y))*(.6+.4*sin(vW.x*3.1+vW.z*2.7+vW.y*5.));vec3 c=sky*fr*1.25+uSunColor*pow(max(dot(R,uSunDir),0.),400.)*.6+vec3(.75,.72,.66)*uFogC*dirt*(1.-uNight*.8);
diffuseColor=vec4(c,min(1.,fr+dirt+.05));`).replace('#include <premultiplied_alpha_fragment>','')};pm.customProgramCacheKey=()=>'shoppane1';
  const pane={};for(const l of LAYERS){const d=data[l];if(!d)continue;const at=new Map(),p=[],ix=[];for(let i=0;i<d.i.length;i+=3){if(d.a[d.i[i]*2]!==1)continue;for(let k=0;k<3;k++){const j=d.i[i+k];if(!at.has(j)){at.set(j,p.length/3);p.push(d.p[j*3]/4000,d.p[j*3+1]/4000,d.p[j*3+2]/4000)}ix.push(at.get(j))}}
    if(!ix.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setIndex(ix);const im=new THREE.InstancedMesh(g,pm,COUNT[3]);im.name='shoppane';im.frustumCulled=false;im.matrixAutoUpdate=false;im.count=0;im.visible=false;im.renderOrder=3;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(im);pane[l]={im,n:0}}
  const best=[];
  return{
    /** chooses the shops to furnish among the window cells about to be drawn; sets c.fit */
    pick(list,eye,tier){fresh=false;for(const c of best)c.fit=false;best.length=0;shown=0;for(const r of room)r.n=0;for(const l in pane)pane[l].n=0;
      if(tier>0&&!uFit.value)uFit.value=leanArray(G,['shopfit'],tier>1?1024:768,6,pixels(tier>1?1024:768),{colorSpace:THREE.SRGBColorSpace,anisotropy:4});
      const L=loc();if(L)for(const k in LU)LU[k]=Object.assign(LU[k],{value:L[k].value});
      if(uFit.value){const R2=RANGE[tier]**2;for(const c of list)if(c.shop&&pane[c.l]){const d=(c.mx-eye.x)**2+(c.my-eye.y)**2+(c.mz-eye.z)**2;if(d<R2){c.fd=d;best.push(c)}}best.sort((a,b)=>a.fd-b.fd);let n=0,t=0;for(;n<best.length&&n<COUNT[tier]&&(t+=room[best[n].room].tris)<=TRIS[tier];n++);best.length=n}
      for(const c of best)c.fit=true;
      for(const c of best){const q=c.q,r=room[c.room],flip=((c.cu+c.cv)&1)===1,i=r.n++,m=r.im.instanceMatrix.array,o=i*16,sx=c.w/S0*(flip?-1:1),sy=c.h/S0,x=c.x+(flip?q.tx*c.w:0)+q.tz*BACK,z=c.z+(flip?q.tz*c.w:0)-q.tx*BACK;
        m[o]=q.tx*sx;m[o+1]=0;m[o+2]=q.tz*sx;m[o+3]=0;m[o+4]=0;m[o+5]=sy;m[o+6]=0;m[o+7]=0;m[o+8]=-q.tz;m[o+9]=0;m[o+10]=q.tx;m[o+11]=0;m[o+12]=x;m[o+13]=c.y;m[o+14]=z;m[o+15]=1;
        const nb=d=>{const e=c.shop.get((c.cu+d)+'|'+c.cv);return e&&e.fit?1:0},a=nb(flip?1:-1),b=nb(flip?-1:1);// the room is half a metre wider than its cell: at the end of a front that would stick out of the house around the corner
        const e0=c.cu-1<q.u0-.01,e1=c.cu+1>q.u1-.99,L0=flip?e1:e0,L1=flip?e0:e1;r.aE.array.set([a,b,q.seed&255,(L0?1:0)+(L1?2:0)],i*4);
        const p=pane[c.l],k=p.n++,n=p.im.instanceMatrix.array,u=k*16;n[u]=q.tx*c.w;n[u+1]=0;n[u+2]=q.tz*c.w;n[u+3]=0;n[u+4]=0;n[u+5]=c.h;n[u+6]=0;n[u+7]=0;n[u+8]=-q.tz;n[u+9]=0;n[u+10]=q.tx;n[u+11]=0;n[u+12]=c.x;n[u+13]=c.y;n[u+14]=c.z;n[u+15]=1}
      for(const r of room){r.im.count=r.n;r.im.visible=r.n>0;shown+=r.n*r.tris;if(r.n){r.im.instanceMatrix.needsUpdate=true;r.aE.needsUpdate=true}}
      for(const l in pane){const p=pane[l];p.im.count=p.n;p.im.visible=p.n>0;if(p.n)p.im.instanceMatrix.needsUpdate=true}},
    stale:()=>{const L=loc();if(L)for(const k in LU)LU[k].value=L[k].value;return fresh},tris:()=>shown,shops:()=>best}}
