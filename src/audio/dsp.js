// Pure-JS DSP toolbox. No WebAudio inside: the same code runs in the page, in the sound worker and in Node (QA).
// dspKit is a self-contained factory: forge.js ships its source text to a worker, so it must not touch anything outside its own body.
export function dspKit(SR){
  const TAU=Math.PI*2;
  const rng=seed=>{let a=seed>>>0;const r=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};r.r=(x,y)=>x+(y-x)*r();r.pick=l=>l[Math.floor(r()*l.length)];r.g=()=>(r()+r()+r()+r()-2)*1.732;return r};
  const buf=s=>new Float32Array(Math.max(1,Math.ceil(s*SR)));
  const noise=(s,R)=>{const b=buf(s);for(let i=0;i<b.length;i++)b[i]=R()*2-1;return b};
  /** 1/f noise (Kellet) */
  const pink=(s,R)=>{const b=buf(s);let a=0,c=0,d=0,e=0,f=0,g=0,h=0;for(let i=0;i<b.length;i++){const w=R()*2-1;a=.99886*a+w*.0555179;c=.99332*c+w*.0750759;d=.969*d+w*.153852;e=.8665*e+w*.3104856;f=.55*f+w*.5329522;g=-.7616*g-w*.016898;b[i]=(a+c+d+e+f+g+h+w*.5362)*.11;h=w*.115926}return b};
  /** mix src into dst at time `at` (s); wrap=true for circular (seamless loop) mixing */
  function add(dst,src,at=0,g=1,wrap=false){let o=Math.round(at*SR);const n=dst.length;if(wrap){o=((o%n)+n)%n;for(let i=0;i<src.length;i++){dst[o]+=src[i]*g;if(++o>=n)o=0}}else{const m=Math.min(src.length,n-o);for(let i=Math.max(0,-o);i<m;i++)dst[o+i]+=src[i]*g}return dst}
  /** state-variable filter in place. type lp|bp|hp, f number or fn(tSec), q */
  function filt(b,type,f,q=.7){const dyn=typeof f==='function';let g=0,k=1/q,a1=0,a2=0,a3=0,s1=0,s2=0;const set=h=>{g=Math.tan(Math.PI*Math.max(5,Math.min(h,SR*.48))/SR);a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2};if(!dyn)set(f);const m=type==='lp'?0:type==='bp'?1:2;
    for(let i=0;i<b.length;i++){if(dyn&&!(i&15))set(f(i/SR));const v3=b[i]-s2,v1=a1*s1+a2*v3,v2=s2+a2*s1+a3*v3;s1=2*v1-s1;s2=2*v2-s2;b[i]=m===0?v2:m===1?v1*k:b[i]-k*v1-v2}return b}
  /** peaking / shelving EQ (RBJ): type pk|ls|hs */
  function eq(b,type,f,db,q=.8){const A=Math.pow(10,db/40),w=TAU*Math.min(f,SR*.47)/SR,c=Math.cos(w),al=Math.sin(w)/(2*q),s=2*Math.sqrt(A)*al;let b0,b1,b2,a0,a1,a2;
    if(type==='pk'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A}
    else if(type==='ls'){b0=A*(A+1-(A-1)*c+s);b1=2*A*(A-1-(A+1)*c);b2=A*(A+1-(A-1)*c-s);a0=A+1+(A-1)*c+s;a1=-2*(A-1+(A+1)*c);a2=A+1+(A-1)*c-s}
    else{b0=A*(A+1+(A-1)*c+s);b1=-2*A*(A-1+(A+1)*c);b2=A*(A+1+(A-1)*c-s);a0=A+1-(A-1)*c+s;a1=2*(A-1-(A+1)*c);a2=A+1-(A-1)*c-s}
    b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<b.length;i++){const x=b[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;b[i]=y}return b}
  /** envelope: linear attack, hold, exponential decay (time constant dec) */
  function env(b,att,dec,hold=0){for(let i=0;i<b.length;i++){const t=i/SR;b[i]*=t<att?t/att:t<att+hold?1:Math.exp(-(t-att-hold)/dec)}return b}
  const gainFn=(b,f)=>{for(let i=0;i<b.length;i++)b[i]*=f(i/SR);return b};
  /** decaying filtered noise burst; cutoff sweeps f0->f1 with time constant ft */
  function burst(R,{dur=.2,att=.0005,dec=.05,hold=0,type='lp',f0=4000,f1=f0,ft=dec,q=.7}){return env(filt(noise(dur,R),type,f0===f1?f0:t=>f1+(f0-f1)*Math.exp(-t/ft),q),att,dec,hold)}
  /** sine with exponential pitch drop */
  function thump(dur,f0,f1,ft,dec,att=.001){const b=buf(dur);let p=0;for(let i=0;i<b.length;i++){const t=i/SR;p+=TAU*(f1+(f0-f1)*Math.exp(-t/ft))/SR;b[i]=Math.sin(p)*(t<att?t/att:Math.exp(-(t-att)/dec))}return b}
  /** decaying sinusoids struck at `at`: [freq,decay,amp] */
  function modes(dst,at,list,g=1,wrap=false){const n0=Math.round(at*SR),N=dst.length;for(const [f,dec,a] of list){if(f>SR*.46)continue;const w=TAU*f/SR,r=Math.exp(-1/(dec*SR)),c=2*r*Math.cos(w),r2=r*r;let y1=0,y2=0;const n=Math.min(Math.ceil(dec*7*SR),wrap?N*3:N-n0);let x=a*g*Math.sin(w),o=n0;for(let i=0;i<n;i++){const y=c*y1-r2*y2+x;x=0;y2=y1;y1=y;if(wrap)dst[o%N]+=y;else dst[o]+=y;o++}}return dst}
  /** object = bank of damped resonators [freq,decay s,amp] driven by an excitation signal; returns the sum */
  function body(exc,list,g=1,out=new Float32Array(exc.length)){for(const [f,dec,a] of list){if(f>SR*.46)continue;const w=TAU*f/SR,r=Math.exp(-1/(dec*SR)),c=2*r*Math.cos(w),r2=r*r,k=a*g*(1-r)*2;let y1=0,y2=0,x1=0,x2=0;for(let i=0;i<exc.length;i++){const x=exc[i],y=c*y1-r2*y2+k*(x-x2);x2=x1;x1=x;y2=y1;y1=y;out[i]+=y}}return out}
  /** random mode list: n modes f0..f1 (log spaced with jitter), decay d0 (low) -> d1 (high) */
  const rmodes=(R,n,f0,f1,d0,d1,slope=.5)=>Array.from({length:n},(_,i)=>{const u=(i+R())/n;return[f0*Math.pow(f1/f0,u),d1+(d0-d1)*(1-u)*(.4+.6*R()),(.35+.65*R())*(1-u*slope)]});
  /** crackle: impulses of a crumpling / rolling process. rate(t) events/s, amplitude power law, each 0.1-1 ms wide */
  function crackle(R,dur,rate,amp=()=>1,{pw=2.2,w=.0006}={}){const b=buf(dur);for(let i=0;i<b.length;i++){const t=i/SR;if(R()<rate(t)/SR){const a=amp(t)*Math.pow(R(),pw)*(R()<.5?-1:1),n=Math.max(1,Math.floor(w*SR*(.3+R()*1.4)));for(let k=0;k<n&&i+k<b.length;k++)b[i+k]+=a*(1-k/n)*(k&1?-.6:1)}}return b}
  const sat=(b,d=1)=>{const k=1/Math.tanh(d);for(let i=0;i<b.length;i++)b[i]=Math.tanh(b[i]*d)*k;return b};
  function fade(b,i=.001,o=.01){const n=b.length,a=Math.min(n,Math.floor(i*SR)),z=Math.min(n,Math.floor(o*SR));for(let k=0;k<a;k++)b[k]*=k/a;for(let k=0;k<z;k++)b[n-1-k]*=k/z;return b}
  function norm(b,p=.89){let m=0,dc=0;for(const v of b)dc+=v;dc/=b.length;for(const v of b){const a=Math.abs(v-dc);if(a>m)m=a}const g=m?p/m:0;for(let i=0;i<b.length;i++)b[i]=(b[i]-dc)*g;return b}
  const peak=b=>{let m=0;for(const v of b){const a=v<0?-v:v;if(a>m)m=a}return m};
  const rms=(b,i0=0,i1=b.length)=>{let s=0;for(let i=i0;i<i1;i++)s+=b[i]*b[i];return Math.sqrt(s/Math.max(1,i1-i0))};
  /** turn a longer texture into a seamless loop of length s (equal-power crossfade of the surplus) */
  function loopify(b,s){const n=Math.floor(s*SR+1e-6),x=b.length-n,o=b.slice(0,n);for(let i=0;i<x;i++){const u=i/x;o[i]=b[i]*Math.sqrt(u)+b[n+i]*Math.sqrt(1-u)}return o}
  /** filter a periodic buffer so that it stays periodic: two passes, second kept */
  function wrapFilt(b,type,f,q){const n=b.length,d=new Float32Array(n*2);d.set(b);d.set(b,n);filt(d,type,f,q);return d.slice(n)}
  /** resample by a factor (cubic) */
  function pitch(b,rate){const n=Math.floor((b.length-3)/rate),o=new Float32Array(Math.max(1,n));for(let i=0;i<n;i++){const x=i*rate,k=x|0,f=x-k,a=b[k?k-1:0],c=b[k],d=b[k+1],e=b[k+2];o[i]=c+.5*f*(d-a+f*(2*a-5*c+4*d-e+f*(3*(c-d)+e-a)))}return o}
  /** compact Schroeder reverb; returns a new longer buffer */
  function verb(b,{dec=.8,wet=.3,tail=dec*1.4,lp=4000,size=1,dry=1}={}){const n=b.length+Math.floor(tail*SR),w=new Float32Array(n);const k=1-Math.exp(-TAU*lp/SR);
    for(const d of [.0297,.0371,.0411,.0437,.0531]){const D=Math.floor(d*size*SR),l=new Float32Array(D),fb=Math.pow(.001,d*size/dec);let p=0,z=0;for(let i=0;i<n;i++){const y=l[p];z+=(y-z)*k;l[p]=(i<b.length?b[i]:0)+z*fb;w[i]+=y*.25;if(++p>=D)p=0}}
    for(const d of [.0051,.0127]){const D=Math.floor(d*SR),l=new Float32Array(D);let p=0;for(let i=0;i<n;i++){const y=l[p],x=w[i]+y*.6;l[p]=x;w[i]=y-x*.6;if(++p>=D)p=0}}
    for(let i=0;i<n;i++)w[i]=(i<b.length?b[i]*dry:0)+w[i]*wet;return fade(w,0,.05)}
  const blep=(t,d)=>{if(t<d){t/=d;return t+t-t*t-1}if(t>1-d){t=(t-1)/d;return t*t+t+t+1}return 0};
  /** subtractive synth note into dst. o: wave saw|sq|tri|sin, det[] cents, a,d,s,r, cut,cutEnv,cutT,q,vib */
  function note(dst,at,f,dur,g=1,o={}){const {wave='saw',det=[0],a=.005,d=.2,s=.6,r=.1,cut=6000,cut1=cut,ct=.2,q=.8,vib=0,slide=0,st=.05,wrap=false}=o;const n=Math.ceil((dur+r)*SR),b=new Float32Array(n);
    for(const c of det){let p=(c*.137+.31)%1;if(p<0)p+=1;const base=f*Math.pow(2,c/1200)/SR;for(let i=0;i<n;i++){const t=i/SR;let dt=base;if(vib)dt*=1+vib*Math.sin(TAU*5.4*t)*Math.min(1,t*3);if(slide)dt*=Math.pow(2,slide*Math.exp(-t/st)/12);p+=dt;if(p>=1)p-=1;
      b[i]+=wave==='saw'?2*p-1-blep(p,dt):wave==='sq'?(p<.5?1:-1)+blep(p,dt)-blep((p+.5)%1,dt):wave==='tri'?4*Math.abs(p-.5)-1:Math.sin(TAU*p)}}
    if(cut<SR*.45||cut1<SR*.45)filt(b,'lp',cut===cut1?cut:t=>cut1+(cut-cut1)*Math.exp(-t/ct),q);
    const L=g/Math.sqrt(det.length);for(let i=0;i<n;i++){const t=i/SR;let e=t<a?t/a:s+(1-s)*Math.exp(-(t-a)/d);if(t>dur)e*=Math.max(0,1-(t-dur)/r);b[i]*=e*L}
    return add(dst,b,at,1,wrap)}
  /** piecewise linear curve [[t,value|array],...] */
  const curve=pts=>t=>{let i=0;while(i<pts.length-1&&t>pts[i+1][0])i++;const a=pts[i],b=pts[Math.min(i+1,pts.length-1)];if(b===a||t<=a[0])return a[1];const u=Math.min(1,(t-a[0])/(b[0]-a[0]));return Array.isArray(a[1])?a[1].map((v,k)=>v+(b[1][k]-v)*u):a[1]+(b[1]-a[1])*u};
  /** smooth random walk -1..1 with a knot every `step` seconds; loop length optional (periodic) */
  function drift(R,step,len=0){const n=len?Math.max(2,Math.round(len/step)):4096,k=new Float32Array(n+3);for(let i=0;i<n;i++)k[i]=R()*2-1;for(let i=0;i<3;i++)k[n+i]=k[i];const s=len?len/n:step;return t=>{const x=(t/s)%n,i=x|0,f=x-i,u=f*f*(3-2*f);return k[i]+(k[i+1]-k[i])*u}}
  /** K-weighted loudness (LUFS scale). win>0: loudest window of that length (momentary), else the whole buffer */
  function loud(b,win=.1){const x=new Float32Array(b);eq(x,'hs',1500,4,.707);filt(x,'hp',38,.5);const n=x.length,w=win?Math.max(1,Math.min(n,Math.floor(win*SR))):n;let s=0,m=0;for(let i=0;i<n;i++){s+=x[i]*x[i];if(i>=w)s-=x[i-w]*x[i-w];if(s>m)m=s}return -.691+10*Math.log10(m/(win?Math.floor(win*SR):n)+1e-12)}
  return{SR,TAU,rng,buf,noise,pink,add,filt,eq,env,gainFn,burst,thump,modes,body,rmodes,crackle,sat,fade,norm,peak,rms,loopify,wrapFilt,pitch,verb,blep,note,curve,drift,loud}}
/* the music instruments use the toolbox directly on the main thread */
export const SR=32000;
export const {rng,buf,noise,add,filt,env,gainFn,burst,thump,modes,sat,fade,norm,loopify,verb,note,curve}=dspKit(SR);
