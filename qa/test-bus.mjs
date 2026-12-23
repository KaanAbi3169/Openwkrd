// City bus: passengers on board, they get off when it is stolen, nobody is left over when it drives away. Interiors, squared axles, motorbike fork.
import {launch} from './lib.mjs';const g=await launch({q:'tier=2'});let bad=0;const ok=(n,c,x)=>{console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x));if(!c)bad++};
await g.ev(()=>{const G=__G,o=G.vehicles.spawn;G.traffic.clear(G.player.pos.x,G.player.pos.z,999);window.S0=o;G.vehicles.spawn=(id,x,z,y,q={})=>o.call(G.vehicles,q.role==='traffic'?'bus':id,x,z,y,q)});
let r=null;for(let i=0;i<60&&!r;i++){await g.sim(1);r=await g.ev(()=>{for(const v of __G.vehicles.list){const c=v._tr;if(c&&v.model==='bus'){if(c.riders)return[c.riders.length,c.riders.map(a=>a.vehicle===v?a.seat:-1),!!c.driver];
  if(!window.NEARED){const s=Math.sin(v.yaw),k=Math.cos(v.yaw);__G.player.teleport(v.pos.x+k*7,v.pos.z-s*7)}}}return null})}
ok('bus carries passengers',!!r&&r[0]===2&&r[1].every(s=>s>1)&&new Set(r[1]).size===r[0]&&r[2],r);
const t=await g.ev(()=>{const v=__G.vehicles.list.find(v=>v._tr?.riders);window.B=v;window.RD=v._tr.riders.slice();window.DR=v._tr.driver;__G.vehicles.spawn=S0;const a=__G.player.actor||__G.player;a.enterVehicle(v,0,{instant:true});return[v.pos.x,v.pos.z]});await g.sim(4);
const h=await g.ev(()=>[__G.player.vehicle===B,RD.map(a=>[!!a.vehicle,a.removed||false,Math.round(Math.hypot(a.pos.x-B.pos.x,a.pos.z-B.pos.z)),a.ped?.st]),!!DR.vehicle]);
ok('stolen: player drives, passengers and driver are out',h[0]&&h[1].every(q=>!q[0])&&!h[2],h);ok('passengers run away',h[1].every(q=>!q[1]&&(q[3]==='flee'||q[3]==='cower')),h[1]);
// removal by the traffic system leaves nobody behind
const k=await g.ev(async()=>{const G=__G,o=S0;G.player.exitVehicle?.({force:true,fast:true});G.vehicles.spawn=(id,x,z,y,q={})=>o.call(G.vehicles,q.role==='traffic'?'bus':id,x,z,y,q);return 1});let c=null;for(let i=0;i<60&&!c;i++){await g.sim(1);c=await g.ev(()=>{const v=__G.vehicles.list.find(v=>v._tr&&v.model==='bus'&&v!==B);if(!v)return null;if(!v._tr.riders){__G.player.teleport(v.pos.x+Math.cos(v.yaw)*7,v.pos.z-Math.sin(v.yaw)*7);return null}window.R2=v._tr.riders.slice();__G.traffic.clear(v.pos.x,v.pos.z,5);return[__G.vehicles.list.includes(v),R2.map(a=>__G.actors.list.includes(a))]})}
ok('removed together with the bus',!!c&&!c[0]&&c[1].every(x=>!x),c);
const m=await g.ev(()=>{const c=__G.assets.meta.cars,o={};for(const id in c){const w=c[id].wheels;o[id]=Math.abs(w[0][2]-w[1][2])}return[o,['bus','firetruck'].map(id=>__G.vehicles.view.cabins.meta[id]?.tris),['bike1','bike2'].map(b=>__G.assets.meta.vehicles[b].fork?.axis)]});
ok('left and right wheel of an axle in line',Object.values(m[0]).every(d=>d<.012),m[0]);ok('bus and fire engine have a cabin',m[1].every(n=>n>1500),m[1]);ok('motorbikes have a fork axis',m[2].every(Boolean),m[2]);
const e=await g.errors();ok('no errors',!e.length,e.slice(0,3));console.log(bad?'FAILED '+bad:'ALL PASSED');await g.close();
