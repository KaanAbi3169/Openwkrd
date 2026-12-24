// The player: camera-relative locomotion, traversal, aim assist, vehicle enter/exit/carjacking, death, arrest, save position.
// G.player IS the actor (see actors.js) extended with:
//   teleport(x,z,yaw,y) enterVehicle(v,seat,{instant}) exitVehicle({instant}) control(bool) respawn('hospital'|'police'|{x,z,yaw}) bust() heal(n)
//   autoAim (actor|null) aimPoint (Vector3, where shots should go) aimYaw stamina 0..1 crouch entering dying
//   setAim(secs)  hold the gun stance for some seconds (combat calls this on hip-fire)
// Events: enterVehicle {vehicle,seat} exitVehicle {vehicle,bail} playerDied {by,cause} busted {} playerRespawn {where} stolen {vehicle,jacked}
import * as THREE from 'three';
import {clamp,damp,angDamp,wrap,lerp} from '../core/util.js';

const WALK=1.75,JOG=4.3,SPRINT=7,CROUCH=1.45,AIM=2.5,SWIM=1.9,SWIM_FAST=3.2,REACH=6.5;
const DRIVER=['Was zum…! Mein Auto!','Hilfe! Mein Wagen!','Nimm ihn, tu mir nichts!','Das zahlt keine Versicherung!','Du Mistkerl!'];
const MELEE=new Set(['fists','knife','bat']);

export default function create(G){
  const I=G.input,home=G.city.buildings[G.city.pois.home_start[0]].door;
  const homeAt=()=>({x:home.x+Math.sin(home.yaw)*2.4,z:home.z+Math.cos(home.yaw)*2.4,yaw:wrap(home.yaw+1.15)})   // look along the pavement, camera free of the facade
  ;
  const h0=homeAt();
  const a=G.actors.spawn({kind:'player',faction:'player',look:G.state.d.look,x:h0.x,z:h0.z,yaw:h0.yaw,accel:17,turnK:12});
  const V=new THREE.Vector3(),V2=new THREE.Vector3(),V3=new THREE.Vector3(),dirF=new THREE.Vector3(),probe={x:0,y:0,z:0},cand=[];
  const now=()=>G.time;
  let ctl=true,aimHold=0,buf=0,coyote=0,exhausted=false,strideAcc=0,enter=null,exitT=0,death=null,scan=0,stuckT=0,regenWait=0,lookKey='',rollT=0,walkAcc=0,driveAcc=0,lastV=null;
  Object.assign(a,{stamina:1,autoAim:null,lock:null,aimPoint:new THREE.Vector3(),aimYaw:0,aimPitch:0,entering:null,dying:false,sprinting:false,rollUntil:0});
  a.keepCorpse=true;
  const armed=()=>!MELEE.has(a.weapon||'fists'),call=(f)=>{try{return f()}catch(e){if(!call.n)call.n=0;if(call.n++<5)console.warn('[player]',e)}};

  /* ---------------- traversal ---------------- */
  /** is there standing room at x,y,z */
  function room(x,y,z,h=1.7){probe.x=x;probe.y=y+.02;probe.z=z;G.collision.resolveCircle(probe,.26,h,.05);return Math.hypot(probe.x-x,probe.z-z)<.12}
  /** find a ledge in front: {y,kind:'vault'|'climb',…} */
  const L={y:0,dx:0,dz:0,d:0,over:0,kind:''};
  function ledge(yaw,maxH=2.45){const s=Math.sin(yaw),c=Math.cos(yaw),base=a.pos.y;let top=-1e9,d=0;
    for(d=.45;d<=1.15;d+=.2){const y=G.collision.floorAt(a.pos.x+s*d,a.pos.z+c*d,base+maxH);if(y-base>.46&&y-base<=maxH){top=y;break}}
    if(top<-1e8)return null;const h=top-base;
    // still blocked at chest height by something taller? then the "ledge" is only a sill in front of a wall
    if(!room(a.pos.x+s*(d+.3),top,a.pos.z+c*(d+.3),1.1))return null;
    // head room above ourselves while pulling up
    if(!room(a.pos.x,top-.6,a.pos.z,1.2)&&h>1.3)return null;
    L.y=top;L.dx=s;L.dz=c;L.d=d;L.h=h;L.kind='climb';
    if(h<1.3)for(let o=d+.35;o<d+1.5;o+=.25){const y=G.collision.floorAt(a.pos.x+s*o,a.pos.z+c*o,top+.1);if(y<top-.4&&room(a.pos.x+s*(o+.45),Math.max(y,base-.6),a.pos.z+c*(o+.45),1.5)){L.kind='vault';L.over=o+.45;L.land=y;break}}
    return L}
  function traverse(l){const s=l.dx,c=l.dz,p=a.pos;a.yaw=Math.atan2(s,c);a.crouch=false;
    if(l.kind==='vault'){const run=a.speed,ex=p.x+s*l.over,ez=p.z+c*l.over,ey=Math.max(l.land,p.y-.6);const secs=clamp(l.over/Math.max(3.2,run),.42,.62);
      a.path([[ex,ey,ez]],secs,()=>{a.vel.set(s*Math.min(run,5.5),0,c*Math.min(run,5.5));a.pos.y=G.collision.floorAt(ex,ez,ey+.4)},{linear:true,arc:Math.max(0,l.h-.62)});a.play('vault',{loop:false,fade:.05,speed:.8/secs})}
    else if(l.h<1.05||!a.model.anim||a.swimming){ // hop up
      a.path([[p.x+s*Math.max(0,l.d-.3),l.y+.06,p.z+c*Math.max(0,l.d-.3)],[p.x+s*(l.d+.32),l.y,p.z+c*(l.d+.32)]],.3+l.h*.16,()=>a.vel.set(0,0,0),{air:true})}
    else{ // the climb clip carries the body itself; the actor jumps to the ledge when it ends
      const bx=p.x+s*(l.d-.42),bz=p.z+c*(l.d-.42),sp=1.5,dur=1.35/sp;let done=false;const end=()=>{if(done||a.dead)return;done=true;a.motion=null;a.pos.set(bx+s*.75,l.y,bz+c*.75);a.object.position.copy(a.pos);a.vel.set(0,0,0);a.grounded=true;a.stepOff=0;a.fallV=0;a.airT=0};
      a.path([[bx,p.y,bz],[bx,p.y,bz]],dur+.25,end);a.camRise={t:now(),dur,h:l.y-p.y,s,c};a.play('climb',{loop:false,fade:.08,speed:sp,rise:l.h,onEnd:end})}
    G.audio?.play?.('jump',{pos:a.pos,vol:.6})}

  // Swimming against a quay wall: pull yourself out over the coping and the railing onto the first free dry spot.
  let shoreT=0;function shore(dt,yaw){shoreT=a.speed<.9?shoreT+dt:0;if(shoreT<.35)return;shoreT=0;const p=a.pos;
    for(const o of [0,.45,-.45,.9,-.9])for(let d=.6;d<=4.4;d+=.25){const s=Math.sin(yaw+o),c=Math.cos(yaw+o),x=p.x+s*d,z=p.z+c*d,y=G.collision.floorAt(x,z,p.y+4.4);if(y<-.4||y-p.y<.9||!room(x,y,z,1.6))continue;
      a.yaw=yaw+o;a.targetYaw=null;const n=Math.max(0,d-.5);a.path([[p.x,y+.25,p.z],[p.x+s*n,y+.75,p.z+c*n],[x,y,z]],1.15,()=>{a.vel.set(0,0,0);a.swimming=false;a.grounded=true},{air:true});a.swimming=false;G.audio?.play?.('jump',{pos:p,vol:.6});return}}

  /* ---------------- aim assist ---------------- */
  const hostile=o=>o.faction==='police'?(G.police?.stars||0)>0:o.hostile||o.target===a||o.lastAttack===a||o.kind==='gang'&&(o.brain?.target===a);
  const ally=o=>o.faction==='player'||o.ally||o.kind==='clerk'&&!o.hostile&&!a.aiming;
  function los(p){V3.copy(a.pos);V3.y+=a.crouch?.9:1.45;dirF.copy(p).sub(V3);const l=dirF.length()||1;dirF.multiplyScalar(1/l);const r=G.collision.raycast(V3.x,V3.y,V3.z,dirF.x,dirF.y,dirF.z,l);return !r||r.t>l-.45}
  function pickTarget(){const cam=G.camera3,range=clamp((G.combat?.weapons?.[a.weapon]?.range||45)*1.0,12,95);cam.getWorldDirection(V2);const fx=V2.x,fy=V2.y,fz=V2.z;
    const touch=I.lastDevice!=='kb',cone=touch?.27:.1;let best=null,bs=1e9;
    for(const o of G.actors.near(a.pos.x,a.pos.z,range,null,cand)){if(o===a||o.dead||o.removed||ally(o)||o.vehicle&&o.vehicle===a.vehicle)continue;G.actors.bodyPos(o,V);const dx=V.x-cam.position.x,dy=V.y-cam.position.y,dz=V.z-cam.position.z,d=Math.hypot(dx,dy,dz)||1,cs=(dx*fx+dy*fy+dz*fz)/d;if(cs<.5)continue;
      const ang=Math.acos(Math.min(1,cs)),lim=cone+clamp(1.2/d,0,.3)+(o===a.autoAim?.08:0);if(ang>lim)continue;
      const s=ang*3.2+d/70-(hostile(o)?.55:0)-(o===a.autoAim?.22:0);if(s>=bs)continue;if(!los(V))continue;bs=s;best=o}
    return best}
  function aimAt(dt){a.aiming=false;const cam=G.camera3;cam.getWorldDirection(dirF);a.aimYaw=Math.atan2(dirF.x,dirF.z);a.aimPitch=Math.asin(clamp(dirF.y,-1,1));
    // aim point: target chest or what the crosshair sees
    const cx=cam.position.x,cy=cam.position.y,cz=cam.position.z,fx=dirF.x,fy=dirF.y,fz=dirF.z;
    const near=Math.max(0,(a.pos.x-cx)*fx+(a.pos.y+1.3-cy)*fy+(a.pos.z-cz)*fz);       // skip geometry between lens and player
    const r=G.collision.raycast(cx+fx*near,cy+fy*near,cz+fz*near,fx,fy,fz,160);const d=near+(r?r.t:160);V2.set(cx+fx*d,cy+fy*d,cz+fz*d);
    if(a.autoAim&&!a.autoAim.dead&&!a.autoAim.removed){G.actors.bodyPos(a.autoAim,V);const spd=a.autoAim.vel;V.x+=spd.x*.04;V.z+=spd.z*.04;a.aimPoint.copy(V)}else a.aimPoint.copy(V2)}

  /* ---------------- vehicles ---------------- */
  const canUse=v=>v&&!v.wrecked&&!v.removed&&!v.noEnter;
  function pickVehicle(){const P=a.pos;let b=null,bs=1e9;const fw=I.move.x||I.move.y?a.yaw:G.camera?.yaw??a.yaw;let want=null;for(const t of G.missions?.run?.steps||[])if(t.type==='getIn')want=t.v; // the car the mission asks for beats whatever is parked beside it

    for(const v of G.vehicles?.list||[]){if(!canUse(v))continue;const dx=v.pos.x-P.x,dz=v.pos.z-P.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw),lx=Math.max(0,Math.abs(dx*c-dz*s)-v.hx),lz=Math.max(0,Math.abs(dx*s+dz*c)-v.hz),d=Math.hypot(lx,lz);if(d>REACH||Math.abs(v.pos.y-P.y)>3.5)continue;if(Math.abs(v.speed||0)>9)continue;
      const sc=d+Math.abs(wrap(Math.atan2(dx,dz)-fw))*.9+Math.abs(v.speed||0)*.15-(v===want?9:0);if(sc<bs){bs=sc;b=v}}
    return b}
  const seats=v=>v.seats||G.vehicles.models?.[v.model]?.seats||2;
  function door(v,side,out){if(v.doorPos){const r=v.doorPos(side,out);if(r&&r!==out)out.copy(r);if(out.lengthSq())return out}const k=side?-1:1,c=Math.cos(v.yaw),s=Math.sin(v.yaw);return out.set(v.pos.x+c*k*(v.hx+.5)+s*.2,v.pos.y,v.pos.z-s*k*(v.hx+.5)+c*.2)}
  function enterVehicle(v,seat=0,{instant=false}={}){if(!canUse(v)||a.dead||a.vehicle)return false;
    if(instant){const d=v.occupants?.[seat];if(d&&d!==a){if(d.leaveVehicle)d.leaveVehicle();else v.occupants[seat]=undefined}return board(v,seat,false)}
    if(enter)return false;let side=seat%2;if(seat===0){door(v,0,V);door(v,1,V2);const l=Math.hypot(V.x-a.pos.x,V.z-a.pos.z),r=Math.hypot(V2.x-a.pos.x,V2.z-a.pos.z);if(r<l-1.2&&!isBike(v))side=1}
    if(a.crouch)a.crouch=false;enter={v,seat,side,phase:'walk',t:0,best:1e9,still:0,run:a.speed>3||I.is('sprint')};a.entering=v;a.ignoreVehicle=null;return true}
  const isBike=v=>v.bike||v.isBike||/^bike/.test(v.model||'');
  /* hands on the door. k: place along the door from the hinge (0) to the edge (1), h: share of the vehicle height */
  const HD=new THREE.Vector3();
  function grip(v,side,hand,k=.9,h=.6,up=1){const d=v.m?.doors?.[side];if(!d||!a.model?.reach||!v.doorA)return false;const t=(v.doorA[side]||0)*1.2,L=(d[1]-v.m.door[0])*k,s=Math.sin(v.yaw),c=Math.cos(v.yaw),x=(side?-1:1)*(Math.abs(d[0])+Math.sin(t)*L),z=d[1]-Math.cos(t)*L;
    HD.set(v.pos.x+x*c+z*s,v.pos.y+Math.min(1.25,(v.height||1.45)*h),v.pos.z-x*s+z*c);call(()=>a.model.reach(hand,HD.x,HD.y,HD.z,up));return true}
  function cancelEnter(){endLeave();if(enter?.open)call(()=>enter.v.setDoor?.(enter.side,0));enter=null;a.entering=null;a.ignoreVehicle=null;a.noVehicleHit=false;if(a.motion&&a.motion.dur>1e8)a.motion=null}
  function mine(v){return v.owner==='player'||v.owner===a||v.owned}
  function board(v,seat,crime){const hot=crime&&!mine(v)&&!v.stolenBy&&!v.missionCar;if(!a.sitIn(v,seat)){cancelEnter();return false}
    shutV=enter&&!isBike(v)?v:null;shutS=enter?.side||0;shutT=now()+1;enter=null;a.entering=null;a.ignoreVehicle=null;a.noVehicleHit=false;a.autoAim=a.lock=null;a.lastVehicle=v;if(seat===0){v.engineOn=true;v.locked=false}
    if(hot){v.stolenBy='player';G.state.d.stats.stolen++;G.bus.emit('stolen',{vehicle:v,jacked:false})}
    G.audio?.play?.('door_car',{pos:v.pos});call(()=>G.audio?.radio?.onCar?.(true));G.bus.emit('enterVehicle',{vehicle:v,seat});return true}
  function stepEnter(dt){const E=enter,v=E.v;E.t+=dt;if(!canUse(v)||a.isDown||a.dead){cancelEnter();return}
    door(v,E.side,V);const dx=V.x-a.pos.x,dz=V.z-a.pos.z,d=Math.hypot(dx,dz);
    if(E.phase==='walk'){
      if((E.t>.35&&Math.hypot(I.move.x,I.move.y)>.6&&E.stick!==true)||I.pressed('jump')){cancelEnter();return}
      if(E.t<.35)E.stick=Math.hypot(I.move.x,I.move.y)>.6;else if(Math.hypot(I.move.x,I.move.y)<.3)E.stick=false;
      if(Math.abs(v.speed||0)>8||d>REACH+4){cancelEnter();return}
      // route around the bodywork: aim for the nearest corner while the straight line crosses the car
      let tx=V.x,tz=V.z;const c=Math.cos(v.yaw),s=Math.sin(v.yaw),lx=(a.pos.x-v.pos.x)*c-(a.pos.z-v.pos.z)*s,lz=(a.pos.x-v.pos.x)*s+(a.pos.z-v.pos.z)*c,sx=E.side?-1:1;
      if(lx*sx<v.hx*.9){const ez=(lz>=0?1:-1)*(v.hz+.6);const ox=Math.abs(lz)<v.hz+.35&&lx*sx<0?-sx*(v.hx+.6):sx*(v.hx+.6);tx=v.pos.x+ox*c+ez*s;tz=v.pos.z-ox*s+ez*c}
      const ax=tx-a.pos.x,az=tz-a.pos.z,l=Math.hypot(ax,az)||1,sp=Math.min(E.run?5:3.2,.55+d*2.1);a.targetYaw=null;a.move(ax/l*sp+(v.vel?.x||0),az/l*sp+(v.vel?.z||0));
      if(d<1.3&&!isBike(v)&&!E.flip)grip(v,E.side,E.side?0:1,.9,.65);
      if(d<E.best-.04){E.best=d;E.still=0}else E.still+=dt;
      const reach=d<.42||(E.still>.5&&d<1.3);if(E.still>1.1&&d>1.3&&!E.flip&&E.seat===0&&!isBike(v)){E.flip=true;E.side^=1;E.best=1e9;E.still=0;return} // this door is blocked: try the other one
      const hop=/^(boat|heli)/.test(v.model||'')&&E.still>.5&&d<REACH+4||E.flip&&E.still>1.1&&d<5; // moored boats sit behind a railing: climb over it
      if(reach||hop||E.still>2.2){if(d>2.6&&!reach&&!hop){cancelEnter();return}
        a.stop();E.phase='open';E.t=0;const occ=E.seat===0?v.driver||v.occupants?.[0]:v.occupants?.[E.seat];E.jack=occ&&occ!==a?occ:null;E.pick=E.smash=!E.jack&&v.locked&&!mine(v);if(E.pick&&(E.pick=!!call(()=>G.shops?.hasTool?.('lockpick'))))E.smash=false; // lockpick: quiet and quicker, spent only when the lock opens
        E.dur=E.jack?.78:E.smash?.95:E.pick?.6:isBike(v)?.06:.44;E.open=true;
        if(v.controls&&E.seat===0&&E.jack){v.controls.throttle=0;v.controls.brake=1}if(E.jack)a.play('carjack',{loop:false,fade:.1,speed:1.25});else if(E.smash)a.play('Punch_Right',{loop:false,fade:.1,speed:1.1,upper:false});else if(E.pick){a.play('Interact',{loop:false,fade:.1,speed:1.6,upper:true});G.audio?.play?.('lockpick',{pos:v.pos,vol:.5})}else if(E.dur>.3)a.play(E.side?'door_handle_r':'door_handle',{loop:false,fade:.12,speed:1.5,upper:true});if(!E.smash&&!E.pick)E.pull=E.jack||isBike(v)?0:.2}
      return}
    if(E.phase==='open'){a.stop();a.ignoreVehicle=v;a.pos.x=damp(a.pos.x,V.x,9,dt);a.pos.z=damp(a.pos.z,V.z,9,dt);a.face(isBike(v)?Math.atan2(v.pos.x-V.x,v.pos.z-V.z):v.yaw+(E.side?1:-1)*.75);
      if(E.pull!=null&&E.t>=E.pull){E.pull=null;call(()=>v.setDoor?.(E.side,1));G.audio?.play?.('door_car',{pos:v.pos})}   // the door moves when the hand is on the handle
      if(v.controls&&E.jack)v.controls.brake=1;if(!E.jack&&!E.smash&&!isBike(v)&&(v.doorA?.[E.side]||0)<.62)grip(v,E.side,E.side?0:1,.9,.65);
      if(E.smash&&!E.did&&E.t>.45){E.did=true;G.audio?.play?.('glass',{pos:v.pos});call(()=>{V2.copy(v.pos);V2.y+=1;G.fx?.glass?.(V2,dirF.set(0,1,0))});call(()=>v.setDoor?.(E.side,1));if(!v.noAlarm){v.alarmUntil=now()+9;const h=call(()=>G.audio?.loop?.('alarm',{pos:v.pos,vol:.7}));if(h){alarm=h;alarmT=now()+7}}report(v,null)}
      if(E.jack&&!E.did&&E.t>.32){E.did=true;const o=E.jack;if(E.seat===0&&!sameSide(o)){/* friendly driver stays */}
        else{call(()=>o.leaveVehicle({side:E.side}));if(v.occupants)v.occupants[E.seat]=undefined;v.driver=null;const nx=Math.sin(Math.atan2(V.x-v.pos.x,V.z-v.pos.z)),nz=Math.cos(Math.atan2(V.x-v.pos.x,V.z-v.pos.z));o.pos.x=V.x+nx*.9+Math.sin(v.yaw)*-.5;o.pos.z=V.z+nz*.9+Math.cos(v.yaw)*-.5;G.collision.resolveCircle(o.pos,.32);if(!o.dead)o.ragdoll({x:nx*3,y:1.6,z:nz*3},2.2);o.jackedBy=a;if(!o.dead)o.say?.(DRIVER[Math.random()*DRIVER.length|0]);G.audio?.play?.('punch',{pos:o.pos});G.bus.emit('stolen',{vehicle:v,jacked:true,driver:o});report(v,o);G.camera?.shake?.(.12)}}
      if(E.t>=E.dur){E.phase='sit';E.t=0;E.y0=a.yaw;if(E.pick){call(()=>G.shops.useTool('lockpick'));v.alarm=false;call(()=>v.setDoor?.(E.side,1));G.audio?.play?.('door_car',{pos:v.pos,vol:.4})}if(E.smash||E.pick)v.locked=false;const bk=isBike(v);E.len=bk?.62:1.02+clamp(((v.seatPos?.(E.seat,V2)||v.pos).y-v.pos.y-.3)*.7,0,.45);a.play(bk?'enter_bike':E.side?'enter_car_r':'enter_car',{loop:false,hold:true,fade:.2,speed:(bk?.8:1.15)/E.len,pin:bk?null:E.side?[[0,.27],[0,.62]]:[[0,.62],[0,.27]]})}
      return}
    if(E.phase==='sit'){a.stop();a.ignoreVehicle=v;{const k=clamp((E.t/E.len-.2)/.6);a.yaw=wrap(E.y0+wrap(v.yaw-E.y0)*k*k*(3-2*k));a.targetYaw=null}const sp=v.seatPos?(v.seatPos(E.seat,V2)||V2):V2.copy(v.pos);
      door(v,E.side,V);slide(v,V,sp,E.t/E.len);if(!isBike(v)&&E.t>E.len*.12&&E.t<E.len*.56)grip(v,E.side,E.side?1:0,.93,.66,-1);else if(!isBike(v)&&E.t>E.len*.74)grip(v,E.side,E.side?1:0,.62,.58,-1);   // the outer hand holds on to the open door
      if(E.t>=E.len){a.motion=null;call(()=>v.setDoor?.(E.side,0));const s=E.seat;board(v,s,s===0&&!E.did)}}}
  /** body on its way between the kerb (u=0) and the seat (u=1): forward past the door edge first, then sideways into the car */
  function slide(v,K,sp,u){const bk=isBike(v),k=clamp((u-.24)/.6),f=clamp((u-.2)/.55),e=k*k*(3-2*k),g=f*f*(3-2*f),lift=bk?0:Math.max(0,sp.y-v.pos.y-.3),s=Math.sin(v.yaw),c=Math.cos(v.yaw),dx=sp.x-K.x,dz=sp.z-K.z,al=(dx*s+dz*c)*(bk?e:g),ac=(dx*c-dz*s)*e;
    a.vel.set(0,0,0);const p=new THREE.Vector3(K.x+s*al+c*ac,lerp(K.y,v.pos.y+lift,e),K.z+c*al-s*ac);a.motion={p:[p],t:.999,dur:1e9,from:p.clone(),onEnd:null,linear:true};a.pos.copy(p)}
  /* stepping out: the door opens while the body still sits, then it swings out and the door falls shut behind it */
  let leave=null;
  function endLeave(){const L=leave;if(!L)return;leave=null;a.leaving=null;a.noVehicleHit=false;if(a.motion&&a.motion.dur>1e8)a.motion=null;a.ignoreVehicle=L.v;ignT=now()+.35;if(!L.shut)call(()=>L.v.setDoor?.(L.side,0))}
  function stepLeave(dt){const L=leave,v=L.v;L.t+=dt;if(v.removed||a.isDown||a.dead||a.vehicle){endLeave();return}
    door(v,L.side,V);V.y=L.to.y;const sp=v.seatPos(L.seat,V2)||V2,u=clamp((L.t-L.wait)/L.len);if(v.controls){v.controls.brake=1;v.controls.throttle=0}
    if(!L.on&&L.t>=L.wait){L.on=true;a.play(L.side?'exit_car_r':'exit_car',{loop:false,fade:0,speed:.9/L.len,floorY:L.to.y,pin:L.side?[[.66,.9],[.43,.9]]:[[.43,.9],[.66,.9]]})}if(u<.55)grip(v,L.side,L.side?1:0,.8,.6,-1);   // pushes the door open and pulls the body up on it
    a.ignoreVehicle=v;{const k=clamp((u-.3)/.7);a.yaw=wrap(v.yaw+(L.side?-1:1)*.8*k*k*(3-2*k))}a.targetYaw=null;slide(v,V,sp,1-u);
    if(u>.86&&!L.shut){L.shut=true;call(()=>v.setDoor?.(L.side,0))}
    if(u>=1){a.pos.set(V.x,G.collision.floorAt(V.x,V.z,V.y+.6),V.z);endLeave();a.vel.set(0,0,0);a.grounded=true}}
  const sameSide=o=>o.faction!=='player'&&!o.ally;
  let alarm=null,alarmT=0;
  function report(v,o){if(mine(v)||v.missionCar)return;const was=v.stolenBy;v.stolenBy='player';if(!was)G.state.d.stats.stolen++;if(v.role==='police'&&!o)return;call(()=>G.police?.crime?.('steal_car',{pos:a.pos.clone(),witness:o||null,vehicle:v,amount:o?1:.6}))}

  function exitVehicle({instant=false,force=false}={}){if(force)instant=true;const v=a.vehicle;if(!v)return false;const sp=Math.abs(v.speed||0),bail=sp>6.5&&!instant,vx=v.vel?.x||0,vz=v.vel?.z||0,side=a.seat%2;
    if(!instant&&!bail&&sp>2.2){exitT=1.1;return true}       // brake first, then step out
    exitT=0;v.engineOn=a.seat===0&&!mine(v)?v.engineOn:false;const seat=a.seat;a.leaveVehicle();a.speed=0;call(()=>{v.setDoor?.(side,1);doorV=v;doorS=side;doorT=now()+.7});G.audio?.play?.('door_car',{pos:v.pos});call(()=>G.audio?.radio?.onCar?.(false));
    if(bail){const nx=Math.sin(Math.atan2(a.pos.x-v.pos.x,a.pos.z-v.pos.z)),nz=Math.cos(Math.atan2(a.pos.x-v.pos.x,a.pos.z-v.pos.z));a.ignoreVehicle=v;ignT=now()+1;a.ragdoll({x:vx*.85+nx*2.4,y:2.2,z:vz*.85+nz*2.4});G.actors.hurt(a,clamp((sp-7)*1.7,0,55),{type:'fall',silent:true});G.camera?.shake?.(.35)}
    else if(!instant&&!isBike(v)&&v.seatPos&&v.m?.doors?.[side]&&!v.wrecked&&!v.sunk&&door(v,side,V).distanceTo(a.pos)<.5){doorV=null;   // the usual way out is free
      leave={v,seat,side,to:a.pos.clone(),t:0,wait:.24,len:.86,on:false,shut:false};a.leaving=v;a.noVehicleHit=true;a.yaw=v.yaw;a.object.rotation.set(0,a.yaw,0);a.play(side?'exit_car_r':'exit_car',{loop:false,hold:true,fade:0,speed:.0001});slide(v,V,v.seatPos(seat,V2)||V2,1)}
    G.bus.emit('exitVehicle',{vehicle:v,bail});return true}
  let doorV=null,doorS=0,doorT=0,ignT=0,shutV=null,shutS=0,shutT=0;

  /* ---------------- control loop (runs inside actors.update, so input has no extra frame of lag) ---------------- */
  function brain(_,dt){
    if(a.dead||a.dying)return;const t=now(),d=G.state.d;
    if(leave){a.aiming=false;stepLeave(dt);return}
    if(!ctl||I.locked){if(!enter)a.stop();else stepEnter(dt);if(!a.vehicle){a.aiming=false}else if(a.seat===0&&!G.vehicles.playerInput&&I.locked&&a.vehicle.controls){a.vehicle.controls.throttle=0;a.vehicle.controls.brake=.6}a.autoAim=null;return}
    if(a.vehicle){inVehicle(dt);return}
    if(enter){if(I.pressed('enter')&&enter.phase==='walk'&&enter.t>.2){cancelEnter();return}stepEnter(dt);a.aiming=false;return}
    const mx=I.move.x,my=I.move.y,mag=Math.min(1,Math.hypot(mx,my)),cy=G.camera?.yaw??0,s=Math.sin(cy),c=Math.cos(cy);
    let wx=s*my-c*mx,wz=c*my+s*mx;const wl=Math.hypot(wx,wz);if(wl>.001){wx/=wl;wz/=wl}
    if(I.pressed('enter')&&!a.busy){const v=pickVehicle();if(v){const dr=v.driver,friend=dr&&dr!==a&&(dr.faction==='player'||dr.ally||v.role==='taxi_ride');let seat=0;if(friend)for(seat=1;seat<seats(v)&&v.occupants?.[seat];seat++);if(seat<Math.max(2,seats(v))){enterVehicle(v,seat);return}}}
    // fire / aim stance
    const gun=armed();if(!gun&&I.pressed('fire'))a.meleeUntil=t+1.6;if(gun&&(I.is('fire')||I.pressed('fire')))aimHold=t+1.1;const wantAim=(I.is('aim')||(gun&&t<aimHold))&&!a.busy&&!a.swimming&&t>a.rollUntil;
    if((scan-=dt)<=0){scan=.1;a.autoAim=gun&&(wantAim||I.is('fire'))?pickTarget():null;if(!gun)a.lock=(I.is('aim')||t<(a.meleeUntil||0))?meleeTarget():null;else a.lock=null}
    if(a.autoAim&&(a.autoAim.dead||a.autoAim.removed))a.autoAim=null;if(a.lock&&(a.lock.dead||a.lock.removed))a.lock=null;
    aimAt(dt);a.aiming=wantAim&&gun;a.scoped=a.aiming&&I.is('aim')&&(!!G.combat?.weapons?.[a.weapon]?.scope||a.weapon==='sniper');
    // stamina
    const fit=1+clamp(d.fitness||0)*1;let sprint=I.is('sprint')&&mag>.35&&!exhausted&&!a.aiming&&!a.isDown;if(sprint)a.crouch=false;
    if(sprint&&a.speed>3||a.swimming&&I.is('sprint')&&mag>.3)a.stamina=Math.max(0,a.stamina-dt/(13*fit));else a.stamina=Math.min(1,a.stamina+dt/(mag>.1?8:4.5));
    if(a.stamina<=0)exhausted=true;else if(a.stamina>.25)exhausted=false;a.sprinting=sprint;
    // speed
    let sp=0;if(mag>.08){sp=mag<.45?lerp(.9,WALK,mag/.45):lerp(WALK,JOG,(mag-.45)/.55);if(sprint)sp=lerp(SPRINT,SPRINT+.7,clamp(d.fitness||0));if(a.crouch)sp=Math.min(sp,CROUCH);if(a.aiming||a.lock)sp=Math.min(sp,a.crouch?1.5:a.lock?3:AIM);if(a.swimming)sp=I.is('sprint')&&!exhausted?SWIM_FAST:SWIM;if(exhausted&&!a.swimming)sp=Math.min(sp,JOG*.85);if(a.health<20)sp*=.85}
    if(G.interiors?.current&&sprint)sp=Math.min(sp,5.6);
    if(t<a.rollUntil){a.move(a.rollX,a.rollZ)}
    else{ // the body leads: the way goes where the hips point, so a sharp turn brakes, plants the foot and pushes off again
      let mx=wx,mz=wz;const free=sp>0&&!a.aiming&&!a.lock&&a.grounded;if(free){const dev=wrap(Math.atan2(wx,wz)-a.yaw),q=Math.abs(dev),v=a.speed;
        if(q>2&&v>2.4)sp=0;else if(v>2.4&&q>.35){const y=a.yaw+Math.sign(dev)*Math.min(q,.35+.5*clamp((5-v)/2.6));mx=Math.sin(y);mz=Math.cos(y);sp*=lerp(1,.55,clamp((q-.35)/1.4))}else if(q>.9)sp*=lerp(1,.45,clamp((q-.9)/1.6))}
      a.move(mx*sp,mz*sp);a.accel=sprint?clamp(18-1.7*a.speed,7.5,17):a.aiming||a.lock?22:17;a.turnK=a.aiming||a.lock?18:sprint?10:12;
      if(a.aiming)a.targetYaw=a.autoAim?Math.atan2(a.aimPoint.x-a.pos.x,a.aimPoint.z-a.pos.z):Math.atan2(a.aimPoint.x-a.pos.x,a.aimPoint.z-a.pos.z);else if(a.lock)a.targetYaw=Math.atan2(a.lock.pos.x-a.pos.x,a.lock.pos.z-a.pos.z);else a.targetYaw=mag>.08?Math.atan2(wx,wz):null}
    // jump / vault / climb / roll
    if(I.pressed('crouch')&&!a.busy&&!a.swimming){if(!a.crouch)a.crouch=true;else if(room(a.pos.x,a.pos.y+.4,a.pos.z,1.3))a.crouch=false}
    if(I.pressed('jump'))buf=t+.14;if(a.grounded)coyote=t+.1;
    if(t<buf&&!a.busy&&t>a.rollUntil){const face=mag>.1?Math.atan2(wx,wz):a.yaw;
      if((a.aiming||a.lock)&&a.grounded&&mag>.15){buf=0;a.rollUntil=t+.62;a.rollX=wx*6.6;a.rollZ=wz*6.6;a.yaw=face;a.targetYaw=face;a.crouch=false;a.play('Roll',{loop:false,fade:.06,speed:2});G.audio?.play?.('land',{pos:a.pos,vol:.4});a.stamina=Math.max(0,a.stamina-.08)}
      else{const l=ledge(face,a.swimming?2.9:2.45);if(l){buf=0;traverse(l);a.swimming=false}
        else if(a.crouch){buf=0;a.crouch=false}
        else if(!a.swimming&&(a.grounded||t<coyote)){buf=0;coyote=0;a.grounded=true;a.jump(sprint?7:6.6);G.audio?.play?.('jump',{pos:a.pos,vol:.5});a.stamina=Math.max(0,a.stamina-.04)}}}
    // catch a ledge in mid-air / hop low obstacles while sprinting (touch friendly)
    else if(mag>.4&&!a.busy&&(a.blocked||a.speed<2.5||sprint)&&((!a.grounded&&!a.swimming&&a.airT>.12&&a.vel.y<3)||(sprint&&a.grounded))&&(G.frame&1)===0){const l=ledge(Math.atan2(wx,wz),a.grounded?1.25:1.7);if(l&&(a.grounded?l.kind==='vault':l.h>.5))traverse(l)}
    if(!a.grounded&&sprint)a.softLand=t+.1;
    if(a.swimming&&!a.busy&&mag>.3)shore(dt,Math.atan2(wx,wz));else if(!a.swimming)shoreT=0;
  }
  function meleeTarget(){let b=null,bs=1e9;for(const o of G.actors.near(a.pos.x,a.pos.z,7,null,cand)){if(o===a||o.dead||o.vehicle||ally(o))continue;const d=Math.hypot(o.pos.x-a.pos.x,o.pos.z-a.pos.z),q=Math.abs(wrap(Math.atan2(o.pos.x-a.pos.x,o.pos.z-a.pos.z)-(I.move.x||I.move.y?a.yaw:G.camera?.yaw??a.yaw)));const s=d+q*1.6-(hostile(o)?2:0)-(o===a.lock?1.5:0);if(s<bs){bs=s;b=o}}return b}

  function inVehicle(dt){const v=a.vehicle,t=now();a.aiming=false;if(shutV===v&&(v.doorA?.[shutS]||0)>.05&&t<shutT)grip(v,shutS,shutS?1:0,.62,.6,-1);else shutV=null;
    if(I.pressed('enter')){if(exitT>0)exitT=0;else exitVehicle()}
    if(exitT>0&&a.vehicle){exitT-=dt;if(Math.abs(v.speed||0)<2.2||exitT<=0)exitVehicle({instant:Math.abs(v.speed||0)<6.5})}
    if(!a.vehicle)return;
    // drive-by aim
    if((scan-=dt)<=0){scan=.12;a.autoAim=armed()&&(I.is('fire')||I.is('aim'))?pickTarget():null}if(a.autoAim?.dead)a.autoAim=null;if(armed()&&(I.is('fire')||I.is('aim')))aimAt(dt);
    // controls: the vehicles module may take over by setting G.vehicles.playerInput=true
    const c=v.controls;if(c&&a.seat===0&&!G.vehicles.playerInput){c.steer=I.steer;let g=I.gas,b=I.brake;if(exitT>0){g=0;b=1;if((v.speed||0)<0){b=0;c.handbrake=true}}c.throttle=g;c.brake=b;c.handbrake=I.is('handbrake')||(I.lastDevice==='kb'&&I.is('jump'));c.horn=I.is('horn');if(I.pressed('siren'))c.siren=!c.siren;c.nitro=I.nitro();c.lift=(I.is('jump')||I.is('up')?1:0)-(I.is('crouch')||I.is('down')?1:0)}
    if(I.pressed('radio')&&!G.audio?.handlesRadio)call(()=>G.audio?.radio?.next?.())}

  /* ---------------- death, arrest, respawn ---------------- */
  function hospitalFor(kind){let b=null,d=1e9;const p=G.interiors?.current?.building?.door||a.pos;for(const id of G.city.pois[kind]||[]){const q=G.city.buildings[id],e=Math.hypot(q.door.x-p.x,q.door.z-p.z);if(e<d){d=e;b=q}}return b}
  function startEnd(kind,info){if(death)return;cancelEnter();a.dying=true;const d=G.state.d;death={kind,t:0,faded:false,info};a.stop();a.autoAim=a.lock=null;a.aiming=a.scoped=false;const vc=a.vehicle?.controls;if(vc&&a.seat===0){vc.throttle=0;vc.brake=1;vc.steer=0}
    if(kind==='dead'){d.stats.deaths++;G.timeScale=.28;call(()=>G.render?.grade?.('dead'));G.audio?.play?.('wasted');call(()=>G.ui?.banner?.('ERLEDIGT',['Port Varro vergisst schnell.','Das hat wehgetan.','Kopf hoch. Falls noch dran.'][d.stats.deaths%3],'fail'));call(()=>G.camera?.deathCam?.(info.by));G.bus.emit('playerDied',info)}
    else{d.stats.arrests++;G.timeScale=.45;call(()=>G.render?.grade?.('dead'));G.audio?.play?.('busted');call(()=>G.ui?.banner?.('VERHAFTET','Alles, was du sagst, wird teuer.','fail'));if(!a.vehicle)a.play('handsup',{loop:true,fade:.2});call(()=>G.camera?.deathCam?.(null))}}
  function stepDeath(raw){const D=death;D.t+=raw;if(D.t>3.1&&!D.faded){D.faded=true;call(()=>G.ui?.fade?.(true,.7))}if(D.t>4&&!D.done){D.done=true;const kind=D.kind;finish(kind)}if(D.t>4.35){death=null}}
  function finish(kind){const d=G.state.d;G.timeScale=1;call(()=>G.render?.grade?.('normal'));respawn(kind==='dead'?'hospital':'police');
    if(kind==='dead'){const bill=Math.min(5000,Math.round(100+d.cash*.08));const p=G.state.lose(Math.min(bill,d.cash),'Klinik');call(()=>G.ui?.toast?.(p>0?`Klinikrechnung: $${p.toLocaleString('de-DE')}`:'Kasse zahlt. Diesmal.',{kind:'bad'}))}
    else{const fine=Math.round(150+d.cash*.12+(G.police?.lastStars||1)*100);const p=G.state.lose(Math.min(fine,d.cash),'Bußgeld');for(const w of Object.values(d.weapons||{}))if(w&&w.ammo>0)w.ammo=Math.floor(w.ammo/2);G.bus.emit('ammoChanged',{});call(()=>G.ui?.toast?.(`Kaution: $${p.toLocaleString('de-DE')}. Die Hälfte der Munition bleibt in der Asservatenkammer.`,{kind:'bad'}))}
    call(()=>G.ui?.fade?.(false,.8));call(()=>G.state.save())}
  function respawn(where='hospital'){cancelEnter();call(()=>G.interiors?.current&&G.interiors.exit?.({instant:true}));if(a.vehicle)a.leaveVehicle();call(()=>G.police?.clear?.());
    let p=where;if(typeof where==='string'){if(where==='home')p=homeAt();else{const b=hospitalFor(where==='police'?'police':'hospital');p=b?{x:b.door.x+Math.sin(b.door.yaw)*2.6,z:b.door.z+Math.cos(b.door.yaw)*2.6,yaw:wrap(b.door.yaw+1.15)}:homeAt()}}
    a.dead=false;a.dying=false;a.isDown=false;a.getUpUntil=0;a.downUntil=0;a.stunUntil=0;a.anim=null;a.health=a.maxHealth;a.armor=0;a.stamina=1;a.crouch=false;a.resetPose();call(()=>G.traffic?.clear?.(p.x,p.z,10));teleport(p.x,p.z,p.yaw||0,p.y);a.showWeapon();call(()=>G.camera?.release?.());G.bus.emit('playerRespawn',{where})}
  function teleport(x,z,yaw,y){cancelEnter();if(a.vehicle)exitVehicle({instant:true});a.warp(x,z,yaw??a.yaw,y);a.isDown=false;G.collision.resolveCircle(a.pos,.32);a.blocked=false;call(()=>G.camera?.snap?.())}

  /* ---------------- bookkeeping ---------------- */
  function applyLook(force){const l=G.state.d.look,k=JSON.stringify(l);if(!force&&k===lookKey)return;lookKey=k;a.look=l;call(()=>a.model.setLook?.(l,true));if(a.model.object&&a.model.object!==a.object){a.object.removeFromParent();a.object=a.model.object;G.scene.add(a.object)}}
  G.bus.on('beforeSave',d=>{const b=G.interiors?.current;let p=a.pos,yaw=a.yaw;if(a.dying||a.dead)return;if(b){const q=(b.building||b).door;if(q)d.pos={x:q.x+Math.sin(q.yaw)*1.8,z:q.z+Math.cos(q.yaw)*1.8,yaw:q.yaw}}else if(p.x<2900){let x=p.x,z=p.z;if(a.vehicle){G.actors.exitPoint(a.vehicle,a.seat,V);x=V.x;z=V.z}if(G.collision.groundAt(x,z)<G.city.SEA-.6)return;d.pos={x:+x.toFixed(2),z:+z.toFixed(2),yaw:+yaw.toFixed(3),y:a.vehicle?undefined:+p.y.toFixed(2)}}d.health=Math.max(10,Math.round(a.health));d.armor=Math.round(a.armor);d.weapon=a.weapon});
  G.bus.on('actorDied',e=>{if(e.actor===a)startEnd('dead',{by:e.by,cause:e.cause})});
  G.bus.on('actorHurt',e=>{if(e.actor!==a)return;regenWait=now()+6;if(e.type==='fall'||e.type==='vehicle')G.camera?.shake?.(clamp(e.amount*.012,.05,.4));if(e.amount>14&&e.type!=='fall')call(()=>G.render?.flash?.('#a00000',clamp(e.amount*.008,.08,.4)));if(enter&&enter.phase==='walk')cancelEnter()});
  G.bus.on('busted',e=>{if(!a.dead)startEnd('busted',e||{})});
  G.bus.on('wanted',e=>{if(e&&e.stars>0&&G.police)G.police.lastStars=e.stars});
  G.bus.on('vehicleDestroyed',e=>{const v=e&&e.vehicle;if(v&&a.vehicle===v){a.leaveVehicle();G.actors.hurt(a,400,{by:e.by,type:'explosion',dir:{x:0,y:1,z:0}})}});
  G.bus.on('actorLand',e=>{if(e.actor!==a)return;if(e.speed>6)G.camera?.dip?.(clamp((e.speed-5)*.02,0,.3));if(a.softLand>now()-.2&&e.speed>8.5&&e.speed<17&&!a.dead&&!a.isDown){const s=Math.sin(a.yaw),c=Math.cos(a.yaw);a.rollUntil=now()+.55;a.rollX=s*5.5;a.rollZ=c*5.5;a.play('Roll',{loop:false,fade:.05,speed:2.2})}});

  a.brain={update:brain};
  Object.assign(a,{teleport,enterVehicle,exitVehicle,respawn,applyLook:()=>applyLook(true),
    control(on){ctl=!!on;a.controllable=ctl;if(!on){a.stop();cancelEnter();a.aiming=false}},controllable:true,
    bust(){if(!a.dead&&!death)G.bus.emit('busted',{})},heal(n){a.health=Math.min(a.maxHealth,a.health+n)},setAim(s=1){aimHold=Math.max(aimHold,now()+s)},pickVehicle,
    onStart(mode){const d=G.state.d;G.timeScale=1;death=null;ctl=a.controllable=true;exitT=0;cancelEnter();if(a.vehicle)a.leaveVehicle({silent:true});applyLook(true);a.dead=a.dying=a.isDown=false;a.getUpUntil=0;a.health=clamp(d.health||100,10,100);a.armor=d.armor||0;a.stamina=1;a.weapon=d.weapon&&d.weapons?.[d.weapon]?d.weapon:'fists';a.resetPose();a.showWeapon();
      const p=mode==='continue'&&d.pos&&isFinite(d.pos.x)&&isFinite(d.pos.z)?d.pos:homeAt();teleport(p.x,p.z,p.yaw||0,p.y)},
    update(dt){const t=now(),d=G.state.d;
      if(alarm&&(t>alarmT||a.vehicle)){call(()=>alarm.stop());alarm=null}if(doorV&&t>doorT){call(()=>doorV.setDoor?.(doorS,0));doorV=null}if(ignT&&t>ignT){ignT=0;if(!enter)a.ignoreVehicle=null}
      if(death){stepDeath(dt/Math.max(.05,G.timeScale||1));return}
      if(a.dead)return;
      d.health=Math.round(a.health);d.armor=Math.round(a.armor);
      if(a.health<a.maxHealth*.5&&t>regenWait)a.health=Math.min(a.maxHealth*.5,a.health+4*dt);
      // stats in metres
      if(a.vehicle)driveAcc+=Math.abs(a.vehicle.speed||0)*dt;else if(a.grounded||a.swimming)walkAcc+=a.speed*dt;if(walkAcc>1){d.stats.walked+=walkAcc;walkAcc=0}if(driveAcc>1){d.stats.driven+=driveAcc;driveAcc=0}
      // footsteps
      if(!a.vehicle&&a.grounded&&a.speed>.6&&!a.isDown){strideAcc+=a.speed*dt;const st=a.speed>5.5?1.75:a.speed>3?1.35:.78;if(a.model.anim?a.stepped:strideAcc>st){strideAcc=0;a.stepped=false;const soft=G.city.blocks&&(G.city.blocks.some(b=>(b.open==='park'||b.open==='green')&&a.pos.x>b.x0+4&&a.pos.x<b.x1-4&&a.pos.z>b.z0+4&&a.pos.z<b.z1-4)||a.pos.x>387&&a.pos.z>450);G.audio?.play?.(soft?'step_grass':'step',{vol:a.crouch?.12:a.speed>5?.5:.3,rate:.92+Math.random()*.16})}}
      // out-of-world safety
      if(!a.vehicle&&!a.motion&&(a.pos.y<-30||!isFinite(a.pos.x+a.pos.y+a.pos.z))){const p=homeAt();teleport(p.x,p.z,p.yaw)}
      if(a.pos.x<2900){const B=G.city.bounds||{x0:-760,x1:760,z0:-760,z1:760},o=a.vehicle?a.vehicle.pos:a.pos;if(o.x<B.x0||o.x>B.x1||o.z<B.z0||o.z>B.z1){o.x=clamp(o.x,B.x0,B.x1);o.z=clamp(o.z,B.z0,B.z1);if(t>stuckT){stuckT=t+8;call(()=>G.ui?.toast?.('Hier draußen ist nur noch Wasser. Dreh um.'))}}}
    },
  });
  const hook=()=>{const m=a.model.anim;if(m&&!m.onStep)m.onStep=()=>{a.stepped=true}};G.bus.on('gameStart',hook);
  applyLook(true);hook();
  return a}
