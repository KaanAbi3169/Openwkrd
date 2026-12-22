// Cash machines: hack them with the circuit mini-game. Positions follow the props module's placement rule.
import {mini} from './heist-mini.js';
export default function(G,A,K){const M=mini(G),S=[],st=()=>K.bag('atm',{});let busy=false;
 for(const b of G.city.buildings){if(!(['bank','casino','hospital','police'].includes(b.poi)||b.poi==='kiosk'||b.poi==='burger'))continue;const s=Math.sin(b.yaw),c=Math.cos(b.yaw);for(const u of [3.6,-3.6,4.6,-4.6]){if(Math.abs(u)>b.w/2-.5)continue;S.push({id:b.id,x:b.door.x+c*u+s*1.25,z:b.door.z-s*u+c*1.25,y:b.door.y,b});break}}
 const ready=q=>K.day()-(st()[q.id]??-9)>=1;
 async function hack(q,o={}){if(busy)return null;busy=true;const near=G.actors.near(q.x,q.z,14,a=>a.kind==='cop'&&!a.dead)?.length;const d=G.state.d.earned>60000?2:G.state.d.earned>8000?1:0;const r=await M.run('circuit',{title:'Geldautomat',diff:d,time:40-d*6,...o});busy=false;if(r.cancelled)return r;st()[q.id]=K.day();
  if(r.ok){const n=Math.round((220+Math.random()*380)*A.scale()*(1+d*.5)/10)*10;G.state.earn(n,'Geldautomat');K.stat('atms');K.sfx('cash');K.fx('money',{x:q.x,y:q.y+1,z:q.z});K.banner('Automat geknackt',K.money(n),'pass');if(near||Math.random()<.3)K.setStars(1)}else{K.toast('Der Automat schreit nach der Polizei.','warn','siren');K.setStars(1)}return r}
 for(const q of S)G.interact.add({x:q.x-Math.sin(q.b.yaw)*.1,y:q.y,z:q.z-Math.cos(q.b.yaw)*.1,r:1.05,label:'Automat hacken',when:()=>!busy&&!K.busy()&&ready(q)&&K.stars()===0&&(G.player.crouch||(G.state.d.inventory?.hacktool>0)||!G.shops?.atm),fn:()=>hack(q)});
 return{list:S,hack,ready}}
