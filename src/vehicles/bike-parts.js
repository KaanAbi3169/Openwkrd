// Motorbike details made from the loaded models: real tyre surface (slot 3 = tread shader) and a side stand that folds.
import * as THREE from 'three';
import {Build} from './parts.js';
const WU=[1568/2048,1056/2048],PIVOT={bike1:[.13,.27,-.12],bike2:[.13,.235,0]};
const ATT=[['position',3],['normal',4],['uv',2],['vcol',4]];
const rebuild=(g,tri,edit)=>{ // copy the listed triangles with their own vertices per group, edit(vertex index out, arrays)
  const ix=g.index.array,map=new Map(),src=[],I=[];for(const t of tri)for(let q=0;q<3;q++){const k=ix[t+q]+(edit.key?.(t)||0)*1e7;let n=map.get(k);if(n===undefined){map.set(k,n=src.length);src.push([ix[t+q],t])}I.push(n)}
  const o=new THREE.BufferGeometry(),A={};for(const [n,s] of ATT){const a=g.attributes[n],b=new a.array.constructor(src.length*s);src.forEach(([v],i)=>{for(let k=0;k<s;k++)b[i*s+k]=a.array[v*s+k]});A[n]=b;o.setAttribute(n,new THREE.BufferAttribute(b,s,a.normalized))}
  edit.vertex&&src.forEach(([,t],i)=>edit.vertex(i,t,A));o.setIndex(new THREE.BufferAttribute(new Uint32Array(I),1));return o};
/** everything outside q0 x radius becomes rubber with tread; green carries the radius like on car wheels */
export function bikeTyre(g,q0){const p=g.attributes.position.array,ix=g.index.array,rad=i=>Math.hypot(p[i*3+1],p[i*3+2]);let R=0;for(let i=0;i<p.length/3;i++)R=Math.max(R,rad(i));
  const out=t=>rad(ix[t])>q0*R&&rad(ix[t+1])>q0*R&&rad(ix[t+2])>q0*R,all=[];for(let t=0;t<ix.length;t+=3)all.push(t);
  return rebuild(g,all,{key:t=>out(t)?1:0,vertex(i,t,A){if(!out(t))return;const r=Math.hypot(A.position[i*3+1],A.position[i*3+2])/R;A.uv[i*2]=WU[0];A.uv[i*2+1]=WU[1];A.vcol.set([255,Math.round(Math.max(.62,r)*255),255,3],i*4)}})}
/** takes the moulded-on stand out of the sport bike */
export function withoutStand(g){const p=g.attributes.position.array,ix=g.index.array,keep=[];for(let t=0;t<ix.length;t+=3){let s=true;for(let q=0;q<3&&s;q++){const i=ix[t+q]*3;s=p[i]>.118&&p[i]<.22&&p[i+1]<.245&&p[i+2]>-.012&&p[i+2]<.022}if(!s)keep.push(t)}return rebuild(g,keep,{})}
/** leg, foot and pivot bolt; origin = pivot, stands out and down */
export function sideStand(id){const b=new Build(),[px,py]=PIVOT[id],foot=[.215-px,.026-py,.015],S=[92,95,100],D=[34,35,37],n=10,l=Math.hypot(...foot),d=foot.map(x=>x/l),u=[d[1],-d[0],0],ul=Math.hypot(...u);u[0]/=ul;u[1]/=ul;const w=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
  const ring=(t,r)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,c=Math.cos(a)*r,s=Math.sin(a)*r;return[0,1,2].map(k=>d[k]*l*t+u[k]*c+w[k]*s)}),tube=(t0,r0,t1,r1,c)=>{const A=ring(t0,r0),B=ring(t1,r1);for(let i=0;i<n;i++){const j=(i+1)%n;b.quad([A[i],B[i],B[j],A[j]],c,12)}};
  tube(-.06,.017,.12,.017,D);tube(.12,.017,.16,.0105,D);tube(.16,.0105,.97,.0095,S);
  b.box(foot[0]-.02,foot[0]+.032,foot[1]-.007,foot[1]+.004,foot[2]-.03,foot[2]+.03,D,12,{tx:.8,tz:.8});b.box(-.03,.014,-.02,.02,-.018,.018,D,12);b.box(.014,.022,-.009,.009,-.009,.009,S,12);
  // peg to reach with the boot
  b.box(foot[0]*.55,foot[0]*.55+.045,foot[1]*.55-.005,foot[1]*.55+.005,foot[2]*.55-.005,foot[2]*.55+.005,S,12);return b.geo()}
export const standAt=id=>PIVOT[id];
