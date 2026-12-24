// Wanted system, dispatcher and public API (G.police).
//   stars 0-5, heat, hidden (stars blink), evade 0..1 (progress until the next star drops), search {x,z,r}|null, units, cops, heli
//   crime(type,{pos,witness,amount,victim,by}) -> 'known'|'call'|null     by = actor other than the player: patrols deal with that actor
//     witness: true = known at once, false = only if an officer sees it, actor = this person phones it in, omitted = looks for witnesses
//   setStars(n,{reason}) clear(hard) alarm(pos,{stars,delay,silent})->{cancel} bribe({free})->bool bribePrice() respray() canSeePlayer
//   blips(out) -> [{x,z,yaw,type:'car|cop|heli'}]   density (ambient patrols 0..1)
// Events out: wanted {stars,prev,hidden,reason} policeSearch {hidden} busted {stars,by} roadblock {x,z} witnessCall {actor,type}
import {clamp,dist2,money} from '../core/util.js';
import {CRIMES,HEAT,starsFor,RESPONSE,CAPS,STAR_FADE,LINES,pick,lookSig,carSig,inView} from './police-data.js';
import createCars,{hold} from './police-cars.js';import createCops from './police-cops.js';import createHeli from './police-heli.js';import createBlocks from './police-block.js';
const BRIBE=[0,400,1500,5000,15000,40000];
const alive=a=>a&&!a.dead&&!a.removed;
export default function create(G){
  const call=(f,...a)=>{try{return f(...a)}catch(e){if(!call.seen.has(e.message)){call.seen.add(e.message);console.warn('[police]',e.message)}}};call.seen=new Set();
  const toast=(t,kind='police')=>call(()=>G.ui?.toast?.(t,{icon:'police',kind}));
  const ra={x:0,y:0,z:0},rb={x:0,y:0,z:0};
  /* shared state for the sub-modules */
  const S={stars:0,searchId:0,hidden:false,search:null,inside:null,npcTarget:null,wrecks:[],target:{x:0,y:0,z:0,vx:0,vz:0},live:{x:0,y:0,z:0,vx:0,vz:0}};
  const P={stars:0,heat:0,hidden:false,evade:0,search:null,density:1,lastStars:0};
  let seenT=99,grace=0,wantT=0,arriveT=0,dispT=0,blockT=9,ambT=1,sayT=0,bust=0,bustBy=null,resistN=0,resistT=0,lastShot=-99,knownCar='',knownLook='',disguised=false,spdT=0,npcT=0,insideT=0,insideN=0,insideLost=0,ended=false,uiBust=false,lookT=0,curCar='',curLook='',paint='';
  const recent=[],calls=[],alarms=[];

  S.lethal=()=>S.stars>=3||S.stars===2&&G.time-lastShot<14;
  S.maxShooters=()=>[1,1,2,3,4,5][S.stars]||1;
  S.playerSlow=()=>{const p=G.player,v=p.vehicle;return v?Math.abs(v.speed)<1.6:Math.hypot(p.vel.x,p.vel.z)<1.4||p.isDown};
  S.cap=()=>CAPS[tier()].cars;
  const tier=()=>clamp(G.render?.quality?.tier??1,0,3)|0;
  S.shout=(c,k)=>{if(G.time<sayT)return;sayT=G.time+2.6+Math.random()*1.6;const l=pick(LINES[k]);call(()=>c.a.say?.(l));if(dist2(c.a.pos.x,c.a.pos.z,G.player.pos.x,G.player.pos.z)<30)call(()=>G.audio?.speak?.(l,{actor:c.a,pos:c.a.pos,role:'cop',mood:'shout'}))};
  S.shoutNear=(a,k)=>{let b=null,d=22;for(const c of K.cops)if(alive(c.a)&&c.a!==a){const q=dist2(c.a.pos.x,c.a.pos.z,a.pos.x,a.pos.z);if(q<d){d=q;b=c}}if(b)S.shout(b,k)};
  S.hitTyre=(v,i,spike)=>{const f=v.shootTyre||v.popTyre;if(f)call(()=>f.call(v,i));else{v.damage?.(spike?25:12,{type:'tyre'})}if(spike)call(()=>G.audio?.play?.('tire_pop',{pos:v.pos,vol:.9}))};
  /** Can an officer at (x,y,z) looking along (fx,fz) see the player? */
  S.canSee=(x,y,z,fx,fz,range,ok=true,alert=true)=>{const p=G.player;if(!ok||p.dead)return false;if((x>2900)!==(p.pos.x>2900))return false;const dx=p.pos.x-x,dz=p.pos.z-z,d=Math.hypot(dx,dz);
    if(disguised)range*=.3;else if(S.stars<=0||S.hidden){range*=1-.3*clamp(G.sky?.night??0);if(p.crouch)range*=.55}
    if(d>range)return false;if((fx||fz)&&S.hidden&&d>6&&(dx*fx+dz*fz)/d<-.1)return false;
    ra.x=x;ra.y=y;ra.z=z;rb.x=p.pos.x;rb.y=p.pos.y+(p.vehicle?1:p.crouch?.8:1.4);rb.z=p.pos.z;return G.collision.clear(ra,rb,0)};
  const K=S.cops=createCops(G,S),C=S.cars=createCars(G,S),H=createHeli(G,S),B=createBlocks(G,S);
  S.onCarStolen=()=>{if(S.stars<5)P.crime('steal_car',{witness:true})};

  /* ================= heat and stars ================= */
  function setLevel(n,reason){const prev=S.stars;n=clamp(n|0,0,5);S.stars=P.stars=n;if(n===prev)return;wantT=0;if(n>0)P.lastStars=n;
    if(n>prev){if(!prev)grace=11;/* callers keep the dispatcher informed until the first car arrives */dispT=Math.min(dispT,prev?1.2:2.4);arriveT=0;call(()=>G.audio?.play?.('wanted'))}
    if(!n){S.hidden=P.hidden=false;S.search=P.search=null;P.evade=0;P.heat=0;bust=0;disguised=false;stopBust()}
    G.bus.emit('wanted',{stars:n,prev,hidden:S.hidden,reason})}
  function sighted(pos){const h=S.hidden;S.hidden=P.hidden=false;S.search=P.search=null;seenT=0;P.evade=0;wantT=0;remember();if(h)G.bus.emit('policeSearch',{hidden:false})
    if(pos){const q=pos.x>2900&&S.inside?S.inside.door:pos;S.target.x=q.x;S.target.y=q.y||0;S.target.z=q.z}}
  function remember(){const p=G.player;knownCar=carSig(p.vehicle);knownLook=lookSig(G.state.d.look);disguised=false}
  function goHidden(pos){grace=0;if(!S.hidden){S.hidden=P.hidden=true;G.bus.emit('policeSearch',{hidden:true})}S.searchId++;const r=45+S.stars*16;S.search=P.search={x:pos.x,z:pos.z,r};wantT=0;arriveT=0;S.target.x=pos.x;S.target.z=pos.z;S.target.y=pos.y||0;S.target.vx=S.target.vz=0;
    let n=0;for(const c of K.cops)if(alive(c.a)&&!c.a.vehicle&&!n++)S.shout(c,'lost')}
  function known(type,def,amount,pos,label){const before=S.stars;P.heat=Math.min(260,P.heat+def.heat*amount);let n=Math.max(starsFor(P.heat),def.min||0,S.stars);P.heat=Math.max(P.heat,HEAT[n]);if(def.lethal)lastShot=G.time;
    if(n>0&&!before){S.target.x=pos.x;S.target.z=pos.z;S.target.y=pos.y||0}
    if(n>before||label)toast(`${def.label}${n>before?` · Fahndungsstufe ${n}`:''}`,'crime');setLevel(n,type);return'known'}

  /* ================= crimes and witnesses ================= */
  P.crime=(type,o={})=>{const def=CRIMES[type];if(!def||ended)return null;if(o.by&&o.by!==G.player){npcCrime(o.by,type);return null}
    if(!G.player||G.player.dead)return null;const src=o.pos||G.player.pos,pos=src.x>2900&&S.inside?S.inside.door:src;const t=G.time,vid=o.victim?.id;if(def.lethal)lastShot=t;
    for(let i=recent.length-1;i>=0;i--)if(t-recent[i].t>20)recent.splice(i,1);
    for(const r of recent)if(r.type===type&&(vid!==undefined&&r.vid===vid&&t-r.t<(type==='kill'||type==='kill_cop'?20:def.cool)||t-r.t<def.cool&&(vid===undefined||r.vid===undefined)))return null;
    const amt=clamp(typeof o.amount==='number'?o.amount:1,.1,3);
    const cop=o.witness===true||type==='kill_cop'?1:copNotices(def,src);
    if(cop){recent.push({type,t,vid});sighted(null);const r=known(type,def,amt,pos,true);if(cop.a)S.shout(cop,'found');if(G.player.pos.x<2900||S.inside)live();return r}
    if(o.witness===false)return null;
    // a person who saw it takes out the phone; stop them before the call is finished
    const w=o.witness&&o.witness.pos?(alive(o.witness)?o.witness:null):findWitness(def,src);if(!w)return null;recent.push({type,t,vid});
    for(const q of calls)if(q.a===w){q.list.push([type,def,amt]);return'call'}if(calls.length>=3){calls[0].list.push([type,def,amt]);return'call'}
    const q={a:w,list:[[type,def,amt]],t:0,dur:5+Math.random()*3,x:pos.x,y:pos.y||0,z:pos.z,mark:null,said:false};calls.push(q);G.bus.emit('witnessCall',{actor:w,type});toast(`Zeuge ruft die Polizei: ${def.label}`,'warn');
    q.mark=call(()=>G.ui?.marker?.({x:w.pos.x,y:w.pos.y+2.2,z:w.pos.z,color:'#ff3b30',label:'Zeuge',blip:'witness',world:true}))||null;return'call'};
  function copNotices(def,pos){for(const c of K.cops){const a=c.a;if(!alive(a))continue;const d=dist2(a.pos.x,a.pos.z,pos.x,pos.z);if(d<def.loud)return c;if(d<60&&(a.pos.x>2900)===(pos.x>2900)&&(d<9||(pos.x-a.pos.x)*Math.sin(a.yaw)+(pos.z-a.pos.z)*Math.cos(a.yaw)>-d*.15)){ra.x=a.pos.x;ra.y=a.pos.y+1.5;ra.z=a.pos.z;rb.x=pos.x;rb.y=(pos.y||0)+1.3;rb.z=pos.z;if(G.collision.clear(ra,rb,0))return c}}
    return H.v&&H.los?1:0}
  function findWitness(def,pos){if(!def.ped)return null;let b=null,bd=def.ped;for(const a of G.actors.list){if(a.dead||a.isDown||a.ally||a.kind==='player'||a.kind==='cop'||a.kind==='gang'||a.faction==='player'||a.noWitness)continue;const d=dist2(a.pos.x,a.pos.z,pos.x,pos.z);if(d>=bd||d<.01)continue;ra.x=a.pos.x;ra.y=a.pos.y+1.5;ra.z=a.pos.z;rb.x=pos.x;rb.y=(pos.y||0)+1.3;rb.z=pos.z;if(d>8&&!G.collision.clear(ra,rb,0))continue;bd=d;b=a}
    return b}
  function dropCall(i){const q=calls[i];if(q.mark)call(()=>G.ui.removeMarker(q.mark));calls.splice(i,1)}
  function updateCalls(dt){for(let i=calls.length-1;i>=0;i--){const q=calls[i],a=q.a;q.t+=dt;if(!alive(a)||a.isDown){if(a.dead||a.isDown)toast('Anruf unterbrochen','good');dropCall(i);continue}
      if(!q.said&&q.t>1.2){q.said=true;call(()=>a.say?.(pick(['Hallo, Polizei? Schnell!','Ja, hier wurde gerade …','Kommen Sie sofort!'])));call(()=>G.audio?.play?.('phone_up',{pos:a.pos,vol:.7}))}
      if(q.mark)call(()=>G.ui.updateMarker?.(q.mark,{x:a.pos.x,y:a.pos.y+2.2,z:a.pos.z}));
      if(q.t>=q.dur){const fresh=S.stars===0;for(const [ty,d,m] of q.list)known(ty,d,m,q,true);if(fresh&&S.stars){remember();goHidden(q)}dropCall(i)}}}
  function npcCrime(a,type){if(S.stars||!alive(a)||a.kind==='cop'||a.kind==='player'||S.npcTarget)return;let any=false;for(const c of K.cops)if(alive(c.a)&&dist2(c.a.pos.x,c.a.pos.z,a.pos.x,a.pos.z)<110)any=true;if(!any)return;S.npcTarget=a;npcT=45;for(const u of C.units)if(u.state==='patrol'&&dist2(u.v.pos.x,u.v.pos.z,a.pos.x,a.pos.z)<140){u.state='respond';u.npc=true;u.path=null}}

  P.setStars=(n,o={})=>{n=clamp(Math.round(n)||0,0,5);if(!n){P.clear();return}ended=false;P.heat=HEAT[n]+1;sighted(G.player.pos);live();setLevel(n,o.reason||'set')};
  /** hard = remove everything at once (death, arrest, loading); otherwise units drive away and vanish out of sight. */
  P.clear=(hard=false)=>{while(calls.length)dropCall(0);alarms.length=0;recent.length=0;P.heat=0;S.npcTarget=null;setLevel(0,'clear');P.heat=0;seenT=99;stopBust();
    if(hard){B.reset();H.reset();C.reset();K.reset();for(const w of S.wrecks)if(w.v!==G.player.vehicle&&G.vehicles.list.includes(w.v))G.vehicles.remove(w.v);S.wrecks.length=0;S.inside=null;bribeOff()}
    else for(const u of C.units)if(u.state==='block')u.state='onfoot',u.outT=9};
  /** Burglar or bank alarm: after `delay` seconds everybody comes to pos. */
  P.alarm=(pos,{stars=2,delay=0,silent=false}={})=>{const a={x:pos.x,y:pos.y||0,z:pos.z,stars,t:delay,off:false};alarms.push(a);if(!silent)toast(delay>1?`Alarm! Polizei in ${Math.round(delay)} s`:'Alarm ausgelöst!','warn');return{cancel(){a.off=true},get left(){return Math.max(0,a.t)}}};
  function updateAlarms(dt){for(let i=alarms.length-1;i>=0;i--){const a=alarms[i];if((a.t-=dt)>0&&!a.off)continue;alarms.splice(i,1);if(a.off)continue;const p=G.player.pos,near=S.inside||dist2(p.x,p.z,a.x,a.z)<85;const n=Math.max(S.stars,clamp(a.stars|0,1,5));P.heat=Math.max(P.heat,HEAT[n]+1);const o=a.x>2900&&S.inside?S.inside.door:a;if(S.stars===0){S.target.x=o.x;S.target.y=o.y;S.target.z=o.z}
      if(near){const pos=S.inside?S.inside.door:p;sighted(pos);if(S.inside&&!S.inside.seen){S.inside.seen=true;insideT=Math.max(insideT,14-n)}}else if(!S.stars||S.hidden){remember();setLevel(n,'alarm');if(o.x<2900)goHidden(o)}setLevel(n,'alarm')}}
  P.bribePrice=()=>BRIBE[S.stars];
  P.bribe=(o={})=>{if(!S.stars){toast('Du wirst nicht gesucht.');return false}const c=BRIBE[S.stars];if(!o.free&&!G.state.spend(c,'Bestechung')){toast(`Zu wenig Geld: ${money(c)} nötig.`,'bad');return false}const n=S.stars-1;if(!n){P.clear();toast('Akte verschwunden. Schönen Tag noch.','good')}else{P.heat=HEAT[n]+1;setLevel(n,'bribe');toast('Ein Stern weniger. Danke für deine Spende.','good')}return true};
  /** New paint while nobody watches: two stars gone at once, the rest fades quickly. */
  P.respray=()=>{if(!S.stars||seenT<2)return false;const n=Math.max(0,S.stars-2);if(n){P.heat=HEAT[n]+1;setLevel(n,'respray');disguised=true}else P.clear();toast(n?'Neuer Lack: Fahndung verringert':'Neuer Lack, neues Leben','good');return true};
  P.blips=(out=[])=>{out.length=0;for(const u of C.units)out.push({x:u.v.pos.x,z:u.v.pos.z,yaw:u.v.yaw,type:'car',alert:u.state!=='patrol'&&u.state!=='leave'});for(const c of K.cops)if(alive(c.a)&&!c.a.vehicle)out.push({x:c.a.pos.x,z:c.a.pos.z,yaw:c.a.yaw,type:'cop',alert:S.stars>0});if(H.v)out.push({x:H.x,z:H.z,yaw:H.yaw,type:'heli',alert:true});return out};

  /* ================= tracking ================= */
  function live(){const p=G.player,L=S.live,v=p.vehicle,ve=v?.vel||p.vel;const jump=dist2(L.x,L.z,p.pos.x,p.pos.z)>60&&S.stars>0&&!S.inside&&p.pos.x<2900&&L.x<2900;if(jump&&!S.hidden){seenT=9;goHidden(S.target);for(const u of C.units)u.los=u.clear=false;for(const c of K.cops)c.los=false;H.los=false}L.x=p.pos.x;L.y=p.pos.y;L.z=p.pos.z;L.vx=ve?.x||0;L.vz=ve?.z||0;if(!S.hidden&&!S.inside&&seenT<Math.max(2.6,grace)){const t=S.target;t.x=L.x;t.y=L.y;t.z=L.z;t.vx=L.vx;t.vz=L.vz}}
  function track(dt){let see=H.los;if(!see)for(const u of C.units)if(u.los&&u.state!=='patrol'){see=true;break}if(!see)for(const c of K.cops)if(c.los&&alive(c.a)){see=true;break}P.canSeePlayer=see;
    if((lookT-=dt)<=0){lookT=.5;curCar=carSig(G.player.vehicle);curLook=lookSig(G.state.d.look);const v=G.player.vehicle,p=v?v.id+'|'+(v.paint??'')+'|'+(v.mods?.paint??''):'';if(paint&&p&&p!==paint&&p.split('|')[0]===paint.split('|')[0])P.respray();paint=p;
      disguised=S.hidden&&(curLook!==knownLook||curCar!==knownCar&&!!curCar)}
    if(see){if(S.hidden){sighted(null);for(const c of K.cops)if(c.los){S.shout(c,'found');break}}else{seenT=0;if(curCar)remember()}wantT=0;P.evade=0;grace=0;live();return}
    live();seenT+=dt;if(S.inside&&!S.hidden){if(S.inside.seen&&insideT<=0)insideLost+=dt;if(!S.inside.seen||insideLost>14)goHidden(S.inside.door);return}
    if(!S.hidden){if(seenT>Math.max(3+S.stars*.5,grace))goHidden(S.target);else return}
    // hidden: does anybody search yet? then the clock runs, faster outside the circle, in disguise and indoors
    const s=S.search;arriveT+=dt;let near=arriveT>22;if(!near)for(const u of C.units)if(dist2(u.v.pos.x,u.v.pos.z,s.x,s.z)<38){near=true;break}if(!near)for(const c of K.cops)if(alive(c.a)&&dist2(c.a.pos.x,c.a.pos.z,s.x,s.z)<38)near=true;
    s.r=Math.min(170,s.r+dt*.35);const p=G.player.pos,out=!S.inside&&dist2(p.x,p.z,s.x,s.z)>s.r;let k=near||out?1:.25;if(out)k*=1.6;if(disguised)k*=2.4;if(S.inside)k*=1.7;wantT+=dt*k;P.evade=clamp(wantT/STAR_FADE[S.stars]);
    if(P.evade>=1){const n=S.stars-1;wantT=0;P.evade=0;P.heat=n?HEAT[n]+1:0;if(n){setLevel(n,'evade')}else{P.clear();toast('Abgehängt!','good')}}}

  /* ================= dispatcher ================= */
  function crewAlive(u){for(const c of u.crew)if(alive(c.a))return true;return false}
  function dispatch(dt){for(let i=S.wrecks.length-1;i>=0;i--){const w=S.wrecks[i];w.t+=dt;const v=w.v;if(!G.vehicles.list.includes(v)||v===G.player.vehicle||v.driver){S.wrecks.splice(i,1);continue}if(w.t>12&&(w.t>120||dist2(v.pos.x,v.pos.z,S.live.x,S.live.z)>45&&!inView(G,v.pos.x,v.pos.y+1,v.pos.z,40))){G.vehicles.remove(v);S.wrecks.splice(i,1)}}
    if(!S.stars){ambient(dt);return}
    const r=RESPONSE[S.stars],cap=CAPS[tier()].cars;let n=0;for(const u of C.units){if(crewAlive(u)){n++;if((u.state==='leave'||u.state==='patrol')&&!S.hidden){u.state='respond';u.path=null}}}
    const p=G.player,fast=p.vehicle&&Math.hypot(S.live.vx,S.live.vz)>9&&!S.hidden&&!S.inside;let want=Math.min(r.cars,cap);if(S.hidden)want=Math.max(1,Math.ceil(want*.6));if(S.inside)want=Math.max(1,want-1);if(fast&&r.block)want=Math.min(want,cap-1);
    if((dispT-=dt)<=0){dispT=r.every*(.8+Math.random()*.4);if(n<want&&K.living()<Math.min(r.cops,K.cap())&&C.makeRoom(1,cap)){const t=S.hidden&&S.search?S.search:S.target;const q=C.roadPoint(t.x,t.z,S.stars>1?75:85,165,{ahead:fast?{x:S.live.vx,z:S.live.vz}:null});
        if(q){const crew=Math.min(2,Math.min(r.cops,K.cap())-K.living());C.spawn({model:r.model,x:q.x,z:q.z,yaw:q.yaw,crew,swat:!!r.swat,weapons:r.weapons,state:'respond'})}else dispT=.6}}
    if(r.block&&(fast||S.stars>=4&&p.vehicle&&!S.hidden)){if((blockT-=dt)<=0){blockT=3;const forced=S.stars>=4?B.bridgeHead():null;if((forced||B.predict(120))&&(cap>4&&K.living()<=K.cap()-3&&C.makeRoom(2,cap)||C.makeRoom(1,cap))&&K.living()<=K.cap()-1&&B.tryPlace(r,forced)){blockT=r.block;dispT=Math.max(dispT,2)}}}
    H.update(dt)}
  function ambient(dt){if(H.v)H.update(dt);if((ambT-=dt)>0)return;ambT=2.2;if(S.inside||P.density<=0||S.npcTarget)return;const p=G.player.pos;let cars=0,beat=0;for(const u of C.units)cars++;for(const c of K.cops)if(c.beat&&alive(c.a))beat++;
    const d=G.city.districtAt(p.x,p.z),busy=d==='downtown'||d==='neon'||d==='altstadt';const wc=tier()>0&&busy?2:1;
    if(cars<Math.min(wc,CAPS[tier()].cars)&&K.living()<K.cap()-2&&Math.random()<.5*P.density){const q=C.roadPoint(p.x,p.z,85,190);if(q)C.spawn({model:'police',x:q.x,z:q.z,yaw:q.yaw,crew:2,state:'patrol',weapons:['pistol']})}
    else if(beat<2&&K.living()<K.cap()-2&&Math.random()<(busy?.4:.16)*P.density){const q=G.city.sidewalkNear(p.x,p.z,45,110);if(q&&!q.edge.bridge&&!inView(G,q.x,G.collision.groundAt(q.x,q.z)+1,q.z,30)){const a=K.spawn({x:q.x,z:q.z,beat:true}),b=a&&K.spawn({x:q.x+.9,z:q.z+.4,beat:true});if(b)b.mate=a}}}

  /* ================= interiors ================= */
  function onEnter(e){const b=e?.building,d=b?.door||{x:S.live.x,y:S.live.y,z:S.live.z,yaw:0};S.inside={building:b,points:e?.points||{},door:{x:d.x,y:d.y||0,z:d.z,yaw:d.yaw||0},seen:S.stars>0&&!S.hidden&&seenT<3};insideT=3.5+Math.random()*1.5;insideN=0;insideLost=0;const t=S.target;if(S.stars&&!S.hidden){t.x=d.x;t.y=d.y||0;t.z=d.z;t.vx=t.vz=0}}
  function onExit(){if(!S.inside)return;S.inside=null;for(const c of [...K.cops])if(c.indoors)K.remove(c);if(S.stars&&!S.hidden)seenT=Math.min(seenT,.5);insideLost=0}
  function indoors(dt){const I=S.inside;if(!I)return;if(G.interiors&&!G.interiors.current&&G.player.pos.x<2900&&!G.input.locked){if((I.gone=(I.gone||0)+dt)>1.5)onExit();return}
    if(!S.stars||!I.seen||S.hidden)return;let near=false;for(const c of K.cops)if(!c.indoors&&alive(c.a)&&dist2(c.a.pos.x,c.a.pos.z,I.door.x,I.door.z)<55){near=true;break}for(const c of K.cops)if(c.indoors)near=true;if(!near)return;
    if((insideT-=dt)>0)return;const max=[0,2,3,4,5,6][S.stars];let n=0;for(const c of K.cops)if(c.indoors&&alive(c.a))n++;if(n>=Math.min(4,max)||insideN>=max*2)return;insideT=n?1.3:.7;
    // those who storm the building are taken from outside, where nobody is watching
    if(K.living()>=K.cap()){let c=null;for(const o of K.cops)if(!o.indoors&&alive(o.a)&&!o.a.vehicle)c=o;if(c)K.remove(c)}
    let p=I.points.exit||I.points.entry;if(Array.isArray(p))p=p[0];if(!p||!Number.isFinite(p.x))return;const r=RESPONSE[S.stars];const yaw=p.yaw??Math.atan2(S.live.x-p.x,S.live.z-p.z);const c=K.spawn({x:p.x+Math.sin(yaw)*.5,z:p.z+Math.cos(yaw)*.5,y:p.y||0,yaw,swat:!!r.swat,weapon:pick(r.weapons)});if(c){c.indoors=true;c.react=1;insideN++;G.audio?.play?.('door_open',{pos:c.a.pos});S.shout(c,'inside')}}

  /* ================= arrest ================= */
  function stopBust(){bust=0;bustBy=null;if(uiBust){uiBust=false;call(()=>G.ui?.progress?.(null,null));call(()=>G.ui?.prompt?.(null))}}
  function arrest(dt){const p=G.player;if(resistT>0)resistT-=dt;if(!S.stars||p.dead||ended){if(bust)stopBust();return}
    let by=null;if((!S.lethal()||p.isDown)&&S.playerSlow()&&!p.invulnerable){const r=p.vehicle?p.vehicle.hx+1.75:1.9;for(const c of K.cops){const a=c.a;if(!alive(a)||a.isDown||a.vehicle||(a.stunUntil||0)>G.time)continue;if(Math.abs(a.pos.y-p.pos.y)<1.9&&dist2(a.pos.x,a.pos.z,p.pos.x,p.pos.z)<r){by=c;break}}}
    if(!by||G.input.locked){bust=Math.max(0,bust-dt*1.6);if(bust===0&&uiBust)stopBust();else if(uiBust)ui();return}
    if(bust===0)S.shout(by,p.vehicle?'car':'arrest');bustBy=by;bust+=dt/2;
    const I=G.input;if(bust>.12&&resistT<=0&&(I.pressed('sprint')||I.pressed('jump')||I.pressed('fire')||I.pressed('enter'))){resistT=.16;bust-=.24;resistN++;if(bust<=.02){bust=0;resistN=0;by.a.stunUntil=G.time+1.1;call(()=>by.a.play?.('HitRecieve',{loop:false,upper:true}));toast('Losgerissen!','good');P.crime('resist',{witness:true})}}
    if(bust>=1){const st=S.stars;ended=true;stopBust();p.stop?.();K.cops.forEach(c=>{c.a.move(0,0);c.a.aiming=false});G.bus.emit('busted',{stars:st,by:by.a});return}ui()}
  function ui(){if(bust<.06&&!uiBust)return;uiBust=true;call(()=>G.ui?.progress?.('Festnahme · Losreißen: '+(G.ui.dev==='touch'?'Sprint tippen':'Umschalt mehrmals drücken'),clamp(bust)))}

  /* ================= bribe envelopes: only while wanted, on quiet pavements ================= */
  const spots=[];let env=null,envAt=null,envT=0,envMark=null;
  function bribeOff(){if(env)env.visible=false;if(envMark)call(()=>G.ui.removeMarker(envMark));envMark=null;envAt=null}
  function bribes(dt){if(!S.stars||S.inside){if(envAt)bribeOff();return}if((envT-=dt)<=0){envT=1.5;let b=null,d=230;const t=S.live;for(const s of spots){if(s.until>G.time)continue;const q=dist2(s.x,s.z,t.x,t.z);if(q<d){d=q;b=s}}
      if(b!==envAt){bribeOff();if(b){envAt=b;if(!env){const T=G.THREE,g=new T.Group(),m=new T.MeshLambertMaterial({color:0xd9b36a,emissive:0x5a4010}),n=new T.MeshLambertMaterial({color:0x2f8f4a,emissive:0x0c3015});const a=new T.Mesh(new T.BoxGeometry(.46,.3,.05),m),c=new T.Mesh(new T.BoxGeometry(.38,.2,.07),n);c.position.y=.1;g.add(a,c);env=g;G.scene.add(g)}env.position.set(b.x,G.collision.groundAt(b.x,b.z)+1.05,b.z);env.visible=true;envMark=call(()=>G.ui?.marker?.({x:b.x,y:env.position.y,z:b.z,color:'#34c759',label:'Schmiergeld',blip:'bribe',world:false}))||null}}}
    if(envAt){env.rotation.y+=dt*2.2;if(dist2(S.live.x,S.live.z,envAt.x,envAt.z)<(G.player.vehicle?2.8:1.5)&&Math.abs(S.live.y+1-env.position.y)<2.5){envAt.until=G.time+240;bribeOff();call(()=>G.audio?.play?.('pickup'));P.bribe({free:true})}}}

  /* ================= module ================= */
  function speeding(dt){if((spdT-=dt)>0)return;spdT=.5;const v=G.player.vehicle;if(S.stars||!v||Math.abs(v.speed)<31||v.role==='police'||v.kind==='heli'||v.kind==='boat')return;for(const c of K.cops){const a=c.a;if(alive(a)&&dist2(a.pos.x,a.pos.z,v.pos.x,v.pos.z)<48){P.crime('speeding',{witness:false,pos:v.pos});return}}}
  function heatDecay(dt){if(S.stars===0){if(P.heat>0)P.heat=Math.max(0,P.heat-dt*.35)}else if(P.heat>HEAT[S.stars]+1)P.heat=Math.max(HEAT[S.stars]+1,P.heat-dt*.25)}
  P.update=dt=>{const p=G.player;if(!p||!p.pos)return;live();if(ended){for(const u of C.units)hold(u.v);return}
    updateAlarms(dt);updateCalls(dt);indoors(dt);if(S.stars)track(dt);else{const t=S.target,l=S.live;if(!S.inside){t.x=l.x;t.y=l.y;t.z=l.z;t.vx=l.vx;t.vz=l.vz}speeding(dt)}heatDecay(dt);
    if(S.npcTarget&&((npcT-=dt)<=0||!alive(S.npcTarget)||S.stars)){S.npcTarget=null;for(const u of C.units)u.npc=null;for(const c of K.cops)c.npc=false}
    dispatch(dt);B.update(dt);C.update(dt);K.update(dt);arrest(dt);bribes(dt)};
  P.lateUpdate=()=>H.lateUpdate();
  P.onStart=()=>{ended=false;disguised=false;P.clear(true)};
  P.init=()=>{const E=G.city.edges;for(let i=0;i<E.length;i+=17){const e=E[(i*7)%E.length];if(e.bridge||e.lanes>1)continue;const A=G.city.nodes[e.a],o=e.w/2+2.6,t=e.len*.5;const x=e.axis==='x'?A.x+t:A.x+o,z=e.axis==='x'?A.z+o:A.z+t;if(!spots.some(s=>dist2(s.x,s.z,x,z)<90))spots.push({x,z,until:0})}};
  G.bus.on('interiorEnter',onEnter);G.bus.on('interiorExit',onExit);
  G.bus.on('playerDied',()=>{ended=true;stopBust();while(calls.length)dropCall(0)});G.bus.on('busted',()=>{ended=true;stopBust()});
  G.bus.on('playerRespawn',()=>{ended=false;P.clear(true)});
  for(const e of ['missionPass','missionFail'])G.bus.on(e,()=>{if(S.stars||calls.length)P.clear()});
  G.bus.on('actorDied',e=>{const a=e?.actor,by=e?.by;if(!a)return;if(by&&by===G.player)P.crime(a.kind==='cop'?'kill_cop':'kill',{pos:a.pos,victim:a,amount:a.kind==='gang'?.4:1});else if(by&&(by.kind==='gang'||by.kind==='ped'))npcCrime(by,'kill')});
  G.bus.on('shot',e=>{const a=e?.actor;if(a&&(a.kind==='gang'||a.kind==='ped')&&!S.stars&&!S.npcTarget)npcCrime(a,'shoot')});
  G.bus.on('vehicleHit',e=>{const v=G.player?.vehicle;if(!v||e.actor||!(e.impulse>3.5))return;const o=e.vehicle===v?e.other:e.other===v?e.vehicle:null;if(o&&o.role==='police'&&o.driver&&S.stars<3&&Math.abs(v.speed)>Math.abs(o.speed||0)-1)P.crime('ram_cop',{pos:v.pos,witness:true})});
  Object.defineProperties(P,{units:{get:()=>C.units},cops:{get:()=>K.cops},heli:{get:()=>H.v},inside:{get:()=>S.inside},blocks:{get:()=>B.blocks}});
  P._=S;P._heli=H;P._block=B;
  return P}
