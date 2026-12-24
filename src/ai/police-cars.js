// Police vehicles: spawning, road-graph pursuit, tactics (follow, tyre shots, PIT, ram, box-in), patrol, search, unstuck.
import {clamp,wrap,dist2} from '../core/util.js';
import {inView,pick,LINES} from './police-data.js';
const LP={},T={x:0,z:0};
// All knowledge about how controls behave lives here (input convention: steer +1 = right, throttle 0..1, brake reverses once stopped).
const ctl=(v,s,t,b=0,h=false)=>{const c=v.controls;c.steer=clamp(s,-1,1);c.throttle=t;c.brake=b;c.handbrake=h};
export const hold=v=>ctl(v,0,0,0,true);
const alive=a=>a&&!a.dead&&!a.removed;

export default function createCars(G,S){
  const units=[];let nid=1;
  const C={units};

  /* ---------- spawning ---------- */
  C.spawn=(o)=>{const v=G.vehicles.spawn(o.model,o.x,o.z,o.yaw,{role:'police',persistent:true,owner:'police'});if(!v)return null;
    const u={id:nid++,v,crew:[],state:o.state||'respond',path:null,pi:0,pathT:0,stuckT:0,revT:0,revS:1,fails:0,tac:'follow',tacT:0,avoid:0,slow:1,scanT:Math.random()*.15,blockT:0,off:1.9,goal:{x:o.x,z:o.z,t:0},edge:null,node:-1,age:0,leaveT:0,ramT:0,swat:!!o.swat,hidT:0,slot:0};
    units.push(u);const n=Math.max(1,o.crew??2);
    for(let i=0;i<n;i++){const c=S.cops.spawn({x:o.x,z:o.z,yaw:o.yaw,swat:o.swat,weapon:o.weapons?pick(o.weapons):'pistol',unit:u,seat:i});if(!c)break;c.a.sitIn?.(v,i);c.state='seated'}
    // crossfire between officers must not blow up their own cover
    const hurt=v.damage;v.damage=(n,src={})=>src.by?.faction==='police'&&G.player.vehicle!==v?0:hurt.call(v,n,src);
    v.locked=false;v.engineOn=true;return u};
  C.remove=(u,crew=true)=>{const i=units.indexOf(u);if(i<0)return;units.splice(i,1);if(crew)for(const c of [...u.crew])S.cops.remove(c);else for(const c of u.crew)c.unit=null;u.crew.length=0;
    const v=u.v;if(v&&G.vehicles.list.includes(v)&&G.player.vehicle!==v)G.vehicles.remove(v)};
  /** Hand the vehicle back to the world (stolen by the player or wrecked): the crew goes on foot. */
  C.release=u=>{const i=units.indexOf(u);if(i<0)return;units.splice(i,1);u.v.persistent=false;if(G.player.vehicle!==u.v)S.wrecks.push({v:u.v,t:0});u.v.controls.siren=false;for(const c of u.crew){c.unit=null;if(alive(c.a)&&c.a.vehicle)c.a.leaveVehicle?.();if(c.state==='seated'||c.state==='remount')c.state='engage'}u.crew.length=0};

  /** A lane point on the road graph, rmin..rmax from (x,z), hidden from the camera, facing the target. */
  C.roadPoint=(x,z,rmin,rmax,{ahead=null,hidden=true}={})=>{const ci=G.city;let best=null,bs=-1e9;
    for(let k=0;k<26;k++){const a=Math.random()*Math.PI*2,r=rmin+(rmax-rmin)*Math.random(),q=ci.nearestEdge(x+Math.sin(a)*r,z+Math.cos(a)*r),e=q.edge;/* always on a road or a bridge deck, never in water */
      const A=ci.nodes[e.a],B=ci.nodes[e.b],t=clamp(q.t,14,e.len-14);const toB=(B.x-A.x)*(x-A.x)+(B.z-A.z)*(z-A.z)>t*e.len;const from=toB?e.a:e.b;
      ci.lanePoint(e,from,toB?t:e.len-t,0,LP);const d=dist2(LP.x,LP.z,x,z);if(d<rmin*.8||d>rmax*1.35)continue;
      const y=G.collision.groundAt(LP.x,LP.z);if(hidden&&inView(G,LP.x,y+1,LP.z,35))continue;if(busy(LP.x,LP.z,8))continue;
      let s=Math.random()*20-Math.abs(d-(rmin+rmax)/2)*.1;if(ahead){const l=Math.hypot(ahead.x,ahead.z)||1;s+=30*((LP.x-x)*ahead.x+(LP.z-z)*ahead.z)/(d*l)}
      if(s>bs){bs=s;best={x:LP.x,z:LP.z,yaw:LP.yaw,edge:e,from,t:toB?t:e.len-t}}}
    return best};
  const busy=(x,z,r)=>{for(const o of G.vehicles.list)if(dist2(o.pos.x,o.pos.z,x,z)<r)return true;return false};C.busy=busy;

  // open water (bridge decks count as ground)
  const wet=(x,z)=>x<2900&&G.collision.groundAt(x,z)<G.city.SEA+.35;C.wet=wet;

  /* ---------- low level driving ---------- */
  // Steer towards (tx,tz) and hold speed vt. Handles avoidance, reversing out and tight turns.
  function drive(u,tx,tz,vt,dt,o){const v=u.v,sp=v.speed;scan(u,dt,o&&o.ignore);
    if(u.revT>0){u.revT-=dt;ctl(v,u.revS,0,1);if(u.revT<=0)u.stuckT=0;return}
    let dx=tx-v.pos.x,dz=tz-v.pos.z;if(u.avoid){const l=Math.hypot(dx,dz)||1;const px=-dz/l,pz=dx/l;/* right-hand side */dx=dx/l*Math.max(l,9)+px*u.avoid;dz=dz/l*Math.max(l,9)+pz*u.avoid}
    const err=wrap(Math.atan2(dx,dz)-v.yaw),ae=Math.abs(err);
    vt*=u.slow;if(ae>.35)vt=Math.min(vt,Math.max(5.5,26*(1-ae/1.7)));
    // target behind and no room: reverse with opposite lock for a three-point turn
    if(ae>2.1&&Math.abs(sp)<3&&vt>1&&Math.hypot(dx,dz)<14){u.revT=1.1;u.revS=err>0?1:-1;return}
    // never follow anyone into the river
    {const l=6+Math.max(0,sp)*.9,s=Math.sin(v.yaw),c=Math.cos(v.yaw);if(sp>2&&wet(v.pos.x+s*l,v.pos.z+c*l))vt=Math.min(vt,2.5);if(sp>-1&&wet(v.pos.x+s*(v.hz+1.6),v.pos.z+c*(v.hz+1.6))){u.revT=1.4;u.revS=err>0?1:-1;return}}
    const s=clamp(-err*(sp>18?1.5:2.3),-1,1);let th=0,br=0;
    if(sp>vt+1.5)br=clamp((sp-vt)/7,.15,1);else if(sp<vt)th=clamp((vt-sp)/4+.25,0,1);
    ctl(v,s,th,br,ae>1.1&&sp>11);if(vt<.4&&Math.abs(sp)<1.2){hold(v);u.stuckT=0;return}
    if(th>.3&&Math.abs(sp)<1.1){u.stuckT+=dt;if(u.stuckT>1.4){u.revT=1+Math.random()*.7;u.revS=err>0?1:-1;if(u.fails%2)u.revS*=-1;u.fails++;u.avoid=0}}else{u.stuckT=Math.max(0,u.stuckT-dt);if(sp>7)u.fails=Math.max(0,u.fails-dt*.4)}}

  // ~7 Hz look-ahead for vehicles and static boxes in the lane of travel
  function scan(u,dt,ignore){if((u.scanT-=dt)>0)return;u.scanT=.14;const v=u.v,s=Math.sin(v.yaw),c=Math.cos(v.yaw),sp=Math.max(0,v.speed),L=7+sp*1;let bf=1e9,bl=0,bs=0,bw=0;
    for(const o of G.vehicles.list){if(o===v||o===ignore)continue;const dx=o.pos.x-v.pos.x,dz=o.pos.z-v.pos.z;if(dx*dx+dz*dz>L*L+40)continue;const f=dx*s+dz*c,l=-dx*c+dz*s;const w=v.hx+(o.hx||1)+.7;if(f<0||f>L||Math.abs(l)>w+.3||f>=bf)continue;bf=f;bl=l;bw=w;bs=(o.vel?o.vel.x*s+o.vel.z*c:0)}
    if(bf<1e8){u.avoid=(bl>0?-1:1)*(bw+.9-Math.abs(bl)+.6)*clamp(1.6-bf/L,.6,1.6);u.slow=bf<7&&sp>bs+4?.45:bf<L*.5&&sp>bs+9?.7:1}else{u.avoid=0;u.slow=1;
      // static obstacles: two whiskers
      const y=v.pos.y+.7,wl=5+sp*.55;let hl=0,hr=0;for(const sd of [-1,1]){const ox=v.pos.x-c*sd*v.hx*.8,oz=v.pos.z+s*sd*v.hx*.8;const h=G.collision.raycast(ox,y,oz,s,0,c,wl+v.hz);if(h&&h.box&&h.t>v.hz*.5)(sd<0?hl=1/h.t:hr=1/h.t)}
      if(hl||hr){u.avoid=hl>hr?2.6:-2.6;if(hl&&hr&&Math.max(hl,hr)>1/(v.hz+4))u.slow=.5}}}

  // Follow the road graph to a goal. Returns false once close to the end.
  function follow(u,gx,gz,vt,dt,o){const v=u.v;u.pathT-=dt;if(!u.path||u.pathT<=0){u.path=G.city.path(v.pos.x,v.pos.z,gx,gz);u.pi=0;u.pathT=1.6+Math.random()*.8;if(u.path.length>1&&dist2(u.path[0].x,u.path[0].z,u.path[1].x,u.path[1].z)<4)u.pi=Math.min(1,u.path.length-2)}
    const p=u.path;let i=Math.min(u.pi,p.length-2);const sp=Math.max(0,v.speed);let A=p[i],B=p[i+1],len=dist2(A.x,A.z,B.x,B.z)||.001,dx=(B.x-A.x)/len,dz=(B.z-A.z)/len,t=(v.pos.x-A.x)*dx+(v.pos.z-A.z)*dz,rem=len-t;
    while(i<p.length-2&&rem<7+sp*.28){i++;u.pi=i;A=p[i];B=p[i+1];len=dist2(A.x,A.z,B.x,B.z)||.001;dx=(B.x-A.x)/len;dz=(B.z-A.z)/len;t=(v.pos.x-A.x)*dx+(v.pos.z-A.z)*dz;rem=len-t}
    const last=i>=p.length-2;const ta=clamp(Math.max(0,t)+6+sp*.6,0,len);const off=u.off;T.x=A.x+dx*ta-dz*off;T.z=A.z+dz*ta+dx*off;
    if(!last){const N=p[i+2],nl=dist2(B.x,B.z,N.x,N.z)||1,turn=Math.abs(wrap(Math.atan2(N.x-B.x,N.z-B.z)-Math.atan2(dx,dz)));if(turn>.4)vt=Math.min(vt,Math.sqrt(11*11+2*7.5*Math.max(0,rem-9)))}
    drive(u,T.x,T.z,vt,dt,o);return !(last&&rem<10)}

  /* ---------- behaviours ---------- */
  const topMs=id=>{const m=G.vehicles.models?.[id];return m?(m.kmh?m.kmh/3.6:m.topSpeed||46):46};
  const topOf=u=>Math.max(24,topMs(u.v.model));
  function chase(u,dt){const v=u.v,P=G.player,t=S.target,d=dist2(v.pos.x,v.pos.z,t.x,t.z),pv=S.inside?null:P.vehicle;
    const ps=Math.hypot(t.vx,t.vz);u.tacT-=dt;const close=d<55&&(u.clear||d<16&&!wet(t.x,t.z)||u.los&&!wet((v.pos.x+t.x)/2,(v.pos.z+t.z)/2)&&!wet(t.x,t.z));const lvl=S.stars;const top=Math.min(topOf(u),lvl<=1?26:lvl===2?33:44);
    if(!close){const lead=clamp(d/40,0,2.2);if(!follow(u,t.x+t.vx*lead,t.z+t.vz*lead,d>90?top:Math.min(top,Math.max(17,ps+12)),dt)&&ps<9&&d<75){/* end of the road: target is in a yard, a park or in the water */hold(v);if(Math.abs(v.speed)<2)C.dismount(u);else ctl(v,0,0,1,true)}return}
    u.path=null;
    if(!pv||ps<1.6){ // on foot, or stopped: pull up at a slot around the target and get out
      const stopR=pv?6.5+u.slot%2*2:lvl>=3?15:10;const a=u.slotA??(u.slotA=Math.atan2(v.pos.x-t.x,v.pos.z-t.z)+(u.slot%2?.5:-.5)*Math.min(1,u.slot));const tx=t.x+Math.sin(a)*stopR,tz=t.z+Math.cos(a)*stopR,dd=dist2(v.pos.x,v.pos.z,tx,tz);
      if(d<stopR+5||dd<4||u.fails>2){hold(v);if(Math.abs(v.speed)<2)C.dismount(u);else ctl(v,0,0,1,true)}else drive(u,tx,tz,Math.min(top,Math.sqrt(2*6*Math.max(0,dd-1))+1),dt,NOIGN);return}
    u.slotA=null;const f={x:t.vx/ps,z:t.vz/ps},dx=v.pos.x-t.x,dz=v.pos.z-t.z,lon=dx*f.x+dz*f.z,lat=-dx*f.z+dz*f.x; // lat + = right of the player
    const hz=pv.hz||2.2,hx=pv.hx||1;if(u.tacT<=0){u.tacT=1.5+Math.random();u.tac=lvl<=1?'follow':lvl===2?(u.slot===0?'follow':'flank'):u.slot===0?'pit':u.slot===1?'front':u.slot%2?'ram':'pit'}
    let side=lat>=0?1:-1,ax,az,vt;
    if(u.ramT>0){u.ramT-=dt;ax=t.x-f.x*4;az=t.z-f.z*4;vt=ps-2}
    else if(u.tac==='follow'){const g=hz+v.hz+(lvl<=1?5:3);ax=t.x-f.x*g*.4;az=t.z-f.z*g*.4;vt=ps+clamp((-lon-g)*.7,-6,14)}
    else if(u.tac==='flank'){ax=t.x+f.x*3-f.z*side*(hx+v.hx+1.3);az=t.z+f.z*3+f.x*side*(hx+v.hx+1.3);vt=ps+clamp((-lon+1)*.8,-5,13)}
    else if(u.tac==='pit'){ // nose level with the rear quarter, then turn in
      const al=-lon-(hz*.6+v.hz*.8);if(Math.abs(al)<2.2&&Math.abs(lat)<hx+v.hx+1.6){ax=t.x+f.x*2+f.z*side*2.5;az=t.z+f.z*2-f.x*side*2.5;vt=ps+6;if(Math.abs(lat)<hx+v.hx+.25){u.pitT=(u.pitT||0)+dt;if(u.pitT>.7){u.pitT=0;u.ramT=2.2;u.tacT=0}}}
      else{ax=t.x-f.x*hz*.4-f.z*side*(hx+v.hx+.5);az=t.z-f.z*hz*.4+f.x*side*(hx+v.hx+.5);vt=ps+clamp(al*.9,-5,15)}}
    else if(u.tac==='front'){ // overtake, then brake in front
      if(lon>hz+v.hz+1&&Math.abs(lat)<2.5){ax=t.x+f.x*20;az=t.z+f.z*20;vt=ps*.45}else{ax=t.x+f.x*9-f.z*side*(hx+v.hx+1.1)*(lon>hz+v.hz?0:1);az=t.z+f.z*9+f.x*side*(hx+v.hx+1.1)*(lon>hz+v.hz?0:1);vt=ps+13}}
    else{ax=t.x+t.vx*.35;az=t.z+t.vz*.35;vt=ps+10;if(d<hz+v.hz+.4){u.ramT=1.1}}
    if(!u.clear&&lon<-12){follow(u,t.x+t.vx*.6,t.z+t.vz*.6,Math.min(top,Math.max(16,ps+8)),dt,{ignore:pv});return}
    // aim point must stay ahead of the car
    const s=Math.sin(v.yaw),c=Math.cos(v.yaw);if((ax-v.pos.x)*s+(az-v.pos.z)*c<3&&d<14){ax+=f.x*8;az+=f.z*8}
    PV.ignore=pv;drive(u,ax,az,Math.min(top,Math.max(0,vt)),dt,PV)}
  const NOIGN={ignore:null},PV={ignore:null};

  function search(u,dt){const s=S.search;if(!s){patrol(u,dt);return}const v=u.v,g=u.goal;if(u.sid!==S.searchId&&(u.slot<2||units.length<3)){/* first the spot where the suspect was last seen */if(u.sidG!==S.searchId){u.sidG=S.searchId;g.x=s.x;g.z=s.z;g.t=30;u.path=null}g.t-=dt;if(dist2(v.pos.x,v.pos.z,s.x,s.z)<13||g.t<=0||dist2(v.pos.x,v.pos.z,s.x,s.z)<30&&u.path&&u.pi>=u.path.length-2&&g.t<24){u.sid=S.searchId;g.t=0}}g.t-=dt;if(g.t<=0||dist2(v.pos.x,v.pos.z,g.x,g.z)<14){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*s.r;const q=G.city.nearestEdge(s.x+Math.sin(a)*r,s.z+Math.cos(a)*r),A=G.city.edgePoint(q.edge,q.t);g.x=A.x;g.z=A.z;g.t=14;u.path=null}
    follow(u,g.x,g.z,u.sid!==S.searchId&&dist2(v.pos.x,v.pos.z,s.x,s.z)>45?25:dist2(v.pos.x,v.pos.z,s.x,s.z)>s.r+40?30:12,dt)}

  // calm lane driving along the graph, stops at red lights
  function patrol(u,dt,fast){const ci=G.city,v=u.v;if(!u.edge){const q=ci.nearestEdge(v.pos.x,v.pos.z);u.edge=q.edge;const D=ci.edgePoint(q.edge,q.t);u.node=D.dx*Math.sin(v.yaw)+D.dz*Math.cos(v.yaw)>=0?q.edge.a:q.edge.b}
    let e=u.edge,A=ci.nodes[u.node],o=ci.other(e,u.node),B=ci.nodes[o],dx=(B.x-A.x)/e.len,dz=(B.z-A.z)/e.len,t=(v.pos.x-A.x)*dx+(v.pos.z-A.z)*dz;if(e.pts){const q=ci.nearestEdge(v.pos.x,v.pos.z);if(q.edge===e)t=u.node===e.a?q.t:e.len-q.t}   // curved road: metres along the bend
    const rem=e.len-t,sp=Math.max(0,v.speed);
    if(rem<ci.mouth(B,e)+5){let n=null,k=0;for(const id of B.edges){if(id===e.id||ci.edges[id].dirt)continue;if(Math.random()<1/++k)n=ci.edges[id]}u.edge=n||e;u.node=o;u.turn=2.4;return patrolStep(u,dt,sp,fast)}
    if(u.turn>0)u.turn-=dt;let vt=fast?17:10.5;if(u.turn>0)vt=6.5;const stop=rem-ci.mouth(B,e)-4.5;if(!fast&&stop<24&&stop>-1&&ci.signal(B,e.axis,G.time,e)!=='g')vt=Math.min(vt,Math.sqrt(Math.max(0,2*4*(stop-1))));
    ci.lanePoint(e,u.node,clamp(t+7+sp*.6,0,e.len),0,LP);drive(u,LP.x,LP.z,vt,dt);if(u.slow<1&&!fast)v.controls.throttle*=.3}
  function patrolStep(u,dt,sp){const e=u.edge,ci=G.city;ci.lanePoint(e,u.node,16,0,LP);drive(u,LP.x,LP.z,7,dt)}

  C.dismount=u=>{if(u.state==='onfoot')return;hold(u.v);u.state='onfoot';u.outT=0;let said=false;for(const c of u.crew)if(alive(c.a)){if(c.a.vehicle)c.a.leaveVehicle?.();c.state='engage';c.react=.5+Math.random()*.6;c.cover=null;if(!said){said=true;S.shout(c,S.lethal()?(u.swat?'swat':'combat'):(G.player.vehicle?'car':'arrest'))}}};
  C.remount=u=>{u.state='remount';u.outT=0;let one=null;
    // pull the dead out of the seats and make sure somebody living drives
    for(const a of [...(u.v.occupants||[])])if(a&&a.dead)a.leaveVehicle?.({silent:true});const l=u.crew.filter(c=>alive(c.a));if(l.length&&!l.some(c=>c.seat===0)){l[0].seat=0}
for(const c of u.crew)if(alive(c.a)){c.state='remount';one=c}if(one)S.shout(one,'back')};

  /* ---------- per frame ---------- */
  let losI=0;
  C.update=dt=>{const P=G.player,t=S.target;
    // slots: 0 = closest to the player
    if((C._st=(C._st||0)-dt)<=0){C._st=.5;let n=0;for(const u of units)u._d=dist2(u.v.pos.x,u.v.pos.z,t.x,t.z);const act=units.filter(u=>u.state==='respond').sort((a,b)=>a._d-b._d);for(const u of act)u.slot=n++}
    if(units.length&&S.stars>0&&!S.inside){const u=units[losI++%units.length];const v=u.v;if(u._d<130){u.los=S.canSee(v.pos.x,v.pos.y+1.3,v.pos.z,Math.sin(v.yaw),Math.cos(v.yaw),75,u.hasDriver);u.clear=u.los&&roadClear(v,t)}else u.los=u.clear=false}else if(S.inside)for(const u of units)u.los=u.clear=false;
    for(let i=units.length-1;i>=0;i--){const u=units[i],v=u.v;u.age+=dt;
      if(!Number.isFinite(v.pos.x)||!G.vehicles.list.includes(v)){C.remove(u);continue}
      let live=0,drv=null,seated=0;for(const c of u.crew)if(alive(c.a)){live++;if(c.a.vehicle===v){seated++;if(c.seat===0)drv=c}}u.hasDriver=!!drv;
      if(P.vehicle===v||(v.driver&&v.driver.kind!=='cop'&&v.driver.kind!==undefined&&u.state!=='remount')){const mine=P.vehicle===v;C.release(u);if(mine&&S.onCarStolen)S.onCarStolen();continue}
      if(v.wrecked||(v.health!==undefined&&v.health<=0)){C.release(u);continue}
      const d=dist2(v.pos.x,v.pos.z,t.x,t.z),moving=u.state==='respond'||u.state==='patrol'||u.state==='leave';
      if(!live){hold(v);v.controls.siren=false;v.persistent=false;if(d>70&&(u.hidT+=dt)>2&&!inView(G,v.pos.x,v.pos.y+1,v.pos.z,40)){C.remove(u);continue}if(u.age>1e4)C.remove(u);continue}
      v.controls.siren=S.stars>0&&u.state!=='patrol'&&u.state!=='leave'&&(!S.hidden||S.stars>2)||!!u.npc;
      if(moving&&!drv){ // driver shot at the wheel: someone else takes over or everyone gets out
        C.dismount(u)}
      if(u.state==='respond'){if(S.stars===0){u.state=u.npc?'respond':'leave'}if(u.npc)npcRun(u,dt);else if(S.stars===0)patrol(u,dt);else if(S.hidden&&!u.los)search(u,dt);else if(S.inside){if(d>24)follow(u,t.x,t.z,Math.min(28,8+d*.35),dt);else{ctl(v,0,0,1,true);if(Math.abs(v.speed)<2)C.dismount(u)}}else chase(u,dt)}
      else if(u.state==='patrol'){if(S.stars>0&&!S.hidden)u.state='respond';else patrol(u,dt)}
      else if(u.state==='leave'){u.leaveT+=dt;patrol(u,dt);if(u.leaveT>4&&(d>60&&!inView(G,v.pos.x,v.pos.y+1,v.pos.z,40)||d>220)){C.remove(u);continue}}
      else if(u.state==='onfoot'){hold(v);u.outT+=dt;const fled=!S.inside&&u.outT>2&&(P.vehicle&&Math.hypot(t.vx,t.vz)>5&&d>26||d>70);if(S.stars===0&&!u.npc||fled||S.hidden&&u.outT>16||u.npc&&u.outT>4&&!S.npcTarget)C.remount(u)}
      else if(u.state==='remount'){hold(v);u.outT+=dt;if(drv&&(seated===live||u.outT>9)||u.outT>14){for(const c of u.crew)if(alive(c.a)&&c.a.vehicle!==v){c.unit=null;c.state='engage'}u.crew=u.crew.filter(c=>c.unit===u);if(!drv&&u.crew.length){const c=u.crew[0];c.a.leaveVehicle?.();c.seat=0;c.a.sitIn?.(v,0)}if(u.crew.length){u.state=S.stars>0?'respond':'leave';u.leaveT=0;u.edge=null;u.npc=null;u.path=null}else{C.release(u);continue}}}
      else if(u.state==='block')hold(v);
      // hopelessly stuck or far behind: disappear out of sight, the dispatcher sends a new car
      if((u.fails>=5||d>(S.stars?260:240))&&u.state!=='block'){if(!inView(G,v.pos.x,v.pos.y+1,v.pos.z,30)){C.remove(u);continue}if(u.fails>=6&&d<60){u.fails=0;C.dismount(u)}}
    }};
  function npcRun(u,dt){const a=S.npcTarget,v=u.v;if(!a||a.dead){u.npc=null;u.state=S.stars?'respond':'patrol';u.edge=null;return}const d=dist2(v.pos.x,v.pos.z,a.pos.x,a.pos.z);if(d<17){ctl(v,0,0,1,true);if(Math.abs(v.speed)<2)C.dismount(u)}else follow(u,a.pos.x,a.pos.z,Math.min(26,6+d*.4),dt)}
  const RA={x:0,y:0,z:0},RB={x:0,y:0,z:0};const roadClear=(v,t)=>{RA.x=v.pos.x;RA.y=v.pos.y;RA.z=v.pos.z;RB.x=t.x;RB.y=t.y;RB.z=t.z;return !wet((v.pos.x+t.x)/2,(v.pos.z+t.z)/2)&&!wet(t.x,t.z)&&G.collision.clear(RA,RB,.7)};
  /** Free slots for fresh cars: abandoned ones first, then stragglers, never in view. */
  C.makeRoom=(want,cap)=>{for(let g=0;g<4&&units.length+want>cap;g++){let b=null,bs=-1;for(const u of units){const v=u.v,d=dist2(v.pos.x,v.pos.z,S.target.x,S.target.z);let dead=true;for(const c of u.crew)if(alive(c.a))dead=false;const s=d+(dead?500:0)+(u.state==='leave'?200:0);if(!dead&&d<(u.state==='leave'?50:95)||s<bs||inView(G,v.pos.x,v.pos.y+1,v.pos.z,25))continue;bs=s;b=u}if(!b)return false;C.remove(b)}return units.length+want<=cap};
  C.reset=()=>{for(const u of [...units])C.remove(u)};
  return C}
