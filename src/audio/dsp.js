// Pure-JS DSP toolbox for the sound effects (no WebAudio needed, so it also runs in Node for analysis).
export const SR=32000;
const TAU=Math.PI*2;
export const rng=seed=>{let a=seed>>>0;const r=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};r.r=(x,y)=>x+(y-x)*r();return r};
export const buf=s=>new Float32Array(Math.ceil(s*SR));
export const noise=(s,R)=>{const b=buf(s);for(let i=0;i<b.length;i++)b[i]=R()*2-1;return b};
/** mix src into dst at time `at` (s); wrap=true for circular (seamless loop) mixing */
export function add(dst,src,at=0,g=1,wrap=false){let o=Math.round(at*SR);const n=dst.length;if(wrap){o=((o%n)+n)%n;for(let i=0;i<src.length;i++){dst[o]+=src[i]*g;if(++o>=n)o=0}}else{const m=Math.min(src.length,n-o);for(let i=Math.max(0,-o);i<m;i++)dst[o+i]+=src[i]*g}return dst}
/** state-variable filter in place. type lp|bp|hp, f number or fn(tSec), q */
export function filt(b,type,f,q=.7){const dyn=typeof f==='function';let g=0,k=1/q,a1=0,a2=0,a3=0,s1=0,s2=0;const set=h=>{g=Math.tan(Math.PI*Math.min(h,SR*.48)/SR);a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2};if(!dyn)set(f);
  for(let i=0;i<b.length;i++){if(dyn&&!(i&15))set(f(i/SR));const v3=b[i]-s2,v1=a1*s1+a2*v3,v2=s2+a2*s1+a3*v3;s1=2*v1-s1;s2=2*v2-s2;b[i]=type==='lp'?v2:type==='bp'?v1*k:b[i]-k*v1-v2}return b}
/** envelope: linear attack then exponential decay (time constant dec) */
export function env(b,att,dec,hold=0){for(let i=0;i<b.length;i++){const t=i/SR;b[i]*=t<att?t/att:t<att+hold?1:Math.exp(-(t-att-hold)/dec)}return b}
export const gainFn=(b,f)=>{for(let i=0;i<b.length;i++)b[i]*=f(i/SR);return b};
/** decaying filtered noise burst; cutoff sweeps f0->f1 with time constant ft */
export function burst(R,{dur=.2,att=.0005,dec=.05,hold=0,type='lp',f0=4000,f1=f0,ft=dec,q=.7}){return env(filt(noise(dur,R),type,f0===f1?f0:t=>f1+(f0-f1)*Math.exp(-t/ft),q),att,dec,hold)}
/** sine with exponential pitch drop */
export function thump(dur,f0,f1,ft,dec,att=.001){const b=buf(dur);let p=0;for(let i=0;i<b.length;i++){const t=i/SR;p+=TAU*(f1+(f0-f1)*Math.exp(-t/ft))/SR;b[i]=Math.sin(p)*(t<att?t/att:Math.exp(-(t-att)/dec))}return b}
/** bank of decaying sinusoids: [freq,decay,amp] */
export function modes(dst,at,list,g=1,wrap=false){const n0=Math.round(at*SR),N=dst.length;for(const [f,dec,a] of list){if(f>SR*.46)continue;const w=TAU*f/SR,r=Math.exp(-1/(dec*SR)),c=2*r*Math.cos(w),r2=r*r;let y1=0,y2=0;const n=Math.min(Math.ceil(dec*7*SR),wrap?N*3:N-n0);let x=a*g*Math.sin(w);let o=n0;for(let i=0;i<n;i++){const y=c*y1-r2*y2+x;x=0;y2=y1;y1=y;if(wrap)dst[o%N]+=y;else dst[o]+=y;o++}}return dst}
export const sat=(b,d=1)=>{const k=1/Math.tanh(d);for(let i=0;i<b.length;i++)b[i]=Math.tanh(b[i]*d)*k;return b};
export function fade(b,i=.001,o=.01){const a=Math.floor(i*SR),z=Math.floor(o*SR),n=b.length;for(let k=0;k<a;k++)b[k]*=k/a;for(let k=0;k<z;k++)b[n-1-k]*=k/z;return b}
export function norm(b,p=.89){let m=0,dc=0;for(const v of b)dc+=v;dc/=b.length;for(const v of b){const a=Math.abs(v-dc);if(a>m)m=a}const g=m?p/m:0;for(let i=0;i<b.length;i++)b[i]=(b[i]-dc)*g;return b}
/** turn a longer noise texture into a seamless loop of length s (equal-power crossfade of the surplus) */
export function loopify(b,s){const n=Math.floor(s*SR),x=b.length-n,o=b.slice(0,n);for(let i=0;i<x;i++){const u=i/x;o[i]=b[i]*Math.sqrt(u)+b[n+i]*Math.sqrt(1-u)}return o}
/** compact Schroeder reverb; returns new longer buffer */
export function verb(b,{dec=.8,wet=.3,tail=dec*1.4,lp=4000,size=1}={}){const n=b.length+Math.floor(tail*SR),w=new Float32Array(n);const k=1-Math.exp(-TAU*lp/SR);
  for(const d of [.0297,.0371,.0411,.0437,.0531]){const D=Math.floor(d*size*SR),l=new Float32Array(D),fb=Math.pow(.001,d*size/dec);let p=0,z=0;for(let i=0;i<n;i++){const y=l[p];z+=(y-z)*k;l[p]=(i<b.length?b[i]:0)+z*fb;w[i]+=y*.25;if(++p>=D)p=0}}
  for(const d of [.0051,.0127]){const D=Math.floor(d*SR),l=new Float32Array(D);let p=0;for(let i=0;i<n;i++){const y=l[p],x=w[i]+y*.6;l[p]=x;w[i]=y-x*.6;if(++p>=D)p=0}}
  for(let i=0;i<n;i++)w[i]=(i<b.length?b[i]:0)+w[i]*wet;return fade(w,0,.05)}
const blep=(t,d)=>{if(t<d){t/=d;return t+t-t*t-1}if(t>1-d){t=(t-1)/d;return t*t+t+t+1}return 0};
/** subtractive synth note into dst. o: wave saw|sq|tri|sin, det[] cents, a,d,s,r, cut,cutEnv,cutT,q,vib */
export function note(dst,at,f,dur,g=1,o={}){const {wave='saw',det=[0],a=.005,d=.2,s=.6,r=.1,cut=6000,cut1=cut,ct=.2,q=.8,vib=0,slide=0,st=.05,wrap=false}=o;const n=Math.ceil((dur+r)*SR),b=new Float32Array(n);
  for(const c of det){let p=(c*.137+.31)%1;if(p<0)p+=1;const base=f*Math.pow(2,c/1200)/SR;for(let i=0;i<n;i++){const t=i/SR;let dt=base;if(vib)dt*=1+vib*Math.sin(TAU*5.4*t)*Math.min(1,t*3);if(slide)dt*=Math.pow(2,slide*Math.exp(-t/st)/12);p+=dt;if(p>=1)p-=1;
    b[i]+=wave==='saw'?2*p-1-blep(p,dt):wave==='sq'?(p<.5?1:-1)+blep(p,dt)-blep((p+.5)%1,dt):wave==='tri'?4*Math.abs(p-.5)-1:Math.sin(TAU*p)}}
  if(cut<SR*.45||cut1<SR*.45)filt(b,'lp',cut===cut1?cut:t=>cut1+(cut-cut1)*Math.exp(-t/ct),q);
  const L=g/Math.sqrt(det.length);for(let i=0;i<n;i++){const t=i/SR;let e=t<a?t/a:s+(1-s)*Math.exp(-(t-a)/d);if(t>dur)e*=Math.max(0,1-(t-dur)/r);b[i]*=e*L}
  return add(dst,b,at,1,wrap)}
/** formant voice. f0(t)->Hz, F(t)->[f1,f2,f3], amp(t); breath 0..1 noise share, rough = jitter */
export function voice(R,dur,f0,F,amp,{breath=.15,rough=.02,tilt=1800}={}){const n=Math.ceil(dur*SR),src=new Float32Array(n);let p=0,j=0;for(let i=0;i<n;i++){const t=i/SR;if(!(i%160))j=(R()*2-1)*rough;const dt=f0(t)*(1+j)/SR;p+=dt;if(p>=1)p-=1;const gl=p<.6?Math.sin(Math.PI*p/.6)**2:0;src[i]=((gl-.3)*2*(1-breath)+(R()*2-1)*breath*(.3+gl))*amp(t)}
  const o=new Float32Array(n);const k=1-Math.exp(-TAU*tilt/SR);let z=0,h=0;for(let i=0;i<n;i++){z+=(src[i]-z)*k;const d=z-h;h=z;src[i]=d*4+src[i]*.12}
  [[0,8,1],[1,10,.7],[2,11,.35]].forEach(([ix,q,g])=>{const b=filt(src.slice(),'bp',t=>F(t)[ix],q);for(let i=0;i<n;i++)o[i]+=b[i]*g});const hi=filt(src,'bp',3600,5);for(let i=0;i<n;i++)o[i]+=hi[i]*.18;return o}
export const curve=pts=>t=>{let i=0;while(i<pts.length-1&&t>pts[i+1][0])i++;const a=pts[i],b=pts[Math.min(i+1,pts.length-1)];if(b===a||t<=a[0])return a[1];const u=Math.min(1,(t-a[0])/(b[0]-a[0]));return Array.isArray(a[1])?a[1].map((v,k)=>v+(b[1][k]-v)*u):a[1]+(b[1]-a[1])*u};
