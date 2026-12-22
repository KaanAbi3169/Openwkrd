// Clouds at level view and 60 deg up. usage: node qa/test-clouds.mjs [hours]
import {launch} from './lib.mjs';const g=await launch({q:'tier=2&off=terrain,props,camera,player,actors,characters,vehicles,traffic,peds,police,missions,combat,ui,buildings'});await g.ev(()=>{__G.camera.lateUpdate=()=>{}});
for(const h of (process.argv[2]||'12,19.4,23').split(','))for(const e of [12,60]){await g.ev(([h,e])=>{const G=__G,c=G.camera3,a=e*Math.PI/180;G.state.d.time=+h;G.sky.setWeather('clear',0,99);c.position.set(300,16,310);c.lookAt(300-Math.cos(a)*.7,16+Math.sin(a),310+Math.cos(a)*.7);c.updateMatrixWorld()},[h,e]);await g.shot(`qa/out/render-cl-${h}-${e}.png`)}
console.log(await g.errors(),g.logs.slice(0,4));await g.close();
