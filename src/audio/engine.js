// Mixer: context, buses, one pool of voices with stealing, virtual loops (only the loudest sound), distance/air/Doppler, surroundings (convolution), sample cache with a byte limit.
import {clamp} from '../core/util.js';
import {dspKit} from './dsp.js';import {createForge} from './forge.js';import {KITS,RECIPES,VOICED,resolve} from './sfx.js';import {voiceKit} from './voice.js';
const db=x=>Math.pow(10,x/20);
export const LIMITS={voices:36,loops:20,bytes:26e6};
/** guns and explosions change their character with distance */
const FAR=[[/^(pistol2?|revolver|smg2?|rifle2?|shotgun|sawed|sniper)$/,95,'gun_far'],[/^explosion$/,190,'explosion_far']];
export function createEngine(G){
  const E={ctx:null,ready:false,voices:[],loops:[],vol:{sfx:1,music:.7,voice:1,mute:false},L:{x:0,y:0,z:0,rx:1,rz:0,in:false},stats:{plays:0,stolen:0,culled:0,late:0,built:0,buildMs:0,evicted:0,peakVoices:0},slow:1,bytes:0,env:'open',wet:0,limits:LIMITS};
  const forge=E.forge=createForge(dspKit,KITS,voiceKit,{worker:!/[?&]noworker/.test(globalThis.location?.search||'')});
  const bank=new Map(),last=new Map(),rr=new Map(),warned=new Set();
  const unknown=n=>{if(n&&!warned.has(n)){warned.add(n);console.info('[audio] unknown sound',n)}};
  /* ---------- sample cache: entries exist from the first request on; ent.b appears when the forge is done ---------- */
  const stereo=r=>r.loop&&r.amb&&r.n>1||r.pair;
  /** a convolver only takes responses at the rate of the context; the gain is corrected for the larger number of samples */
  const toRate=({data:d,sr},R)=>{const k=sr/R,n=Math.floor((d.length-1)/k),o=new Float32Array(n);for(let i=0;i<n;i++){const x=i*k,j=x|0,f=x-j;o[i]=(d[j]*(1-f)+d[j+1]*f)*k}return{data:o,sr:R}};
  const toBuffer=(r,parts)=>{if(r.ir&&E.ctx&&parts[0].sr!==E.ctx.sampleRate)parts=parts.map(p=>toRate(p,E.ctx.sampleRate));const d=parts[0].data,wide=!parts[1]&&r.st,ch=parts[1]||wide?2:1,b=new AudioBuffer({length:d.length,numberOfChannels:ch,sampleRate:parts[0].sr});b.copyToChannel(d,0);
    if(parts[1])b.copyToChannel(parts[1].data.length===d.length?parts[1].data:parts[1].data.subarray(0,d.length),1);
    else if(wide){const o=Float32Array.from(d);for(const ms of [5.3,8.9]){const n=Math.round(ms*b.sampleRate/1000),k=.5;const z=new Float32Array(n);let p=0;for(let i=0;i<o.length;i++){const y=z[p]-k*o[i];z[p]=o[i]+k*y;o[i]=y;p=p+1===n?0:p+1}}b.copyToChannel(o,1)}   // all-pass chain: same spectrum, other phase = width
    return b};
  function entry(n,v=0,pr=0){const r=RECIPES[n];if(stereo(r))v=0;const k=n+'#'+v;let e=bank.get(k);if(e){if(pr&&!e.b)for(const p of e.jobs)forge.hurry(p,pr);return e}
    e={k,n,v,b:null,gain:1,ls:0,le:0,bytes:0,use:0,bad:false};bank.set(k,e);const jobs=r.voiced?VOICED[n]:stereo(r)?[{k:'sfx',name:n,v:0},{k:'sfx',name:n,v:1}]:[{k:'sfx',name:n,v}];
    e.jobs=jobs.map(j=>forge.get(j,pr));e.p=Promise.all(e.jobs).then(p=>{if(bank.get(k)!==e)return e;e.b=toBuffer(r,p);e.gain=p[0].gain;e.ls=p[0].ls||0;e.le=p[0].le||0;e.bytes=e.b.length*e.b.numberOfChannels*4;e.use=now();E.bytes+=e.bytes;E.stats.built++;E.stats.buildMs=forge.ms;trim();return e},()=>{e.bad=true;return e});return e}
  const now=()=>E.ctx?E.ctx.currentTime:0;
  /** forget what was not heard for longest; sounds in use keep their buffer through the source node */
  const trim=()=>{const cap=LIMITS.bytes-Math.max(0,(E.musicBytes||0)-12e6);if(E.bytes<=cap)return;const busy=new Set(E.voices.map(v=>v.ent));const l=[...bank.values()].filter(e=>e.b&&!busy.has(e)&&!KEEP.has(e.n)).sort((a,b)=>a.use-b.use);for(const e of l){if(E.bytes<=cap*.92)break;bank.delete(e.k);E.bytes-=e.bytes;E.stats.evicted++}};
  const KEEP=new Set(['ui_tap','ui_back','ui_open','ui_error','ui_buy','wasted','busted']);
  E.want=(names,variants=1,pr=1)=>{for(const n0 of names){const n=resolve(n0);if(!n)continue;for(let v=0;v<Math.min(variants,RECIPES[n].n);v++)entry(n,v,pr)}};
  E.known=n=>!!resolve(n);E.has=resolve;E.isReady=n=>{const r=resolve(n);return!!(r&&bank.get(r+'#0')?.b)};
  /* what is needed first; then short sounds in the background, long beds and engines only on request */
  const FIRST=['ui_tap','ui_back','ui_open','ui_buy','ui_error','city','st_asphalt','st_stone','sh_sneaker','cloth','jump','land','door_car','door_car_open','punch','swing','pistol','casing','door_open','door_close','pickup','cash','cr_tick','cr_dent','cr_crunch','glass','glass_s','cr_debris','skid','wind','roll_asphalt','horn_sedan','wanted','explosion','cr_heavy','cr_plastic','radio_tune'];
  const rest=Object.keys(RECIPES).filter(n=>!FIRST.includes(n)&&!RECIPES[n].loop&&!/^(horn_|ir_|start_|plane|train|subway|thunder|gun_far|explosion_far)/.test(n));
  const lazy=[...FIRST.map(n=>[n,0]),...['st_asphalt','st_stone','punch','cr_dent','cr_tick','casing','pistol','cloth'].flatMap(n=>[1,2,3].map(v=>[n,v])),...rest.map(n=>[n,0])];
  Object.defineProperty(E,'pending',{get:()=>lazy.length+forge.pending()});
  let gap=0;
  /** called every frame: feeds the forge; without a worker it also computes for at most ms milliseconds */
  E.pump=(ms,every=1)=>{if(forge.pending()<3&&lazy.length&&(gap+=1)>=every){gap=0;while(lazy.length&&forge.pending()<3){const [n,v]=lazy.shift();if(v<RECIPES[n].n&&E.bytes<LIMITS.bytes*.7)entry(n,v)}}if(forge.mode!=='worker')forge.pump(ms)};
  /* ---------- context and buses ---------- */
  E.start=()=>{if(E.ctx)return E.ctx;const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return null;let c;try{c=new C({latencyHint:'interactive'})}catch{c=new C()}E.ctx=c;
    const g=(v,to)=>{const n=c.createGain();n.gain.value=v;if(to)n.connect(to);return n},bq=(t,f,q,to)=>{const n=c.createBiquadFilter();n.type=t;n.frequency.value=f;n.Q.value=q;if(to)n.connect(to);return n};
    const shape=(f,to)=>{const s=c.createWaveShaper(),N=2048,cv=new Float32Array(N);for(let i=0;i<N;i++)cv[i]=f(i/(N-1)*2-1);s.curve=cv;s.connect(to);return s};
    // master: limiter (its make-up gain compensated) + soft clip as brick wall
    E.out=g(1,c.destination);const clip=shape(x=>{const a=Math.abs(x);return Math.sign(x)*(a<.7?a:.7+.27*Math.tanh((a-.7)/.27))},E.out);
    const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.knee.value=6;lim.ratio.value=16;lim.attack.value=.002;lim.release.value=.16;lim.connect(g(.62,clip));E.lim=lim;
    E.master=g(E.vol.mute?0:1,lim);E.music=g(E.vol.music,E.master);E.musicDuck=g(1,E.music);E.sfx=g(E.vol.sfx,E.master);E.ui=g(1,E.sfx);
    E.worldLp=bq('lowpass',20000,.3,E.sfx);E.world=g(1,E.worldLp);E.speech=g(E.vol.voice,E.sfx);E.people=g(E.vol.voice,E.world);
    E.ambDuck=g(1,E.world);E.ambG=g(1,E.ambDuck);E.ambLp=bq('lowpass',18000,.3,E.ambG);E.amb=E.ambLp;
    // telephone and police radio: narrow band, slightly driven
    E.phone=bq('highpass',420,.8,bq('lowpass',3100,.9,shape(x=>Math.tanh(x*2.6)*.62,bq('peaking',1700,.8,E.speech))));
    // surroundings: two convolvers, one fades out while the other fades in
    E.envIn=g(1);E.rooms=[0,1].map(()=>{const v=c.createConvolver();v.normalize=false;const o=g(0,E.world);v.connect(o);return{v,o,on:false}});E.roomI=0;
    for(let i=0;i<LIMITS.voices;i++){const lp=bq('lowpass',18000,.4),gn=g(0),p=c.createStereoPanner(),s=g(0);lp.connect(gn).connect(p);p.connect(s);s.connect(E.envIn);E.voices.push({i,lp,g:gn,p,s,src:null,ent:null,until:0,score:0,bus:null,loop:null,token:0,grp:'',free:0})}
    E.ready=true;const e=E.env;E.env='';E.setEnv(e,E.wet||.2);return c};
  /** surroundings: street|open|forest|tunnel|room|hall, wet 0..1 */
  E.setEnv=(name,wet)=>{E.wet=wet;if(!E.ready||name===E.env)return;const n='ir_'+name;if(!RECIPES[n])return;const q=RECIPES[n];q.pair=q.ir=1;const e=entry(n,0,2);if(!e.b||e.b.sampleRate!==E.ctx.sampleRate)return;E.env=name;const t=now(),a=E.rooms[E.roomI],b=E.rooms[E.roomI=1-E.roomI];if(b.on)E.envIn.disconnect(b.v);b.v.buffer=e.b;E.envIn.connect(b.v);b.on=true;b.o.gain.cancelScheduledValues(t);b.o.gain.setTargetAtTime(1,t,.12);a.o.gain.cancelScheduledValues(t);a.o.gain.setTargetAtTime(0,t,.12);a.off=t+1.5};
  const route=(v,bus)=>{if(v.bus===bus)return;v.p.disconnect();v.p.connect(bus);v.p.connect(v.s);v.bus=bus};
  /* ---------- space ---------- */
  const S={g:1,pan:0,lp:18000,d:0};const far=r=>r.far||(r.ref||6)*11;
  const spatial=(pos,r)=>{const L=E.L;if(!pos||r.ref===0){S.g=1;S.pan=0;S.lp=18000;S.d=0;return S}const dx=pos.x-L.x,dy=(pos.y||0)-L.y,dz=pos.z-L.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz),ref=r.ref||6,mx=far(r);S.d=d;if(d>mx){S.g=0;return S}
    S.g=(d<=ref?1:ref/(ref+(d-ref)*1.05))*Math.min(1,(1-d/mx)*3);S.pan=d<.6?0:clamp((dx*L.rx+dz*L.rz)/d,-1,1)*.8*Math.min(1,d/4);S.lp=clamp(19000*Math.exp(-d/(ref*7)),700,18000);return S};
  E.gainAt=(pos,ref=6)=>spatial(pos,{ref}).g;
  const send=(r,g,sg)=>r.ui||r.amb||r.ref===0?0:g*E.wet*(r.echo||.16)*Math.min(3,1/Math.sqrt(Math.max(.05,sg)));
  /* ---------- voices ---------- */
  const grab=(score,t)=>{let b=null,m=1e9;for(const v of E.voices){if(!v.src&&!v.loop){if(v.free<=t)return v;continue}if(v.loop)continue;if(v.until<=t){v.src=null;return v}const s=v.score-(t-v.t0)*3;if(s<m){m=s;b=v}}if(b&&m<score){E.stats.stolen++;return b}return null};
  const release=(v,f)=>{const s=v.src;v.src=null;v.ent=null;v.until=0;if(!s)return;const t=now();v.free=t+f;const g=v.g.gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,f/4);try{s.stop(t+f)}catch{}};
  const begin=(v,e,{gain,pan,lp,rate,at,loop=false,bus,offset=0,fade=0,echo=0})=>{const c=E.ctx;let t=Math.max(at,c.currentTime);if(v.src){release(v,.012);t=Math.max(t,c.currentTime+.014)}else v.g.gain.cancelScheduledValues(0);route(v,bus);
    const g=v.g.gain;if(fade){g.setValueAtTime(0,t);g.linearRampToValueAtTime(gain,t+fade)}else g.setValueAtTime(gain,t);const set=(p,x)=>{p.cancelScheduledValues(0);p.setValueAtTime(x,t)};set(v.p.pan,pan);set(v.lp.frequency,lp);set(v.s.gain,echo);
    const s=c.createBufferSource();s.buffer=e.b;s.playbackRate.value=rate;s.loop=loop;if(loop&&e.le>0){s.loopStart=e.ls;s.loopEnd=e.le}s.connect(v.lp);s.onended=()=>{s.disconnect();if(v.src===s){v.src=null;v.ent=null}};s.start(t,offset);v.src=s;v.ent=e;v.t0=t;v.until=loop?1e9:t+(e.b.duration-offset)/rate+.02;v.token++;e.use=t;return s};
  const NOP={stop(){},set(){}};
  /** one-shot. o {pos,vol,rate,delay,cd,v,max} */
  E.play=(name,o={})=>{const n0=resolve(name);if(!n0){unknown(name);return NOP}if(!E.ready||E.ctx.state!=='running')return NOP;let n=n0,r=RECIPES[n];const t=now();
    if(r.loop){const l=E.loop(n,o);l.end=t+(o.delay||0)+(o.dur||3);return l}
    const grp=r.grp||n;if(o.cd){const l=last.get(grp);if(l&&t-l.t<o.cd&&(!o.pos||!l.p||Math.hypot(l.x-o.pos.x,l.z-o.pos.z)<14))return NOP;last.set(grp,{t,p:!!o.pos,x:o.pos?o.pos.x:0,z:o.pos?o.pos.z:0})}
    let s=spatial(r.ui?null:o.pos,r);for(const [re,d,to] of FAR)if(re.test(n)&&s.d>d){n=to;r=RECIPES[n];s=spatial(o.pos,r)}
    const vol=o.vol??1,loud=db(r.lufs)*vol*s.g;if(loud<6e-4||vol<=0){E.stats.culled++;return NOP}
    // variant: not the same twice; if it is not built yet take one that is
    let k=o.v??rr.get(n)??Math.floor(Math.random()*r.n);if(o.v==null&&r.n>1){k=(k+1+(r.n>2?Math.floor(Math.random()*(r.n-1)):0))%r.n;rr.set(n,k)}k%=r.n;let e=entry(n,k,o.pos&&s.d>12?2:3);if(!e.b)for(let i=0;i<r.n;i++){const q=bank.get(n+'#'+i);if(q&&q.b){e=q;break}}
    const sg=s.g,pan=clamp(s.pan+(o.pan||0),-1,1),lp=o.cut?Math.min(o.cut,s.lp):s.lp,at=t+(o.delay||0)+(s.d>40?Math.min(1.4,s.d/343):0),j=r.ui?1:1+(Math.random()-.5)*(r.n>1?.06:.03),rate=clamp((o.rate??1)*j*(r.ui?1:E.slow),.1,6);const H={v:null,tk:0,dead:false,stop(f=.05){H.dead=true;if(H.v&&H.v.token===H.tk&&H.v.src)release(H.v,f)},set(q){if(H.v&&H.v.token===H.tk&&H.v.src&&q.vol!=null)H.v.g.gain.setTargetAtTime(e.gain*q.vol*sg,now(),.03)}};
    const go=()=>{if(H.dead||e.bad||!E.ready)return;const c=now(),score=r.pr+8*Math.sqrt(loud);let v=null;const mx=o.max||r.max;if(mx){let cnt=0,old=null;for(const q of E.voices)if(q.src&&!q.loop&&q.grp===grp&&q.until>c){cnt++;if(!old||q.score-(c-q.t0)*4<old.score-(c-old.t0)*4)old=q}if(cnt>=mx){if(old.score-(c-old.t0)*4>score){E.stats.culled++;return}v=old;E.stats.stolen++}}
      v=v||grab(score,c);if(!v){E.stats.culled++;return}const gain=e.gain*vol*sg;v.score=score;v.grp=grp;E.stats.plays++;begin(v,e,{gain,pan,lp,rate,at,bus:o.bus||(r.ui?E.ui:E.world),echo:send(r,1,sg)});H.v=v;H.tk=v.token;
      if(r.duck){E.duck(1-r.duck,Math.min(3,e.b.duration*.6));E.duckAmb(1-r.duck,.5)}else if(loud>.2&&!r.ui){E.duck(.55,.4);E.duckAmb(.5,.35)}};
    if(e.b)go();else{const lim=o.wait??(r.ui?.25:.18);e.p.then(()=>{if(now()-t<=lim&&e.b)go();else E.stats.late++})}return H};
  /** play finished samples (speech). o {pos,ref,vol,bus,at,rate,lufs,echo} */
  E.playData=(data,sr,o={})=>{if(!E.ready||E.ctx.state!=='running')return NOP;const r={ref:o.ref||5,echo:o.echo,far:o.far},s=spatial(o.pos,r),g=(o.vol??1)*s.g;if(g<.004)return NOP;const b=new AudioBuffer({length:data.length,numberOfChannels:1,sampleRate:sr});b.copyToChannel(data,0);const v=grab(o.score??7,now());if(!v)return NOP;v.score=o.score??7;v.grp='say';begin(v,{b,ls:0,le:0,use:0},{gain:g,pan:s.pan*(o.wide??1),lp:s.lp,rate:(o.rate||1)*E.slow,at:o.at||now(),bus:o.bus||E.people,echo:o.pos?send(r,1,s.g):0,fade:.004});const tk=v.token;return{end:v.until,stop(f=.06){if(v.token===tk&&v.src)release(v,f)},move(pos){if(v.token!==tk||!v.src)return;const q=spatial(pos,r),t=now();v.g.gain.setTargetAtTime((o.vol??1)*q.g,t,.06);v.p.pan.setTargetAtTime(q.pan,t,.06);v.lp.frequency.setTargetAtTime(q.lp,t,.06)}}};
  /* ---------- ducking ---------- */
  const ducker=()=>{let until=0;return(node,to,secs,rel)=>{if(!E.ready)return;const c=now();if(c+secs<until)return;until=c+secs;const g=node.gain;g.cancelScheduledValues(c);g.setTargetAtTime(to,c,.03);g.setTargetAtTime(1,c+secs,rel)}};const dm=ducker(),da=ducker();
  E.duck=(to,secs)=>dm(E.musicDuck,to,secs,.35);E.duckAmb=(to,secs)=>da(E.ambDuck,to,secs,.4);
  /** after a blast close by: dull hearing that comes back */
  E.stun=k=>{if(!E.ready)return;const t=now(),f=E.worldLp.frequency;f.cancelScheduledValues(t);f.setTargetAtTime(20000-18900*k,t,.02);f.setTargetAtTime(20000,t+.5+1.4*k,.9)};
  /* ---------- loops: logical objects, only the loudest get a real voice ---------- */
  E.loop=(name,o={},own=null)=>{const n=resolve(name);if(!n){unknown(name);return{...NOP}}
    const r=RECIPES[n],l={name:n,raw:name,r,vol:o.vol??1,rate:o.rate??1,cut:o.cut||18000,p:null,has:false,own,v:null,g:0,pan:0,lp:18000,mute:false,dead:false,ran:false,end:1e9,d0:0,dop:1,sg:1};const sp=p=>{l.p=l.p||{x:0,y:0,z:0};l.p.x=p.x;l.p.y=p.y||0;l.p.z=p.z;l.has=true};if(o.pos)sp(o.pos);
    l.set=q=>{if(!q)return;if(q.vol!=null)l.vol=q.vol;if(q.rate!=null)l.rate=q.rate;if(q.cut!=null)l.cut=q.cut;if(q.pos)sp(q.pos);if(q.pos===null)l.has=false};
    l.stop=(f=.12)=>{if(l.dead)return;l.dead=true;const i=E.loops.indexOf(l);if(i>=0)E.loops.splice(i,1);if(l.v){l.v.loop=null;if(r.air&&l.v.src)l.v.src.playbackRate.setTargetAtTime(l._r*.86,now(),.06);release(l.v,Math.max(f,r.air?.2:0));l.v=null}};
    E.loops.push(l);if(E.loops.length>110){const z=E.loops.find(x=>!x.own&&!x.v&&x!==l);z&&z.stop()}return l};
  const cmp=(a,b)=>b.key-a.key,act=[];let tU=0;
  E.updateLoops=()=>{if(!E.ready||E.ctx.state!=='running')return;const t=now(),dt=Math.max(.005,Math.min(.2,t-tU));tU=t;act.length=0;for(const a of E.rooms)if(a.off&&t>a.off){a.off=0;if(a.on&&a!==E.rooms[E.roomI]){E.envIn.disconnect(a.v);a.on=false}}
    for(let i=E.loops.length-1;i>=0;i--)if(E.loops[i].end<t)E.loops[i].stop(.4);
    for(const l of E.loops){const r=l.r,s=spatial(l.has?l.p:null,r);l.sg=s.g;const loud=l.mute?0:db(r.lufs)*l.vol*s.g;l.pan=s.pan;l.lp=Math.min(s.lp,l.cut);l.key=loud>7e-4?loud*(1+r.pr*.12)*(r.amb?3:1)*(l.v?1.15:1):0;
      // Doppler from the change of distance (both movements included)
      if(l.has&&!r.amb){const vr=(s.d-l.d0)/dt;l.dop+=((l.d0&&Math.abs(vr)<85?clamp(343/(343+vr),.8,1.28):1)-l.dop)*Math.min(1,dt*9);l.d0=s.d}else l.dop=1;if(l.key>0)act.push(l)}
    act.sort(cmp);for(const l of E.loops)if(l.v&&(l.key<=0||act.indexOf(l)>=LIMITS.loops)){l.v.loop=null;release(l.v,.12);l.v=null}
    const m=Math.min(act.length,LIMITS.loops);for(let i=0;i<m;i++){const l=act[i],r=l.r,rate=clamp(l.rate*l.dop*(r.ui||r.amb?1:E.slow),.05,8);
      if(!l.v){const e=entry(l.name,0,r.amb?1:l.own==='eng'||l.has&&l.sg<.3?2:3);if(!e.b)continue;l.ent=e;const v=grab(8+8*Math.sqrt(l.key),t);if(!v)continue;const g=l.g=e.gain*l.vol*l.sg;v.grp='';begin(v,e,{gain:g,pan:l.pan,lp:l.lp,rate,at:t,loop:true,bus:r.ui?E.ui:r.amb?E.amb:E.world,offset:e.le>0?(l.ran?e.ls:0):Math.random()*e.b.duration*.9,fade:r.amb?.6:e.le>0&&!l.ran?0:.05,echo:send(r,1,l.sg)});v.loop=l;l.v=v;l.ran=true;l._r=rate;l._g=g;l._p=l.pan;l._l=l.lp}
      else{const v=l.v,g=l.g=l.ent.gain*l.vol*l.sg;l.ent.use=t;if(Math.abs(l._g-g)>.004*Math.max(.2,l._g)){v.g.gain.setTargetAtTime(g,t,.045);l._g=g}if(Math.abs(l._r-rate)>.0015){v.src.playbackRate.setTargetAtTime(rate,t,.03);l._r=rate}if(Math.abs(l._p-l.pan)>.02){v.p.pan.setTargetAtTime(l.pan,t,.05);l._p=l.pan}if(Math.abs(l._l/l.lp-1)>.04){v.lp.frequency.setTargetAtTime(l.lp,t,.06);l._l=l.lp}}}
    E.stats.peakVoices=Math.max(E.stats.peakVoices,E.count())};
  E.setVolume=o=>{if(!o)return;for(const k of ['sfx','music','voice'])if(o[k]!=null)E.vol[k]=clamp(+o[k]||0,0,1.5);if(o.mute!=null)E.vol.mute=!!o.mute;if(E.ready){const t=now(),s=(n,v)=>n.gain.setTargetAtTime(v,t,.03);s(E.sfx,E.vol.sfx);s(E.music,E.vol.music);s(E.speech,E.vol.voice);s(E.people,E.vol.voice);s(E.master,E.vol.mute?0:1)}};
  E.count=()=>{let n=0;const t=now();for(const v of E.voices)if(v.src&&(v.loop||v.until>t))n++;return n};
  E.now=now;return E}
