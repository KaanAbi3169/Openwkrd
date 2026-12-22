// Interior runtime. KIT AUTHORS: the full ctx API is documented at the top of ./kit-api.js; kits live in ./kits/*.js.
// G.interiors = {
//   current: null | {building,kind,floor,points,doors,group,origin{x,z},npcs[],byDoor(name)},
//   enter(building|id,{instant,floor,free}) -> Promise   exit({instant}) -> Promise   chooseFloor()   goFloor(id)
//   door(name|point) -> {name,isOpen,locked,open(),close(),lock(),unlock()}   (vault: open() spins the wheel, then swings ~4 s)
//   setAlarm(bool) red pulsing light   setPower(bool|0..1) lights out   admit(actor) bring an outside actor in through the door   release(actor)
//   registerKit(kind,fn) onEnter(fn) onExit(fn)   outside {x,z,yaw} map position while indoors (null outside)   preload(building)
// } Events: interiorEnter {building,kind,floor,points,doors}, interiorExit {building}. Positions in points are world coordinates {x,y,z,yaw}.
import * as THREE from 'three';
import {Ctx} from './kit-api.js';
import {build} from './kit-build.js';
import {U,paintNext} from './kit-mats.js';
import {clamp,damp,smooth} from '../core/util.js';
const BASE=3000,GAP=240,SLOTS=3,PI=Math.PI;
const FILES=[['commerce',()=>import('./kits/commerce.js')],['bank',()=>import('./kits/bank.js')],['homes',()=>import('./kits/homes.js')],['work',()=>import('./kits/work.js')],['night',()=>import('./kits/night.js')],['public',()=>import('./kits/public.js')]];

// used until / unless a specific kit exists: a decent stairwell lobby
function lobby(c){const w=Math.min(9,c.W),d=8,r=c.rng;c.room({x:0,z:d/2,w,d,h:3.2,floor:'checker',wall:'plaster',wallColor:r.pick(['#d6cdb6','#c9d0c6','#d9c7b3']),wains:{h:1.2,mat:'subway',color:r.pick(['#5f7a6a','#8a4b3a','#46607a'])}});c.window(-w/2,d*.6,{view:'yard'});c.light(0,null,2.4,'#ffe2b0',7,{fixture:'pendant'});c.light(0,null,5.8,'#ffe2b0',7,{fixture:'pendant'});
  for(let i=0;i<3;i++)for(let k=0;k<4;k++)c.box(w/2-.16,1+i*.28,2+k*.36,.1,.24,.32,'#a9afb5',{mat:'metal',shadow:false});c.sign('BRIEFKÄSTEN',w/2-.13,2.05,2.5,-PI/2,{w:1,h:.18,color:'#3a2a20',bg:'none',emis:0});c.rug(0,1.2,1.6,1,'#4c4a44');c.plant(-w/2+.6,.8,0,{kind:'plant2'});c.stairs(w/2-1.1,4.2,0,{w:1.5,rise:3,run:3.6});c.solid(w/2-1.1,5.6,1.5,2.4,3);c.prop('bicycle',-w/2+.7,4.2,.15);c.door(-w/2+1.3,d,{locked:true,color:'#5b3a28'});c.picture(-w/2+3,d-.11,PI,{});c.bench(-w/2+.5,6.3,PI/2,{w:1.3});c.point('spawn[]',-1,3);c.point('spawn[]',0,6,PI)}

export default async function create(G){
  const kits=new Map(),slots=[],anims=[],enterCb=[],exitCb=[];let cur=null,busy=null,off=[],tick=0,lt=0,outside=null,alarm=0,power=1,powerT=1,painted=false,stamp=0;
  for(const [n,imp] of FILES)try{const m=await imp();for(const k in m.KITS||{})kits.set(k,m.KITS[k])}catch(e){if(!/fetch|import|404|resolve/i.test(String(e&&e.message)))console.error('[interior kit '+n+']',e)}
  const g0=G.collision.ground,f0=G.collision.floorAt;
  G.collision.ground=(x,z)=>x>2500?0:g0(x,z);
  G.collision.floorAt=function(x,z,m=1e9){return f0.call(this,x,z,x>2500&&m>1e8?(G.player?.pos?.x>2500?G.player.pos.y:0)+.5:m)};
  const safe=(f)=>{try{return f()}catch(e){if(!safe.n)safe.n=0;if(safe.n++<8)console.error('[interiors]',e)}};
  /* ---- game-time helpers (work with G.sim and while menus are open) ---- */
  const wait=s=>new Promise(ok=>{if(s<=0)ok();else anims.push({t:s,ok})});
  const DEAD=new Map(); // building:floor -> {npcKey:gameDay} – killed staff stays away for a day
  const day=()=>G.state.d.day+G.state.d.time/24;

  function make(b,floor){const kind=b.kind,fn=kits.get(kind)||kits.get(b.poi)||lobby;let c=new Ctx(G,b,floor);const base={id:slots.length,key:b.id+':'+floor};
    try{fn(c)}catch(e){console.error('[kit '+kind+']',e);c=new Ctx(G,b,floor);lobby(c)}
    const B=build(c);let s=slots.find(x=>!x.used)||null;if(!s){if(slots.length<SLOTS){s={i:slots.length};slots.push(s)}else{s=slots.filter(x=>x!==cur?.slot).sort((p,q)=>p.stamp-q.stamp)[0];drop(s)}}
    const ox=BASE+s.i*GAP,oz=0;const W=p=>({...p,x:p.x+ox,z:p.z+oz});B.group.position.set(ox,0,oz);B.group.visible=false;G.scene.add(B.group);
    const pts={};for(const k in c.pts)pts[k]=Array.isArray(c.pts[k])?c.pts[k].map(W):W(c.pts[k]);
    const e=c.ent,n=e.sides?.[0]?({s:[0,1],n:[0,-1],w:[1,0],e:[-1,0]})[e.sides[0].k]:[0,1];pts.exit={x:ox+e.x+n[0]*.95,y:e.y,z:oz+e.z+n[1]*.95,yaw:Math.atan2(n[0],n[1])};pts.entrance=pts.exit;pts.spawn=pts.spawn||[pts.exit];
    const I={building:b,kind,floor,key:base.key,points:pts,group:B.group,origin:{x:ox,z:oz},ctx:c,B,slot:s,npcs:[],cols:[],ints:[],loops:[],lights:B.lights.map(l=>({...l,x:l.x+ox,z:l.z+oz})),doors:[],byDoor:n=>I.doors.find(d=>d.name===n)||null};
    B.group.updateMatrixWorld(true);
    I.doors=B.doors.filter(o=>!o.ent).map(o=>new Door(I,o,ox,oz));I.entDoor=B.doors.filter(o=>o.ent).map(o=>new Door(I,o,ox,oz))[0];
    for(const o of c.objects){o.o.position.set(o.x,o.y,o.z);o.o.rotation.y=o.yaw;B.group.add(o.o)}
    s.used=true;s.I=I;s.stamp=++stamp;return I}
  function drop(s){const I=s.I;if(!I)return;for(const o of I.ctx.objects)safe(()=>{o.o.removeFromParent();o.dispose?.()});I.B.dispose();s.I=null;s.used=false}

  class Door{constructor(I,o,ox,oz){this.I=I;this.o=o;this.name=o.name||null;this.style=o.style;this.locked=!!o.locked;this.isOpen=false;this.t=0;this.hold=o.hold||false;this.side=1;this.col=null;this.x=ox+o.x;this.z=oz+o.z;this.y=o.y;this.spin=0;this.parts=o.parts.map(m=>({m,u:m.userData,x:m.position.x,z:m.position.z}))}
    solid(on){if(on&&!this.col&&this.I===cur){const x=this.o.axis==='x';this.col=G.collision.add({x:this.x,z:this.z,hx:x?this.o.w/2:.08,hz:x?.08:this.o.w/2,y0:this.y,y1:this.y+this.o.h,tag:'interior',data:{door:this}})}else if(!on&&this.col){G.collision.remove(this.col);this.col=null}}
    open(from){if(this.isOpen)return this;this.isOpen=true;const p=from||G.player?.pos;if(p){const s=this.o.axis==='x'?p.z-this.z:p.x-this.x;this.side=this.o.axis==='x'?(s<0?1:-1):(s<0?1:-1)}if(this.style==='vault'){this.side=-1;this.spin=1.6;G.audio?.play?.('vault',{pos:{x:this.x,y:1,z:this.z}})}else{this.solid(false);if(this.t<.05&&!this.o.ent)G.audio?.play?.('door_open',{pos:{x:this.x,y:1,z:this.z},vol:.45})}return this}
    close(){if(!this.isOpen)return this;this.isOpen=false;return this}
    lock(){this.locked=true;return this.close()}unlock(){this.locked=false;return this}
    update(dt){const V=this.style==='vault';if(!this.o.ent&&!V){let nr=null;if(!this.locked||this.isOpen)for(const a of G.actors.list){if(a.dead||a.vehicle)continue;const dx=a.pos.x-this.x,dz=a.pos.z-this.z;if(dx*dx+dz*dz<(this.isOpen?2.9:1.9)&&Math.abs(a.pos.y-this.y)<1.5){nr=a;break}}if(nr&&!this.locked)this.open(nr.pos);else if(!nr&&this.isOpen&&!this.hold)this.close()}
      if(V&&this.spin>0){this.spin-=dt;for(const p of this.parts)if(p.u.hang==='wheel')p.m.rotation.z-=dt*4.5;return}
      const to=this.isOpen?1:0;if(this.t!==to){this.t=clamp(this.t+Math.sign(to-this.t)*dt/(V?3.2:.42));if(V&&this.isOpen&&this.t>.5)this.solid(false);const e=smooth(0,1,this.t);for(const p of this.parts){if(p.u.hang==='wheel')continue;const y=p.u.yaw||0;if(p.u.hang==='slide'){const d=-p.u.dir*p.u.W*.94*e;p.m.position.x=p.x+Math.cos(y)*d;p.m.position.z=p.z-Math.sin(y)*d}else p.m.rotation.y=y+(V?1.85:-this.side*p.u.dir*1.65)*e}}
      if(!this.isOpen&&this.t<.3&&!this.col&&this.I===cur){let block=false;for(const a of G.actors.list)if(Math.hypot(a.pos.x-this.x,a.pos.z-this.z)<.55)block=true;if(!block)this.solid(true)}}}

  /* ---- activate / deactivate ---- */
  function activate(I){cur=I;API.current=I;I.slot.stamp=++stamp;I.group.visible=true;const {x:ox,z:oz}=I.origin;
    for(const b of I.ctx.colliders)I.cols.push(G.collision.add({...b,x:b.x+ox,z:b.z+oz}));for(const d of [...I.doors,I.entDoor])if(d){if(!d.isOpen)d.solid(true)}
    if(!I.entDoor){const e=I.ctx.ent,x=e.axis!=='z';I.cols.push(G.collision.add({x:ox+e.x,z:oz+e.z,hx:x?e.w/2:.08,hz:x?.08:e.w/2,y0:e.y,y1:e.y+e.h,tag:'interior'}))}
    for(const q of I.ctx.interacts)I.ints.push(G.interact.add({x:q.x+ox,z:q.z+oz,y:q.y,r:q.r,label:q.label,when:q.when,fn:()=>q.fn(I)}));
    const X=I.points.exit;I.ints.push(G.interact.add({x:X.x,z:X.z,y:X.y,r:1.5,label:'Gebäude verlassen',fn:()=>API.exit(),exit:true}));
    const dead=DEAD.get(I.key);if(dead)for(const k in dead)if(day()-dead[k]>1)delete dead[k];
    for(const n of I.ctx.npcs){if(dead&&dead[n.key])continue;safe(()=>spawnNpc(I,n))}
    for(const [name,vol] of I.ctx.sounds){const l=safe(()=>G.audio?.loop?.(name,{vol}));if(l)I.loops.push(l)}
    outdoors(false);setNear(true);for(const f of I.ctx.enters)safe(()=>f(I));const ev={building:I.building,kind:I.kind,floor:I.floor,points:I.points,doors:I.doors};for(const f of enterCb)safe(()=>f(ev));G.bus.emit('interiorEnter',ev)}
  function spawnNpc(I,n){const {x:ox,z:oz}=I.origin,sex=n.sex||(((I.building.seed>>n.key)&1)?'f':'m');const a=G.actors.spawn({kind:n.kind,role:n.role,sex,look:n.look||safe(()=>G.characters.randomLook(I.building.district,sex,n.role)),x:n.x+ox,z:n.z+oz,y:n.y,yaw:n.yaw,health:n.health||100,armor:n.armor||0,weapon:n.weapon||'fists',faction:n.faction,district:I.building.district});if(!a)return;
    a.interior=I;a.persistent=true;a.home={x:n.x+ox,z:n.z+oz,yaw:n.yaw};a.npcKey=n.key;a.npcId=n.id;if(n.name)a.name=n.name;if(n.sit)a.sitting=true;if(n.brain)a.brain=typeof n.brain==='function'?n.brain(a):n.brain;if(n.say)a.lines=n.say;if(n.anim&&n.anim!=='Idle')a.play?.(n.anim,{loop:true});I.npcs.push(a);n.onSpawn&&safe(()=>n.onSpawn(a))}
  function deactivate(){const I=cur;if(!I)return;for(const id of I.cols)G.collision.remove(id);I.cols.length=0;for(const d of [...I.doors,I.entDoor])if(d)d.solid(false);for(const id of I.ints)G.interact.remove(id);I.ints.length=0;for(const l of I.loops)safe(()=>l.stop());I.loops.length=0;
    for(const a of I.npcs)if(G.actors.list.includes(a)&&!a.vehicle)safe(()=>G.actors.remove(a));I.npcs.length=0;for(const f of I.ctx.exits)safe(()=>f(I));I.group.visible=false;cur=null;API.current=null;setAlarm(false);power=powerT=1}
  const hidden=[];function outdoors(on){for(const k of ['terrain','props','buildings']){const m=G[k];if(!m)continue;if(m.setVisible)safe(()=>m.setVisible(on));else for(const q of ['group','root','mesh'])if(m[q]?.isObject3D)m[q].visible=on}
    if(on){for(const o of hidden)o.visible=true;hidden.length=0}}
  function setNear(){const c=G.camera3;if(c.near>.06){c.near=.06;c.updateProjectionMatrix()}}
  const setAlarm=v=>{alarm=v?1:0};

  /* ---- transitions ---- */
  const fade=(b,s)=>safe(()=>{const p=G.ui?.fade?.(b,s);p?.catch?.(()=>{})});
  function put(p,yaw,y=0){G.player.teleport?.(p.x,p.z,yaw,y);G.player.pos.x=p.x;G.player.pos.z=p.z;G.player.pos.y=y;if(G.player.vel?.set)G.player.vel.set(0,0,0);if(G.camera){G.camera.yaw=yaw;G.camera.pitch=.12;G.camera.snap?.()}}
  function ctl(v){safe(()=>G.player.control?.(v))}
  function streetSpot(b,d=1.7){const e=b.door;return{x:e.x+Math.sin(e.yaw)*d,z:e.z+Math.cos(e.yaw)*d,yaw:e.yaw,y:e.y}}
  const followers=(p,r)=>G.actors.list.filter(a=>a!==G.player&&!a.dead&&!a.vehicle&&(a.follower||a.companion||a.crew||a.follow===G.player||a.faction==='crew')&&Math.hypot(a.pos.x-p.x,a.pos.z-p.z)<r);
  const run=async(f)=>{if(busy)return false;let done;busy=new Promise(r=>done=r);API.busy=true;try{await f();return true}catch(e){console.error('[interiors]',e);safe(()=>{ctl(true);fade(false,.2)});return false}finally{busy=null;API.busy=false;done()}};
  function find(b,floor){return slots.find(s=>s.I&&s.I.key===b.id+':'+floor)?.I}
  const API={current:null,busy:false,outside:null,kits,
    registerKit(k,f){kits.set(k,f)},onEnter(f){enterCb.push(f)},onExit(f){exitCb.push(f)},
    preload(b){if(!find(b,0)&&!busy)make(b,0)},
    enter(b,o={}){if(typeof b==='number')b=G.city.buildings[b];if(!b||(G.player.vehicle)||G.player.dead)return Promise.resolve(false);return run(async()=>{
      const floor=o.floor??0,from=cur;const crew=followers(G.player.pos,14);
      if(!o.instant){ctl(false);if(!from){safe(()=>G.buildings?.openDoor?.(b.id));G.audio?.play?.('door_open',{vol:.7});const e=b.door,p=G.player.pos;walk={x:e.x,z:e.z,t:.55};G.player.face?.(Math.atan2(e.x-p.x,e.z-p.z));await wait(.32)}fade(true,.25);await wait(.3)}
      walk=null;G.player.stop?.();if(from){if(from.building===b&&from.floor===floor)return;deactivate()}
      const I=find(b,floor)||make(b,floor);if(!from)outside=API.outside={x:b.door.x,z:b.door.z,yaw:b.door.yaw,building:b};
      activate(I);const lift=from&&I.points.elevator,X=lift||I.points.exit;put(X,X.yaw,X.y||0);crew.forEach((a,i)=>API.admit(a,i));safe(()=>G.buildings?.closeDoor?.(b.id));
      if(!o.instant){G.audio?.play?.(from?'ui_tap':'door_close',{vol:.6});if(!lift)walk={x:X.x+Math.sin(X.yaw)*1.2,z:X.z+Math.cos(X.yaw)*1.2,t:.4};fade(false,.35);await wait(.4);walk=null;G.player.stop?.();ctl(true)}else fade(false,0)})},
    exit(o={}){if(!cur)return Promise.resolve(false);const leave=()=>{const b=cur.building,I=cur,P=G.player.pos,crew=followers(P,30).concat(G.actors.list.filter(a=>a.admitted&&!a.dead&&a.pos.x>2500));deactivate();outdoors(true);const s=streetSpot(b);put(s,s.yaw,s.y);crew.forEach((a,i)=>{a.admitted=false;const q=streetSpot(b,2.6+i*.4);const k=(i%2?-1:1)*(1+i*.4);q.x+=Math.cos(s.yaw)*k;q.z-=Math.sin(s.yaw)*k;move(a,q,s.yaw,s.y)});outside=API.outside=null;for(const f of exitCb)safe(()=>f({building:b}));G.bus.emit('interiorExit',{building:b,kind:I.kind})};
      if(o.instant){walk=null;leave();fade(false,0);ctl(true);return Promise.resolve(true)}
      return run(async()=>{ctl(false);cur.entDoor?.open(G.player.pos);G.audio?.play?.('door_open',{vol:.7});const e=cur.ctx.ent;walk={x:cur.origin.x+e.x,z:cur.origin.z+e.z,t:.4};fade(true,.25);await wait(.3);if(!cur){ctl(true);fade(false,.2);return}const b=cur.building;leave();safe(()=>G.buildings?.openDoor?.(b.id));walk={...streetSpot(b,3),t:.45};fade(false,.35);await wait(.45);walk=null;G.player.stop?.();ctl(true);safe(()=>G.buildings?.closeDoor?.(b.id))})},
    /** outside actor walks in through the entrance; i spreads groups */
    admit(a,i=0){if(!cur||!a||a.dead)return false;const X=cur.points.exit;const k=(i%2?-1:1)*.55*Math.ceil(i/2);move(a,{x:X.x+Math.cos(X.yaw)*k,z:X.z-Math.sin(X.yaw)*k},X.yaw,X.y||0);a.admitted=true;cur.entDoor?.open({x:X.x,z:X.z-3});setTimeout(()=>cur?.entDoor?.close(),900);G.audio?.play?.('door_open',{pos:X,vol:.6});return true},
    release(a){const b=cur?.building||outside?.building;if(!b)return false;const s=streetSpot(b,2.4);move(a,s,s.yaw,s.y);a.admitted=false;return true},
    door(n){return cur?(typeof n==='object'&&n?cur.doors.reduce((m,d)=>{const q=Math.hypot(d.x-n.x,d.z-n.z);return q<(m?.q??2.5)?Object.assign(d,{q}):m},null):cur.byDoor(n)):null},
    setAlarm,setPower(v){powerT=v===true?1:v===false?0:v},
    async chooseFloor(){if(!cur||busy)return;const L=cur.ctx.floorList;if(!L||L.length<2){G.ui?.toast?.('Der Aufzug steckt fest.',{kind:'info'});return}const at=cur.floor,b=cur.building;const id=await G.ui.menu({title:'Aufzug',subtitle:b.name||'Stockwerk wählen',items:L.map(f=>({id:String(f.id),label:f.label,sub:f.sub||(f.id===at?'Du bist hier':''),disabled:f.id===at}))});if(id!=null&&cur)await API.goFloor(L.find(f=>String(f.id)===String(id)).id)},
    goFloor(id){return cur?API.enter(cur.building,{floor:id}):Promise.resolve(false)},
    stats(){return{slots:slots.filter(s=>s.I).length,tris:cur?.B.tris||0,npcs:cur?.npcs.length||0}}};
  const move=(a,p,yaw,y)=>safe(()=>{a.warp?a.warp(p.x,p.z,yaw,y):(a.pos.set(p.x,y,p.z),a.yaw=yaw);a.pos.x=p.x;a.pos.z=p.z});
  let walk=null;
  G.bus.on('actorDied',({actor})=>{if(actor.interior&&actor.npcKey!=null){const k=actor.interior.key;if(!DEAD.has(k))DEAD.set(k,{});DEAD.get(k)[actor.npcKey]=day()}});

  API.init=()=>{ // saving indoors stores the street position
    G.bus.on('beforeSave',d=>{if(cur){const s=streetSpot(cur.building);d.pos={x:s.x,z:s.z,yaw:s.yaw}}})};
  API.onStart=()=>{if(cur)API.exit({instant:true})};
  const C=new THREE.Color();
  API.update=dt=>{
    if(walk&&walk.t>0){walk.t-=dt;const p=G.player.pos,dx=walk.x-p.x,dz=walk.z-p.z,d=Math.hypot(dx,dz);if(d>.12){const s=Math.min(2.6,d*6);G.player.move?.(dx/d*s,dz/d*s);G.player.face?.(Math.atan2(dx,dz))}else G.player.move?.(0,0)}
    if(!cur)return;const P=G.player.pos;
    if(P.x<2500&&!busy&&!G.player.vehicle){const b=cur.building;deactivate();outdoors(true);outside=API.outside=null;G.bus.emit('interiorExit',{building:b});return} // moved outside by somebody else
    for(const d of cur.doors)d.update(dt);cur.entDoor?.update(dt);for(const f of cur.ctx.updates)safe(()=>f(dt,cur));
    // fell out of the shell? put back
    if(P.y<-3&&!busy)put(cur.points.exit,cur.points.exit.yaw,cur.points.exit.y||0);
    // contact shadows under everybody
    if((tick++&1)===0){let i=0;const B=U.uBlob.value;for(const a of G.actors.list){if(i>=8)break;if(a.pos.x<2500||a.vehicle)continue;B[i++].set(a.pos.x,a.pos.y,a.pos.z,a.dead||a.isDown?.8:.5)}for(;i<8;i++)B[i].w=0}
    // idle chatter + look at the player
    if((lt-=dt)<0){lt=.4;for(const a of cur.npcs){if(a.dead||a.brain||a.sitting||!a.home)continue;const d=Math.hypot(P.x-a.pos.x,P.z-a.pos.z);if(a.kind==='clerk')a.face?.(d<4.5?Math.atan2(P.x-a.pos.x,P.z-a.pos.z):a.home.yaw);if(a.lines&&d<3&&!(a.nextLine>G.time)){a.nextLine=G.time+9+Math.random()*9;a.say?.(a.lines[Math.random()*a.lines.length|0])}}
      const c=G.camera3.position,L=cur.lights;L.sort((p,q)=>((p.x-c.x)**2+(p.z-c.z)**2+(p.y-c.y)**2*4)-((q.x-c.x)**2+(q.z-c.z)**2+(q.y-c.y)**2*4));for(let i=0;i<4;i++){const l=L[i];if(l){U.uL.value[i].set(l.x,l.y,l.z,l.r);U.uLc.value[i].set(l.c[0]*l.int,l.c[1]*l.int,l.c[2]*l.int)}else U.uLc.value[i].set(0,0,0)}}
  };
  API.always=dt=>{for(let i=anims.length-1;i>=0;i--){const a=anims[i];if((a.t-=dt)<=0){anims.splice(i,1);a.ok()}}
    if(!painted&&G.ready)painted=!paintNext(); // paint one material layer per frame during the first second
    if(!cur)return;U.uTime.value=G.time%3600;U.uAlarm.value=damp(U.uAlarm.value,alarm,6,dt);power=damp(power,powerT,8,dt);U.uPower.value=power;
    const S=G.sky,n=S?.night??0,h=G.state.d.time,gold=Math.exp(-Math.pow(h-19,2)*.9)+Math.exp(-Math.pow(h-6.6,2)*.9),wx=S?.weather,gr=wx&&wx!=='clear'?wx==='cloudy'?.5:.8:0;U.uNight.value=n;U.uWet.value=S?.wet||0;
    U.uDay.value.setRGB(1.25,1.2,1.1).lerp(C.setRGB(1.5,.85,.45),Math.min(.8,gold*.7)).lerp(C.setRGB(.7,.76,.85),gr*.7).lerp(C.setRGB(.05,.075,.14),n);
    U.uSkyA.value.setRGB(.16,.38,.78).lerp(C.setRGB(.36,.34,.55),Math.min(.8,gold*.8)).lerp(C.setRGB(.42,.46,.52),gr).lerp(C.setRGB(.008,.012,.035),n);
    U.uSkyB.value.setRGB(.72,.82,.92).lerp(C.setRGB(1.15,.55,.26),Math.min(.85,gold*.85)).lerp(C.setRGB(.58,.61,.65),gr).lerp(C.setRGB(.035,.04,.085),n);
    U.uAmb.value.setRGB(.035,.036,.042)};
  API.dispose=()=>{for(const s of slots)drop(s)};
  return API}
