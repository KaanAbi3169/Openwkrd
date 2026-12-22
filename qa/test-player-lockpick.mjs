// locked parked cars with and without a lockpick: node qa/test-player-lockpick.mjs
import {launch} from './lib.mjs';const g=await launch({q:'off=peds,missions,activities'});let bad=0;const ok=(c,n,x)=>{if(!c)bad++;console.log(c?'  ok':'FAIL',n,x===undefined?'':JSON.stringify(x))};
const run=(picks,o={})=>g.ev(([picks,o])=>{const G=__G,p=G.player,e=G.city.edges.find(e=>e.axis==='z'&&e.lanes>1&&!e.bridge&&e.len>55&&Math.abs(G.city.nodes[e.a].z)<250),R=G.city.lanePoint(e,e.a,30);
  p.exitVehicle({instant:true});if(window.v)G.vehicles.remove(v);window.v=G.vehicles.spawn('sedan',R.x,R.z,R.yaw,{persistent:true,role:'parked'});v.locked=o.locked??true;v.alarm=true;v._park=-1;if(o.owner)v.owner='player';
  const s=Math.sin(R.yaw),c=Math.cos(R.yaw);p.teleport(R.x+c*2.6,R.z-s*2.6,0);const inv=G.state.d.inventory;if(picks)inv.lockpick=picks;else delete inv.lockpick;
  const cr=[],snd=[],C=G.police.crime,A=G.audio.play;G.police.crime=(...a)=>{cr.push(a[0]);return C.apply(G.police,a)};G.audio.play=(n,...a)=>{snd.push(n);return A.call(G.audio,n,...a)};G.sim(.3);
  p.enterVehicle(v,0);let t=0;while(p.entering&&t<6){G.sim(1/30);t+=1/30;if(o.knock&&snd.includes('lockpick')){p.knockDown?.(1);o.knock=false}}
  G.sim(.2);G.police.crime=C;G.audio.play=A;return{in:p.vehicle===v,locked:v.locked,left:inv.lockpick||0,crime:cr.includes('steal_car'),glass:snd.includes('glass'),pick:snd.includes('lockpick'),alarm:(v.alarmUntil||0)>G.time,t:+t.toFixed(2)}},[picks,o]);
const q=await run(2),n=await run(0);
ok(q.in&&!q.locked,'gets in with lockpick',q);ok(!q.crime&&!q.glass&&!q.alarm&&q.pick,'quiet: no crime, glass or alarm');ok(q.left===1,'one lockpick spent',q.left);
ok(n.in&&n.glass&&n.crime&&n.alarm,'without: smash, alarm, crime as before',n);ok(q.t<n.t,'lockpick is quicker',[q.t,n.t]);
const u=await run(2,{locked:false});ok(u.in&&u.left===2,'unlocked car spends nothing',u.left);const w=await run(2,{owner:true});ok(w.in&&w.left===2,'own car spends nothing',w.left);
const k=await run(2,{knock:true});ok(!k.in&&k.left===2&&k.locked,'interrupted: lockpick kept, car stays locked',k);
const e=await g.errors();ok(!e.length,'no errors',e);console.log(bad?bad+' FAILED':'ALL OK');await g.close();process.exit(bad?1:0)
