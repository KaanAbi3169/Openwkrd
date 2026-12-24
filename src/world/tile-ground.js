// Ground, roads, junctions, paved areas and water of one streamed tile, written straight into typed arrays by a generator that can stop anywhere.
// Same vertex layout and material as the old city's ground (terrain-geo.js). The surface is exactly the lattice of ground.js, so wheels and picture agree.
import * as THREE from 'three';
import {L,K} from './terrain-geo.js';
import {TX,TZ,OX,OZ,TI0,TI1,TJ0,TJ1,SEA,LAKE,waterLevel} from './land.js';
import {N,SX,SZ,lattice,lat,along,state,SHOULDER,FALL,VERGE,VFALL,latticeHeight,groundHeight,patchGrid} from './ground.js';
import {cover} from './cover.js';
import {CURB} from './city.js';
import {clamp,hash} from '../core/util.js';
const N1=N+1,LAND=12;
export const key=(i,j)=>(i+32)*64+j+32;
export const tileOf=(x,z)=>[Math.floor((x-OX)/TX),Math.floor((z-OZ)/TZ)];

/* ---- vertex writer ---- */
export class Buf{
  constructor(n=9000){this.size(n);this.v=0;this.ni=0;this.ix=new Uint32Array(n*3);this.nx=0;this.ny=127;this.nz=0;this.st(PLAIN)}
  size(n){const o=this.p&&{p:this.p,n:this.n,t:this.t,m:this.m,a:this.a};this.cap=n;this.p=new Float32Array(n*3);this.n=new Int8Array(n*4);this.t=new Uint8Array(n*4);this.m=new Uint8Array(n*4);this.a=new Float32Array(n*4);if(o)for(const k in o)this[k].set(o[k])}
  reset(){this.v=this.ni=0}
  /** style {A,B,kind,tint,wear}; tint 0..1.27 */
  st(s,k=1){this.A=s.A;this.B=s.B??s.A;this.kind=s.kind||0;const t=s.tint||[1,1,1];this.r=Math.min(255,t[0]*200*k);this.g=Math.min(255,t[1]*200*k);this.b=Math.min(255,t[2]*200*k);this.w=(s.wear||0)*255;this.mx=(s.mix||0)*255;return this}
  nor(x,y,z){this.nx=x*127;this.ny=y*127;this.nz=z*127;return this}
  put(x,y,z,p0=0,p1=0,p2=0,p3=0,mix=-1){if(this.v>=this.cap)this.size(this.cap*2);const v=this.v++,i=v*4,j=v*3;this.p[j]=x;this.p[j+1]=y;this.p[j+2]=z;this.n[i]=this.nx;this.n[i+1]=this.ny;this.n[i+2]=this.nz;this.t[i]=this.r;this.t[i+1]=this.g;this.t[i+2]=this.b;this.t[i+3]=this.w;
    this.m[i]=this.A;this.m[i+1]=this.B;this.m[i+2]=mix<0?this.mx:mix*255;this.m[i+3]=this.kind;this.a[i]=p0;this.a[i+1]=p1;this.a[i+2]=p2;this.a[i+3]=p3;return v}
  tri(a,b,c){if(this.ni+3>this.ix.length){const o=this.ix;this.ix=new Uint32Array(o.length*2);this.ix.set(o)}this.ix[this.ni++]=a;this.ix[this.ni++]=b;this.ix[this.ni++]=c}
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  /** oriented box: centre x,z, half sizes along its own axes, turned by (c,s) = cos/sin of the yaw; no bottom unless asked */
  box(x,z,hx,hz,y0,y1,c=1,s=0,bottom=false){const P=(u,v,y)=>this.put(x+u*c+v*s,y,z-u*s+v*c);
    for(const[a,b,n,m]of[[-hx,hx,0,1],[hx,-hx,0,-1]]){this.nor(m*s,0,m*c);const v=hz*m,q=P(a,v,y0);P(b,v,y0);P(b,v,y1);P(a,v,y1);this.quad(q,q+1,q+2,q+3)}
    for(const m of[1,-1]){this.nor(m*c,0,-m*s);const u=hx*m,q=P(u,hz*m,y0);P(u,-hz*m,y0);P(u,-hz*m,y1);P(u,hz*m,y1);this.quad(q,q+1,q+2,q+3)}
    this.nor(0,1,0);let q=P(-hx,hz,y1);P(hx,hz,y1);P(hx,-hz,y1);P(-hx,-hz,y1);this.quad(q,q+1,q+2,q+3);if(bottom){this.nor(0,-1,0);q=P(-hx,-hz,y0);P(hx,-hz,y0);P(hx,hz,y0);P(-hx,hz,y0);this.quad(q,q+1,q+2,q+3)}}
  /** beam between two points with a square section */
  beam(ax,ay,az,bx,by,bz,t){const dx=bx-ax,dy=by-ay,dz=bz-az,l=Math.hypot(dx,dy,dz)||1,h=Math.hypot(dx,dz);let sx=1,sz=0;if(h>1e-3){sx=-dz/h;sz=dx/h}const ux=-(dy*sz)/l,uy=(dz*sx-dx*sz)/l*-1,uz=(dy*sx)/l;   // side and up vectors
    const S=[[t,0],[0,t],[-t,0],[0,-t]];for(let i=0;i<4;i++){const[a0,b0]=S[i],[a1,b1]=S[(i+1)%4];this.nor((sx*(a0+a1)+ux*(b0+b1))/t*.7,uy*(b0+b1)/t*.7,(sz*(a0+a1)+uz*(b0+b1))/t*.7);const f=(x,y,z,a,b)=>this.put(x+sx*a+ux*b,y+uy*b,z+sz*a+uz*b);const q=f(ax,ay,az,a0,b0);f(bx,by,bz,a0,b0);f(bx,by,bz,a1,b1);f(ax,ay,az,a1,b1);this.quad(q,q+1,q+2,q+3);this.quad(q,q+3,q+2,q+1)}}
}

/* ---- styles ---- */
const PLAIN={A:L.concrete,kind:K.plain};
const S={road:{A:L.asphalt,kind:K.road,tint:[.86,.86,.88]},cross:{A:L.asphalt,kind:K.cross,tint:[.86,.86,.88]},gravel:{A:L.dirt,B:L.concrete,mix:.42,kind:K.plain,tint:[.86,.88,.88],wear:.2},track:{A:L.dirt,B:L.grass,kind:K.plain,tint:[.98,.96,.94]},
  walk:{A:L.slabs,B:L.concrete,mix:.25,kind:K.plain,tint:[.86,.88,1],wear:.3},kerb:{A:L.concrete,kind:K.kerb,tint:[1.1,1.08,1.04],wear:.1},wall:{A:L.concrete,kind:K.kerb,tint:[.8,.78,.75],wear:.1},beton:{A:L.concrete,kind:K.kerb,tint:[.9,.9,.88],wear:.2},under:{A:L.concrete,kind:K.kerb,tint:[.42,.43,.44]},
  rail:{A:L.concrete,kind:K.kerb,tint:[.95,.98,1.02]},post:{A:L.concrete,kind:K.kerb,tint:[1.27,1.27,1.24]},black:{A:L.concrete,kind:K.kerb,tint:[.1,.1,.1]},steel:{A:L.concrete,kind:K.kerb,tint:[.36,.5,.5]},wood:{A:L.wood,kind:K.plain,tint:[.84,.86,.88]},pile:{A:L.wood,kind:K.kerb,tint:[.5,.46,.42]},quay:{A:L.slabs,B:L.rock,mix:.15,kind:K.kerb,tint:[.86,.8,.7]},foot:{A:L.slabs,B:L.rock,mix:.95,kind:K.kerb,tint:[.36,.42,.34]}};
export const STYLE=S;
const PAD={gravel:{A:L.dirt,B:L.concrete,mix:.4,kind:K.yard,tint:[.84,.85,.86],wear:.5},yard:{A:L.concrete,B:L.cracked,mix:.35,kind:K.yard,tint:[.9,.9,.88],wear:.4},plaza:{A:L.slabs,B:L.concrete,mix:.15,kind:K.plain,tint:[.96,.97,1.04],wear:.15},quay:{A:L.concrete,B:L.cracked,mix:.4,kind:K.plain,tint:[.84,.83,.8],wear:.5},apron:{A:L.concrete,B:L.cracked,mix:.22,kind:K.plain,tint:[.8,.81,.82],wear:.45},works:{A:L.concrete,B:L.dirt,mix:.34,kind:K.yard,tint:[.8,.79,.76],wear:.6},
  runway:{A:L.asphalt,kind:K.cross,tint:[.74,.74,.77],wear:.25},taxi:{A:L.asphalt,kind:K.cross,tint:[.88,.88,.9],wear:.3},lot:{A:L.asphalt,B:L.cracked,mix:.2,kind:K.lot,tint:[.92,.91,.9],wear:.35},pier:S.wood};
const LINE={A:L.concrete,kind:K.kerb,tint:[1.02,.74,.22]};
const PAINT={A:L.concrete,kind:K.kerb,tint:[1.27,1.27,1.27]},YELLOW={A:L.concrete,kind:K.kerb,tint:[1.27,.86,.12]},JOINT={A:L.asphalt,kind:K.plain,tint:[.7,.7,.7]};

/* ---- which piece of the road graph lies in which tile ---- */
export function indexTiles(city){const T=new Map(),at=(x,z)=>{const[i,j]=tileOf(x,z),k=key(i,j);let t=T.get(k);if(!t)T.set(k,t={i,j,edges:[],nodes:[],pads:[],houses:[],patches:[]});return t};
  for(const e of city.edges)if(e.pts){const n=e.cum.length-1,p=e.pts;for(let k=0;k<n;k++){const t=at((p[k*3]+p[k*3+3])/2,(p[k*3+2]+p[k*3+5])/2),l=t.edges[t.edges.length-1];if(l&&l.e===e&&l.k1===k)l.k1=k+1;else t.edges.push({e,k0:k,k1:k+1})}}
  for(const n of city.nodes)if(n.arms)at(n.x,n.z).nodes.push(n);
  for(const p of state().pads){if(p.yaw){at(p.x,p.z).pads.push(p);continue}const[a,b]=tileOf(p.x-p.hx,p.z-p.hz),[c,d]=tileOf(p.x+p.hx-.01,p.z+p.hz-.01);for(let i=a;i<=c;i++)for(let j=b;j<=d;j++)at(OX+(i+.5)*TX,OZ+(j+.5)*TZ).pads.push(p)}
  for(const b of city.buildings)if(b.outer)at(b.x,b.z).houses.push(b);for(const p of city.patches)at(p.x,p.z).patches.push(p);
  return T}

/* ---- lattice: one index set, [half resolution | roads … | full resolution] ---- */
const SK=N1*N1;   // first skirt vertex; the skirt repeats the border: top row, bottom row, left, right
function gridIndex(st){const o=[],id=(i,j)=>j*N1+i;for(let j=0;j<N;j+=st)for(let i=0;i<N;i+=st){const a=id(i,j),b=id(i+st,j),c=id(i+st,j+st),d=id(i,j+st);o.push(a,c,b,a,d,c)}
  for(let i=0;i<N;i+=st){let a=id(i,0),b=id(i+st,0),p=SK+i,q=SK+i+st;o.push(a,b,q,a,q,p);a=id(i,N);b=id(i+st,N);p=SK+N1+i;q=p+st;o.push(a,q,b,a,p,q);a=id(0,i);b=id(0,i+st);p=SK+2*N1+i;q=p+st;o.push(a,q,b,a,p,q);a=id(N,i);b=id(N,i+st);p=SK+3*N1+i;q=p+st;o.push(a,b,q,a,q,p)}
  return o}
const LOD1=new Uint16Array(gridIndex(2)),LOD0=new Uint16Array(gridIndex(1)),buf=new Buf(16000);
const Q=[{},{}],cov={t:[0,0,0]};

/** builds the ground mesh of tile (ti,tj); yields often. Returns {geo,near:[start,count],far:[start,count],cols,posts} */
export function*buildGround(tile,ti,tj){const B=buf;B.reset();const x0=OX+ti*TX,z0=OZ+tj*TZ,cols=[];if(!inGrid(ti,tj)){yield*roads(B,tile,x0,z0,cols);return yield*pack(B,cols,[],[],1e9)}   // old city: only the bridge heads
  const a=lattice(ti,tj);
  for(let j=0;j<=N;j++){for(let i=0;i<=N;i++)lat(a,ti,tj,i,j);yield}
  // rows and columns just outside, for the slopes at the border
  const W=lattice(ti-1,tj),E=lattice(ti+1,tj),U=lattice(ti,tj-1),D=lattice(ti,tj+1),h=(i,j)=>i<0?lat(W,ti-1,tj,N-1,j):i>N?lat(E,ti+1,tj,1,j):j<0?lat(U,ti,tj-1,i,N-1):j>N?lat(D,ti,tj+1,i,1):a[j*N1+i];
  let hmin=1e9;
  const point=(i,j,dy)=>{const y=h(i,j),gx=(h(i+1,j)-h(i-1,j))/(2*SX),gz=(h(i,j+1)-h(i,j-1))/(2*SZ),l=1/Math.sqrt(1+gx*gx+gz*gz),x=x0+i*SX,z=z0+j*SZ;cover(x,z,y,Math.hypot(gx,gz),cov);if(y<hmin)hmin=y;
    B.nx=-gx*l*127;B.ny=l*127;B.nz=-gz*l*127;const t=cov.t;B.r=Math.min(255,t[0]*200);B.g=Math.min(255,t[1]*200);B.b=Math.min(255,t[2]*200);B.w=Math.min(255,cov.f*255);B.put(x,y-dy,z,cov.r,cov.s,cov.d,cov.c)};
  B.A=B.B=L.grass;B.kind=LAND;B.mx=0;
  for(let j=0;j<=N;j++){for(let i=0;i<=N;i++)point(i,j,0);yield}
  const SKIRT=9;for(let i=0;i<=N;i++)point(i,0,SKIRT);for(let i=0;i<=N;i++)point(i,N,SKIRT);yield;for(let j=0;j<=N;j++)point(0,j,SKIRT);for(let j=0;j<=N;j++)point(N,j,SKIRT);yield;
  yield*roads(B,tile,x0,z0,cols);return yield*pack(B,cols,LOD1,LOD0,hmin)}
function*roads(B,tile,x0,z0,cols){for(const r of tile.edges)yield*road(B,r,cols);for(const n of tile.nodes){junction(B,n);yield}for(const p of tile.pads)yield*pad(B,p,x0,z0,cols);let n=0;for(const p of tile.patches){patch(B,p);if(++n%2===0)yield}}
function*pack(B,cols,L1,L0,hmin){const v=B.v,nr=B.ni,ix=new(v>65535?Uint32Array:Uint16Array)(L1.length+nr+L0.length);ix.set(L1);ix.set(B.ix.subarray(0,nr),L1.length);yield;ix.set(L0,L1.length+nr);yield;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(B.p.slice(0,v*3),3));g.setAttribute('normal',new THREE.BufferAttribute(B.n.slice(0,v*4),4,true));g.setAttribute('aT',new THREE.BufferAttribute(B.t.slice(0,v*4),4,true));g.setAttribute('aM',new THREE.BufferAttribute(B.m.slice(0,v*4),4));g.setAttribute('aP',new THREE.BufferAttribute(B.a.slice(0,v*4),4));g.setIndex(new THREE.BufferAttribute(ix,1));
  yield;g.computeBoundingSphere();return{geo:g,near:[L1.length,nr+L0.length],far:[0,L1.length+nr],cols,hmin}}

/* ---- roads ---- */
const crossing=(e,n)=>n.i>=0||n.arms&&n.arms.length>2&&(n.signal||e.sw>0)&&!e.dirt;
function*road(B,{e,k0,k1},cols){const nodes=G_NODES,hw=e.w/2,s0=e.cut[0],s1=e.len-e.cut[1],Lu=s1-s0,za=crossing(e,nodes[e.a]),zb=crossing(e,nodes[e.b]),bits=(za?1:0)+(zb?2:0),nb=e.rural?63:0,wear=clamp(.18+hash(e.id,5)*.3),long=Lu>1000,LB=long?Lu-18*Math.ceil((Lu-1000)/18):0;
  const tone=.84+hash(e.id,1)*.12,RS={...S.road,tint:[tone,tone,tone*1.02],wear},CR=K.road,mw=e.cls==='mw',rail=[false,false];
  for(let k=k0;k<k1;k++){const a=Math.max(e.cum[k],s0),b=Math.min(e.cum[k+1],s1);if(b-a<.05)continue;const A=along(e,a,Q[0]),C=along(e,b,Q[1]);A.s=a-s0;C.s=b-s0;const deck=e.deck[k],slope=(C.y-A.y)/(b-a);
    // position of a point: offset o to the right of the direction a->b, height dy
    const P=(q,o,dy,p0,p1,p2,p3,m)=>B.put(q.x-q.dz*o,q.y+dy,q.z+q.dx*o,p0,p1,p2,p3,m);
    // band of the cross-section from offset o0/h0 to o1/h1; the visible side is up or left
    const band=(o0,h0,o1,h1,st,m0=-1,m1=-1)=>{B.st(st);const l=Math.hypot(o1-o0,h1-h0)||1,u=(o1-o0)/l,w=(h1-h0)/l,rx=-(A.dz+C.dz)/2,rz=(A.dx+C.dx)/2;B.nor(-w*rx,u,-w*rz);const q=P(A,o0,h0,0,0,0,0,m0);P(A,o1,h1,0,0,0,0,m1);P(C,o1,h1,0,0,0,0,m1);P(C,o0,h0,0,0,0,0,m0);B.quad(q,q+1,q+2,q+3)};
    if(e.dirt){const e0=hw,T=S.track;band(-e0-SHOULDER,-.02-SHOULDER*FALL,-e0,0,T,1,.85);band(-e0,0,-1.45,0,T,.8,.05);band(-1.45,0,-.6,0,T,.05,.2);band(-.6,0,0,0,T,.2,.72);band(0,0,.6,0,T,.72,.2);band(.6,0,1.45,0,T,.2,.05);band(1.45,0,e0,0,T,.05,.8);band(e0,0,e0+SHOULDER,-.02-SHOULDER*FALL,T,.85,1)}
    else{ // carriageway: long roads restart the painted length in windows, so the shader's numbers stay small
      let v0=A.s,LN=Lu,bt=bits;if(long){if(A.s<500){LN=1000;bt=bits&1}else if(A.s>Lu-450){v0=A.s-(Lu-LB);LN=LB;bt=bits&2}else{v0=100+A.s%720;LN=1000;bt=0}}const v1=v0+C.s-A.s;
      B.st(RS);B.kind=CR+bt;const n=1/Math.sqrt(1+slope*slope);B.nor(-slope*n*A.dx,n,-slope*n*A.dz);const pw=e.w,pl=LN+nb*1024,q=P(A,-hw,0,-hw,v0,pw,pl);P(A,0,0,0,v0,pw,pl);P(A,hw,0,hw,v0,pw,pl);P(C,-hw,0,-hw,v1,pw,pl);P(C,0,0,0,v1,pw,pl);P(C,hw,0,hw,v1,pw,pl);B.quad(q,q+1,q+4,q+3);B.quad(q+1,q+2,q+5,q+4);
      if(e.sw){const w=e.sw,o=hw+w;for(const s of[-1,1]){const f=(o0,h0,o1,h1,st)=>s<0?band(-o1,h1,-o0,h0,st):band(o0,h0,o1,h1,st);
          if(s<0){band(-hw,CURB,-hw,0,S.wall)}else band(hw,0,hw,CURB,S.wall);f(hw,CURB,hw+.18,CURB,S.kerb);f(hw+.18,CURB,o,CURB,S.walk);if(!deck)f(o,VERGE,o+SHOULDER,VERGE-SHOULDER*VFALL,{A:L.grass,B:L.dirt,mix:.2,kind:K.coast,tint:[.92,.96,.86]})}}
      else if(!deck){band(-hw-SHOULDER,-.02-SHOULDER*FALL,-hw,-.02,S.gravel,.05,.5);band(hw,-.02,hw+SHOULDER,-.02-SHOULDER*FALL,S.gravel,.5,.05)}}
    const w=hw+e.sw,mx=(A.x+C.x)/2,mz=(A.z+C.z)/2,my=(A.y+C.y)/2,dx=(A.dx+C.dx)/2,dz=(A.dz+C.dz)/2,len=b-a,yaw=Math.atan2(dx,dz),cy=Math.cos(yaw),sy=Math.sin(yaw);
    const wall=(o,y0,y1,t,tag='rail')=>cols.push({x:mx-dz*o,z:mz+dx*o,hx:t,hz:len/2+.15,y0:Math.min(A.y,C.y)+y0,y1:Math.max(A.y,C.y)+y1,yaw,tag});
    if(deck){const top=e.sw?CURB:0;
      band(-w-.45,-1.35,-w-.45,top+.28,S.beton);band(-w-.45,top+.28,-w,top+.28,S.beton);band(-w,top+.28,-w,top,S.beton);band(w,top,w,top+.28,S.beton);band(w,top+.28,w+.45,top+.28,S.beton);band(w+.45,top+.28,w+.45,-1.35,S.beton);band(w+.45,-1.35,-w-.45,-1.35,S.under);
      for(const s of[-1,1]){const o=s*(w+.22);for(const y of[.72,1.12]){band(o-.05,top+y-.05,o-.05,top+y+.05,S.rail);band(o-.05,top+y+.05,o+.05,top+y+.05,S.rail);band(o+.05,top+y+.05,o+.05,top+y-.05,S.rail)}
        const n=Math.max(1,Math.round(len/3));B.st(S.rail);for(let i=0;i<n;i++){const t=(i+.5)/n,x=A.x+(C.x-A.x)*t-dz*o,z=A.z+(C.z-A.z)*t+dx*o,y=A.y+(C.y-A.y)*t+top;B.box(x,z,.05,.05,y+.28,y+1.12,cy,sy)}wall(o,-1.3,1.25,.2)}
      const at=Math.floor((A.s+14)/32)!==Math.floor((C.s+14)/32);if(at){const t=clamp((Math.ceil((A.s+14)/32)*32-14-A.s)/len),x=A.x+(C.x-A.x)*t,z=A.z+(C.z-A.z)*t,y=A.y+(C.y-A.y)*t-1.35,g=Math.max(-9,latticeHeight(x,z)-1.5);if(y-g>1.4){B.st(S.beton);B.box(x,z,w*.92,.9,y-1.3,y,cy,sy,true);if(w>7)for(const s of[-1,1]){B.box(x-dz*s*w*.55,z+dx*s*w*.55,1.1,.8,g,y-1.3,cy,sy);cols.push({x:x-dz*s*w*.55,z:z+dx*s*w*.55,hx:1.1,hz:.8,y0:g,y1:y,yaw,tag:'bridge'})}else{B.box(x,z,1.5,.8,g,y-1.3,cy,sy);cols.push({x,z,hx:1.5,hz:.8,y0:g,y1:y,yaw,tag:'bridge'})}}}
      for(const[q,kk,d]of[[A,k-1,1],[C,k+1,-1]])if(kk>=0&&kk<e.deck.length&&!e.deck[kk]){B.st(S.beton);B.box(q.x+q.dx*d*.4,q.z+q.dz*d*.4,w+.45,1.1,q.y-6,q.y-.05,cy,sy)}}   // abutment
    else if(!e.dirt){ // steel guard rail where the ground falls away, white posts elsewhere
      const inn=A.s>7&&C.s<Lu-7;for(const s of[-1,1]){const i=s<0?0:1,o=s*(w+10),drop=my-Math.min(latticeHeight(mx-dz*o,mz+dx*o),latticeHeight(mx-dz*s*(w+15),mz+dx*s*(w+15))),on=!e.sw&&inn&&drop>(rail[i]?2.2:3)||mw&&inn&&drop>1.1;rail[i]=on;
        if(on){const r=s*(w+.75);band(r-.03,.42,r-.03,.74,S.rail);band(r-.03,.74,r+.03,.74,S.rail);band(r+.03,.74,r+.03,.42,S.rail);const n=Math.max(1,Math.round(len/4));B.st(S.rail,.8);for(let j=0;j<n;j++){const t=(j+.5)/n,x=A.x+(C.x-A.x)*t-dz*(r+s*.08),z=A.z+(C.z-A.z)*t+dx*(r+s*.08),y=A.y+(C.y-A.y)*t;B.box(x,z,.05,.07,y-.6,y+.7,cy,sy)}wall(r,-.6,.8,.1)}
        else if(!e.sw&&Math.floor(A.s/48)!==Math.floor(C.s/48)&&inn){const t=clamp((Math.ceil(A.s/48)*48-A.s)/len),r=s*(w+.62),x=A.x+(C.x-A.x)*t-dz*r,z=A.z+(C.z-A.z)*t+dx*r,y=A.y+(C.y-A.y)*t;B.st(S.post);B.box(x,z,.06,.05,y-.4,y+.68,cy,sy);B.st(S.black);B.box(x,z,.063,.053,y+.68,y+.84,cy,sy);B.st(S.post);B.box(x,z,.06,.05,y+.84,y+.98,cy,sy)}}}
    if(mw&&A.s>34&&C.s<Lu-34&&(A.s+e.id*70)%420>22){ // concrete barrier between the directions, with gaps for the police … and everybody else
      band(-.32,0,-.13,.32,S.beton);band(-.13,.32,-.09,.84,S.beton);band(-.09,.84,.09,.84,S.beton);band(.09,.84,.13,.32,S.beton);band(.13,.32,.32,0,S.beton);wall(0,-.3,.86,.2,'barrier')}
    yield}
  // a road that ends in the open gets a round turning head
  for(const[n,s]of[[nodes[e.a],0],[nodes[e.b],e.len]])if(n.arms&&n.arms.length<2&&(s?k1===e.cum.length-1:k0===0)){const q=along(e,s,Q[0]),m=10,sg=s?1:-1;B.st(e.dirt?{...S.track,mix:.3}:S.cross).nor(0,1,0);const c=B.put(q.x,q.y,q.z,99,99);for(let i=0;i<=m;i++){const a=-Math.PI/2+Math.PI*i/m,f=Math.cos(a)*hw*sg,r=Math.sin(a)*hw*sg;B.put(q.x+q.dx*f-q.dz*r,q.y,q.z+q.dz*f+q.dx*r,99,99)}for(let i=1;i<=m;i++)B.tri(c,c+i,c+i+1)}}
let G_NODES=[];export const useNodes=n=>{G_NODES=n};

/* ---- junctions ---- */
/** sloping strip around a convex outline (points anticlockwise seen from above or not: the direction is found) */
function skirt(B,P,y,h0,h1,w,st){let ar=0;const n=P.length;for(let i=0,j=n-1;i<n;j=i++)ar+=P[j][0]*P[i][1]-P[i][0]*P[j][1];const f=ar>0?1:-1;B.st(st).nor(0,1,0);const R=[];for(let i=0;i<n;i++){const p=P[(i+n-1)%n],q=P[i],r=P[(i+1)%n],a=[q[1]-p[1],p[0]-q[0]],b=[r[1]-q[1],q[0]-r[0]],la=Math.hypot(...a)||1,lb=Math.hypot(...b)||1;let nx=a[0]/la+b[0]/lb,nz=a[1]/la+b[1]/lb;const l=Math.hypot(nx,nz)||1,m=w*f*Math.min(1.8,2/l)/l;R.push([q[0]+nx*m,q[1]+nz*m])}
  for(let i=0;i<n;i++){const j=(i+1)%n,q=B.put(P[i][0],y+h0,P[i][1]);B.put(P[j][0],y+h0,P[j][1]);B.put(R[j][0],y+h1,R[j][1]);B.put(R[i][0],y+h1,R[i][1]);if(f>0)B.quad(q,q+1,q+2,q+3);else B.quad(q,q+3,q+2,q+1)}}
function fan(B,P,y,par){let ar=0;const n=P.length,o=B.v;for(let i=0,j=n-1;i<n;j=i++)ar+=P[j][0]*P[i][1]-P[i][0]*P[j][1];for(const p of P)B.put(p[0],y,p[1],...(par?par(p):[]));for(let i=1;i<n-1;i++)if(ar>0)B.tri(o,o+i+1,o+i);else B.tri(o,o+i,o+i+1)}
function junction(B,n){if(!n.poly)return;const dirt=n.arms.every(a=>a.e.dirt),wet=n.arms.some(a=>a.e.deck[a.e.a===n.id?0:a.e.deck.length-1]);
  B.st(dirt?{...S.track,mix:.25}:{...S.cross,wear:.3}).nor(0,1,0);fan(B,n.poly,n.y,p=>[p[0]-n.x,p[1]-n.z]);
  skirt(B,n.poly,n.y,-.02,-.02-SHOULDER*FALL,SHOULDER,S.gravel);if(wet)skirt(B,n.poly,n.y,-.3,-3,.3,S.beton);
  if(n.line)for(const o of[-.15,.15]){B.st(LINE).nor(0,1,0);const P=n.line,R=P.map((q,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l,-(b[0]-a[0])/l]});for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],u=R[i],v=R[i+1],w=.06,ya=(a[2]??n.y)+.012,yb=(b[2]??n.y)+.012,q=B.put(a[0]+u[0]*(o-w),ya,a[1]+u[1]*(o-w));B.put(b[0]+v[0]*(o-w),yb,b[1]+v[1]*(o-w));B.put(b[0]+v[0]*(o+w),yb,b[1]+v[1]*(o+w));B.put(a[0]+u[0]*(o+w),ya,a[1]+u[1]*(o+w));B.quad(q,q+1,q+2,q+3);B.quad(q,q+3,q+2,q+1)}}
  const LAWN={A:L.grass,B:L.dirt,mix:.2,kind:K.coast,tint:[.92,.96,.86]},h=n.y+CURB;
  for(const c of n.corners||[]){let K2;
    if(c.band){const[I,O]=c.band;K2=I;B.st(S.walk).nor(0,1,0);for(let i=0;i+1<I.length;i++)fan(B,[I[i],O[i],O[i+1],I[i+1]],h);for(let i=0;i+1<O.length;i++)slope(B,O[i],O[i+1],n,n.y+VERGE,n.y+VERGE-SHOULDER*VFALL,LAWN)}   // pavement round the outside of a bend
    else{const p=c.p;K2=[p[3],...(c.arc||[]),p[0]];B.st(S.walk).nor(0,1,0);fan(B,p,h);slope(B,p[1],p[2],n,n.y+VERGE,n.y+VERGE-SHOULDER*VFALL,LAWN)}   // lawn only behind the pavement, never on the road side
    const N=K2.map((q,i)=>{const a=K2[Math.max(0,i-1)],b=K2[Math.min(K2.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let x=(b[1]-a[1])/l,z=-(b[0]-a[0])/l;if(x*(n.x-q[0])+z*(n.z-q[1])<0){x=-x;z=-z}return[x,z]});   // kerb: face to the road and top stone
    for(let i=0;i+1<K2.length;i++){const a=K2[i],b=K2[i+1],u=N[i],v=N[i+1];if(Math.hypot(b[0]-a[0],b[1]-a[1])<.03)continue;B.st(S.wall).nor((u[0]+v[0])/2,0,(u[1]+v[1])/2);const q=B.put(a[0],n.y-.02,a[1]);B.put(b[0],n.y-.02,b[1]);B.put(b[0],h,b[1]);B.put(a[0],h,a[1]);B.quad(q,q+1,q+2,q+3);B.quad(q,q+3,q+2,q+1);
      B.st(S.kerb).nor(0,1,0);const r=B.put(a[0],h+.003,a[1]);B.put(b[0],h+.003,b[1]);B.put(b[0]-v[0]*.18,h+.003,b[1]-v[1]*.18);B.put(a[0]-u[0]*.18,h+.003,a[1]-u[1]*.18);B.quad(r,r+1,r+2,r+3);B.quad(r,r+3,r+2,r+1)}}}
/** lawn falling away from the pavement edge a-b, on the side turned away from the junction */
function slope(B,a,b,n,y0,y1,st){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)return;let x=(b[1]-a[1])/l,z=-(b[0]-a[0])/l;if(x*(n.x-a[0])+z*(n.z-a[1])>0){x=-x;z=-z}x*=SHOULDER;z*=SHOULDER;B.st(st).nor(0,1,0);const q=B.put(a[0],y0,a[1]);B.put(b[0],y0,b[1]);B.put(b[0]+x,y1,b[1]+z);B.put(a[0]+x,y1,a[1]+z);const f=(b[0]-a[0])*z-(b[1]-a[1])*x<0;if(f)B.quad(q,q+1,q+2,q+3);else B.quad(q,q+3,q+2,q+1)}

/* ---- paved areas ---- */
const GLYPH={1:['010','110','010','010','111'],2:['111','001','111','100','111'],3:['111','001','111','001','111'],6:['111','100','111','101','111'],8:['111','101','111','101','111'],0:['111','101','101','101','111']};
/** painted runway: every cell of a coarse grid is either asphalt or paint, so nothing can flicker */
function runwayPaint(p){const w=p.hx,l=p.hz,X=new Set([-w,w,-w+1,-w+1.9,w-1,w-1.9,-.45,.45]);const bars=[];for(let i=0;i<5;i++)for(const s of[-1,1]){const a=s*(3+i*3.4),b=s*(4.9+i*3.4);X.add(a).add(b);bars.push([Math.min(a,b),Math.max(a,b)])}const num=(t,sg)=>{const o=[];[...t].forEach((c,k)=>GLYPH[c].forEach((r,j)=>[...r].forEach((q,i)=>{if(q==='1'){const a=(k*4.6-4.4+i*1.4)*sg,b=a+1.4*sg;o.push([Math.min(a,b),Math.max(a,b),j])}})));return o};const N0=num('36',1),N1_=num('18',-1);for(const o of[N0,N1_])for(const q of o){X.add(+q[0].toFixed(3));X.add(+q[1].toFixed(3))}
  const xs=[...X].sort((a,b)=>a-b),Z=new Set([-l,l,-l+4,-l+34,l-4,l-34]);for(let j=0;j<=5;j++){Z.add(l-46-j*2.6);Z.add(-l+46+j*2.6)}for(let z=-l+75;z<l-60;z+=50){Z.add(z);Z.add(Math.min(z+30,l-60))}const zs=[...Z].sort((a,b)=>a-b);
  const on=(x,z)=>{const q=Math.abs(z);if(q>l-4)return false;if(Math.abs(x)>w-1.9&&Math.abs(x)<w-1)return true;if(q>l-34)return bars.some(b=>x>b[0]&&x<b[1]);if(q>l-59.1&&q<l-46){const j=Math.floor((l-46-q)/2.6),o=z>0?N0:N1_;return o.some(b=>x>b[0]&&x<b[1]&&b[2]===4-j)}if(q<l-60&&Math.abs(x)<.45)return((z+l-75)%50+50)%50<30;return false};return{xs,zs,on}}
/** apron: slabs with dark joints, yellow lines to the stands (p.lines = z values, p.main = x of the long taxi line) */
function apronPaint(p){const X=new Set([-p.hx,p.hx]),Z=new Set([-p.hz,p.hz]),L=(p.lines||[]).map(z=>z-p.z),m=(p.main??p.x)-p.x,near=(v,l)=>l.some(q=>Math.abs(q-v)<.8);for(let x=-p.hx+13;x<p.hx-2;x+=13)if(Math.abs(x-m)>.8)X.add(x-.06).add(x+.06);for(let z=-p.hz+15;z<p.hz-2;z+=15)if(!near(z,L))Z.add(z-.06).add(z+.06);X.add(m-.16).add(m+.16);for(const z of L)Z.add(z-.16).add(z+.16);const xs=[...X].sort((a,b)=>a-b),zs=[...Z].sort((a,b)=>a-b),jx=v=>{for(let x=-p.hx+13;x<p.hx-2;x+=13)if(Math.abs(v-x)<.06)return true;return false},jz=v=>{for(let z=-p.hz+15;z<p.hz-2;z+=15)if(Math.abs(v-z)<.06)return true;return false};
  return{xs,zs,on:(x,z)=>Math.abs(x-m)<.16||x<m&&x>-p.hx+24&&L.some(q=>Math.abs(q-z)<.16)?1:jx(x)||jz(z)?2:0}}
/** landing stairs down into the water along one side of a quay or pier, one about every 80 m; returns where they start (metres along the side) */
function stairs(B,p,cols,a,d,tu,tv,nu,nv,len){const top=[],n=Math.ceil((p.y+2.7)/.2),L=n*.42;if(len<L+4)return top;const k=Math.max(1,Math.round(len/80)),W=(u,v)=>[p.x+u*p.c+v*p.s,p.z-u*p.s+v*p.c];
  for(let i=0;i<k;i++){const t0=Math.min(len-L-1,len*(i+.5)/k);let wet=true;for(const q of[0,.5,1]){const t=t0+L*q;for(const o of[.9,3]){const[x,z]=W(a+tu*t+nu*o,d+tv*t+nv*o);if(groundHeight(x,z)>SEA-.4)wet=false}}if(!wet)continue;top.push(t0);B.st(p.deck?S.pile:S.beton);
    for(let j=0;j<n;j++){const t=t0+(j+.5)*.42,y=p.y-.2*(j+1),[x,z]=W(a+tu*t+nu*.87,d+tv*t+nv*.87),hx=nu?.85:.21,hz=nu?.21:.85;B.box(x,z,hx,hz,p.deck?y-.22:-6,y,p.c,p.s);cols.push({x,z,hx,hz,y0:-8,y1:y,yaw:p.yaw,tag:'stairs'})}}
  return top}
function*pad(B,p,x0,z0,cols){const c=p.c,s=p.s,st=PAD[p.kind]||PAD.gravel,y=p.y;let u0=-p.hx,u1=p.hx,v0=-p.hz,v1=p.hz;if(!p.yaw){u0=Math.max(u0,x0-p.x);u1=Math.min(u1,x0+TX-p.x);v0=Math.max(v0,z0-p.z);v1=Math.min(v1,z0+TZ-p.z)}if(u1-u0<.01||v1-v0<.01)return;
  const P=(u,v,h,p0=0,p1=0,p2=0,p3=0)=>B.put(p.x+u*c+v*s,h,p.z-u*s+v*c,p0,p1,p2,p3);
  const rect=(a,b,d,e,h,par)=>{const f=par||(()=>[99,99,0,0]),q=P(a,e,h,...f(a,e));P(b,e,h,...f(b,e));P(b,d,h,...f(b,d));P(a,d,h,...f(a,d));B.quad(q,q+1,q+2,q+3)};
  if(p.kind==='runway'||p.kind==='taxi'||p.kind==='apron'){const R=p.kind==='runway'?runwayPaint(p):p.kind==='apron'?apronPaint(p):{xs:p.hx>p.hz?[-p.hx,p.hx]:[-p.hx,-.15,.15,p.hx],zs:p.hx>p.hz?[-p.hz,-.15,.15,p.hz]:[-p.hz,p.hz],on:(x,z)=>Math.abs(p.hx>p.hz?z:x)<.15},cut=(l,a,b)=>[a,...l.filter(v=>v>a+.001&&v<b-.001),b],xs=cut(R.xs,u0,u1),zs=cut(R.zs,v0,v1);
    for(let j=0;j<zs.length-1;j++){let i=0;while(i<xs.length-1){const o=R.on((xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2);let k=i+1;while(k<xs.length-1&&R.on((xs[k]+xs[k+1])/2,(zs[j]+zs[j+1])/2)===o)k++;B.st(o===2?JOINT:o?p.kind==='runway'?PAINT:YELLOW:st).nor(0,1,0);rect(xs[i],xs[k],zs[j],zs[j+1],y);i=k}if(j%6===5)yield}}
  else{B.st(st).nor(0,1,0);const n=Math.max(1,Math.ceil((u1-u0)/60)),m=Math.max(1,Math.ceil((v1-v0)/60)),par=p.kind==='lot'?(u,v)=>[u,v+p.hz-1.2,Math.max(0,Math.floor((p.hx)/2.7-.5)*2.7+1.45),0]:p.surf==='wood'?()=>[Math.abs(c)>.7?(p.hz>p.hx?0:1):0,0,0,0]:()=>[0,0,0,0];
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)rect(u0+(u1-u0)*i/n,u0+(u1-u0)*(i+1)/n,v0+(v1-v0)*j/m,v0+(v1-v0)*(j+1)/m,y,par)}
  yield;
  // edges: quay wall, deck with piles, or a gravel strip
  const side=[[u0,v0,u1,v0,0,-1,v0<=-p.hz+.01],[u1,v0,u1,v1,1,0,u1>=p.hx-.01],[u1,v1,u0,v1,0,1,v1>=p.hz-.01],[u0,v1,u0,v0,-1,0,u0<=-p.hx+.01]];
  for(const[a,d,b,e,nu,nv,own]of side){if(!own)continue;B.nor(nu*c+nv*s,0,-nu*s+nv*c);const face=(h0,h1,t)=>{B.st(t);B.nor(nu*c+nv*s,0,-nu*s+nv*c);const q=P(a,d,h0);P(b,e,h0);P(b,e,h1);P(a,d,h1);B.quad(q,q+3,q+2,q+1)};
    const len=Math.hypot(b-a,e-d),tops=p.wall||p.deck?stairs(B,p,cols,a,d,(b-a)/len,(e-d)/len,nu,nv,len):[];
    if(p.wall){face(-9,-.6,S.foot);face(-.6,y,S.quay);B.st(S.kerb).nor(0,1,0);const q=P(a,d,y+.16);P(b,e,y+.16);P(b-nu*.5+(nv?Math.sign(a-b)*0:0),e-nv*.5,y+.16);P(a-nu*.5,d-nv*.5,y+.16);B.quad(q,q+3,q+2,q+1);B.st(S.wall);B.nor(-(nu*c+nv*s),0,nu*s-nv*c);const r=P(a-nu*.5,d-nv*.5,y);P(b-nu*.5,e-nv*.5,y);P(b-nu*.5,e-nv*.5,y+.16);P(a-nu*.5,d-nv*.5,y+.16);B.quad(r,r+1,r+2,r+3);face(y,y+.16,S.kerb)}
    else if(p.deck){face(y-.5,y,S.pile);const n=Math.max(1,Math.ceil(len/6));for(let i=0;i<=n;i++){const u=a+(b-a)*i/n-nu*.3,v=d+(e-d)*i/n-nv*.3,X=p.x+u*c+v*s,Z=p.z-u*s+v*c,g=latticeHeight(X,Z);if(y-g>.6){B.st(S.pile);B.box(X,Z,.2,.2,Math.max(-9,g-.6),y+(p.hx>5?0:.5),c,s)}}
      if(p.hx>5){const m=Math.max(1,Math.round(len/3));for(let i=0;i<m;i++){const u=a+(b-a)*(i+.5)/m,v=d+(e-d)*(i+.5)/m,X=p.x+(u+nu*1.5)*c+(v+nv*1.5)*s,Z=p.z-(u+nu*1.5)*s+(v+nv*1.5)*c;if(groundHeight(X,Z)>y-.7||tops.some(t=>t>len*i/m-1.4&&t<len*(i+1)/m))continue;const x=p.x+(u-nu*.15)*c+(v-nv*.15)*s,z=p.z-(u-nu*.15)*s+(v-nv*.15)*c,lx=nv?len/m/2:.04,lz=nv?.04:len/m/2;B.st(S.pile,1.6);for(const h of[.55,1.08])B.box(x,z,lx,lz,y+h-.05,y+h+.05,c,s,true);const ex=(b-a)/m/2,ez=(e-d)/m/2;B.box(x+ex*c+ez*s,z-ex*s+ez*c,.07,.07,y,y+1.15,c,s);cols.push({x,z,hx:Math.max(.08,lx),hz:Math.max(.08,lz),y0:y-.5,y1:y+1.15,yaw:p.yaw,tag:'rail'})}}}
    else{B.st(S.gravel).nor(0,1,0);const w=SHOULDER,q=P(a,d,y-.02);P(b,e,y-.02);P(b+nu*w+(nv?Math.sign(b-a)*w:0),e+nv*w+(nu?Math.sign(e-d)*w:0),y-.02-w*FALL);P(a+nu*w-(nv?Math.sign(b-a)*w:0),d+nv*w-(nu?Math.sign(e-d)*w:0),y-.02-w*FALL);B.quad(q,q+3,q+2,q+1);B.quad(q,q+1,q+2,q+3)}}
  yield}

/* ---- paths, drives and forecourts of the houses ---- */
const PT={path:{A:L.slabs,B:L.concrete,mix:.1,kind:K.plain,tint:[.98,.97,.98],wear:.1},drive:{A:L.concrete,B:L.cracked,mix:.12,kind:K.plain,tint:[.96,.95,.93],wear:.3},fore:{A:L.slabs,B:L.concrete,mix:.3,kind:K.plain,tint:[.88,.89,.97],wear:.35},yard:{A:L.asphalt,B:L.cracked,mix:.35,kind:K.yard,tint:[.95,.94,.92],wear:.6},lot:{A:L.asphalt,B:L.cracked,mix:.2,kind:K.lot,tint:[.92,.91,.9],wear:.4}};
function patch(B,p){const g=patchGrid(p),W=p.nu+1,st=PT[p.style]||PT.path;B.st(st);const P=(i,j,dy)=>{const u=-p.hu+2*p.hu*i/p.nu,v=p.len*j/p.nv;return B.put(p.x+u*p.c+v*p.s,g[j*W+i]-dy,p.z-u*p.s+v*p.c,st.kind===K.lot?u:Math.abs(p.s)>.7?1:0,p.len-v,p.hu,0)};
  const o=B.v;for(let j=0;j<=p.nv;j++)for(let i=0;i<=p.nu;i++){const l=Math.max(0,i-1),r=Math.min(p.nu,i+1),d=Math.max(0,j-1),e=Math.min(p.nv,j+1),gu=(g[j*W+r]-g[j*W+l])/((r-l)*2*p.hu/p.nu),gv=(g[e*W+i]-g[d*W+i])/((e-d)*p.len/p.nv),n=1/Math.hypot(gu,1,gv);B.nor(-(gu*p.c+gv*p.s)*n,n,(gu*p.s-gv*p.c)*n);P(i,j,0)}
  for(let j=0;j<p.nv;j++)for(let i=0;i<p.nu;i++){const a=o+j*W+i;B.tri(a,a+W,a+W+1);B.tri(a,a+W+1,a+1)}
  B.st(S.wall);for(const[i,s]of[[0,-1],[p.nu,1]]){B.nor(s*p.c,0,-s*p.s);for(let j=0;j<p.nv;j++){const q=P(i,j,.45);P(i,j+1,.45);P(i,j+1,0);P(i,j,0);if(s<0)B.quad(q,q+1,q+2,q+3);else B.quad(q,q+3,q+2,q+1)}}}

/* ---- water ---- */
const WN=24,WS=N/WN;
/** sea and reservoir of one tile: only cells that touch water; aD = depth */
export function*buildWater(ti,tj){const a=lattice(ti,tj),p=[],d=[],ix=[],id=new Int32Array((WN+1)*(WN+1)).fill(-1),x0=OX+ti*TX,z0=OZ+tj*TZ;
  const vt=(i,j,lv)=>{const k=j*(WN+1)+i;if(id[k]>=0)return id[k];const h=lat(a,ti,tj,i*WS,j*WS);id[k]=d.length;p.push(x0+i*WS*SX,lv,z0+j*WS*SZ);d.push(lv>SEA?clamp((lv-h)*.35,-2,1.7):clamp(lv-h,-2,9));return id[k]};
  for(let j=0;j<WN;j++){for(let i=0;i<WN;i++){const lv=waterLevel(x0+(i+.5)*WS*SX,z0+(j+.5)*WS*SZ);let lo=1e9;for(let u=0;u<=WS;u++)for(let v=0;v<=WS;v++)lo=Math.min(lo,lat(a,ti,tj,i*WS+u,j*WS+v));if(lo>lv+.3)continue;const q=vt(i,j,lv),r=vt(i,j+1,lv),s=vt(i+1,j+1,lv),t=vt(i+1,j,lv);ix.push(q,r,s,q,s,t)}if(j%4===3)yield}
  if(!ix.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('aD',new THREE.BufferAttribute(new Float32Array(d),1));g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix),1));g.computeBoundingSphere();return g}
export const inGrid=(i,j)=>i>=TI0&&i<=TI1&&j>=TJ0&&j<=TJ1&&!(i>=0&&i<5&&j>=0&&j<6);
