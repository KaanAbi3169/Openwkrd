// Falls into the water all around the coast and swims back to land without jumping: must always get out. node qa/test-swim.mjs
import {launch} from './lib.mjs';
const g=await launch({q:'nostory=1&off=traffic,peds,police'});const out=await g.ev(()=>{const G=__G,P=G.player,r=[];
 for(const [x,z] of [[256,-410],[256,0],[256,200],[-300,0],[-256,-300],[137,585],[0,-640],[420,100],[420,-300],[-100,600],[256,-250],[-256,250]]){// find nearest land node, swim toward it
  P.teleport(x,z,0,G.city.waterY??-1);G.sim(1);const s0=!!P.swimming;const n=G.city.nodes.slice().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];let t=0;for(;t<60;t+=.5){G.camera.yaw=Math.atan2(n.x-P.pos.x,n.z-P.pos.z);G.input.touchMove={x:0,y:1};G.sim(.5);if(!P.swimming&&t>1)break}G.input.touchMove=null;G.sim(3);r.push({from:[x,z],swam:s0,out:!P.swimming&&P.grounded&&P.pos.y>-.4,t,pos:[P.pos.x|0,P.pos.y.toFixed(1),P.pos.z|0],hp:P.health|0})}return r});
for(const o of out)console.log(JSON.stringify(o));console.log(await g.errors());await g.shot('qa/out/swim.png');await g.close();
