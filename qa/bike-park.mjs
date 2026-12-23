// parked motorbike on its stand, then with a rider (stand folded), plus a tyre close-up: node qa/bike-park.mjs bike1
import {launch} from './lib.mjs';const m=process.argv[2]||'bike1',g=await launch({q:'tier=3&off=traffic,peds',w:844,h:460,dpr:1});
await g.ev(m=>{const G=__G,P=G.player.pos;G.state.d.time=14;G.sky.setWeather('clear',.1,50);window.VS=G.vehicles.spawn(m,P.x+13,P.z+3,0,{persistent:true})},m);await g.sim(2);
const at=async(n,p,l)=>{await g.ev(([p,l])=>{const q=VS.pos;__G.camera.cut({pos:[q.x+p[0],q.y+p[1],q.z+p[2]],look:[q.x+l[0],q.y+l[1],q.z+l[2]],fov:42})},[p,l]);await g.sim(.4);await g.ev(()=>{for(let i=0;i<5;i++)__G.render.draw(1/20)});await g.shot(`qa/out/park_${m}_${n}.png`)};
await at('front',[.4,.9,3],[0,.55,0]);await at('left',[2,.6,.4],[0,.45,0]);await at('tyre',[.9,.55,1.5],[0,.3,.7]);const a=await g.ev(()=>[VS.br,VS.standA]);
await g.ev(()=>{const P=__G.player.pos,n=__G.actors.spawn({kind:'civ',x:P.x+3,z:P.z});n.sitIn(VS,0)});await g.sim(2);await at('ride',[2,.6,.4],[0,.45,0]);console.log(m,a,await g.ev(()=>[VS.br,VS.standA]),await g.errors());await g.close();
