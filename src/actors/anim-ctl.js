// Animation controller: base locomotion/state -> full-body action -> upper overlay -> additive (lean, look, recoil) -> weapon IK -> legs.
import {Solver,sample,mix,FS,PB,PL,PR,GL,GR,J,M_ALL,M_UP,M_ARMS,M_RARM,qmul,qmulc,qrot,qeuler,qlerp,qframe} from './anim-rig.js';
import {UPPER,LOOPS,ROOT} from './anim-poses.js';
import {Ragdoll} from './anim-rag.js';
import {GUNS,GUNQ} from './anim-guns.js';
import {Gait} from './anim-gait.js';
const ZERO={x:0,y:0,z:0},PI=Math.PI,TAU=PI*2,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=t=>{t=clamp(t);return t*t*(3-2*t)},ang=a=>{a=(a+PI)%TAU;return a<0?a+PI:a-PI};
const F1=new Float32Array(FS),F2=new Float32Array(FS),F3=new Float32Array(FS),F4=new Float32Array(FS),Q=new Float32Array(32),V=new Float32Array(24);
const ALIAS={Punch:'Punch_Right',punch:'Punch_Right',punch_left:'Punch_Left',kick:'Kick_Right',die:'fall_back',Death:'fall_back',death:'fall_back',hit:'HitRecieve',Hit:'HitRecieve',roll:'Roll',interact:'Interact',wave:'Wave',hands_up:'handsup',surrender:'handsup',dance:'dance1',knockdown:'fall_back',Idle_Sword:'guard',slash:'swing',Sword_Slash:'swing',type:'sit_type',work:'kneel_work',lean:'lean_wall'};
const PROP={phone:'phone',text:'phone',radio:'radio',smoke:'cig',drink:'bottle',eat:'food',bag:'bag',curl:null};
const HOLD=new Set(['fall_back','fall_front','lie_back','lie_front']);
/** damped spring towards x: s[k] value, s[k+1] velocity; w stiffness (1/s), z damping ratio */
/** 1-exp(-k*dt) for whole k: the same few values for every actor of a frame, so they are kept per dt */
const KDT=[0,1,2,3].map(()=>({dt:-1,v:new Float64Array(48)}));let kdn=0,kdc=KDT[0];const kdt=dt=>{if(kdc.dt===dt)return;for(const t of KDT)if(t.dt===dt){kdc=t;return}kdc=KDT[kdn=kdn+1&3];kdc.dt=dt;for(let k=0;k<48;k++)kdc.v[k]=1-Math.exp(-k*dt)},KD=k=>kdc.v[k];
const spring=(s,k,x,w,z,dt)=>{const n=dt>.034?2:1,h=dt/n;for(let i=0;i<n;i++){s[k+1]+=(w*w*(x-s[k])-2*z*w*s[k+1])*h;s[k]+=s[k+1]*h}return s[k]};
// Getting up: the feet go round the hips, never through them (a straight line may lead through the hip joint and the knee would whip round).
const AR=[0,0,0,0],footAng=(f,e)=>{const q=e?PR:PL;return Math.atan2(f[q]-f[PB]-(e?-.1:.1),f[q+2]-f[PB+2])};
function around(a,b,k,way){for(let e=0;e<2;e++){const q=e?PR:PL,h=e?-.1:.1,ax=a[q]-a[PB]-h,az=a[q+2]-a[PB+2],bx=b[q]-b[PB]-h,bz=b[q+2]-b[PB+2],A=Math.atan2(ax,az),d=way[e]+ang(Math.atan2(bx,bz)-A-way[e]),r=Math.hypot(ax,az)*(1-k)+Math.hypot(bx,bz)*k,t=A+d*k;AR[e*2]=a[PB]+(b[PB]-a[PB])*k+h+Math.sin(t)*r;AR[e*2+1]=a[PB+2]+(b[PB+2]-a[PB+2])*k+Math.cos(t)*r}}
export class Anim{
  constructor(rig){this.rig=rig;this.S=new Solver(rig);this.out=new Float32Array(FS);this.snap=new Float32Array(FS);this.fade=0;this.fadeT=1;
    this.loco={speed:0,strafe:0,aiming:false,aimPitch:0,aimYaw:0,crouch:false,air:false,swim:false,drive:false,steer:0,sit:false,seatY:null,pose:null,combat:false,drunk:0,injured:0,look:null,panic:false,grips:null,seat:null,upright:0,talk:0,idle:null,root:null,at:null,floor:null,bal:null};
    this.R=new Float64Array([0,0,0,1]);this.key='';this.way=[0,0];this.keyT=0;this.ph=Math.random();this.time=Math.random()*20;this.act=null;this.up=null;this.v=0;this.th=0;this.rev=1;this.aw=0;this.gw=0;this.cw=0;this.ap=0;this.ay=0;this.lean=0;this.pit=0;this.vp=0;this.sq=0;this.sv=0;this.ly=0;this.lp=0;this.yaw=null;this.yr=0;this.kick=0;this.fx=0;this.fxv=0;this.fz=0;this.fzv=0;this.steer=0;
    this.gun=null;this.gk=null;this.rl=0;this.rlD=1;this.rag=null;this.down=null;this.idleClip='idle';this.first=true;this.trig=0;this.onStep=null;this.gq=new Float32Array(4);this.gp=new Float32Array(3);this.prop=null;this.yOff=0;this.poseClip=null;this.g=new Gait();this.sp=new Float32Array(14);this.mv=0;this.rw=0;this.sw2=0;this.vz=0;this.vx=0;this.af=0;this.al=0;this.effort=0;this.armK=1;this.posture=0;this.shrug=0;this.tk=0;this.wob=0;this.drop=0;this.dv=0;this.ic='';this.io='';this.ib=1;this.rc=[0,1].map(()=>({w:0,to:0,x:0,y:0,z:0,up:1}));this.pn=[0,1].map(()=>({on:false,x:0,y:0,z:0,a:0}))}
  /* ---- public ---- */
  setLoco(o){Object.assign(this.loco,o)}
  play(name,o={}){if(!name){this.stop();return 0}name=ALIAS[name]||name;if(name==='reload')return this.reload(o.dur||1.6);if(name==='shoot'||name==='Gun_Shoot'){this.fire();return .1}
    if(name==='getup')return this.getUp(o);if(name==='ragdoll'){this.ragdoll();return 1.2}
    const c=this.rig.clip(name);if(!c)return 0;const up=o.upper!==undefined?o.upper:UPPER.has(name),loop=o.loop!==undefined?o.loop:LOOPS.has(name);
    const old=up?this.up:this.act;if(old&&old.name===name&&loop&&!old.end)return c.dur;
    if(this.rag&&!up){this.snapshot(.3);this.rag=null}
    if(o.pin)this.pn[0].on=this.pn[1].on=false;
    const L={name,c,t:o.at||0,w:up&&old?old.w:0,loop,sp:o.speed||1,fade:o.fade===undefined?(up?.18:.14):o.fade,end:false,hold:o.hold!==undefined?o.hold:HOLD.has(name),onEnd:o.onEnd,mask:o.mask==='right'?M_RARM:o.mask==='arms'?M_ARMS:M_UP,force:o.force||HOLD.has(name),rise:o.rise,pin:o.pin||null,floorY:o.floorY,prop:PROP[name]};
    if(up)this.up=L;else{if(this.act||!L.fade)this.snapshot(L.fade);if(this.act)L.w=1;this.act=L;this.down=name==='fall_front'||name==='lie_front'?'front':HOLD.has(name)?'back':null}
    return c.dur/L.sp}
  stop(which){if(which!=='upper'&&this.act){this.snapshot(.22);this.act=null;this.down=null}if(which!=='full')if(this.up)this.up.end=true}
  playing(n){return(this.act&&(!n||this.act.name===n))||(this.up&&!this.up.end&&(!n||this.up.name===n))||false}
  snapshot(t){this.snap.set(this.out);this.fade=this.fadeT=Math.max(.001,t)}
  land(k=1){this.sv+=2.2*clamp(k,.2,2)}
  flinch(dx=0,dz=1,k=1){this.fxv+=-dz*9*k*-1;this.fzv+=-dx*9*k}
  /** a push at shoulder height moves the trunk first; direction of the push in model space */
  push(dx,dz,k=1){this.sp[1]+=dz*3.4*k;this.sp[3]-=dx*3.4*k}
  fire(k=1){this.kick=Math.min(1.6,this.kick+k*(this.gk?this.gk.kick:1));this.trig=.35}
  reload(d=1.6){this.rl=this.rlD=d;return d}
  /** hold a hand at a place in the world (door handle, edge of a door); call it every frame, otherwise the hand lets go. up: palm up (1) or down (-1) */
  reach(side,x,y,z,up=1){const r=this.rc[side];r.x=x;r.y=y;r.z=z;r.up=up;r.to=1}
  hands(dt){const S=this.S,R=this.loco.at;for(let s=0;s<2;s++){const r=this.rc[s];if(!r.to&&!r.w)continue;r.w=clamp(r.w+(r.to&&R?dt/.3:-dt/.28));r.to=0;if(!R||r.w<=0)continue;
      const k=1/R[3],c=Math.cos(this.yaw),n=Math.sin(this.yaw),dx=(r.x-R[0])*k,dz=(r.z-R[2])*k,x=dx*c-dz*n,y=(r.y-R[1])*k,z=dx*n+dz*c,h=(s?12:8)*3,fx=x-S.P[h],fz=z-S.P[h+2],l=Math.hypot(fx,fz)||1;
      S.arm(s,x-fx/l*.07,y,z-fz/l*.07,fx/l,-.08,fz/l,s?.35:-.35,.8*r.up,0,s?-.6:.6,-1,-.35,ease(r.w));if(s)this.gr=.8;else this.gl=.8}}
  /** feet that stand on the ground while the body is moved by a clip (getting in and out of a car): each foot keeps its place in the world during its time span */
  pin(A,F){const R=this.loco.at;for(let s=0;s<2;s++){const [t0,t1]=A.pin[s],q=this.pn[s],p=s?PR:PL,j=s?80:68;if(A.t<t0||A.t>t1+.38){q.on=false;continue}const c=Math.cos(this.yaw),n=Math.sin(this.yaw),k=R[3];
      if(!q.on){const O=this.out,x=O[p]*k,z=O[p+2]*k;q.on=true;q.x=R[0]+x*c+z*n;q.z=R[2]-x*n+z*c;q.y=R[1]+O[p+1]*k;q.a=this.yaw+Math.atan2(2*(O[j]*O[j+2]+O[j+3]*O[j+1]),1-2*(O[j]*O[j]+O[j+1]*O[j+1]))}
      const w=A.t<t1?1:1-ease((A.t-t1)/.38),dx=(q.x-R[0])/k,dz=(q.z-R[2])/k;F[p]+=(dx*c-dz*n-F[p])*w;if(A.floorY!=null)q.y+=(A.floorY+.023*k-q.y)*.3;F[p+1]+=((q.y-R[1])/k-F[p+1])*w+.32*w*(1-w);F[p+2]+=(dx*n+dz*c-F[p+2])*w;const h=ang(q.a-this.yaw)/2;Q[16]=0;Q[17]=Math.sin(h);Q[18]=0;Q[19]=Math.cos(h);qlerp(F,j,F,j,Q,16,w)}}
  /** collapse into physics. base = velocity of the body, imp = velocity given by the hit (world m/s), o: h height of the hit, tone, legs, flat, dead */
  ragdoll(base,imp,o){if(!this.rag)this.rag=new Ragdoll();const R=this.R;this.rag.ext=false;this.rag.start(this.S,R,this.yaw||0,base||ZERO,imp||null,o);this.env||(this.env={floor:()=>R[1]});this.act=null;this.up=null;this.down='rag';this.g.reset();this.gl=this.gr=.1}
  /** pelvis of the first frame of the get-up clip, so the body can be laid over the place where it really lies */
  lie(front,o){const c=this.rig.clip(front?'getup_front':'getup_back').data;o[0]=c[PB];o[1]=c[PB+2];return o}
  /** stand up from the pose the body has right now: limbs gather under the body first, then the clip runs */
  getUp(o={}){const r=this.rag&&this.rag.on?this.rag:null,front=o.front??(r?!r.faceUp:this.down==='front');if(r){r.pose(this.S,this.R,this.yaw||0);this.S.store(this.out);r.on=false;this.S.pk=r.bends(this.S)}this.rag=null;const n=front?'getup_front':'getup_back',c=this.rig.clip(n).data;let m=0;for(let j=0;j<21;j++){const k=j*4,d=Math.abs(this.out[k]*c[k]+this.out[k+1]*c[k+1]+this.out[k+2]*c[k+2]+this.out[k+3]*c[k+3]);m=Math.max(m,2*Math.acos(Math.min(1,d)))}
    const T=clamp(.3+m*.2,.34,.9),sp=o.speed||1;this.act=null;this.fade=0;const d=this.play(n,{...o,fade:0,at:-T*.55*sp});this.act.w=1;this.snapshot(T);for(let e=0;e<2;e++){const w=footAng(this.out,e),d=ang(footAng(c,e)-w);this.way[e]=Math.abs(d)>2.2&&d*ang((e?-1.571:1.571)-w)<0?d-Math.sign(d)*6.2832:d}this.key=null /* whatever it did before the fall (falling, driving): the next change of key must not cut this blend short */;return d+T*.55}
  /* ---- update ---- */
  update(dt,yaw){const L=this.loco;this.time+=dt;if(this.yaw===null)this.yaw=yaw;const yr=dt>0?clamp(ang(yaw-this.yaw)/dt,-9,9):0;this.yaw=yaw;kdt(dt);const kd=KD;this.yr+=(yr-this.yr)*kd(8);
    if(this.rag&&this.rag.on){const r=this.rag;if(!r.ext)r.step(dt,this.env);if(!r.done){r.pose(this.S,this.R,yaw);this.S.store(this.out);this.out[GL]=this.out[GR]=.1;r.done=r.asleep}return}
    let key='stand';if(L.drive)key=typeof L.drive!=='string'||L.drive==='car'?'drive':L.drive;else if(L.sit)key=typeof L.sit!=='string'?'sit':L.sit;else if(L.swim)key='swim';else if(L.air)key='air';else if(L.pose)key='pose:'+L.pose;
    if(key!=='stand')this.g.on=false;if(key!==this.key){if(!this.first&&this.key!==null){const was=this.key;this.snapshot(key==='air'?.1:was==='air'?.09:key==='drive'||was==='drive'?.25:.3);if(was==='air'&&key==='stand')this.land(this.keyT>.9?1.7:.8)}this.key=key;this.keyT=0}else this.keyT+=dt;
    // base
    this.yOff=0;const B=F1;const rig=this.rig;
    if(key==='stand')this.stand(B,dt);
    else if(key==='air'){if(L.air!=='fall'&&this.keyT<.5&&L.air!=='dive')sample(B,rig.clip('jump'),.12+this.keyT,false);else{sample(B,rig.clip('fall'),this.time,true);if(L.air!=='fall'){sample(F2,rig.clip('jump'),.5,false);mix(B,F2,B,ease((this.keyT-.5)/.35))}}}
    else if(key==='swim'){this.v+=(Math.hypot(L.speed,L.strafe)-this.v)*kd(6);const w=ease((this.v-.3)/.9);this.sw=(this.sw||0)+dt*clamp(this.v/1.6,.6,1.6);if(w<1)sample(B,rig.clip('tread'),this.time,true);if(w>0){sample(w<1?F2:B,rig.clip('swim'),this.sw,true);if(w<1)mix(B,B,F2,w)}}
    else if(key==='drive'||key==='bike'){this.steer+=(clamp(L.steer||0,-1,1)-this.steer)*kd(10);sample(B,rig.clip(key),(this.steer+1)/2,false);if(key==='bike'&&Math.abs(L.speed)<.6&&this.keyT>.4){B[PL]+=.16;B[PL+1]+=.0;}
      if(key==='bike'&&L.upright){const u=L.upright;qeuler(Q,0,-u,0,0);qmul(B,0,Q,0,B,0);qeuler(Q,0,u*.8,0,0);qmul(B,24,Q,0,B,24)} // chopper: sits up straight, eyes stay on the road
      // motorbike seat anchors (vehicles seatPos) lie .36 below the saddle surface
      if(L.seatY!=null)this.yOff=L.seatY-(key==='drive'?.26:.40)}
    else{const n=key.startsWith('pose:')?key.slice(5):key,c=rig.clip(n)||rig.clip('idle');sample(B,c,c.dur<=1&&c.n===2?0:this.time,true);if(L.seatY!=null&&L.sit)this.yOff=L.seatY-.45;if(L.seatY!=null&&L.drive)this.yOff=L.seatY-(n==='bike_passenger'?.40:.26)}
    // full-body action
    const A=this.act;let root=null;if(A){A.t+=dt*A.sp;if(!A.force&&A.loop&&Math.hypot(L.speed,L.strafe)>.5&&key==='stand')this.stop('full')}
    if(this.S.pk&&!(this.act&&this.act.c.name.startsWith('getup')))this.S.pk=null;if(this.act){const A=this.act;A.w=A.fade>0?Math.min(1,A.w+dt/A.fade):1;const D=A.c.dur;let w=ease(A.w);if(!A.loop&&!A.hold&&!(ROOT[A.name]&&ROOT[A.name].atEnd)&&A.t>D-.16)w*=clamp((D-A.t)/.16);
      if(A.w>=1&&(A.loop||A.hold||A.t<D-.16))this.g.on=false;sample(F2,A.c,Math.max(0,A.t),A.loop);if(A.rise){const k=ease((A.t/D-.2)/.55)*(A.rise-1.5);F2[PB+1]+=k;F2[PL+1]+=k;F2[PR+1]+=k}if(A.pin&&L.at)this.pin(A,F2);mix(B,B,F2,w);
      if(!A.loop&&A.t>=D){if(!A.hold){root=ROOT[A.name];this.act=null;if(root&&root.atEnd){this.snap.set(B);const y=A.rise||root.y;for(const p of [PB,PL,PR]){this.snap[p+1]-=y;this.snap[p+2]-=root.z}this.fade=this.fadeT=.15;this.out.set(this.snap);this.g.on=false}else root=null}const f=A.onEnd;A.onEnd=null;if(f)f()}}
    // transition from snapshot
    if(root){B.set(this.snap)}else if(this.fade>0){this.fade-=dt;const k=ease(1-this.fade/this.fadeT);if(k<1){const up=this.S.pk&&this.act;if(up)around(this.snap,B,k,this.way);mix(B,this.snap,B,k);if(up){B[PL]=AR[0];B[PL+2]=AR[1];B[PR]=AR[2];B[PR+2]=AR[3]}}}
    // overlay
    const U=this.up;if(U){U.t+=dt*U.sp;if(!U.loop&&U.t>U.c.dur-U.fade)U.end=true;U.w=clamp(U.w+(U.end?-dt:dt)/Math.max(.01,U.fade));if(U.end&&U.w<=0){this.up=null;if(U.onEnd)U.onEnd()}else{sample(F2,U.c,U.t,U.loop);mix(B,B,F2,ease(U.w),U.mask)}}
    else if(L.panic&&key==='stand'&&this.v>1.5){sample(F2,rig.clip('panic_arms'),this.time,true);mix(B,B,F2,1,M_ARMS)}
    // gathering the limbs after a fall: arms (and trunk) may have to come from anywhere, but not faster than an arm can
    if(this.S.pk&&dt>0){const O=this.out,lim=8.5*dt;for(const j of ARMJ){const d=Math.abs(O[j]*B[j]+O[j+1]*B[j+1]+O[j+2]*B[j+2]+O[j+3]*B[j+3]),a=2*Math.acos(Math.min(1,d));if(a>lim)qlerp(B,j,O,j,B,j,lim/a)}}
    this.out.set(B);this.first=false;
    this.additive(B,dt,kd,key);
    const S=this.S;S.torso(B);this.place(dt,B,key,kd)}
  /** standing, walking, running, sneaking: upper body and pelvis from the authored cycles, feet from the footwork module */
  stand(B,dt){const L=this.loco,rig=this.rig,g=this.g,kd=KD,sc=L.root?L.root[3]:1,vt=Math.hypot(L.speed,L.strafe)/sc;this.v+=(vt-this.v)*kd(32);const v=this.v;
    if(vt>.15){let t=Math.atan2(-L.strafe,L.speed);if(v<.3)this.th=t;const lim=this.rev<0?1.75:1.92;const back=Math.abs(t)>lim;this.rev=back?-1:1;this.th+=ang(t-this.th)*kd(14)}
    this.cw+=((L.crouch?1:0)-this.cw)*kd(9);const cw=this.cw>.004?this.cw:0;
    const idle=L.combat&&!L.aiming&&!this.long?'guard':L.idle||(this.effort>.72&&v<.3?'pant':this.idleClip);
    if(idle!==this.ic){this.io=this.ic;this.ic=idle;this.ib=this.io&&this.mv<.5?0:1}if(this.ib<1)this.ib=Math.min(1,this.ib+dt/.7);
    // body weights follow the speed with a little delay, so arms and trunk swing into a new gait instead of switching
    const mt=L.bal&&L.bal.on?0:ease((v-.08)/.8);this.mv+=(mt-this.mv)*kd(mt>this.mv?12:6);let mv=this.mv;if(mv<.004)mv=0;else if(mv>.996)mv=1;const rt=ease((v-2.1)/1.5)*(1-cw),st=ease((v-5)/1.6)*(1-cw);this.rw+=(rt-this.rw)*kd(9);this.sw2+=(st-this.sw2)*kd(6);const rw=this.rw<.004?0:this.rw>.996?1:this.rw,sw=this.sw2<.01?0:this.sw2>.99?1:this.sw2;
    if(mv<1){sample(B,rig.clip(idle),this.time,true);if(this.ib<1){sample(F2,rig.clip(this.io),this.time,true);mix(B,F2,B,ease(this.ib))}if(cw){sample(F2,rig.clip('crouch'),this.time,true);mix(B,B,F2,cw)}if(this.aw>.01){ // aiming stance: feet apart, right foot back
        const w=this.aw*(1-cw);B[PL]+=.03*w;B[PL+2]+=.12*w;B[PR]-=.04*w;B[PR+2]-=.1*w;B[PB+1]-=.03*w}g.readHome(B)}
    const th=this.th,mth=this.rev<0?ang(th+PI):th;this.py=(this.py||0)+((v>.1?mth*(L.aiming?.45:.62)*mv:0)-(this.py||0))*kd(13);const py=Math.abs(this.py)<.004?0:this.py;
    const w=ease((v-1.9)/1.4)*(1-cw);g.shape(v,w,st,this.af*Math.cos(th)-this.al*Math.sin(th),cw,this.rev);g.wide=.03*cw+.02*this.aw+.05*(L.drunk||0);
    if(mv>0){const M=mv<1?F3:B,ph=this.rev<0?.5-g.ph:g.ph;if(rw<1)sample(M,rig.clip('walk_u'),ph,true);
      if(rw>0){const R=rw<1?F2:M;if(sw<1)sample(R,rig.clip('run_u'),ph,true);if(sw>0){const Z=sw<1?F4:R;sample(Z,rig.clip('sprint_u'),ph,true);if(sw<1)mix(R,R,Z,sw)}if(rw<1)mix(M,M,R,rw)}
      const ak=this.armK*(rw<.5?clamp(.35+v*.42):1),aq=(1-ak)*(1-rw);if(aq>.02)mix(M,M,rig.hang||(rig.hang=hang(rig)),aq,M_ARMS)
      if(cw){sample(F2,rig.clip('crouch_walk'),ph,true);mix(M,M,F2,ease(cw))}
      if(py){Q[0]=0;Q[1]=Math.sin(py/2);Q[2]=0;Q[3]=Math.cos(py/2);qmul(M,0,Q,0,M,0);const h=Math.sin(-py/6),hc=Math.cos(py/6);Q[4]=0;Q[5]=h;Q[6]=0;Q[7]=hc;for(const j of [2,3,4])qmul(M,j*4,Q,4,M,j*4)}
      const inj=L.injured||0;if(inj>0){const d=Math.max(0,Math.sin(g.ph*TAU+PI*.6));M[PB+1]-=.07*inj*d;qeuler(Q,0,.05*inj,0,-.12*inj*d);qmul(M,0,M,0,Q,0)}
      if(mv<1)mix(B,B,M,mv)}
    if(L.root&&!g.on&&!this.first&&this.out[PL+1]<.5)g.seize(this.out,L.root,this.yaw,L);
    g.run(B,L,dt,this.yaw,v,th,py,mv,this.af,this.yr,this.onStep)}
  /** everything that rides on top of the pose: inertia of trunk, arms and head, landing, hits, breathing, posture, look-at */
  additive(B,dt,kd,key){const L=this.loco,X=this.sp,g=this.g;
    this.sv+=(-160*this.sq-17*this.sv)*dt;this.sq=clamp(this.sq+this.sv*dt,-.05,.34);this.fxv+=(-140*this.fx-15*this.fxv)*dt;this.fx+=this.fxv*dt;this.fzv+=(-140*this.fz-15*this.fzv)*dt;this.fz+=this.fzv*dt;this.kick*=Math.exp(-13*dt);this.trig=Math.max(0,this.trig-dt*3);if(this.rl>0)this.rl=Math.max(0,this.rl-dt);
    const stand=key==='stand',free=stand&&!this.act;let roll=0,pitch=0,sx=0,sy=0,sz=0,nx=0,ny=0,nz=0;   // s: each of the three spine joints, n: neck; small turns are added up and applied once
    // acceleration of the body in its own frame, forward and to the left
    if(stand&&dt>0){const vz=L.speed,vx=-L.strafe,af=clamp((vz-this.vz)/dt+0*this.yr*vx,-22,22),al=clamp((vx-this.vx)/dt+this.yr*this.v,-22,22);this.vz=vz;this.vx=vx;this.af+=(af-this.af)*kd(22);this.al+=(al-this.al)*kd(16)}else{this.vz=L.speed;this.vx=-L.strafe;this.af*=1-kd(10);this.al*=1-kd(10)}
    const on=free?1:0,bal=L.bal&&L.bal.on?L.bal:null;
    const bk=bal?.55+.45*clamp(bal.k):0,bz=bal?clamp(L.speed*.17,-.34,.42)*bk:0,bx=bal?clamp(L.strafe*.15,-.34,.34)*bk:0;   // losing balance: the trunk goes first, the feet follow
    pitch=spring(X,0,clamp(this.af*.0165*(bal?.3:1),-.24,.3)*on+bz,11,.58,dt);roll=spring(X,2,clamp(-this.al*.017*(bal?.3:1),-.3,.3)*on+bx,10,.62,dt);const tw=spring(X,4,clamp(this.yr*.035,-.22,.22)*on,9,.5,dt),sag=spring(X,6,clamp(-this.af*.006,-.12,.12)*on,9,.32,dt),sas=spring(X,8,clamp(this.al*.005,-.1,.1)*on,9,.34,dt);
    const fl=spring(X,10,bal?clamp(bal.k,0,1):0,bal?16:6,.8,dt);
    const dr=L.drunk||0;if(dr>0&&stand){const t=this.time;roll+=dr*(.13*Math.sin(t*1.7)+.06*Math.sin(t*2.9+1));pitch+=dr*(.05+.08*Math.sin(t*1.13+2));B[PB]+=dr*.05*Math.sin(t*1.7+.4);qeuler(Q,0,.18*dr,.12*dr*Math.sin(t*.9),.16*dr*Math.sin(t*1.3+1));qmul(B,24,B,24,Q,0)}
    if(Math.abs(roll)+Math.abs(pitch)+Math.abs(this.fx)+Math.abs(this.fz)+Math.abs(tw)>.002){qeuler(Q,0,pitch*.62+this.fx*.1,0,roll*.75+this.fz*.1);qmul(B,0,Q,0,B,0);sx=pitch*.14-this.fx*.26;sy=tw*.33;sz=roll*.1-this.fz*.22;if(on){nx=-pitch*.6;nz=-roll*.55}}
    if(this.sq){B[PB+1]-=this.sq;qeuler(Q,0,this.sq*.7,0,0);qmul(B,8,Q,0,B,8);qmul(B,12,Q,0,B,12);qeuler(Q,0,-this.sq*1.1,0,0);qmul(B,24,B,24,Q,0)}
    // breathing: calm at rest, deep and fast after a sprint; posture of this person
    if(dt>0)this.effort=clamp(this.effort+(this.v>5.2?dt/7:-dt/13));
    if(stand){this.bt=(this.bt||0)+dt*(.27+.55*this.effort);const e=this.effort,br=Math.sin(this.bt*TAU),k=(.008+.045*e)*(1-.5*this.mv),up=k*br+this.shrug;sx+=this.posture/3-k*br*.5+.05*e*(1-this.mv);nx+=-this.posture*.8+k*br;const u=up*.5;Q[0]=Q[1]=0;Q[2]=u;Q[3]=1-u*u*.5;qmul(B,28,Q,0,B,28);Q[2]=-u;qmul(B,44,Q,0,B,44)}
    if(sx||sy||sz){qeuler(Q,0,sx,sy,sz);qmul(B,8,Q,0,B,8);qmul(B,12,Q,0,B,12);qmul(B,16,Q,0,B,16)}
    // arms trail behind the trunk, and fly out when the balance goes
    const lk=1-Math.max(this.aw,this.gw);if(free&&lk>.05&&(Math.abs(sag)+Math.abs(sas)+fl>.004)){const f=fl*lk;const w=f>.01?Math.sin(this.time*13)*.22*f:0;qeuler(Q,0,sag*lk-f*.35+w,0,sas*lk+f*.95);qmul(B,32,Q,0,B,32);qeuler(Q,0,sag*lk-f*.35-w,0,sas*lk-f*.95);qmul(B,48,Q,0,B,48)}
    // talking: small nods, and a hand that talks along when nothing else keeps it busy
    if(L.talk||this.tk>.01){this.tk+=((L.talk?1:0)-this.tk)*kd(5);const w=this.tk,t=this.time,n=Math.sin(t*5.3)*Math.sin(t*1.9+1);if(free&&!this.up&&lk>.5&&key==='stand'){sample(F2,this.rig.clip('talk1'),t,true);mix(B,B,F2,ease(w)*.8*(1-this.rw),M_RARM)}qeuler(Q,0,(.03+.05*n)*w,.05*w*Math.sin(t*2.3),.02*w*n);qmul(B,24,B,24,Q,0)}
    // look-at: the head leads into a turn
    let ly=0,lp=0;const k=L.look;if(k&&!this.down&&!(this.act&&!this.act.loop)){ly=clamp(ang(k.yaw||0),-1.25,1.25);lp=clamp(k.pitch||0,-.7,.7);if(Math.abs(ang(k.yaw||0))>2.2)ly=lp=0}if(on)ly=clamp(ly+clamp(this.yr*.11,-.5,.5),-1.25,1.25);this.ly+=(ly-this.ly)*kd(7);this.lp+=(lp-this.lp)*kd(7);
    const lw=1-this.aw,lk2=Math.abs(this.ly)+Math.abs(this.lp)>.004&&lw>0;if(lk2){nx-=this.lp*lw*.35;ny=this.ly*lw*.38}if(nx||ny||nz){qeuler(Q,0,nx,ny,nz);qmul(B,20,Q,0,B,20)}
    if(lk2){const y=this.ly*lw,p=-this.lp*lw;qeuler(Q,0,p*.65,y*.5,0);qmul(B,24,Q,0,B,24);qeuler(Q,0,0,y*.12,0);qmul(B,16,Q,0,B,16)}}
  /** weapon handling on top of the solved torso, then the legs */
  place(dt,B,key,kd){const S=this.S,D=S.D,P=S.P,L=this.loco;if(!B)return;const g=this.gk,long=!!(g&&g.long);this.long=long;
    const busy=!!(this.act&&!(this.act.loop&&this.act.name==='idle'))||key==='swim'||key==='bike'||(key==='drive'&&!L.aiming)||(this.prop&&!L.aiming);const upb=this.up&&!this.up.end;
    const aim=L.aiming&&!busy&&(!g||g.aim!==false)&&key!=='air'||(L.aiming&&key==='air');const rl=this.rl>0?1-this.rl/this.rlD:0;
    this.aw+=((aim&&!(upb&&!UPPER_OK.has(this.up.name))?1:0)-this.aw)*kd(aim?16:9);if(this.aw<.004)this.aw=0;this.ap+=((L.aimPitch||0)-this.ap)*kd(22);this.ay+=(ang((L.aimYaw||0)-this.ay))*kd(22);
    const hold=g&&!busy&&!upb&&(long||this.rl>0)&&key!=='climb';this.gw+=((hold?1:0)-this.gw)*kd(hold?10:14);if(this.gw<.004)this.gw=0;
    const aw=ease(this.aw),pt=this.ap+this.kick*.05*aw,yw=this.ay;
    const rlk=rl>0?Math.min(1,Math.min(rl,1-rl)*7):0;
    if(aw>0){ // steady chest in aim space
      const sit=key==='drive'||key==='sit'||key==='passenger';const blade=!g||g.free?-.12:long?-.62:-.3;qeuler(Q,0,-pt*.62+(long?.12:.05),yw*(sit?.75:1)+blade,0);const t=aw;for(let j=2;j<=4;j++){qlerp(Q,8,D,0,Q,0,(j-1)/3);qlerp(D,j*4,D,j*4,Q,8,t)}
      for(let j=2;j<=4;j++){const p=j-1,o=this.rig.off;qrot(P,j*3,D,p*4,o[j*3],o[j*3+1],o[j*3+2]);P[j*3]+=P[p*3];P[j*3+1]+=P[p*3+1];P[j*3+2]+=P[p*3+2]}}
    S.neck(B);if(aw>0){qeuler(Q,0,-pt*.85+(long?.1:.02),yw,long&&g.long!==2?-.16:0);qlerp(Q,8,D,16,Q,0,.55);qlerp(D,20,D,20,Q,8,aw);const o=this.rig.off;qrot(P,18,D,20,o[18],o[19],o[20]);P[18]+=P[15];P[19]+=P[16];P[20]+=P[17];qlerp(D,24,D,24,Q,0,aw)}
    S.arms(B);
    const w=Math.max(aw,ease(this.gw));let gl=B[GL],gr=g?(g.grip||.85):B[GR];if(this.prop)gr=B[GR]>0?Math.max(.4,B[GR]):.4;
    if(w>0&&g&&!g.melee){
      // barrel direction and up vector: carry (chest space) -> aim
      const cp=Math.cos(pt),ax=Math.sin(yw)*cp,ay=Math.sin(pt),az=Math.cos(yw)*cp; // aim dir
      const ux=-Math.sin(yw)*ay,uy=cp,uz=-Math.cos(yw)*ay,rx=-Math.cos(yw),rz=Math.sin(yw); // up, right
      const run=clamp((this.v-2.5)/2);const c=long?CARRY[g.long===2?2:run>.5?1:0]:RELOAD;
      qrot(V,0,D,16,c.d[0],c.d[1],c.d[2]);qrot(V,3,D,16,c.u[0],c.u[1],c.u[2]);qrot(V,6,D,16,c.p[0],c.p[1],c.p[2]);const m=(P[24]+P[36])/2,mY=(P[25]+P[37])/2,mZ=(P[26]+P[38])/2;V[6]+=m;V[7]+=mY;V[8]+=mZ;
      let sx=P[36],sy=P[37],sz=P[38],t=aw*(1-rlk*.8);const kb=this.kick*.045; // R shoulder
      let px,py,pz;if(long){const s=g.stock-kb;px=sx+ax*s+ux*g.dy-rx*.035;py=sy+ay*s+uy*g.dy;pz=sz+az*s+uz*g.dy-rz*.035}else{const s=(g.reach||.47)-kb;px=m+ax*s+ux*.12+rx*.025;py=mY+ay*s+uy*.12;pz=mZ+az*s+uz*.12+rz*.025}
      const kk=this.kick*.09;let dx=V[0]+(ax+ux*kk-V[0])*t,dy=V[1]+(ay+uy*kk-V[1])*t,dz=V[2]+(az+uz*kk-V[2])*t,vx=V[3]+(ux-V[3])*t,vy=V[4]+(uy-V[4])*t,vz=V[5]+(uz-V[5])*t;px=V[6]+(px-V[6])*t;py=V[7]+(py-V[7])*t;pz=V[8]+(pz-V[8])*t;
      if(rlk>0){vx+=-rx*.55*rlk;vz+=-rz*.55*rlk;dy+=.18*rlk}
      let l=1/Math.sqrt(dx*dx+dy*dy+dz*dz);dx*=l;dy*=l;dz*=l;l=vx*dx+vy*dy+vz*dz;vx-=dx*l;vy-=dy*l;vz-=dz*l;l=1/Math.sqrt(vx*vx+vy*vy+vz*vz);vx*=l;vy*=l;vz*=l;
      const nx=vy*dz-vz*dy,ny=vz*dx-vx*dz,nz=vx*dy-vy*dx; // up x dir = left: the right palm faces left
      qrot(V,9,D,16,-.75,-1,-.35);S.arm(1,px,py,pz,dx,dy,dz,nx,ny,nz,V[9]+(long&&aw>.5?rx*.5:0),V[10],V[11],w);
      // left hand on the fore-end (slides back until it is reachable), or supporting the pistol, or fetching a magazine
      let lw=g.one&&!rlk?0:w;if(key==='drive')lw=0;S.palm(1,V,12);const Lx=P[24],Ly=P[25],Lz=P[26];let qx,qy,qz,f=[0,0,0],n=[0,0,0];const sc=g.s||1;
      const at=(y,z,x)=>{const a=(z-g.g[1])*sc,b=(y-g.g[0])*sc;qx=V[12]+dx*a+vx*b+nx*x;qy=V[13]+dy*a+vy*b+ny*x;qz=V[14]+dz*a+vz*b+nz*x};
      if(long||g.fore){let z=g.fore[1];for(let i=0;i<6;i++){at(g.fore[0]-.035,z,.012);if((qx-Lx)**2+(qy-Ly)**2+(qz-Lz)**2<.235)break;z-=.05}
        FN(f,dx*.72-nx*.62+vx*.25,dy*.72-ny*.62+vy*.25,dz*.72-nz*.62+vz*.25);FN(n,vx-nx*.25,vy-ny*.25,vz-nz*.25)}
      else{at(g.g[0]-.03,g.g[1]+.022,.052);FN(f,dx*.75-nx*.5+vx*.35,dy*.75-ny*.5+vy*.35,dz*.75-nz*.5+vz*.35);FN(n,-nx+vx*.2,-ny+vy*.2,-nz+vz*.2)}
      if(rlk>0){const hx=qx,hy=qy,hz=qz,mg=g.mag||[g.g[0]-.12,g.g[1]];at(mg[0]-.05,mg[1],.02);const Mx=qx,My=qy,Mz=qz;qrot(V,15,D,0,.19,-.02,.14);const bx=P[0]+V[15],by=P[1]+.1+V[16],bz=P[2]+V[17];
        const a=ease(rl/.18),b=ease((rl-.26)/.2),c2=ease((rl-.5)/.2),e=ease((rl-.84)/.14);const mx=Mx+(bx-Mx)*(b-c2),my=My+(by-My)*(b-c2),mz=Mz+(bz-Mz)*(b-c2),q=a*(1-e);qx=hx+(mx-hx)*q;qy=hy+(my-hy)*q;qz=hz+(mz-hz)*q;const tap=rl>.68&&rl<.84?Math.sin((rl-.68)/.16*PI)*.035:0;qx+=vx*tap;qy+=vy*tap;qz+=vz*tap}
      if(lw>0){qrot(V,9,D,16,.7,-1,-.15);S.arm(0,qx,qy,qz,f[0],f[1],f[2],n[0],n[1],n[2],V[9],V[10],V[11],lw);gl=gl+((long?.62:.7)-gl)*lw}
      gr=.92}
    else if(aw>0){ // bare hands / melee: pointing the fist guard
      const c=this.rig.clip('guard');sample(F2,c,this.time,true);const keep=S.D[16];for(let i=7;i<15;i++){qlerp(F2,i*4,B,i*4,F2,i*4,aw)}S.arms(F2);gl=gr=Math.max(gl,.9)}
    if(this.yOff){for(let j=0;j<15;j++)P[j*3+1]+=this.yOff;B[PL+1]+=this.yOff;B[PR+1]+=this.yOff}
    if(key==='bike'&&L.grips&&aw<1){const g=L.grips,s=L.seat,y=L.seatY||0,w=ease(this.keyT/.3)*(1-aw); // hands on the real handlebar (points in vehicle space)
      S.arm(0,g[0]-s[0],g[1]-s[1]+y,g[2]-s[2],-.2,-.12,1,-.1,-1,-.05,1,-.1,-.5,w);S.arm(1,g[3]-s[0],g[4]-s[1]+y,g[5]-s[2],.2,-.12,1,.1,-1,-.05,-1,-.1,-.5,w)}
    if(key==='bike'&&Math.abs(L.speed)<.6&&this.keyT>.35){const y=this.yOff;B[PL]=.33;B[PL+1]=.05-Math.min(0,-y*0);B[PL+2]=.1;Q[0]=Q[1]=Q[2]=0;Q[3]=1;qlerp(B,68,B,68,Q,0,1)}
    this.ground(B,P,dt,key);{const g=this.g,m=key==='stand'&&!this.act?15*dt:0;S.soft[0]=g.st[0]>1?m:0;S.soft[1]=g.st[1]>1?m:0;if(this.act&&this.act.pin&&this.act.w>.9)S.soft[0]=S.soft[1]=11*dt}S.legs(B);this.gl=gl;this.gr=gr;if(this.rc[0].to||this.rc[0].w||this.rc[1].to||this.rc[1].w)this.hands(dt)}
  /** the pelvis sits only as high as the legs that carry it can reach (kerbs, stairs, slopes and long strides all end up here) */
  ground(B,P,dt,key){const g=this.g;let lim=0;
    if(key==='stand'&&!this.yOff){const D=this.S.D,o=this.rig.off,L=this.rig.leg[0]+this.rig.leg[1]-.004,w=this.act?1-ease(this.act.w):1;if(w>.01)for(let s=0;s<2;s++){const c=g.contact[s],sl=c?0:g.st[s]?(g.u[s]>.65?(1-g.u[s])*.9:9):9;if(sl>1)continue;const j=s?54:45,p=s?PR:PL;qrot(V,20,D,0,o[j],o[j+1],o[j+2]);const x=B[p]-P[0]-V[20],z=B[p+2]-P[2]-V[22],q=L*L-x*x-z*z,top=B[p+1]+Math.sqrt(Math.max(.09,q))-P[1]-V[21]+sl;if(top*w<lim)lim=top*w}lim=Math.max(lim,-.42)}
    if(dt>0){const e=lim-this.drop,v=e<0?Math.max(-3.2,e*26):e*13;this.dv+=clamp(v-this.dv,-60*dt,60*dt);this.drop=Math.min(0,this.drop+this.dv*dt)}if(this.drop>-.0015)return;for(let j=0;j<15;j++)P[j*3+1]+=this.drop}
  write(M){this.S.write(M,GM(this.gl||0),GM(this.gr||0),(this.gk&&!this.gk.melee&&!this.prop)?.45-this.trig:0);
    // hand frame of the held object
    const S=this.S,D=S.D;qmul(this.gq,0,D,56,GUNQ,0);const tl=!this.prop&&this.gk&&this.gk.tilt;if(tl){qeuler(Q,0,tl,0,0);qmul(this.gq,0,this.gq,0,Q,0)}S.palm(1,this.gp,0)}
}
const ARMJ=[0,4,8,12,16,20,24,28,32,36,44,48,52];
const GM=g=>g<0?g:.4+.6*g;
const UPPER_OK=new Set(['HitRecieve','HitRecieve_2']);
const FN=(o,x,y,z)=>{const l=1/(Math.sqrt(x*x+y*y+z*z)||1);o[0]=x*l;o[1]=y*l;o[2]=z*l};
/** arms at rest, the middle of the swing */
const hang=rig=>{const o=new Float32Array(FS);sample(o,rig.clip('walk_u'),.25,true);return o};
const nrm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
// chest-space weapon carry: palm of the right hand (from the shoulder midpoint), barrel direction, up
const CARRY=[{p:[-.17,-.37,.2],d:nrm([.62,-.5,.5]),u:nrm([.25,.85,.1])},{p:[-.15,-.3,.22],d:nrm([.8,.32,.42]),u:nrm([-.3,.9,.1])},{p:[-.2,-.12,.22],d:nrm([.1,.25,1]),u:[0,1,0]}],RELOAD={p:[-.09,-.17,.34],d:nrm([.25,.25,1]),u:nrm([-.2,1,0])};
