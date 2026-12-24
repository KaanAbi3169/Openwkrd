// All ground of Port Varro (New York layout): avenues, cross streets, kerbs, yards, Volkspark, squares, quays, piers, bridges, beach, rocks, ocean.
// API: surface(x,z) · surfaceY(x,z) visual height incl. kerb · waterHeight(x,z,t?) · addLight(x,z,r,'#hex',strength) baked night light pool ·
//      park{lawnFree(x,z,pad),pathD,lakeE,plazaD,LAKE,PLAZA,FIELD} · manholes[{x,y,z}] · pier · piers · rocks · tris · group · water
import {FOG} from '../render/shading.js';
import * as THREE from 'three';
import {CURB,SIDEWALK,SEA,ISLAND,EAST,STATUE,CORE,inCore} from './city.js';
import {villaDrive} from './building-parts.js';import {waterLevel} from './land.js';import {surfaceAt} from './ground.js';
import {makeRng,smooth,clamp,hash} from '../core/util.js';
import {Builder,L,K,groundLod} from './terrain-geo.js';
import {groundMaterial,waterMaterial,layerArray,detailArray,noiseTex,WAVES,waveAmp} from './terrain-mat.js';
import * as PK from './terrain-park.js';
import {buildBridges} from './terrain-bridge.js';
const SW=SIDEWALK,POND_Y=PK.POND_Y,QO=3.2;            // QO: quay walls stand this far outside the land rectangle (= where the sea bed is under water everywhere)
const YARD={ // block interior: layers A,B, base mix, tint, wear, kind
  gosse:[L.dirt,L.concrete,.5,[.74,.76,.8],.86,K.yard],altstadt:[L.cobble,L.brick,.25,[.9,.86,.8],.4,K.plain],sonnenberg:[L.grass,L.grass,0,[.88,.84,.9],0,K.plain],gartenstadt:[L.grass,L.dirt,.2,[.86,.82,.88],.1,K.plain],
  hafen:[L.concrete,L.cracked,.42,[.82,.81,.78],.7,K.yard],downtown:[L.granite,L.concrete,.2,[.9,.9,.92],.3,K.plain],neon:[L.granite,L.cracked,.2,[.72,.7,.76],.5,K.plain],strand:[L.brick,L.sand,.2,[1.05,1,.92],.15,K.plain],suedpier:[L.concrete,L.dirt,.36,[.88,.85,.8],.65,K.yard]};
const COOL=t=>[t[0]*.89,t[1]*.95,t[2]*1.09];
const WALK={gosse:[L.slabs,L.concrete,.4,[.84,.81,.76],.76],altstadt:[L.slabs,L.concrete,.2,[.95,.91,.84],.4],sonnenberg:[L.slabs,L.slabs,0,[1.08,1.05,.98],0],gartenstadt:[L.slabs,L.concrete,.15,[.98,.95,.9],.2],hafen:[L.concrete,L.slabs,.45,[.86,.84,.8],.66],
  downtown:[L.slabs,L.concrete,.12,[1,1,1.02],.3],neon:[L.slabs,L.concrete,.25,[.84,.83,.88],.66],strand:[L.slabs,L.sand,.14,[1.1,1.06,.97],.1],suedpier:[L.concrete,L.slabs,.4,[.9,.87,.82],.6]};
const WEAR={gosse:.62,altstadt:.45,sonnenberg:.05,gartenstadt:.28,hafen:.6,downtown:.35,neon:.45,strand:.25,suedpier:.6};
const GLOW={club:['#ff2fa0',13,1],casino:['#ffb21a',15,1],casino_small:['#ffb21a',11,.9],bar:['#ff7a30',9,.75],restaurant:['#ffc070',9,.65],kiosk:['#d8ecff',9,.8],pawnshop:['#ffd23a',8,.7],burger:['#ff5038',11,.9],clothing:['#ffe2c0',8,.6],hotel:['#ffcf90',10,.6],bank:['#cfe2ff',9,.5],hospital:['#d8f0ff',11,.7],police:['#5c8cff',11,.75],garage:['#ffd9a0',10,.6],gunshop:['#ff6040',7,.55],jewelry:['#e8f0ff',8,.7],cardealer:['#ffffff',12,.7],barber:['#a8d8ff',7,.5],cafe:['#ffc880',7,.5],gym:['#7dffb0',8,.5]};

export default function create(G){
  // everything built here belongs to the old city; the regions around it come from stream.js
  const C=Object.assign(Object.create(G.city),{nodes:G.city.core.nodes,edges:G.city.core.edges,buildings:G.city.core.buildings}),{XS,ZS,WX,WZ}=C,H=C.baseHeight,BD=CORE,EXW=C.exits[0],EXN=C.exits[1],EXE=C.exits[2],EXS=C.exits[3];
  const pb=C.blocks.find(b=>b.open==='pier'),px=pb?(pb.x0+pb.x1)/2:640;
  /* ---- land frames: kerb rectangle of the outermost roads, derived from the graph ---- */
  const frame=f=>{const r={x0:1e9,x1:-1e9,z0:1e9,z1:-1e9};for(const n of C.nodes)if(f(n)){r.x0=Math.min(r.x0,n.x-n.hw);r.x1=Math.max(r.x1,n.x+n.hw);r.z0=Math.min(r.z0,n.z-n.hd);r.z1=Math.max(r.z1,n.z+n.hd)}return r};
  const midX=(C.bridges[0].x0+C.bridges[0].x1)/2,FI=frame(n=>n.x<midX),FE=frame(n=>n.x>midX);
  const QI={x0:ISLAND.x0-QO,x1:ISLAND.x1+QO,z0:ISLAND.z0-QO,z1:ISLAND.z1+QO},QX=EAST.x0-QO,JN=EAST.z0-16,JS=EAST.z1+56;     // island quay rectangle; east quay line with its two moles
  const eX0=FE.x0-SW,eX1=FE.x1+SW,eZ0=FE.z0-SW,eZ1=FE.z1+SW,BW=EAST.z1+6,CX1=eX1+72,CZ0=eZ0-72,CZ1=BW+134;                  // BW: seaward edge of the boardwalk
  const PIER={x0:px-5,x1:px+5,z0:BW,z1:BW+124,ex0:px-15,ex1:px+15,ez1:BW+146};
  /* ---- lattice shared by every surface ---- */
  const lattice=(A,W,extra,max)=>{const s=new Set(extra);A.forEach((v,i)=>{for(const o of [W[i]/2,W[i]/2+SW]){s.add(+(v-o).toFixed(4));s.add(+(v+o).toFixed(4))}});const b=[...s].sort((a,b)=>a-b),r=[b[0]];for(let i=1;i<b.length;i++){const d=b[i]-b[i-1],n=Math.ceil(d/max);for(let k=1;k<n;k++)r.push(b[i-1]+d*k/n);r.push(b[i])}return r};
  const LX=lattice(XS,WX,[BD.x0-60,eX0,eX1,CX1,BD.x1+60],8),LZ=lattice(ZS,WZ,[BD.z0-60,CZ0,eZ0,eZ1,BW,CZ1,BD.z1+60],8);
  const B=new Builder(H,LX,LZ),M=(x,z)=>B.M(x,z),col=o=>G.collision.add(o);
  const slab=(x0,x1,z0,z1,y1=CURB,y0=-.6,tag='sidewalk')=>x1>x0&&z1>z0&&col({x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y0,y1,tag});

  /* ---- roads ---- */
  const ramps=new Map(),addRamp=(axis,c,p,h=.85)=>{const k=axis+c.toFixed(1);let l=ramps.get(k);if(!l)ramps.set(k,l=[]);l.push([p,h])};
  const wearAt=(x,z)=>WEAR[C.districtAt(x,z)],manholes=[];
  for(const n of C.nodes){B.rect(n.x-n.hw,n.x+n.hw,n.z-n.hd,n.z+n.hd,{A:L.asphalt,kind:K.cross,tint:[.86,.86,.88],wear:wearAt(n.x,n.z-1),p:(x,z)=>[x-n.x,z-n.z,0,0]});manholes.push({x:n.x+1.3,z:n.z-.9,y:H(n.x,n.z)})}
  for(const e of C.edges){const a=C.nodes[e.a],b=C.nodes[e.b],ax=e.axis==='x',h0=ax?a.hw:a.hd,h1=ax?b.hw:b.hd,w=e.w/2,len=e.len-h0-h1,za=a.edges.length>=3,zb=b.edges.length>=3,nb=e.lanes===1?Math.max(0,Math.floor((e.len-32)/7.5)):0;
    for(const [on,v] of [[za,h0+2.2],[zb,e.len-h1-2.2]])if(on)for(const s of [-1,1])addRamp(e.axis,(ax?a.z:a.x)+s*w,(ax?a.x:a.z)+v);
    if(e.bridge)continue;
    const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,k=hash(e.id,1)*.12,o={A:L.asphalt,kind:K.road+(za?1:0)+(zb?2:0),tint:[.84+k,.84+k,.86+k*.9],wear:clamp(wearAt(mx-3,mz-3)*.5+wearAt(mx+3,mz+3)*.5+hash(e.id,5)*.14-.05,0,.62),
      p:ax?(x,z)=>[z-a.z,x-a.x-h0,e.w+h0*64,len+nb*1024]:(x,z)=>[-(x-a.x),z-a.z-h0,e.w+h0*64,len+nb*1024]};
    if(ax)B.rect(a.x+h0,b.x-h1,a.z-w,a.z+w,o);else B.rect(a.x-w,a.x+w,a.z+h0,b.z-h1,o);
    const u=w>7?-1.1:1.2,v=len*.42+h0;manholes.push(ax?{x:a.x+v,z:a.z+u,y:H(a.x+v,a.z+u)}:{x:a.x-u,z:a.z+v,y:H(a.x-u,a.z+v)})}

  /* ---- villa driveways and garden paths (raised slabs, dropped kerbs) ---- */
  const drive=(b,off,w,len,o,ramp)=>{const s=Math.round(Math.sin(b.yaw)),c=Math.round(Math.cos(b.yaw)),blk=C.blocks[b.block];
    const edge=s?(s>0?blk.x1-SW:blk.x0+SW):(c>0?blk.z1-SW:blk.z0+SW),p=(s?b.door.z:b.door.x)+off,fr=s?b.door.x:b.door.z,far=fr-(s||c)*len;
    const lo=Math.min(edge,far),hi=Math.max(edge,far),x0=s?lo:p-w/2,x1=s?hi:p+w/2,z0=s?p-w/2:lo,z1=s?p+w/2:hi;if(hi-lo<.5)return;
    const flat=blk.flat,dy=(flat?CURB:.02)+.045;B.rect(x0,x1,z0,z1,o,dy,flat?0:2.2);
    const n=Math.max(1,Math.round((hi-lo)/(flat?hi-lo:2)));for(let i=0;i<n;i++){const u=lo+(hi-lo)*i/n,v=lo+(hi-lo)*(i+1)/n;for(const q of [-1,1]){const k=p+q*w/2,P=s?[[u,k],[v,k]]:[[k,u],[k,v]],y0=M(...P[0]),y1=M(...P[1]);
      B.quad([P[0][0],y0+dy-.12,P[0][1]],[P[0][0],y0+dy,P[0][1]],[P[1][0],y1+dy,P[1][1]],[P[1][0],y1+dy-.12,P[1][1]],s?[0,0,q]:[q,0,0],o)}}
    if(ramp)addRamp(s?'z':'x',s?(s>0?blk.x1:blk.x0):(c>0?blk.z1:blk.z0),p,w/2)};
  for(const b of C.blocks)b.flat=B.flat(B.cuts(LX,b.x0,b.x1),B.cuts(LZ,b.z0,b.z1));
  for(const b of C.buildings){if(b.district!=='sonnenberg')continue;const r=hash(b.seed,3);drive(b,0,2.2,0,{A:L.granite,tint:[1.15,1.08,.98],wear:.05});drive(b,villaDrive(b).x*(Math.round(Math.cos(b.yaw))||-Math.round(Math.sin(b.yaw))),4,10,{A:r<.6?L.brick:L.cobble,tint:[.98,.94,.9],wear:.02},true)}

  /* ---- kerb + sidewalk strips ---- */
  // axis 'x'|'z' = direction of the kerb; c = kerb coordinate; s = side the sidewalk lies on; ends: 1 convex rounded corner, -1 outer (concave) corner, 0 straight joint
  const strip=(axis,c,s,a0,a1,ends,dis,back,opt)=>{const R=1,ax=axis==='x',lat=opt?opt.lat:ax?LX:LZ,MM=opt?opt.M:M,nr=opt?opt.nrm:(x,z)=>B.nrm(x,z),near=(ramps.get(axis+c.toFixed(1))||[]).filter(r=>r[0]>a0&&r[0]<a1),W=WALK[dis],[e0,e1]=ends;
    const drop=p=>{let d=0;for(const [q,h] of near)d=Math.max(d,1-clamp((Math.abs(p-q)-h)/.3));return d*(CURB-.02)};
    const at=(p,d)=>{let q=p,dd=d;const l=p-a0,r=a1-p;if(e0>0&&d<R&&l<R){const t=(1-l/R)*Math.PI/4;q=a0+R-(R-d)*Math.sin(t);dd=R-(R-d)*Math.cos(t)}else if(e1>0&&d<R&&r<R){const t=(1-r/R)*Math.PI/4;q=a1-R+(R-d)*Math.sin(t);dd=R-(R-d)*Math.cos(t)}else{if(e0>0)q=Math.max(q,a0+d);if(e1>0)q=Math.min(q,a1-d);if(e0<0&&p===a0)q=a0-d;if(e1<0&&p===a1)q=a1+d}return ax?[q,c+s*dd]:[c+s*dd,q]};
    const V=(p,d,k)=>{const [x,z]=at(p,d);return[x,MM(x,z)+CURB-drop(p)*k,z]};
    const flat=!opt&&(ax?B.flat(B.cuts(LX,a0,a1),[c,c+s*SW]):B.flat([c,c+s*SW],B.cuts(LZ,a0,a1)));
    const base=flat?[a0,a1]:B.cuts(lat,a0,a1),set=new Set(base);if(e0>0)[.33,.66,1].forEach(v=>set.add(a0+v));if(e1>0)[.33,.66,1].forEach(v=>set.add(a1-v));for(const [q,h] of near)for(const v of [-h-.3,-h,h,h+.3])if(q+v>a0&&q+v<a1)set.add(q+v);
    const pts=[...set].sort((a,b)=>a-b),o={A:W[0],B:W[1],mix:W[2],tint:COOL(W[3]),wear:W[4],kind:K.plain,p:()=>[ax?0:1,0]},kerb={A:L.concrete,kind:K.kerb,tint:[1.1,1.08,1.04],wear:.1},wall={...kerb,tint:[.8,.78,.75]},nW=ax?[0,0,-s]:[-s,0,0],N0=[0,1,0];
    B.lv=1;for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1],a=V(p,0,1),b=V(q,0,1),c1=V(q,.18,1),d=V(p,.18,1),N=flat?N0:nr((a[0]+b[0])/2,(a[2]+b[2])/2);
      const ex=b[0]-a[0],ez=b[2]-a[2],l=Math.hypot(ex,ez)||1;let nx=ez/l,nz=-ex/l;if(nx*nW[0]+nz*nW[2]<0){nx=-nx;nz=-nz}
      B.quad([a[0],MM(a[0],a[2])-.06,a[2]],a,b,[b[0],MM(b[0],b[2])-.06,b[2]],[nx,0,nz],wall);B.quad(a,b,c1,d,N,kerb);B.quad(d,c1,V(q,1.2,0),V(p,1.2,0),N,o)}
    for(let i=0;i<base.length-1;i++){const p=base[i],q=base[i+1],a=V(p,1.2,0),b=V(q,1.2,0),e=V(q,SW,0),d=V(p,SW,0);B.quad(a,b,e,d,flat?N0:nr((a[0]+e[0])/2,(a[2]+e[2])/2),o);
      if(back)B.quad([d[0],d[1]-CURB-.12,d[2]],d,e,[e[0],e[1]-CURB-.12,e[2]],[-nW[0],0,-nW[2]],wall)}
    for(const [on,cx,k] of [[e0,a0,1],[e1,a1,-1]])if(on>0){const P=p=>{const [x,z]=at(p,0);return[x,MM(x,z)-.004,z]},co=ax?[cx,MM(cx,c)-.004,c]:[c,MM(c,cx)-.004,cx];for(let i=0;i<3;i++)B.quad(co,P(cx+k*[0,.33,.66][i]),P(cx+k*[.33,.66,1][i]),null,N0,{A:L.asphalt,kind:K.plain,tint:[.7,.68,.64],wear:.2})}
    B.lv=2;{const E=(p,d,h)=>{let q=p;if(d){if(e0&&p===a0)q=e0>0?a0+d:a0-d;if(e1&&p===a1)q=e1>0?a1-d:a1+d}const [x,z]=ax?[q,c+s*d]:[c+s*d,q];return[x,MM(x,z)+h,z]};
      for(let i=0;i<base.length-1;i++){const p=base[i],q=base[i+1],a=E(p,0,-.01),b=E(q,0,-.01),e=E(q,SW,CURB),d=E(p,SW,CURB);B.quad(a,b,e,d,flat?N0:nr((a[0]+e[0])/2,(a[2]+e[2])/2),o)}}B.lv=0;   // from afar: one sloping strip from the road to the houses
    return flat};
  // walkable steps where the ground is not flat: tops stay within ~7 cm of the visual surface
  const steps=(axis,c,s,a0,a1,hf=H)=>{const ax=axis==='x',h=(p,d)=>ax?hf(p,c+s*d):hf(c+s*d,p);let p=a0;while(p<a1-.01){let n=12;for(;n>.9;n*=.75){const q=Math.min(a1,p+n);if(Math.abs(h(q,SW/2)-h(p,SW/2))<.15)break}let q=Math.min(a1,p+n);if(a1-q<.5)q=a1;const cr=Math.abs(h((p+q)/2,0)-h((p+q)/2,SW)),k=cr>.4?3:cr>.14?2:1;
      for(let i=0;i<k;i++){const d0=SW*i/k,d1=SW*(i+1)/k,y=h((p+q)/2,(d0+d1)/2)+CURB,u=c+s*d0,v=c+s*d1,lo=Math.min(u,v),hi=Math.max(u,v);ax?slab(p,q,lo,hi,y,y-.9):slab(lo,hi,p,q,y,y-.9)}p=q}};

  /* ---- blocks ---- */
  const rocks=[],boulder=(x,z,r,sink,tint,seed)=>{const y=H(x,z);B.boulder(x,y-r*sink,z,r,seed,{A:L.rock,kind:K.coast,tintf:tint});col({x,z,hx:r*.9,hz:r*.75,y0:y-2,y1:y+r*(.78-sink),tag:'rock'});rocks.push({x,z,r})};
  for(const b of C.blocks){const d=b.district,flat=b.flat;
    for(const [ax,c,s,a0,a1] of [['x',b.z0,1,b.x0,b.x1],['x',b.z1,-1,b.x0,b.x1],['z',b.x0,1,b.z0,b.z1],['z',b.x1,-1,b.z0,b.z1]]){strip(ax,c,s,a0,a1,[1,1],d,!flat);if(!flat)steps(ax,c,s,a0,a1)}
    const x0=b.x0+SW,x1=b.x1-SW,z0=b.z0+SW,z1=b.z1-SW,cx=(x0+x1)/2,cz=(z0+z1)/2;
    if(b.open==='park'){park(b,x0,x1,z0,z1);continue}
    if(flat)slab(b.x0,b.x1,b.z0,b.z1);
    if(b.open==='green')B.rect(x0,x1,z0,z1,{A:L.grass,B:L.dirt,mix:.1,kind:K.green,tint:[.9,.86,.9],p:(x,z)=>[x-cx,z-cz,0,0]},CURB);
    else if(b.open==='square')B.rect(x0,x1,z0,z1,{A:L.granite,B:L.brick,mix:.22,kind:K.plain,tint:[.92,.8,.82],wear:.66},CURB);
    else if(b.open==='lot')B.rect(x0,x1,z0,z1,{A:L.asphalt,B:L.cracked,mix:.2,kind:K.lot,tint:[.92,.91,.9],wear:.5,p:(x,z)=>[x-cx,z-z0-1.2,Math.floor((x1-x0)/2/2.7-.5)*2.7+1.45,0]},CURB);
    else if(b.open==='pier')B.rect(x0,x1,z0,z1,{A:L.wood,tint:[1.08,1.02,.96],wear:.1},CURB);
    else{const Y=YARD[d],o={A:Y[0],B:Y[1],mix:Y[2],tint:Y[3],wear:Y[4],kind:Y[5]},dy=flat?CURB:.02;
      if(d==='gartenstadt'){const f=3.5,a={A:L.slabs,B:L.brick,mix:.3,tint:[.9,.8,.72],wear:.12};B.rect(x0,x1,z0,z0+f,a,dy);B.rect(x0,x1,z1-f,z1,a,dy);B.rect(x0,x0+f,z0+f,z1-f,a,dy);B.rect(x1-f,x1,z0+f,z1-f,a,dy);B.rect(x0+f,x1-f,z0+f,z1-f,o,dy)}
      else B.rect(x0,x1,z0,z1,o,dy)}}

  function park(b,x0,x1,z0,z1){const P=PK.LAKE,N=56,ell=(k,y)=>Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2,r=PK.lakeR(a)*k;return[P.x+Math.cos(a)*P.a*r,y,P.z+Math.sin(a)*P.b*r]});
    const out=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>new THREE.Vector2(...p)),e0=ell(1,CURB),hole=e0.map(p=>new THREE.Vector2(p[0],p[2])),all=[...out,...hole],o={A:L.grass,B:L.dirt,mix:.1,kind:K.park,tint:[.9,.86,.9]};
    for(const f of THREE.ShapeUtils.triangulateShape(out,[hole])){const v=f.map(i=>[all[i].x,CURB,all[i].y]);B.quad(v[0],v[1],v[2],null,[0,1,0],o)}
    const st={A:L.rock,kind:K.kerb,tint:[1,.98,.9]},bed={A:L.dirt,kind:K.kerb,tint:[.4,.42,.32]},rI=ell(.975,CURB-.02),floor=[.94,.87,.8,.72].map(k=>ell(k).map(q=>(q[1]=PK.pondBed(q[0],q[2])-.03,q))),mid=[P.x,-2.63,P.z];
    for(let i=0;i<N;i++){const j=(i+1)%N,a=(i+.5)/N*Math.PI*2;B.quad(e0[i],e0[j],rI[j],rI[i],[0,1,0],st);const up=[-Math.cos(a)*.35,.93,-Math.sin(a)*.35];B.quad(rI[i],rI[j],floor[0][j],floor[0][i],up,st);for(let q=1;q<4;q++)B.quad(floor[q-1][i],floor[q-1][j],floor[q][j],floor[q][i],up,bed);B.quad(floor[3][i],floor[3][j],mid,null,[0,1,0],bed)}
    // solid lawn around the lake; its floor is pondBed (terrain-park.js), part of city.height
    const zz=e0.map(p=>p[2]),l0=Math.min(...zz),l1=Math.max(...zz),n=Math.ceil((l1-l0)/2);slab(b.x0,b.x1,b.z0,l0);slab(b.x0,b.x1,l1,b.z1);
    for(let k=0;k<n;k++){const z=l0+(l1-l0)*(k+.5)/n;let a=1e9,c=-1e9;for(let x=P.x-70;x<P.x+70;x+=.5)if(PK.lakeE(x,z)<0){a=Math.min(a,x);c=Math.max(c,x)}const q0=l0+(l1-l0)*k/n,q1=l0+(l1-l0)*(k+1)/n;if(a>c){slab(b.x0,b.x1,q0,q1);continue}slab(b.x0,a,q0,q1);slab(c,b.x1,q0,q1)}
    // schist outcrops on the meadows and a few stones on the shore
    const R=makeRng(404);let c=0;for(let k=0;k<400&&c<5;k++){const x=R.range(x0+16,x1-16),z=R.range(z0+14,z1-14);if(!PK.lawnFree(x,z,7)||rocks.some(r=>Math.hypot(r.x-x,r.z-z)<45))continue;c++;for(let i=0;i<5;i++){const a=R()*6.3,d=i?R.range(2,5):0;boulder(x+Math.sin(a)*d,z+Math.cos(a)*d,i?R.range(1,2.4):R.range(3,4.2),.34,null,k+i*.7+.1)}}
    for(let k=0;k<11;k++){const a=R()*6.3,r=PK.lakeR(a)*1.01;boulder(P.x+Math.cos(a)*P.a*r,P.z+Math.sin(a)*P.b*r,R.range(.5,1),.3,null,k+.3)}}

  /* ---- outer sidewalks ---- */
  const rowsAt=C.bridges.map(b=>[b.z-(b.w/2-SW),b.z+(b.w/2-SW)]);
  const ring=(axis,c,s,F,back,gaps)=>{const ax=axis==='x',lo=ax?F.x0:F.z0,hi=ax?F.x1:F.z1;const cut=[[lo,-1]];for(const g of gaps||[])cut.push([g[0],1],[g[1],1]);cut.push([hi,-1]);
    for(let i=0;i<cut.length;i+=2){const [a,ea]=cut[i],[b,eb]=cut[i+1],n=Math.ceil((b-a)/165);const lat=ax?LX:LZ,snap=v=>lat.reduce((p,q)=>Math.abs(q-v)<Math.abs(p-v)?q:p);let p=a;for(let k=1;k<=n;k++){const q=k===n?b:snap(a+(b-a)*k/n),m=(p+q)/2,dis=C.districtAt(ax?m:c-s*2,ax?c-s*2:m),e=[k===1?ea:0,k===n?eb:0];
        const f=strip(axis,c,s,p,q,e,dis,back);const u=e[0]<0?p-SW:p,v=e[1]<0?q+SW:q;if(!f)steps(axis,c,s,u,v);else{const w0=Math.min(c,c+s*SW),w1=Math.max(c,c+s*SW);ax?slab(u,v,w0,w1):slab(w0,w1,u,v)}p=q}}};
  ring('x',FI.z0,-1,FI,false,[[EXN.x0,EXN.x1]]);ring('x',FI.z1,1,FI,false,[[EXS.x0,EXS.x1]]);ring('z',FI.x0,-1,FI,false,[[EXW.z0,EXW.z1]]);ring('z',FI.x1,1,FI,false,rowsAt);
  ring('x',FE.z0,-1,FE,true);ring('x',FE.z1,1,FE,false);ring('z',FE.x1,1,FE,true,[[EXE.z0,EXE.z1]]);ring('z',FE.x0,-1,FE,false,rowsAt);

  /* ---- quays: stone walls, granite coping, bollards, landing stairs ---- */
  const conc={A:L.cobble,B:L.concrete,mix:.45,tint:[.86,.84,.8],wear:.5,kind:K.plain,level:true},cope={A:L.concrete,kind:K.kerb,tint:[1.12,1.08,1],level:true},iron={A:L.concrete,kind:K.kerb,tint:[.2,.2,.21]};
  const qw={A:L.slabs,B:L.rock,kind:K.kerb,mixf:(x,y)=>y<-1?.95:.12,tintf:(x,y)=>y<-.9?[.36,.42,.34]:[.86,.8,.7]};
  const inBridge=(z,p=.6)=>C.bridges.some(b=>Math.abs(z-b.z)<b.w/2+p);
  // wall face between two points, n = outward normal
  const wall=(x0,z0,x1,z1,n,yb=-8.3,yt=CURB)=>{const l=Math.hypot(x1-x0,z1-z0),k=Math.ceil(l/60);for(let i=0;i<k;i++){const a=[x0+(x1-x0)*i/k,z0+(z1-z0)*i/k],b=[x0+(x1-x0)*(i+1)/k,z0+(z1-z0)*(i+1)/k];for(const [u,v] of [[-1,yt],[yb,-1]])B.quad([a[0],u,a[1]],[a[0],v,a[1]],[b[0],v,b[1]],[b[0],u,b[1]],n,qw)}};
  const deckSplit=(x0,x1,z0,z1,o)=>{ // quay paving cut around the bridge approaches
    let p=z0;for(const b of [...C.bridges].sort((a,b)=>a.z-b.z)){const u=b.z-b.w/2,v=b.z+b.w/2;if(u<z0||v>z1)continue;B.rect(x0,x1,p,u,o,CURB);p=v}B.rect(x0,x1,p,z1,o,CURB)};
  const q=.5;{const o=QI,i={x0:FI.x0-SW,x1:FI.x1+SW,z0:FI.z0-SW,z1:FI.z1+SW};
    // openings for the roads to the regions: paving, coping and collision stop beside them, a kerb closes the cut
    const sx=(x0,x1,z0,z1,m,e)=>{B.rect(x0,e.x0,z0,z1,m,CURB);B.rect(e.x1,x1,z0,z1,m,CURB)},sz=(x0,x1,z0,z1,m,e)=>{B.rect(x0,x1,z0,e.z0,m,CURB);B.rect(x0,x1,e.z1,z1,m,CURB)},lip=(x0,z0,x1,z1,n)=>B.quad([x0,-.3,z0],[x0,CURB,z0],[x1,CURB,z1],[x1,-.3,z1],n,cope);
    sx(o.x0+q,o.x1-q,o.z0+q,i.z0,conc,EXN);sx(o.x0+q,o.x1-q,i.z1,o.z1-q,conc,EXS);sz(o.x0+q,i.x0,i.z0,i.z1,conc,EXW);
    lip(EXN.x0,o.z0,EXN.x0,i.z0,[1,0,0]);lip(EXN.x1,o.z0,EXN.x1,i.z0,[-1,0,0]);lip(EXS.x0,i.z1,EXS.x0,o.z1,[1,0,0]);lip(EXS.x1,i.z1,EXS.x1,o.z1,[-1,0,0]);lip(o.x0,EXW.z0,i.x0,EXW.z0,[0,0,1]);lip(o.x0,EXW.z1,i.x0,EXW.z1,[0,0,-1]);deckSplit(i.x1,o.x1-q,i.z0,i.z1,conc);
    sx(o.x0,o.x1,o.z0,o.z0+q,cope,EXN);sx(o.x0,o.x1,o.z1-q,o.z1,cope,EXS);sz(o.x0,o.x0+q,o.z0+q,o.z1-q,cope,EXW);deckSplit(o.x1-q,o.x1,o.z0+q,o.z1-q,cope);
    const wallx=(z,e,n)=>{wall(o.x0,z,e.x0,z,n);wall(e.x0,z,e.x1,z,n,-8.3,-.05);wall(e.x1,z,o.x1,z,n)};wallx(o.z0,EXN,[0,0,-1]);wallx(o.z1,EXS,[0,0,1]);wall(o.x0,o.z0,o.x0,EXW.z0,[-1,0,0]);wall(o.x0,EXW.z0,o.x0,EXW.z1,[-1,0,0],-8.3,-.05);wall(o.x0,EXW.z1,o.x0,o.z1,[-1,0,0]);wall(o.x1,o.z0,o.x1,o.z1,[1,0,0]);
    slab(o.x0,EXN.x0,o.z0,i.z0,CURB,-9);slab(EXN.x1,o.x1,o.z0,i.z0,CURB,-9);slab(o.x0,EXS.x0,i.z1,o.z1,CURB,-9);slab(EXS.x1,o.x1,i.z1,o.z1,CURB,-9);slab(o.x0,i.x0,i.z0,EXW.z0,CURB,-9);slab(o.x0,i.x0,EXW.z1,i.z1,CURB,-9);let p=i.z0;for(const b of C.bridges){slab(i.x1,o.x1,p,b.z-b.w/2,CURB,-9);p=b.z+b.w/2}slab(i.x1,o.x1,p,i.z1,CURB,-9)}
  {deckSplit(QX+q,eX0,JN+q,JS-q,conc);deckSplit(QX,QX+q,JN,JS,cope);B.rect(QX+q,eX0,JN,JN+q,cope,CURB);B.rect(QX+q,eX0,JS-q,JS,cope,CURB);wall(QX,JN,QX,JS,[-1,0,0]);wall(QX,JN,eX0,JN,[0,0,-1]);wall(QX,JS,eX0,JS,[0,0,1]);wall(eX0,JN,eX0,eZ0,[1,0,0]);wall(eX0,BW,eX0,JS,[1,0,0]);
    let p=JN;for(const b of C.bridges){slab(QX,eX0,p,b.z-b.w/2,CURB,-9);p=b.z+b.w/2}slab(QX,eX0,p,JS,CURB,-9)}
  /* finger piers (Hudson side and docks) */
  const wd={A:L.wood,kind:K.plain,tint:[.84,.86,.88],p:()=>[1,0]},dk={A:L.wood,kind:K.kerb,tint:[.5,.46,.42]},piers=[];
  const finger=(xa,xb,zc,hw)=>{const x0=Math.min(xa,xb),x1=Math.max(xa,xb),y=CURB,s=xb<xa?-1:1;B.quad([x0,y,zc-hw],[x0,y,zc+hw],[x1,y,zc+hw],[x1,y,zc-hw],[0,1,0],{...wd,p:()=>[0,0]});for(const k of [-1,1])B.quad([x0,y-.7,zc+k*hw],[x0,y,zc+k*hw],[x1,y,zc+k*hw],[x1,y-.7,zc+k*hw],[0,0,k],dk);B.quad([xb,y-.7,zc-hw],[xb,y,zc-hw],[xb,y,zc+hw],[xb,y-.7,zc+hw],[s,0,0],dk);
    for(let x=x0+3;x<x1;x+=8)for(const k of [-1,1]){B.box(x-.28,x+.28,-8.2,y+.75,zc+k*(hw+.2)-.28,zc+k*(hw+.2)+.28,dk);col({x,z:zc+k*(hw+.2),hx:.28,hz:.28,y0:-9,y1:.9,tag:'bollard'})}slab(x0,x1,zc-hw,zc+hw,CURB,-.6,'deck');piers.push({x0,x1,z0:zc-hw,z1:zc+hw})};
  const zMid=(i,j)=>{const b=C.blocks.find(b=>b.i===i&&b.j===j);return b?(b.z0+b.z1)/2:0};
  for(const j of [12,14,16])finger(QI.x0,QI.x0-48,zMid(0,j),8);for(const j of [11,13])finger(QX,QX-30,zMid(6,j),6);
  const atPier=(z,x)=>piers.some(p=>z>p.z0-3&&z<p.z1+3&&Math.abs((x<p.x0?p.x0:p.x1)-x)<4);
  for(const [x,s] of [[QI.x0,1],[QI.x1,-1],[QX,1]])for(let z=(x===QX?JN:QI.z0)+14;z<(x===QX?JS:QI.z1)-6;z+=31){if(inBridge(z,3)||atPier(z,x)||x===QI.x0&&z>EXW.z0-2&&z<EXW.z1+2)continue;B.box(x+s*.9-.2,x+s*.9+.2,CURB,.62,z-.2,z+.2,iron,false);B.box(x+s*.9-.32,x+s*.9+.32,.62,.8,z-.32,z+.32,iron);col({x:x+s*.9,z,hx:.25,hz:.25,y0:0,y1:.8,tag:'bollard'})}
  const stairs=(x,s,z)=>{for(let i=0;i<16;i++){const y=CURB-.2*(i+1),a=Math.min(x,x+s*1.7),b=Math.max(x,x+s*1.7);B.box(a,b,-6,y,z+i*.42,z+(i+1)*.42,{...cope,tint:y<-.8?[.45,.5,.42]:[.95,.9,.82]});slab(a,b,z+i*.42,z+(i+1)*.42,y,-8)}};
  for(const j of [1,5,9,13,17]){stairs(QI.x0,-1,ZS[j]+(j===9?24:-14));stairs(QI.x1,1,ZS[j]+(j===9||j===15?24:-14))}for(const j of [4,8,12])stairs(QX,-1,ZS[j]+4);

  /* ---- boardwalk, beach, rocky shore, statue islet ---- */
  B.rect(eX0,eX1,eZ1,BW-.4,{A:L.wood,kind:K.plain,tint:[.92,.93,.95],wear:.05,level:true},CURB);B.rect(eX0,eX1,BW-.4,BW,{...dk,tint:[.9,.84,.76],level:true},CURB);
  B.quad([eX0,-1,BW],[eX0,CURB,BW],[eX1,CURB,BW],[eX1,-1,BW],[0,0,1],dk);B.quad([eX1,-1,eZ1],[eX1,CURB,eZ1],[eX1,CURB,BW],[eX1,-1,BW],[1,0,0],dk);slab(eX0,eX1,eZ1,BW,CURB,-1);
  const grad=(x,z)=>Math.hypot(H(x+2,z)-H(x-2,z),H(x,z+2)-H(x,z-2))/4,skip=(a,b,c,d)=>Math.max(H(a,c),H(b,c),H(a,d),H(b,d))<-6.6;
  const rk=(x,y,z)=>Math.max(smooth(.2,.5,grad(x,z)),smooth(1,-.2,y),smooth(400,436,z)),wetT=(x,y,z)=>{const k=smooth(-.75,-1.25,y),n=.93+.14*hash(x|0,z|0,4);return[(1-.45*k)*n,(1-.42*k)*n,(1-.38*k)*n*.97]};
  const NE={A:L.grass,B:L.rock,kind:K.coast,skip,mixf:rk,tintf:wetT},SA={A:L.sand,B:L.dirt,kind:K.coast,skip,mixf:(x,y)=>smooth(-3,-6,y)*.4,tintf:(x,y,z)=>{const k=smooth(-.55,-1.1,y),n=1+.05*Math.sin(x*.05+z*.11);return[(1.04-.36*k)*n,(1.02-.36*k)*n,(1-.32*k)*n]}};
  B.rect(eX0,CX1,CZ0,eZ0,NE);B.rect(eX1,CX1,eZ0,eZ1,NE);B.rect(eX1,CX1,eZ1,BW,{...NE,A:L.rock,B:L.sand,mixf:(x,y,z)=>smooth(eZ1,BW,z)});B.rect(eX0,CX1,BW,CZ1,SA);
  {const R=makeRng(77),t=(a,b)=>b<-.9?[.5,.52,.5]:[.98,.96,.92];let n=0;for(let k=0;k<1500&&n<95;k++){const no=R.chance(.5),x=no?R.range(eX0+6,CX1):R.range(eX1+4,CX1),z=no?R.range(CZ0,eZ0-4):R.range(eZ0,430),y=H(x,z);if(y<-2.4||y>2.2||grad(x,z)<.05)continue;n++;boulder(x,z,R.range(.6,1)*(R.chance(.25)?2.6:1.3),.12,t,k+.5)}
    const S=STATUE,rr=[0,7,12.5,18,23,25,27,29,31,33.5],N=32,P=(r,i)=>{const a=i/N*Math.PI*2,x=S.x+Math.cos(a)*r,z=S.z+Math.sin(a)*r;return[x,H(x,z),z]};
    for(let j=0;j<rr.length-1;j++){const o=j<2?{A:L.granite,kind:K.plain,tint:[1.2,1.12,1],wear:.05}:j<4?{A:L.grass,kind:K.plain,tint:[.88,.84,.88]}:{A:L.slabs,B:L.rock,kind:K.coast,mix:.6,tintf:wetT};for(let i=0;i<N;i++){const a=P(rr[j],i),b=P(rr[j],i+1),c=P(rr[j+1],i+1),d=P(rr[j+1],i),nn=B.nrm((a[0]+c[0])/2,(a[2]+c[2])/2);if(j===0)B.quad(a,c,d,null,nn,o);else B.quad(a,b,c,d,nn,o)}}
    for(let i=0;i<22;i++){const a=R()*6.3;boulder(S.x+Math.cos(a)*27.6,S.z+Math.sin(a)*27.6,R.range(.7,1.6),.2,t,i+.2)}}
  // amusement pier on the beach
  {const P=PIER,rail={A:L.wood,kind:K.kerb,tint:[1.1,1.12,1.14]},y=CURB+.004;
    B.quad([P.x0,y,P.z0],[P.x0,y,P.z1],[P.x1,y,P.z1],[P.x1,y,P.z0],[0,1,0],wd);B.quad([P.ex0,y,P.z1],[P.ex0,y,P.ez1],[P.ex1,y,P.ez1],[P.ex1,y,P.z1],[0,1,0],wd);
    const side=(x0,z0,x1,z1,n)=>{B.quad([x0,y-.45,z0],[x0,y,z0],[x1,y,z1],[x1,y-.45,z1],n,dk);const l=Math.hypot(x1-x0,z1-z0),c=Math.ceil(l/3.2),ax=Math.abs(x1-x0)>.1;for(let i=0;i<=c;i++){const x=x0+(x1-x0)*i/c-n[0]*.12,z=z0+(z1-z0)*i/c-n[2]*.12;B.box(x-.06,x+.06,y,1.2,z-.06,z+.06,rail,false)}
      for(const [a,b] of [[1.14,1.24],[.62,.7]])B.box(ax?Math.min(x0,x1):x0-n[0]*.12-.05,ax?Math.max(x0,x1):x0-n[0]*.12+.05,a,b,ax?z0-n[2]*.12-.05:Math.min(z0,z1),ax?z0-n[2]*.12+.05:Math.max(z0,z1),rail);
      col({x:(x0+x1)/2-n[0]*.12,z:(z0+z1)/2-n[2]*.12,hx:ax?Math.abs(x1-x0)/2:.08,hz:ax?.08:Math.abs(z1-z0)/2,y0:0,y1:1.24,tag:'rail'})};
    side(P.x0,P.z0,P.x0,P.z1,[-1,0,0]);side(P.x1,P.z0,P.x1,P.z1,[1,0,0]);side(P.ex0,P.z1,P.x0,P.z1,[0,0,-1]);side(P.x1,P.z1,P.ex1,P.z1,[0,0,-1]);side(P.ex0,P.z1,P.ex0,P.ez1,[-1,0,0]);side(P.ex1,P.z1,P.ex1,P.ez1,[1,0,0]);side(P.ex0,P.ez1,P.ex1,P.ez1,[0,0,1]);
    for(let z=P.z0+6;z<P.ez1;z+=9)for(const x of z>P.z1?[P.ex0+.5,P.x0,P.x1,P.ex1-.5]:[P.x0+.5,P.x1-.5])B.box(x-.2,x+.2,Math.max(-8,H(x,z)-.5),y-.3,z-.2,z+.2,dk,false);
    slab(P.x0,P.x1,P.z0,P.z1,CURB,-.3,'deck');slab(P.ex0,P.ex1,P.z1,P.ez1,CURB,-.3,'deck')}

  const bulbs=buildBridges(C,{B,strip,steps,col});

  /* ---- materials ---- */
  const LS=.8,LWd=1024,LHt=1152,lc=document.createElement('canvas');lc.width=LWd;lc.height=LHt;const lx=lc.getContext('2d');lx.fillStyle='#000';lx.fillRect(0,0,LWd,LHt);lx.globalCompositeOperation='lighter';
  const lm=FOG.lm;lm.image=lc;lm.flipY=false;lm.colorSpace=THREE.NoColorSpace;lm.generateMipmaps=false;lm.minFilter=THREE.LinearFilter;
  const SU=(G.sky&&G.sky.uniforms)||{},own=!SU.uNight;
  const U={uLay:{value:layerArray(G)},uDet:{value:null},uNoi:{value:noiseTex()},uLM:{value:lm},uLB:{value:new THREE.Vector4(BD.x0,BD.z0,LS/LWd,LS/LHt)},
    uNightT:SU.uNight||{value:0},uLampT:SU.uLamp||{value:0},uWetT:SU.uWet||{value:0},uTimeT:SU.uTime||{value:0},uSkyC:SU.uFogColor||{value:new THREE.Color(.5,.62,.75)},uSkyT:SU.uSkyTop||{value:new THREE.Color(.2,.38,.65)},uSunD:SU.uSunDir||{value:new THREE.Vector3(.4,.7,.3).normalize()},uSunC:SU.uSunColor||{value:new THREE.Color(3,2.7,2.2)}};
  FOG.lb.copy(U.uLB.value);
  const mat=groundMaterial(U);delete mat.defines.DET;delete mat.defines.HQ;const group=B.build(mat);G.scene.add(group);
  // one dark mesh below everything: sea floor + bed under both land masses (closes sub-pixel T-junction gaps)
  {const p=[],ix=[],r=(x0,x1,z0,z1,y)=>{const v=p.length/3;p.push(x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0);ix.push(v,v+1,v+2,v,v+2,v+3)};{const P=PK.LAKE,u=P.x-60,v=P.x+60,a=P.z-34,b=P.z+34;r(FI.x0,FI.x1,FI.z0,a,-.5);r(FI.x0,FI.x1,b,FI.z1,-.5);r(FI.x0,u,a,b,-.5);r(v,FI.x1,a,b,-.5)}r(FE.x0,FE.x1,FE.z0+280,FE.z1,-.5);r(-5200,5000,-5000,4700,-8.25);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setIndex(ix);g.computeBoundingSphere();const bed=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x1c2220}));bed.name='bed';bed.matrixAutoUpdate=false;bed.renderOrder=5;bed.frustumCulled=false;group.add(bed)}
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bulbs),3));const lights=new THREE.Points(bg,new THREE.PointsMaterial({color:new THREE.Color(3,2.5,1.7),size:.55,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));lights.name='bridgeLights';lights.visible=false;lights.matrixAutoUpdate=false;G.scene.add(lights);

  /* ---- ocean ---- */
  const land=(x,z)=>x>QI.x0&&x<QI.x1&&z>QI.z0&&z<QI.z1,dep=(x,z)=>land(x,z)?9:SEA-H(x,z);
  const water=(()=>{const seg=(a,b,s)=>{const r=[],n=Math.max(1,Math.round((b-a)/s));for(let i=0;i<n;i++)r.push(a+(b-a)*i/n);return r},S=STATUE;
    const X=[...seg(BD.x0,S.x-40,30),...seg(S.x-40,S.x+40,8),...seg(S.x+40,QX,30),QX,...seg(eX0,CX1,18),CX1,BD.x1],Z=[...seg(BD.z0,CZ0-10,40),...seg(CZ0-10,eZ0,8),...seg(eZ0,BW,32),...seg(BW,S.z-40,6),...seg(S.z-40,S.z+40,8),S.z+40,BD.z1];
    const p=[],d=[],ix=[],id=new Map(),vt=(i,j)=>{const k=i*1000+j;let v=id.get(k);if(v===undefined){id.set(k,v=p.length/3);p.push(X[i],SEA,Z[j]);d.push(clamp(dep(X[i],Z[j]),-2,9))}return v};
    for(let i=0;i<X.length-1;i++)for(let j=0;j<Z.length-1;j++){let m=-9,all=true;for(let u=0;u<=4;u++)for(let v=0;v<=4;v++){const x=X[i]+(X[i+1]-X[i])*u/4,z=Z[j]+(Z[j+1]-Z[j])*v/4;m=Math.max(m,SEA-H(x,z));if(!land(x,z))all=false}if(m<-.35||all)continue;const a=vt(i,j),b=vt(i,j+1),c=vt(i+1,j+1),e=vt(i+1,j);ix.push(a,b,c,a,c,e)}
    const P=PK.LAKE,n=56,c0=p.length/3;p.push(P.x,POND_Y,P.z);d.push(-60);for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=PK.lakeR(a)*.972;p.push(P.x+Math.cos(a)*P.a*r,POND_Y,P.z+Math.sin(a)*P.b*r);d.push(-60);ix.push(c0,c0+1+(i+1)%n,c0+1+i)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('aD',new THREE.BufferAttribute(new Float32Array(d),1));g.setIndex(ix);g.computeBoundingSphere();const m=new THREE.Mesh(g,waterMaterial(U));m.frustumCulled=false;m.renderOrder=-2;m.matrixAutoUpdate=false;const w=new THREE.Group();w.name='water';w.matrixAutoUpdate=false;w.material=m.material;w.geometry=g;w.add(m);G.scene.add(w);return w})();   // stream.js adds the sea around the regions to the same group

  /* ---- world limits ---- */
  {const BD=C.bounds,cx=(BD.x0+BD.x1)/2,cz=(BD.z0+BD.z1)/2,hx=(BD.x1-BD.x0)/2+8,hz=(BD.z1-BD.z0)/2+8;for(const [x,z,a,b] of [[BD.x0-4,cz,4,hz],[BD.x1+4,cz,4,hz],[cx,BD.z0-4,hx,4],[cx,BD.z1+4,hx,4]])col({x,z,hx:a,hz:b,y0:-80,y1:300,tag:'limit'})}

  /* ---- queries ---- */
  const GC=32,grid=new Map();for(const b of C.blocks)for(let i=Math.floor(b.x0/GC);i<=Math.floor(b.x1/GC);i++)for(let j=Math.floor(b.z0/GC);j<=Math.floor(b.z1/GC);j++){const k=i*4096+j;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(b)}
  let blk=null;const inF=(F,x,z,p)=>x>=F.x0-p&&x<=F.x1+p&&z>=F.z0-p&&z<=F.z1+p;
  // 'r' road, 's' sidewalk/quay, 'i' block interior (blk set), 'w' wooden deck, 'b' bridge walk, 'o' open ground
  const classify=(x,z)=>{for(const b of C.bridges)if(x>b.x0&&x<b.x1&&Math.abs(z-b.z)<=b.w/2)return Math.abs(z-b.z)<b.w/2-SW?'r':'b';
    if(inF(FI,x,z,0)||inF(FE,x,z,0)){const l=grid.get(Math.floor(x/GC)*4096+Math.floor(z/GC));if(l)for(const b of l)if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1){blk=b;return Math.min(x-b.x0,b.x1-x,z-b.z0,b.z1-z)<SW?'s':'i'}return'r'}
    if(inF(QI,x,z,0)||inF(FE,x,z,SW)||(x>=QX&&x<=eX0&&z>=JN&&z<=JS))return's';if(x>=eX0&&x<=eX1&&z>eZ1&&z<=BW)return'w';
    const P=PIER;if((x>P.x0&&x<P.x1&&z>=P.z0&&z<=P.z1)||(x>P.ex0&&x<P.ex1&&z>P.z1&&z<P.ez1))return'w';for(const p of piers)if(x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1)return'w';return'o'};
  const YS={[L.grass]:'grass',[L.dirt]:'dirt',[L.sand]:'sand',[L.wood]:'wood'};
  // regions: built surface, water, or open land by height, slope and coast
  const SF={},outer=(x,z)=>{const s=surfaceAt(x,z,false,SF),g=G.city.height(x,z);if(s&&g<=s.y+.02)return s.type;if(g<waterLevel(x,z)-.05)return'water';if(g<SEA+2.1&&x<900)return'sand';const q=Math.hypot(H(x+2,z)-H(x-2,z),H(x,z+2)-H(x,z-2))/4;return q>.62?'dirt':'grass'};
  function surface(x,z){if(x>2400)return'wood';if(!inCore(x,z)||surfaceAt(x,z,false,SF))return outer(x,z);const t=classify(x,z);if(t==='r')return'asphalt';if(t==='s'||t==='b')return'sidewalk';if(t==='w')return'wood';
    if(t==='i')switch(blk.open){case'park':return PK.lakeE(x,z)<-.7?'water':PK.plazaD(x,z)<0||PK.pathD(x,z)<0?'sidewalk':PK.fieldD(x,z)<0?'dirt':'grass';case'green':return greenAt(x,z)<0?'sidewalk':'grass';case'square':return'sidewalk';case'lot':return'asphalt';case'pier':return'wood';default:return YS[YARD[blk.district][0]]||'sidewalk'}
    const h=H(x,z);if(h<SEA-.05)return'water';if(z>BW&&x>eX0)return'sand';if(x<0){const r=Math.hypot(x-STATUE.x,z-STATUE.z);return r<12.5?'sidewalk':r<23?'grass':'dirt'}return h<.4||grad(x,z)>.35?'dirt':'grass'}
  const greenAt=(x,z)=>PK.greenD(x-(blk.x0+blk.x1)/2,z-(blk.z0+blk.z1)/2);
  function surfaceY(x,z){if(x>2400)return G.collision.groundAt(x,z);if(!inCore(x,z))return G.city.height(x,z);const e=surfaceAt(x,z,false,SF);if(e)return e.y;const t=classify(x,z);if(t==='r')return C.height(x,z);if(t==='b')return C.height(x,z)+CURB;if(t==='w')return CURB;if(t==='s')return H(x,z)*(x>eX0?1:0)+CURB;if(t==='i')return blk.open==='park'&&PK.lakeE(x,z)<0?0:H(x,z)+(blk.flat?CURB:.02);return H(x,z)}
  function waterHeight(x,z,t=U.uTimeT.value){if(PK.pondIn(x,z))return PK.POND_Y;const lv=waterLevel(x,z);if(lv>SEA)return lv;const a=waveAmp(SEA-H(x,z));let h=0;if(a>0)for(const [kx,kz,w,k] of WAVES)h+=k*Math.sin(x*kx+z*kz+t*w);return SEA+h*a}
  const tc=new THREE.Color();
  function addLight(x,z,r=8,color='#ffd9a0',k=.7){const u=(x-BD.x0)*LS,v=(z-BD.z0)*LS;if(u<0||v<0||u>LWd||v>LHt)return;r*=LS;const h=tc.set(color).getHexString(),g=lx.createRadialGradient(u,v,0,u,v,r*1.35),f=a=>'#'+h+Math.round(clamp(a)*255).toString(16).padStart(2,'0');k*=.5;/* half strength: overlapping lamps must not clip to yellow; bdLamp() in shading.js undoes it */g.addColorStop(0,f(k));g.addColorStop(.35,f(k*.62));g.addColorStop(.7,f(k*.2));g.addColorStop(1,f(0));lx.fillStyle=g;lx.fillRect(u-r*1.4,v-r*1.4,r*2.8,r*2.8);T.dirty=true}

  let hq=0;
  const T={group,water,uniforms:U,material:mat,park:PK,pier:PIER,piers,rocks,manholes,quay:{island:QI,eastX:QX},beachZ:BW,tris:B.tris,surface,surfaceY,waterHeight,addLight,dirty:true,lamps:0,
    init(){for(const b of C.buildings){const g=GLOW[b.kind]||(b.district==='neon'?['#b060ff',9,.6]:b.district==='downtown'?['#ffe0b8',9,.35]:null);if(g){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),n=b.district==='neon';addLight(b.door.x+s*3,b.door.z+c*3,g[1]*(n?1.15:1),n&&hash(b.seed,9)<.6?['#ff2fa0','#22d8ff','#8a5cff'][b.seed%3]:g[0],n?Math.min(.7,g[2]):g[2])}}
      for(const b of C.blocks)if(b.open==='square')for(let i=0;i<9;i++)addLight(b.x0+(b.x1-b.x0)*hash(i,1),b.z0+(b.z1-b.z0)*hash(i,2),14,['#ff2fa0','#22d8ff','#ffd23a','#ff4a30','#ffffff'][i%5],.34);
      const l=G.props&&G.props.lamps;if(Array.isArray(l))for(const p of l){addLight(p.x,p.z,(p.r||11)*2,p.color||'#ffa050',(p.k||.62)*1.2);T.lamps++}
      T.quality(G.render&&G.render.quality);G.bus.on('quality',q=>T.quality(q&&q.tier!==undefined?q:G.render&&G.render.quality))},
    quality(q){const h=q&&q.tier===0?0:1;if(h&&!U.uDet.value)U.uDet.value=detailArray(G,[0,1,2,3,4].map(k=>'ground_d'+k));if(h!==hq){hq=h;if(h)mat.defines.HQ=mat.defines.DET=1;else{delete mat.defines.HQ;delete mat.defines.DET}mat.needsUpdate=true}},
    always(dt){if(own){const S=G.sky||{};U.uTimeT.value=G.time;U.uNightT.value=U.uLampT.value=S.night||0;U.uWetT.value=S.wet||0}
      if(T.dirty){T.dirty=false;lm.needsUpdate=true}
      const out=!(G.interiors&&G.interiors.current);if(group.visible!==out)group.visible=water.visible=out;if(out&&G.camera3)groundLod(group,G.camera3.position,[140,190,420,1e9][G.render?.quality?.tier??1]);lights.visible=out&&U.uLampT.value>.15;FOG.lk.x=out?U.uLampT.value*7:0}};
  return T}
