// Regression: no horizontal bands from the screen-space passes on flat road. Compares the frame with and without them, row by row.
import {launch} from './lib.mjs';import {createRequire} from 'module';const sharp=(await import('sharp')).default;
const SZ=(process.argv[2]||'844x390,853x393,390x844,932x430').split(',').map(x=>x.split('x').map(Number)),tier=process.argv[3]||'2';let bad=0;
const g=await launch({q:'tier='+tier,w:SZ[0][0],h:SZ[0][1],dpr:2});
await g.ev(()=>{const G=__G;G.state.d.time=8;G.sky.setWeather('clear',.1,50);G.player.pos.set(60,G.collision.groundAt(60,150),150);G.camera.cut({pos:[44,1.7,190],look:[44,0,176],fov:60});for(const v of [...G.vehicles.list])if(Math.hypot(v.pos.x-44,v.pos.z-183)<25)G.vehicles.remove(v)});await g.sim(1);
await g.page.addStyleTag({content:'body>*:not(canvas){visibility:hidden!important}'});
const grab=async(w,h)=>{const b=await g.page.screenshot();const m=await sharp(b).metadata();const {data,info}=await sharp(b).extract({left:Math.round(m.width*.25),top:Math.round(m.height*.72),width:Math.round(m.width*.35),height:Math.round(m.height*.26)}).greyscale().raw().toBuffer({resolveWithObject:true});
  const r=[];for(let y=0;y<info.height;y++){let s=0;for(let x=0;x<info.width;x++)s+=data[y*info.width*info.channels+x*info.channels];r.push(s/info.width)}return r};
for(const [w,h] of SZ){await g.page.setViewportSize({width:w,height:h});await g.page.waitForTimeout(150);const R=[];
  for(const s of [1,0]){await g.ev(s=>{const G=__G;G.render.post.dbg.ss=s;G.render.draw(1/60);G.render.draw(1/60)},s);R.push(await grab(w,h))}
  const q=R[0].map((v,i)=>v/Math.max(1,R[1][i]));let worst=0;for(let i=6;i<q.length-6;i++){let m=0;for(let k=-6;k<=6;k++)m+=q[i+k];worst=Math.max(worst,m/13-q[i])}
  const ok=worst<.012;if(!ok)bad++;console.log(ok?'  ok  ':'  FAIL',w+'x'+h,'tier',tier,'deepest dark row',(worst*100).toFixed(1)+' %')}
const e=await g.errors();if(e.length||g.logs.length){bad++;console.log(e,g.logs.slice(0,2))}await g.close();console.log(bad?'FAILED '+bad:'ALL PASSED');process.exit(bad?1:0);
