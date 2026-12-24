// Ground geometry builder: collects quads into ~164 m chunks with one shared vertex layout.
// attributes: position, normal, aT (tint rgb, wear) u8n, aM (layerA, layerB, mix, kind) u8, aP (4 floats, meaning depends on kind)
import * as THREE from 'three';
import {hash} from '../core/util.js';
export const L={asphalt:0,cracked:1,slabs:2,concrete:3,cobble:4,brick:5,granite:6,grass:7,sand:8,dirt:9,wood:10,rock:11};
export const K={plain:0,cross:1,lot:2,park:3,kerb:4,coast:5,yard:6,green:7,road:8};
const CH=250,O=1000,P0=[0,0,0,0];
export class Builder{
  constructor(height,LX,LZ){this.h=height;this.LX=LX;this.LZ=LZ;this.map=new Map();this.tris=0;this.cache=new Map();
    /** detail level the next quads belong to: 0 always, 1 only close by, 2 only far away (plain stand-in for level 1) */
    this.lv=0}
  node(i,j){const k=i*1000+j;let v=this.cache.get(k);if(v===undefined)this.cache.set(k,v=this.h(this.LX[i],this.LZ[j]));return v}
  static idx(l,v){let a=0,b=l.length-2;while(a<b){const m=(a+b+1)>>1;if(l[m]<=v+1e-6)a=m;else b=m-1}return a}
  // visual ground height: bilinear on the shared lattice, so that every vertex lying on a lattice line is crack free
  M(x,z){const i=Builder.idx(this.LX,x),j=Builder.idx(this.LZ,z),u=Math.min(1,Math.max(0,(x-this.LX[i])/(this.LX[i+1]-this.LX[i]))),v=Math.min(1,Math.max(0,(z-this.LZ[j])/(this.LZ[j+1]-this.LZ[j])));
    return (this.node(i,j)*(1-u)+this.node(i+1,j)*u)*(1-v)+(this.node(i,j+1)*(1-u)+this.node(i+1,j+1)*u)*v}
  cuts(l,a,b){const r=[a];for(const v of l)if(v>a+1e-4&&v<b-1e-4)r.push(v);r.push(b);return r}
  chunk(x,z){const k=Math.floor((x+O)/CH)*100+Math.floor((z+O)/CH);let c=this.map.get(k);if(!c)this.map.set(k,c={p:[],n:[],t:[],m:[],a:[],ix:[[],[],[]],v:0});return c}
  // a,b,c,d = [x,y,z] in ring order; N = wanted normal (winding is fixed automatically). o:{A,B,mix,kind,tint,wear,p(x,z),mixf(x,y,z),tintf}
  quad(a,b,c,d,N,o,ch){const C=ch||this.chunk((a[0]+c[0])/2,(a[2]+c[2])/2),v=C.v;const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];
    const s=(uy*wz-uz*wy)*N[0]+(uz*wx-ux*wz)*N[1]+(ux*wy-uy*wx)*N[2];const tri=d?1:0;
    for(const q of d?[a,b,c,d]:[a,b,c]){C.p.push(q[0],q[1],q[2]);C.n.push(N[0]*127,N[1]*127,N[2]*127,0);const t=(o.tintf&&o.tintf(q[0],q[1],q[2]))||o.tint||[1,1,1];C.t.push(t[0]*200,t[1]*200,t[2]*200,(o.wear||0)*255);
      const mx=o.mixf?o.mixf(q[0],q[1],q[2]):o.mix||0;C.m.push(o.A,o.B??o.A,Math.max(0,Math.min(1,mx))*255,o.kind||0);const p=o.p?o.p(q[0],q[2]):P0;C.a.push(p[0],p[1],p[2]||0,p[3]||0)}
    const I=C.ix[this.lv];if(s>=0)I.push(v,v+1,v+2);else I.push(v,v+2,v+1);if(tri){if(s>=0)I.push(v,v+2,v+3);else I.push(v,v+3,v+2)}C.v+=3+tri;this.tris+=1+tri}
  nrm(x,z){const e=1,a=this.h(x+e,z)-this.h(x-e,z),b=this.h(x,z+e)-this.h(x,z-e);const l=Math.hypot(a/2,1,b/2);return[-a/2/l,1/l,-b/2/l]}
  flat(xs,zs){for(const x of xs)for(const z of zs)if(Math.abs(this.M(x,z))>.003)return false;return true}
  // horizontal rect following the ground, dy above it; subdivided on the lattice only where the ground is not flat
  rect(x0,x1,z0,z1,o,dy=0,max=0){let xs=this.cuts(this.LX,x0,x1),zs=this.cuts(this.LZ,z0,z1);
    if(o.level||(this.flat(xs,zs)&&!max)){if(x1-x0>190||z1-z0>190){const nx=Math.ceil((x1-x0)/150),nz=Math.ceil((z1-z0)/150);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)this.rect(x0+(x1-x0)*i/nx,x0+(x1-x0)*(i+1)/nx,z0+(z1-z0)*j/nz,z0+(z1-z0)*(j+1)/nz,{...o,level:true},dy);return}this.quad([x0,dy,z0],[x0,dy,z1],[x1,dy,z1],[x1,dy,z0],[0,1,0],o);return}
    if(max){const f=(l)=>{const r=[l[0]];for(let i=1;i<l.length;i++){const n=Math.ceil((l[i]-l[i-1])/max);for(let k=1;k<=n;k++)r.push(l[i-1]+(l[i]-l[i-1])*k/n)}return r};xs=f(xs);zs=f(zs)}
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){const a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1];if(o.skip&&o.skip(a,b,c,d))continue;
      this.quad([a,this.M(a,c)+dy,c],[a,this.M(a,d)+dy,d],[b,this.M(b,d)+dy,d],[b,this.M(b,c)+dy,c],this.nrm((a+b)/2,(c+d)/2),o)}}
  // axis aligned box shell (no bottom), used for steps, piles, rails, bollards
  box(x0,x1,y0,y1,z0,z1,o,top=true){const was=this.lv;if(!was&&(x1-x0)*(z1-z0)<1.2&&(y1-y0)<2.6||y1-y0<.3&&Math.min(x1-x0,z1-z0)<.5)this.lv=1;if(top)this.quad([x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[0,1,0],o);
    this.quad([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[-1,0,0],o);this.quad([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0],o);
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[0,0,-1],o);this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],o);this.lv=was}
  // faceted boulder
  boulder(x,y,z,r,seed,o){const R=4,S=7,ring=[];for(let i=0;i<=R;i++){const f=i/R*Math.PI*.62,row=[];for(let j=0;j<S;j++){const a=j/S*Math.PI*2+seed,k=r*(.72+.5*hash(seed*97|0,j,i));row.push([x+Math.sin(f)*Math.cos(a)*k*1.25,y+Math.cos(f)*k*.85,z+Math.sin(f)*Math.sin(a)*k])}ring.push(row)}
    const ch=this.chunk(x,z);for(let i=0;i<R;i++)for(let j=0;j<S;j++){const a=ring[i][j],b=ring[i+1][j],c=ring[i+1][(j+1)%S],d=ring[i][(j+1)%S];if(i===0&&j>0){a[0]=d[0]=ring[0][0][0];a[1]=d[1]=ring[0][0][1];a[2]=d[2]=ring[0][0][2]}
      const mx=(b[0]+c[0])/2-x,my=(a[1]+b[1])/2-y+r*.15,mz=(b[2]+c[2])/2-z,l=Math.hypot(mx,my,mz)||1;this.quad(a,b,c,i?d:null,[mx/l,my/l,mz/l],o,ch)}}
  build(mat){const g=new THREE.Group();g.name='terrain';for(const c of this.map.values()){const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(c.p),3));q.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(c.n),4,true));
      q.setAttribute('aT',new THREE.BufferAttribute(new Uint8Array(c.t.map(v=>Math.min(255,v))),4,true));q.setAttribute('aM',new THREE.BufferAttribute(new Uint8Array(c.m),4));q.setAttribute('aP',new THREE.BufferAttribute(new Float32Array(c.a),4));
      const [i0,i1,i2]=c.ix,I=[...i1,...i0,...i2];q.userData.lod=[i1.length,i0.length,i2.length];q.setIndex(new THREE.BufferAttribute(c.v>65535?new Uint32Array(I):new Uint16Array(I),1));q.setDrawRange(0,i1.length+i0.length);q.computeBoundingSphere();q.computeBoundingBox();
      const m=new THREE.Mesh(q,mat);m.receiveShadow=true;m.castShadow=false;m.matrixAutoUpdate=false;m.name='ground';g.add(m)}this.map.clear();this.cache.clear();return g}
}
/** kerbs, rails and bollards of chunks farther than `far` give way to their plain stand-ins: the index holds [close | always | far], so either set is one range */
export function groundLod(group,p,far){for(const m of group.children){const g=m.geometry,L=g.userData.lod;if(!L)continue;const b=g.boundingBox,f=Math.hypot(Math.max(b.min.x-p.x,0,p.x-b.max.x),Math.max(b.min.z-p.z,0,p.z-b.max.z))>far;if(m.userData.far!==f){m.userData.far=f;f?g.setDrawRange(L[0],L[1]+L[2]):g.setDrawRange(0,L[0]+L[1])}}}
