// Sun shadow of the whole city. The shadow map of three only reaches 40-75 m around the camera; behind it every street was evenly lit.
// Here the footprints of all houses form a height map; a few GPU passes sweep it along the sun and give, for every spot, the height up to which
// the sun is blocked. Every material reads that with ONE texture fetch (see shading.js), so towers throw their shadow across the whole map on every level.
// R = height of the shadow volume, G = mean roof height around (street canyons get less sky light at the bottom).
import * as THREE from 'three';
import {FOG} from './shading.js';
const CELL=1.25,PAD=70;
export function createCitySun(G,r){
  const B=G.city.core.buildings;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const b of B){x0=Math.min(x0,b.x-b.hx);x1=Math.max(x1,b.x+b.hx);z0=Math.min(z0,b.z-b.hz);z1=Math.max(z1,b.z+b.hz)}x0-=PAD;z0-=PAD;x1+=PAD;z1+=PAD;
  const W=Math.ceil((x1-x0)/CELL),H=Math.ceil((z1-z0)/CELL),h=new Float32Array(W*H);
  for(const b of B){const s=.9,t=(b.y||0)+b.h,a=Math.max(0,Math.round((b.x-b.hx+s-x0)/CELL)),c=Math.min(W,Math.round((b.x+b.hx-s-x0)/CELL)),d=Math.max(0,Math.round((b.z-b.hz+s-z0)/CELL)),e=Math.min(H,Math.round((b.z+b.hz-s-z0)/CELL));   // slightly smaller: the sunny foot of a wall must stay lit
    for(let j=d;j<e;j++)for(let i=a;i<c;i++)if(h[j*W+i]<t)h[j*W+i]=t}
  let m=h;const blur=(src,R,dx)=>{const o=new Float32Array(W*H),n=dx?W:H,st=dx?1:W,rows=dx?H:W,rs=dx?W:1;for(let q=0;q<rows;q++){let s=0;const at=i=>i<0||i>=n?0:src[q*rs+i*st];for(let i=-R;i<=R;i++)s+=at(i);for(let i=0;i<n;i++){o[q*rs+i*st]=s/(2*R+1);s+=at(i+R+1)-at(i-R)}}return o};
  for(const R of [9,6]){m=blur(m,R,true);m=blur(m,R,false)}
  const half=THREE.DataUtils.toHalfFloat,px=new Uint16Array(W*H*4);for(let i=0;i<W*H;i++){px[i*4]=half(h[i]);px[i*4+1]=half(m[i]);px[i*4+3]=half(1)}
  const src=new THREE.DataTexture(px,W,H,THREE.RGBAFormat,THREE.HalfFloatType);src.minFilter=src.magFilter=THREE.LinearFilter;src.needsUpdate=true;
  const ok=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float');
  if(!ok)return{update(){}};   // bounds stay empty: the shader then skips the map
  const mk=()=>new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const T=[mk(),mk()],out=FOG.rt;out.setSize(W,H);let ready=false,k=-1;const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const mat=new THREE.ShaderMaterial({toneMapped:false,depthTest:false,depthWrite:false,uniforms:{t:{value:null},o:{value:new THREE.Vector3()}},vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 v;uniform sampler2D t;uniform vec3 o;void main(){vec4 c=texture2D(t,v);vec2 q=v+o.xy;float s=q.x<0.||q.y<0.||q.x>1.||q.y>1.?0.:texture2D(t,q).r-o.z;gl_FragColor=vec4(max(c.r,s),c.g,0.,1.);}'});
  const mesh=new THREE.Mesh(geo,mat),sc=new THREE.Scene();mesh.frustumCulled=false;sc.add(mesh);
  const dir=new THREE.Vector3(),done=new THREE.Vector3(),STEPS=9;let age=0;
  function step(){const l=Math.hypot(dir.x,dir.z)||1,d=CELL*2**k,last=k===STEPS-1;mat.uniforms.t.value=k?T[(k-1)&1].texture:src;mat.uniforms.o.value.set(dir.x/l*d/(W*CELL),dir.z/l*d/(H*CELL),d*dir.y/l);
    const ac=r.autoClear,tg=r.getRenderTarget();r.autoClear=false;r.setRenderTarget(last?out:T[k&1]);r.render(sc,cam);r.setRenderTarget(tg);r.autoClear=ac;
    if(last){ready=true;k=-1;done.copy(dir);FOG.sb.set(x0,z0,1/(W*CELL),1/(H*CELL))}else k++}
  G.bus.on('gpuRestored',()=>{ready=false;k=-1});
  /** one pass per frame while the sun moves; a jump of the clock is finished at once */
  return{update(L,dt){FOG.sk.set(Math.min(1,L.shadow),1,0);age+=dt;const jump=!ready||done.dot(L.dir)<.9985;
    if(jump){dir.copy(L.dir);k=0;age=0;while(k>=0)step();return}
    if(k<0&&age>1&&done.dot(L.dir)<.999995){dir.copy(L.dir);k=0;age=0}if(k>=0)step()},size:[W,H]}}
