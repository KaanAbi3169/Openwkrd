// Living-world soak test: node qa/test-living.mjs [fake] [secs]  – moving player through all districts, checks jams, buildings, water, NaN, limits.
import {launch} from './lib.mjs';
const fake=process.argv.includes('fake'),secs=+(process.argv.find(a=>/^\d+$/.test(a))||300);
const part=+(process.argv.find(a=>a.startsWith('part='))?.slice(5)||0);
const off=process.argv.find(a=>a.startsWith('off='))?.slice(4);
const t=await launch({q:off?'off='+off:''});
try{
 const r=await t.ev(async([fake,secs,part])=>{const G=__G,{city}=G;G.player.invulnerable=true;if(G.render.setQuality)G.render.setQuality(3);G.input.lock();const T=G.traffic,P=G.peds;
  if(fake){const L=[];let id=1;const dim={bus:[1.25,5.5],truck:[1.2,3.8],van:[1,2.6],bike1:[.4,1.1],bike2:[.4,1.1],ambulance:[1.05,2.8]};G.vehicles.list=L;G.vehicles.models=Object.fromEntries('compact coupe hatchback minivan offroad pickup sedan sport suv wagon taxi bus truck van limo bike1 bike2 ambulance'.split(' ').map(k=>[k,{}]));
   G.vehicles.spawn=(model,x,z,yaw,o)=>{const d=dim[model]||[.95,2.25],v={id:id++,model,pos:new G.THREE.Vector3(x,0,z),yaw,vel:new G.THREE.Vector3(),speed:0,hx:d[0],hz:d[1],health:1000,controls:{steer:0,throttle:0,brake:0},occupants:[],...o};L.push(v);return v};G.vehicles.remove=v=>{const i=L.indexOf(v);if(i>=0)L.splice(i,1);v.removed=true}}
  const out={jam:[],inBuilding:0,inWater:0,nan:0,over:0,maxCars:0,maxPeds:0,maxParked:0,pedWater:0,pedInBuild:0,modes:{},st:{},dist:{},overlap:0,ov:[]};
  const stops=[[-92,-500],[180,-420],[-60,-250],[0,-31],[-92,0],[92,60],[-184,250],[92,220],[0,420],[92,500],[315,-62],[450,-62],[540,-250],[640,-400],[540,60],[440,200],[540,400],[560,470],[315,310],[184,310]];
  if(part)stops.splice(0,stops.length,...stops.slice((part-1)*5,part*5));   // part=1..4: five districts each
  const still=new Map();const dt=1/30;let ms=0,mt=0,mp=0,n=0;const timed=(m)=>{const f=m.update;let s={t:0,max:0};m.update=d=>{const a=performance.now();f(d);const q=performance.now()-a;s.t+=q;if(q>s.max)s.max=q};return s};const ts=timed(T),ps=timed(P);
  const per=secs/stops.length;for(const [si,s] of stops.entries()){const q=city.sidewalkNear(s[0],s[1],0,32)||{x:s[0],z:s[1]};G.player.teleport(q.x,q.z,0);G.state.d.time=[9,13,18,22][si%4];const d0=city.districtAt(q.x,q.z);let cs=0,ps2=0,k=0,route=null,ri=0;
   for(let tt=0;tt<per;tt+=dt){// player strolls to random corners at jogging speed; warps the camera with him
     if(!route){const c=P.walk?.nearest(G.player.pos.x,G.player.pos.z);const l=c&&P.walk.links[c.id];route=l?P.walk.corner[l[Math.random()*l.length|0].to]:null}
     if(route){const dx=route.x-G.player.pos.x,dz=route.z-G.player.pos.z,d=Math.hypot(dx,dz);if(d<1.5)route=null;else{G.player.pos.x+=dx/d*5*dt;G.player.pos.z+=dz/d*5*dt;G.player.yaw=Math.atan2(dx,dz)}}
     G.step(dt);n++;if(n%8)continue;G.camera3.updateMatrixWorld();cs+=T.cars.length;ps2+=P.all.length;k++;
     out.maxCars=Math.max(out.maxCars,T.cars.length);out.maxPeds=Math.max(out.maxPeds,P.all.length);out.maxParked=Math.max(out.maxParked,T.parked.length);
     for(const c of T.cars){const v=c.v;if(!isFinite(v.pos.x+v.pos.z+v.yaw+c.spd+v.pos.y))out.nan++;out.modes[c.mode]=(out.modes[c.mode]||0)+1;
       G.collision.overlapRect(v.pos.x,v.pos.z,v.hx*.9,v.hz*.9,v.yaw,v.pos.y+.4,v.pos.y+1.3,h=>{if(h.box.tag==='building'&&h.depth>.1){out.inBuilding++;if(out.inBuilding<4)out.jam.push({bld:h.box.data?.id,m:c.mode,x:v.pos.x,z:v.pos.z,d:h.depth})}});if(city.height(v.pos.x,v.pos.z)<city.SEA)out.inWater++;
       const e=still.get(c)||{x:v.pos.x,z:v.pos.z,t:G.time};if(Math.hypot(v.pos.x-e.x,v.pos.z-e.z)>1.5){e.x=v.pos.x;e.z=v.pos.z;e.t=G.time}else if(G.time-e.t>45&&!e.r){e.r=1;out.jam.push(T.debug().find(q=>q.id===c.id))}still.set(c,e);
       for(const o of T.cars)if(o.id>c.id&&(o.v.pos.x-v.pos.x)**2+(o.v.pos.z-v.pos.z)**2<2.2){out.overlap++;if(out.ov.length<6)out.ov.push([c.v.model,c.mode,c.spd,!!c.m,o.v.model,o.mode,o.spd,!!o.m,Math.round(v.pos.x),Math.round(v.pos.z)])}}
     for(const p of P.all){const a=p.a;if(!isFinite(a.pos.x+a.pos.z+a.pos.y))out.nan++;out.st[p.st]=(out.st[p.st]||0)+1;if(city.height(a.pos.x,a.pos.z)<city.SEA)out.pedWater++}
   }
   out.dist[d0+si]=[+(cs/k).toFixed(1),+(ps2/k).toFixed(1),T.parked.length]}
  out.msTraffic=[+(ts.t/n).toFixed(3),+ts.max.toFixed(1)];out.msPeds=[+(ps.t/n).toFixed(3),+ps.max.toFixed(1)];out.tstats=T.stats;out.pstats=P.stats;out.tier=G.render.quality?.tier;return out},[fake,secs,part]);
 console.log(JSON.stringify(r,null,1).replace(/\n\s{3,}/g,' '));const er=await t.errors();console.log('errors',er.slice(0,8).map(e=>e.slice(0,500)));console.log([...new Set(t.logs)].slice(0,8));
 const bad=r.jam.length||r.inBuilding||r.inWater||r.pedWater||r.nan||r.maxCars>24||r.maxPeds>40;console.log(bad?'FAIL':'PASS');process.exitCode=bad?1:0;
}finally{await t.close()}
