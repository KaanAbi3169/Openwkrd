// Mission AI: road driver, fighter/guard, follower and runner brains. Used only for mission-owned entities.
import * as THREE from 'three';
import {clamp,wrap,TAU} from '../../core/util.js';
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
    let sp=this.speed*this.mult;if(!close){const n=this.pts[this.i+1];if(T.turn&&dist<34)sp=Math.min(sp,7+dist*.28);if(this.i===this.pts.length-1&&!tg)sp=Math.min(sp,4+dist*.5)}else if(this.o.keep)sp=dist<this.o.keep?Math.max(0,Math.abs(this.o.targetSpeed?this.o.targetSpeed():0)*.9):sp;
    if(Math.abs(err)>.5)sp=Math.min(sp,Math.max(5,sp*(1-Math.abs(err)*.45)));
    // something in the way?
    let dodge=0;const L=G.vehicles.list;if(!this.o.ram)for(let k=0;k<L.length;k++){const q=L[k];if(q===v)continue;const dx=q.pos.x-v.pos.x,dz=q.pos.z-v.pos.z;if(Math.abs(dx)>22||Math.abs(dz)>22)continue;const f=dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw),s=-dx*Math.cos(v.yaw)+dz*Math.sin(v.yaw);const look=5+Math.abs(v.speed)*.8;if(f>0&&f<look&&Math.abs(s)<2.3){if(this.o.dodge||Math.abs(q.speed||0)<2){dodge=(s>0?1:-1)*.35;sp=Math.min(sp,Math.max(5,(q.speed||0)+4))}else sp=Math.min(sp,Math.max(0,(q.speed||0)-1+(f-6)*.4))}}
    if(this.rev>0){this.rev-=dt;c.throttle=0;c.brake=0;c.throttle=-1;c.reverse=true;c.steer=this.side;return}c.reverse=false;
    c.steer=clamp(-err*1.9+dodge,-1,1);const de=sp-v.speed;c.throttle=clamp(de*.35,0,1);c.brake=de<-1.5?clamp(-de*.18,0,1):0;
    // stuck handling
    this.lt+=dt;if(this.lt>1.5){const m=Math.hypot(v.pos.x-this.lx,v.pos.z-this.lz);this.lx=v.pos.x;this.lz=v.pos.z;this.lt=0;if(m<1.2&&sp>3){this.stuck++;if(this.stuck%2===1){this.rev=1.3;this.side=err>0?1:-1}if(this.stuck>=(this.o.patience||4))this.reseat()}else if(m>4)this.stuck=0}}
  reseat(){const G=this.G,v=this.v,p=G.player.pos;this.stuck=0;this.jumps++;const w=this.pts[Math.min(this.i,this.pts.length-1)]||v.pos,n=this.pts[this.i+1];const q=G.city.nearestEdge(w.x,w.z);if(!q.edge)return;let yaw=n?Math.atan2(n.x-w.x,n.z-w.z):Math.atan2(w.x-v.pos.x,w.z-v.pos.z);G.traffic?.clear?.(w.x,w.z,9);place(G,v,w.x,w.z,yaw)}
}
export function place(G,v,x,z,yaw){v.pos.x=x;v.pos.z=z;v.pos.y=Math.max(G.collision.groundAt(x,z),v.model==='boat'?G.city.SEA:-1e9)+.05;v.yaw=yaw;v.vel&&v.vel.set&&v.vel.set(0,0,0);v.speed=0;if('pitch'in v&&typeof v.pitch==='number')v.pitch=0;if('roll'in v&&typeof v.roll==='number')v.roll=0;v.object&&v.object.position.copy(v.pos)}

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
    if(this.stuck>7&&d>25){this.stuck=0;const s=G.city.sidewalkNear(tp.x,tp.z,16,30);if(s&&tp.x<2000&&!G.interiors?.current){a.pos.x=s.x;a.pos.z=s.z;a.pos.y=G.collision.floorAt(s.x,s.z,a.pos.y+3)}}
    if(d>want||!this.los){a.aiming=!melee&&this.los&&d<R*1.6;if(a.aiming)a.aimAt?.(tp);this.walk(a,tp.x,tp.z,melee?5.2:d>R*1.4||!this.los?4.6:2.4,dt)}
    else if(melee){a.move(0,0);a.face(yaw)}
    else{a.aiming=true;const st=Math.sin(G.time*.7+(a.id*13%7||0))>.2?this.side*1.3:0;a.move(-Math.cos(yaw)*st,Math.sin(yaw)*st);a.face(yaw)}
    this.fireT-=dt;if(this.fireT>0)return;
    if(melee){if(d<R+.5){G.combat.melee?G.combat.melee(a):G.combat.damage(t,6,{by:a,type:'melee'});this.fireT=.95+Math.random()*.7}else this.fireT=.1;return}
    if(!this.los||d>R*1.9){this.fireT=.2;return}
    a.aiming=true;a.face(yaw);const acc=o.acc??.5,mv=Math.hypot(t.vel?.x||0,t.vel?.z||0),err=(1.25-acc)*(d*.045+.12)*(1+mv*.08);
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
    const d=flat(a.pos,this.G.player.pos);this.wind=Math.max(.72,this.wind-dt*.006);const sp=(d>26?3.4:this.o.speed||5)*this.wind;if(this.f.walk(a,q.x,q.z,sp,dt)<1.6||this.f.stuck>6){this.f.stuck=0;this.i++}}
}
export {flat,A3,TAU};
