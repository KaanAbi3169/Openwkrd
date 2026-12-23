// Every opening that the wall shader cuts must have its window model in the same frame, also right after a camera cut and inside the reflection probe.
import {launch} from './lib.mjs';const g=await launch({q:'tier=3',w:640,h:360});let bad=0;const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};
await g.sim(1);const r=await g.ev(()=>{const G=__G,W=G.buildings.windows,U=G.buildings.material.userData.U,o=[];
 for(const [p,l] of [[[53,1.7,168],[60,4,158]],[[53,1.7,168],[46,4,180]],[[66,1.7,184],[60,8,200]],[[66,1.7,184],[72,3.5,174]]]){G.camera3.position.set(...p);G.camera3.lookAt(...l);G.camera3.updateMatrixWorld();G.render.draw(1/60);const w=U.uW.value,c=G.camera3.position;o.push({d:Math.hypot(w.x-c.x,w.y-c.y,w.z-c.z),shown:W.stats().shown})}
 const a=U.uW.value.w,back=W.suspend(),mid=[U.uW.value.w,W.group.visible];back();return{o,mid,same:U.uW.value.w===a&&W.group.visible}});
r.o.forEach((q,i)=>ok('cut '+i+' drawn with fresh windows',q.d<.21&&q.shown>0,JSON.stringify(q)));ok('probe sees flat windows',r.mid[0]===0&&!r.mid[1]&&r.same);ok('no errors',!(await g.errors()).length);console.log(bad?'FAILED':'ALL PASSED');await g.close();process.exit(bad?1:0);
