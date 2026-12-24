// Headless harness. import {launch} from './lib.mjs'
import {createRequire} from 'module';import {serve,ROOT} from '../tools/serve.mjs';
// a line that starts with FAIL makes the whole script fail, also in scripts without their own exit code
const log=console.log;console.log=(...a)=>{if(/^\s*FAIL/.test(String(a[0])))process.exitCode=1;log(...a)};
const {chromium}=createRequire(import.meta.url)('playwright');
// opts: w,h (default 844x390 phone landscape), q extra query string, dist:true -> test the production bundle, touch
// seed: fixed Math.random sequence, so two runs show the same people and cars
export async function launch({init=null,w=844,h=390,q='',dist=false,touch=false,auto=true,dpr=1,seed=0}={}){
  const s=await serve(0,dist?ROOT+'/dist':ROOT);const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:dpr});const p=await ctx.newPage();if(init)await p.addInitScript(init);if(seed)await p.addInitScript(s=>{Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},seed);const logs=[];p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text()))logs.push(m.type()+': '+m.text().slice(0,/Shader Error/.test(m.text())?900:400))});p.on('pageerror',e=>logs.push('pageerror: '+e.message));
  await p.goto(`http://localhost:${s.port}/?${auto?'auto=1&':''}${q}`);await p.waitForFunction(()=>window.__G&&(window.__G.ready||window.__G.errors.some(e=>e.startsWith('boot'))),null,{timeout:+process.env.QA_BOOT||120000,polling:200});
  if(!await p.evaluate(()=>!!__G.ready)){const e=await p.evaluate(()=>__G.errors);await b.close();s.close();throw Error('BOOT FAILED\n'+e.join('\n'))}
  await p.evaluate(()=>{__G.manual=true});  // stop the RAF loop: drive with sim()/draw(), much faster under software GL
  return{page:p,logs,
    ev:(f,a)=>p.evaluate(f,a),                                   // run code in the page, use window.__G
    sim:(sec,dt=1/30)=>p.evaluate(([a,b])=>__G.sim(a,b),[sec,dt]),  // advance game time without rendering
    shot:async(file)=>{await p.evaluate(()=>{__G.step(1/60);__G.render.draw(1/60)});await p.screenshot({path:file})},
    errors:async()=>[...await p.evaluate(()=>__G.errors),...logs.filter(l=>!/off=[^&]*render/.test(q)&&/THREE\.WebGLProgram|Shader Error/.test(l))],   // a shader that does not compile only shows up on the console; without the renderer module the shared chunks are missing
    stats:()=>p.evaluate(()=>{const i=__G.render.r&&__G.render.r.info;if(!i)return null;return{calls:i.render.calls,tris:i.render.triangles,geos:i.memory.geometries,tex:i.memory.textures,progs:i.programs.length}}),
    close:async()=>{await b.close();s.close()}}}
