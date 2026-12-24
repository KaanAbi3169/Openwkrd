// Third-person camera. Modes: foot | aim | scope | vehicle | death | cut. Positive pitch = camera above, looking down.
// API: yaw pitch mode shake(0..1) dip(m) cut({pos,look,fov,dur,ease})->Promise release(dur) setTarget(actor|{pos}|null,{dist,height}) snap() deathCam(killer)
import * as THREE from 'three';
import {clamp,damp,lerp,wrap,smooth} from '../core/util.js';

const EASE={linear:t=>t,inout:t=>t*t*(3-2*t),in:t=>t*t,out:t=>1-(1-t)*(1-t)};
const vec=(p,o)=>p.isVector3?o.copy(p):Array.isArray(p)?o.set(p[0],p[1],p[2]):o.set(p.x,p.y??0,p.z);

export default function create(G){
  const cam=G.camera3,I=G.input;cam.rotation.order='YXZ';
  const piv=new THREE.Vector3(),pos=new THREE.Vector3(),want=new THREE.Vector3(),look=new THREE.Vector3(),V=new THREE.Vector3(),q=new THREE.Quaternion(),M=new THREE.Matrix4(),UP=new THREE.Vector3(0,1,0);
  let dist=4.2,side=.35,height=1.55,fov=60,trauma=0,dipV=0,t=0,manual=0,ready=false,back=false,scopeEl=null,scopeOn=false,aimIn=0,lastAim=null,target=null,topt={},death=null,vehYaw=0,wasVeh=null,shoulder=1,occl=1e9,blend=0;
  const bP=new THREE.Vector3(),bQ=new THREE.Quaternion();
  const cut={on:false,t:0,dur:0,p0:new THREE.Vector3(),l0:new THREE.Vector3(),p1:new THREE.Vector3(),l1:new THREE.Vector3(),f0:60,f1:60,ease:EASE.inout,done:null};
  // thin poles, signs and bins must not make the camera jump
  const solid=b=>!(b.hx<.35&&b.hz<.35)&&b.tag!=='nocam'&&b.tag!=='glass'&&(b.y1-b.y0>.5||b.tag==='interior'&&b.y0>piv.y)&&b.y1>tallY;let tallY=-1e9;   // flat things do not count, except the ceiling of a room; tallY: only things that reach above this height count
  const ray=(o,dx,dy,dz,max)=>{const r=G.collision.raycast(o.x,o.y,o.z,dx,dy,dz,max,solid);let d=r?r.t:max;if(nCar)d=carRay(o,dx,dy,dz,d);return d};
  // Vehicles are not part of the static world. Those that stand near the figure are collected once per frame as two boxes: body up to the windows, cabin up to the roof.
  const CARS=[];let nCar=0;
  const carBox=(v,c,s,z0,z1,h)=>{const b=CARS[nCar]||(CARS[nCar]={});nCar++;const m=v.cz+(z0+z1)/2;b.c=c;b.s=s;b.x=v.pos.x+s*m;b.z=v.pos.z+c*m;b.hx=v.hx+.04;b.hz=(z1-z0)/2+.04;b.y0=v.pos.y-.3;b.y1=v.pos.y+h+.04};
  function cars(x,z,R,skip){nCar=0;const l=G.vehicles?.list;if(!l)return;for(const v of l){if(v===skip||v.removed||v.bike||v.sunk||v.kind==='boat'&&!v.pos)continue;const dx=v.pos.x-x,dz=v.pos.z-z,q=R+(v.rad||3);
      if(dx*dx+dz*dz>q*q||nCar>22)continue;const sp=Math.abs(v.speed||0);v._cam=sp<(v._cam?4:1.5);if(!v._cam||Math.abs(v.tip||0)>.6)continue;   // traffic that drives past must not push the view around
      const c=Math.cos(v.yaw),s=Math.sin(v.yaw),h=v.height||1.45,hz=v.hz;if(h>1.9)carBox(v,c,s,-hz,hz,h);else{carBox(v,c,s,-hz,hz,h*.68);carBox(v,c,s,-hz*.74,hz*.36,h)}}}
  function carRay(o,dx,dy,dz,best){for(let i=0;i<nCar;i++){const b=CARS[i];if(b.y1<=tallY)continue;const rx=o.x-b.x,rz=o.z-b.z,lx=rx*b.c-rz*b.s,lz=rx*b.s+rz*b.c,mx=dx*b.c-dz*b.s,mz=dx*b.s+dz*b.c;let t0=-1e9,t1=best;
      if(Math.abs(mx)<1e-9){if(Math.abs(lx)>b.hx)continue}else{const u=(-b.hx-lx)/mx,w=(b.hx-lx)/mx;t0=Math.max(t0,Math.min(u,w));t1=Math.min(t1,Math.max(u,w))}
      if(Math.abs(mz)<1e-9){if(Math.abs(lz)>b.hz)continue}else{const u=(-b.hz-lz)/mz,w=(b.hz-lz)/mz;t0=Math.max(t0,Math.min(u,w));t1=Math.min(t1,Math.max(u,w))}
      if(Math.abs(dy)<1e-9){if(o.y<b.y0||o.y>b.y1)continue}else{const u=(b.y0-o.y)/dy,w=(b.y1-o.y)/dy;t0=Math.max(t0,Math.min(u,w));t1=Math.min(t1,Math.max(u,w))}
      if(t0<=t1&&t1>0&&t0<best)best=Math.max(0,t0)}return best}
  /** top of the solid boxes and cars that hold this point, or -1e9 (a ray that starts inside a box does not see it) */
  let top=-1e9,IX=0,IY=0,IZ=0,IM=0;const IN=b=>{if(b.y1>top&&IY>b.y0&&IY<b.y1+IM&&solid(b)){const x=IX-b.x,z=IZ-b.z;if(Math.abs(x*b.c-z*b.s)<b.hx+IM&&Math.abs(x*b.s+z*b.c)<b.hz+IM)top=b.y1}};
  function inside(x,y,z,m=0){top=-1e9;IX=x;IY=y;IZ=z;IM=m;G.collision.query(x,z,.02+m,IN);for(let i=0;i<nCar;i++){const b=CARS[i],dx=x-b.x,dz=z-b.z;if(b.y1>top&&y>b.y0&&y<b.y1+m&&Math.abs(dx*b.c-dz*b.s)<b.hx+m&&Math.abs(dx*b.s+dz*b.c)<b.hz+m)top=b.y1}return top>-1e8}
  /** free distance from o along d (unit) for a small lens sphere: centre ray plus four feelers */
  function freeDist(o,dx,dy,dz,max){let d=ray(o,dx,dy,dz,max+.25)-.25;const l=Math.hypot(dx,dz)||1,rx=-dz/l,rz=dx/l,w=.24;
    for(let i=0;i<4;i++){const a=i<2?(i?w:-w):0,b=i>1?(i>2?w:-w):0;const tx=dx*max+rx*a,ty=dy*max+b,tz=dz*max+rz*a,n=Math.hypot(tx,ty,tz);d=Math.min(d,ray(o,tx/n,ty/n,tz/n,max+.12)-.12)}return Math.max(.12,d)}
  /** keep landscape FOV, widen the vertical one in portrait so the scene is not a slit */
  const fitFov=f=>{const a=cam.aspect||1.7;if(a>=1.2)return f;const h=2*Math.atan(Math.tan(f*Math.PI/360)*1.2);return Math.min(86,2*Math.atan(Math.tan(h/2)/a*.8)*180/Math.PI)};
  function setScope(on){if(on===scopeOn)return;scopeOn=on;G.bus.emit('scope',{on});if(G.ui?.scope){G.ui.scope(on);return}
    if(!scopeEl&&on){scopeEl=document.createElement('div');scopeEl.className='nz';scopeEl.style.cssText='position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 50% 50%,transparent 0,transparent 43vmin,#050506 43.6vmin,#050506 100%)';
      scopeEl.innerHTML='<i style="position:absolute;left:calc(50% - 43vmin);width:86vmin;top:50%;height:1px;background:#0a0a0acc"></i><i style="position:absolute;top:calc(50% - 43vmin);height:86vmin;left:50%;width:1px;background:#0a0a0acc"></i><i style="position:absolute;left:calc(50% - 2px);top:calc(50% - 2px);width:5px;height:5px;border-radius:9px;background:#ff3b30"></i>';G.uiRoot.prepend(scopeEl)}
    if(scopeEl)scopeEl.style.display=on?'':'none'}

  function readLook(dt){const s=G.state.d.settings,k=(s.sens||1)*(fov/60)*(C.mode==='aim'?.8:1),dx=I.look.dx*k,dy=I.look.dy*k*(s.invertY?-1:1);
    if(dx||dy){C.yaw=wrap(C.yaw-dx);C.pitch+=dy;manual=C.mode==='vehicle'?1.7:1.4;aimIn=0}else manual=Math.max(0,manual-dt);return Math.hypot(dx,dy)}

  // ground below the lens; under a bridge the deck is not the ground
  const under=p=>{const y=G.collision.groundAt(p.x,p.z);if(y>p.y+3&&p.x<2900&&G.city.baseHeight){const b=G.city.baseHeight(p.x,p.z);if(b<y-3)return b}return y};
  // Over the shoulder there is often something low between lens and figure: a dumpster, a parked car. The boom then swings up and looks over it, a little ahead of time, instead of jumping forward.
  const LEADS=[0,.15,.3,.45],V2=new THREE.Vector3(),OVER=[.1,.2,.32,.45,.58,.72,.86,1,1.15,1.3];let shX=0,rise=0,riseV=0,hop=0,hopV=0,mid=1,over=false,mvx=0,mvz=0,clearUp=false;
  const boom=(o,q,sy,cy)=>{const c=Math.cos(q);return ray(o,-sy*c,Math.sin(q),-cy*c,dist+.2)};
  /** smallest extra pitch that frees the boom; without one, the pitch that gains most when the figure stands close to a wall */
  function lookOver(o,p,sy,cy){const f0=boom(o,p,sy,cy),full=dist*.94;clearUp=true;if(f0>=full)return 0;let bf=f0,be=0;for(const e of OVER){if(p+e>1.32)break;const f=boom(o,p+e,sy,cy);if(f>=full)return e;if(f>bf){bf=f;be=e}}clearUp=false;return f0<1.9&&bf>f0+.3?be:0}
  function place(dt){ // apply cam from pivot + yaw/pitch/dist/side
    const y=C.yaw+(back?Math.PI:0),p=C.pitch,sy=Math.sin(y),cy=Math.cos(y),cp=Math.cos(p),sp=Math.sin(p);
    // shoulder shift, itself blocked by walls
    let sx=side*shoulder;if(Math.abs(sx)>.02){const sg=Math.sign(sx),f=ray(piv,-cy*sg,0,sy*sg,Math.abs(sx)+.22)-.22;const m=clamp(f,0,Math.abs(sx));shX=ready&&over?damp(shX,m,m<shX?(m<.1?40:16):7,dt):m;sx=sg*shX
      // the shoulder view must not look past the corner that hides the figure
      if(over){const q=p,c=Math.cos(q),w=Math.min(dist,boom(want.set(piv.x-cy*sx,piv.y,piv.z+sy*sx),q,sy,cy)-.25),ex=-cy*sx-sy*c*w,ey=Math.sin(q)*w,ez=sy*sx-cy*c*w,l=Math.hypot(ex,ey,ez),e=l>.3&&ray(piv,ex/l,ey/l,ez/l,l)<l-.05?0:1;mid=ready?damp(mid,e,e?3:12,dt):e;sx*=mid}}
    want.set(piv.x-cy*sx,piv.y,piv.z+sy*sx);
    let up=0,ok=false;if(over){up=lookOver(want,p,sy,cy);ok=clearUp;if(Math.abs(mvx)+Math.abs(mvz)>1){V2.set(want.x+mvx*.42,want.y,want.z+mvz*.42);const u=lookOver(V2,p,sy,cy);if(clearUp&&u>up)up=u}}
    if(ready){const w=up>rise?7.5:3.2,h=Math.min(dt,.034);riseV+=((up-rise)*w*w-2*w*riseV)*h;rise+=riseV*h}else{rise=up;riseV=0}if(rise<.002&&up===0)rise=riseV=0;const q=p+rise,cq=Math.cos(q),dx=-sy*cq,dy=Math.sin(q),dz=-cy*cq;
    if(ok)tallY=piv.y+1.2;let free=freeDist(want,dx,dy,dz,dist);tallY=-1e9;
    if(!ready||free<occl)occl=ready?damp(occl,free,occl-free>.5?45:28,dt):free;else occl=damp(occl,free,4.5,dt);
    const d=Math.min(occl,free+.05,dist);
    pos.set(want.x+dx*d,want.y+dy*d,want.z+dz*d);
    let lift=0;if(over){let need=0;for(const k of LEADS)if(inside(pos.x+mvx*k,pos.y+need,pos.z+mvz*k,.08)&&(k||ready))need=Math.max(need,Math.min(1.6,top+.16-pos.y));if(ready){const w=need>hop?9:4,h=Math.min(dt,.034);hopV+=((need-hop)*w*w-2*w*hopV)*h;hop=Math.max(0,hop+hopV*h)}else{hop=need;hopV=0}
      if(inside(pos.x,pos.y+hop,pos.z,.04))hop=top+.06-pos.y;
      if(hop>.004&&G.interiors?.current){ // no room above the shelf: stay below the ceiling and come closer instead
        const m=Math.max(0,ray(pos,0,1,0,hop+.22)-.22);if(m<hop){hop=m;hopV=0;if(inside(pos.x,pos.y+hop,pos.z,.04)){const ex=pos.x-piv.x,ey=pos.y+hop-piv.y,ez=pos.z-piv.z,l=Math.hypot(ex,ey,ez)||1,k=Math.max(.15,ray(piv,ex/l,ey/l,ez/l,l)-.2)/l;if(k<1)pos.set(piv.x+ex*k,piv.y+ey*k-hop,piv.z+ez*k)}}}
      if(hop>.004){pos.y+=hop;lift=hop}}else hop=0;
    const g=under(pos)+.28;if(pos.y<g){lift+=g-pos.y;pos.y=g}
    if(pos.x<2900){const w=(G.terrain?.waterHeight?.(pos.x,pos.z)??G.city.SEA)+.3;if(pos.y<w){lift+=w-pos.y;pos.y=w}}
    cam.position.copy(pos);cam.rotation.set(-p-rise*.8-Math.atan2(lift*.6,Math.max(1,d)),wrap(y+Math.PI),0);
    C.free=d;ready=true}
  function finish(dt,f,k=8){fov=damp(fov,f,k,dt);
    if(blend>0){blend=Math.max(0,blend-dt/.45);const e=EASE.inout(blend);cam.position.lerp(bP,e);cam.quaternion.slerp(bQ,e)}
    // shake: rotational, squared trauma, smooth noise
    if(trauma>0){const s=trauma*trauma,n=(a,b)=>Math.sin(t*a+b)*.6+Math.sin(t*a*1.7+b*3.1)*.4;cam.rotateZ(n(31,1)*s*.07);cam.rotateX(n(37,4)*s*.055);cam.rotateY(n(29,7)*s*.055);trauma=Math.max(0,trauma-dt*1.5)}
    const ff=fitFov(fov);if(Math.abs(cam.fov-ff)>.02){cam.fov=ff;cam.updateProjectionMatrix()}}
  const startBlend=()=>{if(ready&&!cut.on){blend=1;bP.copy(cam.position);bQ.copy(cam.quaternion)}};

  /** is the way from the figure to the trailing pivot blocked? */
  const inside_=(x,y,z)=>{const dx=piv.x-x,dy=piv.y-y,dz=piv.z-z,l=Math.hypot(dx,dy,dz);if(l<.03)return false;if(inside(piv.x,piv.y,piv.z))return true;V.set(x,y,z);return ray(V,dx/l,dy/l,dz/l,l)<l-.01};
  function foot(dt,a){const s=G.state.d.settings,inside=!!G.interiors?.current,aim=!!a.aiming,scoped=!!a.scoped,sprint=a.sprinting&&a.speed>5;
    const m=scoped?'scope':aim?'aim':'foot';if(m!==C.mode){if(C.mode==='vehicle'){occl=1.5;startBlend()}C.mode=m;if(m!=='foot'){lastAim=null}}
    shoulder=(s.shoulder??(s.lefty?'l':'r'))==='l'?-1:1;const moved=readLook(dt);
    C.pitch=clamp(C.pitch,-1.05,1.2);
    // aim magnetism for touch: strong while snapping on, then soft; any look input wins
    if(aim&&!scoped&&a.autoAim&&I.lastDevice!=='kb'&&moved<.02*dt*60){if(a.autoAim!==lastAim){lastAim=a.autoAim;aimIn=.4}G.actors.bodyPos(a.autoAim,V);V.sub(cam.position);const ty=Math.atan2(V.x,V.z),tp=-Math.atan2(V.y,Math.hypot(V.x,V.z));const k=aimIn>0?11:3.2;aimIn=Math.max(0,aimIn-dt);const e=1-Math.exp(-k*dt);C.yaw=wrap(C.yaw+wrap(ty-C.yaw)*e);C.pitch+=(clamp(tp,-1,1.1)-C.pitch)*e}
    else if(!aim&&!manual&&a.speed>1.2&&!a.lock&&!a.dead){ // gentle drift behind the runner
      const r=wrap(a.yaw-C.yaw),k=(I.lastDevice==='kb'?.35:1)*(sprint?1.5:1);C.yaw=wrap(C.yaw+Math.sin(r)*k*dt*clamp(a.speed/5));C.pitch=damp(C.pitch,.1,.5*k,dt)}
    else if(a.lock&&!manual){const r=wrap(Math.atan2(a.lock.pos.x-a.pos.x,a.lock.pos.z-a.pos.z)-C.yaw);if(Math.abs(r)>.5)C.yaw=wrap(C.yaw+r*1.6*dt)}
    back=I.is('lookback')&&!aim;
    if(scoped){piv.set(a.pos.x+Math.sin(C.yaw)*.25,a.pos.y+(a.crouch?1.1:1.62),a.pos.z+Math.cos(C.yaw)*.25);cam.position.copy(piv);const sw=.0022;cam.rotation.set(-C.pitch+Math.sin(t*1.1)*sw,wrap(C.yaw+Math.PI+Math.sin(t*.7)*sw),0);a.object.visible=false;occl=.4;setScope(true);finish(dt,C.scopeFov,14);return}
    setScope(false);
    const hd=a.swimming?1.75:a.isDown?.8:a.crouch?1.12:inside?1.5:1.58;height=damp(height,hd,9,dt);dipV=damp(dipV,0,7,dt);
    let climb=0;if(a.camRise&&a.motion&&G.time<a.camRise.t+a.camRise.dur+.3){const r=a.camRise;climb=EASE.inout(clamp((G.time-r.t)/r.dur))*r.h}const tx=a.pos.x,ty=a.pos.y+a.stepOff+climb+height-dipV,tz=a.pos.z;
    if(!ready||Math.abs(piv.x-tx)+Math.abs(piv.z-tz)>7)piv.set(tx,ty,tz);else{const fk=aim?26:17;piv.x=damp(piv.x,tx,fk,dt);piv.z=damp(piv.z,tz,fk,dt);piv.y=damp(piv.y,ty,a.grounded?13:22,dt)}
    const K=s.camDist==='near'?.74:s.camDist==='far'?1.22:1;   // over the shoulder: the figure stands left or right of the middle
    dist=damp(dist,aim?(inside?1.5:1.85):inside?2.5*Math.min(1,K):a.swimming?4.8:(sprint?5.0:4.25)*K,aim?13:6,dt);side=damp(side,aim?.58:inside?.34:sprint?.42:.55,aim?13:5,dt);
    cars(tx,tz,dist+1,a.vehicle);
    // the pivot trails behind; around a corner it may not end up in what the figure has just passed
    if(inside_(tx,ty,tz))piv.set(tx,ty,tz);
    over=!aim;mvx=a.vel.x;mvz=a.vel.z;place(dt);over=false;nCar=0;if(C.free<.75)a.object.visible=false;
    finish(dt,aim?(G.combat?.weapons?.[a.weapon]?.zoom||44):(inside?62:sprint?55:50)+(s.fov||0),aim?13:6)}

  const near=n=>{if(cam.near!==n){cam.near=n;cam.updateProjectionMatrix()}};let near0=.2;
  /** driver's eye inside a real cabin; the head follows the chassis, look input turns it */
  const cE=new THREE.Euler(0,0,0,'YXZ'),cQ=new THREE.Quaternion();let hx=0,hz=0;
  function cockpit(dt,a,v,cb){const m=cb.meta[v.M.geo];if(!C.inCar){C.inCar=true;near0=cam.near;C.yaw=v.yaw;C.pitch=.05;blend=0;hx=hz=0}C.mode='vehicle';wasVeh=v;setScope(false);vehT+=dt;const moved=readLook(dt);C.pitch=clamp(C.pitch,-.55,.75);near(.08);let r=wrap(C.yaw-v.yaw);const as=Math.abs(v.speed||0);
    if(manual<=0||(as>9&&manual<.7&&!moved)){r=damp(r,clamp((v.steerA||0)*.55,-.22,.22),4,dt);C.pitch=damp(C.pitch,.05,3,dt)}r=clamp(r,-2.3,2.3);C.yaw=wrap(v.yaw+r);
    hx=damp(hx,clamp(-(v.w0||0)*(v.speed||0)*.0022,-.035,.035),6,dt);hz=damp(hz,clamp(-(v.ax||0)*.004,-.03,.04),6,dt);back=I.is('lookback');
    pos.set(m.eye[0]+hx+Math.sin(r)*.05,m.eye[1],m.eye[2]+.06+hz+Math.abs(Math.sin(r))*.04).applyMatrix4(v.object.matrix);cam.position.copy(pos);cE.set(-C.pitch,r+Math.PI+(back?Math.PI:0),0);cam.quaternion.copy(v.object.quaternion).multiply(cQ.setFromEuler(cE));
    a.object.visible=false;ready=false;occl=1e9;piv.copy(pos);if(as>30)trauma=Math.max(trauma,clamp((as-30)*.004,0,.12));finish(dt,66+8*smooth(8,52,as),6)}
  function leaveCab(){C.inCar=false;near(near0);ready=false}
  function vehicle(dt,a){const v=a.vehicle,cb=G.vehicles.view?.cabins;if(I.pressed('view')&&a.seat===0&&cb?.has(v)){C.cockpit=!C.cockpit}
    if(C.cockpit&&a.seat===0&&!a.dead&&!v.wrecked&&!v.tip&&!I.is('aim')&&cb?.has(v)){cockpit(dt,a,v,cb);return}if(C.inCar){leaveCab();C.yaw=v.yaw;C.pitch=.16;ready=false}
    if(C.mode!=='vehicle'||wasVeh!==v){startBlend();if(wasVeh!==v)vehYaw=v.yaw;C.mode='vehicle';wasVeh=v;setScope(false)}
    const sp=v.speed||0,as=Math.abs(sp),big=clamp((v.hz-2)/3,0,2.2),air=v.model==='heli',bike=v.hx<.6,boat=v.model==='boat';shoulder=1;
    const moved=readLook(dt);C.pitch=clamp(C.pitch,air?-.7:-.35,1.15);
    const aiming=(I.is('aim')||I.is('fire'))&&a.autoAim;
    if(aiming&&!manual){G.actors.bodyPos(a.autoAim,V);const r=wrap(Math.atan2(V.x-cam.position.x,V.z-cam.position.z)-C.yaw);C.yaw=wrap(C.yaw+r*(1-Math.exp(-3*dt)))}
    else if(manual<=0||(as>9&&manual<.7&&!moved)){ // settle behind: blend of heading and travel direction
      let h=v.yaw;if(sp>4&&v.vel){const r=wrap(Math.atan2(v.vel.x,v.vel.z)-v.yaw);h=v.yaw+clamp(r,-.6,.6)*.55}
      const st=(v.controls?.steer||0);h-=0*st;const k=as<1.2?(vehT<1.2?2.5:.0):lerp(1.4,4.4,clamp(as/18));C.yaw=wrap(C.yaw+wrap(h-C.yaw)*(1-Math.exp(-k*dt)));if(as>1.2||vehT<1.2)C.pitch=damp(C.pitch,(air?.2:.125)+big*.03,1.8,dt)}
    vehT+=dt;back=I.is('lookback');
    const vh=v.height||v.h||1.45,f=clamp(as/50),la=Math.min(1.7,as*.05)*Math.sign(sp||1);height=damp(height,vh*.55+.52+big*.35,6,dt);dipV=damp(dipV,0,7,dt);
    const tx=v.pos.x+Math.sin(v.yaw)*la*(back?-1:1),ty=v.pos.y+height-dipV,tz=v.pos.z+Math.cos(v.yaw)*la*(back?-1:1);
    if(!ready||Math.abs(piv.x-tx)+Math.abs(piv.z-tz)>14)piv.set(tx,ty,tz);else{piv.x=damp(piv.x,tx,32,dt);piv.z=damp(piv.z,tz,32,dt);piv.y=damp(piv.y,ty,11,dt)}
    // compensate the follow lag so the car never outruns the lens
    dist=damp(dist,(air?9.5:boat?8.5:bike?4.4:3.9+v.hz*1.6)+big*1.4+f*1.1,4,dt);side=damp(side,0,8,dt);
    if(as>30)trauma=Math.max(trauma,clamp((as-30)*.006,0,.2));
    place(dt);finish(dt,54+15*smooth(6,52,as)+(v.nitroActive?7:0),4)}
  let vehT=0;

  function deathView(dt,a){C.mode='death';setScope(false);death.t+=dt/Math.max(.05,G.timeScale||1);const e=death.t;C.yaw=wrap(C.yaw+.1*dt/Math.max(.05,G.timeScale||1));C.pitch=damp(C.pitch,.5,1.2,dt/Math.max(.05,G.timeScale||1));back=false;
    const y=a.pos.y+.5;if(!ready)piv.set(a.pos.x,y,a.pos.z);piv.x=damp(piv.x,a.pos.x,10,dt);piv.y=damp(piv.y,y+1.15,6,dt);piv.z=damp(piv.z,a.pos.z,10,dt);dist=lerp(2.9,6.2,EASE.out(clamp(e/4)));side=damp(side,0,5,dt);place(dt);finish(dt,52,4)}

  function follow(dt,o){const p=o.pos||o;C.mode='target';readLook(dt);C.pitch=clamp(C.pitch,-.4,1.2);setScope(false);back=false;const ty=p.y+(topt.height??1.4);if(!ready||piv.distanceToSquared(V.set(p.x,ty,p.z))>200)piv.copy(V);else piv.set(damp(piv.x,p.x,20,dt),damp(piv.y,ty,12,dt),damp(piv.z,p.z,20,dt));if(!manual&&o.yaw!=null&&(o.speed||0)>1)C.yaw=wrap(C.yaw+wrap(o.yaw-C.yaw)*(1-Math.exp(-2*dt)));dist=damp(dist,topt.dist??(o.hz?3.1+o.hz*1.45:4.2),5,dt);side=damp(side,0,5,dt);place(dt);finish(dt,topt.fov??58)}

  function stepCut(dt){C.mode='cut';setScope(false);cut.t+=dt;const u=cut.dur>0?clamp(cut.t/cut.dur):1,e=cut.ease(u);pos.lerpVectors(cut.p0,cut.p1,e);look.lerpVectors(cut.l0,cut.l1,e);const g=G.collision.groundAt(pos.x,pos.z)+.2;if(pos.y<g)pos.y=g;
    cam.position.copy(pos);M.lookAt(pos,look,UP);cam.quaternion.setFromRotationMatrix(M);fov=lerp(cut.f0,cut.f1,e);ready=false;blend=0;finish(dt,fov,60);if(u>=1&&cut.done){const f=cut.done;cut.done=null;f()}}

  G.bus.on('vehicleHit',e=>{const v=G.player?.vehicle;if(e&&v&&e.vehicle===v&&!e.actor)C.shake(clamp((e.impulse||0)*.035,0,.75))});
  G.bus.on('enterVehicle',()=>{vehT=0;manual=0});

  const C={syncsSeats:true,cockpit:false,inCar:false,yaw:0,pitch:.16,mode:'foot',free:4,scopeFov:16,get fov(){return fov},
    shake(n){trauma=clamp(trauma+(n||0),0,1)},dip(m){dipV=Math.min(.5,dipV+m)},
    /** cinematic move from the current view (or cut instantly with dur 0). Holds until the next cut() or release(). */
    cut({pos:p,look:l,fov:f,dur=0,ease='inout'}={}){const first=!cut.on;if(cut.done){const d=cut.done;cut.done=null;d()}
      if(first){cut.p0.copy(cam.position);cam.getWorldDirection(V);cut.l0.copy(cam.position).addScaledVector(V,8)}else{cut.p0.copy(pos);cut.l0.copy(look)}
      if(p)vec(p,cut.p1);else cut.p1.copy(cut.p0);if(l)vec(l,cut.l1);else cut.l1.copy(cut.l0);cut.f0=fov;cut.f1=f||fov;cut.t=0;cut.dur=dur;cut.ease=typeof ease==='function'?ease:EASE[ease]||EASE.inout;cut.on=true;
      return new Promise(r=>{cut.done=r;if(!(dur>0)){pos.copy(cut.p1);look.copy(cut.l1)}})},
    /** back to gameplay; smooth=true glides instead of cutting */
    release(smooth_=false){const was=cut.on;cut.on=false;if(cut.done){const d=cut.done;cut.done=null;d()}target=null;death=null;if(was){ready=false;if(smooth_===true){blend=1;bP.copy(cam.position);bQ.copy(cam.quaternion)}}},
    setTarget(o,opts={}){target=o&&o!==G.player?o:null;topt=opts;if(o&&o.yaw!=null)C.yaw=o.yaw},
    snap(){ready=false;occl=1e9;blend=0;manual=0;const p=G.player;if(p){C.yaw=p.yaw;C.pitch=.1;wasVeh=null}},
    deathCam(by){death={t:0};if(by&&by.pos&&by!==G.player){C.yaw=Math.atan2(G.player.pos.x-by.pos.x,G.player.pos.z-by.pos.z)+Math.PI+.35}C.pitch=.12;occl=3},
    lateUpdate(dt){t+=dt;try{G.actors.syncSeats?.(dt)}catch(e){console.error('[seats]',e)}const a=G.player;if(!a)return;if(C.inCar&&(cut.on||target||death))leaveCab();if(cut.on){stepCut(dt);return}if(target){follow(dt,target);return}if(death){deathView(dt,a);return}if(a.vehicle)vehicle(dt,a);else{if(C.inCar)leaveCab();if(wasVeh){wasVeh=null}foot(dt,a)}},
    always(dt){if(G.paused&&cut.on){t+=dt;stepCut(dt)}},
    onStart(){cut.on=false;target=null;death=null;C.snap();C.lateUpdate(1/60)},
  };
  return C}
