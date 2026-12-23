// Road artefact isolation: node qa/road-shot.mjs hour out-prefix [tier] [fov-h]  -> one frame per disabled render component, same camera
import {launch} from './lib.mjs';const [hour='17',out='qa/out/road',tier='2',scale='1']=process.argv.slice(2);
const g=await launch({q:'tier='+tier,w:844,h:390,dpr:2});
await g.ev(({hour,scale})=>{const G=__G;G.state.d.time=+hour;G.sky.setWeather('clear',.1,50);G.player.pos.set(60,G.collision.groundAt(60,150),150);G.camera.cut({pos:[44,1.7,190],look:[44,0,176],fov:60})},{hour,scale});
await g.sim(1.5);
const V={base:()=>{},nocontact:()=>{__G.render.post.dbg.cs=0},noao:()=>{__G.render.post.dbg.ss=0},noshadow:()=>{__G.render.post.dbg.ss=1;__G.render.sunLight.castShadow=false}};
for(const k in V){await g.ev(V[k]);await g.shot(out+'_'+k+'.png')}
console.log(JSON.stringify(await g.errors()).slice(0,400),g.logs.slice(0,3));await g.close();
