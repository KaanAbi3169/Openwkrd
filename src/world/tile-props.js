// Plants, lamps, traffic lights and small things of the streamed tiles. The same prop types and instance buffers as in the old city (props.js):
// `coarse` = everything that is seen from afar, `fine` = grass, ferns and flowers right around the camera. Deterministic: position decides.
import {TX,TZ,OX,OZ,SEA,waterLevel,vn} from './land.js';
import {clearance,latticeHeight,along} from './ground.js';import {RAMPS,VIEWS} from './regions/play.js';
import {key,tileOf} from './tile-ground.js';
import {zoneAt,woods,FIELDS,fieldAt} from './cover.js';
import {HEADS} from './props-geo.js';
import {footprint} from './landmarks.js';import {taken} from './house-forms.js';
import {hash,makeRng} from '../core/util.js';
const PI=Math.PI,RI=TX/2,RJ=TZ/2,STEP=6.4;
const LAMP={c:[1,.6,.27],R:8.5},WARM={c:[1,.68,.34],R:5.6};
const CONT=['#b4432f','#2d5d8c','#3c7a55','#c98a2b','#7d868c','#8c3a56','#d9d4c6','#285866'],DUMP=['#2f6b45','#4a5a63','#3d5f8a','#7a4a2c'],BIKE=['#c8372b','#2b6cb0','#e8e4da','#2f855a','#1f2227'],CLOTH=['#e2452f','#2f7fc4','#f2b21c','#2fa37a','#e8e4da'];
/** what grows in the woods and on the open land of every zone: [type, weight] */
const WOOD={forest:[['pine',5],['oak',2.6],['beech',2.2]],farm:[['oak',3],['beech',3],['pine',1]],dunes:[['pine',5],['oak',1]],waste:[['oak',2],['beech',3],['bush',2]]};
const OPEN={forest:[.05,[['bush',4],['oak',1],['pine',1.4],['boulder',.9]]],farm:[.014,[['oak',2],['beech',2],['bush',3]]],suburb:[.05,[['oak',2],['beech',2],['bush',3],['pine',1]]],waste:[.055,[['bush',5],['beech',1],['boulder',.5]]],airfield:[.004,[['bush',1]]],marsh:[.05,[['bush',1]]],dunes:[.05,[['bush',4],['pine',.6],['boulder',.5]]],coast:[.05,[['bush',4],['oak',1],['pine',2],['boulder',1.4]]]};
/** ground plants: share of the cells, types */
const FINE={forest:[.3,[['fern',6],['flower',.4]]],farm:[.05,[['flower',3],['dune',1]]],suburb:[.025,[['flower',1]]],waste:[.1,[['dune',4],['fern',.5]]],airfield:[.02,[['dune',1]]],marsh:[.72,[['dune',6]]],dunes:[.5,[['dune',5]]],coast:[.12,[['dune',3],['flower',.6]]]};   // the grass itself: turf.js
const pick=(w,r)=>{let s=0;for(const q of w)s+=q[1];r*=s;for(const q of w)if((r-=q[1])<0)return q[0];return w[0][0]};
export function createPlants(G,index){
  const nodes=G.city.nodes,buildings=G.city.buildings,ht=G.city.height,S=()=>G.props?.stream;
  const tier=()=>G.render?.quality?.tier??1,reach=()=>[330,430,560,660][tier()]||560,fineR=()=>[0,34,48,58][tier()]??48;
  /* ---- occupied ground of one tile in cells of 2 m: 1 = blocked, 2 = garden (no wild plants) ---- */
  function raster(t){const a=new Uint8Array(RI*RJ),rect=(x,z,hx,hz,yaw,v)=>{const c=Math.cos(yaw),s=Math.sin(yaw),ex=Math.abs(hx*c)+Math.abs(hz*s),ez=Math.abs(hx*s)+Math.abs(hz*c),i0=Math.max(0,Math.floor((x-ex-t.x0)/2)),i1=Math.min(RI-1,Math.floor((x+ex-t.x0)/2)),j0=Math.max(0,Math.floor((z-ez-t.z0)/2)),j1=Math.min(RJ-1,Math.floor((z+ez-t.z0)/2));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=t.x0+i*2+1-x,dz=t.z0+j*2+1-z;if(Math.abs(dx*c-dz*s)<=hx+.7&&Math.abs(dx*s+dz*c)<=hz+.7&&a[j*RI+i]!==1)a[j*RI+i]=v}};
    for(let di=-1;di<2;di++)for(let dj=-1;dj<2;dj++){const q=index.get(key(t.i+di,t.j+dj));if(q)for(const b of q.houses){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),L=b.set||0;rect(b.x+s*(L-10)/2,b.z+c*(L-10)/2,b.w/2+7,b.d/2+(L+10)/2,b.yaw,2);rect(b.x,b.z,b.w/2+.8,b.d/2+.8,b.yaw,1)}
      for(const m of marks.get(key(t.i+di,t.j+dj))||[])for(const f of footprint(m))rect(f.x,f.z,f.hx,f.hz,f.yaw||0,1)}
    for(const[x,z,yaw]of RAMPS)if(Math.abs(x-t.x0-TX/2)<TX&&Math.abs(z-t.z0-TZ/2)<TZ)rect(x+Math.sin(yaw)*7,z+Math.cos(yaw)*7,3.4,43,yaw,1);
    for(const v of VIEWS)if(v.clear&&Math.abs(v.x-t.x0-TX/2)<TX+v.clear&&Math.abs(v.z-t.z0-TZ/2)<TZ+v.clear){const y=Math.atan2(v.at[0]-v.x,v.at[1]-v.z);for(let d=0;d<v.clear;d+=16)rect(v.x+Math.sin(y)*d,v.z+Math.cos(y)*d,9+d*.32,9,y,2)}   // open view: no trees
    return a}
  let marks=new Map();
  const cell=(t,x,z)=>{const i=Math.floor((x-t.x0)/2),j=Math.floor((z-t.z0)/2);return i<0||j<0||i>=RI||j>=RJ?3:t.occ[j*RI+i]};
  const inTile=(t,x,z)=>x>=t.x0&&x<t.x0+TX&&z>=t.z0&&z<t.z0+TZ;
  const slope=(x,z)=>Math.hypot(latticeHeight(x+2.5,z)-latticeHeight(x-2.5,z),latticeHeight(x,z+2.5)-latticeHeight(x,z-2.5))/5;
  /* ---- one tile ---- */
  function*coarse(t){const P=G.props,st=P.stream,b=t.batch=st.open(),d=index.get(t.k),RC=P.rects;t.occ=raster(t);yield;
    const spot=[],busy=(x,z,r)=>spot.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]+r);
    const drive=(x,z)=>{for(const p of d?.patches||[]){if(p.style==='path')continue;const a=x-p.x,c=z-p.z,u=a*p.c-c*p.s,v=a*p.s+c*p.c;if(Math.abs(u)<p.hu+.7&&v>-.5&&v<p.len+6)return true}return false};
    /** a prop beside a road or a house; r = free radius, o.y fixed height */
    const put=(type,x,z,yaw,r,o={})=>{if(!o.force&&(busy(x,z,r)||cell(t,x,z)===1))return null;spot.push([x,z,r]);return st.use(b,()=>P.add(type,x,z,yaw,{y:o.y??ht(x,z),...o}))};
    const sign=(rect,o)=>st.use(b,()=>P.quad('signs',rect,o)),board=(rect,o)=>st.use(b,()=>P.quad('boards',rect,o));
    const plant=(type,x,z,yaw,sc,syy,wood)=>{const y=latticeHeight(x,z);st.use(b,()=>st.plant(type,x,y-(type==='boulder'?sc*.12:.04),z,yaw,sc,syy,wood))};
    if(d){const Q={};
      /* crossings: lights or signs */
      for(const n of d.nodes){if(!n.arms||n.arms.length<3)continue;const top=Math.max(...n.arms.map(a=>a.h));
        for(const A of n.arms){const e=A.e,f=e.a===n.id?1:-1;along(e,f>0?A.c-.4:e.len-A.c+.4,Q);const dx=-Q.dx*f,dz=-Q.dz*f,o=e.w/2+(e.sw?.7:1.3),x=Q.x-dz*o,z=Q.z+dx*o,yaw=Math.atan2(-dx,-dz),y=ht(x,z);
          if(n.signal){const ty=e.w>=15?'tl_arm':'tl';put(ty,x,z,yaw,.45,{force:1,y,lens:HEADS[ty].map(h=>({h,phase:n.id*5%24,axis:(n.sg[e.id]||e.axis)==='z'?1:0}))})}
          else{const p=put('pole',x,z,yaw,.3,{force:1,y});if(p)sign(RC[A.h===top?'prio':e.dirt?'yield':'stop'],{parent:p,x:0,y:2.45,z:.06,w:.72,h:.72,glow:.22})}}yield}
      /* along the roads */
      for(const g of d.edges){const e=g.e,s0=Math.max(e.cum[g.k0],e.cut[0]+3),s1=Math.min(e.cum[g.k1],e.len-e.cut[1]-3),mid=along(e,(s0+s1)/2,{}),dist=G.city.districtAt(mid.x,mid.z);let n=0;
        const every=(step,off,f)=>{for(let k=Math.ceil((s0-off)/step);k*step+off<s1;k++)f(k,k*step+off)};
        const side=(s,sd,o)=>{along(e,s,Q);return[Q.x-Q.dz*sd*o,Q.z+Q.dx*sd*o,Math.atan2(Q.dz*sd,-Q.dx*sd),Q.y,Q.dx,Q.dz]},H=(k,q)=>hash(e.id*31+q,k,77),deck=s=>{let k=g.k0;while(k<g.k1-1&&e.cum[k+1]<s)k++;return e.deck[k]};
        const town=e.sw>0,old=e.cls==='st'&&dist!=='airport'&&dist!=='industrie';
        if(town)every(old?16:18,6,(k,s)=>{const sd=k&1?1:-1,[x,z,yw,y]=side(s,sd,e.w/2+.45);if(drive(x,z))return;put(old?'lamp_old':'lamp',x,z,yw,.4,{force:1,y:y+.14,glow:old?WARM:LAMP})});
        else if(e.lanes>1||e.cls==='mw'){const A=nodes[e.a],B=nodes[e.b];every(34,8,(k,s)=>{const dk=deck(s),near=s<110&&A.edges.length>2||s>e.len-110&&B.edges.length>2;if(!near&&!dk&&e.cls==='mw')return;const sd=k&1?1:-1,[x,z,yw,y]=side(s,sd,e.w/2+(dk?.1:1.15));put('lamp',x,z,yw,.4,{force:1,y:dk?y:Math.max(y-.3,ht(x,z)-.05),glow:LAMP})})}
        yield;
        if(town){ // pavement: trees, bins, benches, post boxes
          const palm=dist==='airport'||e.name==='Strandstraße',tr=palm?['palm1','palm2']:old?['tree1','beech','oak']:['tree2','beech'];
          every(palm?19:16,14,(k,s)=>{for(const sd of[-1,1]){if(H(k,sd)>(palm?.75:.5))continue;const[x,z,,y]=side(s,sd,e.w/2+.95);if(drive(x,z)||busy(x,z,1.4))continue;const ty=tr[Math.floor(H(k,sd+9)*tr.length)];if(put(ty,x,z,H(k,5)*6.28,.6,{y:y+.12,sc:.8+H(k,sd+4)*.3}))put('pit',x,z,0,0,{force:1,y:y+.14})}});
          every(11,4,(k,s)=>{for(const sd of[-1,1]){const h=H(k,sd+20);if(h>.24)continue;const ty=pick([['bin',3],['hydrant',1.6],['postbox',.8],['trashbags',2.4],['bicycle',2],['bench',1.6],['utilbox',.7]],h/.24),[x,z,yw,y]=side(s,sd,e.w/2+(ty==='bench'?3.05:.62));if(drive(x,z))continue;put(ty,x,z,ty==='bicycle'?yw+PI/2:ty==='postbox'?yw+PI:yw,.8,{y:y+.14,tint:ty==='bicycle'?BIKE[k%5]:null})}})}
        else if(e.rural){ // country road: rows of trees, bushes, speed signs
          if(dist==='hinterland'||dist==='farmland')every(17,5,(k,s)=>{for(const sd of[-1,1]){const u=vn(s/140+e.id,sd*3.7);if(u<.42||H(k,sd)>.72)continue;const[x,z]=side(s,sd,e.w/2+4.6);if(cell(t,x,z)||clearance(x,z)<4||latticeHeight(x,z)<SEA+1)continue;plant(H(k,sd+3)<.5?'oak':'beech',x,z,H(k,8)*6.28,1+H(k,sd+6)*.45);spot.push([x,z,1.6])}});
          every(310,60,(k,s)=>{const[x,z,,,dx,dz]=side(s,1,e.w/2+1.4);if(deck(s))return;const p=put('pole',x,z,Math.atan2(-dx,-dz),.3,{});if(p)sign(RC[H(k,2)<.5?'warn':'prio'],{parent:p,x:0,y:2.4,z:.05,w:.62,h:.62,glow:.2})})}
        if(e.cls==='mw')every(230,40,(k,s)=>{const sd=H(k,1)<.5?1:-1;if(H(k,3)>.6||deck(s))return;const[x,z,,,dx,dz]=side(s,sd,e.w/2+9);if(dist==='kliff'||cell(t,x,z)||clearance(x,z)<4||slope(x,z)>.3||latticeHeight(x,z)<SEA+1.5||!inTile(t,x,z))return;const k8=Math.floor(H(k,4)*8),yaw=Math.atan2(-dx*sd+dz*sd*.35,-dz*sd-dx*sd*.35),p=put('billboard',x,z,yaw,3.4,{lift:-.2});if(p)board([(k8%2)*.5,Math.floor(k8/2)*.25,.5,.25],{parent:p,x:0,y:5.4,z:.15,w:8.1,h:4.05,glow:1.15})});
        if(++n%2===0)yield}
      yield;
      /* gardens and yards */
      for(const h of d.houses){house(h,t,put,plant,drive);yield}
      for(const p of d.pads)if(p.id&&inTile(t,p.x,p.z)){pad(p,put,sign,RC);yield}
      yield*hedgerows(t,plant)}
    else yield*hedgerows(t,plant);
    /* rock faces: beds of rock set into every steep slope that is no embankment of a road */
    {const G5=5.6;let w=0;for(let j=Math.ceil(t.z0/G5);j<(t.z0+TZ)/G5;j++){for(let i=Math.ceil(t.x0/G5);i<(t.x0+TX)/G5;i++){const x=(i+(hash(i,j,51)-.5)*.7)*G5,z=(j+(hash(i,j,52)-.5)*.7)*G5;if(!inTile(t,x,z)||cell(t,x,z))continue;
        const gx=(latticeHeight(x+3,z)-latticeHeight(x-3,z))/6,gz=(latticeHeight(x,z+3)-latticeHeight(x,z-3))/6,s=Math.hypot(gx,gz);if(s<.72||hash(i,j,53)>.2+s*.5*(.35+1.3*vn(x/31,z/31)))continue;if(tier()<2&&hash(i,j,58)<.3)continue;const sc=.8+hash(i,j,54)**2*1.2;if(clearance(x,z)<3.6*sc+2.4)continue;
        const dx=-gx/s,dz=-gz/s,X=x+dx*1.5*sc,Z=z+dz*1.5*sc,y=latticeHeight(X,Z);if(y<waterLevel(x,z)-2.5)continue;const up=(latticeHeight(x-dx*4.4*sc,z-dz*4.4*sc)-y+1)/(5.6*sc);if(up<.42||Math.min(latticeHeight(X-dz*3.6*sc,Z+dx*3.6*sc),latticeHeight(X+dz*3.6*sc,Z-dx*3.6*sc))<y-1.8*sc*Math.min(1,up))continue;   // no higher than the slope behind it, no end hanging in the air
        st.use(b,()=>st.plant('crag'+(1+(hash(i,j,55)*3|0)),x,y-.35*sc,z,Math.atan2(dx,dz)+(hash(i,j,56)-.5)*.5,sc,Math.min(up,.85+hash(i,j,57)*.4)));spot.push([x,z,2.6*sc])}if(++w%2===0)yield}}
    /* wild land: a jittered grid of 6.4 m over the whole map */
    const i0=Math.ceil(t.x0/STEP),i1=Math.ceil((t.x0+TX)/STEP),j0=Math.ceil(t.z0/STEP),j1=Math.ceil((t.z0+TZ)/STEP);let w=0;
    for(let j=j0;j<j1;j++){for(let i=i0;i<i1;i++){const x=(i+hash(i,j,1)*.84)*STEP,z=(j+hash(i,j,2)*.84)*STEP,h=hash(i,j,3);if(!inTile(t,x,z)||cell(t,x,z))continue;const set=zoneAt(x,z);if(set==='airfield'&&h>.01)continue;
        const f=woods(x,z,set),dens=f*.8;let ty=null,wood=false;if(h<dens){ty=pick(WOOD[set]||WOOD.farm,hash(i,j,4));wood=hash(i,j,5)<.34;if(f<.5&&hash(i,j,6)<.4)ty='bush'}else{const O=OPEN[set]||OPEN.coast;if(h-dens<O[0]*(1+f)*(set==='coast'||set==='waste'?2.2*vn(x/60+3,z/60):1))ty=pick(O[1],hash(i,j,4));else continue}
        const y=latticeHeight(x,z);if(y<waterLevel(x,z)+(set==='marsh'?.35:1.3)||fieldAt(x,z,2))continue;const c=clearance(x,z);if(c<(ty==='bush'?2.2:ty==='boulder'?3:3.8)||busy(x,z,1.2))continue;const s=slope(x,z);if(ty!=='boulder'&&s>.8){if(hash(i,j,7)<.35)ty='boulder';else continue}
        const q=hash(i,j,8);plant(ty,x,z,q*6.28,ty==='boulder'?.5+q*q*2.2:ty==='bush'?.75+q*.8:ty==='pine'?.95+q*.75:.9+q*.55,ty==='pine'?.9+hash(i,j,9)*.35:1,wood)}if(++w%2===0)yield}
    st.seal(b);t.planted=true}
  /* bushes and trees along the edges of the fields, bales on the stubble */
  function*hedgerows(t,plant){for(let fi=0;fi<FIELDS.length;fi++){const f=FIELDS[fi];if(f.x1<t.x0-4||f.x0>t.x0+TX+4||f.z1<t.z0-4||f.z0>t.z0+TZ+4)continue;const L=[[f.x0-3,f.z0-3,1,0,f.x1-f.x0+6],[f.x0-3,f.z1+3,1,0,f.x1-f.x0+6],[f.x0-3,f.z0-3,0,1,f.z1-f.z0+6],[f.x1+3,f.z0-3,0,1,f.z1-f.z0+6]];
      for(let l=0;l<4;l++){const[ax,az,dx,dz,n]=L[l];if((fi+l)%3===0)continue;for(let s=0,k=0;s<n;s+=2.7,k++){const h=hash(fi*4+l,k,5),x=ax+dx*s+(h-.5)*1.4,z=az+dz*s+(hash(k,fi,6)-.5)*1.4;if(!inTile(t,x,z)||vn(s/19+fi*3,l*5)<.36||cell(t,x,z)||clearance(x,z)<2.5||latticeHeight(x,z)<SEA+1.2)continue;const tree=h<.13;plant(tree?(h<.06?'oak':'beech'):'bush',x,z,h*50,tree?1.1+h*3:.9+h*.7,1,tree)}yield}
      if(f.crop==='wheat'||f.crop==='meadow')for(let i=0,x=f.x0+14;x<f.x1-10;x+=23,i++)for(let j=0,z=f.z0+14;z<f.z1-10;z+=26,j++){const h=hash(i,j,fi+40);const X=x+(h-.5)*8,Z=z+(hash(i,j,fi+41)-.5)*9;if(h>.55||!inTile(t,X,Z)||cell(t,X,Z)||clearance(X,Z)<4)continue;plant('bale',X,Z,h*11,1)}
      yield}}
  function house(b,t,put,plant,drive){const R=makeRng(b.seed^0x5a5a),c=Math.cos(b.yaw),s=Math.sin(b.yaw),at=(u,v)=>[b.door.x+u*c+v*s,b.door.z-u*s+v*c],L=b.set||0,back=-b.d,ok=(x,z,r)=>inTile(t,x,z)&&clearance(x,z)>r&&cell(t,x,z)!==1&&slope(x,z)<.5;
    const tree=(ty,u,v,sc)=>{const[x,z]=at(u,v);if(ok(x,z,1.6)){plant(ty,x,z,R()*6.28,sc);return true}};
    if(b.kind==='house'||b.kind==='villa'){const villa=b.kind==='villa',T=villa?['pine','cypress','oak','cypress']:b.look==='altstadt'?['oak']:['oak','beech','tree1','pine','beech'];
      for(let k=R.int(1,villa?5:3);k--;)tree(R.pick(T),R.range(-b.w*.6,b.w*.6),back-R.range(3.5,9),R.range(.75,1.2));
      if(L>4.5&&R.chance(.6))tree(villa?'cypress':R.pick(['oak','beech','tree2']),-b.w/2+R.range(-.4,2),L*.6,R.range(.7,1));
      for(let u=-b.w/2+.8;u<b.w/2-3;u+=1.5)if(Math.abs(u)>1.9&&R.chance(.55)&&!taken(b._spec,u))tree('bush',u,.75,R.range(.42,.7));
      if(R.chance(villa?.9:.42))for(const e of[-1,1]){if(R.chance(.35))continue;for(let v=back-6;v<L-1.6;v+=2){const[x,z]=at(e*(b.w/2+2.9),v);if(ok(x,z,.7)&&!drive(x,z))put('hedge',x,z,b.yaw+PI/2,.3,{syy:.95+(b.seed%7)*.05,force:1,y:latticeHeight(x,z)-.03})}}
      if(R.chance(.35)){const[x,z]=at(R.range(-3,3),back-R.range(3,6));if(ok(x,z,1.5)){put('table',x,z,R()*6,.8);if(R.chance(.6))put('umbrella',x+.2,z,0,0,{force:1,tint:R.pick(CLOTH)})}}
      if(R.chance(.5)){const[x,z]=at(b.w/2+1,R.range(-3,0));if(ok(x,z,.4))put('bin',x,z,b.yaw,.4)}}
    else if(b.kind==='warehouse'||b.kind==='workshop'){for(let k=R.int(2,4);k--;){const[x,z]=at(R.range(-b.w/2,b.w/2),back-R.range(4,8));if(ok(x,z,2.5)){const n=R.int(1,2),cl=R.pick(CONT);for(let q=0;q<n;q++)put('container',x,z,b.yaw+PI/2,q?0:3.3,{force:q>0,lift:q*2.6,tint:cl,y:latticeHeight(x,z)-.05})}}
      for(let k=R.int(3,7);k--;){const e=R.chance(.5)?1:-1,[x,z]=at(e*(b.w/2+R.range(.9,2.6)),R.range(back,-1));if(ok(x,z,.5))put(R.pick(['pallet','barrel','crate','tires','barrel','pallet','boxes']),x,z,R()*6,.8)}
      {const[x,z]=at(-b.w/2+1.6,1.1);if(cell(t,x,z)!==1&&R.chance(.6))put('dumpster',x,z,b.yaw,1.1,{tint:R.pick(DUMP)})}}
    else{const e=R.chance(.5)?1:-1;{const[x,z]=at(e*(b.w/2+1.7),back*.6);if(ok(x,z,.6))put('dumpster',x,z,b.yaw+PI/2,1.2,{tint:R.pick(DUMP)})}
      if(L>2.6){for(const u of[-1,1]){const[x,z]=at(u*(b.w/2-.9),1);put(R.pick(['planter','bench','bin','planterbox','planter']),x,z,b.yaw,.8)}if(b.look==='strand'){for(const u of[-1,1])if(R.chance(.7))tree(R.pick(['palm1','palm2','palm3']),u*(b.w/2+2.6),L*.5,R.range(.8,1.1))}
        if((b.kind==='cafe'||b.kind==='restaurant')&&L>4)for(let u=-b.w/2+2.4;u<b.w/2-2;u+=2.7){if(Math.abs(u)<1.7)continue;const[x,z]=at(u,2);put('table',x,z,R()*6,.8);if(R.chance(.6))put('umbrella',x+.3,z+.2,0,0,{force:1,tint:CLOTH[b.seed%5]})}}
      for(let k=R.int(0,2);k--;)tree(R.pick(b.look==='strand'?['palm1','bush','bush']:['beech','oak','bush']),R.range(-b.w/2,b.w/2),back-R.range(3,7),R.range(.8,1.1))}}
  /* paved places by name */
  function pad(p,put,sign,RC){const R=makeRng(Math.abs(p.x*13+p.z*7)|0),at=(u,v)=>[p.x+u*p.c+v*p.s,p.z-u*p.s+v*p.c],put2=(ty,u,v,yw,r,o={})=>{const[x,z]=at(u,v);return put(ty,x,z,p.yaw+yw,r,{y:p.y,...o})};
    if(/blick$/.test(p.id)){for(const u of[-.6,0,.6])put2('bench',u*p.hx,p.hz-1.2,0,1);put2('bin',p.hx*.3,p.hz-1.1,0,.4);for(let u=-p.hx+1.5;u<p.hx;u+=3)put2('railing',u,p.hz-.25,0,.1,{force:1});put2('lamp_old',-p.hx+1,-p.hz+1.2,0,.4,{glow:WARM})}
    else if(p.id==='sternwarte'){for(const[u,v]of[[-26,-20],[26,-20],[-26,20],[26,20]]){put2('lamp_old',u,v,0,.4,{glow:WARM});put2('bench',u*.82,v,v>0?PI:0,1);put2('planter',u,v*.7,0,.7)}}
    else if(p.id==='terminal'){for(let v=-p.hz+8;v<p.hz-6;v+=16){put2('palm1',-p.hx+5,v,v,.6,{sc:1});put2('planter',-p.hx+5,v+5,0,.7);if(R.chance(.6))put2('bench',-p.hx+5,v+8,-PI/2,.9);put2('lamp',-p.hx+1.2,v+3,-PI/2,.4,{glow:LAMP})}}
    else if(p.id==='rummelplatz'){for(const u of[-1,1])for(let v=-20;v<=16;v+=9)put2('stall',u*(p.hx-4),v,-u*PI/2,2,{});for(const[u,v]of[[-9,-22],[9,-22],[-9,8],[9,8]])put2('lamp_old',u,v,0,.4,{glow:WARM});for(let k=0;k<8;k++){const u=R.range(-10,10),v=R.range(-18,18);put2('table',u,v,0,1);if(R.chance(.7))put2('umbrella',u+.2,v,0,0,{force:1,tint:R.pick(CLOTH)})}}
    else if(p.id==='campingplatz'){for(let k=0;k<6;k++)put2(k%2?'table':'bench',R.range(-14,14),R.range(-9,9),R()*6,1.4);put2('lamp_old',0,0,0,.4,{glow:WARM});for(let k=0;k<3;k++)put2('logs',R.range(-16,16),R.range(-11,-9),R()*.4,2)}
    else if(p.id==='fischerhafen'){for(let u=-p.hx+4;u<p.hx-3;u+=5.5)put2(R.pick(['crate','barrel','crate','pallet','boxes']),u,p.hz-1.6-R()*1.4,R()*6,1);for(let u=-p.hx+6;u<p.hx;u+=26)put2('lamp_old',u,-p.hz+1.2,0,.4,{glow:WARM});for(let u=-p.hx+3;u<p.hx;u+=6)put2('bollard',u,p.hz-.6,0,.2)}
    else if(p.kind==='lot'){for(const u of[-1,1])for(const v of[-40,0,40])put2('lamp',u*(p.hx-1),v,-u*PI/2,.4,{glow:LAMP});if(p.id!=='mietwagen')for(let v=-p.hz+3;v<p.hz-2;v+=9.5)put2(R.chance(.75)?'palm1':'planter',p.hx+1.9,v,v,.6,{sc:.9+R()*.25,y:latticeHeight(...at(p.hx+1.9,v))-.03})}   // car parks
    else if(p.id==='vorplatz'){for(const v of[-1,1])for(let u=-p.hx+4;u<p.hx-2;u+=7){put2('planter',u,v*(p.hz-1.4),0,.7);put2('bench',u+3.4,v*(p.hz-1.3),v>0?PI:0,.8)}for(const u of[-14,2])for(const v of[-1,1])put2('lamp_old',u,v*(p.hz-2.8),0,.4,{glow:WARM});put2('hotdog',9,-5,PI/2,2);put2('bin',11.5,-6.5,0,.4)}
    else if(p.id==='containerkai'){for(let v=-p.hz+12;v<p.hz-6;v+=44)put2('lamp',-p.hx+1.5,v,PI/2,.4,{glow:LAMP});for(let v=-p.hz+4;v<p.hz-3;v+=7)put2('bollard',p.hx-.7,v,0,.2)}
    else if(p.id==='wohnwagen'||p.id==='bahnhof'||p.id==='raffinerie'||p.id==='kraftwerk'){for(let k=0;k<26;k++){const e=R.chance(.5)?1:-1,u=R.range(-p.hx+2,p.hx-2),v=e*(p.hz-R.range(1.5,5));put2(R.pick(p.id==='wohnwagen'?['table','tires','trashbags','bicycle','crate']:['barrel','pallet','pipes','crate','tires','barrel','barrier','cone']),u,v,R()*6,1.2,{tint:null})}for(const u of[-1,1])for(let v=-p.hz+14;v<p.hz;v+=46)put2('lamp',u*(p.hx-1.4),v,-u*PI/2,.4,{glow:LAMP})}
    else if(p.id==='gefaengnis'){for(const[u,v]of[[-50,-40],[50,-40],[-50,40],[50,40]])put2('lamp',u,v,0,.4,{glow:LAMP})}}
  /* ---- grass close to the camera ---- */
  function*fine(t){const st=S(),b=t.grass=st.open(),g=3.1,i0=Math.ceil(t.x0/g),i1=Math.ceil((t.x0+TX)/g),j0=Math.ceil(t.z0/g),j1=Math.ceil((t.z0+TZ)/g);
    for(let j=j0;j<j1;j++){let n=0;for(let i=i0;i<i1;i++){const h=hash(i,j,31),x=(i+hash(i,j,32)*.9)*g,z=(j+hash(i,j,33)*.9)*g;if(h>.75||!inTile(t,x,z)||cell(t,x,z)===1)continue;const set=zoneAt(x,z),F=FINE[set]||FINE.coast;if(h>F[0]*(.45+1.1*vn(x/14,z/14)))continue;if(fieldAt(x,z,-1))continue;const y=latticeHeight(x,z);if(y<waterLevel(x,z)+(set==='marsh'?.05:1)||clearance(x,z)<(set==='suburb'?.5:1.9))continue;
        const q=hash(i,j,34);n++;st.use(b,()=>st.plant(pick(F[1],hash(i,j,35)),x,y-.03,z,q*6.28,.9+q*.9))}yield}
    st.seal(b);t.grassed=true}
  const free=t=>{const st=S();if(t.batch){st?.close(t.batch);t.batch=null;t.planted=false}if(t.grass){st?.close(t.grass);t.grass=null;t.grassed=false}t.occ=null};
  return{bind(m){marks=m},
    /** 1 = house or landmark, 2 = garden, 0 = open, null = tile not planted yet */
    occupied(t,x,z){return t&&t.occ?t.occ[Math.floor((z-t.z0)/2)*RI+Math.floor((x-t.x0)/2)]:null},
    next(tiles){if(!S())return null;let a=null,b=null;const r=reach(),f=fineR();for(const t of tiles.values()){if(!t.ready)continue;if(!t.planted){if(t.d<r&&(!a||t.d<a.d))a=t}else if(!t.grassed&&t.d<f&&(!b||t.d<b.d))b=t}
      if(b&&!(a&&a.d<30))return{t:b,g:fine(b),k:'grass',n:0};return a?{t:a,g:coarse(a),k:'plants',n:0}:null},
    /** collision boxes around the player, far tiles give their plants back */
    look(t,p){const st=S();if(!st)return;if(t.batch&&t.planted){if(t.d<90)st.near(t.batch,p.x,p.z);if(t.d>reach()+130){st.close(t.batch);t.batch=null;t.planted=false;t.occ=null}}if(t.grass&&t.grassed&&t.d>fineR()+90){st.close(t.grass);t.grass=null;t.grassed=false}},
    drop:free}}
