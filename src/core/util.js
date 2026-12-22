// Shared maths. Angles: yaw 0 looks along +Z, forward = (sin yaw, 0, cos yaw), positive yaw turns towards +X.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const wrap=a=>{a=(a+Math.PI)%TAU;return a<0?a+Math.PI:a-Math.PI};
export const angDamp=(a,b,k,dt)=>a+wrap(b-a)*(1-Math.exp(-k*dt));
export const yawTo=(ax,az,bx,bz)=>Math.atan2(bx-ax,bz-az);
export const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
// deterministic RNG (mulberry32); rng.int(a,b) inclusive, rng.pick(arr), rng.range(a,b), rng.chance(p)
export function makeRng(seed){let a=seed>>>0;const r=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  r.range=(x,y)=>x+(y-x)*r();r.int=(x,y)=>Math.floor(r.range(x,y+1));r.pick=l=>l[Math.floor(r()*l.length)];r.chance=p=>r()<p;return r}
export const hash=(x,y=0,s=0)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export const money=n=>(n<0?'-':'')+'$'+Math.abs(Math.round(n)).toLocaleString('de-DE');
