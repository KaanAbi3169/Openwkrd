// Growable vertex writer for all building geometry. One vertex = position f32x3, normal i8x4, aUV f32x2 (window cell space),
// aL u8x4 (window layer, wall layer, type + 16*alt group, seed), aC u8x4 (sRGB tint, ambient occlusion).
import * as THREE from 'three';
const hexCache=new Map();
export const rgb=h=>{let c=hexCache.get(h);if(!c){const n=parseInt(h.slice(1),16);c=[n>>16,n>>8&255,n&255];hexCache.set(h,c)}return c};
export class Geo{
  constructor(cap=4096){this.cap=cap;this.nv=0;this.ni=0;this.P=new Float32Array(cap*3);this.N=new Int8Array(cap*4);this.U=new Float32Array(cap*2);this.L=new Uint8Array(cap*4);this.C=new Uint8Array(cap*4);this.W=new Float32Array(cap*2);this.rec=null;this.J=[];this.F=[];this.M=[];this.both=0;this.near=false;this.room=0;this.front=null;this.cw=this.ch=0;this.I=new Uint32Array(cap*2);
    this.ox=this.oy=this.oz=0;this.c=1;this.s=0;this.win=0;this.wal=0;this.typ=0;this.seed=0;this.r=this.g=this.b=200;this.ao0=255;this.ao1=255}
  _grow(){this.cap*=2;for(const[k,n]of[['P',3],['N',4],['U',2],['L',4],['C',4],['W',2],['I',2]]){const a=this[k],b=new a.constructor(this.cap*n);b.set(a);this[k]=b}}
  reset(){this.nv=this.ni=0;this.J.length=this.F.length=this.M.length=0;this.both=0}
  /** the next house begins: single houses are left out or simplified while drawing, see lean() */
  mark(){this.M.push(this.F.length,this.ni,this.J.length,this.nv)}
  frame(x,y,z,yaw){this.ox=x;this.oy=y;this.oz=z;let c=Math.cos(yaw),s=Math.sin(yaw);if(Math.abs(c)<1e-6)c=0;if(Math.abs(s)<1e-6)s=0;if(Math.abs(c)>.999999)c=Math.sign(c);if(Math.abs(s)>.999999)s=Math.sign(s);this.c=c;this.s=s;return this}
  /** enter a frame relative to the current one; returns a token for pop() */
  sub(x,y,z,yaw=0){const o=[this.ox,this.oy,this.oz,this.c,this.s];const wx=this.ox+x*this.c+z*this.s,wz=this.oz-x*this.s+z*this.c;this.frame(wx,this.oy+y,wz,Math.atan2(this.s,this.c)+yaw);return o}
  pop(o){[this.ox,this.oy,this.oz,this.c,this.s]=o}
  mat(win,wal,typ=0,alt=0){this.win=win;this.wal=wal;this.typ=typ+16*alt;return this}
  col(h,k=1){const c=typeof h==='string'?rgb(h):h;this.r=Math.min(255,c[0]*k);this.g=Math.min(255,c[1]*k);this.b=Math.min(255,c[2]*k);return this}
  ao(a=1,b=a){this.ao0=a*255;this.ao1=b*255;return this}
  v(x,y,z,nx,ny,nz,u,v,ao){if(this.nv>=this.cap)this._grow();const i=this.nv++,p=i*3,q=i*4,w=i*2,c=this.c,s=this.s;
    this.P[p]=this.ox+x*c+z*s;this.P[p+1]=this.oy+y;this.P[p+2]=this.oz-x*s+z*c;
    this.N[q]=(nx*c+nz*s)*127;this.N[q+1]=ny*127;this.N[q+2]=(nz*c-nx*s)*127;this.U[w]=u;this.U[w+1]=v;
    this.L[q]=this.win;this.L[q+1]=this.wal;this.L[q+2]=this.typ;this.L[q+3]=this.seed;this.C[q]=this.r;this.C[q+1]=this.g;this.C[q+2]=this.b;this.C[q+3]=ao;this.W[w]=this.cw;this.W[w+1]=this.ch;return i}
  /** near = true: triangles that may be left out from far away. both > 0 = smallest area in m²: larger triangles also belong to the plain set drawn from very far; both < 0: smallest thickness in m (bars and slats thinner than a pixel only flicker).
   *  build() lays the index out as [plain | normal | near], see lean() */
  tri(a,b,c){if(this.near){this.J.push(a,b,c);return}if(this.both){const P=this.P,i=a*3,j=b*3,k=c*3,ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2],A=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);if(this.both>0?A>=this.both*2:A>=-this.both*Math.sqrt(Math.max(ux*ux+uy*uy+uz*uz,vx*vx+vy*vy+vz*vz,(ux-vx)**2+(uy-vy)**2+(uz-vz)**2)))this.F.push(a,b,c)}if(this.ni+3>this.I.length)this._grow();const I=this.I;I[this.ni++]=a;I[this.ni++]=b;I[this.ni++]=c}
  /** corners a,b,c,d counter-clockwise seen from outside, a/b = bottom edge */
  quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,u0=0,v0=0,u1=1,v1=1){let ex=cx-ax,ey=cy-ay,ez=cz-az,fx=dx-bx,fy=dy-by,fz=dz-bz;let nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    // whole window cells on an upright rectangle: remembered so that world/windows3d.js can put real geometry there
    if(this.rec&&this.win>23.5&&Math.abs(ny)<1e-3&&Number.isInteger(u0)&&Number.isInteger(u1)&&Number.isInteger(v0)&&Number.isInteger(v1)&&u1>u0&&v1>v0){const w=Math.hypot(bx-ax,bz-az),h=dy-ay,wx=nx*this.c+nz*this.s,wz=nz*this.c-nx*this.s;
      if(Math.abs(by-ay)<1e-3&&w>.5&&h>1){this.cw=w/(u1-u0)+100*this.room;this.ch=h/(v1-v0);this.rec.push({x:this.ox+ax*this.c+az*this.s,y:this.oy+ay,z:this.oz-ax*this.s+az*this.c,tx:wz,tz:-wx,w,h,u0,v0,u1,v1,win:this.win,wal:this.wal,alt:this.typ>>4,seed:this.seed,room:this.room,front:this.front,r:this.r,g:this.g,b:this.b,ao:(this.ao0+this.ao1)/510})}}
    const i=this.v(ax,ay,az,nx,ny,nz,u0,v0,this.ao0);this.v(bx,by,bz,nx,ny,nz,u1,v0,this.ao0);this.v(cx,cy,cz,nx,ny,nz,u1,v1,this.ao1);this.v(dx,dy,dz,nx,ny,nz,u0,v1,this.ao1);this.cw=this.ch=0;this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)}
  tri3(ax,ay,az,bx,by,bz,cx,cy,cz){let ex=bx-ax,ey=by-ay,ez=bz-az,fx=cx-ax,fy=cy-ay,fz=cz-az;let nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const i=this.v(ax,ay,az,nx,ny,nz,0,0,this.ao0);this.v(bx,by,bz,nx,ny,nz,1,0,this.ao0);this.v(cx,cy,cz,nx,ny,nz,.5,1,this.ao1);this.tri(i,i+1,i+2)}
  /** facade rectangle in the plane z */
  face(x0,x1,y0,y1,z=0,u0=0,v0=0,u1=1,v1=1){this.quad(x0,y0,z,x1,y0,z,x1,y1,z,x0,y1,z,u0,v0,u1,v1)}
  flat(x0,x1,z0,z1,y){this.quad(x0,y,z1,x1,y,z1,x1,y,z0,x0,y,z0)}
  /** axis aligned box; mask: 1 front(+z) 2 back 4 left(-x) 8 right 16 top 32 bottom */
  box(x0,x1,y0,y1,z0,z1,m=61){if(m&1)this.quad(x0,y0,z1,x1,y0,z1,x1,y1,z1,x0,y1,z1);if(m&2)this.quad(x1,y0,z0,x0,y0,z0,x0,y1,z0,x1,y1,z0);if(m&4)this.quad(x0,y0,z0,x0,y0,z1,x0,y1,z1,x0,y1,z0);if(m&8)this.quad(x1,y0,z1,x1,y0,z0,x1,y1,z0,x1,y1,z1);if(m&16)this.quad(x0,y1,z1,x1,y1,z1,x1,y1,z0,x0,y1,z0);if(m&32){const a=this.ao0,b=this.ao1;this.ao0=a*.6;this.ao1=b*.6;this.quad(x0,y0,z0,x1,y0,z0,x1,y0,z1,x0,y0,z1);this.ao0=a;this.ao1=b}}
  /** beam between two points with a square section */
  beam(ax,ay,az,bx,by,bz,t){const dx=bx-ax,dy=by-ay,dz=bz-az,l=Math.hypot(dx,dy,dz)||1;let ux=0,uy=1,uz=0;if(Math.abs(dy)/l>.95){ux=1;uy=0}let px=dy*uz-dz*uy,py=dz*ux-dx*uz,pz=dx*uy-dy*ux;const k=t/2/Math.hypot(px,py,pz);px*=k;py*=k;pz*=k;const qx=(py*dz-pz*dy)/l,qy=(pz*dx-px*dz)/l,qz=(px*dy-py*dx)/l;
    const S=[[px+qx,py+qy,pz+qz],[px-qx,py-qy,pz-qz],[-px-qx,-py-qy,-pz-qz],[-px+qx,-py+qy,-pz+qz]];for(let i=0;i<4;i++){const a=S[i],b=S[(i+1)%4];this.quad(ax+a[0],ay+a[1],az+a[2],ax+b[0],ay+b[1],az+b[2],bx+b[0],by+b[1],bz+b[2],bx+a[0],by+a[1],bz+a[2])}}
  /** surface of revolution around local (x,z); prof = [[r,y],...] bottom to top */
  lathe(x,z,prof,seg=10,a0=0,a1=Math.PI*2,vr=1){for(let j=0;j<prof.length-1;j++){const[r0,y0]=prof[j],[r1,y1]=prof[j+1];const dr=r0-r1,dy=y1-y0,l=Math.hypot(dr,dy)||1,ny=dr/l,nr=dy/l;for(let i=0;i<=seg;i++){const a=a0+(a1-a0)*i/seg,s=Math.sin(a),c=Math.cos(a);const k=this.v(x+s*r0,y0,z+c*r0,s*nr,ny,c*nr,i/seg*vr,0,this.ao0);this.v(x+s*r1,y1,z+c*r1,s*nr,ny,c*nr,i/seg*vr,1,this.ao1);if(i){this.tri(k-2,k,k+1);this.tri(k-2,k+1,k-1)}}}}
  cyl(x,z,r,y0,y1,seg=8,r1=r,cap=true){this.lathe(x,z,cap&&r1>.01?[[r,y0],[r1,y1],[.0001,y1]]:[[r,y0],[r1,y1]],seg)}
  /** per mark(): index ranges of the plain set, the normal and the small parts (start, end each), then the box x0,y0,z0,x1,y1,z1 */
  _houses(){const M=this.M,n=M.length/4;if(!n)return null;const o=new Float64Array(n*12),P=this.P,at=[0,this.F.length,this.F.length+this.ni],end=[this.F.length,this.ni,this.J.length];for(let i=0;i<n;i++){const q=i*12,m=i*4,last=i+1===n;for(let k=0;k<3;k++){o[q+k*2]=at[k]+(i?M[m+k]:0);o[q+k*2+1]=at[k]+(last?end[k]:M[m+4+k])}
      let a=1e9,b=1e9,c=1e9,d=-1e9,e=-1e9,h=-1e9;for(let k=i?M[m+3]*3:0,z1=(last?this.nv:M[m+7])*3;k<z1;k+=3){const x=P[k],y=P[k+1],z=P[k+2];if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>h)h=z}o[q+6]=a;o[q+7]=b;o[q+8]=c;o[q+9]=d;o[q+10]=e;o[q+11]=h}return o}
  /** sphere=false: the caller computes the bounding sphere in a step of its own */
  build(geo=new THREE.BufferGeometry(),sphere=true){const n=this.nv,A=(a,s,norm)=>new THREE.BufferAttribute(a.slice(0,n*s),s,norm);geo.setAttribute('position',A(this.P,3,false));geo.setAttribute('normal',A(this.N,4,true));geo.setAttribute('aUV',A(this.U,2,false));geo.setAttribute('aL',A(this.L,4,false));geo.setAttribute('aC',A(this.C,4,true));if(this.rec)geo.setAttribute('aW',A(this.W,2,false));
    const f=this.F.length;let I=this.I.subarray(0,this.ni);if(f||this.J.length){const K=new Uint32Array(f+this.ni+this.J.length);K.set(this.F);K.set(I,f);K.set(this.J,f+this.ni);I=K}geo.userData={far:f,core:f+this.ni,all:I.length,houses:this._houses()};geo.setDrawRange(f,I.length-f);geo.setIndex(new THREE.BufferAttribute(n<65536?new Uint16Array(I):new Uint32Array(I),1));if(sphere)geo.computeBoundingSphere();return geo}
}
/* the five planes of the camera that is drawing (no far plane), once per pass */
const PL=new Float64Array(20);let plCam=null,plFrame=-1;const pm=new THREE.Matrix4();
function planes(r,cam){const n=r.info.render.frame;if(plCam===cam&&plFrame===n)return PL;plCam=cam;plFrame=n;const m=pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements;for(let i=0;i<5;i++){const k=i>>1,g=i&1?-1:1;for(let j=0;j<4;j++)PL[i*4+j]=m[j*4+3]+g*m[j*4+k]}return PL}
const GAP=1500;   // a gap of up to 500 triangles is cheaper to draw than another call
const ALL=()=>[1e9,1e9];
/** Draws a mesh from build() house by house: only what the camera sees, without the small parts from lim()[0] metres on, only the plain set from lim()[1] metres on.
 *  In the shadow pass only houses that reach into the lit field, which follows the player and is much smaller than a tile; their small parts only within `near` metres of its middle.
 *  Runs of neighbouring houses are drawn one after the other from the same buffers. */
export function lean(mesh,lim=ALL,near=30){const g=mesh.geometry,u=g.userData,h=u.houses;if(!h)return mesh;const n=h.length/12,V=new Int8Array(n),R=[];
  const runs=()=>{R.length=0;for(let k=0;k<3;k++){const first=R.length;for(let i=0;i<n;i++){const v=V[i];if(v<0||(k===0?v!==2:k===1?v===2:v!==0))continue;const a=h[i*12+k*2],b=h[i*12+k*2+1];if(b<=a)continue;const l=R.length;if(l>first&&a-R[l-1]<=GAP)R[l-1]=b;else R.push(a,b)}}
    if(R.length)g.setDrawRange(R[0],R[1]-R[0]);else g.setDrawRange(1,-1)};   // three.js skips a range of negative length
  const rest=(r,cam,sc,mat,o,group)=>{for(let i=2;i<R.length;i+=2){g.setDrawRange(R[i],R[i+1]-R[i]);r.renderBufferDirect(cam,sc,g,mat,o,group)}g.setDrawRange(u.far,u.all-u.far)};
  const dist=(q,x,z)=>Math.hypot(Math.max(h[q+6]-x,0,x-h[q+9]),Math.max(h[q+8]-z,0,z-h[q+11]));
  mesh.onBeforeRender=(r,sc,cam)=>{const P=planes(r,cam),e=cam.matrixWorld.elements,[a,b]=lim();for(let i=0;i<n;i++){const q=i*12;let v=0;for(let k=0;k<20&&v===0;k+=4)if(P[k]*(P[k]>0?h[q+9]:h[q+6])+P[k+1]*(P[k+1]>0?h[q+10]:h[q+7])+P[k+2]*(P[k+2]>0?h[q+11]:h[q+8])+P[k+3]<0)v=-1;if(!v){const d=dist(q,e[12],e[14]);v=d<a?0:d<b||!u.far?1:2}V[i]=v}runs()};
  mesh.onAfterRender=(r,sc,cam,geo,mat,group)=>rest(r,cam,sc,mat,mesh,group);
  mesh.onBeforeShadow=(r,o,cam,sc)=>{const e=sc.matrixWorldInverse.elements,p=sc.userData.middle;for(let i=0;i<n;i++){const q=i*12,x=(h[q+6]+h[q+9])/2,y=(h[q+7]+h[q+10])/2,z=(h[q+8]+h[q+11])/2,hx=h[q+9]-x,hy=h[q+10]-y,hz=h[q+11]-z;let v=0;
      for(let k=0;k<2&&!v;k++){const m=e[k]*x+e[k+4]*y+e[k+8]*z+e[k+12],w=Math.abs(e[k])*hx+Math.abs(e[k+4])*hy+Math.abs(e[k+8])*hz;if(k?m+w<sc.bottom||m-w>sc.top:m+w<sc.left||m-w>sc.right)v=-1}if(!v&&p&&dist(q,p.x,p.z)>near)v=1;V[i]=v}runs()};
  mesh.onAfterShadow=(r,o,cam,sc,geo,mat)=>rest(r,sc,null,mat,mesh,null);return mesh}
