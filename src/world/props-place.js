// Deterministic placement of all props. Works purely on G.city data; `out(type,x,z,yaw,opts)` receives every accepted prop.
import {neighbours,frontWall} from './building-styles.js';import {villaDrive} from './building-parts.js';
import {makeRng,clamp} from '../core/util.js';import {SIDEWALK,ISLAND,EAST,CURB} from './city.js';import {HEADS} from './props-geo.js';import {greenD} from './terrain-park.js';
const PI=Math.PI,SW=SIDEWALK;
class Hash{constructor(c){this.c=c;this.m=new Map()}k(i,j){return i*7919+j}add(x0,x1,z0,z1,o){for(let i=Math.floor(x0/this.c);i<=Math.floor(x1/this.c);i++)for(let j=Math.floor(z0/this.c);j<=Math.floor(z1/this.c);j++){const k=this.k(i,j);let l=this.m.get(k);if(!l)this.m.set(k,l=[]);l.push(o)}}
  some(x,z,r,f){for(let i=Math.floor((x-r)/this.c);i<=Math.floor((x+r)/this.c);i++)for(let j=Math.floor((z-r)/this.c);j<=Math.floor((z+r)/this.c);j++){const l=this.m.get(this.k(i,j));if(l)for(const o of l)if(f(o))return true}return false}}
export function place(G,{add,quad,ground,rects:RC,park}){
  // only the old city: the random sequence and every position in it stay the same; regions are dressed by stream.js
  const city=Object.assign(Object.create(G.city),{nodes:G.city.core.nodes,edges:G.city.core.edges,buildings:G.city.core.buildings,parking:G.city.core.parking}),R=makeRng(4711),{XS,ZS}=city;
  const atExit=(x,z,p=1.2)=>city.exits.some(e=>x>e.x0-p&&x<e.x1+p&&z>e.z0-p&&z<e.z1+p);
  /* ---- occupancy ---- */
  const B=new Hash(24),D=new Hash(12),RD=new Hash(40),PK=new Hash(12),OC=new Hash(6);
  for(const b of city.buildings){B.add(b.x-b.hx,b.x+b.hx,b.z-b.hz,b.z+b.hz,b);D.add(b.door.x,b.door.x,b.door.z,b.door.z,b.door)}
  for(const e of city.edges){const a=city.nodes[e.a],b=city.nodes[e.b],h=e.w/2;const q=e.axis==='x'?[a.x-a.hw,b.x+b.hw,a.z-h,a.z+h]:[a.x-h,a.x+h,a.z-a.hd,b.z+b.hd];RD.add(...q,q)}
  for(const p of city.parking)PK.add(p.x,p.x,p.z,p.z,p);
  const inB=(x,z,r)=>B.some(x,z,r,b=>Math.abs(x-b.x)<b.hx+r&&Math.abs(z-b.z)<b.hz+r);
  const onRoad=(x,z,r=0)=>RD.some(x,z,r+.01,q=>x>q[0]-r&&x<q[1]+r&&z>q[2]-r&&z<q[3]+r);
  const nearDoor=(x,z,r=3)=>D.some(x,z,r,d=>Math.hypot(d.x-x,d.z-z)<r||(()=>{const s=Math.sin(d.yaw),c=Math.cos(d.yaw),u=(x-d.x)*s+(z-d.z)*c,v=Math.abs((x-d.x)*c-(z-d.z)*s);return u>0&&u<7&&v<1.7})());
  const villas=city.core.buildings.filter(b=>b.district==='sonnenberg').map(b=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),k=city.blocks[b.block];return{b,V:villaDrive(b),s,c,f:(c>.5?k.z1-b.door.z:c<-.5?b.door.z-k.z0:s>0?k.x1-b.door.x:b.door.x-k.x0)-SIDEWALK}});
  const onDrive=(x,z,r)=>villas.some(({b,V,s,c,f})=>{const X=x-b.door.x,Z=z-b.door.z,v=X*s+Z*c,u=(X*c-Z*s)*V.c;return v>-10.5-r&&v<16&&Math.abs(u-V.x*V.c)<V.h+r||v>2.6-r&&v<f-1.4+r&&u<-2.2&&u>-b.w/2-3});   // garage drives and pools stay free
  const taken=(x,z,r)=>OC.some(x,z,r+3.2,o=>Math.hypot(o[0]-x,o[1]-z)<o[2]+r);
  const occ=(x,z,r)=>OC.add(x,x,z,z,[x,z,r]);
  const onBridge=(x,z)=>city.bridges.some(b=>x>b.x0-1&&x<b.x1+1&&Math.abs(z-b.z)<b.w/2+1);
  // try to put prop; r = clearance radius
  const put=(t,x,z,yaw,r,o={})=>{if(!o.force){if(atExit(x,z)||onRoad(x,z,Math.min(r,.12))||onBridge(x,z)||taken(x,z,r)||(!o.y&&inB(x,z,Math.min(r,o.wall??r)))||(!o.y&&(nearDoor(x,z,o.dr||3)||onDrive(x,z,t==='hedge'?1:Math.min(r,.6)))))return null;const g=ground(x,z);if(g<-.9&&!o.y)return null}
    if(r>0&&!o.y)occ(x,z,r);return add(t,x,z,yaw,o)};
  const lampCol=d=>d==='downtown'||d==='neon'?[1,.68,.36]:d==='gosse'||d==='hafen'?[1,.5,.16]:[1,.58,.24];
  const CONT=['#b4432f','#2d5d8c','#3c7a55','#c98a2b','#7d868c','#8c3a56','#d9d4c6','#285866'],CLO=['#e2452f','#2f7fc4','#f2b21c','#2fa37a','#e8e4da','#e06aa0'],NEWS=['#a8463a','#46698f','#c79a3e','#c9c6bd','#4b7560'],BIKE=['#c8372b','#2b6cb0','#e8e4da','#2f855a','#1f2227','#d9a21b'],DUMP=['#2f6b45','#4a5a63','#3d5f8a','#7a4a2c'];
  const blockAt=(x,z)=>city.blocks.find(b=>x>=b.x0-.1&&x<=b.x1+.1&&z>=b.z0-.1&&z<=b.z1+.1);
  const pick=w=>{let s=0;for(const [,v] of w)s+=v;let r=R()*s;for(const [t,v] of w)if((r-=v)<0)return t;return w[0][0]};
  /* ---- traffic lights, signs, name blades ---- */
  for(const n of city.nodes){
    const X=n.hw+.75,Z=n.hd+.75;
    for(const ei of n.edges){const e=city.edges[ei],o=city.nodes[city.other(e,n.id)];const dx=Math.sign(n.x-o.x),dz=Math.sign(n.z-o.z),rx=-dz,rz=dx;   // travel direction towards the node, right vector
      const yaw=Math.atan2(-dx,-dz);
      if(n.signal){const wide=e.w>=16,t=wide?'tl_arm':'tl';const x=n.x+dx*X+rx*X,z=n.z+dz*Z+rz*Z;const p=put(t,x,z,yaw,.45,{force:1,lens:HEADS[t].map(h=>({h,phase:n.id*5%24,axis:e.axis==='z'?1:0}))})}
      else if(n.edges.length>=3){const x=n.x-dx*(n.hw+1)+rx*(e.w/2+.6)*Math.abs(rx),z=n.z-dz*(n.hd+1)+rz*(e.w/2+.6)*Math.abs(rz);const s=e.axis==='x'?(R.chance(.8)?'stop':'yield'):'prio';
        const p=put('pole',x,z,yaw,.3,{force:1});if(p)quad('signs',RC[s],{parent:p,x:0,y:2.45,z:.06,w:.72,h:.72,glow:.22})}}
    if(n.edges.length>=3){const cx=n.id%2?1:-1,x=n.x+cx*(n.hw+1.9),z=n.z-(n.hd+1.9);if(!onRoad(x,z,.1)){const p=put('namepole',x,z,0,.3,{force:1});
      for(const [k,y,yw] of[[n.i,2.68,PI/2],[10+n.j,2.98,0]])for(const f of[0,PI]){const a=yw+f;quad('signs',RC['st'+k],{parent:p,x:Math.sin(a)*.025,y,z:Math.cos(a)*.025,yaw:a,w:1.35,h:.265,glow:.2})}}}
  }
  /* ---- subway entrances on wide sidewalk-side corners of the island ---- */
  const subs=[];
  /* ---- along every kerb ---- */
  const KERB={gosse:[['hydrant',2],['newsbox',1.2],['ashcan',2.5],['ashcan2',2.5],['utilbox',.8],['trashbags',7],['meter',2],['phonebox',.9],['bicycle',1],['postbox',.6]],altstadt:[['bicycle',4],['trashbags',3.5],['bin',2],['hydrant',2],['newsbox',2],['postbox',1],['meter',3],['bollard',1]],downtown:[['newsbox',3.5],['hydrant',2.5],['bin',2.5],['planter',3],['trashbags',2.5],['postbox',1.2],['phonebox',1],['bicycle',1.4],['bollard',2]],neon:[['newsbox',4],['hydrant',2],['bin',3],['trashbags',2.5],['planter',2],['phonebox',1.4],['bollard',3]],
    gartenstadt:[['trashbags',3],['hydrant',2],['bin',1],['bicycle',3],['postbox',1],['meter',1]],sonnenberg:[['hydrant',2],['postbox',1.4]],hafen:[['barrier',2],['cone',2],['pallet',2.5],['trashbags',2],['hydrant',1.4],['tires',2],['bollard',1.5]],suedpier:[['barrier',1.4],['trashbags',2.5],['hydrant',2],['bollard',2.5],['bicycle',1.5],['newsbox',1]],strand:[['bin',2.5],['bicycle',3.5],['hydrant',1.6],['newsbox',1.4],['planter',2],['phonebox',1]]};
  const DENS={gosse:.62,altstadt:.62,downtown:.6,neon:.7,gartenstadt:.42,sonnenberg:.16,hafen:.4,suedpier:.45,strand:.5};
  const TREE={gosse:[20,['tree1']],altstadt:[13,['tree1','tree1','tree2']],downtown:[25,['tree1']],neon:[40,['tree1']],gartenstadt:[9.5,['tree1','tree1','tree2']],sonnenberg:[13,['tree1','tree2']],suedpier:[30,['tree2']],strand:[17,['palm1']]};
  const RAD={bin:.36,ashcan:.36,ashcan2:.36,utilbox:.42,hydrant:.3,trashbags:.75,newsbox:.42,postbox:.42,phonebox:.62,bicycle:.8,meter:.2,planter:.6,bollard:.2,barrier:.9,cone:.3,pallet:.8,tires:.7};
  const sheds=[],quay=[];let stopN=0;
  for(const e of city.edges){const A=city.nodes[e.a],N=city.nodes[e.b],ax=e.axis==='x';
    if(e.bridge){for(let t=26;t<e.len-24;t+=26)for(const s of[-1,1]){const x=A.x+t,z=A.z+s*(e.w/2+SW-.35);add('lamp',x,z,s>0?PI:0,{glow:{c:[1,.7,.38],R:7}})}continue}
    const c0=(ax?A.hw:A.hd)+SW,c1=e.len-(ax?N.hw:N.hd)-SW;
    for(const s of[-1,1]){const at=(t,o)=>ax?[A.x+t,A.z+s*(e.w/2+o)]:[A.x+s*(e.w/2+o),A.z+t],road=ax?(s>0?PI:0):(s>0?-PI/2:PI/2),along=ax?0:PI/2;
      const mid=at((c0+c1)/2,1.8),bl=blockAt(...mid),open=bl&&bl.open,d=bl?bl.district:city.districtAt(...mid),outer=!bl;
      const parkS=open==='park'||open==='green';
      // facades under repair: sidewalk shed with pipe scaffold on top; reserved first so that no lamp or tree grows through it
      if(bl&&!open&&['gosse','altstadt','downtown','neon'].includes(d)&&c1-c0>30&&R.chance(d==='gosse'?.2:.13)){const n=R.int(4,6),t0=R.range(c0+6,c1-6-n*3),lv=R.int(2,4);let ok=true;for(let i=0;i<n;i++){const [x,z]=at(t0+i*3+1.5,1.95);if(taken(x,z,1.2)||onRoad(x,z,1)||!inB(...at(t0+i*3+1.5,SW+1),.1))ok=false}
        if(ok){for(let i=0;i<n;i++){const [x,z]=at(t0+i*3+1.5,1.95),y=ground(x,z);const p=add('shed',x,z,road,{y});sheds.push([x,z,road]);if(i%2===0)quad('signs',RC['po'+R.int(0,3)],{parent:p,x:0,y:3.46,z:1.485,w:.62,h:.94,glow:.15});for(let l=0;l<lv;l++){const q=at(t0+i*3+1.5,SW-.62);add('scaff',q[0],q[1],road,{y:y+2.96+l*2})}
          for(const o of[-.3,.7,1.7])occ(...at(t0+i*3+1.5+o,.7),.6)}
          for(let i=0;i<=n;i++)for(const o of[.53,3.37]){const [x,z]=at(t0+i*3,o);add('shedpost',x,z,road)}}}
      // lamps: staggered on side streets, both sides on avenues
      const wide=e.w>=16,ornate=parkS||d==='altstadt'||d==='gartenstadt',lt=ornate?'lamp_old':'lamp',step=ornate?20:27;
      for(let t=c0+(wide?4:s>0?6:6+step/2);t<c1-1;t+=step){const [x,z]=at(t,.45);put(lt,x,z,road,.35,{dr:1.4,glow:{c:lampCol(d),R:ornate?5.2:8.5,fl:d==='gosse'&&R.chance(.16)?R.range(.1,1):0}})}
      if(outer){quay.push([e,s,at,road,d,c0,c1]);continue}
      // bus stop shelters on avenues
      if(wide&&!ax&&stopN++%5===0){const t=(c0+c1)/2+R.range(-6,6),[x,z]=at(t,2.75);const p=put('busstop',x,z,road,1.7,{wall:.7,dr:3.6});if(p){quad('signs',RC['po'+R.int(0,3)],{parent:p,x:1.97,y:1.2,z:-.05,yaw:PI/2,w:.98,h:1.62,glow:1.3});quad('signs',RC['po'+R.int(0,3)],{parent:p,x:1.83,y:1.2,z:-.05,yaw:-PI/2,w:.98,h:1.62,glow:1.3});
        const [px,pz]=at(t+3.1,.5);const q=put('pole',px,pz,road,.3,{dr:1});if(q)quad('signs',RC.busH,{parent:q,x:0,y:2.4,z:.05,w:.62,h:.62,glow:.35})}}
      // subway entrance near the block end of an avenue (parallel to the kerb)
      if(wide&&!ax&&city.nodes[e.a].x<300&&bl&&!open&&subs.every(q=>Math.hypot(q[0]-mid[0],q[1]-mid[1])>150)){const [x,z]=at(c0+5.5,1.72);const p=put('subway',x,z,PI,1.5,{wall:.95,dr:2.6});if(p){subs.push([x,z]);for(const f of[0,PI])quad('signs',RC.subway,{parent:p,x:0,y:2.02,z:1.95+(f?-.045:.045),yaw:f,w:1.8,h:.45,glow:1.1});occ(x,z-3.2,1.3);occ(x,z-1.5,1.2);occ(x,z+1.5,1.2)}}
      // trees
      const TR=parkS?[10.5,['tree1','tree1','tree2']]:TREE[d];
      if(TR)for(let t=c0+(ornate?10:13);t<c1-2;t+=TR[0]*R.range(.85,1.2)){const [x,z]=at(t,.85);const ty=R.pick(TR[1]);const p=put(ty,x,z,R.range(0,6.28),.55,{sc:R.range(.8,1.08),dr:2.2});if(p&&(d!=='sonnenberg'))add('pit',x,z,0,{})}
      // cart, kerb furniture
      if((d==='downtown'||d==='neon'||parkS)&&R.chance(parkS?.5:.26)){const [x,z]=at(R.range(c0+3,c1-3),1.05);const p=put('hotdog',x,z,road+PI,1.25,{dr:3.4});if(p)quad('signs',RC.hotdog,{parent:p,x:0,y:.78,z:.46,w:1.08,h:.3,glow:.3})}
      for(let t=c0+2;t<c1-1;t+=R.range(3.4,5.2)){if(!R.chance((DENS[d]||.4)*(parkS?.6:1)))continue;const ty=pick(parkS?[['bin',2],['newsbox',1],['bicycle',2],['hydrant',2],['bench',3]]:KERB[d]);const back=ty==='bench'||R.chance(.12)&&ty==='trashbags';const [x,z]=at(t+R.range(-.6,.6),back?3.1:ty==='phonebox'?.85:.62);
        const yw=ty==='bicycle'||ty==='pallet'||ty==='barrier'?road+(ty==='bicycle'?PI/2:0)+R.range(-.15,.15):ty==='newsbox'||ty==='phonebox'||ty==='postbox'?road+PI:ty==='trashbags'||ty==='tires'||ty==='cone'?R.range(0,6.28):road;
        const n=ty==='newsbox'?R.int(1,3):ty==='trashbags'?R.int(1,2):1;for(let q=0;q<n;q++){const o=q*(ty==='newsbox'?.62:1.25);const p=put(ty,x+(ax?o:0),z+(ax?0:o),yw+(ty==='trashbags'?q*2:0),q||n>1?Math.min(RAD[ty],.3):RAD[ty],{wall:.3,sc:ty==='trashbags'?R.range(.85,1.15):1,tint:ty==='bicycle'?R.pick(BIKE):ty==='newsbox'?NEWS[(q+n)%5]:null,dr:2.6});if(p&&ty==='newsbox')quad('signs',RC.news,{parent:p,x:0,y:.8,z:.23,w:.36,h:.38,glow:.25})}}
      // against the facade: benches, dumpsters in rough areas
      if((d==='altstadt'||d==='downtown'||d==='gartenstadt')&&R.chance(.3)){const [x,z]=at(R.range(c0+3,c1-3),3.2);put('bench',x,z,road,.9,{wall:.3,dr:2.8})}
      if((d==='gosse'||d==='hafen'||d==='suedpier')&&R.chance(.4)){const [x,z]=at(R.range(c0+3,c1-3),d==='hafen'?4.4:2.85);put(R.chance(.7)?'dumpster':'trash_open',x,z,road,1,{wall:.55,tint:R.pick(DUMP),dr:3.2})}
      if(R.chance(.14)&&d!=='sonnenberg'){const [x,z]=at(R.range(c0+4,c1-4),.55);const q=put('pole',x,z,ax?(s>0?-PI/2:PI/2):(s>0?PI:0),.3,{dr:1.2});if(q)quad('signs',RC[R.pick(['nopark','nopark','v30','park'])],{parent:q,x:0,y:2.4,z:.05,w:.58,h:.58,glow:.2})}
      // ground decals on the sidewalk
      for(let k=0;k<(d==='gosse'||d==='neon'?3:d==='sonnenberg'?0:1.5);k++){const [x,z]=at(R.range(c0,c1),R.range(.6,3));if(!onRoad(x,z,.6))quad('signs',RC[R.pick(d==='gosse'||d==='neon'?['litter','litter','stain','leaves']:['leaves','stain','litter','leaves'])],{flat:1,x,z,yaw:R.range(0,6.28),w:R.range(.9,1.7)})}
    }
    // carriageway: manholes (some steam), drains, stains, cracks
    const L=c1-c0;if(!G.terrain?.manholes)for(let k=0;k<Math.max(1,L/32);k++){const t=R.range(c0+4,c1-4),o=R.pick([-1,1])*R.range(1.2,e.w/2-2.6);const x=ax?A.x+t:A.x+o,z=ax?A.z+o:A.z+t;quad('signs',RC.manhole,{flat:1,x,z,w:.8,yaw:0,steam:x<300&&R.chance(.35)})}
    for(let k=0;k<L/22;k++){const t=R.range(c0,c1),o=R.range(-1,1)*(e.w/2-1);const x=ax?A.x+t:A.x+o,z=ax?A.z+o:A.z+t;quad('signs',RC[R.pick(['cracks','cracks','litter','cracks','litter'])],{flat:1,x,z,w:R.range(1.2,2.8),yaw:R.range(0,6.28)})}
    for(const s of[-1,1])if(R.chance(.6)){const t=R.pick([c0+1.5,c1-1.5]),o=s*(e.w/2-.45);quad('signs',RC.drain,{flat:1,x:ax?A.x+t:A.x+o,z:ax?A.z+o:A.z+t,w:.75,yaw:ax?0:PI/2})}
    // orange-white steam stacks stand in the parking strip of side streets, fenced by cones
    if(e.lanes===1&&A.x<235&&R.chance(.17)){const t=R.range(c0+8,c1-8),s=R.pick([-1,1]),o=s*(e.w/2-1.15);const x=ax?A.x+t:A.x+o,z=ax?A.z+o:A.z+t;if(!PK.some(x,z,5,p=>Math.hypot(p.x-x,p.z-z)<4.6)){add('steamstack',x,z,ax?(s>0?PI:0):(s>0?-PI/2:PI/2),{steam:1});for(const u of[-1.6,1.6])add('cone',x+(ax?u:0),z+(ax?0:u),R.range(0,6),{})}}
  }
  /* ---- waterfront: railings, benches, palms/trees, cranes ---- */
  for(const [e,s,at,road,d,c0,c1] of quay){const ax=e.axis==='x',A=city.nodes[e.a],N=city.nodes[e.b];const beach=ax&&s>0&&A.z>EAST.z1-40&&A.x>EAST.x0;const isl=A.x<EAST.x0-40;
    if(!beach&&(isl||(!ax&&s<0&&A.x<EAST.x0+30))){ // hard quay edge
      for(let t=c0+5;t<c1-3;t+=R.range(9,14)){const [x,z]=at(t,2.55);put('bench',x,z,road+PI,.95,{dr:2});if(R.chance(.4)){const q=at(t+1.7,2.7);put('bin',q[0],q[1],road,.35)}}
      if(isl&&d!=='gosse')for(let t=c0+9;t<c1-3;t+=15){const [x,z]=at(t,.85);if(put('tree2',x,z,R.range(0,6),.5,{sc:R.range(.7,.9)}))add('pit',x,z,0,{})}
    }else if(beach){for(let t=c0;t<c1;t+=11){const [x,z]=at(t+R.range(-1,1),1);put(R.pick(['palm1','palm1','palm2']),x,z,R.range(0,6.28),.5,{sc:R.range(.85,1.1)})}
      for(let t=c0+4;t<c1-3;t+=12){const [x,z]=at(t,3);put('bench',x,z,road+PI,.95)}}
    else for(let t=c0;t<c1;t+=R.range(5,9)){const [x,z]=at(t,R.range(3.2,9));if(ground(x,z)>-.4)put(A.z<-150?R.pick(['pine','tree1','pine']):R.pick(['tree2','bush','dune']),x,z,R.range(0,6),1.2,{sc:R.range(.8,1.2)})}}
  /* ---- railings right on the quay walls (terrain builds piers, bridges and stairs: leave gaps there) ---- */
  {const q=G.terrain?.quay,I=q?.island||ISLAND,EX=q?.eastX??EAST.x0,o=.38,pr=G.terrain?.piers||[],gap=(x,z,v)=>atExit(x,z,1.7)||city.bridges.some(b=>Math.abs(z-b.z)<b.w/2+1.9&&x>b.x0-8&&x<b.x1+8)||pr.some(p=>z>p.z0-1.6&&z<p.z1+1.6&&x>p.x0-4&&x<p.x1+4)||v&&ZS.some((r,j)=>(v===1&&[1,5,9,13,17].includes(j)&&z>r-15.9&&z<r-5.3)||(v===2&&[1,5,9,13,17].includes(j)&&z>r+(j===9||j===15?22:-15.9)&&z<r+(j===9||j===15?32.5:-5.3))||(v===3&&[4,8,12].includes(j)&&z>r+2&&z<r+12.6)),line=(a,b,f,yaw,v)=>{const n=Math.floor((b-a)/3);for(let k=0;k<n;k++){const [x,z]=f(a+1.5+k*3+(b-a-n*3)/2);if(!gap(x,z,v))add('railing',x,z,yaw,{})}};
    line(I.z0+.4,I.z1-.4,t=>[I.x0+o,t],PI/2,1);line(I.z0+.4,I.z1-.4,t=>[I.x1-o,t],-PI/2,2);line(I.x0+.4,I.x1-.4,t=>[t,I.z0+o],0);line(I.x0+.4,I.x1-.4,t=>[t,I.z1-o],PI);line(EAST.z0-15,EAST.z1+6,t=>[EX+o,t],PI/2,3)}
  /* ---- beach ---- */
  {const x0=EAST.x0+6,x1=EAST.x1-4;let k=0;for(let x=x0;x<x1;x+=6.4)for(const z0 of[461,467.5]){const x2=x+R.range(-1.2,1.2),z=z0+R.range(-1,1);const g=ground(x2,z);if(g<-.85||R.chance(.34)||(k++,Math.abs((x2-x0)%118-60)<6))continue;const c=R.pick(CLO);if(put('umbrella',x2,z,R.range(0,6),1.4,{tint:c}))for(const o of[-.85,.85])add('lounger',x2+o,z+.7,PI+R.range(-.1,.1),{tint:R.chance(.6)?'#f4f1e8':c})}
   for(let x=x0+60;x<x1;x+=118)put('lifeguard',x,464,0,2.6,{});for(let k=0;k<170;k++){const x=R.range(x0,x1),z=R.range(451,459);put('dune',x,z,R.range(0,6),.2,{sc:R.range(.7,1.3)})}}
  /* ---- open areas ---- */
  for(const b of city.blocks){const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,x0=b.x0+SW+1.5,x1=b.x1-SW-1.5,z0=b.z0+SW+1.5,z1=b.z1-SW-1.5;const rp=()=>[R.range(x0,x1),R.range(z0,z1)];
    if(b.open==='park'){const P=park(b);
      put('fountain',P.fx,P.fz,0,6,{force:1,water:1});
      for(let k=0;k<16;k++){const a=k/16*2*PI,x=P.fx+Math.sin(a)*8.6,z=P.fz+Math.cos(a)*8.6;if(k%4===0)put('lamp_old',P.fx+Math.sin(a+.2)*9.6,P.fz+Math.cos(a+.2)*9.6,0,.4,{glow:{c:[1,.68,.34],R:7}});if(k%4)k%2?put('bench',x,z,a+PI,.9):put('bin',x,z,a,.35)}
      // along the paths: lamps + benches
      for(let x=x0;x<x1;x+=2.2)for(let z=z0;z<z1;z+=2.2){const q=P.d(x,z);if(q>.35&&q<1.3){const h=R();if(h<.07)put('lamp_old',x,z,0,4.2,{glow:{c:[1,.68,.34],R:5.6}});else if(h<.12){const e=.5,gx=P.d(x+e,z)-P.d(x-e,z),gz=P.d(x,z+e)-P.d(x,z-e);put('bench',x,z,Math.atan2(-gx,-gz),1.1)}else if(h<.135)put('bin',x,z,0,.4)}}
      for(let k=0;k<2100;k++){const [x,z]=rp();const q=P.d(x,z);if(!P.free(x,z,1.4))continue;const n=Math.sin(x*.045+1)*Math.cos(z*.05);if(n<-.5)continue;/* meadows */put(z<b.z0+70?R.pick(['pine','tree1','tree1']):R.pick(['tree1','tree1','tree2']),x,z,R.range(0,6.28),R.range(1.7,2.3),{sc:R.range(.95,1.5)})}
      for(let k=0;k<420;k++){const [x,z]=rp();const q=P.d(x,z);if(q>.7&&q<9&&P.free(x,z,.5))put(R.pick(['bush','bush','fern']),x,z,R.range(0,6.28),.85,{sc:R.range(.7,1.25)})}
      for(let k=0;k<5200;k++){const [x,z]=rp();if(P.free(x,z,.25))put(R.chance(.86)?'grass':'flower',x,z,R.range(0,6.28),.12,{sc:R.range(.7,1.4)})}
      for(let k=0;k<70;k++){const a=k/70*2*PI;put('flower',P.fx+Math.sin(a)*R.range(10.2,11.4),P.fz+Math.cos(a)*R.range(10.2,11.4),a,.1,{sc:1.1})}
      for(const s of[-1,1]){const p=put('hotdog',P.fx+s*11.5,P.fz+4,s*PI/2,1.3);if(p)quad('signs',RC.hotdog,{parent:p,x:0,y:.78,z:.46,w:1.08,h:.3,glow:.3})}
    }else if(b.open==='green'){
      for(let x=x0+8;x<x1;x+=9)for(const s of[-1,1]){const w=u=>cz+5*Math.sin((u-cx)*.06)+s*2.5,z=w(x);put('bench',x,z,s>0?PI:0,1);put('lamp_old',x+4.5,w(x+4.5),0,.4,{glow:{c:[1,.68,.34],R:5.6}})}
      for(let k=0;k<160;k++){const [x,z]=rp();if(greenD(x-cx,z-cz)>2.6)put(R.pick(['tree1','tree2','tree1']),x,z,R.range(0,6),3,{sc:R.range(.9,1.25)})}
      for(let k=0;k<420;k++){const [x,z]=rp();if(greenD(x-cx,z-cz)>.4)put(R.pick(['grass','grass','grass','flower','bush']),x,z,R.range(0,6),.2,{sc:R.range(.7,1.2)})}
      for(const s of[-1,1]){put('stall',cx+s*6.2,cz+s*4.5,-s*PI/2,2.2,{tint:R.pick(CLO)})}
    }else if(b.open==='square'){ // Neonplatz
      const boards=[6,0,3,4],p=put('ledtower',cx,cz,0,3.6,{force:1});for(let f=0;f<4;f++)for(const [y,k] of[[6.05,f],[9.15,f+4],[12.2,f+2]])quad('boards',[(k%2)*.5,Math.floor(k%8/2)*.25,.5,.25],{parent:p,x:Math.sin(f*PI/2)*3.18,y:y,z:Math.cos(f*PI/2)*3.18,yaw:f*PI/2,w:6.1,h:3,glow:-1.6});
      for(let k=0;k<26;k++){const [x,z]=rp();if(Math.hypot(x-cx,z-cz)>7)put(R.pick(['table','table','bench','planter','bench']),x,z,R.range(0,6.28),1.5)}
      for(const [dx,dz] of[[-14,-10],[14,10],[16,-12],[-17,12]]){const q=put('hotdog',cx+dx,cz+dz,Math.atan2(-dx,-dz)+PI,1.4);if(q)quad('signs',RC.hotdog,{parent:q,x:0,y:.78,z:.46,w:1.08,h:.3,glow:.3})}
      for(const s of[-1,1]){const x=cx+s*23,q=put('subway',x,cz,0,2.4);if(q){subs.push([x,cz]);for(const f of[0,PI])quad('signs',RC.subway,{parent:q,x:0,y:2.02,z:1.95+(f?-.045:.045),yaw:f,w:1.8,h:.45,glow:1.1})}}
      for(let x=x0;x<x1;x+=3)for(const z of[z0-.6,z1+.6])put('bollard',x,z,0,.2);
    }else if(b.open==='lot'){ // container yard
      put('crane',cx,cz,PI/2,0,{force:1});for(const sx of[-1,1])for(const sz of[-1,1])occ(cx+sz*6,cz+sx*4.5,2.6);
      for(let x=x0+4;x<x1-3;x+=(Math.round((x-x0-4)/2.7)%3===2?7.5:2.7))for(let z=z0+6;z<z1-4;z+=6.6){if(R.chance(.25)||Math.abs(z-cz)<4||(Math.abs(x-cx)<9&&Math.abs(z-cz)<8))continue;if(taken(x,z,1.4))continue;const n=R.int(1,3),c=R.pick(CONT);for(let k=0;k<n;k++)add('container',x,z,R.chance(.5)?0:PI,{tint:R.chance(.5)?c:R.pick(CONT),lift:k*2.6});occ(x,z,1.5);occ(x,z+2,1.4);occ(x,z-2,1.4)}
      for(let k=0;k<50;k++){const [x,z]=rp();put(R.pick(['pallet','crate','barrel','barrel','cone','barrier','tires']),x,z,R.range(0,6.28),1)}
    }else if(b.open==='pier'){
      for(let x=x0+6;x<x1-4;x+=8)for(const s of[-1,1]){put('stall',x,cz+s*7,s>0?PI:0,2,{tint:R.pick(CLO)})}
      for(let k=0;k<34;k++){const [x,z]=rp();if(Math.abs(z-cz)>10){const t=R.pick(['table','palm1','bench','palm3','umbrella']);put(t,x,z,R.range(0,6),2.2,{tint:t==='umbrella'?R.pick(CLO):null})}}
      for(let x=x0;x<x1;x+=13)put('lamp_old',x,cz,0,.6,{glow:{c:[1,.68,.34],R:6}});
    }else{ // courtyards of built blocks (only the roomy east side has any)
      const d=b.district,N={gartenstadt:26,sonnenberg:40,hafen:30,strand:16}[d]||0;const T={gartenstadt:['tree1','tree2','bush','grass','grass','flower','bush','bench','bicycle'],sonnenberg:['cypress','tree1','bush','bush','flower','grass','pine','umbrella','lounger'],hafen:['crate','pallet','barrel','container','tires','pipes','planks','wreck','trash_open','boxes','barrel','debris'],strand:['palm1','palm2','palm3','bush','dumpster','bench']}[d];
      for(let k=0;k<N;k++){const [x,z]=rp();if(x<b.x0+SW+4||x>b.x1-SW-4||z<b.z0+SW+4||z>b.z1-SW-4)continue;const t=R.pick(T);put(t,x,z,t==='container'?R.pick([0,PI/2]):R.range(0,6.28),{container:3.4,wreck:2.6,pipes:2.2,tree1:2,cypress:.9,pine:1.8,debris:4,planks:3.5}[t]||.9,{sc:/tree|bush|pine|palm|cyp/.test(t)?R.range(.8,1.15):1,tint:t==='container'?R.pick(CONT):t==='dumpster'?R.pick(DUMP):t==='bicycle'?R.pick(BIKE):t==='umbrella'?R.pick(CLO):null})}
      if(d==='sonnenberg'){ // clipped hedges around the villa gardens
        for(const [a0,a1,f] of[[b.x0,b.x1,v=>[v,b.z0+SW+.7,0]],[b.x0,b.x1,v=>[v,b.z1-SW-.7,0]],[b.z0,b.z1,v=>[b.x0+SW+.7,v,PI/2]],[b.z0,b.z1,v=>[b.x1-SW-.7,v,PI/2]]])for(let v=a0+SW+1.7;v<a1-SW-1;v+=2){const [x,z,y]=f(v);if(D.some(x,z,9,q=>Math.abs((x-q.x)*Math.cos(q.yaw)-(z-q.z)*Math.sin(q.yaw))<3&&Math.hypot(x-q.x,z-q.z)<9))continue;put('hedge',x,z,y,.3,{sc:1,syy:R.range(1.05,1.3)});if(R.chance(.1)){const q=y?[x+Math.sign((b.x0+b.x1)/2-x)*1.3,z]:[x,z+Math.sign((b.z0+b.z1)/2-z)*1.3];put('cypress',q[0],q[1],R()*6,.6,{sc:R.range(.8,1.05)})}}}
    }}
  neighbours(city);
  /* ---- on and at buildings: ATMs, roof billboards, graffiti ---- */
  let atms=0;for(const b of city.buildings){const s=Math.sin(b.yaw),c=Math.cos(b.yaw);const at=(u,v)=>[b.door.x+c*u+s*v,b.door.z-s*u+c*v];
    const want=['bank','casino','hospital','police'].includes(b.poi)||b.poi==='kiosk'||b.poi==='burger'||((b.district==='downtown'||b.district==='neon'||b.district==='altstadt')&&R.chance(.055));
    if(want)for(const u of[3.6,-3.6,4.6,-4.6]){if(Math.abs(u)>b.w/2-.5)continue;const [x,z]=at(u,.42);const p=put('atm',x,z,b.yaw,.5,{wall:.2,dr:3.05,atm:1});if(p){quad('signs',RC.atm,{parent:p,x:0,y:1.38,z:.33,w:.66,h:.5,glow:1.2});atms++;break}}
    const low=b.floors<=(b.district==='strand'?7:5),flat=b.district!=='sonnenberg'&&b.district!=='gartenstadt';
    if(low&&flat&&b.poi!=='burger'&&b.w>10.5&&b.d>12&&b.district!=='downtown'&&R.chance({neon:1,strand:.4,suedpier:.35,hafen:.22,gosse:.13,altstadt:.07}[b.district]||0)){const [x,z]=at(0,-2.4),y=b.y+b.h+.15,k=R.int(0,7);b._board=true;const p=add('roofboard',x,z,b.yaw,{y});quad('boards',[(k%2)*.5,Math.floor(k/2)*.25,.5,.25],{parent:p,x:0,y:3.4,z:.13,w:8.1,h:4.05,glow:1.15})}
    if(['gosse','hafen','suedpier'].includes(b.district)&&R.chance(b.district==='gosse'?.42:.3)){const w0=R.range(1.8,2.8),t=R.next?R.next():R.range(0,1),L=frontWall(b).filter(([a,z])=>z-a>1.05);   // only on bare wall, never across a window
      if(L.length){const [a,z0]=L[Math.floor(t*L.length)%L.length],w=Math.min(w0,z0-a-.05),u=Math.min(z0-w/2,Math.max(a+w/2,(a+z0)/2));b._paint=a;const [x,z]=at(u,.07);quad('signs',RC['gr'+R.int(0,7)],{x,z,y:b.y+R.range(.85,1.25),yaw:b.yaw,w,h:w/2,glow:0})}}}
  // free-standing billboards at the edge of the docks, the beach and the villa hill
  for(const [x,z,y,k] of[[EAST.x0+1.2+8,ZS[17]+14,PI,2],[XS[6]+90,(G.terrain?.beachZ||EAST.z1+14)+3.2,PI,5],[XS[9]+8.6,60,-PI/2,1],[XS[9]+8.6,-190,-PI/2,7]]){const p=put('billboard',x,z,y,3,{});if(p)quad('boards',[(k%2)*.5,Math.floor(k/2)*.25,.5,.25],{parent:p,x:0,y:5.4,z:.15,w:8.1,h:4.05,glow:1.15})}
  // quayside containers and cranes on the hafen shore
  {const S=city.statue;add('statue',S.x,S.z,1.15,{noGroundTilt:1});add('_glow',S.x+Math.cos(1.15)*11+Math.sin(1.15)*6.6,S.z-Math.sin(1.15)*11+Math.cos(1.15)*6.6,0,{})}
  return{subs,atms,sheds};
}
