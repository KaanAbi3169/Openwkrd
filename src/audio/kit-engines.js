// Engine loops: gas pulses of every cylinder in firing order -> exhaust pipes (waveguides with an open end) -> silencer -> mouth, plus intake roar,
// valve gear, injector/diesel knock, turbo. A loop is a whole number of engine cycles with slightly different combustion each time.
// Self-contained factory (see forge.js).
export function engineKit(def,CLASSES){
  /** character: fire = firing angles in fractions of the 720 deg cycle, bank = pipe per cylinder, len = pipe m, q = pipe resonance, muf = silencer Hz,
      body = box resonance, mech = valve gear, intake, knock = diesel, rasp = metallic brightness, un = unevenness between cylinders */
  const even=n=>Array.from({length:n},(_,i)=>i/n);
  const V={
    i3:{fire:even(3),bank:[0,0,0],len:[2.9],q:.52,muf:620,rasp:.35,mech:.5,intake:.7,un:.16,sub:.7,box:[118,240]},
    i4s:{fire:even(4),bank:[0,0,0,0],len:[2.6],q:.5,muf:760,rasp:.42,mech:.42,intake:.65,un:.12,sub:.6,box:[132,270]},
    i4:{fire:even(4),bank:[0,0,0,0],len:[3.3],q:.45,muf:560,rasp:.26,mech:.32,intake:.55,un:.09,sub:.75,box:[104,215]},
    i6:{fire:even(6),bank:[0,0,0,1,1,1],len:[2.7,2.9],q:.5,muf:820,rasp:.42,mech:.24,intake:.6,un:.07,sub:.8,box:[98,230]},
    v6t:{fire:[0,.16,.333,.493,.667,.827],bank:[0,1,0,1,0,1],bg:[1,.62],len:[1.9,2.15],q:.6,muf:1500,rasp:.8,mech:.25,intake:.7,un:.12,sub:.8,box:[126,320]},
    f6:{fire:even(6),bank:[0,1,0,1,0,1],bg:[1,.66],len:[1.5,1.62],q:.6,muf:1900,rasp:.95,mech:.5,intake:.95,un:.12,sub:.7,box:[150,390]},
    v8:{fire:even(8),bank:[0,1,1,0,1,0,0,1],bg:[1,.42],len:[2.9,3.35],q:.55,muf:700,rasp:.34,mech:.25,intake:.5,un:.15,sub:1.05,box:[86,178]},
    v8m:{fire:even(8),bank:[0,1,1,0,1,0,0,1],bg:[1,.36],len:[2.1,2.75],q:.66,muf:1250,rasp:.72,mech:.3,intake:.6,un:.24,sub:1.2,box:[78,190]},
    v8b:{fire:even(8),bank:[0,1,1,0,1,0,0,1],bg:[1,.4],len:[1.0,1.3],q:.62,muf:1500,rasp:.9,mech:.4,intake:.9,un:.26,sub:1.1,box:[92,260]},
    tdi:{fire:even(4),bank:[0,0,0,0],len:[3.4],q:.38,muf:430,rasp:.16,mech:.5,intake:.5,un:.14,sub:.75,knock:1,box:[108,196]},
    hd:{fire:even(6),bank:[0,0,0,0,0,0],len:[3.8],q:.44,muf:520,rasp:.24,mech:.45,intake:.6,un:.15,sub:1.2,knock:1.15,box:[64,138]},
    single:{fire:[0],bank:[0],len:[.85],q:.45,muf:1500,rasp:.9,mech:.9,intake:.9,un:.1,sub:.4,box:[210,470]},
    twin:{fire:[0,.4375],bank:[0,1],bg:[1,.72],len:[1.35,1.6],q:.55,muf:1700,rasp:.85,mech:.45,intake:.5,un:.2,sub:1.2,box:[92,205]},
    four:{fire:even(4),bank:[0,0,0,0],len:[1.05],q:.45,muf:2300,rasp:1,mech:.6,intake:1.1,un:.2,sub:.4,box:[190,430]},
    boat:{fire:even(6),bank:[0,1,0,1,0,1],bg:[1,.5],len:[1.7,1.9],q:.5,muf:900,rasp:.5,mech:.35,intake:.5,un:.16,sub:.9,box:[88,205],water:1}};
  const mk=(id,li,off)=>function*(D,R){const {SR,TAU,filt,wrapFilt}=D,C=CLASSES[id],P=V[id],rpm=off?C.rpm[li+1]:C.rpm[li],rs=rpm/C.red,load=off?.06:li?1:.32;
    const cyc=120/rpm,want=li===0&&!off?1.7:1.25,N=Math.max(3,Math.round(want/cyc)),n=Math.round(N*cyc*SR),ns=(n+.5)/SR,nc=P.fire.length;
    // gas pulse per firing: blow-down (fast) + piston push (slow)
    const banks=Math.max(...P.bank)+1,ex=Array.from({length:banks},()=>new Float32Array(n)),intk=new Float32Array(n),knk=new Float32Array(n),tick=new Float32Array(n);
    const cylG=P.fire.map(()=>1+P.un*R.g()),cylT=P.fire.map(()=>P.un*.03*R.g());const T=cyc*SR,misf=off?.35:0;
    const add=(b,at,f,len)=>{let o=Math.round(at)%n;if(o<0)o+=n;for(let i=0;i<len;i++){b[o]+=f(i/SR);if(++o>=n)o=0}};
    for(let c=0;c<N;c++)for(let k=0;k<nc;k++){const at=(c+P.fire[k]+cylT[k]/nc)*T+R.g()*(.0016+.0012*rs)*T*(li?1:2),g=cylG[k]*(1+(.1+.12*(li===0)+misf*.5)*R.g())*(off&&R()<.12?.25:1);
      const w1=Math.max(.0009,cyc*.026),w2=cyc*(.16/Math.sqrt(Math.max(1,nc/4))),blow=(.55+1.1*load)*g,push=(.45+.2*load)*g;
      add(ex[P.bank[k]],at,t=>blow*(1-Math.exp(-t/(w1*.22)))*Math.exp(-t/w1)*1.6+(t<w2?push*Math.sin(Math.PI*t/w2)*.42:0)-(t>w1*2.2&&t<w2*1.7?blow*.22*Math.sin(Math.PI*(t-w1*2.2)/(w2*1.7-w1*2.2)):0),Math.min(n,Math.ceil(Math.max(w1*9,w2*1.8)*SR)));
      add(intk,at+T*.5,t=>t<w2*1.3?Math.sin(Math.PI*t/(w2*1.3))*g:0,Math.ceil(w2*1.3*SR));
      const vt=.0011;for(const o of [.12,.37])add(tick,at+T*(o+.004*R.g()),t=>Math.exp(-t/vt)*(R()*2-1)*(.6+.4*R()),Math.ceil(vt*6*SR));
      if(P.knock){const kg=(.75+.6*R())*(off?.35:1)*g,kt=.0016;add(knk,at-.004*T,t=>Math.exp(-t/kt)*(R()*2-1)*kg,Math.ceil(kt*7*SR))}}
    yield;
    // pipes: travelling wave, inverted reflection at the open end, damping per trip; two rounds so that the loop closes
    const out=new Float32Array(n),low=new Float32Array(n),flow=new Float32Array(n);
    for(let b=0;b<banks;b++){const bg=P.bg?P.bg[b]:1,c=480+90*rs,L=P.len[b]||P.len[0],d=2*L/c*SR,Di=Math.floor(d),fr=d-Di,line=new Float32Array(Di+2),L2=L*.37,d2=2*L2/c*SR|0,line2=new Float32Array(d2+1);let p=0,z=0,p2=0,z2=0,hp=0,px=0;const damp=1-Math.exp(-TAU*(1100+P.rasp*2600)/SR);
      for(let r=0;r<2;r++){for(let i=0;i<n;i++){const y0=line[p],y1=line[p+1<line.length?p+1:0],y=y0*(1-fr)+y1*fr;z+=(y-z)*damp;const x=ex[b][i]-z*P.q;line[p]=x;if(++p>=line.length)p=0;const y2=line2[p2];z2+=(y2-z2)*.6;const x2=x+z2*.38;line2[p2]=x2;if(++p2>=line2.length)p2=0;const o=x2+z*.5;hp+=(o-hp)*.0035;if(r){low[i]+=(o-hp)*bg;out[i]+=(o-px)*bg;flow[i]+=Math.abs(o-hp)*bg}px=o}}if(b===0)yield}
    // silencer and mouth
    let m=wrapFilt(low,'lp',P.muf*(.75+.6*load)*(1+.5*rs),.75);const bx=wrapFilt(low,'bp',P.box[0],1.6),bx2=wrapFilt(low,'bp',P.box[1],1.4);yield;
    const rs2=wrapFilt(wrapFilt(out,'hp',420,.7),'lp',2600+3800*P.rasp*(.35+.65*load),.7);const nm=b=>{const r=D.rms(b)||1;for(let i=0;i<b.length;i++)b[i]/=r;return b};nm(m);nm(bx);nm(bx2);nm(rs2);yield;
    // turbulence rides on the gas flow; intake honk follows the open valves
    const tur=D.loopify(D.noise(ns+.12,R),ns),tb=wrapFilt(tur.slice(0,n),'bp',700+900*rs,.5);const fr=D.rms(flow)||1;for(let i=0;i<tb.length;i++)tb[i]*=flow[i]/fr;nm(tb);
    const inn=D.loopify(D.noise(ns+.12,R),ns),ib=new Float32Array(n);for(let i=0;i<n;i++)ib[i]=(inn[i]*.55+1)*intk[i];const i1=wrapFilt(ib,'bp',290+160*rs,1.1),i2=wrapFilt(ib,'bp',980+420*rs,1.3);nm(i1);nm(i2);yield;
    const tk=wrapFilt(wrapFilt(tick,'hp',1500,.7),'bp',3100,.8);nm(tk);let kn=null;if(P.knock){const a=wrapFilt(knk,'bp',1250,2.2),b=wrapFilt(knk,'bp',2350,2.4),c=wrapFilt(knk,'bp',620,1.6);nm(a);nm(b);nm(c);kn=a;for(let i=0;i<n;i++)kn[i]=a[i]*.6+b[i]*.45+c[i]*.5}
    // presence: the band a phone speaker and an ear at the kerb really get (500 Hz - 2 kHz), driven hard so the harmonics fuse into a growl
    const pr0=wrapFilt(low,'bp',600+140*rs+200*P.rasp,.8);nm(pr0);for(let i=0;i<n;i++)pr0[i]=Math.tanh(pr0[i]*1.6)*(1+.8*tur[i]);const pres=wrapFilt(pr0,'hp',300,.7);nm(pres);
    const o=new Float32Array(n),gP=(.3+.42*P.rasp)*(.45+.65*load)*(1+.3*rs),gR=P.rasp*(.16+.5*load+.3*rs*load)*(off?.6:1),gI=P.intake*(.1+.42*load*(.4+rs)),gT=P.mech*(li===0?.2:.12)*(1+.4*(1-load)),gB=(.2+.42*load)*(.45+rs),gK=(P.knock||0)*(li===0?.7:.42*(1.2-rs*.6))*(off?.3:1),gS=P.sub*(1.1-.5*rs);
    for(let i=0;i<n;i++)o[i]=m[i]*.5+bx[i]*.36*gS+bx2[i]*.3+pres[i]*gP+rs2[i]*gR+tb[i]*gB+i1[i]*gI*.6+i2[i]*gI*.8+tk[i]*gT+(kn?kn[i]*gK:0);
    if(P.water){const w=D.loopify(D.crackle(R,ns+.12,()=>900,()=>1,{pw:1.5,w:.002}),ns),a=wrapFilt(w.slice(0,n),'bp',900,.7);nm(a);const mm=D.rms(low)||1;for(let i=0;i<n;i++)o[i]+=a[i]*.16*(1+Math.min(2,Math.abs(low[i]/mm)))}
    yield;const dr=1+1.1*load*P.rasp;const q0=D.rms(o)*3.2;for(let i=0;i<n;i++)o[i]/=q0;D.sat(o,.9+dr*.6);const h=wrapFilt(o,'hp',28,.7);return wrapFilt(h,'lp',11000,.7)};
  for(const id in V){const C=CLASSES[id],L=C.vol||0;[0,1,2,3].forEach(i=>def(`eng_${id}_l${i}`,{loop:1,max:3,pr:5,ref:7,eng:1,lufs:-23+L+i*2.2,sr:i===3&&id==='four'?32000:24000},mk(id,i,false)));[0,1].forEach(i=>def(`eng_${id}_o${i}`,{loop:1,max:3,pr:4,ref:7,eng:1,lufs:-25+L+i*1.5,sr:24000},mk(id,i,true)))}
  /* electric: inverter whistle (motor orders 24/48), reduction gear whine, faint cooling fan */
  CLASSES.ev.rpm.forEach((rpm,i)=>def(`eng_ev_l${i}`,{loop:1,max:3,pr:5,ref:7,eng:1,lufs:-30+i*2.2,sr:32000},function*(D,R){const {SR,TAU}=D,N=Math.round(rpm/60*1.4),T=N/(rpm/60),n=Math.round(T*SR),b=new Float32Array(n),w=D.drift(R,.09,T);const f=rpm/60;for(const [o,g] of [[4,.5],[8,.55],[11,.34],[24,.3],[48,.12],[9.5,.18]]){const k=Math.round(f*o*T)/T,ph=R()*6;if(k>11000)continue;for(let i=0;i<n;i++)b[i]+=Math.sin(TAU*k*i/SR+ph+.5*w(i/SR))*g*(1+.2*w(i/SR+ph));yield}const z=D.loopify(D.noise(T+.1,R),T),y=D.wrapFilt(z.slice(0,n),'bp',900+i*500,.5);for(let i=0;i<n;i++)b[i]+=y[i]*.5;return b}));
  /* light helicopter: four blades at 414 rpm = 27.6 pressure waves a second, rotor wash breathing with them, tail rotor and turbine on top.
     (A slower, harder slap is what everybody imitates, and it reads as a machine gun.) */
  def('heli',{loop:1,max:2,pr:6,ref:30,lufs:-15,sr:24000},function*(D,R){const {SR,TAU}=D,bpf=27.6,N=42,n=Math.round(N/bpf*SR),T=n/SR,p=n/N,b=new Float32Array(n),wid=.012;
    for(let k=0;k<N;k++){const at=Math.round(k*p+R.g()*.0009*SR),g=1+.12*R.g();for(let i=0;i<wid*7*SR;i++){const t=i/SR,j=(at+i+n)%n;b[j]+=g*(1-Math.exp(-t/.003))*Math.exp(-t/wid)*(Math.sin(TAU*70*t)+.6*Math.sin(TAU*147*t+.4)*Math.exp(-t/(wid*.7)))}}yield;
    const wsh=D.loopify(D.noise(T+.15,R),T),z=new Float32Array(n);for(let i=0;i<n;i++)z[i]=wsh[i%wsh.length];const w=D.wrapFilt(z,'bp',650,.45),lo=D.wrapFilt(z,'bp',220,.6);yield;const beat=D.drift(R,.21,T);
    for(let i=0;i<n;i++){const u=(i/p)%1,e=.65+.35*Math.pow(.5+.5*Math.cos(TAU*(u-.16)),1.6)+.06*beat(i/SR);w[i]*=e;lo[i]*=e}
    const tf=Math.round(T*bpf*6.2)/T,q=new Float32Array(n);for(let i=0;i<n;i++)q[i]=Math.exp(-((i/SR*tf)%1)*5)-.2;const tl=D.wrapFilt(q,'bp',380,1),r=x=>D.rms(x)||1,a1=r(b),a2=r(w),a3=r(lo),a4=r(tl),wh=Math.round(T*2870)/T,wh2=Math.round(T*5230)/T,o=new Float32Array(n);yield;
    for(let i=0;i<n;i++){const t=i/SR;o[i]=b[i]/a1*.3+w[i]/a2*.7+lo[i]/a3*.6+tl[i]/a4*.75+.05*Math.sin(TAU*wh*t)+.03*Math.sin(TAU*wh2*t)}return D.sat(D.norm(o,1),1.3)});
  /* starting: solenoid clack, starter gear whine pulled down by every compression stroke, first firings, run-up */
  const start=(id,cr,n,o={})=>def('start_'+id,{max:2,pr:6,ref:7,lufs:-20+(o.l||0),sr:24000},function*(D,R){const {SR,TAU}=D,T=.18+n*cr+.9,b=D.buf(T);D.modes(b,.004,[[310,.02,1],[820,.012,.8],[2100,.006,.5]],.8);let ph=0,ph2=0;const gear=new Float32Array(b.length),e0=.06,e1=.06+n*cr;
    for(let i=0;i<b.length;i++){const t=i/SR;if(t<e0||t>e1+.06)continue;const u=((t-e0)/cr)%1,sp=1-.34*Math.pow(Math.sin(Math.PI*u),2),on=Math.min(1,(t-e0)/.03,(e1+.06-t)/.05);ph+=(o.w||410)*sp/SR;ph2+=(o.w||410)*sp*2.73/SR;const v=ph-Math.floor(ph);gear[i]=on*((2*v-1)*.5+Math.sin(TAU*ph2)*.3+(R()*2-1)*.35)*(.6+.55*Math.sin(Math.PI*u))}
    D.filt(gear,'bp',o.w?o.w*3:1300,.6);D.add(b,gear,0,1.5);yield;for(let k=0;k<n;k++)D.add(b,D.thump(.09,95,52,.02,.03),e0+k*cr+cr*.45,.55);
    const f=o.f||26,run=new Float32Array(b.length);let p=0;for(let i=0;i<b.length;i++){const t=i/SR-e1+cr*.6;if(t<0)continue;const w=f*(.6+1.6*(1-Math.exp(-t/.13))*(1-.38*(1-Math.exp(-Math.max(0,t-.3)/.2))));p+=w/SR;const u=p-Math.floor(p);run[i]=(Math.exp(-u*7)-.14)*(1+.4*(R()-.5))*Math.min(1,t/.05)*(t<.12?.6+.8*R():1)}
    const lo=run.slice(),hi=run;D.filt(lo,'lp',o.muf||420,1.1);D.filt(hi,'bp',900,.8);D.add(b,lo,0,2.6);D.add(b,hi,0,.8);return D.fade(b,.001,.3)});
  start('petrol',.135,4,{f:27});start('big',.15,4,{f:42,w:330,muf:300,l:2});start('diesel',.16,5,{f:27,w:350,muf:520,l:1});start('hd',.24,5,{f:26,w:230,muf:330,l:3});start('bike',.11,4,{f:38,w:560,muf:900});start('boat',.17,6,{f:33,w:300,muf:500});
  /* key in, ignition clicks, engine not catching (damaged) */
  def('start_fail',{n:2,max:2,pr:5,ref:7,lufs:-21,sr:24000},(D,R)=>{const {SR,TAU}=D,b=D.buf(1.7);D.modes(b,.003,[[310,.02,1],[820,.012,.8]],.8);let ph=0;const g=new Float32Array(b.length);for(let i=0;i<b.length;i++){const t=i/SR;if(t<.05||t>1.6)continue;const slow=1-.35*t/1.6,u=((t-.05)/.19*slow)%1,sp=slow*(1-.45*Math.pow(Math.sin(Math.PI*u),2));ph+=360*sp/SR;const v=ph-Math.floor(ph);g[i]=((2*v-1)*.5+(R()*2-1)*.4)*(.5+.6*Math.sin(Math.PI*u))*Math.min(1,(t-.05)/.03,(1.6-t)/.1)}D.filt(g,'bp',1000,.6);D.add(b,g,0,1.6);for(const t of [.5,1.05])if(R()<.8)D.add(b,D.burst(R,{dur:.12,dec:.03,type:'lp',f0:700}),t+R()*.1,1);return b});
  def('engine_off',{max:2,pr:3,ref:6,lufs:-27,sr:24000},(D,R)=>{const b=D.buf(.7);let t=.02,g=1;for(let k=0;k<6;k++){D.add(b,D.thump(.1,90-k*7,42,.02,.03),t,.9*g);D.add(b,D.burst(R,{dur:.05,dec:.014,type:'bp',f0:600,q:.8}),t,.5*g);t+=.055+k*.02;g*=.78}D.modes(b,t,[[240,.03,.4],[610,.015,.3]],.6);return b});
  /* gear change: clutch, dog engagement clunk; heavy trucks add an air splitter */
  def('gearshift',{n:3,max:2,pr:3,ref:6,lufs:-27,sr:24000},(D,R)=>{const b=D.buf(.22);D.add(b,D.burst(R,{dur:.03,dec:.006,type:'bp',f0:R.r(1700,2400),q:1}),0,.5);D.modes(b,.045,[[R.r(130,165),.028,1],[R.r(330,420),.016,.6],[R.r(900,1200),.008,.35]],1);D.add(b,D.burst(R,{dur:.06,dec:.012,f0:1200}),.045,.6);return b});
  def('gearshift_air',{n:2,max:2,pr:3,ref:8,lufs:-23,sr:24000},(D,R)=>{const b=D.buf(.5);D.modes(b,.01,[[105,.04,1],[260,.022,.7],[640,.012,.4]],1);D.add(b,D.env(D.filt(D.noise(.4,R),'bp',R.r(3000,3800),.7),.012,.07,.05),.05,.55);return b});
  def('air_brake',{n:3,max:3,pr:4,ref:9,lufs:-19,sr:24000},(D,R)=>{const b=D.buf(1.1),h=D.noise(1,R);D.filt(h,'bp',t=>2600+2600*Math.exp(-t/.25),.55);D.env(h,.006,.16+R()*.08,.08);D.add(b,h,.03,1);D.modes(b,.005,[[170,.03,1],[430,.018,.6]],.5);D.add(b,D.env(D.filt(D.noise(.2,R),'hp',4000,.7),.002,.03),.42+R()*.1,.35);return b});
  /* turbo dump valve and compressor surge */
  def('blowoff',{n:3,max:2,pr:3,ref:7,lufs:-22,sr:32000},(D,R)=>{const b=D.noise(.6,R),r=R.r(26,34);D.filt(b,'bp',t=>1500+4200*Math.exp(-t/.11),1.1);D.gainFn(b,t=>Math.min(1,t/.008)*Math.exp(-t/.11)*(1+.75*Math.sin(D.TAU*r*t*(1-.5*t))));D.add(b,D.gainFn(D.buf(.35).map((_,i)=>Math.sin(D.TAU*(3300*Math.exp(-i/D.SR/.16))*i/D.SR)),t=>Math.exp(-t/.07)),0,.12);return b});
  def('turbo',{loop:1,max:1,pr:3,ref:6,lufs:-31,sr:32000},(D,R)=>{const T=1.2,b=D.loopify(D.noise(T+.1,R),T);let x=D.wrapFilt(b,'bp',5200,5),y=D.wrapFilt(b,'bp',2600,1.2);const f=Math.round(5200*T)/T,o=new Float32Array(b.length);const a=D.rms(x),c=D.rms(y),w=D.drift(R,.05,T);for(let i=0;i<o.length;i++)o[i]=x[i]/a*.8+y[i]/c*.25+.7*Math.sin(D.TAU*f*i/D.SR+1.4*w(i/D.SR));return o});
  /* unburnt fuel in the hot pipe */
  def('backfire',{n:4,max:3,pr:4,ref:9,lufs:-14,sr:32000},(D,R)=>{const b=D.buf(.5),n=1+Math.floor(R()*3);let t=.002;for(let k=0;k<n;k++){const g=1-.3*R();D.add(b,D.burst(R,{dur:.1,att:.0003,dec:.008+.01*R(),f0:5200,f1:600,ft:.012}),t,1.5*g);D.add(b,D.thump(.16,R.r(150,210),R.r(68,90),.014,.034),t,1*g);t+=R.r(.045,.13)}D.sat(b,2.6);const p=b.slice();D.filt(p,'bp',R.r(330,470),3);D.add(b,p,0,.7);return b});
  def('crackle',{n:4,max:3,pr:3,ref:7,grp:'crackle',lufs:-19,sr:32000},(D,R)=>{const b=D.buf(.75);let t=.005;while(t<.55){const g=Math.exp(-t*1.6)*(.35+.65*R());D.add(b,D.burst(R,{dur:.05,att:.0002,dec:.004+.006*R(),f0:R.r(1800,4200),f1:500,ft:.006}),t,g*1.4);D.add(b,D.thump(.07,R.r(170,260),R.r(90,130),.008,.014),t,g*.8);t+=R.r(.018,.085)}const p=b.slice();D.filt(p,'bp',R.r(380,560),2.4);D.add(b,p,0,.9);return D.sat(b,1.8)});
  /* one cylinder dead / fuel cut: single cough */
  def('misfire',{n:4,max:3,pr:4,ref:7,lufs:-18,sr:24000},(D,R)=>{const b=D.buf(.3);D.add(b,D.thump(.2,R.r(100,140),R.r(48,62),.02,.045),0,1);D.add(b,D.burst(R,{dur:.12,att:.002,dec:.03,f0:1500,f1:350,ft:.03}),0,.9);const p=b.slice();D.filt(p,'bp',R.r(210,290),2);D.add(b,p,0,.8);return D.sat(b,1.8)});
}
