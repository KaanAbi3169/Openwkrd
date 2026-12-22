// Buildings: geometry sanity, free doors and sidewalks, door animation, entering. usage: node qa/test-bldnan.mjs
import {launch} from './lib.mjs';const g=await launch({q:'&off=traffic,peds,police,missions,activities,empire,heists'});
console.log(await g.ev(()=>{const G=__G,A=G.buildings,C=G.city,r=[];const t=performance.now();A.warm(0,0,3000);r.push('all detail ms '+Math.round(performance.now()-t));let bad=0;A.group.traverse(o=>{if(o.geometry){const p=o.geometry.attributes.position.array;for(let i=0;i<p.length;i++)if(!(Math.abs(p[i])<5000)){bad++;break}}});r.push('bad meshes '+bad);
 const mine=[];const co=G.collision;const list=co.boxes||co.all||co.items||co.list;const arr=list?[...(list.values?list.values():list)]:[];for(const o of arr)if(o&&o.data&&o.data.door&&/building|wall|fence|pool/.test(o.tag))mine.push(o);r.push('boxes '+mine.length);
 let blocked=0,road=0,ex=[];const cell=new Map();for(const o of mine){for(let x=Math.floor((o.x-o.hx)/20);x<=Math.floor((o.x+o.hx)/20);x++)for(let z=Math.floor((o.z-o.hz)/20);z<=Math.floor((o.z+o.hz)/20);z++){const k=x+','+z;(cell.get(k)||cell.set(k,[]).get(k)).push(o)}}
 const hit=(x,z,q)=>(cell.get(Math.floor(x/20)+','+Math.floor(z/20))||[]).find(o=>Math.abs(x-o.x)<o.hx+q&&Math.abs(z-o.z)<o.hz+q);
 for(const b of C.buildings){for(let d=.35;d<b._front+3;d+=.3){const h=hit(b.door.x+Math.sin(b.yaw)*d,b.door.z+Math.cos(b.yaw)*d,.32);if(h){blocked++;ex.push(b.id+' '+b.kind+' d'+d.toFixed(1)+' '+h.tag+' of '+h.data.id);break}}}
 for(const k of C.blocks)for(let a=k.x0+.3;a<k.x1;a+=1.5)for(const z of[k.z0+1,k.z1-1])if(hit(a,z,.3))road++;for(const k of C.blocks)for(let a=k.z0+.3;a<k.z1;a+=1.5)for(const x of[k.x0+1,k.x1-1])if(hit(x,a,.3))road++;
 r.push('blocked doors '+blocked+' '+ex.slice(0,6).join(' | '),'sidewalk hits '+road);return r.join('\n')}));
const id=await g.ev(()=>{const G=__G,b=G.city.buildings[G.city.pois.kiosk[0]];G.uiRoot.style.display='none';window.__b=b.id;G.player.pos&&G.player.teleport?G.player.teleport(b.door.x+Math.sin(b.yaw)*1.9,b.door.z+Math.cos(b.yaw)*1.9,b.yaw+Math.PI,b.door.y):0;return b.id});
await g.sim(1.5);await g.shot('qa/out/bld_dooropen_12.png');
await g.ev(()=>{const G=__G,b=G.city.buildings[G.city.pois.home_start[0]];G.player.teleport&&G.player.teleport(b.door.x+Math.sin(b.yaw)*1.9,b.door.z+Math.cos(b.yaw)*1.9,b.yaw+Math.PI,b.door.y);G.buildings.openDoor(b.id,9)});
await g.sim(1);await g.shot('qa/out/bld_dooropen2_12.png');
await g.ev(()=>{const G=__G;G.interiors.enter(G.city.buildings[G.city.pois.home_start[0]])});for(let i=0;i<4;i++){await g.sim(1);await new Promise(r=>setTimeout(r,500))}console.log('inside',await g.ev(()=>!!__G.interiors.current+' x '+Math.round(__G.player.pos.x)));
const e=await g.errors();console.log(e.length+' errors',e.slice(0,3).join('\n').slice(0,500));await g.close();
