// Officers on foot: foot patrol, arrest, firefights with cover, chasing, searching, returning to the car, storming interiors.
import {clamp,wrap,dist2} from '../core/util.js';
import {inView,pick,LINES,CAPS} from './police-data.js';
const alive=a=>a&&!a.dead&&!a.removed;
const RANGE={fists:1.6,bat:1.8,pistol:15,pistol2:15,revolver:15,smg:13,smg2:14,rifle:20,rifle2:20,shotgun:9,sawed:7,sniper:60};
const BURST={pistol:3,pistol2:3,revolver:2,smg:6,smg2:6,rifle:5,rifle2:5,shotgun:1};
const GAP={pistol:.38,pistol2:.38,revolver:.6,smg:.11,smg2:.1,rifle:.13,rifle2:.14,shotgun:.9};
const RUN=5.6,WALK=1.45;
export default function createCops(G,S){
  const cops=[];const K={cops};const aim={x:0,y:0,z:0},ra={x:0,y:0,z:0},rb={x:0,y:0,z:0};let shooters=0,losI=0;
  const BRAIN={police:true,update(){}};        // officers are driven from here; the marker keeps other AI away
  K.spawn=({x,z,y,yaw=0,swat=false,weapon='pistol',unit=null,seat=0,state='engage',beat=false})=>{
    if(K.living()>=K.cap()||cops.length>=16)return null;const sex=!swat&&Math.random()<.3?'f':'m';const role=swat?'swat':'cop';let look;try{look=G.characters.randomLook?.(G.city.districtAt(x,z),sex,role)}catch{}
    const a=G.actors.spawn({kind:'cop',role,look,x,z,y,yaw,health:swat?130:90,armor:swat?90:0,weapon,faction:'police'});if(!a)return null;a.brain=BRAIN;a.persistent=true;
    const c={a,unit,seat,swat,state,beat,weapon,react:.7+Math.random()*.6,burst:0,shotT:0,pause:0,los:false,dist:99,losT:0,cover:null,coverT:0,strT:0,sx:0,sz:0,hdg:null,navT:0,navS:Math.random()<.5?1:-1,px:x,pz:z,stT:0,path:null,pi:0,pathT:0,goal:{x,z,t:0},deadT:0,age:0,far:0,indoors:!!S.inside&&x>=2900,mate:null};
    cops.push(c);if(unit)unit.crew.push(c);return c};
  K.cap=()=>CAPS[clamp(G.render?.quality?.tier??1,0,3)|0].cops;
  K.living=()=>{let n=0;for(const c of cops)if(!c.a.dead)n++;return n};
  K.remove=c=>{const i=cops.indexOf(c);if(i>=0)cops.splice(i,1);if(c.unit){const j=c.unit.crew.indexOf(c);if(j>=0)c.unit.crew.splice(j,1);c.unit=null}if(G.actors.list.includes(c.a)){if(c.a.vehicle)try{c.a.leaveVehicle?.()}catch{}G.actors.remove(c.a)}};
  K.reset=()=>{for(const c of [...cops])K.remove(c)};

  /* ---------- movement ---------- */
  const free=(a,h,l)=>{if(S.cars.wet(a.pos.x+Math.sin(h)*Math.min(l,2.2),a.pos.z+Math.cos(h)*Math.min(l,2.2)))return false;ra.x=a.pos.x;ra.y=a.pos.y+.75;ra.z=a.pos.z;const r=G.collision.raycast(ra.x,ra.y,ra.z,Math.sin(h),0,Math.cos(h),l,hasBox);return !r||r.t>l-.1};const hasBox=b=>b.y1-b.y0>.3;
  const TRY=[.6,-.6,1.2,-1.2,1.9,-1.9,2.7];
  function go(c,x,z,sp,dt,face=true){const a=c.a,d=dist2(a.pos.x,a.pos.z,x,z);if(d<.35){a.move(0,0);return true}
    if((c.navT-=dt)<=0){c.navT=.18+Math.random()*.08;const h=Math.atan2(x-a.pos.x,z-a.pos.z),l=Math.min(d,3.2);c.hdg=h;if(!free(a,h,l)){c.hdg=h+Math.PI;for(const o of TRY){const t=h+o*c.navS;if(free(a,t,2.6)){c.hdg=t;c.navT=.45;break}}}}
    if((c.stT+=dt)>1){if(dist2(a.pos.x,a.pos.z,c.px,c.pz)<sp*.2){c.navS*=-1;c.hdg=Math.random()*6.283;c.navT=.6}c.stT=0;c.px=a.pos.x;c.pz=a.pos.z}
    const h=c.hdg??0;sp=Math.min(sp,d*4+.6);a.move(Math.sin(h)*sp,Math.cos(h)*sp);if(face)a.face?a.face(h):a.yaw=h;return false}
  // far target without sight: along the streets
  function route(c,x,z,sp,dt){const a=c.a,d=dist2(a.pos.x,a.pos.z,x,z);if(d<18||c.indoors){go(c,x,z,sp,dt);return d<1.5}
    if((c.pathT-=dt)<=0||!c.path){c.pathT=2.5+Math.random();c.path=G.city.path(a.pos.x,a.pos.z,x,z);c.pi=c.path.length>1&&dist2(c.path[0].x,c.path[0].z,a.pos.x,a.pos.z)<9?1:0}
    let p=c.path[Math.min(c.pi,c.path.length-1)];if(dist2(a.pos.x,a.pos.z,p.x,p.z)<7&&c.pi<c.path.length-1){c.pi++;p=c.path[c.pi]}
    if(c.pi>=c.path.length-1&&dist2(a.pos.x,a.pos.z,p.x,p.z)<7)go(c,x,z,sp,dt);else go(c,p.x,p.z,sp,dt);return false}
  const faceTo=(a,x,z)=>{const h=Math.atan2(x-a.pos.x,z-a.pos.z);a.face?a.face(h):a.yaw=h};
  const pose=(a,aiming,crouch)=>{a.aiming=aiming;a.crouch=crouch};

  /* ---------- shooting ---------- */
  // Hit chance falls with distance and target speed, rises with stars. Misses pass visibly close.
  function shoot(c,tgt,dt,{tyres=false,vehicle=null}={}){const a=c.a;if(c.pause>0){c.pause-=dt;return false}if((c.shotT-=dt)>0)return false;
    if(c.burst<=0){if(shooters>=S.maxShooters())return false;c.burst=BURST[c.weapon]||2}
    c.shotT=(GAP[c.weapon]||.4)*(1+Math.random()*.25);c.burst--;if(c.burst<=0)c.pause=Math.max(.45,1.7-S.stars*.16+Math.random()*.9);shooters++;
    const d=c.dist,sp=vehicle?Math.abs(vehicle.speed):Math.hypot(tgt.vel?.x||0,tgt.vel?.z||0);let p=clamp(.62-d*.016-sp*.028+S.stars*.025,.05,.7)*(BURST[c.weapon]>4?.22:.42);if(tgt.crouch)p*=.75;
    if(tyres&&vehicle){const s=Math.sin(vehicle.yaw),k=Math.cos(vehicle.yaw),sd=((a.pos.x-vehicle.pos.x)*-k+(a.pos.z-vehicle.pos.z)*s)>0?1:-1,fr=Math.random()<.35?1:-1;const lx=sd*(vehicle.hx*.95),lz=fr*vehicle.hz*.62;aim.x=vehicle.pos.x-k*lx+s*lz;aim.y=vehicle.pos.y+.32;aim.z=vehicle.pos.z+s*lx+k*lz;
      if(Math.random()>p*.5){aim.x-=s*(lz>0?-1:1)*.95;aim.z-=k*(lz>0?-1:1)*.95;aim.y=vehicle.pos.y+Math.random()*.25}else if(!vehicle.shootTyre)S.hitTyre(vehicle,(fr>0?0:2)+(sd>0?1:0))/* otherwise the bullet itself bursts it */}
    else{const hit=Math.random()<p;aim.x=tgt.pos.x;aim.y=tgt.pos.y+(tgt.crouch?.75:1.15)+(vehicle?.1:0);aim.z=tgt.pos.z;if(!hit){const m=.65+Math.random()*1,l=d||1,sd=Math.random()<.5?-1:1;aim.x+=(aim.z-a.pos.z)/l*m*sd;aim.z-=(tgt.pos.x-a.pos.x)/l*m*sd;aim.y+=(Math.random()-.4)*.9}}
    try{G.combat.fire(a,aim)}catch(e){if(!S.warned){S.warned=true;console.warn('police fire',e.message)}}return true}

  // A spot that puts the own car, or a building corner, between officer and target.
  function findCover(c,t){const a=c.a;let best=null,bs=1e9;const test=(x,z)=>{if(dist2(x,z,t.x,t.z)<5)return;const s=dist2(a.pos.x,a.pos.z,x,z)+Math.abs(dist2(x,z,t.x,t.z)-(RANGE[c.weapon]||14))*.5+(taken(c,x,z)?50:0);if(s<bs){bs=s;best={x,z}}};
    for(const v of G.vehicles.list){if(dist2(v.pos.x,v.pos.z,a.pos.x,a.pos.z)>14||Math.abs(v.speed)>1||G.player.vehicle===v)continue;const dx=v.pos.x-t.x,dz=v.pos.z-t.z,l=Math.hypot(dx,dz)||1,s=Math.sin(v.yaw),k=Math.cos(v.yaw),across=Math.abs((dx*s+dz*k)/l);const r=v.hx+.75+(v.hz-v.hx)*across*across;
      // spread officers along the car: two spots side by side
      for(const o of [-.75,.75])test(v.pos.x+dx/l*r-dz/l*o,v.pos.z+dz/l*r+dx/l*o)}
    return best&&bs<15?best:null}
  const taken=(c,x,z)=>{for(const o of cops)if(o!==c&&o.cover&&dist2(o.cover.x,o.cover.z,x,z)<.9)return true;return false};

  /* ---------- fight / arrest ---------- */
  function engage(c,dt){const a=c.a,P=G.player,t=c.indoors?S.live:S.target,npc=S.npcTarget&&(!S.stars||c.npc)?S.npcTarget:null;
    if(npc){c.npc=true;fightNpc(c,npc,dt);return}c.npc=false;
    if(!S.stars){wander(c,dt);return}
    if(S.inside&&!c.indoors){holdDoor(c,dt);return}
    if(S.hidden&&!c.los){searchFoot(c,dt);return}
    const d=c.dist=dist2(a.pos.x,a.pos.z,t.x,t.z),lethal=S.lethal(),pv=P.vehicle;if(c.react>0)c.react-=dt;
    const range=RANGE[c.weapon]||14;
    if(!lethal){ // arrest: weapon drawn, close in, cuff
      pose(a,d<14&&c.los,false);const slow=S.playerSlow();
      if(pv){const s=Math.sin(pv.yaw),k=Math.cos(pv.yaw),r=pv.hx+.75,sd=c.navS;const gx=pv.pos.x+k*r*sd+s*.4,gz=pv.pos.z-s*r*sd+k*.4;if(d>pv.hz+1.2||!slow){if(slow||d>9)go(c,gx,gz,RUN,dt);else{a.move(0,0);faceTo(a,t.x,t.z);if(S.stars>=2&&c.los&&c.react<=0)shoot(c,P,dt,{tyres:true,vehicle:pv})}}else{if(go(c,gx,gz,2.4,dt,false))a.move(0,0);faceTo(a,t.x,t.z)}}
      else if(d>1.35)route(c,t.x+(c.navS*.4),t.z,d>5?RUN+.5:4.4,dt);else{a.move(0,0);faceTo(a,t.x,t.z)}
      if(d<16&&c.los&&Math.random()<dt*.3)S.shout(c,pv?'car':'arrest');else if(d>18&&Math.random()<dt*.12)S.shout(c,'chase');return}
    if(!c.los||d>range*1.45){pose(a,false,false);c.cover=null;const push=S.stars>=3||d>range;if(push)route(c,t.x,t.z,c.swat?RUN*.9:RUN,dt);else a.move(0,0);if(Math.random()<dt*.1)S.shout(c,c.swat?'swat':'chase');return}
    // in range with sight
    if((c.coverT-=dt)<=0){c.coverT=3+Math.random()*2.5;c.cover=(c.swat&&S.stars>=4&&Math.random()<.45)?null:findCover(c,t);if(!c.cover){const an=Math.atan2(a.pos.x-t.x,a.pos.z-t.z)+(Math.random()-.5)*.9,r=clamp(d+(Math.random()-.6)*6,5,range);c.sx=t.x+Math.sin(an)*r;c.sz=t.z+Math.cos(an)*r}}
    const gx=c.cover?c.cover.x:c.sx,gz=c.cover?c.cover.z:c.sz,far=dist2(a.pos.x,a.pos.z,gx,gz);
    if(far>1&&c.burst<=0){go(c,gx,gz,c.cover?RUN*.85:2.6,dt,c.cover&&far>4);if(!(c.cover&&far>4))faceTo(a,t.x,t.z);pose(a,!(c.cover&&far>4),false)}
    else{a.move(0,0);faceTo(a,t.x,t.z);const reloading=c.pause>.35;pose(a,!reloading||!c.cover,!!c.cover&&reloading)}
    if(c.react<=0&&(!c.cover||far<4))shoot(c,P,dt,pv?{vehicle:pv,tyres:S.stars===2||Math.random()<.35}:undefined);
    if(Math.random()<dt*.12)S.shout(c,c.swat?'swat':'combat')}
  function fightNpc(c,n,dt){const a=c.a,d=c.dist=dist2(a.pos.x,a.pos.z,n.pos.x,n.pos.z);if((c.losT-=dt)<=0){c.losT=.4;c.los=d<45&&G.collision.clear(a.pos,n.pos,1.3)}if(c.react>0)c.react-=dt;
    if(!c.los||d>18){pose(a,false,false);route(c,n.pos.x,n.pos.z,RUN,dt)}else{a.move(0,0);faceTo(a,n.pos.x,n.pos.z);pose(a,true,false);if(c.react<=0)shoot(c,n,dt)}if(Math.random()<dt*.2)S.shout(c,'npc')}
  function holdDoor(c,dt){const a=c.a,b=S.inside.building,dr=b?.door;if(!dr){a.move(0,0);return}const k=(cops.indexOf(c)%6-2.5)*1.7,s=Math.sin(dr.yaw),o=Math.cos(dr.yaw),r=6+Math.abs(k)*.35;const x=dr.x+s*r-o*k,z=dr.z+o*r+s*k;pose(a,true,false);if(dist2(a.pos.x,a.pos.z,x,z)>1.2)route(c,x,z,RUN,dt);else{a.move(0,0);faceTo(a,dr.x,dr.z)}}
  function searchFoot(c,dt){const a=c.a,s=S.search,g=c.goal;pose(a,false,false);if(!s){wander(c,dt);return}g.t-=dt;if(g.t<=0||dist2(a.pos.x,a.pos.z,g.x,g.z)<2){if(c.indoors){g.x=a.pos.x+(Math.random()-.5)*10;g.z=a.pos.z+(Math.random()-.5)*10;g.t=3}else{const w=Math.min(s.r,45),q=G.city.sidewalkNear(s.x,s.z,3,w);if(q){g.x=q.x;g.z=q.z}g.t=11}}route(c,g.x,g.z,3.6,dt);if(Math.random()<dt*.06)S.shout(c,'lost')}
  function wander(c,dt){const a=c.a,g=c.goal;pose(a,false,false);if(c.mate&&alive(c.mate.a)){const m=c.mate.a,s=Math.sin(m.yaw),k=Math.cos(m.yaw),x=m.pos.x-k*.95-s*.3,z=m.pos.z+s*.95-k*.3;const d=dist2(a.pos.x,a.pos.z,x,z);if(d>.5)go(c,x,z,d>3?3.2:WALK*1.1,dt);else{a.move(0,0);a.face?.(m.yaw)}return}
    g.t-=dt;if(g.t<=0||dist2(a.pos.x,a.pos.z,g.x,g.z)<1.6){if(Math.random()<.25&&!g.w){g.w=true;g.t=3+Math.random()*3;g.x=a.pos.x;g.z=a.pos.z;a.move(0,0);return}g.w=false;const q=G.city.nearestEdge(a.pos.x,a.pos.z),e=q.edge,A=G.city.nodes[e.a];const o=e.w/2+2,ax=e.axis==='x',sd=(ax?a.pos.z-A.z:a.pos.x-A.x)>=0?1:-1;c.dir=c.dir||(Math.random()<.5?1:-1);let t=q.t+c.dir*22;if(t<12||t>e.len-12){c.dir*=-1;t=clamp(q.t+c.dir*22,12,e.len-12)}g.x=ax?A.x+t:A.x+sd*o;g.z=ax?A.z+sd*o:A.z+t;g.t=26}if(g.w)a.move(0,0);else go(c,g.x,g.z,WALK,dt);if(Math.random()<dt*.02&&dist2(a.pos.x,a.pos.z,G.player.pos.x,G.player.pos.z)<14)S.shout(c,'idle')}
  function remount(c,dt){const u=c.unit,a=c.a;if(!u||!G.vehicles.list.includes(u.v)){c.state='engage';return}pose(a,false,false);const v=u.v;if(a.vehicle===v){c.state='seated';return}
    const s=Math.sin(v.yaw),k=Math.cos(v.yaw),sd=c.seat%2?1:-1,back=c.seat>1?-.9:.3,r=v.hx+.55;const x=v.pos.x-k*r*sd+s*back,z=v.pos.z+s*r*sd+k*back;const d=dist2(a.pos.x,a.pos.z,x,z);if(d<1||u.outT>4&&dist2(a.pos.x,a.pos.z,v.pos.x,v.pos.z)<v.hz+1.2){a.move(0,0);a.sitIn?.(v,c.seat);c.state='seated'}else go(c,x,z,RUN,dt)}
  // passenger fires out of the window
  function seated(c,dt){const u=c.unit,a=c.a;if(!u||a.vehicle!==u.v){c.state='engage';return}a.aiming=false;if(c.seat===0||S.stars<2||S.hidden||!u.los||u.state!=='respond')return;const P=G.player;c.dist=dist2(a.pos.x,a.pos.z,P.pos.x,P.pos.z);if(c.dist>38||(!P.vehicle&&!S.lethal()))return;if(c.react>0){c.react-=dt;return}a.aiming=true;c.weapon==='shotgun'&&c.dist>14||shoot(c,P,dt,P.vehicle?{vehicle:P.vehicle,tyres:S.stars===2||Math.random()<.5}:undefined)}

  /* ---------- per frame ---------- */
  K.update=dt=>{const P=G.player,n=cops.length;shooters=0;for(const c of cops)if(c.burst>0&&!c.a.dead)shooters++;
    if(n){const c=cops[losI++%n];if(!c.npc&&alive(c.a)&&!c.a.vehicle){const a=c.a;const was=c.los;c.los=S.stars>0&&S.canSee(a.pos.x,a.pos.y+1.6,a.pos.z,Math.sin(a.yaw),Math.cos(a.yaw),S.hidden?42:65,true,S.hidden);if(c.los&&!was)c.react=Math.max(c.react,.45)}}
    for(let i=cops.length-1;i>=0;i--){const c=cops[i],a=c.a;c.age+=dt;
      if(!G.actors.list.includes(a)||!Number.isFinite(a.pos.x)){K.remove(c);continue}
      if(a.dead){if(!c.deadT)S.shoutNear(a,'down');c.deadT+=dt;pose(a,false,false);if(c.deadT>14&&(c.deadT>45||!inView(G,a.pos.x,a.pos.y,a.pos.z,12)))K.remove(c);continue}
      if(a.downUntil&&a.downUntil>G.time){c.burst=0;c.react=.8;continue}
      if(c.indoors){if(!S.inside){K.remove(c);continue}}
      if(c.state==='seated')seated(c,dt);else if(c.state==='remount')remount(c,dt);else engage(c,dt);
      // unattached officers vanish out of sight when no longer useful
      if(!c.unit&&!c.indoors){const d=dist2(a.pos.x,a.pos.z,S.target.x,S.target.z);const lim=S.stars?95:c.beat?170:55;c.far=d>lim?c.far+dt:0;if(c.far>2.5&&!inView(G,a.pos.x,a.pos.y+1,a.pos.z,30)||d>230)K.remove(c)}}};
  return K}
