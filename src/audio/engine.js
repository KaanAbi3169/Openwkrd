// Low-level sound engine: context + buses, 24 pooled voices with stealing, virtualised loops, distance/occlusion, lazy sample building.
import {RECIPES,ALIAS,render} from './sfx.js';import {SR} from './dsp.js';
const MAXV=24,MAXLOOP=11,GUNS=new Set(['pistol','smg','rifle','shotgun','sniper']);
// already dull sounds are stored at half rate to save memory
const LOFI=new Set(['ship_horn','siren_far','subway','thunder','explosion_far','gun_far','city','river','crowd','wind','rain_roof','club_thump','hum','wasted','screens','bridge_hum','heartbeat']);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export function createEngine(G){
  const E={ctx:null,ready:false,voices:[],loops:[],vol:{sfx:1,music:.7},L:{x:0,y:0,z:0,rx:1,rz:0,in:false},stats:{plays:0,stolen:0,culled:0,built:0,buildMs:0},slow:1};
  const bufs=new Map(),last=new Map(),rr=new Map(),queue=[],queued=new Set();let warned=new Set();
  const resolve=n=>RECIPES[n]?n:ALIAS[n]&&RECIPES[ALIAS[n]]?ALIAS[n]:null;
  /* ---- sample cache ---- */
  const build=(name,v)=>{const k=name+'#'+v;let b=bufs.get(k);if(b)return b;const t=performance.now(),r=RECIPES[name];let d=render(name,v),sr=SR;if(LOFI.has(name)){const h=new Float32Array(d.length>>1);for(let i=0;i<h.length;i++)h[i]=(d[2*i]+d[2*i+1])*.5;d=h;sr=SR/2}const n=d.length;b=new AudioBuffer({length:n,numberOfChannels:r.st?2:1,sampleRate:sr});b.copyToChannel(d,0);if(r.st){const R=b.getChannelData(1),h=n>>1;for(let i=0;i<n;i++)R[i]=d[(i+h)%n]}bufs.set(k,b);E.stats.built++;E.stats.buildMs+=performance.now()-t;return b};
  E.buffer=build;
  {const first=[/* slow recipes first: they are built behind the title screen instead of as hitches while driving */'crowd','mission_pass','wasted','siren_far','ship_horn','waves','city','busted','mission_fail','thunder','siren','vault','drill','subway','bridge_hum','screens','ui_tap','ui_back','ui_open','ui_buy','ui_error','step','land','jump','punch','pistol','smg','eng_sedan_lo','eng_sedan_mid','eng_sedan_hi','door_car','door_open','door_close','crash_s','cash','pickup','city','wind','wanted','glass','hurt_m','hurt_f','horn','skid','river','waves','birds','crowd','explosion','mission_pass','wasted'];const rest=Object.keys(RECIPES).filter(n=>!first.includes(n));for(const n of [...first,...rest])if(!queued.has(n)){queued.add(n);queue.push([n,0])}for(const n of [...first,...rest])if(!/explosion|thunder|scream|gull/.test(n))for(let v=1;v<Math.min(3,RECIPES[n].n);v++)queue.push([n,v])}
  /** build samples in the background; at most `ms` per call (one recipe minimum) */
  let gap=0;E.pump=(ms,every)=>{if(!queue.length||(gap+=1)<every)return;gap=0;const t=performance.now();do{const [n,v]=queue.shift();try{build(n,v)}catch(e){console.warn('[audio] build '+n,e)}}while(queue.length&&performance.now()-t<ms)};
  Object.defineProperty(E,'pending',{get:()=>queue.length});
  /* ---- context & buses ---- */
  E.start=()=>{if(E.ctx)return E.ctx;const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return null;let c;try{c=new C({latencyHint:'interactive'})}catch{c=new C()}E.ctx=c;
    const g=(v,to)=>{const n=c.createGain();n.gain.value=v;if(to)n.connect(to);return n};
    // master: limiter (its make-up gain compensated) + soft clip as brick wall
    const clip=c.createWaveShaper(),N=2048,cv=new Float32Array(N);for(let i=0;i<N;i++){const x=(i/(N-1)*2-1),a=Math.abs(x);cv[i]=Math.sign(x)*(a<.7?a:.7+.27*Math.tanh((a-.7)/.27))}clip.curve=cv;clip.connect(c.destination);
    const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.knee.value=6;lim.ratio.value=16;lim.attack.value=.002;lim.release.value=.16;const post=g(.62,clip);lim.connect(post);E.lim=lim;
    E.master=g(1,lim);E.music=g(E.vol.music,E.master);E.musicDuck=g(1,E.music);E.sfx=g(E.vol.sfx,E.master);E.ui=g(1,E.sfx);E.world=g(1,E.sfx);
    E.ambLp=c.createBiquadFilter();E.ambLp.type='lowpass';E.ambLp.frequency.value=18000;E.ambLp.Q.value=.3;E.ambG=g(1,E.world);E.ambLp.connect(E.ambG);E.amb=E.ambLp;
    // indoor room reverb, only connected while inside
    const ir=c.createBuffer(2,Math.floor(c.sampleRate*.55),c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);let z=0;for(let i=0;i<d.length;i++){z+=((Math.random()*2-1)-z)*.45;d[i]=z*Math.exp(-7*i/d.length)}}E.room=c.createConvolver();E.room.buffer=ir;const rg=g(.5,E.world);E.room.connect(rg);E.roomOn=false;
    for(let i=0;i<MAXV;i++){const lp=c.createBiquadFilter();lp.type='lowpass';lp.Q.value=.4;lp.frequency.value=18000;const gn=c.createGain(),p=c.createStereoPanner();gn.gain.value=0;lp.connect(gn).connect(p);E.voices.push({i,lp,g:gn,p,src:null,until:0,score:0,bus:null,loop:null,token:0})}
    E.ready=true;return c};
  E.setRoom=on=>{if(!E.ready||on===E.roomOn)return;E.roomOn=on;for(const v of E.voices)if(v.bus===E.world)try{on?v.p.connect(E.room):v.p.disconnect(E.room)}catch{}};
  const route=(v,bus)=>{if(v.bus===bus)return;v.p.disconnect();v.p.connect(bus);if(E.roomOn&&bus===E.world)v.p.connect(E.room);v.bus=bus};
  /* ---- 3D ---- */
  const S={g:1,pan:0,lp:18000,d:0};
  const spatial=(pos,r)=>{const L=E.L;if(!pos){S.g=1;S.pan=0;S.lp=18000;S.d=0;return S}const dx=pos.x-L.x,dy=(pos.y||0)-L.y,dz=pos.z-L.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);S.d=d;if(d>r.max){S.g=0;return S}
    const ref=r.ref,a=d<=ref?1:ref/(ref+(d-ref)*1.05),e=1-d/r.max;S.g=a*Math.min(1,e*3);S.pan=d<.6?0:clamp((dx*L.rx+dz*L.rz)/d,-1,1)*.8*Math.min(1,d/4);
    S.lp=clamp(19000*Math.exp(-d/(ref*7)),700,18000);return S};
  E.gainAt=(pos,ref=6,max=70)=>spatial(pos,{ref,max}).g;
  /* ---- voices ---- */
  const grab=(score,now)=>{let b=null,m=1e9;for(const v of E.voices){if(!v.src&&!v.loop){if((v.free||0)<=now)return v;continue}if(!v.loop&&v.until<=now){v.src=null;return v}if(v.loop)continue;const s=v.score-(now-v.t0)*3;if(s<m){m=s;b=v}}if(b&&m<score){E.stats.stolen++;return b}return null};
  const release=(v,f)=>{const s=v.src;v.src=null;v.until=0;if(!s)return;const now=E.ctx.currentTime;v.free=now+f;const g=v.g.gain;g.cancelScheduledValues(now);g.setTargetAtTime(0,now,f/4);try{s.stop(now+f)}catch{}};
  const begin=(v,buf,{gain,pan,lp,rate,delay=0,loop=false,bus,offset=0,fade=0})=>{const c=E.ctx;let t=c.currentTime+delay;const steal=!!v.src;if(steal){release(v,.012);t=Math.max(t,c.currentTime+.014)}else v.g.gain.cancelScheduledValues(0);route(v,bus);
    const g=v.g.gain;if(fade){g.setValueAtTime(0,t);g.linearRampToValueAtTime(gain,t+fade)}else g.setValueAtTime(gain,t);v.p.pan.cancelScheduledValues(0);v.p.pan.setValueAtTime(pan,t);v.lp.frequency.cancelScheduledValues(0);v.lp.frequency.setValueAtTime(lp,t);
    const s=c.createBufferSource();s.buffer=buf;s.playbackRate.value=rate;s.loop=loop;s.connect(v.lp);s.onended=()=>{s.disconnect();if(v.src===s)v.src=null};s.start(t,offset);v.src=s;v.t0=t;v.until=loop?1e9:t+buf.duration/rate+.02;v.token++;return s};
  const NOP={stop(){},set(){}};
  /** one-shot. opts {pos,vol,rate,delay,cd} */
  E.play=(name,o={})=>{const n0=resolve(name);if(!n0){if(name&&!warned.has(name)){warned.add(name);console.info('[audio] unknown sound',name)}return NOP}if(!E.ready||E.ctx.state!=='running')return NOP;let n=n0,r=RECIPES[n];const now=E.ctx.currentTime,grp=r.grp||n,cd=o.cd??r.cd;
    if(cd){const l=last.get(grp);if(l&&now-l.t<cd&&(!o.pos||!l.p||Math.hypot(l.x-o.pos.x,l.z-o.pos.z)<14))return NOP;last.set(grp,{t:now,p:!!o.pos,x:o.pos?o.pos.x:0,z:o.pos?o.pos.z:0})}
    let s=spatial(r.ui?null:o.pos,r);if(GUNS.has(n)&&s.d>75){n='gun_far';r=RECIPES[n];s=spatial(o.pos,r)}else if(n==='explosion'&&s.d>170){n='explosion_far';r=RECIPES[n];s=spatial(o.pos,r)}
    const vol=o.vol??1;const gain=r.g*vol*s.g;if(gain<.006){E.stats.culled++;return NOP}const {pan,lp,d}=s,sg=s.g;
    let k=rr.get(n)??Math.floor(Math.random()*r.n);k=(k+1+(r.n>2?Math.floor(Math.random()*(r.n-1)):0))%r.n;rr.set(n,k);if(r.n>1&&queue.length>40&&!bufs.has(n+'#'+k)&&bufs.has(n+'#0'))k=0;
    const buf=build(n,k),v=grab(r.pr+gain*6,now);if(!v){E.stats.culled++;return NOP}v.score=r.pr+gain*6;const j=r.ui?1:1+(Math.random()-.5)*(r.n>1?.07:.03);E.stats.plays++;
    begin(v,buf,{gain,pan,lp,rate:clamp((o.rate??1)*j*(r.ui?1:E.slow),.1,6),delay:(o.delay||0)+(d>40?Math.min(1.2,d/343):0),bus:r.ui?E.ui:E.world});const tk=v.token;
    if(gain>.55&&r.pr>=8&&!r.ui)E.duck(.45,.5);if(r.duck)E.duck(.22,buf.duration*.75);
    return{stop(f=.05){if(v.token===tk&&v.src)release(v,f)},set(q){if(v.token===tk&&v.src&&q.vol!=null)v.g.gain.setTargetAtTime(r.g*q.vol*sg,E.ctx.currentTime,.03)}}};
  let duckT=0;E.duck=(to,secs)=>{const c=E.ctx.currentTime,g=E.musicDuck.gain;if(c+secs<duckT)return;duckT=c+secs;g.cancelScheduledValues(c);g.setTargetAtTime(to,c,.03);g.setTargetAtTime(1,c+secs,.35)};
  /* ---- loops: logical objects; only the loudest get a real voice ---- */
  E.loop=(name,o={},own=null)=>{const n=resolve(name);if(!n){if(!warned.has(name)){warned.add(name);console.info('[audio] unknown loop',name)}return{...NOP}}
    const r=RECIPES[n];const l={name:n,raw:name,r,vol:o.vol??1,rate:o.rate??1,cut:o.cut||18000,p:null,has:false,own,v:null,g:0,pan:0,lp:18000,mute:false,dead:false};const sp=p=>{if(p){l.p=l.p||{x:0,y:0,z:0};l.p.x=p.x;l.p.y=p.y||0;l.p.z=p.z;l.has=true}};sp(o.pos);
    l.set=q=>{if(!q)return;if(q.vol!=null)l.vol=q.vol;if(q.rate!=null)l.rate=q.rate;if(q.cut!=null)l.cut=q.cut;if(q.pos)sp(q.pos);if(q.pos===null)l.has=false};l.stop=(f=.12)=>{if(l.dead)return;l.dead=true;const i=E.loops.indexOf(l);if(i>=0)E.loops.splice(i,1);if(l.v){l.v.loop=null;release(l.v,f);l.v=null}};
    E.loops.push(l);if(E.loops.length>90){const z=E.loops.find(x=>!x.own&&!x.v&&x!==l);z&&z.stop()}return l};
  const cmp=(a,b)=>b.key-a.key;const act=[];
  E.updateLoops=()=>{if(!E.ready||E.ctx.state!=='running')return;const now=E.ctx.currentTime;act.length=0;
    for(const l of E.loops){const s=spatial(l.has?l.p:null,l.r);l.g=l.mute?0:l.r.g*l.vol*s.g;l.pan=s.pan;l.lp=Math.min(s.lp,l.cut);l.key=l.g>.006?l.g*(1+l.r.pr*.12)+(l.v?.02:0):0;if(l.key>0)act.push(l)}
    act.sort(cmp);for(const l of E.loops)if(l.v&&(l.key<=0||act.indexOf(l)>=MAXLOOP)){l.v.loop=null;release(l.v,.12);l.v=null}
    const m=Math.min(act.length,MAXLOOP);for(let i=0;i<m;i++){const l=act[i],rate=clamp(l.rate*(l.r.ui||l.r.amb?1:E.slow),.05,8);
      if(!l.v){const v=grab(8+l.g*6,now);if(!v)continue;const b=build(l.name,0);begin(v,b,{gain:l.g,pan:l.pan,lp:l.lp,rate,loop:true,bus:l.r.ui?E.ui:l.r.amb?E.amb:E.world,offset:l.r.once?0:Math.random()*b.duration*.9,fade:l.r.amb?.5:.05});v.loop=l;l.v=v;l._r=rate;l._g=l.g;l._p=l.pan;l._l=l.lp}
      else{const v=l.v;if(Math.abs(l._g-l.g)>.003){v.g.gain.setTargetAtTime(l.g,now,.045);l._g=l.g}if(Math.abs(l._r-rate)>.002){v.src.playbackRate.setTargetAtTime(rate,now,.035);l._r=rate}if(Math.abs(l._p-l.pan)>.02){v.p.pan.setTargetAtTime(l.pan,now,.05);l._p=l.pan}if(Math.abs(l._l/l.lp-1)>.04){v.lp.frequency.setTargetAtTime(l.lp,now,.06);l._l=l.lp}}}};
  E.setVolume=o=>{if(!o)return;for(const k of ['sfx','music'])if(o[k]!=null)E.vol[k]=clamp(+o[k]||0,0,1.5);if(E.ready){const t=E.ctx.currentTime;E.sfx.gain.setTargetAtTime(E.vol.sfx,t,.03);E.music.gain.setTargetAtTime(E.vol.music,t,.03)}};
  E.count=()=>{let n=0;const t=E.ctx?E.ctx.currentTime:0;for(const v of E.voices)if(v.src&&(v.loop||v.until>t))n++;return n};
  E.has=resolve;return E}
