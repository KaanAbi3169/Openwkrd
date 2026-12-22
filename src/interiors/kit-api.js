// INTERIOR KIT API ---------------------------------------------------------------------------------------------
// A kit is `(ctx)=>{…}` exported as `export const KITS={kind:fn,…}` from src/interiors/kits/<file>.js. It DESCRIBES the
// interior; everything is recorded, then merged + light-baked into a handful of draw calls. Call order never matters.
//
// COORDINATES  local metres. Entrance door stands at (0,0) in the front wall z=0; the interior extends to +z (deeper).
//   The player walks in facing +z (yaw 0) – so -x is on the player's RIGHT, +x on the LEFT. y=0 floor. yaw as everywhere (0 = faces +z).
//   Things standing at the back wall and facing the entrance have yaw=Math.PI. All props/furniture FACE +z at yaw 0.
//
// ctx.b building {kind,name,district,floors,w,d,seed} · ctx.rng (seeded: rng(), .range .int .pick .chance) · ctx.G · ctx.floor (0-based storey id, see floors())
// ctx.W, ctx.D  usable inner size suggestion from the real building footprint (clamped 8..30)
//
// SHELL
//   room({x,z,w,d,h=3,y=0,floor,wall,ceil,floorColor,wallColor,ceilColor,skirt:'#hex'|false,wains:{h,mat,color},gloss,name,noCeil,dim})  x,z = CENTRE,
//        w along x, d along z. Neighbouring rooms simply share an edge coordinate (walls are 20 cm thick, centred on it). First room normally {x:0,z:d/2,w,d}.
//        noWall:['n','s','e','w'] omits sides (s = front/-z side, n = back/+z, e = +x, w = -x)
//   entrance(x,z,{w,h,glass,color})   optional – default is a door at (0,0). Player enters/leaves here.
//   door(x,z,{w=1,h=2.1,style:'swing'|'slide'|'open'|'none'|'vault'|'bars',color,glass,name,locked,mat}) put it exactly ON a wall line; it cuts the wall(s). 'open' = passage w/o leaf,
//        doors open automatically for anybody near unless locked. Named doors: G.interiors.door(name) -> {open(),close(),lock(),unlock(),isOpen,locked}
//   window(x,z,{w=1.6,h=1.4,y=.9,view:'street'|'skyline'|'sea'|'yard',level,glass,curtain:'#hex',frame:'#hex'}) on a wall line. Shows a parallax backdrop that follows the time of day and lets
//        daylight in. level = metres above street. glass:true = interior glass partition (no backdrop).
//   hole(x,z,w,d,y)  cuts floor slab at height y and the ceiling below it (for stairs/galleries)
//   stairs(x,z,yaw,{w=1.2,rise=3,run=4,color,rail}) starts at (x,z), climbs along yaw. Upper rooms use room({y:3}).
//   floors([{id,label}])  this building has several floors; elevator(x,z,yaw) places a lift whose menu rebuilds the kit with ctx.floor=id
// MATERIALS (floor/wall/ceil/mat names): plain parquet planks herring tiles checker bigtile marble carpet concrete brick stripes damask plaster woodpanel metal ceiltile fabric terrazzo grime subway rubber padded osb corrugated
//        each has a sensible default colour; tint with *Color / color.
// PRIMITIVES  (y = bottom; o = {yaw,mat,gloss 0..1,emis 0..1,collide,shadow,skip:'faces to omit e.g. b=bottom k=back(-z)'})
//   box(x,y,z,w,h,d,color,o) · cyl(x,y,z,r,h,color,{r2,seg=10,axis:'x'|'y'|'z',…}) · ball(x,y,z,r,color,o) · beam(x0,y0,z0,x1,y1,z1,thickness,color) · solid(x,z,w,d,h,yaw,y) collision only
//   glass(x,y,z,w,h,d,{color,alpha,yaw}) transparent · at(x,z,yaw,fn,y) runs fn with everything relative to that frame · rug(x,z,w,d,color,{mat,border,yaw})
//   mesh(name,x,z,yaw,(m)=>{m.box(…)…},{y}) separate moving part (own draw call; ≤4 per kit): returns THREE.Mesh, origin at x,y,z.
// PROPS  prop(name,x,z,yaw,{y=0,scale,tint:'#hex' recolours the main colour,collide=true,shadow=true}) – assets/furniture.json, street.json, guns.json (guns:barrel +z).
//   size(name) -> [w,h,d]
// READY FURNITURE (all: x,z,yaw,o; o.y lifts them, for wall-mounted tv/mirror/picture o.y = centre height)
//   counter {w,d=.7,h=1.02,color,top,mat,glass:true=display case} · register {h=1.02} · shelf {w=1.6,h=1.9,d=.45,levels=5,goods,double,color} goods: food bottles boxes clothes books tools shoes electronics files mixed none
//   cooler {w,h} lit glass-door fridge · rack {w,n,color} clothes rail · showcase {w,d,h} jewellery case · desk {w,pc,color} · pc · tv {w,h,y} · bench {w,color} · booth {w,color} table with 2 benches
//   lockers {n,color} · bar {w,color,top} · backbar {w} bottles wall · kitchen {w} worktop+oven+sink run · mirror {w,h,y} · picture {w,h,y,seed} · curtain {w,h,color} · column {r|w,h,color,mat} · railing {w,h,color}
//   cashpile {n,h=surface height} · goldbars {n,h} · moneybag · plant · pallets · crates {n} · safe · crt {h} · rope {w} · camera(x,y,z,yaw) · clock(x,y,z,yaw) · vent(x,y,z,yaw)
// LIGHT  light(x,y,z,'#hex',range=6,{int=1,fixture:'panel'|'tube'|'pendant'|'bulb'|'spot'|'chandelier'|'none',flicker}) y omitted/null = ceiling. Rooms without a light get panels automatically. neon(x,y,z,yaw,w,color) strip.
// TEXT   sign(text,x,y,z,yaw,{w=2,h=.4,color,bg,emis=1,font,frame}) · poster(x,y,z,yaw,{w,h,title,sub,bg,fg,art:'sun|skull|car|grid|face|city'}) · screen(x,y,z,yaw,{w,h,kind:'code|stock|cctv|game|news|sport'})
// LIFE   npc(role,x,z,yaw,{anim:'Idle',kind:'npc',name,look,weapon,say:[…],sit,id,brain,onSpawn(actor)}) · clerk(x,z,yaw,{role,name}) = shop assistant
//   interact(label,x,z,fn,{r=1.6,when,y}) · shop(kind,x,z) = counter interaction opening G.shops.open(kind,building)
//   point(name,x,z,yaw,{y,…extra}) named anchor (world coords in G.interiors.current.points). 'spawn[]','teller[]','loot[]' style names collect into arrays.
//   Always provide: spawn[] (2-6 walkable spots). `exit` is automatic. Shops: counter, register. Homes: bed, wardrobe, safe… Work: desk, stage, bar …
//   object(obj3D,x,z,yaw,{y,dispose}) foreign Object3D (cars, characters) · onUpdate(dt=>…) · onEnter(fn) · onExit(fn) · ambience(name,vol) looped sound · music(name)
// EXAMPLE
//   export const KITS={shed:ctx=>{ctx.room({x:0,z:4,w:8,d:8,h:2.8,floor:'concrete',wall:'brick'});ctx.window(4,4,{w:2});ctx.prop('table',1,5,0);ctx.light(0,null,4,'#ffd9a0',7,{fixture:'bulb'});
//     ctx.shelf(-3.4,5,Math.PI/2,{goods:'tools'});ctx.npc('worker',1,6.4,Math.PI);ctx.point('spawn[]',2,2,0)}};
// Budget per interior: ≤60k triangles, ≤12 draw calls, ≤6 npcs. Test: node qa/test-interiors.mjs <kind> [camera angle…]
// ---------------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import {makeRng,hash,clamp} from '../core/util.js';
import {LAYER,TILE,TINT,GLOSS} from './kit-mats.js';
import * as F from './kit-furniture.js';

const PI=Math.PI,V=new THREE.Vector3(),CC=new THREE.Color(),cache=new Map();
/** '#hex' (sRGB) -> linear [r,g,b] */
export const rgb=c=>{if(Array.isArray(c))return c;let q=cache.get(c);if(!q){CC.set(c);q=[CC.r,CC.g,CC.b];cache.set(c,q)}return q};
export const mul=(c,k)=>{const q=rgb(c);return[q[0]*k,q[1]*k,q[2]*k]};

const soft=c=>{const m=Math.max(...c);return c.map(v=>v+(m-v)*.42)}; // lamp colours keep some white so albedo stays readable
/** Growable triangle soup with per-vertex albedo, material and AO. */
export class Mesher{
  constructor(){this.n=0;this.cap=0;this.ni=0;this.idx=new Uint32Array(3072);this._grow(1024)}
  _grow(c){const g=(o,k,T)=>{const a=new T(c*k);if(o)a.set(o);return a};this.p=g(this.p,3,Float32Array);this.nr=g(this.nr,3,Float32Array);this.c=g(this.c,3,Float32Array);this.u=g(this.u,2,Float32Array);this.m=g(this.m,4,Float32Array);this.cap=c}
  // m = layer, gloss, emissive, ao
  v(x,y,z,nx,ny,nz,c,u,w,l,g,e,ao){if(this.n>=this.cap)this._grow(this.cap*2);const i=this.n++,a=i*3,b=i*4;this.p[a]=x;this.p[a+1]=y;this.p[a+2]=z;this.nr[a]=nx;this.nr[a+1]=ny;this.nr[a+2]=nz;this.c[a]=c[0];this.c[a+1]=c[1];this.c[a+2]=c[2];this.u[i*2]=u;this.u[i*2+1]=w;this.m[b]=l;this.m[b+1]=g;this.m[b+2]=e;this.m[b+3]=ao;return i}
  t(a,b,c){if(this.ni+3>this.idx.length){const q=new Uint32Array(this.idx.length*2);q.set(this.idx);this.idx=q}this.idx[this.ni++]=a;this.idx[this.ni++]=b;this.idx[this.ni++]=c}
}
/** Quads that sample the per-interior canvas atlas (signs, posters, screens). */
class Texter{
  constructor(){this.W=1024;this.H=1024;this.top=0;this.sh=[];this.q=[];this.cv=null;this.keys=new Map()}
  ctx(){if(!this.cv){this.cv=document.createElement('canvas');this.cv.width=this.W;this.cv.height=this.H;this.g=this.cv.getContext('2d')}return this.g}
  /** shelf packer; when the atlas gets full the picture is stored smaller instead of being dropped */
  rect(key,w,h,draw){const k=this.keys.get(key);if(k)return k;w=Math.max(4,Math.min(512,Math.round(w)));h=Math.max(4,Math.min(512,Math.round(h)));let S=null;
    for(;;){const fit=this.sh.filter(s=>s.h>=h&&s.x+w<=this.W).sort((a,b)=>a.h-b.h);if(fit[0]&&fit[0].h<h*1.4)S=fit[0];else if(this.top+h<=this.H){S={y:this.top,h,x:0};this.sh.push(S);this.top+=h+2}else S=fit[0];
      if(S||w<12||h<8)break;w=Math.max(4,Math.round(w*.75));h=Math.max(4,Math.round(h*.75))}
    if(!S)return[0,0,2/this.W,2/this.H];
    const g=this.ctx(),r=[S.x/this.W,S.y/this.H,(S.x+w)/this.W,(S.y+h)/this.H];g.save();g.beginPath();g.rect(S.x,S.y,w,h);g.clip();g.translate(S.x,S.y);draw(g,w,h);g.restore();S.x+=w+2;this.keys.set(key,r);return r}
}
const FACES={r:[1,0,0],l:[-1,0,0],t:[0,1,0],b:[0,-1,0],f:[0,0,1],k:[0,0,-1]};
const propCache=new Map();
const PROPYAW={bookcase:-PI/2,closet:-PI/2};
function propSrc(G,name){let s=propCache.get(name);if(s!==undefined)return s;s=null;
  for(const pk of ['furniture','street','guns',...Object.keys(G.assets.packs)]){if(pk==='cars'||pk==='chars')continue;const g=G.assets.packs[pk]&&G.assets.packs[pk][name];if(!g)continue;
    const P=g.attributes.position,N=g.attributes.normal,C=g.attributes.color,n=P.count;s={n,p:new Float32Array(n*3),nr:new Float32Array(n*3),c:new Float32Array(n*3),i:g.index?g.index.array:null,dom:null,size:[1,1,1]};
    const fy=PROPYAW[name]||0,cs=Math.cos(fy),sn=Math.sin(fy),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],H=new Map();
    for(let i=0;i<n;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=N?N.getX(i):0,b=N?N.getY(i):1,c=N?N.getZ(i):0,q=[x*cs+z*sn,y,-x*sn+z*cs];s.p.set(q,i*3);s.nr.set([a*cs+c*sn,b,-a*sn+c*cs],i*3);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k])}
      const col=C?[C.getX(i),C.getY(i),C.getZ(i)]:[.7,.7,.7];s.c.set(col,i*3);const key=col.map(v=>Math.round(Math.sqrt(v)*10)).join();const e=H.get(key)||[0,col];e[0]++;H.set(key,e)}
    let m=0;for(const e of H.values())if(e[0]>m){m=e[0];s.dom=e[1]}s.lo=lo;s.hi=hi;s.size=[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]];break}
  if(!s)console.warn('[kit] unknown prop',name);propCache.set(name,s);return s}

export class Ctx{
  constructor(G,b,floor=0){this.G=G;this.b=b;this.floor=floor;this.rng=makeRng((b.seed^(floor*7919))>>>0);this.W=clamp(b.w-1,8,30);this.D=clamp(b.d-1,8,30);
    this.M=new Mesher();this.glassM=new Mesher();this.txt=new Texter();this.rooms=[];this.openings=[];this.holes=[];this.lights=[];this.shadows=[];this.colliders=[];this.interacts=[];this.npcs=[];this.pts={};this.parts=[];this.objects=[];this.updates=[];this.enters=[];this.exits=[];this.sounds=[];this.floorList=null;this.ent=null;
    this.T={x:0,y:0,z:0,yaw:0,c:1,s:0}}
  /* ---- transform ---- */
  at(x,z,yaw,fn,y=0){const o=this.T,[X,Z]=this.w(x,z),a=o.yaw+yaw;this.T={x:X,y:o.y+y,z:Z,yaw:a,c:Math.cos(a),s:Math.sin(a)};try{fn(this)}finally{this.T=o}return this}
  w(x,z){const T=this.T;return[T.x+x*T.c+z*T.s,T.z-x*T.s+z*T.c]}
  /* ---- shell records ---- */
  room(o){const r={y:0,h:3,floor:'planks',wall:'plaster',ceil:'plain',...o,i:this.rooms.length};this.rooms.push(r);return r}
  door(x,z,o={}){const [X,Z]=this.w(x,z);const q={t:'door',x:X,z:Z,w:1,h:2.1,y:0,style:'swing',color:'#6b4a30',...o};if(o.style==='vault'){q.w=o.w||2.5;q.h=o.h||2.5;q.locked=o.locked??true}this.openings.push(q);return q}
  entrance(x,z,o={}){const [X,Z]=this.w(x,z);this.ent={t:'door',ent:true,x:X,z:Z,y:0,w:1.1,h:2.2,style:'entrance',color:'#3a2c22',...o};this.openings.push(this.ent);return this.ent}
  window(x,z,o={}){const [X,Z]=this.w(x,z);const q={t:'win',x:X,z:Z,w:1.6,h:1.4,y:.9,view:'street',level:(o.level??this.floor*3.4),frame:'#e8e4da',...o};this.openings.push(q);return q}
  hole(x,z,w,d,y=0){this.holes.push({x,z,w,d,y})}
  floors(l){this.floorList=l}
  /* ---- primitives ---- */
  _q(M,a,b,c,d,n,col,uv,L,g,e,ao){const i=M.v(...a,...n,col,uv[0],uv[1],L,g,e,ao[0]);M.v(...b,...n,col,uv[2],uv[1],L,g,e,ao[1]);M.v(...c,...n,col,uv[2],uv[3],L,g,e,ao[2]);M.v(...d,...n,col,uv[0],uv[3],L,g,e,ao[3]);M.t(i,i+1,i+2);M.t(i,i+2,i+3)}
  box(x,y,z,w,h,d,color='#cccccc',o={}){return this._box(this.M,x,y,z,w,h,d,color,o)}
  _box(M,x,y,z,w,h,d,color,o){const T=this.T,ya=o.yaw||0,lc=Math.cos(ya),ls=Math.sin(ya),hw=w/2,hd=d/2,Y0=T.y+y,Y1=Y0+h,mat=o.mat||'plain',L=LAYER[mat]||0,ts=1/(TILE[L]||1),g=o.gloss??(GLOSS[mat]||0)*.6,e=o.emis||0,skip=o.skip||'';
    let col=color?rgb(color):rgb(TINT[mat]||'#cccccc');
    const P=(a,b)=>{const X=x+a*lc+b*ls,Z=z-a*ls+b*lc;return[T.x+X*T.c+Z*T.s,T.z-X*T.s+Z*T.c]};const yw=ya+T.yaw,c=Math.cos(yw),s=Math.sin(yw);
    const A=P(-hw,-hd),B=P(hw,-hd),C=P(hw,hd),D=P(-hw,hd);const low=Y0<.05,a0=low?.62:.86,ao=[a0,a0,1,1];
    const f=(k,p,q,n,len)=>{if(skip.includes(k))return;this._q(M,[p[0],Y0,p[1]],[q[0],Y0,q[1]],[q[0],Y1,q[1]],[p[0],Y1,p[1]],n,col,[0,Y0*ts,len*ts,Y1*ts],L,g,e,ao)};
    f('f',D,C,[s,0,c],w);f('k',B,A,[-s,0,-c],w);f('r',C,B,[c,0,-s],d);f('l',A,D,[-c,0,s],d);
    const uvt=[-hw*ts,-hd*ts,hw*ts,hd*ts];
    if(!skip.includes('t'))this._q(M,[D[0],Y1,D[1]],[C[0],Y1,C[1]],[B[0],Y1,B[1]],[A[0],Y1,A[1]],[0,1,0],col,uvt,L,g,e,[1,1,1,1]);
    if(!low&&!skip.includes('b'))this._q(M,[A[0],Y0,A[1]],[B[0],Y0,B[1]],[C[0],Y0,C[1]],[D[0],Y0,D[1]],[0,-1,0],col,uvt,L,g,e,[.6,.6,.6,.6]);
    if(o.collide)this.solid(x,z,w,d,y+h,ya,y);if(o.shadow??(low&&h>.12&&!e))this.shade(x,z,w,d,ya);return this}
  cyl(x,y,z,r,h,color='#cccccc',o={}){return this._cyl(this.M,x,y,z,r,h,color,o)}
  _cyl(M,x,y,z,r,h,color,o){const T=this.T,seg=o.seg||10,r2=o.r2??r,col=rgb(color),mat=o.mat||'plain',L=LAYER[mat]||0,ts=1/(TILE[L]||1),g=o.gloss??(GLOSS[mat]||0)*.6,e=o.emis||0,ax=o.axis||'y',ya=(o.yaw||0),lc=Math.cos(ya),ls=Math.sin(ya);
    // local frame: along = axis; y is the bottom for axis y, the CENTRE line for x/z (starting at x or z)
    const W=(a,t,b)=>{let X,Y,Z;if(ax==='y'){X=a;Y=t;Z=b}else if(ax==='x'){X=t;Y=a;Z=b}else{X=a;Y=b;Z=t}const X2=x+X*lc+Z*ls,Z2=z-X*ls+Z*lc;return[T.x+X2*T.c+Z2*T.s,T.y+y+Y,T.z-X2*T.s+Z2*T.c]};
    const D=(a,t,b)=>{let X,Y,Z;if(ax==='y'){X=a;Y=t;Z=b}else if(ax==='x'){X=t;Y=a;Z=b}else{X=a;Y=b;Z=t}const X2=X*lc+Z*ls,Z2=-X*ls+Z*lc;return[X2*T.c+Z2*T.s,Y,-X2*T.s+Z2*T.c]};
    const fl=ax!=='y',sl=(r-r2)/(h||1),low=ax==='y'&&T.y+y<.05,tri=(a,b,c)=>fl?M.t(a,c,b):M.t(a,b,c);const base=M.n;
    for(let i=0;i<=seg;i++){const a=i/seg*PI*2,sn=Math.sin(a),cs=Math.cos(a),n=D(sn,sl,cs),nl=Math.hypot(...n);M.v(...W(sn*r,0,cs*r),n[0]/nl,n[1]/nl,n[2]/nl,col,a*r*ts,0,L,g,e,low?.62:.9);M.v(...W(sn*r2,h,cs*r2),n[0]/nl,n[1]/nl,n[2]/nl,col,a*r*ts,h*ts,L,g,e,1)}
    for(let i=0;i<seg;i++){const a=base+i*2;tri(a,a+2,a+3);tri(a,a+3,a+1)}
    const cap=(t,rr,sg)=>{if(rr<.002)return;const n=D(0,sg,0),c0=M.v(...W(0,t,0),...n,col,0,0,L,g,e,1);for(let i=0;i<=seg;i++){const a=i/seg*PI*2;M.v(...W(Math.sin(a)*rr,t,Math.cos(a)*rr),...n,col,Math.sin(a)*rr*ts,Math.cos(a)*rr*ts,L,g,e,1)}for(let i=0;i<seg;i++)sg>0?tri(c0,c0+1+i,c0+2+i):tri(c0,c0+2+i,c0+1+i)};
    if(!o.open){cap(h,r2,1);if(!low)cap(0,r,-1)}
    if(o.collide)this.solid(x,z,r*1.8,r*1.8,y+h,0,y);if(o.shadow??(low&&h>.12&&!e))this.shade(x,z,r*2,r*2,0);return this}
  /** straight bar between two points (handrails, pipes, cables, sloped beams) */
  beam(x0,y0,z0,x1,y1,z1,t,color,o={}){const T=this.T,A=[T.x+x0*T.c+z0*T.s,T.y+y0,T.z-x0*T.s+z0*T.c],B=[T.x+x1*T.c+z1*T.s,T.y+y1,T.z-x1*T.s+z1*T.c],col=rgb(color),d=new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize(),up=Math.abs(d.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),s=new THREE.Vector3().crossVectors(up,d).normalize(),u=new THREE.Vector3().crossVectors(d,s),h=t/2,h2=(o.h||t)/2;
    const P=(p,a,b)=>[p[0]+s.x*a+u.x*b,p[1]+s.y*a+u.y*b,p[2]+s.z*a+u.z*b],Q=[[h,-h2],[h,h2],[-h,h2],[-h,-h2]],N=[s,u,s.clone().negate(),u.clone().negate()];for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],n=N[i];this._q(this.M,P(A,...b),P(A,...a),P(B,...a),P(B,...b),[n.x,n.y,n.z],col,[0,0,1,1],0,o.gloss??.2,o.emis||0,[1,1,1,1])}return this}
  ball(x,y,z,r,color='#cccccc',o={}){const M=this.M,T=this.T,col=rgb(color),A=o.seg||8,B=Math.max(4,A>>1),b0=M.n,[X,Z]=this.w(x,z),sy=o.sy||1;for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const p=j/B*PI,q=i/A*PI*2,n=[Math.sin(p)*Math.sin(q),Math.cos(p),Math.sin(p)*Math.cos(q)];M.v(X+n[0]*r,T.y+y+n[1]*r*sy,Z+n[2]*r,...n,col,0,0,0,o.gloss||0,o.emis||0,1)}
    for(let j=0;j<B;j++)for(let i=0;i<A;i++){const a=b0+j*(A+1)+i,c=a+A+1;if(j>0)M.t(a,c,a+1);if(j<B-1)M.t(a+1,c,c+1)}return this}
  glass(x,y,z,w,h,d,o={}){const c=rgb(o.color||'#bfe0e8');return this._box(this.glassM,x,y,z,w,h,d,c,{yaw:o.yaw,emis:o.alpha??.16,collide:o.collide,shadow:false,skip:o.skip})}
  shade(x,z,w,d,yaw=0,k=.6){const [X,Z]=this.w(x,z);this.shadows.push([X,this.T.y,Z,w,d,yaw+this.T.yaw,k])}
  solid(x,z,w,d,h=1,yaw=0,y=0){const [X,Z]=this.w(x,z);this.colliders.push({x:X,z:Z,hx:w/2,hz:d/2,y0:this.T.y+y,y1:this.T.y+h,yaw:yaw+this.T.yaw,tag:'interior'});return this}
  rug(x,z,w,d,color='#7a2a2a',o={}){const f=(ww,dd,c,y)=>this.box(x,y,z,ww,.006,dd,c,{yaw:o.yaw,mat:o.mat||'carpet',skip:'bflrk',shadow:false,gloss:0});if(o.border)f(w,d,o.border,.004);f(o.border?w-.3:w,o.border?d-.3:d,color,o.border?.009:.006);return this}
  size(name){const s=propSrc(this.G,name);return s?s.size:[1,1,1]}
  prop(name,x,z,yaw=0,o={}){const s=propSrc(this.G,name);if(!s)return this;const M=this.M,T=this.T,k=o.scale||1,a=yaw+T.yaw,c=Math.cos(a),sn=Math.sin(a),[X,Z]=this.w(x,z),y=T.y+(o.y||0),b0=M.n,ti=o.tint?rgb(o.tint):null,dm=s.dom,dl=Math.hypot(...dm)||1,low=y<.05;
    const pit=o.pitch||0,pc=Math.cos(pit),ps=Math.sin(pit);
    for(let i=0;i<s.n;i++){const j=i*3;let px=s.p[j]*k,py=s.p[j+1]*k,pz=s.p[j+2]*k,nx=s.nr[j],ny=s.nr[j+1],nz=s.nr[j+2];if(pit){let t=py*pc-pz*ps;pz=py*ps+pz*pc;py=t;t=ny*pc-nz*ps;nz=ny*ps+nz*pc;ny=t}
      let col=[s.c[j],s.c[j+1],s.c[j+2]];if(ti){const l=Math.hypot(...col)||.001;if(Math.abs(col[0]/l-dm[0]/dl)+Math.abs(col[1]/l-dm[1]/dl)+Math.abs(col[2]/l-dm[2]/dl)<.3){const q=Math.min(1.6,l/dl);col=[ti[0]*q,ti[1]*q,ti[2]*q]}}
      M.v(X+px*c+pz*sn,y+py,Z-px*sn+pz*c,nx*c+nz*sn,ny,-nx*sn+nz*c,col,0,0,0,o.gloss||0,o.emis||0,low?.6+.4*Math.min(1,py/.4):1)}
    if(s.i)for(let i=0;i<s.i.length;i+=3)M.t(b0+s.i[i],b0+s.i[i+1],b0+s.i[i+2]);else for(let i=0;i<s.n;i+=3)M.t(b0+i,b0+i+1,b0+i+2);
    const w=s.size[0]*k,d=s.size[2]*k,h=s.size[1]*k,ox=(s.lo[0]+s.hi[0])/2*k,oz=(s.lo[2]+s.hi[2])/2*k,lx=x+ox*Math.cos(yaw)+oz*Math.sin(yaw),lz=z-ox*Math.sin(yaw)+oz*Math.cos(yaw);
    if((o.collide??((o.y||0)<1.5&&h>.3)))this.solid(lx,lz,w*.92,d*.92,(o.y||0)+h,yaw,o.y||0);if(o.shadow??low)this.shade(lx,lz,w,d,yaw,.55);return this}
  mesh(name,x,z,yaw,fn,o={}){const M0=this.M,T0=this.T,[X,Z]=this.w(x,z),m=new Mesher();this.M=m;this.T={x:0,y:0,z:0,yaw:0,c:1,s:0};const sh=this.shadows,co=this.colliders;this.shadows=[];this.colliders=[];try{fn(this)}finally{this.M=M0;this.T=T0;this.shadows=sh;this.colliders=co}
    const p={name,m,x:X,y:T0.y+(o.y||0),z:Z,yaw:yaw+T0.yaw,mesh:new THREE.Mesh()};p.mesh.name=name;this.parts.push(p);return p.mesh}
  /* ---- light ---- */
  light(x,y,z,color='#ffe6c0',range=6,o={}){const [X,Z]=this.w(x,z);this.lights.push({x:X,y:y==null?null:this.T.y+y,z:Z,ly:this.T.y,c:soft(rgb(color)),r:range,int:1,fixture:y==null?'panel':'none',yaw:this.T.yaw,...o});return this}
  neon(x,y,z,yaw,w,color='#ff3b8d',o={}){this.box(x,y,z,w,.05,.05,color,{yaw,emis:1,shadow:false});if(o.light!==false)this.light(x+Math.sin(yaw)*.4,y,z+Math.cos(yaw)*.4,color,o.range||3.5,{int:o.int||.8});return this}
  /* ---- text & pictures ---- */
  _tq(key,cw,ch,draw,x,y,z,yaw,w,h,e,o={}){const r=this.txt.rect(key,cw,ch,draw);if(!r)return this;const T=this.T,a=yaw+T.yaw,c=Math.cos(a),s=Math.sin(a),[X,Z]=this.w(x+Math.sin(yaw)*.012,z+Math.cos(yaw)*.012);this.txt.q.push({x:X,y:T.y+y,z:Z,c,s,w,h,r,e,flat:o.flat});return this}
  sign(text,x,y,z,yaw=0,o={}){const w=o.w||2,h=o.h||w*.2,k=Math.min(512/w,128/h);if(o.frame)this.box(x-Math.sin(yaw)*.03,y-h/2-.04,z-Math.cos(yaw)*.03,w+.08,h+.08,.05,o.frame,{yaw,shadow:false});
    return this._tq('s'+text+w+h+(o.color||'')+(o.bg||''),w*k,h*k,(g,W,H)=>{if(o.bg!=='none'){g.fillStyle=o.bg||'#14161c';g.fillRect(0,0,W,H)}g.fillStyle=o.color||'#ffffff';g.textAlign='center';g.textBaseline='middle';let fs=H*.72;const L=String(text).split('\n');fs/=L.length;const fn=f=>g.font=(o.font||'900')+' '+f+'px "Arial Narrow",Impact,system-ui,sans-serif';fn(fs);const mw=Math.max(...L.map(t=>g.measureText(t).width));if(mw>W*.92)fn(fs*W*.92/mw);L.forEach((t,i)=>g.fillText(t,W/2,H*(i+.54)/L.length))},x,y,z,yaw,w,h,o.emis??1,o)}
  poster(x,y,z,yaw=0,o={}){const w=o.w||.7,h=o.h||1,k=200/Math.max(w,h);if(o.frame!==false)this.box(x-Math.sin(yaw)*.012,y-h/2-.03,z-Math.cos(yaw)*.012,w+.06,h+.06,.02,o.frame||'#1a1a1c',{yaw,shadow:false});return this._tq('p'+JSON.stringify([o.title,o.sub,o.art,o.bg,o.seed]),w*k,h*k,(g,W,H)=>F.drawPoster(g,W,H,o),x,y,z,yaw,w,h,o.emis||0)}
  screen(x,y,z,yaw=0,o={}){const w=o.w||.5,h=o.h||w*.6,k=160/w;return this._tq('c'+(o.kind||'code')+(o.seed||''),160,h*k,(g,W,H)=>F.drawScreen(g,W,H,o.kind||'code',o.seed||1),x,y,z,yaw,w,h,1)}
  /* ---- life ---- */
  npc(role,x,z,yaw=0,o={}){if(typeof o==='string')o={anim:o};const [X,Z]=this.w(x,z);this.npcs.push({role,x:X,y:this.T.y+(o.y||0),z:Z,yaw:yaw+this.T.yaw,anim:'Idle',kind:'npc',...o,key:this.npcs.length});return this}
  clerk(x,z,yaw=PI,o={}){return this.npc(o.role||'clerk',x,z,yaw,{kind:'clerk',...o})}
  interact(label,x,z,fn,o={}){const [X,Z]=this.w(x,z);this.interacts.push({label,x:X,z:Z,y:this.T.y+(o.y||0),r:o.r||1.6,fn,when:o.when});return this}
  shop(kind,x,z,label){const n=this.b.name||'';return this.interact(label||('Einkaufen'+(n?' · '+n:'')),x,z,()=>this.G.shops?.open?.(kind,this.b),{r:1.9})}
  point(name,x,z,yaw=0,o={}){const [X,Z]=this.w(x,z),p={...o,x:X,y:this.T.y+(o.y||0),z:Z,yaw:yaw+this.T.yaw};if(name.endsWith('[]')){const n=name.slice(0,-2);(this.pts[n]=this.pts[n]||[]).push(p)}else this.pts[name]=p;return p}
  object(o,x,z,yaw=0,q={}){if(!o)return null;const [X,Z]=this.w(x,z);this.objects.push({o,x:X,y:this.T.y+(q.y||0),z:Z,yaw:yaw+this.T.yaw,dispose:q.dispose});return o}
  onUpdate(f){this.updates.push(f)}onEnter(f){this.enters.push(f)}onExit(f){this.exits.push(f)}
  ambience(name,vol=.4){this.sounds.push([name,vol])}music(name,vol=.5){this.sounds.push([name,vol])}
  elevator(x,z,yaw=0){return this.at(x,z,yaw,c=>{c.box(0,0,-.12,1.9,2.5,.2,'#3b3e44',{mat:'metal',shadow:false});c.box(-.42,.02,0,.8,2.15,.05,'#b9bec6',{mat:'metal',gloss:.5,shadow:false});c.box(.42,.02,0,.8,2.15,.05,'#b9bec6',{mat:'metal',gloss:.5,shadow:false});c.box(1.05,1.05,0,.14,.26,.04,'#22252b',{shadow:false});c.box(1.05,1.17,.025,.05,.05,.02,'#ffb21a',{emis:1,shadow:false});c.sign(String(this.floor===0?'EG':this.floor),0,2.32,0,0,{w:.5,h:.2,color:'#ffb21a',bg:'#101114'});
      c.solid(0,-.1,1.9,.3,2.5);c.point('elevator',0,1,0);c.interact('Aufzug',0,.9,()=>this.G.interiors.chooseFloor(),{r:1.5})})}
  stairs(x,z,yaw=0,o={}){const w=o.w||1.2,rise=o.rise||3,run=o.run||4,n=Math.round(rise/.2),st=rise/n,tr=run/n;return this.at(x,z,yaw,c=>{for(let i=0;i<n;i++){c.box(0,i*st,(i+.5)*tr,w,st,tr+.02,o.color||'#8a6a48',{mat:o.mat||'planks',skip:i?'b':'',shadow:false});c.solid(0,(i+.5)*tr,w,tr,(i+1)*st);if(o.rail!==false&&i%3===0)for(const s of [-1,1])c.box(s*w/2,(i+1)*st,(i+.5)*tr,.03,.9,.03,o.railColor||'#22252b',{shadow:false})}
      if(o.rail!==false){for(const s of [-1,1])c.beam(s*w/2,.98,tr*.3,s*w/2,rise+.92,run,.06,o.railColor||'#3a2418',{gloss:.5})}c.shade(0,run/2,w+.3,run,0,.4)})}
}
for(const [k,f] of Object.entries(F.FURN))Ctx.prototype[k]=function(...a){f(this,...a);return this};
