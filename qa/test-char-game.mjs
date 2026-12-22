// Characters inside the full game: contact sheet of walking, running, driving, aiming, fighting, ragdoll and the LOD switch. usage: node qa/test-char-game.mjs [a|b] [out.png]
import {launch} from './lib.mjs';import fs from 'fs';
const set=process.argv[2]||'a',out=process.argv[3]||`qa/out/char-game-${set}.png`;const g=await launch({w:640,h:360});
g.page.on('response',r=>{if(r.status()===404)console.log('404',r.url().slice(0,160))});
await g.ev(()=>{const G=__G;window.S=document.createElement('canvas');S.width=1920;S.height=1440;window.SX=S.getContext('2d');window.SN=0;window.T=[];
 window.pic=(lab,p,yaw,dist=3.2,h=1.1,ty=.9)=>{G.step(1/60);const c=G.camera3||G.cam||G.render.camera,s=Math.sin(yaw),k=Math.cos(yaw);c.position.set(p.x+s*dist,p.y+ty+h*.5,p.z+k*dist);c.lookAt(p.x,p.y+ty,p.z);c.updateMatrixWorld(true);G.render.draw(1/60);const e=G.render.r.domElement;const i=SN++;SX.drawImage(e,(i%3)*640,(i/3|0)*360,640,360);SX.fillStyle='#fff';SX.font='bold 20px sans-serif';SX.fillText(lab,(i%3)*640+8,(i/3|0)*360+24)};
 window.dummy=(role,dx,dz)=>{const p=G.player.pos;const a=G.actors.spawn({kind:'npc',role,x:p.x+dx,z:p.z+dz,yaw:0,health:100,faction:'civ'});return a}});
const run=f=>g.ev(f);const pl='const G=__G,P=G.player;';
if(set==='a'){
 if(process.argv[4]!=='bikes'){ await g.ev(()=>{__G.input.touchMove={x:0,y:.45}});await g.sim(1.2);await run(()=>{const P=__G.player;pic('gehen',P.pos,P.yaw+1.3)});
 await g.ev(()=>{__G.input.touchMove={x:0,y:1}});await g.sim(1.5);await run(()=>{const P=__G.player;pic('laufen',P.pos,P.yaw+1.3)});await g.ev(()=>{__G.input.touchMove=null});await g.sim(.8);
 await run(()=>{const G=__G,P=G.player,s=Math.sin(P.yaw),c=Math.cos(P.yaw);window.car=G.vehicles.spawn('sedan',P.pos.x+c*3,P.pos.z-s*3,P.yaw)||G.vehicles.list[G.vehicles.list.length-1];T.push('car '+(car&&car.model));P.sitIn(car,0)});await g.sim(.6);
 await run(()=>{const P=__G.player;pic('fahrer links',car.pos,car.yaw+1.2,3.4,.9,.95);pic('fahrer vorn',car.pos,car.yaw+.25,4,1.2,.95);car.controls.steer=1});
 await g.sim(.5);await run(()=>{const P=__G.player,c=car.pos,m=car.object;const hid=[];(m?.traverse?.(o=>{if(o.isMesh&&!P.object.getObjectById(o.id)&&o.visible){hid.push(o)}}));T.push('car parts '+hid.length+' player y '+P.object.position.y.toFixed(2)+' seat '+P.object.parent?.type);pic('fahrer, lenkt',P.object.position,car.yaw+1.35,1.5,.5,.75)});
 }await run(()=>{const G=__G,P=G.player;if(P.vehicle)P.leaveVehicle();if(window.car)G.vehicles.remove?.(car);window.bk=G.vehicles.spawn('bike2',P.pos.x,P.pos.z,P.yaw);P.sitIn(bk,0)});await g.sim(.6);
 await run(()=>{pic('motorrad seite',bk.pos,bk.yaw+1.4,2.8,.6,.8);pic('motorrad vorn',bk.pos,bk.yaw+.4,2.8,.8,.8)});await run(()=>{const P=__G.player;P.leaveVehicle();const b=__G.vehicles.spawn('bike1',P.pos.x,P.pos.z,P.yaw);window.b1=b;P.sitIn(b,0)});await g.sim(.6);await run(()=>pic('chopper',b1.pos,b1.yaw+1.4,2.8,.6,.8));
await run(()=>{const P=__G.player;P.leaveVehicle();window.rd=__G.vehicles.spawn('roadster',P.pos.x+2,P.pos.z,P.yaw);if(rd)P.sitIn(rd,0)});await g.sim(.5);await run(()=>{if(!rd)return;const q=__G.player.object.position;for(const [l,y,s] of [['roadster seite',1.4,0],['roadster vorn',.5,0],['roadster lenkt',.1,1]]){rd.controls.steer=s;for(let i=0;i<12;i++)__G.step(1/60);pic(l,q,rd.yaw+y,1.9,.9,.75)}});
}else{
 await run(()=>{const G=__G,P=G.player;window.d=[0,1,2,3].map(i=>dummy(['civ','cop','worker','gang'][i],2+i*1.2,0));try{P.weapon='rifle2';P.model.hold('rifle2')}catch(e){T.push(''+e)}for(const a of d){a.weapon='pistol';a.model.hold('pistol');a.brain={update(q){q.aiming=true;q.face?.(0)}}}});await g.sim(.8);
 await run(()=>{pic('zielen',d[1].pos,.9,3.4);for(const a of d){a.brain=null;a.aiming=false;a.weapon='fists';a.model.hold(null)}d[0].play('Punch_Right',{loop:false});d[1].play('hook',{loop:false});d[2].play('Kick_Right',{loop:false});d[3].play('uppercut',{loop:false})});await g.sim(.2);
 await run(()=>{pic('schlagen',d[1].pos,.9,3.8);d[0].ragdoll({x:0,y:2,z:5});d[1].ragdoll({x:3,y:3,z:-4});d[2].ragdoll({x:-4,y:1,z:0})});await g.sim(.3,1/60);await run(()=>pic('ragdoll .3',d[1].pos,.9,4.5,2));await g.sim(1.0);await run(()=>pic('ragdoll 1.3',d[1].pos,.9,4.5,2));await g.sim(1.2);await run(()=>pic('aufstehen',d[1].pos,.9,4.5,2));await g.sim(1.5);
 for(const l of [0,1,2]){await g.ev(l=>{for(const a of d){a.model.setLOD(l);a.model.update(.2)}pic('LOD '+l,d[1].pos,.9,3.6)},l)}
 await run(()=>{T.push('tris '+d.map(a=>a.model.mesh.geometry.userData.tris))});
}
const r=await g.ev(()=>({p:S.toDataURL(),t:T}));fs.writeFileSync(out,Buffer.from(r.p.split(',')[1],'base64'));console.log(r.t.join('\n'));(await g.errors()).forEach(x=>console.log(x.slice(0,400)));g.logs.slice(0,5).forEach(l=>console.log(l.slice(0,300)));await g.close();
