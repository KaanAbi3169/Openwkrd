// Camera and frame rate options: distance, shoulder side, field of view, 30 fps cap. usage: node qa/test-camera.mjs
import {launch} from './lib.mjs';
const g=await launch({q:'tier=1',w:640,h:360,dpr:1,seed:7});let bad=0;const ok=(c,n,v)=>{console.log(c?'  ok  ':'FAIL  ',n,v??'');if(!c)bad++};
const m=o=>g.ev(o=>{const G=__G,s=G.state.d.settings,a=G.player;Object.assign(s,o);a.yaw=0;G.camera.yaw=0;G.camera.pitch=.16;G.camera.snap?.();G.sim(2.5);const c=G.camera3,v=a.pos.clone();v.y+=1;v.project(c);return{d:Math.hypot(c.position.x-a.pos.x,c.position.z-a.pos.z),x:v.x,f:c.fov}},o);
await g.ev(()=>{const e=__G.city.edges.find(e=>e.axis==='z'&&!e.bridge),a=__G.city.nodes[e.a],b=__G.city.nodes[e.b];__G.player.teleport((a.x+b.x)/2,(a.z+b.z)/2,0)});
const r=await m({shoulder:'r',camDist:'mid',fov:0}),l=await m({shoulder:'l'}),n=await m({shoulder:'r',camDist:'near'}),f=await m({camDist:'far'}),w=await m({camDist:'mid',fov:16});
ok(r.x<-.05&&l.x>.05,'shoulder side moves the figure',[r.x.toFixed(2),l.x.toFixed(2)]);ok(n.d<r.d-.4&&f.d>r.d+.4,'near < normal < far',[n.d,r.d,f.d].map(x=>x.toFixed(2)));ok(w.f>r.f+12,'field of view',[r.f,w.f].map(x=>x.toFixed(1)));
const q=await g.ev(()=>{const G=__G;G.state.d.settings.fps=30;G.render.setFps();const a=G.minFrame;G.state.d.settings.fps=60;G.render.setFps();return[a,G.minFrame]});ok(q[0]>25&&q[0]<33&&q[1]===0,'30 fps cap on and off',q);
const e=await g.errors();ok(!e.length,'no errors',e);console.log(bad?bad+' FAILED':'ALL PASSED');await g.close();process.exit(bad?1:0);
