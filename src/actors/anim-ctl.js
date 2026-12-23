// Animation controller: base locomotion/state -> full-body action -> upper overlay -> additive (lean, look, recoil) -> weapon IK -> legs.
import {Solver,sample,mix,FS,PB,PL,PR,GL,GR,J,M_ALL,M_UP,M_ARMS,M_RARM,qmul,qmulc,qrot,qeuler,qlerp,qframe} from './anim-rig.js';
import {UPPER,LOOPS,ROOT} from './anim-poses.js';
import {Ragdoll} from './anim-rag.js';
import {GUNS,GUNQ} from './anim-guns.js';
const PI=Math.PI,TAU=PI*2,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=t=>{t=clamp(t);return t*t*(3-2*t)},ang=a=>{a=(a+PI)%TAU;return a<0?a+PI:a-PI};
const F1=new Float32Array(FS),F2=new Float32Array(FS),F3=new Float32Array(FS),Q=new Float32Array(32),V=new Float32Array(24);
const ALIAS={Punch:'Punch_Right',punch:'Punch_Right',punch_left:'Punch_Left',kick:'Kick_Right',die:'fall_back',Death:'fall_back',death:'fall_back',hit:'HitRecieve',Hit:'HitRecieve',roll:'Roll',interact:'Interact',wave:'Wave',hands_up:'handsup',surrender:'handsup',dance:'dance1',knockdown:'fall_back',Idle_Sword:'guard',slash:'swing',Sword_Slash:'swing',type:'sit_type',work:'kneel_work',lean:'lean_wall'};
const PROP={phone:'phone',text:'phone',radio:'radio',smoke:'cig',drink:'bottle',eat:'food',bag:'bag',curl:null};
const HOLD=new Set(['fall_back','fall_front','lie_back','lie_front']);
/** cycle info of a locomotion clip: phase offset so that 0 = left foot furthest forward, ground speed, stride centre */
function cyc(rig,name){const c=rig.clip(name);if(c.cyc)return c.cyc;const n=c.n-1,d=c.data;let m=-9,k=0,sum=0,lo=9;for(let i=0;i<n;i++){const z=d[i*FS+PL+2];sum+=z;if(z>m){m=z;k=i}lo=Math.min(lo,d[i*FS+PL+1])}const sp=[];
  for(let i=0;i<n;i++){const a=i*FS,b=(i+1)*FS;if(d[a+PL+1]<lo+.05&&d[b+PL+1]<lo+.05&&d[b+PL+2]<d[a+PL+2])sp.push(d[a+PL+2]-d[b+PL+2])}sp.sort((x,y)=>y-x);const h=sp.slice(0,Math.max(1,Math.ceil(sp.length*.6)));
  return c.cyc={o:k/n*c.dur,v:h.reduce((x,y)=>x+y,0)/h.length/(c.dur/n),dur:c.dur,c:sum/n}}
export class Anim{
  constructor(rig){this.rig=rig;this.S=new Solver(rig);this.out=new Float32Array(FS);this.snap=new Float32Array(FS);this.fade=0;this.fadeT=1;
    this.loco={speed:0,strafe:0,aiming:false,aimPitch:0,aimYaw:0,crouch:false,air:false,swim:false,drive:false,steer:0,sit:false,seatY:null,pose:null,combat:false,drunk:0,injured:0,look:null,panic:false};
    this.key='';this.keyT=0;this.ph=Math.random();this.time=Math.random()*20;this.act=null;this.up=null;this.v=0;this.th=0;this.rev=1;this.aw=0;this.gw=0;this.cw=0;this.ap=0;this.ay=0;this.lean=0;this.pit=0;this.vp=0;this.sq=0;this.sv=0;this.ly=0;this.lp=0;this.yaw=null;this.yr=0;this.kick=0;this.fx=0;this.fxv=0;this.fz=0;this.fzv=0;this.steer=0;
    this.gun=null;this.gk=null;this.rl=0;this.rlD=1;this.rag=null;this.down=null;this.idleClip='idle';this.first=true;this.trig=0;this.onStep=null;this.gq=new Float32Array(4);this.gp=new Float32Array(3);this.prop=null;this.yOff=0;this.poseClip=null;this.feet=new Float32Array(4);this.fg=new Float32Array(4);this.drop=0;this.ic='';this.io='';this.ib=1}
  /* ---- public ---- */
  setLoco(o){Object.assign(this.loco,o)}
  play(name,o={}){if(!name){this.stop();return 0}name=ALIAS[name]||name;if(name==='reload')return this.reload(o.dur||1.6);if(name==='shoot'||name==='Gun_Shoot'){this.fire();return .1}
    if(name==='getup')return this.getUp(o);if(name==='ragdoll'){this.ragdoll();return 1.2}
    const c=this.rig.clip(name);if(!c)return 0;const up=o.upper!==undefined?o.upper:UPPER.has(name),loop=o.loop!==undefined?o.loop:LOOPS.has(name);
    const old=up?this.up:this.act;if(old&&old.name===name&&loop&&!old.end)return c.dur;
    if(this.rag&&!up){this.snapshot(.3);this.rag=null}
    const L={name,c,t:o.at||0,w:up&&old?old.w:0,loop,sp:o.speed||1,fade:o.fade===undefined?(up?.18:.14):o.fade,end:false,hold:o.hold!==undefined?o.hold:HOLD.has(name),onEnd:o.onEnd,mask:o.mask==='right'?M_RARM:o.mask==='arms'?M_ARMS:M_UP,force:o.force||HOLD.has(name),rise:o.rise,prop:PROP[name]};
    if(up)this.up=L;else{if(this.act||!L.fade)this.snapshot(L.fade);if(this.act)L.w=1;this.act=L;this.down=name==='fall_front'||name==='lie_front'?'front':HOLD.has(name)?'back':null}
    return c.dur/L.sp}
  stop(which){if(which!=='upper'&&this.act){this.snapshot(.22);this.act=null;this.down=null}if(which!=='full')if(this.up)this.up.end=true}
  playing(n){return(this.act&&(!n||this.act.name===n))||(this.up&&!this.up.end&&(!n||this.up.name===n))||false}
  snapshot(t){this.snap.set(this.out);this.fade=this.fadeT=Math.max(.001,t)}
  land(k=1){this.sv+=2.2*clamp(k,.2,2)}
  flinch(dx=0,dz=1,k=1){this.fxv+=-dz*9*k*-1;this.fzv+=-dx*9*k}
  fire(k=1){this.kick=Math.min(1.6,this.kick+k*(this.gk?this.gk.kick:1));this.trig=.35}
  reload(d=1.6){this.rl=this.rlD=d;return d}
  ragdoll(x=0,y=0,z=-1.5,spin=0){if(!this.rag)this.rag=new Ragdoll();this.rag.start(this.S,x,y,z,spin);this.act=null;this.up=null;this.down='rag'}
  getUp(o={}){const front=this.rag&&this.rag.on?!this.rag.faceUp:this.down==='front';if(this.rag&&this.rag.on){this.S.store(this.out);this.rag.on=false}this.rag=null;this.snapshot(.35);this.act=null;const d=this.play(front?'getup_front':'getup_back',{...o,fade:0});this.fade=this.fadeT=.35;this.snap.set(this.out);this.act.w=1;return d}
  /* ---- update ---- */
  update(dt,yaw){const L=this.loco;this.time+=dt;if(this.yaw===null)this.yaw=yaw;const yr=dt>0?clamp(ang(yaw-this.yaw)/dt,-9,9):0;this.yaw=yaw;const kd=(k)=>1-Math.exp(-k*dt);this.yr+=(yr-this.yr)*kd(8);
    if(this.rag&&this.rag.on){const mv=this.rag.step(dt);if(mv||!this.rag.done){this.rag.pose(this.S);this.rag.done=!mv}this.S.store(this.out);this.out[GL]=this.out[GR]=.1;this.lookAt=0;this.place(0);return}
    let key='stand';if(L.drive)key=typeof L.drive!=='string'||L.drive==='car'?'drive':L.drive;else if(L.sit)key=typeof L.sit!=='string'?'sit':L.sit;else if(L.swim)key='swim';else if(L.air)key='air';else if(L.pose)key='pose:'+L.pose;
    if(key!==this.key){if(!this.first){const was=this.key;this.snapshot(key==='air'?.1:was==='air'?.09:key==='drive'||was==='drive'?.25:.3);if(was==='air'&&key==='stand')this.land(this.keyT>.9?1.7:.8)}this.key=key;this.keyT=0}else this.keyT+=dt;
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
    if(this.act){const A=this.act;A.w=A.fade>0?Math.min(1,A.w+dt/A.fade):1;const D=A.c.dur;let w=ease(A.w);if(!A.loop&&!A.hold&&!(ROOT[A.name]&&ROOT[A.name].atEnd)&&A.t>D-.16)w*=clamp((D-A.t)/.16);
      sample(F2,A.c,A.t,A.loop);if(A.rise){const k=ease((A.t/D-.2)/.55)*(A.rise-1.5);F2[PB+1]+=k;F2[PL+1]+=k;F2[PR+1]+=k}mix(B,B,F2,w);
      if(!A.loop&&A.t>=D){if(!A.hold){root=ROOT[A.name];this.act=null;if(root&&root.atEnd){this.snap.set(B);const y=A.rise||root.y;for(const p of [PB,PL,PR]){this.snap[p+1]-=y;this.snap[p+2]-=root.z}this.fade=this.fadeT=.15}else root=null}const f=A.onEnd;A.onEnd=null;if(f)f()}}
    // transition from snapshot
    if(root){B.set(this.snap)}else if(this.fade>0){this.fade-=dt;const k=ease(1-this.fade/this.fadeT);if(k<1)mix(B,this.snap,B,k)}
    // overlay
    const U=this.up;if(U){U.t+=dt*U.sp;if(!U.loop&&U.t>U.c.dur-U.fade)U.end=true;U.w=clamp(U.w+(U.end?-dt:dt)/Math.max(.01,U.fade));if(U.end&&U.w<=0){this.up=null;if(U.onEnd)U.onEnd()}else{sample(F2,U.c,U.t,U.loop);mix(B,B,F2,ease(U.w),U.mask)}}
    else if(L.panic&&key==='stand'&&this.v>1.5){sample(F2,rig.clip('panic_arms'),this.time,true);mix(B,B,F2,1,M_ARMS)}
    this.out.set(B);this.first=false;
    this.additive(B,dt,kd,key);
    const S=this.S;S.torso(B);this.place(dt,B,key,kd)}
  stand(B,dt){const L=this.loco,rig=this.rig,kd=k=>1-Math.exp(-k*dt);const vt=Math.hypot(L.speed,L.strafe);this.v+=(vt-this.v)*kd(vt<this.v?11:8);const v=this.v;
    if(vt>.15){let t=Math.atan2(-L.strafe,L.speed);const lim=this.rev<0?1.75:1.92;const back=Math.abs(t)>lim;if(back)t=ang(t+PI);this.rev=back?-1:1;this.th+=ang(t-this.th)*kd(12)}else this.th*=1-kd(4);
    this.cw+=((L.crouch?1:0)-this.cw)*kd(9);
    const turn=v<.35?clamp((Math.abs(this.yr)-1)/2.5):0,mv=Math.max(ease(v/.55),turn*.85);
    const idle=L.combat&&!L.aiming&&!this.long?'guard':L.idle||this.idleClip;
    if(idle!==this.ic){this.io=this.ic;this.ic=idle;this.ib=this.io&&mv<.5?0:1}if(this.ib<1)this.ib=Math.min(1,this.ib+dt/.7);
    if(mv<1){sample(B,rig.clip(idle),this.time,true);if(this.ib<1){sample(F2,rig.clip(this.io),this.time,true);mix(B,F2,B,ease(this.ib))}if(this.cw>.01){sample(F2,rig.clip('crouch'),this.time,true);mix(B,B,F2,this.cw)}if(this.aw>.01){ // aiming stance: feet apart, right foot back
        const w=this.aw*(1-this.cw);B[PL]+=.03*w;B[PL+2]+=.12*w;B[PR]-=.04*w;B[PR+2]-=.1*w;B[PB+1]-=.03*w}
      if(v<.35&&L.crouch===false&&turn===0)this.ph+=0}
    if(mv>0){const W=cyc(rig,'Walk'),R=cyc(rig,'Run'),rw=ease((v-1.9)/1.5)*(1-this.cw);const lw=W.v*W.dur,lr=R.v*R.dur;
      let sw=Math.sqrt(clamp(v/W.v,.25,2.2)),sr=Math.pow(clamp(v/R.v,.4,3),.62);const len=lw*sw*(1-rw)+lr*sr*rw,s=(sw*(1-rw)+sr*rw)*(1-.3*this.cw);let hz=v/Math.max(.2,len*(1-.3*this.cw));if(turn>0)hz=Math.max(hz,1.1*turn);
      const p0=this.ph;this.ph+=dt*hz*this.rev;if(this.onStep&&v>.4){if(Math.floor(p0-.06)!==Math.floor(this.ph-.06))this.onStep(0,v);else if(Math.floor(p0+.44)!==Math.floor(this.ph+.44))this.onStep(1,v)}this.ph-=Math.floor(this.ph)>=1000?1000:0;
      const M=mv<1?F3:B,ph=this.ph-Math.floor(this.ph);if(rw<1)sample(M,rig.clip('Walk'),ph*W.dur+W.o,true);if(rw>0){sample(rw<1?F2:M,rig.clip('Run'),ph*R.dur+R.o,true);if(rw<1)mix(M,M,F2,rw)}
      // stride and direction warp
      const c=(W.c*(1-rw)+R.c*rw)*.6,th=this.th,py=th*(L.aiming?.45:.62),ca=Math.cos(py),sa=Math.sin(py),ct=Math.cos(th),st=Math.sin(th),k=turn>0&&v<.3?.12:s;
      for(const o of [PL,PR]){const x=M[o]*(1+.25*Math.abs(Math.sin(th-py))),z=(M[o+2]-c/.6)*k;const cc=c*.5;M[o]=x*ca+cc*sa+z*st;M[o+2]=-x*sa+cc*ca+z*ct;M[o+1]=.02+(M[o+1]-.02)*(k<1?.35+.65*k:Math.min(1.12,k))}
      if(py){Q[0]=0;Q[1]=Math.sin(py/2);Q[2]=0;Q[3]=Math.cos(py/2);qmul(M,0,Q,0,M,0);qmul(M,68,Q,0,M,68);qmul(M,80,Q,0,M,80);Q[1]*=-1;const h=Math.sin(-py/6),hc=Math.cos(py/6);Q[4]=0;Q[5]=h;Q[6]=0;Q[7]=hc;for(const j of [2,3,4])qmul(M,j*4,Q,4,M,j*4)}
      if(s>1)M[PB+1]-=(s-1)*.07;
      if(this.cw>.01){const w=this.cw;M[PB+1]-=.25*w;M[PB+2]-=.03*w;qeuler(Q,0,.3*w,0,0);qmul(M,0,Q,0,M,0);qeuler(Q,0,.12*w,0,0);for(const j of [2,3,4])qmul(M,j*4,M,j*4,Q,0);qeuler(Q,0,-.32*w,0,0);qmul(M,20,M,20,Q,0);qmul(M,24,M,24,Q,0);sample(F2,rig.clip('crouch'),this.time,true);mix(M,M,F2,.6*w,M_ARMS)}
      const inj=L.injured||0;if(inj>0){const d=Math.max(0,Math.sin(ph*TAU+PI*.6));M[PB+1]-=.07*inj*d;qeuler(Q,0,.05*inj,0,-.12*inj*d);qmul(M,0,M,0,Q,0)}
      if(mv<1)mix(B,B,M,mv)}
    }
  additive(B,dt,kd,key){const L=this.loco;
    // springs: landing squash, hit flinch, recoil
    this.sv+=(-160*this.sq-17*this.sv)*dt;this.sq=clamp(this.sq+this.sv*dt,-.05,.34);this.fxv+=(-140*this.fx-15*this.fxv)*dt;this.fx+=this.fxv*dt;this.fzv+=(-140*this.fz-15*this.fzv)*dt;this.fz+=this.fzv*dt;this.kick*=Math.exp(-13*dt);this.trig=Math.max(0,this.trig-dt*3);if(this.rl>0)this.rl=Math.max(0,this.rl-dt);
    let roll=0,pitch=0;if(key==='stand'){const acc=dt>0?clamp((this.v-this.vp)/dt,-12,12):0;this.vp=this.v;const act=this.act?0:1;this.lean+=(clamp(-this.yr*this.v*.02,-.24,.24)*act-this.lean)*kd(7);this.pit+=((acc*.012+(this.v>5?.07*(this.v-5)/2.5:0))*this.rev*act-this.pit)*kd(6);roll=this.lean;pitch=clamp(this.pit,-.16,.2)}
    const dr=L.drunk||0;if(dr>0&&key==='stand'){const t=this.time;roll+=dr*(.13*Math.sin(t*1.7)+.06*Math.sin(t*2.9+1));pitch+=dr*(.05+.08*Math.sin(t*1.13+2));B[PB]+=dr*.05*Math.sin(t*1.7+.4);qeuler(Q,0,.18*dr,.12*dr*Math.sin(t*.9),.16*dr*Math.sin(t*1.3+1));qmul(B,24,B,24,Q,0)}
    if(roll||pitch||this.fx||this.fz){qeuler(Q,0,pitch*.6+this.fx*.1,0,roll*.75+this.fz*.1);qmul(B,0,Q,0,B,0);qeuler(Q,0,pitch*.13-this.fx*.26,0,roll*.1-this.fz*.22);for(const j of [2,3,4])qmul(B,j*4,Q,0,B,j*4)}
    if(this.sq){B[PB+1]-=this.sq;qeuler(Q,0,this.sq*.7,0,0);qmul(B,8,Q,0,B,8);qmul(B,12,Q,0,B,12);qeuler(Q,0,-this.sq*1.1,0,0);qmul(B,24,B,24,Q,0)}
    // look-at
    let ly=0,lp=0;const k=L.look;if(k&&!this.down&&!(this.act&&!this.act.loop)){ly=clamp(ang(k.yaw||0),-1.25,1.25);lp=clamp(k.pitch||0,-.7,.7);if(Math.abs(ang(k.yaw||0))>2.2)ly=lp=0}this.ly+=(ly-this.ly)*kd(7);this.lp+=(lp-this.lp)*kd(7);
    const lk=1-this.aw;if(Math.abs(this.ly)+Math.abs(this.lp)>.004&&lk>0){const y=this.ly*lk,p=-this.lp*lk;qeuler(Q,0,p*.35,y*.38,0);qmul(B,20,Q,0,B,20);qeuler(Q,0,p*.65,y*.5,0);qmul(B,24,Q,0,B,24);qeuler(Q,0,0,y*.12,0);qmul(B,16,Q,0,B,16)}}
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
    this.ground(B,P,dt,key);S.legs(B);this.gl=gl;this.gr=gr}
  /** feet on the real ground: loco.foot = [height left, right, pitch left, right] relative to the model origin, sampled at this.feet (x,z of both feet) */
  ground(B,P,dt,key){const g=this.fg,t=this.loco.foot,F=this.feet;F[0]=B[PL];F[1]=B[PL+2];F[2]=B[PR];F[3]=B[PR+2];const w=t&&key==='stand'&&!this.act&&!this.yOff?1-.85*ease((this.v-2)/2.5):0,k=1-Math.exp(-16*dt);
    for(let i=0;i<4;i++)g[i]+=((w?t[i]*w:0)-g[i])*k;const d=Math.min(0,g[0],g[1]);this.drop+=(d-this.drop)*k;if(Math.abs(g[0])+Math.abs(g[1])+Math.abs(g[2])+Math.abs(g[3])-this.drop<.004)return;
    for(let j=0;j<15;j++)P[j*3+1]+=this.drop;B[PL+1]+=g[0];B[PR+1]+=g[1];qeuler(Q,0,g[2],0,0);qmul(B,68,Q,0,B,68);qeuler(Q,0,g[3],0,0);qmul(B,80,Q,0,B,80)}
  write(M){this.S.write(M,GM(this.gl||0),GM(this.gr||0),(this.gk&&!this.gk.melee&&!this.prop)?.45-this.trig:0);
    // hand frame of the held object
    const S=this.S,D=S.D;qmul(this.gq,0,D,56,GUNQ,0);const tl=!this.prop&&this.gk&&this.gk.tilt;if(tl){qeuler(Q,0,tl,0,0);qmul(this.gq,0,this.gq,0,Q,0)}S.palm(1,this.gp,0)}
}
const GM=g=>g<0?g:.4+.6*g;
const UPPER_OK=new Set(['HitRecieve','HitRecieve_2']);
const FN=(o,x,y,z)=>{const l=1/(Math.sqrt(x*x+y*y+z*z)||1);o[0]=x*l;o[1]=y*l;o[2]=z*l};
const nrm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
// chest-space weapon carry: palm of the right hand (from the shoulder midpoint), barrel direction, up
const CARRY=[{p:[-.17,-.37,.2],d:nrm([.62,-.5,.5]),u:nrm([.25,.85,.1])},{p:[-.15,-.3,.22],d:nrm([.8,.32,.42]),u:nrm([-.3,.9,.1])},{p:[-.2,-.12,.22],d:nrm([.1,.25,1]),u:[0,1,0]}],RELOAD={p:[-.09,-.17,.34],d:nrm([.25,.25,1]),u:nrm([-.2,1,0])};
