// bus / fire engine interiors: node qa/cabin-heavy.mjs model [tier] -> qa/out/cab_<model>_{front,side,rear,eye,eyeside}.png
import {launch} from './lib.mjs';const m=process.argv[2]||'bus',g=await launch({q:`tier=${process.argv[3]||3}`,w:844,h:390,dpr:1});
await g.ev(m=>{const G=__G,P=G.player.pos;G.state.d.time=13;G.sky.setWeather('clear',.1,50);const v=window.VS=G.vehicles.spawn(m,P.x+7,P.z,0,{persistent:true});for(let i=0;i<(v.M.seats||4);i++){const n=G.actors.spawn({kind:'civ',x:P.x+3,z:P.z});n.sitIn(v,i)}},m);await g.sim(.8);
const at={front:[[-1.6,1.9,1,2.6],[0,1.7,1,-1.5]],side:[[-1,2.1,0,3],[0,1.6,0,1.6],1],rear:[[-1,2.2,0,-2],[0,1.6,0,-1],1],over:[[.9,2.1,1,1.5],[.4,1.6,1,-1.5]]};
for(const [k,[a,b,side]] of Object.entries(at)){await g.ev(([a,b,side])=>{const v=VS,p=v.pos,w=([x,y,h,z])=>[p.x+x*(side&&x?v.hx+1.7:1),p.y+y,p.z+h*v.hz+z];__G.camera.cut({pos:w(a),look:w(b),fov:50})},[a,b,side]);await g.sim(.3);await g.ev(()=>{for(let i=0;i<5;i++)__G.render.draw(1/20)});await g.shot(`qa/out/cab_${m}_${k}.png`)}
// the driver's own eyes
await g.ev(()=>{const v=VS;for(const a of v.occupants.slice())a?.leaveVehicle?.({silent:true});for(const a of __G.actors.list.slice())if(a!==__G.player&&Math.hypot(a.pos.x-v.pos.x,a.pos.z-v.pos.z)<9)__G.actors.remove(a);__G.camera.release();__G.player.sitIn(v,0);__G.camera.cockpit=true});await g.sim(1);
for(const [k,y] of [['eye',0],['eyeside',-.7]]){await g.ev(y=>{__G.camera.yaw=VS.yaw+y},y);await g.sim(.1);await g.ev(()=>{for(let i=0;i<5;i++)__G.render.draw(1/20)});await g.shot(`qa/out/cab_${m}_${k}.png`)}
console.log(m,await g.ev(()=>[!!VS.cab,__G.camera.inCar,__G.player.vehicle===VS]),await g.errors());await g.close();
