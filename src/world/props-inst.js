// Instanced renderer for props: one InstancedMesh per target, instances grouped by 32 m cells. Cells are distance + view culled and copied
// (memcpy of precomputed float ranges) into the instance buffers only when the camera has moved or turned noticeably.
import * as THREE from 'three';
export const CELL=32,GONE=-9999;
// GLB packs are interleaved: a float view over mixed attributes shows bogus NaNs (padding / colour bytes). Unpack to plain attributes.
export function unpack(g){const o=new THREE.BufferGeometry();for(const [n,a] of Object.entries(g.attributes)){if(!a.isInterleavedBufferAttribute){o.setAttribute(n,a.clone());continue}
    const s=a.itemSize,T=a.data.array.constructor,r=new T(a.count*s),src=a.data.array,st=a.data.stride,of=a.offset;for(let i=0;i<a.count;i++)for(let k=0;k<s;k++)r[i*s+k]=src[i*st+of+k];o.setAttribute(n,new THREE.BufferAttribute(r,s,a.normalized))}
  if(g.index)o.setIndex(g.index.clone());o.computeBoundingBox();o.computeBoundingSphere();return o}
export class Instancer{
  constructor(G,parent){this.G=G;this.parent=parent;this.targets=[];this.groups=[];this.cells=new Map();this.list=[];this.last=new THREE.Vector3(1e9,0,0);this.lf=new THREE.Vector3();this.f=new THREE.Vector3();this.dirty=true;this.scale=1;this.nearK=1;this.shadowR=80;this.vis=[]}
  // ex: extra per-instance attributes {name:size}; name 'instanceColor' is three's tint
  target(id,geo,mat,{ex={},shadow=false,order=0}={}){const t={id,geo,mat,ex:Object.entries(ex),shadow,order,total:0,mesh:null,dyn:0,n:0,near:0};this.targets.push(t);return t}
  // group = items of one target sharing a distance band (min..max)
  group(t,max,min=0,near=false){const g={i:this.groups.length,t,max,min,near};this.groups.push(g);return g}
  /** data: [matrix16, extra1[], extra2[] …]. Returns a handle for hide()/show(). */
  add(g,x,z,data){const s=this.sink||this,i=Math.floor(x/CELL),j=Math.floor(z/CELL),k=i*4096+j;let c=s.cells.get(k);if(!c){s.cells.set(k,c={x:(i+.5)*CELL,z:(j+.5)*CELL,m:new Map(),d:0});s.list.push(c)}let l=c.m.get(g.i);if(!l)c.m.set(g.i,l={g,items:[],n:0,a:null});l.items.push(data);if(s===this)g.t.total++;return{l,i:l.items.length-1,y:data[0][13]}}
  _pack(c){c.e=[...c.m.values()];c.m=null;for(const l of c.e){l.n=l.items.length;const S=[16,...l.g.t.ex.map(e=>e[1])];l.a=S.map((s,q)=>{const a=new Float32Array(l.n*s);l.items.forEach((d,i)=>a.set(d[q],i*s));return a});l.items=null}}
  /* cells that come and go with the streamed tiles: open() -> this.sink=set while adding -> seal(set) … close(set) */
  open(){return{cells:new Map(),list:[]}}
  seal(s){for(const c of s.list){this._pack(c);this.list.push(c)}s.cells=null;this.dirty=true}
  close(s){if(s.cells)return;const D=new Set(s.list);this.list=this.list.filter(c=>!D.has(c));this.dirty=true}
  /** room: slots kept free per target for the instances of the streamed tiles */
  bake(){for(const c of this.list)this._pack(c);
    for(const t of this.targets){if(!t.total&&!t.room)continue;const cap=t.cap=t.total+24+(t.room||0),geo=unpack(t.geo);const m=t.mesh=new THREE.InstancedMesh(geo,t.mat,cap);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.renderOrder=t.order;m.castShadow=t.shadow;m.receiveShadow=!t.mat.isShaderMaterial;m.matrixAutoUpdate=false;m.name='props:'+t.id;t.at=[m.instanceMatrix];
      for(const [n,s] of t.ex){const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*s),s);a.setUsage(THREE.DynamicDrawUsage);if(n==='instanceColor')m.instanceColor=a;else geo.setAttribute(n,a);t.at.push(a)}
      m.count=0;m.visible=false;if(t.shadow){m.onBeforeShadow=()=>{m.count=t.near};m.onAfterShadow=()=>{m.count=t.n}}this.parent.add(m)}}
  hide(h){h.l.a[0][h.i*16+13]=GONE;this.dirty=true}
  show(h){h.l.a[0][h.i*16+13]=h.y;this.dirty=true}
  /** dyn(target) -> number of moving instances written to the first slots (then written by the caller) */
  update(cam,dyn){const p=cam.position,f=this.f;cam.getWorldDirection(f);if(!this.dirty&&(p.x-this.last.x)**2+(p.z-this.last.z)**2<16&&f.dot(this.lf)>.9925)return false;this.last.copy(p);this.lf.copy(f);this.dirty=false;
    const down=Math.abs(f.y)>.72,fl=Math.hypot(f.x,f.z)||1,fx=f.x/fl,fz=f.z/fl,half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect/cam.zoom)+.17,S=this.scale,R=CELL*.7;
    const V=this.vis;V.length=0;for(const c of this.list){const dx=c.x-p.x,dz=c.z-p.z,d=Math.hypot(dx,dz);c.d=d;if(d>950)continue;if(d>46&&!down){const a=Math.acos(Math.max(-1,Math.min(1,(dx*fx+dz*fz)/d)));if(a>half+Math.asin(Math.min(1,R/d)))continue}V.push(c)}V.sort((a,b)=>a.d-b.d);
    for(const t of this.targets)if(t.mesh){t.n=t.dyn=dyn(t);t.near=t.n}
    const NK=this.nearK;for(const c of V){const e=Math.max(0,c.d-R*.6);for(const l of c.e){const g=l.g,t=g.t,k=g.near?NK:S;if(!t.at||e>g.max*k||(g.min>0&&e<=g.min*NK))continue;let n=l.n;if(t.n+n>t.cap)n=t.cap-t.n;if(n<=0)continue;for(let q=0;q<t.at.length;q++){const s=t.at[q].itemSize;t.at[q].array.set(n===l.n?l.a[q]:l.a[q].subarray(0,n*s),t.n*s)}t.n+=n;if(c.d<this.shadowR)t.near=t.n}}
    for(const t of this.targets){const m=t.mesh;if(!m)continue;m.count=t.n;m.visible=t.n>0;if(t.n)for(const a of t.at){a.clearUpdateRanges();a.addUpdateRange(0,t.n*a.itemSize);a.needsUpdate=true}}
    return true}
  // write one moving instance (slot < t.dyn)
  write(t,slot,m){if(t.mesh&&slot<t.cap){m.toArray(t.mesh.instanceMatrix.array,slot*16);t.touch=Math.max(t.touch||0,slot+1)}}
  flush(){for(const t of this.targets)if(t.touch){const a=t.mesh.instanceMatrix;if(!a.updateRanges.length)a.addUpdateRange(0,t.touch*16);a.needsUpdate=true;t.touch=0}}
}
