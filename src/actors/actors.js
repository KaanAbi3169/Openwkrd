// Shared humanoid actor: movement, collision, gravity, water, knock-downs, vehicle impacts, seats, LOD.
// Used by the player, pedestrians, cops, gangs and clerks. AI modules set actor.brain={update(actor,dt)}.
//
// Extra API beyond the contract (safe to use):
//   actors.hurt(actor,amount,{by,type,dir,pos,silent}) -> damage dealt   (G.combat.damage should end here)
//   actors.near(x,z,r,filter,out?)   actors.nearest(x,z,r,filter)   actors.bodyPos(actor,out) (chest, also in vehicles)
//   actor.accel, actor.crouch, actor.stunUntil, actor.invulnerable, actor.keepCorpse, actor.noVehicleHit
//   actor.pose (looping clip name while standing), sitting ('sit'|'bench'…), panic, combatStance, lookDir {yaw,pitch}, aimAt (actor|vec)
//   actor.shove({x,z},{h,spin}) a push in m/s: sway, recovery steps or a fall, whatever the balance allows
//   actor.knockDown(secs), actor.path(points,secs,onEnd) scripted motion, actor.jump(v), actor.warp(x,z,yaw,y)
// Events: actorHurt {actor,amount,by,type,dir,pos}, actorDied {actor,by,cause}, actorBump {a,b,speed}, actorLand {actor,speed}
import * as THREE from 'three';
import {clamp,damp,angDamp,wrap} from '../core/util.js';

const GRAV=22,STEP=.45,CORPSE_MAX=10;
const PAIN=['Au!','Ah!','Hey!','Lass das!'],BUMP=['Ey, pass auf!','Augen auf!','Hast du sie noch alle?','Sachte, sachte!','He!','Kannst du nicht gucken?'];

export default function create(G){
  const list=[];let nid=1,t=0,frame=0;
  const V=new THREE.Vector3(),V2=new THREE.Vector3(),camF=new THREE.Vector3(),camP=new THREE.Vector3();
  const FLOOR0=(x,z,y)=>G.collision.floorAt(x,z,y);
  const LOCO0={speed:0,strafe:0,aiming:false,aimYaw:0,aimPitch:0,crouch:false,air:false,swim:false,drive:false,sit:false,seatY:null,grips:null,seat:null,pose:null,combat:false,panic:false,injured:0,look:null,idle:null,steer:0,root:null,at:null,floor:FLOOR0,bal:null};
  const IDLES=['idle','idle_look','idle','idle_hips','idle','idle_cross'];   // someone who waits shifts their weight now and then
  // where the model stands in the world (x, height, z, scale) and what the ground is: lets near feet stay where they were put down
  const ROOT=new Float64Array(4);
  const oops=e=>{if(!oops.w){oops.w=1;console.warn('[actors]',e)}},say=(f,...a)=>{try{return f(...a)}catch(e){oops(e)}};

  /* ---------------- spatial hash (rebuilt lazily once per frame) ---------------- */
  const CELL=6,NB=512,head=new Int32Array(NB),next=[];let hashDirty=true;
  const key=(i,j)=>(Math.imul(i,73856093)^Math.imul(j,19349663))&(NB-1);
  function rehash(){head.fill(-1);for(let i=0;i<list.length;i++){const a=list[i],k=key(Math.floor(a.pos.x/CELL),Math.floor(a.pos.z/CELL));next[i]=head[k];head[k]=i}hashDirty=false}
  function near(x,z,r,filter,out){out=out||[];out.length=0;const r2=r*r;
    if(r>CELL*4){for(const a of list){const dx=a.pos.x-x,dz=a.pos.z-z;if(dx*dx+dz*dz<r2&&(!filter||filter(a)))out.push(a)}return out}
    if(hashDirty)rehash();
    const i0=Math.floor((x-r)/CELL),i1=Math.floor((x+r)/CELL),j0=Math.floor((z-r)/CELL),j1=Math.floor((z+r)/CELL);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(let n=head[key(i,j)];n>=0;n=next[n]){const a=list[n];if(!a||Math.floor(a.pos.x/CELL)!==i||Math.floor(a.pos.z/CELL)!==j)continue;const dx=a.pos.x-x,dz=a.pos.z-z;if(dx*dx+dz*dz<r2&&(!filter||filter(a)))out.push(a)}
    return out}
  const tmp=[];
  function nearest(x,z,r,filter){let b=null,d=1e9;for(const a of near(x,z,r,filter,tmp)){const q=(a.pos.x-x)**2+(a.pos.z-z)**2;if(q<d){d=q;b=a}}return b}

  /* ---------------- vehicles as solids ---------------- */
  const vehH=v=>v.height||v.h||1.45;
  // surface height of a vehicle under local z (roof in the middle, bonnet/boot at the ends)
  const vehTop=(v,lz)=>{const h=vehH(v),u=lz/v.hz;return (v.pos?.y||0)+(h>1.9?h:(u>.32||u<-.72)?h*.66:h)};
  // floorAt, but swimmers and walkers under a bridge get the terrain instead of being lifted onto the deck
  const floor=(x,z,maxY)=>{const y=G.collision.floorAt(x,z,maxY);if(y>maxY+1.5&&x<2900&&G.city.baseHeight&&G.city.bridges){const b=G.city.baseHeight(x,z);if(b<y-1.5)return b}return y};
  const water=(x,z)=>x>2900?-1e9:(G.terrain?.waterHeight?.(x,z)??G.city.SEA);

  /** everybody walks a little differently: tempo, track width, toes, foot lift, arm swing, posture. Same person, same walk. */
  function traits(a){const A=a.model.anim;if(!A||!A.g||a.kind==='player')return;const l=a.look||{},f=l.sex==='f',h=parseInt(String(l.colors?.[1]||'#000').slice(1),16)||0,R=h>>16,B=h&255;let n=(a.id*2654435761)>>>0;const r=(lo,hi)=>{n=(Math.imul(n^(n>>>15),2246822519)+0x9e3779b9)>>>0;return lo+(hi-lo)*n/4294967296};
    const old=R>0x78&&Math.abs(R-B)<0x26||r(0,1)<.07,big=r(0,1)<.16,mood=r(-1,1),g=A.g;a.elder=old;   // grey hair: shorter, careful steps
    g.tempo=r(.94,1.07)*(old?1.05:big?.95:1)*(f?1.02:1);g.width=r(.8,1.12)*(f?.82:1)*(old?1.3:big?1.3:1);g.toe=r(.05,.17)+(big?.09:0)+(old?.06:0);g.liftK=r(.9,1.12)*(old?.82:1);
    A.armK=clamp(r(.6,1.12)*(old?.7:1)+mood*.08,.4,1.2);A.posture=r(-.03,.05)+(old?.13:0)-mood*.045;A.shrug=Math.max(0,-mood)*.05}
  /** where the eyes go: an event that was reported, fast cars, somebody close, the player; otherwise a glance around now and then */
  function gaze(a){a.gazeT=t+.35+Math.random()*.4;let x=0,y=1.6,z=0,on=false;const px=a.pos.x,pz=a.pos.z,g=a.gz;if(g&&g.t>t){x=g.x;y=g.y;z=g.z;on=true}
    else{a.gz=null;let bs=1e9;const c=Math.sin(a.yaw),d=Math.cos(a.yaw),see=(X,Y,Z,w)=>{const dx=X-px,dz=Z-pz,q=Math.hypot(dx,dz)||.01,fr=(dx*c+dz*d)/q;if(fr<-.25)return;const s=q*w-fr;if(s<bs){bs=s;x=X;y=Y;z=Z;on=true}};
      const tg=a.brain?.target||a.target;if(tg?.pos&&!tg.dead)see(tg.pos.x,tg.pos.y+1.5,tg.pos.z,.02);const p=G.player;if(p&&p!==a&&!p.dead&&!p.hidden){const q=Math.hypot(p.pos.x-px,p.pos.z-pz);if(q<(p.speed>3.2||p.aiming||p.vehicle&&Math.abs(p.vehicle.speed||0)>9?13:3.6))see(p.pos.x,p.pos.y+1.6,p.pos.z,.25)}
      for(const v of G.vehicles?.list||[]){if(Math.abs(v.speed||0)<7||v===a.vehicle)continue;const q=Math.abs(v.pos.x-px)+Math.abs(v.pos.z-pz);if(q<17)see(v.pos.x,v.pos.y+1,v.pos.z,.5)}
      if(!on&&a.speed>.4){for(const o of near(px+c*1.8,pz+d*1.8,1.9,null,GZ))if(o!==a&&!o.dead&&!o.hidden)see(o.pos.x,o.pos.y+(o.isDown?.3:1.6),o.pos.z,.6)}}
    if(on){a.gzx=x;a.gzy=y;a.gzz=z;a.gzOn=1}else if(a.gzOn===2&&Math.random()<.6)return;else if(a.speed<.3||Math.random()<.35){const w=a.yaw+(Math.random()*2-1)*.8;a.gzx=px+Math.sin(w)*9;a.gzz=pz+Math.cos(w)*9;a.gzy=a.pos.y+1.2+Math.random();a.gzOn=2;a.gazeT=t+.8+Math.random()*1.8}else a.gzOn=0}
  function lookOf(a){if(a.lookDir)return a.lookDir;if(a.kind==='player'){if(a.aiming||a.isDown||a.dead||a.vehicle||a.motion||G.input?.locked||!G.camera)return null;const L=a.look2,y=wrap(G.camera.yaw-a.yaw);L.yaw=Math.abs(y)>2?0:clamp(y*.7,-1,1);L.pitch=0;return L}   // the player looks where the camera looks
    if(!a.gzOn||a.aiming||a.isDown||a.dead)return null;const L=a.look2,dx=a.gzx-a.pos.x,dz=a.gzz-a.pos.z;L.yaw=wrap(Math.atan2(dx,dz)-a.yaw);L.pitch=clamp(Math.atan2(a.gzy-a.pos.y-1.6,Math.max(.5,Math.hypot(dx,dz))),-.5,.5);return L}
  const GZ=[];
  class Actor{
    constructor(o){
      this.id=nid++;this.kind=o.kind||'ped';this.role=o.role||'civ';this.faction=o.faction||(this.kind==='cop'?'police':this.kind==='gang'?'gang':this.kind==='player'?'player':'civ');
      this.look=o.look||say(()=>G.characters.randomLook(o.district||G.city.districtAt(o.x||0,o.z||0),o.sex,o.role))||{};
      this.pos=new THREE.Vector3(o.x||0,0,o.z||0);this.vel=new THREE.Vector3();this.wx=0;this.wz=0;this.speed=0;
      this.yaw=o.yaw||0;this.targetYaw=null;this.turnK=o.turnK||10;this.yawRate=0;
      this.health=this.maxHealth=o.maxHealth||o.health||100;if(o.health)this.health=o.health;this.armor=o.armor||0;this.dead=false;
      this.radius=.32;this.height=1.8;this.accel=o.accel||16;this.weapon=o.weapon||'fists';this.aiming=false;this.crouch=false;
      this.downUntil=0;this.isDown=false;this.getUpUntil=0;this.stunUntil=0;this.invulnerable=!!o.invulnerable;
      this.vehicle=null;this.seat=-1;this.brain=o.brain||null;this.grounded=true;this.airT=0;this.swimming=false;this.fallV=0;this.stepV=0;this.stepOff=0;this.aheadY=0;this.motion=null;
      this.hitCd=0;this.painCd=0;this.bumpCd=0;this.diedAt=0;this.dist=0;this.visible=true;this.lod=-1;this.acc=0;this.brainAcc=0;this.anim=null;this.standOn=null;this.removed=false;this.bal=null;this.tw=0;this.riseT=0;
      for(const k in o)if(!(k in this)&&k!=='x'&&k!=='y'&&k!=='z')this[k]=o[k];
      this.pos.y=G.collision.floorAt(this.pos.x,this.pos.z,o.y!=null?o.y+.6:1e9);if(o.y==null&&this.pos.y>G.collision.groundAt(this.pos.x,this.pos.z)+3)this.pos.y=G.collision.groundAt(this.pos.x,this.pos.z);
      this.model=G.characters.create(this.look);this.object=this.model.object;this.object.position.copy(this.pos);this.object.rotation.order='YXZ';this.object.rotation.y=this.yaw;G.scene.add(this.object);
      if(this.weapon!=='fists')this.showWeapon();
      traits(this);this.gazeT=Math.random();this.gz=null;this.look2={yaw:0,pitch:0};this.talkT=0;
    }
    /** desired ground velocity in world m/s; stays until changed */
    move(vx,vz){this.wx=vx;this.wz=vz}
    stop(){this.wx=this.wz=0}
    face(yaw){this.targetYaw=yaw}
    /** turn the eyes and the head to a place for a while, without turning the body */
    glance(x,y,z,secs=1.6){this.gz={x,y,z,t:t+secs};this.gazeT=0}
    lookAt(x,z){this.targetYaw=Math.atan2(x-this.pos.x,z-this.pos.z)}
    forward(out=new THREE.Vector3()){return out.set(Math.sin(this.yaw),0,Math.cos(this.yaw))}
    get busy(){return this.dead||this.isDown||!!this.motion||t<this.stunUntil||!!(this.bal&&this.bal.on)}
    get down(){return this.isDown}
    play(name,opts){return say(()=>this.model.play?.(name,opts||{}))}
    /** drop every clip and ragdoll state, back to locomotion */
    resetPose(){if(this.bal)this.bal.on=false;say(()=>{const m=this.model;m.stop?.();if(m.anim){m.anim.rag=null;m.anim.down=null;m.force=true}});this.object.rotation.x=this.object.rotation.z=0}
    showWeapon(id=this.weapon){const w=G.combat?.weapons?.[id];say(()=>this.model.hold?.(id==='fists'?null:(w?(w.geo||null):id)))}
    say(text,secs=2.6){this.model.face?.say(text,secs*.75);this.talkT=t+secs*.75;bubble(this,text,secs);G.audio?.say?.(this,text,secs)}
    hurt(n,o){return hurt(this,n,o)}
    jump(v=6.8){if(!this.grounded||this.busy)return false;this.vel.y=v;this.grounded=false;this.airT=.02;this.jumpT=t;this.standOn=null;return true}
    /** scripted move through [x,y,z] points (vault, climb, door slide) – collision and gravity are off meanwhile */
    path(points,secs,onEnd,opts={}){this.motion={p:points.map(p=>p.isVector3?p.clone():new THREE.Vector3(p[0],p[1],p[2])),t:0,dur:secs,onEnd,from:this.pos.clone(),...opts};this.vel.set(0,0,0);this.grounded=false}
    warp(x,z,yaw,y){if(ragOf(this))this.resetPose();if(this.bal)this.bal.on=false;this.tw=0;this.pos.set(x,y!=null?G.collision.floorAt(x,z,y+.6):G.collision.floorAt(x,z,G.collision.groundAt(x,z)+.6),z);if(yaw!=null)this.yaw=yaw;this.targetYaw=null;this.vel.set(0,0,0);this.wx=this.wz=0;this.motion=null;this.stepOff=0;this.fallV=0;this.grounded=true;this.airT=0;this.swimming=false;hashDirty=true;this.object.position.copy(this.pos);this.object.rotation.set(0,this.yaw,0)}
    knockDown(secs=1.6){if(this.dead||this.vehicle)return;if(!this.isDown||this.getUpUntil){this.fallAnim(null);this.anim='down'}this.isDown=true;this.getUpUntil=0;this.downUntil=Math.max(this.downUntil,t+secs)}
    /** the body gives way: active ragdoll near the camera, authored fall otherwise. v = velocity given by the hit in world m/s (null: it just folds) */
    fallAnim(v,o={}){const m=this.model;if(this.bal)this.bal.on=false;if(m.ragdoll&&this.dist<45&&!this.vehicle){const q=this.object;q.position.set(this.pos.x,this.pos.y+this.stepOff-(this.sink||0),this.pos.z);q.rotation.set(0,this.yaw,0);this.stepOff=0;
        if(!v){const w=Math.random()*6.28;v={x:Math.sin(w)*.5,y:0,z:Math.cos(w)*.5};o={legs:.12,tone:.4,h:1.3,...o}}const r=say(()=>m.ragdoll(v,{base:this.vel,dead:this.dead,...o}));if(r&&r.on){r.ext=true;const p=this.pos,w=this.vel,c=r.vel;w.set(c.x,c.y,c.z);r.last=[w.x,w.y,w.z,p.x,p.y,p.z];return}}
      const f=v?Math.sin(this.yaw)*(v.x||0)+Math.cos(this.yaw)*(v.z||0):0;if(v){this.vel.x+=v.x||0;this.vel.y=Math.max(this.vel.y,v.y||0);this.vel.z+=v.z||0}this.play(f>.3?'fall_front':'fall_back',{loop:false,hold:true,fade:.1,speed:this.dead?1.2:1.5})}
    /** throw the body with a velocity impulse (m/s). o: h height of the hit above the feet, flat 0..1 how evenly it acts, tone muscle tension */
    ragdoll(imp,secs,o){if(this.vehicle||this.removed)return;this.motion=null;const v=this.vel,r=ragOf(this);
      if((this.dead||this.isDown)&&!this.getUpUntil&&(r||this.dist>=45||this.dead)){if(imp){v.x+=imp.x||0;v.y+=imp.y||0;v.z+=imp.z||0}}else{this.isDown=true;this.getUpUntil=0;this.anim='down';this.fallAnim(imp||{x:v.x*.2,y:0,z:v.z*.2},o)}
      if(imp&&(imp.y||0)>.5){this.grounded=false;this.airT=.2;this.standOn=null}this.knockDown(secs??1.2+Math.min(2,Math.hypot(v.x,v.z)*.12))}
    shove(dv,o){return shove(this,dv,o)}
    sitIn(v,seat=0){if(!v)return false;if(this.vehicle)this.leaveVehicle({silent:true});v.occupants=v.occupants||[];const o=v.occupants[seat];if(o&&o!==this)return false;
      v.occupants[seat]=this;if(seat===0)v.driver=this;this.vehicle=v;this.seat=seat;this.motion=null;this.isDown=false;this.getUpUntil=0;this.vel.set(0,0,0);this.wx=this.wz=0;this.swimming=false;this.grounded=true;this.stepOff=0;this.aiming=false;this.anim='sit';this.crouch=false;say(()=>this.model.hold?.(null));this.resetPose();this.object.rotation.set(0,v.yaw,0);return true}
    /** step out next to the car. opts.side forces a door */
    leaveVehicle(opts={}){const v=this.vehicle;if(!v)return;const seat=this.seat;if(v.occupants)v.occupants[seat]=undefined;if(v.driver===this){v.driver=null;const c=v.controls;if(c){c.steer=c.throttle=c.brake=0;c.horn=false;c.handbrake=false}}
      this.vehicle=null;this.seat=-1;this.anim=null;this.hitCd=G.time+.9; /* stepping out: not run over by the car just left */exitPoint(v,opts.side??seat,V);this.pos.copy(V);this.vel.set(0,0,0);this.wx=this.wz=0;this.grounded=true;this.airT=0;this.fallV=0;this.yaw=v.yaw+(((opts.side??seat)%2)?-Math.PI/2:Math.PI/2);this.object.rotation.set(0,this.yaw,0);hashDirty=true;
      if(this.pos.y>G.collision.floorAt(this.pos.x,this.pos.z,this.pos.y+.6)+.6)this.grounded=false;
      if(this.dead){this.fallAnim(null);this.anim='dead'}else if(this.weapon!=='fists')this.showWeapon()}
  }

  /** free spot beside the vehicle; door side first, then the other side, rear, front, roof */
  function exitPoint(v,seat,out){const s=Math.sin(v.yaw),c=Math.cos(v.yaw),P=v.pos;const okay=()=>{const y=G.collision.floorAt(out.x,out.z,P.y+1.1);if(y<P.y-2.5&&P.y-y<30&&!G.city)return false;out.y=Math.max(y,P.y-1.2);const x=out.x,z=out.z;const hit=G.collision.resolveCircle(out,.3,1.7);if(hit&&Math.hypot(out.x-x,out.z-z)>.35)return false;
      V2.set(P.x,P.y,P.z);return G.collision.clear(V2,out,1)};
    for(const sd of [seat%2,1-seat%2]){if(v.doorPos){const r=v.doorPos(seat-seat%2+sd,out)||out;if(r!==out)out.copy(r)}else{const k=(sd?-1:1)*(v.hx+.55);out.set(P.x+c*k,P.y,P.z-s*k)}
      // make sure the point is outside the body
      const lx=(out.x-P.x)*c-(out.z-P.z)*s,lz=(out.x-P.x)*s+(out.z-P.z)*c;if(Math.abs(lx)<v.hx+.42&&Math.abs(lz)<v.hz+.3){const k=(lx<0?-1:lx>0?1:sd?-1:1)*(v.hx+.45);out.x=P.x+c*k+s*lz;out.z=P.z-s*k+c*lz}
      if(okay())return out}
    for(const k of [-1,1]){out.set(P.x+s*k*(v.hz+.6),P.y,P.z+c*k*(v.hz+.6));if(okay())return out}
    out.set(P.x,P.y+vehH(v)+.05,P.z);return out}

  /* ---------------- damage ---------------- */
  function hurt(a,n,{by=null,type='hit',dir=null,pos=null,silent=false}={}){
    if(!a||a.dead||a.removed||a.invulnerable||!(n>0))return 0;
    if(!(a instanceof Actor))return foreign(a,n,{by,type,dir,pos});
    if(a.rollUntil>t&&(type==='bullet'||type==='melee'||type==='hit'))return 0;
    if(a.armor>0&&type!=='fall'&&type!=='drown'){const s=Math.min(a.armor,n*.7);a.armor-=s;n-=s}
    a.health=Math.max(0,a.health-n);a.lastHurt=t;a.lastHurtBy=by;
    G.bus.emit('actorHurt',{actor:a,amount:n,by,type,dir,pos});
    if(a.health<=0){die(a,by,type,dir);return n}
    if(!silent&&t>a.painCd){a.painCd=t+.45+Math.random()*.4;if(!a.vehicle&&!a.isDown&&!a.motion){if(dir&&a.model.flinch&&type!=='melee'){const c=Math.cos(a.yaw),q=Math.sin(a.yaw);say(()=>a.model.flinch(dir.x*c-dir.z*q,dir.x*q+dir.z*c,clamp(n/22,.5,1.6)))}else a.play(Math.random()<.5?'HitRecieve':'HitRecieve_2',{loop:false,fade:.06,upper:true,speed:1.4})}say(()=>{a.model.hit?.();a.model.face?.pain(clamp(n/18,.45,1))});
      if(a.kind==='ped'&&Math.random()<.35)a.say(PAIN[Math.random()*PAIN.length|0],1.4)}
    if(type==='explosion'&&!a.vehicle){V.set(dir?.x||0,0,dir?.z||0);if(V.lengthSq()<.01)V.set(Math.sin(a.yaw+3),0,Math.cos(a.yaw+3));V.normalize().multiplyScalar(4+n*.05);V.y=4+n*.03;a.ragdoll({x:V.x,y:V.y,z:V.z},undefined,{h:1,flat:.8})}
    return n}
  /** not an Actor: vehicles take it themselves, plain stand-ins only lose health */
  function foreign(o,n,src){if(typeof o.damage==='function'){o.damage(n,src);return n}
    if(typeof o.health!=='number')return 0;o.health=Math.max(0,o.health-n);G.bus.emit('actorHurt',{actor:o,amount:n,...src});if(o.health<=0){o.dead=true;G.bus.emit('actorDied',{actor:o,by:src.by,cause:src.type})}return n}
  function die(a,by,cause,dir){if(!a||a.dead||a.removed)return;if(!(a instanceof Actor)){foreign(a,1e9,{by,type:cause,dir});return}a.dead=true;a.health=0;a.diedAt=t;a.aiming=false;a.wx=a.wz=0;a.motion=null;
    if(a.vehicle){const v=a.vehicle;if(v.driver===a&&v.controls){v.controls.throttle=0;v.controls.steer=(Math.random()-.5)*.5;v.controls.horn=Math.random()<.4}}
    else{const boom=cause==='explosion',k=!dir||cause==='fall'?0:boom?7:cause==='shotgun'?3.4:cause==='melee'?1.7:1.3,rg=ragOf(a),i=k?{x:(dir.x||0)*k,y:boom?5:.1,z:(dir.z||0)*k}:null;if(rg&&!a.getUpUntil){rg.dead=true;rg.tone*=.3;if(i){a.vel.x+=i.x*.5;a.vel.y+=i.y*.5;a.vel.z+=i.z*.5}}
      else if(a.anim!=='down'||a.model.down==null&&!a.isDown||a.getUpUntil){if(boom){a.grounded=false;a.airT=.2}a.fallAnim(i,boom?{h:1,flat:.8}:{h:1.15+Math.random()*.35,flat:.25,legs:.05+Math.random()*.3,tone:.3+Math.random()*.25})}a.anim='dead'}
    if(a.kind!=='player')say(()=>a.model.hold?.(null));
    a.isDown=false;a.getUpUntil=0;G.bus.emit('actorDied',{actor:a,by,cause})}

  /* ---------------- per-actor physics ---------------- */
  function hitByVehicles(a){const L=G.vehicles?.list;if(!L||a.noVehicleHit)return;
    let stand=null,sy=-1e9;
    for(let i=0;i<L.length;i++){const v=L[i];if(!v||!v.pos||v===a.ignoreVehicle)continue;const dx=a.pos.x-v.pos.x,dz=a.pos.z-v.pos.z,R=v.hz+1;if(dx>R||dx<-R||dz>R||dz<-R)continue;
      const c=Math.cos(v.yaw),s=Math.sin(v.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c-(v.cz||0),r=a.radius,px=v.hx+r-Math.abs(lx),pz=v.hz+r-Math.abs(lz);if(px<=0||pz<=0)continue;
      const top=vehTop(v,lz);if(a.pos.y+a.height<v.pos.y+.1)continue;
      if(a.pos.y>=top-.38){if(px>r*.6&&pz>r*.6&&top>sy){stand=v;sy=top}continue}
      // contact normal in the vehicle frame
      let nx=0,nz=0,pen;const vf=v.speed||0;if(pz<px||(Math.abs(vf)>4&&pz<px*2.2&&Math.sign(lz)===Math.sign(vf))){nz=Math.sign(lz)||1;pen=pz}else{nx=Math.sign(lx)||1;pen=px}
      const wx=nx*c+nz*s,wz=-nx*s+nz*c;const vvx=v.vel?.x||0,vvz=v.vel?.z||0;const close=(vvx-(a.isDown||a.dead?0:a.vel.x*.5))*wx+(vvz-(a.isDown||a.dead?0:a.vel.z*.5))*wz;const vs=Math.hypot(vvx,vvz);
      if(close>3&&vs>2.5){if(t<a.hitCd)continue;a.hitCd=t+.7;impact(a,v,close,vvx,vvz,wx,wz,lx);continue}
      if(a.isDown||a.dead){if(vs>3&&t>a.hitCd){a.hitCd=t+.8;if(!a.dead)hurt(a,10+vs*2,{by:v.driver,type:'vehicle'});a.vel.x+=vvx*.25;a.vel.z+=vvz*.25;G.audio?.play?.('punch',{pos:a.pos,vol:.6})}continue}
      if(close>.35&&vs>.3&&t>a.hitCd){a.hitCd=t+.45;a.shove({x:wx*Math.min(2.2,close*.85),z:wz*Math.min(2.2,close*.85)},{spin:lx/v.hx*nz})}
      if(t<a.hitCd&&!a.grounded)continue;
      {const q=Math.min(pen,a.getUpUntil||t<a.riseT?.035:.13+vs*.03,.35);a.pos.x+=wx*q;a.pos.z+=wz*q}a.touchVehicle=v}
    a.vehFloor=stand?sy:-1e9;a.vehStand=stand}
  function impact(a,v,s,vx,vz,nx,nz,lx){const by=v.driver||null,mine=a.kind==='player';let dmg=Math.pow(Math.max(0,s-3),1.35)*2.6*(mine?.6:1);const heavy=(v.mass||0)>4000||v.hz>3.2;if(heavy)dmg*=1.4;
    const l=Math.hypot(vx,vz)||1,side=clamp(lx/(v.hx||1),-1,1),cs=Math.cos(v.yaw),sn=Math.sin(v.yaw);let fell=true;
    // slow: a knock that costs some steps or the balance. Fast car: the bumper takes the legs, the trunk drops onto the bonnet and the moving body work does the rest.
    // Vans and trucks hit the whole body at once and throw it forward. Off the middle it goes to that side.
    if(s<5&&!a.isDown)fell=a.shove({x:nx*s*.72+cs*side*.4,z:nz*s*.72-sn*side*.4},{spin:side*1.5,h:.6})==='fall';
    else if(heavy||vehH(v)>1.85)a.ragdoll({x:vx*.98+cs*side*1.5,y:.7+s*.07,z:vz*.98-sn*side*1.5},undefined,{h:1.05,flat:.86,tone:clamp(1-s/16,.1,.8)});
    else a.ragdoll({x:vx*.92+cs*side*(1+s*.08),y:.5+s*.05,z:vz*.92-sn*side*(1+s*.08)},undefined,{h:.42,spread:.42,flat:clamp(.42-s*.016,.12,.4),tone:clamp(1-s/17,.1,.8)});
    G.audio?.crash?.({pos:a.pos.clone(),impulse:s*.6,a:'body',b:'body',mass:1400});if(s>8){V2.copy(a.pos);V2.y+=1;G.fx?.blood?.(V2,V.set(vx/l,.3,vz/l))}
    const was=a.dead;hurt(a,dmg,{by,type:'vehicle',dir:{x:vx/l,y:0,z:vz/l},pos:a.pos});
    G.bus.emit('vehicleHit',{vehicle:v,impulse:s*.6,actor:a});
    if(by&&by===G.player&&!mine&&!was)say(()=>G.police?.crime?.(a.dead?(a.kind==='cop'?'kill_cop':'kill'):'hit_ped',{pos:a.pos,victim:a,cause:'vehicle'}));
    if(by===G.player)G.camera?.shake?.(Math.min(.5,s*.03))}

  function physics(a,dt){
    if(a.vehicle)return;
    if(a.motion){const m=a.motion;m.t+=dt/m.dur;const n=m.p.length,u=clamp(m.t)*n,i=Math.min(n-1,u|0),f=u-i,A=i?m.p[i-1]:m.from,B=m.p[i];const e=f*f*(3-2*f);a.pos.lerpVectors(A,B,m.linear?f:n>1?f*.4+e*.6:e);if(m.arc)a.pos.y+=Math.sin(clamp(m.t)*Math.PI)*m.arc;a.stepOff=0;if(m.t>=1){a.motion=null;a.grounded=true;a.airT=0;a.fallV=0;m.onEnd&&say(m.onEnd)}turn(a,dt);return}
    const rg=ragOf(a);if(rg&&!rg.free&&!a.getUpUntil){ragPhysics(a,rg,dt);return}
    const down=a.dead||a.isDown,stun=t<a.stunUntil;let B=a.bal&&a.bal.on?a.bal:null,wx=0,wz=0;if(!down&&!stun){wx=a.wx;wz=a.wz}
    if(stun&&!B&&!down&&a.grounded&&a.dist<26&&a.kind!=='player'){const q=Math.hypot(a.vel.x,a.vel.z);if(q>1.9){const k=Math.min(q,2.3)/q;V2.set(a.vel.x*k,0,a.vel.z*k);a.vel.set(0,0,0);shove(a,V2,{soft:true});B=a.bal&&a.bal.on?a.bal:null;if(a.isDown)return}}
    // horizontal acceleration
    if(B)balance(a,B,dt);else{let dx=wx-a.vel.x,dz=wz-a.vel.z;const dl=Math.hypot(dx,dz);if(dl>1e-4){let acc=a.swimming?5:!a.grounded?(down?.4:5):down?9:stun?8:0;
      // on foot: push off hard, reach the speed softly, run out over a step or two. Strollers take it easy.
      if(!acc){const go=Math.hypot(wx,wz),pl=a.kind==='player';acc=Math.min(go<.05?Math.min(15,a.accel):pl?a.accel:Math.min(a.accel,go<2.2?6:12),dl*9+1.2)}
      const k=Math.min(1,acc*dt/dl);a.vel.x+=dx*k;a.vel.z+=dz*k}}
    const ox=a.pos.x,oz=a.pos.z,sp=Math.hypot(a.vel.x,a.vel.z);
    // idle and settled: skip collision entirely (cheap crowds)
    const still=sp<.02&&a.grounded&&!a.vehStand;
    if(!still){const n=clamp(Math.ceil(sp*dt/.28),1,6),far=a.dist>55&&a.kind!=='player';let hit=false;a.height=a.crouch?1.2:down?.6:1.8;
      for(let i=0;i<n;i++){a.pos.x+=a.vel.x*dt/n;a.pos.z+=a.vel.z*dt/n;if(!far||(frame+a.id)%3===0)hit=G.collision.resolveCircle(a.pos,a.radius,a.height,a.grounded?STEP:.25)||hit}
      if(hit){const k=dt>0?1/dt:0,rx=(a.pos.x-ox)*k,rz=(a.pos.z-oz)*k,rs=Math.hypot(rx,rz);if(down&&sp>9&&rs<sp*.4&&!a.dead)hurt(a,(sp-7)*2.5,{type:'fall'});if(rs<sp){a.vel.x=rx;a.vel.z=rz;if(B){B.vx=rx*.5;B.vz=rz*.5;B.sx=a.pos.x;B.sz=a.pos.z}}a.blocked=rs<sp*.4}else a.blocked=false}
    if(a.dist<90||a.kind==='player')hitByVehicles(a);else{a.vehStand=null;a.vehFloor=-1e9}
    if(a.vehicle)return;
    // vertical
    if(still&&!a.vehStand&&(frame+a.id)%8){a.speed=0;turn(a,dt);postDown(a);return}
    let fy=floor(a.pos.x,a.pos.z,a.pos.y+(a.grounded?STEP:.25));if(a.vehStand&&a.vehFloor>fy){fy=a.vehFloor;const v=a.vehStand;if(v.vel&&a.grounded){a.pos.x+=v.vel.x*dt;a.pos.z+=v.vel.z*dt;if(Math.abs(v.speed||0)>11&&!down)a.ragdoll({x:-v.vel.x*.1,y:2,z:-v.vel.z*.1})}}
    const wl=a.pos.y<2?water(a.pos.x,a.pos.z):-1e9;
    if(fy<wl-1.15&&a.pos.y<wl-(a.swimming?.6:1.0)){ // deep water
      if(!a.swimming){a.swimming=true;if(a.vel.y<-4){V.set(a.pos.x,wl,a.pos.z);G.fx?.splash?.(V);G.audio?.play?.('splash',{pos:a.pos})}a.crouch=false;if(a.bal)a.bal.on=false;if(a.isDown){a.isDown=false;a.getUpUntil=0;a.anim=null;a.resetPose()}a.fallV=0}
      a.vel.y*=Math.exp(-5*dt);const ty=wl-(a.dead?.25:1.38)+Math.sin(t*1.7+a.id)*.05;a.pos.y=damp(a.pos.y+a.vel.y*dt,ty,4,dt);a.grounded=false;a.airT=0;a.stepOff=0;
    }else{if(a.swimming){a.swimming=false;a.grounded=true;a.pos.y=Math.max(a.pos.y,Math.min(fy,a.pos.y+.6))}
      if(a.grounded&&a.vel.y<=0&&fy>a.pos.y-.55){const d=a.pos.y-fy;if(d)a.stepOff=clamp(a.stepOff+d,-.6,.6);a.pos.y=fy;a.vel.y=0;a.airT=0}
      else{const was=a.grounded;a.grounded=false;a.airT+=dt;a.vel.y=Math.max(-55,a.vel.y-GRAV*dt);a.pos.y+=a.vel.y*dt;if(a.vel.y<a.fallV)a.fallV=a.vel.y;if(was)a.leftGround=t;
        if(a.pos.y<=fy&&a.vel.y<=0){a.pos.y=fy;land(a,-a.fallV,fy)}}}
    a.speed=Math.hypot(a.vel.x,a.vel.z);turn(a,dt);postDown(a)}
  function land(a,v){a.grounded=true;a.vel.y=0;a.fallV=0;const air=a.airT;a.airT=0;const bounce=a.isDown||a.dead;if(bounce&&v>5){a.vel.y=v*.22;a.grounded=false;a.vel.x*=.6;a.vel.z*=.6;G.audio?.play?.('land',{pos:a.pos,vol:.8});if(v<11)return}
    if(a.kind==='player'||a.dist<20){if(air>.25){G.audio?.play?.('land',{pos:a.pos,vol:clamp(v/12,.2,1)});if(v>7)G.fx?.dust?.(a.pos)}}
    G.bus.emit('actorLand',{actor:a,speed:v});
    let k=1;if(a.softLand>t)k=.45;if(v>12.2&&!a.dead){const d=(v-12.2)*9.5*k;hurt(a,d,{type:'fall'});if(!a.dead&&v>14.5&&k===1)a.knockDown(1.2+(v-14)*.08)}}
  // turning is limited by speed: on the spot a quick pivot, at a sprint a wide arc. The rate itself has inertia.
  function turn(a,dt){const y0=a.yaw,B=a.bal;if(B&&B.on){a.yaw=wrap(a.yaw+B.spin*dt);B.spin*=Math.exp(-4*dt);a.tw=0}
    else if(!a.busy){let ty=a.targetYaw;const v=a.speed;if(ty==null&&v>.4)ty=Math.atan2(a.vel.x,a.vel.z);if(ty!=null&&dt>0){const d=wrap(ty-a.yaw),K=a.turnK,W=K>=16?16:(v<.8?10:v<2.2?9:v<4.5?9-(v-2.2)*1.15:Math.max(4,6.35-(v-4.5)*1))*clamp(K/10,.85,1.2),w=clamp(d*K,-W,W),q=clamp(w-a.tw,-130*dt,130*dt);a.tw+=q;const st=a.tw*dt;if(Math.abs(d)<.002||st*d>0&&Math.abs(st)>=Math.abs(d)){a.yaw=wrap(ty);a.tw=0}else a.yaw=wrap(a.yaw+st)}else a.tw=0}else a.tw=0;
    if(dt>0)a.yawRate=damp(a.yawRate,wrap(a.yaw-y0)/dt,10,dt)}
  function postDown(a){if(!a.isDown||a.dead)return;if(a.getUpUntil){if(t>=a.getUpUntil){a.isDown=false;a.getUpUntil=0;a.anim=null;a.riseT=t+.6}return}
    const r=ragOf(a);let up;if(r){r.lie=r.asleep?(r.lie||0)+1:0;up=a.grounded&&(r.lie>18||t>a.downUntil+6);
      // the player does not wait until the last limb lies still: the longer it takes, the less calm the body has to be
      if(!up&&a.kind==='player'&&r.hit>0&&t>a.downUntil+.15)up=r.lie>3||Math.hypot(a.vel.x,a.vel.y,a.vel.z)<.2+(t-a.downUntil)*.8&&r.pelvis(V).y-Math.min(r.fh[0],r.fh[1])-r.org[1]<.6}else up=a.grounded&&Math.hypot(a.vel.x,a.vel.z)<1;
    if(up&&t>=a.downUntil){a.anim='getup';a.getUpUntil=t+Math.max(.5,getUp(a,r)-.12)}}
  /** the model is laid over the body: turned to its axis, pelvis over pelvis, then it gathers its limbs and stands up */
  function getUp(a,r){if(r){const front=!r.faceUp,y=wrap(r.heading()+(front?Math.PI:0)),k=a.object.scale.x,o=a.model.anim.lie(front,[0,0]),c=Math.cos(y),s=Math.sin(y);r.pelvis(V);a.pos.x=V.x-(o[0]*c+o[1]*s)*k;a.pos.z=V.z-(-o[0]*s+o[1]*c)*k;a.pos.y=floor(a.pos.x,a.pos.z,V.y+.3);a.vel.set(0,0,0);a.stepOff=0;a.yaw=y;a.targetYaw=null;a.object.position.copy(a.pos);a.object.rotation.set(0,y,0);hashDirty=true;
      return say(()=>a.model.getUp({speed:a.kind==='player'?1.7:1.25,front}))||.85}
    return say(()=>a.model.getUp?.({speed:a.kind==='player'?1.55:1.2}))||.85}

  /* ---------------- falling bodies ---------------- */
  const ragOf=a=>{const r=a.model&&a.model.anim&&a.model.anim.rag;return r&&r.on?r:null};
  const CARS=[],CP=[],ENV={floor,wall:(p,r,h)=>G.collision.resolveCircle(p,r,h,.2),cars:null};
  /** solid shape of a vehicle for bodies: bonnet, sloping windscreen, roof, boot */
  function carBox(v,n){const c=CP[n]||(CP[n]={top:null,slope:null}),h=vehH(v),flat=h>1.85||isBike(v);c.v_=v;c.x=v.pos.x;c.z=v.pos.z;c.y=v.pos.y||0;const cz=v.cz||0;c.c=Math.cos(v.yaw);c.s=Math.sin(v.yaw);c.x+=c.s*cz;c.z+=c.c*cz;c.hx=v.hx;c.hz=v.hz;c.v=v.speed||0;c.vx=v.vel?.x||0;c.vz=v.vel?.z||0;c.clear=.12;const b=h*.62,m=v.hz;
    c.top=flat?()=>h:u=>u>.46?b:u>.1?h+(b-h)*(u-.1)/.36:u>-.58?h:u>-.8?h+(b-h)*(-.58-u)/.22:b;c.slope=flat?()=>0:u=>u>.1&&u<=.46?(h-b)/(.36*m):u<-.58&&u>-.8?-(h-b)/(.22*m):0;return c}
  function ragPhysics(a,r,dt){const w=a.vel,L=r.last,p=a.pos;if(!L){r.last=[w.x,w.y,w.z,p.x,p.y,p.z];return}
    // moved or pushed by somebody else since the last frame?
    const mx=p.x-L[3],my=p.y-L[4],mz=p.z-L[5];if(mx*mx+my*my+mz*mz>.01){r.org[0]+=mx;r.org[1]+=my;r.org[2]+=mz}const dx=w.x-L[0],dy=w.y-L[1],dz=w.z-L[2];if(dx*dx+dy*dy+dz*dz>.0025)r.push(dx,dy,dz);
    ENV.cars=null;const vs=G.vehicles?.list;if(vs&&!a.noVehicleHit&&a.dist<90&&(!r.asleep||(frame+a.id)%2===0)){CARS.length=0;for(let i=0;i<vs.length;i++){const v=vs[i];if(!v||!v.pos||v===a.ignoreVehicle)continue;const q=v.hz+1.7,x=p.x-v.pos.x,z=p.z-v.pos.z;if(x>q||x<-q||z>q||z<-q||Math.abs(p.y-(v.pos.y||0))>6)continue;if(r.asleep){const c=Math.cos(v.yaw),s=Math.sin(v.yaw),lx=x*c-z*s,lz=x*s+z*c;if(Math.abs(v.speed||0)<.4){ // came to rest on a parked car: rolls off to the nearer side
          if(a.dead||Math.abs(lx)>v.hx+.7||Math.abs(lz)>v.hz+.7)continue;r.pelvis(V);if(V.y-floor(V.x,V.z,p.y-1)<.42)continue;const fr=v.hz-Math.abs(lz)<.45,k=1+.3*(r.off=(r.off||0)+1),q=fr?Math.sign(lz)*1.9*k:(Math.sign(lx)||1)*1.8*k;r.push(fr?q*s:q*c,.8,fr?q*c:-q*s)}
        else{if(Math.abs(lx)>v.hx+.9||Math.abs(lz)>v.hz+.9)continue;r.wake()}}CARS.push(carBox(v,CARS.length))}if(CARS.length)ENV.cars=CARS}
    if(r.asleep){a.speed=0;w.set(0,0,0);L[0]=L[1]=L[2]=0;if(!a.dead){a.grounded=true;a.airT=0} /* rests, even propped up on knees or arms: may get up */postDown(a);return}
    r.touch=0;r.step(dt,ENV);r.pelvis(V);const fy=Math.min(r.fh[0],r.fh[1])+r.org[1],hi=V.y-fy;p.x=V.x;p.z=V.z;p.y=Math.max(fy,V.y-.14);w.set(r.vel.x,r.vel.y,r.vel.z);const near=hi<.36;a.airT=near?0:a.airT+dt;a.grounded=near&&Math.abs(w.y)<2.5;a.fallV=0;a.speed=Math.hypot(w.x,w.z);L[0]=w.x;L[1]=w.y;L[2]=w.z;L[3]=p.x;L[4]=p.y;L[5]=p.z;hashDirty=true;
    if(r.touch&&t>a.hitCd){for(const c of CARS){const v=Math.abs(c.v);if(v>3){a.hitCd=t+.8;if(!a.dead)hurt(a,6+v*1.6,{by:c.v_.driver,type:'vehicle',silent:true});G.audio?.play?.('punch',{pos:p,vol:.5});break}}}
    if(r.bump>1.6||r.bumpW>2.5){const b=r.bump,q=r.bumpW;r.bump=r.bumpW=0;if(a.kind==='player'||a.dist<24)G.audio?.play?.('land',{pos:p,vol:clamp(Math.max(b,q)/9,.12,.9)});if(b>5&&a.dist<30)G.fx?.dust?.(p);if(!a.dead){if(b>12.2)hurt(a,(b-12.2)*9.5,{type:'fall'});else if(q>8)hurt(a,(q-7)*2.5,{type:'fall'})}}
    // water takes over
    const wl=p.y<2?water(p.x,p.z):-1e9;if(fy<wl-1.15&&V.y<wl-.35){if(a.dead){const o=a.object;o.position.copy(p);r.detach([p.x,p.y,p.z]);r.done=false;a.swimming=true}else{p.y=V.y-.95;a.swimming=false}G.fx?.splash?.(V.set(p.x,wl,p.z));G.audio?.play?.('splash',{pos:p});if(!a.dead){a.isDown=false;a.getUpUntil=0;a.anim=null;a.resetPose();a.swimming=true}return}
    postDown(a)}

  /* ---------------- balance ---------------- */
  // Inverted pendulum: a push gives the centre of mass a velocity. Where it would come to rest above a foot (capture point) is where the next step goes.
  // Small pushes only sway the trunk, bigger ones take one to four steps, beyond the reach of a step the body falls.
  const WG=2.2,WB=3.15,REACH=[.82,.6,.7];
  const reach=(a,dx,dz)=>{const c=Math.cos(a.yaw),s=Math.sin(a.yaw),l=Math.hypot(dx,dz)||1,f=(dx*s+dz*c)/l;return f>0?REACH[2]+(REACH[0]-REACH[2])*f*f:REACH[2]+(REACH[1]-REACH[2])*f*f};
  function shove(a,dv,o={}){if(a.dead||a.isDown||a.vehicle||a.motion||a.swimming||!a.grounded||a.removed)return false;const l=Math.hypot(dv.x,dv.z);if(!(l>.05))return false;const c=Math.cos(a.yaw),s=Math.sin(a.yaw),an=a.model.anim,mx=(dv.x*c-dv.z*s)/l,mz=(dv.x*s+dv.z*c)/l;
    if(an&&an.push&&!o.soft)an.push(mx,mz,clamp(l*.55,.15,1.5));const near=an&&(a.dist<26||a.kind==='player')&&an.g.on,pl=a.kind==='player';
    if(l<.5||!near||pl&&l<1.5){const k=pl?.5:.8;a.vel.x+=dv.x*k;a.vel.z+=dv.z*k;return'sway'}
    const B=a.bal||(a.bal={on:false,foot:0,u:0,T:.25,x:0,z:0,k:0,vx:0,vz:0,sx:0,sz:0,n:0,wait:0,step:false,spin:0,str:1,t:0}),was=B.on;
    B.vx=(was?B.vx:a.vel.x*.7)+dv.x;B.vz=(was?B.vz:a.vel.z*.7)+dv.z;const v=Math.hypot(B.vx,B.vz);B.light=!!o.light&&(!was||B.light);B.str=(a.kind==='player'?1.12:.9+Math.random()*.22)*(a.model.anim.loco.drunk>.3?.72:1)*(a.health<a.maxHealth*.3?.82:1);
    if(B.light){const m=reach(a,B.vx,B.vz)*WB*.8;if(v>m){B.vx*=m/v;B.vz*=m/v}}else if(v/WB>reach(a,B.vx,B.vz)*1.3*B.str){B.on=false;const q=ZV;q.x=dv.x*.75;q.y=.25;q.z=dv.z*.75;a.ragdoll({x:q.x,y:q.y,z:q.z},undefined,{h:o.h??1.3,flat:.6,tone:.95,legs:.55});return'fall'}
    B.spin=(o.spin||0)*(.6+Math.random()*.6)+(Math.random()-.5)*l*.5;if(!was){B.on=true;B.sx=a.pos.x;B.sz=a.pos.z;B.n=0;B.step=false;B.u=0;B.foot=-1;B.wait=.07+Math.random()*.06;B.t=0}else if(!B.step)B.wait=Math.min(B.wait,.05);B.k=clamp(v/2.6,.15,1);return'step'}
  const ZV={x:0,y:0,z:0};
  function balance(a,B,dt){const g=a.model.anim.g,X=g.X;B.t+=dt;if(!g.on&&B.t>.1||B.t>3){B.on=false;return}
    if(!B.step){ // both feet carry: the pressure goes where the body would come to rest, as far as the line between the feet allows
      const qx=a.pos.x+B.vx/WB,qz=a.pos.z+B.vz/WB,ex=X[3]-X[0],ez=X[5]-X[2],k=clamp(((qx-X[0])*ex+(qz-X[2])*ez)/(ex*ex+ez*ez+1e-6),0,1);B.sx=X[0]+ex*k;B.sz=X[2]+ez*k}
    const w2=B.step?WG*WG:WB*WB,dx=a.pos.x-B.sx,dz=a.pos.z-B.sz;B.vx+=dx*w2*dt;B.vz+=dz*w2*dt;let v=Math.hypot(B.vx,B.vz);
    if(B.wait>0)B.wait-=dt;
    const cx=a.pos.x+B.vx/WB-B.sx,cz=a.pos.z+B.vz/WB-B.sz,out=Math.hypot(cx,cz);
    if(!B.step&&B.wait<=0){if(out<.17||v<.18){const d=Math.exp(-7*dt);B.vx*=d;B.vz*=d;B.k*=Math.exp(-5*dt);if(v<.22){B.on=false;B.k=0}}
      else if(B.light&&B.n>=3){B.on=false;B.k=0} // brushed in a crowd: a few steps, then on
      else if(!B.light&&(B.n>=5||out>reach(a,cx,cz)*1.75*B.str)){B.on=false;a.ragdoll({x:B.vx*.3,y:.2,z:B.vz*.3},undefined,{h:1.3,flat:.8,tone:.9,legs:.4});return}
      else{ // which foot: the one in the air, after a step the other one, to the side the near one, otherwise the one that is further behind
        const c=Math.cos(a.yaw),s=Math.sin(a.yaw),lx=(cx*c-cz*s)/out,al=k=>(X[k*3]-a.pos.x)*cx+(X[k*3+2]-a.pos.z)*cz;B.foot=B.n?1-B.foot:g.st[0]===1?0:g.st[1]===1?1:Math.abs(lx)>.6?(lx>0?0:1):al(0)<al(1)?0:1;B.step=true;B.u=0;const o=B.foot,st=1-o,fx=X[st*3],fz=X[st*3+2],q=clamp(Math.hypot(a.pos.x-fx+B.vx*.56,a.pos.z-fz+B.vz*.56),0,reach(a,cx,cz)+.17*v)-((X[o*3]-fx)*cx+(X[o*3+2]-fz)*cz)/out;B.T=clamp(Math.max(.29-v*.035,q/4.6),.2,.38);B.sx=fx;B.sz=fz}}
    if(B.step){const T=B.T*(1-B.u);if(B.u<.7){ // aim at the capture point at touchdown; steps have a longest length and the legs do not cross
        const ch=Math.cosh(WG*T),sh=Math.sinh(WG*T),px=B.sx+dx*ch+B.vx/WG*sh,pz=B.sz+dz*ch+B.vz/WG*sh,ux=dx*WG*sh+B.vx*ch,uz=dz*WG*sh+B.vz*ch;let tx=px+ux/WB*1.12-B.sx,tz=pz+uz/WB*1.12-B.sz;const l=Math.hypot(tx,tz)||1,m=reach(a,tx,tz)+.17*v;if(l>m){tx*=m/l;tz*=m/l}
        const c=Math.cos(a.yaw),s=Math.sin(a.yaw),sg=B.foot?-1:1,o=1-B.foot;tx+=B.sx+c*sg*.08;tz+=B.sz-s*sg*.08;const q=((tx-X[o*3])*c-(tz-X[o*3+2])*s)*sg;if(q<.15){tx+=c*sg*(.15-q);tz-=s*sg*(.15-q)}const e=B.u?1-Math.exp(-22*dt):1;B.x+=(tx-B.x)*e;B.z+=(tz-B.z)*e}
      B.u+=dt/B.T;if(B.u>=1){B.u=1;B.step=false;B.n++;B.wait=.05;B.k*=.72;const k=.9;B.vx*=k;B.vz*=k;if(a.dist<18)G.audio?.play?.('step',{pos:a.pos,vol:.3})}}
    const lim=4;v=Math.hypot(B.vx,B.vz);if(v>lim){B.vx*=lim/v;B.vz*=lim/v}a.vel.x=B.vx;a.vel.z=B.vz}

  function separate(dt){if(hashDirty)rehash();
    for(let i=0;i<list.length;i++){const a=list[i];if(a.vehicle||a.dead||a.isDown||a.motion||a.dist>60)continue;const ci=Math.floor(a.pos.x/CELL),cj=Math.floor(a.pos.z/CELL);
      for(let u=ci-1;u<=ci+1;u++)for(let w=cj-1;w<=cj+1;w++)for(let n=head[key(u,w)];n>=0;n=next[n]){if(n<=i)continue;const b=list[n];if(!b||b.vehicle||b.dead||b.isDown||b.motion)continue;
        const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d2=dx*dx+dz*dz;if(d2>.4225||Math.abs(a.pos.y-b.pos.y)>1.5)continue;const d=Math.sqrt(d2)||.01,nx=d2>1e-6?dx/d:1,nz=d2>1e-6?dz/d:0,p=(.65-d);
        const wa=a.kind==='player'?.2:b.kind==='player'?.8:.5;const k=Math.min(p,3*dt+.01);a.pos.x-=nx*k*wa;a.pos.z-=nz*k*wa;b.pos.x+=nx*k*(1-wa);b.pos.z+=nz*k*(1-wa);
        const rel=(a.vel.x-b.vel.x)*nx+(a.vel.z-b.vel.z)*nz;if(rel<.7)continue;const pl=a.kind==='player'?a:b.kind==='player'?b:null;
        if(pl){const o=pl===a?b:a,g=pl===a?1:-1,gx=nx*g,gz=nz*g;if(rel>2.6&&t>o.bumpCd){o.bumpCd=t+2.5;o.touchCd=t+.7;G.bus.emit('actorBump',{a:pl,b:o,speed:rel});const sd=spinOf(o,pl,gx,gz);
              if(rel>5.8&&o.kind!=='clerk'){o.ragdoll({x:gx*rel*.5,y:.7,z:gz*rel*.5},1,{h:1.2,flat:.6,tone:.85});pl.vel.x-=gx*rel*.35;pl.vel.z-=gz*rel*.35;pl.shove({x:-gx*.5,z:-gz*.5});G.audio?.play?.('punch',{pos:o.pos,vol:.5})}
              else{o.shove({x:gx*rel*.42,z:gz*rel*.42},{spin:sd*rel*.7});pl.vel.x-=gx*rel*.18;pl.vel.z-=gz*rel*.18;pl.model.anim?.push?.(...toModel(pl,-gx,-gz),.35)}
              if(o.kind==='ped')o.say(BUMP[Math.random()*BUMP.length|0],1.8)}
          else if(t>(o.touchCd||0)&&!(o.bal&&o.bal.on)){o.touchCd=t+.7;o.shove({x:gx*Math.min(1.2,.35+rel*.35),z:gz*Math.min(1.2,.35+rel*.35)},{light:true,spin:spinOf(o,pl,gx,gz)*rel*.5})}}
        else if(rel>1.1&&a.dist<24&&t>(b.touchCd||0)&&t>(a.touchCd||0)){a.touchCd=b.touchCd=t+1.2;const k=Math.min(1.1,rel*.3);if(!(b.bal&&b.bal.on))b.shove({x:nx*k,z:nz*k},{light:true,spin:spinOf(b,a,nx,nz)*rel*.4});if(!(a.bal&&a.bal.on))a.shove({x:-nx*k*.6,z:-nz*k*.6},{light:true})}}}}
  /** a hit beside the middle of the body turns it: -1..1 from the direction of the other one's movement */
  const spinOf=(o,by,nx,nz)=>{const v=Math.hypot(by.vel.x,by.vel.z)||1,m=(by.vel.z*nx-by.vel.x*nz)/v;return clamp(-m*1.6,-1,1)};
  const TM=[0,0];const toModel=(a,x,z)=>{const c=Math.cos(a.yaw),s=Math.sin(a.yaw);TM[0]=x*c-z*s;TM[1]=x*s+z*c;return TM};

  /* ---------------- visuals ---------------- */
  /** visible height of the body: a spring that aims at the floor a little ahead, so the pelvis starts to rise or sink before the step and never jerks */
  const HW=15,LEAD=2/HW;
  function height(a,dt){if(a.grounded&&a.dist<26&&!a.isDown&&!a.dead&&!a.motion&&!a.vehicle&&dt>0){let y=a.pos.y;const mv=a.speed>.25;if(!mv&&Math.abs(a.stepOff)+Math.abs(a.stepV)<.002){a.stepOff=a.stepV=0;return}
      if(mv&&!a.vehStand){if((frame+a.id)&1||a.kind==='player')a.aheadY=floor(a.pos.x+a.vel.x*LEAD,a.pos.z+a.vel.z*LEAD,y+STEP);const h=a.aheadY;if(Math.abs(h-y)<.66)y=h}
      a.stepV+=((y-a.pos.y-a.stepOff)*HW*HW-2*HW*a.stepV)*dt;a.stepOff+=a.stepV*dt}
    else{a.stepV=0;a.stepOff=damp(a.stepOff,0,13,dt)}}
  function visual(a,dt){const dx=a.pos.x-camP.x,dy=a.pos.y+1-camP.y,dz=a.pos.z-camP.z,d=Math.hypot(dx,dy,dz);a.dist=d;const pl=a.kind==='player';
    const far=Math.min(150,(G.render?.quality?.drawDist||300)*.5);const front=dx*camF.x+dy*camF.y+dz*camF.z;
    let vis=pl||(d<far&&(d<4||front>-1.5&&front>d*.35));if(a.vehicle&&!pl&&(d>42||a.vehicle.hideOccupants&&!a.vehicle.cab))vis=false;a.visible=vis;a.object.visible=vis&&!a.hidden;
    const lod=pl||d<16?0:d<42?1:2;if(vis&&lod!==a.lod){a.lod=lod;say(()=>a.model.setLOD?.(lod))}
    height(a,dt);
    if(!a.vehicle){a.object.position.set(a.pos.x,a.pos.y+a.stepOff-(a.sink||0),a.pos.z);const o=a.object.rotation;
      // tumble while thrown (the model leans into turns by itself)
      let rz=0,rx=0;if((a.isDown||a.dead)&&!a.grounded&&a.airT>.08&&a.model.down!=='rag')rx=clamp(-a.vel.y*.12,-.9,.9);const z=o.z||rz?damp(o.z,rz,8,dt):0,x=o.x||rx?damp(o.x,rx,8,dt):0;if(o.y!==a.yaw||z!==o.z||x!==o.x)o.set(Math.abs(x)<1e-4?0:x,a.yaw,Math.abs(z)<1e-4?0:z)}
    a.acc+=dt;const every=pl||d<22?1:d<50?2:vis?3:8;if((frame+a.id)%every)return;const adt=a.acc;a.acc=0;if(!vis&&d>far)return;
    const an=a.model.anim,LOCO=an?an.loco:LOCO0,s=Math.sin(a.yaw),c=Math.cos(a.yaw);LOCO.floor=FLOOR0;if(pl&&an)an.S.fq=.01;LOCO.speed=a.vel.x*s+a.vel.z*c;LOCO.strafe=-a.vel.x*c+a.vel.z*s;LOCO.aiming=a.aiming;LOCO.crouch=a.crouch;LOCO.air=!a.grounded&&!a.swimming&&(a.airT>.12||a.jumpT>t-.2)&&!a.isDown&&!a.dead&&!a.motion||!!a.motion?.air;LOCO.swim=a.swimming&&!a.dead;
    const v=a.vehicle,bk=!!v&&isBike(v);LOCO.drive=!!v&&!a.dead?(a.seat===0?(bk?'bike':'drive'):(bk?'bike_passenger':'passenger')):false;LOCO.sit=v?false:a.sitting||false;LOCO.seatY=v?(v.seatY??0):(a.seatY??null);LOCO.grips=bk&&a.seat===0?turnGrips(v):null;LOCO.seat=v?.M?.seat||null;LOCO.upright=v?.M?.upright||0;LOCO.steer=v?.controls?.steer||0;LOCO.pose=a.pose||null;LOCO.combat=!!a.combatStance;LOCO.panic=!!a.panic;LOCO.injured=!a.dead&&a.health<a.maxHealth*.3&&a.speed<4?.8:0;if(!pl&&d<20&&t>a.gazeT)gaze(a);LOCO.look=pl?lookOf(a):d<24?(frame+a.id)&3?LOCO.look:lookOf(a):null;LOCO.talk=a.talkT>t?1:0;a.stillT=!v&&a.speed<.2&&!a.aiming&&!a.crouch&&!a.combatStance&&(a.weapon||'fists')==='fists'?(a.stillT||0)+adt:0;LOCO.idle=a.idleClip||(a.stillT>5?IDLES[Math.floor(a.stillT/9+a.id*.7)%IDLES.length]:null);const wr=(pl||d<13)&&!v&&!a.dead&&!a.isDown&&a.grounded&&!a.swimming&&!a.sitting&&!(a.vehStand&&Math.abs(a.vehStand.speed||0)>.2);if(wr){const o=a.object.position;ROOT[0]=o.x;ROOT[1]=o.y;ROOT[2]=o.z;ROOT[3]=a.object.scale.x}LOCO.root=wr?ROOT:null;if(pl){if(!wr){const o=a.object.position;ROOT[0]=o.x;ROOT[1]=o.y;ROOT[2]=o.z;ROOT[3]=a.object.scale.x}LOCO.at=ROOT}else LOCO.at=LOCO.root;LOCO.bal=a.bal&&a.bal.on?a.bal:null;if(a.motion&&!a.motion.air&&adt>0){const m=a.motion,o=m.lx===undefined;const vx=o?0:(a.pos.x-m.lx)/adt,vz=o?0:(a.pos.z-m.lz)/adt;m.lx=a.pos.x;m.lz=a.pos.z;if(m.walk){LOCO.speed=vx*s+vz*c;LOCO.strafe=-vx*c+vz*s}}
    if(a.aiming){let ty=a.yaw,tp=0;const tg=a.aimAt;if(a.kind==='player'){const p=a.aimPoint;ty=Math.atan2(p.x-a.pos.x,p.z-a.pos.z);tp=Math.atan2(p.y-(a.pos.y+(a.crouch?1:1.42)),Math.max(.6,Math.hypot(p.x-a.pos.x,p.z-a.pos.z)))}else if(tg){const p=tg.pos||tg;ty=Math.atan2(p.x-a.pos.x,p.z-a.pos.z);tp=Math.atan2(p.y-a.pos.y,Math.max(1,Math.hypot(p.x-a.pos.x,p.z-a.pos.z)))}LOCO.aimYaw=clamp(wrap(ty-a.yaw),-1.2,1.2);LOCO.aimPitch=clamp(tp,-1.1,1.1)}else LOCO.aimYaw=LOCO.aimPitch=0;
    if(v){LOCO.speed=bk?v.speed||0:0;LOCO.strafe=0}
    if(!an)say(()=>a.model.setLoco?.(LOCO));try{a.model.update?.(adt)}catch(e){oops(e)}}
  /** handlebar ends after steering (rotation about the fork axis), vehicle space */
  const GR=new Float32Array(6);function turnGrips(v){const g=v.M?.grips,f=v.m?.fork;if(!g)return null;if(!f||!v.steerA)return g;const c=Math.cos(v.steerA),s=Math.sin(v.steerA),[,ay,az]=f.axis;for(let i=0;i<6;i+=3){const x=g[i]-f.at[0],y=g[i+1]-f.at[1],z=g[i+2]-f.at[2],d=(ay*y+az*z)*(1-c);GR[i]=x*c+(ay*z-az*y)*s+f.at[0];GR[i+1]=y*c+az*x*s+ay*d+f.at[1];GR[i+2]=z*c-ay*x*s+az*d+f.at[2]}return GR}
  const isBike=v=>v.bike||v.isBike||/^bike/.test(v.model||'');

  /* speech bubbles: UI module if it offers one, otherwise a tiny DOM pool */
  const pool=[];const pr=new THREE.Vector3();
  function bubble(a,text,secs){if(!text)return;const f=G.ui&&(G.ui.bubble||G.ui.speech);if(f){say(()=>f.call(G.ui,a,text,secs));return}if(a.dist>28&&a.kind!=='player')return;
    let b=pool.find(x=>x.a===a)||pool.find(x=>!x.a);if(!b){if(pool.length>=4){b=pool.reduce((m,x)=>x.t<m.t?x:m)}else{const el=document.createElement('div');el.style.cssText='position:absolute;left:0;top:0;max-width:190px;padding:5px 9px;border-radius:9px;background:rgba(12,13,16,.8);color:#f3efe6;font:600 12px/1.25 var(--body,system-ui);text-align:center;pointer-events:none;will-change:transform;display:none';G.uiRoot.append(el);b={el,a:null,t:0};pool.push(b)}}
    b.a=a;b.t=t+secs;b.el.textContent=text}
  function bubbles(){for(const b of pool){if(!b.a)continue;if(t>b.t||b.a.dead||b.a.removed||b.a.dist>30){b.a=null;b.el.style.display='none';continue}pr.set(b.a.pos.x,b.a.pos.y+2.1,b.a.pos.z).project(G.camera3);if(pr.z>1){b.el.style.display='none';continue}
    const z=G.ui?.scale||1;b.el.style.display='';const W=innerWidth/z,h=(b.el.offsetWidth||120)/2+8,bx=(pr.x+1)*W/2;if(bx<-20||bx>W+20){b.el.style.display='none';continue}   // kept whole inside the screen
    b.el.style.transform=`translate(${clamp(bx,h,W-h)|0}px,${((1-pr.y)*innerHeight/2/z)|0}px) translate(-50%,-100%)`}}

  /* ---------------- corpses ---------------- */
  function corpses(){let n=0,old=null;for(const a of list){if(!a.dead||a.kind==='player'||a.keepCorpse)continue;const age=t-a.diedAt;n++;if(!old||a.diedAt<old.diedAt)old=a;
      if((age>18&&!a.object.visible)||age>70||a.dist>140){A.remove(a);return}if(age>66)a.sink=(age-66)*.12}
    if(n>CORPSE_MAX&&old&&t-old.diedAt>4)A.remove(old)}

  const A={list,near,nearest,hurt,die,water,exitPoint,Actor,
    spawn(o){const a=new Actor(o||{});a.dist=Math.hypot(a.pos.x-camP.x,a.pos.z-camP.z);list.push(a);hashDirty=true;return a},
    remove(a){if(!a||a.removed)return;a.removed=true;if(a.vehicle){const v=a.vehicle;if(v.occupants)v.occupants[a.seat]=undefined;if(v.driver===a)v.driver=null;a.vehicle=null}const i=list.indexOf(a);if(i>=0)list.splice(i,1);hashDirty=true;a.object.removeFromParent();say(()=>a.model.dispose?.())},
    /** chest position, valid on foot, lying and in vehicles */
    bodyPos(a,out){return out.set(a.pos.x,a.pos.y+(a.vehicle?.75:a.dead||a.isDown?.25:a.crouch?.8:a.swimming?1.45:1.25),a.pos.z)},
    update(dt){t=G.time;frame++;hashDirty=true;camP.copy(G.camera3.position);G.camera3.getWorldDirection(camF);
      for(let i=0;i<list.length;i++){const a=list[i];if(a.dead||!a.brain)continue;a.brainAcc+=dt;const ev=a.kind==='player'||a.dist<60||a.vehicle?1:3;if((frame+a.id)%ev)continue;const b=a.brainAcc;a.brainAcc=0;a.brain.update(a,b)}
      for(let i=0;i<list.length;i++){const a=list[i];if(a)physics(a,dt)}
      hashDirty=true;separate(dt);hashDirty=true;if(frame%20===0)corpses()},
    lateUpdate(dt){t=G.time;for(let i=0;i<list.length;i++)if(!list[i].vehicle)visual(list[i],dt);if(!G.camera?.syncsSeats)A.syncSeats(dt)},
    /** called by the camera, i.e. after the vehicles module has posed the bodies – otherwise drivers trail one frame behind */
    syncSeats(dt){for(let i=0;i<list.length;i++){const a=list[i],v=a.vehicle;if(!v)continue;if(v.removed||(G.vehicles?.list&&(frame+a.id)%30===0&&!G.vehicles.list.includes(v))){a.leaveVehicle();continue}
        if(v.seatPos){const r=v.seatPos(a.seat,V);if(r&&r!==V)V.copy(r)}else V.copy(v.pos);a.pos.set(V.x,v.pos.y,V.z);a.object.position.copy(V);if(v.object)a.object.quaternion.copy(v.object.quaternion);else a.object.rotation.set(0,v.yaw,0);a.yaw=v.yaw;if(v.vel)a.vel.copy(v.vel);a.speed=Math.abs(v.speed||0);visual(a,dt)}
      bubbles()},
  };
  return A}
