// Conversations: every shot shows the speaker, the camera is never in a wall or behind somebody, stays on one side of the two people;
// (a third person has a line of their own); gestures end, orders and stances come back, skipping works, every answer can be picked and changes pay and savegame.
// usage: node qa/test-scenes.mjs [m02,m05,...] [portrait]
import {launch} from './lib.mjs';
const only=(process.argv[2]||'').split(',').filter(x=>/^[mu]\d/.test(x)),tall=process.argv.includes('portrait');
const g=await launch({q:'tier=0&nostory=1&off=police,traffic,peds',w:tall?390:844,h:tall?844:390,seed:5,touch:true});let bad=0;const ok=(c,n,v)=>{console.log(c?'  ok  ':'FAIL  ',n,v===undefined?'':typeof v==='string'?v:JSON.stringify(v).slice(0,600));if(!c)bad++};
await g.ev(()=>{const G=__G,V=G.THREE.Vector3;G.state.d.time=11;const wait=()=>new Promise(r=>setTimeout(r,0));
  // plays the first conversation of a phase; pick = index of the answer; returns what was seen
  window.scene=async(id,ph,{pick=0,skipAt=0}={})=>{const M=G.missions,P=G.player,out={id,shots:{},bad:[],lines:0,ask:null,n:0};if(P.vehicle)P.exitVehicle({instant:true});if(!M.start(id,{force:true,phase:ph}))return{id,refused:1};
    let seen=0,D=null,side=0,idle=new Map(),brain=null,was=false;
    for(let i=0;i<1500;i++){G.sim(.1,1/30);await wait();const R=M.run;if(!R)break;if(R.dir&&R.dir!==D&&!was){D=R.dir;was=true;out.dist=D.w?+D.w.pos.distanceTo(P.pos).toFixed(2):null}
      if(D&&skipAt&&D.n>=skipAt&&!out.skipped){out.skipped=1;R.skipScene()}
      const ask=[...document.querySelectorAll('.dlg.ask .btn')];if(ask.length){out.ask=ask.map(b=>b.textContent);const r=ask.map(b=>b.getBoundingClientRect());out.askFit=r.every(b=>b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&b.height>=44);ask[Math.min(pick,ask.length-1)].click();await wait();continue}
      if(D&&D.log.length>seen&&!D.done_){seen=D.log.length;G.sim(.2,1/30);const kind=D.shot,S=kind==='react'?null:D.last,cam=G.camera3;cam.updateMatrixWorld();out.shots[kind]=(out.shots[kind]||0)+1;
        const T=kind==='react'?[P,D.w].filter(Boolean):S?[S]:[];if(T.length){const see=T.map(a=>{const h=D.head(a,new V()).clone(),c=cam.position,d=c.distanceTo(h),q=h.clone().project(cam),dx=(c.x-h.x)/d,dy=(c.y-h.y)/d,dz=(c.z-h.z)/d,r=G.collision.raycast(h.x,h.y,h.z,dx,dy,dz,d);const who=G.actors.list.filter(o=>o!==a&&!o.removed&&!o.vehicle&&(kind!=='two'||o!==P&&o!==D.w)).map(o=>{const oh=D.head(o,new V()),t=((oh.x-h.x)*dx+(oh.z-h.z)*dz);return t>.25&&t<d?Math.hypot(oh.x-h.x-dx*t,oh.z-h.z-dz*t):9});return{x:q.x,y:q.y,z:q.z,d,wall:!!r,near:Math.min(9,...who)}});
          const b=see.find(s=>Math.abs(s.x)<.85&&s.y<.86&&s.y>-.35&&s.z<1&&!s.wall&&s.near>.17);if(!b)out.bad.push([kind,D.n,...see.map(s=>`x${s.x.toFixed(2)} y${s.y.toFixed(2)} d${s.d.toFixed(2)} wall${+s.wall} near${s.near.toFixed(2)}`)])}
        const w=D.w;if(w&&(D.last===P||D.last===w)){const s=Math.sign((cam.position.x-P.pos.x)*(w.pos.z-P.pos.z)-(cam.position.z-P.pos.z)*(w.pos.x-P.pos.x));if(side&&s!==side)(out.cross=out.cross||[]).push([id,kind,D.n,S&&S._cast||'mika',D.last&&D.last._cast||'mika']);side=side||s}}
      if(D){out.n=D.n;if(!R.cine||R.dir!==D){break}}else if(i>60&&!R.cine)break}
    const w=D?.w;out.stood=D?D.stood.size:0;out.held=D?D.held.length:0;out.key=G.characters.key.w;out.locked=G.input.locked;out.cine=G.uiRoot.classList.contains('cine');out.said={...(G.state.d.flags.said||{})};out.extra=M.run?.data?.extra||null;
    M.abort();M.flush?.();G.sim(.2);await wait();return out};
});
const list=await g.ev(()=>__G.missions.list.map(m=>[m.id]));const kinds={};let shots=0,scenes=0,wrong=[],cross=[],dist=[],rest=[];
for(const [id] of list){if(only.length&&!only.includes(id))continue;const r=await g.ev(i=>scene(i,0),id);if(r.refused){wrong.push([id,'refused']);continue}if(!r.n)continue;scenes++;for(const k in r.shots){kinds[k]=(kinds[k]||0)+r.shots[k];shots+=r.shots[k]}if(r.bad.length)wrong.push([id,...r.bad]);if(r.cross)cross.push(...r.cross);if(r.dist!==null&&(r.dist<1||r.dist>2.8))dist.push([id,r.dist]);if(r.stood||r.held||r.key)rest.push([id,r.stood,r.held,r.key])}
ok(scenes>=(only.length?1:14)&&shots>=scenes*2,'conversations filmed',{scenes,shots,kinds});ok(!wrong.length,'speaker in the picture, nothing in the way',wrong);ok(!cross.length,'camera stays on one side of the two people',cross);ok(!dist.length,"people talk at arm's length",dist);ok(!rest.length,'stances, orders and film light are given back',rest);
if(!only.length){const cash=await g.ev(()=>__G.missions.list.find(m=>m.id==='m02').reward.cash);
  for(const [i,id,ex] of[[0,'mehr',50],[1,'frech',0],[2,'ok',null]]){const r=await g.ev(p=>scene('m02',0,{pick:p}),i);ok(r.said.m02_lohn===id&&(ex===null?!r.extra:r.extra?.cash===ex)&&r.ask?.length===3&&r.askFit,`answer ${i+1} counts`,{said:r.said.m02_lohn,extra:r.extra,fit:r.askFit})}
  const s=await g.ev(()=>scene('m02',0,{skipAt:2}));ok(s.skipped&&!s.cine&&!s.key&&!s.stood&&!s.held&&s.said.m02_lohn,'skipping ends the scene and still picks an answer',{n:s.n,cine:s.cine,ask:s.ask&&s.ask.length});
  // pay: the agreed extra arrives
  const pay=await g.ev(()=>{const G=__G,M=G.missions,def=M.list.find(m=>m.id==='m02');M.start('m02',{force:true});M.run.extra(50,3);let rw=null;const off=G.bus.on('missionPass',e=>rw=e.reward);const c=G.state.funds();M.complete?.();off();return{rw,got:G.state.funds()-c,base:def.reward.cash}});ok(pay.rw?.cash===cash+50&&pay.got===cash+50,'extra pay arrives at the end',pay)}
const e=await g.errors();ok(!e.length,'no errors',e);console.log(bad?bad+' FAILED':'ALL PASSED');await g.close();process.exit(bad?1:0);
