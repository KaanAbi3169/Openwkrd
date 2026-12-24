// One attempt at a mission. Offers awaitable steps (goto, eliminate, tail, race …). Everything spawned through it is removed again.
// Scripts are plain async functions; every await goes through until(), which is driven by game time and rejects when the attempt ends.
import * as THREE from 'three';
import {flood,Driver,Fighter,Follower,Runner,roadRoute,place,flat} from './ai.js';
import {line,CAST} from './cast.js';import {Director} from './director.js';import {moodOf} from '../../actors/face.js';
import {clamp,wrap} from '../../core/util.js';
export const CANCEL=Symbol('mission-cancel');
const GOLD='#ffb21a',RED='#ff3b30',BLUE='#2f8cff',GREEN='#34c759';
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
let boxG=null;

export class Run{
  constructor(G,host,def){this.G=G;this.host=host;this.def=def;this.data={};this.pi=0;this.snap=null;this.attempts=0;this._reset()}
  _reset(){this.dead=false;this.t=0;this.waits=new Set();this.steps=new Set();this.guards=[];this.ents=new Set();this.named={};this.marks=new Set();this.points=new Set();this.meshes=new Set();this.drivers=new Set();this.loops=[];this.offs=[];this.cine=0;this.subs=[];this.subT=0;this.skip=false;this.timeLeft=null;this.objText=''}
  /* ---------- core ---------- */
  chk(){if(this.dead)throw CANCEL}
  until(fn){this.chk();return new Promise((res,rej)=>this.waits.add({fn,res,rej}))}
  wait(s){const e=this.t+s;return this.until(()=>this.t>=e)}
  /** Await a promise of another module but never longer than max seconds. */
  ext(p,max=20,fb){let d=false,v=fb;Promise.resolve(p).then(r=>{d=true;v=r},()=>{d=true});const e=this.t+max;return this.until(()=>d||this.t>e).then(()=>v)}
  fail(reason){if(!this.dead)this.host._failed(this,reason)}
  kill(){if(this.dead)return;this.dead=true;for(const w of this.waits)w.rej(CANCEL);this.waits.clear()}
  guard(fn){const g={fn};this.guards.push(g);return()=>{const i=this.guards.indexOf(g);if(i>=0)this.guards.splice(i,1)}}
  on(ev,f){const o=this.G.bus.on(ev,f);this.offs.push(o);return o}
  loop(f){this.loops.push(f);return()=>{const i=this.loops.indexOf(f);if(i>=0)this.loops.splice(i,1)}}
  update(dt){if(this.dead)return;this.t+=dt;if(this.card&&!this.cine&&this.t>.8){this.G.ui.banner?.(...this.card);this.card=null}
    if(this.timeLeft!==null&&!this.cine){this.timeLeft-=dt;const s=Math.ceil(this.timeLeft);if(s!==this._ts){this._ts=s;this.G.ui.timer?.(Math.max(0,s),this.timeLabel)}if(this.timeLeft<=0){this.fail('Zeit abgelaufen');return}}
    if(this.cine&&this.skipBtn){const b=!!this.G.ui.busy;if(b!==this._bz){this._bz=b;this.skipBtn.style.display=b?'none':''}}
    for(const d of this.drivers)d.update(dt);
    for(const f of [...this.loops])f(dt);
    if(!this.cine)for(const g of [...this.guards]){const r=g.fn(dt);if(r){this.fail(typeof r==='string'?r:'Mission fehlgeschlagen');return}}
    for(const w of [...this.waits]){let r;try{r=w.fn(dt)}catch(e){this.waits.delete(w);w.rej(e);continue}if(this.dead)return;if(r){this.waits.delete(w);w.res(r)}}
    if(this.subs.length&&!this.cine){this.subT-=dt;if(this.subT<=0){const l=this.subs.shift(),q=line(l),s=clamp(1.6+l[1].length*.055,2.4,7);this.subT=s+.25;this.G.ui.subtitle?this.G.ui.subtitle(q.who+': '+q.text,s):0;this.G.audio?.line?.(q,{secs:s*.9});this._voice(q,s*.85)}}}
  /** The actor who speaks a line moves the mouth and shows the mood of it. */
  _voice(q,sec){const a=q.id==='mika'?this.G.player:this.named['npc_'+q.id]||this.talkW&&this.talkW._cast===q.id&&this.talkW||null,f=a&&a.model&&a.model.face;if(!f)return;f.mood(q.mood||moodOf(q.text),.8,sec+.6);f.say(q.text,sec)}
  /* ---------- phases, checkpoints ---------- */
  async play(from=0){for(let i=from;i<this.def.phases.length;i++){this.chk();this.pi=i;this._snapshot();this.host._phase(this);try{await this.def.phases[i].run(this)}catch(e){if(e===CANCEL)throw e;console.error('[mission '+this.def.id+'/'+i+']',e);this.G.errors.push('mission '+this.def.id+'/'+i+': '+(e&&e.stack||e))}this.chk();this._endPhase()}}
  _endPhase(){this.steps.clear();this.guards.length=0;this.loops.length=0;this.timer(null);for(const m of [...this.marks])this.unmark(m);for(const id of this.points)this.G.interact.remove(id);this.points.clear();this.G.ui.setRoute?.(null);this.G.ui.progress?.(null,null)}
  _snapshot(){const p=this.G.player,v=p.vehicle,S=this.G.state.d;const inn=this.G.interiors?.current;const b=inn&&(inn.building||inn);
    this.snap={data:JSON.parse(JSON.stringify(this.data)),x:p.pos.x,z:p.pos.z,y:p.pos.y,yaw:p.yaw,health:Math.max(60,p.health||100),door:b&&b.door?b.id:null,veh:null};
    if(v){let nm=null;for(const k in this.named)if(this.named[k]===v)nm=k;this.snap.veh={ref:this.ents.has(v)?null:v,name:nm,model:v.model,x:v.pos.x,y:v.pos.y,z:v.pos.z,yaw:v.yaw,paint:v.paint,mods:v.mods,owner:v.owner}}}
  /** Put the world back to the start of the current phase. */
  restore(){const G=this.G,s=this.snap;this._reset();this.data=JSON.parse(JSON.stringify(s.data));this.attempts++;const p=G.player;
    if(p.vehicle)p.exitVehicle?.({instant:true});if(G.interiors?.current)G.interiors.exit?.({instant:true});G.police?.clear?.();
    let x=s.x,z=s.z,yaw=s.yaw,y=s.y;if(s.door!==null){const d=G.city.buildings[s.door].door;x=d.x+Math.sin(d.yaw)*1.6;z=d.z+Math.cos(d.yaw)*1.6;yaw=d.yaw;y=d.y}
    if(!s.veh&&Math.abs(y-G.collision.groundAt(x,z))>6&&x<2400)y=undefined;
    G.traffic?.clear?.(x,z,14);p.teleport(x,z,yaw,y);p.health=Math.max(p.health||0,p.maxHealth||100);p.stamina!==undefined&&typeof p.stamina==='number'&&(p.stamina=Math.max(p.stamina,1));
    if(s.veh){const h=s.veh;let v=h.ref&&G.vehicles.list.includes(h.ref)&&!h.ref.wrecked?h.ref:null;if(v){place(G,v,h.x,h.z,h.yaw);G.vehicles.repair?.(v)}else{v=this._veh(h.model,{x:h.x,z:h.z,yaw:h.yaw},{paint:h.paint,mods:h.mods,owner:h.owner});if(h.name&&v)this.named[h.name]=v}if(v)p.enterVehicle?.(v,0,{instant:true})}}
  /** Remove everything. keep=true (success): the vehicle the player sits in and living friends stay for a moment and are collected by the host. */
  cleanup(keep=false){const G=this.G;for(const m of [...this.marks])this.unmark(m);for(const id of this.points)G.interact.remove(id);this.points.clear();for(const o of this.offs)try{o()}catch{}this.offs.length=0;
    G.ui.objective?.(null);G.ui.setRoute?.(null);G.ui.progress?.(null,null);G.ui.timer?.(null);if(this.cine)this._cineEnd();
    for(const m of this.meshes){m.removeFromParent?.();m.userData?.own&&m.traverse(o=>{o.isMesh&&o.material.dispose()})}this.meshes.clear();
    const p=G.player;if(!keep&&p.vehicle&&this.ents.has(p.vehicle))p.exitVehicle?.({instant:true});const cars=[],acts=[];
    for(const e of this.ents)(e._isVeh?cars:acts).push(e);
    for(const a of acts){if(keep&&a._friend&&!a.dead){a.brain=a.brain||null;this.host._leave(a);continue}if(keep&&a.dead&&flat(a.pos,p.pos)<50){this.host._leave(a);continue}try{a.vehicle&&a.leaveVehicle?.();G.actors.remove(a)}catch(e){console.warn(e)}}
    for(const v of cars){if(keep&&(v===p.vehicle||flat(v.pos,p.pos)<60)){this.host._leave(v);continue}try{G.vehicles.remove(v)}catch(e){console.warn(e)}}
    this.ents.clear();this.drivers.clear();this.named={}}
  /* ---------- places ---------- */
  poi(kind,i=0){const l=this.G.city.pois[kind];return this.G.city.buildings[l[Math.min(i,l.length-1)]]}
  door(b,f=2.2,side=0){const d=b.door,s=Math.sin(d.yaw),c=Math.cos(d.yaw);return{x:d.x+s*f-c*side,z:d.z+c*f+s*side,yaw:d.yaw+Math.PI,out:d.yaw}}
  home(id){const h=CAST[id].home;if(h.at){const q=this.free({x:h.at[0],z:h.at[1]});return{x:q.x,z:q.z,yaw:h.at[2]||0,out:h.at[2]||0}}if(h.area){const a=this.area(h.area),q=this.free({x:a.x,z:a.z1-6});return{x:q.x,z:q.z,yaw:0,out:0}}return this.door(this.poi(h.poi,h.i||0),1.7,h.side||0)}
  /** Lane point near (x,z) facing along the road. dir -1 flips the direction. */
  road(x,z,dir=1,off=0){const C=this.G.city,q=C.nearestEdge(x,z),e=q.edge,from=dir>0?e.a:e.b,t=clamp(dir>0?q.t:e.len-q.t,15,e.len-15);return C.lanePoint(e,from,clamp(t+off,12,e.len-12),0,{})}
  /** Lane point on the nearest road that runs roughly along yaw, facing that way. */
  lane(x,z,yaw){const C=this.G.city,N=C.nearestEdge(x,z);if(N.edge?.pts){const D=C.edgePoint(N.edge,N.t),f=D.dx*Math.sin(yaw)+D.dz*Math.cos(yaw)>=0;return this._onEdge(N.edge,f,f?N.t:N.edge.len-N.t)}
    const ax=Math.abs(Math.sin(yaw))>.7071?'x':'z',sg=ax==='x'?Math.sin(yaw)>0:Math.cos(yaw)>0;let b=null,d=1e9,t=0;for(const e of C.core.edges){if(e.axis!==ax)continue;const A=C.nodes[e.a],B=C.nodes[e.b],u=clamp(((x-A.x)*(B.x-A.x)+(z-A.z)*(B.z-A.z))/(e.len*e.len)),q=Math.hypot(A.x+(B.x-A.x)*u-x,A.z+(B.z-A.z)*u-z);if(q<d){d=q;b=e;t=u*e.len}}
    const A=C.nodes[b.a],B=C.nodes[b.b],fwd=(ax==='x'?B.x>A.x:B.z>A.z)===sg;return C.lanePoint(b,fwd?b.a:b.b,clamp(fwd?t:b.len-t,10,b.len-10),0,{})}
  /** Lane point t metres along edge e, driven a->b when fwd; kept clear of the crossings at both ends. */
  _onEdge(e,fwd,t){const C=this.G.city,c=e.cut||[0,0],p=(fwd?c[0]:c[1])+8,q=e.len-(fwd?c[1]:c[0])-8;return C.lanePoint(e,fwd?e.a:e.b,p<q?clamp(t,p,q):e.len/2,0,{})}
  /** Curved roads outside the old city: point s metres further along the road the player is on (negative = behind). turn: facing the other way. null when off such a road. */
  _along(s,turn){const C=this.G.city,p=this.G.player,v=p.vehicle,o=v?v.pos:p.pos,y=v?v.yaw:p.yaw,N=C.nearestEdge(o.x,o.z);let e=N.edge;if(!e?.pts||N.dist>30)return null;const D=C.edgePoint(e,N.t);let f=D.dx*Math.sin(y)+D.dz*Math.cos(y)>=0,go=s>=0?f:!f,t=go?N.t:e.len-N.t,left=Math.abs(s); // go: walk a->b, t: metres already behind us on this edge
    for(let k=0;k<4;k++){if(t+left<=e.len-10||k===3)break;const n=C.nodes[go?e.b:e.a],E=C.edgePoint(e,go?e.len-1:1),dx=go?E.dx:-E.dx,dz=go?E.dz:-E.dz;let b=null,bs=-.2,bg=true;for(const i of n.edges){const q=C.edges[i];if(q===e||!q.pts)continue;const g=q.a===n.id,F=C.edgePoint(q,g?Math.min(12,q.len/2):q.len-Math.min(12,q.len/2)),c=(F.dx*dx+F.dz*dz)*(g?1:-1);if(c>bs){bs=c;b=q;bg=g}}if(!b)break;left-=e.len-t;t=0;e=b;go=bg}
    t=Math.min(t+left,e.len);const fwd=(s>=0)!==!!turn?go:!go;return this._onEdge(e,fwd,fwd===go?t:e.len-t)}
  /** Crossing nearest to a place plus an offset in metres. */
  cross(p,dx=0,dz=0){const n=this.G.city.nearestNode(p.x+dx,p.z+dz);return{x:n.x,z:n.z,id:n.id}}
  /** Merged open area by name (Volkspark, Neonplatz, Batteriepark) with centre and corner crossings nw ne se sw. */
  area(name){const b=this.G.city.blocks.find(q=>q.name===name)||this.G.city.blocks.find(q=>q.open)||this.G.city.blocks[0];const c=(x,z)=>this.cross({x,z});return{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,nw:c(b.x0,b.z0),ne:c(b.x1,b.z0),se:c(b.x1,b.z1),sw:c(b.x0,b.z1)}}
  /** Bridge i: crossings at both ends and the apex. */
  bridge(i){const b=this.G.city.bridges[i];return{name:b.name,z:b.z,mid:{x:(b.x0+b.x1)/2,z:b.z},west:this.cross({x:b.x0,z:b.z}),east:this.cross({x:b.x1,z:b.z}),x0:b.x0,x1:b.x1}}
  /** Walk from (x,z) in direction (dx,dz) until deep water: {land,water}. */
  shore(x,z,dx,dz){const G=this.G,S=G.city.SEA,g=(a,b)=>(G.city.baseHeight||G.city.height)(a,b);let l={x,z};for(let i=0;i<220;i++){const a=x+dx*i,b=z+dz*i,h=g(a,b);if(h>S+.5)l={x:a,z:b};if(h<S-2.2)return{land:l,water:{x:a+dx*3,z:b+dz*3,y:S+.1}}}return{land:l,water:{x:l.x+dx*12,z:l.z+dz*12,y:S+.1}}}
  /** Fair time limit for driving via all points (seconds). */
  par(pts,mps=11,slack=25){let d=0,q=this.G.player.pos;for(const p of pts){const r=this.G.city.path(q.x,q.z,p.x,p.z);for(let i=1;i<r.length;i++)d+=flat(r[i-1],r[i]);q=p}return Math.round(d/mps+slack)}
  /** Pavement route of n corners leading away from the player. */
  flee(p,n=8){const C=this.G.city,o=[];let c=C.nearestNode(p.x,p.z),prev=null;const q0=this.G.player.pos;for(let i=0;i<n;i++){o.push({x:c.x+c.hw+2.2,z:c.z+c.hd+2.2});let b=null,bs=-1e9;for(const ei of c.edges){const e=C.edges[ei],k=C.nodes[C.other(e,c.id)];if(k===prev||e.bridge||e.pts)continue;const s=flat(k,q0)+((k.id*37+i*53)%60);if(s>bs){bs=s;b=k}}if(!b)break;prev=c;c=b}return o}
  parking(x,z,n=0){const l=this._pk||(this._pk=[]);const s=this.G.city.core.parking.map(p=>[Math.hypot(p.x-x,p.z-z),p]).sort((a,b)=>a[0]-b[0]);return s[n]?s[n][1]:this.road(x,z)}
  /** Parking bay by a place for a car the player picks up: standing in a lane, it would be boxed in by queueing traffic. */
  kerb(x,z,max=45){const own=[...this.ents].filter(e=>e._isVeh);let b=null,d=max;for(const p of this.G.city.parking){const q=Math.hypot(p.x-x,p.z-z);if(q<d&&!own.some(v=>flat(v.pos,p)<8)){d=q;b=p}}return b||this.road(x,z)}
  walkway(x,z,a=10,b=25){return this.G.city.sidewalkNear(x,z,a,b)||{x,z}}
  free(p,r=.5){const q={x:p.x,y:(p.y??this.G.collision.groundAt(p.x,p.z))+.1,z:p.z};this.G.collision.resolveCircle(q,r);return{x:q.x,z:q.z,yaw:p.yaw||0}}
  ring(p,n,r,a0=0){const o=[];for(let i=0;i<n;i++){const a=a0+i/n*Math.PI*2;o.push(this.free({x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r,yaw:a+Math.PI}))}return o}
  /** Nearest ordinary building to (x,z) matching f. */
  bld(x,z,f){let b=null,d=1e9;for(const q of this.G.city.buildings){if(f&&!f(q))continue;const e=Math.hypot(q.x-x,q.z-z);if(e<d){d=e;b=q}}return b}
  /** Standable roof point of building b, offset in metres. */
  /** Topmost level of a building: towers with setbacks are narrower up there than at street level, the Varro Tower's terrace is wider. */
  _top(b){if(b._top)return b._top;let t={x:b.x,z:b.z,hx:b.hx,hz:b.hz},y=-1;this.G.collision.query(b.x,b.z,1,q=>{if(q.tag==='building'&&q.y1>y&&Math.abs(q.x-b.x)<b.hx&&Math.abs(q.z-b.z)<b.hz&&q.hx>2&&q.hz>2){y=q.y1;t=q}});const k=(a,c)=>Math.max(.2,Math.min(a>c+1?3:1,(a-1.3)/Math.max(1,c-3)));return b._top={x:t.x,z:t.z,kx:k(t.hx,b.hx),kz:k(t.hz,b.hz)}}
  /** Point on the roof; ox/oz are offsets for the ground floor's size and shrink with the top level. */
  roof(b,ox=0,oz=0){const t=this._top(b),x=t.x+ox*t.kx,z=t.z+oz*t.kz;return{x,z,y:this.G.collision.floorAt(x,z),yaw:0,exact:true}}
  /** Camera anchor: metres above the roof of b (absolute y, for cam()). */
  roof3(b,ox,oz,h){const t=this._top(b);return{x:t.x+ox*t.kx,z:t.z+oz*t.kz,y:b.y+b.h+h,h:0}}
  /** Up to n free spots inside the current interior, far ones first. */
  indoor(n){const c=this.G.interiors?.current,p=this.G.player.pos,L=[];const put=q=>{if(finite(q)&&q.x>2400&&!L.some(o=>flat(o,q)<1.2))L.push({x:q.x,z:q.z,y:q.y??p.y,yaw:q.yaw||0,exact:false})};for(const k in c?.points||{}){if(k==='exit')continue;const q=c.points[k];Array.isArray(q)?q.forEach(put):put(q)}
    {const F=flood(this.G,p);for(let i=L.length;i--;){const c=F.near(L[i],1.4);if(c){L[i].x=c.x;L[i].z=c.z}else L.splice(i,1)}} // never put anybody into a room without a way in
    L.sort((a,b)=>flat(b,p)-flat(a,p));const o=L.filter(q=>flat(q,p)>3.5).slice(0,n);for(let i=0;o.length<n&&i<40;i++){const a=i*2.4,r=3.5+(i%4),q={x:p.x+Math.sin(a)*r,y:p.y+.1,z:p.z+Math.cos(a)*r};if(this.G.collision.clear(p,q))o.push({x:q.x,z:q.z,y:p.y,yaw:a+Math.PI})}return o}
  /** No police interest (remote places, bribed precinct) for the rest of the phase. */
  quiet(){this.loop(()=>{const q=this.G.police;if(q&&(q.stars>0||q.heat>0))q.clear?.()})}
  _routeTo(a,b){return roadRoute(this.G,a.x,a.z,b.x,b.z)}
  dist(p){return flat(this.G.player.pos,p)}
  has(model){return !!this.G.vehicles.models?.[model]}
  hour(h){const d=this.G.state.d;d.time=h}
  /* ---------- spawning ---------- */
  _veh(model,p,o={}){const G=this.G;G.traffic?.clear?.(p.x,p.z,o.clear??6);const v=G.vehicles.spawn(this.has(model)?model:'sedan',p.x,p.z,p.yaw||0,{persistent:true,role:'mission',...o});if(!v)throw Error('Fahrzeug '+model+' nicht verfügbar');v._isVeh=true;v._mission=true;if(o.locked!==undefined)v.locked=!!o.locked;if(p.y!==undefined&&v.pos){v.pos.y=p.y}this.ents.add(v);return v}
  /** Named vehicle; survives phases, re-created after a retry. */
  car(name,model,p,o){let v=this.named[name];if(v&&!v.wrecked&&this.G.vehicles.list.includes(v))return v;v=this.named[name]=this._veh(model,typeof p==='function'?p():p,o);return v}
  _act(o){const G=this.G;const a=G.actors.spawn({kind:'npc',health:100,...o});a._mission=true;this.ents.add(a);if(o.weapon&&o.weapon!=='fists')a.model?.hold?.(o.weapon);return a}
  /** Story character. */
  npc(id,p,o={}){const n='npc_'+id;let a=this.named[n];if(a&&!a.dead&&this.G.actors.list.includes(a))return a;const key=CAST[id]?id:id.replace(/\d+$/,''),c=CAST[key]||{};if(this.host.contact&&this.host.contact.id===id&&this.host.contact.actor){a=this.host.contact.actor;this.host.contact=null;this.ents.add(a);if(o.move){a.pos.x=p.x;a.pos.z=p.z}}else{const q=p.exact?p:this.free(p);a=this._act({kind:'npc',look:c.look||this.G.characters.randomLook(this.G.city.districtAt(p.x,p.z),undefined,o.role||'civ'),x:q.x,z:q.z,y:p.y,yaw:p.yaw||0,health:o.health||400,faction:'friend',weapon:o.weapon})}
    a.invulnerable=o.health===undefined;a._friend=true;a._cast=key;a.brain=o.brain||null;return this.named[n]=a}
  follow(a,o={}){a.brain=new Follower(this.G,{foes:()=>this.foes(),...o});return a}
  foes(){const l=[];for(const e of this.ents)if(e._foe&&!e.dead&&e.brain&&e.brain.hot!==false)l.push(e);return l}
  foe(p,o={}){const G=this.G,q=p.exact?p:this.free(p);const a=this._act({kind:o.kind||'gang',role:o.role||'gang',look:o.look||G.characters.randomLook(o.district||'gosse',o.sex,o.role||'gang'),x:q.x,z:q.z,y:p.y,yaw:p.yaw||0,health:o.health||70,armor:o.armor||0,weapon:o.weapon||'fists',faction:o.faction||'kartell'});a.maxHealth=a.health;a._foe=true;
    a.brain=new Fighter(G,{hostile:o.hostile!==false,acc:o.acc,see:o.see,patrol:o.patrol,range:o.range,targets:o.targets||(()=>[G.player,...this.friends()]),onSpot:o.onSpot});return a}
  friends(){const l=[];for(const e of this.ents)if(e._friend&&!e._foe&&!e._isVeh&&!e.dead&&!e.invulnerable&&!e.vehicle)l.push(e);return l}
  foesAt(p,n,o={},r=5){return this.ring(p,n,r,o.a0||.4).map((q,i)=>this.foe(q,{...o,weapon:Array.isArray(o.weapon)?o.weapon[i%o.weapon.length]:o.weapon}))}
  alarm(){for(const e of this.ents)if(e._foe&&e.brain?.alert)e.brain.alert()}
  /** Vehicle with an AI crew. mode chase: hunts the player; otherwise follows points. */
  crewCar(model,p,o={}){const G=this.G,v=this._veh(model,p,{paint:o.paint,clear:8});const crew=[];const n=o.crew??1;for(let i=0;i<n;i++){const a=o.friend?this._act({kind:'npc',look:G.characters.randomLook('gosse',undefined,'worker'),x:p.x+2,z:p.z+2,health:100,faction:'friend'}):this.foe({x:p.x+2+i,z:p.z+2},{weapon:o.weapon||'pistol',health:o.health||70,role:o.role,acc:o.acc});if(o.friend)a._friend=false;a.sitIn(v,i);crew.push(a)}
    v.engineOn=true;v.locked=!!o.locked;const d=new Driver(G,v,{speed:o.speed||17,ram:o.ram,dodge:o.dodge,target:o.chase?()=>{const t=o.chase===true?G.player:o.chase;return t.vehicle?t.vehicle.pos:t.pos}:null,keep:o.keep,targetSpeed:()=>G.player.vehicle?G.player.vehicle.speed:0,loop:o.loop,endR:o.endR,patience:o.patience});if(o.to)d.to(o.to.x,o.to.z);if(o.pts){d.pts=o.pts}
    this.drivers.add(d);const u={v,crew,d,out:false};v._crew=u;
    if(o.chase){let shot=1;this.loop(dt=>{if(this.cine||v.wrecked)return;const pv=G.player.vehicle,q=pv?pv.pos:G.player.pos,D=flat(v.pos,q);
        if(!u.out&&(!pv||Math.abs(pv.speed)<2)&&D<20&&Math.abs(v.speed)<5){u.out=true;d.stop=true;for(const a of crew)if(!a.dead){a.leaveVehicle?.();a.brain?.alert?.()}}
        else if(u.out&&pv&&Math.abs(pv.speed)>6&&D>28){u.out=false;d.stop=false;for(let i=0;i<crew.length;i++)if(!crew[i].dead&&flat(crew[i].pos,v.pos)<25)crew[i].sitIn(v,crew.slice(0,i).filter(c=>!c.dead).length)}
        if(D>170&&!u.out){const s=this.behind(75);if(s){place(G,v,s.x,s.z,s.yaw);d.repath=0}}
        shot-=dt;if(!u.out&&crew[1]&&!crew[1].dead&&D<26&&shot<=0){shot=.55+Math.random()*.5;const P=new THREE.Vector3(q.x+(Math.random()-.5)*2.4,q.y+.8,q.z+(Math.random()-.5)*2.4);try{crew[1].aiming=true;G.combat.fire(crew[1],P)}catch{}}})}
    return u}
  /** Road point roughly d metres behind the player, out of view. */
  behind(d){const r=this._along(-d);if(r)return r;const p=this.G.player,v=p.vehicle,q=v?v.pos:p.pos,y=v?v.yaw:p.yaw;return this.lane(q.x-Math.sin(y)*d,q.z-Math.cos(y)*d,y)}
  ahead(d){const r=this._along(d,true);if(r)return r;const p=this.G.player,v=p.vehicle,q=v?v.pos:p.pos,y=v?v.yaw:p.yaw;return this.lane(q.x+Math.sin(y)*d,q.z+Math.cos(y)*d,y+Math.PI)}
  /** Static prop from an asset pack (visual only unless solid). */
  prop(pack,name,p,o={}){const g=this.G.assets.geo(pack,name);if(!g)return null;if(!Run.pm)Run.pm=new THREE.MeshLambertMaterial({vertexColors:true});const m=new THREE.Mesh(g,Run.pm);m.position.set(p.x,p.y??this.G.collision.floorAt(p.x,p.z),p.z);m.rotation.y=p.yaw||0;o.scale&&m.scale.setScalar(o.scale);m.castShadow=true;this.G.scene.add(m);this.meshes.add(m);
    if(o.solid){const s=this.G.assets.meta[pack][name].size,id=this.G.collision.add({x:p.x,z:p.z,hx:s[0]/2,hz:s[2]/2,y0:m.position.y-1,y1:m.position.y+s[1],yaw:p.yaw||0,tag:'mission'});this.offs.push(()=>this.G.collision.remove(id))}return m}
  dropMesh(m){if(!m)return;m.removeFromParent();this.meshes.delete(m)}
  /** Glowing briefcase used for all pick-ups. */
  _case(p,color=GOLD){boxG=boxG||new THREE.BoxGeometry(.5,.34,.16);const m=new THREE.Mesh(boxG,new THREE.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.35}));m.position.set(p.x,(p.y??this.G.collision.floorAt(p.x,p.z))+.7,p.z);m.userData.own=true;this.G.scene.add(m);this.meshes.add(m);return m}
  /* ---------- UI ---------- */
  obj(t){this.objText=t;this.G.ui.objective?.(t)}
  mark(p,o={}){const id=this.G.ui.marker?.({x:p.x,y:p.y??this.G.collision.groundAt(p.x,p.z),z:p.z,color:o.color||GOLD,label:o.label||'',blip:o.blip??true,world:o.world??true,r:o.r||1.5,run:true});const m={id,p,route:o.route!==false};this.marks.add(m);if(m.route)this.G.ui.setRoute?.({x:p.x,z:p.z});return m}
  move(m,p){if(!m)return;m.p=p;this.G.ui.updateMarker?.(m.id,{x:p.x,y:p.y??0,z:p.z});if(m.route&&(!m.rt||this.t-m.rt>2)){m.rt=this.t;this.G.ui.setRoute?.({x:p.x,z:p.z})}}
  unmark(m){if(!m||!this.marks.delete(m))return;this.G.ui.removeMarker?.(m.id);if(m.route)this.G.ui.setRoute?.(null)}
  toast(t,o){this.G.ui.toast?.(t,o)}
  /** Radio chatter while playing – never blocks. */
  chat(...l){this.subs.push(...l);return this}
  timer(s,label='Zeit'){this.timeLeft=s;this.timeLabel=label;this._ts=null;if(s===null)this.G.ui.timer?.(null)}
  addTime(s){if(this.timeLeft!==null){this.timeLeft+=s;this.toast('+'+s+' Sekunden')}}
  sfx(n,o){this.G.audio?.play?.(n,o)}
  async fade(b,s=.4){await this.ext(this.G.ui.fade?.(b,s),s+1)}
  /* ---------- cutscenes ---------- */
  _cineBegin(){if(this.cine++)return;const G=this.G;this.skip=false;G.input.lock();try{G.player.control?.(false)}catch{}G.player.invulnerable=true;const el=this.bars=document.createElement('div');el.style.cssText='position:absolute;inset:0;pointer-events:none';
    el.innerHTML='<i style="position:absolute;left:0;right:0;top:0;height:9%;background:#000;transform:translateY(-100%);transition:transform .35s"></i><i style="position:absolute;left:0;right:0;bottom:0;height:9%;background:#000;transform:translateY(100%);transition:transform .35s"></i>';
    const b=document.createElement('button');b.className='mission-skip';b.textContent='Überspringen ▸▸';b.setAttribute('aria-label','Szene überspringen');b.style.cssText='position:absolute;right:calc(10px + env(safe-area-inset-right));top:calc(6px + env(safe-area-inset-top));min-height:44px;padding:0 16px;border:0;border-radius:22px;background:rgba(12,13,16,.72);color:var(--ink,#f3efe6);font:600 14px var(--body,system-ui);pointer-events:auto;z-index:41';b.onclick=()=>this.skipScene();el.append(b);this.skipBtn=b;this._skl=e=>{if(this.cine&&e.target.closest?.('.skip'))this.skip=true};G.uiRoot.addEventListener('click',this._skl,true);G.uiRoot.prepend(el);
    requestAnimationFrame(()=>{for(const i of el.querySelectorAll('i'))i.style.transform='none'});G.uiRoot.classList.add('cine')}
  _cineEnd(){this.cine=0;const G=this.G;G.input.unlock();try{G.player.control?.(true)}catch{}G.player.invulnerable=false;G.camera.release?.();G.uiRoot.classList.remove('cine');this.bars?.remove();this.bars=null;if(this._skl){G.uiRoot.removeEventListener('click',this._skl,true);this._skl=null}}
  skipScene(){this.skip=true;this.G.ui.closeDialog?.();}
  p3(p,h=0){const y=p.y??this.G.collision.groundAt(p.x,p.z);return new THREE.Vector3(p.x,y+h,p.z)}
  /** Camera cut: from (x,z,h above ground) looking at (x,z,h). */
  cam(a,b,o={}){try{const r=this.G.camera.cut?.({pos:this.p3(a,a.h??1.6),look:this.p3(b,b.h??1.4),fov:o.fov||45,dur:o.dur||0,ease:o.ease});return r}catch(e){console.warn(e)}}
  /** Over-the-shoulder framing on actor a as seen from b. */
  ots(a,b,k=1){const A=a.pos,B=b.pos,dx=B.x-A.x,dz=B.z-A.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;const d=Math.min(l+1.1,3.2);let cx=A.x+ux*d-uz*.75*k,cz=A.z+uz*d+ux*.75*k;
    const y=A.y+1.62;const from=new THREE.Vector3(cx,y+.12,cz);const h=this.G.collision.raycast(A.x,y,A.z,(cx-A.x)/d,0,(cz-A.z)/d,d);if(h&&h.t<d){const q=Math.max(1,h.t-.3)/d;from.x=A.x+(cx-A.x)*q;from.z=A.z+(cz-A.z)*q}
    this.G.camera.cut?.({pos:from,look:new THREE.Vector3(A.x,y-.08,A.z),fov:38,dur:0})}
  /** Scene list items: ['who','text',mood?] | {cam:[a,b,opts]} | {do:fn} | {wait:s} | {ots:[actor,actor]} | {ask:key,of:[{id,label,say,re:[lines],fn}]}.
   *  Fully skippable. o.with = conversation partner: the director picks the shots, a {cam} then only holds for the next line. */
  async talk(items,o={}){this.chk();const G=this.G;this._cineBegin();const st={type:'dialog'};this.steps.add(st);const W=o.with,p=G.player;this.talkW=W||null;const dir=this.dir=new Director(this,W||null);if(!W||o.fixed)dir.hold=1e9;
    const faces=()=>[p,W,...Object.values(this.named)].map(a=>a&&a.model&&a.model.face).filter(Boolean),off=G.bus.on('dialogLine',l=>{for(const f of faces()){f.hush();f.look(0,0)}this._voice(l,Math.max(.7,l.text.length*.062));dir.line(l)}),tick=this.loop(dt=>dir.update(dt)),rest=()=>{off();tick();dir.done();for(const f of faces()){f.hush();f.mood('neutral');f.look(null)}this.talkW=null};this.offs.push(off);
   try{
    if(W){W.move?.(0,0);p.move?.(0,0);if(!o.fixed)this._meet(p,W);dir.quiet(W);const y=Math.atan2(p.pos.x-W.pos.x,p.pos.z-W.pos.z);W.yaw=y;W.face?.(y);p.yaw=y+Math.PI;p.face?.(y+Math.PI)}
    const list=[...items];for(let ii=0;ii<list.length;ii++){const it=list[ii];this.chk();if(Array.isArray(it)){if(this.skip)continue;const grp=[it];while(Array.isArray(list[ii+1]))grp.push(list[++ii]);
        let d=false;Promise.resolve(G.ui.dialog?.(grp.map(line))).then(()=>d=true,()=>d=true);const e=this.t+Math.max(14,grp.reduce((a,l)=>a+l[1].length*.16+4,0));await this.until(()=>d||this.skip||this.t>e);if(!d&&(this.skip||this.t>e))G.ui.closeDialog?.()}
      else if(it.ask){const q=await this._ask(it);list.splice(ii+1,0,...(q.say?[['mika',q.say]]:[]),...(q.re||[]))}
      else if(it.cam){if(!this.skip){this.cam(...it.cam);if(W&&!o.fixed)dir.hold=1}}else if(it.ots)this.skip||this.ots(...it.ots);else if(it.do)await it.do(this);
      else if(it.wait){const e=this.t+it.wait;await this.until(()=>this.skip||this.t>=e)}}
    }finally{rest()}
    this.steps.delete(st);if(!o.hold){this._cineEnd()}else this.cine=1}
  /** Conversations happen at arm's length: somebody too far away or too close is put in front of the partner (behind the cut, so nobody sees it). */
  _meet(p,W){const C=this.G.collision,d=flat(p.pos,W.pos);if(p.vehicle||W.vehicle||p.sitting||d>1.1&&d<2.7&&Math.abs(p.pos.y-W.pos.y)<.5)return;const a0=d<40&&d>.3?Math.atan2(p.pos.x-W.pos.x,p.pos.z-W.pos.z):W.yaw;
    for(const da of [0,.5,-.5,1,-1,1.6,-1.6,2.3,-2.3,3.1]){const a=a0+da,s=Math.sin(a),c=Math.cos(a),x=W.pos.x+s*1.6,z=W.pos.z+c*1.6,h=C.raycast(W.pos.x,W.pos.y+1,W.pos.z,s,0,c,2.1),y=C.floorAt(x,z,W.pos.y+.6);
      if(h&&h.t<2.05||Math.abs(y-W.pos.y)>.35||this.G.actors.list.some(q=>q!==p&&q!==W&&!q.removed&&Math.hypot(q.pos.x-x,q.pos.z-z)<.6))continue;p.pos.set(x,W.pos.y+Math.max(0,y-W.pos.y),z);p.vel?.set?.(0,0,0);return}}
  /** The player picks an answer. It is stored in the savegame (see said) and may change pay or later lines. */
  async _ask(it){const st={type:'choice',items:it.of.map(i=>i.id)};this.steps.add(st);const id=await this.ext(Promise.race([Promise.resolve(this.G.ui.choose?.(it.of)),new Promise(ok=>st.solve=ok)]),600);this.steps.delete(st);this.G.ui.closeChoose?.();
    const q=it.of.find(i=>i.id===id)||it.of[0],F=this.G.state.d.flags;(F.said=F.said||{})[it.ask]=q.id;q.fn?.(this);return q}
  said(key){return this.G.state.d.flags.said?.[key]||null}
  /** more (or less) pay than agreed */
  extra(cash=0,rep=0){const e=this.data.extra=this.data.extra||{cash:0,rep:0};e.cash+=cash;e.rep+=rep}
  endScene(){if(this.cine)this._cineEnd()}
  async choice(title,sub,items){this.chk();const st={type:'choice',items:items.map(i=>i.id),pick:null};this.steps.add(st);let r=null;for(let k=0;k<4&&!r;k++){r=await this.ext(Promise.race([Promise.resolve(this.G.ui.menu?.({title,subtitle:sub,items,wide:true})),new Promise(ok=>st.solve=ok)]),600);if(!r)await this.wait(.3)}
    this.steps.delete(st);this.G.ui.closeMenu?.();return r||items[0].id}
  /* ---------- steps ---------- */
  _step(s){this.steps.add(s);return()=>this.steps.delete(s)}
  /** Reach a point. o:{r,text,v (this vehicle),car (any vehicle),foot,stop,label,route,air} */
  async goto(p,o={}){const G=this.G,r=o.r||(o.v||o.car?6:2.6);if(o.text)this.obj(o.text);let tm=null,vm=null;const main=()=>{this.unmark(vm);vm=null;if(!tm)tm=this.mark(p,{r,label:o.label,color:o.color,route:o.route});if(o.text)this.obj(o.text)};const back=()=>{this.unmark(tm);tm=null;if(!vm){vm=this.mark(o.v.pos,{color:BLUE,label:'Einsteigen',r:2,world:false});this.obj(o.back||'Steig wieder ein.')}else this.move(vm,o.v.pos)};
    const end=this._step({type:'goto',p,r,v:o.v,car:o.car,foot:o.foot,stop:o.stop});const pl=G.player;
    if(o.v)this._board(o.v);
    await this.until(()=>{const v=pl.vehicle;if(o.v&&v!==o.v){back();return false}if(!tm)main();
      const q=v?v.pos:pl.pos;if(pl.pos.x>2400&&p.x<2400)return false;if(Math.hypot(q.x-p.x,q.z-p.z)>r)return false;if(o.car&&!v||o.foot&&v)return false;if(p.y!==undefined&&!o.air&&Math.abs(q.y-p.y)>4)return false;if(o.stop&&v&&Math.abs(v.speed)>3)return false;if(o.land&&q.y-G.collision.floorAt(q.x,q.z)>3)return false;return true});
    this.unmark(tm);this.unmark(vm);end()}
  /** Extra "Einsteigen" interaction so boats, helicopters and trucks can always be entered. */
  _board(v){if(v._bid&&this.points.has(v._bid))return;const o={run:true,x:v.pos.x,z:v.pos.z,y:undefined,r:v.model==='boat'?12:6.5,label:'Einsteigen',when:()=>!v.wrecked&&!this.dead&&!G.player.vehicle&&v._force,fn:()=>{v.locked=false;G.player.enterVehicle(v,0)}};const G=this.G;v._bid=G.interact.add(o);this.points.add(v._bid);this.loop(()=>{o.x=v.pos.x;o.z=v.pos.z;o.y=G.player.pos.y})}
  /** Get into a specific vehicle. */
  async getIn(v,text,o={}){const G=this.G;if(text)this.obj(text);if(o.force)v._force=true;this._board(v);const m=this.mark(v.pos,{color:BLUE,label:o.label||'Einsteigen',r:2.2,world:o.world??true});const end=this._step({type:'getIn',v});let last=0;await this.until(()=>{if(this.t-last>.25){last=this.t;this.move(m,v.pos)}return G.player.vehicle===v});this.unmark(m);end()}
  /** Fail when the vehicle is destroyed / the actor dies / is lost. */
  protect(e,why){e.guarded=true;return this.guard(()=>{if(e._isVeh)return(e.wrecked||e.health<=0||!this.G.vehicles.list.includes(e))&&why;return(e.dead||!this.G.actors.list.includes(e))&&why})}
  /** Fail if vehicle condition drops below pct. Shows the condition as a bar. */
  fragile(v,pct,label='Zustand'){let s=-1;v.guarded=true;const max=v.maxHealth||1000;return this.guard(()=>{const h=clamp(v.health/max);const q=Math.round(clamp((h-pct)/(1-pct))*20);if(q!==s){s=q;this.G.ui.progress?.(label,q/20)}if(v.wrecked||h<=pct)return'Zu stark beschädigt'})}
  async enter(b,text){const G=this.G,I=G.interiors;const is=()=>{const c=I?.current;return c&&((c.building||c)===b||(c.building||c).id===b.id)};if(is())return I.current;const p=this.door(b,1);this.obj(text||b.name+' betreten.');const m=this.mark(p,{r:1.4});const end=this._step({type:'enter',b});let w=0,tried=0;
    await this.until(dt=>{if(is())return true;if(!G.player.vehicle&&this.dist(p)<2.2){w+=dt;if(w>7&&!tried){tried=1;try{Promise.resolve(I?.enter?.(b)).catch(()=>{})}catch{}}if(w>14)return true}else{w=0;tried=0}return false});this.unmark(m);end();await this.wait(.6);return I?.current}
  async leave(text='Geh wieder raus.'){const G=this.G;if(!G.interiors?.current)return;this.obj(text);const end=this._step({type:'leave'});await this.until(()=>!G.interiors.current);end();await this.wait(.3)}
  /** Named interior anchor with fallback to the player position. */
  point(name,i=0){const c=this.G.interiors?.current;let q=c&&(c.points||{})[name];if(Array.isArray(q))q=q[i%q.length];const p=this.G.player.pos;return finite(q)?{x:q.x,z:q.z,y:q.y??p.y,yaw:q.yaw||0}:null}
  /** Stand at a point and press the button; hold>0 = takes time with a progress bar (cancelled by walking away). */
  async use(p,label,o={}){const G=this.G;if(o.text)this.obj(o.text);const m=this.mark(p,{r:o.mr||1.2,label:o.mlabel,color:o.color,world:o.world});const s={type:'use',p,label,go:false};const end=this._step(s);let on=false,t=0;const add=()=>{s.id=G.interact.add({run:true,x:p.x,z:p.z,y:p.y,r:o.r||2,label,vehicle:!!o.vehicle,when:()=>!on&&!this.cine&&(!o.when||o.when()),fn:()=>{on=true;t=0;if(o.anim!==false&&!G.player.vehicle)G.player.play?.('Interact',{upper:true});o.start?.()}});this.points.add(s.id)};add();let an=0;
    await this.until(dt=>{if(!on)return false;if(!o.hold)return true;if(this.dist(p)>(o.r||2)+.8){on=false;G.ui.progress?.(null,null);return false}t+=dt;an+=dt;if(an>1.4){an=0;G.player.play?.('Interact',{upper:true})}G.ui.progress?.(o.plabel||label,clamp(t/o.hold));return t>=o.hold});
    G.interact.remove(s.id);this.points.delete(s.id);if(o.hold)G.ui.progress?.(null,null);this.unmark(m);end()}
  /** Kill or knock out all targets. */
  async eliminate(list,text,o={}){const G=this.G;const all=[...list];const ms=new Map();for(const a of all)ms.set(a,this.mark(a.pos,{color:RED,world:false,label:'',route:false}));const end=this._step({type:'eliminate',list:all});let n=-1,lt=0,far=0;
    await this.until(dt=>{let left=0,near=1e9;const upd=this.t-lt>.2;if(upd)lt=this.t;for(const a of all){
      if(upd&&!a._isVeh&&!a.dead&&!a.vehicle&&a.pos.x<2400&&a.pos.y<G.city.SEA+.2&&G.player.pos.x<2400){a._wet=(a._wet||0)+1;if(a._wet>15){a._wet=0;const s=G.city.sidewalkNear(G.player.pos.x,G.player.pos.z,14,30);if(s){a.pos.x=s.x;a.pos.z=s.z;a.pos.y=G.collision.groundAt(s.x,s.z)+.1}}} /* fell into the river: back ashore */
      const gone=a._isVeh?(a.wrecked||a.health<=0||!G.vehicles.list.includes(a)):(a.dead||!G.actors.list.includes(a)||a.pos.y<-25);if(gone){if(ms.has(a)){this.unmark(ms.get(a));ms.delete(a)}continue}left++;const d=this.dist(a.pos);if(d<near)near=d;if(upd)this.move(ms.get(a),a.pos)}
      if(left!==n){n=left;far=0;if(text)this.obj(text+(all.length>1?' ('+(all.length-left)+'/'+all.length+')':''))}
      // nobody reachable for a long time -> bring the rest back into play
      if(near>95&&!o.noPull){far+=dt;if(far>45){far=0;for(const a of all)if(!a._isVeh&&!a.dead&&!a.vehicle){const s=G.city.sidewalkNear(G.player.pos.x,G.player.pos.z,22,38);if(s&&G.player.pos.x<2400){a.pos.x=s.x;a.pos.z=s.z;a.pos.y=G.collision.groundAt(s.x,s.z)+.2}}}}else far=0;
      return left<=(o.leave||0)});for(const m of ms.values())this.unmark(m);end()}
  /** Waves around a point. waves:[()=>actor[]] */
  async waves(list,text,gap=3){for(let i=0;i<list.length;i++){const l=list[i]();G_note(this,list.length>1?'Welle '+(i+1)+' von '+list.length:null);await this.eliminate(l,text);if(i<list.length-1)await this.wait(gap)}}
  /** Walk/drive over pick-ups. pts [{x,z,y?,label}] */
  async collect(pts,text,o={}){const L=pts.map(p=>({p,mesh:o.prop&&this.prop(o.prop[0],o.prop[1],p)||this._case(p,o.color),m:this.mark(p,{r:o.r||1.2,color:o.color||GREEN,route:pts.length===1,world:o.world??false}),got:false}));const s={type:'collect',pts:L};const end=this._step(s);let n=-1;const G=this.G;
    await this.until(()=>{let left=0;const q=G.player.vehicle?G.player.vehicle.pos:G.player.pos;for(const l of L){if(l.got)continue;l.mesh.rotation.y=this.t*2;if(Math.hypot(q.x-l.p.x,q.z-l.p.z)<(o.r||1.6)&&Math.abs(q.y-(l.p.y??q.y))<4){l.got=true;this.dropMesh(l.mesh);this.unmark(l.m);this.sfx('pickup');o.on?.(l.p)}else left++}if(left!==n){n=left;this.obj(text+(L.length>1?' ('+(L.length-left)+'/'+L.length+')':''));if(L.length>1){const nx=L.filter(l=>!l.got).sort((a,b)=>this.dist(a.p)-this.dist(b.p))[0];G.ui.setRoute?.(nx?{x:nx.p.x,z:nx.p.z}:null)}}return!left});end()}
  /** Follow a driving vehicle unnoticed. unit from crewCar. */
  async tail(u,text,o={}){const G=this.G,ez=G.missions?.ease||0,min=(o.min||13)-ez,max=(o.max||85)*(1+.25*ez);const m=this.mark(u.v.pos,{color:GOLD,world:false,route:false,label:'Ziel'});let heat=0,lost=0,last=0,warn=0;this.obj(text);const end=this._step({type:'tail',u,min,max});
    await this.until(dt=>{const d=this.dist(u.v.pos);if(this.t-last>.2){last=this.t;this.move(m,u.v.pos)}
      u.d.mult=(d>max*.8?.4:d>max*.6?.65:d>max*.45?.85:1)*(1-.07*ez);                       // the target dawdles when the player falls behind
      if(d<min)heat+=dt*(G.input.is?.('horn')?3:1);else heat=Math.max(0,heat-dt*.5);if(d>max)lost+=dt;else lost=Math.max(0,lost-dt*2);
      if(d<min&&this.t-warn>4){warn=this.t;this.toast('Zu nah! Lass dich zurückfallen.',{kind:'warn'})}else if(d>max&&this.t-warn>4){warn=this.t;this.toast('Du verlierst den Wagen!',{kind:'warn'})}
      G.ui.progress?.('Verdacht',clamp(heat/(6+2*ez)));if(heat>6+2*ez){this.fail('Du wurdest bemerkt');return false}if(lost>18){this.fail('Zielfahrzeug verloren');return false}if(u.v.wrecked){this.fail('Das Zielfahrzeug ist zerstört');return false}
      return u.d.done});G.ui.progress?.(null,null);this.unmark(m);end()}
  /** Chase and stop a vehicle: wreck it below pct or kill the driver. */
  async hunt(u,text,o={}){const G=this.G,m=this.mark(u.v.pos,{color:RED,world:false,label:'Ziel'}),max=u.v.maxHealth||1000;let lost=0,last=0,slow=0;this.obj(text);const end=this._step({type:'hunt',u});
    await this.until(dt=>{const d=this.dist(u.v.pos);if(this.t-last>.2){last=this.t;this.move(m,u.v.pos)}u.d.mult=d>130?.45:d>70?.7:d<18?1.12:1;if(u.d.done&&!u.d.o.target){const n=G.city.nodes[Math.floor(Math.random()*G.city.core.nodes.length)];u.d.to(n.x,n.z)}
      if(d>(o.max||230)*(1+.25*(G.missions?.ease||0)))lost+=dt;else lost=0;if(lost>9){this.fail('Ziel verloren');return false}const h=clamp((u.v.health/max-(o.pct??.45))/(1-(o.pct??.45)));G.ui.progress?.(o.label||'Fluchtwagen',h);
      if(Math.abs(u.v.speed)<1.5&&d<9)slow+=dt;else slow=0;return h<=0||u.v.wrecked||u.crew[0]&&u.crew[0].dead||slow>2.5});
    G.ui.progress?.(null,null);u.d.stop=true;this.unmark(m);end()}
  /** Run after someone on foot. */
  async footChase(a,pts,text,o={}){const G=this.G;a.brain=new Runner(G,pts,o);a.brain.ease=G.missions?.ease||0;const m=this.mark(a.pos,{color:RED,world:false,label:'Ziel'});this.obj(text);let last=0,lost=0;const end=this._step({type:'footChase',a});
    const r=await this.until(dt=>{const d=this.dist(a.pos);if(this.t-last>.2){last=this.t;this.move(m,a.pos)}if(a.dead||a.downUntil>G.time)return'down';if(d<1.9)return'caught';if(a.brain.arrived){this.fail('Entwischt');return false}if(d>75)lost+=dt;else lost=0;if(lost>8){this.fail('Entwischt');return false}return false});this.unmark(m);end();a.brain=null;a.move?.(0,0);return r}
  /** Escape the police. */
  async loseCops(text='Häng die Polizei ab.',o={}){const G=this.G;if(o.stars)G.police.setStars?.(Math.max(G.police.stars||0,o.stars));if(!(G.police.stars>0))return;this.obj(text);const end=this._step({type:'cops'});// a long chase wears the police down: no endless hunt because every stolen car adds stars
    let next=this.t+110-20*(G.missions?.ease||0);const e=this.t+300;await this.until(()=>{if(this.t>next&&G.police.stars>0){next=this.t+28;const n=G.police.stars-1;if(n)G.police.setStars(n,{reason:'evade'});else G.police.clear?.();this.toast(n?'Der Funk verliert deine Spur.':'Abgehängt!',{kind:'good'})}return!(G.police.stars>0)||this.t>e});if(G.police.stars>0)G.police.clear?.();end()}
  /** Outrun mission pursuers (crewCar units): dead, wrecked or left behind. */
  async shake(units,text='Schüttle die Verfolger ab.',o={}){const G=this.G;const L=units.map(u=>({u,m:this.mark(u.v.pos,{color:RED,world:false,route:false}),far:0}));let n=-1,last=0;const t0=this.t;const end=this._step({type:'shake',units});
    await this.until(dt=>{let left=0;const up=this.t-last>.2;if(up)last=this.t;for(const l of L){if(l.done)continue;const u=l.u;const dead=u.v.wrecked||u.v.health<250||u.crew.every(c=>c.dead);if(this.dist(u.v.pos)>(o.dist||85))l.far+=dt;else l.far=0;if(dead||l.far>5||this.t-t0>(o.max||110)){l.done=true;u.d.stop=true;u.lost=true;this.drivers.delete(u.d);u.v.controls&&(u.v.controls.throttle=0);this.unmark(l.m);continue}left++;if(up)this.move(l.m,u.v.pos)}if(left!==n){n=left;this.obj(text+(L.length>1?' ('+(L.length-left)+'/'+L.length+')':''))}return!left});end()}
  /** Checkpoint race. racers: [{model,paint,speed}] ; must finish within the first `need`. */
  async race(pts,racers,o={}){const G=this.G,pl=G.player,need=o.need||1;const me={i:0};const full=[];const units=racers;for(let i=0;i<pts.length;i++){const a=i?pts[i-1]:pl.vehicle.pos,r=roadRoute(G,a.x,a.z,pts[i].x,pts[i].z);full.push(...r.slice(i?1:0).map(q=>({...q,cp:i})))}
    for(const u of units){u.d.pts=full;u.d.i=0;u.d.done=false;u.base=u.d.speed;u.d.stop=false}
    let m=this.mark(pts[0],{r:9,label:'1/'+pts.length});const st={type:'race',pts,me,units};const end=this._step(st);let ui=0,off=0;const V=pl.vehicle;
    const prog=(i,pos)=>i*1000-Math.min(900,flat(pos,pts[Math.min(i,pts.length-1)]));
    await this.until(dt=>{if(pl.vehicle!==V){off+=dt;this.obj('Zurück ins Auto! '+Math.ceil(12-off));if(off>12){this.fail('Rennen aufgegeben');return false}return false}off=0;
      if(flat(V.pos,pts[me.i])<13){me.i++;this.sfx('ui_tap');this.unmark(m);if(me.i<pts.length)m=this.mark(pts[me.i],{r:9,label:(me.i+1)+'/'+pts.length,color:me.i===pts.length-1?GREEN:GOLD})}
      const mp=me.i>=pts.length?1e9:prog(me.i,V.pos);let pos=1,fin=0;for(const u of units){const c=u.d.done?pts.length:(u.d.pts[u.d.i]||{cp:pts.length}).cp;const up=u.d.done?1e8:prog(c,u.v.pos);if(up>mp)pos++;if(u.d.done)fin++;const gap=up-mp;u.d.mult=gap>90?.78:gap>25?.92:gap<-140?1.22:gap<-40?1.1:1}
      if((ui-=dt)<=0){ui=.25;this.obj('Platz '+pos+' von '+(units.length+1)+' · Checkpoint '+Math.min(me.i+1,pts.length)+'/'+pts.length)}
      if(me.i>=pts.length){me.pos=fin+1;if(me.pos>need){this.fail('Nur Platz '+me.pos);return false}return true}if(fin>=units.length&&units.length){this.fail('Letzter Platz');return false}return false});this.unmark(m);end();return me.pos}
  /** Give the player a weapon plus at least `ammo` rounds (story missions never leave the player unarmed). */
  arm(id,ammo){const c=this.G.combat;try{const have=Number(c.ammo?.(id))||0;if(!this.G.state.d.weapons[id]||have<ammo)c.give?.(id,Math.max(1,ammo-(have>0?have:0)))}catch(e){console.warn(e)}}
  burst(p,size=3){this.G.fx.explosion?.(this.p3(p,.8),size);this.sfx('explosion',{pos:this.p3(p)});this.G.camera.shake?.(.5)}
  /** Hand over to the heist module and wait for its result. Falls back to a compact robbery when it is unavailable. */
  async heist(id,text){const G=this.G,H=G.heists;const b=G.city.buildings[id];this.obj(text||'Zieh das Ding durch.');let ok=null;const n0=G.state.d.stats.heists;const yes=()=>{ok=true},no=e=>{ok=ok||(e&&e.reason?String(e.reason):'Der Überfall ist gescheitert')};for(const e of ['heistPass','heistDone','heistComplete','heistSuccess'])this.on(e,yes);for(const e of ['heistFail','heistFailed','heistAbort'])this.on(e,no);
    this.inHeist=true;let r;try{r=H?.start?.(id,{mission:this.def.id})}catch(e){console.warn(e)}
    this.offs.push(()=>{if(this.inHeist&&H?.active){this.inHeist=false;try{H.abort()}catch(e){console.warn(e)}}}); /* mission over: the raid must not stay open and block everything else */
    const end=this._step({type:'heist',b});await this.wait(1.5);
    if(!H?.active&&ok===null&&!(r&&r.then)){ // no heist module: simple stand-alone version
      this.inHeist=false;await this.enter(b,b.name+' überfallen.');G.police.crime?.('bank_robbery',{pos:G.player.pos});await this.use(this.point('vault')||this.point('counter')||{...G.player.pos},'Geld einpacken',{hold:12,text:'Pack ein, was reinpasst.'});await this.leave('Raus hier!');await this.loseCops(undefined,{stars:3});ok=true}
    else{let idle=0;await this.until(dt=>{if(G.state.d.stats.heists>n0)ok=ok||true;if(ok!==null)return true;if(!H.active){idle+=dt;if(idle>4){ok='Der Überfall ist gescheitert';return true}}else idle=0;return false})}
    end();this.inHeist=false;if(ok!==true){this.fail(ok);await this.wait(1)}}
}
function G_note(m,t){if(t)m.G.ui.banner?m.G.ui.toast?.(t):0}
export {GOLD,RED,BLUE,GREEN,Fighter,Follower,Runner,Driver,roadRoute,flat,place};
