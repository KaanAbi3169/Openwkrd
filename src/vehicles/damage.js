// What a crash does to a vehicle: crushes the cage where it was hit, loosens and tears off panels, breaks glass and lamps, bends wheels,
// and turns all that into worse handling. Shape and state belong to one vehicle and are saved with cars the player owns.
import * as THREE from 'three';
import {clamp} from '../core/util.js';
import {NX,NY,NZ,NODES,at,cage,sampleCage,pack,unpack} from './deform.js';
import {Bodies} from '../world/props-phys.js';
const LIDS=['hood','boot'],BUMPERS=['bumperF','bumperR'],DOORS=['doorL','doorR'],MIRRORS=['mirrorL','mirrorR'];
export const PANELS=[...LIDS,...BUMPERS,...DOORS,...MIRRORS];
export const SOUND=Object.freeze({p:1,v:1,mu:1,br:1,pull:0,lock:1}),STRAIGHT=Object.freeze({engine:0,front:0,rear:0,left:0,right:0,roof:0,susp:0}),NONE=Object.freeze([]);   // handling factors, damage summary and loose parts of an undamaged vehicle
const MAXPARTS=12,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export function createDamage(G,view,{fx,snd,floor}){
  const P3=[0,0,0],V=new THREE.Vector3(),V2=new THREE.Vector3(),M=new THREE.Matrix4(),M2=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),loose=[],bodies=new Bodies(MAXPARTS,(x,z,y)=>floor(x,z,y+.3));
  const box=v=>v.m.cage||(v.m.cage=cage(v.m)),limit=v=>v.m.lim||(v.m.lim=(()=>{const m=v.m,heavy=v.mass>4000;return{f:clamp(m.max[2]-m.wz1-.12,.25,heavy?.5:.85),r:clamp(m.wz0-m.min[2]-.12,.25,heavy?.5:.8),s:heavy?.25:.42,t:heavy?.2:.28,soft:v.mass>9000?.35:v.mass>4000?.5:v.M.kind==='boat'?.4:v.M.kind==='bike'?.3:1}})());
  const node=(c,i,j,k,o)=>{o[0]=c.lo[0]+c.sz[0]*i/(NX-1);o[1]=c.lo[1]+c.sz[1]*j/(NY-1);o[2]=c.lo[2]+c.sz[2]*k/(NZ-1);return o};
  /** first damage: give the vehicle its own cage and state */
  function ensure(v){if(!v.def){v.def=new Float32Array(NODES*4);v.pan={};v.ang={};v.glass=[0,0,0,0];v.lampX=[0,0,0,0];v.hub=[0,0,0,0];v.holes=[];v.luck=[0,1,2,3].map(()=>.8+Math.random()*.45);v.dmg={engine:0,front:0,rear:0,left:0,right:0,roof:0,susp:0};v.loose=[]}return v}
  const disp=(v,x,y,z)=>sampleCage(v.def,box(v),x,y,z,P3);
  /** contact strip between the vehicle and what it hit, along the tangent of the contact normal, relative to the vehicle */
  function strip(v,nx,nz,o,b){const tx=-nz,tz=nx,span=(x,z,s,c,hx,hz)=>{const m=x*tx+z*tz,r=hx*Math.abs(tx*c-tz*s)+hz*Math.abs(tx*s+tz*c);return[m-r,m+r]},s=Math.sin(v.yaw),c=Math.cos(v.yaw),a=span(s*v.cz,c*v.cz,s,c,v.hx,v.hz);
    let e=null;if(o){const u=Math.sin(o.yaw),w=Math.cos(o.yaw);e=span(o.pos.x+u*o.cz-v.pos.x,o.pos.z+w*o.cz-v.pos.z,u,w,o.hx,o.hz)}else if(b)e=span(b.x-v.pos.x,b.z-v.pos.z,b.s||0,b.c??1,b.hx,b.hz);if(!e)return null;const l=Math.max(a[0],e[0]),h=Math.min(a[1],e[1]);return h>l?[(l+h)/2,Math.max(.06,(h-l)/2)]:null}
  /**
   * Pushes the body in at a contact. x,y,z: world point, nx,nz: world normal pointing into the vehicle, j: change of speed in m/s,
   * o: other vehicle, b: static box, slide: speed along the surface
   */
  function crush(v,{x,y,z,nx,nz,j,o=null,b=null,slide=0}){if(v.M.kind==='heli'||!(j>.6))return 0;ensure(v);const c=box(v),lim=limit(v),d=v.def,s=Math.sin(v.yaw),k0=Math.cos(v.yaw),st=strip(v,nx,nz,o,b);
    // into body space: x = left, z = forward
    const dx=nx*k0-nz*s,dz=nx*s+nz*k0,tx=-dz,tz=dx;let px=x-v.pos.x,pz=z-v.pos.z,w=.18;if(st){const u=px*-nz+pz*nx;px+=-nz*(st[0]-u);pz+=nx*(st[0]-u);w=st[1]}const lx=px*k0-pz*s,lz=px*s+pz*k0,py=y-v.pos.y,long=Math.abs(dz)>.7;
    const y0=o?o.pos.y-v.pos.y+.3:b?b.y0-v.pos.y:py-.3,y1=o?o.pos.y-v.pos.y+Math.min(o.height*(o.mass>4000?.8:.52),1.9):b?b.y1-v.pos.y:py+.3;
    let D=Math.max(0,j-1.5)*.0305*lim.soft*(1+.45*(1-clamp(w/v.hx)))*(long?1:.72);const R=long?(dz<0?lim.f:lim.r):lim.s,mark=clamp((j-.5)*.07+Math.min(.3,slide*.03),0,.8);D=Math.min(D,R*.95);
    const L=Math.min(R*1.45,D*1.5+.34),N=P3;let peak=0,front=1e9;   // front = outermost metal inside the contact strip
    for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++){node(c,i,1,k,N);const q=at(i,1,k),X=N[0]+d[q],Z=N[2]+d[q+2];if(Math.abs((X-lx)*tx+(Z-lz)*tz)-w<c.sz[long?0:2]/(long?NX-1:NZ-1)*.6)front=Math.min(front,X*dx+Z*dz)}if(front>1e8)front=lx*dx+lz*dz;
    for(let k=0;k<NZ;k++)for(let jn=0;jn<NY;jn++)for(let i=0;i<NX;i++){node(c,i,jn,k,N);const q=at(i,jn,k),X=N[0]+d[q],Y=N[1]+d[q+1],Z=N[2]+d[q+2],in_=X*dx+Z*dz-front,u=Math.abs((X-lx)*tx+(Z-lz)*tz)-w;
        const lat=1-smooth(0,.42+D*.5,u),hy=Y>y1?1-smooth(0,.7,Y-y1)*.8:Y<y0?1-smooth(0,.6,y0-Y)*.8:1,g=lat*hy;if(g<=0)continue;
        if(in_<.5)d[q+3]=Math.min(1,d[q+3]+mark*g*(1-clamp(in_/.5)));if(!D||in_>=L)continue;
        const done=-(d[q]*-dx+d[q+2]*-dz),f=1-Math.max(0,in_)/L,a=D*f*g*Math.pow(clamp(1-Math.max(0,done)/R),.75)*(.88+.24*Math.abs(Math.sin(i*2.7+jn*4.1+k*1.9+v.id)));if(a<=0)continue;
        d[q]+=dx*a;d[q+2]+=dz*a;peak=Math.max(peak,a);const t=clamp(in_/L),B=Math.sin(Math.PI*Math.min(1,t+.12));   // sheet metal gives way sideways and upwards
        if(long){if(jn>=NY-2||N[1]>py)d[q+1]+=a*.42*B*(jn/(NY-1));d[q]+=Math.sign(N[0])*a*.1*B*(Math.abs(i-(NX-1)/2)>1?1:0)}else{d[q+1]+=(jn===NY-1?-.12:.05)*a;d[q+2]+=(Z-lz)*-.06*a}
        d[q]=clamp(d[q],-lim.s*1.1,lim.s*1.1);d[q+1]=clamp(d[q+1],-lim.t,.34);d[q+2]=clamp(d[q+2],-lim.f,lim.r)}
    after(v,{j,peak,lx,ly:py,lz,dx,dz,w,long,front:long&&dz<0,rear:long&&dz>0,left:!long&&dx<0,right:!long&&dx>0});return peak}
  /** roof pressed in after a roll-over or by something heavy on top */
  function roof(v,j){if(v.M.kind!=='car')return;ensure(v);const c=box(v),d=v.def,lim=limit(v),D=Math.min(lim.t,Math.max(0,j-1)*.021)*lim.soft;for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++){const z=c.lo[2]+c.sz[2]*k/(NZ-1),f=v.m.door?1-smooth(.5,1.9,Math.abs(z-(v.m.door[0]-.2))):1;for(let jn=2;jn<NY;jn++){const q=at(i,jn,k),e=jn===NY-1?1:.42;d[q+1]=Math.max(-lim.t,d[q+1]-D*f*e*(.75+.5*Math.random()));d[q]+=(i/(NX-1)-.5)*D*f*.35*(jn===2?1:0);d[q+3]=Math.min(1,d[q+3]+.5*e*f)}}
    for(let i=0;i<4;i++)if(Math.random()<.25+D*2.2)glass(v,i,D>.14||Math.random()<.4?1:.6);if(Math.random()<.5)lose(v,MIRRORS[Math.random()<.5?0:1],1);finish(v)}
  /** explosion: everything bulges outwards, lids and glass are gone */
  function blast(v){if(v.M.kind==='heli')return;ensure(v);const c=box(v),d=v.def,N=P3;for(let k=0;k<NZ;k++)for(let jn=0;jn<NY;jn++)for(let i=0;i<NX;i++){node(c,i,jn,k,N);const q=at(i,jn,k),r=.05+Math.random()*.13;d[q]=clamp(d[q]+Math.sign(N[0])*r*(Math.random()<.75?1:-1),-.4,.4);d[q+1]=clamp(d[q+1]+(jn===NY-1?-.16*Math.random():(Math.random()-.4)*.12),-.45,.3);d[q+2]=clamp(d[q+2]+(Math.random()-.5)*.2,-.6,.6);d[q+3]=1}
    for(let i=0;i<4;i++){v.glass[i]=2;v.lampX[i]=1}for(const k of PANELS)if(Math.random()<.6)lose(v,k,3+Math.random()*4);else if(!MIRRORS.includes(k))free(v,k);finish(v)}
  /** 0 windscreen 1 rear window 2 left 3 right; level below 1 cracks, from 1 on the pane is gone */
  function glass(v,i,level,p){if(!v.m.ws||v.glass[i]>=1)return;const was=v.glass[i];v.glass[i]=level>=1?2:Math.min(.98,Math.max(level,was+level*.4));if(v.glass[i]>=1&&v.camD<70){const m=v.m,b=(m.belt??m.max[1]*.65)+.15;V.set(i<2?0:(i===2?1:-1)*m.max[0]*.85,b,i===0?m.wz1-.4:i===1?m.wz0+.3:m.doorZ);V.applyMatrix4(v.object.matrix);fx('glass',V.clone(),v.vel,16);snd('glass',V.clone(),.8)}}
  const has=(v,k)=>LIDS.includes(k)||BUMPERS.includes(k)?!!v.m.panels?.[k]:MIRRORS.includes(k)?v.M.kind==='car':!!v.m.doors?.[k==='doorL'?0:1];
  function free(v,k){if(!has(v,k)||v.pan[k])return;v.calm=false;v.pan[k]=1;v.ang[k]={a:.02,w:0,rest:0};v.loose.push(k)}
  /** tears a panel off: it becomes a body of its own with the paint and dents it had */
  function lose(v,k,kick=1,dir){if(!has(v,k)||v.pan[k]===2)return;const a=v.ang[k]?.a||0;v.pan[k]=2;v.ang[k]=null;v.loose=v.loose.filter(q=>q!==k);v.dirty=true;const D=DOORS.indexOf(k);if(D>=0){v.doorT[D]=0;v.doorA[D]=0;v.doorHold[D]=0}if(v.camD>90||!v.w)return;
    if(MIRRORS.includes(k)){V.set((k==='mirrorL'?1:-1)*(v.m.max[0]+.02),(v.m.belt||.9)+.1,(v.m.door?.[1]??.8)-.15).applyMatrix4(v.object.matrix);fx('glass',V.clone(),v.vel,5);G.audio?.part?.(k,V.clone());return}
    if(loose.length>=MAXPARTS){let q=0;for(let i=1;i<loose.length;i++)if(far(loose[i])>far(loose[q]))q=i;drop(loose[q])}
    const h=view.snapshot(v,k);if(!h)return;view.panelMatrix(v,k,a,M);M2.makeTranslation(...h.c);M.multiply(M2).decompose(V,Q,S);const B=bodies.spawn({pos:V,quat:Q,half:h.h,ref:null,scale:1});B.floor=v.gy;B.v.copy(v.vel).multiplyScalar(.85);const e=v.object.matrix.elements,sd=k==='doorL'?1:k==='doorR'?-1:0,fz=k==='bumperF'?1:k==='bumperR'?-1:k==='hood'?-.4:-.5;
    V2.set(e[0]*sd+e[8]*fz,0,e[2]*sd+e[10]*fz).multiplyScalar(.8+kick*.35);V2.y=LIDS.includes(k)?2.4+kick*.35:1+kick*.15;if(dir){V2.x+=dir.x*kick*.3;V2.z+=dir.z*kick*.3}B.v.add(V2);B.w.set((Math.random()-.5)*6,(Math.random()-.5)*4,(Math.random()-.5)*6);loose.push({B,h,t:G.time,k,hit:0});G.audio?.part?.(k,V.clone())}
  const far=q=>(q.B.p.x-G.camera3.position.x)**2+(q.B.p.z-G.camera3.position.z)**2+(G.time-q.t)*30;
  function drop(q){const i=loose.indexOf(q);if(i<0)return;loose.splice(i,1);bodies.remove(q.B);view.freeSnapshot(q.h)}
  /** consequences of one hit, judged by how far the metal moved where the parts are */
  function after(v,h){const m=v.m,kind=v.M.kind,luck=v.luck,car=kind==='car',belt=m.belt??m.max[1]*.62,big=v.mass>4000?1.3:1;if(kind==='boat'){finish(v);return}
    const depth=(x,y,z,ax)=>Math.abs(disp(v,x,y,z)[ax]);
    if(car&&h.front){const c=Math.max(depth(0,m.min[1]+.35,m.max[2],2),depth(m.max[0]*.7,m.min[1]+.35,m.max[2],2),depth(-m.max[0]*.7,m.min[1]+.35,m.max[2],2)),top=depth(0,belt-.1,m.max[2]-.15,2);
      if(m.head)for(const [i,s] of [[0,1],[1,-1]])if(!v.lampX[i]&&depth(s*m.head[0],m.head[1],m.head[2],2)>.055){v.lampX[i]=1;bits(v,s*m.head[0],m.head[1],m.head[2])}
      if(v.pan.bumperF===1&&h.j>5||c>.34*luck[0]*big)lose(v,'bumperF',h.j*.3);else if(c>.085*luck[0]*big){free(v,'bumperF');side(v,'bumperF',depth(m.max[0]*.8,.5,m.max[2],2)>depth(-m.max[0]*.8,.5,m.max[2],2)?1:-1)}
      if(v.pan.hood===1&&h.j>11*luck[1])lose(v,'hood',h.j*.3);else if(top>.1*luck[1]){free(v,'hood');if(v.ang.hood)v.ang.hood.rest=clamp((top-.08)*1.25,.03,.62)}
      if(c>.13)glass(v,0,h.j>17?1:clamp(c*1.5,.25,.9))}
    if(car&&h.rear){const c=Math.max(depth(0,m.min[1]+.35,m.min[2],2),depth(m.max[0]*.7,m.min[1]+.35,m.min[2],2),depth(-m.max[0]*.7,m.min[1]+.35,m.min[2],2));
      if(m.tail)for(const [i,s] of [[2,1],[3,-1]])if(!v.lampX[i]&&depth(s*m.tail[0],m.tail[1],m.tail[2],2)>.055){v.lampX[i]=1;bits(v,s*m.tail[0],m.tail[1],m.tail[2])}
      if(v.pan.bumperR===1&&h.j>5||c>.34*luck[2]*big)lose(v,'bumperR',h.j*.3);else if(c>.085*luck[2]*big){free(v,'bumperR');side(v,'bumperR',depth(m.max[0]*.8,.5,m.min[2],2)>depth(-m.max[0]*.8,.5,m.min[2],2)?1:-1)}
      if(v.pan.boot===1&&h.j>12*luck[3])lose(v,'boot',h.j*.3);else if(c>.12*luck[3]){free(v,'boot');if(v.ang.boot)v.ang.boot.rest=clamp(c*1.1,.05,.7)}if(c>.16)glass(v,1,h.j>10?1:clamp(c*1.8,.3,.9))}
    if(car&&(h.left||h.right)){const s=h.left?1:-1,i=h.left?0:1,z=m.door?(m.door[0]+m.door[1])/2:0,c=depth(s*m.max[0],belt-.2,z,0),reach=m.door&&h.lz-h.w<m.door[1]&&h.lz+h.w>m.door[0];
      if(reach){if(v.pan[DOORS[i]]===1&&h.j>8||c>.27*luck[i])lose(v,DOORS[i],h.j*.25);else if(c>.12*luck[i])free(v,DOORS[i]);if(c>.07||h.j>7)glass(v,2+i,c>.13||h.j>9?1:.5);if(h.j>3.2)lose(v,MIRRORS[i],1)}else if(h.j>9)glass(v,2+i,.6);
      if(m.head&&!v.lampX[i]&&h.lz>m.wz1&&h.j>7)v.lampX[i]=1;if(m.tail&&!v.lampX[2+i]&&h.lz<m.wz0&&h.j>7)v.lampX[2+i]=1}
    // wheels: bent hub carriers, burst tyre when it was really hard
    if(car)for(let i=0;i<4;i++){const s=i&1?-1:1,z=i<2?m.wz1:m.wz0,q=disp(v,s*m.tw,m.wheelR,z),L=Math.hypot(q[0],q[2]),n=clamp((L-.05)/.32);if(n>v.hub[i]){v.hub[i]=n;if(n>.62&&h.j>13&&v.tyres[i])v.shootTyre(i)}}
    finish(v)}
  const side=(v,k,s)=>{if(v.ang[k])v.ang[k].s=s};
  function bits(v,x,y,z){if(v.camD>60)return;V.set(x,y,z).applyMatrix4(v.object.matrix);fx('glass',V.clone(),v.vel,7);snd('glass',V.clone(),.35,1.35)}
  /** summary values, handling, collision box, picture */
  function finish(v){const m=v.m,D=v.dmg,lim=limit(v),avg=(ax,s,L)=>{let q=0;for(const e of L){const r=disp(v,...e)[ax]*s;q+=Math.max(0,r)}return q/L.length},x=m.max[0]*.6,y=m.min[1]+.4;
    const cf=avg(2,-1,[[x,y,m.max[2]],[0,y,m.max[2]],[-x,y,m.max[2]]]),cr=avg(2,1,[[x,y,m.min[2]],[0,y,m.min[2]],[-x,y,m.min[2]]]);D.front=clamp(cf/lim.f);D.rear=clamp(cr/lim.r);D.left=clamp(avg(0,-1,[[m.max[0],y,m.wz1*.5],[m.max[0],y,0],[m.max[0],y,m.wz0*.5]])/lim.s);D.right=clamp(avg(0,1,[[-m.max[0],y,m.wz1*.5],[-m.max[0],y,0],[-m.max[0],y,m.wz0*.5]])/lim.s);D.roof=clamp(avg(1,-1,[[0,m.max[1],m.doorZ]])/lim.t);D.susp=Math.max(...v.hub);
    v.topY=Math.max((m.belt??m.max[1]*.62)+.04,m.max[1]-avg(1,-1,[[x*.7,m.max[1],m.doorZ-.2],[-x*.7,m.max[1],m.doorZ-.2]]));   // what it rests on when it lies on its roof
    if(!v.hz0){v.hz0=v.hz;v.cz0=v.cz}v.hz=v.hz0-(cf+cr)*.5;v.cz=v.cz0-(cf-cr)*.5;tune(v);view.wear(v);v.dirty=true;v.sleep=0;v.calm=false}
  /** handling factors; harsh enough to feel, never so harsh that a touch player cannot get home */
  function tune(v){const D=v.dmg,rearEngine=v.M.engine==='sport',body=clamp(((rearEngine?D.rear:D.front)-.16)/.7),e=D.engine=clamp(Math.max(body,(620-v.health)/620)),h=v.hub,af=(h[0]+h[1])/2,all=(af+(h[2]+h[3])/2)/2;v.hurt={p:1-.55*Math.pow(e,1.3),v:1-.38*e,mu:1-.16*all,br:1-.22*all,pull:clamp((h[1]-h[0])*.05+(h[3]-h[2])*.015,-.045,.045),lock:1-.32*Math.max(h[0],h[1])-.12*D.front}}
  /** bullet: hole in the metal or a cracked pane. p, dir in body space; the point is moved onto the real surface */
  function bullet(v,p,dir){if(v.M.kind==='heli'||v.camD>60)return null;const l=Math.hypot(dir.x,dir.y,dir.z)||1,d={x:dir.x/l,y:dir.y/l,z:dir.z/l},h=view.trace(v.M.geo,{x:p.x-d.x*1.2,y:p.y-d.y*1.2,z:p.z-d.z*1.2},d);if(!h)return null;ensure(v);
    if(h.slot===1&&v.m.ws){if(h.pane===0&&!v.glass[0])v.crack=[h.x,h.y];if(h.pane<6)glass(v,h.pane>3?h.pane-2:h.pane,h.pane&&Math.random()<.3?1:.3+Math.random()*.2)}else{if(v.holes.length>=8)v.holes.shift();v.holes.push([h.x,h.y,h.z,.009+Math.random()*.005])}view.wear(v);return h}
  /** a person was hit: shallow dent where they struck, cracked windscreen when fast */
  G.bus.on('vehicleHit',e=>{const v=e?.vehicle,a=e?.actor;if(!v||!a||!a.pos||v.M.kind!=='car'||v.mass>4000||v.removed||Math.abs(v.speed)<6)return;const s=Math.sin(v.yaw),c=Math.cos(v.yaw),dx=a.pos.x-v.pos.x,dz=a.pos.z-v.pos.z,lx=clamp(dx*c-dz*s,-v.hx*.8,v.hx*.8),f=v.speed>0?1:-1,q=Math.min(5.2,1.6+Math.abs(v.speed)*.13);
    crush(v,{x:v.pos.x+s*f*v.hz+c*lx,y:v.pos.y+.6,z:v.pos.z+c*f*v.hz-s*lx,nx:-s*f,nz:-c*f,j:q});if(f>0&&v.speed>11&&!(v.glass[0]>0)){v.crack=[lx,(v.m.belt||1)+.18];glass(v,0,clamp(v.speed*.025,.3,.6))}view.wear(v)});
  /** per frame: lids flap in the wind, bumpers drag, doors swing; parts that lie around */
  function update(v,dt){const o=v.loose;if(o.length&&v.camD<90&&(Math.abs(v.speed)>.15||!v.calm)){let calm=Math.abs(v.speed)<.15;const av=Math.abs(v.speed),n=Math.min(3,Math.ceil(dt/.017)),h=dt/n;for(const k of [...o]){const q=v.ang[k];if(!q)continue;for(let i=0;i<n;i++){let t=0,lo=0,hi=1.4;
          if(k==='hood'){const wind=Math.max(0,v.speed-9)**2*.0105;t=-(q.a-q.rest)*26-q.w*2.4+wind*Math.cos(q.a)*(q.a>.03?1:.25)+v.heaveV*-3+(av>3?Math.sin(G.time*31+v.id)*av*.05:0);hi=1.62}
          else if(k==='boot'){t=-(q.a-q.rest)*17-q.w*2.6+(v.ax<0?-v.ax*.35:0)-v.heaveV*5-Math.max(0,v.speed)*.12;hi=1.3}
          else if(k==='doorL'||k==='doorR'){const s=k==='doorL'?1:-1;t=-q.w*1.7-q.a*1.4-v.ax*-.32*Math.cos(q.a)+v.ay*-s*.55-Math.max(0,v.speed)*.05;hi=1.1}
          else{t=-(q.a-.2)*60-q.w*3+(av>1?Math.sin(G.time*(20+av)+v.id)*Math.min(14,av*.9):0);hi=.42}
          q.w+=t*h;q.a+=q.w*h;if(q.a<lo){q.a=lo;q.w*=-.3}else if(q.a>hi){q.a=hi;if(k==='hood'&&v.speed>17&&q.w>2){lose(v,k,2);break}q.w*=-.35}}if(Math.abs(q.w)>.02)calm=false;
        if(BUMPERS.includes(k)&&av>7&&v.grounded&&Math.random()<dt*(av>18?.045:.012)){lose(v,k,1);continue}
        if(BUMPERS.includes(k)&&av>5&&v.grounded&&v.camD<45&&Math.random()<dt*14){const m=v.m,z=k==='bumperF'?m.max[2]-.1:m.min[2]+.1;V.set(-(q.s||1)*m.max[0]*.8,.03,z).applyMatrix4(v.object.matrix);fx('sparks',V.clone(),null,2)}}
      v.calm=calm;v.dirty=true}
    // broken radiator: steam first, later black smoke comes from the health system
    const e=v.dmg;if(e.engine>.3&&v.engineOn&&!v.wrecked&&v.camD<70&&(v.steamT=(v.steamT||0)-dt)<=0){v.steamT=.16;const q=disp(v,0,v.m.belt||.8,v.m.max[2]*.75);V.set((Math.random()-.5)*.5,(v.m.belt||.8)+.05,(v.M.engine==='sport'?v.m.min[2]*.7:v.m.max[2]*.8+q[2]*.6)).applyMatrix4(v.object.matrix);fx('smoke',V.clone(),{n:1,size:.55+e.engine*.6,color:0xd4d8dc,alpha:.12+.2*e.engine,life:1.1,up:1.7})}}
  function parts(dt){if(!loose.length)return;for(const q of loose){if(q.B.sleep)continue;for(const v of G.vehicles.list){if(v.camD>70||Math.abs(v.pos.x-q.B.p.x)>4||Math.abs(v.pos.z-q.B.p.z)>4)continue;const s=Math.sin(v.yaw),c=Math.cos(v.yaw),x=q.B.p.x-v.pos.x,z=q.B.p.z-v.pos.z,a=x*c-z*s,b=x*s+z*c-v.cz;if(G.time-q.t<.5||Math.abs(a)>v.hx+.15||Math.abs(b)>v.hz+.15||q.B.p.y>v.pos.y+.8)continue;if(Math.abs(v.speed)>1.5&&G.time>q.hit){q.hit=G.time+.4;V.set(v.vel.x*.7+c*Math.sign(a)*1.5,1.2,v.vel.z*.7-s*Math.sign(a)*1.5);bodies.push(q.B,V2.copy(q.B.p).setY(q.B.p.y-.1),V)}}}
    // wake parts that a car drives into
    for(const q of loose)if(q.B.sleep)for(const v of G.vehicles.list)if(Math.abs(v.speed)>2&&Math.abs(v.pos.x-q.B.p.x)<3&&Math.abs(v.pos.z-q.B.p.z)<3){q.B.sleep=false;q.B.still=0;break}
    bodies.step(Math.min(dt,.05));for(const q of [...loose]){const v=q.B.v.y;if(q.vy<-2.2&&v>q.vy*.5&&G.time>(q.snd||0)){q.snd=G.time+.25;G.audio?.impact?.('metal',q.B.p.clone(),clamp(-q.vy*.1,.1,.6))}q.vy=v;if(q.B.sleep&&q.done){if(G.time-q.t>25&&far(q)-(G.time-q.t)*30>3600||G.time-q.t>240)drop(q);continue}M.compose(q.B.p,q.B.q,S.setScalar(1)).multiply(M2.makeTranslation(-q.h.c[0],-q.h.c[1],-q.h.c[2]));view.moveSnapshot(q.h,M);q.done=q.B.sleep}}
  /** removes everything that lies around (new game, save loaded) */
  const clear=()=>{while(loose.length)drop(loose[0])};
  G.bus.on('loaded',clear);
  function repair(v){v.crack=null;v.topY=0;if(!v.def)return;v.def=v.pan=v.ang=v.glass=v.lampX=v.hub=v.holes=null;delete v.dmg;delete v.hurt;delete v.loose;if(v.hz0){v.hz=v.hz0;v.cz=v.cz0}view.wear(v);v.dirty=true}
  /** 0 straight .. 1 scrap: what a workshop has to straighten and replace */
  const bodywork=v=>{if(!v?.def)return 0;const D=v.dmg;let n=(D.front+D.rear+D.left+D.right+D.roof)*.17+v.holes.length*.012;for(const k of PANELS)n+=v.pan[k]===2?.055:v.pan[k]===1?.025:0;for(let i=0;i<4;i++)n+=v.glass[i]*.02+v.lampX[i]*.02+v.hub[i]*.04;return clamp(n,.02,1)};
  /** plain object for the save file, null when the car is straight */
  const save=v=>!v?.def?null:{d:pack(v.def),p:{...v.pan},g:v.glass.map(x=>+x.toFixed(2)),l:[...v.lampX],h:v.hub.map(x=>+x.toFixed(2)),c:v.crack||undefined,b:v.holes.map(q=>q.map(x=>+x.toFixed(3))),s:+(v.scr||0).toFixed(2),t:[...v.tyres]};
  function load(v,o){if(!o||!v)return;const d=unpack(o.d||'');if(!d)return;repair(v);ensure(v);v.def=d;for(const k of PANELS)if(o.p?.[k]&&has(v,k)){if(o.p[k]===2)v.pan[k]=2;else free(v,k)}const n=(a,b,m)=>{for(let i=0;i<4;i++)b[i]=clamp(+a?.[i]||0,0,m)};n(o.g,v.glass,2);n(o.l,v.lampX,1);n(o.h,v.hub,1);v.holes=(o.b||[]).slice(0,8);v.scr=+o.s||0;v.crack=Array.isArray(o.c)?o.c.slice(0,2):null;if(o.t)for(let i=0;i<4;i++)v.tyres[i]=o.t[i]?1:0;finish(v);if(v.ang.hood)v.ang.hood.a=v.ang.hood.rest=clamp(v.dmg.front*.7,.05,.6);if(v.ang.boot)v.ang.boot.a=v.ang.boot.rest=clamp(v.dmg.rear*.7,.05,.6)}
  /** state for a shop preview, made from the saved form */
  function still(m,M,o){if(!o?.d)return null;const def=unpack(o.d);return def&&{def,pan:o.p||{},glass:(o.g||[0,0,0,0]).slice(0,4),lampX:(o.l||[0,0,0,0]).slice(0,4),holes:(o.b||[]).slice(0,8),crack:o.c,scr:o.s||0}}
  return{still,bodywork,crush,roof,blast,bullet,glass,lose,free,update,parts,repair,save,load,tune,disp,ensure,loose,bodies,clear}}
