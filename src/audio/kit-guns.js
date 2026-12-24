// Weapons, bullet impacts, explosions, casings, reload steps. A shot = muzzle blast (N-wave + turbulent gas) + action + ground reflection; the city answers
// through the echo bus of the mixer. Far shots are own recipes: the crack is gone, the street rolls. Self-contained factory (see forge.js).
export function gunKit(def){
  /** muzzle blast. p: body Hz, dec s, crack 0..1, gas s, tail s */
  function blast(D,R,{f=150,f1=60,dec=.03,crack=1,gas=.05,gasHz=1600,tail=.18,tg=.3,dur=.7,drive=4,mid=1,air=null}={}){const {SR}=D,b=D.buf(dur);
    // Friedlander-like pressure pulse: positive spike, longer suction phase
    const td=.0003+.03/f*.12;for(let i=0;i<.02*SR;i++){const t=i/SR;b[i]+=2.6*crack*(1-t/td)*Math.exp(-t/td*.9)}
    // gas: broadband, torn by turbulence (random gain every ms), bright first, then a rough breath
    const tb=(dc,fa,fb,ft,att)=>{const x=D.burst(R,{dur:dc*8,att,dec:dc,f0:fa,f1:fb,ft,q:.55}),w=D.drift(R,.0011),w2=D.drift(R,.004);for(let i=0;i<x.length;i++)x[i]*=1+.9*w(i/SR)+.5*w2(i/SR);return x};
    D.add(b,tb(gas*.35,13000,gasHz*1.4,gas*.4,.0001),0,2.3);D.add(b,tb(gas*1.15,gasHz*2.2,gasHz*.6,gas,.0005),0,1.35*mid);
    D.add(b,D.thump(dec*7,f,f1,dec*.6,dec*.8,.0005),0,.75);const lb=D.burst(R,{dur:dec*7,att:.0008,dec,f0:f*3.2,f1:f1*2,ft:dec});D.add(b,lb,0,1.6);
    // ground and nearest walls: a few dull copies, then the smoke-soft tail
    const wet=b.slice(0,Math.floor(.07*SR));D.filt(wet,'lp',3400,.6);for(const [t,g] of [[.0061,.5],[.0117,.36],[.0201,.3],[.0333,.22],[.0521,.15]])D.add(b,wet,t*(1+.25*R()),g);
    D.add(b,tb(tail,3200,520,tail*.7,.005),.005,tg*1.5);
    D.norm(b,1);D.sat(b,drive);return air?wash(D,R,b,air):b}
  /** open-air tail: after a short gap a dense wash that gets darker while it fades. Without it a shot reads as a knock on a door */
  const wash=(D,R,b,{g=.32,dec=.25,lp=3400,dur=.9,gap=.012}={})=>{const {SR}=D,n=Math.round(dur*SR),o=new Float32Array(Math.max(n,b.length));o.set(b);const k=Math.round(gap*SR),x=D.noise(dur-gap,R),w=D.drift(R,.013);let z=0,m=1e-9;for(let i=0;i<x.length;i++){const t=i/SR;z+=(x[i]-z)*(1-Math.exp(-6.283*(lp*Math.exp(-t/(dec*1.6))+260)/SR));x[i]=z*Math.exp(-t/dec)*(1-Math.exp(-t/.006))*(1+.7*w(t));const a=Math.abs(x[i]);if(a>m)m=a}for(let i=0;i<x.length&&i+k<o.length;i++)o[i+k]+=x[i]/m*g;return o};
  /** steel action parts: short bright clicks */
  const act=(D,R,b,t,g,hz=1)=>{D.modes(b,t,[[R.r(1750,2100)*hz,.007,.6],[R.r(3100,3700)*hz,.005,.55],[R.r(5200,6100)*hz,.0035,.4],[R.r(780,900)*hz,.008,.4]],g);D.add(b,D.burst(R,{dur:.02,dec:.0025,type:'bp',f0:3200*hz,q:.7}),t,g*.8)};
  const G=(n,lufs,make,o={})=>def(n,{n:4,max:5,pr:7,ref:26,lufs,sr:32000,win:.05,gun:1,echo:.5,duck:.12,...o},make);
  G('pistol',-9,(D,R)=>{const b=blast(D,R,{f:R.r(215,240),f1:82,dec:.02,crack:1.6,gas:.03,gasHz:4200,mid:1.6,tail:.09,tg:.22,dur:.5,drive:4,air:{g:.4,dec:.25,dur:.95}});act(D,R,b,.028+R()*.004,.16);act(D,R,b,.052+R()*.006,.13,.8);return b});
  G('pistol2',-7.5,(D,R)=>{const b=blast(D,R,{f:R.r(175,195),f1:66,dec:.028,crack:1.5,gas:.036,gasHz:3400,mid:1.6,tail:.12,tg:.26,dur:.6,drive:4.6,air:{g:.42,dec:.29,lp:3000,dur:1.05}});act(D,R,b,.034,.16,.85);act(D,R,b,.063,.14,.7);return b});
  G('revolver',-6,(D,R)=>blast(D,R,{f:R.r(150,165),f1:54,dec:.036,crack:1.6,gas:.045,gasHz:3300,mid:1.6,tail:.16,tg:.32,dur:.8,drive:5.4,air:{g:.45,dec:.36,lp:2800,dur:1.3}}));
  G('smg',-10.5,(D,R)=>{const b=blast(D,R,{f:R.r(235,265),f1:98,dec:.015,crack:1.5,gas:.022,gasHz:3900,mid:1.5,tail:.05,tg:.16,dur:.32,drive:4,air:{g:.3,dec:.14,lp:3600,dur:.55}});act(D,R,b,.022,.2,.9);act(D,R,b,.046+R()*.004,.2,.7);return b},{max:6});
  G('smg2',-10,(D,R)=>{const b=blast(D,R,{f:R.r(255,290),f1:110,dec:.013,gas:.019,gasHz:4600,mid:1.5,tail:.045,tg:.14,dur:.28,drive:4.2,crack:1.7,air:{g:.28,dec:.12,lp:4200,dur:.5}});act(D,R,b,.018,.24,1.15);act(D,R,b,.036+R()*.003,.2,.95);return b},{max:6});
  G('rifle',-7,(D,R)=>{const b=blast(D,R,{f:R.r(165,185),f1:62,dec:.026,crack:1.9,gas:.034,gasHz:4300,mid:1.6,tail:.13,tg:.3,dur:.6,drive:5.5,air:{g:.4,dec:.27,lp:3800,dur:.95}});act(D,R,b,.03,.13,.9);act(D,R,b,.058,.12,.7);return b},{max:6});
  G('rifle2',-6.5,(D,R)=>{const b=blast(D,R,{f:R.r(140,155),f1:52,dec:.032,crack:1.6,gas:.04,gasHz:3100,mid:1.6,tail:.15,tg:.32,dur:.7,drive:5.6,air:{g:.42,dec:.31,lp:2900,dur:1.05}});act(D,R,b,.036,.18,.65);act(D,R,b,.07,.16,.55);return b},{max:6});
  G('shotgun',-5.5,(D,R)=>blast(D,R,{f:R.r(118,130),f1:42,dec:.05,crack:1.1,gas:.066,gasHz:2100,tail:.2,tg:.42,dur:1,drive:5.6,mid:1.7,air:{g:.42,dec:.42,lp:2300,dur:1.5}}));
  G('sawed',-5,(D,R)=>blast(D,R,{f:R.r(105,120),f1:38,dec:.058,crack:1.3,gas:.085,gasHz:2600,tail:.24,tg:.5,dur:1.1,drive:6.4,mid:1.8,air:{g:.5,dec:.46,lp:2700,dur:1.6}}));
  G('sniper',-4.5,function*(D,R){const b=blast(D,R,{f:R.r(120,132),f1:40,dec:.05,crack:2.2,gas:.046,gasHz:3900,mid:1.5,tail:.3,tg:.42,dur:1.6,drive:6.2,air:{g:.45,dec:.6,lp:2500,dur:2.1}});yield;const e=b.slice(0,Math.floor(.25*D.SR));D.filt(e,'lp',1300,.6);D.add(b,e,.21,.2);D.add(b,e,.37,.12);return b});
  G('pump',-22,(D,R)=>{const b=D.buf(.5);for(const [t,g] of [[.01,1],[.19,1.15]]){const s=D.noise(.09,R);D.filt(s,'bp',1500,.8);D.gainFn(s,u=>Math.sin(Math.PI*u/.09)*.4);D.add(b,s,t,.6*g);act(D,R,b,t+.085,.8*g,.7);D.add(b,D.thump(.06,180,110,.01,.014),t+.085,.7*g)}return b},{n:2,ref:6,echo:0,pr:5,gun:0,duck:0});
  G('rocket',-9,(D,R)=>{const b=D.buf(1.9);D.add(b,blast(D,R,{f:120,f1:45,dec:.05,crack:.6,gas:.07,gasHz:900,tail:.2,dur:.8,drive:3}),0,1);const w=D.noise(1.8,R),q=D.drift(R,.01);D.filt(w,'bp',t=>2600*Math.exp(-t/.9)+500,.6);D.gainFn(w,t=>Math.min(1,t/.05)*Math.exp(-t/.5)*(1+.5*q(t)));D.add(b,w,.03,1.3);return D.sat(b,1.8)},{n:2,max:2});
  /* several hundred metres of streets between: no crack, a soft double pop that rolls away */
  def('gun_far',{n:5,max:4,pr:4,ref:150,lufs:-24,sr:16000,gun:1,echo:.25},(D,R)=>{const b=D.buf(1.9);D.add(b,D.burst(R,{dur:.2,att:.0015,dec:.022,f0:1500,f1:320,ft:.02}),0,1.6);D.add(b,D.thump(.25,R.r(120,150),58,.03,.045,.002),0,1);let g=.5;for(let t=.05+R()*.03;t<1.1;t+=R.r(.04,.16)){const e=D.burst(R,{dur:.35,att:.008+t*.03,dec:.05+t*.07,f0:900*Math.exp(-t*1.1)+160});D.add(b,e,t,g*(.6+.8*R()));g*=.78}D.filt(b,'lp',1700,.6);return b});
  /* supersonic pass: N-wave then hiss */
  def('whizz',{n:4,max:3,pr:5,ref:5,lufs:-20,grp:'whizz'},(D,R)=>{const b=D.buf(.32),h=D.noise(.3,R),up=R()<.5;D.filt(h,'bp',t=>up?4800-7000*t:3300*Math.exp(-t*5)+700,2.2);D.gainFn(h,t=>Math.exp(-Math.pow((t-.05)/.045,2)));D.add(b,h,0,1);D.add(b,D.burst(R,{dur:.03,att:.0001,dec:.0014,type:'hp',f0:2600}),.045,1.3);return b});
  /* ---------- bullet impacts by material ---------- */
  const I=(m,lufs,make,o={})=>def('hit_'+m,{n:4,max:4,pr:4,ref:9,lufs,grp:'hit',win:.05,...o},make);
  I('concrete',-19,(D,R)=>{const b=D.buf(.45);D.add(b,D.burst(R,{dur:.09,att:.0002,dec:.007,f0:7500,f1:1500,ft:.008}),0,1.6);D.add(b,D.thump(.07,300,150,.008,.012),0,.7);const e=D.crackle(R,.42,t=>420*Math.exp(-t/.07),t=>Math.exp(-t/.14),{pw:2.2,w:.0009});D.filt(e,'bp',2900,.5);D.add(b,D.norm(e,1),.006,.45);return b});
  I('metal',-18,(D,R)=>{const b=D.buf(.55),f=R.r(620,1050);D.add(b,D.burst(R,{dur:.05,att:.0002,dec:.004,f0:9000}),0,1.5);D.modes(b,0,[1,1.37,1.83,2.41,2.9,3.55,4.3,5.2,6.1].map((q,i)=>[f*q*(1+.03*R.g()),.055/(1+i*.35),(.5+.5*R())/(1+i*.16)]),.42);D.add(b,D.thump(.05,340,190,.006,.01),0,.5);return b});
  I('body',-19,(D,R)=>{const b=D.buf(.35);D.add(b,D.thump(.16,150,72,.012,.024),0,1.1);D.add(b,D.burst(R,{dur:.12,att:.0006,dec:.014,f0:2600,f1:480,ft:.012}),0,1.2);const s=D.noise(.12,R);D.filt(s,'bp',t=>1100+900*Math.exp(-t/.02),1.4);D.gainFn(s,t=>Math.min(1,t/.008)*Math.exp(-t/.022));D.add(b,s,.012,.55);return b});
  I('wood',-20,(D,R)=>{const b=D.buf(.35);D.add(b,D.burst(R,{dur:.06,att:.0002,dec:.005,f0:6000}),0,1.1);D.modes(b,0,D.rmodes(R,18,260,2600,.02,.006,.5),.35);D.add(b,D.crackle(R,.3,t=>220*Math.exp(-t/.05),()=>1,{pw:2}),.008,.35);return b});
  I('dirt',-22,(D,R)=>{const b=D.buf(.5);D.add(b,D.burst(R,{dur:.16,att:.0008,dec:.022,f0:1600,f1:300,ft:.018}),0,1.5);const e=D.crackle(R,.46,t=>900*Math.exp(-t/.09),t=>Math.exp(-t/.16),{pw:2.8,w:.0009});D.filt(e,'bp',2100,.5);D.add(b,D.norm(e,1),.02,.5);return b});
  I('glass',-19,(D,R)=>{const b=D.buf(.5);D.add(b,D.burst(R,{dur:.03,att:.0002,dec:.004,type:'hp',f0:2600}),0,1);for(let i=0;i<26;i++){const t=.002+.34*Math.pow(R(),2),f=R.r(2400,9500);D.modes(b,t,[[f,.013,.3*R()],[f*1.6,.008,.18*R()]])}return b});
  I('water',-22,(D,R)=>{const b=D.buf(.5),s=D.noise(.4,R);D.filt(s,'bp',t=>900+2600*Math.min(1,t/.06),.8);D.gainFn(s,t=>Math.min(1,t/.006)*Math.exp(-t/.07));D.add(b,s,0,1);D.add(b,D.thump(.12,420,900,.05,.03),.01,.35);return b});
  I('plastic',-20,(D,R)=>{const b=D.buf(.25);D.add(b,D.burst(R,{dur:.05,att:.0002,dec:.005,f0:5200}),0,1);D.modes(b,0,D.rmodes(R,20,420,4200,.009,.003,.4),.35);return b});
  I('flesh',-19,(D,R)=>{const b=D.buf(.3);D.add(b,D.thump(.15,130,66,.012,.026),0,1.1);D.add(b,D.burst(R,{dur:.1,att:.0008,dec:.016,f0:1900,f1:420,ft:.014}),0,1);return b});
  def('ricochet',{n:5,max:3,pr:3,ref:8,lufs:-22,grp:'rico'},(D,R)=>{const b=D.buf(.75);D.add(b,D.burst(R,{dur:.03,att:.0002,dec:.003,f0:9000}),0,1);const f0=R.r(2300,4300),sg=R()<.35?-1:1,z=D.noise(.7,R);let p=0;const w=D.drift(R,.006),x=D.buf(.7),dd=R.r(.09,.17);for(let i=0;i<x.length;i++){const t=i/D.SR,f=f0*Math.exp(-sg*t*(1.6+t))*(1+.05*Math.sin(D.TAU*55*t));p+=f/D.SR;x[i]=(Math.sin(D.TAU*p)+.45*Math.sin(D.TAU*p*2.01)+.5*w(t)*Math.sin(D.TAU*p*1.31))*Math.min(1,t/.004)*Math.exp(-t/dd)}D.filt(z,'bp',t=>f0*Math.exp(-sg*t*1.8),4);D.gainFn(z,t=>Math.min(1,t/.004)*Math.exp(-t/dd));D.add(b,x,.002,.4);D.add(b,z,.002,.7);return b});
  /* shells: brass on stone (three rattling bounces), plastic shotgun hull */
  def('casing',{n:6,max:4,pr:1,ref:3,lufs:-31,win:.05},(D,R)=>{const b=D.buf(.6),f=R.r(3300,5200);let t=.002,g=1;for(let k=0;k<5;k++){D.modes(b,t,[[f*(1+.02*R.g()),.022,.5*(.5+R())],[f*1.52,.016,.45*(.5+R())],[f*2.21,.01,.35*R()],[f*.61,.012,.2]],g);D.add(b,D.burst(R,{dur:.01,dec:.0012,type:'hp',f0:3000}),t,g*.5);t+=(.15+R()*.07)*Math.pow(.62,k);g*=.6}return b});
  def('shell',{n:4,max:3,pr:1,ref:3,lufs:-31},(D,R)=>{const b=D.buf(.5);let t=.002,g=1;for(let k=0;k<4;k++){D.modes(b,t,[[R.r(900,1300),.006,.6],[R.r(1900,2600),.004,.5],[R.r(3300,4200),.003,.3]],g);t+=(.12+R()*.05)*Math.pow(.66,k);g*=.6}return b});
  def('casing_soft',{n:3,max:3,pr:1,ref:2.5,lufs:-36},(D,R)=>{const b=D.buf(.2);D.add(b,D.burst(R,{dur:.06,dec:.008,f0:1500}),0,1);D.modes(b,0,[[R.r(2600,3600),.004,.25]]);return b});
  /* ---------- reload steps, one gesture each; audio.js strings them over the reload time of the weapon ---------- */
  const W=(n,lufs,make,o={})=>def('w_'+n,{n:2,max:2,pr:4,ref:5,lufs,win:.05,...o},make);
  const slide=(D,R,b,at,len,f,g)=>{const s=D.noise(len,R),w=D.drift(R,.004);D.filt(s,'bp',t=>f*(1+.35*t/len),1.1);D.gainFn(s,t=>Math.sin(Math.PI*Math.pow(t/len,.7))*(.6+.5*w(t)));D.add(b,s,at,g)};
  W('magout',-25,(D,R)=>{const b=D.buf(.26);act(D,R,b,.002,.5,1.1);slide(D,R,b,.02,.13,1900,.35);D.modes(b,.15,[[540,.014,.2],[1250,.008,.15]]);return b});
  W('magin',-23,(D,R)=>{const b=D.buf(.28);slide(D,R,b,0,.09,1500,.35);act(D,R,b,.1,.9,.7);D.add(b,D.thump(.07,230,130,.009,.014),.1,.9);return b});
  W('rack',-22,(D,R)=>{const b=D.buf(.3);slide(D,R,b,0,.08,2400,.4);act(D,R,b,.075,.55,.9);slide(D,R,b,.115,.045,3000,.35);act(D,R,b,.155,1,.85);D.add(b,D.thump(.05,260,170,.008,.01),.155,.6);return b});
  W('shell',-24,(D,R)=>{const b=D.buf(.24);D.modes(b,.003,D.rmodes(R,10,600,3600,.006,.003),.3);slide(D,R,b,.01,.08,1300,.35);act(D,R,b,.1,.6,.8);D.add(b,D.thump(.05,210,140,.008,.012),.1,.5);return b},{n:3});
  W('bolt',-22,(D,R)=>{const b=D.buf(.5);act(D,R,b,.004,.6,1);slide(D,R,b,.03,.09,1700,.4);act(D,R,b,.13,.6,.75);slide(D,R,b,.24,.08,2000,.4);act(D,R,b,.33,.8,.8);act(D,R,b,.39,.5,1.1);return b});
  W('cyl',-24,(D,R)=>{const b=D.buf(.6);act(D,R,b,.003,.7,.9);let t=.06;for(let k=0;k<7;k++){D.modes(b,t,[[R.r(2500,2900),.004,.35],[R.r(4300,4900),.003,.3]],1-.08*k);t+=.03+.009*k}act(D,R,b,.48,.9,.8);return b});
  W('pin',-25,(D,R)=>{const b=D.buf(.3);D.modes(b,.002,[[3900,.02,.5],[6200,.012,.4]]);slide(D,R,b,.01,.05,4200,.25);D.modes(b,.09,[[2900,.012,.5],[5100,.01,.45],[7300,.006,.3]]);return b});
  W('tube',-22,(D,R)=>{const b=D.buf(.5);slide(D,R,b,0,.22,700,.6);D.modes(b,.24,[[310,.04,.7],[720,.02,.4],[1500,.01,.3]],1);D.add(b,D.thump(.08,150,95,.01,.02),.24,.9);return b});
  def('empty',{n:2,max:2,pr:4,ref:4,lufs:-27,win:.05},(D,R)=>{const b=D.buf(.1);act(D,R,b,.001,.7,1.2);act(D,R,b,.022,.25,.8);return b});
  def('reload',{n:2,max:2,pr:4,ref:5,lufs:-23},(D,R)=>{const b=D.buf(1.05);act(D,R,b,.01,.5,1.1);slide(D,R,b,.03,.12,1900,.35);slide(D,R,b,.46,.09,1500,.35);act(D,R,b,.56,.9,.7);D.add(b,D.thump(.07,230,130,.009,.014),.56,.9);slide(D,R,b,.78,.07,2400,.4);act(D,R,b,.86,.9,.85);return b});
  /* ---------- explosions ---------- */
  def('explosion',{n:3,max:3,pr:9,ref:45,lufs:-3.5,grp:'boom',duck:.6,echo:.7,sr:24000},function*(D,R){const {SR}=D,b=D.buf(3.6);for(let i=0;i<.06*SR;i++){const t=i/SR;b[i]+=2.8*(1-t/.0032)*Math.exp(-t/.0032)}D.add(b,D.burst(R,{dur:.5,att:.0004,dec:.03,f0:9500,f1:1200,ft:.03}),0,2);yield;D.add(b,D.thump(1.4,88,27,.12,.26,.001),0,2.1);D.add(b,D.thump(.6,150,48,.05,.1,.001),0,1.2);yield;
    const r=D.noise(3.4,R),w=D.drift(R,.035);D.filt(r,'lp',t=>210+2600*Math.exp(-t/.17),.6);D.gainFn(r,t=>Math.min(1,t/.012)*(Math.exp(-t/.28)+.32*Math.exp(-t/1))*(1+.45*w(t)));D.add(b,r,.004,2);yield;const e=D.crackle(R,3,t=>(t<.25?0:55*Math.exp(-(t-.25)/.7)),()=>1,{pw:2,w:.002}),x=D.body(e,D.rmodes(R,30,300,4200,.02,.005,.4),1);D.add(b,D.norm(x,1),.05,.16);yield;return D.sat(D.norm(b,1),4)});
  def('explosion_far',{n:3,max:2,pr:6,ref:240,lufs:-16,grp:'boom',sr:12000,echo:.2},function*(D,R){const b=D.buf(4.2);D.add(b,D.thump(1.2,62,30,.12,.26,.012),0,1.5);yield;const r=D.noise(4,R),w=D.drift(R,.06);D.filt(r,'lp',t=>130+520*Math.exp(-t/.35),.7);D.gainFn(r,t=>Math.min(1,t/.03)*Math.exp(-t/.8)*(1+.6*w(t)));D.add(b,r,0,2);return D.sat(D.norm(b,1),1.6)});
  /* ringing ears after a close blast, very soft */
  def('tinnitus',{n:1,max:1,pr:4,lufs:-37,st:1},(D,R)=>{const b=D.buf(3.4);let p=0,q=0;for(let i=0;i<b.length;i++){const t=i/D.SR;p+=5150/D.SR;q+=6380/D.SR;b[i]=(Math.sin(D.TAU*p)+.4*Math.sin(D.TAU*q))*Math.min(1,t/.25)*Math.exp(-t/1)}return b});
}
