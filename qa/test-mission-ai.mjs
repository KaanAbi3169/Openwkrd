// Real physics check of mission AI cars (no teleporting of AI). usage: node qa/test-mission-ai.mjs [missionId] [phase] [gameSeconds]
import {launch} from './lib.mjs';
const [id,ph,T]=[process.argv[2]||'m08',+(process.argv[3]||1),+(process.argv[4]||40)];
const g=await launch({q:'autodialog=1&nostory=1'});
console.log(await g.ev(async([id,ph,T])=>{const G=__G,M=G.missions,P=G.player;G.traffic&&(G.traffic.density=0);M.start(id,{force:true,phase:ph});const out=[];const t0=G.time?.t;let n=0;
 for(let t=0;t<T+25;t+=.25){G.sim(.25);P.health=100;await new Promise(r=>setTimeout(r,0));const r=M.run;if(!r){out.push('no run '+JSON.stringify(M.lastFailed||''));break}
  for(const s of[...r.steps]){if(s.type==='getIn'&&P.vehicle!==s.v){P.teleport(s.v.pos.x+2,s.v.pos.z,0,s.v.pos.y);P.enterVehicle(s.v,0,{instant:true})}
   if(s.type==='goto'&&s.p){const v=P.vehicle||s.v;if(v){v.pos.x=s.p.x;v.pos.z=s.p.z;v.vel.set(0,0,0)}else P.teleport(s.p.x,s.p.z,0,s.p.y)}}
  if(++n%16===0)out.push(Math.round(t)+'s '+[...r.steps].map(s=>s.type)+' '+[...r.drivers].slice(0,4).map(d=>`i${d.i}/${d.pts?.length} ${Math.round(d.v.pos.x)},${Math.round(d.v.pos.z)} v${d.v.speed.toFixed(1)}`).join(' | '))}
 return out.join('\n')+'\n'+JSON.stringify(G.errors.slice(0,4))},[id,ph,T]));await g.close();
