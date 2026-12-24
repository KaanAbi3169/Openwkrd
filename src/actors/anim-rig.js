// Skeleton maths for the character layer. No Object3D bones: a pose is a flat Float32Array frame and the skin matrices are written straight into the
// bone texture. All rotations are "canonical": the rotation away from the bind T-pose in model axes (x = character's left, y up, z forward), so clips and
// authored poses are interchangeable between the male and the female rig.
import * as THREE from 'three';
// compact joints
export const J={Body:0,Hips:1,Abdomen:2,Torso:3,Chest:4,Neck:5,Head:6,ShL:7,UaL:8,LaL:9,WrL:10,ShR:11,UaR:12,LaR:13,WrR:14,UlL:15,LlL:16,FtL:17,UlR:18,LlR:19,FtR:20};
export const NJ=21,PB=84,PL=87,PR=90,GL=93,GR=94,FS=95; // frame layout: 21 quats, body/footL/footR position, grip L/R (-1 flat, 0 relaxed, 1 fist)
const PAR=[-1,0,1,2,3,4,5,4,7,8,9,4,11,12,13,0,15,-1,0,18,-1];
const RIG=[1,2,3,4,5,6,7,8,9,10,11,31,32,33,34,54,55,58,56,57,60]; // compact -> rig bone index
export const RIGPAR=PAR;
/* ---- quaternion helpers on flat arrays ---- */
export function qmul(o,k,a,i,b,j){const ax=a[i],ay=a[i+1],az=a[i+2],aw=a[i+3],bx=b[j],by=b[j+1],bz=b[j+2],bw=b[j+3];o[k]=ax*bw+aw*bx+ay*bz-az*by;o[k+1]=ay*bw+aw*by+az*bx-ax*bz;o[k+2]=az*bw+aw*bz+ax*by-ay*bx;o[k+3]=aw*bw-ax*bx-ay*by-az*bz}
export function qmulc(o,k,a,i,b,j){const ax=-a[i],ay=-a[i+1],az=-a[i+2],aw=a[i+3],bx=b[j],by=b[j+1],bz=b[j+2],bw=b[j+3];o[k]=ax*bw+aw*bx+ay*bz-az*by;o[k+1]=ay*bw+aw*by+az*bx-ax*bz;o[k+2]=az*bw+aw*bz+ax*by-ay*bx;o[k+3]=aw*bw-ax*bx-ay*by-az*bz} // conj(a)*b
export function qlerp(o,k,a,i,b,j,t){const s=a[i]*b[j]+a[i+1]*b[j+1]+a[i+2]*b[j+2]+a[i+3]*b[j+3]<0?-t:t,u=1-t;let x=a[i]*u+b[j]*s,y=a[i+1]*u+b[j+1]*s,z=a[i+2]*u+b[j+2]*s,w=a[i+3]*u+b[j+3]*s;const l=1/Math.sqrt(x*x+y*y+z*z+w*w||1);o[k]=x*l;o[k+1]=y*l;o[k+2]=z*l;o[k+3]=w*l}
export function qrot(o,k,q,i,x,y,z){const a=q[i],b=q[i+1],c=q[i+2],w=q[i+3],tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);o[k]=x+w*tx+b*tz-c*ty;o[k+1]=y+w*ty+c*tx-a*tz;o[k+2]=z+w*tz+a*ty-b*tx}
export function qeuler(o,k,rx,ry,rz){ // Ry*Rx*Rz. Most calls are small corrections: series instead of sin and cos (error below 1e-7 up to .5)
  let cx,sx,cy,sy,cz,sz,a=rx*.5,b=ry*.5,c=rz*.5,q=a*a;if(q<.25){sx=a*(1-q*(1/6-q*(1/120-q/5040)));cx=1-q*(.5-q*(1/24-q*(1/720-q/40320)))}else{sx=Math.sin(a);cx=Math.cos(a)}q=b*b;if(q<.25){sy=b*(1-q*(1/6-q*(1/120-q/5040)));cy=1-q*(.5-q*(1/24-q*(1/720-q/40320)))}else{sy=Math.sin(b);cy=Math.cos(b)}q=c*c;if(q<.25){sz=c*(1-q*(1/6-q*(1/120-q/5040)));cz=1-q*(.5-q*(1/24-q*(1/720-q/40320)))}else{sz=Math.sin(c);cz=Math.cos(c)}
  o[k]=sx*cy*cz+cx*sy*sz;o[k+1]=cx*sy*cz-sx*cy*sz;o[k+2]=cx*cy*sz-sx*sy*cz;o[k+3]=cx*cy*cz+sx*sy*sz}
/** rotation taking basis A=(dir,pole) to world; used as frame(new)*conj(frame(bind)) */
export function qframe(o,k,dx,dy,dz,px,py,pz){let l=1/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1);dx*=l;dy*=l;dz*=l;let d=dx*px+dy*py+dz*pz;px-=dx*d;py-=dy*d;pz-=dz*d;l=Math.sqrt(px*px+py*py+pz*pz);
  if(l<1e-4){if(Math.abs(dy)<.9){px=-dx*dy;py=1-dy*dy;pz=-dz*dy}else{px=-dx*dz;py=-dy*dz;pz=1-dz*dz}l=Math.sqrt(px*px+py*py+pz*pz)}
  px/=l;py/=l;pz/=l;const cx=dy*pz-dz*py,cy=dz*px-dx*pz,cz=dx*py-dy*px; // columns d,p,c
  const t=dx+py+cz;let x,y,z,w,s;
  if(t>0){s=Math.sqrt(t+1)*2;w=s/4;x=(pz-cy)/s;y=(cx-dz)/s;z=(dy-px)/s}
  else if(dx>py&&dx>cz){s=Math.sqrt(1+dx-py-cz)*2;w=(pz-cy)/s;x=s/4;y=(px+dy)/s;z=(cx+dz)/s}
  else if(py>cz){s=Math.sqrt(1+py-dx-cz)*2;w=(cx-dz)/s;x=(px+dy)/s;y=s/4;z=(cy+pz)/s}
  else{s=Math.sqrt(1+cz-dx-py)*2;w=(dy-px)/s;x=(cx+dz)/s;y=(cy+pz)/s;z=s/4}
  o[k]=x;o[k+1]=y;o[k+2]=z;o[k+3]=w}
const T=new Float32Array(32),clampN=(v,a,b)=>v<a?a:v>b?b:v;

const HUMAN={ua:.162,la:.455,wr:.705,finger:.76}; // same numbers as tools/build-people.mjs
/** palm centre from the wrist */
export const PALM=[.09,-.024,.01];
/** One rig per sex: bind data, baked clips, finger presets. */
export class Rig{
  constructor(sex,gltf,ref){
    this.sex=sex;this.gltf=gltf;this.clips={};const scene=gltf.scene;scene.updateMatrixWorld(true);let sk=null;scene.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o});
    this.bones=sk.skeleton.bones;this.inv=sk.skeleton.boneInverses;
    // raw (z-up, 1/100) -> canonical metres
    this.C=new THREE.Matrix4().makeRotationX(-Math.PI/2).multiply(new THREE.Matrix4().makeScale(100,100,100));this.Ci=this.C.clone().invert();
    this.ibC=this.inv.map(m=>m.clone().multiply(this.Ci));
    this.bindAll=this.inv.map(m=>new THREE.Vector3().setFromMatrixPosition(this.C.clone().multiply(m.clone().invert())));
    // the skin is built on human proportions: longer arms, smaller hands, one skeleton for everyone. Clips keep their rotations; positions are rescaled.
    this.raw=this.bindAll.map(v=>v.clone());const w=[11,34].map(i=>this.raw[i].clone());
    if(ref)this.bindAll=ref.bindAll.map(v=>v.clone());else for(const [o,s] of [[0,1],[23,-1]]){const B=this.bindAll,w0=B[11+o].clone();B[9+o].x=s*HUMAN.ua;B[10+o].x=s*HUMAN.la;B[11+o].x=s*HUMAN.wr;for(let k=12;k<31;k++)B[k+o].sub(w0).multiplyScalar(HUMAN.finger).add(B[11+o])}
    this.clipK=(this.bindAll[54].y-.023)/(this.raw[54].y-.023);this.wrist0=w;
    const b=this.b=new Float32Array(NJ*3);RIG.forEach((r,i)=>this.bindAll[r].toArray(b,i*3));
    this.off=new Float32Array(NJ*3);for(let i=0;i<NJ;i++){const p=PAR[i];for(let k=0;k<3;k++)this.off[i*3+k]=b[i*3+k]-(p<0?0:b[p*3+k])}
    const len=(a,c)=>Math.hypot(b[a*3]-b[c*3],b[a*3+1]-b[c*3+1],b[a*3+2]-b[c*3+2]);
    this.leg=[len(15,16),len(16,17)];this.arm=[len(8,9),len(9,10)];this.hipH=b[15*3+1];this.legK=(this.hipH-.023)/(.964-.023);
    // conj(bind frames) per limb segment
    const F=this.F=new Float32Array(NJ*4),fr=(i,c,px,py,pz)=>{qframe(F,i*4,b[c*3]-b[i*3],b[c*3+1]-b[i*3+1],b[c*3+2]-b[i*3+2],px,py,pz);F[i*4]*=-1;F[i*4+1]*=-1;F[i*4+2]*=-1};
    fr(8,9,0,0,-1);fr(9,10,0,0,-1);fr(12,13,0,0,-1);fr(13,14,0,0,-1);fr(15,16,0,0,1);fr(16,17,0,0,1);fr(18,19,0,0,1);fr(19,20,0,0,1);
    for(const [i,s] of [[10,1],[14,-1]]){qframe(F,i*4,s,0,0,0,-1,0);F[i*4]*=-1;F[i*4+1]*=-1;F[i*4+2]*=-1} // hand: fingers, palm normal
    this.fax=[9,13].map(i=>{const v=[0,1,2].map(k=>b[(i+1)*3+k]-b[i*3+k]),l=Math.hypot(...v);return v.map(x=>x/l)});
    this._fingers();
  }
  /** affine canonical skin matrices of all 62 bones for a raw clip at time t */
  _pose(clip,t){for(const b of this.bones)b.userData.r||(b.userData.r={p:b.position.clone(),q:b.quaternion.clone()});
    for(const b of this.bones){b.position.copy(b.userData.r.p);b.quaternion.copy(b.userData.r.q)}
    clip._tr||(clip._tr=clip.tracks.map(tr=>{const i=tr.name.lastIndexOf('.');return{b:this.gltf.scene.getObjectByName(tr.name.slice(0,i)),k:tr.name.slice(i+1),f:tr.createInterpolant()}}));
    for(const c of clip._tr){const v=c.f.evaluate(t);if(c.k==='quaternion')c.b.quaternion.fromArray(v).normalize();else if(c.k==='position')c.b.position.fromArray(v)}
    this.gltf.scene.updateMatrixWorld(true)}
  _mat(i,out){return out.multiplyMatrices(this.bones[i].matrixWorld,this.ibC[i])}
  _fingers(){ // finger matrices relative to the wrist for three grips x two hands
    const clip=n=>this.gltf.animations.find(a=>a.name===n),A=new THREE.Matrix4(),W=new THREE.Matrix4();
    const grab=(cn,t)=>{this._pose(clip(cn),t);return[11,34].map(w=>{this._mat(w,W).invert();const o=new Float32Array(19*12);for(let i=0;i<19;i++){const e=this._mat(w+1+i,A).premultiply(W).elements;o.set([e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10],e[12],e[13],e[14]],i*12)}return o})};
    const id=new Float32Array(19*12);for(let i=0;i<19;i++){id[i*12]=id[i*12+4]=id[i*12+8]=1}
    const rel=grab('Idle',0),fist=grab('Punch_Right',.4);const same=a=>a; // the left fist of the clips is the mirrored right one if open
    const mir=s=>{const o=new Float32Array(s);for(let i=0;i<19;i++){const k=i*12;o[k+1]*=-1;o[k+2]*=-1;o[k+3]*=-1;o[k+6]*=-1;o[k+9]*=-1}return o};
    // from the original hand to the smaller one at the new wrist
    const f=HUMAN.finger,fitH=(s,h)=>{const o=new Float32Array(s),a=this.wrist0[h],n=this.bindAll[h?34:11],p=new THREE.Vector3();for(let i=0;i<19;i++){const k=i*12;p.set(a.x-n.x/f,a.y-n.y/f,a.z-n.z/f);const x=s[k]*p.x+s[k+3]*p.y+s[k+6]*p.z+s[k+9]-a.x,y=s[k+1]*p.x+s[k+4]*p.y+s[k+7]*p.z+s[k+10]-a.y,z=s[k+2]*p.x+s[k+5]*p.y+s[k+8]*p.z+s[k+11]-a.z;o[k+9]=n.x+f*x;o[k+10]=n.y+f*y;o[k+11]=n.z+f*z}return o};
    this.fing=[[id,rel[0],mir(fist[1])],[id,mir(rel[0]),fist[1]]].map((x,h)=>x.map(q=>fitH(q,h)));
  }
  /** Clip frames: {n,fps,dur,data}. src = raw clip name or authored def (anim-poses.js) */
  clip(name){let c=this.clips[name];if(c!==undefined)return c;const def=Rig.defs[name];c=null;if(def)c=def(this);else if(name.endsWith('_r')&&Rig.defs[name.slice(0,-2)])c=mirror(this.clip(name.slice(0,-2)));else{const raw=this.gltf.animations.find(a=>a.name===name);if(raw)c=this._bake(raw)}
    if(c)c.name=name;return this.clips[name]=c}
  _bake(raw){const fps=24,n=Math.max(2,Math.round(raw.duration*fps)+1),d=new Float32Array(n*FS),A=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),D=new Float32Array(NJ*4),v=new THREE.Vector3(),h=/^(Walk|Run|Idle)/.test(raw.name)?.085:0,near=h?[0,0,-Math.sin(h),Math.cos(h),0,0,Math.sin(h),Math.cos(h)]:null; // everyday clips were made for broad shoulders: arms closer to the body
   
    for(let f=0;f<n;f++){this._pose(raw,Math.min(raw.duration,f/(n-1)*raw.duration));const o=f*FS;
      for(let i=0;i<NJ;i++){this._mat(RIG[i],A).decompose(p,q,s);q.normalize().toArray(D,i*4);if(near&&(i>7&&i<11||i>11&&i<15))qmul(D,i*4,near,i<11?0:4,D.slice(i*4,i*4+4),0);if(i===0||i===17||i===20){const R=this.raw[RIG[i]],N=this.bindAll[RIG[i]],k=this.clipK;v.copy(R).applyMatrix4(A).sub(R).multiplyScalar(k).add(N);v.toArray(d,o+(i===0?PB:i===17?PL:PR))}
        if(PAR[i]<0)d.set(D.subarray(i*4,i*4+4),o+i*4);else qmulc(d,o+i*4,D,PAR[i]*4,D,i*4)}
      d[o+GL]=d[o+GR]=/Punch|Kick|Run|Roll/.test(raw.name)?1:/Gun|Sword/.test(raw.name)?.9:0}
    return{n,dur:raw.duration,data:d,fps}}
}
Rig.defs={};
/** interpolated sample of clip c at time t into frame o */
/** the same movement for the other side: left and right swapped, mirrored about the middle of the body */
function mirror(c){const d=new Float32Array(c.data.length),sw=[...Array(21).keys()];for(let i=7;i<11;i++){sw[i]=i+4;sw[i+4]=i}for(let i=15;i<18;i++){sw[i]=i+3;sw[i+3]=i}
  for(let f=0;f<c.n;f++){const o=f*FS,a=c.data;for(let j=0;j<21;j++){const k=o+sw[j]*4,q=o+j*4;d[q]=a[k];d[q+1]=-a[k+1];d[q+2]=-a[k+2];d[q+3]=a[k+3]}for(const [p,q] of [[PB,PB],[PL,PR],[PR,PL]]){d[o+p]=-a[o+q];d[o+p+1]=a[o+q+1];d[o+p+2]=a[o+q+2]}d[o+GL]=a[o+GR];d[o+GR]=a[o+GL]}
  return{...c,data:d}}
export function sample(o,c,t,loop){let f=t/c.dur*(c.n-1);if(loop){f%=c.n-1;if(f<0)f+=c.n-1}else f=clampN(f,0,c.n-1);let i=f|0;if(i>=c.n-1)i=c.n-2;const a=f-i,A=i*FS,B=A+FS,d=c.data;for(let j=0;j<84;j+=4)qlerp(o,j,d,A+j,d,B+j,a);for(let j=84;j<FS;j++)o[j]=d[A+j]+(d[B+j]-d[A+j])*a}
/** o = mix(a,b,t) for joints whose mask bit is set */
export const M_ALL=(1<<NJ)-1,M_UP=0b000000111111111111000,M_ARMS=0b000000111111110000000,M_RARM=0b111100000000000,M_LARM=0b11110000000,M_LEGS=M_ALL&~M_UP&~0b110,M_HEAD=0b1100000;
export function mix(o,a,b,t,mask=M_ALL){if(o===a&&!(mask&1)){for(let j=1,m=mask>>1;m;j++,m>>=1)if(m&1)qlerp(o,j*4,a,j*4,b,j*4,t);if(mask&1024)o[GL]+=(b[GL]-o[GL])*t;if(mask&16384)o[GR]+=(b[GR]-o[GR])*t;return}
  for(let j=0;j<NJ;j++)if(mask>>j&1)qlerp(o,j*4,a,j*4,b,j*4,t);else if(o!==a){o[j*4]=a[j*4];o[j*4+1]=a[j*4+1];o[j*4+2]=a[j*4+2];o[j*4+3]=a[j*4+3]}
  const leg=mask&1;for(let j=84;j<93;j++)o[j]=leg?a[j]+(b[j]-a[j])*t:a[j];o[GL]=mask&1024?a[GL]+(b[GL]-a[GL])*t:a[GL];o[GR]=mask&16384?a[GR]+(b[GR]-a[GR])*t:a[GR]}

/** bend directions turn around the limb axis C, they do not jump: q[k..] is the last one shown, F the wanted one (changed in place), side the way round if both are opposite */
export function swivel(q,k,C,F,side,rate=.21){const x=C[0],y=C[1],z=C[2],cc=x*x+y*y+z*z||1;let g=(F[0]*x+F[1]*y+F[2]*z)/cc,u=F[0]-x*g,v=F[1]-y*g,w=F[2]-z*g,m=1/(Math.sqrt(u*u+v*v+w*w)||1);u*=m;v*=m;w*=m;let a=q[k],b=q[k+1],c=q[k+2];g=(a*x+b*y+c*z)/cc;a-=x*g;b-=y*g;c-=z*g;m=Math.sqrt(a*a+b*b+c*c);
  if(m>.15){a/=m;b/=m;c/=m;const d=a*u+b*v+c*w;if(d<1-rate*rate*.5){const l=1/Math.sqrt(cc),X=(y*c-z*b)*l,Y=(z*a-x*c)*l,Z=(x*b-y*a)*l,o=d<-.9?side:X*u+Y*v+Z*w<0?-1:1,n=rate*o,e=Math.sqrt(1-rate*rate);u=a*e+X*n;v=b*e+Y*n;w=c*e+Z*n}}q[k]=F[0]=u;q[k+1]=F[1]=v;q[k+2]=F[2]=w}

/** Working pose: global rotations D and joint positions P in model space. */
export class Solver{
  constructor(rig){this.soft=[0,0];this.kn=[0,0];this.rig=rig;this.D=new Float32Array(NJ*4);this.P=new Float32Array(NJ*3);this.ft=new Float32Array(6);this.pk=null;this.fl=[new Float32Array(228),new Float32Array(228)];this.fk=[NaN,NaN,NaN,NaN];this.fq=.045}
  one(F,i){const p=PAR[i],D=this.D,P=this.P,o=this.rig.off;if(p<0)return;qmul(D,i*4,D,p*4,F,i*4);qrot(P,i*3,D,p*4,o[i*3],o[i*3+1],o[i*3+2]);P[i*3]+=P[p*3];P[i*3+1]+=P[p*3+1];P[i*3+2]+=P[p*3+2]}
  torso(F){const D=this.D,P=this.P;for(let k=0;k<4;k++)D[k]=F[k];P[0]=F[PB];P[1]=F[PB+1];P[2]=F[PB+2];for(let i=1;i<=4;i++)this.one(F,i)}
  neck(F){this.one(F,5);this.one(F,6)}
  arms(F){for(let i=7;i<15;i++)this.one(F,i)}
  /** legs: FK for the knee hint then two-bone IK to the foot target */
  legs(F){const D=this.D,P=this.P;for(let s=0;s<2;s++){const u=s?18:15,l=u+1,f=u+2,q=s?PR:PL;this.one(F,u);this.one(F,l);
      for(let k=0;k<4;k++)D[f*4+k]=F[f*4+k];const ax=P[u*3],ay=P[u*3+1],az=P[u*3+2],kx=P[l*3],ky=P[l*3+1],kz=P[l*3+2];
      let tx=F[q],ty=F[q+1],tz=F[q+2],dx=tx-ax,dy=ty-ay,dz=tz-az,dd=dx*dx+dy*dy+dz*dz||1;
      {const L=this.rig.leg[0]+this.rig.leg[1],d=Math.sqrt(dd),w=2*Math.acos(Math.min(1,d/L)),so=this.soft[s];let a=w; // knee flexion; a stepping leg bends and stretches no faster than a knee can (near full length the knee would snap otherwise)
        if(so>0){const o=this.kn[s];a=w>o+so?o+so:w<o-so?o-so:w;if(a!==w){const k=L*Math.cos(a/2)/d;dx*=k;dy*=k;dz*=k;dd*=k*k;tx=ax+dx;ty=ay+dy;tz=az+dz}}this.kn[s]=a}
      // bend direction of the pose itself, carried over to where the foot really goes (shortest turn), so a foot far away from the pose never turns the knee round
      const b=this.rig.b;qrot(T,28,D,l*4,b[f*3]-b[l*3],b[f*3+1]-b[l*3+1],b[f*3+2]-b[l*3+2]);const gx=kx+T[28]-ax,gy=ky+T[29]-ay,gz=kz+T[30]-az,gg=gx*gx+gy*gy+gz*gz||1,t=((kx-ax)*gx+(ky-ay)*gy+(kz-az)*gz)/gg;
      let px=kx-ax-gx*t,py=ky-ay-gy*t,pz=kz-az-gz*t;{const m=1/Math.sqrt(gg*dd),c=(gx*dx+gy*dy+gz*dz)*m;if(c<.9999&&c>-.9){const vx=(gy*dz-gz*dy)*m,vy=(gz*dx-gx*dz)*m,vz=(gx*dy-gy*dx)*m,ux=vy*pz-vz*py,uy=vz*px-vx*pz,uz=vx*py-vy*px,h=1/(1+c);px+=ux+(vy*uz-vz*uy)*h;py+=uy+(vz*ux-vx*uz)*h;pz+=uz+(vx*uy-vy*ux)*h}}const pl=px*px+py*py+pz*pz;if(pl<.004){const w=1-pl/.004;qrot(T,28,D,0,0,0,.05*w);px+=T[28];py+=T[29];pz+=T[30]}
      if(this.pk){SC[0]=dx;SC[1]=dy;SC[2]=dz;SF[0]=px;SF[1]=py;SF[2]=pz;swivel(this.pk,s*3,SC,SF,s?-1:1,.12);px=SF[0];py=SF[1];pz=SF[2]}
      this.limb(u,tx,ty,tz,px,py,pz,this.rig.leg)}}
  /** two-bone IK: joints i,i+1 reach for (tx,ty,tz); writes end position P[i+2] (clamped) */
  limb(i,tx,ty,tz,px,py,pz,L){const P=this.P,D=this.D,F=this.rig.F,a=L[0],b=L[1],l=i+1,e=i+2;const ax=P[i*3],ay=P[i*3+1],az=P[i*3+2];let dx=tx-ax,dy=ty-ay,dz=tz-az,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-4;dx/=d;dy/=d;dz/=d;d=clampN(d,Math.abs(a-b)+.02,(a+b)*.9985);
    const c=(a*a+d*d-b*b)/(2*a*d),s=Math.sqrt(Math.max(0,1-c*c));let k=px*dx+py*dy+pz*dz;px-=dx*k;py-=dy*k;pz-=dz*k;k=Math.sqrt(px*px+py*py+pz*pz);if(k<1e-5){px=-dz;py=0;pz=dx;k=Math.sqrt(px*px+pz*pz)||1}px/=k;py/=k;pz/=k;
    const kx=ax+(dx*c+px*s)*a,ky=ay+(dy*c+py*s)*a,kz=az+(dz*c+pz*s)*a,ex=ax+dx*d,ey=ay+dy*d,ez=az+dz*d;P[l*3]=kx;P[l*3+1]=ky;P[l*3+2]=kz;P[e*3]=ex;P[e*3+1]=ey;P[e*3+2]=ez;
    // bend plane normal keeps the hinge steady; the pole of each segment is perpendicular to it
    qframe(T,0,kx-ax,ky-ay,kz-az,px,py,pz);qmul(D,i*4,T,0,F,i*4);qframe(T,0,ex-kx,ey-ky,ez-kz,px,py,pz);qmul(D,l*4,T,0,F,l*4)}
  /** arm s(0 left,1 right): palm centre target, finger dir f, palm normal n, elbow pole e. Blend weight w against the current pose. */
  arm(s,x,y,z,fx,fy,fz,nx,ny,nz,ex,ey,ez,w=1){const D=this.D,P=this.P,i=s?12:8,h=i+2;qframe(T,4,fx,fy,fz,nx,ny,nz);qmul(T,8,T,4,this.rig.F,h*4);this.armQ(s,x,y,z,T[8],T[9],T[10],T[11],ex,ey,ez,w)}
  armQ(s,x,y,z,qx,qy,qz,qw,ex,ey,ez,w=1){const D=this.D,P=this.P,i=s?12:8,l=i+1,h=i+2;T[12]=qx;T[13]=qy;T[14]=qz;T[15]=qw;if(w<1)for(let k=0;k<12;k++)SAVE[k]=D[i*4+k];
    qrot(T,16,T,12,s?-PALM[0]:PALM[0],PALM[1],PALM[2]);this.limb(i,x-T[16],y-T[17],z-T[18],ex,ey,ez,this.rig.arm);
    // share the forearm twist so the wrist never candy-wraps
    const a=this.rig.fax[s];qmulc(T,20,D,l*4,T,12);let d=T[20]*a[0]+T[21]*a[1]+T[22]*a[2],c=T[23];if(c<0){c=-c;d=-d}const h2=Math.atan2(d,c)*.55,sn=Math.sin(h2);T[24]=a[0]*sn;T[25]=a[1]*sn;T[26]=a[2]*sn;T[27]=Math.cos(h2);qmul(D,l*4,D,l*4,T,24);
    for(let k=0;k<4;k++)D[h*4+k]=T[12+k];
    if(w<1){for(let j=0;j<3;j++)qlerp(D,(i+j)*4,SAVE,j*4,D,(i+j)*4,w);for(const j of s?RA:LA){const p=PAR[j],o=this.rig.off;qrot(P,j*3,D,p*4,o[j*3],o[j*3+1],o[j*3+2]);P[j*3]+=P[p*3];P[j*3+1]+=P[p*3+1];P[j*3+2]+=P[p*3+2]}}}
  /** palm centre in model space */
  palm(s,out,k=0){const h=s?14:10;qrot(out,k,this.D,h*4,s?-PALM[0]:PALM[0],PALM[1],PALM[2]);out[k]+=this.P[h*3];out[k+1]+=this.P[h*3+1];out[k+2]+=this.P[h*3+2]}
  solve(F){this.torso(F);this.neck(F);this.arms(F);this.legs(F)}
  /** globals back to local frame data */
  store(F){const D=this.D;for(let i=0;i<NJ;i++)if(PAR[i]<0)for(let k=0;k<4;k++)F[i*4+k]=D[i*4+k];else qmulc(F,i*4,D,PAR[i]*4,D,i*4);for(let k=0;k<3;k++){F[PB+k]=this.P[k];F[PL+k]=this.P[51+k];F[PR+k]=this.P[60+k]}}
  /** write skin matrices to a bone texture array */
  write(M,gl,gr,trig){const D=this.D,P=this.P,b=this.rig.b;for(let j=0;j<NJ;j++){const i=j*4,x=D[i],y=D[i+1],z=D[i+2],w=D[i+3],x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2,o=RIG[j]*16,bx=b[j*3],by=b[j*3+1],bz=b[j*3+2];
      const a=M[o]=1-yy-zz,c=M[o+1]=xy+wz,e=M[o+2]=xz-wy,f=M[o+4]=xy-wz,g=M[o+5]=1-xx-zz,h=M[o+6]=yz+wx,k=M[o+8]=xz+wy,l=M[o+9]=yz-wx,m=M[o+10]=1-xx-yy;
      M[o+12]=P[j*3]-a*bx-f*by-k*bz;M[o+13]=P[j*3+1]-c*bx-g*by-l*bz;M[o+14]=P[j*3+2]-e*bx-h*by-m*bz}
    this.hand(M,11,this.rig.fing[0],gl,0,0);this.hand(M,34,this.rig.fing[1],gr,trig,1)}
  /** fingers: the blend between open and closed hand is kept until the grip changes by more than fq (finer for the player), only the wrist is applied every frame */
  hand(M,w,K,g,trig,h){const A=this.fl[h],fk=this.fk;if(!(Math.abs(fk[h]-g)<this.fq)||fk[h+2]!==trig){fk[h]=g;fk[h+2]=trig;for(let n=0;n<19;n++){const t=n<4&&trig?g-trig:g,X=K[1],Y=t<0?K[0]:K[2],s=t<0?-t:t,u=1-s;for(let k=n*12,e=k+12;k<e;k++)A[k]=X[k]*u+Y[k]*s}}
    const o=w*16,a=M[o],b=M[o+1],c=M[o+2],d=M[o+4],e=M[o+5],f=M[o+6],p=M[o+8],i=M[o+9],j=M[o+10],x=M[o+12],y=M[o+13],z=M[o+14];
    for(let k=0,v=o+16;k<228;k+=12,v+=16){let X=A[k],Y=A[k+1],Z=A[k+2];M[v]=a*X+d*Y+p*Z;M[v+1]=b*X+e*Y+i*Z;M[v+2]=c*X+f*Y+j*Z;X=A[k+3];Y=A[k+4];Z=A[k+5];M[v+4]=a*X+d*Y+p*Z;M[v+5]=b*X+e*Y+i*Z;M[v+6]=c*X+f*Y+j*Z;
      X=A[k+6];Y=A[k+7];Z=A[k+8];M[v+8]=a*X+d*Y+p*Z;M[v+9]=b*X+e*Y+i*Z;M[v+10]=c*X+f*Y+j*Z;X=A[k+9];Y=A[k+10];Z=A[k+11];M[v+12]=a*X+d*Y+p*Z+x;M[v+13]=b*X+e*Y+i*Z+y;M[v+14]=c*X+f*Y+j*Z+z}}
}
const SC=[0,0,0],SF=[0,0,0],SAVE=new Float32Array(12),LA=[9,10],RA=[13,14];
