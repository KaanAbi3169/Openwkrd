// Reusable combat AI. const b=createCombatBrain({...}); actor.brain=b.  Works for gangs, guards, cops, bodyguards.
// opts: faction, accuracy 0..1 (.5), aggression 0..1 (.5), cover true, weapon (default actor.weapon), leash m (home radius, 0 = none), home {x,z},
//       hostile(actor,other)->bool, fov rad (2.2), sight m (42), grenades n, hunt (always finds the player), retreatAt health fraction, canSurrender, patrol [{x,z}], barks:{spot,…}, onLost(actor,lastPos), onSpot(actor,target), idle(actor,dt)
// state: idle | search | fight | retreat | flee | surrender.  Methods: alert(pos,by) attack(target) calm() onHurt(actor,e)
import {clamp,wrap} from '../core/util.js';
import {createField} from './field.js';
let field=null;const W1={x:0,z:0,u:0,v:0};
const BARK={
  spot:['Da ist er!','Schnappt ihn!','Der gehört uns!','Falsche Gegend, Freundchen!'],lost:['Wo ist er hin?','Verloren!','Sucht alles ab!'],reload:['Lade nach!','Magazin leer!','Gebt mir Deckung!'],
  flank:['Ich geh außen rum!','Von der Seite!','Beschäftigt ihn!'],grenade:['Granate!','Fang!','Achtung, Knallfrosch!'],hurt:['Mich hat’s erwischt!','Verdammt!','Ich blute!'],retreat:['Rückzug!','Zu heiß hier!','Weg hier!'],
  surrender:['Nicht schießen!','Ist ja gut, du hast gewonnen!','Ich hab Familie … glaub ich!'],hear:['Was war das?','Habt ihr das gehört?','Ich seh mal nach.'],kill:['Einer weniger.','Sauber.','Das war’s für dich.'],cover:['In Deckung!','Kopf runter!']};
const P={},Q={},A={x:0,y:0,z:0},B={x:0,y:0,z:0};
let G=null,C=null;
const S={barkAt:0,shooters:[],coverBudget:0,grenadeAt:0,claims:new Map(),list:new Set()};
/** wired once by combat.js */
export function setupBrains(g,c){G=g;C=c;field=createField(g);
  g.bus.on('noise',e=>{for(const b of S.list){const a=b.actor;if(!a||a.dead||a.removed||a===e.by||b.state==='surrender')continue;const d=Math.hypot(a.pos.x-e.pos.x,a.pos.z-e.pos.z);if(d<e.r*(b.o.hearing||.75))b.hear(e.pos,e.by,d)}});
  g.bus.on('actorDied',e=>{const by=e.by;for(const b of S.list){const a=b.actor;if(!a||a.dead||a===e.actor)continue;if(b.target===e.actor){b.target=null;b.pickT=0;if(by===a)b.bark('kill',.6)}else if(e.actor.faction===a.faction&&by&&Math.hypot(a.pos.x-e.actor.pos.x,a.pos.z-e.actor.pos.z)<30&&!e.actor.silentKill)b.provoke(by)}});
  return{state:S,update(dt){field.update();S.coverBudget=2;for(const b of S.list)if(!b.actor||b.actor.dead||b.actor.removed||b.actor.brain!==b){S.claims.delete(b);S.list.delete(b)}for(let i=S.shooters.length-1;i>=0;i--){const s=S.shooters[i];if(G.time>s.until||s.b.actor.dead)S.shooters.splice(i,1)}}}}
const maxShooters=()=>2+Math.min(2,Math.floor((G.state.d.earned||0)/60000));  // attack tokens against the player: 2 early, 4 for a kingpin

export function createCombatBrain(opts={}){return new Brain(opts)}
class Brain{
  constructor(o){this.o={accuracy:.5,aggression:.5,cover:true,fov:2.2,sight:42,grenades:0,retreatAt:.28,canSurrender:true,leash:0,...o};this.state='idle';this.target=null;this.aware=0;this.actor=null;this.last={x:0,y:0,z:0,t:-99};this.see=false;this.seeT=0;this.thinkT=Math.random()*.25;this.pickT=0;
    this.mode='move';this.modeT=0;this.cov=null;this.covT=0;this.shots=0;this.burst=0;this.fireT=.5;this.goal={x:0,z:0,on:false,run:false};this.navT=0;this.hdg=0;this.side=Math.random()<.5?1:-1;this.stuck=0;this.grudge=new Set();this.pat=0;this.patT=1+Math.random()*3;this.look0=null;this.searchT=0;this.supp=0;this.stillT=0;this.tpx=0;this.tpz=0;this.meleeT=0;this.lookT=0;this.grenades=this.o.grenades}
  /* ---- helpers ---- */
  bark(k,p=1){const a=this.actor;if(!a||G.time<S.barkAt||Math.random()>p||a.dist>45)return;S.barkAt=G.time+1.5;const l=this.o.barks?.[k]||BARK[k];if(l)a.say?.(l[Math.random()*l.length|0],1.7)}
  hostileTo(b){const a=this.actor;if(!b||b===a||b.dead||b.removed||b.surrendered)return false;if(b.dying)return false;if(b.faction===a.faction)return false;if(this.grudge.has(b.id))return true;if(this.o.hostile)return!!this.o.hostile(a,b);if(a.ally)return b.hostile===true;return false}
  provoke(by){if(!by||by===this.actor||by.faction===this.actor?.faction)return;if(this.actor?.ally&&by===G.player)return;this.grudge.add(by.id);if(!this.target||this.target.dead)this.attack(by)}
  attack(t){if(!t||t.dead)return;const a=this.actor;this.grudge.add(t.id);const fresh=this.target!==t;this.target=t;this.last.x=t.pos.x;this.last.y=t.pos.y;this.last.z=t.pos.z;this.last.t=G.time;this.aware=1;if(this.state!=='retreat'&&this.state!=='surrender'&&this.state!=='flee')this.state='fight';
    if(fresh&&a){this.shots=0;this.fireT=.55+Math.random()*.7;this.mode='move';this.modeT=0;this.cov=null;a.hostile=t===G.player||a.hostile;a.target=t;this.bark('spot',.8);this.o.onSpot?.(a,t);
      for(const b of S.list){const o=b.actor;if(b!==this&&o&&o.faction===a.faction&&!b.target&&Math.hypot(o.pos.x-a.pos.x,o.pos.z-a.pos.z)<28){b.grudge.add(t.id);b.last={x:t.pos.x,y:t.pos.y,z:t.pos.z,t:G.time};b.target=t;b.state='fight';b.aware=1;b.shots=0;b.fireT=.9+Math.random();o.hostile=t===G.player||o.hostile;o.target=t}}}}
  alert(pos,by){if(by)this.provoke(by);else this.hear(pos,null,0)}
  hear(pos,by){const a=this.actor;if(!a||this.state==='fight'||this.state==='retreat'||this.state==='flee')return;if(by&&by.faction===a.faction)return;if(by&&this.hostileTo(by)){this.last.x=pos.x;this.last.y=pos.y;this.last.z=pos.z;this.last.t=G.time}
    else{this.last.x=pos.x+(Math.random()-.5)*5;this.last.y=pos.y;this.last.z=pos.z+(Math.random()-.5)*5;this.last.t=G.time}
    if(this.state==='idle'){this.state='search';this.searchT=9+Math.random()*4;this.bark('hear',.7)}this.aware=Math.max(this.aware,.45)}
  calm(){this.target=null;this.grudge.clear();this.aware=0;this.state='idle';this.see=false;S.claims.delete(this);if(this.actor){this.actor.hostile=false;this.actor.target=null;this.actor.aiming=false;this.actor.crouch=false}}
  onHurt(a,e){this.actor=a;if(e.by){this.supp=Math.min(1,this.supp+.5);this.provoke(e.by);if(this.state==='fight'&&this.mode==='peek'&&Math.random()<.5){this.modeT=0}}this.bark('hurt',.3);
    const f=a.health/a.maxHealth;if(f<this.o.retreatAt&&this.state==='fight'&&!this._decided){this._decided=true;const mates=this.mates(25);if(this.o.canSurrender&&!mates&&e.by===G.player&&G.player.weapon!=='fists'&&Math.random()<.45)this.surrender();else if(Math.random()>this.o.aggression*.8){this.state='retreat';this.modeT=9;this.cov=null;this.goal.on=false;this.bark('retreat')}}}
  surrender(){const a=this.actor;this.state='surrender';a.surrendered=true;a.hostile=false;a.target=null;a.aiming=false;a.stop?.();a.crouch=false;const w=a.weapon;if(C.weapons[w]?.geo){Q.x=a.pos.x+Math.sin(a.yaw)*.8;Q.y=a.pos.y;Q.z=a.pos.z+Math.cos(a.yaw)*.8;C.dropPickup('weapon',Q,{id:w,ammo:C.weapons[w].mag,life:60})}C.equip(a,'fists');a.play?.('handsup',{loop:true,fade:.2,upper:false});S.barkAt=0;this.bark('surrender');G.bus.emit('surrender',{actor:a})}
  mates(r){const a=this.actor;let n=0;for(const b of S.list){const o=b.actor;if(o&&o!==a&&!o.dead&&o.faction===a.faction&&!o.surrendered&&(o.pos.x-a.pos.x)**2+(o.pos.z-a.pos.z)**2<r*r)n++}return n}
  los(t,h0=1.45){const a=this.actor;A.x=a.pos.x;A.y=a.pos.y+h0;A.z=a.pos.z;B.x=t.pos.x;B.y=t.pos.y+(t.vehicle?1:t.crouch?.95:1.4);B.z=t.pos.z;return this.free(A,B)}
  free(p,q){const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,l=Math.hypot(dx,dy,dz)||1;const r=G.collision.raycast(p.x,p.y,p.z,dx/l,dy/l,dz/l,l,NG);if(r&&r.t<l-.35)return false;
    const VL=G.vehicles?.list;if(VL)for(const v of VL){if(!v?.pos||v===this.target?.vehicle||v===this.actor.vehicle)continue;const x=v.pos.x-p.x,z=v.pos.z-p.z,al=(x*dx+z*dz)/(l*l);if(al<0||al>1)continue;const cx=x-dx*al,cz=z-dz*al;if(cx*cx+cz*cz<v.hx*v.hx*1.1&&p.y+dy*al<v.pos.y+(v.height||1.4)-.12&&l*al>1.5&&l*(1-al)>1.2)return false}
    return true}
  /* ---- perception ---- */
  sense(){const a=this.actor,o=this.o,t=this.target,night=G.sky?.night||0,rng=o.sight*(1-.3*night)*(this.state==='idle'?1:1.5);
    if(t&&(t.dead||t.removed||t.surrendered||t.dying)){this.target=null;a.target=null;this.grudge.delete(t.id)}
    if(this.target){const T=this.target,d=Math.hypot(T.pos.x-a.pos.x,T.pos.z-a.pos.z);const v=d<rng*1.3&&(this.state==='fight'||this.inFov(T))&&this.los(T);if(v){this.last.x=T.pos.x;this.last.y=T.pos.y;this.last.z=T.pos.z;this.last.t=G.time}this.see=v;
      const mv=Math.hypot(T.pos.x-this.tpx,T.pos.z-this.tpz);if(mv>3){this.tpx=T.pos.x;this.tpz=T.pos.z;this.stillT=G.time}return}
    this.see=false;let best=null,bs=1e9;for(const b of G.actors.list){if(b===a||b.dead||Math.abs(b.pos.x-a.pos.x)>rng||Math.abs(b.pos.z-a.pos.z)>rng||!this.hostileTo(b))continue;const d=Math.hypot(b.pos.x-a.pos.x,b.pos.z-a.pos.z);if(d>rng*(b.crouch?.6:1)||d>3&&!this.inFov(b)||!this.los(b))continue;const s=d+(b===G.player?0:4);if(s<bs){bs=s;best=b}}
    if(best){const d=bs;this.aware+=clamp(1.5-d/rng,.25,1.3)*(this.state==='search'?.75:.45)*(best.crouch?.5:1);if(this.aware>=1)this.attack(best);else if(this.state==='idle'&&this.aware>.4)a.face?.(Math.atan2(best.pos.x-a.pos.x,best.pos.z-a.pos.z))}else this.aware=Math.max(0,this.aware-.04)}
  inFov(b){const a=this.actor;return Math.abs(wrap(Math.atan2(b.pos.x-a.pos.x,b.pos.z-a.pos.z)-a.yaw))<this.o.fov/2+.15}
  /* ---- movement ---- */
  go(x,z,sp,dt,face=true){const a=this.actor,dx=x-a.pos.x,dz=z-a.pos.z,d=Math.hypot(dx,dz);if(d<.4){a.move(0,0);return true}
    if((this.navT-=dt)<=0){this.navT=.2;const h=Math.atan2(dx,dz);this.hdg=h;const l=Math.min(d,2.8);if(!this.open(h,l)){for(let i=1;i<6;i++){const u=i*.5*this.side;if(this.open(h+u,2.4)){this.hdg=h+u;this.navT=.4;break}if(this.open(h-u,2.4)){this.hdg=h-u;this.navT=.4;if(i>2)this.side*=-1;break}}}
      if(a.speed<sp*.25)this.stuck+=.2;else this.stuck=0;if(this.stuck>1.2){this.stuck=0;this.side*=-1;this.hdg=Math.random()*6.28;this.navT=.6;this.cov=null}}
    const s=Math.min(sp,d*4+.5);a.move(Math.sin(this.hdg)*s,Math.cos(this.hdg)*s);if(face)a.face?.(this.hdg);return false}
  open(h,l){const a=this.actor;const r=G.collision.raycast(a.pos.x,a.pos.y+.7,a.pos.z,Math.sin(h),0,Math.cos(h),l);if(r&&r.t<l-.05)return false;const VL=G.vehicles?.list;if(VL){const x=a.pos.x+Math.sin(h)*Math.min(l,1.6),z=a.pos.z+Math.cos(h)*Math.min(l,1.6);for(const v of VL){if(!v?.pos||Math.abs(v.pos.x-x)>5||Math.abs(v.pos.z-z)>5)continue;const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=x-v.pos.x,dz=z-v.pos.z;if(Math.abs(dx*c-dz*s)<v.hx+.3&&Math.abs(dx*s+dz*c)<v.hz+.3)return false}}return true}
  findCover(t){if(S.coverBudget<=0)return null;S.coverBudget--;const a=this.actor,o=this.o,W=C.weapons[a.weapon],ideal=clamp((W?.range||30)*.38,6,22);let best=null,bs=1e9,n=0;const tx=this.last.x,tz=this.last.z,ty=this.last.y,self=this;
    const test=(x,z,low)=>{if(n>26)return;const d=Math.hypot(x-tx,z-tz),da=Math.hypot(x-a.pos.x,z-a.pos.z);if(d<4.5||da>16)return;if(o.leash&&o.home&&Math.hypot(x-o.home.x,z-o.home.z)>o.leash)return;let s=da*1.1+Math.abs(d-ideal)*.55+(low?0:2.5);if(s>=bs)return;for(const [b,q] of S.claims)if(b!==self&&(q.x-x)**2+(q.z-z)**2<1.7)return;n++;
      const y=G.collision.floorAt(x,z,a.pos.y+1);if(Math.abs(y-a.pos.y)>1.2)return;P.x=x;P.y=y;P.z=z;if(G.collision.resolveCircle(P,.3,1)&&Math.hypot(P.x-x,P.z-z)>.3)return;
      A.x=tx;A.y=ty+1.4;A.z=tz;B.x=x;B.y=y+.7;B.z=z;if(self.free(A,B))return;           // not protected
      bs=s;best={x,z,y,low,px:0,pz:0}};
    G.collision.query(a.pos.x,a.pos.z,13,b=>{const h=b.y1-a.pos.y;if(h<.75||b.y0>a.pos.y+.6||b.tag==='glass')return;const low=h<1.35,dx=b.x-tx,dz=b.z-tz;
      if(b.hx<3&&b.hz<3){const l=Math.hypot(dx,dz)||1,r=Math.max(b.hx*Math.abs(dx/l)+b.hz*Math.abs(dz/l),Math.min(b.hx,b.hz))+.5;test(b.x+dx/l*r,b.z+dz/l*r,low)}
      else for(const sx of [-1,1])for(const sz of [-1,1]){for(const k of [0,1]){const lx=sx*(b.hx+(k?.45:-.5)),lz=sz*(b.hz+(k?-.5:.45));test(b.x+lx*b.c+lz*b.s,b.z-lx*b.s+lz*b.c,low)}}});
    for(const v of G.vehicles?.list||[]){if(!v?.pos||Math.abs(v.speed||0)>1.5||v===t?.vehicle||Math.abs(v.pos.x-a.pos.x)>15||Math.abs(v.pos.z-a.pos.z)>15)continue;const dx=v.pos.x-tx,dz=v.pos.z-tz,l=Math.hypot(dx,dz)||1,s=Math.sin(v.yaw),k=Math.cos(v.yaw),al=Math.abs((dx*s+dz*k)/l),r=v.hx+.7+(v.hz-v.hx)*al*al;for(const u of [-.8,.8])test(v.pos.x+dx/l*r-dz/l*u,v.pos.z+dz/l*r+dx/l*u,(v.height||1.45)<1.75)}
    if(best){S.claims.set(this,best);if(Math.random()<.25)this.bark('cover',.5)}return best}
  /* ---- shooting: hit chance instead of random cones, so the player always sees near misses first ---- */
  chance(t,d){const o=this.o,W=C.weapons[this.actor.weapon],pl=t===G.player;let p=o.accuracy*clamp(1.15-d/(W.range*1.05),.12,1);p*=clamp((this.shots-(pl?1.2:0))/ (pl?6:3),0,1);           // ramp-up: first shots miss
    const sp=t.vehicle?Math.abs(t.vehicle.speed||0)*.6:Math.hypot(t.vel.x,t.vel.z);p*=1/(1+sp*.13);if(t.crouch)p*=.75;if(t.rollUntil>G.time)p=0;p*=1-.45*this.supp;if(pl&&t.health<30)p*=.7;return clamp(p,0,.85)}
  shoot(t,dt,sup){const a=this.actor,W=C.weapons[a.weapon];if((this.fireT-=dt)>0)return;const pl=t===G.player;if(C.clipOf(a,a.weapon)<=0){if(C.reload(a))this.bark('reload',.4);this.fireT=.3;this.mode='cover';this.modeT=W.reload+.2;return}
    if(this.burst<=0){if(pl&&!S.shooters.some(s=>s.b===this)){if(S.shooters.length>=maxShooters()){this.fireT=.25;return}}this.burst=W.auto?3+(Math.random()*4|0):W.pellets>1?1:1+(Math.random()*3|0);if(pl){const s=S.shooters.find(s=>s.b===this);if(s)s.until=G.time+1.6;else S.shooters.push({b:this,until:G.time+1.6})}}
    const y=Math.atan2(t.pos.x-a.pos.x,t.pos.z-a.pos.z);if(Math.abs(wrap(y-a.yaw))>.5){a.face?.(y);this.fireT=.06;return}
    const src=sup?this.last:t.pos,d=Math.hypot(src.x-a.pos.x,src.z-a.pos.z),hit=!sup&&Math.random()<this.chance(t,d);P.x=src.x;P.z=src.z;P.y=src.y+(t.vehicle?1:t.isDown?.3:t.crouch?.75:1.15);if(!hit){const l=d||1,m=(.55+Math.random()*.9)*(Math.random()<.5?-1:1),nx=(P.z-a.pos.z)/l,nz=-(P.x-a.pos.x)/l;P.x+=nx*m;P.z+=nz*m;P.y+=(Math.random()-.25)*.7}else if(!t.vehicle){P.x+=t.vel.x*.03;P.z+=t.vel.z*.03}
    if(C.fire(a,P)){this.shots++;this.burst--}this.fireT=this.burst>0?(W.auto?1/W.rate:Math.max(.28,1/W.rate)*(1+Math.random()*.3)):(.55+Math.random()*.9)*(1.35-this.o.aggression*.6)*(W.pellets>1||W.mag<6?1.3:1)}
  /* ---- main ---- */
  /** attach to an actor (automatic on first update; call it yourself if you use attack() right after spawning) */
  bind(a){a.brain=this;this.actor=a;S.list.add(this);if(this.o.leash&&!this.o.home)this.o.home={x:a.pos.x,z:a.pos.z};if(this.o.weapon)C.equip(a,this.o.weapon);this.look0=a.yaw;return this}
  update(a,dt){if(!this.actor)this.bind(a);else if(!S.list.has(this))S.list.add(this);
    if(a.vehicle){this.inCar(a,dt);return}if(a.isDown||this.state==='surrender'){if(this.state==='surrender')a.move(0,0);return}
    this.supp=Math.max(0,this.supp-dt*.5);if((this.thinkT-=dt)<=0){this.thinkT=a.dist<70?.22:.6;this.sense()}
    const th=C.projectiles.threat(a.pos.x,a.pos.z,6);if(th&&th.by!==a&&th.t>.3){const h=Math.atan2(a.pos.x-th.pos.x,a.pos.z-th.pos.z);a.crouch=false;a.aiming=false;this.navT=0;a.move(Math.sin(h)*5.6,Math.cos(h)*5.6);a.face?.(h);return}
    const f=this[this.state==='fight'?'fight':this.state==='search'?'search':this.state==='retreat'||this.state==='flee'?'retreat':'idle'];f.call(this,a,dt)}
  idle(a,dt){a.aiming=false;a.crouch=false;const o=this.o;if(o.idle){o.idle(a,dt);return}if(o.patrol?.length){const q=o.patrol[this.pat%o.patrol.length];if(this.patT>0){this.patT-=dt;a.move(0,0);return}if(this.go(q.x,q.z,1.4,dt)){this.pat++;this.patT=1.5+Math.random()*3}return}
    if(o.home&&Math.hypot(a.pos.x-o.home.x,a.pos.z-o.home.z)>3.5){this.go(o.home.x,o.home.z,1.6,dt);return}a.move(0,0);if((this.lookT-=dt)<=0&&this.aware<.3){this.lookT=2.5+Math.random()*4;a.face?.((this.look0??a.yaw)+(Math.random()-.5)*1.6)}}
  search(a,dt){a.crouch=false;a.aiming=false;this.searchT-=dt;if(this.searchT<=0||this.o.leash&&this.o.home&&Math.hypot(a.pos.x-this.o.home.x,a.pos.z-this.o.home.z)>this.o.leash){this.state='idle';this.aware=.2;a.hostile=false;return}
    if(Math.hypot(this.last.x-a.pos.x,this.last.z-a.pos.z)<2.2||this.stuck>.9){a.move(0,0);if((this.lookT-=dt)<=0){this.lookT=.9;a.face?.(a.yaw+(Math.random()-.5)*3)}}else this.go(this.last.x,this.last.z,2.6,dt)}
  retreat(a,dt){a.aiming=false;a.crouch=false;this.modeT-=dt;const lx=this.last.x,lz=this.last.z;if(this.modeT<=0){if(this.state==='flee'){this.calm();return}this.state='fight';this.mode='move';this.cov=null;a.health=Math.min(a.maxHealth*.5,a.health+15);return}
    const d=Math.hypot(a.pos.x-lx,a.pos.z-lz)||1;if(d>38&&this.state==='flee'){a.move(0,0);return}if(!this.goal.on||(this.goal.x-a.pos.x)**2+(this.goal.z-a.pos.z)**2<4){this.goal.on=true;this.goal.x=a.pos.x+(a.pos.x-lx)/d*12+(Math.random()-.5)*8;this.goal.z=a.pos.z+(a.pos.z-lz)/d*12+(Math.random()-.5)*8}this.go(this.goal.x,this.goal.z,5.2,dt)}
  inCar(a,dt){const t=this.target;if(!t||!this.see)return;const W=C.weapons[a.weapon];if(!W||!W.one)return;const d=Math.hypot(t.pos.x-a.pos.x,t.pos.z-a.pos.z);if(d>W.range)return;if((this.fireT-=dt)>0)return;const hit=Math.random()<this.chance(t,d)*.6;P.x=t.pos.x+(hit?0:(Math.random()-.5)*3);P.y=t.pos.y+1.1;P.z=t.pos.z+(hit?0:(Math.random()-.5)*3);if(C.fire(a,P))this.shots++;this.fireT=Math.max(.22,1/W.rate)+(Math.random()<.2?.8:0)}
  lose(a){const l={x:this.last.x,y:this.last.y,z:this.last.z};this.bark('lost');this.state='search';this.searchT=12;this.target=null;a.target=null;a.aiming=false;this.aware=.6;this.shots=0;S.claims.delete(this);this.cov=null;this.o.onLost?.(a,l)}
  fight(a,dt){const t=this.target,o=this.o;if(!t){this.state='search';this.searchT=6;a.aiming=false;a.crouch=false;return}
    const W=C.weapons[a.weapon]||C.weapons.fists,d=Math.hypot(t.pos.x-a.pos.x,t.pos.z-a.pos.z),ago=G.time-this.last.t,yaw=Math.atan2(t.pos.x-a.pos.x,t.pos.z-a.pos.z);
    if(this.see)this.seeT+=dt;else{this.seeT=0;this.shots=Math.max(0,this.shots-dt*1.5)}
    // hunters (raiders, war units, opts.hunt) know where the player is and walk the flow field when there is no line of sight
    if(t===G.player&&(a.raider||a.warUnit||o.hunt)){if(!this.see){field.want();if(ago>1.6&&d<75&&this.mode!=='peek'&&field.dir(a.pos.x,a.pos.z,W1)){this.cov=null;S.claims.delete(this);this.mode='move';a.crouch=a.aiming=a.blocking=false;const h=Math.atan2(W1.x-a.pos.x,W1.z-a.pos.z);a.move(Math.sin(h)*4.8,Math.cos(h)*4.8);a.face?.(h);if(ago>8){this.last.x=t.pos.x;this.last.y=t.pos.y;this.last.z=t.pos.z;this.last.t=G.time-2}return}}}
    if(ago>11){this.lose(a);return}
    if(o.leash&&o.home&&Math.hypot(a.pos.x-o.home.x,a.pos.z-o.home.z)>o.leash+6&&!this.see){this.state='idle';this.target=null;a.target=null;a.aiming=false;return}
    if(W.type==='melee'){this.brawl(a,t,d,yaw,dt);return}
    if(d<1.9&&!t.vehicle&&this.see){a.aiming=false;a.face?.(yaw);if((this.meleeT-=dt)<=0){this.meleeT=.9+Math.random()*.5;C.melee(a,t)}const h=yaw+Math.PI;a.move(Math.sin(h)*2,Math.cos(h)*2);return}else this.meleeT=.3;
    // grenade to flush a camper
    if(this.grenades>0&&t===G.player&&!t.vehicle&&G.time-this.stillT>5&&d>10&&d<28&&G.time>S.grenadeAt&&ago<6){S.grenadeAt=G.time+14;this.grenades--;S.barkAt=0;this.bark('grenade');Q.x=this.last.x+(Math.random()-.5)*2.5;Q.y=this.last.y;Q.z=this.last.z+(Math.random()-.5)*2.5;a.face?.(yaw);C.throwAt(a,Q);this.fireT=1.2;return}
    this.modeT-=dt;const range=W.range*.72;
    if(this.mode==='move'){a.crouch=false;
      if(!this.cov&&o.cover&&this.covT<G.time){this.cov=this.findCover(t);this.covT=G.time+(this.cov?0:2.4+Math.random()*1.5)}
      if(this.cov){const far=Math.hypot(this.cov.x-a.pos.x,this.cov.z-a.pos.z);const strafe=this.see&&far>2&&d<range&&this.o.aggression>.35;a.aiming=strafe&&far<9;const ok=this.go(this.cov.x,this.cov.z,strafe&&far<9?3:5,dt,!a.aiming);if(a.aiming){a.face?.(yaw);if(d<range)this.shoot(t,dt)}if(ok||far<.55){this.mode='cover';this.modeT=.5+Math.random()*.9}else if(this.modeT<-7){this.cov=null;S.claims.delete(this);this.modeT=0}return}
      // open ground: keep the preferred distance, strafe, fire
      const want=clamp(W.range*.36,5,20)*(1.25-o.aggression*.5);if(!this.see||d>range){a.aiming=false;this.go(this.last.x,this.last.z,ago>.5?3.6:5,dt)}
      else{a.aiming=true;a.face?.(yaw);const s=Math.sin(G.time*.8+a.id*1.7)>.1?this.side:-this.side*.4,k=d>want*1.25?1:d<want*.7?-1:0;const sp=2.2;let vx=(Math.sin(yaw)*k-Math.cos(yaw)*s)*sp,vz=(Math.cos(yaw)*k+Math.sin(yaw)*s)*sp;if(a.blocked)this.side*=-1;a.move(vx,vz);this.shoot(t,dt)}
      return}
    const c=this.cov;if(!c){this.mode='move';return}
    // flanked: the cover no longer protects
    if(this.see&&this.mode==='cover'&&c.low&&this.los(t,.7)){this.dropCover(.3);return}
    if(this.mode==='cover'){a.aiming=false;if(Math.hypot(c.x-a.pos.x,c.z-a.pos.z)>.6)this.go(c.x,c.z,4,dt);else{a.move(0,0);a.crouch=true;a.face?.(yaw)}
      const W2=C.clipOf(a,a.weapon);if(W2<W.mag*.35&&this.modeT<1&&!(a._cw?.reload>0)){C.reload(a);this.bark('reload',.35);this.modeT=Math.max(this.modeT,W.reload)}
      if(this.modeT<=0&&!(a._cw?.reload>0)){const r=Math.random();if(ago>4.5||r<.1+o.aggression*.22){this.dropCover(2);this.flank(a,t);return}this.mode='peek';this.modeT=1.4+Math.random()*1.6;this.pickSide(a,t,c);this.fireT=Math.max(this.fireT,.35)}return}
    if(this.mode==='peek'){a.crouch=false;const tx=c.low?c.x:c.px,tz=c.low?c.z:c.pz;const dd=Math.hypot(tx-a.pos.x,tz-a.pos.z);a.aiming=true;if(dd>.35){const h=Math.atan2(tx-a.pos.x,tz-a.pos.z);a.move(Math.sin(h)*2.6,Math.cos(h)*2.6)}else a.move(0,0);a.face?.(yaw);
      if(this.see)this.shoot(t,dt);else if(ago<4&&dd<.6)this.shoot(t,dt,true);      // suppressing fire on the last known spot
      if(this.modeT<=0||this.supp>.9){this.mode='cover';this.modeT=(.7+Math.random()*1.3)*(1.3-o.aggression*.5)+this.supp;if(Math.random()<.12){this.dropCover(0)}}return}
    if(this.mode==='flank'){a.crouch=false;a.aiming=false;if(this.go(this.goal.x,this.goal.z,5.2,dt)||this.modeT<=0||this.see&&d<8){this.mode='move';this.covT=0}else if(this.see&&this.modeT<3.5){a.aiming=true;a.face?.(yaw);this.shoot(t,dt)}}}
  dropCover(wait){this.cov=null;S.claims.delete(this);this.mode='move';this.modeT=0;this.covT=G.time+wait}
  flank(a,t){const y=Math.atan2(a.pos.x-this.last.x,a.pos.z-this.last.z)+this.side*(.9+Math.random()*.6),r=8+Math.random()*5;this.goal.x=this.last.x+Math.sin(y)*r;this.goal.z=this.last.z+Math.cos(y)*r;if(this.o.leash&&this.o.home&&Math.hypot(this.goal.x-this.o.home.x,this.goal.z-this.o.home.z)>this.o.leash)return;this.mode='flank';this.modeT=5.5;this.bark('flank',.5)}
  pickSide(a,t,c){if(c.low)return;const dx=this.last.x-c.x,dz=this.last.z-c.z,l=Math.hypot(dx,dz)||1;B.x=this.last.x;B.y=this.last.y+1.3;B.z=this.last.z;for(const k of [this.side,-this.side])for(const m of [.9,1.5,2.1]){const x=c.x-dz/l*m*k,z=c.z+dx/l*m*k;A.x=x;A.y=a.pos.y+1.4;A.z=z;if(this.free(A,B)){c.px=x;c.pz=z;this.side=k;return}}c.px=c.x+dx/l*1.5;c.pz=c.z+dz/l*1.5}
  brawl(a,t,d,yaw,dt){a.aiming=false;a.crouch=false;const W=C.weapons[a.weapon]||C.weapons.fists;if(t.vehicle){this.go(t.pos.x,t.pos.z,4.5,dt);if(d<3&&(this.meleeT-=dt)<=0){this.meleeT=1;C.melee(a,t)}return}
    const crowd=t===G.player&&S.shooters.length>=2&&!S.shooters.some(s=>s.b===this);if(d>W.range*(crowd?2.6:.95)){this.go(t.pos.x,t.pos.z,d>6?5.6:3.6,dt);a.blocking=false;return}
    a.face?.(yaw);const s=Math.sin(G.time*1.3+a.id)*.9;a.move(-Math.cos(yaw)*s,Math.sin(yaw)*s);if((this.meleeT-=dt)<=0&&!crowd){if(t===G.player){const q=S.shooters.find(s=>s.b===this);if(q)q.until=G.time+1.4;else S.shooters.push({b:this,until:G.time+1.4})}a.blocking=false;C.melee(a,t);this.combo=(this.combo||0)+1;this.meleeT=this.combo%3?.42+Math.random()*.15:1+Math.random()*.9*(1.4-this.o.aggression)}else a.blocking=this.meleeT>.5&&(a.id+(G.time*.7|0))%3===0}
}
const NG=b=>b.tag!=='glass';
