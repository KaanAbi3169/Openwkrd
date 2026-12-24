// Sound forge: turns recipes into sample data. forgeCore is self-contained (its source text also runs inside a Blob worker);
// if workers are not allowed the same code runs on the main thread in small time slices (recipes are generators where they are long).
export function forgeCore(dspKit,kits,voiceKit){
  const K={},dsp=sr=>K[sr]||(K[sr]=dspKit(sr)),RECIPES={},def=(name,o,make)=>{RECIPES[name]={n:1,lufs:-20,...o,make}};
  for(const k of kits)k(def);
  const voices=voiceKit?voiceKit(dspKit):null;
  const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
  /** -> {data,gain,sr,ls,le}: gain brings the loudest part to the level the recipe asks for */
  function* build(name,v=0){const r=RECIPES[name],D=dsp(r.sr||32000),R=D.rng(hash(name)+v*7919+17);let b=r.make(D,R,v);if(b&&b.next){let s;while(!(s=b.next()).done)yield;b=s.value}yield;
    let loop=null;if(b.b){loop=b;b=b.b}for(let i=0;i<b.length;i++)if(!(b[i]>-1e6&&b[i]<1e6))b[i]=0;
    yield;D.norm(b,.93);if(!r.loop&&!loop)D.fade(b,.0004,.008);yield;
    const L=r.loop?D.loud(b,0):D.loud(b,r.win||.1);
    return{data:b,gain:Math.min(6,Math.pow(10,(r.lufs-L)/20)),sr:D.SR,ls:loop?loop.ls:0,le:loop?loop.le:0}}
  return{RECIPES,build,voices,dsp,hash}}

/** worker + time-slice builder. get(job,pr) -> Promise; pr = priority: 0 in the background, 1 soon, 2 heard now, 3 the player waits for it; job = {k:'sfx',name,v} | {k:'say',spec} */
export function createForge(dspKit,kits,voiceKit,{worker=true}={}){
  const core=forgeCore(dspKit,kits,voiceKit),F={core,mode:'slices',jobs:0,built:0,ms:0,worst:0};let W=null,id=0;const open=new Map(),queue=[];
  const run=job=>job.k==='say'?core.voices.say(job.spec):core.build(job.name,job.v);
  const fail=()=>{if(!W)return;try{W.terminate()}catch{}W=null;F.mode='slices';for(const o of open.values())queue.push(o);open.clear()};
  if(worker&&typeof Worker!=='undefined'&&typeof Blob!=='undefined')try{
    const src=`const core=(${forgeCore})((${dspKit}),[${kits.map(String).join(',')}],${voiceKit?`(${voiceKit})`:'null'});const q=[];let busy=false;
const step=()=>{if(!q.length){busy=false;return}busy=true;let i=0;for(let k=1;k<q.length;k++)if(q[k].pr>q[i].pr)i=k;const m=q.splice(i,1)[0],t=performance.now();let r=null,err=null;try{const g=m.job.k==='say'?core.voices.say(m.job.spec):core.build(m.job.name,m.job.v);let s;while(!(s=g.next()).done);r=s.value}catch(e){err=String(e&&e.message||e)}
const tr=[];if(r){if(r.data)tr.push(r.data.buffer);if(r.parts)for(const p of r.parts)tr.push(p.data.buffer)}postMessage({id:m.id,r,err,ms:performance.now()-t},tr);setTimeout(step,0)};
onmessage=e=>{if(e.data.up){const m=q.find(x=>x.id===e.data.up);if(m)m.pr=e.data.pr;return}q.push(e.data);if(!busy)step()};postMessage({ready:1});`;
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));W=new Worker(url);
    W.onmessage=e=>{const m=e.data;if(m.ready){F.mode='worker';URL.revokeObjectURL(url);return}const o=open.get(m.id);if(!o)return;open.delete(m.id);F.built++;F.ms+=m.ms;if(m.err){console.warn('[audio] build',o.job.name||'say',m.err);o.no(new Error(m.err))}else o.ok(m.r)};
    W.onerror=e=>{e.preventDefault&&e.preventDefault();fail()};setTimeout(()=>{if(F.mode!=='worker')fail()},4000)}catch{W=null}
  F.get=(job,pr=0)=>{pr=+pr;const o={id:++id,job,pr};o.p=new Promise((ok,no)=>{o.ok=ok;o.no=no});F.jobs++;if(W){open.set(o.id,o);W.postMessage({id:o.id,job,pr})}else queue.push(o);o.p.id=o.id;return o.p};
  F.hurry=(p,pr=2)=>{const o=open.get(p.id)||queue.find(q=>q.id===p.id);if(!o||o.pr>=pr)return;o.pr=pr;if(W)W.postMessage({up:o.id,pr})};
  /** open jobs, optionally only those of at least priority pr */
  F.pending=(pr=0)=>{if(!pr)return open.size+queue.length;let n=0;for(const o of open.values())if(o.pr>=pr)n++;for(const o of queue)if(o.pr>=pr)n++;return n};
  /** main-thread fallback: work for at most ms */
  F.pump=(ms=3)=>{if(!queue.length)return;const t0=performance.now();do{let i=0;for(let k=1;k<queue.length;k++){const a=queue[k],b=queue[i];if(a.pr>b.pr||a.pr===b.pr&&a.gen&&!b.gen)i=k}const o=queue[i];const t=performance.now();try{o.gen=o.gen||run(o.job);const s=o.gen.next();const d=performance.now()-t;F.worst=Math.max(F.worst,d);F.ms+=d;if(s.done){queue.splice(queue.indexOf(o),1);F.built++;o.ok(s.value)}}catch(e){queue.splice(queue.indexOf(o),1);console.warn('[audio] build',o.job.name||'say',e.message);o.no(e)}}while(queue.length&&performance.now()-t0<ms)};
  return F}
