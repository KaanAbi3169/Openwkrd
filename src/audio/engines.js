// Combustion-engine loops: firing pulses -> exhaust waveguide -> body resonances -> saturation. Rendered for two passes, second one kept => perfectly periodic.
import {SR,buf,rng,filt,modes} from './dsp.js';
// fire = firing angles as fraction of the 720° cycle; pipe = exhaust delay ms; fb = resonance; tau = pulse ms; hiss/whine = intake noise, gear whine
export const CLASSES={
 compact:{fire:[0,.25,.5,.75],amp:[1,.93,1.02,.9],pipe:5.2,fb:.55,tau:.8,hiss:.12,whine:.03,drive:1.5,lp:3600,idle:850,red:6400,rpm:[900,2600,5200],g:.55,gears:5,jit:.07},
 sedan:{fire:[0,.17,.333,.5,.667,.84],amp:[1,.95,1,.94,1.03,.96],pipe:7,fb:.5,tau:.9,hiss:.09,whine:.03,drive:1.4,lp:3000,idle:750,red:6200,rpm:[850,2500,5000],g:.55,gears:6,jit:.05},
 v8:{fire:[0,.095,.25,.4,.5,.595,.75,.9],amp:[1.2,.75,1.1,.8,1.25,.7,1.05,.85],pipe:9.5,fb:.62,tau:1.3,hiss:.08,whine:.02,drive:2.4,lp:2600,idle:680,red:5800,rpm:[750,2200,4600],g:.68,gears:5,jit:.1},
 sport:{fire:[0,.166,.333,.5,.666,.833],amp:[1,.9,1.04,.96,1.02,.9],pipe:4.1,fb:.66,tau:.55,hiss:.12,whine:.07,drive:2.2,lp:6000,idle:950,red:8200,rpm:[1050,3400,6800],g:.62,gears:6,jit:.05},
 diesel:{fire:[0,.166,.333,.5,.666,.833],amp:[1.1,.85,1.05,.9,1.1,.8],pipe:11,fb:.5,tau:1.1,hiss:.16,whine:.05,drive:1.9,lp:2600,idle:550,red:2600,rpm:[600,1200,2200],g:.72,gears:8,jit:.09,knock:.5},
 bike:{fire:[0,.25,.5,.75],amp:[1,.85,1.05,.8],pipe:2.7,fb:.68,tau:.45,hiss:.13,whine:.08,drive:2.2,lp:7500,idle:1200,red:11000,rpm:[1300,4200,8800],g:.55,gears:6,jit:.05},
 chopper:{fire:[0,.4375],amp:[1.15,1],pipe:8,fb:.6,tau:1.5,hiss:.07,whine:.01,drive:2.4,lp:3200,idle:780,red:5400,rpm:[850,2200,4200],g:.62,gears:5,jit:.12},
 boat:{fire:[0,.125,.25,.375,.5,.625,.75,.875],amp:[1.2,.8,1,.85,1.15,.8,1,.9],pipe:13,fb:.5,tau:1.5,hiss:.35,whine:.02,drive:1.8,lp:1900,idle:700,red:4800,rpm:[750,2000,4000],g:.66,gears:1,jit:.12},
};
export const LAYERS=['lo','mid','hi'];
export function renderEngine(cls,layer){const C=CLASSES[cls],rpm=C.rpm[layer],R=rng(cls.length*977+layer*31+cls.charCodeAt(0)),cyc=120/rpm,cycles=Math.max(2,Math.round(1.0/cyc)),n=Math.round(cycles*cyc*SR),x=new Float32Array(n);
  const tau=C.tau*(1-.18*layer)*.001*SR,add=(at,v)=>{x[((at%n)+n)%n]+=v};
  for(let c=0;c<cycles;c++)C.fire.forEach((f,k)=>{const at=Math.round((c+f)*n/cycles+(R()-.5)*C.jit*.004*SR),A=C.amp[k]*(1+(R()-.5)*C.jit*2.4),L=Math.ceil(tau*9);
    for(let i=0;i<L;i++){const u=i/tau;add(at+i,A*(u*Math.exp(1-u)-.42*(u*.5)*Math.exp(1-u*.5)))}
    const N=Math.ceil(.006*SR);for(let i=0;i<N;i++)add(at+i,(R()*2-1)*.35*A*Math.exp(-i/(N*.3)))
    if(C.knock){const m=buf(.02);modes(m,0,[[1850,.0025,1],[2900,.0018,.8],[4300,.001,.5]],C.knock*(1.3-layer*.3)*A);for(let i=0;i<m.length;i++)add(at+i,m[i])}});
  // intake hiss (periodic), modulated by firing
  const h=new Float32Array(n*2);for(let i=0;i<n;i++)h[i]=h[i+n]=R()*2-1;filt(h,'bp',900+layer*900,.8);
  const wf=Math.round(rpm/60*11.5*n/SR);for(let i=0;i<n;i++)x[i]+=h[i+n]*C.hiss*(1+layer*.6)+Math.sin(i/n*Math.PI*2*wf)*C.whine*(.4+layer*.6);
  const D=Math.round(C.pipe*.001*SR),dl=new Float32Array(D),D2=Math.round(C.pipe*.00137*SR*1.9),dl2=new Float32Array(D2);let p=0,p2=0,z=0,z2=0;const k=1-Math.exp(-2*Math.PI*C.lp/SR),y=new Float32Array(n*4);
  for(let i=0;i<n*4;i++){const a=dl[p],b=dl2[p2];z+=(a-z)*k;z2+=(b-z2)*k*.6;const v=x[i%n]-z*C.fb+z2*C.fb*.35;dl[p]=v;dl2[p2]=v;if(++p>=D)p=0;if(++p2>=D2)p2=0;y[i]=v*.5+a*.6+b*.25}
  filt(y,'hp',35,.7);filt(y,'lp',Math.min(14000,C.lp*(1.7+layer*.5)),.7);
  let rms=0;for(let i=n*3;i<n*4;i++)rms+=y[i]*y[i];rms=Math.sqrt(rms/n)||1;const o=new Float32Array(n);let r2=0;for(let i=0;i<n;i++){o[i]=Math.tanh(y[n*3+i]/rms*.55*C.drive);r2+=o[i]*o[i]}
  const g=.24/Math.sqrt(r2/n);let m=0;for(let i=0;i<n;i++){o[i]*=g;m=Math.max(m,Math.abs(o[i]))}if(m>.95)for(let i=0;i<n;i++)o[i]*=.95/m;return o}
