// Ordinary streets at night, one per district: node qa/night.mjs dir district,district…
import {launch} from './lib.mjs';import fs from 'fs';
const [dir,list]=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});const g=await launch({q:'tier=3',w:844,h:390,dpr:1,seed:7});
for(const d of list.split(',')){await g.ev(async d=>{const G=__G,C=G.city,u=document.getElementById('ui');if(u)u.style.visibility='hidden';const E=C.edges.filter(e=>!e.bridge&&e.axis==='z'&&C.districtAt((C.nodes[e.a].x+C.nodes[e.b].x)/2,(C.nodes[e.a].z+C.nodes[e.b].z)/2)===d),e=E[E.length>>1],a=C.nodes[e.a],b=C.nodes[e.b],x=(a.x+b.x)/2,z=(a.z+b.z)/2;
 G.player.teleport(x+8,z-6,0);G.state.d.time=23;G.sky.setWeather('clear',0,40);for(let i=0;i<14;i++){G.sim(.25);G.state.d.time=23;await new Promise(r=>setTimeout(r,4))}const y=G.collision.groundAt(x+6,z-14);G.camera.cut({pos:[x+6,y+1.8,z-14],look:[x+3,y+3,z+20],fov:60});G.step(1/60)},d);await g.shot(`${dir}/${d}.png`)}
console.log(await g.errors());await g.close();
