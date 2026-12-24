// Active ragdoll: 14 points with position-based constraints in world space (relative to the place where the fall began).
// The body collides with the ground, with walls and with moving vehicles, so a bonnet roll or a tumble down some stairs is a result, not a clip.
// While falling the muscles still work: legs stiff at first, arms reach for the ground on the side of the fall, the chin goes to the chest.
// The harder the hit, the less muscle tone. Joints have limits, contact has friction, a body that lies still goes to sleep.
import {J,qframe,qlerp,qmul,swivel} from './anim-rig.js';
// 0 hipL 1 hipR 2 shL 3 shR 4 head 5 elL 6 elR 7 haL 8 haR 9 knL 10 knR 11 ftL 12 ftR 13 waist
const N=14,SRC=[J.UlL,J.UlR,J.UaL,J.UaR,-1,J.LaL,J.LaR,J.WrL,J.WrR,J.LlL,J.LlR,J.FtL,J.FtR,J.Torso];
const RAD=[.105,.105,.09,.09,.11,.05,.05,.045,.045,.065,.065,.055,.055,.1],FRIC=[.3,.3,.3,.3,.35,.4,.4,.45,.45,.38,.38,.5,.5,.3];
const FIX=[[0,1],[2,3],[0,13],[1,13],[2,13],[3,13],[4,2],[4,3]],LIMB=[[2,5],[3,6],[5,7],[6,8],[0,9],[1,10],[9,11],[10,12]];
// [a,b,min,max] as a share of the upright distance: spine bend and twist, neck
const RANGE=[[2,0,.76,1.05],[3,1,.76,1.05],[2,1,.8,1.05],[3,0,.8,1.05],[4,13,.92,1.01]];
const MIN=[[2,7,.17],[3,8,.17],[0,11,.36],[1,12,.36],[9,10,.13],[11,12,.12],[4,7,.17],[4,8,.17],[7,13,.17],[8,13,.17],[5,13,.2],[6,13,.2],[7,8,.1],[9,13,.27],[10,13,.27],[2,9,.42],[3,10,.42],[2,10,.42],[3,9,.42]];
const Q=new Float32Array(16),R=new Float32Array(3),V=[0,0,0],F=[0,0,1],U=[0,1,0],L=[1,0,0],F2=[0,0,1],L2=[1,0,0],U2=[0,1,0],C=[0,0,0],PM=new Float64Array(N*3),HIT={x:0,y:0,z:0};
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,norm=v=>{const l=Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])||1;v[0]/=l;v[1]/=l;v[2]/=l;return v},cross=(o,a,b)=>{const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];o[0]=x;o[1]=y;o[2]=z;return o};
const FLAT={floor:()=>0};
export class Ragdoll{
  constructor(){this.p=new Float64Array(N*3);this.o=new Float64Array(N*3);this.v=new Float64Array(N*3);this.rest=new Float64Array(FIX.length+LIMB.length);this.up=new Float64Array(RANGE.length);this.fh=new Float64Array(N).fill(-1e9);this.pd=new Float32Array(12);this.on=false;this.t=0;this.still=0;this.asleep=false;this.org=[0,0,0];this.vel={x:0,y:0,z:0};this.ext=false;this.k=1}
  /** S solved pose, R0 [x,y,z,scale] and yaw of the model, base velocity and impulse in world m/s, h height of the hit above the feet, tone 0..1 */
  start(S,R0,yaw,base,imp,o={}){const p=this.p,v=this.v,P=S.P,r=this.rig=S.rig,k=this.k=R0[3],c=Math.cos(yaw),n=Math.sin(yaw);this.org[0]=R0[0];this.org[1]=R0[1];this.org[2]=R0[2];this.fh.fill(0);this.free=null;this.pd.fill(0);
    for(let i=0;i<N;i++){const s=SRC[i];if(s>=0){V[0]=P[s*3];V[1]=P[s*3+1];V[2]=P[s*3+2]}else{const q=S.D,a=q[24],b=q[25],d=q[26],w=q[27],x=0,y=.13,z=.02,tx=2*(b*z-d*y),ty=2*(d*x-a*z),tz=2*(a*y-b*x);V[0]=x+w*tx+b*tz-d*ty+P[18];V[1]=y+w*ty+d*tx-a*tz+P[19];V[2]=z+w*tz+a*ty-b*tx+P[20]}
      p[i*3]=(V[0]*c+V[2]*n)*k;p[i*3+1]=V[1]*k;p[i*3+2]=(-V[0]*n+V[2]*c)*k}
    // upright distances from the skeleton, so a fall out of a crooked pose does not freeze it
    const b=r.b,B=(i,q)=>{const s=SRC[i];return s>=0?b[s*3+q]:[0,b[19]+.13,b[20]+.02][q]},d=(a,e)=>Math.hypot(B(a,0)-B(e,0),B(a,1)-B(e,1),B(a,2)-B(e,2))*k;FIX.forEach(([a,e],i)=>this.rest[i]=d(a,e));RANGE.forEach(([a,e],i)=>this.up[i]=d(a,e));this.rest.set([r.arm[0]*k,r.arm[0]*k,r.arm[1]*k,r.arm[1]*k,r.leg[0]*k,r.leg[0]*k,r.leg[1]*k,r.leg[1]*k],FIX.length);
    const h=o.h??1.25,sp=o.spread??.45,J0=imp?Math.hypot(imp.x,imp.y,imp.z):0,sd=(Math.random()-.5)*Math.min(2.5,J0*.5+.4),rx=(Math.random()-.5)*.3*Math.min(3,J0),rz=(Math.random()-.5)*.3*Math.min(3,J0);
    for(let i=0;i<N;i++){const e=(p[i*3+1]-h)/sp,w=imp?(o.flat??.55)+(1-(o.flat??.55))*Math.exp(-e*e):0,m=i>4&&i<9?1.1:1,y=p[i*3+1];v[i*3]=base.x+(imp?imp.x*w*m:0)+p[i*3+2]*sd+rx*y;v[i*3+1]=(base.y||0)+(imp?(imp.y||0)*(.75+.25*w):0);v[i*3+2]=base.z+(imp?imp.z*w*m:0)-p[i*3]*sd+rz*y}
    // nobody falls over like a plank: the knees give way, one more than the other (not when thrown upwards: then they carry nothing)
    if(J0>1.2&&(imp.y||0)<2.5){const w=Math.min(1,J0/4)*clamp((2.5-(imp.y||0))/1.2),lead=Math.random()<.5?0:1;for(let s=0;s<2;s++){const b=(s===lead?1.1+Math.random()*.7:.3+Math.random()*.5)*w,m=27+s*3,f=33+s*3;v[m]+=n*b;v[m+2]+=c*b;v[m+1]+=.15*b;v[f]-=n*b*.25;v[f+2]-=c*b*.25}}
    this.tone0=clamp(o.tone??(1.15-J0/9.5),.06,1);this.tone=this.tone0;this.legs=o.legs??clamp(1.1-J0/5,0,1)*this.tone0;this.dead=!!o.dead;this.on=true;this.t=0;this.still=0;this.hit=0;this.asleep=false;this.damp=0;this.refresh=0;this.rest_=0;this.bump=0;this.bumpW=0;this.touch=0;this.done=false;this.com()}
  /** one frame. env: floor(x,z,maxY) world height, wall(pos,r,h) pushes pos out of walls, cars [{x,z,y,yaw…}] solids that move */
  step(dt,env=FLAT){if(!this.on||this.asleep)return false;const n=Math.max(1,Math.min(4,Math.ceil(dt*60-.05))),h=dt/n;this.t+=dt;this.env=env;this.ground(env);for(let i=0;i<n;i++)this.sub(h,env);this.walls(env);
    let e=0;for(let i=0;i<N*3;i++)e+=this.v[i]*this.v[i];e/=N;this.com();const low=this.hit>0&&e<.05;this.still=low&&this.t>.5?this.still+dt:Math.max(0,this.still-dt*2);
    // a body at rest loses its last energy quickly instead of trembling
    this.damp=this.hit>0?Math.min(1,this.damp+dt*(e<.6?1.7:e<3?.3:0)):0;if(this.hit>0&&e<.9)this.rest_=(this.rest_||0)+dt;if(this.still>.28||this.t>9||this.rest_>1.5&&e<.25||this.rest_>2.4){this.asleep=true;this.v.fill(0);this.vel.x=this.vel.y=this.vel.z=0;return false}return true}
  /** somebody pushed: add a velocity to the whole body */
  push(x,y,z){if(!this.on||this.free)return;this.wake();const v=this.v;for(let i=0;i<N;i++){v[i*3]+=x;v[i*3+1]+=y;v[i*3+2]+=z}this.com()}
  wake(){if(this.on&&this.asleep&&!this.free){this.asleep=false;this.done=false;this.still=0;this.rest_=0;this.t=.6;this.damp=0;this.tone=Math.min(this.tone,.15)}}
  com(){const v=this.v,o=this.vel;o.x=(v[0]+v[3]+v[6]+v[9])/4;o.y=(v[1]+v[4]+v[7]+v[10])/4;o.z=(v[2]+v[5]+v[8]+v[11])/4;return o}
  ground(env){const p=this.p,o=this.org,a=this.refresh++;for(let i=0;i<N;i++)if(this.t<.05||(a+i)%2===0){const k=i*3,h=p[k+1]+.24+Math.max(0,-this.v[k+1])*.04,y=env.floor(p[k]+o[0],p[k+2]+o[2],o[1]+(a>1&&h<this.fh[i]+.1?this.fh[i]+.1:h));this.fh[i]=y-o[1]}}
  walls(env){if(!env.wall)return;const p=this.p,o=this.org,v=this.v;for(const i of WALL){const k=i*3;HIT.x=p[k]+o[0];HIT.y=p[k+1]+o[1]-.05;HIT.z=p[k+2]+o[2];const x=HIT.x,z=HIT.z;if(env.wall(HIT,RAD[i],.1)){const dx=HIT.x-x,dz=HIT.z-z,l=Math.hypot(dx,dz);if(l>1e-5&&l<.6){p[k]+=dx;p[k+2]+=dz;const nx=dx/l,nz=dz/l,vn=v[k]*nx+v[k+2]*nz;if(vn<0){if(-vn>this.bumpW)this.bumpW=-vn;v[k]-=nx*vn*1.1;v[k+2]-=nz*vn*1.1;v[k]*=.8;v[k+2]*=.8}}}}}
  /** body axes: chest F forward, U up, L left; pelvis F2, U2, L2 */
  axes(){const p=this.p;U[0]=(p[6]+p[9])/2-p[39];U[1]=(p[7]+p[10])/2-p[40];U[2]=(p[8]+p[11])/2-p[41];L[0]=p[6]-p[9];L[1]=p[7]-p[10];L[2]=p[8]-p[11];norm(cross(F,L,U));norm(L);norm(U);
    U2[0]=p[39]-(p[0]+p[3])/2;U2[1]=p[40]-(p[1]+p[4])/2;U2[2]=p[41]-(p[2]+p[5])/2;L2[0]=p[0]-p[3];L2[1]=p[1]-p[4];L2[2]=p[2]-p[5];norm(cross(F2,L2,U2));norm(L2);norm(U2)}
  sub(h,env){const p=this.p,o=this.o,v=this.v,k0=this.k;let e0=0,e1=0;this.pushed=false;
    this.muscles(h);
    const dm=1-Math.min(.5,(.25+this.damp*7+Math.max(0,this.rest_-.5)*22)*h);for(let i=0;i<N;i++){const k=i*3;v[k+1]-=12.5*h;v[k]*=dm;v[k+1]*=dm;v[k+2]*=dm;e0+=v[k]*v[k]+v[k+1]*v[k+1]+v[k+2]*v[k+2];o[k]=p[k];o[k+1]=p[k+1];o[k+2]=p[k+2];p[k]+=v[k]*h;p[k+1]+=v[k+1]*h;p[k+2]+=v[k+2]*h}
    for(let it=0;it<7;it++){let n=0;for(let i=0;i<FIX.length;i++)this.link(FIX[i][0],FIX[i][1],this.rest[n++],0);for(let i=0;i<LIMB.length;i++)this.link(LIMB[i][0],LIMB[i][1],this.rest[n++],0);
      for(let i=0;i<RANGE.length;i++){const q=RANGE[i],r=this.up[i];this.link(q[0],q[1],r*q[2],1);this.link(q[0],q[1],r*q[3],-1)}for(let i=0;i<MIN.length;i++){const q=MIN[i];this.link(q[0],q[1],q[2]*k0,1)}
      if(this.legs>.02&&this.t<.8){this.link(0,11,this.rest[FIX.length+4]*(1.2+.75*this.legs),1);this.link(1,12,this.rest[FIX.length+4]*(1.2+.75*this.legs),1)}
      this.limits(it%2===0);
      if(env.cars)for(let c=0;c<env.cars.length;c++)this.car(env.cars[c],h);
      for(let i=0;i<N;i++){const y=this.fh[i]+RAD[i]*k0;if(p[i*3+1]<y)p[i*3+1]=y}}
    const ih=1/h;for(let i=0;i<N;i++){const k=i*3;let vx=(p[k]-o[k])*ih,vy=(p[k+1]-o[k+1])*ih,vz=(p[k+2]-o[k+2])*ih;if(p[k+1]<=this.fh[i]+RAD[i]*k0+.004){ // contact: friction, hardly any bounce
        const im=-v[k+1];if(im>1.2&&i<5){this.hit=Math.max(this.hit,1);if(im>this.bump)this.bump=im}else if(i<5)this.hit=Math.max(this.hit,.5);if(vy>0)vy*=.25;const f=1-Math.min(1,FRIC[i]*h*60*(1-.55*clamp(Math.hypot(vx,vz)/8)));vx*=f;vz*=f}
      const s2=vx*vx+vy*vy+vz*vz;if(s2>900){const s=30/Math.sqrt(s2);vx*=s;vy*=s;vz*=s}v[k]=vx;v[k+1]=vy;v[k+2]=vz;e1+=vx*vx+vy*vy+vz*vz}
    // a light limb must not collect the energy of the whole body: hands and feet are never much faster than the trunk
    {const mx=(v[0]+v[3]+v[6]+v[9])/4,my=(v[1]+v[4]+v[7]+v[10])/4,mz=(v[2]+v[5]+v[8]+v[11])/4,cap=this.pushed?11:6.5;for(let i=4;i<13;i++){const k=i*3,x=v[k]-mx,y=v[k+1]-my,z=v[k+2]-mz,q=x*x+y*y+z*z;if(q>cap*cap){const f=cap/Math.sqrt(q);v[k]=mx+x*f;v[k+1]=my+y*f;v[k+2]=mz+z*f}}}
    // joints and limits may stop or redirect a limb but never add energy: otherwise a folded body springs up again after landing (only a car may)
    if(!this.pushed&&e1>e0){const q=Math.sqrt(e0/e1);for(let i=0;i<N*3;i++)v[i]*=q}}
  /** r: rest length; mode 0 exact, 1 at least r, -1 at most r */
  link(a,b,r,mode){const p=this.p;a*=3;b*=3;const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=Math.sqrt(x*x+y*y+z*z)||1e-5;if(mode>0&&d>=r||mode<0&&d<=r)return;const k=(d-r)/d*.5;p[a]+=x*k;p[a+1]+=y*k;p[a+2]+=z*k;p[b]-=x*k;p[b+1]-=y*k;p[b+2]-=z*k}
  /** push joint m along n by q, its neighbours a and b back by half of it */
  bendBy(m,a,b,n,q){const p=this.p;q=clamp(q,-LIM,LIM);m*=3;a*=3;b*=3;for(let k=0;k<3;k++){const d=n[k]*q;p[m+k]+=d*.5;p[a+k]-=d*.25;p[b+k]-=d*.25}}
  limits(all){const p=this.p,k0=this.k;this.axes();
    // the spine bends forward easily, backwards only a little
    {const x=p[39]-(p[0]+p[3]+p[6]+p[9])/4,y=p[40]-(p[1]+p[4]+p[7]+p[10])/4,z=p[41]-(p[2]+p[5]+p[8]+p[11])/4,f=x*F[0]+y*F[1]+z*F[2],m=.035*k0;if(f>m){const q=(f-m)*.5;for(let k=0;k<3;k++){p[39+k]-=F[k]*q;for(const i of [0,3,6,9])p[i+k]+=F[k]*q*.25}}}
    // knees are hinges that bend one way (axis: pelvis left), hips have a cone
    for(let s=0;s<2;s++){const a=s*3,m=27+s*3,b=33+s*3;C[0]=p[b]-p[a];C[1]=p[b+1]-p[a+1];C[2]=p[b+2]-p[a+2];const dd=C[0]*C[0]+C[1]*C[1]+C[2]*C[2]||1,kx=p[m]-p[a],ky=p[m+1]-p[a+1],kz=p[m+2]-p[a+2],t=(kx*C[0]+ky*C[1]+kz*C[2])/dd,ox=kx-C[0]*t,oy=ky-C[1]*t,oz=kz-C[2]*t;norm(cross(V,C,L2));const q=ox*V[0]+oy*V[1]+oz*V[2],e=.026*k0;
      if(q<e)this.bendBy(9+s,s,11+s,V,(e-q)*1.1);
      const sg=s?-1:1,cl=(C[0]*L2[0]+C[1]*L2[1]+C[2]*L2[2])/dd;let wx=(L2[0]-C[0]*cl)*sg,wy=(L2[1]-C[1]*cl)*sg,wz=(L2[2]-C[2]*cl)*sg;const wl=Math.sqrt(wx*wx+wy*wy+wz*wz)||1;wx/=wl;wy/=wl;wz/=wl;const sd=ox*wx+oy*wy+oz*wz,mx=.03*k0+Math.max(0,q)*.7;if(sd>mx||sd<-mx*.5){const u=sd>mx?mx-sd:-mx*.5-sd;V[0]=wx;V[1]=wy;V[2]=wz;this.bendBy(9+s,s,11+s,V,u*.8)}
      if(!all)continue;const l=this.rest[FIX.length+4],fw=(kx*F2[0]+ky*F2[1]+kz*F2[2])/l,u2=(kx*U2[0]+ky*U2[1]+kz*U2[2])/l,out=(kx*L2[0]+ky*L2[1]+kz*L2[2])*sg/l;
      if(fw<-.36)this.turnLimb(a,m,F2,(-.36-fw)*l);if(u2>.42)this.turnLimb(a,m,U2,(.42-u2)*l);if(out>.72){this.turnLimb(a,m,L2,(.72-out)*l*sg)}else if(out<-.34)this.turnLimb(a,m,L2,(-.34-out)*l*sg)}
    // elbows stay on the back or outer side
    if(all)for(let s=0;s<2;s++){const a=6+s*3,m=15+s*3,b=21+s*3,x=p[m]-(p[a]+p[b])*.5,y=p[m+1]-(p[a+1]+p[b+1])*.5,z=p[m+2]-(p[a+2]+p[b+2])*.5,f=x*F[0]+y*F[1]+z*F[2];if(f>.01*k0)this.bendBy(5+s,2+s,7+s,F,-(f-.01*k0));
      const ex=p[m]-p[a],ey=p[m+1]-p[a+1],ez=p[m+2]-p[a+2],l=this.rest[FIX.length],bk=(ex*F[0]+ey*F[1]+ez*F[2])/l,inn=(ex*L[0]+ey*L[1]+ez*L[2])*(s?-1:1)/l;if(bk<-.72)this.turnLimb(a,m,F,(-.72-bk)*l);if(inn<-.35)this.turnLimb(a,m,L,(-.35-inn)*l*(s?-1:1))}
    // neck: head stays in a cone over the chest, more room to the front than to the back
    {const x=p[12]-(p[6]+p[9])/2,y=p[13]-(p[7]+p[10])/2,z=p[14]-(p[8]+p[11])/2,l=Math.sqrt(x*x+y*y+z*z)||1,f=(x*F[0]+y*F[1]+z*F[2])/l,u=(x*U[0]+y*U[1]+z*U[2])/l;if(f>.58)this.turnLimb(6,12,F,(.58-f)*l,9);if(f<-.45)this.turnLimb(6,12,F,(-.45-f)*l,9);if(u<.74)this.turnLimb(6,12,U,(.74-u)*l,9)}}
  /** move limb end m along n by q, the socket (one or two points) takes the same the other way: no momentum out of nowhere */
  turnLimb(a,m,n,q,a2=-1){const p=this.p,g=a2<0?LIM:LIM*2;q=clamp(q*.35,-g,g);const t=a2<0?1:.5;for(let k=0;k<3;k++){const d=n[k]*q;p[m+k]+=d;p[a+k]-=d*t;if(a2>=0)p[a2+k]-=d*t}}
  muscles(h){const p=this.p,v=this.v,k0=this.k,falling=this.hit<.5;
    if(falling)this.legs*=Math.exp(-(this.t>.12?5.5:1.5)*h);else{this.legs=0;this.tone*=Math.exp(-(this.t>.4?2.6:.8)*h)}const T=this.tone;if(T<.03)return;this.axes();
    const vx=v[6]*.5+v[9]*.5,vz=v[8]*.5+v[11]*.5,sp=Math.hypot(vx,vz),hx=vx/(sp+.6),hz=vz/(sp+.6),hgt=(p[7]+p[10])/2-this.fh[2];
    // a muscle pulls the limb and, the other way, the two points it hangs from
    const pull=(i,x,y,z,g,r)=>{const k=i*3,w=T*g*h,fx=clamp((x-p[k])*60-(v[k]-vx)*9,-90,90)*w,fy=clamp((y-p[k+1])*60-(v[k+1]-v[7])*9,-90,90)*w,fz=clamp((z-p[k+2])*60-(v[k+2]-vz)*9,-90,90)*w;v[k]+=fx;v[k+1]+=fy;v[k+2]+=fz;for(let e=r*3;e<=r*3+3;e+=3){v[e]-=fx*.5;v[e+1]-=fy*.5;v[e+2]-=fz*.5}};
    const arm=(this.rest[FIX.length]+this.rest[FIX.length+2])*.9;
    if(falling){ // which way does the trunk go down? hands go there, a little apart
      const lx=U[0]*.9+hx*.7,lz=U[2]*.9+hz*.7;for(let s=0;s<2;s++){const a=6+s*3,sg=s?-1:1,side=(lx*L[0]+lz*L[2])*sg;let dx=lx+L[0]*sg*.28,dy=-.8,dz=lz+L[2]*sg*.28;if(side<-.45){dx=L[0]*sg*.7+F[0]*.4;dz=L[2]*sg*.7+F[2]*.4;dy=.1} // the far arm swings out for balance
        const l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,r=arm*(hgt>.55?.92:.7);pull(7+s,p[a]+dx/l*r,Math.max(this.fh[7+s]+.05,p[a+1]+dy/l*r),p[a+2]+dz/l*r,1,2)}
      const back=-(U[0]*F[0]+U[2]*F[2])*.0-(hx*F[0]+hz*F[2])+(U[1]<.9?-(U[0]*F[0]+U[2]*F[2]):0),tk=clamp(back,-.5,1)*.13;for(let k=0;k<3;k++)C[k]=(p[6+k]+p[9+k])/2+U[k]*.24*k0+F[k]*(tk+.03);pull(4,C[0],C[1],C[2],1.1,2);
      if(this.t>.18)for(let s=0;s<2;s++)pull(9+s,p[s*3]+(F2[0]*.75-U2[0]*.6+L2[0]*(s?-.12:.12))*.42*k0,p[s*3+1]+(F2[1]*.75-U2[1]*.6)*.42*k0,p[s*3+2]+(F2[2]*.75-U2[2]*.6+L2[2]*(s?-.12:.12))*.42*k0,.35,0)}
    else if(!this.dead){const fast=clamp((sp-1.4)/2); // tumbling: curl up and cover the head
      if(fast>0)for(let s=0;s<2;s++){const sg=s?-1:1;pull(7+s,p[12]+F[0]*.12+L[0]*.1*sg,p[13]+F[1]*.12+L[1]*.1*sg,p[14]+F[2]*.12+L[2]*.1*sg,.8*fast,2);pull(9+s,p[s*3]+(F2[0]*.8-U2[0]*.5)*.4,p[s*3+1]+(F2[1]*.8-U2[1]*.5)*.4,p[s*3+2]+(F2[2]*.8-U2[2]*.5)*.4,.5*fast,0)}
      for(let k=0;k<3;k++)C[k]=(p[6+k]+p[9+k])/2+U[k]*.24*k0+F[k]*.05;pull(4,C[0],C[1],C[2],.35,2)}}
  /** moving vehicle as a solid: bumper, bonnet, windscreen, roof */
  car(c,h){const p=this.p,o=this.o,g=this.org,k0=this.k;for(let i=0;i<N;i++){const k=i*3,r=RAD[i]*k0,dx=p[k]+g[0]-c.x,dz=p[k+2]+g[2]-c.z,lx=dx*c.c-dz*c.s,lz=dx*c.s+dz*c.c,px=c.hx+r-Math.abs(lx);if(px<=0)continue;const pz=c.hz+r-Math.abs(lz);if(pz<=0)continue;const y=p[k+1]+g[1]-c.y;if(y+r<c.clear)continue;const top=c.top(lz/c.hz),py=top+r-y;if(py<=0)continue;
      let nx=0,ny=0,nz=0,d;const lead=Math.sign(lz)===Math.sign(c.v)||c.v===0?1:1.6;if(py<px*1.05&&py<pz*(1.25*lead)||y>top*.93){ny=1;d=py;const sl=c.slope(lz/c.hz);if(sl){nz=sl;const l=Math.hypot(1,sl);ny/=l;nz/=l;d*=ny}}else if(px<pz*lead*.9){nx=Math.sign(lx)||1;d=px}else{nz=Math.sign(lz)||1;d=pz}
      const wx=nx*c.c+nz*c.s,wz=-nx*c.s+nz*c.c;d=Math.min(d,.35);p[k]+=wx*d;p[k+1]+=ny*d;p[k+2]+=wz*d;
      // painted sheet metal is slippery: friction only up to a third of the weight, so a braking car sheds the body
      const rx=c.vx*h-(p[k]-o[k]),rz=c.vz*h-(p[k+2]-o[k+2]),fr=ny>.5?Math.min(.05,3.4*h*h/(Math.sqrt(rx*rx+rz*rz)+1e-9)):.12;p[k]+=rx*fr;p[k+2]+=rz*fr;this.pushed=true;if(i<5){this.touch=1;if(ny>.5&&this.hit<.5)this.hit=.5}}}
  /** chest facing up? */
  get faceUp(){this.axes();return F[1]>=0}
  /** direction from head to feet on the ground */
  heading(){const p=this.p;return Math.atan2(p[0]+p[3]-p[6]-p[9],p[2]+p[5]-p[8]-p[11])}
  pelvis(out){const p=this.p,g=this.org;out.x=(p[0]+p[3])/2+g[0];out.y=(p[1]+p[4])/2+g[1];out.z=(p[2]+p[5])/2+g[2];return out}
  /** freeze the pose relative to the model (bodies that something else moves from now on: water) */
  detach(R0){this.asleep=true;this.v.fill(0);this.free=[this.org[0]-R0[0],this.org[1]-R0[1],this.org[2]-R0[2]]}
  /** bend direction of a knee for display -> F: never behind the plane of thigh and hip axis (V = forward of this leg), at most sideways */
  pole(p,kn,ft,P,a,sg){norm(cross(V,C,L));for(let k=0;k<3;k++)F[k]=p[kn*3+k]-(P[a+k]+p[ft*3+k])/2+V[k]*.03;const dd=C[0]*C[0]+C[1]*C[1]+C[2]*C[2]||1,t=(F[0]*C[0]+F[1]*C[1]+F[2]*C[2])/dd;for(let k=0;k<3;k++)F[k]-=C[k]*t;const f=F[0]*V[0]+F[1]*V[1]+F[2]*V[2],l=Math.sqrt(F[0]*F[0]+F[1]*F[1]+F[2]*F[2])||1,m=.35*l;if(f<m)for(let k=0;k<3;k++)F[k]+=V[k]*(m-f)+L[k]*sg*.01}
  /** knee and elbow directions in model space, for the movement that takes over (call it right after pose) */
  bends(S){const q=this.pd,D=S.D,x=D[0],y=D[1],z=D[2],w=D[3];for(let e=0;e<6;e+=3){const a=q[e],b=q[e+1],c=q[e+2],u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);q[e]=a+w*u+y*t-z*v;q[e+1]=b+w*v+z*u-x*t;q[e+2]=c+w*t+x*v-y*u}return q}
  /** write the points into the solver (globals, model space). R0 [x,y,z,scale], yaw of the model */
  pose(S,R0,yaw){if(yaw!==this.py){const d=this.py===undefined?0:yaw-this.py,c=Math.cos(d),n=Math.sin(d),q=this.pd;for(let k=6;k<12;k+=3){const x=q[k],z=q[k+2];q[k]=x*c-z*n;q[k+2]=x*n+z*c}this.py=yaw}
    const D=S.D,P=S.P,r=S.rig,b=r.b,p=PM,cs=Math.cos(yaw),sn=Math.sin(yaw),ik=1/R0[3],fr=this.free,ox=fr?fr[0]:this.org[0]-R0[0],oy=fr?fr[1]:this.org[1]-R0[1],oz=fr?fr[2]:this.org[2]-R0[2];for(let i=0;i<N;i++){const k=i*3,x=this.p[k]+ox,z=this.p[k+2]+oz;p[k]=(x*cs-z*sn)*ik;p[k+1]=(this.p[k+1]+oy)*ik;p[k+2]=(x*sn+z*cs)*ik}
    const hm=q=>(p[q]+p[3+q])/2,sm=q=>(p[6+q]+p[9+q])/2,ux=p[39]-hm(0),uy=p[40]-hm(1),uz=p[41]-hm(2),wx=sm(0)-p[39],wy=sm(1)-p[40],wz=sm(2)-p[41];
    // the joints of the bind pose are not exactly on the straight line: same frames there
    if(!r.rq){const w=[b[9],b[10],b[11]],hb=[0,(b[46]+b[55])/2,(b[47]+b[56])/2],sb=[0,(b[25]+b[37])/2,(b[26]+b[38])/2];r.rq=new Float32Array(8);qframe(r.rq,0,1,0,0,w[0]-hb[0],w[1]-hb[1],w[2]-hb[2]);qframe(r.rq,4,1,0,0,sb[0]-w[0],sb[1]-w[1],sb[2]-w[2]);for(const i of [0,1,2,4,5,6])r.rq[i]*=-1}
    qframe(Q,0,p[0]-p[3],p[1]-p[4],p[2]-p[5],ux,uy,uz);qmul(D,0,Q,0,r.rq,0);qframe(Q,8,p[6]-p[9],p[7]-p[10],p[8]-p[11],wx,wy,wz);qmul(Q,0,Q,8,r.rq,4);
    const hx=(b[45]+b[54])/2-b[0],hy=b[46]-b[1],hz=b[47]-b[2];const rot=(q,k,x,y,z)=>{const a=q[k],c=q[k+1],d=q[k+2],w=q[k+3],tx=2*(c*z-d*y),ty=2*(d*x-a*z),tz=2*(a*y-c*x);R[0]=x+w*tx+c*tz-d*ty;R[1]=y+w*ty+d*tx-a*tz;R[2]=z+w*tz+a*ty-c*tx};
    rot(D,0,hx,hy,hz);for(let k=0;k<3;k++)P[k]=hm(k)-R[k];
    const o=r.off,at=(j,q)=>{const pj=j===1?0:j-1;rot(D,pj*4,o[j*3],o[j*3+1],o[j*3+2]);for(let k=0;k<3;k++)P[j*3+k]=P[pj*3+k]+R[k];qlerp(D,j*4,D,0,Q,0,q)};
    at(1,0);at(2,.25);at(3,.7);at(4,1);
    rot(D,16,o[15],o[16],o[17]);for(let k=0;k<3;k++)P[15+k]=P[12+k]+R[k];const nx=p[12]-P[15],ny=p[13]-P[16],nz=p[14]-P[17];
    qframe(Q,4,p[6]-p[9],p[7]-p[10],p[8]-p[11],nx,ny,nz);qlerp(D,20,D,16,Q,4,.5);rot(D,20,o[18],o[19],o[20]);for(let k=0;k<3;k++)P[18+k]=P[15+k]+R[k];for(let k=0;k<4;k++)D[24+k]=Q[4+k];
    // chest and pelvis forward in model space
    rot(D,16,1,0,0);L[0]=R[0];L[1]=R[1];L[2]=R[2];rot(D,16,0,0,1);const fx=R[0],fy=R[1],fz=R[2];rot(D,0,0,0,1);const gx=R[0],gy=R[1],gz=R[2];
    for(const [sh,ua,e,h,w] of ARMS){for(let k=0;k<4;k++)D[sh*4+k]=D[16+k];rot(D,16,o[sh*3],o[sh*3+1],o[sh*3+2]);for(let k=0;k<3;k++)P[sh*3+k]=P[12+k]+R[k];rot(D,sh*4,o[ua*3],o[ua*3+1],o[ua*3+2]);for(let k=0;k<3;k++)P[ua*3+k]=P[sh*3+k]+R[k];
      const a=ua*3;F[0]=p[e*3]-(P[a]+p[h*3])/2-fx*.03;F[1]=p[e*3+1]-(P[a+1]+p[h*3+1])/2-fy*.03;F[2]=p[e*3+2]-(P[a+2]+p[h*3+2])/2-fz*.03;C[0]=p[h*3]-P[a];C[1]=p[h*3+1]-P[a+1];C[2]=p[h*3+2]-P[a+2];swivel(this.pd,ua===8?6:9,C,F,ua===8?1:-1);S.limb(ua,p[h*3],p[h*3+1],p[h*3+2],F[0],F[1],F[2],r.arm);for(let k=0;k<4;k++)D[w*4+k]=D[(w-1)*4+k]}
    for(const [ul,kn,ft] of LEGS){rot(D,0,o[ul*3],o[ul*3+1],o[ul*3+2]);for(let k=0;k<3;k++)P[ul*3+k]=P[k]+R[k];const a=ul*3;C[0]=p[ft*3]-P[a];C[1]=p[ft*3+1]-P[a+1];C[2]=p[ft*3+2]-P[a+2];rot(D,0,1,0,0);L[0]=R[0];L[1]=R[1];L[2]=R[2];this.pole(p,kn,ft,P,a,ul===15?1:-1);
      // the remembered knee direction is kept in the pelvis frame: a body that spins takes it along. It turns towards the new one, but never through the back
      const q=this.pd,e=ul===15?0:3;if(q[e]||q[e+1]||q[e+2]){rot(D,0,q[e],q[e+1],q[e+2]);q[e]=R[0];q[e+1]=R[1];q[e+2]=R[2]}swivel(q,e,C,F,ul===15?1:-1);
      {const f=F[0]*V[0]+F[1]*V[1]+F[2]*V[2];if(f<.12){for(let k=0;k<3;k++)F[k]+=V[k]*(.12-f);norm(F)}}
      {const h=Math.sqrt(Math.max(.0001,.22-(C[0]*C[0]+C[1]*C[1]+C[2]*C[2])/4)),n=Math.min(.9,((this.fh[kn]+oy)*ik+.05-(P[a+1]+p[ft*3+1])/2)/h);if(F[1]<n){const m=Math.sqrt((1-n*n)/Math.max(1e-4,F[0]*F[0]+F[2]*F[2]));F[0]*=m;F[2]*=m;F[1]=n}}
      D[0]*=-1;D[1]*=-1;D[2]*=-1;rot(D,0,F[0],F[1],F[2]);D[0]*=-1;D[1]*=-1;D[2]*=-1;q[e]=R[0];q[e+1]=R[1];q[e+2]=R[2];S.limb(ul,p[ft*3],p[ft*3+1],p[ft*3+2],F[0],F[1],F[2],r.leg);
      // foot: follows the shin, toes relaxed, never through the ground
      const l=(ul+1)*4;Q[8]=.24;Q[9]=0;Q[10]=0;Q[11]=.97;const t=(ul+2)*4;qmul(D,t,D,l,Q,8);const f0=(this.fh[ft]+oy)*ik+.02;for(let n=0;n<2;n++){rot(D,t,0,0,.19);const y=P[(ul+2)*3+1]+R[1];if(y<f0){const fl=Math.hypot(R[0],R[2])||1,s0=clamp(R[1]/.19,-1,1),s1=clamp((f0-P[(ul+2)*3+1])/.19,-1,1),an=Math.asin(s1)-Math.asin(s0),ax=R[2]/fl,az=-R[0]/fl,s=Math.sin(-an/2);Q[12]=ax*s;Q[13]=0;Q[14]=az*s;Q[15]=Math.cos(an/2);qmul(D,t,Q,12,D,t)}}}}
}
const LIM=.08,WALL=[4,0,3,2,1,9,10],ARMS=[[7,8,5,7,10],[11,12,6,8,14]],LEGS=[[15,9,11],[18,10,12]];
