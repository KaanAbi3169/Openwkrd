// Visual sheet of every effect. node qa/test-fx.mjs [off=...]
import {launch} from './lib.mjs';
const OFF=process.argv[2]??'off=traffic,peds,police,missions,activities,ui,camera,player';
const g=await launch({q:OFF});
await g.ev(()=>{const G=__G;const c=G.camera3;window.O={x:0,z:112};const n=G.city.nodes.find(n=>n.i===4&&n.j===5);window.O={x:n.x+45,z:n.z};O.y=G.collision.groundAt(O.x,O.z);if(G.camera)G.camera.lateUpdate=()=>{};
 window.view=(dx,dy,dz,tx=0,ty=1,tz=0)=>{c.position.set(O.x+dx,O.y+dy,O.z+dz);c.lookAt(O.x+tx,O.y+ty,O.z+tz);c.fov=55;c.updateProjectionMatrix();c.updateMatrixWorld()};window.at=(x,y,z)=>new G.THREE.Vector3(O.x+x,O.y+y,O.z+z);view(-9,3.2,0,4,1.4,0)});
const adv=t=>g.ev(t=>{for(let i=0;i<t*60;i++){__G.fx.update(1/60);__G.fx.always()}},t);
const S=async n=>{await g.ev(()=>{__G.fx.update(0);__G.fx.always();__G.render.draw(1/60)});await g.page.screenshot({path:`qa/out/fx-${n}.png`})};
await g.ev(()=>{const f=__G.fx;for(let i=0;i<5;i++)f.bulletHole(at(-4+i*.3,.0,-1),{x:0,y:1,z:0});f.skid(at(-3,0,-3),at(1,0,-3.4),.24);f.skid(at(1,0,-3.4),at(4,0,-4.6),.24);f.bloodPool(at(-3,0,2),.8);f.scorch(at(3,0,3),2);
 f.marker(at(5,0,-1),{color:'#ffc21a',r:1.4});f.marker(at(9,0,4),{color:'#2f8cff',r:1});f.glow(at(0,.7,1),0x44ff66,1.6);f.fire(at(1,0,-1),{dur:20,size:1});f.smoke(at(7,0,-5),{dur:20,size:1.2,color:0x222222})});
await adv(2.5);await S('a-persist');
await g.ev(()=>{const f=__G.fx,d=new __G.THREE.Vector3(0,0,1);f.muzzle(at(-5,1.3,-2),d);f.tracer(at(-5,1.3,-1),at(-1,1.2,6));f.sparks(at(-4,1,1.2),{x:-1,y:0,z:0},16);f.blood(at(-3,1.4,3),{x:0,y:0,z:1});f.impact(at(-3,.6,0),{x:-1,y:0,z:0});f.glass(at(-2,1.4,-4),{x:0,y:0,z:1})});
await adv(.03);await S('b-shots1');await adv(.12);await S('b-shots2');
await adv(6);await g.ev(()=>{__G.fx.money(at(-3,1,2));__G.fx.splash(at(-1,0,-3));__G.fx.dust(at(-4,0,0),{n:6})});await adv(.35);await S('c-misc');
await g.ev(()=>{view(-18,4,0,4,3,0);__G.fx.explosion(at(2,.4,0),6)});await adv(.05);await S('d-expl1');await adv(.15);await S('d-expl2');await adv(.35);await S('d-expl3');await adv(1.6);await S('d-expl4');
// perf: time 200 updates + spawn storm
console.log('storm',await g.ev(()=>{const t=performance.now();for(let i=0;i<300;i++){__G.fx.muzzle(at(0,1,0),{x:1,y:0,z:0});__G.fx.sparks(at(0,1,0),null,8);__G.fx.update(1/60);__G.fx.always()}return (performance.now()-t).toFixed(1)+'ms / 300'}));
await g.ev(()=>{if(__G.sky.uniforms||1){__G.fx.clearAll();__G.state.d.time=23;__G.step(1/60);view(-9,3.2,0,4,1.4,0);__G.fx.muzzle(at(-3,1.3,1),{x:0,y:0,z:1});__G.fx.explosion(at(9,.4,-4),5)}});await adv(.03);await S('e-night');
console.log('stats',JSON.stringify(await g.stats()));console.log((await g.errors()).filter(e=>/fx|draw/.test(e)));g.logs.slice(0,8).forEach(l=>console.log(l));await g.close();
