// Horns, sirens, alarms. A horn sample = attack + 1 s seamless sustain (ls..le); how long it sounds is decided by the driver's thumb.
// Self-contained factory (see forge.js): no outside references.
export function hornKit(def){
  /** electromagnetic disc / trumpet horns: the armature hits the core once per cycle -> hard pulse, then the tone disc or snail rings around 2-3.5 kHz */
  function* electric(D,R,tones,{disc=1,ring=[2350,3150],rq=2.6,body=700,rough=.02,att=.035,buzz=0,hp=260,low=.35}={}){const {SR,TAU,filt,eq}=D,A=.16,L=1,n=Math.round((A+L)*SR),out=new Float32Array(n);
    for(let q=0;q<tones.length;q++){const [f0,g]=tones[q];const f=Math.round(f0),b=new Float32Array(n),ph=R();let p=ph,flut=Math.round(R.r(5,9)),fl2=Math.round(R.r(13,23));const fa=R.r(0,6);
      for(let i=0;i<n;i++){const t=i/SR,on=Math.min(1,t/(att*(1+q*.4)));const settle=1-.09*Math.exp(-t/(att*.7));p+=f*settle/SR;const u=p-Math.floor(p);
        // asymmetrical flux wave, clamped by the core: flat top + sharp return stroke
        const s=Math.sin(TAU*u)+.42*Math.sin(TAU*2*u+.7),x=Math.tanh(2.6*s+.8)-.35;const hit=Math.exp(-u*f*9e-5*0-u*26)*1.25-Math.exp(-u*9)*.33;
        b[i]=(x*low+hit*disc)*g*on*(1+rough*Math.sin(TAU*flut*t+fa)+rough*.7*Math.sin(TAU*fl2*t))}
      const w=b.slice(),w2=b.slice(),w3=b.slice();filt(w,'bp',ring[0]*(1+q*.07),rq);filt(w2,'bp',ring[1]*(1+q*.05),rq*1.2);filt(w3,'bp',body*(1+q*.12),1.1);
      for(let i=0;i<n;i++)out[i]+=b[i]*.22+w[i]*1.5+w2[i]*1.15+w3[i]*.55;yield}
    if(buzz){const m=Math.round(tones[0][0]/2),z=D.noise(1,R),b=new Float32Array(n);for(let i=0;i<n;i++){const u=(i/SR*m)%1;b[i]=z[i%z.length]*Math.exp(-u*7)*Math.min(1,i/SR/.05)}filt(b,'bp',3600,1.2);for(let i=0;i<n;i++)out[i]+=b[i]*buzz}
    filt(out,'hp',hp,.7);filt(out,'lp',9500,.7);D.sat(D.norm(out,1),1.35);
    // relay clack at the very start
    const c=D.burst(R,{dur:.012,dec:.002,type:'bp',f0:2600,q:1});D.add(out,c,0,.25);return{b:out,ls:A,le:A+L}}
  /** compressed-air horns: a steel diaphragm slams shut once per cycle at the throat of a long trumpet. Short pressure pulses, steepening with
      pressure; every trumpet has its own pitch and wobble, so the chord beats and never sounds like an organ */
  function* air(D,R,tones,{att=.11,bright=1,hiss=.12,growl=.25,bell=900,duty=.3,rough=.05,hp=130,A=.4,rel=0}={}){const {SR,TAU,filt}=D,L=1,n=Math.round((A+L)*SR),out=new Float32Array(n);
    for(let q=0;q<tones.length;q++){const [f0,g]=tones[q];const f=Math.round(f0),b=new Float32Array(n);let p=R(),flut=Math.round(R.r(4,7)),fl2=Math.round(R.r(17,31));const fa=R.r(0,6),a2=att*(1+q*.3);const jit=D.drift(R,1/f*3,1);
      for(let i=0;i<n;i++){const t=i/SR,on=1-Math.exp(-Math.pow(t/a2,1.7)),press=on*(1+.03*Math.sin(TAU*flut*t+fa)+rough*Math.sin(TAU*fl2*t+fa*2)+rough*jit(t));p+=f*(1-.16*Math.exp(-t/(a2*.7)))/SR;const u=p-Math.floor(p);
        const w=duty*(1.25-.35*press),e=.012+.05*(1-press)/bright;                                    // open time and edge time of the diaphragm
        const y=u<w?Math.sin(Math.PI*Math.pow(u/w,.55))*Math.min(1,(w-u)/e):-.32*Math.exp(-(u-w)*7);const gr=1+growl*Math.exp(-t/.2)*Math.sin(Math.PI*p*1);b[i]=y*g*press*gr}
      const l=Math.min(1.25,Math.pow(300/f,.25)),w=b.slice(),w2=b.slice(),w3=b.slice(),w4=b.slice();filt(w,'bp',bell*l*(1+q*.09),1.5);filt(w2,'bp',bell*2.05*l*(1+q*.07),1.9);filt(w3,'bp',bell*3.3*l,2);filt(w4,'bp',bell*4.9,1.8);for(let i=0;i<n;i++)out[i]+=b[i]*.16+w[i]*.9+w2[i]*.95*bright+w3[i]*.75*bright+w4[i]*.45*bright;yield}
    const z=D.noise(1,R),h=new Float32Array(n);for(let i=0;i<n;i++)h[i]=z[i%z.length]*(1-Math.exp(-i/SR/.02));filt(h,'bp',3600,.6);const k=D.rms(out,n-SR/2|0,n);for(let i=0;i<n;i++)out[i]+=h[i]*k*hiss*(1+2.4*Math.exp(-i/SR/.1));
    filt(out,'hp',hp,.7);filt(out,'lp',8500,.7);D.sat(D.norm(out,1),1.7);return{b:out,ls:A,le:A+L}}
  const H=(id,make,lufs=-13,o={})=>def('horn_'+id,{ref:9,max:3,pr:7,grp:'horn',horn:1,lufs,sr:32000,...o},make);
  H('compact',(D,R)=>electric(D,R,[[437,1]],{disc:1.1,ring:[2500,3400],rq:3.4,body:900,low:.25}),-15);
  H('hatch',(D,R)=>electric(D,R,[[415,1],[498,.8]],{ring:[2450,3250],low:.3}),-14);
  H('sedan',(D,R)=>electric(D,R,[[420,1],[510,.95]],{ring:[2250,3050]}));
  H('wagon',(D,R)=>electric(D,R,[[392,1],[494,.9]],{ring:[2050,2900],low:.42,body:620}));
  H('minivan',(D,R)=>electric(D,R,[[405,1],[482,.7]],{ring:[2600,3500],low:.26,rough:.035}),-14);
  H('taxi',(D,R)=>electric(D,R,[[372,1],[466,.9]],{ring:[1850,2700],rq:2,low:.5,rough:.03,buzz:.12}));
  H('coupe',(D,R)=>electric(D,R,[[392,1],[466,.8],[587,.55]],{ring:[2150,3000],rq:2,low:.55,disc:.8}));
  H('luxury',(D,R)=>electric(D,R,[[349,1],[440,.95],[523,.7]],{disc:.55,ring:[1650,2500],rq:1.5,body:560,low:.85,att:.05}),-13);
  H('limo',(D,R)=>electric(D,R,[[294,.9],[349,1],[440,.9],[523,.6]],{disc:.5,ring:[1450,2300],rq:1.4,body:520,low:.95,att:.055}),-12.5);
  H('suv',(D,R)=>electric(D,R,[[346,1],[436,.9]],{disc:.75,ring:[1800,2650],rq:1.9,body:560,low:.7}));
  H('pickup',(D,R)=>electric(D,R,[[329,1],[415,1]],{disc:.85,ring:[1700,2500],rq:1.8,low:.75,rough:.03}),-12.5);
  H('offroad',(D,R)=>electric(D,R,[[311,1],[392,.7]],{disc:1.05,ring:[1950,2800],low:.55,rough:.05,buzz:.25}));
  H('sport',(D,R)=>electric(D,R,[[523,1],[659,.95]],{disc:.7,ring:[2700,3650],rq:1.8,body:1100,low:.6,att:.022}));
  H('roadster',(D,R)=>electric(D,R,[[466,1],[587,.85]],{disc:.9,ring:[2600,3300],body:950,low:.45,att:.026}),-13.5);
  H('muscle',(D,R)=>electric(D,R,[[277,.9],[349,1],[415,.95]],{disc:.7,ring:[1550,2350],rq:1.5,body:480,low:.95,rough:.025}),-12);
  H('police',(D,R)=>electric(D,R,[[415,1],[523,1]],{disc:.95,ring:[2200,3100],rq:1.9,low:.55}),-12.5);
  H('van',(D,R)=>electric(D,R,[[366,1],[440,.6]],{disc:1.15,ring:[2100,3000],low:.35,rough:.05,buzz:.3}));
  H('bike',(D,R)=>electric(D,R,[[488,1]],{disc:1.25,ring:[2950,3900],rq:4,body:1250,low:.12,hp:420}),-16.5);
  H('chopper',(D,R)=>electric(D,R,[[396,1]],{disc:1.1,ring:[2050,3100],rq:2.6,low:.3,rough:.06,buzz:.2,hp:320}),-15);
  H('bus',(D,R)=>air(D,R,[[298,1],[370,.85]],{att:.045,bright:.8,hiss:.05,growl:.12,bell:820,duty:.36}),-11.5,{air:1});
  H('truck',(D,R)=>air(D,R,[[208,1],[262,.95],[311,.85]],{att:.07,bright:1.45,bell:800,hiss:.1,duty:.27}),-9.5,{air:1,ref:14});
  H('fire',(D,R)=>air(D,R,[[234,1],[295,.95],[349,.75]],{att:.05,bright:1.35,hiss:.12,growl:.35,bell:800}),-9,{air:1,ref:14});
  H('ambulance',(D,R)=>air(D,R,[[329,1],[415,.9]],{att:.04,bright:1.1,bell:1000}),-11,{air:1});
  H('monster',(D,R)=>air(D,R,[[185,.7],[220,.85],[247,1],[294,1],[370,1]],{att:.1,bright:1.6,hiss:.12,growl:.3,bell:950,duty:.24}),-9,{air:1,ref:16});
  H('boat',(D,R)=>air(D,R,[[233,1],[294,.7]],{att:.09,bright:.8,hiss:.07,growl:.2,bell:640,rough:.03}),-10,{air:1,ref:16});
  /* ---------- sirens. German two-tone from an electronic horn speaker: a' 435 Hz / d'' 580 Hz ---------- */
  const speaker=(D,b,lo=420,hi=5200)=>{D.filt(b,'hp',lo,.8);D.filt(b,'lp',hi,.7);D.eq(b,'pk',1700,6,1);D.eq(b,'pk',3100,4,1.6);return b};
  const tone=(D,b,f,amp)=>{const {SR,TAU}=D;let p=0;for(let i=0;i<b.length;i++){const t=i/SR;p+=f(t)/SR;const u=p-Math.floor(p);b[i]+=(Math.tanh(4*(Math.sin(TAU*u)+.18))+.3*Math.sin(TAU*3*u))*amp(t)}return b};
  function* hiLo(D,f1,f2,half){const b=D.buf(half*2),r=.012,A=t=>{const u=t%half;return Math.min(1,u/r,(half-u)/r)};tone(D,b,t=>t<half?f1:f2,A);yield;const e=D.wrapFilt(b,'hp',380,.8),g=D.wrapFilt(e,'lp',5200,.7);yield;const x=D.wrapFilt(g,'bp',1750,1.1),y=D.wrapFilt(g,'bp',3000,1.6);for(let i=0;i<g.length;i++)g[i]=g[i]*.7+x[i]*.8+y[i]*.55;return D.sat(D.norm(g,1),1.3)}
  function* sweep(D,f0,f1,T,shape){const N=Math.round(T*D.SR),b=new Float32Array(N);let s=0;for(let i=0;i<N;i++)s+=shape(i/N);const mean=f0+(f1-f0)*s/N,k=Math.round(mean*T)/(mean*T);tone(D,b,t=>(f0+(f1-f0)*shape(t/T))*k,()=>1);yield;const g=D.wrapFilt(D.wrapFilt(b,'hp',420,.8),'lp',5500,.7);yield;const x=D.wrapFilt(g,'bp',1500,1),y=D.wrapFilt(g,'bp',2900,1.5);for(let i=0;i<g.length;i++)g[i]=g[i]*.7+x[i]*.9+y[i]*.5;return D.sat(D.norm(g,1),1.4)}
  const S={loop:1,max:3,pr:6,ref:22,lufs:-14,sr:22050};
  def('siren',{...S},D=>hiLo(D,435,580,.75));                                                    // patrol car
  def('siren_medic',{...S,lufs:-14},D=>hiLo(D,410,547,.62));                                      // ambulance: lower and quicker
  def('siren_fire',{...S,lufs:-12,ref:28,sr:32000},function*(D,R){const h=.85,b=D.buf(h*2),n=b.length,N=Math.round(h*D.SR);for(const [at,f] of [[0,415],[h,553]]){const x=(yield* air(D,R,[[f,1],[f*2.003,.35]],{att:.018,bright:1.25,hiss:.08,growl:.1,bell:950,duty:.3,A:.2})).b;for(let i=0;i<N+Math.round(.03*D.SR);i++){const t=i/D.SR;b[(Math.round(at*D.SR)+i)%n]+=x[i]*Math.min(1,t/.004,Math.max(0,(h+.03-t)/.03))}yield}return b}); // compressed-air horns
  def('siren_wail',{...S},D=>sweep(D,620,1420,3.6,u=>u<.45?.5-.5*Math.cos(Math.PI*u/.45):.5+.5*Math.cos(Math.PI*(u-.45)/.55)));
  def('siren_yelp',{...S},D=>sweep(D,680,1480,.31,u=>u<.6?u/.6:1-(u-.6)/.4));
  def('siren_far',{loop:1,max:1,pr:2,amb:1,lufs:-37,sr:16000},function*(D,R){const b=D.wrapFilt(yield* hiLo(D,435,580,.75),'lp',1100,.7);yield;const n=b.length*4,o=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(const [d,g] of [[0,1],[.21,.6],[.47,.5],[.83,.35],[1.21,.22]])s+=b[(i+n*2-Math.round(d*D.SR))%b.length]*g;o[i]=s*(.65+.35*Math.cos(D.TAU*i/n))}return o});
  /* car alarm: horn chopped + electronic warble */
  def('alarm',{loop:1,max:3,pr:4,ref:14,lufs:-17,sr:22050},D=>{const T=3.2,b=D.buf(T);let p=0;for(let i=0;i<b.length;i++){const t=i/D.SR,q=t<1.6?0:t<2.4?1:2,u=q===0?t:q===1?t-1.6:t-2.4;let f,a=1;
    if(q===0){const w=(u/.2)%1;f=1300+1500*Math.pow(w,.8)}else if(q===1)f=(u%.27)<.135?1580:2120;else{const w=(u/.4)%1;f=2900-1500*w}a*=Math.min(1,u/.004,((q===0?1.6:.8)-u)/.004);p+=f/D.SR;const v=p-Math.floor(p);b[i]=(v<.5?1:-1)*a}
    const lo=D.wrapFilt(D.wrapFilt(b,'lp',6500,.7),'hp',900,.8),x=D.wrapFilt(lo,'bp',2700,1.6),y=D.wrapFilt(lo,'bp',4300,2);for(let i=0;i<b.length;i++)b[i]=lo[i]*.4+x[i]+y[i]*.6;return D.sat(D.norm(b,1),1.5)});
}
