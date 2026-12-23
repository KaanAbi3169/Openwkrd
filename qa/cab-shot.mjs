// Cabin check: node qa/cab-shot.mjs model hour weather out-prefix [tier]   -> _in (cockpit driving left) _out (outside, close)
import {launch} from './lib.mjs';const [model='sedan',hour='13',wx='clear',out='qa/out/cab',tier='2']=process.argv.slice(2);
const g=await launch({q:'tier='+tier,w:900,h:420,auto:true});
await g.ev(({model,hour,wx})=>{const G=__G;G.state.d.time=+hour;G.sky.setWeather(wx,.1,50);const p=G.player;for(const v of [...G.vehicles.list])if(Math.hypot(v.pos.x-60,v.pos.z-183)<25)G.vehicles.remove(v);const v=G.vehicles.spawn(model,60,183,0,{persistent:true});window.__v=v;p.enterVehicle(v,0,{instant:true});v.engineOn=true},{model,hour,wx});
await g.sim(8);await g.ev(()=>{const G=__G;G.state.d.time=G.state.d.time;const v=__v;v.pos.set(60,v.pos.y,183);G.input.tap('view');G.input.touchSteer=.35;G.input.down('gas')});await g.sim(2.2);
await g.shot(out+'_in.png');console.log(model,await g.ev(()=>{const v=__v,c=v.cab;return{kmh:v.speed*3.6|0,rpm:+v.rpm.toFixed(2),cab:!!c,mode:__G.camera.inCar,wipe:v.wipeT,rain:__G.sky.rain,u:c&&{k:c.cab.material.userData.u.uKmh.value|0,s:+c.cab.material.userData.u.uSteer.value.toFixed(2)}}}));
await g.ev(()=>{const G=__G,v=__v;G.input.up('gas');G.input.touchSteer=null;G.input.tap('view');v.vel.set(0,0,0);v.speed=0;v.scr=.8});await g.sim(.3);
await g.ev(()=>{const G=__G,v=__v;const f=[Math.sin(v.yaw),Math.cos(v.yaw)],l=[Math.cos(v.yaw),-Math.sin(v.yaw)],z=v.m.max[2]+1.6;G.vehicles.view.wear(v);G.camera.cut({pos:[v.pos.x+f[0]*z+l[0]*2,v.pos.y+v.m.max[1]+.35,v.pos.z+f[1]*z+l[1]*2],look:[v.pos.x+f[0]*.4,v.pos.y+v.m.max[1]*.62,v.pos.z+f[1]*.4],fov:42})});await g.sim(.35);
await g.shot(out+'_out.png');console.log(JSON.stringify(await g.errors()).slice(0,600),g.logs.slice(0,3).map(x=>String(x).slice(0,900)));await g.close();
