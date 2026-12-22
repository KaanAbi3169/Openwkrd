import {launch} from './lib.mjs';
const port=process.argv[2]==='port',tabs=(process.argv[3]||'paint,wheels,perf').split(',');
const g=await launch({w:port?390:844,h:port?844:390,q:'off=traffic,peds,police'});
try{const r=await g.ev(()=>{const G=__G;G.state.d.cash=5e5;const b=G.city.buildings[G.city.pois.garage[1]],k=G.empire.kerb(b);const v=window.__v=G.vehicles.spawn('coupe',k.x,k.z,k.yaw,{paint:'#1f6fd6'});v.stolenBy='player';G.player.teleport(k.x+3,k.z,0);G.player.enterVehicle(v,0,{instant:true});G.garage.open(v,b);return{kerb:k,door:[b.door.x,b.door.z],tabs:[...document.querySelectorAll('.bs-tabs button')].map(x=>x.dataset.id)}});console.log(JSON.stringify(r));
for(const t of tabs){await g.ev(t=>document.querySelector(`.bs-tabs button[data-id="${t}"]`)?.click(),t);await g.sim(1);await g.shot(`qa/out/garage-${port?'p':'l'}-${t}.png`)}
// buy the first priced option of every tab
for(const t of r.tabs){const q=await g.ev(t=>{const G=__G,f0=G.state.funds(),m0=JSON.stringify(__v.mods);document.querySelector(`.bs-tabs button[data-id="${t}"]`).click();const rows=[...document.querySelectorAll('.bs-it:not(.dis)')];if(rows.length>1)rows[1].click();const b=document.querySelector('.bs-act .pri');const lab=b?.textContent;if(b&&!b.disabled&&!/sell|scrap/.test(t))b.click();window.__q=[f0,m0];return lab},t);await g.sim(3.2);console.log(t,q,JSON.stringify(await g.ev(()=>[__G.state.funds()-__q[0],__v.mods,!!document.querySelector('.bs-cf')])));await g.ev(()=>document.querySelector('.bs-cf .bs-act button')?.click())}
await g.shot(`qa/out/garage-${port?'p':'l'}-end.png`);
await g.ev(()=>document.querySelector('.bs-x')?.click());await g.sim(2);await g.shot(`qa/out/garage-${port?'p':'l'}-out.png`);
console.log(await g.ev(()=>[!!document.querySelector('.bs'),__G.input.locked,__G.paused,__v.pos.x|0,__v.pos.z|0,__G.player.vehicle===__v,__v.removed]),await g.errors(),g.logs.filter(l=>!/404/.test(l)).slice(0,9))}finally{await g.close()}
