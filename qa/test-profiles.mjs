// graphics profiles: every one applies its values, survives a save, phones never get the desktop ones, cinema never drops resolution, no GL errors
import {launch} from './lib.mjs';const ok=(c,m,x='')=>console.log((c?'ok   ':'FAIL ')+m,x);
const run=async touch=>{const g=await launch({q:'off=traffic,peds,police',w:touch?390:900,h:touch?844:420,touch,dpr:1});try{
 const tag=touch?'phone':'desktop';const P=await g.ev(()=>__G.render.profiles.map(p=>[p.id,p.desktop||false]));ok(P.length===7,tag+' seven profiles',P.map(p=>p[0]).join());
 const R=[];for(let i=0;i<7;i++){R.push(await g.ev(i=>{const G=__G,R=G.render;R.setQuality(i);R.draw(.016);R.draw(.016);const q=R.quality;return{id:q.profile,tier:q.tier,pr:q.pixelRatio,draw:q.drawDist,sh:R.sunLight.shadow.mapSize.x,saved:G.state.d.settings.quality}},i));await g.sim(.1)}
 console.log(tag,JSON.stringify(R));
 if(touch){ok(R.slice(4).every(r=>r.id==='ultra'),'phone falls back to ultra')}else{ok(R.every((r,i)=>r.id===P[i][0]&&r.saved===i),'each profile applied and stored');ok(R.slice(3).every((r,i,a)=>!i||r.draw>a[i-1].draw&&r.sh>=a[i-1].sh)&&R[6].pr>1,'desktop profiles really raise values')}
 ok(await g.ev(()=>{const G=__G,q=G.render.quality;G.render.setQuality('auto');return q.auto&&q.tier<4&&G.state.d.settings.quality==='auto'}),tag+' auto');
 // options sheet
 await g.ev(()=>__G.ui.settings());await g.sim(.3);const b=await g.ev(()=>[...document.querySelectorAll('.set.tall button')].map(b=>{const r=b.getBoundingClientRect();return[b.textContent,r.left>=0&&r.right<=innerWidth&&r.height>=44&&b.scrollWidth<=b.clientWidth+1]}));ok(b.length===(touch?5:8)&&b.every(x=>x[1]),tag+' buttons fit',JSON.stringify(b));
 await g.ev(()=>[...document.querySelectorAll('.set.tall button')].find(b=>b.textContent==='Hoch').click());ok(await g.ev(()=>__G.render.quality.profile==='high'&&/Kanten/.test(document.querySelector('.set.tall small').textContent)),tag+' click selects and explains');await g.shot(`qa/out/profiles-${tag}.png`);
 const e=await g.errors();ok(!e.length&&!g.logs.some(l=>/GL_|INVALID/.test(l)),tag+' no errors',e.slice(0,3))}finally{await g.close()}};
await Promise.all([run(false),run(true)]);
const {AutoQuality,PROFILES}=await import('../src/render/quality.js');{let s=1;const a=new AutoQuality(3,(t,q)=>{s=q});a.reset(3,false,PROFILES[6]);for(let i=0;i<1200;i++)a.sample(.06);ok(s===1,'cinema keeps full resolution when slow');a.reset(3,false,PROFILES[4]);for(let i=0;i<1200;i++)a.sample(.05);ok(s<1&&s>=.7,'desktop drops resolution, not below its floor',s);
 // hysteresis: a device that can only just not hold level 2 must settle, not flip
 let flips=0,last=null;const h=new AutoQuality(1,t=>{if(t!==last){flips++;last=t}});for(let i=0;i<30000;i++)h.sample(h.tier>1?.024*(.4+.6*h.scale):.0165);ok(flips<14,'automatic mode settles',flips+' level changes in 8 min')}
