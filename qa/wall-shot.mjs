// Facade close-ups from fixed cameras: node qa/wall-shot.mjs out-prefix [tier] [hour] [indices] -> <prefix>_<n>.png, prints window stats
import {launch} from './lib.mjs';const [out='qa/out/wall',tier='2',hour='15',idx='']=process.argv.slice(2);
const C=[[[53,1.7,168],[60,4,158]],[[53.5,1.7,150],[58,1.6,147]],[[46,1.7,140],[60,8,128]],[[34.5,1.7,150],[29,3,142]],[[66,1.7,184.5],[72,3.5,174]],[[78,1.7,184],[82,1.6,178]],[[53,7,160],[58,7,157]],[[-60,1.7,184],[-66,4,174]]];
const g=await launch({q:'tier='+tier,w:844,h:390,dpr:2});
for(let i=0;i<C.length;i++){if(idx&&!idx.split(',').includes(''+i))continue;await g.ev(({hour,c})=>{const G=__G;G.state.d.time=+hour;G.sky.setWeather('clear',.1,50);G.player.pos.set(40,G.collision.groundAt(40,150),150);G.camera.cut({pos:c[0],look:c[1],fov:60})},{hour,c:C[i]});await g.sim(1.2);
  console.log(i,JSON.stringify(await g.ev(()=>__G.buildings.windows.stats())));await g.shot(out+'_'+i+'.png')}
console.log(JSON.stringify(await g.errors()).slice(0,400));await g.close();
