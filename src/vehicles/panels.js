// Cuts bonnet, bumpers and boot lid (or tailgate) out of a body so that they can swing, hang and come off, and builds what sits behind them.
// Triangles of a part stay in the body and carry slot + 32 * part; the shader drops them while the part is drawn on its own.
import * as THREE from 'three';
import {Build} from './parts.js';
/** part numbers in the vertex tag. 1 and 2 are the doors (see splitDoors), 7 = wing mirrors (side by the sign of x) */
export const PART={doorL:1,doorR:2,hood:3,bumperF:4,bumperR:5,boot:6,mirror:7},TAG=32;
const WHITE=[1568/2048,1056/2048],KEEP=new Set([3,13]);   // wheels and wipers never belong to a panel
const cutPoly=(poly,f)=>{const o=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=f(a),db=f(b);if(da>=0)o.push(a);if(da>=0!==db>=0){const u=da/(da-db);o.push(a.map((v,q)=>v+(b[q]-v)*u))}}return o};
/** which pane a glass triangle belongs to: 0 windscreen 1 rear 2 left 3 right 4 left behind the door 5 right behind the door 6 roof. Written into the green channel (x36) */
function pane(a,b,c,z0){const e=[0,1,2].map(k=>b[k]-a[k]),f=[0,1,2].map(k=>c[k]-a[k]),nx=e[1]*f[2]-e[2]*f[1],ny=e[2]*f[0]-e[0]*f[2],nz=e[0]*f[1]-e[1]*f[0],l=Math.hypot(nx,ny,nz)||1,z=(a[2]+b[2]+c[2])/3,x=a[0]+b[0]+c[0];if(ny>.9*l)return 6;if(Math.abs(nx)>.58*l)return(z>z0-.06?2:4)+(x>0?0:1);return nz>0?0:1}
/** halves every long edge of painted, trim and glass triangles, so that sheet metal has enough points to bend. z0 = rear end of the front door */
export function tessellate(geo,z0=0,L=.27){const A=geo.attributes,p=A.position.array,n=A.normal.array,t=A.uv.array,c=A.vcol.array,ix=geo.index.array,B=new Build(),V=[];
  const get=j=>V[j]||(V[j]=[p[j*3],p[j*3+1],p[j*3+2],n[j*4],n[j*4+1],n[j*4+2],t[j*2],t[j*2+1],c[j*4],c[j*4+1],c[j*4+2],c[j*4+3]]);
  const id=new Map(),mid=new Map(),nu=a=>{const l=Math.hypot(a[3],a[4],a[5])||1;return B.v(a[0],a[1],a[2],a[3]/l,a[4]/l,a[5]/l,a[6],a[7],a[8],a[9],a[10],a[11])},W=[];
  const base=(j,pn)=>{const k=j*8+pn;let i=id.get(k);if(i===undefined){const q=pn<7?get(j).slice():get(j);if(pn<7)q[9]=pn*36;i=nu(q);W[i]=q;id.set(k,i)}return i};
  const half=(a,b)=>{const k=a<b?a*4194304+b:b*4194304+a;let i=mid.get(k);if(i===undefined){const u=W[a],v=W[b],m=u.map((x,q)=>q===11?x:(x+v[q])/2);i=nu(m);W[i]=m;mid.set(k,i)}return i};
  const len=(a,b)=>Math.hypot(W[a][0]-W[b][0],W[a][1]-W[b][1],W[a][2]-W[b][2]);
  const put=(a,b,d,k)=>{if(k<4){const x=len(a,b)>L,y=len(b,d)>L,z=len(d,a)>L;if(x&&y&&z){const e=half(a,b),f=half(b,d),g=half(d,a);put(a,e,g,k+1);put(e,b,f,k+1);put(g,f,d,k+1);put(e,f,g,k+1);return}
      if(x&&y){const e=half(a,b),f=half(b,d);put(e,b,f,k+1);put(a,e,f,k+1);put(a,f,d,k+1);return}if(y&&z){put(b,d,a,k);return}if(z&&x){put(d,a,b,k);return}
      if(x){const e=half(a,b);put(a,e,d,k+1);put(e,b,d,k+1);return}if(y){put(b,d,a,k);return}if(z){put(d,a,b,k);return}}B.i.push(a,b,d)};
  for(let i=0;i<ix.length;i+=3){const g=c[ix[i]*4+3]===1?pane(get(ix[i]),get(ix[i+1]),get(ix[i+2]),z0):7;put(base(ix[i],g),base(ix[i+1],g),base(ix[i+2],g),0)}return B.geo()}
/** joins vertices that are equal in every attribute: clipping leaves three of its own for each triangle, which triples the vertex work */
export function weld(g){const A=g.attributes,P=A.position.array,N=A.normal.array,T=A.uv.array,C=A.vcol.array,n=A.position.count,ix=g.index.array;let cap=1;while(cap<n*2)cap<<=1;const tab=new Int32Array(cap).fill(-1),to=new Int32Array(n),from=new Int32Array(n);let m=0;
  const q=new Int32Array(n*7);for(let i=0;i<n;i++){const o=i*7;q[o]=Math.round(P[i*3]*2e4);q[o+1]=Math.round(P[i*3+1]*2e4);q[o+2]=Math.round(P[i*3+2]*2e4);q[o+3]=(N[i*4]&255)|(N[i*4+1]&255)<<8|(N[i*4+2]&255)<<16;q[o+4]=Math.round(T[i*2]*65536);q[o+5]=Math.round(T[i*2+1]*65536);q[o+6]=C[i*4]|C[i*4+1]<<8|C[i*4+2]<<16|C[i*4+3]<<24;
    let h=0;for(let k=0;k<7;k++)h=Math.imul(h^q[o+k],0x9E3779B1)^(h>>>15);h=(h^h>>>13)&(cap-1);for(;;){const j=tab[h];if(j<0){tab[h]=i;to[i]=m;from[m++]=i;break}let eq=true;for(let k=0;k<7;k++)if(q[j*7+k]!==q[o+k]){eq=false;break}if(eq){to[i]=to[j];break}h=(h+1)&(cap-1)}}
  const pick=(a,s)=>{const o=new a.constructor(m*s);for(let i=0;i<m;i++)for(let k=0;k<s;k++)o[i*s+k]=a[from[i]*s+k];return o},r=new THREE.BufferGeometry();for(const [k,s,nm] of [['position',3],['normal',4,true],['uv',2],['vcol',4,true]])r.setAttribute(k,new THREE.BufferAttribute(pick(A[k].array,s),s,!!nm));const I=new Uint32Array(ix.length);for(let i=0;i<I.length;i++)I[i]=to[ix[i]];r.setIndex(new THREE.BufferAttribute(I,1));return r}
/** highest surface at (x,z) from a 3 cm raster: many look-ups for the price of one pass over the mesh */
function topMap(geo,m){const S=.03,x0=m.min[0],z0=m.min[2],nx=Math.ceil((m.max[0]-x0)/S)+1,nz=Math.ceil((m.max[2]-z0)/S)+1,Y=new Float32Array(nx*nz).fill(-1e9),p=geo.attributes.position.array,ix=geo.index.array;
  for(let i=0;i<ix.length;i+=3){const A=ix[i]*3,B=ix[i+1]*3,C=ix[i+2]*3,ax=p[A],az=p[A+2],bx=p[B],bz=p[B+2],cx=p[C],cz=p[C+2],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;const i0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-x0)/S)),i1=Math.min(nx-1,Math.floor((Math.max(ax,bx,cx)-x0)/S)),k0=Math.max(0,Math.ceil((Math.min(az,bz,cz)-z0)/S)),k1=Math.min(nz-1,Math.floor((Math.max(az,bz,cz)-z0)/S));
    for(let k=k0;k<=k1;k++)for(let e=i0;e<=i1;e++){const x=x0+e*S,z=z0+k*S,u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u<-.001||v<-.001||u+v>1.001)continue;const y=u*p[A+1]+v*p[B+1]+(1-u-v)*p[C+1];if(y>Y[k*nx+e])Y[k*nx+e]=y}}
  return(x,z)=>{const e=Math.round((x-x0)/S),k=Math.round((z-z0)/S);if(e<0||k<0||e>=nx||k>=nz)return null;const y=Y[k*nx+e];return y<-1e8?null:y}}
/** closed tube along x, y or z */
function tube(B,ax,[x,y,z],r,l,col,slot=12,n=10){const P=(k,e,q=r)=>{const a=k/n*Math.PI*2,u=Math.cos(a)*q,v=Math.sin(a)*q;return ax==='x'?[x+e,y+u,z+v]:ax==='y'?[x+v,y+e,z+u]:[x+u,y+v,z+e]};for(let k=0;k<n;k++){B.quad([P(k,-l/2),P(k+1,-l/2),P(k+1,l/2),P(k,l/2)],col,slot);for(const s of [1,-1]){const a=P(k,s*l/2),b=P(k+1,s*l/2),c=P(0,s*l/2,0);B.quad(s>0?[a,b,c,c]:[b,a,c,c],col,slot)}}}
const both=(B,P,col,slot)=>{B.quad(P,col,slot);B.quad([...P].reverse(),col,slot)};
/** engine bay: inner wings, bulkhead, radiator, and an engine with covers, intake, belts, battery and hoses */
function engineBay(x,z0,z1,y0,y1,big){const B=new Build(),K=[16,16,17],P=[95,95,95],h=y1-y0,l=z1-z0,cz=(z0+z1)/2;
  both(B,[[-x,y0,z0],[x,y0,z0],[x,y1-.03,z0],[-x,y1-.03,z0]],[26,26,27],12);both(B,[[-x,y0,z0],[x,y0,z0],[x,y0,z1],[-x,y0,z1]],[9,9,9],12);for(const s of [-1,1]){both(B,[[s*x,y0,z0],[s*x,y0,z1],[s*x,y1-.05,z1],[s*x,y1-.03,z0]],P,0);B.box(s*x*.86-.07,s*x*.86+.07,y0,y1-.09,z0+l*.3-.08,z0+l*.3+.08,[60,60,62],12,{tx:.8,tz:.8})}
  // radiator with fan shroud
  B.box(-x*.82,x*.82,y0+.02,y1-.09,z1-.09,z1-.03,[18,18,19],12);B.box(-x*.74,x*.74,y1-.1,y1-.065,z1-.1,z1-.02,[70,71,73],12);for(let k=-9;k<10;k++)B.box(k*x*.082-.004,k*x*.082+.004,y0+.05,y1-.11,z1-.03,z1-.026,[54,55,57],12);tube(B,'z',[0,(y0+y1)/2-.03,z1-.11],Math.min(h*.36,x*.42),.04,[24,24,25],12,14);
  // engine
  const w=Math.min(.34,x*.5)*(big?1.12:1),e0=z0+.1,e1=z1-.24,top=y1-.1;B.box(-w*.62,w*.62,y0+.03,top-.12,e0,e1,[64,62,60],12);
  if(big){for(const s of [-1,1]){B.box(s*w*.72-.09,s*w*.72+.09,top-.2,top-.06,e0+.02,e1-.02,[128,24,20],12,{tx:.8});for(let k=0;k<4;k++){const z=e0+.07+k*(e1-e0-.14)/3;tube(B,'x',[s*w*.36,top-.05,z],.022,w*.62,[165,167,170],12,8);B.box(s*w*.72-.014,s*w*.72+.014,top-.06,top-.035,z-.014,z+.014,K,12)}}B.box(-w*.3,w*.3,top-.1,top-.02,e0+.04,e1-.05,[150,152,155],12,{tx:.85,tz:.95});tube(B,'y',[0,top,(e0+e1)/2],.12,.05,[34,34,36],12,16)}
  else{B.box(-w*.55,w*.35,top-.12,top-.01,e0+.02,e1-.02,[38,39,41],12,{tx:.88,tz:.97});for(let k=0;k<4;k++){const z=e0+.07+k*(e1-e0-.14)/3;tube(B,'x',[w*.62,top-.07,z],.024,w*.6,[140,142,146],12,8);B.box(-w*.2,-w*.05,top-.011,top+.006,z-.03,z+.03,[120,30,26],12)}tube(B,'y',[-w*.35,top+.005,e0+.07],.03,.03,[190,160,30],12,10)}
  tube(B,'z',[-w*.2,y0+h*.35,e1+.03],.07,.03,[110,111,114],12,12);tube(B,'z',[w*.28,y0+h*.55,e1+.03],.045,.03,[110,111,114],12,10);tube(B,'x',[w*.1,top-.1,z1-.14],.026,x*.8,[12,12,13]);tube(B,'z',[x*.46,top-.12,z1-.25],.026,.24,[12,12,13]);
  // battery, air box, coolant tank, fluid cap
  const q=x*.66;B.box(q-.09,q+.09,y0+.1,top-.07,z0+.05,z0+.24,[14,14,15],12);B.box(q-.09,q+.09,top-.07,top-.05,z0+.05,z0+.24,[40,60,120],12);for(const s of [-1,1])tube(B,'y',[q+s*.05,top-.04,z0+.09],.012,.03,s>0?[170,30,24]:[160,162,165],12,8);
  B.box(-q-.1,-q+.1,y0+.12,top-.04,z0+.06,z0+.3,[20,20,21],12,{tx:.9,tz:.9});B.box(-q-.07,-q+.07,y0+.1,top-.1,z1-.32,z1-.18,[205,208,205],12,{tx:.9});tube(B,'y',[-q,top-.085,z1-.25],.03,.03,[20,20,22]);tube(B,'y',[q,top-.09,z1-.24],.045,.06,[30,70,150]);return B.geo()}
/** crash beam on two crush cans with a dark carrier behind it */
function beam(x,y0,y1,z,s,rear){const B=new Build(),ym=(y0+y1)/2+.04,Z=(a,b)=>s>0?[z-b,z-a]:[z+a,z+b];both(B,[[-x*.74,y0,z-s*.3],[x*.74,y0,z-s*.3],[x*.74,y1+.02,z-s*.3],[-x*.74,y1+.02,z-s*.3]],[11,11,12],12);both(B,[[-x*.74,y1,z-s*.02],[x*.74,y1,z-s*.02],[x*.74,y1,z-s*.3],[-x*.74,y1,z-s*.3]],[14,14,15],12);
  for(let k=-4;k<4;k++)B.box(k*x*.185,(k+1)*x*.185,ym-.045,ym+.045,...Z(.1+Math.abs(k+.5)*.007,.15+Math.abs(k+.5)*.007),[74,76,79],12);   // eight pieces, so that it can fold
  for(const e of [-1,1]){B.box(e*x*.52-.05,e*x*.52+.05,ym-.05,ym+.05,...Z(.13,.3),[96,98,101],12);B.box(e*x*.69-.02,e*x*.69+.02,y0+.1,y1-.05,...Z(.2,.3),[30,30,31],12)}
  if(rear){tube(B,'x',[x*.1,y0+.05,z+.24],.075,x*.7,[96,92,88],12,12)}else{B.box(-x*.5,x*.5,y0+.03,ym-.08,...Z(.2,.24),[34,35,37],12);for(let k=-6;k<7;k++)B.box(k*x*.078-.003,k*x*.078+.003,y0+.04,ym-.09,...Z(.19,.2),[78,79,82],12);tube(B,'z',[x*.62,y0+.07,z-.18],.04,.05,[24,24,25],12,12)}return B.geo()}
/** boot: carpeted tub with side trim and the back of the rear seat */
function trunk(x,z0,z1,y0,y1){const B=new Build(),C=[30,30,32];both(B,[[-x,y0,z0],[x,y0,z0],[x,y0,z1],[-x,y0,z1]],[24,24,25],12);both(B,[[-x,y0,z1],[x,y0,z1],[x,y1,z1],[-x,y1,z1]],C,12);both(B,[[-x,y0,z0],[x,y0,z0],[x,y0+.1,z0],[-x,y0+.1,z0]],[90,90,90],0);for(const s of [-1,1])both(B,[[s*x,y0,z0],[s*x,y0,z1],[s*x,y1,z1],[s*x,y0+(y1-y0)*.75,z0]],C,12);
  B.box(-.24,.02,y0,y0+.13,z0+.12,z0+.42,[92,20,18],12,{tx:.94});B.box(-.13,-.09,y0+.13,y0+.16,z0+.17,z0+.37,[20,20,20],12);B.box(.16,.42,y0,y0+.2,z1-.32,z1-.06,[24,44,30],12);return B.geo()}
/**
 * Returns {geo, parts:{hood,bumperF,bumperR,boot}}; a part = {geo, hinge:[y,z] of its axis along x, c: centre, h: half size, bay: geometry behind it}
 * m = body measures, id = body name, V8 decides on the engine
 */
export function splitPanels(geo,m,id,{v8=false}={}){const A=geo.attributes,p=A.position.array,n=A.normal.array,t=A.uv.array,c=A.vcol.array,ix=geo.index.array,nt=ix.length/3,hw=m.max[0],H=m.max[1]-m.min[1];
  const vert=j=>[p[j*3],p[j*3+1],p[j*3+2],n[j*4],n[j*4+1],n[j*4+2],t[j*2],t[j*2+1],c[j*4],c[j*4+1],c[j*4+2],c[j*4+3]],top=topMap(geo,m);
  const lerp=(a,b,t)=>a+(b-a)*t,cl=t=>t<0?0:t>1?1:t,specs=[];
  /** length and width of a lid that starts at z0 and runs in direction s until the surface falls away */
  const lidAt=(z0,s)=>{let y=top(0,z0),z=z0;if(y===null)return null;for(let k=0;k<70;k++){const q=top(0,z+s*.03);if(q===null||q<y-.034||q>y+.05)break;y=q;z+=s*.03}const len=Math.abs(z-z0);if(len<.3)return null;const xs=[];
    for(let i=0;i<7;i++){const w=z0+s*len*(.04+.92*i/6);let q=top(.02,w),x=.05;for(;x<hw*.88;x+=.03){const e=top(x,w);if(e===null||e<q-.024||e>q+.04)break;q=e}xs.push(Math.max(hw*.45,x-.035))}const a=Math.min(xs[0],xs[1],xs[2]),b=Math.min(xs[4],xs[5],xs[6]);return{z0,z1:z,x:v=>lerp(a,b,cl((v-z0)/(z-z0))),wide:Math.max(a,b),y0:top(0,z0),y1:y}};
  const lid=(z0,s)=>{let b=null;for(let e=0;e<7;e++){const q=lidAt(z0+s*e*.03,s);if(q&&(!b||Math.abs(q.z1-q.z0)>Math.abs(b.z1-b.z0)+.08))b=q}return b};   // skips the gap and the wipers in front of the screen
  const heavy=['truck','bus','firetruck'].includes(id),fz=m.max[2],rz=m.min[2],hy=m.head?m.head[1]:m.min[1]+H*.4,ty=m.tail?m.tail[1]:m.min[1]+H*.45;
  // bumpers
  const yf=Math.min(hy-.1,m.min[1]+(heavy?.62:.56)),yr=Math.min(ty-.09,m.min[1]+(heavy?.5:.56)),zf=Math.min(m.wz1+m.wheelR+.07,fz-.13),zr=Math.max(m.wz0-m.wheelR-.07,rz+.13);
  if(yf>m.min[1]+.14&&fz-zf>.1)specs.push({k:'bumperF',f:[v=>v[2]-zf,v=>yf-v[1]],ok:()=>true});
  if(yr>m.min[1]+.14&&zr-rz>.1)specs.push({k:'bumperR',f:[v=>zr-v[2],v=>yr-v[1]],ok:()=>true});
  // bonnet
  let hood=null;if(m.ws&&!heavy){const zb=(m.ws.d-m.ws.n[0]*m.ws.y[0])/m.ws.n[1]+.07;hood=lid(zb,1);if(hood)specs.push({k:'hood',f:[v=>v[2]-hood.z0,v=>hood.z1-v[2],v=>hood.x(v[2])-Math.abs(v[0])],ok:T=>T[0][4]+T[1][4]+T[2][4]>110&&Math.min(...T.map(v=>v[1]))>Math.min(hood.y0,hood.y1)-.2})}
  // boot lid behind a rear window, otherwise a tailgate in the rear face
  let boot=null,gate=null;if(!heavy&&!['pickup','monster','offroad'].includes(id)){let gy=9,gz=null;for(let i=0;i<nt;i++){const T=[0,1,2].map(k=>vert(ix[i*3+k]));if((T[0][11]&31)!==1)continue;if(T[0][5]+T[1][5]+T[2][5]>-90)continue;for(const v of T)if(Math.abs(v[0])<hw*.4&&v[1]<gy){gy=v[1];gz=v[2]}}
    const yb=yr+.02,xm=m.tail?Math.max(hw*.4,m.tail[0]-.13):hw*.6;
    if(gz!==null&&gz-rz>.42){boot=lid(gz-.06,-1);if(boot&&boot.y1<yb+.06)boot=null}
    if(boot){const xb=v=>Math.min(boot.x(v),lerp(xm,boot.wide,cl((v-boot.z1)/.12)));specs.push({k:'boot',f:[v=>boot.z0-v[2],v=>xb(v[2])-Math.abs(v[0]),v=>v[1]-yb],ok:T=>(T[0][4]+T[1][4]+T[2][4]>110||T[0][5]+T[1][5]+T[2][5]<-110)&&Math.min(...T.map(v=>v[1]))>yb-.3&&Math.max(...T.map(v=>v[2]))<boot.z0+.4&&(T[0][4]>60||T[1][2]<boot.z1+.22)})}
    else{const yt=m.max[1]-.07,xg=hw*.74;gate={yb,yt};specs.push({k:'boot',f:[v=>xg-Math.abs(v[0]),v=>v[1]-yb,v=>yt-v[1]],ok:T=>T[0][5]+T[1][5]+T[2][5]<-75&&Math.max(...T.map(v=>v[2]))<rz+.95})}}
  const R=new Build(),out={},put=(B,q,add=0)=>{const w=q.map(v=>{const l=Math.hypot(v[3],v[4],v[5])||1;return B.v(v[0],v[1],v[2],v[3]/l,v[4]/l,v[5]/l,v[6],v[7],v[8],v[9],v[10],v[11]+add)});for(let k=1;k+1<w.length;k++)B.i.push(w[0],w[k],w[k+1])};
  for(const s of specs){s.B=new Build();s.poly=[];s.seg=[]}
  for(let i=0;i<nt;i++){let T=[0,1,2].map(k=>vert(ix[i*3+k]));const sl=T[0][11];if(sl>=TAG||KEEP.has(sl)){put(R,T);continue}let rest=[T];
    for(const s of specs){if(s.k==='hood'&&(sl===1||sl>=20)||s.k==='boot'&&sl>=20&&sl<24||s.k.startsWith('bumper')&&sl===1||!s.ok(T))continue;const next=[];for(const P of rest){let q=P;for(const f of s.f){if(q.length<3)break;const o=cutPoly(q,v=>-f(v));if(o.length>2)next.push(o);q=cutPoly(q,f)}if(q.length>2){put(R,q,TAG*PART[s.k]);put(s.B,q);s.poly.push(q);for(let e=0;e<q.length;e++){const a=q[e],b=q[(e+1)%q.length];for(const f of s.f)if(Math.abs(f(a))<3e-5&&Math.abs(f(b))<3e-5&&Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>.002){s.seg.push([a,b]);break}}}}rest=next}
    for(const q of rest)put(R,q)}
  for(const s of specs){if(s.poly.length<6)continue;const B=s.B,off=s.k==='hood'||s.k==='boot'&&boot?.03:.022,lo=[9,9,9],hi=[-9,-9,-9],inn=(v,o)=>{const l=Math.hypot(v[3],v[4],v[5])||1;return[v[0]-v[3]/l*o,v[1]-v[4]/l*o,v[2]-v[5]/l*o]};
    for(const q of s.poly){for(const v of q)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k])}if((q[0][11]&31)===1)continue;const w=q.map(v=>{const l=Math.hypot(v[3],v[4],v[5])||1,a=inn(v,off);return B.v(a[0],a[1],a[2],-v[3]/l,-v[4]/l,-v[5]/l,WHITE[0],WHITE[1],58,59,61,12)});for(let k=1;k+1<w.length;k++)B.i.push(w[0],w[k+1],w[k])}
    for(const [a,b] of s.seg)both(B,[a.slice(0,3),b.slice(0,3),inn(b,off),inn(a,off)],[150,150,150],s.poly[0][0][11]===14||s.k.startsWith('bumper')?12:0);
    const o=out[s.k]={geo:null,c:lo.map((v,k)=>(v+hi[k])/2),h:lo.map((v,k)=>Math.max(.03,(hi[k]-v)/2))};
    if(s.k==='hood'){o.hinge=[hood.y0-.02,hood.z0+.02];o.bay=engineBay(hood.wide+.03,hood.z0-.02,hood.z1+.02,m.min[1]+.2,Math.min(hood.y0,hood.y1)-.01,v8);
      // stiffening frame under the skin
      for(const x of [-.55,0,.55]){const X=hood.wide*x;B.box(X-.03,X+.03,Math.min(hood.y0,hood.y1)-.055,Math.min(hood.y0,hood.y1)-.03,hood.z0+.1,hood.z1-.1,[70,71,73],12)}}
    else if(s.k==='boot'){if(boot){o.hinge=[boot.y0-.03,boot.z0-.02];o.bay=trunk(boot.wide+.02,rz+.16,boot.z0+.02,m.min[1]+.26,boot.y0-.02)}else{o.hinge=[gate.yt,hi[2]-.02];const d=new Build();both(d,[[-hw*.8,gate.yb-.05,rz+.5],[hw*.8,gate.yb-.05,rz+.5],[hw*.76,gate.yt,hi[2]+.45],[-hw*.76,gate.yt,hi[2]+.45]],[13,13,14],12);both(d,[[-hw*.8,gate.yb-.02,rz+.06],[hw*.8,gate.yb-.02,rz+.06],[hw*.8,gate.yb-.05,rz+.5],[-hw*.8,gate.yb-.05,rz+.5]],[28,28,30],12);o.bay=d.geo()}}
    else{const F=s.k==='bumperF';o.hinge=[o.c[1],o.c[2]];o.bay=beam(hw*.92,m.min[1]+.05,F?yf:yr,F?fz:rz,F?1:-1,!F)}
    o.geo=weld(B.geo())}
  // a part without enough triangles goes back to the body
  const g=R.geo(),v=g.attributes.vcol.array;for(let i=3;i<v.length;i+=4){const d=v[i]>>5;if(d>2&&d<7){const k=Object.keys(PART).find(q=>PART[q]===d);if(!out[k])v[i]&=31}}
  return{geo:weld(g),parts:out,far:f=>tagFar(f,m,specs.filter(s=>out[s.k]))}}
/** marks the parts in the low-poly body, by triangle centre. The shader paints a lost part dark there */
function tagFar(g,m,specs){const A=g.attributes,P=A.position.array,C=A.vcol.array,N=A.normal.array,ix=g.index.array,p=[],n=[],t=[],c=[],I=[],to=new Map(),hw=m.max[0],d=m.door||[0,0];
  for(let i=0;i<ix.length;i+=3){const q=[ix[i],ix[i+1],ix[i+2]],sl=C[q[0]*4+3],T=q.map(j=>[P[j*3],P[j*3+1],P[j*3+2],N[j*4],N[j*4+1],N[j*4+2]]),o=[0,1,2].map(k=>(T[0][k]+T[1][k]+T[2][k])/3);let tag=0;
    if(!KEEP.has(sl)&&sl!==6){for(const s of specs)if(!(s.k==='hood'&&sl===1)&&s.f.every(f=>f(o)>0)&&s.ok(T)){tag=PART[s.k];break}if(!tag&&Math.abs(o[0])>hw*.6&&o[2]>d[0]&&o[2]<d[1]&&o[1]>(m.sill||0)&&o[1]<(m.belt||0)+(sl===1?1:.02))tag=o[0]>0?1:2}
    const pn=sl===1?pane(...T,d[0])*36:-1;for(const j of q){const k=j*2048+tag*256+(pn<0?255:pn);let e=to.get(k);if(e===undefined){e=p.length/3;to.set(k,e);for(let u=0;u<3;u++)p.push(P[j*3+u]);for(let u=0;u<4;u++)n.push(N[j*4+u]);t.push(A.uv.array[j*2],A.uv.array[j*2+1]);c.push(C[j*4],pn<0?C[j*4+1]:pn,C[j*4+2],sl+TAG*tag)}I.push(e)}}
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));r.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(n),4,true));r.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(t),2));r.setAttribute('vcol',new THREE.BufferAttribute(new Uint8Array(c),4,true));r.setIndex(new THREE.BufferAttribute(new Uint32Array(I),1));return r}
/** splitter and diffuser of a body kit go when the bumper behind them goes */
export function tagKit(g,m){const P=g.attributes.position.array,C=g.attributes.vcol.array,ix=g.index.array,zf=m.wz1+m.wheelR+.07,zr=m.wz0-m.wheelR-.07;for(let i=0;i<ix.length;i+=3){const z=(P[ix[i]*3+2]+P[ix[i+1]*3+2]+P[ix[i+2]*3+2])/3,k=z>zf?PART.bumperF:z<zr?PART.bumperR:0;if(k)for(let e=0;e<3;e++){const o=ix[i+e]*4+3;C[o]=(C[o]&31)+TAG*k}}return g}
