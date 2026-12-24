// Ground of the new regions: roads (splines with a height profile), junctions, pads and the terrain lattice carved around them.
// One truth for physics and pictures: stream.js draws exactly the lattice and strips that groundHeight() interpolates.
import {natural,ss,SEA,DEEP,CORE,TX,TZ,OX,OZ,TI0,TI1,TJ0,TJ1} from './land.js';
import {clamp,lerp} from '../core/util.js';
export const N=48,SX=TX/N,SZ=TZ/N;                                      // lattice: 48 x 48 cells per tile, 5.25 x 5 m
const M=7.8,LOW=.35;                                                   // lattice points this close to a road stay LOW below it, so no triangle cuts through the asphalt
export const SHOULDER=1.5,FALL=.25,VERGE=.12,VFALL=.34;                // gravel strip beside the carriageway and its slope; grass verge behind a pavement
/** road classes: width, lanes per direction, pavement, speed (m/s), largest slope */
export const ROAD={mw:{w:20,lanes:2,sw:0,spd:23,slope:.05,ease:90},main:{w:16,lanes:2,sw:0,spd:16,slope:.075,ease:60},ave:{w:11,lanes:1,sw:3.6,spd:13,slope:.08,ease:40},st:{w:9.4,lanes:1,sw:3.6,spd:9.5,slope:.09,ease:30},rd:{w:8.4,lanes:1,sw:0,spd:18,slope:.095,ease:45,rural:true},trk:{w:5.6,lanes:1,sw:0,spd:8,slope:.13,ease:25,dirt:true}};
const CS=32,ck=(x,z)=>Math.floor(x/CS)*4096+Math.floor(z/CS);
let segs=[],grid=new Map(),pads=[],polys=[],latt=new Map();
export const state=()=>({segs,pads,polys,grid,latt});
const put=(o,x0,x1,z0,z1)=>{for(let i=Math.floor(x0/CS);i<=Math.floor(x1/CS);i++)for(let j=Math.floor(z0/CS);j<=Math.floor(z1/CS);j++){const k=i*4096+j;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(o)}};
export function resetGround(){segs=[];grid=new Map();pads=[];polys=[];latt=new Map()}

/* ---- splines ---- */
/** centripetal Catmull-Rom through the points; returns [[x,z,index of the control point or -1],…] about `step` metres apart */
export function spline(P,step=10,closed=false){const n=P.length,at=i=>closed?P[(i+n)%n]:P[clamp(i,0,n-1)],out=[];const last=closed?n:n-1;
  for(let i=0;i<last;i++){let a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);if(!closed&&i===0)a=[2*b[0]-c[0],2*b[1]-c[1]];if(!closed&&i===n-2)d=[2*c[0]-b[0],2*c[1]-b[1]];
    const kn=(p,q)=>Math.max(1e-3,Math.sqrt(Math.hypot(p[0]-q[0],p[1]-q[1]))),t1=kn(a,b),t2=t1+kn(b,c),t3=t2+kn(c,d),L=Math.hypot(b[0]-c[0],b[1]-c[1]),m=Math.max(1,Math.round(L/step));
    for(let k=0;k<m;k++){const t=t1+(t2-t1)*k/m,o=[];for(const q of[0,1]){const A1=(t1-t)/t1*a[q]+t/t1*b[q],A2=(t2-t)/(t2-t1)*b[q]+(t-t1)/(t2-t1)*c[q],A3=(t3-t)/(t3-t2)*c[q]+(t-t2)/(t3-t2)*d[q],B1=(t2-t)/t2*A1+t/t2*A2,B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3;o.push((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)}out.push([o[0],o[1],k?-1:i])}}
  const e=closed?P[0]:P[n-1];out.push([e[0],e[1],closed?0:n-1]);return out}

/* ---- points along an edge ---- */
/** index of the segment holding arc length s */
const segAt=(e,s)=>{const c=e.cum;let a=0,b=c.length-2;while(a<b){const m=a+b+1>>1;if(c[m]<=s)a=m;else b=m-1}return a};
/** centre line at arc length s from node a: {x,y,z,dx,dz} with a smoothed direction */
export function along(e,s,out={}){const p=e.pts,k=segAt(e,s),u=(s-e.cum[k])/(e.cum[k+1]-e.cum[k]),i=k*3,j=i+3,c=clamp(u);out.x=p[i]+(p[j]-p[i])*u;out.y=p[i+1]+(p[j+1]-p[i+1])*c;out.z=p[i+2]+(p[j+2]-p[i+2])*u;const T=e.tan;let dx=T[k*2]*(1-c)+T[k*2+2]*c,dz=T[k*2+1]*(1-c)+T[k*2+3]*c;const l=Math.hypot(dx,dz)||1;out.dx=dx/l;out.dz=dz/l;return out}
export function shape(e){const p=e.pts,n=p.length/3;e.cum=[0];for(let i=1;i<n;i++)e.cum.push(e.cum[i-1]+Math.hypot(p[i*3]-p[i*3-3],p[i*3+2]-p[i*3-1]));e.len=e.cum[n-1];e.tan=[];for(let i=0;i<n;i++){const a=Math.max(0,i-1)*3,b=Math.min(n-1,i+1)*3,dx=p[b]-p[a],dz=p[b+2]-p[a+2],l=Math.hypot(dx,dz)||1;e.tan.push(dx/l,dz/l)}return e}

/** Height profile: follow the smoothed ground, keep the slope limit, meet both end heights. e.nat = ground under every point. */
export function profile(e,ya,yb,o){const n=e.cum.length,p=e.pts,C=ROAD[e.cls],nat=e.nat=[],Y=new Float64Array(n),L=e.len,s=e.cum;
  for(let i=0;i<n;i++)nat.push(natural(p[i*3],p[i*3+2]));
  if(o.rise!==undefined){for(let i=0;i<n;i++){const t=s[i]/L,q=ss(e.cut[0],L-e.cut[1],s[i]);Y[i]=lerp(ya,yb,q)+o.rise*Math.sin(Math.PI*clamp((s[i]-e.cut[0])/(L-e.cut[0]-e.cut[1])))**2}}
  else{const min=o.min??SEA+2.8,G=nat.map(h=>Math.max(h,min)+(o.lift||0)),fa=e.cut[0]+3,fb=L-e.cut[1]-3,w=C.ease;
    // over water the profile spans from shore to shore
    for(let i=0;i<n;i++)if(nat[i]<SEA+.4){let a=i,b=i;while(a>0&&nat[a]<SEA+.4)a--;while(b<n-1&&nat[b]<SEA+.4)b++;const u=(s[i]-s[a])/Math.max(1,s[b]-s[a]);G[i]=Math.max(min,lerp(G[a],G[b],u))}
    for(let i=0;i<n;i++){let v=0,q=0;for(let k=0;k<n;k++){const d=Math.abs(s[k]-s[i])/w;if(d<1){const g=(1-d*d)**2;v+=G[k]*g;q+=g}}Y[i]=v/q}
    const fix=i=>s[i]<=fa?ya:s[i]>=fb?yb:null;
    for(let it=0;it<40;it++){for(let i=0;i<n;i++){const f=fix(i);if(f!==null)Y[i]=f}
      for(let i=1;i<n;i++){const m=C.slope*(s[i]-s[i-1]);if(fix(i)===null)Y[i]=clamp(Y[i],Y[i-1]-m,Y[i-1]+m)}for(let i=n-2;i>=0;i--){const m=C.slope*(s[i+1]-s[i]);if(fix(i)===null)Y[i]=clamp(Y[i],Y[i+1]-m,Y[i+1]+m)}
      if(it<30&&n>4){const Z=Y.slice();for(let i=1;i<n-1;i++)if(fix(i)===null)Y[i]=Z[i]*.5+(Z[i-1]+Z[i+1])*.25}}}
  for(let i=0;i<n;i++)p[i*3+1]=Y[i];
  e.deck=[];for(let i=0;i<n-1;i++){const lo=Math.min(natural((p[i*3]+p[i*3+3])/2,(p[i*3+2]+p[i*3+5])/2),nat[i],nat[i+1]),y=(Y[i]+Y[i+1])/2;e.deck.push(!o.causeway&&s[i+1]>e.cut[0]&&s[i]<L-e.cut[1]&&(lo<SEA+.2||y-lo>(C.lanes>1?8:13)))}
  for(let i=1;i<n-2;i++)if(!e.deck[i]&&e.deck[i-1]&&e.deck[i+1])e.deck[i]=true}

export function addEdge(e){const p=e.pts,hw=e.w/2;for(let k=0;k<e.cum.length-1;k++){const i=k*3,sg={t:0,e,k,ax:p[i],ay:p[i+1],az:p[i+2],bx:p[i+3],by:p[i+4],bz:p[i+5],hw,sw:e.sw,deck:e.deck[k]};sg.dx=sg.bx-sg.ax;sg.dz=sg.bz-sg.az;sg.l2=sg.dx*sg.dx+sg.dz*sg.dz||1;segs.push(sg);const r=hw+e.sw+48;put(sg,Math.min(sg.ax,sg.bx)-r,Math.max(sg.ax,sg.bx)+r,Math.min(sg.az,sg.bz)-r,Math.max(sg.az,sg.bz)+r)}}
/** convex junction surface; o.sw: raised pavement corners */
export function addPoly(P,y,o={}){let ar=0;for(let i=0,j=P.length-1;i<P.length;j=i++)ar+=P[j][0]*P[i][1]-P[i][0]*P[j][1];if(ar<0)P=[...P].reverse();let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const[x,z]of P){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}const q={t:1,P,y,x0,x1,z0,z1,...o};polys.push(q);put(q,x0-48,x1+48,z0-48,z1+48);return q}
/** flat rectangular area: {x,z,hx,hz,yaw,y,wall,deck,kind…} */
export function addPad(o){const p={yaw:0,t:2,...o};p.c=Math.cos(p.yaw);p.s=Math.sin(p.yaw);if(p.y===undefined){let v=0;for(const u of[-1,0,1])for(const w of[-1,0,1])v+=natural(p.x+u*p.hx*.8*p.c+w*p.hz*.8*p.s,p.z-u*p.hx*.8*p.s+w*p.hz*.8*p.c);p.y=Math.max(SEA+2.6,v/9)}
  const ex=Math.abs(p.hx*p.c)+Math.abs(p.hz*p.s)+48,ez=Math.abs(p.hx*p.s)+Math.abs(p.hz*p.c)+48;pads.push(p);put(p,p.x-ex,p.x+ex,p.z-ez,p.z+ez);return p}
/** Path, drive or forecourt with its own heights: {x,z,yaw,hu,len,y0,surf}. (x,z) = middle of the end at the house, v runs along the yaw to the road. The height grid is made when it is first needed. */
export function addPatch(o){const p={t:3,c:Math.cos(o.yaw),s:Math.sin(o.yaw),g:null,...o};p.nu=Math.max(1,Math.round(p.hu*2/2.6));p.nv=Math.max(1,Math.round(p.len/1.6));let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const u of[-p.hu,p.hu])for(const v of[0,p.len]){const x=p.x+u*p.c+v*p.s,z=p.z-u*p.s+v*p.c;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}p.x0=x0;p.x1=x1;p.z0=z0;p.z1=z1;put(p,x0,x1,z0,z1);return p}
/** heights of a patch, (nu+1) x (nv+1), never below the lattice */
export function patchGrid(p){if(p.g||p.busy)return p.g;p.busy=true;const g=new Float32Array((p.nu+1)*(p.nv+1)),W=(u,v)=>[p.x+u*p.c+v*p.s,p.z-u*p.s+v*p.c],l={};
  for(let i=0;i<=p.nu;i++){const u=-p.hu+2*p.hu*i/p.nu,e=W(u,p.len+.3),q=surfaceAt(e[0],e[1],false,l),ye=q?q.y:latticeHeight(e[0],e[1])+.05;for(let j=0;j<=p.nv;j++){const t=j/p.nv,a=W(u,p.len*t);g[j*(p.nu+1)+i]=j===p.nv?ye-.01:Math.max(latticeHeight(a[0],a[1])+.07,p.y0+(ye-p.y0)*t)}}p.busy=false;return p.g=g}
function patchY(p,x,z){const dx=x-p.x,dz=z-p.z,u=dx*p.c-dz*p.s,v=dx*p.s+dz*p.c;if(u<-p.hu||u>p.hu||v<0||v>p.len)return null;const g=patchGrid(p);if(!g)return null;const a=(u+p.hu)/(2*p.hu)*p.nu,b=v/p.len*p.nv,i=Math.min(p.nu-1,a|0),j=Math.min(p.nv-1,b|0),f=a-i,h=b-j,k=j*(p.nu+1)+i,m=k+p.nu+1;return f>h?g[k]+(g[k+1]-g[k])*f+(g[m+1]-g[k+1])*h:g[k]+(g[m]-g[k])*h+(g[m+1]-g[m])*f}
/** distance outside the pad's edge (negative inside) */
export const polyDist=(q,x,z)=>polyD(q,x,z);
export const padD=(p,x,z)=>{const dx=x-p.x,dz=z-p.z,a=Math.abs(dx*p.c-dz*p.s)-p.hx,b=Math.abs(dx*p.s+dz*p.c)-p.hz;return a>0&&b>0?Math.hypot(a,b):Math.max(a,b)};
const polyD=(q,x,z)=>{const P=q.P;let d=1e18,inn=true;for(let i=0,j=P.length-1;i<P.length;j=i++){const ax=P[j][0],az=P[j][1],ex=P[i][0]-ax,ez=P[i][1]-az,wx=x-ax,wz=z-az,t=clamp((wx*ex+wz*ez)/(ex*ex+ez*ez||1)),bx=wx-ex*t,bz=wz-ez*t;d=Math.min(d,bx*bx+bz*bz);if(ex*wz-ez*wx<0)inn=false}return inn?-Math.sqrt(d):Math.sqrt(d)};

/* ---- lattice ---- */
/** ground after cutting and filling for roads and pads */
export function carved(x,z,nat){const h0=nat===undefined?natural(x,z):nat,l=grid.get(ck(x,z));if(!l)return h0;let wn=1,ws=0,ts=0,lim=1e9;
  const use=(d,y,soft)=>{const t=y-LOW;if(d<M)lim=Math.min(lim,t);const B=soft??clamp(9+Math.abs(t-h0)*1.7,9,40);const w=1-ss(M,M+B,d);if(w<=0)return;wn*=1-w;const q=w*w;ws+=q;ts+=q*t};
  for(const o of l){if(o.t===3)continue;if(o.t===0){const t=clamp(((x-o.ax)*o.dx+(z-o.az)*o.dz)/o.l2),d=Math.hypot(o.ax+o.dx*t-x,o.az+o.dz*t-z)-o.hw-o.sw,y=o.ay+(o.by-o.ay)*t;if(o.deck){if(d<M)lim=Math.min(lim,y-1.6)}else use(d,y)}
    else if(o.t===1){if(!o.deck)use(polyD(o,x,z),o.y)}else if(o.deck){if(padD(o,x,z)<M)lim=Math.min(lim,o.y-1.2)}else if(o.wall){const d=padD(o,x,z);if(d<0){wn=0;ws+=1;ts+=o.y-LOW}if(d<M)lim=Math.min(lim,o.y-LOW)}else use(padD(o,x,z),o.y,o.soft)}
  let h=ws>0?h0*wn+(1-wn)*ts/ws:h0;return h>lim?lim:h}
/** cached lattice of one tile, (N+1)² heights, filled on demand */
export function lattice(i,j){const k=(i+32)*64+j+32;let a=latt.get(k);if(!a){a=new Float32Array((N+1)*(N+1)).fill(NaN);latt.set(k,a)}return a}
export const lat=(a,ti,tj,i,j)=>{const q=j*(N+1)+i;let v=a[q];if(v!==v)v=a[q]=carved(OX+ti*TX+i*SX,OZ+tj*TZ+j*SZ);return v};
export function trimLattice(keep){for(const k of latt.keys())if(!keep((k>>6)-32,(k&63)-32))latt.delete(k)}
/** natural + carved ground without road surfaces, interpolated on the triangles that are drawn (diagonal from corner 0,0 to 1,1) */
export function latticeHeight(x,z){const fx=(x-OX)/SX,fz=(z-OZ)/SZ,gi=Math.floor(fx),gj=Math.floor(fz),ti=Math.floor(gi/N),tj=Math.floor(gj/N);if(ti<TI0||ti>TI1||tj<TJ0||tj>TJ1)return DEEP;
  const a=lattice(ti,tj),i=gi-ti*N,j=gj-tj*N,u=fx-gi,v=fz-gj,h00=lat(a,ti,tj,i,j),h11=lat(a,ti,tj,i+1,j+1);if(u>v){const h=lat(a,ti,tj,i+1,j);return h00+(h-h00)*u+(h11-h)*v}const h=lat(a,ti,tj,i,j+1);return h00+(h-h00)*v+(h11-h)*u}

/** beyond the end of a segment: true only in the gap on the outer side of a bend, where no neighbour segment covers the point */
function wedge(o,d,x,z){const p=o.e.pts,k=o.k+d;if(k<0||k>o.e.cum.length-2)return true;const i=k*3,dx=p[i+3]-p[i],dz=p[i+5]-p[i+2],u=((x-p[i])*dx+(z-p[i+2])*dz)/(dx*dx+dz*dz);return d<0?u>=1:u<=0}
/** Built surface at (x,z): fills out={y,type,o,deck}; returns null when there is none. low: ignore bridge decks. */
const PADS={gravel:'dirt',plaza:'sidewalk',quay:'sidewalk',yard:'sidewalk',apron:'sidewalk'};
export function surfaceAt(x,z,low=false,out={}){const l=grid.get(ck(x,z));if(!l)return null;let y=-1e9;
  for(const o of l){if(low&&o.deck)continue;if(o.t===3){if(x<o.x0||x>o.x1||z<o.z0||z>o.z1)continue;const h=patchY(o,x,z);if(h!==null&&h>y){y=h;out.type=o.surf;out.o=o;out.deck=out.road=false}continue}
    if(o.t===0){const w=o.hw+o.sw,t=((x-o.ax)*o.dx+(z-o.az)*o.dz)/o.l2;if((t<0||t>1)&&!wedge(o,t<0?-1:1,x,z))continue;const c=clamp(t),d=Math.hypot(o.ax+o.dx*c-x,o.az+o.dz*c-z),r=d-w;if(r>SHOULDER+.2)continue;const s=o.e.cum[o.k]+(o.e.cum[o.k+1]-o.e.cum[o.k])*c;if(s<o.e.cut[0]-.05||s>o.e.len-o.e.cut[1]+.05)continue;
      let h=o.ay+(o.by-o.ay)*c,ty=o.e.dirt?'dirt':'asphalt';if(r>0){if(o.deck)continue;h+=o.sw?VERGE-r*VFALL:-.02-r*FALL;ty=o.sw?'grass':'dirt'}else if(o.sw&&d>o.hw){h+=.14;ty='sidewalk'}if(h>y){y=h;out.type=ty;out.o=o;out.deck=o.deck;out.road=r<=0&&d<=o.hw}}
    else if(o.t===1){const S=SHOULDER+.2;if(x<o.x0-S||x>o.x1+S||z<o.z0-S||z>o.z1+S)continue;const r=polyD(o,x,z);if(r>S)continue;const h=r>0?o.y+(o.up?VERGE-r*VFALL:-.02-r*FALL):o.y+(o.up||0);if(h>y){y=h;out.type=r>0?'dirt':o.up?'sidewalk':o.dirt?'dirt':'asphalt';out.o=o;out.deck=!!o.deck;out.road=!o.up&&r<=0}}
    else{const r=padD(o,x,z);if(r>(o.wall||o.deck?0:SHOULDER+.2))continue;const h=r>0?o.y-.02-r*FALL:o.y;if(h>y){y=h;out.type=r>0?'dirt':o.surf||PADS[o.kind]||'asphalt';out.o=o;out.deck=!!o.deck;out.road=false}}}
  if(y<-1e8)return null;out.y=y;return out}
/** free distance (up to 40 m) to the next road, crossing, paved area or garden path */
export function clearance(x,z){const l=grid.get(ck(x,z));let m=40;if(!l)return m;for(const o of l){let d;if(o.t===0){const t=clamp(((x-o.ax)*o.dx+(z-o.az)*o.dz)/o.l2);d=Math.hypot(o.ax+o.dx*t-x,o.az+o.dz*t-z)-o.hw-o.sw}else if(o.t===1){if(x<o.x0-m||x>o.x1+m||z<o.z0-m||z>o.z1+m)continue;d=polyD(o,x,z)}else if(o.t===2)d=padD(o,x,z);else{const a=x-o.x,b=z-o.z,u=Math.abs(a*o.c-b*o.s)-o.hu,v=a*o.s+b*o.c;d=Math.max(u,-v,v-o.len)}if(d<m)m=d}return m}
const tmp={};
/** standable ground of the new regions; low: without bridge decks */
export function groundHeight(x,z,low=false){const s=surfaceAt(x,z,low,tmp),y=s?s.y:-1e9,h=latticeHeight(x,z);return h>y?h:y}
/** only bridge decks and quays reach into the old city */
export function deckOver(x,z){const s=surfaceAt(x,z,false,tmp);return s?s.y:-1e9}
