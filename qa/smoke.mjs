// Boots the game, walks, screenshots, prints errors + render stats. usage: node qa/smoke.mjs [out.png] ["off=traffic,peds"]
import {launch} from './lib.mjs';const t=Date.now();const g=await launch({q:process.argv[3]||''});
await g.ev(()=>{__G.input.touchMove={x:0,y:1}});await g.sim(2);await g.ev(()=>{__G.input.touchMove=null});await g.shot(process.argv[2]||'qa/out/smoke.png');
console.log('stats',JSON.stringify(await g.stats()),'t',Date.now()-t);const e=await g.errors();console.log(e.length+' module errors');e.forEach(x=>console.log(' -',x.slice(0,300)));g.logs.slice(0,15).forEach(l=>console.log('log',l.slice(0,200)));await g.close();
