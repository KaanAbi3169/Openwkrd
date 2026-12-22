// player + camera inside real interiors, all modules on: node qa/test-player-inside.mjs
import {launch} from './lib.mjs';const g=await launch({});let bad=0;const ok=(c,n,x)=>{if(!c)bad++;console.log(c?'  ok':'FAIL',n,x===undefined?'':JSON.stringify(x))};
await g.sim(1);
for(const kind of ['bank','hospital','clothing']){
  const r=await g.ev(async k=>{const G=__G,p=G.player,b=G.city.buildings.find(b=>b.kind===k&&b.door);if(!b)return null;p.teleport(b.door.x+Math.sin(b.door.yaw)*2,b.door.z+Math.cos(b.door.yaw)*2,b.door.yaw);G.sim(.2);
    G.interiors.enter(b,{instant:true});for(let i=0;i<10&&!G.interiors.current;i++){G.sim(.3);await new Promise(r=>setTimeout(r,50))}G.sim(.5);
    const x0=p.pos.x,z0=p.pos.z,o={in:!!G.interiors.current,x:p.pos.x,min:9,max:0,low:9,blocked:0,moved:0,y:0};
    for(let i=0;i<16;i++){G.camera.yaw=i*.785;G.input.touchMove={x:0,y:1};G.sim(.5);const c=G.camera3.position,d=c.distanceTo(p.pos);o.min=Math.min(o.min,d);o.max=Math.max(o.max,d);o.low=Math.min(o.low,c.y-p.pos.y);o.moved=Math.max(o.moved,Math.hypot(p.pos.x-x0,p.pos.z-z0));o.y=Math.max(o.y,Math.abs(p.pos.y));
      const h=!G.collision.clear({x:p.pos.x,y:p.pos.y+1.5,z:p.pos.z},c,0);if(h)o.blocked++}
    G.input.touchMove=null;return o},kind);
  if(!r){console.log('  --',kind,'not on map');continue}
  ok(r.in&&r.x>2900,kind+' entered',r.x|0);ok(r.moved>1.5,kind+' walkable',+r.moved.toFixed(1));ok(r.low>.3&&r.max<9,kind+' camera height/distance',[r.low,r.min,r.max].map(v=>+v.toFixed(2)));ok(r.blocked<=1,kind+' view not behind walls',r.blocked);
  await g.shot('qa/out/player-in_'+kind+'.png');
  const e=await g.ev(async()=>{const G=__G;G.interiors.exit({instant:true});for(let i=0;i<10&&G.interiors.current;i++){G.sim(.3);await new Promise(r=>setTimeout(r,50))}return[!G.interiors.current,G.player.pos.x]});ok(e[0]&&e[1]<900,kind+' left again',e[1]|0)}
// dying indoors
const d=await g.ev(async()=>{const G=__G,p=G.player,b=G.city.buildings.find(b=>b.kind==='bank'&&b.door);G.interiors.enter(b,{instant:true});G.sim(1);const i=!!G.interiors.current;G.actors.die(p,{cause:'fall'});G.sim(9);return[i,!p.dead,!G.interiors.current,p.pos.x|0,G.camera3.position.distanceTo(p.pos)]});ok(d[0]&&d[1]&&d[2]&&d[3]<900&&d[4]<9,'dies in the bank, wakes outside',d);
const x=await g.ev(()=>{const G=__G,P=G.player,o=[];const T=(n,f)=>{try{f();G.sim(.5)}catch(e){o.push(n+': '+e.message)}};const X=P.pos.x,Z=P.pos.z,B={type:'explosion',dir:{x:1,y:0,z:0}};
for(const k of ['ped','cop','gang','clerk','npc'])T(k,()=>{const a=G.actors.spawn({kind:k,x:X+2,z:Z});G.props.blast({x:X+3,y:a.pos.y,z:Z},5,P);G.combat.explode({x:X+3,y:a.pos.y,z:Z},5,40,P)});
T('far',()=>G.actors.hurt(G.actors.spawn({kind:'ped',x:X+200,z:Z}),30,B));T('removed',()=>{const a=G.actors.spawn({kind:'ped',x:X+2,z:Z});G.actors.remove(a);G.actors.hurt(a,30,B);a.ragdoll({x:1,y:2,z:0})});
T('vehicle',()=>{const v=G.vehicles.spawn('sedan',X+6,Z,0),h=v.health;G.actors.hurt(v,30,B);if(v.health>=h)throw Error('no damage')});T('stub',()=>{const s={pos:{x:X,y:0,z:Z},health:50};G.actors.hurt(s,20,B);G.actors.hurt(s,90,B);if(!s.dead)throw Error('alive')});return o});ok(!x.length,'explosions on every target kind',x);
console.log(await g.errors(),bad?bad+' FAILED':'ALL OK');await g.close();process.exit(bad?1:0)
