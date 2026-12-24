// Shared navigation helpers for ambient AI: visibility test, lane movements through junctions (Bézier + conflict table), sidewalk corner graph.
import {SIDEWALK} from '../world/city.js';
import {clamp} from '../core/util.js';

/* ---------- visibility: cheap 2D view cone + line of sight. Used so nothing pops in or out in front of the player ---------- */
export function makeEye(G){
  const eye={x:0,y:0,z:0,fx:0,fz:1,cos:.5,far:300,frame:-1};
  const A={x:0,y:0,z:0},B={x:0,y:0,z:0};
  eye.refresh=()=>{if(eye.frame===G.frame)return;eye.frame=G.frame;const c=G.camera3,e=c.matrixWorld.elements;eye.x=c.position.x;eye.y=c.position.y;eye.z=c.position.z;
    const l=Math.hypot(e[8],e[10])||1;eye.fx=-e[8]/l;eye.fz=-e[10]/l;const h=Math.atan(Math.tan((c.fov||60)*Math.PI/360)*(c.aspect||2));eye.cos=Math.cos(Math.min(1.5,h+.12));eye.far=Math.min(420,(G.render&&G.render.quality&&G.render.quality.drawDist)||300)};
  eye.inCone=(x,z,near=10)=>{eye.refresh();const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz);if(d<near)return true;if(d>eye.far)return false;return(dx*eye.fx+dz*eye.fz)/d>eye.cos};
  eye.seen=(x,z,near=10)=>{if(!eye.inCone(x,z,near))return false;A.x=eye.x;A.y=eye.y;A.z=eye.z;B.x=x;B.y=G.collision.groundAt(x,z)+1.1;B.z=z;return G.collision.clear(A,B,0)};
  return eye}

/* ---------- lanes ---------- */
export function makeLanes(G){
  const {city}=G,{nodes,edges}=city,moves=new Map(),conf=new Map(),opts=new Map();let nid=1;
  const P={x:0,z:0,yaw:0};
  // from node n to the edge of the crossing for traffic on edge e
  const across=city.mouth,D={x:0,z:0,dx:0,dz:0,yaw:0};
  // side roads that end nowhere, tracks and yards: ambient cars do not choose them
  const quiet=new Uint8Array(edges.length);for(const e of edges)if(e.dirt||e.dead)quiet[e.id]=1;
  for(let go=true;go;){go=false;for(const n of nodes){let k=0,l=-1;for(const i of n.edges)if(!quiet[i]){k++;l=i}if(k===1){quiet[l]=1;go=true}}}
  const bez=(m,u,o)=>{const a=(1-u)*(1-u),b=2*u*(1-u),c=u*u;o.x=a*m.ax+b*m.cx+c*m.bx;o.z=a*m.az+b*m.cz+c*m.bz;
    o.yaw=Math.atan2((1-u)*(m.cx-m.ax)+u*(m.bx-m.cx),(1-u)*(m.cz-m.az)+u*(m.bz-m.cz));return o};
  // movement: arriving on edge e1 (towards node n) in lane l1, leaving on edge e2 in lane l2
  const movement=(e1,n,l1,e2,l2)=>{const k=((e1.id*2+(e1.a===n?1:0))*2+l1)*8192+e2.id*2+l2;let m=moves.get(k);if(m)return m;
    const N=nodes[n],from=city.other(e1,n),to=city.other(e2,n),dir=(e,f)=>{const s=e.a===n?1:-1;city.edgePoint(e,s>0?Math.min(across(N,e),e.len):Math.max(0,e.len-across(N,e)),0,D);return[D.dx*s*f,D.dz*s*f]};
    const[d1x,d1z]=dir(e1,-1),[d2x,d2z]=dir(e2,1),cr=d1x*d2z-d1z*d2x,back=e1===e2;   // right vector = (-dz,dx): cr>0 = right
    const turn=back?-1:Math.abs(cr)<.5?0:cr>0?1:-1;const o1=city.laneOffset(e1,l1),o2=city.laneOffset(e2,l2);
    let D1=across(N,e1)+1,D2=across(N,e2)+1;if(back)D1=D2=Math.min(e1.len*.4,9);else if(turn===1&&!e1.pts&&!e2.pts){D1=Math.max(D1,o2+4.4);D2=Math.max(D2,o1+4.4)}
    m={id:nid++,n,e1,l1,e2,l2,to,turn,t0:e1.len-D1,t1:D2,tab:new Float32Array(9),len:0,pts:new Float32Array(18)};
    city.lanePoint(e1,from,m.t0,l1,P);m.ax=P.x;m.az=P.z;city.lanePoint(e2,n,D2,l2,P);m.bx=P.x;m.bz=P.z;
    if(back){m.cx=N.x+d1x*5;m.cz=N.z+d1z*5}
    else if(e1.pts||e2.pts){ // control point where the two directions meet, if that lies between the ends
      const q=Math.abs(cr)>.12?((m.bx-m.ax)*d2z-(m.bz-m.az)*d2x)/cr:-1,w=Math.hypot(m.bx-m.ax,m.bz-m.az);if(q>0&&q<w*1.2){m.cx=m.ax+d1x*q;m.cz=m.az+d1z*q}else{m.cx=(m.ax+m.bx)/2+(d1x-d2x)*w*.12;m.cz=(m.az+m.bz)/2+(d1z-d2z)*w*.12}}
    else if(turn===0){m.cx=(m.ax+m.bx)/2;m.cz=(m.az+m.bz)/2}else if(e1.axis==='x'){m.cx=m.bx;m.cz=m.az}else{m.cx=m.ax;m.cz=m.bz}
    let px=m.ax,pz=m.az;for(let i=0;i<=8;i++){bez(m,i/8,P);m.len+=Math.hypot(P.x-px,P.z-pz);m.tab[i]=m.len;px=P.x;pz=P.z;m.pts[i*2]=px;m.pts[i*2+1]=pz}
    moves.set(k,m);return m};
  const moveAt=(m,s,o)=>{s=clamp(s,0,m.len);let i=0;while(i<7&&m.tab[i+1]<s)i++;const a=m.tab[i],b=m.tab[i+1];return bez(m,(i+(b>a?(s-a)/(b-a):0))/8,o)};
  const conflict=(a,b)=>{if(a===b||(a.e1===b.e1&&a.l1===b.l1))return false;const k=a.id<b.id?a.id*65536+b.id:b.id*65536+a.id;let c=conf.get(k);if(c===undefined){c=false;for(let i=0;i<18&&!c;i+=2)for(let j=0;j<18;j+=2)if((a.pts[i]-b.pts[j])**2+(a.pts[i+1]-b.pts[j+1])**2<7.3){c=true;break}conf.set(k,c)}return c};
  // legal movements out of (edge, towards node n, lane). any=true ignores the lane (used to plan a lane change)
  const options=(e,n,lane,any)=>{const k=((e.id*2+(e.a===n?1:0))*2+lane)*2+(any?1:0);let l=opts.get(k);if(l)return l;l=[];
    const N=nodes[n].edges,calm=N.some(i=>i!==e.id&&!quiet[i]);
    for(const ei of N){if(ei===e.id||calm&&quiet[ei])continue;const e2=edges[ei];
      for(let l1=0;l1<e.lanes;l1++){if(!any&&l1!==lane)continue;const q=movement(e,n,l1,e2,0);
        if(q.turn===1){if(l1===0)l.push(q)}else if(q.turn===-1){if(l1===e.lanes-1)l.push(movement(e,n,l1,e2,e2.lanes-1))}else l.push(movement(e,n,l1,e2,Math.min(l1,e2.lanes-1)))}}
    if(!l.length)l=any?[movement(e,n,lane,e,0)]:options(e,n,lane,true);opts.set(k,l);return l};   // end of the road: turn round
  const weight=m=>m.turn===0?1:m.turn===1?.45:.35;
  const pick=(l)=>{let s=0;for(let i=0;i<l.length;i++)s+=weight(l[i]);let r=Math.random()*s;for(let i=0;i<l.length;i++){r-=weight(l[i]);if(r<=0)return l[i]}return l[0]};
  return{movement,moveAt,conflict,options,pick,across,quiet}}

/* ---------- sidewalk graph: 4 corners per node (c: bit0 = east, bit1 = south). ids = node*4+c ---------- */
export const PATH_OFF=SIDEWALK*.55;
export function makeWalk(G){
  const all=G.city.edges,edges=all,nodes=G.city.nodes,OLD=nodes.slice(0,G.city.core.nodes.length),corner=[],links=[];
  for(const n of OLD)for(let c=0;c<4;c++)corner.push({id:n.id*4+c,n:n.id,x:n.x+(c&1?1:-1)*(n.hw+PATH_OFF),z:n.z+(c&2?1:-1)*(n.hd+PATH_OFF)});
  for(const c of corner)links[c.id]=[];
  const at=(n,axis,s)=>{for(const ei of n.edges){const e=edges[ei],o=nodes[e.a===n.id?e.b:e.a];if(e.axis===axis&&Math.sign(axis==='x'?o.x-n.x:o.z-n.z)===s)return e}return null};
  const link=(a,b,cross,edge)=>{const l={cross,edge};links[a].push({to:b,...l});links[b].push({to:a,...l})};
  for(const n of OLD){const i=n.id*4;
    link(i,i+1,at(n,'z',-1)?'x':null,at(n,'z',-1));link(i+2,i+3,at(n,'z',1)?'x':null,at(n,'z',1));      // walk along x, across a z road
    link(i,i+2,at(n,'x',-1)?'z':null,at(n,'x',-1));link(i+1,i+3,at(n,'x',1)?'z':null,at(n,'x',1))}
  for(const e of G.city.core.edges){const a=e.a*4,b=e.b*4;if(e.axis==='x'){link(a+1,b,null,e);link(a+3,b+2,null,e)}else{link(a+2,b,null,e);link(a+3,b+1,null,e)}}
  /* curved roads with pavements: a row of points on either side, joined round the crossings */
  const row=new Map(),P={},add=(n,x,z)=>{const c={id:corner.length,n,x,z};corner.push(c);links.push([]);return c.id};
  for(const e of all){if(!e.pts||!e.sw)continue;for(const s of[-1,1]){const l=[],a=e.cut[0]+1.2,b=Math.max(a+1,e.len-e.cut[1]-1.2),k=Math.max(1,Math.round((b-a)/14));
      for(let i=0;i<=k;i++){G.city.sidePoint(e,a+(b-a)*i/k,s,e.w/2+PATH_OFF,P);l.push(add(i===0?e.a:i===k?e.b:-1,P.x,P.z));if(i)link(l[i-1],l[i],null,e)}row.set(e.id*2+(s>0?1:0),l)}}
  for(const n of G.city.nodes){if(!n.arms)continue;const E=(a,right)=>{const l=row.get(a.e.id*2+((a.e.a===n.id)===right?1:0));return l&&l[a.e.a===n.id?0:l.length-1]};   // right = seen from the crossing outwards
    n.arms.forEach((a,i)=>{const r=E(a,true),l=E(a,false);if(r===undefined)return;const g=n.sg&&n.sg[a.e.id];link(r,l,g==='x'?'z':'x',a.e);
      const b=n.arms[(i+1)%n.arms.length],q=E(b,false),p=E(b,true),d=(u,v)=>u===undefined?1e9:Math.hypot(corner[u].x-corner[r].x,corner[u].z-corner[r].z);if(b!==a){const w=d(q)<d(p)?q:p,v=w===undefined?1e9:d(w);if(v<40)link(r,w,null,a.e)}})}
  // corner ids at both ends of the sidewalk of edge e on `side` (±1, as returned by city.sidewalkNear)
  const ends=(e,side,t)=>{const s=side>0?1:0;if(e.pts){const l=row.get(e.id*2+s);if(!l){const c=nearest(e.pts[0],e.pts[2]);return[c.id,links[c.id][0]?.to??c.id]}const i=Math.min(l.length-2,Math.max(0,Math.floor(((t??e.len/2)-e.cut[0])/(e.len-e.cut[0]-e.cut[1])*(l.length-1))));return[l[i],l[i+1]]}return e.axis==='x'?[e.a*4+1+s*2,e.b*4+s*2]:[e.a*4+2+s,e.b*4+s]};
  const nearest=(x,z)=>{let b=corner[0],d=1e9;for(let i=0;i<corner.length;i++){const c=corner[i];const q=(c.x-x)**2+(c.z-z)**2;if(q<d){d=q;b=c}}return b};
  // may a pedestrian start to cross now? cross = axis walked along
  const green=(n,axis,t)=>{if(!n||!n.signal)return true;const p=(t+n.id*5)%24,q=axis==='x'?p:(p+12)%24;return q<5};
  return{corner,links,ends,nearest,green}}
