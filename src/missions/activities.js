// Side jobs and world activities. API (G.activities):
//   active null | {id,name,type}   start(id,opts) -> bool   abort(reason)   list [{id,name,desc,icon,x,z,anywhere}] for the phone
//   begin(id,name,opts) -> job (used by the act-*.js files)   collect, stunts, race, events … sub-modules
// Events: activityStart {id} activityEnd {id,ok,pay} collectible {n} stuntJump {i,dist,first} raceEnd {route,rank,time}
import {kit} from './heist-kit.js';
import taxi from './act-taxi.js';import race from './act-race.js';import cars from './act-cartheft.js';import bounty from './act-bounty.js';import turf from './act-turf.js';
import stunt from './act-stunt.js';import collect from './act-collect.js';import atm from './act-atm.js';import events from './act-events.js';import gym from './act-gym.js';import view from './act-view.js';
export default function create(G){
 const K=kit(G),A={active:null,K,starters:{}};let job=null;
 A.pathLen=(a,b)=>{const p=G.city.path(a.x,a.z,b.x,b.z);let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);return l};
 // 1 at the start of the game, up to 2.2 for the rich, so side jobs stay worth a detour
 A.scale=()=>1+Math.min(1.2,Math.log10(1+G.state.d.earned/4000)*.45);
 // random front door whose road distance from p is inside [min,max]
 A.door=(p,min,max,R=Math.random,filter)=>{const B=G.city.inCore(p.x,p.z)?G.city.core.buildings:G.city.buildings;let best=null,bd=1e9;for(let k=0;k<60;k++){const b=B[Math.floor(R()*B.length)];if(filter&&!filter(b))continue;const e=Math.abs(b.door.x-p.x)+Math.abs(b.door.z-p.z);if(e<min*.55||e>max)continue;const f=K.front(b,2.6),q=K.kerb(f.x,f.z);if(Math.hypot(q.x-f.x,q.z-f.z)>24)continue;const l=A.pathLen(p,q);const m=l<min?min-l:l>max?l-max:0;if(m<bd){bd=m;best={b,x:q.x,z:q.z,yaw:q.yaw,fx:f.x,fz:f.z,y:f.y,len:l};if(!m)break}}return best};
 A.begin=(id,name,o={})=>{if(job||K.busy()&&!o.force)return null;const S=K.scope();
  const J=job={id,name,type:id,S,t:0,left:null,mk:null,over:false,update:null,
   time(s,label){J.left=s;J.tl=label;K.timer(s,label)},addTime(s){if(J.left!=null)J.time(J.left+s,J.tl)},
   goal(x,z,text,m={}){J.mk?.remove();J.mk=S.marker({x,z,r:m.r||4,color:m.color||'#ffb21a',label:m.label||name,blip:m.blip||'flag'});J.gx=x;J.gz=z;if(m.route!==false)K.route({x,z});if(text)K.objective(text)},
   at(r=6,stop=true){const v=G.player.vehicle;return J.mk&&!K.indoor()&&Math.hypot(J.gx-G.player.pos.x,J.gz-G.player.pos.z)<r&&(!stop||!v||K.stopped(v,2.2))},
   end(ok,r={}){if(J.over)return;J.over=true;job=null;A.active=null;J.onEnd?.(ok);S.dispose();K.objective(null);K.timer(null);K.progress(null);K.route(null);const pay=Math.round(r.pay||0);if(pay>0)G.state.earn(pay,name);if(r.rep)G.state.d.rep+=r.rep;
     if(r.title!==null)K.banner(r.title||(ok?name+' geschafft':name+' beendet'),r.sub??(pay?K.money(pay):''),ok?'pass':'fail');K.sfx(ok?'mission_pass':'mission_fail');G.bus.emit('activityEnd',{id,ok,pay});if(ok)K.safe(()=>G.state.save())}};
  A.active={id,name,type:id};S.on('playerDied',()=>J.end(false,{title:name+' vorbei',sub:'Du bist zu Boden gegangen'}));S.on('busted',()=>J.end(false,{title:name+' vorbei',sub:'Verhaftet'}));G.bus.emit('activityStart',{id});return J};
 A.start=(id,o)=>{if(K.busy()||G.player.dead)return false;const f=A.starters[id];return f?f(o||{})!==false:false};
 A.abort=r=>{job?.end(false,{title:'Abgebrochen',sub:typeof r==='string'?r:''})};
 A.offer=(id,fn,info)=>{A.starters[id]=fn;if(info)A.list.push({id,...info})};
 A.list=[];const parts=[];A.parts=parts;
 A.init=()=>{A.list.push({id:'abort',name:'Nebenjob abbrechen',desc:'Schicht oder Rennen sofort beenden',icon:'x',anywhere:true});A.starters.abort=()=>false;
  for(const [n,f] of Object.entries({taxi,race,cars,bounty,turf,stunt,collect,atm,events,gym,view})){try{const m=f(G,A,K)||{};A[n]=m;parts.push([n,m])}catch(e){console.error('[activity '+n+']',e)}}};
 const st=A.start;A.start=(id,o)=>id==='abort'?(A.abort(),true):st(id,o);
 A.onStart=()=>{if(job)job.end(false,{title:null});for(const [,m] of parts)m.onStart?.()};
 const bad={};
 A.update=dt=>{K.update(dt);const J=job;if(J){J.t+=dt;if(J.left!=null&&!J.hold){const b=J.left;J.left-=dt;if(Math.ceil(b)!==Math.ceil(J.left))K.timer(Math.max(0,Math.ceil(J.left)),J.tl);if(J.left<=0){if(J.timeout)J.timeout();else J.end(false,{sub:'Zeit abgelaufen'})}}if(!J.over)J.update?.(dt)}
  for(const [n,m] of parts)if(m.update)try{m.update(dt)}catch(e){if(!bad[n]){bad[n]=1;console.error('[activity '+n+']',e)}}};
 return A}
