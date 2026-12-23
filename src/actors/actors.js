// Shared humanoid actor: movement, collision, gravity, water, knock-downs, vehicle impacts, seats, LOD.
// Used by the player, pedestrians, cops, gangs and clerks. AI modules set actor.brain={update(actor,dt)}.
//
// Extra API beyond the contract (safe to use):
//   actors.hurt(actor,amount,{by,type,dir,pos,silent}) -> damage dealt   (G.combat.damage should end here)
//   actors.near(x,z,r,filter,out?)   actors.nearest(x,z,r,filter)   actors.bodyPos(actor,out) (chest, also in vehicles)
//   actor.accel, actor.crouch, actor.stunUntil, actor.invulnerable, actor.keepCorpse, actor.noVehicleHit
//   actor.pose (looping clip name while standing), sitting ('sit'|'bench'…), panic, combatStance, lookDir {yaw,pitch}, aimAt (actor|vec)
//   actor.knockDown(secs), actor.path(points,secs,onEnd) scripted motion, actor.jump(v), actor.warp(x,z,yaw,y)
// Events: actorHurt {actor,amount,by,type,dir,pos}, actorDied {actor,by,cause}, actorBump {a,b,speed}, actorLand {actor,speed}
import * as THREE from 'three';
import {clamp,damp,angDamp,wrap} from '../core/util.js';

const GRAV=22,STEP=.45,CORPSE_MAX=10;
const PAIN=['Au!','Ah!','Hey!','Lass das!'],BUMP=['Ey, pass auf!','Augen auf!','Hast du sie noch alle?','Sachte, sachte!','He!','Kannst du nicht gucken?'];

export default function create(G){
  const list=[];let nid=1,t=0,frame=0;
  const V=new THREE.Vector3(),V2=new THREE.Vector3(),camF=new THREE.Vector3(),camP=new THREE.Vector3();
  const LOCO={speed:0,strafe:0,aiming:false,aimYaw:0,aimPitch:0,crouch:false,air:false,swim:false,drive:false,sit:false,seatY:null,grips:null,seat:null,pose:null,combat:false,panic:false,injured:0,look:null,idle:null,steer:0,foot:null},FOOT=[0,0,0,0];
  const IDLES=['idle','idle_look','idle','idle_hips','idle','idle_cross'];   // someone who waits shifts their weight now and then
  /** ground under both feet for the leg solver (near actors only) */
  function footing(a){const f=a.model?.anim?.feet;if(!f||a.vehicle||a.dead||a.isDown||!a.grounded||a.swimming||a.motion||a.sitting)return null;const s=Math.sin(a.yaw),c=Math.cos(a.yaw),y0=a.pos.y+(a.stepOff||0);
    for(let i=0;i<2;i++){const x=f[i*2],z=f[i*2+1],at=q=>{const h=G.collision.floorAt(a.pos.x+x*c+q*s,a.pos.z-x*s+q*c,a.pos.y+.45)-y0;return Math.abs(h)<.36?h:0},h=at(z-.05),t=at(z+.13);FOOT[i]=Math.abs(t-h)<.11?h+(t-h)*.28:Math.max(h,t);FOOT[i+2]=Math.abs(t-h)<.11?-Math.atan2(t-h,.18):0}return FOOT}
  const say=(f,...a)=>{try{return f(...a)}catch(e){if(!say.w){say.w=1;console.warn('[actors]',e)}}};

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

  class Actor{
    constructor(o){
      this.id=nid++;this.kind=o.kind||'ped';this.role=o.role||'civ';this.faction=o.faction||(this.kind==='cop'?'police':this.kind==='gang'?'gang':this.kind==='player'?'player':'civ');
      this.look=o.look||say(()=>G.characters.randomLook(o.district||G.city.districtAt(o.x||0,o.z||0),o.sex,o.role))||{};
      this.pos=new THREE.Vector3(o.x||0,0,o.z||0);this.vel=new THREE.Vector3();this.wx=0;this.wz=0;this.speed=0;
      this.yaw=o.yaw||0;this.targetYaw=null;this.turnK=o.turnK||10;this.yawRate=0;
      this.health=this.maxHealth=o.maxHealth||o.health||100;if(o.health)this.health=o.health;this.armor=o.armor||0;this.dead=false;
      this.radius=.32;this.height=1.8;this.accel=o.accel||16;this.weapon=o.weapon||'fists';this.aiming=false;this.crouch=false;
      this.downUntil=0;this.isDown=false;this.getUpUntil=0;this.stunUntil=0;this.invulnerable=!!o.invulnerable;
      this.vehicle=null;this.seat=-1;this.brain=o.brain||null;this.grounded=true;this.airT=0;this.swimming=false;this.fallV=0;this.stepOff=0;this.motion=null;
      this.hitCd=0;this.painCd=0;this.bumpCd=0;this.diedAt=0;this.dist=0;this.visible=true;this.lod=-1;this.acc=0;this.brainAcc=0;this.anim=null;this.standOn=null;this.removed=false;
      for(const k in o)if(!(k in this)&&k!=='x'&&k!=='y'&&k!=='z')this[k]=o[k];
      this.pos.y=G.collision.floorAt(this.pos.x,this.pos.z,o.y!=null?o.y+.6:1e9);if(o.y==null&&this.pos.y>G.collision.groundAt(this.pos.x,this.pos.z)+3)this.pos.y=G.collision.groundAt(this.pos.x,this.pos.z);
      this.model=G.characters.create(this.look);this.object=this.model.object;this.object.position.copy(this.pos);this.object.rotation.order='YXZ';this.object.rotation.y=this.yaw;G.scene.add(this.object);
      if(this.weapon!=='fists')this.showWeapon();
    }
    /** desired ground velocity in world m/s; stays until changed */
    move(vx,vz){this.wx=vx;this.wz=vz}
    stop(){this.wx=this.wz=0}
    face(yaw){this.targetYaw=yaw}
    lookAt(x,z){this.targetYaw=Math.atan2(x-this.pos.x,z-this.pos.z)}
    forward(out=new THREE.Vector3()){return out.set(Math.sin(this.yaw),0,Math.cos(this.yaw))}
    get busy(){return this.dead||this.isDown||!!this.motion||t<this.stunUntil}
    get down(){return this.isDown}
    play(name,opts){return say(()=>this.model.play?.(name,opts||{}))}
    /** drop every clip and ragdoll state, back to locomotion */
    resetPose(){say(()=>{const m=this.model;m.stop?.();if(m.anim){m.anim.rag=null;m.anim.down=null;m.force=true}});this.object.rotation.x=this.object.rotation.z=0}
    showWeapon(id=this.weapon){const w=G.combat?.weapons?.[id];say(()=>this.model.hold?.(id==='fists'?null:(w?(w.geo||null):id)))}
    say(text,secs=2.6){this.model.face?.say(text,secs*.75);bubble(this,text,secs)}
    hurt(n,o){return hurt(this,n,o)}
    jump(v=6.8){if(!this.grounded||this.busy)return false;this.vel.y=v;this.grounded=false;this.airT=.02;this.jumpT=t;this.standOn=null;return true}
    /** scripted move through [x,y,z] points (vault, climb, door slide) – collision and gravity are off meanwhile */
    path(points,secs,onEnd,opts={}){this.motion={p:points.map(p=>p.isVector3?p.clone():new THREE.Vector3(p[0],p[1],p[2])),t:0,dur:secs,onEnd,from:this.pos.clone(),...opts};this.vel.set(0,0,0);this.grounded=false}
    warp(x,z,yaw,y){this.pos.set(x,y!=null?G.collision.floorAt(x,z,y+.6):G.collision.floorAt(x,z,G.collision.groundAt(x,z)+.6),z);if(yaw!=null)this.yaw=yaw;this.targetYaw=null;this.vel.set(0,0,0);this.wx=this.wz=0;this.motion=null;this.stepOff=0;this.fallV=0;this.grounded=true;this.airT=0;this.swimming=false;hashDirty=true;this.object.position.copy(this.pos);this.object.rotation.set(0,this.yaw,0)}
    knockDown(secs=1.6){if(this.dead||this.vehicle)return;if(!this.isDown||this.getUpUntil){this.fallAnim(null);this.anim='down'}this.isDown=true;this.getUpUntil=0;this.downUntil=Math.max(this.downUntil,t+secs)}
    /** visual collapse: physics ragdoll near the camera, authored fall otherwise. v = world impulse for the limbs */
    fallAnim(v,cause){const m=this.model,rag=m.ragdoll&&this.dist<45&&v&&(Math.hypot(v.x,v.z)>1.2||v.y>1);if(rag){this.object.rotation.y=this.yaw;m.ragdoll({x:v.x*.45,y:clamp((v.y||0)*.35,0,2),z:v.z*.45});return}
      const f=v?Math.sin(this.yaw)*(v.x||0)+Math.cos(this.yaw)*(v.z||0):0;this.play(f>.3?'fall_front':'fall_back',{loop:false,hold:true,fade:.1,speed:this.dead?1.2:1.5})}
    /** throw the body with a velocity impulse (m/s) */
    ragdoll(imp,secs){if(this.vehicle||this.removed)return;this.motion=null;if(imp){this.vel.x+=imp.x||0;this.vel.y=Math.max(this.vel.y,imp.y||0);this.vel.z+=imp.z||0;if((imp.y||0)>.5){this.grounded=false;this.airT=.2;this.standOn=null}}
      const s=Math.hypot(this.vel.x,this.vel.z);if(!this.dead&&(!this.isDown||this.getUpUntil)){this.fallAnim(imp||this.vel);this.anim='down';this.isDown=true;this.getUpUntil=0}this.knockDown(secs??1.4+Math.min(2,s*.12))}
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
      G.audio?.play?.(a.look?.sex==='f'?'hurt_f':'hurt_m',{pos:a.pos,vol:.7});if(a.kind==='ped'&&Math.random()<.35)a.say(PAIN[Math.random()*PAIN.length|0],1.4)}
    if(type==='explosion'&&!a.vehicle){V.set(dir?.x||0,0,dir?.z||0);if(V.lengthSq()<.01)V.set(Math.sin(a.yaw+3),0,Math.cos(a.yaw+3));V.normalize().multiplyScalar(4+n*.05);V.y=4+n*.03;a.ragdoll(V)}
    return n}
  /** not an Actor: vehicles take it themselves, plain stand-ins only lose health */
  function foreign(o,n,src){if(typeof o.damage==='function'){o.damage(n,src);return n}
    if(typeof o.health!=='number')return 0;o.health=Math.max(0,o.health-n);G.bus.emit('actorHurt',{actor:o,amount:n,...src});if(o.health<=0){o.dead=true;G.bus.emit('actorDied',{actor:o,by:src.by,cause:src.type})}return n}
  function die(a,by,cause,dir){if(!a||a.dead||a.removed)return;if(!(a instanceof Actor)){foreign(a,1e9,{by,type:cause,dir});return}a.dead=true;a.health=0;a.diedAt=t;a.aiming=false;a.wx=a.wz=0;a.motion=null;
    if(a.vehicle){const v=a.vehicle;if(v.driver===a&&v.controls){v.controls.throttle=0;v.controls.steer=(Math.random()-.5)*.5;v.controls.horn=Math.random()<.4}}
    else{if(dir&&!(cause==='fall')){const k=cause==='explosion'?7:cause==='shotgun'?4:1.6;a.vel.x+=(dir.x||0)*k;a.vel.z+=(dir.z||0)*k;if(cause==='explosion'){a.vel.y=5;a.grounded=false;a.airT=.2}}
      if(a.anim!=='down'||a.model.down==null&&!a.isDown)a.fallAnim(dir?{x:(dir.x||0)*(cause==='melee'?1:cause==='explosion'?8:3.4),y:cause==='explosion'?5:.4,z:(dir.z||0)*(cause==='melee'?1:cause==='explosion'?8:3.4)}:null,cause);a.anim='dead'}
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
      if((a.isDown||a.dead)){if(vs>3&&t>a.hitCd){a.hitCd=t+.8;if(!a.dead)hurt(a,10+vs*2,{by:v.driver,type:'vehicle'});a.vel.x+=vvx*.25;a.vel.z+=vvz*.25;G.fx?.blood?.(a.pos,V.set(0,1,0));G.audio?.play?.('punch',{pos:a.pos,vol:.6})}continue}
      if(t<a.hitCd&&!a.grounded)continue;
      a.pos.x+=wx*Math.min(pen,.35);a.pos.z+=wz*Math.min(pen,.35);a.touchVehicle=v}
    a.vehFloor=stand?sy:-1e9;a.vehStand=stand}
  function impact(a,v,s,vx,vz,nx,nz,lx){const by=v.driver||null,mine=a.kind==='player';let dmg=Math.pow(Math.max(0,s-3),1.35)*2.6*(mine?.6:1);const heavy=(v.mass||0)>4000||v.hz>3.2;if(heavy)dmg*=1.4;
    const l=Math.hypot(vx,vz)||1,k=.8,up=clamp(1.2+s*.3,2,7);
    // low, fast cars scoop the victim over the bonnet; trucks throw it forward
    V.set(vx*(heavy?1.05:k)+nx*1.2,up,vz*(heavy?1.05:k)+nz*1.2);if(!heavy&&s>8){V.x*=.72;V.z*=.72;V.y+=1.6}
    // glancing blow: sideways
    const side=lx/(v.hx||1);V.x+=vz/l*side*1.4*0+Math.cos(v.yaw)*side*1.6;V.z-=Math.sin(v.yaw)*side*1.6;
    a.vel.set(0,0,0);const imp={x:V.x,y:V.y,z:V.z};
    if(s>5||a.dead)a.ragdoll(imp);else{a.vel.x=V.x*.7;a.vel.z=V.z*.7;a.stunUntil=t+.45}
    G.audio?.play?.(s>9?'crash_s':'punch',{pos:a.pos,vol:.9});if(s>8){V2.copy(a.pos);V2.y+=1;G.fx?.blood?.(V2,V.set(vx/l,.3,vz/l))}
    const was=a.dead;hurt(a,dmg,{by,type:'vehicle',dir:{x:vx/l,y:0,z:vz/l},pos:a.pos});
    G.bus.emit('vehicleHit',{vehicle:v,impulse:s*.6,actor:a});
    if(by&&by===G.player&&!mine&&!was)say(()=>G.police?.crime?.(a.dead?(a.kind==='cop'?'kill_cop':'kill'):'hit_ped',{pos:a.pos,victim:a,cause:'vehicle'}));
    if(by===G.player)G.camera?.shake?.(Math.min(.5,s*.03))}

  function physics(a,dt){
    if(a.vehicle)return;
    if(a.motion){const m=a.motion;m.t+=dt/m.dur;const n=m.p.length,u=clamp(m.t)*n,i=Math.min(n-1,u|0),f=u-i,A=i?m.p[i-1]:m.from,B=m.p[i];const e=f*f*(3-2*f);a.pos.lerpVectors(A,B,m.linear?f:n>1?f*.4+e*.6:e);if(m.arc)a.pos.y+=Math.sin(clamp(m.t)*Math.PI)*m.arc;a.stepOff=0;if(m.t>=1){a.motion=null;a.grounded=true;a.airT=0;a.fallV=0;m.onEnd&&say(m.onEnd)}turn(a,dt);return}
    const down=a.dead||a.isDown,stun=t<a.stunUntil;let wx=0,wz=0;if(!down&&!stun){wx=a.wx;wz=a.wz}
    // horizontal acceleration
    const acc=a.swimming?5:!a.grounded?(down?.4:5):down?9:stun?8:(wx||wz)?a.accel:a.accel*1.35;let dx=wx-a.vel.x,dz=wz-a.vel.z;const dl=Math.hypot(dx,dz);if(dl>1e-4){const k=Math.min(1,acc*dt/dl);a.vel.x+=dx*k;a.vel.z+=dz*k}
    const ox=a.pos.x,oz=a.pos.z,sp=Math.hypot(a.vel.x,a.vel.z);
    // idle and settled: skip collision entirely (cheap crowds)
    const still=sp<.02&&a.grounded&&!a.vehStand;
    if(!still){const n=clamp(Math.ceil(sp*dt/.28),1,6),far=a.dist>55&&a.kind!=='player';let hit=false;a.height=a.crouch?1.2:down?.6:1.8;
      for(let i=0;i<n;i++){a.pos.x+=a.vel.x*dt/n;a.pos.z+=a.vel.z*dt/n;if(!far||(frame+a.id)%3===0)hit=G.collision.resolveCircle(a.pos,a.radius,a.height,a.grounded?STEP:.25)||hit}
      if(hit){const k=dt>0?1/dt:0,rx=(a.pos.x-ox)*k,rz=(a.pos.z-oz)*k,rs=Math.hypot(rx,rz);if(down&&sp>9&&rs<sp*.4&&!a.dead)hurt(a,(sp-7)*2.5,{type:'fall'});if(rs<sp){a.vel.x=rx;a.vel.z=rz}a.blocked=rs<sp*.4}else a.blocked=false}
    if(a.dist<90||a.kind==='player')hitByVehicles(a);else{a.vehStand=null;a.vehFloor=-1e9}
    if(a.vehicle)return;
    // vertical
    if(still&&!a.vehStand&&(frame+a.id)%8){a.speed=0;turn(a,dt);postDown(a);return}
    let fy=floor(a.pos.x,a.pos.z,a.pos.y+(a.grounded?STEP:.25));if(a.vehStand&&a.vehFloor>fy){fy=a.vehFloor;const v=a.vehStand;if(v.vel&&a.grounded){a.pos.x+=v.vel.x*dt;a.pos.z+=v.vel.z*dt;if(Math.abs(v.speed||0)>11&&!down)a.ragdoll({x:-v.vel.x*.1,y:2,z:-v.vel.z*.1})}}
    const wl=a.pos.y<2?water(a.pos.x,a.pos.z):-1e9;
    if(fy<wl-1.15&&a.pos.y<wl-(a.swimming?.6:1.0)){ // deep water
      if(!a.swimming){a.swimming=true;if(a.vel.y<-4){V.set(a.pos.x,wl,a.pos.z);G.fx?.splash?.(V);G.audio?.play?.('splash',{pos:a.pos})}a.crouch=false;if(a.isDown){a.isDown=false;a.getUpUntil=0;a.anim=null;a.resetPose()}a.fallV=0}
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
  function turn(a,dt){const y0=a.yaw;if(!a.busy){let ty=a.targetYaw;if(ty==null&&a.speed>.4)ty=Math.atan2(a.vel.x,a.vel.z);if(ty!=null)a.yaw=wrap(angDamp(a.yaw,ty,a.turnK,dt))}
    if(dt>0)a.yawRate=damp(a.yawRate,wrap(a.yaw-y0)/dt,10,dt)}
  function postDown(a){if(!a.isDown||a.dead)return;if(a.getUpUntil){if(t>=a.getUpUntil){a.isDown=false;a.getUpUntil=0;a.anim=null}return}
    if(t>=a.downUntil&&a.grounded&&Math.hypot(a.vel.x,a.vel.z)<1){a.anim='getup';a.getUpUntil=t+Math.max(.5,getUp(a)-.12)}}
  function getUp(a){return say(()=>a.model.getUp?.({speed:a.kind==='player'?1.55:1.2}))||.85}

  function separate(dt){if(hashDirty)rehash();
    for(let i=0;i<list.length;i++){const a=list[i];if(a.vehicle||a.dead||a.isDown||a.motion||a.dist>60)continue;const ci=Math.floor(a.pos.x/CELL),cj=Math.floor(a.pos.z/CELL);
      for(let u=ci-1;u<=ci+1;u++)for(let w=cj-1;w<=cj+1;w++)for(let n=head[key(u,w)];n>=0;n=next[n]){if(n<=i)continue;const b=list[n];if(!b||b.vehicle||b.dead||b.isDown||b.motion)continue;
        const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d2=dx*dx+dz*dz;if(d2>.4225||Math.abs(a.pos.y-b.pos.y)>1.5)continue;const d=Math.sqrt(d2)||.01,nx=d2>1e-6?dx/d:1,nz=d2>1e-6?dz/d:0,p=(.65-d);
        const wa=a.kind==='player'?.2:b.kind==='player'?.8:.5;const k=Math.min(p,3*dt+.01);a.pos.x-=nx*k*wa;a.pos.z-=nz*k*wa;b.pos.x+=nx*k*(1-wa);b.pos.z+=nz*k*(1-wa);
        const rel=(a.vel.x-b.vel.x)*nx+(a.vel.z-b.vel.z)*nz;if(rel>2.6){const pl=a.kind==='player'?a:b.kind==='player'?b:null,o=pl===a?b:a;if(pl&&t>o.bumpCd){o.bumpCd=t+2.5;const g=pl===a?1:-1;
          G.bus.emit('actorBump',{a:pl,b:o,speed:rel});if(rel>5.8&&o.kind!=='clerk'){o.ragdoll({x:nx*g*3.2,y:1.2,z:nz*g*3.2},1);G.audio?.play?.('punch',{pos:o.pos,vol:.5})}else{o.vel.x+=nx*g*2;o.vel.z+=nz*g*2;o.play('HitRecieve',{loop:false,upper:true,fade:.08})}
          if(o.kind==='ped')o.say(BUMP[Math.random()*BUMP.length|0],1.8)}}}}}

  /* ---------------- visuals ---------------- */
  function visual(a,dt){const dx=a.pos.x-camP.x,dy=a.pos.y+1-camP.y,dz=a.pos.z-camP.z,d=Math.hypot(dx,dy,dz);a.dist=d;const pl=a.kind==='player';
    const far=Math.min(150,(G.render?.quality?.drawDist||300)*.5);const front=dx*camF.x+dy*camF.y+dz*camF.z;
    let vis=pl||(d<far&&(d<4||front>-1.5&&front>d*.35));if(a.vehicle&&!pl&&(d>42||a.vehicle.hideOccupants&&!a.vehicle.cab))vis=false;a.visible=vis;a.object.visible=vis&&!a.hidden;
    const lod=pl||d<16?0:d<42?1:2;if(vis&&lod!==a.lod){a.lod=lod;say(()=>a.model.setLOD?.(lod))}
    a.stepOff=damp(a.stepOff,0,13,dt);
    if(!a.vehicle){a.object.position.set(a.pos.x,a.pos.y+a.stepOff-(a.sink||0),a.pos.z);const o=a.object.rotation;o.y=a.yaw;
      // tumble while thrown (the model leans into turns by itself)
      let rz=0,rx=0;if((a.isDown||a.dead)&&!a.grounded&&a.airT>.08&&a.model.down!=='rag')rx=clamp(-a.vel.y*.12,-.9,.9);o.z=damp(o.z,rz,8,dt);o.x=damp(o.x,rx,8,dt)}
    a.acc+=dt;const every=pl||d<22?1:d<50?2:vis?3:8;if((frame+a.id)%every)return;const adt=a.acc;a.acc=0;if(!vis&&d>far)return;
    const s=Math.sin(a.yaw),c=Math.cos(a.yaw);LOCO.speed=a.vel.x*s+a.vel.z*c;LOCO.strafe=-a.vel.x*c+a.vel.z*s;LOCO.aiming=a.aiming;LOCO.crouch=a.crouch;LOCO.air=!a.grounded&&!a.swimming&&(a.airT>.12||a.jumpT>t-.2)&&!a.isDown&&!a.dead&&!a.motion||!!a.motion?.air;LOCO.swim=a.swimming&&!a.dead;
    const v=a.vehicle,bk=!!v&&isBike(v);LOCO.drive=!!v&&!a.dead?(a.seat===0?(bk?'bike':'drive'):(bk?'bike_passenger':'passenger')):false;LOCO.sit=v?false:a.sitting||false;LOCO.seatY=v?(v.seatY??0):(a.seatY??null);LOCO.grips=bk&&a.seat===0?turnGrips(v):null;LOCO.seat=v?.M?.seat||null;LOCO.upright=v?.M?.upright||0;LOCO.steer=v?.controls?.steer||0;LOCO.pose=a.pose||null;LOCO.combat=!!a.combatStance;LOCO.panic=!!a.panic;LOCO.injured=!a.dead&&a.health<a.maxHealth*.3&&a.speed<4?.8:0;LOCO.look=a.lookDir||null;a.stillT=!v&&a.speed<.2&&!a.aiming&&!a.crouch&&!a.combatStance&&(a.weapon||'fists')==='fists'?(a.stillT||0)+adt:0;LOCO.idle=a.idleClip||(a.stillT>5?IDLES[Math.floor(a.stillT/9+a.id*.7)%IDLES.length]:null);LOCO.foot=pl||d<14?footing(a):null;
    if(a.aiming){let ty=a.yaw,tp=0;const tg=a.aimAt;if(a.kind==='player'){const p=a.aimPoint;ty=Math.atan2(p.x-a.pos.x,p.z-a.pos.z);tp=Math.atan2(p.y-(a.pos.y+(a.crouch?1:1.42)),Math.max(.6,Math.hypot(p.x-a.pos.x,p.z-a.pos.z)))}else if(tg){const p=tg.pos||tg;ty=Math.atan2(p.x-a.pos.x,p.z-a.pos.z);tp=Math.atan2(p.y-a.pos.y,Math.max(1,Math.hypot(p.x-a.pos.x,p.z-a.pos.z)))}LOCO.aimYaw=clamp(wrap(ty-a.yaw),-1.2,1.2);LOCO.aimPitch=clamp(tp,-1.1,1.1)}else LOCO.aimYaw=LOCO.aimPitch=0;
    if(v){LOCO.speed=bk?v.speed||0:0;LOCO.strafe=0}
    say(()=>{a.model.setLoco?.(LOCO);a.model.update?.(adt)})}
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
