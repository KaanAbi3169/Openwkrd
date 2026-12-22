// Runs a bank job from the door to the payout. node qa/test-heists.mjs altstadt|strand|zentral loud|stealth|con drill|safe|keypad
import {start,OFF} from './heist-lib.mjs';import assert from 'assert';
const [key='altstadt',ap='loud',method='drill',full]=process.argv.slice(2);const g=await start(full?{off:''}:{});const o=n=>`qa/out/h-${key}-${ap}-${n}.png`;
try{
 const id=await g.ev(([k,ap,m])=>{const H=__G.heists,B=H.banks.BANKS.find(b=>b.key===k),id=H.banks.bOf(B).id;__G.state.d.earned=5e6;__G.combat.give('smg',300);__G.combat.equip(__G.player,'smg');__G.player.armor=100;Object.assign(H.banks.prep(B),{car:true,drill:true,uniform:true,cams:true});window.ok=H.start(id,{plan:{approach:ap,crew:['mara','nadel','brecher'],mask:'bone'},method:m});return id},[key,ap,method]);
 assert(await g.ev(()=>ok),'start');await g.sim(.5);const cash0=(await g.st()).cash;
 console.log(await g.use(ap==='loud'?'Masken':ap==='stealth'?'Hintertür':'Techniker rein'));if(ap==='stealth')await g.solve(o('pick'));
 for(let i=0;i<40&&!(await g.ev(()=>__G.heists.active?.phase==='control'));i++){await g.sim(.25,.05);await g.page.waitForTimeout(15)}
 await g.sim(.6);console.log(JSON.stringify(await g.st()));await g.shot(o('in'));await g.ev(()=>{__G.player.invulnerable=true});
 if(ap==='con'){console.log(await g.use('Techniker spielen'));await g.page.screenshot({path:o('talk')});console.log(await g.ev(()=>{const m=document.querySelector('#ui .menu');return pick(1)}));await g.page.waitForTimeout(100)}
 console.log(await g.use('Alarmkasten'));await g.solve();assert(await g.ev(()=>__G.heists.banks.run.alarmedOff),'alarm off');
 await g.use('Tresor öffnen');await g.solve();if(key==='zentral'){await g.use('Zweite Sperre');await g.solve()}
 assert.equal(await g.ev(()=>__G.heists.active?.phase),'loot');await g.sim(4,.05);
 await g.ev(()=>{const r=__G.heists.banks.run,v=r.pts.vault,l=r.stacks[0];tp(v.x,v.z,v.y);__G.player.yaw=Math.atan2(l.x-v.x,l.z-v.z);if(__G.camera)__G.camera.yaw=__G.player.yaw});await g.sim(.3);await g.shot(o('vault'));
 for(let i=0;i<9;i++){const r=await g.ev(()=>{const r=__G.heists.banks.run;if(!r||r.weight>r.cap-1)return null;const s=r.stacks.filter(s=>s.left>0&&!s.locked).sort((a,b)=>b.value/b.w-a.value/a.w)[0];if(!s)return null;const o=[...__G.interact.list.values()].find(o=>o.id===s.iid);if(!o.when())return'blocked';tp(s.x,s.z,s.y);o.fn(o);return s.type});if(!r)break;await g.sim(4,.05)}
 let s=await g.st();console.log(JSON.stringify(s));assert(s.run.loot>0,'loot');if(ap==='loud'){await g.ev(()=>{const r=__G.heists.banks.run;r.resp=Math.min(r.resp,.5)});await g.sim(3,.05);await g.shot(o('cops'));console.log(JSON.stringify((await g.st()).run))}
 await g.ev(()=>{__G.interiors.exit({instant:true})});for(let i=0;i<20&&!(await g.ev(()=>__G.heists.active?.phase==='escape'));i++){await g.sim(.2);await g.page.waitForTimeout(15)}
 await g.sim(1);await g.shot(o('out'));console.log(JSON.stringify(await g.st()));
 // chauffeur leg
 const ch=await g.ev(()=>{const r=__G.heists.banks.run;if(r.car){__G.player.enterVehicle(r.car,0,{instant:true})}return !!r.car});assert(ch,'getaway car');await g.sim(1);await g.use('fahren lassen');let q;
 for(let i=0;i<14;i++){await g.sim(5,.05);q=await g.ev(()=>{const r=__G.heists.banks.run;__G.police.clear?.();if(!r)return null;return[r.car.speed|0,Math.hypot(r.car.pos.x-r.hide.x,r.car.pos.z-r.hide.z)|0,r.car.autopilot?.prog|0,r.chauf,__G.police.stars]});if(i===1)await g.shot(o('drive'));if(!q)break}console.log('drive',JSON.stringify(q));
 if(q){await g.ev(()=>{const r=__G.heists.banks.run;__G.police.clear?.();__G.activities.K.putVehicle(r.car,r.hide.x,r.hide.z,0);__G.police.stars=0});await g.sim(1)}
 await g.page.waitForTimeout(150);await g.page.screenshot({path:o('pay')});s=await g.st();console.log(JSON.stringify(s));assert(s.E.some(e=>e.startsWith('heistPass')),'pass');assert(s.cash>cash0,'paid');console.log('PASS',key,ap,s.cash-cash0);
}catch(e){console.log('FAIL',e.message.slice(0,900));console.log(JSON.stringify(await g.st()));await g.shot('qa/out/h-fail.png')}
await g.done();
