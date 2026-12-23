// PC play: real keyboard + mouse at 1920x1080. usage: node qa/test-desktop.mjs [w h]
import {launch} from './lib.mjs';const W=+process.argv[2]||1920,H=+process.argv[3]||1080,tag=W+'x'+H;
const g=await launch({q:'tier=1&off=police,traffic,peds',w:W,h:H}),{ev,sim,page:p}=g;const ok=(n,c,x='')=>console.log((c?'ok   ':'FAIL ')+n,x);
const st=()=>ev(()=>{const P=__G.player,v=P.vehicle;return{x:P.pos.x,z:P.pos.z,yaw:__G.camera.yaw,pitch:__G.camera.pitch,car:!!v,kmh:v?Math.abs(v.speed)*3.6:0,nitro:!!v?.controls.nitro,lock:!!document.pointerLockElement,busy:__G.ui.busy,paused:__G.paused,dev:__G.ui.dev,scale:__G.ui.scale}});
const turn=(x,y=0)=>ev(([x,y])=>{window.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,clientX:innerWidth/2,clientY:innerHeight/2}))},[x,y]),pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 await sim(.5);let a=await st();ok('desktop detected',a.dev==='mouse'&&Math.abs(a.scale-Math.max(1,Math.min(3,H/720,W/1180)))<.01,'scale '+a.scale);
 await p.mouse.move(W/2,H/2);await p.mouse.down();await p.mouse.up();await sim(.3);let b=await st();ok('click captures the mouse without moving the view',b.lock&&Math.abs(b.pitch-a.pitch)<.05&&Math.abs(b.yaw-a.yaw)<.05,JSON.stringify([a.pitch,b.pitch,a.yaw,b.yaw]));
 await pause(120);await turn(200);await sim(.1);const c=await st();ok('mouse turns the view',Math.abs(c.yaw-b.yaw)>.2,(c.yaw-b.yaw).toFixed(2));await turn(900,900);await sim(.1);const c2=await st();ok('cursor jump is ignored',Math.abs(c2.yaw-c.yaw)<.05&&Math.abs(c2.pitch-c.pitch)<.05);
 // open road: walking, then sprinting
 const go=async k=>{const s=await st();for(const q of k)await p.keyboard.down(q);await sim(1.5);const e=await st();for(const q of k)await p.keyboard.up(q);await sim(.6);return Math.hypot(e.x-s.x,e.z-s.z)};
 const w=await go(['KeyW']),r=await go(['KeyW','ShiftLeft']);ok('W walks, Shift sprints',w>2&&r>w*1.15,w.toFixed(1)+' m / '+r.toFixed(1)+' m');
 await ev(()=>{const G=__G,q=G.player.pos,e=G.city.nearestEdge(q.x,q.z).edge,A=G.city.nodes[e.a],B=G.city.nodes[e.b],y=Math.atan2(B.x-A.x,B.z-A.z),x=A.x+(B.x-A.x)*.35,z=A.z+(B.z-A.z)*.35;const v=G.vehicles.spawn('sedan',x,z,y,{});G.vehicles.applyMods(v,{nitro:1});G.player.teleport(x+Math.cos(y)*2.2,z-Math.sin(y)*2.2,y);G.camera.yaw=y;window.__v=v});await sim(.4);
 await p.keyboard.press('KeyF');await sim(4);let d=await st();ok('F gets into the car',d.car);
 await p.keyboard.down('KeyW');await sim(1.5);d=await st();ok('W drives',d.kmh>10,d.kmh.toFixed(0)+' km/h');await p.keyboard.down('ShiftLeft');await sim(.3);ok('Shift fires the nitro',(await st()).nitro);await p.keyboard.up('ShiftLeft');await p.keyboard.up('KeyW');await p.keyboard.down('Space');await sim(4);await p.keyboard.up('Space');ok('Space brakes',(await st()).kmh<8,(await st()).kmh.toFixed(0)+' km/h');
 await g.shot(`qa/out/desk-${tag}-car.png`);
 for(const [k,n] of [['KeyM','map'],['Tab','phone']]){await p.keyboard.press(k);await sim(.5);const s=await st();await g.shot(`qa/out/desk-${tag}-${n}.png`);await p.keyboard.press('Escape');await sim(.5);ok(n+' opens and closes by key',s.busy&&!s.lock&&!(await st()).busy)}
 // whatever is open must stay inside the window
 const fit=()=>ev(()=>[...document.querySelectorAll('#ui button')].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width&&c.visibility!=='hidden'&&!e.closest('.scroll,.chips,.tabs,#ctl')&&(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(e=>e.textContent||e.ariaLabel));
 await p.keyboard.press('Escape');await sim(.4);ok('Esc pauses',(await st()).paused);await g.shot(`qa/out/desk-${tag}-pause.png`);let f=await fit();ok('pause fits the window',!f.length,f.join());
 await p.getByRole('button',{name:'Steuerung'}).click();await pause(250);await sim(.2);await g.shot(`qa/out/desk-${tag}-keys.png`);f=await fit();ok('key list opens and fits',!f.length&&await p.getByText('im Auto Nitro').isVisible(),f.join());await p.keyboard.press('Escape');await pause(100);
 await p.getByRole('button',{name:'Weiter'}).click();await sim(.3);ok('resume by mouse',!(await st()).paused);
 // browser refuses the capture (some embedded pages): looking around must still work, also past the window border
 await ev(()=>{document.exitPointerLock();__G.canvas.requestPointerLock=()=>Promise.reject(Error('no'))});await pause(150);await ev(()=>{for(const s of [...__G.ui.scr.stack])s.close()});
 await g.close();const h=await launch({q:'tier=0&off=police,traffic,peds',w:W,h:H});await h.ev(()=>{__G.canvas.requestPointerLock=()=>Promise.reject(Error('no'))});await h.sim(.3);await h.page.mouse.move(W/2,H/2);await h.page.mouse.down();await h.page.mouse.up();await pause(50);await h.page.mouse.move(W-4,H/2);
 const y0=await h.ev(()=>__G.camera.yaw);await h.ev(()=>{for(let i=0;i<30;i++){__G.ui.controls.always(1/30);__G.sim(1/30,1/30)}});const y1=await h.ev(()=>__G.camera.yaw);ok('without capture the window border keeps turning',Math.abs(y1-y0)>.5,(y1-y0).toFixed(2));console.log('errors',await h.errors());await h.close();
}catch(e){console.log('FAIL',e.message);process.exit(1)}
