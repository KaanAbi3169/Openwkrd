// Visual walk through the opening: real dialogue UI, screenshots of every camera setup. usage: node qa/shot-missions.mjs [missionId] [shots] [phase]
import {launch} from './lib.mjs';
const id=process.argv[2]||'m01',N=+(process.argv[3]||16),ph=+(process.argv[4]||0);const g=await launch({q:'nostory=1',touch:true});
await g.ev(([id,ph])=>{__G.missions.start(id,{force:true,phase:ph})},[id,ph]);let last='';let k=0;
for(let i=0;i<N*14&&k<N;i++){await g.ev(async()=>{for(let j=0;j<4;j++){__G.sim(.1);await new Promise(r=>setTimeout(r,0))}});const t=await g.ev(()=>{const c=__G.camera3.position;return[document.querySelector('.dlg .tx')?.textContent||'',__G.missions.active?.phase,Math.round(c.x/3)+','+Math.round(c.z/3)].join('|')});
  if(t!==last){last=t;if(k%1===0)await g.shot(`qa/out/ms-${id}-${String(k).padStart(2,'0')}.png`);console.log(k,t.slice(0,110));k++;await g.ev(()=>{const d=document.querySelector('.dlg');if(d){d.click()}})}else await g.ev(()=>{const d=document.querySelector('.dlg');if(d)d.click()})}
console.log(await g.errors());await g.close();
