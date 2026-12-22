// Plays one composed song on any BaseAudioContext (live or offline): atlas preparation + look-ahead scheduler + small bus graph.
import {compose} from './compose.js';import {renderAtlas,INST,TRIM} from './instruments.js';
const keyOf=x=>(Array.isArray(x.n)?x.n.join('_'):x.n)+'|'+x.d;
const DUCKED=new Set(['pad','padbright','strings','bass_syn','bass_house','rumble','organ','rhodes','stab','reese','sub','arp','acid']);
const SEND={lead:.28,arp:.18,stab:.4,vibes:.2,flute:.18,piano:.14,vox:.3,scratch:.2,guitar:.06,snare_gate:.05,acid:.12,horns:.06,tick:.15};
const KICKS=new Set(['kick_909','kick_syn','kick_bb','kick_dnb']);
export class Deck{
  constructor(ctx,song,out){this.ctx=ctx;this.song=song;this.c=compose(song);this.at={};this.level=9;this.src=[];this.ptr=0;this.playing=false;this.dead=false;this.ready=false;
    const g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;n.connect(to);return n},pan=(p,to)=>{const n=ctx.createStereoPanner();n.pan.value=p;n.connect(to);return n};
    this.out=g(0,out);this.mix=g(song.gain||1,this.out);this.duck=g(1,this.mix);this.dry=g(1,this.mix);
    this.bus={};for(const [k,b] of [['u',this.duck],['d',this.dry]])this.bus[k]=[pan(-.5,b),b,pan(.5,b)];
    const st=60/song.bpm/4,[ds,fb]=song.delay||[3,.3];this.send=ctx.createGain();const D=ctx.createDelay(2),f=ctx.createBiquadFilter(),F=ctx.createGain();D.delayTime.value=Math.min(1.9,ds*st);f.type='bandpass';f.frequency.value=1500;f.Q.value=.35;F.gain.value=fb;this.send.connect(D).connect(f).connect(F).connect(D);f.connect(this.duck);this._d=[D,f,F,this.send]}
  /** render all instruments; drums and bass first; onEarly fires once they and the first harmony instrument exist, the rest joins in while playing */
  async prepare(onEarly){const by=new Map();for(const e of this.c.ev){let m=by.get(e.inst);if(!m)by.set(e.inst,m=new Map());m.set(keyOf(e),{n:e.n,d:e.d})}
    const ch=a=>INST[a]?INST[a].ch:0,order=[...by.keys()].sort((a,b)=>ch(a)-ch(b)||by.get(a).size-by.get(b).size);this.bytes=0;
    for(const k of order){if(this.dead)return this;try{const A=await renderAtlas(k,[...by.get(k).values()],keyOf);this.at[k]=A;this.bytes+=A.buffer.length*A.buffer.numberOfChannels*4}catch(e){console.warn('[audio] '+k,e)}if(!this.early&&INST[k]&&INST[k].ch===2){this.early=true;onEarly&&onEarly()}await new Promise(r=>setTimeout(r))}
    this.ready=true;return this}
  /** start at context time t0 from bar `bar` */
  start(t0,bar=0,vol=1,fade=.05){this.t0=t0-bar*this.c.barDur;const g=this.out.gain;g.cancelScheduledValues(0);g.setValueAtTime(0,t0);g.linearRampToValueAtTime(vol,t0+fade);this._v=vol;this.playing=true;const s=bar*this.c.barDur-1e-3;this.ptr=Math.max(0,this.c.ev.findIndex(e=>e.t>=s))}
  get end(){return this.t0+this.c.dur}
  volume(v,t=.2){if(Math.abs((this._v??9)-v)<.005)return;this._v=v;const c=this.ctx.currentTime,g=this.out.gain;g.cancelScheduledValues(c);g.setTargetAtTime(v,c,t)}
  /** schedule everything up to context time `until` */
  tick(until){if(!this.playing)return;const E=this.c.ev,now=this.ctx.currentTime;
    for(let n=0;n<4000;n++){if(this.ptr>=E.length){if(!this.song.loop)break;this.t0+=this.c.dur;this.ptr=0}const e=E[this.ptr],t=this.t0+e.t;if(t>until)break;this.ptr++;if(e.lv>this.level||t<now-.02)continue;this._note(e,Math.max(t,now))}
    if(this.src.length>40){let j=0;for(const s of this.src)if(s.e>now)this.src[j++]=s;this.src.length=j}}
  _note(e,t){const A=this.at[e.inst];if(!A||this.solo&&this.solo!==e.inst)return;const L=A.at.get(keyOf(e));if(!L)return;const c=this.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=A.buffer;g.gain.value=e.v*(TRIM[e.inst]||1);s.connect(g);
    const du=this.song.duck<1;g.connect(this.bus[du&&DUCKED.has(e.inst)?'u':'d'][e.p<-.1?0:e.p>.1?2:1]);const sd=SEND[e.inst];if(sd){const q=c.createGain();q.gain.value=sd;g.connect(q).connect(this.send)}
    s.start(t,L[0],L[1]);s.e=t+L[1];this.src.push(s);
    if(du&&e.v>.6&&KICKS.has(e.inst)){const d=this.duck.gain,h=60/this.song.bpm;d.setTargetAtTime(this.song.duck,t,.004);d.setTargetAtTime(1,t+.05,h*.24)}}
  stop(fade=.15){if(this.dead)return;this.dead=true;this.playing=false;const c=this.ctx.currentTime,g=this.out.gain;g.cancelScheduledValues(c);g.setTargetAtTime(0,c,fade/3);for(const s of this.src)try{s.stop(c+fade+.05)}catch{}setTimeout(()=>{this.out.disconnect();for(const n of this._d)n.disconnect();this.at={};this.src=[]},(fade+.2)*1000)}
}
