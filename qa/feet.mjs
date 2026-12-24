// Feet on kerbs and slopes (height of both feet, how far the pelvis sinks), plus the waiting poses: node qa/feet.mjs -> qa/out/feet_*.png
import {launch} from './lib.mjs';
const g=await launch({q:'tier=2',w:640,h:480,dpr:1,seed:7});
const spots=await g.ev(()=>{const G=__G,P=G.player.pos,out={},f=(x,z)=>G.collision.floorAt(x,z,P.y+3);window.f=f;
 for(let r=9;r<60&&!(out.kerb&&out.slope);r+=.5)for(let a=0;a<6.28;a+=.15){const x=P.x+Math.cos(a)*r,z=P.z+Math.sin(a)*r;for(const yaw of [0,Math.PI/2]){const c=Math.cos(yaw),s=Math.sin(yaw),h=[f(x+c*.13,z-s*.13),f(x-c*.13,z+s*.13)],d=Math.abs(h[0]-h[1]);if(!out.kerb&&d>.1&&d<.3)out.kerb=[x,z,yaw,d]}}
 const B=G.collision;for(let x=-600;x<600&&!out.slope;x+=6)for(let z=-600;z<600;z+=6){const h=B.ground(x,z),d=(B.ground(x,z+.5)-h)*2;if(d>.18&&d<.4&&h>.5&&B.floorAt(x,z,h+3)<h+.02){out.slope=[x,z,0,d];break}}
 return out});console.log(JSON.stringify(spots));
for(const [n,p] of Object.entries(spots)){const r=await g.ev(p=>{const G=__G,a=G.player;a.teleport(p[0],p[1],p[2]);a.yaw=p[2];const an=a.model.anim;for(let i=0;i<20;i++){a.yaw=p[2];G.sim(.05)}
  const y=a.pos.y,s=Math.sin(p[2]-.5),c=Math.cos(p[2]-.5);G.camera.cut({pos:[a.pos.x+s*1.9,y+.5,a.pos.z+c*1.9],look:[a.pos.x,y+.3,a.pos.z],fov:42});G.step(1/60);return{leftFootY:+(an.g.X[1]-y).toFixed(3),rightFootY:+(an.g.X[4]-y).toFixed(3),pelvisDrop:+an.drop.toFixed(3)}},p);await g.shot(`qa/out/feet_${n}.png`);console.log(n,JSON.stringify(r))}
const cl=await g.ev(()=>{const G=__G,a=G.player,o=new Set();G.camera.release(0);for(let i=0;i<120;i++){G.sim(.5);o.add(a.model.anim.ic)}return[...o]});console.log('idle clips',cl.join(','));
console.log(await g.errors());await g.close();
