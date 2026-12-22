// Headless harness. import {launch} from './lib.mjs'
import {createRequire} from 'module';import {serve,ROOT} from '../tools/serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
// opts: w,h (default 844x390 phone landscape), q extra query string, dist:true -> test the production bundle, touch
export async function launch({w=844,h=390,q='',dist=false,touch=false,auto=true,dpr=1}={}){
  const s=await serve(0,dist?ROOT+'/dist':ROOT);const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:dpr});const p=await ctx.newPage();const logs=[];p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text()))logs.push(m.type()+': '+m.text().slice(0,400))});p.on('pageerror',e=>logs.push('pageerror: '+e.message));
  await p.goto(`http://localhost:${s.port}/?${auto?'auto=1&':''}${q}`);await p.waitForFunction(()=>window.__G&&(window.__G.ready||window.__G.errors.some(e=>e.startsWith('boot'))),null,{timeout:45000,polling:200});
  if(!await p.evaluate(()=>!!__G.ready)){const e=await p.evaluate(()=>__G.errors);await b.close();s.close();throw Error('BOOT FAILED\n'+e.join('\n'))}
  await p.evaluate(()=>{__G.manual=true});  // stop the RAF loop: drive with sim()/draw(), much faster under software GL
  return{page:p,logs,
    ev:(f,a)=>p.evaluate(f,a),                                   // run code in the page, use window.__G
    sim:(sec,dt=1/30)=>p.evaluate(([a,b])=>__G.sim(a,b),[sec,dt]),  // advance game time without rendering
    shot:async(file)=>{await p.evaluate(()=>{__G.step(1/60);__G.render.draw(1/60)});await p.screenshot({path:file})},
    errors:()=>p.evaluate(()=>__G.errors),
    stats:()=>p.evaluate(()=>{const i=__G.render.r&&__G.render.r.info;if(!i)return null;return{calls:i.render.calls,tris:i.render.triangles,geos:i.memory.geometries,tex:i.memory.textures,progs:i.programs.length}}),
    close:async()=>{await b.close();s.close()}}}
