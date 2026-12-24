// The whole land around the city as one cheap height field (31.5 m cells) with a painted overview picture, plus the open sea.
// Streamed tiles take over near the camera: their cells are removed from the index here, so nothing is drawn twice and nothing can flicker.
import * as THREE from 'three';
import {TX,TZ,OX,OZ,TI0,TI1,TJ0,TJ1,SEA,DEEP,waterLevel,LAKE,vn} from './land.js';
import {N,carved,state} from './ground.js';
import {cover,farColor,FIELDS,CROP} from './cover.js';
import {inGrid,key} from './tile-ground.js';
import {clamp,hash} from '../core/util.js';
const M=8,ST=N/M,NI=TI1-TI0+1,NJ=TJ1-TJ0+1,GX=NI*M+1,GZ=NJ*M+1,CX=TX/M,CZ=TZ/M,X0=OX+TI0*TX,Z0=OZ+TJ0*TZ,W=NI*TX,H=NJ*TZ;
export const FAR_RECT={x0:X0,z0:Z0,w:W,h:H};
const enc=v=>{v=clamp(v);return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))};
const ROADC={mw:'#6d6e70',main:'#717274',ave:'#6a6b6d',st:'#707072',rd:'#767676',trk:'#8d7f68'};
const ROOF=['#8a4a36','#7a4636','#8f5a42','#6b5f58','#7c6a5c','#59564f'];

/** heights of the far grid, with the woods standing on it */
export function farField(city){const Y=new Float32Array(GX*GZ),T=new Float32Array(GX*GZ),C=new Uint8ClampedArray(GX*GZ*4),o={t:[0,0,0]},c=[0,0,0];
  for(let j=0;j<GZ;j++)for(let i=0;i<GX;i++)Y[j*GX+i]=carved(X0+i*CX,Z0+j*CZ);
  for(let j=0;j<GZ;j++)for(let i=0;i<GX;i++){const q=j*GX+i,y=Y[q],l=Math.max(0,i-1),r=Math.min(GX-1,i+1),u=Math.max(0,j-1),d=Math.min(GZ-1,j+1),sl=Math.hypot((Y[j*GX+r]-Y[j*GX+l])/((r-l)*CX),(Y[d*GX+i]-Y[u*GX+i])/((d-u)*CZ)),x=X0+i*CX,z=Z0+j*CZ;
    if(y>DEEP+.5){cover(x,z,y,sl,o);farColor(o,y,c);T[q]=o.f>.2&&y>SEA+2?o.f*(5+4*hash(i,j,3)):0}else{c[0]=c[1]=c[2]=.05}
    const lv=y<30&&x>-840&&x<-100&&z<-1360?waterLevel(x,z):y<LAKE?SEA:-99;if(y<lv+.1){c[0]=.02;c[1]=.07;c[2]=.09}C[q*4]=enc(c[0]);C[q*4+1]=enc(c[1]);C[q*4+2]=enc(c[2]);C[q*4+3]=255}
  return{Y,T,C}}

/** overview picture: soil, fields, woods, roads, roofs */
function picture(city,F){const PW=1024,PH=Math.round(PW*H/W),k=PW/W,cv=document.createElement('canvas');cv.width=PW;cv.height=PH;const x=cv.getContext('2d'),s=document.createElement('canvas');s.width=GX;s.height=GZ;s.getContext('2d').putImageData(new ImageData(F.C,GX,GZ),0,0);
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(s,0,0,GX,GZ,-CX*k/2,-CZ*k/2,GX*CX*k,GZ*CZ*k);const px=v=>(v-X0)*k,pz=v=>(v-Z0)*k,o={t:[0,0,0],r:0,f:0},c=[0,0,0];
  for(const f of FIELDS){const C=CROP[f.crop];o.t=C.t;o.s=C.s;o.d=C.d;farColor(o,20,c);x.fillStyle=`rgb(${c.map(enc)})`;x.fillRect(px(f.x0),pz(f.z0),(f.x1-f.x0)*k,(f.z1-f.z0)*k);x.strokeStyle='rgba(38,46,20,.8)';x.lineWidth=1;x.strokeRect(px(f.x0),pz(f.z0),(f.x1-f.x0)*k,(f.z1-f.z0)*k)}
  // tree crowns as dark and light dots
  for(let i=0;i<9000;i++){const u=hash(i,1),v=hash(i,2),gi=u*(GX-1),gj=v*(GZ-1),q=Math.round(gj)*GX+Math.round(gi);if(F.T[q]<2)continue;x.fillStyle=hash(i,3)<.55?'rgba(20,28,10,.5)':'rgba(86,104,44,.4)';const r=.7+hash(i,4)*1.1;x.fillRect(u*W*k-r/2,v*H*k-r/2,r,r)}
  const pad={gravel:'#7d7468',runway:'#55565a',taxi:'#66676a',apron:'#a3a19c',plaza:'#a8a39a',quay:'#918b80',lot:'#606164',yard:'#928e86',pier:'#7b644c'};
  for(const p of state().pads){x.save();x.translate(px(p.x),pz(p.z));x.rotate(-p.yaw);x.fillStyle=pad[p.kind]||'#80796c';x.fillRect(-p.hx*k,-p.hz*k,p.hx*2*k,p.hz*2*k);x.restore()}
  x.lineCap='round';x.lineJoin='round';for(const e of city.edges)if(e.pts){x.strokeStyle=ROADC[e.cls];x.lineWidth=Math.max(1.1,(e.w+e.sw*1.4)*k);x.beginPath();const p=e.pts;for(let i=0;i<p.length;i+=3)i?x.lineTo(px(p[i]),pz(p[i+2])):x.moveTo(px(p[i]),pz(p[i+2]));x.stroke()}
  for(const b of city.buildings)if(b.outer){x.save();x.translate(px(b.x),pz(b.z));x.rotate(-b.yaw);x.fillStyle=ROOF[b.seed%6];x.fillRect(-b.w/2*k,-b.d/2*k,b.w*k,b.d*k);x.restore()}
  return cv}

/** the same picture for the map screen: darker sea and a finely drawn coast. Generator: the map paints it in steps of a few milliseconds */
export function*mapPicture(cv,Y){const PW=cv.width,PH=cv.height,k=W/PW,out=document.createElement('canvas');out.width=PW;out.height=PH;const g=out.getContext('2d',{willReadFrequently:true});g.drawImage(cv,0,0);const im=g.getImageData(0,0,PW,PH),d=im.data,o={t:[0,0,0]},c=[0,0,0],V=new Uint8Array(GX*GZ),seaOf=h=>h<SEA-3?[20,48,61]:[29,66,82];yield out;
  const put=(q,r)=>{d[q]=r[0];d[q+1]=r[1];d[q+2]=r[2]};let t=performance.now();
  for(let j=0;j<GZ;j++)for(let i=0;i<GX;i++){let lo=1e9,hi=-1e9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const y=Y[clamp(j+a,0,GZ-1)*GX+clamp(i+b,0,GX-1)];lo=Math.min(lo,y);hi=Math.max(hi,y)}V[j*GX+i]=hi<SEA-.3?1:lo<SEA+4?2:0}
  for(let y=0;y<PH;y++){const z=Z0+(y+.5)*k,gj=clamp(Math.round((z-Z0)/CZ),0,GZ-1);for(let x=0;x<PW;x++){const X=X0+(x+.5)*k,gi=clamp(Math.round((X-X0)/CX),0,GX-1),v=V[gj*GX+gi],q=(y*PW+x)*4;if(!v)continue;if(v===1){put(q,seaOf(Y[gj*GX+gi]));continue}
      const h=carved(X,z);if(h<SEA)put(q,seaOf(h));else{cover(X,z,h,.1,o);farColor(o,h,c);d[q]=enc(c[0]);d[q+1]=enc(c[1]);d[q+2]=enc(c[2])}}
    if(performance.now()-t>2){yield out;t=performance.now()}}
  g.putImageData(im,0,0);yield out}

export function createFar(G,U){const city=G.city,t0=performance.now(),F=farField(city),{Y,T}=F,cv=picture(city,F),tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.flipY=false;
  const mat=new THREE.MeshLambertMaterial({map:tex});mat.name='far';mat.onBeforeCompile=s=>{s.uniforms.uWetF=U.uWetT;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uWetF;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=1.-.35*uWetF;')};
  const group=new THREE.Group();group.name='far';group.matrixAutoUpdate=false;const slots=new Map(),SEC=5,DROP=16;
  const nrm=(i,j,f)=>{const l=Math.max(0,i-1),r=Math.min(GX-1,i+1),u=Math.max(0,j-1),d=Math.min(GZ-1,j+1);return[-(Y[j*GX+r]-Y[j*GX+l])/((r-l)*CX),1,-(Y[d*GX+i]-Y[u*GX+i])/((d-u)*CZ)]};
  let tris=0;
  for(let si=0;si<NI;si+=SEC)for(let sj=0;sj<NJ;sj+=SEC){const p=[],n=[],uv=[],ix=[],own=[];
    for(let a=si;a<Math.min(NI,si+SEC);a++)for(let b=sj;b<Math.min(NJ,sj+SEC);b++){const ti=a+TI0,tj=b+TJ0;if(!inGrid(ti,tj))continue;const start=ix.length,vb=p.length/3;let any=false;for(let j=0;j<=M&&!any;j++)for(let i=0;i<=M;i++)if(Y[(b*M+j)*GX+a*M+i]>DEEP+.6){any=true;break}if(!any)continue;
      const vt=(i,j,dy)=>{const gi=a*M+i,gj=b*M+j,q=gj*GX+gi,x=X0+gi*CX,z=Z0+gj*CZ,m=nrm(gi,gj),l=Math.hypot(...m);p.push(x,Y[q]+T[q]-dy,z);n.push(m[0]/l*127,m[1]/l*127,m[2]/l*127,0);uv.push((x-X0)/W,(z-Z0)/H)};
      for(let j=0;j<=M;j++)for(let i=0;i<=M;i++)vt(i,j,0);const K=M+1,sk=vb+K*K;for(let i=0;i<=M;i++)vt(i,0,DROP);for(let i=0;i<=M;i++)vt(i,M,DROP);for(let i=0;i<=M;i++)vt(0,i,DROP);for(let i=0;i<=M;i++)vt(M,i,DROP);
      const id=(i,j)=>vb+j*K+i,hh=(i,j)=>Y[(b*M+j)*GX+a*M+i];for(let j=0;j<M;j++)for(let i=0;i<M;i++){if(Math.max(hh(i,j),hh(i+1,j),hh(i,j+1),hh(i+1,j+1))<DEEP+.6)continue;const q=id(i,j),r=id(i+1,j),s=id(i+1,j+1),t=id(i,j+1);ix.push(q,s,r,q,t,s)}
      for(let i=0;i<M;i++){let q=id(i,0),r=id(i+1,0),s=sk+i;ix.push(q,r,s+1,q,s+1,s);q=id(i,M);r=id(i+1,M);s=sk+K+i;ix.push(q,s+1,r,q,s,s+1);q=id(0,i);r=id(0,i+1);s=sk+2*K+i;ix.push(q,s+1,r,q,s,s+1);q=id(M,i);r=id(M,i+1);s=sk+3*K+i;ix.push(q,r,s+1,q,s+1,s)}
      own.push([key(ti,tj),start,ix.length-start])}
    if(!ix.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(n),4,true));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv),2));const I=new Uint16Array(ix);g.setIndex(new THREE.BufferAttribute(I,1));g.index.setUsage(THREE.DynamicDrawUsage);g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat);m.name='farland';m.matrixAutoUpdate=false;m.receiveShadow=false;group.add(m);tris+=ix.length/3;for(const[k,s,c]of own)slots.set(k,{g,s,c,keep:I.slice(s,s+c)})}
  /* sea: two cells per tile side near the coast, big quads to the horizon */
  const wp=[],wd=[],wi=[],wslot=new Map(),dep=(x,z)=>{const i=clamp(Math.round((x-X0)/CX),0,GX-1),j=clamp(Math.round((z-Z0)/CZ),0,GZ-1);return clamp(SEA-Y[j*GX+i],-2,9)};
  const wq=(x0,x1,z0,z1,y,f)=>{const v=wd.length;for(const[x,z]of[[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){wp.push(x,y,z);wd.push(f(x,z))}wi.push(v,v+1,v+2,v,v+2,v+3)};
  for(let a=0;a<NI;a++)for(let b=0;b<NJ;b++){const ti=a+TI0,tj=b+TJ0;if(!inGrid(ti,tj))continue;const start=wi.length,R=4,w=TX/R,h=TZ/R,x0=X0+a*TX,z0=Z0+b*TZ;let lo=1e9;for(let j=0;j<=M;j++)for(let i=0;i<=M;i++)lo=Math.min(lo,Y[(b*M+j)*GX+a*M+i]);
    if(lo<DEEP+.6&&[0,M].every(j=>[0,M].every(i=>Y[(b*M+j)*GX+a*M+i]<DEEP+.6))&&(()=>{for(let j=0;j<=M;j++)for(let i=0;i<=M;i++)if(Y[(b*M+j)*GX+a*M+i]>DEEP+.6)return false;return true})())wq(x0,x0+TX,z0,z0+TZ,SEA,()=>9);
    else for(let i=0;i<R;i++)for(let j=0;j<R;j++){let l=1e9;for(let u=0;u<=2;u++)for(let v=0;v<=2;v++)l=Math.min(l,Y[(b*M+j*2+v)*GX+a*M+i*2+u]);if(l<SEA+.3)wq(x0+i*w,x0+(i+1)*w,z0+j*h,z0+(j+1)*h,SEA,dep);else if(l<LAKE+1){const cx=x0+(i+.5)*w,cz=z0+(j+.5)*h;let hit=false;for(const u of[-.5,0,.5])for(const v of[-.5,0,.5])if(waterLevel(cx+u*w,cz+v*h)>SEA)hit=true;if(hit)wq(x0+i*w,x0+(i+1)*w,z0+j*h,z0+(j+1)*h,LAKE,()=>1.6)}}
    if(wi.length>start)wslot.set(key(ti,tj),{s:start,c:wi.length-start})}
  const X1=X0+W,Z1=Z0+H,o9=()=>9;wq(-5200,X0,-5000,4700,SEA,o9);wq(X1,5000,-5000,4700,SEA,o9);wq(X0,X1,-5000,Z0,SEA,o9);wq(X0,X1,Z1,4700,SEA,o9);
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(wp),3));wg.setAttribute('aD',new THREE.BufferAttribute(new Float32Array(wd),1));const WI=new Uint32Array(wi);wg.setIndex(new THREE.BufferAttribute(WI,1));wg.index.setUsage(THREE.DynamicDrawUsage);const water=new THREE.Mesh(wg,G.terrain.water.material);water.name='farwater';water.frustumCulled=false;water.matrixAutoUpdate=false;water.renderOrder=-3;for(const v of wslot.values())v.keep=WI.slice(v.s,v.s+v.c);
  /* bridges seen from far away: a plain slab, a little below the real deck */
  {const p=[],n=[],uv=[],ix=[];for(const e of city.edges)if(e.pts&&e.deck.some(d=>d)){const hw=e.w/2+e.sw,q=e.pts,T=e.tan;for(let i=0;i<e.deck.length;i++){if(!e.deck[i])continue;const c=[];for(const k of[i,i+1])for(const s of[-1,1])c.push([q[k*3]-T[k*2+1]*hw*s,q[k*3+1]-.12,q[k*3+2]+T[k*2]*hw*s]);
      const f=(a,b,d,g,y0,y1,N)=>{const v=p.length/3;for(const[w,y]of[[a,y0],[b,y0],[d,y1],[g,y1]]){p.push(w[0],w[1]+y,w[2]);n.push(N[0]*127,N[1]*127,N[2]*127,0);uv.push(.0005,.0005)}ix.push(v,v+1,v+2,v,v+2,v+3)},r=[-T[i*2+1],0,T[i*2]];f(c[0],c[1],c[3],c[2],0,0,[0,1,0]);f(c[0],c[2],c[2],c[0],-1.1,0,[-r[0],0,-r[2]]);f(c[3],c[1],c[1],c[3],-1.1,0,r)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(n),4,true));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv),2));g.setIndex(ix);const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x77756f,side:THREE.DoubleSide}));m.name='farbridges';m.matrixAutoUpdate=false;group.add(m)}
  const range=(attr,q,on)=>{const a=attr.array;if(on)a.set(q.keep,q.s);else a.fill(0,q.s,q.s+q.c);attr.addUpdateRange(q.s,q.c);attr.needsUpdate=true};
  return{group,water,mat,canvas:cv,Y,T,tris,mapPicture:()=>mapPicture(cv,Y),ms:performance.now()-t0,
    /** show or hide the far version of one tile */
    show(k,on){const q=slots.get(k);if(q)range(q.g.index,q,on);const w=wslot.get(k);if(w)range(wg.index,w,on)},
    height(x,z){const u=clamp((x-X0)/CX,0,GX-1.001),v=clamp((z-Z0)/CZ,0,GZ-1.001),i=u|0,j=v|0,a=u-i,b=v-j,q=j*GX+i;return(Y[q]*(1-a)+Y[q+1]*a)*(1-b)+(Y[q+GX]*(1-a)+Y[q+GX+1]*a)*b}}}
