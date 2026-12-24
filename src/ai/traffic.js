// Ambient traffic. Cars run "on rails" (lane + movement + lateral offset, IDM speed) and are written straight into the vehicle (v.kinematic=true);
// after an impact, or when ramming/ejected, they are driven through the normal vehicle physics (controls) and glide back onto the rail when aligned.
import {clamp,lerp,damp,wrap,hash} from '../core/util.js';
import {makeEye,makeLanes} from './nav.js';

const MIX={
 gosse:{hatchback:4,compact:4,wagon:3,sedan:2,pickup:2,van:1.2,taxi:.5,bus:.3,bike1:.5},
 altstadt:{compact:4,hatchback:3,sedan:3,coupe:1.5,taxi:3.4,bus:.7,van:1,bike1:.8,wagon:1},
 sonnenberg:{sport:3.5,suv:3,coupe:3,sedan:2,limo:.5,bike2:.6,offroad:.7},
 hafen:{truck:4,van:3,pickup:3,wagon:1.5,hatchback:1.5,offroad:1,bus:.2},
 downtown:{sedan:3,taxi:7,suv:2.4,coupe:2,compact:2,bus:1.1,sport:1,limo:.5,van:1,bike2:.4},
 gartenstadt:{minivan:4,wagon:3,suv:2.6,hatchback:2,sedan:2,compact:1.5,bus:.3},
 suedpier:{truck:2.5,van:2.5,pickup:2.5,sedan:1.5,hatchback:1.5,offroad:.8},
 strand:{coupe:3,sport:2,compact:2,suv:2,sedan:2,taxi:1.6,bus:.5,bike2:.8,offroad:1},
 neon:{taxi:9,sport:2.6,coupe:2.6,sedan:2,suv:2,limo:.8,compact:1.4,bike2:.8,bus:.4},
 // regions around the city
 industrie:{truck:5,van:4,pickup:3,wagon:1.5,hatchback:1,offroad:1},birkenfeld:{minivan:4,wagon:3.5,hatchback:3,compact:2,suv:2,sedan:2,bike1:.6,bus:.4},farmland:{pickup:4,truck:2,wagon:2.5,offroad:2.5,hatchback:2,sedan:1.5,bike2:.6},
 kliff:{sport:2.5,suv:3,offroad:3,coupe:2,sedan:2,wagon:1.5,bike2:2},airport:{taxi:6,sedan:3,bus:1.4,van:2.5,minivan:2,suv:2,limo:1,truck:1},suedbucht:{compact:3,wagon:2.5,pickup:2,coupe:1.5,sedan:2,minivan:1.5,bike1:1,bus:.5},marsch:{pickup:3,wagon:2,truck:1.5,sedan:2,offroad:2,suv:1.5,bike2:1},
 brackenau:{pickup:4,wagon:3,sedan:2.5,hatchback:2,offroad:2,truck:1,bus:.3,bike1:.6},hinterland:{truck:2.5,pickup:4,offroad:3,wagon:2,sedan:1.5,suv:1.5,bike2:1},bucht:{sedan:3,suv:2,truck:2,van:2,wagon:2,coupe:1.5,sport:1,bike2:.8}};
const PAINT=['#d9d8d2','#b4b6b6','#8b8f92','#5c6165','#2b2d31','#17181b','#101113','#1c1f24','#4c1a1c','#6e2420','#1d2c47','#33475c','#2a3a30','#6f6450','#9a8a68','#3f4a4c'];
const SHADY=['#7a5a3c','#6d6f5a','#8b8e86','#7d2a22','#4a5f72','#a59a78','#5c5148','#9a9da0'];
const FLASH=['#d81e2c','#f2c200','#f4f4f4','#0f1012','#ff6a13','#0c8f8f','#1446c8','#6b1fb0'];
const BUSY={gosse:.75,altstadt:.85,sonnenberg:.45,hafen:.7,downtown:1.1,gartenstadt:.65,suedpier:.65,strand:.85,neon:.9,industrie:.7,birkenfeld:.6,farmland:.4,kliff:.4,airport:.8,suedbucht:.6,marsch:.45,brackenau:.6,hinterland:.4,bucht:.65};
const MOVING=[11,16,21,23],PARKED=[10,18,28,34],DRIVERS=[2,3,5,7];
const S=14,SMP=3;                                   // path samples ahead / spacing in m

export default function create(G){
  const {city}=G,B0=city.bounds,{nodes,edges}=city,L=makeLanes(G),eye=makeEye(G);
  const cars=[],parked=[],loose=[],occ=nodes.map(()=>[]),spots=city.parking.map(p=>({...p,v:null,until:0}));
  const T={density:1,cars,parked,loose,lanes:L,enabled:true,stats:{spawned:0,jams:0,uturns:0,abandoned:0,dyn:0}};
  const P={x:0,z:0,yaw:0},Q={x:0,z:0,yaw:0},SP={x:0,y:0,z:0};
  const sx=new Float32Array(S),sz=new Float32Array(S),syaw=new Float32Array(S);
  const sirens=[];let scanSpot=0,tSpawn=0,tPark=0,tSiren=0,fill=0,burst=0,hornGap=0,nid=1,lastPX=0,lastPZ=0;
  const mass=v=>v.hz>3.4?2:1;
  const tier=()=>clamp(G.render?.quality?.tier??1,0,3)|0;
  const hourF=()=>{const h=G.state.d.time;return h<5?.3:h<7?.6:h<10?1:h<15?.85:h<20?1.05:h<23?.7:.45};
  const targetMoving=()=>{const d=city.districtAt(G.player.pos.x,G.player.pos.z);let q=hourF()*BUSY[d];if(d==='neon'&&(G.state.d.time>20||G.state.d.time<4))q=1;return Math.round(MOVING[tier()]*clamp(q,0,1)*clamp(T.density,0,1.5))};
  const model=(d)=>{const M=G.vehicles.models||{},mix=MIX[d];let s=0;for(const k in mix)if(M[k])s+=mix[k];let r=Math.random()*s;for(const k in mix)if(M[k]){r-=mix[k];if(r<=0)return k}return null};
  const paint=(d,id)=>{if(/taxi|bus|police|ambulance/.test(id))return undefined;const l=d==='gosse'||d==='hafen'?(Math.random()<.65?SHADY:PAINT):d==='sonnenberg'||d==='neon'?(Math.random()<.5?FLASH:PAINT):PAINT;return l[Math.random()*l.length|0]};
  const isBike=v=>/^bike/.test(v.model);
  const gy=(x,z)=>G.collision.groundAt(x,z);
  const free=(x,z,r,ign)=>{for(const o of G.vehicles.list)if(o!==ign&&(o.pos.x-x)**2+(o.pos.z-z)**2<(r+o.hz)**2)return false;return true};
  const honk=(c,p=1,mood)=>{if(hornGap>0||c.hornT>0||Math.random()>p)return;hornGap=.5;c.hornT=2.5+Math.random()*3;const v=c.v;try{if(G.audio?.honk)G.audio.honk(v,mood||(c.temper>.75?'angry':c.temper>.45?'annoyed':Math.random()<.5?'tap':'double'));else v.honk?.()}catch{}};

  /* ---------- lifecycle ---------- */
  const isMine=v=>v&&v._tr;
  const seatBrain=c=>{const a=c.driver;if(a){a.traffic=c}};
  function ensureDriver(c){ if(c.driver&&!c.driver.dead)return c.driver;if(!c.hasDriver)return null;const v=c.v,d=city.districtAt(v.pos.x,v.pos.z);
    const sex=Math.random()<.6?'m':'f',role=v.model==='ambulance'?'medic':v.model==='truck'||v.model==='bus'?'worker':d==='downtown'&&Math.random()<.5?'business':'civ';
    let a=null;try{a=G.actors.spawn({kind:'ped',role,faction:'civ',look:G.characters.randomLook(d,sex,role),x:v.pos.x,z:v.pos.z,y:v.pos.y,yaw:v.yaw,health:role==='worker'?120:90})}catch(e){console.error('[traffic driver]',e)}
    if(!a)return null;a.ambient=true;a.district=d;a.sex=sex;c.driver=a;try{a.sitIn?.(v,0)}catch(e){console.error('[traffic sit]',e)}if(!v.driver)v.driver=a;seatBrain(c);board(c);return a}
  // passengers of the city bus: seen through the clear glass, get off in a hurry when the bus is taken
  const RIDERS=[0,1,2,3];
  function board(c){if(c.riders||c.v.model!=='bus'||!c.driver)return;const v=c.v,d=city.districtAt(v.pos.x,v.pos.z),n=RIDERS[tier()];c.riders=[];const free=[2,3,4,5,6,7];
    for(let i=0;i<n;i++){const s=free.splice(Math.floor(Math.random()*free.length),1)[0],sex=Math.random()<.5?'m':'f';let a=null;try{a=G.actors.spawn({kind:'ped',role:'civ',faction:'civ',look:G.characters.randomLook(d,sex,'civ'),x:v.pos.x,z:v.pos.z,y:v.pos.y,yaw:v.yaw,health:90})}catch(e){console.error('[bus rider]',e)}if(!a)break;a.ambient=true;a.district=d;a.sex=sex;a.sitIn(v,s);c.riders.push(a)}}
  function unboard(c){const L=c.riders;c.riders=null;if(L)for(const a of L)if(!a.removed&&!a.dead&&(a.vehicle===c.v||!a.vehicle)){a.leaveVehicle?.({silent:true});G.actors.remove(a)}}
  function alight(c){const L=c.riders;c.riders=null;if(L)for(const a of L)if(!a.removed&&!a.dead&&a.vehicle===c.v){a.leaveVehicle?.();G.peds?.adopt?.(a,'flee',G.player,null)}}
  function dropDriver(c){unboard(c);const a=c.driver;c.driver=null;if(!a)return;if(c.v.driver===a)c.v.driver=null;if(a.vehicle===c.v||!a.vehicle)try{a.leaveVehicle?.();G.actors.remove(a)}catch(e){console.error(e)}}
  // driver steps out; returns the actor (placed beside the door) and hands him to the ped AI
  function exitDriver(c,state,target){const a=ensureDriver(c);alight(c);c.hasDriver=false;c.driver=null;if(!a)return null;const v=c.v;
    try{a.leaveVehicle?.()}catch(e){console.error(e)}if(a.vehicle)a.vehicle=null;if(v.driver===a)v.driver=null;
    SP.x=v.pos.x+Math.cos(v.yaw)*(v.hx+.75);SP.z=v.pos.z-Math.sin(v.yaw)*(v.hx+.75);SP.y=gy(SP.x,SP.z);try{const q=v.doorPos?.(0,SP);if(q&&q.x!==undefined&&q!==SP){SP.x=q.x;SP.z=q.z}}catch{}
    if(Math.hypot(a.pos.x-SP.x,a.pos.z-SP.z)>2.5||Math.hypot(a.pos.x-v.pos.x,a.pos.z-v.pos.z)<v.hx+.2){a.pos.x=SP.x;a.pos.z=SP.z;a.pos.y=G.collision.floorAt(SP.x,SP.z,v.pos.y+1.5)}
    a.traffic=null;a.homeCar=c;G.peds?.adopt?.(a,state,target,c);return a}
  function freeNode(c){if(c.res>=0){const l=occ[c.res],i=l.indexOf(c);if(i>=0)l.splice(i,1);c.res=-1}}
  function forget(c){freeNode(c);const i=cars.indexOf(c);if(i>=0)cars.splice(i,1);c.gone=true}
  function kill(c){forget(c);dropDriver(c);const v=c.v;v._tr=null;try{G.vehicles.remove(v)}catch(e){console.error(e)}}
  // leave the vehicle in the world as an ordinary object; swept when far away and unseen
  function release(c){forget(c);const v=c.v;v._tr=null;v.kinematic=false;zero(v);loose.push({v,t:0})}
  const zero=v=>{const k=v.controls;if(k){k.throttle=0;k.brake=0;k.steer=0;k.handbrake=1;k.horn=false}};
  const mk=(v,e,from,lane,t)=>({id:nid++,v,e,from,lane,t,m:null,s:0,next:null,lat:0,latT:0,yo:0,spd:0,acc:0,mode:'rail',state:'drive',v0:0,fac:.86+Math.random()*.32,temper:Math.random(),gap:99,lv:0,obs:null,obsKind:0,stopGap:99,res:-1,
    think:Math.random()*.15,wait:0,held:0,raged:false,yield:false,siren:false,ghost:0,why:'',hitBy:null,hard:0,block:0,hornT:0,pass:0,u:0,halt:0,haltAt:-1,driver:null,hasDriver:true,wx:0,wz:0,wyaw:0,dynT:0,calm:0,panic:0,hits:0,unseen:0,gone:false,slow:0,rev:0,steer:0,roll:0,target:null,leader:null});
  // goal-directed cars (ambulance …): greedy node choice towards dest
  function planTo(c){const to=city.other(c.e,c.from),q=c.dest;let b=null,bs=1e9;for(const ei of nodes[to].edges){if(ei===c.e.id)continue;const e2=city.edges[ei],o=city.other(e2,to),n=nodes[o];const s=e2===q.e?-50:Math.abs(n.x-q.x)+Math.abs(n.z-q.z)+(o===c.lastN?60:0);if(s<bs){bs=s;b=e2}}
    if(!b){c.next=L.options(c.e,to,c.lane,false)[0];return}c.lastN=to;c.next=L.movement(c.e,to,c.lane,b,0)}
  function plan(c){if(c.dest){planTo(c);return}const to=city.other(c.e,c.from);c.next=L.pick(L.options(c.e,to,c.lane,false));
    if(c.e.lanes>1&&Math.random()<.4&&!isBig(c)){const w=L.pick(L.options(c.e,to,c.lane,true));if(w.l1!==c.lane)c.next=w}}
  const isBig=c=>c.v.hz>3.4;
  function spawnCar(near){const p=G.player.pos,sp=G.player.vehicle?Math.abs(G.player.vehicle.speed||0):0;
    for(let k=0;k<(near?30:18);k++){const front=near&&Math.random()<.55,a=Math.random()*6.283,r=front?26+Math.random()*75:near?30+Math.random()*120:70+Math.random()*(90+sp*1.2);let x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;if(!front&&Math.random()<.5){const h=city.nearestEdge(p.x,p.z).edge,o=(Math.random()<.5?-1:1)*(near?r:70+Math.random()*80),n=nodes[h.a];if(h.pts){const w=clamp(city.nearestEdge(p.x,p.z).t+o*1.3,0,h.len);city.edgePoint(h,w,0,Q);x=Q.x;z=Q.z}else if(h.axis==='x'){x=p.x+o;z=n.z}else{x=n.x;z=p.z+o}}  // half of them on the player's own street
      if(x<B0.x0||x>B0.x1||z<B0.z0||z>B0.z1||(city.inCore(x,z)&&city.height(x,z)<city.SEA))continue;
      if(front&&!eye.inCone(x,z,0))continue;
      const q=city.nearestEdge(x,z),e=q.edge;if(L.quiet[e.id]||e.pts&&q.dist>60)continue;const toA=(nodes[e.a].x-p.x)**2+(nodes[e.a].z-p.z)**2<(nodes[e.b].x-p.x)**2+(nodes[e.b].z-p.z)**2,from=Math.random()<.68===toA?e.b:e.a,to=city.other(e,from),lane=e.lanes>1&&Math.random()<.5?1:0;
      const lo=L.across(nodes[from],e)+7,hi=e.len-L.across(nodes[to],e)-13;const t=clamp(from===e.a?q.t:e.len-q.t,lo,hi);city.lanePoint(e,from,t,lane,P);
      const d=Math.hypot(P.x-p.x,P.z-p.z);if(d<(near?24:62)||d>210)continue;if(!near&&eye.seen(P.x,P.z)&&d<(sp>16?150:135))continue;
      const di=city.districtAt(P.x,P.z);let id=model(di);if(!id)return null;if(Math.random()<.012&&G.vehicles.models.ambulance)id='ambulance';if((id==='bus'||id==='truck')&&e.lanes<2&&Math.random()<.6)continue;
      if(!free(P.x,P.z,id==='bus'||id==='truck'?13:9))continue;
      const v=G.vehicles.spawn(id,P.x,P.z,P.yaw,{paint:paint(di,id),role:'traffic'});if(!v)return null;
      const c=mk(v,e,from,id==='bus'?0:lane,t);if(id==='bus'){city.lanePoint(e,from,t,0,P)}v._tr=c;v.kinematic=true;v.engineOn=true;v.locked=Math.random()<.25;plan(c);c.v0=limit(c);c.spd=c.v0*.8;if((id==='bus'||id==='taxi')&&Math.random()<.5)c.haltAt=lerp(lo,hi,Math.random());
      if(id==='ambulance'){c.siren=Math.random()<.6;if(c.siren&&v.controls)v.controls.siren=true}cars.push(c);T.stats.spawned++;place(c,0);return c}
    return null}

  /* ---------- rail geometry ---------- */
  // position at distance ds ahead of the car (lat = lateral offset to the left)
  function ahead(c,ds,lat,o){
    if(c.m){const s=c.s+ds;if(s<=c.m.len)L.moveAt(c.m,s,o);else city.lanePoint(c.m.e2,c.m.n,c.m.t1+s-c.m.len,c.m.l2,o)}
    else{const t=c.t+ds,m=c.next;if(t<=m.t0||m.l1!==c.lane)city.lanePoint(c.e,c.from,Math.min(t,c.e.len),c.lane,o);else if(t-m.t0<=m.len)L.moveAt(m,t-m.t0,o);else city.lanePoint(m.e2,m.n,m.t1+t-m.t0-m.len,m.l2,o)}
    if(lat){o.x+=Math.cos(o.yaw)*lat;o.z-=Math.sin(o.yaw)*lat}return o}
  const limit=c=>{const d=city.districtAt(c.v.pos.x,c.v.pos.z);let s=c.e.pts?Math.min(c.e.spd,c.bend||99):c.e.lanes>1?14.5:d==='sonnenberg'||d==='gartenstadt'?9.5:11;if(isBig(c))s*=.8;if(G.sky?.wet>.5)s*=.88;return s*c.fac};
  function place(c,dt){ahead(c,0,c.lat,P);const v=c.v,yaw=wrap(P.yaw+c.yo);let r=dt>0?wrap(yaw-c.wyaw)/dt:0;
    const vx=dt>0?(P.x-c.wx)/dt:0,vz=dt>0?(P.z-c.wz)/dt:0;v.pos.x=P.x;v.pos.z=P.z;v.pos.y=gy(P.x,P.z);v.yaw=yaw;v.speed=c.spd;if(v.vel&&dt>0){v.vel.x=vx;v.vel.z=vz;if(v.vel.y)v.vel.y=0}
    if(v.angVel!==undefined&&typeof v.angVel==='number')v.angVel=r;c.steer=damp(c.steer,c.spd>.5?clamp(-r*2.7*v.hz*.7/Math.max(2,c.spd),-1,1):c.steer,10,dt||.03);
    const k=v.controls;if(k){k.steer=c.steer;k.throttle=c.acc>.2?clamp(c.acc/2.5):0;k.brake=c.acc<-.8?clamp(-c.acc/5):c.spd<.2?.3:0;k.handbrake=0}
    c.wx=P.x;c.wz=P.z;c.wyaw=yaw}

  /* ---------- perception (5–8 Hz) ---------- */
  // nearest thing in the corridor along the path. returns gap; fills c.obs/lv/obsKind (1 vehicle, 2 actor)
  function scan(c,lat,range,store){const v=c.v,n=Math.min(S,2+Math.ceil(range/SMP)),reach=n*SMP;for(let i=0;i<n;i++){ahead(c,i*SMP,lat,P);sx[i]=P.x;sz[i]=P.z;syaw[i]=P.yaw}
    let gap=99,obs=null,lv=0,kind=0;const inJ=!!c.m||c.res>=0,X=v.pos.x,Z=v.pos.z,fx=Math.sin(v.yaw),fz=Math.cos(v.yaw);
    const list=G.vehicles.list;for(let q=0;q<list.length;q++){const o=list[q];if(o===v)continue;const dx=o.pos.x-X,dz=o.pos.z-Z;if(dx*dx+dz*dz>(reach+8)*(reach+8)||dx*fx+dz*fz<-1)continue;if(Math.abs(o.pos.y-v.pos.y)>4)continue;const oc=o._tr;
      if(oc&&oc.mode==='rail'&&c.mode==='rail'&&!oc.panic&&!c.panic){const dy=Math.abs(wrap(o.yaw-v.yaw));if((inJ||oc.m)&&dy>.9&&(oc.m||oc.res>=0||oc.wait>0))continue;if(dy>2.4&&oc.lat<1.2&&lat<1.2)continue}
      for(let i=0;i<n;i++){const ax=o.pos.x-sx[i],az=o.pos.z-sz[i],s=Math.sin(syaw[i]),k=Math.cos(syaw[i]),al=ax*s+az*k,la=ax*k-az*s,dy=wrap(o.yaw-syaw[i]),sd=Math.abs(Math.sin(dy)),cd=Math.abs(Math.cos(dy)),el=cd*o.hz+sd*o.hx;
        if(Math.abs(al)>1.6+(i===0||i===n-1?el:0)&&Math.abs(al)>1.6+Math.min(el,1.5))continue;if(Math.abs(la)>v.hx+sd*o.hz+cd*o.hx+.22)continue;const g=i*SMP+al-el-v.hz;if(i*SMP+al<=.3)continue;if(g<gap){gap=g;obs=o;kind=1;lv=(o.vel?o.vel.x*s+o.vel.z*k:0)}break}}
    const al2=G.actors.list;for(let q=0;q<al2.length;q++){const a=al2[q];if(a.vehicle)continue;const vx=a.vel?a.vel.x:0,vz=a.vel?a.vel.z:0,dx=a.pos.x-X,dz=a.pos.z-Z;if(dx*dx+dz*dz>(reach+4)*(reach+4)||dx*fx+dz*fz<0)continue;if(Math.abs(a.pos.y-v.pos.y)>3)continue;
      for(let i=0;i<n;i++){const s=Math.sin(syaw[i]),k=Math.cos(syaw[i]);let hit=false,al=0;for(let j=0;j<2&&!hit;j++){const ax=a.pos.x+vx*j*.9-sx[i],az=a.pos.z+vz*j*.9-sz[i];al=ax*s+az*k;hit=Math.abs(al)<=1.6&&Math.abs(ax*k-az*s)<v.hx+.65}
        if(!hit)continue;const g=i*SMP+al-v.hz-1.4;if(g<gap){gap=g;obs=a;kind=2;lv=0}break}}
    if(store){c.gap=gap;c.obs=obs;c.lv=lv;c.obsKind=kind}return gap}
  const turnOf=c=>c.m||c.next;
  const toNode=c=>city.other(c.e,c.from);
  // may the car enter the junction ahead? reserves it on success
  function enter(c,dist){const m=c.next,n=nodes[m.n],l=occ[m.n];if(m.l1!==c.lane)return false;
    const hurry=c.panic>0||c.siren;if(!hurry){const s=city.signal(n,c.e.axis,G.time,c.e);if(s==='r'||(s==='y'&&dist>c.spd*c.spd/7)){c.wait=1;return false}}
    for(let i=0;i<l.length;i++)if(l[i]!==c&&L.conflict(m,turnOf(l[i])))return hurry&&dist<4&&c.block>1?take(c,m):false;
    // keep the box clear
    for(let i=0;i<cars.length;i++){const o=cars[i];if(o===c||o.mode!=='rail')continue;if(o.m?(o.m.e2===m.e2&&o.m.n===m.n&&o.m.l2===m.l2&&o.spd<2&&o.m!==m&&o.block>.5):(o.e===m.e2&&o.from===m.n&&o.lane===m.l2&&o.spd<2.2&&o.t-o.v.hz-m.t1<c.v.hz*2+2.5))return false}
    if(!hurry){const s=Math.sin(c.v.yaw),k=Math.cos(c.v.yaw),pat=2.5+(c.id%7)*.7;
      if(c.held<pat)for(let i=0;i<cars.length;i++){const o=cars[i];if(o===c||o.m||o.res>=0||o.mode!=='rail'||o.next.n!==m.n||o.e===c.e)continue;const od=o.next.t0-o.t;if(od>9+o.spd*2.2||od<-1)continue;if(!L.conflict(m,o.next))continue;
        const oy=o.v.yaw,os=Math.sin(oy),ok=Math.cos(oy),opp=os*s+ok*k<-.5;
        if(opp){if(m.turn===-1&&o.next.turn!==-1&&city.signal(n,o.e.axis,G.time,o.e)!=='r'&&o.gap>4)return false}
        else if(!n.signal&&os*-(-k)+ok*-(s)>.5&&o.spd+.1>=0&&o.held<=c.held+1.5)return false}}
    return take(c,m)}
  function take(c,m){c.res=m.n;occ[m.n].push(c);return true}

  function thinkCar(c,dt){const v=c.v,p=G.player.pos;c.wait=0;c.v0=c.panic>0?Math.max(17,limit(c)*1.75):c.siren?limit(c)*1.45:limit(c);
    const range=clamp(8+c.spd*2.1,10,S*SMP-4);scan(c,c.latT,range,true);
    if(c.e.pts){let b=99;for(let i=2;i<Math.min(S,2+Math.ceil(range/SMP));i++){const k=Math.abs(wrap(syaw[i]-syaw[i-2]))/(2*SMP);if(k>.012)b=Math.min(b,Math.sqrt(3.4/k+i*SMP*2.4))}c.bend=Math.max(5,b)}else c.bend=0;   // brake for the bends of country roads
    if(c.dest&&!c.arrived){const q=c.dest;c.age=(c.age||0)+dt;if(c.age>75)T.resume(c);else if(!c.m&&c.e===q.e){const t=c.from===c.e.a?q.t:c.e.len-q.t;if(c.t>t-7||Math.hypot(v.pos.x-q.x,v.pos.z-q.z)<11){c.arrived=true;c.arrT=G.time;c.spd=Math.min(c.spd,4);try{c.onArrive&&c.onArrive(c,v)}catch(e){console.error('[traffic arrive]',e)}}}}
    if(c.arrived){c.yield=false;c.block=0;c.halt=1;c.haltAt=-1;if(G.time-c.arrT>45)T.resume(c);return}
    // junction
    c.stopGap=99;if(!c.m){const m=c.next,n=nodes[m.n],stop=c.e.len-L.across(n,c.e)-4.7-v.hz,dist=stop-c.t;
      if(c.res<0){if(dist<Math.max(9,c.spd*c.spd/5+6)&&dist>-3.5){if(!enter(c,dist)){c.stopGap=Math.max(.05,dist);if(dist<3&&!c.wait)c.held+=dt}}
        else if(dist<=-3.5&&!enter(c,0)){c.stopGap=.05;c.held+=dt}}else c.held=0;
      // wrong lane for the planned turn: change lane, otherwise re-plan
      if(c.dest){if(m.l1!==c.lane)plan(c)}else if(m.l1!==c.lane){if(dist<14||c.e.lanes<2||c.block>4)c.next=L.pick(L.options(c.e,m.n,c.lane,false));else if(Math.abs(c.lat)<.3&&c.spd>2)tryLane(c,m.l1)}
      else if(c.e.lanes>1&&c.obs&&c.gap<16&&c.lv<c.v0*.55&&!c.wait&&dist>20&&Math.abs(c.lat)<.3&&c.obsKind===1&&!isBig(c)){const o=c.obs._tr;if(!(o&&o.wait))if(tryLane(c,1-c.lane))c.next=L.pick(L.options(c.e,m.n,c.lane,false))}}
    // yield to sirens: pull over to the right and stop
    c.yield=false;if(!c.siren&&!c.panic&&!c.m)for(let i=0;i<sirens.length;i++){const o=sirens[i];if(o===v)continue;const dx=o.pos.x-v.pos.x,dz=o.pos.z-v.pos.z,d=dx*dx+dz*dz;if(d<42*42&&(Math.abs(wrap(o.yaw-v.yaw))<1.2?dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw)<3:d<26*26)){c.yield=true;break}}
    if(!c.pass)c.latT=c.yield&&!c.m?-(c.lane===0?(c.e.lanes>1?1:.75):0):0;
    // ambient halts (bus stop, taxi)
    if(c.haltAt>=0&&!c.m&&!c.panic&&c.t>c.haltAt){if(c.halt===0)c.halt=5+Math.random()*4;c.halt-=dt;if(c.halt<=0||c.t>c.haltAt+14){c.halt=0;c.haltAt=-1}}
    // blocked handling
    const moving=c.spd>.7;if(moving||c.wait||c.halt>0||c.yield||c.stopGap<c.gap&&c.held<14)c.block=Math.max(0,c.block-dt*(moving?2:.0));else c.block+=dt;
    if(c.held>14)c.block+=dt;
    if(c.obs&&c.gap<9){const o=c.obs,pl=o===G.player||o===G.player.vehicle;if(pl&&c.spd>5&&c.gap<c.spd*.7)honk(c,.9,'panic');if(c.block>(pl?1.2:3.5))honk(c,pl?.5:.22,c.block>7?'angry':undefined);if(pl&&c.block>3&&c.temper>.4)c.temper=Math.min(1,c.temper+dt*.04)}
    if(c.block>2.2&&c.obs&&!c.pass&&!c.m){const oc=c.obs._tr,queue=oc&&oc.mode==='rail'&&(oc.wait||oc.held>0||oc.block<6);if(!queue&&(c.obsKind===1||c.block>4||c.obs.dead||c.obs.downUntil>G.time))tryPass(c)}
    if(c.block>5&&c.temper>.93&&c.obs&&(c.obs===G.player.vehicle||c.obs===G.player)&&near2(c,18)&&!c.raged){c.raged=true;leave(c,Math.random()<.5?'fight':'complain',G.player);return}
    if(c.block>8.5+(c.id%5)&&!c.m&&c.mode==='rail'&&startU(c)){return}
    if(c.block>13&&c.m&&c.gap>3)c.block=0;
    if(c.block>17){if(!eye.seen(v.pos.x,v.pos.z)){T.stats.jams++;kill(c);return}else if(c.block>34){c.block=0;T.stats.jams++;const d=Math.hypot(v.pos.x-p.x,v.pos.z-p.z);if(d>45)kill(c);else if(c.obsKind===1&&c.m)c.ghost=3}}
    // close to the camera drivers become real people
    if(!c.driver&&c.hasDriver&&!isMasked(v)&&near2(c,30)&&drivers()<DRIVERS[tier()])ensureDriver(c);else if(c.driver&&!near2(c,48)&&!eye.inCone(v.pos.x,v.pos.z))dropDriver(c)}
  const isMasked=v=>v.model==='heli'||v.model==='boat';
  const near2=(c,r)=>{const p=G.player.pos;return (c.v.pos.x-p.x)**2+(c.v.pos.z-p.z)**2<r*r};
  const drivers=()=>{let n=0;for(let i=0;i<cars.length;i++)if(cars[i].driver)n++;return n};
  function tryLane(c,lane){const o0=city.laneOffset(c.e,c.lane),o1=city.laneOffset(c.e,lane);
    for(let i=0;i<cars.length;i++){const o=cars[i];if(o===c)continue;const same=o.e===c.e&&o.from===c.from&&!o.m&&(o.lane===lane);if(same&&o.t<c.t+c.v.hz+o.v.hz+5&&o.t>c.t-c.v.hz-o.v.hz-4-Math.max(0,o.spd-c.spd)*2)return false}
    const pv=G.player.vehicle;if(pv){const dx=pv.pos.x-c.v.pos.x,dz=pv.pos.z-c.v.pos.z,s=Math.sin(c.v.yaw),k=Math.cos(c.v.yaw);if(Math.abs(dx*s+dz*k)<11&&Math.abs((dx*k-dz*s)-(o0-o1))<2.4)return false}
    c.lane=lane;c.lat+=o1-o0;return true}
  // drive around a static obstacle through the oncoming lane if it is clear
  function tryPass(c){if(c.e.lanes>1&&Math.abs(c.lat)<.3&&tryLane(c,1-c.lane)){c.next=L.pick(L.options(c.e,toNode(c),c.lane,false));c.block=1;return true}
    const o=c.obs,ow=c.obsKind===1?o.hz:1,rem=c.next.t0-c.t,need=c.gap+ow*2+c.v.hz*2+7;if(rem<need)return false;
    for(let i=0;i<cars.length;i++){const q=cars[i];if(q===c||q.e!==c.e)continue;if(q.from!==c.from){const at=q.m?(q.m.e1===c.e?99:-99):c.e.len-q.t;if(at>c.t-4&&at<c.t+need+30)return false}}
    for(const lat of [2.4,3.3,3.9,-1.3]){if(lat>0&&city.laneOffset(c.e,c.lane)-lat<-(c.e.w/2-c.v.hx-.3))continue;if(scan(c,lat,Math.min(need+4,36),false)>need){c.latT=lat;c.pass=need;c.block=.5;return true}}
    return false}
  function startU(c){const w=c.e.w;if(c.t<c.v.hz+L.across(nodes[c.from],c.e)+2||c.next.t0-c.t<c.v.hz+6||isBig(c)||Math.abs(c.lat)>.6)return false;
    const off=city.laneOffset(c.e,c.lane),opp=c.e.len-c.t;city.lanePoint(c.e,c.from,c.t+2.5,c.lane,P);const cx=P.x+Math.cos(P.yaw)*off*1.6,cz=P.z-Math.sin(P.yaw)*off*1.6;
    for(const o of G.vehicles.list)if(o!==c.v&&o!==c.obs&&(o.pos.x-cx)**2+(o.pos.z-cz)**2<(o.hz+c.v.hz+.6)**2&&!isParkedSide(c,o))return false;
    for(let i=0;i<cars.length;i++){const q=cars[i];if(q!==c&&q.e===c.e&&q.from!==c.from&&!q.m){const at=c.e.len-q.t;if(at>c.t-14&&at<c.t+22)return false}}
    freeNode(c);c.mode='uturn';c.u=0;c.uA=off;c.uT=c.t;c.uOff=off+city.laneOffset(c.e,0);c.uTo=opp;T.stats.uturns++;return true}
  const isParkedSide=(c,o)=>o._park!==undefined;
  function stepU(c,dt){const m=1;c.spd=damp(c.spd,3.4,3,dt);const r=c.uOff/2;c.u=Math.min(1,c.u+c.spd*dt/(Math.PI*Math.max(r,2.6)));const a=c.u*Math.PI,f=Math.sin(a)*3.6*m,l=r*(1-Math.cos(a));
    city.lanePoint(c.e,c.from,c.uT+f,c.lane,P);const y0=P.yaw;P.x+=Math.cos(y0)*l;P.z-=Math.sin(y0)*l;const yaw=wrap(y0+Math.atan2(r*Math.sin(a),3.6*Math.cos(a)));
    write(c,P.x,P.z,yaw,dt);if(c.u>=1){c.from=toNode(c);c.lane=0;c.t=c.e.len-c.uT;c.mode='rail';c.lat=0;c.latT=0;c.pass=0;c.block=0;c.held=0;c.haltAt=-1;plan(c)}}
  function write(c,x,z,yaw,dt){const v=c.v;if(v.vel&&dt>0){v.vel.x=(x-c.wx)/dt;v.vel.z=(z-c.wz)/dt}v.pos.x=x;v.pos.z=z;v.pos.y=gy(x,z);v.yaw=yaw;v.speed=c.spd;if(v.controls){v.controls.steer=-.9;v.controls.throttle=.3;v.controls.brake=0;v.controls.handbrake=0}c.wx=x;c.wz=z;c.wyaw=yaw}

  /* ---------- per frame: rail ---------- */
  const idm=(v,v0,gap,dv,T0)=>{const s=1.9+Math.max(0,v*T0+v*dv/(2*3.5));return 2.6*(1-Math.pow(v/v0,4)-(s/Math.max(.3,gap))*(s/Math.max(.3,gap)))};
  function stepRail(c,dt){let v0=c.v0;const T0=c.panic?.55:1.15;if(c.m&&c.m.turn)v0=Math.min(v0,c.panic?9:c.m.turn===1?5.2:6.8);
    else if(!c.m&&c.next.turn){const d=Math.max(0,c.next.t0-c.t),vt=c.panic?9:c.next.turn===1?5.2:6.8;v0=Math.min(v0,Math.sqrt(vt*vt+2*2.6*d))}
    if(c.pass)v0=Math.min(v0,6);if(c.yield)v0=.01;if(c.halt>0)v0=.01;if(c.slow>0){v0=Math.min(v0,4);c.slow-=dt}
    let a;if(v0<.05)a=-3;else{a=c.spd>v0+.5?-Math.min(5,(c.spd-v0)*1.4):2.6*(1-Math.pow(c.spd/v0,4));if(c.obs&&!c.ghost){c.gap-=(c.spd-c.lv)*dt;a=Math.min(a,idm(c.spd,v0,c.gap,c.spd-c.lv,T0))}if(c.stopGap<98){c.stopGap-=c.spd*dt;a=Math.min(a,idm(c.spd,v0,c.stopGap+1.6,c.spd,.5))}}
    a=clamp(a,-9,3.2);c.acc=a;c.spd=Math.max(0,c.spd+a*dt);if(c.spd<.06&&a<=0)c.spd=0;const ds=c.spd*dt;
    if(c.ghost)c.ghost=Math.max(0,c.ghost-dt);
    // lateral offset follows its target only while rolling
    const dl=clamp((c.latT-c.lat)*2.2,-.38*c.spd,.38*c.spd);c.lat+=dl*dt;const ty=c.spd>.5?Math.atan2(dl,Math.max(3,c.spd)):0;c.yo=damp(c.yo,ty,c.spd>.4?5:0,dt);
    if(c.pass){c.pass=Math.max(0,c.pass-ds);if(!c.pass)c.latT=0}
    if(c.m){c.s+=ds;if(c.s>=c.m.len){const m=c.m;c.e=m.e2;c.from=m.n;c.lane=m.l2;c.t=m.t1+c.s-m.len;c.m=null;c.held=0;plan(c);if(/^(bus|taxi)$/.test(c.v.model)&&Math.random()<.3)c.haltAt=c.t+15+Math.random()*45}}
    else{c.t+=ds;if(c.res>=0&&c.next.n!==c.res&&c.t>nodeOut(c)+c.v.hz+1)freeNode(c);if(c.t>=c.next.t0){if(c.next.l1!==c.lane)if(c.dest)planTo(c);else c.next=L.pick(L.options(c.e,toNode(c),c.lane,false));if(c.res<0){take(c,c.next)}c.m=c.next;c.s=c.t-c.next.t0}}
    place(c,dt)}
  const nodeOut=c=>L.across(nodes[c.from],c.e)+1;

  /* ---------- physics driven phase (after impacts, ramming) ---------- */
  function toDyn(c,why){if(c.mode==='dyn')return;c.mode='dyn';c.dynT=0;c.why=why;c.v.kinematic=false;c.stuckT=0;c.rev=0;T.stats.dyn++;freeNode(c)}
  function relocate(c){ // express the current pose as edge + t + lat. returns the yaw error
    const v=c.v,q=city.nearestEdge(v.pos.x,v.pos.z),e=q.edge,D=city.edgePoint(e,q.t,0,Q),fwd=D.dx*Math.sin(v.yaw)+D.dz*Math.cos(v.yaw)>=0,from=fwd?e.a:e.b,t=fwd?q.t:e.len-q.t;
    city.lanePoint(e,from,t,0,P);const right=-((v.pos.x-P.x)*Math.cos(P.yaw)-(v.pos.z-P.z)*Math.sin(P.yaw));let lane=0;if(e.lanes>1&&right<-1.8)lane=1;   // right>0: right of lane 0
    const lat=-right-(city.laneOffset(e,0)-city.laneOffset(e,lane));c.rE=e;c.rFrom=from;c.rT=t;c.rLane=lane;c.rLat=lat;c.rYo=wrap(v.yaw-P.yaw);return c.rYo}
  function toRail(c){c.e=c.rE;c.from=c.rFrom;c.t=c.rT;c.lane=c.rLane;c.lat=c.rLat;c.yo=c.rYo;c.m=null;c.latT=0;c.pass=0;c.block=0;c.held=0;c.haltAt=-1;c.halt=0;c.spd=Math.max(0,c.v.speed||0);c.mode='rail';c.v.kinematic=true;c.steer=0;c.wx=c.v.pos.x;c.wz=c.v.pos.z;c.wyaw=c.v.yaw;plan(c);if(c.v.controls)c.v.controls.handbrake=0}
  function stepDyn(c,dt){const v=c.v,k=v.controls,p=G.player.pos;c.dynT+=dt;c.spd=Math.abs(v.speed||0);if(!k)return;
    if(c.why==='ram'){const d=Math.hypot(p.x-v.pos.x,p.z-v.pos.z);if(c.dynT>9||d>70||G.player.dead){c.why='recover';c.dynT=2}else{drive(c,p.x,p.z,22,dt);return}}
    if(c.dynT<c.calm){k.throttle=0;k.brake=.7;k.steer=0;k.handbrake=c.spd<1?1:0;if(c.dynT+dt>=c.calm)aftermath(c);return}
    c.rt=(c.rt||0)-dt;if(c.rt<=0){c.rt=.15;const ye=Math.abs(relocate(c)),lo=L.across(nodes[c.rFrom],c.rE)+2,hi=c.rE.len-L.across(nodes[city.other(c.rE,c.rFrom)],c.rE)-2;
      const side=c.rE.w/2-city.laneOffset(c.rE,c.rLane)-v.hx;                        // free space to the kerb
      if(ye<.5&&c.rLat>-side-.4&&c.rLat<4.6&&c.rT>lo&&c.rT<hi-4&&c.spd<14&&Math.abs(v.pos.y-gy(v.pos.x,v.pos.z))<1.2&&clearRail(c)){toRail(c);return}
      const t=clamp(c.rT+7,lo,hi);city.lanePoint(c.rE,c.rFrom,t,c.rLane,Q);if(c.rT>hi-6){const m=L.options(c.rE,city.other(c.rE,c.rFrom),c.rLane,false)[0];Q.x=m.bx;Q.z=m.bz}c.gx=Q.x;c.gz=Q.z}
    drive(c,c.gx,c.gz,6.5,dt);if(c.dynT>11+c.calm){if(!eye.seen(v.pos.x,v.pos.z))kill(c);else if(c.dynT>18+c.calm)leave(c,'complain',null)}}
  const clearRail=c=>{for(let i=0;i<cars.length;i++){const o=cars[i];if(o!==c&&o.mode==='rail'&&(o.v.pos.x-c.v.pos.x)**2+(o.v.pos.z-c.v.pos.z)**2<(c.v.hx+o.v.hx+.3)**2)return false}return true};
  function drive(c,x,z,vmax,dt){const v=c.v,k=v.controls,dy=wrap(Math.atan2(x-v.pos.x,z-v.pos.z)-v.yaw);k.handbrake=0;
    if(c.rev>0){c.rev-=dt;k.throttle=0;k.brake=.85;k.steer=clamp(dy*2,-1,1);return}
    k.steer=clamp(-dy*1.8,-1,1);const vt=vmax*(1-.55*clamp(Math.abs(dy)));const ds=vt-(v.speed||0);k.throttle=clamp(ds*.4);k.brake=ds<-1.5?clamp(-ds*.25):0;
    if(c.spd<.7&&k.throttle>.3)c.stuckT+=dt;else c.stuckT=Math.max(0,c.stuckT-dt*2);if(c.stuckT>1.3||Math.abs(dy)>2.2&&c.spd<2&&c.stuckT>.3){c.stuckT=0;c.rev=1.3}}
  // what happens after the first shock
  function aftermath(c){const pl=c.hitBy===G.player;c.why='recover';if(c.v.wrecked||c.v.health<=0){leave(c,'flee',null);return}if(c.panic>0)return;
    if(!c.hasDriver)return release(c);const r=Math.random();
    if(pl&&c.temper>.86&&r<.5){c.why='ram';c.dynT=0;c.calm=0;honk(c,1,'furious');return}
    if(c.hard>5&&r<(pl?.75:.4)&&near2(c,60))leave(c,pl&&c.temper>.55?'fight':'complain',pl?G.player:null,true)}
  // driver gets out; the car stays as an obstacle. He returns to it after complaining (peds calls T.reboard)
  function leave(c,state,target,wait){const a=exitDriver(c,state,target);if(!a){release(c);return}if(state==='flee')T.stats.abandoned++;forget(c);const v=c.v;v.kinematic=false;v._tr=null;zero(v);c.outT=G.time;loose.push({v,t:0,c:state==='flee'?null:c,a});return a}
  T.reboard=(c,a)=>{const v=c.v,i=loose.findIndex(l=>l.v===v);if(i<0||v.wrecked||v.health<=80||v.driver||G.player.vehicle===v)return false;loose.splice(i,1);c.gone=false;c.hasDriver=true;c.driver=a;v._tr=c;try{a.sitIn?.(v,0)}catch(e){console.error(e)}if(!v.driver)v.driver=a;seatBrain(c);cars.push(c);c.mode='rail';c.calm=0;c.panic=0;toDyn(c,'recover');return true};

  /* ---------- reactions ---------- */
  function shock(c,other,imp,actor){const v=c.v;c.hits++;const byP=other&&other===G.player.vehicle||actor===G.player;c.hitBy=byP?G.player:null;c.hard=imp;c.calm=c.mode==='dyn'?Math.max(c.calm,c.dynT+.6):1.1+Math.random();c.slow=2;
    if(byP)c.temper=Math.min(1,c.temper+.12);if(c.mode!=='dyn'){c.mode='rail';toDyn(c,'hit')}honk(c,.6,'angry')}
  // the physics module moved the car away from where the rail put it => it was hit
  const shoved=c=>{const v=c.v;return (v.pos.x-c.wx)**2+(v.pos.z-c.wz)**2>.05||Math.abs(wrap(v.yaw-c.wyaw))>.12};
  T.panic=(pos,r=40,source)=>{for(let i=cars.length-1;i>=0;i--){const c=cars[i],v=c.v,d=Math.hypot(v.pos.x-pos.x,v.pos.z-pos.z);if(d>r||!c.hasDriver||c.siren)continue;const first=!c.panic;c.panic=Math.max(c.panic,7+Math.random()*7);c.haltAt=-1;c.halt=0;c.yield=false;if(!first)continue;
      const front=(pos.x-v.pos.x)*Math.sin(v.yaw)+(pos.z-v.pos.z)*Math.cos(v.yaw)>0;honk(c,.4,'panic');if(c.mode!=='rail')continue;
      if(d<16&&c.temper>.9&&source===G.player){c.calm=0;toDyn(c,'ram')}
      else if(d<20&&c.spd<2&&(c.gap<4||Math.random()<.35))leave(c,'flee',source||null);
      else if(front&&d<32&&!c.m&&c.res<0)startU(c)}};
  /** Send a car to a place: {model,x,z,siren,onArrive(car,vehicle)}. The car waits there until T.resume(car). */
  T.dispatch=o=>{const p=G.player.pos,g=city.nearestEdge(o.x,o.z);for(let k=0;k<24;k++){const a=Math.random()*6.283,r=85+Math.random()*70,q=city.nearestEdge(o.x+Math.sin(a)*r,o.z+Math.cos(a)*r),e=q.edge;const lo=L.across(nodes[e.a],e)+7,hi=e.len-L.across(nodes[e.b],e)-13;const ta=clamp(q.t,lo,hi),D=city.edgePoint(e,ta,0,Q),fw=D.dx*(o.x-D.x)+D.dz*(o.z-D.z)>0,from=fw?e.a:e.b,t=fw?ta:e.len-ta;city.lanePoint(e,from,t,0,P);
      if(Math.hypot(P.x-p.x,P.z-p.z)<50||eye.seen(P.x,P.z)||!free(P.x,P.z,8))continue;const v=G.vehicles.spawn(o.model,P.x,P.z,P.yaw,{role:'service'});if(!v)return null;const c=mk(v,e,from,0,t);v._tr=c;v.kinematic=true;v.engineOn=true;c.dest={x:o.x,z:o.z,e:g.edge,t:g.t};c.onArrive=o.onArrive;c.siren=!!o.siren;if(v.controls)v.controls.siren=c.siren;plan(c);c.v0=limit(c);c.spd=c.v0*.8;cars.push(c);place(c,0);return c}return null};
  T.resume=c=>{if(!c||c.gone)return;c.dest=null;c.arrived=false;c.halt=0;c.siren=false;if(c.v.controls)c.v.controls.siren=false;c.block=0;if(!c.m)plan(c)};
  T.clear=(x,z,r=20)=>{for(let i=cars.length-1;i>=0;i--){const v=cars[i].v;if((v.pos.x-x)**2+(v.pos.z-z)**2<r*r)kill(cars[i])}
    for(let i=parked.length-1;i>=0;i--){const q=parked[i];if((q.v.pos.x-x)**2+(q.v.pos.z-z)**2<r*r)unpark(i,true,60)}
    for(let i=loose.length-1;i>=0;i--){const v=loose[i].v;if((v.pos.x-x)**2+(v.pos.z-z)**2<r*r&&v!==G.player.vehicle&&!v.persistent){loose.splice(i,1);G.vehicles.remove(v)}}};
  T.carOf=v=>v&&v._tr||null;T.exitDriver=(v,state='flee',target)=>v._tr?leave(v._tr,state,target):null;
  T.release=v=>{if(v&&v._tr)release(v._tr)};
  T.eject=v=>{const c=v&&v._tr;return c?leave(c,'flee',G.player):null};   // carjacking without a visible driver
  // block a road with standing cars (missions): returns the vehicles
  T.roadblock=(x,z,models=['van','truck'])=>{const q=city.nearestEdge(x,z),e=q.edge,out=[];T.clear(x,z,18);city.lanePoint(e,e.a,q.t,0,P);const yaw=P.yaw+Math.PI/2,n=Math.max(2,Math.round(e.w/5.5));for(let i=0;i<n;i++){const o=(i+.5)/n*e.w-e.w/2,D=city.edgePoint(e,q.t,o,Q);const v=G.vehicles.spawn(models[i%models.length],D.x,D.z,yaw,{role:'roadblock',persistent:true});if(v)out.push(v)}return out};

  /* ---------- parked cars ---------- */
  function park(near){const n=spots.length,p=G.player.pos;for(let k=0;k<90;k++){const s=spots[scanSpot=(scanSpot+1)%n];if(s.v||s.until>G.time)continue;const d=Math.hypot(s.x-p.x,s.z-p.z);if(d>105||d<(near?6:18))continue;if(!near&&eye.seen(s.x,s.z,14))continue;if(!free(s.x,s.z,3.2))continue;
      const di=city.districtAt(s.x,s.z);let id=null;for(let q=0;q<5&&(!id||/bus|truck|limo|ambulance|taxi|van/.test(id));q++)id=model(di);if(!id||/bus|truck|limo/.test(id))continue;
      const v=G.vehicles.spawn(id,s.x,s.z,s.yaw,{paint:paint(di,id),role:'parked'});if(!v)return false;const h=hash(scanSpot,G.state.d.day|0,5),rich=di==='sonnenberg'||di==='downtown'||di==='neon';v.locked=h<(rich?.6:.35);v.alarm=/sport|coupe|suv|limo/.test(id)?Math.random()<.65:Math.random()<.2;v.engineOn=false;v._park=scanSpot;zero(v);s.v=v;parked.push({v,s,x:v.pos.x,z:v.pos.z});return true}return false}
  function unpark(i,del,cool=0){const q=parked[i];parked.splice(i,1);q.s.v=null;q.s.until=G.time+cool;q.v._park=undefined;if(del)try{G.vehicles.remove(q.v)}catch(e){console.error(e)}else loose.push({v:q.v,t:0})}
  const alarms=[];
  T.alarm=(v,secs=14)=>{if(v.alarmUntil>G.time)return;v.alarmUntil=G.time+secs;let s=null;try{s=G.audio.loop('alarm',{pos:v.pos,vol:.7})}catch{}alarms.push({v,s});G.peds?.notice?.(v.pos,26,'alarm')};

  /* ---------- events ---------- */
  const offPlayer=e=>{const v=e&&e.vehicle;if(!v)return;const c=v._tr;if(c){ // carjacked
      const a=c.driver;c.hasDriver=false;alight(c);if(a){c.driver=null;a.traffic=null;if(!a.vehicle||a.vehicle!==v)G.peds?.adopt?.(a,!a.dead&&c.temper>.82?'fight':'flee',G.player,null);else{const cc=c;cc.hasDriver=true;cc.driver=a;exitDriver(cc,'flee',G.player)}}
      else{c.hasDriver=true;exitDriver(c,c.temper>.82?'fight':'flee',G.player)}
      forget(c);v._tr=null;v.kinematic=false;if(!loose.some(l=>l.v===v))loose.push({v,t:0});}
    else if(v._park!==undefined){const i=parked.findIndex(q=>q.v===v);if(i>=0)unpark(i,false,240);if(v.alarm){v.alarm=false;T.alarm(v)}}
    if(v.controls)v.controls.handbrake=0};
  T.init=()=>{G.bus.on('enterVehicle',offPlayer);
    G.bus.on('vehicleHit',e=>{const v=e&&e.vehicle;if(!v)return;const imp=e.impulse||0;const kick=(x,o)=>{if(!x)return;const c=x._tr;if(c&&imp>1.2&&!(o&&o._tr&&o._tr.mode==='rail'&&imp<3))shock(c,o,imp,e.actor);if(x._park!==undefined&&x.alarm&&imp>2.5)T.alarm(x)};kick(v,e.other);if(e.other&&e.other.pos)kick(e.other,v)});
    G.bus.on('vehicleDestroyed',e=>{const c=e&&e.vehicle&&e.vehicle._tr;if(c){dropDriver(c);release(c)}});
    G.bus.on('actorDied',e=>{const c=e&&e.actor&&e.actor.traffic;if(c&&!c.gone){alight(c);c.driver=null;c.hasDriver=false;release(c)}})};
  T.onStart=()=>{for(let i=cars.length-1;i>=0;i--)kill(cars[i]);for(let i=parked.length-1;i>=0;i--)unpark(i,true);for(let i=loose.length-1;i>=0;i--){const v=loose[i].v;if(!v.persistent&&v!==G.player.vehicle)G.vehicles.remove(v)}loose.length=0;fill=1.2;burst=3};

  T.update=dt=>{const p=G.player&&G.player.pos;if(!p||!T.enabled||!G.vehicles.spawn)return;hornGap-=dt;
    for(let i=alarms.length-1;i>=0;i--){const a=alarms[i];if(a.v.alarmUntil<G.time||a.v.wrecked){try{a.s&&a.s.stop()}catch{}alarms.splice(i,1)}}
    if(p.x>2400)return;                                        // player is in an interior: the street is frozen
    if(Math.hypot(p.x-lastPX,p.z-lastPZ)>60){fill=1;burst=3}lastPX=p.x;lastPZ=p.z;fill=Math.max(0,fill-dt);
    if((tSiren-=dt)<0){tSiren=.4;sirens.length=0;for(const v of G.vehicles.list)if(v.controls&&v.controls.siren&&(Math.abs(v.speed||0)>3||v===G.player.vehicle))sirens.push(v)}
    // population
    if((tSpawn-=dt)<0||fill>0){tSpawn=.22;const want=targetMoving();if(burst>0&&--burst<2)for(let i=0;i<14&&cars.length<want;i++)spawnCar(true);else if(cars.length<want)spawnCar(fill>0);
      const sp=G.player.vehicle?Math.abs(G.player.vehicle.speed||0):0,far=sp>14?165:140;
      for(let i=cars.length-1;i>=0;i--){const c=cars[i],v=c.v,d=Math.hypot(v.pos.x-p.x,v.pos.z-p.z);if(d>250||v.wrecked&&d>90||(d>far||cars.length>want+2&&d>80)&&!eye.seen(v.pos.x,v.pos.z))kill(c)}}
    if((tPark-=dt)<0||fill>0){tPark=.3;const want=Math.round(PARKED[tier()]*clamp(T.density,.2,1));for(let i=fill>0?5:1;i>0&&parked.length<want;i--)park(fill>0);
      for(let i=parked.length-1;i>=0;i--){const q=parked[i],d=Math.hypot(q.v.pos.x-p.x,q.v.pos.z-p.z);if((q.v.pos.x-q.x)**2+(q.v.pos.z-q.z)**2>2.2||q.v.wrecked)unpark(i,false,120);else if(d>165||d>115&&!eye.seen(q.v.pos.x,q.v.pos.z))unpark(i,true)}
      for(let i=loose.length-1;i>=0;i--){const l=loose[i],v=l.v;if(!G.vehicles.list.includes(v)||v.persistent||v.owner==='player'){loose.splice(i,1);continue}if(v===G.player.vehicle||v.driver){l.t=0;continue}l.t+=.3;const d=Math.hypot(v.pos.x-p.x,v.pos.z-p.z),recent=G.player.lastVehicle===v;
        if((d>(recent?260:120)||l.t>(recent?1e9:40)&&d>45||l.t>25&&onLane(v)&&d>28&&!recent)&&!eye.seen(v.pos.x,v.pos.z)){if(l.a&&l.a.homeCar)l.a.homeCar=null;loose.splice(i,1);G.vehicles.remove(v)}}}
    // drivers
    for(let i=cars.length-1;i>=0;i--){const c=cars[i];if(!c||c.gone)continue;const v=c.v;c.hornT-=dt;if(c.panic>0)c.panic=Math.max(0,c.panic-dt);if(v.wrecked){dropDriver(c);release(c);continue}
      if(c.driver&&c.driver.dead){alight(c);c.driver=null;c.hasDriver=false;release(c);continue}
      if(c.mode==='rail'){if(shoved(c)){shock(c,G.player.vehicle&&near2(c,9)?G.player.vehicle:null,3);continue}
        c.think-=dt;if(c.think<=0){const e=.13+(near2(c,70)?0:.12);thinkCar(c,e-Math.min(0,c.think));c.think=e;if(c.gone||c.mode!=='rail')continue}stepRail(c,dt)}
      else if(c.mode==='uturn'){if(shoved(c))shock(c,null,3);else stepU(c,dt)}
      else stepDyn(c,dt)}};
  const onLane=v=>{const q=city.nearestEdge(v.pos.x,v.pos.z);return q.dist<q.edge.w/2-1.6};
  T.debug=()=>cars.map(c=>({id:c.id,m:c.v.model,mode:c.mode,x:+c.v.pos.x.toFixed(1),z:+c.v.pos.z.toFixed(1),spd:+c.spd.toFixed(1),block:+c.block.toFixed(1),held:+(c.held||0).toFixed(1),wait:c.wait,gap:+c.gap.toFixed(1),stop:+c.stopGap.toFixed(1),obs:c.obsKind,res:c.res,inM:!!c.m}));
  return T}
