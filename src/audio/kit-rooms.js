// Impulse responses of the places (two variants = left/right ear, never equal). Used by the convolvers of the mixer. Self-contained factory (see forge.js).
export function roomKit(def){
  /** early: [[delay s, gain, lowpass Hz]...], diffuse tail with frequency dependent decay */
  function ir(D,R,v,{len,early,t0,lo,mid,hi,g=1,flutter=0,lp=7000}){const {SR}=D,b=D.buf(len);for(const [t,a,c] of early){const e=D.burst(R,{dur:.012,att:.0001,dec:.0011,f0:c});D.add(b,e,t*(1+.07*(R()-.5)+(v?.011:0)),a)}
    const w=D.noise(len,R),x=w.slice(),y=w.slice();D.filt(w,'lp',420,.6);D.filt(x,'bp',1300,.5);D.filt(y,'hp',3000,.6);const on=t=>t<t0?0:Math.min(1,(t-t0)/.03);const k1=6.9/lo,k2=6.9/mid,k3=6.9/hi;
    for(let i=0;i<b.length;i++){const t=i/SR,o=on(t);b[i]+=g*o*(w[i]*1.5*Math.exp(-t*k1)+x[i]*1.1*Math.exp(-t*k2)+y[i]*.55*Math.exp(-t*k3))}
    if(flutter)for(let k=1;k<16;k++)D.add(b,D.burst(R,{dur:.02,att:.0004,dec:.003,f0:3600*Math.pow(.9,k)+300}),flutter*k,.5*Math.pow(.8,k));D.filt(b,'lp',lp,.6);D.filt(b,'hp',60,.7);
    let e=0;for(const q of b)e+=q*q;const s=1/Math.sqrt(e);for(let i=0;i<b.length;i++)b[i]*=s;return D.fade(b,0,.05)}
  const I=(n,o)=>def('ir_'+n,{n:2,ir:1,sr:24000,lufs:-20},(D,R,v)=>ir(D,R,v,o));
  // canyon of facades 15-20 m apart, open to the sky: flutter between the walls, late answers from the next blocks
  I('street',{len:1.9,t0:.03,lo:1.25,mid:1.45,hi:.7,g:.11,flutter:.052,early:[[.011,.9,5200],[.026,.6,4200],[.041,.75,3600],[.067,.5,3000],[.093,.42,2600],[.148,.36,2000],[.231,.34,1500],[.318,.26,1200],[.402,.17,1000]]});
  // parks, beach, fields: nearly nothing, one or two far answers
  I('open',{len:1.6,t0:.05,lo:1.1,mid:.9,hi:.4,g:.035,early:[[.008,.55,4200],[.19,.3,1300],[.36,.34,900],[.55,.22,700],[.83,.1,500]]});
  // trees: soft diffuse, bright part swallowed
  I('forest',{len:1.5,t0:.012,lo:1.5,mid:.9,hi:.3,g:.12,lp:3800,early:[[.013,.5,2600],[.034,.4,2200],[.07,.3,1800],[.16,.2,1200]]});
  // underpass, tunnel, under a bridge, garage
  I('tunnel',{len:2.8,t0:.004,lo:2.9,mid:2.4,hi:1.1,g:.3,flutter:.027,early:[[.006,.8,6000],[.014,.75,5200],[.023,.6,4500],[.037,.55,4000]]});
  I('room',{len:.5,t0:.002,lo:.42,mid:.34,hi:.24,g:.45,early:[[.0035,.8,7000],[.0062,.7,6500],[.0094,.55,6000],[.0133,.45,5200]]});
  I('hall',{len:1.6,t0:.006,lo:1.7,mid:1.35,hi:.75,g:.32,early:[[.009,.7,6000],[.017,.6,5200],[.029,.5,4800],[.046,.4,4000]]});
}
