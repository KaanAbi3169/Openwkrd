// Shared toolbox for heists + activities: guarded calls into other modules, scopes (auto clean-up), start spots,
// NPC brains (hostile / companion / walker) and a road-following autopilot. One instance per game: kit(G).
import {clamp,wrap,yawTo,angDamp,money} from '../core/util.js';

export function kit(G){
 if(G._heistKit)return G._heistKit;
 const K=G._heistKit={G,money};
 const T=G.THREE,safe=(f,d)=>{try{const r=f();return r===undefined?d:r}catch(e){K.lastError=e;if(K.debug)console.error(e);return d}};
 K.safe=safe;

 /* ------------------------------------------------ thin wrappers */
 const MK=new Set();let dim=false;const show=(h,on)=>{if(h.w)safe(()=>G.ui.updateMarker(h.id,on?{world:true,r:h.r}:{world:false,r:h.r+.001}))};
 // shop tools: always optional
 K.hasTool=id=>!!safe(()=>G.shops?.hasTool?.(id),false);K.useTool=id=>!!safe(()=>G.shops?.useTool?.(id),false);
 K.toast=(t,kind='info',icon)=>safe(()=>G.ui.toast(t,{kind,icon}));
 K.objective=t=>safe(()=>G.ui.objective(t||null));
 K.banner=(t,s,k)=>safe(()=>G.ui.banner(t,s,k));
 K.sub=(t,s=3.5)=>{safe(()=>G.ui.subtitle?.(t,s));const q=/^(?:([^:„]{2,24}): )?„(.+)“$/.exec(t);if(q)safe(()=>G.audio?.line?.({who:q[1]||'Team',text:q[2]},{secs:s*.9}))};
 K.timer=(s,l)=>safe(()=>G.ui.timer?.(s,l));
 K.progress=(l,p)=>safe(()=>G.ui.progress?.(l,p));
 K.route=p=>safe(()=>G.ui.setRoute?.(p));
 K.sfx=(n,o)=>safe(()=>G.audio.play(n,o));
 K.fx=(n,...a)=>safe(()=>G.fx[n]?.(...a));
 K.menu=o=>Promise.resolve(safe(()=>G.ui.menu(o),null)).catch(()=>null);
 K.confirm=(t,s)=>Promise.resolve(safe(()=>G.ui.confirm?G.ui.confirm(t,s):true,true)).catch(()=>false);
 K.stars=()=>safe(()=>G.police.stars|0,0);
 K.setStars=n=>safe(()=>{if(n>K.stars())G.police.setStars(n)});
 // dispatches officers to the place; keeps an existing higher wanted level
 K.alarm=(p,n)=>{if(n<=K.stars())return;if(G.police.alarm)safe(()=>G.police.alarm(p,{stars:n,delay:0,silent:true}));else K.setStars(n)};
 K.crime=(t,o)=>safe(()=>G.police.crime(t,o));
 K.indoor=()=>!!G.interiors?.current||G.player.pos.x>2000;
 K.driving=()=>G.player.vehicle||null;
 K.dist=(p,q=G.player.pos)=>Math.hypot(p.x-q.x,p.z-q.z);
 K.day=()=>G.state.d.day+(G.state.d.time||0)/24;                  // fractional game day
 K.bag=(key,def)=>{const f=G.state.d.flags;const o=f[key]=f[key]||{};for(const k in def)if(o[k]===undefined)o[k]=JSON.parse(JSON.stringify(def[k]));return o};   // persistent sub-state
 K.stat=(k,n=1)=>{const s=G.state.d.stats;s[k]=(s[k]||0)+n};
 K.busy=()=>!!(G.missions?.active||G.heists?.active||G.activities?.active);
 K.building=(kind,i=0)=>G.city.buildings[(G.city.pois[kind]||[])[i]];
 K.front=(b,d=3)=>({x:b.door.x+Math.sin(b.door.yaw)*d,z:b.door.z+Math.cos(b.door.yaw)*d,y:b.door.y,yaw:b.door.yaw});
 K.kerb=(x,z)=>{const q=G.city.nearestEdge(x,z),e=q.edge,A=G.city.nodes[e.a];const t=clamp(q.t,14,e.len-14);      // stopping place on the road beside a point
   const side=e.axis==='x'?(z>A.z?1:-1):(x>A.x?1:-1),o=Math.min(e.w/2-1.6,e.w/2);return e.axis==='x'?{x:A.x+t,z:A.z+side*o,yaw:side>0?Math.PI/2:-Math.PI/2}:{x:A.x+side*o,z:A.z+t,yaw:side>0?0+Math.PI:0}};
 K.freeSpot=(x,z,r=2.6,maxR=26)=>{for(let k=0;k<40;k++){const a=k*2.4,d=k===0?0:Math.min(maxR,2+k*.8),px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;let hit=false;G.collision.query(px,pz,r,b=>{if(!hit&&Math.abs(px-b.x)<b.hx+b.hz+r&&b.y1>K.ground(px,pz)+.4){const dx=px-b.x,dz=pz-b.z,lx=Math.abs(dx*b.c-dz*b.s)-b.hx,lz=Math.abs(dx*b.s+dz*b.c)-b.hz;if(lx<r&&lz<r)hit=true}});
   if(!hit&&!(G.vehicles.list||[]).some(v=>Math.hypot(v.pos.x-px,v.pos.z-pz)<r+2.4))return{x:px,z:pz}}return{x,z}};
 K.ground=(x,z)=>G.collision.groundAt(x,z);

 /* ------------------------------------------------ simple shared meshes (vertex coloured boxes merged to one geometry) */
 K.mat=new T.MeshLambertMaterial({vertexColors:true});
 K.boxes=list=>{const pos=[],nor=[],col=[],idx=[],c=new T.Color();for(const [x,y,z,w,h,d,color,ry=0] of list){const g=new T.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);g.translate(x,y,z);const n=pos.length/3;c.set(color);pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);for(let i=0;i<24;i++)col.push(c.r,c.g,c.b);for(const i of g.index.array)idx.push(i+n);g.dispose()}
   const G2=new T.BufferGeometry();G2.setAttribute('position',new T.Float32BufferAttribute(pos,3));G2.setAttribute('normal',new T.Float32BufferAttribute(nor,3));G2.setAttribute('color',new T.Float32BufferAttribute(col,3));G2.setIndex(idx);return G2};
 K.mesh=geo=>{const m=new T.Mesh(geo,K.mat);m.castShadow=true;m.receiveShadow=true;return m};

 /* ------------------------------------------------ scope: everything created in a job, released together */
 const trash=[];                                                    // actors/vehicles waiting to disappear out of sight
 K.later=(kind,o)=>{if(!o)return;trash.push({kind,o,t:G.time+45});if(kind==='actor'&&!o.dead){o.brain=null;o.faction=o.faction==='enemy'?'civ':o.faction;safe(()=>o.stop?.())}};
 K.scope=()=>{const S={list:[],actors:[],vehicles:[],
   add(f){S.list.push(f);return f},
   on(e,f){S.list.push(G.bus.on(e,f))},
   actor(o){const a=safe(()=>G.actors.spawn(o),null);if(a)S.actors.push(a);return a},
   vehicle(m,x,z,yaw,o){const v=safe(()=>G.vehicles.spawn(m,x,z,yaw,{persistent:true,...o}),null);if(v)S.vehicles.push(v);return v},
   object(m){G.scene.add(m);S.list.push(()=>{m.removeFromParent();if(m.geometry&&!m.userData.shared)m.geometry.dispose()});return m},
   marker(o){const id=safe(()=>G.ui.marker({color:'#ffb21a',world:true,blip:'dot',r:2,y:K.ground(o.x,o.z),...o}));
     const h={x:o.x,z:o.z,id,w:o.world!==false,r:o.r||2,move(x,z,y){h.x=x;h.z=z;safe(()=>G.ui.updateMarker?.(id,{x,z,y:y??K.ground(x,z)}))},remove(){if(h.gone)return;h.gone=1;MK.delete(h);safe(()=>G.ui.removeMarker(id))}};MK.add(h);if(dim)show(h,false);S.list.push(h.remove);return h},
   interact(o){const id=G.interact.add(o);S.list.push(()=>G.interact.remove(id));return id},
   forget(o){let i=S.actors.indexOf(o);if(i>=0)S.actors.splice(i,1);i=S.vehicles.indexOf(o);if(i>=0)S.vehicles.splice(i,1)},
   dispose(now){for(const f of S.list.splice(0).reverse())safe(f);for(const a of S.actors.splice(0)){if(now)safe(()=>G.actors.remove(a));else K.later('actor',a)}for(const v of S.vehicles.splice(0)){v.autopilot=null;if(v===G.player.vehicle)continue;if(now)safe(()=>G.vehicles.remove(v));else K.later('vehicle',v)}}};return S};

 /* ------------------------------------------------ start spots: blip + light cylinder (streamed) + interaction */
 const spots=[];let scan=0;
 K.spots=spots;
 // {x,z,y,label,color,blip,name,fn,when(),vehicle,r,indoor}
 K.spot=o=>{o.r=o.r||2;o.y=o.y??K.ground(o.x,o.z);o.color=o.color||'#ffb21a';const ok=()=>!K.busy()&&(!o.when||o.when());
   o.iid=G.interact.add({x:o.x,y:o.y,z:o.z,r:o.r+(o.vehicle?2.5:.6),label:o.label,vehicle:o.vehicle&&o.vehicle!=='both',fn:()=>o.fn(o),when:ok});
   if(o.vehicle==='both')o.iid2=G.interact.add({x:o.x,y:o.y,z:o.z,r:o.r+3,label:o.label,vehicle:true,fn:()=>o.fn(o),when:ok});
   o.ok=ok;spots.push(o);return o};
 K.dropSpot=o=>{const i=spots.indexOf(o);if(i>=0)spots.splice(i,1);G.interact.remove(o.iid);if(o.iid2)G.interact.remove(o.iid2);hide(o);blip(o,false)};
 const hide=o=>{if(o.f){safe(()=>o.f.remove());o.f=null}};
 const blip=(o,on)=>{if(on&&!o.mid&&o.blip)o.mid=safe(()=>G.ui.marker({x:o.x,y:o.y,z:o.z,color:o.color,label:o.name||(typeof o.label==='function'?o.label():o.label),blip:o.blip,world:false,r:o.r,minor:true}))||null;else if(!on&&o.mid){safe(()=>G.ui.removeMarker(o.mid));o.mid=null}};
 // While a shop with its live preview is open our big world markers would stand in the picture: take them out, then put them back.
 // (updateMarker only rebuilds the world cylinder when the radius changes, hence the 1 mm step.)
 const dimTick=()=>{const on=!!safe(()=>G.shops?.current,null);if(on===dim)return;dim=on;for(const h of MK)show(h,!on);if(on)for(const o of spots)if(o.f){safe(()=>o.f.remove());o.f=null}};
 const spotTick=()=>{dimTick();if(!spots.length||!G.player)return;const p=G.player.pos;for(let n=0;n<4;n++){const o=spots[scan=(scan+1)%spots.length];const vis=o.ok(),d=Math.hypot(o.x-p.x,o.z-p.z);blip(o,vis);if(vis&&d<75&&!dim){if(!o.f)o.f=safe(()=>G.fx.marker({x:o.x,y:o.y,z:o.z},{color:o.color,r:o.vehicle?o.r:Math.min(o.r,1.1)}))||null}else if(!vis||d>90)hide(o)}};

 /* ------------------------------------------------ NPC movement + brains */
 const okBody=a=>a&&!a.dead&&!(a.downUntil&&a.downUntil>G.time);
 K.alive=a=>!!a&&!a.dead;
 K.place=(a,x,z,yaw)=>{a.pos.x=x;a.pos.z=z;a.pos.y=G.collision.floorAt(x,z,(G.player.pos.y??0)+1.2);if(yaw!==undefined)a.yaw=yaw;a.vel?.set?.(0,0,0)};
 // walk towards a point with stuck side-stepping. returns distance left
 K.goTo=(a,x,z,speed,dt)=>{const dx=x-a.pos.x,dz=z-a.pos.z,d=Math.hypot(dx,dz);if(d<.35){a.move(0,0);return d}
   const m=a._go||(a._go={x:a.pos.x,z:a.pos.z,t:0,s:0,side:1});m.t+=dt;if(m.t>.6){if(Math.hypot(a.pos.x-m.x,a.pos.z-m.z)<speed*.6*.3){m.s=.9;m.side=-m.side}m.x=a.pos.x;m.z=a.pos.z;m.t=0}
   let vx=dx/d,vz=dz/d;if(m.s>0){m.s-=dt;const c=.35,s=.94*m.side;const nx=vx*c+vz*s,nz=vz*c-vx*s;vx=nx;vz=nz}
   a.move(vx*speed,vz*speed);if(a.face)a.face(Math.atan2(vx,vz));else a.yaw=angDamp(a.yaw,Math.atan2(vx,vz),10,dt);return d};
 K.look=(a,x,z)=>{const y=yawTo(a.pos.x,a.pos.z,x,z);if(a.face)a.face(y);else a.yaw=y};
 const aim=new T.Vector3(),from=new T.Vector3();
 K.arm=(a,w)=>{if(!a)return a;a.weapon=w;safe(()=>G.combat.equip?.(a,w));safe(()=>a.model.hold?.(w==='fists'?null:w));return a};
 const melee={fists:1,knife:1,bat:1};
 // Shoot/hit helper with NPC pacing. acc 0..1
 K.attack=(a,t,acc,dt)=>{a._cd=(a._cd??(.4+Math.random()*.8))-dt;if(a._cd>0)return;const W=G.combat.weapons?.[a.weapon],d=K.dist(a.pos,t.pos);
   if(melee[a.weapon]){if(d<1.9){safe(()=>G.combat.melee(a));a._cd=.75+Math.random()*.6}return}
   a._burst=(a._burst||0)+1;const auto=W&&W.rate&&(W.rate>5||W.rate<.18);a._cd=auto?(a._burst%5?.13:1.1+Math.random()*.8):.55+Math.random()*.7;
   const sp=(1-acc)*d*.085;aim.set(t.pos.x+(Math.random()-.5)*sp*2,t.pos.y+1.15+(Math.random()-.5)*sp,t.pos.z+(Math.random()-.5)*sp*2);safe(()=>G.combat.fire(a,aim))};
 K.hostile=(opt={})=>{const o={range:15,speed:4.4,acc:.45,see:60,...opt};let los=false,lt=Math.random()*.3,lastX=null,lastZ=0;return{kind:'hostile',o,update(a,dt){
   if(!okBody(a)||a.vehicle)return;const t=o.target?.()||G.player;if(!t||t.dead){a.move(0,0);a.aiming=false;return}const d=K.dist(a.pos,t.pos);if(d>o.see){a.move(0,0);a.aiming=false;return}
   lt-=dt;if(lt<=0){lt=.3;los=d<2.5||safe(()=>G.collision.clear(a.pos,t.pos),true);if(los){lastX=t.pos.x;lastZ=t.pos.z}}
   const rg=melee[a.weapon]?1.5:o.range;
   if(los&&d<rg){a.aiming=!melee[a.weapon];a._st=(a._st||0)-dt;if(a._st<-1.6){a._st=1+Math.random();a._sd=Math.random()<.5?-1:1}const y=yawTo(a.pos.x,a.pos.z,t.pos.x,t.pos.z);const s=a._st>0&&!melee[a.weapon]?1.5*(a._sd||1):0;a.move(-Math.cos(y)*s,Math.sin(y)*s);K.look(a,t.pos.x,t.pos.z);K.attack(a,t,o.acc,dt)}
   else{a.aiming=false;if(lastX===null){lastX=t.pos.x;lastZ=t.pos.z}K.goTo(a,los?t.pos.x:lastX,los?t.pos.z:lastZ,o.speed,dt)}}}};
 // Companion: follows, boards the player's vehicle, fights enemies()
 K.companion=(opt={})=>{const o={slot:0,acc:.6,enemies:()=>null,seat:1,...opt};let scanT=0,foe=null;return{kind:'crew',o,update(a,dt){
   if(!okBody(a))return;const p=G.player,pv=p.vehicle;
   if(a.vehicle){if(o.stay&&a.vehicle===o.stay)return;if(a.vehicle!==pv){a.leaveVehicle?.();a._go=null}return}
   const d=K.dist(a.pos,p.pos);if(d>38||Math.abs(a.pos.y-p.pos.y)>5&&d<20){const s=p.yaw+Math.PI+(o.slot-1)*.6;K.place(a,p.pos.x+Math.sin(s)*2.2,p.pos.z+Math.cos(s)*2.2,p.yaw);G.collision.resolveCircle(a.pos,.35);return}
   if(pv){const seats=Math.max(2,G.vehicles.models?.[pv.model]?.seats||4);if(o.seat<seats&&!(pv.occupants||[])[o.seat]){const D=K.goTo(a,pv.pos.x,pv.pos.z,5.5,dt);if(D<3.2){safe(()=>a.sitIn(pv,o.seat))}}return}
   if(o.goal){a.aiming=false;if(K.goTo(a,o.goal.x,o.goal.z,4,dt)<.5){a.move(0,0);if(o.goal.yaw!==undefined)K.look(a,a.pos.x+Math.sin(o.goal.yaw),a.pos.z+Math.cos(o.goal.yaw))}return}
   scanT-=dt;if(scanT<=0){scanT=.4;foe=null;let b=26;for(const e of o.enemies()||[]){if(!okBody(e)||e.vehicle)continue;const q=K.dist(e.pos,a.pos);if(q<b&&safe(()=>G.collision.clear(a.pos,e.pos),true)){b=q;foe=e}}}
   if(foe&&okBody(foe)){a.aiming=true;a.move(0,0);K.look(a,foe.pos.x,foe.pos.z);K.attack(a,foe,o.acc,dt);return}
   a.aiming=false;const s=p.yaw+Math.PI+(o.slot-1)*.75,tx=p.pos.x+Math.sin(s)*(2+o.slot*.4),tz=p.pos.z+Math.cos(s)*(2+o.slot*.4);if(d>3)K.goTo(a,tx,tz,d>8?6.2:3.4,dt);else{a.move(0,0);K.look(a,p.pos.x,p.pos.z)}}}};
 // go to point then callback (once)
 K.walker=(x,z,speed=1.6,done)=>({kind:'walk',update(a,dt){if(!okBody(a)||a.vehicle)return;if(K.goTo(a,x,z,speed,dt)<.6){a.move(0,0);if(done){const f=done;done=null;f(a)}}}});
 K.fleer=(speed=5.4,from)=>({kind:'flee',update(a,dt){if(!okBody(a)||a.vehicle)return;const f=from||G.player.pos,d=K.dist(a.pos,f)||1;K.goTo(a,a.pos.x+(a.pos.x-f.x)/d*12,a.pos.z+(a.pos.z-f.z)/d*12,speed,dt)}});
 K.statue=(anim)=>({kind:'idle',update(a){if(okBody(a)&&!a.vehicle)a.move(0,0)}});
 K.down=a=>!a||a.dead||!!(a.downUntil&&a.downUntil>G.time);

 /* ------------------------------------------------ roads: racing line along the graph (right-hand lanes, rounded corners, speed profile) */
 // pts: centre-line points [{x,z}]; off = lateral offset to the right
 K.line=(C,{off=2,R=8,ds=6,lat=7.5,brake=8,vmax=40,loop=false}={})=>{C=C.filter((p,i)=>!i||Math.hypot(p.x-C[i-1].x,p.z-C[i-1].z)>1);const n=C.length;if(n<2)return[];
   const D=[];for(let i=0;i<n-1+(loop?1:0);i++){const a=C[i],b=C[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z)||1;D.push({x:(b.x-a.x)/l,z:(b.z-a.z)/l,l})}
   const raw=[],corner=i=>{const a=D[(i-1+D.length)%D.length],b=D[i%D.length],dot=a.x*b.x+a.z*b.z,c=C[i%n];if(dot>.95){raw.push({x:c.x-b.z*off,z:c.z+b.x*off});return}if(dot<-.9){raw.push({x:c.x-a.z*off,z:c.z+a.x*off},{x:c.x-b.z*off,z:c.z+b.x*off});return}
     const x=c.x-a.z*off-b.z*off,z=c.z+a.x*off+b.x*off,r=Math.min(R,a.l*.4,b.l*.4);for(let k=0;k<=5;k++){const t=k/5,u=1-t,x0=x-a.x*r,z0=z-a.z*r,x1=x+b.x*r,z1=z+b.z*r;raw.push({x:u*u*x0+2*u*t*x+t*t*x1,z:u*u*z0+2*u*t*z+t*t*z1})}};
   if(loop)for(let i=0;i<n;i++)corner(i);else{raw.push({x:C[0].x-D[0].z*off,z:C[0].z+D[0].x*off});for(let i=1;i<n-1;i++)corner(i);const e=D[D.length-1];raw.push({x:C[n-1].x-e.z*off,z:C[n-1].z+e.x*off})}
   const P=[];const m=raw.length;for(let i=0;i<m-(loop?0:1);i++){const a=raw[i],b=raw[(i+1)%m],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.4)continue;const k=Math.max(1,Math.round(l/ds));for(let j=0;j<k;j++)P.push({x:a.x+(b.x-a.x)*j/k,z:a.z+(b.z-a.z)*j/k,v:vmax,s:0})}if(!loop)P.push({x:raw[m-1].x,z:raw[m-1].z,v:vmax,s:0});
   const N=P.length;let s=0;for(let i=0;i<N;i++){P[i].s=s;const q=P[(i+1)%N];s+=Math.hypot(q.x-P[i].x,q.z-P[i].z)}P.len=loop?s:P[N-1].s;P.loop=loop;
   for(let i=loop?0:1;i<N-(loop?0:1);i++){const a=P[(i-1+N)%N],b=P[i],c=P[(i+1)%N],l1=Math.hypot(b.x-a.x,b.z-a.z),l2=Math.hypot(c.x-b.x,c.z-b.z);const t=Math.abs(wrap(Math.atan2(c.x-b.x,c.z-b.z)-Math.atan2(b.x-a.x,b.z-a.z)));if(t>.02)b.v=Math.min(vmax,Math.sqrt(lat*((l1+l2)/2)/t))}
   for(let k=0;k<(loop?2:1);k++)for(let i=N-(loop?1:2);i>=0;i--){const a=P[i],b=P[(i+1)%N],l=Math.hypot(b.x-a.x,b.z-a.z);a.v=Math.min(a.v,Math.sqrt(b.v*b.v+2*brake*l))}return P};
 K.road=(x0,z0,x1,z1,o)=>K.line(G.city.path(x0,z0,x1,z1),o);
 // Drives v along a K.line. opts {speed cap, onEnd, stopAtEnd, ghost (may be relocated when stuck out of sight)}
 K.autopilot=(v,P,o={})=>{const A={P,i:0,done:false,speed:o.speed||16,skill:o.skill||1,prog:0,stuck:0,rev:0,...o,
   update(dt){const c=v.controls;if(!c||A.done||v.wrecked)return;v.engineOn=true;v.sleep=0;const N=P.length;let b=1e9,bi=A.i;for(let k=0;k<14;k++){const j=P.loop?(A.i+k)%N:Math.min(N-1,A.i+k),d=(P[j].x-v.pos.x)**2+(P[j].z-v.pos.z)**2;if(d<b){b=d;bi=j}}
     if(P.loop&&bi<A.i-N/2)A.lap=(A.lap||0)+1;A.i=bi;A.prog=(A.lap||0)*P.len+P[bi].s;A.off=Math.sqrt(b);
     if(!P.loop&&bi>=N-1-(o.stopAtEnd?0:1)&&A.off<(o.endR||7)){A.done=true;c.throttle=0;c.steer=0;c.brake=1;c.handbrake=true;o.onEnd&&o.onEnd(v);return}
     const sp=Math.abs(v.speed||0),la=3.2+sp*.42;let q=bi,acc=0;while(acc<la){const j=P.loop?(q+1)%N:Math.min(N-1,q+1);if(j===q)break;acc+=Math.hypot(P[j].x-P[q].x,P[j].z-P[q].z);q=j}
     let tx=P[q].x,tz=P[q].z;if(A.lat){const y=v.yaw;tx+=-Math.cos(y)*A.lat;tz+=Math.sin(y)*A.lat}
     const err=wrap(Math.atan2(tx-v.pos.x,tz-v.pos.z)-v.yaw);let want=Math.min(A.speed*A.skill,P[bi].v*(.9+.12*A.skill),P[q].v*1.15);if(o.stopAtEnd&&!P.loop){const left=P.len-P[bi].s;want=Math.min(want,Math.sqrt(2*5*Math.max(0,left-1))+1.2)}
     if(A.avoid!==false){A._av=(A._av||0)-dt;if(A._av<=0){A._av=.15;A._block=0;const sx=Math.sin(v.yaw),sz=Math.cos(v.yaw),rg=6+sp*.9;for(const w of G.vehicles.list){if(w===v)continue;const dx=w.pos.x-v.pos.x,dz=w.pos.z-v.pos.z,f=dx*sx+dz*sz;if(f<1||f>rg)continue;const l=-dx*sz+dz*sx;if(Math.abs(l)<2.3){const rel=(w.speed||0)*Math.cos(wrap(w.yaw-v.yaw));if(o.passes!==false){A._dodge=l>0?-2.8:2.8;A._dt=.7}else A._block=Math.max(A._block,1-(f-4)/rg);if(rel<sp&&f<5+sp*.25)want=Math.min(want,Math.max(3,rel+2))}}}}
     if(A._dt>0){A._dt-=dt;A.lat=(A.lat||0)+((A._dodge||0)-(A.lat||0))*Math.min(1,dt*4)}else if(A.lat)A.lat*=Math.max(0,1-dt*1.5);
     if(A._block)want*=1-A._block;if(A.hold)want=0;
     if(A.rev>0){A.rev-=dt;c.throttle=0;c.brake=1;c.handbrake=false;c.steer=clamp(err*1.5,-1,1)*K.steerSign;if(A.rev<=0)A.stuck=0;return}
     c.steer=clamp(-err*2.1,-1,1)*K.steerSign;c.handbrake=false;if(Math.abs(err)>.7)want=Math.min(want,7);
     const dv=want-(v.speed||0);c.throttle=dv>0?clamp(dv*.45,.12,1):0;c.brake=dv<-1.2?clamp(-dv*.16,0,1):0;if(want<.3&&sp<1){c.brake=0;c.handbrake=true;c.throttle=0}
     if(!A.hold&&sp<.8&&want>2){A.stuck+=dt;if(A.stuck>1.6){A.stuck=0;A.rev=1.3;A.tries=(A.tries||0)+1;if(A.tries>=(o.ghost||9)){A.tries=0;const j=P.loop?(bi+2)%N:Math.min(N-1,bi+2);if(K.dist(v.pos)>45||o.ghost)K.putVehicle(v,P[j].x,P[j].z,Math.atan2(P[(j+1)%N].x-P[j].x,P[(j+1)%N].z-P[j].z))}}}else if(sp>3){A.stuck=0;A.tries=0}
   }};v.autopilot=A;return A};
 K.steerSign=1;                                                     // +1: positive controls.steer turns right (towards -yaw)
 K.putVehicle=(v,x,z,yaw)=>{v.pos.x=x;v.pos.z=z;v.pos.y=K.ground(x,z)+.05;v.yaw=yaw;v.vel?.set?.(0,0,0);if('speed' in v)safe(()=>{v.speed=0});safe(()=>v.sync?.())};
 K.stopCar=v=>{if(!v)return;v.autopilot=null;if(v.controls){v.controls.throttle=0;v.controls.steer=0;v.controls.brake=1;v.controls.handbrake=true}};
 K.stopped=(v,s=1.5)=>v&&Math.abs(v.speed||0)<s;
 K.drivers=new Set();                                               // autopilots to run

 let fr=-1;
 K.update=dt=>{if(fr===G.frame)return;fr=G.frame;spotTick();
   for(const v of G.vehicles.list||[])if(v.autopilot&&v!==G.player.vehicle||v.autopilot&&v.autopilot.chauffeur)v.autopilot.update(dt);
   for(let i=trash.length-1;i>=0;i--){const t=trash[i],p=t.o.pos;if(!p){trash.splice(i,1);continue}const d=Math.hypot(p.x-G.player.pos.x,p.z-G.player.pos.z);if(t.kind==='vehicle'&&t.o===G.player.vehicle){trash.splice(i,1);continue}if(d>70||(G.time>t.t&&d>28)||G.time>t.t+90){trash.splice(i,1);safe(()=>t.kind==='actor'?G.actors.remove(t.o):(G.vehicles.list.includes(t.o)&&!t.o.driver&&G.vehicles.remove(t.o)))}}};
 K.clearTrash=()=>{for(const t of trash.splice(0))safe(()=>t.kind==='actor'?G.actors.remove(t.o):G.vehicles.remove(t.o))};
 return K}
