// Camera on foot next to things: dumpsters, parked cars, vans, trucks, walls. The lens must never sit inside them and must see the player.
// usage: node qa/test-camera-walls.mjs [--raw]
import fs from 'fs';import {launch} from './lib.mjs';
const raw=process.argv.includes('--raw');const g=await launch({q:'tier=0&off=traffic,peds,missions,activities,police',w:320,h:240,seed:5});let bad=0;const ok=(c,n,v)=>{console.log(c?'  ok  ':raw?'  --  ':'FAIL  ',n,v??'');if(!c)bad++};
await g.page.evaluate(fs.readFileSync(new URL('./motion-lib.js',import.meta.url),'utf8'));
const R=await g.ev(()=>{const G=__G,C=G.collision,cam=G.camera3,cc=G.camera,p=G.player,out={};
  // everything a lens cannot be in: solid boxes and vehicle bodies (bonnet and boot are lower than the roof)
  const inBox=(x,y,z,m)=>{let r=null;C.query(x,z,.01,b=>{if(b.hx<.35&&b.hz<.35||b.tag==='nocam'||b.tag==='glass'||b.y1-b.y0<=.5)return;const dx=x-b.x,dz=z-b.z;if(y>b.y0&&y<b.y1&&Math.abs(dx*b.c-dz*b.s)<b.hx-m&&Math.abs(dx*b.s+dz*b.c)<b.hz-m)r=b.tag||'box'});
    for(const v of G.vehicles.list){const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=x-v.pos.x-s*v.cz,dz=z-v.pos.z-c*v.cz,lx=dx*c-dz*s,lz=dx*s+dz*c,u=lz/v.hz,h=v.height*(v.height>1.9||(u<=.32&&u>=-.72)?1:.66);if(Math.abs(lx)<v.hx-m&&Math.abs(lz)<v.hz-m&&y>v.pos.y&&y<v.pos.y+h)r=v.model}return r};
  const seen=()=>{const a=cam.position;let d=0,all=1;for(const ey of [1.6,1.15]){const b=[p.pos.x,p.pos.y+ey,p.pos.z];d=d||Math.hypot(b[0]-a.x,b[1]-a.y,b[2]-a.z);let h=0;for(let i=1;i<32;i++){const u=i/32;if(inBox(a.x+(b[0]-a.x)*u,a.y+(b[1]-a.y)*u,a.z+(b[2]-a.z)*u,.02))h++}if(!h)all=0}return[d,all]};
  const spot=(name,x,z,yaw,hx,hz)=>{const r=out[name]||(out[name]={n:0,inside:0,blocked:0,close:0,min:9,by:{}});const c=Math.cos(yaw),s=Math.sin(yaw),g=.37;for(const [a,b] of [[hx+g,0],[-hx-g,0],[0,hz+g],[0,-hz-g],[hx+g,hz*.7],[-hx-g,-hz*.7]]){const px=x+a*c+b*s,pz=z-a*s+b*c;if(inBox(px,1,pz,0))continue;
      for(let k=0;k<8;k++)for(const pitch of [-.35,-.05,.16,.6]){p.teleport(px,pz,k*.785);cc.snap();cc.yaw=k*.785;cc.pitch=pitch;for(let i=0;i<10;i++)cc.lateUpdate(1/30);const q=cam.position,w=inBox(q.x,q.y,q.z,0),[d,h]=seen();r.n++;if(w){r.inside++;r.by[w]=(r.by[w]||0)+1}else if(h){r.blocked++;(r.where||(r.where=[])).length<6&&r.where.push([a,b,k,pitch,+d.toFixed(1)].map(v=>+v.toFixed(2)).join(' '))}if(d<1){r.close++;(r.cl||(r.cl=[])).length<14&&r.cl.push([a,b,k,pitch,d].map(v=>+v.toFixed(2)).join(" "))}r.min=Math.min(r.min,d)}}r.min=+r.min.toFixed(2)};
  const near=(t,n)=>G.props.items.filter(o=>o.t.id===t&&o.box).slice(0,n);out.types=near('dumpster',9).length;
  for(const o of near('dumpster',5)){const b=o.boxDef;spot('dumpster',b.x,b.z,b.yaw,b.hx,b.hz)}
  const free=MO.flat();out.free=free;
  for(const m of ['sedan','sport','van','truck']){p.teleport(free[0]+12,free[1],0);const v=G.vehicles.spawn(m,free[0],free[1],.3,{persistent:true});for(let i=0;i<5;i++)G.step(1/60);spot(m,v.pos.x+Math.sin(v.yaw)*v.cz,v.pos.z+Math.cos(v.yaw)*v.cz,v.yaw,v.hx,v.hz);G.vehicles.remove(v)}
  // along a wall
  const id=C.add({x:free[0],z:free[1],hx:3,hz:.2,y0:-1,y1:4,yaw:.3,tag:'building'});spot('wall',free[0],free[1],.3,3,.2);C.remove(id);
  // smoothness: sprint past a row of parked vans, view along and across the street
  const row=[];for(let i=0;i<4;i++)row.push(G.vehicles.spawn(i%2?'van':'sedan',free[0],free[1]+i*7+2,0,{persistent:true}));
  for(const [n,dy] of [['along',0],['across',1.2]]){p.teleport(free[0]+1.7,free[1]-6,0);cc.snap();let j=0,a=0,lp=null,lv=null,min=9,in_=0,hid=0;for(let i=0;i<260;i++){cc.yaw=dy;cc.pitch=.05;G.input.held.add('sprint');p.stamina=1;const w=dy;MO.stick(Math.sin(w),Math.cos(w));G.step(1/60);const q=cam.position;if(i>20){if(inBox(q.x,q.y,q.z,0))in_++;if(seen()[1])hid++;min=Math.min(min,Math.hypot(q.x-p.pos.x,q.z-p.pos.z));const v=[q.x-lp[0],q.y-lp[1],q.z-lp[2]];j=Math.max(j,Math.hypot(...v));if(lv)a=Math.max(a,Math.hypot(v[0]-lv[0],v[1]-lv[1],v[2]-lv[2]));lv=v}lp=[q.x,q.y,q.z]}out['row '+n]={ran:+(p.pos.z-free[1]+6).toFixed(1),maxStepCm:+(j*100).toFixed(1),jerkCm:+(a*100).toFixed(1),insideFrames:in_,hiddenFrames:hid,minDist:+min.toFixed(2)}}
  MO.stick(0,0);G.input.held.clear();row.forEach(v=>G.vehicles.remove(v));return out});
for(const [k,r] of Object.entries(R)){if(r&&r.n)ok(!r.inside&&!r.blocked&&r.close<=r.n*.12,'next to '+k,JSON.stringify({...r,cl:raw?r.cl:undefined}));else if(/^row/.test(k))ok(!r.insideFrames&&r.maxStepCm<45&&r.jerkCm<12&&r.hiddenFrames<40,k,JSON.stringify(r));else console.log(k,JSON.stringify(r))}
const e=await g.errors();ok(!e.length,'no errors',e);console.log(bad?bad+' FAILED':'ALL PASSED');await g.close();process.exit(raw?0:bad?1:0);
