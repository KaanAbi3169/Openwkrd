// Turns the region data (regions/*.js) into city data: nodes, curved edges, junctions, pads, houses. Everything is appended to the old city:
// ids below city.core.* keep their exact values. Deterministic: one random sequence per road.
import {makeRng,clamp} from '../core/util.js';
import {natural,SEA,CORE} from './land.js';
import {ROAD,spline,shape,profile,addEdge,addPoly,addPad,resetGround,surfaceAt,groundHeight,latticeHeight,state,padD,along} from './ground.js';
import ring from './regions/ring.js';import westufer from './regions/westufer.js';import kliff from './regions/kliff.js';import airport from './regions/airport.js';import suedbucht from './regions/suedbucht.js';import hinterland from './regions/hinterland.js';
export const REGIONS=[ring,westufer,kliff,airport,suedbucht,hinterland];
/** places with a name: {name,x,z,r} */
export const SPOTS=REGIONS.flatMap(r=>(r.spots||[]).map(([name,x,z,R])=>({name,x,z,r:R,reg:r.id})));
export const REGION_NAMES=[['Westufer',-1300,-560],['Hinterland',-1900,-820],['Südfelder',-1650,860],['Kliffhöhe',620,-1700],['Varro Airport',1640,-430],['Südbucht',140,1330],['Salzmarsch',1330,1420],['Brackenau',-1770,-1190]];
/** new districts (ids are stable); listed after the old ones */
export const OUTER={industrie:{name:'Westhafen'},birkenfeld:{name:'Birkenfeld'},farmland:{name:'Südfelder'},kliff:{name:'Kliffhöhe'},airport:{name:'Varro Airport'},suedbucht:{name:'Südbucht'},marsch:{name:'Salzmarsch'},brackenau:{name:'Brackenau'},hinterland:{name:'Hinterland'},bucht:{name:'Varro-Bucht'}};
const ORDER=[['birkenfeld',westufer],['industrie',westufer],['kliff',kliff],['airport',airport],['marsch',suedbucht],['suedbucht',suedbucht],['brackenau',hinterland],['hinterland',hinterland],['farmland',hinterland]];
const BOXES=ORDER.flatMap(([id,r])=>r.areas.filter(a=>a.id===id));
/** district id outside the old city */
export function outerDistrict(x,z){for(const a of BOXES){const b=a.box;if(x>=b[0]&&x<b[1]&&z>=b[2]&&z<b[3])return a.id}return'bucht'}
const inOld=(x,z)=>x>CORE.x0&&x<CORE.x1&&z>CORE.z0&&z<CORE.z1;
const LOOKW={};

export function extendCity(city){
  resetGround();const N0=city.nodes.length,key=new Map(),grid=new Map();
  for(const n of city.nodes)grid.set(n.i+','+n.j,n);
  const defs=Object.assign({},...REGIONS.map(r=>r.nodes));
  const node=k=>{if(k[0]==='@')return grid.get(k.slice(1));let n=key.get(k);if(!n){const d=defs[k];if(!d)throw Error('unknown node '+k);const y=d[2]?.y;let v=0;if(y===undefined){for(const a of[-1,0,1])for(const b of[-1,0,1])v+=Math.max(SEA+2.8,natural(d[0]+a*14,d[1]+b*14))/9}
      n={id:city.nodes.length,i:-1,j:-1,x:d[0],z:d[1],edges:[],hw:6,hd:6,signal:false,y:y??Math.max(SEA+2.8,v),key:k};key.set(k,n);city.nodes.push(n)}return n};
  /* roads: one spline through all points, split at the nodes */
  const made=[];
  for(const r of REGIONS)for(const rd of r.roads){const C=ROAD[rd.cls],P=rd.path.map(q=>typeof q==='string'?[node(q).x,node(q).z]:q),closed=!!rd.closed,S=spline(P,rd.cls==='mw'?12:9,closed),cuts=[];
    S.forEach((s,i)=>{if(s[2]>=0&&typeof rd.path[s[2]]==='string')cuts.push(i)});
    for(let c=0;c<cuts.length-1;c++){const A=node(rd.path[S[cuts[c]][2]]),B=node(rd.path[S[cuts[c+1]][2]]),pts=[];for(let i=cuts[c];i<=cuts[c+1];i++)pts.push(S[i][0],0,S[i][1]);
      const o=rd.o||{},e={id:city.edges.length,a:A.id,b:B.id,w:rd.w||C.w,axis:Math.abs(B.x-A.x)>Math.abs(B.z-A.z)?'x':'z',lanes:rd.lanes||C.lanes,len:0,bridge:null,name:rd.name,cls:rd.cls,reg:r.id,sw:C.sw,spd:C.spd,dirt:!!C.dirt,rural:!!C.rural,dead:!!o.dead,pts,cut:[0,0],o,lots:rd.lots};shape(e);city.edges.push(e);A.edges.push(e.id);B.edges.push(e.id);made.push(e)}}
  /* how far each road stops before its crossing */
  const dirAt=(e,n,d=14)=>{const q=along(e,e.a===n.id?Math.min(d,e.len*.4):e.len-Math.min(d,e.len*.4),{});return Math.atan2(q.x-n.x,q.z-n.z)};
  for(const n of city.nodes){const old=n.id<N0,E=n.edges.map(i=>city.edges[i]).filter(e=>e.pts);if(!E.length)continue;
    if(old){for(const e of E){const c=Math.abs(Math.sin(dirAt(e,n)))>.7?n.hw:n.hd;e.cut[e.a===n.id?0:1]=c}continue}
    n.arms=E.map(e=>({e,a:dirAt(e,n),h:e.w/2})).sort((a,b)=>a.a-b.a);let r=0;
    for(const A of n.arms){let c=n.arms.length<2?0:n.arms.length===2?3:A.h*.4;for(const B of n.arms){if(A===B)continue;let d=Math.abs(A.a-B.a);if(d>Math.PI)d=2*Math.PI-d;if(d<2.6)c=Math.max(c,(B.h+A.h*Math.cos(d))/Math.sin(Math.max(.45,d))+3.5)}A.c=clamp(c,1.5,Math.min(34,A.e.len*.4));A.e.cut[A.e.a===n.id?0:1]=A.c;r=Math.max(r,A.c)}
    n.hw=n.hd=n.r=Math.max(4,r);n.signal=n.arms.length>=3&&n.arms.some(a=>a.e.lanes>1||a.e.cls==='ave')&&!n.arms.every(a=>a.e.dirt);
    // signal phases: roads that run through share one, by direction
    const m=n.arms.reduce((a,b)=>b.h>a.h?b:a).a;n.sg={};for(const A of n.arms){const d=Math.abs(Math.sin(A.a-m));n.sg[A.e.id]=d<.707?'x':'z'}}
  for(const e of made)insertCuts(e);
  const Y=n=>n.y===undefined?0:n.y;
  // node heights must be reachable within the slope limit of every road between them
  for(let it=0;it<200;it++){let moved=false;for(const e of made){const A=city.nodes[e.a],B=city.nodes[e.b],m=ROAD[e.cls].slope*.82*Math.max(5,e.len-e.cut[0]-e.cut[1]-8),d=Y(B)-Y(A),x=Math.abs(d)-m;if(x<=.01||e.o.rise!==undefined)continue;moved=true;const fa=A.y===undefined||defs[A.key]?.[2]?.y!==undefined,fb=B.y===undefined||defs[B.key]?.[2]?.y!==undefined,q=x*Math.sign(d)*(fa||fb?1:.5);if(!fa)A.y+=q;if(!fb)B.y-=q}if(!moved)break}
  for(const e of made){profile(e,Y(city.nodes[e.a]),Y(city.nodes[e.b]),e.o);addEdge(e)}
  /* junction surfaces */
  const L={},Q={};
  for(const n of city.nodes){if(!n.arms||!n.arms.length)continue;const P=[],W=[];
    if(n.arms.length===1){const A=n.arms[0],e=A.e,f=e.a===n.id?-1:1;along(e,f<0?e.cut[0]:e.len-e.cut[1],Q);const dx=Q.dx*f,dz=Q.dz*f,R=A.h+1.4;n.corners=[];n.poly=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI,c=Math.cos(a)*R,s=Math.sin(a)*R;n.poly.push([Q.x+dz*c+dx*s,Q.z-dx*c+dz*s])}n.poly=hullish(n.poly,n);addPoly(n.poly,n.y,{node:n.id,dirt:!!e.dirt,deck:false});continue}   // rounded end of a dead-end road
    for(const A of n.arms){const s=A.e.a===n.id?A.c:A.e.len-A.c;along(A.e,s,Q);const sg=A.e.a===n.id?1:-1,dx=Q.dx*sg,dz=Q.dz*sg,h=A.h,k=A.e.sw;   // direction away from the node; left border first (angles grow counter-clockwise seen from above)
      A.dx=dx;A.dz=dz;A.p=[[Q.x-dz*h,Q.z+dx*h],[Q.x+dz*h,Q.z-dx*h]];A.q=[[Q.x-dz*(h+k),Q.z+dx*(h+k)],[Q.x+dz*(h+k),Q.z-dx*(h+k)]];P.push(...A.p)}
    if(n.arms.length===2)for(const[A,B]of[n.arms,[n.arms[1],n.arms[0]]])if(reflex(A,B)&&!A.e.dirt&&!B.e.dirt)P.push(...bend(A.p[1],A,B.p[0],B,8)||[]);   // outside of a bend: asphalt up to the kerb
    n.poly=hullish(P,n);const dirt=n.arms.every(a=>a.e.dirt),deck=n.arms.some(a=>a.e.deck[a.e.a===n.id?0:a.e.deck.length-1]);
    addPoly(n.poly,n.y,{node:n.id,dirt,deck:false});
    if(n.arms.length===2){const[A,B]=n.arms;if(A.e!==B.e&&!A.e.dirt&&!B.e.dirt&&A.e.cls!=='mw'&&B.e.cls!=='mw'){const m=q=>[(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2],a=m(A.p),b=m(B.p);const far=(X,q)=>{along(X.e,X.e.a===n.id?X.c+.7:X.e.len-X.c-.7,Q);return[Q.x,Q.z,Q.y+.015]};n.line=[far(A),a,...bend(a,A,b,B,10)||[],b,far(B)]}}   // middle line runs on through a bend
    n.corners=[];for(let i=0;i<n.arms.length;i++){const A=n.arms[i],B=n.arms[(i+1)%n.arms.length];if(!A.e.sw&&!B.e.sw||n.arms.length<3&&A.e===B.e)continue;const p=[A.p[1],A.e.sw?A.q[1]:A.p[1],B.e.sw?B.q[0]:B.p[0],B.p[0]];if(reflex(A,B)){const I=[p[0],...bend(p[0],A,p[3],B,8)||[],p[3]],O=[p[1],...bend(p[1],A,p[2],B,8)||[],p[2]];if(I.length===O.length&&I.length>2){n.corners.push({band:[I,O],y:n.y});if(A.e.sw&&B.e.sw)for(let j=0;j+1<I.length;j++)addPoly([I[j],O[j],O[j+1],I[j+1]],n.y,{up:.14,node:n.id});continue}}
      const c={p,y:n.y,arc:kerbArc(A,B)};{const x=cross2(p[0],p[1],p[3],p[2],Math.hypot(p[1][0]-p[2][0],p[1][1]-p[2][1])<1.8);if(x)p[1]=p[2]=x}if(c.arc)p.push(...c.arc); /* short corners: the two pavements already overlap */ n.corners.push(c);if(A.e.sw&&B.e.sw)addPoly(p,n.y,{up:.14,node:n.id})}}
  for(const r of REGIONS)for(const p of r.pads||[])addPad(p).reg=r.id;
  /* houses */
  const H=new Map(),hk=(x,z)=>Math.floor(x/40)*4096+Math.floor(z/40);
  const corners=(x,z,hx,hz,c,s)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v])=>[x+u*hx*c+v*hz*s,z-u*hx*s+v*hz*c]);
  const sat=(A,B)=>{for(const R of[A,B])for(let i=0;i<2;i++){const nx=R[i+1][1]-R[i][1],nz=R[i][0]-R[i+1][0];let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const[x,z]of A){const d=x*nx+z*nz;a0=Math.min(a0,d);a1=Math.max(a1,d)}for(const[x,z]of B){const d=x*nx+z*nz;b0=Math.min(b0,d);b1=Math.max(b1,d)}if(a1<b0||b1<a0)return false}return true};
  const free=(x,z,hx,hz,yaw,own,pad=1.2)=>{const c=Math.cos(yaw),s=Math.sin(yaw),K=corners(x,z,hx+pad,hz+pad,c,s);let lo=1e9,hi=-1e9;
    for(let u=-1;u<=1;u+=.5)for(let v=-1;v<=1;v+=.5){const X=x+u*(hx+pad)*c+v*(hz+pad)*s,Z=z-u*(hx+pad)*s+v*(hz+pad)*c,h=natural(X,Z);if(h<SEA+1)return false;const q=surfaceAt(X,Z);if(q&&!(q.type==='grass'&&own&&q.o.e===own))return false;const g=latticeHeight(X,Z);lo=Math.min(lo,g);hi=Math.max(hi,g)}
    if(hi-lo>4.2)return false;
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const o of H.get(hk(x+i*40,z+j*40))||[])if(sat(K,o.K))return false;
    for(const m of LM)if(Math.hypot(m.x-x,m.z-z)<m.r+Math.max(hx,hz)&&!m.ok)return false;return K};
  const LM=REGIONS.flatMap(r=>(r.marks||[]).filter(m=>m.x!==undefined).map(m=>({x:m.x,z:m.z,r:{cooling:36,refinery:0,railyard:0,stacks:0,prison:0,trailers:0,quarry:0,church:16,barn:16,silos:12,watertower:9,mast:8,observatory:30,lighthouse:12,tower:12,hangar:30,terminal:0,windmill:6,wheel:0}[m.t]??0})));
  const addHouse=(B,K)=>{B.id=city.buildings.length;city.buildings.push(B);const k=hk(B.x,B.z);(H.get(k)||H.set(k,[]).get(k)).push({K})};
  const finish=(b,edge)=>{b.h=b.floors*b.fh;const s=Math.sin(b.yaw),c=Math.cos(b.yaw);b.front=b.d;const ex=Math.abs(b.w/2*c)+Math.abs(b.d/2*s),ez=Math.abs(b.w/2*s)+Math.abs(b.d/2*c);b.hx=ex;b.hz=ez;b.door={x:b.x+s*b.d/2,z:b.z+c*b.d/2,yaw:b.yaw,y:0};let g=Math.max(groundHeight(b.door.x+s*1.2,b.door.z+c*1.2),groundHeight(b.door.x,b.door.z)-.05);b.y=b.door.y=g+.06;b.enterable=true;b.edge=edge;b.block=-1;b.outer=true;b._nb=[{g:30,h:0},{g:20,h:0},{g:12,h:0},{g:20,h:0}]};
  const NAMES={bar:['Kneipe Molle','Schluckspecht','Zum Anker','Die Kajüte'],restaurant:['Grillhaus Adler','Trattoria Lupo','Drachenwok','Bistro Vert'],cafe:['Café Kranz','Kaffeewerk','Zuckerguss'],hotel:['Hotel Passat','Hotel Meridian'],kiosk:['Büdchen','Kiosk Yilmaz'],pawnshop:['An & Verkauf'],barber:['Haarscharf','Salon Klinge'],warehouse:['Lagerhaus'],workshop:['Werkstatt'],office_small:['Speditionsbüro'],clothing:['Zweite Hand','Modehaus Lenz'],gunshop:['Eisenwaren Bronko']};
  for(const r of REGIONS)for(const p of r.places||[]){const b={id:0,block:-1,district:outerDistrict(p.x,p.z),look:p.look||'strand',x:p.x,z:p.z,w:p.w,d:p.d,yaw:p.yaw,floors:p.f,kind:p.kind,seed:((p.x*7919+p.z*104729)>>>0)||1,name:p.name||null,poi:null,fh:p.fh||3.3,set:p.set||9};const K=free(b.x,b.z,b.w/2,b.d/2,b.yaw,null,.2);if(!K)continue;finish(b,-1);addHouse(b,K)}
  for(const e of made){const l=e.lots;if(!l)continue;const R=makeRng(e.id*7717+31);
    for(const sd of[-1,1]){const S=sd<0?l.l:l.r;if(!S)continue;let p=e.cut[0]+5,last=null;const end=e.len-e.cut[1]-5;   // sd<0: left of the direction a->b
      while(p<end){const w=R.range(...S.w),gap=R.range(...S.gap),d=R.range(...S.d),kind=R.pick(S.kinds),f=R.int(...S.f),seed=R.int(1,1e9),hit=R()<S.p;const c=p+w/2;p+=w+gap;if(!hit||c+w/2>end)continue;
        along(e,c,Q);const rx=-Q.dz*sd,rz=Q.dx*sd,o=e.w/2+e.sw+S.set+d/2,x=Q.x+rx*o,z=Q.z+rz*o;if(inOld(x,z))continue;const yaw=Math.atan2(-rx,-rz),K=free(x,z,w/2,d/2,yaw,e,S.set<1.5?.3:1.2);if(!K)continue;
        const b={id:0,block:-1,district:outerDistrict(x,z),look:S.look,x,z,w,d,yaw,floors:kind==='warehouse'||kind==='workshop'?Math.min(f,2):f,kind,seed,name:null,poi:null,fh:kind==='warehouse'||kind==='workshop'?6.2:3.3};
        b.set=S.set;if(NAMES[kind])b.name=makeRng(seed).pick(NAMES[kind]);
        finish(b,e.id);if(last){const g=Math.max(0,c-last.c-(w+last.b.w)/2),o=last.b;if(g<14)for(const[a,q,k]of[[o,b,sd<0?1:3],[b,o,sd<0?3:1]]){a._nb[k].g=Math.max(0,g-.01);a._nb[k].h=q.h+q.y-a.y}}   // neighbours: narrow slots get walled up
        addHouse(b,K);last={c,b}}}}
  for(const e of made)delete e.lots;
  return city}
/** a profile point at both mouths, so that the road is level where it meets the crossing */
function insertCuts(e){for(const s of[e.cut[0]+1,e.len-e.cut[1]-1]){const Q=along(e,s,{}),c=e.cum,p=e.pts;let k=0;while(k<c.length-2&&c[k+1]<s)k++;const a=k&&s-c[k]<2.5,b=k+1<c.length-1&&c[k+1]-s<2.5;p.splice((a?k:k+1)*3,(a?3:0)+(b?3:0),Q.x,0,Q.z);shape(e)}}
/** orders the outline points around the node so the surface is convex enough */
/** crossing point of the segments a-b and c-d (far: of the lines through them), or null */
function cross2(a,b,c,d,far){const ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1],D=ux*vz-uz*vx;if(Math.abs(D)<1e-6)return null;const wx=c[0]-a[0],wz=c[1]-a[1],t=(wx*vz-wz*vx)/D,s=(wx*uz-wz*ux)/D;return far&&t>0&&s>0||t>0&&t<1&&s>0&&s<1?[a[0]+ux*t,a[1]+uz*t]:null}
/** the way from arm A round to arm B covers more than half a turn: outside of a bend */
const reflex=(A,B)=>{let g=(B.a-A.a)%(Math.PI*2);if(g<0)g+=Math.PI*2;return g>Math.PI+.3};
/** n-1 points of the curve from a (border of arm A) to b (border of arm B) that runs on along both borders, or null when they are parallel */
function bend(a,A,b,B,n){const D=A.dx*B.dz-A.dz*B.dx;if(Math.abs(D)<.25)return null;const wx=b[0]-a[0],wz=b[1]-a[1],t=(wx*B.dz-wz*B.dx)/D,u=(wx*A.dz-wz*A.dx)/D;if(t>-.4||u>-.4||t<-26||u<-26)return null;
  const c=[a[0]+A.dx*t,a[1]+A.dz*t],o=[];for(let i=1;i<n;i++){const s=i/n,p=(1-s)*(1-s),q=2*s*(1-s),r=s*s;o.push([a[0]*p+c[0]*q+b[0]*r,a[1]*p+c[1]*q+b[1]*r])}return o}
/** rounded kerb between the right side of arm A and the left side of arm B: points from B back to A, or null when the kerb runs straight on */
const kerbArc=(A,B)=>A.e.sw&&B.e.sw?bend(B.p[0],B,A.p[1],A,7):null;
function hullish(P,n){const Q=[...P].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),x=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),l=[],u=[];for(const p of Q){while(l.length>1&&x(l[l.length-2],l[l.length-1],p)<=0)l.pop();l.push(p)}for(const p of Q.reverse()){while(u.length>1&&x(u[u.length-2],u[u.length-1],p)<=0)u.pop();u.push(p)}l.pop();u.pop();return l.concat(u)}
