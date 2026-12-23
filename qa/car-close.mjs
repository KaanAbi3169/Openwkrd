// Fixed close views of parked cars: node qa/car-close.mjs out-prefix tier hour models(comma) views(comma of side,front,rear,wheel)
import {launch} from './lib.mjs';const [out='qa/out/car',tier='3',hour='15',models='compact',views='front,side,rear,wheel']=process.argv.slice(2);
const g=await launch({q:`tier=${tier}`,w:844,h:390,dpr:1.5});
for(const m of models.split(',')){const ok=await g.ev(([m,h])=>{const G=__G;G.state.d.time=+h;G.sky.setWeather('clear',.1,50);if(window.CAR)G.vehicles.remove(window.CAR);const P=G.player.pos;const v=window.CAR=G.vehicles.spawn(m,P.x+6,P.z,0,{persistent:true});return v?[v.pos.x,v.pos.y,v.pos.z,v.m.max[0],v.hz,v.m.wheels[0][2],v.m.wheelR]:null},[m,hour]);if(!ok){console.log('no model',m);continue}
 let [x,y,z,hx,hz,wz,R]=ok;await g.sim(1.5);for(const v of views.split(',')){[x,y,z]=await g.ev(()=>{const p=CAR.pos;return[p.x,p.y,p.z]});const V={front:[[x-hx-1.9,y+1.35,z+hz+2.1],[x,y+.55,z+.3]],side:[[x-hx-4.3,y+1.2,z+.2],[x,y+.65,z]],rear:[[x-hx-1.9,y+1.35,z-hz-2.1],[x,y+.55,z-.3]],wheel:[[x-hx-1.05,y+R+.18,z+wz+.4],[x-hx,y+R,z+wz]]}[v];
 await g.ev(V=>{__G.camera.cut({pos:V[0],look:V[1],fov:V[2]||42})},V);await g.sim(.4);await g.ev(()=>{for(let i=0;i<8;i++)__G.render.draw(1/20)});await g.shot(`${out}_${m}_${v}.png`)}}
console.log((await g.errors()).map(e=>e.slice(0,300)));await g.close();
