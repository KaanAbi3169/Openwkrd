// Musical instruments. Every distinct (instrument, note, duration) used by a song is rendered ONCE into an atlas buffer
// (native OfflineAudioContext, off the main thread, baked chorus/reverb); at runtime a note is a single AudioBufferSource -> very cheap.
import {SR,rng,buf,noise,add,filt,env,gainFn,burst,thump,modes,sat,fade,norm,verb,note} from './dsp.js';
export const hz=m=>440*Math.pow(2,(m-69)/12);
/* ---------- drums (pure DSP, mono, 32 kHz) : name -> (R)=>Float32Array ---------- */
const met=(R,dec,hp,len=dec*6)=>{const b=buf(Math.min(len,2.2));for(const f of [2054,3065,3697,5226,5400,8001,8800,10400,12100])note(b,0,f*(1+R()*.004),Math.min(len,2.2)-.02,.16,{wave:'sq',a:.0005,s:1,r:.01,cut:15000});add(b,noise(b.length/SR,R),0,.45);filt(b,'hp',hp,.8);return env(b,.0004,dec)};
export const DRUMS={
 kick_bb:R=>{const b=buf(.42);add(b,thump(.4,165,52,.022,.11),0,1.2);add(b,burst(R,{dur:.06,dec:.008,f0:2600}),0,.5);return sat(b,2.2)},
 kick_909:R=>{const b=buf(.42);add(b,thump(.4,230,50,.024,.13),0,1.3);add(b,burst(R,{dur:.02,dec:.003,type:'hp',f0:2500}),0,.45);return sat(b,2.4)},
 kick_syn:R=>{const b=buf(.38);add(b,thump(.36,190,55,.02,.1),0,1.2);add(b,burst(R,{dur:.03,dec:.004,f0:6000}),0,.5);return sat(b,1.9)},
 kick_dnb:R=>{const b=buf(.26);add(b,thump(.25,210,62,.015,.065),0,1.3);add(b,burst(R,{dur:.05,dec:.007,f0:4200}),0,.6);return sat(b,2.4)},
 snare_bb:R=>{const b=buf(.32);add(b,thump(.2,240,175,.02,.05),0,.9);add(b,burst(R,{dur:.3,att:.0004,dec:.065,type:'bp',f0:2300,q:.45}),0,1.4);add(b,burst(R,{dur:.04,dec:.004,type:'hp',f0:3500}),0,.6);sat(b,2);return verb(b,{dec:.35,wet:.16,tail:.16})},
 snare_gate:R=>{const b=buf(.5);add(b,thump(.2,260,170,.02,.06),0,.9);add(b,burst(R,{dur:.5,dec:.08,type:'bp',f0:2500,q:.4}),0,1.2);const w=verb(sat(b,1.8),{dec:2.2,wet:.75,tail:.05,lp:6500});return gainFn(w.slice(0,Math.floor(.42*SR)),t=>t<.24?1:Math.exp(-(t-.24)/.028))},
 snare_dnb:R=>{const b=buf(.24);add(b,thump(.2,300,205,.012,.045),0,1);add(b,burst(R,{dur:.22,dec:.05,type:'bp',f0:3200,q:.4}),0,1.4);return sat(b,2.4)},
 ghost:R=>{const b=buf(.12);add(b,thump(.1,260,200,.01,.02),0,.6);add(b,burst(R,{dur:.1,dec:.018,type:'bp',f0:2700,q:.5}),0,1);return b},
 clap:R=>{const b=buf(.4);for(const t of [0,.0105,.0205])add(b,burst(R,{dur:.03,dec:.004,type:'bp',f0:1500,q:.8}),t,1);add(b,burst(R,{dur:.35,dec:.055,type:'bp',f0:1400,q:.7}),.03,1.1);return verb(sat(b,1.6),{dec:.5,wet:.18,tail:.2})},
 hat:R=>met(R,.022,6800,.14),hato:R=>met(R,.13,6200,.5),ride:R=>{const b=met(R,.34,4200,1.1);modes(b,0,[[3150,.3,.2],[4730,.24,.15]],.5);return b},crash:R=>met(R,.55,3000,2.2),
 shaker:R=>gainFn(filt(noise(.09,R),'bp',6400,.8),t=>Math.min(1,t/.03)*Math.exp(-Math.max(0,t-.03)/.014)),
 rim:R=>{const b=buf(.1);modes(b,0,[[1720,.012,1],[2480,.008,.7],[820,.012,.5]],.8);return b},
 conga:R=>{const b=buf(.3);add(b,thump(.3,330,292,.01,.075),0,1);add(b,burst(R,{dur:.03,dec:.005,type:'bp',f0:1900}),0,.4);return b},
 congah:R=>{const b=buf(.22);add(b,thump(.2,440,398,.01,.045),0,1);add(b,burst(R,{dur:.03,dec:.004,type:'bp',f0:2600}),0,.6);return b},
 tom:R=>{const b=buf(.5);add(b,thump(.5,190,92,.05,.15),0,1.2);add(b,burst(R,{dur:.06,dec:.01,f0:3000}),0,.4);return verb(sat(b,1.6),{dec:.8,wet:.25,tail:.2})},
 taiko:R=>{const b=buf(.9);add(b,thump(.9,135,58,.05,.24),0,1.4);add(b,burst(R,{dur:.2,dec:.03,f0:1500,f1:300}),0,.8);return verb(sat(b,2),{dec:1.2,wet:.25,tail:.3})},
 tick:R=>{const b=buf(.05);modes(b,0,[[3900,.005,1],[6200,.003,.6]],.8);return b},
 brush:R=>env(filt(noise(.16,R),'bp',4200,.5),.006,.028),
 bigdrum:R=>{const b=buf(.4);add(b,thump(.38,125,64,.03,.1),0,1.2);add(b,burst(R,{dur:.05,dec:.012,f0:900}),0,.5);return sat(b,1.6)},
 cym:R=>met(R,.24,3400,.9),
 vinyl:R=>{const T=60/90*16,b=filt(noise(T,R),'bp',1200,.3);for(let i=0;i<b.length;i++)b[i]*=.05;for(let i=0;i<T*9;i++)add(b,burst(R,{dur:.006,dec:.0009,type:'hp',f0:1500}),R()*T,(R()**4)*.9+.08);return b},
 scratch:R=>{const b=filt(noise(.3,R),'bp',t=>900+2600*Math.abs(Math.sin(t*21)),2.4);return gainFn(b,t=>Math.abs(Math.sin(t*21))*Math.min(1,(.3-t)/.03))},
 riser:R=>gainFn(filt(noise(3.6,R),'bp',t=>400*Math.pow(18,t/3.6),1.2),t=>(t/3.6)**2*Math.min(1,(3.6-t)/.02)),
 boom:R=>{const b=buf(1.8);add(b,thump(1.8,120,34,.12,.45),0,1.4);add(b,burst(R,{dur:.6,dec:.09,f0:2200,f1:150}),0,.6);return verb(sat(b,1.7),{dec:1.6,wet:.3,tail:.4})},
};
/* ---------- pitched instruments (WebAudio graph) ---------- */
// generic subtractive voice. o.osc=[[type,ratio,cents,gain,pan?]…]
function V(c,out,t,f,dur,o){const amp=c.createGain(),fl=c.createBiquadFilter();fl.type=o.ft||'lowpass';fl.Q.value=o.q??.7;const F=fl.frequency,mx=c.sampleRate*.47,k=x=>Math.min(mx,x*(o.track?Math.pow(f/220,o.track):1));
  F.setValueAtTime(k(o.c0??o.cut),t);if(o.c0!=null)F.linearRampToValueAtTime(k(o.cp??o.cut),t+(o.ca||.005));if(o.cd)F.setTargetAtTime(k(o.cut),t+(o.ca||.005),o.cd);
  const A=amp.gain,g=o.g??.25;A.setValueAtTime(0,t);A.linearRampToValueAtTime(g,t+(o.a||.004));if(o.d)A.setTargetAtTime(g*(o.s??0),t+(o.a||.004),o.d);const off=t+Math.max(dur,(o.a||.004)+.005),r=o.r||.05;A.setTargetAtTime(0,off,r/4);
  let vib=null;if(o.vib){vib=c.createOscillator();vib.frequency.value=o.vr||5.3;const vg=c.createGain();vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(f*o.vib,t+Math.min(dur,.35));vib.connect(vg);vib.start(t);vib.stop(off+r);vib=vg}
  for(const [type,ratio,det,og,pan] of o.osc){const s=c.createOscillator();s.type=type;s.frequency.value=f*ratio;s.detune.value=det;if(o.slide){s.detune.setValueAtTime(det+o.slide*100,t);s.detune.linearRampToValueAtTime(det,t+(o.st||.06))}if(vib)vib.connect(s.frequency);const G=c.createGain();G.gain.value=og;s.connect(G);if(pan&&out.channelCount){const p=c.createStereoPanner();p.pan.value=pan;G.connect(p).connect(fl)}else G.connect(fl);s.start(t);s.stop(off+r*1.6)}
  fl.connect(amp).connect(out)}
// two-operator FM
function FM(c,out,t,f,dur,{ratio=1,idx=2,id=.3,a=.002,d=.6,s=.2,r=.12,g=.3,trem=0}){const m=c.createOscillator(),mg=c.createGain(),s0=c.createOscillator(),A=c.createGain();m.frequency.value=f*ratio;s0.frequency.value=f;mg.gain.setValueAtTime(f*ratio*idx,t);mg.gain.setTargetAtTime(f*ratio*idx*.12,t,id);m.connect(mg).connect(s0.frequency);A.gain.setValueAtTime(0,t);A.gain.linearRampToValueAtTime(g,t+a);A.gain.setTargetAtTime(g*s,t+a,d);A.gain.setTargetAtTime(0,t+dur,r/4);
  if(trem){const l=c.createOscillator(),lg=c.createGain(),tg=c.createGain();l.frequency.value=4.6;lg.gain.value=trem;tg.gain.value=1-trem;l.connect(lg).connect(tg.gain);l.start(t);l.stop(t+dur+r*1.6);s0.connect(A).connect(tg).connect(out)}else s0.connect(A).connect(out);m.start(t);s0.start(t);m.stop(t+dur+r*1.6);s0.stop(t+dur+r*1.6)}
// Karplus-Strong string
function KS(c,out,t,f,dur,{bright=.5,dec=.996,g=.5,body=1}){const sr=c.sampleRate,n=Math.ceil((dur+.25)*sr),B=c.createBuffer(1,n,sr),d=B.getChannelData(0),R=rng(Math.round(f*13)),P=sr/f,D=Math.floor(P-.5),fr=P-.5-D,l=new Float32Array(D+1);let z=0;for(let i=0;i<=D;i++){z+=(R()*2-1-z)*bright;l[i]=z}let p=0,ap=0,ax=0;const C=(1-fr)/(1+fr);for(let i=0;i<n;i++){const q=(p+1)%(D+1),v=(l[p]+l[q])*.5*dec;const y=C*(v-ap)+ax;ax=v;ap=y;d[i]=l[p];l[p]=y;p=q}
  const s=c.createBufferSource();s.buffer=B;const A=c.createGain();A.gain.setValueAtTime(g,t);A.gain.setTargetAtTime(0,t+dur,.03);s.connect(A);if(body){const e=c.createBiquadFilter();e.type='peaking';e.frequency.value=210;e.gain.value=5;e.Q.value=1;A.connect(e).connect(out)}else A.connect(out);s.start(t);s.stop(t+dur+.24)}
const each=(n,f)=>(Array.isArray(n)?n:[n]).forEach(f);
const pad=(o)=>(c,out,t,n,d)=>each(n,(m,i,a)=>V(c,out,t,hz(m),d,{...o,osc:[['sawtooth',1,-9,.5,-.7],['sawtooth',1,8,.5,.7],['sawtooth',1,1,.35]],g:(o.g||.2)/Math.sqrt((a||[1]).length)}));
// tail = release+reverb time kept after the note, wet/vs/vlp reverb, ch channels, sr sample rate, drive amount
export const INST={
 rhodes:{ch:1,sr:16000,tail:.7,wet:.2,vs:.9,play:(c,o,t,n,d)=>each(n,m=>{FM(c,o,t,hz(m),d,{ratio:1,idx:1.1,id:.35,d:.9,s:.25,g:.16,trem:.14,r:.25});FM(c,o,t,hz(m),d,{ratio:14,idx:.05,id:.04,d:.12,s:0,g:.05})})},
 piano:{ch:1,sr:20000,tail:.8,wet:.2,vs:1.1,play:(c,o,t,n,d)=>each(n,m=>{const f=hz(m);V(c,o,t,f,d,{osc:[['sawtooth',1,-1.5,.4,-.3],['sawtooth',1,1.5,.4,.3],['triangle',2,0,.22]],c0:5200,cut:700,cd:.28,track:.5,a:.002,d:.55,s:.08,r:.25,g:.2})})},
 vibes:{ch:1,sr:16000,tail:1,wet:.25,vs:1.2,play:(c,o,t,n,d)=>each(n,m=>FM(c,o,t,hz(m),d+.15,{ratio:3.99,idx:.35,id:.08,d:.55,s:.1,g:.3,trem:.2,r:.5}))},
 flute:{ch:1,sr:16000,tail:.7,wet:.25,vs:1.2,play:(c,o,t,n,d)=>{V(c,o,t,hz(n),d,{osc:[['triangle',1,0,.8],['sine',2,3,.2],['sine',3,0,.06]],cut:3800,a:.045,d:.2,s:.8,r:.14,vib:.009,g:.32,slide:-.4,st:.05})}},
 horns:{ch:2,sr:20000,tail:.55,wet:.18,vs:.8,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['sawtooth',1,-7,.45,-.5],['sawtooth',1,6,.45,.5]],c0:500,cp:3400,ca:.035,cut:2000,cd:.12,a:.02,d:.2,s:.65,r:.1,g:.15,vib:.003}))},
 upright:{ch:1,sr:16000,tail:.12,drive:1.3,play:(c,o,t,n,d)=>{V(c,o,t,hz(n),d,{osc:[['triangle',1,0,.9],['sawtooth',1,0,.3]],c0:1500,cut:420,cd:.07,a:.004,d:.5,s:.35,r:.07,g:.5});V(c,o,t,hz(n),.02,{osc:[['square',3.1,0,.3]],cut:1400,a:.001,d:.01,s:0,r:.02,g:.15})}},
 bass_syn:{ch:1,sr:16000,tail:.08,drive:1.6,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['sawtooth',1,-5,.6],['sawtooth',1,5,.6],['square',.5,0,.35]],c0:2300,cut:520,cd:.07,q:2,a:.003,d:.25,s:.6,r:.05,g:.42})},
 bass_house:{ch:1,sr:16000,tail:.08,drive:1.5,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['square',1,0,.5],['triangle',1,0,.7],['sawtooth',2,4,.15]],c0:1700,cut:480,cd:.06,q:1.5,a:.003,d:.2,s:.6,r:.05,g:.45})},
 sub:{ch:1,sr:16000,tail:.12,drive:1.9,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['sine',1,0,.9],['triangle',1,0,.35]],cut:900,a:.008,s:.8,d:.3,r:.09,g:.55})},
 reese:{ch:1,sr:16000,tail:.12,drive:1.8,play:(c,o,t,n,d)=>{V(c,o,t,hz(n),d,{osc:[['sawtooth',1,-17,.5,-.4],['sawtooth',1,15,.5,.4],['sawtooth',1,0,.4]],c0:380,cp:950,ca:Math.min(.5,d*.6),cut:420,cd:.4,q:2.4,a:.012,s:.9,d:.4,r:.08,g:.33});V(c,o,t,hz(n),d,{osc:[['sine',1,0,1]],cut:400,a:.01,r:.08,g:.32})}},
 rumble:{ch:1,sr:16000,tail:.05,drive:2.4,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['sine',1,0,1],['sawtooth',1,6,.25]],c0:120,cp:330,ca:d*.7,cut:260,cd:.1,a:d*.35,d:.2,s:.9,r:.04,g:.5})},
 acid:{ch:1,sr:20000,tail:.06,drive:2.6,play:(c,o,t,n,d)=>{const oct=n>=100,m=n%100,lvl=Math.floor(n/100);V(c,o,t,hz(m),d,{osc:[['sawtooth',1,0,1]],c0:[500,1100,2300,3900][lvl],cut:[180,260,380,600][lvl],cd:.075,q:13,a:.003,d:.3,s:.7,r:.03,g:.3})}},
 stab:{ch:2,sr:20000,tail:.7,wet:.35,vs:1.2,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['sawtooth',1,-11,.5,-.6],['sawtooth',1,10,.5,.6],['square',1,0,.2]],c0:3600,cut:600,cd:.07,q:1.6,a:.002,d:.16,s:.1,r:.12,g:.17}))},
 organ:{ch:1,sr:16000,tail:.35,wet:.16,vs:.7,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['sine',1,0,.6,-.2],['sine',2,3,.35,.2],['sine',3,-2,.2],['square',1,5,.12]],c0:5200,cut:2600,cd:.05,a:.003,d:.12,s:.7,r:.05,g:.16}))},
 pad:{ch:2,sr:16000,tail:1.5,wet:.4,vs:2,play:pad({c0:500,cp:1700,ca:1.1,cut:1300,cd:1,a:.35,s:.9,d:1,r:.9,g:.34})},
 padbright:{ch:2,sr:16000,tail:1.4,wet:.38,vs:1.9,play:pad({c0:900,cp:3200,ca:.8,cut:2200,cd:1,a:.12,s:.85,d:1,r:.8,g:.34})},
 strings:{ch:2,sr:16000,tail:1,wet:.32,vs:1.6,play:pad({cut:2900,a:.18,s:.95,d:1,r:.45,g:.32,vib:.003})},
 stringst:{ch:2,sr:20000,tail:.45,wet:.22,vs:.9,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['sawtooth',1,-8,.5,-.5],['sawtooth',1,8,.5,.5]],c0:3600,cut:1500,cd:.06,a:.008,d:.09,s:.35,r:.08,g:.24}))},
 arp:{ch:1,sr:20000,tail:.3,wet:.15,vs:.8,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['square',1,-4,.4,-.3],['sawtooth',1,5,.4,.3]],c0:4200,cut:900,cd:.05,q:2,a:.002,d:.09,s:.2,r:.07,g:.22})},
 lead:{ch:2,sr:20000,tail:.7,wet:.26,vs:1.4,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['sawtooth',1,-9,.5,-.4],['sawtooth',1,8,.5,.4],['square',.5,0,.25]],c0:2200,cp:4600,ca:.04,cut:3000,cd:.3,q:1,a:.012,d:.4,s:.8,r:.16,g:.24,vib:.006,slide:-.35,st:.045})},
 guitar:{ch:1,sr:24000,tail:.5,wet:.16,vs:.8,play:(c,o,t,n,d)=>each(n,(m,i)=>KS(c,o,t+i*.012,hz(m),d,{bright:.42,dec:.9965,g:.4}))},
 // ---- Volksfunk ----
 tuba:{ch:1,sr:16000,tail:.12,wet:0,drive:1.5,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['sawtooth',1,0,.7],['triangle',1,0,.6]],c0:200,cp:900,ca:.03,cut:520,cd:.08,a:.018,d:.15,s:.7,r:.06,g:.5})},
 accordion:{ch:1,sr:24000,tail:.3,wet:.12,vs:.7,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['square',1,-13,.32,-.5],['square',1,0,.32],['sawtooth',1,13,.32,.5],['square',2,6,.12]],cut:3600,a:.016,s:.92,d:.2,r:.06,g:.15}))},
 clarinet:{ch:1,sr:20000,tail:.4,wet:.18,vs:.8,play:(c,o,t,n,d)=>V(c,o,t,hz(n),d,{osc:[['square',1,0,.6],['triangle',1,4,.3]],c0:900,cp:2700,ca:.03,cut:2100,cd:.2,a:.016,s:.85,d:.2,r:.06,g:.26,vib:.005})},
 trumpet:{ch:1,sr:24000,tail:.4,wet:.18,vs:.8,play:(c,o,t,n,d)=>each(n,m=>V(c,o,t,hz(m),d,{osc:[['sawtooth',1,-4,.5,-.3],['sawtooth',1,4,.5,.3]],c0:900,cp:4800,ca:.03,cut:3000,cd:.12,a:.014,s:.8,d:.2,r:.06,g:.2,vib:.005}))},
 // formant "yodel"/vocal synth: note >=200 -> vowel o, else a
 vox:{ch:1,sr:20000,tail:.6,wet:.25,vs:1.1,play:(c,o,t,n,d)=>{const v=Math.floor(n/100),m=n%100,f=hz(m),A=c.createGain();A.gain.value=1;const F=[[800,1200,2700],[320,2200,2900],[450,850,2500]][v]||[800,1200,2700];F.forEach((q,i)=>{const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=q*1.1;b.Q.value=7;const g=c.createGain();g.gain.value=[2.4,1.7,.8][i];A.connect(b).connect(g).connect(o)});V(c,A,t,f,d,{osc:[['sawtooth',1,-5,.5],['sawtooth',1,5,.5]],cut:5000,a:.022,s:.9,d:.2,r:.07,g:.5,vib:.012,vr:5.8,slide:-1.4,st:.05})}},
};
const irs=new Map();
function impulse(c,sec){const key=sec+'|'+c.sampleRate;let b=irs.get(key);if(b)return b;const n=Math.ceil(sec*c.sampleRate),R=rng(4711);b=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:c.sampleRate});for(let k=0;k<2;k++){const d=b.getChannelData(k);let z=0;for(let i=0;i<n;i++){const t=i/n,a=.75-.6*t;z+=((R()*2-1)-z)*a;d[i]=z*Math.exp(-6.2*t)*(i<200?i/200:1)}}irs.set(key,b);return b}
// mix trims in dB (measured energy balance, mids favoured because phone speakers drop everything below ~150 Hz)
const DB={kick_bb:-3,kick_909:-6,kick_syn:-4.5,kick_dnb:-1.5,upright:-4,sub:-8,bass_syn:-6,bass_house:-4.5,reese:-5,rumble:-8,acid:-3,rhodes:3,piano:9,vibes:7,flute:8,lead:10,horns:8,strings:7,stringst:4,pad:3,padbright:4,arp:9,organ:7,stab:11,guitar:3,vox:8,scratch:3,hat:6,hato:5,ride:2,ghost:3,conga:2,congah:4,clap:5,shaker:4,rim:5,tick:6,crash:3,brush:4,boom:-2,clarinet:4,trumpet:4,accordion:4,tuba:-4};
export const TRIM=Object.fromEntries(Object.entries(DB).map(([k,v])=>[k,Math.pow(10,v/20)]));
const OAC=()=>globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
/** render all notes [{n,d(sec)}] of one instrument → {buffer, at:Map(key->[offset,len])} */
export async function renderAtlas(name,notes,keyOf){
  const I=INST[name],C=OAC(),gap=.02;
  if(!I){const f=DRUMS[name];if(!f)throw Error('instrument '+name);const b=norm(fade(f(rng(name.length*131+name.charCodeAt(1))),.0002,.008),.9);const B=new C(1,1,SR).createBuffer(1,b.length,SR);B.getChannelData(0).set(b);const at=new Map();for(const x of notes)at.set(keyOf(x),[0,b.length/SR]);return{buffer:B,at}}
  // few notes per offline context: idle nodes still cost time in every render quantum, so one big graph would be quadratic
  const at=new Map(),parts=[];let base=0;for(let i=0;i<notes.length;i+=4){const plan=[];let T=.004;for(const x of notes.slice(i,i+4)){const L=x.d+I.tail;plan.push([T,x]);at.set(keyOf(x),[base+T,L]);T+=L+gap}
    const n=Math.ceil(T*I.sr),c=new C(I.ch,n,I.sr),inp=c.createGain();inp.channelCount=I.ch;let o=inp;
    if(I.drive){const w=c.createWaveShaper(),N=1024,cv=new Float32Array(N),k=1/Math.tanh(I.drive);for(let j=0;j<N;j++)cv[j]=Math.tanh((j/(N-1)*2-1)*I.drive)*k;w.curve=cv;o.connect(w);o=w}
    o.connect(c.destination);if(I.wet){const v=c.createConvolver();v.buffer=impulse(c,I.vs);const g=c.createGain();g.gain.value=I.wet;o.connect(v).connect(g).connect(c.destination)}
    for(const [t,x] of plan)I.play(c,inp,t,x.n,x.d);parts.push([Math.round(base*I.sr),await c.startRendering()]);base+=n/I.sr}
  let buffer=parts[0][1];if(parts.length>1){buffer=new AudioBuffer({numberOfChannels:I.ch,length:Math.round(base*I.sr)+1,sampleRate:I.sr});for(const [o,p] of parts)for(let k=0;k<I.ch;k++)buffer.copyToChannel(p.getChannelData(k),k,o)}
  // release edges: 6 ms fade so a cut reverb tail never clicks
  for(let k=0;k<buffer.numberOfChannels;k++){const d=buffer.getChannelData(k),f=Math.floor(.03*I.sr);for(const [a,l] of at.values()){const e=Math.floor((a+l)*I.sr);for(let i=0;i<f;i++)if(e-i<d.length)d[e-i]*=i/f}}
  return{buffer,at}}
