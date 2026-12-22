// 512² RGBA particle/decal atlas, 4×4 cells, painted with maths (no image file, no canvas readback).
import * as THREE from 'three';
export const CELL={soft:0,smoke1:1,smoke2:2,flame:3,streak:4,star:5,ring:6,splat:7,shard:8,note:9,chunk:10,hole:11,pool:12,scorch:13,skid:14,spray:15};
const h2=(x,y,s)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const vn=(x,y,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);const a=h2(i,j,s),b=h2(i+1,j,s),c=h2(i,j+1,s),d=h2(i+1,j+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const fbm=(x,y,s,o=4)=>{let r=0,a=.5,n=0;for(let i=0;i<o;i++){r+=a*vn(x,y,s+i);n+=a;a*=.5;x*=2.03;y*=2.03}return r/n};
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
// each painter: (u,v in -1..1, r, angle) -> [r,g,b,a] 0..1
const white=a=>[1,1,1,a];
const smoke=s=>(u,v,r)=>{const n=fbm(u*2.1+7,v*2.1+3,s),e=r+(n-.5)*.75,a=ss(.95,.15,e)*ss(1,.8,r);const l=.66+.34*ss(-.8,.7,v*.6+u*.25+(fbm(u*3.4+2,v*3.4,s+9)-.5)*1.7);return[l,l,l,a*(.7+.3*n)]};
const P=[
  (u,v,r)=>white(Math.pow(Math.max(0,1-r),2.1)),
  smoke(11),smoke(47),
  (u,v,r)=>{const n=fbm(u*2.6+1,v*2.6+9,23),e=r+(n-.5)*1.05,a=ss(.85,.25,e)*ss(1,.8,r),h=ss(.8,.05,e);return[.72+.28*h,.4+.6*h,.2+.8*h*h,a]},
  (u,v)=>{const w=Math.pow(Math.max(0,1-Math.abs(u)),2.4),l=ss(1,.35,Math.abs(v));return[1,.75+.25*w,.55+.45*w,w*l]},
  (u,v,r,t)=>{const p=.34+.3*Math.pow(Math.abs(Math.cos(t*3.5+.4)),3)*(1+Math.sin(t*2+1))+.12*Math.pow(Math.abs(Math.sin(t*5.5)),6),a=Math.pow(Math.max(0,1-r/p),.8);return[1,.8+.2*a,.5+.5*a,Math.min(1,a*1.3)]},
  (u,v,r)=>{const d=(r-.84)/.055,i=r<.84?ss(.35,.84,r)*.35:0;return white(r>.98?0:Math.min(1,Math.exp(-d*d)+i))},
  (u,v,r,t)=>{const e=r+.3*Math.sin(t*3+1)*.4+(vn(u*3+4,v*3,5)-.5)*.5;return[.8+.2*v,.8+.2*v,.8+.2*v,ss(.72,.6,e)]},
  (u,v)=>{const a=v+.75,b=.85-v-1.7*Math.abs(u+.15*v);const l=.6+.4*ss(-.2,.6,u+v);return[l,l,l,a>0&&b>0?1:0]},
  (u,v)=>{const x=Math.abs(u)/.94,y=Math.abs(v)/.46;if(x>1||y>1)return[1,1,1,0];const f=x>.9||y>.82?1.12:x>.84||y>.7?.55:Math.hypot(u,v)<.27?(Math.abs(u)<.05||Math.hypot(u,v)>.2?.5:1.1):.86-.12*((Math.floor((u+1)*20)&1));const l=Math.min(1,f*.9);return[l,l,l,1]},
  (u,v,r,t)=>{const p=.55+.22*Math.sin(t*2+.5)+.16*Math.sin(t*5+2);const l=.6+.4*ss(-.5,.5,v+u*.4);return[l,l,l,r<p?1:0]},
  (u,v,r,t)=>{const c=.27+.05*Math.sin(t*3+1),rim=.62+.16*(vn(Math.cos(t)*2+5,Math.sin(t)*2+5,3)-.5)*2;const cr=r<.95&&Math.abs(Math.sin(t*2.5+1.3+Math.sin(r*9)*.12))<.03/(r+.05)?.75*ss(.95,.55,r):0;if(r<c)return[.01,.01,.012,1];const l=.5-.42*ss(rim,c,r)*.6+.15*(v>0?-1:1)*ss(rim,c,r);return r<rim?[l*.85,l*.8,l*.74,.95]:[.05,.05,.05,cr]},
  (u,v,r,t)=>{const e=r+(fbm(Math.cos(t)*1.3+4,Math.sin(t)*1.3+4,77,3)-.5)*.85+(vn(u*5,v*5,8)-.5)*.1;const drop=vn(u*7+30,v*7,61)>.83?ss(.93,.8,r):0;const a=Math.max(ss(.74,.68,e),drop*.9)*ss(1,.94,r),l=.75+.5*ss(.45,.72,e);return[l>1?1:l,l>1?1:l,l>1?1:l,a]},
  (u,v,r,t)=>{const st=fbm(Math.cos(t)*5+9,Math.sin(t)*5+9,31,3),n=fbm(u*4+3,v*4+8,19);const e=r/(.45+.62*st);return[1,1,1,ss(1.05,.1,e)*(.55+.6*n)*ss(1,.85,r)]},
  (u,v)=>{const x=Math.abs(u),g=Math.abs(Math.abs(u)-.33)<.05?.35:1,n=.55+.45*vn(u*9,v*7,4);return white(ss(.98,.8,x)*g*n)},
  (u,v,r)=>{const n=vn(u*8+3,v*8+1,91),m=fbm(u*3,v*3+6,12);return[.85+.15*n,.9+.1*n,1,ss(.9,.05,r+(m-.5)*.6)*(.55+.45*n)]},
];
export function buildAtlas(){const S=512,C=128,d=new Uint8Array(S*S*4);for(let k=0;k<16;k++){const cx=(k%4)*C,cy=(k>>2)*C;for(let j=0;j<C;j++)for(let i=0;i<C;i++){const u=(i+.5)/C*2-1,v=(j+.5)/C*2-1,q=P[k](u,v,Math.hypot(u,v),Math.atan2(v,u)),o=((cy+j)*S+cx+i)*4;const edge=k===CELL.skid?1:i<1||j<1||i>C-2||j>C-2?0:1;d[o]=q[0]*255;d[o+1]=q[1]*255;d[o+2]=q[2]*255;d[o+3]=Math.max(0,Math.min(1,q[3]))*edge*255}}
  const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
