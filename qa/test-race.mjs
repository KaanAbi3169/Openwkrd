// Drives a whole race with an autopilot in the player's car. node qa/test-race.mjs [route] [mode] [skill]
import {launch} from './lib.mjs';const [R='neon',mode='race',sk='1.15']=process.argv.slice(2);
const g=await launch({q:'nostory=1&off=peds,police,props,traffic,buildings,terrain,sky'});await g.sim(1);
await g.ev(([R,mode,sk])=>{const A=__G.activities,r=A.race.byId(R);__G.state.d.cash=5000;window.E=[];__G.bus.on('raceEnd',e=>E.push(e));__G.bus.on('activityEnd',e=>E.push(e));A.race.go(r,mode,mode==='race'?500:0);__G.vehicles.playerInput=true;const a=A.K.autopilot(__G.player.vehicle,r.L,{speed:36,skill:+sk,ghost:4});a.chauffeur=true},[R,mode,sk]);
await g.sim(2);if(mode==='race')await g.shot('qa/out/race1.png');let n=0,d;const T0=Date.now();
while(!(d=await g.ev(()=>({E,m:__G.state.d.cash,x:__G.activities.race.cur?.race&&[__G.activities.race.cur.race.rank,__G.activities.race.cur.race.t|0,__G.activities.race.cur.race.me.prog|0,...__G.activities.race.cur.race.field.map(f=>f.ap.prog|0)]}))).E.length&&Date.now()-T0<44000){await g.sim(6,1/20);if(++n===2&&mode==='race')await g.shot('qa/out/race2.png');if(n%4===0)console.log(JSON.stringify(d.x))}
console.log(JSON.stringify(d));if(d.E.length&&mode==='race'){await g.page.waitForTimeout(200);await g.page.screenshot({path:'qa/out/race3.png'})}
console.log(await g.errors(),g.logs.slice(0,5));await g.close();
