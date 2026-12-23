// NPC drivers behind clear glass: node qa/driver-view.mjs - models(comma) -> qa/out/drv_<model>.png
import {launch} from './lib.mjs';const g=await launch({q:'tier=3',w:844,h:390,dpr:1});
const list=(process.argv[3]||'sedan,minivan,truck,offroad,muscle,compact').split(',');
for(const m of list){await g.ev(m=>{const G=__G,P=G.player.pos;G.state.d.time=13;if(window.VS){VS.occupants[0]?.leaveVehicle?.();G.vehicles.remove(VS)}const v=window.VS=G.vehicles.spawn(m,P.x+6,P.z,0,{persistent:true}),n=G.actors.spawn({kind:'civ',x:P.x+3,z:P.z});n.sitIn(v,0)},m);await g.sim(.6);
 await g.ev(()=>{const v=VS,p=v.pos,h=v.m.max[1];__G.camera.cut({pos:[p.x+v.hx+1.5,p.y+h*.86,p.z+v.hz*.75],look:[p.x+.1,p.y+h*.66,p.z+.1],fov:42})});await g.sim(.4);await g.ev(()=>{for(let i=0;i<6;i++)__G.render.draw(1/20)});await g.shot(`qa/out/drv_${m}.png`)}
console.log(await g.errors());await g.close();
