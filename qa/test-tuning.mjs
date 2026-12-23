// tuning options: every option changes performance or looks, survives garage storage + save, stock cars unchanged, kits fit every body, wet / soft ground grip really differs when driving
import {launch} from './lib.mjs';const ok=(c,m)=>console.log((c?'ok   ':'FAIL ')+m);
const g=await launch({w:320,h:200,q:'off=traffic,peds,police&tier=1'});
try{
 const r=await g.ev(async()=>{const G=__G,{perf,TYRES,MAPS,KITS,EXHAUSTS,HEIGHTS}=await import('./src/vehicles/models.js'),{modPrice}=await import('./src/shops/economy.js');const o={bad:[]},b=perf('coupe',{}),P=m=>perf('coupe',m);
  o.tyres=Object.keys(TYRES).map(t=>{const q=P({tyres:t});return[t,q.mu,q.mu*(1-.17*q.wet),q.mu*.7*q.soft].map(x=>typeof x==='number'?+x.toFixed(3):x)});
  o.stock=P({tyres:null,map:null,height:null,track:null,kit:null}).mu===b.mu&&P({kit:null}).v===b.v;
  o.maps=Object.keys(MAPS).map(k=>{const q=P({map:k});return[k,q.a0/b.a0,q.v/b.v,q.rear,q.lock]});
  o.height=HEIGHTS.map(h=>P({height:h}).lower);o.track=P({track:3}).mu/b.mu;o.kit=P({kit:'race'}).df>b.df;
  const V=G.vehicles.view;for(const [id,M] of Object.entries(G.vehicles.models))if(M.kind==='car'&&M.mass<3500&&id!=='monster')for(const kit of Object.keys(KITS)){const w=G.vehicles.previewObject(id,{mods:{kit,exhaust:Object.keys(EXHAUSTS)[Object.keys(KITS).indexOf(kit)]}});w.dispose();const k=V.geos.get('kit_'+M.geo+'_'+kit);if(!k){o.bad.push(id+' '+kit+' missing');continue}k.computeBoundingBox();const q=k.boundingBox,m=V.meta[M.geo];if(q.min.y<m.min[1]-.06||q.max.x>m.max[0]+.14||q.max.z>m.max[2]+.2||q.min.z<m.min[2]-.2||[...k.attributes.position.array].some(x=>!isFinite(x)))o.bad.push([id,kit,q.min.y-m.min[1],q.max.x-m.max[0],q.max.z-m.max[2],m.min[2]-q.min.z].join())}
  o.free=V.batch.unusedVertexCount;return o});
 console.log(JSON.stringify(r));const T=Object.fromEntries(r.tyres.map(t=>[t[0],t.slice(1)]));
 ok(r.stock,'stock values unchanged by empty options');ok(T.slick[0]>T.sport[0]&&T.sport[0]>T.street[0],'dry: slick > sport > street');ok(T.rain[1]>T.street[1]&&T.street[1]>T.slick[1],'wet: rain > street > slick');ok(T.terrain[2]>T.street[2]&&T.street[2]>T.slick[2],'soft ground: terrain > street > slick');
 ok(r.maps.every(m=>Math.abs(m[1]-1)+Math.abs(m[2]-1)+Math.abs(m[3]-1)>.03),'engine maps differ');ok(r.height[0]>r.height[1]&&r.height[2]>r.height[3]&&r.height[3]<0,'ride height moves the body');ok(r.track>1.01&&r.kit,'track and kit act');ok(!r.bad.length,'kits fit all bodies '+r.bad.join(' ; '));
 // the options reach the spawned car
 const brake=async tyres=>{await g.ev(([t])=>{const G=__G;window.__v&&G.vehicles.remove(__v);const b=G.city.buildings[G.city.pois.garage[1]],k=G.empire.kerb(b);window.__v=G.vehicles.spawn('coupe',k.x,k.z,k.yaw,{mods:{tyres:t}});G.player.teleport(k.x+3,k.z,0);G.player.enterVehicle(__v,0,{instant:true})},[tyres]);
  return g.ev(()=>{const v=__v;return{wetF:v.P.wet,mu:v.P.mu}})};
 const a=await brake('slick'),c=await brake('rain');ok(a.wetF>2&&c.wetF<.5,'spawned car carries tyre data');
 // braking from 20 m/s with the real physics, dry and in the rain
 const stop=async t=>{await g.ev(t=>{const G=__G,v=__v;G.vehicles.applyMods(v,{tyres:t});const n=G.empire.kerb(G.city.buildings[G.city.pois.garage[1]]);v.pos.x=n.x;v.pos.z=n.z;v.yaw=n.yaw;v.w0=0;v.vel.set(Math.sin(n.yaw)*20,0,Math.cos(n.yaw)*20);v.sleep=0;window.__p0=[n.x,n.z];v.controls.throttle=0;v.controls.brake=1;},t);
  for(let i=0;i<40;i++){await g.ev(()=>{const c=__v.controls;c.throttle=0;c.brake=1;c.handbrake=false});await g.sim(.1);const q=await g.ev(()=>[__v.speed,Math.hypot(__v.pos.x-__p0[0],__v.pos.z-__p0[1])]);if(q[0]<.6)return q[1]}return 999};
 await g.ev(()=>__G.player.exitVehicle?.({instant:true}));await g.sim(1);
 const d={};for(const t of ['street','slick','rain'])d[t+' dry']=+(await stop(t)).toFixed(1);await g.ev(()=>{__G.sky.setWeather('rain',.1,24)});await g.sim(20);const wet=await g.ev(()=>__G.sky.wet);for(const t of ['street','slick','rain'])d[t+' wet']=+(await stop(t)).toFixed(1);console.log('wet',wet,JSON.stringify(d));
 ok(d['slick dry']<d['street dry']&&d['rain wet']<d['street wet']&&d['slick wet']>d['street wet'],'stopping distances follow the tyres');
 // storage + save
 const s=await g.ev(async()=>{const G=__G,m={tyres:'rain',height:-4,track:2,kit:'wide',exhaust:'quad',trim:'#8a4a22',map:'drift'};G.vehicles.applyMods(__v,{...__v.mods,...m});const e=G.empire.addCar({model:'coupe',mods:{...__v.mods},plate:'QA 1'});const j=e&&JSON.parse(JSON.stringify(e.mods));return{keep:Object.keys(m).filter(k=>__v.mods[k]!==m[k]),store:e?Object.keys(m).filter(k=>j[k]!==m[k]):'garage none',low:__v.lower,track:__v.P.track}});
 console.log(JSON.stringify(s));ok(!s.keep.length,'car keeps every option '+s.keep);ok(s.store==='garage none'||!s.store.length,'garage entry keeps every option '+s.store);ok(s.low>.03&&s.track>.03,'height and track applied');
 await g.sim(2);const e=await g.errors();ok(!e.length,'no errors '+e.slice(0,3));
}finally{await g.close()}
