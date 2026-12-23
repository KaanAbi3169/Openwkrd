// The 20 fixed comparison views (same place, angle, hour, weather, tier, random seed every time): node qa/views.mjs out-dir tier view,view…
// Pictures come from the running game. Without a list all views are taken; split the list over several processes to save time.
import {launch} from './lib.mjs';import fs from 'fs';
const [out='qa/out/views',tier='3',list='']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
export const VIEWS=['face','body','run','sport','cockpit','facade','tower','shops','crossing','asphalt','sunrise','day','night','rain','park','harbour','water','interior','panorama','hud','hudportrait'];
const want=list?list.split(','):VIEWS,port=want.includes('hudportrait')&&want.length===1;
const g=await launch({q:'tier='+tier,w:port?390:844,h:port?844:390,dpr:port?1:1.5,seed:7,touch:want.every(v=>v.startsWith('hud'))});
await g.ev(()=>{const G=__G,C=G.city;
  const street=(d,axis='z')=>{const E=C.edges.filter(e=>!e.bridge&&e.axis===axis&&C.districtAt((C.nodes[e.a].x+C.nodes[e.b].x)/2,(C.nodes[e.a].z+C.nodes[e.b].z)/2)===d);const e=E[E.length>>1];const a=C.nodes[e.a],b=C.nodes[e.b];return{x:(a.x+b.x)/2,z:(a.z+b.z)/2,a,b,e}};
  const put=(x,z)=>{G.player.teleport(x,z,0)};
  window.V={street,put,async settle(h,w='clear',n=16){G.state.d.time=h;G.sky.setWeather(w,.1,500);for(let i=0;i<n;i++){G.sim(.25);G.state.d.time=h;await new Promise(r=>setTimeout(r,4))}if(w==='rain'&&G.sky.uniforms)G.sky.uniforms.uWet.value=1},
   cut(p,l,f=50){G.camera.cut({pos:p,look:l,fov:f});G.step(1/60)},y:(x,z)=>G.collision.groundAt(x,z)}});
const S={
 face:async()=>g.ev(async()=>{const G=__G,P=G.player;await V.settle(11);const f=P.yaw,h=P.bone?.('Head')||null,y=P.pos.y+1.66;V.cut([P.pos.x+Math.sin(f+.35)*.62,y+.02,P.pos.z+Math.cos(f+.35)*.62],[P.pos.x,y-.01,P.pos.z],32)}),
 body:async()=>g.ev(async()=>{const G=__G,P=G.player;await V.settle(11);const f=P.yaw+.5;V.cut([P.pos.x+Math.sin(f)*3,P.pos.y+1.35,P.pos.z+Math.cos(f)*3],[P.pos.x,P.pos.y+.93,P.pos.z],42)}),
 run:async()=>g.ev(async()=>{const G=__G,P=G.player;await V.settle(11);G.camera.release?.();G.sim(.6);const beg=G.input.begin.bind(G.input);G.input.begin=()=>{beg();G.input.move.x=0;G.input.move.y=1};for(let i=0;i<40;i++)G.step(1/30);const f=P.yaw+1.35;V.cut([P.pos.x+Math.sin(f)*3.2,P.pos.y+1.1,P.pos.z+Math.cos(f)*3.2],[P.pos.x,P.pos.y+.9,P.pos.z],44)}),
 sport:async()=>g.ev(async()=>{const G=__G,s=V.street('sonnenberg');V.put(s.x+9,s.z-9);await V.settle(16);for(const v of [...G.vehicles.list])if(Math.hypot(v.pos.x-s.x,v.pos.z-s.z)<18)G.vehicles.remove(v);const v=G.vehicles.spawn('sport',s.x+2.4,s.z,0,{persistent:true,paint:'#a11212'});G.sim(1);const p=v.pos;V.cut([p.x-2.9,p.y+1.25,p.z+4.1],[p.x,p.y+.5,p.z+.2],44)}),
 cockpit:async()=>g.ev(async()=>{const G=__G,s=V.street('downtown');V.put(s.x+4,s.z);await V.settle(15);for(const v of [...G.vehicles.list])if(Math.hypot(v.pos.x-s.x,v.pos.z-s.z)<18)G.vehicles.remove(v);const v=G.vehicles.spawn('sedan',s.x+2.4,s.z,0,{persistent:true});G.sim(.5);G.player.pos.set(v.pos.x+1.6,v.pos.y,v.pos.z);G.player.enterVehicle(v,0);G.camera.release?.();G.camera.cockpit=true;G.sim(4)}),
 facade:async()=>g.ev(async()=>{V.put(52,166);await V.settle(15);__G.player.pos.set(40,V.y(40,150),150);V.cut([53,1.7,168],[60,4,158],60)}),
 tower:async()=>g.ev(async()=>{const G=__G,s=V.street('downtown');V.put(s.x+6,s.z);await V.settle(15);const B=G.city.buildings.filter(b=>b.district==='downtown'&&b.floors>24).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z))[0];const d=B.door,k=V.y(d.x,d.z);G.player.pos.set(d.x+Math.sin(d.yaw)*30,k,d.z+Math.cos(d.yaw)*30+9);G.sim(1);const c=Math.cos(d.yaw),q=Math.sin(d.yaw);V.cut([d.x+q*30+c*14,k+7,d.z+c*30-q*14],[B.x,k+22,B.z],62)}),
 shops:async()=>g.ev(async()=>{const s=V.street('altstadt');V.put(s.x+9,s.z);await V.settle(14);__G.player.pos.x-=3;V.cut([s.x-2,V.y(s.x,s.z)+1.7,s.z-6],[s.x+14,V.y(s.x,s.z)+2.2,s.z+6],58)}),
 crossing:async()=>g.ev(async()=>{const s=V.street('neon');const n=s.a;V.put(n.x+13,n.z+11);await V.settle(13);V.cut([n.x+15,V.y(n.x,n.z)+4.2,n.z+15],[n.x-2,V.y(n.x,n.z)+.4,n.z-2],58)}),
 asphalt:async()=>g.ev(async()=>{const G=__G,s=V.street('gosse');V.put(s.x+9,s.z);await V.settle(17);for(const v of [...G.vehicles.list])if(Math.hypot(v.pos.x-s.x,v.pos.z-s.z)<30)G.vehicles.remove(v);V.cut([s.x+1,V.y(s.x,s.z)+.45,s.z],[s.x+1.5,V.y(s.x,s.z)+.15,s.z+12],55)}),
 sunrise:async()=>g.ev(async()=>{const s=V.street('altstadt');V.put(s.x+8,s.z-10);await V.settle(6.6);V.cut([s.x+6,V.y(s.x,s.z)+1.8,s.z-14],[s.x+4,V.y(s.x,s.z)+4,s.z+20],60)}),
 day:async()=>g.ev(async()=>{const s=V.street('downtown');V.put(s.x+8,s.z-10);await V.settle(13);V.cut([s.x+6,V.y(s.x,s.z)+1.8,s.z-14],[s.x+3,V.y(s.x,s.z)+6,s.z+20],60)}),
 night:async()=>g.ev(async()=>{const s=V.street('neon');V.put(s.x+8,s.z-10);await V.settle(22);V.cut([s.x+6,V.y(s.x,s.z)+1.8,s.z-14],[s.x+3,V.y(s.x,s.z)+5,s.z+20],60)}),
 rain:async()=>g.ev(async()=>{const s=V.street('gosse');V.put(s.x+8,s.z-10);await V.settle(20.2,'rain');V.cut([s.x+4,V.y(s.x,s.z)+1.6,s.z-14],[s.x+2,V.y(s.x,s.z)+2,s.z+20],60)}),
 park:async()=>g.ev(async()=>{const x=46,z=-230;V.put(x,z);await V.settle(15);V.cut([x-4,V.y(x,z)+1.8,z-8],[x+6,V.y(x,z)+2.4,z+14],60)}),
 harbour:async()=>g.ev(async()=>{const s=V.street('hafen','x');V.put(s.x,s.z+6);await V.settle(16);V.cut([s.x-10,V.y(s.x,s.z)+2.2,s.z+7],[s.x+14,V.y(s.x,s.z)+4,s.z-3],60)}),
 water:async()=>g.ev(async()=>{const x=560,z=440;V.put(x,z);await V.settle(17);V.cut([x+9,V.y(x,z)+2,z+34],[x+22,-1,z+80],58)}),
 interior:async()=>g.ev(async()=>{const G=__G,b=G.city.buildings.find(b=>b.poi==='bank')||G.city.buildings[0];V.put(b.door.x,b.door.z);await V.settle(12,'clear',4);await G.interiors.enter(b,{instant:true});for(let i=0;i<8;i++){G.sim(.2);await new Promise(r=>setTimeout(r,30))}const p=G.player.pos,f=G.player.yaw;V.cut([p.x-Math.sin(f)*.3,p.y+1.75,p.z-Math.cos(f)*.3],[p.x+Math.sin(f)*8,p.y+1.2,p.z+Math.cos(f)*8],68);G.player.pos.y-=0;G.player.object&&(G.player.object.visible=false)}),
 panorama:async()=>g.ev(async()=>{V.put(239,-60);await V.settle(17.4);V.cut([330,42,250],[60,30,-60],55)}),
 hud:async()=>g.ev(async()=>{await V.settle(13);__G.camera.release?.();__G.sim(1)}),hudportrait:async()=>g.ev(async()=>{await V.settle(13);__G.camera.release?.();__G.sim(1)})};
let first=true;for(const v of want){try{await S[v]();const hud=v.startsWith('hud');await g.ev(async hud=>{const ui=document.getElementById('ui');if(ui)ui.style.visibility=hud?'':'hidden';for(let i=0;i<8;i++){__G.render.draw(1/20);await new Promise(r=>setTimeout(r,8))}},hud);await g.page.screenshot({path:`${out}/${v}.png`});const s=await g.stats();console.log(v,JSON.stringify(s))}catch(e){console.log('FAIL',v,String(e.message).slice(0,300))}}
const stubs=await g.ev(()=>__G.errors.slice(0,5));console.log('errors',JSON.stringify(stubs).slice(0,600),g.logs.slice(0,3));await g.close();
