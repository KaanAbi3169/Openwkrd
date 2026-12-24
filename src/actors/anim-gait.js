// Footwork. Near the camera every foot has a place in the world: it is set down once, carries the body and does not move until it is lifted again.
// The step cycle comes from the real speed (cadence and contact length measured on people), so starting, stopping, turning on the spot, side steps and
// recovery steps all use the same machinery. Far away the same path is evaluated without memory (feet follow the body, cheap).
// A foot is described by its flat frame G (where the ankle would be if the sole lay flat) plus a pitch that rolls over the heel (toe up) or the ball (heel up).
import {PB,PL,PR,qeuler} from './anim-rig.js';
const PI=Math.PI,TAU=PI*2,D2R=PI/180,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=t=>{t=clamp(t);return t*t*(3-2*t)},ang=a=>{a=(a+PI)%TAU;return a<0?a+PI:a-PI},frac=x=>x-Math.floor(x);
const BALL=.13,TIP=.19,HEEL=.07,ANK=.023,CZ=.05;   // sole measured from the ankle: ball, toe tip (1.3 cm higher), heel, sole depth
const HZ=[[0,.66],[.6,.76],[1.2,.93],[1.75,1.08],[2.6,1.25],[4.3,1.42],[5.6,1.62],[7,1.9],[8.2,2.08]];
/** step cycles per second (left and right step) at speed v */
export function cadence(v){for(let i=1;i<HZ.length;i++)if(v<HZ[i][0]){const a=HZ[i-1],b=HZ[i];return a[1]+(b[1]-a[1])*(v-a[0])/(b[0]-a[0])}return HZ[HZ.length-1][1]}
export class Gait{
  constructor(){this.X=new Float64Array(6);this.Y=new Float64Array(2);this.pi=new Float32Array(2);this.sl=new Float32Array(2);this.E=new Float64Array(6);this.st=new Uint8Array(2);this.u=new Float32Array(2);this.dur=new Float32Array(2);this.h0=new Float64Array(2);this.h1=new Float64Array(2);this.lift=new Float32Array(2);
    this.go=false;this.on=false;this.ph=Math.random();this.px=0;this.pz=0;this.T=new Float64Array(5);this.home=new Float32Array(8);this.tick=0;
    this.ret=.4;this.D=.6;this.S=.5;this.a=.46;this.H=.04;this.r=0;this.sp=0;this.k=0;this.bend=0;this.contact=new Float32Array(2);this.lx=new Float64Array(2).fill(1e9);this.lz=new Float64Array(2);this.ly=new Float64Array(2);this.cm=new Uint8Array(2);this.un=new Uint8Array(2);this.bo=new Float32Array(2);this.so=new Float32Array(2);this.dn=new Uint8Array(2);this.bk=new Float32Array(2);this.bt=new Float32Array(2);this.fb=new Float64Array(2);this.sd=new Float32Array(2);this.steps=0;
    // personal: cadence factor, track width, toes out, foot lift
    this.tempo=1;this.width=1;this.toe=.12;this.liftK=1}
  /** shape of the cycle at model speed v; r run weight, sp sprint weight, acc forward acceleration, cw crouch */
  shape(v,r,sp,acc,cw,rev=1){const hz=cadence(v)*this.tempo*(1+cw*.12),m=(1.1-.13*r)*(1-.2*cw)/Math.sqrt(this.tempo),s0=.66*v/hz,s4=s0*s0*s0*s0,m4=m*m*m*m;this.hz=hz;this.S=v>.01?s0*m/Math.sqrt(Math.sqrt(s4+m4)):0;this.D=v>.01?clamp(this.S*hz/v,.22,.68):.66;this.a=clamp(.45-.07*r-.03*sp-acc*.008,.24,.62);
    const q=clamp(v/1.3,.35,1);this.r=r;this.sp=sp;this.H=(.062+.235*r+.12*sp)*q*this.liftK*(1+.45*cw);this.P0=(50+13*r+4*sp)*q*D2R;this.P1=(-19+12*r+8*sp)*q*D2R;this.Pk=(58+38*r+14*sp)*q*D2R;this.uk=.1+.2*r;this.ret=.4+1.1*cw;if(rev<0){this.P0*=.35;this.P1=13*q*D2R;this.Pk*=.5}}
  /** flat frame along the travel direction, height, pitch at phase f (0 = touchdown) -> T[0..2]; T[3]=swing progress or -1 */
  path(f,v){const D=this.D,S=this.S,T=this.T,A=this.a*S,B=(1-this.a)*S;if(f<D){const q=f/D;T[0]=A-S*q;T[1]=0;const w=.16,qr=.56-.12*this.r;T[2]=q<w?this.P1*(1-ease(q/w)):q>qr?this.P0*Math.pow((q-qr)/(1-qr),1.7):0;T[3]=-1;return T}
    const u=(f-D)/(1-D),u2=u*u,u3=u2*u,vt=v*(1-D)/this.hz,m0=-vt*.45,m1=-vt*this.ret;T[0]=(2*u3-3*u2+1)*-B+(u3-2*u2+u)*m0+(-2*u3+3*u2)*A+(u3-u2)*m1;T[1]=this.H*Math.sin(PI*Math.pow(u,.78));T[2]=this.swingPitch(u);T[3]=u;return T}
  /** roll of the planted foot; down a step the ball touches first, then the heel comes down */
  roll(s,f,v){const p=this.path(f,v)[2],q=f/this.D;return this.dn[s]&&q<.45?.2*(1-ease(q/.25)):p}
  swingPitch(u){const uk=this.uk,ue=.8-.03*this.r;return u<uk?this.P0+(this.Pk-this.P0)*Math.sin(PI/2*u/uk):u<ue?this.P1+(this.Pk-this.P1)*(1-ease((u-uk)/(ue-uk))):this.P1}
  /** ankle offset (forward, up) of a foot rolled by pitch p */
  static off(p,o){if(p>0){const c=Math.cos(p),s=Math.sin(p),b=p>.21?TIP:BALL,a=p>.21?.01:ANK;o[0]=b-b*c+a*s;o[1]=b*s+a*c}else{const c=Math.cos(p),s=Math.sin(-p);o[0]=HEEL*c-HEEL-ANK*s;o[1]=HEEL*s+ANK*c}return o}
  /** feet of a standing pose frame -> home[x,z,yaw,pitch]x2 (flat frames in model space) */
  readHome(F){const h=this.home;for(let s=0;s<2;s++){const q=s?80:68,p=s?PR:PL,x=F[q],y=F[q+1],z=F[q+2],w=F[q+3],fx=2*(x*z+w*y),fy=2*(y*z-w*x),fz=1-2*(x*x+y*y),i=s*4;h[i+2]=Math.atan2(fx,fz);h[i+3]=Math.asin(clamp(-fy,-1,1));Gait.off(h[i+3],O);h[i]=F[p]-Math.sin(h[i+2])*O[0];h[i+1]=F[p+2]-Math.cos(h[i+2])*O[0]}}
  reset(){this.on=false;this.go=false}
  /** put both feet where frame F shows them (world lock starts here) */
  seize(F,R,yaw,L){this.readHome(F);const c=Math.cos(yaw),n=Math.sin(yaw),k=R[3],h=this.home;for(let s=0;s<2;s++){const i=s*4,x=h[i]*k,z=h[i+1]*k;this.X[s*3]=R[0]+x*c+z*n;this.X[s*3+2]=R[2]-x*n+z*c;Gait.off(h[i+3],O);this.Y[s]=yaw+h[i+2];this.slope=0;const gy=L?this.floor(s,L,R,this.X[s*3],this.X[s*3+2],0,this.Y[s]):R[1];Gait.off(h[i+3],O);this.X[s*3+1]=gy+(F[(s?PR:PL)+1]-O[1])*k;this.pi[s]=h[i+3];this.sl[s]=this.slope;this.st[s]=0;this.E.fill(0)}this.on=true}
  /** target of foot s in world space for the current mode -> G4[x,z,yaw] */
  target(s,R,yaw,fy,v,th,py,mv,f){const k=R[3],h=this.home,i=s*4;let x,z,y;const w=(s?-1:1)*this.hw;
    if(this.go){const a=this.path(f,v)[0];const c=Math.cos(py),n=Math.sin(py);x=w*c+a*Math.sin(th);z=CZ-w*n+a*Math.cos(th);y=py+(s?-1:1)*this.toe*(1-.5*this.r);const q=1-clamp(v/.7);if(q>0){x+=(h[i]-x)*q;z+=(h[i+1]-z)*q;y+=ang(h[i+2]-y)*q}}
    else{x=h[i];z=h[i+1];y=h[i+2]}
    const c=Math.cos(yaw),n=Math.sin(yaw);x*=k;z*=k;G4[0]=R[0]+x*c+z*n;G4[1]=R[2]-x*n+z*c;G4[2]=yaw+y;return G4}
  floor(s,L,R,x,z,y,yw){const f=L.floor;if(!f)return R[1];const sn=Math.sin(yw),cs=Math.cos(yw),k=R[3],top=R[1]+.5;const at=q=>{const h=f(x+sn*q*k,z+cs*q*k,top);return Math.abs(h-R[1])<.62?h:R[1]};const a=at(-.04),b=at(BALL);if(Math.abs(a-b)<.11){this.slope=-Math.atan2(b-a,(BALL+.04)*k);return a+(b-a)*.04/(BALL+.04)}this.slope=0;return Math.max(a,b)}
  /** choose the spot to land on: on stairs and kerbs the foot moves forward or back until its ball has a margin to the edge and toe and heel are clear of the risers.
   *  From the middle of the swing the choice is kept (cm), otherwise a landing place right on an edge would change its mind at the last moment. Returns the shift, un: 0 even, 1 found, 2 nothing found */
  land(s,L,R,x,z,yw){const f=L.floor;this.un[s]=0;if(!f){this.h1[s]=R[1];this.slope=0;return 0}const n=Math.sin(yw)*R[3],c=Math.cos(yw)*R[3],top=R[1]+.8,/* the riser behind the tread has to be seen too */F=q=>f(x+n*q,z+c*q,top),a=F(-.1),b=F(.02),d=F(BALL),e=F(.22);
    if(Math.abs(a-b)<.07&&Math.abs(b-d)<.07&&Math.abs(d-e)<.07){this.h1[s]=this.floor(s,L,R,x,z,0,yw);return 0}
    this.slope=0;for(const o of SHIFT){const q=BALL-o,h=F(q);if(Math.abs(h-R[1])<.62&&Math.abs(F(q-.035)-h)<.04&&Math.abs(F(q+.035)-h)<.04&&F(.22-o)<h+.05&&F(-.1-o)<h+.05){this.h1[s]=h;this.un[s]=1;return o}}
    this.un[s]=2;this.h1[s]=this.floor(s,L,R,x,z,0,yw);return 0}
  begin(s,mode,dur,R){this.st[s]=mode;this.u[s]=0;this.bk[s]=this.bt[s]=0;this.dur[s]=dur;this.h0[s]=this.X[s*3+1];this.h1[s]=this.X[s*3+1];this.steps++}
  /** advance and write the feet into frame B. L = loco, v model speed, th travel angle in the body frame, py pelvis yaw, mv walk weight */
  run(B,L,dt,yaw,v,th,py,mv,acc,yr,onStep){const R=L.root,world=!!R;this.hw=(.075-.03*this.r-.008*this.sp)*this.width+this.wide;const bl=!!(world&&L.bal&&L.bal.on),moving=v>.1&&!bl;if(bl)this.go=false;this.contact[0]=this.contact[1]=0;
    if(moving&&!this.go){this.go=true;if(world&&this.on){ // the first step: the foot that is further back in the travel direction, or the one that is already in the air
        const c=Math.cos(yaw),n=Math.sin(yaw),dx=(this.X[0]-this.X[3])*c-(this.X[2]-this.X[5])*n,dz=(this.X[0]-this.X[3])*n+(this.X[2]-this.X[5])*c,al=dx*Math.sin(th)+dz*Math.cos(th);let s=this.st[0]?0:this.st[1]?1:Math.abs(al)>.05?(al<0?0:1):Math.sin(th)>.3?0:Math.sin(th)<-.3?1:yr>.2?0:yr<-.2?1:this.steps&1;
        const u=this.st[s]?this.u[s]:0;this.ph=frac(this.D+u*(1-this.D)-(s?.5:0)+1);if(this.st[s])this.rebase(s,1,R,yaw,v,th,py,mv)}else if(!world)this.ph=frac(this.D-.02)}
    else if(!moving&&this.go){this.go=false;if(world&&this.on)for(let s=0;s<2;s++)if(this.st[s]===1){this.u[s]=Math.min(this.u[s],.75);this.rebase(s,2,R,yaw,v,th,py,mv);this.dur[s]=.3;this.sd[s]=0}}
    const p0=this.ph;if(this.go){let hz=this.hz;
      if(world&&this.on){const s0=Math.sin(yaw+th),c0=Math.cos(yaw+th),lim=(1-this.a)*this.S*R[3]+.1;for(let s=0;s<2;s++)if(!this.st[s]){const b=(R[0]-this.X[s*3])*s0+(R[2]-this.X[s*3+2])*c0;if(b>lim)hz=Math.max(hz,this.hz*(1+Math.min(1.4,(b-lim)*8)))}}
      this.ph+=dt*hz;if(this.ph>=1000)this.ph-=1000}
    if(!world){this.on=false;for(let s=0;s<2;s++){const f=frac(this.ph+s*.5);if(this.go){if(onStep&&v>.4&&frac(p0+s*.5)>f)onStep(s,v);this.path(f,v);this.contact[s]=f<this.D?1:0}this.local(B,s,v,th,py,mv)}return}
    // jumped (teleport, seat, cut)?
    const far=(R[0]-this.px)**2+(R[2]-this.pz)**2>(1.2+v*R[3]*dt*2)**2;this.px=R[0];this.pz=R[2];if(!this.on||far)this.seize(B,R,yaw,L);
    const kp=1-Math.exp(-34*dt);
    for(let s=0;s<2;s++){const i=s*3,f=frac(this.ph+s*.5),X=this.X;let tp=0,g=0;const bal=L.bal;
      if(bal&&bal.on){ // recovery step: the balance controller says where to put which foot
        if(bal.foot===s&&this.st[s]!==3&&bal.u<.5){this.begin(s,3,bal.T,R);this.E[i]=X[i];this.E[i+2]=X[i+2];this.E[i+1]=this.Y[s]}
        if(this.st[s]===3){const u=bal.foot===s?clamp(bal.u):1,e=.3*clamp(u*1.06)+.7*ease(u*1.06),d=Math.hypot(bal.x-this.E[i],bal.z-this.E[i+2]);X[i]=this.E[i]+(bal.x-this.E[i])*e;X[i+2]=this.E[i+2]+(bal.z-this.E[i+2])*e;this.Y[s]=this.E[i+1]+ang(yaw+this.home[s*4+2]-this.E[i+1])*e;if(!(this.tick&1)||u<dt/bal.T*1.5)this.h1[s]=this.floor(s,L,R,bal.x,bal.z,0,this.Y[s]);const b=this.h0[s]+(this.h1[s]-this.h0[s])*e;const su=Math.sin(PI*Math.pow(u,.85));g=(.05+.12*Math.min(1,d))*su*Math.sqrt(su);X[i+1]=b+g*R[3];tp=u<.8?.5*Math.sin(PI*u/.8):-.12*(1-u)/.2;this.sl[s]+=(this.slope-this.sl[s])*kp;if(u>=1){this.st[s]=0;X[i+1]=this.h1[s];onStep&&onStep(s,1.2)}}
        else if(this.st[s]===1||this.st[s]===2)this.st[s]=0;
        this.pi[s]+=(tp-this.pi[s])*kp;this.out(B,s,R,yaw);continue}
      if(this.st[s]===3)this.st[s]=0;
      if(this.st[s]===0){ // carries weight
        if(this.go){if(f>=this.D){this.begin(s,1,0,R);this.u[s]=(f-this.D)/(1-this.D)*.0;this.rebase(s,1,R,yaw,v,th,py,mv,this.D);}else tp=this.roll(s,f,v)}
        else{tp=this.home[s*4+3];const o=1-s;if(this.st[o]===0&&this.hold!==true){this.target(s,R,yaw,0,v,th,py,mv,0);const dx=G4[0]-Math.sin(this.Y[s])*this.bo[s]-X[i],dz=G4[1]-Math.cos(this.Y[s])*this.bo[s]-X[i+2],e=Math.hypot(dx,dz)/.085+Math.abs(ang(G4[2]-this.Y[s]))/.5;this.lift[s]=e;if(e>1&&(s===0||e>this.lift[0])&&(s===1||e>=this.err(1,R,yaw,v,th,py,mv))){const d=Math.hypot(dx,dz);this.begin(s,2,clamp(.24+d*.35,.26,.42)*(Math.abs(yr)>2?.72:1),R);this.rebase(s,2,R,yaw,v,th,py,mv);this.sd[s]=d}}}}
      if(this.st[s]===1||this.st[s]===2){const loc=this.st[s]===1;let u;if(loc){if(f<this.D){this.plant(s,L,R,yaw,v,onStep);tp=this.roll(s,f,v);this.pi[s]+=(tp-this.pi[s])*kp;this.contact[s]=1;this.out(B,s,R,yaw);continue}u=(f-this.D)/(1-this.D)}else u=this.u[s]+dt/this.dur[s];
        if(u>=1){this.plant(s,L,R,yaw,0,onStep);tp=this.home[s*4+3]}
        else{const u0=this.u[s],w0=1-ease(u0),dec=w0>1e-4?Math.min(1,(1-ease(u))/w0):0;this.u[s]=u;this.target(s,R,yaw,0,v,th,py,mv,f);const T=this.T;for(const j of J3)this.E[i+j]*=dec;X[i]=G4[0]+this.E[i];X[i+2]=G4[1]+this.E[i+2];this.Y[s]=G4[2]+this.E[i+1];
          if(loc){g=T[1];tp=T[2];if(this.h1[s]<this.h0[s]-.08&&u>.5)tp+=(.2-tp)*ease((u-.5)/.3)}else{const su=Math.sin(PI*Math.pow(u,.85));g=(.055*Math.min(1,.45+this.dur[s])+.12*clamp(this.sd[s]-.12,0,.7))*su*Math.sqrt(su);tp=u<.75?.42*Math.sin(PI*u/.75):-.08*Math.sin(PI*(u-.75)/.25)}
          // ground under the landing place, known early so the leg clears a step
          if((this.tick+s)%3===0||u0===0||u>.55){let lx=G4[0],lz=G4[1];if(u0===0)this.cm[s]=0;if(loc){lx=X[i];lz=X[i+2];const rest=(1-f)/this.hz,vx=Math.sin(yaw+th)*v*R[3],vz=Math.cos(yaw+th)*v*R[3],a0=T[0],a1=this.a*this.S,q=(a1-a0)*R[3];lx+=vx*rest+Math.sin(yaw+th)*q;lz+=vz*rest+Math.cos(yaw+th)*q}const qx=lx-this.lx[s],qz=lz-this.lz[s];const far=qx*qx+qz*qz;if(this.cm[s]&&far<5e-3){if(this.un[s])this.bt[s]=this.so[s]+(qx*Math.sin(this.Y[s])+qz*Math.cos(this.Y[s]))}/* the place is fixed: what the body drifts, the foot makes up for */else if(this.cm[s]||u0===0||far>4e-4||Math.abs(R[1]-this.ly[s])>.02||u>.55){this.cm[s]=0;this.lx[s]=lx;this.lz[s]=lz;this.ly[s]=R[1];this.bt[s]=this.so[s]=this.land(s,L,R,lx,lz,this.Y[s])*R[3];this.sl[s]+=(this.slope-this.sl[s])*.5;if(u>.55&&this.un[s]<2)this.cm[s]=1}}
          {const q=this.bk[s]+=(this.bt[s]-this.bk[s])*(1-Math.exp(-(u>.7?45:20)*dt));if(q*q>4e-6){const y=this.Y[s],w=ease(u*1.25)*q;X[i]-=Math.sin(y)*w;X[i+2]-=Math.cos(y)*w}}
          const h0=this.h0[s],h1=this.h1[s],up=h1>h0+.03;let b=h0+(h1-h0)*(up?ease(u*1.7):ease((u-.35)/.65));if(!up&&u0>0&&b<this.fb[s]){const rem=loc?(1-f)/this.hz:(1-u)*this.dur[s];b=Math.max(b,this.fb[s]-Math.max(2.5,(this.fb[s]-h1)/Math.max(dt,rem))*dt)}if(L.floor&&(up||h1<h0-.03)){const y=this.Y[s],n=Math.sin(y),c=Math.cos(y),here=Math.max(L.floor(X[i]+n*.2,X[i+2]+c*.2,R[1]+.55),L.floor(X[i]-n*.085,X[i+2]-c*.085,R[1]+.55));if(here>b&&here<R[1]+.62)b=here}
          this.fb[s]=b;X[i+1]=b+g*R[3]}}
      else this.contact[s]=1;
      this.pi[s]+=(tp-this.pi[s])*kp;this.out(B,s,R,yaw)}
    this.tick++}
  err(s,R,yaw,v,th,py,mv){this.target(s,R,yaw,0,v,th,py,mv,0);return Math.hypot(G4[0]-Math.sin(this.Y[s])*this.bo[s]-this.X[s*3],G4[1]-Math.cos(this.Y[s])*this.bo[s]-this.X[s*3+2])/.085+Math.abs(ang(G4[2]-this.Y[s]))/.5}
  /** keep the foot where it is while the goal changes: the difference fades out over the swing */
  rebase(s,mode,R,yaw,v,th,py,mv,f=frac(this.ph+s*.5)){this.st[s]=mode;const i=s*3;this.target(s,R,yaw,0,v,th,py,mv,f);this.E[i]=this.X[i]-G4[0];this.E[i+2]=this.X[i+2]-G4[1];this.E[i+1]=ang(this.Y[s]-G4[2])}
  plant(s,L,R,yaw,v,onStep){const i=s*3,keep=this.cm[s]&&this.un[s]===1;this.bo[s]=this.st[s]===2?this.bk[s]:0;this.st[s]=0;this.u[s]=0;this.X[i+1]=this.floor(s,L,R,this.X[i],this.X[i+2],0,this.Y[s]);if(keep){ // the last frame of the swing ends on the chosen spot
      const o=this.so[s],dx=this.lx[s]-Math.sin(this.Y[s])*o-this.X[i],dz=this.lz[s]-Math.cos(this.Y[s])*o-this.X[i+2],d=Math.hypot(dx,dz);if(d<.07){this.X[i]+=dx;this.X[i+2]+=dz}this.X[i+1]=this.h1[s];this.slope=0}this.cm[s]=0;this.dn[s]=this.X[i+1]<this.h0[s]-.08?1:0;this.sl[s]=this.slope;if(onStep&&v>.4)onStep(s,v)}
  /** world foot -> model frame */
  out(B,s,R,yaw){const i=s*3,X=this.X,k=1/R[3],c=Math.cos(yaw),n=Math.sin(yaw);let y=ang(this.Y[s]-yaw);
    // the hip only turns so far: past that the foot pivots on its ball
    if(!this.st[s]){const l=s?-.12:.12,d=clamp(y-l,-.85,.85)+l;if(d!==y){const e=d-y,w=this.Y[s];X[i]+=(Math.sin(w)-Math.sin(w+e))*BALL*R[3];X[i+2]+=(Math.cos(w)-Math.cos(w+e))*BALL*R[3];this.Y[s]=w+e;y=d}}
    const dx=X[i]-R[0],dz=X[i+2]-R[2],p=s?PR:PL,q=s?80:68;Gait.off(this.pi[s],O);B[p]=(dx*c-dz*n)*k+Math.sin(y)*O[0];B[p+1]=(X[i+1]-R[1])*k+O[1];B[p+2]=(dx*n+dz*c)*k+Math.cos(y)*O[0];qeuler(B,q,this.pi[s]+this.sl[s],y,0)}
  /** no world: path relative to the body */
  local(B,s,v,th,py,mv){const h=this.home,i=s*4,T=this.T,w=(s?-1:1)*this.hw;let x=h[i],z=h[i+1],y=h[i+2],p=h[i+3],g=0;if(this.go){const q=clamp(v/.7),c=Math.cos(py),n=Math.sin(py);x+=(w*c+T[0]*Math.sin(th)-x)*q;z+=(CZ-w*n+T[0]*Math.cos(th)-z)*q;y+=ang(py+(s?-1:1)*this.toe-y)*q;g=T[1];p=T[2]}
    const o=s?PR:PL;Gait.off(p,O);B[o]=x+Math.sin(y)*O[0];B[o+1]=g+O[1];B[o+2]=z+Math.cos(y)*O[0];qeuler(B,s?80:68,p,y,0)}
}
Gait.prototype.wide=0;Gait.prototype.slope=0;
const SHIFT=[0,.03,-.03,.06,-.06,.09,-.09,.12,-.12,.15,-.15,.18];
const O=[0,0],G4=[0,0,0],J3=[0,1,2];
