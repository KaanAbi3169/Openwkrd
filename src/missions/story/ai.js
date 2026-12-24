// Mission AI: road driver, fighter/guard, follower and runner brains. Used only for mission-owned entities.
import * as THREE from 'three';
import {clamp,wrap} from '../../core/util.js';
const P=new THREE.Vector3(),A3=new THREE.Vector3();
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Lane-correct polyline along the road network from (x0,z0) to (x1,z1). */
export function roadRoute(G,x0,z0,x1,z1){
  const C=G.city,p=C.path(x0,z0,x1,z1),out=[];if(p.length<2)return[{x:x1,z:z1}];
  const pts=p.filter((q,i)=>!i||flat(q,p[i-1])>1);if(pts.length<2)return[{x:x1,z:z1}];
  const seg=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=flat(a,b);const e=C.nearestEdge((a.x+b.x)/2,(a.z+b.z)/2).edge;seg.push({dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,o:C.laneOffset(e,0),l})}
  for(let i=0;i<pts.length;i++){const q=pts[i],s=seg[Math.min(i,seg.length-1)],r=i?seg[i-1]:null;let ox=-s.dz*s.o,oz=s.dx*s.o;
    if(r&&i<seg.length&&Math.abs(r.dx*s.dx+r.dz*s.dz)<.5){ox+=-r.dz*r.o;oz+=r.dx*r.o}
    // intermediate points every 40 m keep the driver in its lane
    out.push({x:q.x+ox,z:q.z+oz,turn:!!(r&&i<seg.length&&Math.abs(r.dx*s.dx+r.dz*s.dz)<.5)});
    if(i<seg.length&&s.l>70){const n=Math.floor(s.l/45);for(let k=1;k<n;k++){const t=k/n*s.l;out.push({x:q.x+s.dx*t-s.dz*s.o,z:q.z+s.dz*t+s.dx*s.o})}}}
  return out}

/* ---------- indoor navigation: one flood fill from a target, shared by everybody walking towards it ---------- */
const STEP=.4,N8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],FP=new THREE.Vector3();
/** Every spot that can be walked to from `o` (stairs included). cells: key -> {x,z,y,next}; next leads back towards o. */
/** Doors open by themselves for anyone walking up: treat unlocked ones as passages. */
const unlocked=G=>(G.interiors?.current?.doors||[]).filter(d=>d.col&&!d.locked&&d.style!=='vault');
export function flood(G,o,max=7000){const D=unlocked(G);for(const d of D)d.solid(false);try{return fill(G,o,max)}finally{for(const d of D)d.solid(true)}}
function fill(G,o,max){const C=G.collision,key=(i,j,y)=>(i+500)*100003+(j+500)*61+Math.round(y/2.4),y0=C.floorAt(o.x,o.z,(o.y??0)+.6),a={i:0,j:0,x:o.x,z:o.z,y:y0,next:null},cells=new Map([[key(0,0,y0),a]]),q=[a];
  for(let h=0;h<q.length&&q.length<max;h++){const c=q[h];for(const [di,dj] of N8){const i=c.i+di,j=c.j+dj,x=o.x+i*STEP,z=o.z+j*STEP,y=C.floorAt(x,z,c.y+.5);if(y<c.y-.7)continue;const k=key(i,j,y);if(cells.has(k))continue;FP.set(x,y+.05,z);C.resolveCircle(FP,.27,1.6,.42);if(Math.hypot(FP.x-x,FP.z-z)>.08)continue;const n={i,j,x,z,y,next:c};cells.set(k,n);q.push(n)}}
  return{o:{x:o.x,z:o.z,y:y0},list:q,key,cells,
    /** closest reachable cell to p, or null when nothing is within r */
    near(p,r=1){let b=null,d=r;const i0=Math.round((p.x-o.x)/STEP),j0=Math.round((p.z-o.z)/STEP),m=Math.ceil(r/STEP);for(let i=-m;i<=m;i++)for(let j=-m;j<=m;j++){const c=cells.get(key(i0+i,j0+j,p.y??y0));if(!c||Math.abs(c.y-(p.y??y0))>1.3)continue;const e=Math.hypot(c.x-p.x,c.z-p.z);if(e<d){d=e;b=c}}return b}}}
let field=null,fieldT=-9;
/** Next point for someone indoors on the way to `to` (usually the player). */
function indoorStep(G,from,to){if(!field||G.time<fieldT||G.time-fieldT>.9&&Math.hypot(field.o.x-to.x,field.o.z-to.z)+Math.abs(field.o.y-(to.y??0))>.9){field=flood(G,to);fieldT=G.time}let c=field.near(from,1.1);if(!c)return null;for(let k=0;k<3&&c.next;k++)c=c.next;return c}

/** Speed each point of a route allows: tight bends (serpentine, ramps) are taken at 0.7 g at most. */
function bends(p){for(let i=0;i<p.length;i++){const b=p[i];b.v=60;let j=i-1,k=i+1;while(j>0&&flat(p[j],b)<6)j--;while(k<p.length-1&&flat(p[k],b)<6)k++;if(j<0||k>=p.length)continue;const a=p[j],c=p[k],l0=flat(a,b),l1=flat(b,c);if(l0<1||l1<1)continue;
    const w=Math.abs(wrap(Math.atan2(c.x-b.x,c.z-b.z)-Math.atan2(b.x-a.x,b.z-a.z)));if(w>.05)b.v=clamp(Math.sqrt(7*(l0+l1)/2/w),5.5,60)}}
/** Drives vehicle v. mode 'route' (list of points, finishes) or 'chase' (follows an actor/vehicle). Never gets stuck for good: reverses, then re-seats itself on the road. */
export class Driver{
  constructor(G,v,o={}){this.G=G;this.v=v;this.o=o;this.speed=o.speed||14;this.pts=o.pts||[];this.i=0;this.done=false;this.stuck=0;this.rev=0;this.side=1;this.repath=0;this.mult=1;this.stop=false;this.jumps=0;this.lx=v.pos.x;this.lz=v.pos.z;this.lt=0}
  to(x,z){this.pts=roadRoute(this.G,this.v.pos.x,this.v.pos.z,x,z);this.i=Math.min(1,this.pts.length-1);this.done=false}
  remaining(){let d=0,q=this.v.pos;for(let k=this.i;k<this.pts.length;k++){d+=flat(q,this.pts[k]);q=this.pts[k]}return d}
  update(dt){const v=this.v,G=this.G,c=v.controls;if(!c||v.wrecked)return;
    const drv=v.driver;if(drv&&drv.dead||this.stop||this.done&&!this.o.target){c.throttle=0;c.brake=1;c.steer=0;if(Math.abs(v.speed)<.6){c.brake=0;c.handbrake=1}return}
    c.handbrake=0;let T,close=false;const tg=this.o.target&&this.o.target();
    if(tg){const d=flat(v.pos,tg);this.repath-=dt;if(d<38){T=tg;close=true}else{if(this.repath<=0||this.i>=this.pts.length){this.repath=2.2;this.to(tg.x,tg.z)}}}
    if(!T){while(this.i<this.pts.length-1){const w=this.pts[this.i],n=this.pts[this.i+1];const d=flat(v.pos,w);if(d<(w.turn?7:9)||((v.pos.x-w.x)*(n.x-w.x)+(v.pos.z-w.z)*(n.z-w.z)>0&&d<22))this.i++;else break}
      T=this.pts[this.i];if(!T){this.done=true;return}
      if(this.i===this.pts.length-1&&flat(v.pos,T)<(this.o.endR||7)){if(this.o.loop){this.i=0}else if(!tg){this.done=true;this.o.onEnd&&this.o.onEnd(this);return}}}
    const want=Math.atan2(T.x-v.pos.x,T.z-v.pos.z),err=wrap(want-v.yaw),dist=flat(v.pos,T);
    let sp=this.speed*this.mult;if(!close){if(T.turn&&dist<34)sp=Math.min(sp,7+dist*.28);if(this.i===this.pts.length-1&&!tg)sp=Math.min(sp,4+dist*.5);if(this.bp!==this.pts){this.bp=this.pts;bends(this.pts)}for(let k=this.i,d=dist;k<this.pts.length&&d<60;k++){const q=this.pts[k];if(q.v<30)sp=Math.min(sp,Math.sqrt(q.v*q.v+9*Math.max(0,d-4)));const e=this.pts[k+1];if(!e)break;d+=flat(q,e)}}else if(this.o.keep)sp=dist<this.o.keep?Math.max(0,Math.abs(this.o.targetSpeed?this.o.targetSpeed():0)*.9):sp;
    if(Math.abs(err)>.5)sp=Math.min(sp,Math.max(5,sp*(1-Math.abs(err)*.45)));
    // something in the way?
    let dodge=0;const L=G.vehicles.list;if(!this.o.ram)for(let k=0;k<L.length;k++){const q=L[k];if(q===v)continue;const dx=q.pos.x-v.pos.x,dz=q.pos.z-v.pos.z;if(Math.abs(dx)>22||Math.abs(dz)>22)continue;const f=dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw),s=-dx*Math.cos(v.yaw)+dz*Math.sin(v.yaw);const look=5+Math.abs(v.speed)*.8;if(f>0&&f<look&&Math.abs(s)<2.3){if(this.o.dodge||Math.abs(q.speed||0)<2){dodge=(s>0?1:-1)*.35;sp=Math.min(sp,Math.max(5,(q.speed||0)+4))}else sp=Math.min(sp,Math.max(0,(q.speed||0)-1+(f-6)*.4))}}
    if(this.rev>0){this.rev-=dt;c.throttle=0;c.brake=0;c.throttle=-1;c.reverse=true;c.steer=this.side;return}c.reverse=false;
    c.steer=clamp(-err*1.9+dodge,-1,1);const de=sp-v.speed;c.throttle=clamp(de*.35,0,1);c.brake=de<-1.5?clamp(-de*.18,0,1):0;
    // stuck handling
    this.lt+=dt;if(this.lt>1.5){const m=Math.hypot(v.pos.x-this.lx,v.pos.z-this.lz);this.lx=v.pos.x;this.lz=v.pos.z;this.lt=0;if(m<1.2&&sp>3){this.stuck++;if(this.stuck%2===1){this.rev=1.3;this.side=err>0?1:-1}if(this.stuck>=(this.o.patience||4))this.reseat()}else if(m>4)this.stuck=0}}
  reseat(){const G=this.G,v=this.v;this.stuck=0;this.jumps++;const w=this.pts[Math.min(this.i,this.pts.length-1)]||v.pos,n=this.pts[this.i+1];const q=G.city.nearestEdge(w.x,w.z);if(!q.edge)return;let yaw=n?Math.atan2(n.x-w.x,n.z-w.z):Math.atan2(w.x-v.pos.x,w.z-v.pos.z);G.traffic?.clear?.(w.x,w.z,9);place(G,v,w.x,w.z,yaw)}
}
export function place(G,v,x,z,yaw){v.pos.x=x;v.pos.z=z;v.pos.y=Math.max(G.collision.groundAt(x,z),v.model==='boat'?G.city.SEA:-1e9)+.05;v.yaw=yaw;v.vel&&v.vel.set&&v.vel.set(0,0,0);v.speed=0;if('pitch'in v&&typeof v.pitch==='number')v.pitch=0;if('roll'in v&&typeof v.roll==='number')v.roll=0;v.object&&v.object.position.copy(v.pos)}

const brawl={by:null,t:0},guns=new Map();
/** At most two enemies shoot at the player at once, the others wait for a gap. Returns the number of active shooters, 0 = hold fire. */
function slot(G,a){let n=0;for(const [k,t] of guns)if(k.dead||k.removed||G.time-t>1.3||t>G.time)guns.delete(k);else if(k!==a)n++;if(n>=2&&!guns.has(a))return 0;guns.set(a,G.time);return n+1}
const RANGE={fists:1.5,knife:1.6,bat:1.9,shotgun:9,sawed:8,sniper:45,rifle:20,rifle2:20};
const CAD={pistol:.62,pistol2:.6,revolver:.95,smg:.16,smg2:.15,rifle:.2,rifle2:.2,shotgun:1.25,sawed:1.2,sniper:2.4};

/** Enemy or ally that fights. o: {targets:()=>actor[], hostile, patrol:[pts], see (stealth cone range), leash, acc 0..1, onSpot(actor)} */
export class Fighter{
  constructor(G,o={}){this.G=G;this.o=o;this.hot=!!o.hostile;this.t=Math.random()*.4;this.fireT=.6+Math.random();this.burst=0;this.los=false;this.tg=null;this.pi=0;this.pw=0;this.side=Math.random()<.5?-1:1;this.stuck=0;this.slide=0;this.notice=0;this.baseYaw=null;this.lx=0;this.lz=0;this.sc=0}
  alert(){this.hot=true}
  pick(a){const T=this.o.targets?this.o.targets():[this.G.player];let b=null,d=1e9;for(const t of T){if(!t||t.dead)continue;const q=flat(a.pos,t.pos);if(q<d){d=q;b=t}}return b}
  walk(a,x,z,sp,dt){let dx=x-a.pos.x,dz=z-a.pos.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    this.sc+=dt;if(this.sc>.7){const m=Math.hypot(a.pos.x-this.lx,a.pos.z-this.lz);if(m<sp*.2){this.slide=1.4;this.side=-this.side;this.stuck++}else if(m>sp*.5)this.stuck=0;this.lx=a.pos.x;this.lz=a.pos.z;this.sc=0}
    if(this.slide>0){this.slide-=dt;const s=this.side;const nx=dx*.25+dz*s,nz=dz*.25-dx*s;const k=Math.hypot(nx,nz)||1;dx=nx/k;dz=nz/k}
    a.move(dx*sp,dz*sp);a.face(Math.atan2(dx,dz));return l}
  update(a,dt){if(a.dead||a.downUntil>this.G.time)return;const G=this.G,o=this.o;if(a.vehicle){a.aiming=false;return}
    this.t-=dt;const scan=this.t<=0;if(scan){this.t=.3+Math.random()*.15;this.tg=this.pick(a);this.los=!!this.tg&&G.collision.clear(a.pos,this.tg.vehicle?this.tg.vehicle.pos:this.tg.pos)}
    const t=this.tg;if(!t){a.aiming=false;this.idle(a,dt);return}
    const tp=t.vehicle?t.vehicle.pos:t.pos,d=flat(a.pos,tp);
    if(!this.hot){ // stealth / waiting guard
      if(a.health<a.maxHealth*.98){this.hot=true;o.onSpot&&o.onSpot(a);return}
      if(o.see){const an=Math.abs(wrap(Math.atan2(tp.x-a.pos.x,tp.z-a.pos.z)-a.yaw));const vis=o.see*(t.crouch||t.crouching?.55:1)*(1-.3*(G.sky?.night||0));const seen=this.los&&(d<vis&&an<1||d<2.2)&&Math.abs(tp.y-a.pos.y)<4;this.notice=clamp(this.notice+(seen?dt*(1.9-d/vis)*.95:-dt*.35));if(this.notice>=1){this.hot=true;o.onSpot&&o.onSpot(a);return}if(this.notice>.25){a.move(0,0);a.face(Math.atan2(tp.x-a.pos.x,tp.z-a.pos.z));return}}
      this.idle(a,dt);return}
    const w=a.weapon||'fists',R=o.range||RANGE[w]||14,melee=R<3;const want=melee?R*.8:R*(.55+.35*((a.id*7919%100)/100||.4));
    const yaw=Math.atan2(tp.x-a.pos.x,tp.z-a.pos.z);
    if(o.leash&&this.home===undefined)this.home={x:a.pos.x,z:a.pos.z};
    if(this.stuck>7&&d>25){this.stuck=0;const s=G.city.sidewalkNear(tp.x,tp.z,16,30);if(s&&tp.x<2400&&!G.interiors?.current){a.pos.x=s.x;a.pos.z=s.z;a.pos.y=G.collision.floorAt(s.x,s.z,a.pos.y+3)}}
    if(d>want||!this.los){a.aiming=!melee&&this.los&&d<R*1.6;if(a.aiming)a.aimAt?.(tp);const nx=!this.los&&a.pos.x>2400&&indoorStep(G,a.pos,tp)||tp;this.walk(a,nx.x,nx.z,melee?5.2:d>R*1.4||!this.los?4.6:2.4,dt)}
    else if(melee){a.move(0,0);a.face(yaw)}
    else{a.aiming=true;const st=Math.sin(G.time*.7+(a.id*13%7||0))>.2?this.side*1.3:0;a.move(-Math.cos(yaw)*st,Math.sin(yaw)*st);a.face(yaw)}
    this.fireT-=dt;if(this.fireT>0)return;
    if(melee){const pl=t===G.player;
      // a brawl is a queue, not a pile-on: only one attacker swings at the player at a time
      if(pl&&d<R+.5&&brawl.by!==a&&G.time<brawl.t&&G.time>brawl.t-3){this.fireT=.12;return}if(pl&&d<R+.5){brawl.by=a;brawl.t=G.time+1.35}
      if(d<R+.5){G.combat.melee?G.combat.melee(a):G.combat.damage(t,6,{by:a,type:'melee'});this.fireT=.95+Math.random()*.7}else this.fireT=.1;return}
    if(!this.los||d>R*1.9){this.fireT=.2;return}
    const crowd=t===G.player?slot(G,a):1;a.aiming=true;a.face(yaw);if(!crowd){this.fireT=.25;return}const acc=o.acc??.5,mv=Math.hypot(t.vel?.x||0,t.vel?.z||0),err=(1.25-acc)*(d*.045+.12)*(1+mv*.08)*(1+.25*(crowd-1))*(a._foe?(t===G.player?1:1.7)*(1+.3*(G.missions?.ease||0)):1); // people you protect are not picked off in seconds
    P.set(tp.x+(Math.random()-.5)*2*err,(t.vehicle?tp.y+.9:tp.y+1.15)+(Math.random()-.5)*err,tp.z+(Math.random()-.5)*2*err);
    try{G.combat.fire(a,P)}catch(e){}const cad=CAD[w]||.5;if(cad<.3){if(++this.burst>=4+(a.id*31%3||0)){this.burst=0;this.fireT=1.1+Math.random()*.9}else this.fireT=cad}else this.fireT=cad*(1.25+Math.random()*.9)}
  idle(a,dt){const p=this.o.patrol;if(this.baseYaw===null)this.baseYaw=a.yaw;if(!p||!p.length){a.move(0,0);if(this.o.see)a.face(this.baseYaw+Math.sin(this.G.time*.45+(a.id*3.7%6||0))*.8);return}
    if(this.pw>0){this.pw-=dt;a.move(0,0);return}const q=p[this.pi%p.length];if(this.walk(a,q.x,q.z,1.35,dt)<.9||this.stuck>3){this.stuck=0;this.pi++;this.pw=1.4+Math.random()*2.2}}
}

/** Companion: follows the player, rides along, fights back. */
export class Follower{
  constructor(G,o={}){this.G=G;this.o=o;this.f=new Fighter(G,{hostile:true,targets:()=>this.foes(),acc:o.acc??.55,range:o.range});this.w=0}
  foes(){const p=this.a?.pos;const l=this.o.foes?this.o.foes():[];return p?l.filter(e=>e&&!e.dead&&flat(e.pos,p)<32):l}
  update(a,dt){this.a=a;const G=this.G,p=G.player;if(a.dead||a.downUntil>G.time||p.dead)return;const v=p.vehicle;
    if(v){if(a.vehicle!==v){if(a.vehicle)a.leaveVehicle?.();const d=flat(a.pos,v.pos);if(d<4.5||this.w>9){let s=-1;const n=v.seats||4,occ=v.occupants||[];for(let i=1;i<n;i++)if(!occ[i]){s=i;break}if(s>0){a.sitIn(v,s);this.w=0}}else{this.w+=dt;this.f.walk(a,v.pos.x,v.pos.z,6.4,dt)}}return}
    if(a.vehicle){a.leaveVehicle?.();return}this.w=0;const d=flat(a.pos,p.pos);
    if(d>45||Math.abs(a.pos.y-p.pos.y)>5&&d>1){const b=p.yaw+Math.PI;a.pos.x=p.pos.x+Math.sin(b)*2.5;a.pos.z=p.pos.z+Math.cos(b)*2.5;a.pos.y=p.pos.y;G.collision.resolveCircle(a.pos,.35);return}
    if(!this.o.passive&&this.foes().length&&d<22){this.f.update(a,dt);return}a.aiming=false;
    if(d>3.2)this.f.walk(a,p.pos.x,p.pos.z,d>8?6.6:Math.max(2,Math.min(5,d)),dt);else{a.move(0,0);a.face(Math.atan2(p.pos.x-a.pos.x,p.pos.z-a.pos.z))}}
}

/** Runs along the pavement away from the player. caught when the player gets close. */
export class Runner{
  constructor(G,pts,o={}){this.G=G;this.pts=pts;this.i=0;this.o=o;this.f=new Fighter(G);this.arrived=false;this.wind=1}
  update(a,dt){if(a.dead||a.downUntil>this.G.time)return;const q=this.pts[this.i];if(!q){this.arrived=true;a.move(0,0);return}
    const d=flat(a.pos,this.G.player.pos);this.wind=Math.max(.55,this.wind-dt*.013);const sp=(d>26?3.4:this.o.speed||5)*this.wind*(1-.09*(this.ease||0));if(this.f.walk(a,q.x,q.z,sp,dt)<1.6||this.f.stuck>6){this.f.stuck=0;this.i++}}
}
export {flat,A3};
/** takes mission cars out of the driving list and their crews out of the world */
export const dismiss=(m,units)=>{for(const u of units){u.d.stop=true;m.drivers.delete(u.d);for(const a of u.crew)if(!a.dead){m.G.actors.remove(a);m.ents.delete(a)}}};
