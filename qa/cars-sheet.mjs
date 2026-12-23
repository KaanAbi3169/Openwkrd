// Contact sheet of vehicle previews: node qa/cars-sheet.mjs out.png yaw pitch id,id,… [cols w h]
import {launch} from './lib.mjs';const [out,yaw='.7',pitch='.22',ids='',cols='4',w='480',h='300',mods='{}']=process.argv.slice(2);
const g=await launch({w:cols*w,h:Math.ceil((ids?ids.split(',').length:26)/cols)*h,q:'tier=2'});
console.log(await g.errors());await g.ev(({ids,yaw,pitch,cols,w,h,mods})=>{const G=__G,V=G.vehicles,L=ids?ids.split(','):Object.keys(V.models);const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99999;background:#444;display:flex;flex-wrap:wrap;align-content:flex-start';document.body.append(d);
 for(const id of L){const o=V.previewObject(id,{mods});const m=V.models[id];const i=new Image();i.src=G.render.thumbnail(o,{w,h,yaw,pitch,dist:1,bg:'#8d959c'});i.width=w;i.height=h;d.append(i);o.dispose()}},{ids,yaw:+yaw,pitch:+pitch,cols:+cols,w:+w,h:+h,mods:JSON.parse(mods)});
await new Promise(r=>setTimeout(r,600));await g.page.screenshot({path:out});console.log((await g.errors()).slice(0,5),g.logs.slice(0,4).map(x=>String(x).slice(0,900)));await g.close();
