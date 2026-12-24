// Far skyline: every building of the city as a hazed low-cost box stack in ONE instanced draw call. Instances closer than the
// draw distance collapse in the vertex shader, so the real buildings (G.buildings, culled at quality.drawDist) take over there.
// Also rendered into the environment cube, so windows, cars and water reflect the actual skyline.
import * as THREE from 'three';
import {FOG,FOG_GLSL} from './shading.js';import {hash} from '../core/util.js';
const COL={gosse:['#8a4b38','#7a4634','#a06a4c'],altstadt:['#a05a42','#b9a58a','#7d5141'],downtown:['#b9ad98','#7f93a6','#9aa0a4','#c8b594','#5f7488'],neon:['#8d8f98','#6d7a90','#b0a08a'],sonnenberg:['#d8cdb8'],hafen:['#8a7f74','#94614a'],gartenstadt:['#8b5a45','#a07258'],suedpier:['#84796c'],strand:['#cfc3ae','#d9b99a']};
const VS=`attribute vec4 iPos;attribute vec4 iSize;attribute vec3 iCol;attribute vec3 iYaw;uniform float uNear;varying vec3 vN,vW,vC,vFogW;varying vec2 vQ;varying float vS,vTop;
void main(){vec3 c=iPos.xyz;float d=distance(cameraPosition.xz,c.xz);vec3 q=position*vec3(iSize.x,iSize.y,iSize.z);vec2 r=iYaw.xy;vec3 p=c+vec3(q.x*r.x+q.z*r.y,q.y,q.z*r.x-q.x*r.y);vN=vec3(normal.x*r.x+normal.z*r.y,normal.y,normal.z*r.x-normal.x*r.y);vC=iCol;vS=iPos.w;vTop=iSize.w;
 vQ=vec2(abs(normal.x)>.5?q.z+c.z:q.x+c.x,p.y);vW=p;vFogW=p-cameraPosition;gl_Position=d<min(uNear,iYaw.z)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FS=`varying vec3 vN,vW,vC,vFogW;varying vec2 vQ;varying float vS,vTop;uniform vec3 uSunDir,uSunColor,uHS,uHG,fogColor;uniform float uNight,uFlash,fogNear,fogFar;
${FOG_GLSL}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 n=normalize(vN);vec3 li=uSunColor*max(dot(n,uSunDir),0.)*.9+mix(uHG,uHS,n.y*.5+.5);vec3 c=vC*li*.3183;float fd=length(vFogW);
 float wall=1.-step(.5,n.y);
 // window cells grow in powers of two with distance, so lit windows stay about 1.5 px and never shimmer
 float px=max(fwidth(vQ.y),1e-3);float s=3.4*exp2(max(0.,ceil(log2(px*1.7/3.4))));vec2 cell=vQ/vec2(s*.85,s),id=floor(cell),f=fract(cell);
 float w=step(.2,f.x)*step(.28,f.y)*wall,r=h2(id+vS*91.7);
 c*=1.-.32*w*(1.-uNight);
 float on=step(1.-(.20+.24*fract(vS*7.3)),r);vec3 lc=mix(vec3(1.,.66,.32),vec3(.72,.86,1.),step(.74,fract(vS*13.1+r*.3)));
 c+=lc*w*on*uNight*(.8+1.9*fract(r*57.));
 c+=vec3(1.7,.10,.06)*uNight*wall*step(vTop-2.2,vW.y)*step(110.,vTop);           // red crown on the tallest towers
 c+=vec3(.5,.55,.7)*uFlash*.5;
 float fog=1.-(1.-smoothstep(fogNear,fogFar,fd))*exp(-fd*bdFogSun.w*mix(1.,.72,uNight));c=mix(c,bdFogColor(fogColor,vFogW/max(fd,1e-3)),fog);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createSkyline(G,uniforms,light){
  const P=[],S=[],C=[],Y=[],col=new THREE.Color(),B=(G.city&&G.city.buildings)||[];
  const put=(b,x,y,z,w,h,d,s,top)=>{P.push(x,y,z,s);S.push(w,h,d,top);C.push(col.r,col.g,col.b);if(b.outer)Y.push(Math.cos(b.yaw),Math.sin(b.yaw),820);else Y.push(1,0,1e4)};
  for(const b of B){const s=hash(b.id,7),l=COL[b.district]||COL[b.look]||COL.downtown;col.set(l[Math.floor(hash(b.id,3)*l.length)%l.length]).multiplyScalar(.85+s*.3);
    const w=b.outer?b.w-.6:b.hx*2-1,d=b.outer?b.d-.6:b.hz*2-1,y=b.y-1,h=b.h+1,top=b.y+b.h;
    if(b.floors>=14){const a=.52+s*.16;put(b,b.x,y,b.z,w,h*a,d,s,1e4);put(b,b.x,y+h*a,b.z,w*.76,h*(.86-a),d*.76,s,1e4);put(b,b.x,y+h*.86,b.z,w*.5,h*.14,d*.5,s,top);if(b.floors>=38)put(b,b.x,top-1,b.z,1.6,h*.13,1.6,s,1e4)}
    else put(b,b.x,y,b.z,w,h,d,s,1e4)}
  const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),g=new THREE.InstancedBufferGeometry();g.setAttribute('position',box.attributes.position);g.setAttribute('normal',box.attributes.normal);
  const ix=[...box.index.array];ix.splice(18,6);g.setIndex(ix);                      // drop the bottom face (group 3 = -y)
  g.setAttribute('iPos',new THREE.InstancedBufferAttribute(new Float32Array(P),4));g.setAttribute('iSize',new THREE.InstancedBufferAttribute(new Float32Array(S),4));g.setAttribute('iCol',new THREE.InstancedBufferAttribute(new Float32Array(C),3));g.setAttribute('iYaw',new THREE.InstancedBufferAttribute(new Float32Array(Y),3));g.instanceCount=P.length/4;
  const hs=new THREE.Color(),hg=new THREE.Color();
  const U=near=>({uNear:{value:near},uSunDir:uniforms.uSunDir,uSunColor:uniforms.uSunColor,uHS:{value:hs},uHG:{value:hg},uNight:uniforms.uNight,uFlash:uniforms.uFlash,fogColor:uniforms.uFogColor,fogNear:{value:1},fogFar:{value:2000},bdFogSun:{value:FOG.sun},bdFogCol:{value:FOG.col}});
  const mk=near=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:U(near)}));m.frustumCulled=false;m.matrixAutoUpdate=false;m.name='skyline';return m};
  const main=mk(300),env=mk(45);main.renderOrder=800;
  return{main,env,sync(drawDist,fog){hs.copy(light.hemiSky).multiplyScalar(light.hemiI);hg.copy(light.hemiGnd).multiplyScalar(light.hemiI);main.material.uniforms.uNear.value=drawDist*.94;for(const m of [main,env]){m.material.uniforms.fogNear.value=fog.near;m.material.uniforms.fogFar.value=fog.far}}}}
