// Contact start, death -> fail -> retry, save/resume data. usage: node qa/test-mission-flow.mjs
import {launch} from './lib.mjs';
const g=await launch({q:'autodialog=1&story=1'});
console.log(JSON.stringify(await g.ev(async()=>{const G=__G,M=G.missions,P=G.player,o={};const sim=async n=>{for(let i=0;i<n;i++){G.sim(.25);await new Promise(r=>setTimeout(r,0))}};
 await sim(8);o.auto=M.active?.id||null;M.abort?.();await sim(4);
 G.state.d.missions&&(o.saveKeys=Object.keys(G.state.d.missions));
 M.start('m03',{force:true});await sim(12);o.started=M.active?.id;const lk=G.input.locked;
 P.invulnerable=false;G.combat.damage(P,9999,{type:'test'});o.dead=!!(P.dead||P.dying);await sim(16);o.fail=M.lastFailed&&{r:M.lastFailed.reason,p:M.lastFailed.phase};o.activeAfterDeath=!!M.active;
 await sim(40);o.respawned=!(P.dead||P.dying);o.retry=M.retry();await sim(6);o.active=M.active?.id;o.hp=P.health;o.lockBefore=lk;M.abort();await sim(4);
 o.lock=G.input.locked;o.left=G.actors.list.filter(a=>a._mission).length+G.vehicles.list.filter(a=>a._mission).length;o.next=M.next()?.id;o.avail=M.available().map(m=>m.id);o.errs=G.errors.slice(0,4);return o})));await g.close();
