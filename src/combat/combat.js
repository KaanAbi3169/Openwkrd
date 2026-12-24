// Combat: weapons, hitscan, melee, damage, explosions, ammo, pickups, gangs. Public API (G.combat):
//   weapons, order                      table from weapons.js
//   give(id,ammo) take(id) has(id) equip(actor,id) next(dir) current     player inventory (persisted in G.state.d.weapons[id]={ammo:reserve,clip})
//   ammo(id) -> {clip,reserve,mag,max,total} (valueOf = total, Infinity for melee), refill(id) buys nothing, just fills
//   fire(actor,targetPoint?) melee(actor) reload(actor) throwAt(actor,point)   NPCs: infinite reserve, real magazines
//   damage(target,amount,{by,type,dir,pos,head,weapon}) target = actor or vehicle; returns damage dealt
//   explode(pos,r,dmg,by) fireArea(pos,r,secs,by) trace(origin,dir,max,ignoreActor,ignoreVehicle)
//   dropPickup(kind,pos,opts) gangs (gangs.js) gangWar(faction,opts) createBrain(opts)
//   crosshair {spread (rad), hit (0..1 fades), kill, target, reloading 0..1}  for the HUD
// Events: shot {actor,weapon,pos} noise {pos,r,by} hitmarker {kill,head,target} ammoChanged {id} weaponChanged {id} explosion {pos,r,by} weaponEmpty
import * as THREE from 'three';
import {clamp,damp,wrap} from '../core/util.js';
import {WEAPONS,ORDER,ensureBat} from './weapons.js';
import {createProjectiles} from './projectiles.js';
import {createPickups} from './pickups.js';
import {createGangs} from './gangs.js';
import {createCombatBrain,setupBrains} from './brain.js';

const PLAYER_TAKES=.5;            // bullets hurt the player half as much: touch players need time to react
// combo steps: [clip, damage factor, seconds to impact, playback speed]
const COMBO={fists:[['Punch_Left',1,.16,1.7],['Punch_Right',1.1,.16,1.7],['uppercut',1.4,.22,1.3],['Kick_Right',2,.26,1.6]],bat:[['swing',1,.29,1.3],['swing',1.1,.27,1.4],['swing',1.5,.33,1.15]],knife:[['stab',1,.18,1.3],['swing',1.1,.24,1.6],['stab',1.4,.2,1.15]]};

export default function create(G){
  ensureBat(G);
  const V=new THREE.Vector3(),D=new THREE.Vector3(),O=new THREE.Vector3(),T=new THREE.Vector3(),R=new THREE.Vector3(),U=new THREE.Vector3(),VEL=new THREE.Vector3(),B=new THREE.Vector3(),W2=new THREE.Vector3();
  const near=[];const bus=G.bus,I=G.input;
  const warn={};const safe=(k,f)=>{try{return f()}catch(e){if(!warn[k]){warn[k]=1;console.warn('[combat '+k+']',e)}}};
  const sfx=(n,pos,vol=1,rate=1)=>G.audio?.play?.(n,{pos,vol,rate});
  const isPl=a=>a===G.player;
  const inv=()=>G.state.d.weapons||(G.state.d.weapons={fists:{ammo:-1}});
  const st=a=>a._cw||(a._cw={next:0,clip:{},reload:0,reloadId:null,bloom:0,combo:0,comboT:0,sw:null,swT:0,swHit:0,swDone:true,shotT:-9});

  /* ================= hit tests ================= */
  const H={kind:null,t:0,nx:0,ny:1,nz:0,actor:null,part:'',vehicle:null,box:null,glass:false,occ:null};
  const vh=v=>v.height||v.h||1.45;
  function rayActor(a,o,d,max){ // upright capsule approximated by a head sphere and a cylinder; lying bodies by a flat sphere
    const x=o.x-a.pos.x,y=o.y-a.pos.y,z=o.z-a.pos.z;
    if(a.dead||a.isDown){const b=x*d.x+(y-.25)*d.y+z*d.z,c=x*x+(y-.25)**2+z*z-.42;const q=b*b-c;if(q<0)return-1;const t=-b-Math.sqrt(q);H.part='body';return t>0&&t<max?t:-1}
    const top=a.crouch?1.2:1.8,hy=y-(top-.16);let b=x*d.x+hy*d.y+z*d.z,c=x*x+hy*hy+z*z-.0361,q=b*b-c,th=-1;if(q>=0){th=-b-Math.sqrt(q);if(th<=0||th>=max)th=-1}
    const A=d.x*d.x+d.z*d.z;let tb=-1,yy=0;if(A>1e-6){b=x*d.x+z*d.z;c=x*x+z*z-.085;q=b*b-A*c;if(q>=0){const t=(-b-Math.sqrt(q))/A;yy=y+d.y*t;if(t>0&&t<max&&yy>=0&&yy<=top-.28)tb=t}}
    if(th>0&&(tb<0||th<=tb)){H.part='head';return th}if(tb>0){H.part=yy<(a.crouch?.4:.8)?'leg':'body';return tb}return-1}
  function rayVehicle(v,o,d,max){const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=o.x-v.pos.x,dz=o.z-v.pos.z,lx=dx*c-dz*s,lz=dx*s+dz*c,ly=o.y-v.pos.y,mx=d.x*c-d.z*s,mz=d.x*s+d.z*c,h=vh(v);let t0=0,t1=max,ax=-1,sg=0;
    for(let i=0;i<3;i++){const p=i===0?lx:i===1?ly:lz,m=i===0?mx:i===1?d.y:mz,lo=i===0?-v.hx:i===1?.12:-v.hz,hi=i===0?v.hx:i===1?h:v.hz;if(Math.abs(m)<1e-8){if(p<lo||p>hi)return-1;continue}let a=(lo-p)/m,b=(hi-p)/m,g=-1;if(a>b){const w=a;a=b;b=w;g=1}if(a>t0){t0=a;ax=i;sg=g}if(b<t1)t1=b;if(t0>t1)return-1}
    if(ax<0)return-1;H.nx=ax===0?sg*c:ax===2?sg*s:0;H.ny=ax===1?sg:0;H.nz=ax===0?-sg*s:ax===2?sg*c:0;H.vy=(ly+d.y*t0)/h;H.vz=(lz+mz*t0)/v.hz;H.vx=lx+mx*t0;return t0}
  const notGlass=b=>b.tag!=='glass';
  /** First thing along a unit ray. Returns the shared result {kind:'world'|'actor'|'vehicle'|null,t,nx,ny,nz,actor,part,vehicle,box,glass}. */
  function trace(o,d,max,ignore,ignoreV,through){H.kind=null;H.t=max;H.actor=H.vehicle=H.box=H.occ=null;H.part='';
    const r=G.collision.raycast(o.x,o.y,o.z,d.x,d.y,d.z,max,through?notGlass:undefined);let nx=0,ny=1,nz=0;if(r){H.kind='world';H.t=r.t;H.box=r.box;nx=r.nx;ny=r.ny;nz=r.nz}
    const L=G.actors.list;let part='';for(let i=0;i<L.length;i++){const a=L[i];if(a===ignore||a.vehicle||a.hidden)continue;const x=a.pos.x-o.x,z=a.pos.z-o.z,al=x*d.x+z*d.z+(a.pos.y+1-o.y)*d.y;if(al<-1||al>H.t+1)continue;const t=rayActor(a,o,d,H.t);if(t>0){H.t=t;H.kind='actor';H.actor=a;part=H.part;nx=-d.x;ny=0;nz=-d.z}}
    const VL=G.vehicles?.list;if(VL)for(let i=0;i<VL.length;i++){const v=VL[i];if(!v||v===ignoreV||!v.pos||!(v.hz>0))continue;const x=v.pos.x-o.x,z=v.pos.z-o.z,al=x*d.x+z*d.z,R0=v.hz+1;if(al<-R0||al>H.t+R0||x*x+z*z-al*al>R0*R0+4)continue;const t=rayVehicle(v,o,d,H.t);if(t>=0){H.t=t;H.kind='vehicle';H.vehicle=v;H.actor=null;nx=H.nx;ny=H.ny;nz=H.nz;H.hy=H.vy;H.hz=H.vz;H.hx=H.vx}}
    H.part=part;H.nx=nx;H.ny=ny;H.nz=nz;H.glass=H.kind==='world'&&H.box?.tag==='glass';return H}
  /** occupant whose upper body the ray passes */
  function rayOccupant(v,o,d,max){if(!v.occupants)return null;let b=null,bt=max;for(const a of v.occupants){if(!a||a.dead)continue;const bike=v.bike||v.isBike||/^bike/.test(v.model||'');const x=o.x-a.pos.x,y=o.y-(a.pos.y+(bike?.6:.72)),z=o.z-a.pos.z,q=x*d.x+y*d.y+z*d.z,c=x*x+y*y+z*z-(bike?.2:.14),k=q*q-c;if(k<0)continue;const t=-q-Math.sqrt(k);if(t>0&&t<bt){bt=t;b=a}}if(b)H.occT=bt;return b}

  /* ================= damage ================= */
  const sameSide=(a,b)=>a&&b&&a!==b&&!isPl(a)&&!isPl(b)&&a.faction===b.faction&&a.faction!=='civ';
  const allied=(a,b)=>a&&b&&((isPl(b)&&(a.ally||a.faction==='player'))||(isPl(a)&&b.faction==='player'));
  const isVehicle=t=>!!t&&t.engineOn!==undefined&&t.occupants!==undefined;
  function damage(target,n,o={}){if(!target||!(n>0))return 0;const by=o.by||null;
    if(isVehicle(target)){if(target.wrecked)return 0;if(target.guarded&&by&&by!==G.player&&o.type!=='explosion')n*=o.type==='melee'?.1:.3; // mission cars survive a chase
      const r=safe('vdmg',()=>target.damage?.(n,o));if(by===G.player){if(target.role==='police'||target.faction==='police')crime('shoot',target.pos,{victim:target})}return r??n}
    if(target.dead||target.removed)return 0;if(sameSide(by,target)&&o.type!=='explosion'||allied(by,target))return 0;
    const pl=isPl(target);if(target.guarded&&by&&!isPl(by))n*=.4;if(pl){n*=o.type==='explosion'?.62:PLAYER_TAKES*(G.state.d.flags?.hard?1.5:1);n*=1-.22*(G.missions?.ease||0);if(target.vehicle&&o.type!=='explosion')n*=.65}
    // guarding with raised fists
    if(o.type==='melee'&&target.blocking&&o.dir){const f=Math.sin(target.yaw)*o.dir.x+Math.cos(target.yaw)*o.dir.z;if(f<-.2){n*=.22;sfx('punch_body',target.pos,.6);if(pl)G.camera?.shake?.(.08)}}
    const was=target.health;const dealt=safe('hurt',()=>(target.hurt||G.actors.hurt).call(target,...(target.hurt?[n,o]:[target,n,o])))??0;
    if(by&&!isPl(by)&&pl)by.lastAttack=target;
    if(pl&&dealt>0){G.camera?.shake?.(clamp(dealt*.012,.04,.3));bus.emit('playerHurt',{amount:dealt,from:by?by.pos:o.pos,by});if(by)lastDir.copy(by.pos)}
    if(isPl(by)&&!pl){const kill=target.dead;C.crosshair.hit=1;C.crosshair.kill=kill;C.crosshair.head=!!o.head;bus.emit('hitmarker',{kill,head:!!o.head,target});
      if(kill)credit(target,o);else if(dealt>0)crime(target.kind==='cop'?'shoot':'assault',target.pos,{victim:target,cause:o.type})}
    if(target.dead&&was>0)onDeath(target,by,o);
    return dealt}
  const lastDir=new THREE.Vector3();
  function credit(a,o){const s=G.state.d.stats;s.kills=(s.kills||0)+1;if(o.head)s.headshots=(s.headshots||0)+1;if(a.kind==='gang')s.gangKills=(s.gangKills||0)+1;crime(a.kind==='cop'?'kill_cop':'kill',a.pos,{victim:a,cause:o.type,amount:a.kind==='gang'?.4:1})}
  const cool={};
  function crime(type,pos,o={}){const gang=o.victim?.kind==='gang';if(type==='assault'&&gang)return;const t=G.time;if(type==='shoot'&&t<(cool.shoot||0))return;if(type==='shoot')cool.shoot=t+1.2;safe('crime',()=>G.police?.crime?.(type,{pos,...o}))}
  function onDeath(a,by,o){ // body effects + loot; runs for every combat death, whoever killed
    if(a.vehicle||isPl(a))return;pools.push({a,t:G.time+1.1});
    if(o.weapon==='shotgun'||o.weapon==='sawed'||o.weapon==='sniper'){a.vel.x+=(o.dir?.x||0)*3.4;a.vel.z+=(o.dir?.z||0)*3.4}
    if(a.noLoot)return;const w=WEAPONS[a.weapon];if(w&&w.geo&&a.kind!=='clerk'){B.set(a.pos.x+(Math.random()-.5),a.pos.y,a.pos.z+(Math.random()-.5));pickups.drop('weapon',B,{id:a.weapon,ammo:w.type==='gun'?Math.round(w.mag*(.6+Math.random()*.9)):1,life:45})}
    if(isPl(by)||by?.ally){const cash=a.loot??(a.kind==='gang'?20+Math.random()*70:a.kind==='cop'?15+Math.random()*30:Math.random()<.7?4+Math.random()*38:0);if(cash>=1){B.set(a.pos.x+(Math.random()-.5)*1.4,a.pos.y,a.pos.z+(Math.random()-.5)*1.4);pickups.drop('money',B,{amount:Math.round(cash),life:45})}
      if((a.kind==='gang'||a.kind==='cop')&&G.player.health<45&&Math.random()<.35){B.x+=.8;pickups.drop('health',B,{amount:25,life:40})}}}
  const pools=[];

  /* ================= shooting ================= */
  const clipOf=(a,id)=>{const w=WEAPONS[id];if(isPl(a)){const e=inv()[id];return e?e.clip??0:0}const s=st(a);return s.clip[id]??(s.clip[id]=w.mag)};
  const setClip=(a,id,n)=>{if(isPl(a)){const e=inv()[id];if(e)e.clip=n;bus.emit('ammoChanged',{id})}else st(a).clip[id]=n};
  /** approximate muzzle in world space (uses the character's own muzzle() when it has one) */
  function muzzle(a,w,out,tx,tz){if(!a.vehicle&&a.aiming&&a.object?.visible&&a.model?.muzzle){const r=safe('muzzle',()=>a.model.muzzle(out));if(r&&Math.abs(out.x-a.pos.x)<2.2&&Math.abs(out.z-a.pos.z)<2.2&&Math.abs(out.y-a.pos.y-1.2)<1.2)return out}
    const yaw=tx!=null?Math.atan2(tx-a.pos.x,tz-a.pos.z):a.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
    if(a.vehicle){const v=a.vehicle,bike=v.bike||v.isBike||/^bike/.test(v.model||''),f=bike?.45:Math.min(1.25,v.hx+.15);return out.set(a.pos.x+s*f,a.pos.y+(bike?1.25:.95),a.pos.z+c*f)}
    const len=.42+(G.assets.meta?.guns?.[w.geo]?.size?.[2]||.3)*.62;return out.set(a.pos.x+s*len-c*.13,a.pos.y+(a.crouch?.95:1.44),a.pos.z+c*len+s*.13)}
  function impactFx(h,p,d){const fx=G.fx;if(!fx)return;U.set(h.nx,h.ny,h.nz);if(h.kind==='vehicle'){fx.sparks?.(p,U,5);G.audio?.impact?.('vehicle',p);return}
    if(h.box==null&&p.x<2900&&p.y<(G.city.SEA??-1.2)+.1){fx.splash?.(p,.35);G.audio?.impact?.('water',p);return}G.audio?.impact?.(h.box?G.audio.materialOf(h.box):G.terrain?.surface?.(p.x,p.z),p);(fx.impact||fx.dust)?.(p,U);if(Math.random()<.35)fx.sparks?.(p,U,3);if(h.box?.tag!=='dyn')fx.bulletHole?.(p,U)}
  function bullet(a,w,o,d,first){let left=w.range*(w.pellets>1?1.6:1.8),dm=1,ox=o.x,oy=o.y,oz=o.z;R.copy(o);const igV=a.vehicle||null;
    for(let pen=0;pen<4;pen++){const h=trace(R,d,left,a,igV);const t=h.t;T.copy(R).addScaledVector(d,t);const dist=Math.hypot(T.x-ox,T.y-oy,T.z-oz);
      const fall=clamp(1.25-dist/w.range*.75,.3,1)*dm;
      if(h.kind==='world'&&h.glass){G.fx?.glass?.(T,d);sfx('glass',T,.6);bus.emit('glassHit',{box:h.box,pos:T});R.copy(T).addScaledVector(d,.12);left-=t+.12;dm*=.85;if(left<.5)break;const b=trace(R,d,left,a,igV,true);H.glass=false;if(!b.kind)break;continue}
      if(h.kind==='actor'){const b=h.actor,head=h.part==='head',m=head?(isPl(b)?1.4:2.5):h.part==='leg'?.62:1;if(sameSide(a,b)||allied(a,b)){R.copy(T).addScaledVector(d,.8);left-=t+.8;if(left<.5)break;continue}
        O.copy(d);if(!b.dead){if(b.model?.flinch){const c=Math.cos(b.yaw),q=Math.sin(b.yaw);b.model.flinch(d.x*c-d.z*q,d.x*q+d.z*c,Math.min(1.8,w.dmg/28))}G.fx?.blood?.(T,O,head?1.8:1);damage(b,w.dmg*m*fall,{by:a,type:'bullet',weapon:w.id,dir:O,pos:T,head})}else{G.fx?.blood?.(T,O,.5);b.vel.x+=d.x*1.2;b.vel.z+=d.z*1.2}break}
      if(h.kind==='vehicle'){const v=h.vehicle,hy=h.hy,hz=h.hz,nx=h.nx,ny=h.ny,nz=h.nz,occ=rayOccupant(v,R,d,left);const dmgV=w.dmg*fall*(w.type==='gun'?1.7:1);O.set(nx,ny,nz);
        if(occ&&(hy>.5||occ.pos&&(v.bike||/^bike/.test(v.model||'')))){W2.copy(R).addScaledVector(d,H.occT);if(hy>.5&&!/^bike/.test(v.model||'')&&v.model!=='boat')G.fx?.glass?.(T,d,7);G.fx?.blood?.(W2,d);damage(occ,w.dmg*fall*.8,{by:a,type:'bullet',weapon:w.id,dir:D2.copy(d),pos:W2});damage(v,dmgV*.4,{by:a,type:'bullet',weapon:w.id,pos:T,dir:d});break}
        if(hy>.62&&hy<.95&&Math.random()<.5)G.fx?.glass?.(T,d,6);impactFx(h,T,d);damage(v,dmgV,{by:a,type:'bullet',weapon:w.id,pos:T,dir:d,normal:O});break}
      if(h.kind==='world'){if(h.box?.tag==='prop'||h.box?.data?.breakable)bus.emit('propHit',{box:h.box,pos:T,dmg:w.dmg});impactFx(h,T,d);nearMiss(a,o,d,t);break}
      nearMiss(a,o,d,t);break}
    return T}
  const D2=new THREE.Vector3();
  function nearMiss(a,o,d,t){const p=G.player;if(isPl(a)||p.dead)return;const x=p.pos.x-o.x,y=p.pos.y+1.4-o.y,z=p.pos.z-o.z,q=x*d.x+y*d.y+z*d.z;if(q>0&&q<t&&x*x+y*y+z*z-q*q<2.6)bus.emit('bulletWhiz',{pos:a.pos})}

  /** Fire once if the weapon is ready. point = where the shot should go (default: straight ahead). */
  function fire(a,point,opt){if(!a||a.dead)return false;const id=a.weapon||'fists',w=WEAPONS[id];if(!w)return false;if(w.type==='melee')return melee(a);
    const s=st(a),t=G.time;if(t<s.next||s.reload>0)return false;const pl=isPl(a);if(pl&&t<(a.rollUntil||0))return false;
    if(clipOf(a,id)<=0){if(pl){if((inv()[id]?.ammo||0)<=0){if(w.type==='gun'){if(I.pressed('fire'))sfx('empty',a.pos)}s.next=t+.25;bus.emit('weaponEmpty',{id});const b=best();if(I.pressed('fire')&&b!==id)equip(a,b);return false}}reload(a);return false}
    if(point)B.copy(point);else B.set(a.pos.x+Math.sin(a.yaw)*30,a.pos.y+1.35,a.pos.z+Math.cos(a.yaw)*30);
    if(w.type==='throw')return throwAt(a,B);
    muzzle(a,w,O2,B.x,B.z);
    // never let the barrel poke through a wall
    V.set(a.pos.x,O2.y,a.pos.z);D.subVectors(O2,V);const ml=D.length()||1;D.divideScalar(ml);const bl=a.vehicle?null:G.collision.raycast(V.x,V.y,V.z,D.x,D.y,D.z,ml);if(bl)O2.copy(V).addScaledVector(D,Math.max(0,bl.t-.08));
    D.subVectors(B,O2);if(D.lengthSq()<.6){D.set(Math.sin(a.yaw),0,Math.cos(a.yaw))}D.normalize();
    s.next=t+(w.auto?1/w.rate:Math.max(1/w.rate,.12));s.shotT=t;setClip(a,id,clipOf(a,id)-1);
    if(w.type==='launcher'){projectiles.fireRocket(O2,D,a,w);G.fx?.muzzle?.(O2,D,1.6);V.copy(O2).addScaledVector(D,-1.1);G.fx?.smoke?.(V,{n:5,size:.9,color:0xc8c2b8,life:1.4});sfx('rocket',a.pos,1)}
    else{const wide=pl?spread(a,w):w.pellets>1?w.spread:w.spread*.4;U.set(-D.z,0,D.x).normalize();W2.crossVectors(U,D);dir0.copy(D);u0.copy(U);v0.copy(W2);let tr=0;
      for(let i=0;i<w.pellets;i++){const r=wide*Math.sqrt(Math.random()),q=Math.random()*6.283;dirP.copy(dir0).addScaledVector(u0,Math.cos(q)*r).addScaledVector(v0,Math.sin(q)*r).normalize();const e=bullet(a,w,O2,dirP,i===0);if(i<3&&(w.pellets>1||pl||Math.random()<.8)){G.fx?.tracer?.(O2,e);tr++}}
      G.fx?.muzzle?.(O2,dir0,w.pellets>1?1.35:w.id==='sniper'?1.3:w.one?.8:1);if(w.pellets===1&&(pl||a.dist<18)){V.copy(O2).addScaledVector(dir0,-.35);G.fx?.casing?.(V,dir0)}G.audio?.weapon?.(w.id,'fire',a)}
    s.bloom=Math.min(.09,s.bloom+(w.bloom||0));
    safe('shotAnim',()=>a.model?.fire?a.model.fire(1):a.vehicle?0:a.play?.('Gun_Shoot',{loop:false,upper:true,fade:.03,speed:1.6}));
    if(pl){a.setAim?.(1.1);kick(w,a);if(!opt?.silent){crime('shoot',a.pos,{weapon:id});if(t>(cool.panic||0)){cool.panic=t+.8;safe('panic',()=>G.peds?.panic?.(a.pos,w.id==='sniper'?55:38,a))}}}
    bus.emit('shot',{actor:a,weapon:id,pos:a.pos});noise(a.pos,w.pellets>1||w.type==='launcher'?90:70,a);
    if(clipOf(a,id)<=0&&(!pl||inv()[id].ammo>0))reload(a,.12);return true}
  const O2=new THREE.Vector3(),dir0=new THREE.Vector3(),u0=new THREE.Vector3(),v0=new THREE.Vector3(),dirP=new THREE.Vector3(),NOISE={pos:null,r:0,by:null};
  const noise=(pos,r,by)=>{NOISE.pos=pos;NOISE.r=r;NOISE.by=by;bus.emit('noise',NOISE)};
  function spread(a,w){const aim=I.is('aim'),mv=clamp((a.speed||0)/5);let s=w.spread*(aim?1:w.hip)*(1+mv*(aim?.5:.9))*(a.crouch?.72:1)*(a.grounded===false&&!a.vehicle?2.2:1)*(a.vehicle?1.5:1)+st(a).bloom*(aim?.55:1);if(a.autoAim&&I.lastDevice!=='kb')s*=.7;return s}
  // recoil: camera climbs with each shot and settles back most of the way
  let kp=0,ky=0;
  function kick(w,a){const k=w.kick*(I.is('aim')?.8:1)*(a.crouch?.75:1)*(I.lastDevice==='kb'?1:.7),y=(Math.random()-.5)*k*.55;const c=G.camera;if(!c)return;if(c.recoil)safe('recoil',()=>c.recoil(k,y));else if(typeof c.pitch==='number'){c.pitch-=k;c.yaw+=y;kp+=k*.8;ky+=y*.6}c.shake?.(clamp(w.kick*1.9,.01,.16))}

  function reload(a,delay=0){const id=a.weapon,w=WEAPONS[id];if(!w||!(w.mag>0)||a.dead)return false;const s=st(a);if(s.reload>0||clipOf(a,id)>=w.mag)return false;if(isPl(a)&&!(inv()[id]?.ammo>0))return false;
    s.reload=s.reloadLen=w.reload+delay;s.reloadId=id;if(w.type!=='throw'){G.audio?.weapon?.(id,'reload',a,{secs:w.reload,delay});safe('reloadAnim',()=>a.model?.reload?a.model.reload(w.reload):0);if(isPl(a))a.setAim?.(w.reload*.6)}bus.emit('reload',{actor:a,id,secs:w.reload});return true}
  function endReload(a){const s=st(a),id=s.reloadId,w=WEAPONS[id];s.reload=0;s.reloadId=null;if(!w)return;if(isPl(a)){const e=inv()[id];if(!e)return;const n=Math.min(w.mag-(e.clip||0),e.ammo);e.clip=(e.clip||0)+n;e.ammo-=n;bus.emit('ammoChanged',{id})}else s.clip[id]=w.mag}

  function throwAt(a,point){const w=WEAPONS.grenade,s=st(a);if(G.time<s.next)return false;if(isPl(a)){const e=inv().grenade;if(!e||(e.clip||0)+e.ammo<=0)return false;if(e.clip>0)e.clip--;else e.ammo--;if(!e.clip&&e.ammo>0){e.clip=1;e.ammo--}bus.emit('ammoChanged',{id:'grenade'})}
    s.next=G.time+1/w.rate;muzzle(a,w,O2,point.x,point.z);O2.y+=a.vehicle?.3:.25;projectiles.arc(O2,point,w.range,VEL);if(a.vehicle?.vel)VEL.addScaledVector(a.vehicle.vel,.6);const by=a;projectiles.throwGrenade(O2,VEL,by,w,w.fuse);a.play?.('throw',{loop:false,upper:true,fade:.05,speed:1.5});G.audio?.play?.('w_pin',{pos:a.pos,vol:.9});sfx('swing_heavy',a.pos,.8);noise(a.pos,12,a);
    if(isPl(a)){a.setAim?.(.5);const e=inv().grenade;if(e.clip+e.ammo<=0){delete inv().grenade;equip(a,best())}}return true}

  /* ================= melee ================= */
  const awareOf=(b,a)=>b.lastHurtBy===a||b.lastAttack===a||b.target===a||b.hostile&&b.brain?.state!=='idle'||b.brain?.target===a||b.brain?.aware>.5;
  function melee(a,target){if(a.dead||a.isDown||a.vehicle||a.swimming)return false;const s=st(a),t=G.time;const id=COMBO[a.weapon]?a.weapon:'fists',w=WEAPONS[id];if(t<s.next||t<(a.stunUntil||0))return false;
    let tg=target||(isPl(a)?a.lock:a.brain?.target||a.target);const reach=w.range+1.1;
    if(!tg||tg.dead||Math.hypot(tg.pos.x-a.pos.x,tg.pos.z-a.pos.z)>reach){tg=null;let bs=1e9;for(const b of G.actors.near(a.pos.x,a.pos.z,reach,null,near)){if(b===a||b.dead||b.vehicle||sameSide(a,b)||allied(a,b)||Math.abs(b.pos.y-a.pos.y)>1.4)continue;if(!isPl(a)&&!isPl(b)&&b.faction==='civ')continue;const an=Math.abs(wrap(Math.atan2(b.pos.x-a.pos.x,b.pos.z-a.pos.z)-a.yaw)),d=Math.hypot(b.pos.x-a.pos.x,b.pos.z-a.pos.z);if(an>1.5&&isPl(a))continue;const q=d+an*.8+(b.isDown?.8:0);if(q<bs){bs=q;tg=b}}}
    if(tg){const y=Math.atan2(tg.pos.x-a.pos.x,tg.pos.z-a.pos.z);a.yaw=y;a.face?.(y);const d=Math.hypot(tg.pos.x-a.pos.x,tg.pos.z-a.pos.z);
      // silent kill from behind
      if(isPl(a)&&!tg.isDown&&tg.kind!=='clerk'&&d<1.7&&(a.crouch||id==='knife')&&Math.sin(tg.yaw)*Math.sin(y)+Math.cos(tg.yaw)*Math.cos(y)>.35&&!awareOf(tg,a)){takedown(a,tg,id);return true}
      if(d>w.range*.8){a.vel.x+=Math.sin(y)*2.6;a.vel.z+=Math.cos(y)*2.6}}
    if(t>s.comboT)s.combo=0;const c=COMBO[id],m=c[s.combo%c.length];s.combo++;s.next=t+1/w.rate*(m[1]>1.4?1.35:1);s.comboT=s.next+.55;s.sw=m;s.swW=w;s.swHit=t+m[2];s.swDone=false;s.swTg=tg;a.meleeUntil=t+2.5;a.blocking=false;
    a.play?.(m[0],{loop:false,fade:.05,speed:m[3],upper:(a.speed||0)>2.5});G.audio?.weapon?.(id,'fire',a);if(Math.random()<.45)G.audio?.vocal?.(a,'effort',{vol:.7});return true}
  function takedown(a,b,id){const s=st(a);s.next=G.time+1.1;a.meleeUntil=G.time+.6;a.play?.(id==='fists'?'Punch_Right':id==='knife'?'stab':'swing',{loop:false,fade:.05,speed:1.1});O.set(Math.sin(a.yaw),0,Math.cos(a.yaw));T.set(b.pos.x,b.pos.y+1.45,b.pos.z);if(id==='knife')G.fx?.blood?.(T,O,1.4);sfx(id==='knife'?'stab':'punch',b.pos,.9);
    b.silentKill=true;damage(b,id==='knife'||id==='bat'?999:b.health*.99+b.armor,{by:a,type:'melee',weapon:id,dir:O,pos:T,silent:true});if(!b.dead)b.knockDown?.(14);bus.emit('takedown',{actor:b,by:a})}
  function meleeHit(a,s){s.swDone=true;const w=s.swW,m=s.sw,heavy=m[1]>1.4;const sy=Math.sin(a.yaw),cy=Math.cos(a.yaw);let hit=0;
    for(const b of G.actors.near(a.pos.x,a.pos.z,w.range+.45,null,near)){if(b===a||b.dead||b.vehicle||Math.abs(b.pos.y-a.pos.y)>1.3)continue;const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d=Math.hypot(dx,dz)||.01;if((dx*sy+dz*cy)/d<(w.id==='bat'?.25:.5)&&d>.5)continue;if(sameSide(a,b)||allied(a,b))continue;if(w.id!=='bat'&&hit)break;hit++;
      O.set(dx/d,0,dz/d);T.set(a.pos.x+dx*.8,b.pos.y+(b.isDown?.3:heavy&&w.id==='fists'?1.05:1.5),a.pos.z+dz*.8);let n=w.dmg*m[1]*(.9+Math.random()*.2);if(isPl(a))n*=1+clamp(G.state.d.fitness||0)*.5;else if(isPl(b))n*=1.15;
      const bl=b.blocking;damage(b,n,{by:a,type:'melee',weapon:w.id,dir:O,pos:T});if(w.id==='knife')G.fx?.blood?.(T,O,.8);else{G.fx?.sparks?.(T,null,2);if(!bl&&Math.random()<.45)G.fx?.blood?.(T,O,.35)}
      if(b.model?.flinch)safe('flinch',()=>{const c=Math.cos(b.yaw),q=Math.sin(b.yaw);b.model.flinch(O.x*c-O.z*q,O.x*q+O.z*c,heavy?1.6:1)});sfx(w.id==='knife'?'stab':heavy?'punch_heavy':'punch',b.pos,1,.95+Math.random()*.15);
      if(!b.dead&&!bl){b.vel.x+=O.x*(heavy?4.5:1.6);b.vel.z+=O.z*(heavy?4.5:1.6);if((heavy||w.id==='bat'&&Math.random()<.35)&&!(isPl(b)&&Math.random()<.5))b.ragdoll?.({x:O.x*3.2,y:2.1,z:O.z*3.2},1.3);else b.stunUntil=Math.max(b.stunUntil||0,G.time+(isPl(b)?.12:.3))}
      if(isPl(a)||isPl(b))hitStop(heavy?85:50,heavy?.2:.11)}
    if(!hit){V.set(a.pos.x,a.pos.y+1.1,a.pos.z);D.set(sy,0,cy);const h=trace(V,D,w.range,a,null);if(h.kind==='vehicle'){T.copy(V).addScaledVector(D,h.t);const v=h.vehicle;damage(v,w.dmg*(w.id==='bat'?2.2:.5),{by:a,type:'melee',pos:T,dir:D});if(w.id==='bat'){U.set(h.nx,h.ny,h.nz);G.fx?.glass?.(T,D,8);G.fx?.sparks?.(T,U,4);sfx('cr_dent',T,.8);sfx('glass_s',T,.6)}else sfx('hit_body',T,.8);if(isPl(a)&&v.driver)crime('assault',v.pos)}else if(h.kind==='world'){T.copy(V).addScaledVector(D,h.t);if(h.glass){G.fx?.glass?.(T,D);sfx('glass',T);bus.emit('glassHit',{box:h.box,pos:T})}else{(G.fx?.impact||G.fx?.dust)?.(T,U.set(h.nx,h.ny,h.nz));G.audio?.impact?.(G.audio.materialOf(h.box),T,.6)}}}
    if(hit)noise(a.pos,9,a)}
  let stopAt=0,stopPrev=1;
  function hitStop(ms,shake){G.camera?.shake?.(shake);if(stopAt||G.timeScale<.5)return;stopPrev=G.timeScale;G.timeScale=.06;stopAt=performance.now()+ms}

  /* ================= explosions ================= */
  const chain=[];
  function explode(pos,r=6,dmg=120,by=null,o={}){const x=pos.x,y=pos.y,z=pos.z,p=G.player;B.set(x,y,z);G.fx?.explosion?.(B,o.size||r*.85);sfx('explosion',B.clone(),1.2,.92+Math.random()*.16);
    const dp=Math.hypot(p.pos.x-x,p.pos.z-z);G.camera?.shake?.(clamp(1.1-dp/(r*7),0,1));if(dp<r*3)safe('flash',()=>G.render?.flash?.('#ffd9a0',clamp(.5-dp/(r*6),0,.45)));
    const from={x,y:y+.4,z};
    for(const a of G.actors.near(x,z,r+1,null,[])){if(a.dead){a.ragdoll?0:0;const d=Math.hypot(a.pos.x-x,a.pos.z-z)||.1;a.vel.x+=(a.pos.x-x)/d*5;a.vel.z+=(a.pos.z-z)/d*5;continue}const dx=a.pos.x-x,dz=a.pos.z-z,dy=a.pos.y+.9-y,d=Math.hypot(dx,dy,dz);if(d>r)continue;let f=1-Math.pow(d/r,1.4);if(d>1.4&&!G.collision.clear(from,{x:a.pos.x,y:a.pos.y+1.1,z:a.pos.z},0))f*=.22;if(a.vehicle)f*=.55;const l=Math.hypot(dx,dz)||1;damage(a,dmg*f,{by,type:'explosion',weapon:o.weapon,dir:{x:dx/l,y:.5,z:dz/l},pos:{x:a.pos.x,y:a.pos.y+1,z:a.pos.z}})}
    for(const v of [...(G.vehicles?.list||[])]){if(!v||!v.pos)continue;const dx=v.pos.x-x,dz=v.pos.z-z,d=Math.max(0,Math.hypot(dx,v.pos.y-y,dz)-v.hx);if(d>r||v===o.source)continue;const f=1-d/r,l=Math.hypot(dx,dz)||1,m=Math.max(700,v.mass||1300),k=clamp(dmg*f*22/m,0,5);
      if(v.vel&&(v.wrecked||!v.damage)){v.vel.x+=dx/l*k;v.sleep=0;v.vel.z+=dz/l*k;if(v.push)safe('push',()=>v.push(dx/l*k,k*.9,dz/l*k));else if(v.kick)safe('push',()=>v.kick(dx/l*k,k*.9,dz/l*k));else v.vel.y+=k*.7}
      if(!v.wrecked)damage(v,dmg*f*4.2,{by,type:'explosion',weapon:o.weapon,pos:B,dir:{x:dx/l,y:0,z:dz/l}})}
    safe('props',()=>G.props?.blast?.(B,r,by));bus.emit('explosion',{pos:{x,y,z},r,by});noise({x,y,z},160,by);
    if(by===p||by&&by.vehicle&&by===p){crime('explosion',{x,y,z},{});}safe('panic',()=>G.peds?.panic?.({x,y,z},r*9,by));
    if(o.fire!==false&&r>=6&&G.collision.floorAt(x,z,y+.6)>y-1.5)projectiles.fireArea({x:x+(Math.random()-.5)*2,y:G.collision.floorAt(x,z,y+.6),z:z+(Math.random()-.5)*2},1.6,5+Math.random()*3,by)}
  /** delayed explosion (chain reactions, scripted) */
  const explodeLater=(secs,pos,r,dmg,by,o)=>chain.push({t:G.time+secs,pos:{x:pos.x,y:pos.y,z:pos.z},r,dmg,by,o});

  /* ================= inventory ================= */
  const A0={};class Ammo{valueOf(){return this.mag<0?Infinity:this.clip+this.reserve}toString(){return this.mag<0?'∞':this.clip+' / '+this.reserve}get total(){return this.valueOf()}}
  function ammo(id=G.player.weapon){const w=WEAPONS[id];const o=A0[id]||(A0[id]=new Ammo());const e=inv()[id];o.owned=!!e;o.mag=w?w.mag:-1;o.max=w?w.reserve:0;o.clip=e?Math.max(0,e.clip||0):0;o.reserve=e?Math.max(0,e.ammo||0):0;return o}
  const has=id=>!!inv()[id];
  function give(id,n){const w=WEAPONS[id];if(!w){if(id==='armor'){G.player.armor=100}return 0}const d=inv();let e=d[id],isNew=!e;if(w.mag<0){d[id]={ammo:-1};if(isNew)bus.emit('weaponGot',{id});return 1}
    if(!e)e=d[id]={ammo:0,clip:0};const add=n??w.mag*2,before=(e.clip||0)+e.ammo;e.clip=e.clip||0;let r=add;if(isNew){const c=Math.min(w.mag,r);e.clip=c;r-=c}e.ammo=Math.min(w.reserve,e.ammo+r);bus.emit('ammoChanged',{id});if(isNew)bus.emit('weaponGot',{id});if(G.player.weapon===id&&!e.clip)reload(G.player);return e.clip+e.ammo-before}
  function take(id){delete inv()[id];if(id==='fists')inv().fists={ammo:-1};if(G.player.weapon===id)equip(G.player,'fists');bus.emit('ammoChanged',{id})}
  const usable=id=>{const w=WEAPONS[id],e=inv()[id];return w&&e&&(w.mag<0||(e.clip||0)+(e.ammo||0)>0)};
  function best(){const o=['rifle2','rifle','smg2','smg','shotgun','pistol2','revolver','pistol','sawed','bat','knife'];const car=!!G.player.vehicle;for(const id of o)if(usable(id)&&(!car||WEAPONS[id].one))return id;return'fists'}
  function equip(a,id){const w=WEAPONS[id];if(!a||!w)return false;if(isPl(a)&&!inv()[id])return false;const s=st(a);if(a.weapon===id&&a._held===id)return true;a.weapon=id;a._held=id;s.reload=0;s.reloadId=null;s.bloom=0;s.next=Math.max(s.next,G.time+.22);s.swDone=true;if(!a.vehicle||w.one)safe('hold',()=>a.showWeapon?a.showWeapon():a.model?.hold?.(w.geo));if(isPl(a)){G.state.d.weapon=id;arcOff();bus.emit('weaponChanged',{id});if(w.mag>0&&!(inv()[id].clip>0))reload(a)}return true}
  function cycle(dir){const p=G.player,car=!!p.vehicle,l=ORDER.filter(id=>inv()[id]&&(usable(id))&&(!car||WEAPONS[id].one||id==='fists'));let i=l.indexOf(p.weapon);if(!l.length)return;i=(i+dir+l.length)%l.length;equip(p,l[i]);sfx('ui_tap',null,.5)}

  /* ================= player ================= */
  let arc=null,cook=false,wasCar=false;const arcOff=()=>{cook=false;if(arc){for(const g of arc)g.remove?.();arc=null}};
  function showArc(p,to){const w=WEAPONS.grenade;muzzle(p,w,O2,to.x,to.z);O2.y+=.25;projectiles.arc(O2,to,w.range,VEL);if(!arc){arc=[];for(let i=0;i<11;i++){const g=G.fx?.glow?.(O2,i===10?0xff4030:0xffd070,i===10?1.1:.22);if(!g)break;arc.push(g)}}const TT=2*VEL.y/projectiles.gravity+.1;let i=0;for(const g of arc){const t=Math.min(TT,(i+1)/11*TT);V.set(O2.x+VEL.x*t,O2.y+VEL.y*t-.5*projectiles.gravity*t*t,O2.z+VEL.z*t);const f=G.collision.floorAt(V.x,V.z,p.pos.y+2)+.08;if(V.y<f)V.y=f;g.set?.(V);i++}}
  function headAssist(p){const a=p.autoAim;if(!a||a.vehicle||a.isDown)return;const c=G.camera3;c.getWorldDirection(D);V.set(a.pos.x,a.pos.y+(a.crouch?1.04:1.64),a.pos.z);const x=V.x-c.position.x,y=V.y-c.position.y,z=V.z-c.position.z,q=x*D.x+y*D.y+z*D.z;if(q>0&&x*x+y*y+z*z-q*q<(I.lastDevice==='kb'?.05:.075)*(1+q*.02))P.copy(V)}
  const P=new THREE.Vector3();
  function player(dt){const p=G.player,s=st(p);if(!p||p.dead||p.dying||I.locked||p.controllable===false){p.blocking=false;arcOff();return}
    const car=!!p.vehicle;let w=WEAPONS[p.weapon]||WEAPONS.fists;
    if(car!==wasCar){wasCar=car;arcOff();if(car&&!w.one&&w.type!=='melee'){beforeCar=p.weapon;equip(p,best());w=WEAPONS[p.weapon]}else if(!car&&beforeCar){if(usable(beforeCar))equip(p,beforeCar);beforeCar=null;w=WEAPONS[p.weapon]}}
    if(I.pressed('next'))cycle(1);else if(I.pressed('prev'))cycle(-1);w=WEAPONS[p.weapon]||WEAPONS.fists;
    if(I.pressed('reload'))reload(p);
    const busy=p.busy||p.swimming||p.entering||G.time<(p.rollUntil||0);
    p.blocking=!car&&w.type==='melee'&&I.is('aim')&&!busy&&s.swDone&&!I.pressed('fire')&&G.time>s.next-.05;
    if(busy){arcOff();return}
    if(car&&w.type==='melee')return;
    if(w.type==='melee'){if(I.pressed('fire')||(I.is('fire')&&G.time>s.next+.02))melee(p);return}
    if(w.type==='throw'){if(I.is('fire')&&!cook&&I.pressed('fire'))cook=true;P.copy(p.aimPoint||p.pos);if(p.autoAim)P.y=p.autoAim.pos.y+.1;if(cook&&I.is('fire')){p.setAim?.(.4);if(!car)showArc(p,P)}else if(cook||I.released('fire')&&I.pressed('fire')){arcOff();throwAt(p,P)}return}
    if(I.pressed('fire')||(w.auto&&I.is('fire'))||(!w.auto&&I.is('fire')&&I.lastDevice!=='kb'&&G.time>s.next+.1)){
      if(p.aimPoint&&(p.aimPoint.x||p.aimPoint.z)&&(p.aiming||car||s.wait>0)){P.copy(p.aimPoint);headAssist(p);s.wait=.3;
        // turn towards the target first; the first shot follows within a few frames
        if(!car&&Math.abs(wrap(Math.atan2(P.x-p.pos.x,P.z-p.pos.z)-p.yaw))>.75){s.queue=G.time+.25;return}fire(p,P)}
      else{p.setAim?.(1.1);s.queue=G.time+.25}}
    else if(s.queue>G.time&&(p.aiming||car)){P.copy(p.aimPoint);headAssist(p);if(car||Math.abs(wrap(Math.atan2(P.x-p.pos.x,P.z-p.pos.z)-p.yaw))<=.75){s.queue=0;fire(p,P)}}
    s.wait=Math.max(0,(s.wait||0)-dt)}
  let beforeCar=null;

  /* ================= module ================= */
  const C={weapons:WEAPONS,order:ORDER,damage,explode,explodeLater,fire,melee,reload,equip,give,take,has,ammo,trace,throwAt,best,
    next:d=>cycle(d||1),refill(id){const w=WEAPONS[id];if(w&&w.mag>0){give(id,w.reserve);const e=inv()[id];e.clip=w.mag;e.ammo=w.reserve;bus.emit('ammoChanged',{id})}},
    get current(){return WEAPONS[G.player.weapon]||WEAPONS.fists},clipOf,noise,hitStop,
    crosshair:{spread:0,hit:0,kill:false,head:false,target:null,reloading:0},createBrain:createCombatBrain,
    init(){pickups.init();gangs.init();
      bus.on('vehicleDestroyed',e=>{const v=e.vehicle;if(!v||v.exploded||e.exploded)return;v.exploded=true;explodeLater(.05,{x:v.pos.x,y:v.pos.y+.5,z:v.pos.z},7,190,e.by||e.src?.by||null,{source:v})});
      bus.on('actorHurt',e=>{const a=e.actor;if(a.brain?.onHurt)safe('onHurt',()=>a.brain.onHurt(a,e))});
      bus.on('playerRespawn',()=>{projectiles.clear();const p=G.player;st(p).reload=0;kp=ky=0;arcOff()})},
    onStart(){const d=inv();for(const id in d){const w=WEAPONS[id];if(!w){delete d[id];continue}if(w.mag>0&&d[id].clip==null){const c=Math.min(w.mag,Math.max(0,d[id].ammo||0));d[id].clip=c;d[id].ammo=Math.max(0,d[id].ammo-c)}}if(!d.fists)d.fists={ammo:-1};
      const p=G.player;p._cw=null;p._held=null;p.weapon=d[G.state.d.weapon]?G.state.d.weapon:'fists';equip(p,p.weapon);projectiles.clear();pickups.reset();gangs.reset();beforeCar=null;wasCar=false},
    update(dt){const p=G.player;const sp=st(p);
      if(p.weapon!==p._held&&inv()[p.weapon])equip(p,p.weapon);
      player(dt);
      const L=G.actors.list;for(let i=0;i<L.length;i++){const a=L[i],s=a._cw;if(!s)continue;if(s.reload>0){if(a.dead||s.reloadId!==a.weapon)s.reload=0;else if((s.reload-=dt)<=0)endReload(a)}if(!s.swDone){if(a.dead||a.isDown)s.swDone=true;else if(G.time>=s.swHit)safe('swing',()=>meleeHit(a,s))}if(!!a.blocking!==!!s.blk){s.blk=!!a.blocking;if(s.blk)a.play?.('block',{upper:true,loop:true,fade:.1});else if(!a.model?.playing||a.model.playing('block'))a.model?.stop?.('upper')}if(s.bloom>0)s.bloom=damp(s.bloom,0,G.time-s.shotT<.16?1.2:7,dt)}
      projectiles.update(dt);pickups.update(dt);gangs.update(dt);brains.update(dt);
      for(let i=chain.length-1;i>=0;i--)if(G.time>=chain[i].t){const c=chain[i];chain.splice(i,1);explode(c.pos,c.r,c.dmg,c.by,c.o||{})}
      for(let i=pools.length-1;i>=0;i--)if(G.time>=pools[i].t){const a=pools[i].a;pools.splice(i,1);if(!a.removed&&!a.swimming)G.fx?.bloodPool?.(a.pos,.62+Math.random()*.25)}
      const c=G.camera;if(c&&(kp>1e-4||Math.abs(ky)>1e-4)&&G.time-sp.shotT>.09){const k=1-Math.exp(-9*dt),a=kp*k,b=ky*k;kp-=a;ky-=b;c.pitch+=a;c.yaw-=b}
      const x=C.crosshair;x.hit=Math.max(0,x.hit-dt*4);x.target=p.autoAim||null;x.reloading=sp.reload>0?1-sp.reload/sp.reloadLen:0;const w=C.current;x.spread=w.type==='gun'?spread(p,w):.02},
    always(){if(stopAt&&performance.now()>=stopAt){stopAt=0;if(Math.abs(G.timeScale-.06)<1e-6)G.timeScale=stopPrev}}};
  const projectiles=createProjectiles(G,C),pickups=createPickups(G,C),brains=setupBrains(G,C),gangs=createGangs(G,C);
  C.projectiles=projectiles;C.pickups=pickups;C.gangs=gangs;C.brains=brains;C.fireArea=projectiles.fireArea;C.dropPickup=pickups.drop;C.gangWar=gangs.war;
  return C}
