// Crash-test facility: reproducible impacts on a flat pad, judged by the real shape of the body.  node qa/test-crash.mjs
import {launch} from './lib.mjs';
let bad=0;const ok=(c,t)=>{console.log((c?'ok   ':'FAIL ')+t);if(!c)bad++};
const g=await launch({seed:7,q:'tier=1&off=buildings,interiors,peds,traffic,police,missions,heists,activities,shops,audio'});
try{
 const r=await g.ev(()=>{const G=__G,V=G.vehicles,D=V.dmg,X=5000,Z=0,out={},orig=G.collision.ground;G.collision.ground=(x,z)=>x>4000?0:orig(x,z);const T=G.terrain,so=T.surface;if(so)T.surface=(x,z)=>x>4000?'asphalt':so(x,z);
  G.camera3.position.set(X+8,4,Z+8);G.camera3.updateMatrixWorld();
  const S=(n,f,dt=1/60)=>{for(let i=0;i<Math.round(n/dt);i++){G.time+=dt;f&&f(i*dt);V.update(dt);V.lateUpdate(dt)}};
  const mk=(m,x=0,z=0,yaw=0)=>V.spawn(m,X+x,Z+z,yaw,{persistent:true});
  const wall=(x,z,hx,hz,h=8)=>G.collision.add({x:X+x,z:Z+z,hx,hz,y0:-1,y1:h,tag:'building'});
  const at=(v,x,y,z)=>v.def?[...D.disp(v,x,y,z)]:[0,0,0];
  // depth of the crushed metal at front, rear, left, right in metres
  const depth=v=>{const m=v.m,y=m.min[1]+.4;return{f:-at(v,0,y,m.max[2])[2],fl:-at(v,m.max[0]*.8,y,m.max[2])[2],fr:-at(v,-m.max[0]*.8,y,m.max[2])[2],r:at(v,0,y,m.min[2])[2],l:-at(v,m.max[0],y,0)[0],ri:at(v,-m.max[0],y,0)[0],top:-at(v,0,m.max[1],m.doorZ)[1]}};
  const snap=v=>({...depth(v),dmg:{...v.dmg},pan:{...v.pan},glass:v.glass&&[...v.glass],lamp:v.lampX&&[...v.lampX],hurt:{...v.hurt},health:v.health,finite:!v.def||v.def.every(Number.isFinite),cond:V.condition(v)});
  /** drives v into a static box; dir f r l o(ffset) p(ole) a(ngle) */
  const hit=(m,kmh,dir,keep)=>{const v=mk(m),s=kmh/3.6;let b,yaw=0;if(dir==='f'){b=wall(0,v.cz+v.hz+1.5,4,.5);v.vel.set(0,0,s)}else if(dir==='r'){b=wall(0,v.cz-v.hz-1.5,4,.5);v.vel.set(0,0,-s)}else if(dir==='l'){b=wall(v.hx+1.5,0,.5,3);v.vel.set(s,0,0)}
   else if(dir==='o'){b=wall(v.hx+.1,v.cz+v.hz+1.5,v.hx,.5);v.vel.set(0,0,s)}else if(dir==='p'){b=wall(0,v.cz+v.hz+1.2,.14,.14);v.vel.set(0,0,s)}else if(dir==='a'){v.yaw=.6;b=wall(1.5,v.cz+v.hz+1.5,6,.5);v.vel.set(Math.sin(.6)*s,0,Math.cos(.6)*s)}
   S(1.4);const o=snap(v);o.gap=dir==='f'?Z+v.cz+v.hz+1.0:0;G.collision.remove(b);if(keep)return[v,o];V.remove(v);return o};
  out.speed=[10,30,60].map(k=>hit('sedan',k,'f'));out.rear=hit('sedan',60,'r');out.side=hit('sedan',50,'l');out.offset=hit('sedan',50,'o');out.pole=hit('sedan',50,'p');out.angle=hit('sedan',50,'a');
  // every vehicle type at 60 km/h into a wall
  out.all={};for(const id in V.models){if(V.models[id].kind!=='car')continue;out.all[id]=hit(id,60,'f')}
  // three hits in the same place add up, but never past the limit
  {const v=mk('coupe'),L=[];for(let i=0;i<6;i++){v.pos.set(X,0,Z);v.yaw=0;v.w0=0;const b=wall(0,v.cz+v.hz+1,4,.5);v.vel.set(0,0,8);S(.7);G.collision.remove(b);v.vel.set(0,0,0);L.push(+depth(v).f.toFixed(3))}out.multi=L;out.multiLim=v.m.lim.f;V.remove(v)}
  // car against car: side impact; a truck against a compact; the lighter one suffers more
  {const a=mk('sedan',0,0,Math.PI/2),b=mk('suv',0,-6,0);b.vel.set(0,0,14);S(1.2);out.tbone={hit:snap(a),ram:snap(b)};V.remove(a);V.remove(b)}
  {const a=mk('compact',0,0,Math.PI),b=mk('truck',0,-9,0);b.vel.set(0,0,12);a.vel.set(0,0,-6);S(1.4);out.truck={c:snap(a),t:snap(b)};V.remove(a);V.remove(b)}
  // two cars of the same model keep their own damage
  {const [a,o]=hit('sedan',50,'f',true),b=mk('sedan',6,0);S(.2);out.own={a:o.f,b:b.def===null&&b.dmg.front===0&&b.loose.length===0,row:a.w.row!==b.w.row};V.remove(b);
   // damage changes the handling, is saved and comes back
   const top=v=>{v.driver={vehicle:v};v.occupants[0]=v.driver;v.engineOn=true;v.yaw=0;v.w0=0;v.pos.set(X,0,Z);v.vel.set(0,0,0);v.controls.throttle=1;S(9,()=>{if(v.pos.z>Z+60)v.pos.z-=60},1/30);const s=v.speed;v.controls.throttle=0;v.driver=null;v.occupants[0]=null;v.vel.set(0,0,0);return s};
   const js=JSON.stringify(V.damageState(a)),c=mk('sedan',6,0);V.setDamage(c,JSON.parse(js));out.save={bytes:js.length,a:snap(a),c:snap(c)};out.v0=(()=>{const q=mk('sedan',12,0),s=top(q);V.remove(q);return s})();out.v1=top(a);
   V.repair(a);out.fixed={def:a.def,pan:a.pan,dmg:a.dmg.front,hurt:a.hurt.p,health:a.health,hz:a.hz,hz0:c.hz0,own:Object.hasOwn(a,'dmg')};V.setDamage(c,null);V.setDamage(c,{d:'garbage'});out.badLoad=c.def.every(Number.isFinite);V.remove(a);V.remove(c)}
  // roll-over: lands on the roof, roof and glass go, body rests on the ground
  {const v=mk('suv');v.tipV=9;v.tip=.3;S(3);const o=snap(v);o.flipped=v.flipped;let lo=9;const p=G.THREE?new G.THREE.Vector3():v.pos.clone();for(const [x,z] of [[.5,0],[-.5,0],[.5,-.6],[-.5,-.6]]){const q=at(v,x,v.m.max[1],v.m.doorZ+z-.2);p.set(x+q[0],v.m.max[1]+q[1],v.m.doorZ+z-.2+q[2]).applyMatrix4(v.object.matrix);lo=Math.min(lo,p.y)}o.low=lo;out.roll=o;V.remove(v)}
  // panels that come off are bodies of their own, come to rest and are limited in number
  {const v=mk('sedan');D.ensure(v);D.clear();const n0=D.loose.length;for(const k of ['hood','boot','bumperF','bumperR','doorL','doorR'])D.lose(v,k,3);S(.1);const n=D.loose.length;let low=9;S(6,()=>{});for(const q of D.loose)low=Math.min(low,q.B.p.y);out.parts={n0,n,rest:D.loose.filter(q=>q.B.sleep).length,all:D.loose.length,low,fin:D.loose.every(q=>Number.isFinite(q.B.p.x+q.B.p.y+q.B.p.z))};
   for(let i=0;i<4;i++){const w=mk('coupe',0,8+i*6);D.ensure(w);for(const k of ['hood','boot','bumperF','bumperR','doorL','doorR'])D.lose(w,k,1);V.remove(w)}out.parts.max=D.loose.length;V.remove(v)}
  // bullets: hole in the door, crack in the windscreen
  {const v=mk('sedan');S(.1);const P=G.THREE.Vector3;v.damage(20,{type:'bullet',pos:new P(X+v.hx,.6,Z),dir:new P(-1,0,0)});const y=v.m.belt+.2;v.damage(20,{type:'bullet',pos:new P(X,y,Z+1),dir:new P(0,-.1,-1)});out.gun={holes:v.holes.length,x:v.holes[0]?.[0],hx:v.m.max[0],ws:v.glass[0]};v.damage(5000,{type:'explosion',pos:new P(X+1,0,Z+1)});out.boom={pan:Object.values(v.pan).filter(x=>x===2).length,glass:[...v.glass],fin:v.def.every(Number.isFinite)};V.remove(v)}
  // 4000 random knocks: nothing may leave its limits
  {const v=mk('hatchback');let mx=0;const A=[];for(let i=0;i<600;i++){const a=i*2.399,q=v.m.max;D.crush(v,{x:v.pos.x+Math.sin(a)*q[0],y:.2+(i%7)*.15,z:v.pos.z+Math.cos(a)*q[2],nx:-Math.sin(a),nz:-Math.cos(a),j:(i%19)})}for(let i=0;i<v.def.length;i+=4)mx=Math.max(mx,Math.hypot(v.def[i],v.def[i+1],v.def[i+2]));out.fuzz={mx,fin:v.def.every(Number.isFinite),hz:v.hz,hurt:{...v.hurt}};V.remove(v)}
  // time for one hit
  {const v=mk('sedan');const t=performance.now();for(let i=0;i<100;i++)D.crush(v,{x:v.pos.x,y:.5,z:v.pos.z+2.1,nx:0,nz:-1,j:3});out.ms=(performance.now()-t)/100;V.remove(v)}
  G.collision.ground=orig;return out});
 const F=x=>x.toFixed(2),[a,b,c]=r.speed;console.log(JSON.stringify({s10:F(a.f),s30:F(b.f),s60:F(c.f),rear:F(r.rear.r),side:F(r.side.l),off:[F(r.offset.fl),F(r.offset.fr)],pole:[F(r.pole.f),F(r.pole.fl)],angle:[F(r.angle.fl),F(r.angle.fr)],multi:r.multi,v0:F(r.v0*3.6),v1:F(r.v1*3.6),save:r.save.bytes,roll:r.roll,parts:r.parts,gun:r.gun,boom:r.boom,fuzz:r.fuzz,ms:F(r.ms)}));
 ok(a.f<.09&&!a.pan?.bumperF,'10 km/h: only a mark ('+F(a.f)+' m)');ok(b.f>a.f+.05&&c.f>b.f+.12&&c.f<.95,'deeper with speed 10/30/60: '+[a,b,c].map(q=>F(q.f)).join(' / '));ok(c.pan.hood&&c.pan.bumperF&&c.lamp[0]&&c.lamp[1]&&c.glass[0],'60 km/h: bonnet, bumper, lamps, windscreen');
 ok(c.r<.02&&c.l<.05&&c.ri<.05,'front crash leaves rear and sides alone');ok(r.rear.r>.2&&r.rear.f<.02&&r.rear.pan.bumperR&&r.rear.lamp[2]&&!r.rear.lamp[0],'rear crash hits only the rear');ok(r.side.l>.12&&r.side.f<.05&&r.side.ri<.03&&r.side.pan.doorL&&!r.side.pan.doorR,'side crash: left door, right side untouched');
 ok(r.offset.fl>r.offset.fr+.08,'offset crash crushes one corner more');ok(r.pole.f>r.pole.fl+.05,'pole cuts into the middle');ok(r.angle.fl>r.angle.fr+.05||r.angle.fr>r.angle.fl+.05,'oblique hit is lopsided');
 for(const [k,q] of Object.entries(r.all))if(!(q.finite&&q.f>.1&&q.f<1&&q.health>0))ok(false,k+' at 60 km/h: '+F(q.f)+' m, health '+q.health);ok(true,Object.keys(r.all).length+' car types crashed at 60 km/h');
 ok(r.multi.every((x,i)=>!i||x>=r.multi[i-1]-.002)&&r.multi[3]>r.multi[0]*1.5&&r.multi.at(-1)<=r.multiLim+.01,'repeated hits add up to a limit '+r.multi.join(' '));
 ok(Math.max(r.tbone.hit.l,r.tbone.hit.ri)>.08&&r.tbone.ram.f>.05&&r.tbone.hit.f<.1,'car into the side of a car: side '+F(Math.max(r.tbone.hit.l,r.tbone.hit.ri))+', ram '+F(r.tbone.ram.f));ok(r.truck.c.f>r.truck.t.f*1.6,'truck hardly marked, compact crushed '+F(r.truck.t.f)+' / '+F(r.truck.c.f));
 ok(r.own.b&&r.own.row&&r.own.a>.1,'second car of the same model stays straight');ok(r.v1<r.v0*.95&&r.v1>r.v0*.45,'damaged car is slower but still drives');
 const so=q=>JSON.stringify(Object.entries(q.pan).sort());ok(r.save.bytes<9000&&Math.abs(r.save.a.f-r.save.c.f)<.01&&so(r.save.a)===so(r.save.c)&&JSON.stringify(r.save.a.lamp)===JSON.stringify(r.save.c.lamp),'shape and parts survive saving, '+r.save.bytes+' bytes');ok(r.save.a.cond<r.save.a.health,'shops see the bodywork');
 ok(r.fixed.def===null&&r.fixed.pan===null&&r.fixed.dmg===0&&r.fixed.hurt===1&&r.fixed.health===1000&&Math.abs(r.fixed.hz-r.fixed.hz0)<1e-6&&!r.fixed.own,'workshop resets everything');ok(r.badLoad,'broken save data is ignored');
 ok(r.roll.flipped&&r.roll.top>.03&&Math.abs(r.roll.low)<.12&&r.roll.glass.some(x=>x>0),'roll-over: roof '+F(r.roll.top)+' m in, rests at '+F(r.roll.low));ok(r.parts.n===r.parts.n0+6&&r.parts.low>-.05&&r.parts.fin&&r.parts.rest>=r.parts.all-2&&r.parts.max<=12,'six parts come off, come to rest, never more than 12');
 ok(r.gun.holes===1&&Math.abs(Math.abs(r.gun.x)-r.gun.hx)<.16&&r.gun.ws>0,'bullet hole on the skin, crack in the windscreen');ok(r.boom.glass.every(x=>x>=1)&&r.boom.pan>0&&r.boom.fin,'explosion');ok(r.fuzz.fin&&r.fuzz.mx<1.2&&r.fuzz.hz>1&&r.fuzz.hurt.p>.3,'600 random hits stay inside the limits '+F(r.fuzz.mx));ok(r.ms<4,'one hit costs '+F(r.ms)+' ms');
 // street furniture, and a picture so that all shaders are compiled with damage
 const e=await g.errors();ok(!e.length,'no errors '+e.slice(0,3).join(' | ').slice(0,400));
}catch(e){ok(false,e.stack||e)}
console.log(bad?bad+' FAILED':'crash tests passed');await g.close();process.exit(bad?1:0);
