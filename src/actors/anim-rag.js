// Verlet ragdoll in model space (13 points). The pelvis is softly tethered to the actor origin, so the actor owner moves the body simply by moving the actor.
import {J,GL,GR,qframe,qlerp,qmul} from './anim-rig.js';
// 0 hipL 1 hipR 2 shL 3 shR 4 head 5 elL 6 elR 7 haL 8 haR 9 knL 10 knR 11 ftL 12 ftR
const SRC=[J.UlL,J.UlR,J.UaL,J.UaR,-1,J.LaL,J.LaR,-2,-3,J.LlL,J.LlR,J.FtL,J.FtR],RAD=[.1,.1,.09,.09,.115,.05,.05,.045,.045,.07,.07,.06,.06];
const BOX=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2],[4,2],[4,3]],LIMB=[[2,5],[3,6],[5,7],[6,8],[0,9],[1,10],[9,11],[10,12]];
const MIN=[[2,7,.16],[3,8,.16],[0,11,.34],[1,12,.34],[9,10,.13],[11,12,.12],[4,7,.17],[4,8,.17],[7,0,.12],[8,1,.12],[4,0,.6],[4,1,.6]];
const Q=new Float32Array(16);
export class Ragdoll{
  constructor(){this.p=new Float32Array(39);this.o=new Float32Array(39);this.rest=new Float32Array(BOX.length+LIMB.length);this.on=false;this.t=0;this.still=0;this.acc=0}
  start(S,ix=0,iy=0,iz=0,spin=0){const p=this.p,o=this.o,P=S.P,r=this.rig=S.rig;const put=(i,x,y,z)=>{p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z};
    SRC.forEach((s,i)=>{if(s>=0)put(i,P[s*3],P[s*3+1],P[s*3+2])});
    const v=[0,0,0];const at=(j,x,y,z)=>{const q=S.D,k=j*4,a=q[k],b=q[k+1],c=q[k+2],w=q[k+3],tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);v[0]=x+w*tx+b*tz-c*ty+P[j*3];v[1]=y+w*ty+c*tx-a*tz+P[j*3+1];v[2]=z+w*tz+a*ty-b*tx+P[j*3+2]};
    at(J.Head,0,.13,.02);put(4,...v);at(J.WrL,0,0,0);put(7,...v);at(J.WrR,0,0,0);put(8,...v);
    const d=(a,b)=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]);[...BOX,...LIMB].forEach(([a,b],i)=>this.rest[i]=d(a,b));
    this.rest.set([r.arm[0],r.arm[0],r.arm[1],r.arm[1],r.leg[0],r.leg[0],r.leg[1],r.leg[1]],BOX.length);
    const h=1/60;for(let i=0;i<13;i++){const k=Math.max(.25,p[i*3+1]/1.4),sd=p[i*3]*spin;o[i*3]=p[i*3]-ix*k*h;o[i*3+1]=p[i*3+1]-iy*h;o[i*3+2]=p[i*3+2]-(iz*k+sd)*h}
    this.on=true;this.t=0;this.still=0;this.acc=0;this.gy=0}
  step(dt){this.t+=dt;if(this.still>.35||this.t>6)return false;this.acc=Math.min(this.acc+dt,.1);const h=1/60;let mv=0;while(this.acc>=h){this.acc-=h;mv=this.sub(h)}this.still=mv<.0011&&this.t>.6?this.still+dt:Math.max(0,this.still-dt);return true}
  sub(h){const p=this.p,o=this.o,g=-9.8*h*h;let mv=0;
    for(let i=0;i<13;i++){const k=i*3,low=p[k+1]<RAD[i]+.012,fr=low?.55:.992;const vx=(p[k]-o[k])*fr,vy=(p[k+1]-o[k+1])*.992,vz=(p[k+2]-o[k+2])*fr;o[k]=p[k];o[k+1]=p[k+1];o[k+2]=p[k+2];p[k]+=vx;p[k+1]+=vy+g;p[k+2]+=vz}
    // tether pelvis over the origin
    const cx=(p[0]+p[3])*.5*.05,cz=(p[2]+p[5])*.5*.05;for(let i=0;i<13;i++){p[i*3]-=cx;p[i*3+2]-=cz;o[i*3]-=cx;o[i*3+2]-=cz}
    // brief muscle tone: spine keeps up for the first tenth
    for(let it=0;it<6;it++){let n=0;for(const [a,b] of BOX)this.link(a,b,this.rest[n++],0);for(const [a,b] of LIMB)this.link(a,b,this.rest[n++],0);for(const [a,b,m] of MIN)this.link(a,b,m,1);
      this.joint(0,9,11,1);this.joint(1,10,12,1);this.joint(2,5,7,-1);this.joint(3,6,8,-1);
      for(let i=0;i<13;i++)if(p[i*3+1]<RAD[i])p[i*3+1]=RAD[i]}
    for(let i=0;i<13;i++){const k=i*3;mv=Math.max(mv,Math.abs(p[k]-o[k])+Math.abs(p[k+1]-o[k+1])+Math.abs(p[k+2]-o[k+2]))}return mv}
  link(a,b,r,min){const p=this.p;a*=3;b*=3;const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=Math.sqrt(x*x+y*y+z*z)||1e-5;if(min&&d>=r)return;const k=(d-r)/d*.5;p[a]+=x*k;p[a+1]+=y*k;p[a+2]+=z*k;p[b]-=x*k;p[b+1]-=y*k;p[b+2]-=z*k}
  /** hinge: knees must stay on the front side of the hip-foot line, elbows on the back side (relative to the torso) */
  joint(a,m,b,sg){const p=this.p;this.axes();const f=this.fw;a*=3;m*=3;b*=3;const x=p[m]-(p[a]+p[b])*.5,y=p[m+1]-(p[a+1]+p[b+1])*.5,z=p[m+2]-(p[a+2]+p[b+2])*.5;const d=(x*f[0]+y*f[1]+z*f[2])*sg;if(d<0){const k=-d*sg*.5;p[m]+=f[0]*k;p[m+1]+=f[1]*k;p[m+2]+=f[2]*k;p[b]-=f[0]*k*.5;p[b+1]-=f[1]*k*.5;p[b+2]-=f[2]*k*.5}}
  axes(){const p=this.p,f=this.fw||(this.fw=[0,0,1]),u=this.up||(this.up=[0,1,0]);const ux=p[6]+p[9]-p[0]-p[3],uy=p[7]+p[10]-p[1]-p[4],uz=p[8]+p[11]-p[2]-p[5],x=p[6]-p[9]+p[0]-p[3],y=p[7]-p[10]+p[1]-p[4],z=p[8]-p[11]+p[2]-p[5];
    // forward = left x up
    let a=y*uz-z*uy,b=z*ux-x*uz,c=x*uy-y*ux;const l=Math.sqrt(a*a+b*b+c*c)||1;f[0]=a/l;f[1]=b/l;f[2]=c/l;const m=Math.sqrt(ux*ux+uy*uy+uz*uz)||1;u[0]=ux/m;u[1]=uy/m;u[2]=uz/m}
  /** chest facing up? */
  get faceUp(){this.axes();return this.fw[1]>=0}
  /** write the points into the solver (globals) */
  pose(S){const p=this.p,D=S.D,P=S.P,r=S.rig,b=r.b;const ux=(p[6]+p[9]-p[0]-p[3]),uy=(p[7]+p[10]-p[1]-p[4]),uz=(p[8]+p[11]-p[2]-p[5]);
    // qframe maps (d=x,p=y) of the frame to (left, up)
    qframe(D,0,p[0]-p[3],p[1]-p[4],p[2]-p[5],ux,uy,uz);qframe(Q,0,p[6]-p[9],p[7]-p[10],p[8]-p[11],ux,uy,uz);
    const hx=(b[45]+b[54])/2-b[0],hy=b[46]-b[1],hz=b[47]-b[2];const rot=(q,k,x,y,z)=>{const a=q[k],c=q[k+1],d=q[k+2],w=q[k+3],tx=2*(c*z-d*y),ty=2*(d*x-a*z),tz=2*(a*y-c*x);R[0]=x+w*tx+c*tz-d*ty;R[1]=y+w*ty+d*tx-a*tz;R[2]=z+w*tz+a*ty-c*tx};
    rot(D,0,hx,hy,hz);for(let k=0;k<3;k++)P[k]=(p[k]+p[3+k])/2-R[k];
    const at=(j,q)=>{const o=r.off,pj=j===1?0:j-1;rot(D,pj*4,o[j*3],o[j*3+1],o[j*3+2]);for(let k=0;k<3;k++)P[j*3+k]=P[pj*3+k]+R[k];qlerp(D,j*4,D,0,Q,0,q)};
    at(1,0);at(2,.33);at(3,.66);at(4,1);
    // head: up axis from the shoulders to the head point
    const o=r.off;rot(D,16,o[15],o[16],o[17]);for(let k=0;k<3;k++)P[15+k]=P[12+k]+R[k];const nx=p[12]-P[15],ny=p[13]-P[16],nz=p[14]-P[17];
    // frame with d=left,p=up needs an orthogonal left
    qframe(Q,4,p[6]-p[9],p[7]-p[10],p[8]-p[11],nx,ny,nz);qlerp(D,20,D,16,Q,4,.5);rot(D,20,o[18],o[19],o[20]);for(let k=0;k<3;k++)P[18+k]=P[15+k]+R[k];for(let k=0;k<4;k++)D[24+k]=Q[4+k];
    for(const [sh,ua,e,h,w] of [[7,8,5,7,10],[11,12,6,8,14]]){for(let k=0;k<4;k++)D[sh*4+k]=D[16+k];rot(D,16,o[sh*3],o[sh*3+1],o[sh*3+2]);for(let k=0;k<3;k++)P[sh*3+k]=P[12+k]+R[k];rot(D,sh*4,o[ua*3],o[ua*3+1],o[ua*3+2]);for(let k=0;k<3;k++)P[ua*3+k]=P[sh*3+k]+R[k];
      const a=ua*3;const f=this.fw;let ex=p[e*3]-(P[a]+p[h*3])/2-f[0]*.03,ey=p[e*3+1]-(P[a+1]+p[h*3+1])/2-f[1]*.03,ez=p[e*3+2]-(P[a+2]+p[h*3+2])/2-f[2]*.03;S.limb(ua,p[h*3],p[h*3+1],p[h*3+2],ex,ey,ez,r.arm);for(let k=0;k<4;k++)D[w*4+k]=D[(w-1)*4+k]}
    this.axes();for(const [ul,k9,f11] of [[15,9,11],[18,10,12]]){rot(D,0,o[ul*3],o[ul*3+1],o[ul*3+2]);for(let k=0;k<3;k++)P[ul*3+k]=P[k]+R[k];const a=ul*3,f=this.fw;S.limb(ul,p[f11*3],p[f11*3+1],p[f11*3+2],p[k9*3]-(P[a]+p[f11*3])/2+f[0]*.03,p[k9*3+1]-(P[a+1]+p[f11*3+1])/2+f[1]*.03,p[k9*3+2]-(P[a+2]+p[f11*3+2])/2+f[2]*.03,r.leg);
      // foot: shin rotation, toes relaxed, but never through the floor
      const l=(ul+1)*4;Q[8]=.24;Q[9]=0;Q[10]=0;Q[11]=.97;qmul(D,(ul+2)*4,D,l,Q,8);const ft=(ul+2)*4;rot(D,ft,0,0,.2);const y=P[(ul+2)*3+1]+R[1];if(y<.02){const fl=Math.hypot(R[0],R[2])||1,an=Math.min(1.5,Math.asin(Math.min(1,(.02-y)/.2)));const ax=R[2]/fl,az=-R[0]/fl,s=Math.sin(-an/2);Q[12]=ax*s;Q[13]=0;Q[14]=az*s;Q[15]=Math.cos(an/2);qmul(D,ft,Q,12,D,ft)}}
  }
}
const R=new Float32Array(3);
