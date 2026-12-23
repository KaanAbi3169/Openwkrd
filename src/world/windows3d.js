// Real window and shop front geometry (tools/windows.blend.py) for the facade cells near the camera. The wall shader cuts the opening out of the flat
// facade inside radius uW.w around uW.xyz; exactly the same cells get an instance here, so both sides of the switch always agree.
import * as THREE from 'three';import {rgb} from './building-geo.js';import {detailArray,leanArray} from './terrain-mat.js';import {createShopfit} from './shopfit.js';
const FRAME=['#e6e2d6','#dcd8cc','#4b5154','#6a5140','#4a6255','#7d443b','#cfc8b8','#3f464b'],FRONT=['#3f574d','#4a4f57','#6d3a34','#3b5270','#5a4b40','#3f6055','#8f4034','#5b626b','#a08f6c','#c9c2b0'],SHUT=['#2f4a3a','#28405c','#5e1f1a','#2a2d2f','#4a3a28'];
/** same integer hash as wh() in building-mat.js */
export const wh=(x,y,s)=>{let h=Math.imul(x,0x8da6b343)^Math.imul(y,0xd8163841)^Math.imul(s,0xcb1ab31f);h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;return(h&0xffff)/65535};
export const variant=(l,alt,q)=>alt===1?(q<.08?25:q<.30?26:l):alt===2?(q<.4?29:l):alt===3?(q<.2?26:l):alt===4?(q<.3?50:l):l;
const BK=24;
const roomPixels=S=>([im])=>{const c=document.createElement('canvas');c.width=S*4;c.height=S*3;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality="high";x.drawImage(im,0,0,S*4,S*3);const D=new Uint8Array(S*S*4*12);for(let k=0;k<12;k++){const d=x.getImageData((k&3)*S,(k>>2)*S,S,S).data;for(let y=0;y<S;y++)D.set(d.subarray((S-1-y)*S*4,(S-y)*S*4),(k*S+y)*S*4)}c.width=c.height=1;return D}
export function createWindows(G,mat,quads){
  const data=G.assets.meta.windows,U=mat.userData.U,group=new THREE.Group();group.name='windows3d';const types={},cells=[],grid=new Map();
  for(const l in data){const o=data[l].o;const a=U.uOp.value.image.data,k=(l-24)*4;a.set(o.slice(0,4),k);a[160+k]=o[4]}U.uOp.value.needsUpdate=true;
  for(const q of quads){const nu=Math.round(q.u1-q.u0),nv=Math.round(q.v1-q.v0);for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const cu=q.u0+i,cv=q.v0+j,l=variant(q.win,q.alt,wh(cu,cv,q.seed));if(!data[l])continue;
    const w=q.w/nu,h=q.h/nv,x=q.x+q.tx*w*i,y=q.y+h*j,z=q.z+q.tz*w*i,c={l,q,cu,cv,w,h,x,y,z,mx:x+q.tx*w/2,my:y+h/2,mz:z+q.tz*w/2};const k=Math.floor(c.mx/BK)*1000+Math.floor(c.mz/BK);(grid.get(k)||grid.set(k,[]).get(k)).push(c);cells.push(c)}}
  const wmat=mat.userData.mk(true),fit=createShopfit(G,U,data,cells,group);
  for(const l in data){const d=data[l],n=d.a.length/2,g=new THREE.BufferGeometry(),p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=d.p[i]/4000;const N=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*4+k]=d.n[i*3+k];
    g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('aPt',new THREE.BufferAttribute(new Uint8Array(d.a),2));g.setIndex(d.i);
    const T=types[l]={cap:0,geo:g,mesh:null,n:0,tris:d.i.length/3};grow(T,48)}
  delete G.assets.meta.windows;
  function grow(T,cap){const old=T.mesh,g=T.geo.clone();const add=(k,s,t,norm)=>{const a=new THREE.InstancedBufferAttribute(new t(cap*s),s,norm);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a};
    T.iA=add('iA',4,Uint8Array);T.iC=add('iC',4,Uint8Array,true);T.iF=add('iF',4,Uint8Array,true);T.iT=add('iT',4,Uint8Array,true);T.iK=add('iK',4,Float32Array);
    const m=new THREE.InstancedMesh(g,wmat,cap);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;m.matrixAutoUpdate=false;m.count=0;T.mesh=m;T.cap=cap;group.add(m);if(old){group.remove(old);old.geometry.dispose();old.dispose()}}
  const eye=new THREE.Vector3(1e9,0,0),dir=new THREE.Vector3(),ld=new THREE.Vector3(),pick=[];let on=false,cnt=0,tris=0;
  const put=(T,i,c)=>{const q=c.q,m=T.mesh.instanceMatrix.array,o=i*16;m[o]=q.tx*c.w;m[o+1]=0;m[o+2]=q.tz*c.w;m[o+3]=0;m[o+4]=0;m[o+5]=c.h;m[o+6]=0;m[o+7]=0;m[o+8]=-q.tz;m[o+9]=0;m[o+10]=q.tx;m[o+11]=0;m[o+12]=c.x;m[o+13]=c.y;m[o+14]=c.z;m[o+15]=1;
    const a=i*4,s=q.seed,sf=c.l>47&&c.l<50||c.l===62,f=c.l===48||c.l===49||c.l===62||c.l===37||c.l===31?FRONT:SHUT,F=rgb(FRAME[(s*7)%FRAME.length]),H=sf&&q.front||rgb(f[(s*5)%f.length]);T.iA.array.set([c.l,q.wal,s,0],a);T.iC.array.set([q.r,q.g,q.b,q.ao*255],a);T.iF.array.set([F[0],F[1],F[2],c.fit?255:0],a);T.iT.array.set([H[0],H[1],H[2],0],a);T.iK.array.set([c.cu,c.cv,c.w+100*q.room,c.h],a)};
  let det=false;
  function update(){const tier=G.render&&G.render.quality?G.render.quality.tier:1;
    if(tier>0!==det){det=tier>0;if(det&&!U.uWDet.value){U.uWDet.value=detailArray(G,[0,1,2,3,4,5].map(k=>'wall_d'+k));const rs=tier>1?768:512;U.uRoom.value=leanArray(G,['rooms'],rs,12,roomPixels(rs),{colorSpace:THREE.SRGBColorSpace,anisotropy:4})}for(const m of[mat,wmat]){if(det)m.defines.WDET=1;else delete m.defines.WDET;m.needsUpdate=true}}
    const R=[0,24,38,55][tier],inn=G.interiors&&G.interiors.current,cam=G.camera3;if(!R||inn){if(on){on=false;U.uW.value.w=0;group.visible=false}return}
    cam.getWorldDirection(dir);if(on&&U.uW.value.w===R&&eye.distanceToSquared(cam.position)<.04&&!fit.stale()&&ld.dot(dir)>.9995)return;on=true;group.visible=true;eye.copy(cam.position);ld.copy(dir);U.uW.value.set(eye.x,eye.y,eye.z,R);
    for(const l in types)types[l].n=0;pick.length=0;const R2=(R+.1)**2,co=Math.cos(Math.min(1.5,Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.max(1,cam.aspect))+.3));
    for(let a=Math.floor((eye.x-R)/BK);a<=Math.floor((eye.x+R)/BK);a++)for(let b=Math.floor((eye.z-R)/BK);b<=Math.floor((eye.z+R)/BK);b++){const L=grid.get(a*1000+b);if(L)for(const c of L){const dx=c.mx-eye.x,dy=c.my-eye.y,dz=c.mz-eye.z,d2=dx*dx+dy*dy+dz*dz;if(d2>R2)continue;
      if(-dx*-c.q.tz+-dz*c.q.tx<-.4)continue;                       // seen from behind
      if(d2>64&&dx*dir.x+dy*dir.y+dz*dir.z<co*Math.sqrt(d2)-2.5)continue;pick.push(c);types[c.l].n++}}
    fit.pick(pick,eye,tier);cnt=pick.length;tris=0;for(const l in types){const T=types[l];if(T.n>T.cap)grow(T,Math.ceil(T.n*1.5));tris+=T.n*T.tris;T.k=0}
    for(const c of pick){const T=types[c.l];put(T,T.k++,c)}
    for(const l in types){const T=types[l],m=T.mesh;m.count=T.n;m.visible=T.n>0;if(T.n)for(const [a,s] of [[m.instanceMatrix,16],[T.iA,4],[T.iC,4],[T.iF,4],[T.iT,4],[T.iK,4]]){a.clearUpdateRanges();a.addUpdateRange(0,T.n*s);a.needsUpdate=true}}}
  /** flat windows for a pass with another camera; returns the undo function */
  const suspend=()=>{const w=U.uW.value.w,v=group.visible;U.uW.value.w=0;group.visible=false;return()=>{U.uW.value.w=w;group.visible=v}};
  return{group,update,suspend,fit,stats:()=>({cells:cells.length,shown:cnt,tris:tris+fit.tris()})}}
