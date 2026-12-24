// Geometry side: unified vertex format for the batch (position f32x3, normal i8x4, uv f32x2, color u8x4 with a = slot) + procedural parts.
// slots: 0 body 1 glass 2 optics(atlas) 3 wheel 5 emergency light 6 number plate 7 lit sign 8 vertex-colour lamp 9 decal panel 10 second atlas 11 paint2 12 plain (vertex colour, no paint, no livery)
import * as THREE from 'three';
const W=[1568/2048,1056/2048];
export class Build{constructor(){this.p=[];this.n=[];this.t=[];this.c=[];this.i=[]}
  get count(){return this.p.length/3}
  v(x,y,z,nx,ny,nz,u,w,r,g,b,s){this.p.push(x,y,z);this.n.push(nx*127,ny*127,nz*127,0);this.t.push(u,w);this.c.push(r,g,b,s);return this.count-1}
  /** quad a,b,c,d counter-clockwise seen from outside */
  quad(P,col,slot,uv){const [a,b,c]=P,u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n)||1;n=n.map(x=>x/l);const q=P.map((p,k)=>this.v(p[0],p[1],p[2],n[0],n[1],n[2],...(uv?uv[k]:W),col[0],col[1],col[2],slot));this.i.push(q[0],q[1],q[2],q[0],q[2],q[3]);return this}
  /** box with optional taper: top face scaled by tx,tz and shifted by sz */
  box(x0,x1,y0,y1,z0,z1,col,slot,{tx=1,tz=1,sz=0}={}){const cx=(x0+x1)/2,cz=(z0+z1)/2,T=(x,z)=>[cx+(x-cx)*tx,y1,cz+(z-cz)*tz+sz],B=(x,z)=>[x,y0,z];const b=[B(x0,z0),B(x1,z0),B(x1,z1),B(x0,z1)],t=[T(x0,z0),T(x1,z0),T(x1,z1),T(x0,z1)];
    this.quad([t[3],t[2],t[1],t[0]],col,slot);this.quad([b[0],b[1],b[2],b[3]],col,slot);this.quad([b[3],b[2],t[2],t[3]],col,slot);this.quad([b[1],b[0],t[0],t[1]],col,slot);this.quad([b[2],b[1],t[1],t[2]],col,slot);this.quad([b[0],b[3],t[3],t[0]],col,slot);return this}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(this.n),4,true));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(this.t),2));g.setAttribute('vcol',new THREE.BufferAttribute(new Uint8Array(this.c),4,true));g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i),1));return g}}
/** loaded glTF geometry -> batch format; add = [{geo,x,y,z,flip}] merged in */
export function convert(list,extra){const L=list.map(e=>e.geo?e:{geo:e});let nv=0,ni=0;for(const e of L){nv+=e.geo.attributes.position.count;ni+=e.geo.index.count}if(extra){nv+=extra.count;ni+=extra.i.length}
  const P=new Float32Array(nv*3),N=new Int8Array(nv*4),T=new Float32Array(nv*2),C=new Uint8Array(nv*4),I=new Uint32Array(ni);let o=0,q=0;
  for(const {geo,x=0,y=0,z=0,flip=false,s=1,sx=s} of L){const A=geo.attributes,p=A.position.array,n=A.normal.array,st=A.normal.data?A.normal.data.stride:A.normal.itemSize,no=A.normal.offset||0,u=A.uv,c=A.color,sl=A._slot,cnt=A.position.count,f=flip?-1:1;
    for(let i=0;i<cnt;i++){const k=o+i;P[k*3]=A.position.getX(i)*f*sx+x;P[k*3+1]=A.position.getY(i)*s+y;P[k*3+2]=A.position.getZ(i)*f*s+z;N[k*4]=n[i*st+no]*f;N[k*4+1]=n[i*st+no+1];N[k*4+2]=n[i*st+no+2]*f;T[k*2]=u.getX(i);T[k*2+1]=u.getY(i);C[k*4]=c.getX(i)*255+.5;C[k*4+1]=c.getY(i)*255+.5;C[k*4+2]=c.getZ(i)*255+.5;C[k*4+3]=sl?sl.array[i*(sl.data?sl.data.stride:1)+(sl.offset||0)]:Math.round(c.getW(i)*255)}
    const ix=geo.index.array;for(let i=0;i<ix.length;i++)I[q+i]=ix[i]+o;o+=cnt;q+=ix.length}
  if(extra){P.set(extra.p,o*3);N.set(extra.n.map(Math.round),o*4);T.set(extra.t,o*2);C.set(extra.c,o*4);for(let i=0;i<extra.i.length;i++)I[q+i]=extra.i[i]+o}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('uv',new THREE.BufferAttribute(T,2));g.setAttribute('vcol',new THREE.BufferAttribute(C,4,true));g.setIndex(new THREE.BufferAttribute(I,1));return g}
/** outermost surface along an axis. axis 'y': highest y at (x,z); 'x+'/'x-': side surface at (z,y); 'z+'/'z-': front/rear surface at (x,y). null when nothing is hit */
export function probe(geo,axis,a,b){const p=geo.attributes.position.array,ix=geo.index.array,k=axis[0]==='y'?[0,2,1]:axis[0]==='x'?[2,1,0]:[0,1,2],sg=axis[1]==='-'?-1:1;let best=null;
  for(let i=0;i<ix.length;i+=3){const A=ix[i]*3,B=ix[i+1]*3,C=ix[i+2]*3,x0=p[A+k[0]],y0=p[A+k[1]],x1=p[B+k[0]],y1=p[B+k[1]],x2=p[C+k[0]],y2=p[C+k[1]];if(Math.min(x0,x1,x2)>a||Math.max(x0,x1,x2)<a||Math.min(y0,y1,y2)>b||Math.max(y0,y1,y2)<b)continue;const d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);if(Math.abs(d)<1e-9)continue;const u=((y1-y2)*(a-x2)+(x2-x1)*(b-y2))/d,v=((y2-y0)*(a-x2)+(x0-x2)*(b-y2))/d;if(u<-.001||v<-.001||u+v>1.001)continue;const z=u*p[A+k[2]]+v*p[B+k[2]]+(1-u-v)*p[C+k[2]];if(best===null||z*sg>best*sg)best=z}return best}
/** wheel geometry: green = distance from the axle / tyre radius (read by the tyre shader), plus a drilled brake disc behind the spokes */
export function wheelRig(g,R){const p=g.attributes.position.array,c=g.attributes.vcol.array;for(let i=0;i<p.length/3;i++)c[i*4+1]=Math.min(255,Math.hypot(p[i*3+1],p[i*3+2])/R*255);return g}
export function brakeDisc(R){const b=new Build(),r=R*.57,n=36,x=.016;const at=(k,q,X,nx,g)=>{const a=k/n*Math.PI*2;return b.v(X,Math.cos(a)*q,Math.sin(a)*q,nx,nx?0:Math.cos(a),nx?0:Math.sin(a),W[0],W[1],255,g,255,16)};
  for(let k=0;k<n;k++){const a=at(k,r*.3,x,1,77),q=at(k+1,r*.3,x,1,77),d=at(k,r,x,1,255),e=at(k+1,r,x,1,255);b.i.push(a,e,q,a,d,e);const f=at(k,r,x,0,255),h=at(k+1,r,x,0,255),i=at(k,r,x-.024,0,255),j=at(k+1,r,x-.024,0,255);b.i.push(f,j,h,f,i,j)}return b}
/** heavy-duty wheel for bus, fire engine and lorry: turned steel rim with open hand holes, nuts, hub and the brake drum behind. R tyre radius, h half width; +x is outside */
export function heavyWheel(R,h){const b=new Build(),N=50,TAU=Math.PI*2,RIM=17,cs=k=>[Math.cos(k*TAU),Math.sin(k*TAU)];
  // surface of revolution; profile = [radius/R, x/h, new smoothing group?]; green carries the radius for the tyre shader
  const lathe=(pf,col,slot,n=N)=>{for(let i=0;i+1<pf.length;i++){const [r0,x0]=pf[i],[r1,x1]=pf[i+1],nr=(a,c)=>{let y=-(c[1]-a[1])*h,x=(c[0]-a[0])*R;const l=Math.hypot(x,y)||1;return[-x/l,-y/l]};let n0=nr(pf[i],pf[i+1]),n1=n0;const av=(a,c)=>{const x=a[0]+c[0],y=a[1]+c[1],l=Math.hypot(x,y)||1;return[x/l,y/l]};if(i&&!pf[i][2])n0=av(n0,nr(pf[i-1],pf[i]));if(i+2<pf.length&&!pf[i+1][2])n1=av(n1,nr(pf[i+1],pf[i+2]));
    const row=(r,x,m)=>{const o=[];for(let k=0;k<=n;k++){const [c,s]=cs(k/n);o.push(b.v(x*h,c*r*R,s*r*R,m[0],m[1]*c,m[1]*s,W[0],W[1],slot===3?255:col[0],slot===3?Math.round(r*255):col[1],slot===3?255:col[2],slot))}return o};const A=row(r0,x0,n0),B=row(r1,x1,n1);for(let k=0;k<n;k++){b.i.push(A[k],B[k+1],B[k],A[k],A[k+1],B[k+1])}}};
  const steel=[206,208,211],dark=[24,23,22],drum=[58,44,36];
  lathe([[.6,.8],[.66,.9],[.74,.98],[.84,1],[.915,.97],[.962,.9],[.99,.8],[1,.7],[1,0],[1,-.7],[.99,-.8],[.94,-.94],[.8,-1],[.6,-.8]].reverse(),dark,3);
  lathe([[.63,.8],[.628,.86],[.618,.885],[.606,.87],[.6,.8],[.585,.72],[.572,.5],[.568,.24],[.55,.2],[.525,.24],[.51,.29]],steel,RIM);
  // ring with ten oval hand holes
  const H=10,M=16,r0=.51,r1=.385,xa=.29,xb=.56,X=r=>xa+(xb-xa)*(r0-r)/(r0-r1),nl=Math.hypot((xb-xa)*h,(r0-r1)*R),nx=(r0-r1)*R/nl,ny=(xb-xa)*h/nl;
  const put=(r,a,x,s=1)=>{const [c,q]=cs(a);return b.v(x*h,c*r*R,q*r*R,nx*s,ny*c*s,ny*q*s,W[0],W[1],...steel,RIM)};
  for(let k=0;k<H;k++){const out=[],inn=[],back=[];for(let m=0;m<=M;m++){const t=m/M*TAU,c=Math.cos(t),s=Math.sin(t),q=1/Math.max(Math.abs(c),Math.abs(s)),rm=(r0+r1)/2,ro=rm+(r0-r1)/2*c*q,ri=rm+.036*c,ao=(k+.5+.5*s*q)/H,ai=(k+.5+.29*s)/H;out.push(put(ro,ao,X(ro)));inn.push(put(ri,ai,X(ri)));const [e,f]=cs(ai);back.push([b.v(X(ri)*h,e*ri*R,f*ri*R,0,-c*e,-c*f,W[0],W[1],120,121,123,RIM),b.v((X(ri)-.1)*h,e*ri*R,f*ri*R,0,-c*e,-c*f,W[0],W[1],60,60,62,RIM)])}
    for(let m=0;m<M;m++){b.i.push(out[m],inn[m+1],inn[m],out[m],out[m+1],inn[m+1]);b.i.push(back[m][0],back[m+1][0],back[m+1][1],back[m][0],back[m+1][1],back[m][1])}}
  lathe([[.385,.56],[.37,.6],[.355,.615],[.22,.615,1],[.215,.62,1],[.205,.86],[.19,.92],[.165,.95],[.08,.97],[.0001,.975]],steel,RIM,40);
  // ten nuts on studs
  for(let k=0;k<10;k++){const [c,s]=cs((k+.5)/10),y=c*.285*R,z=s*.285*R,q=R*.034,L0=.61*h,L1=.61*h+R*.05,P=(j,x,f=1)=>{const [e,g]=cs(j/6);return[x,y+e*q*f,z+g*q*f]};for(let j=0;j<6;j++){b.quad([P(j,L0),P(j+1,L0),P(j+1,L1),P(j,L1)],steel,RIM);b.quad([P(j,L1),P(j+1,L1),P(j+1,L1+R*.03,.5),P(j,L1+R*.03,.5)],[150,151,153],RIM);const e=P(j,L1+R*.03,.5),f=P(j+1,L1+R*.03,.5),m=[L1+R*.03,y,z];b.quad([e,f,m,m],[120,121,123],RIM)}}
  // brake drum with cooling ribs, axle side closed
  lathe([[.6,-.55],[.465,-.5,1],[.465,-.16,1],[.48,-.16,1],[.48,-.1,1],[.465,-.1,1],[.465,0],[.44,.05],[.0001,.05]],drum,12,32);
  return b}
/** brake caliper: a rounded block that grips the disc behind the axle, does not turn with the wheel */
export function caliper(R,col){const b=new Build(),r0=R*.36,r1=R*.62,n=8,a0=Math.PI*.5+.45,a1=Math.PI*.5+1.25,X=.04,Y=-.045;const s=(a,q,x)=>[x,Math.cos(a)*q,Math.sin(a)*-q];
  const pf=[[r0,X*.45],[r0+.012,X],[r1-.02,X],[r1,X*.4],[r1,Y]];for(let k=0;k<n;k++){const a=a0+(a1-a0)*k/n,c=a0+(a1-a0)*(k+1)/n;for(let i=0;i+1<pf.length;i++){const [q,x]=pf[i],[t,y]=pf[i+1];b.quad([s(a,q,x),s(c,q,x),s(c,t,y),s(a,t,y)],col,12)}}
  for(const [a,f] of [[a0,1],[a1,0]])for(let i=0;i+1<pf.length;i++){const [q,x]=pf[i],[t,y]=pf[i+1];const Q=[s(a,q,x),s(a,t,y),s(a,t,Y),s(a,q,Y)];b.quad(f?Q:Q.reverse(),col,12)}return b.geo()}
/** two number plates placed on the body surface */
export function plates(geo,m){const B=new Build(),hy=.055,hx=.23;for(const [ax,sg] of [['z+',1],['z-',-1]]){let bz=null,by=0;const ys=sg>0?[.38,.44,.5,.33,.6]:[.62,.5,.7,.42,.8,.36];for(const f of ys){const y=m.min[1]+(m.max[1]-m.min[1])*f*.62,z=probe(geo,ax,0.01,y);if(z===null)continue;if(bz===null||z*sg>bz*sg+.05){bz=z;by=y}}if(bz===null)continue;
    let z=bz;for(const [x,y] of [[-hx,by-hy],[hx,by-hy],[hx,by+hy],[-hx,by+hy]]){const q=probe(geo,ax,x,y);if(q!==null&&q*sg>z*sg)z=q}z+=sg*.014;const x=hx*sg;B.quad([[-x,by-hy,z],[x,by-hy,z],[x,by+hy,z],[-x,by+hy,z]],[255,255,255],6,[[0,1],[1,1],[1,0],[0,0]])}return B}
/** Splits both front doors out of a body along the real door outline (sill, pillars, line above the side windows); mirrors go with the door.
 * Returns {geo, z:[z0,z1], belt, doors:[left,right]}: geo = body whose door triangles carry slot + 32 (left) or + 64 (right) and vanish while that door is open;
 * a door = {door: skin, inner skin and edges, trim: lining for cars without a cabin, hole: jamb, dark: void behind it for cars without a cabin, hinge:[x,z]} in body space */
export function splitDoors(geo,m,z0,z1,{frame=true,sill=.1,wall=false,up=1e9,drop=-.012}={}){const A=geo.attributes,p=A.position.array,n=A.normal.array,t=A.uv.array,c=A.vcol.array,ix=geo.index.array,nt=ix.length/3,y0=m.min[1]+sill,yMax=m.max[1]-.07,hw=m.max[0],N=14;
  const vert=j=>[p[j*3],p[j*3+1],p[j*3+2],n[j*4],n[j*4+1],n[j*4+2],t[j*2],t[j*2+1],c[j*4],c[j*4+1],c[j*4+2],c[j*4+3]];
  const cut=(poly,f)=>{const o=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=f(a),db=f(b);if(da>=0)o.push(a);if(da>=0!==db>=0){const u=da/(da-db);o.push(a.map((v,q)=>v+(b[q]-v)*u))}}return o};
  // side glass: rear end of the front window, belt line, upper edge at any z
  const gl=[];for(let i=0;i<nt;i++){const j=ix[i*3];if(c[j*4+3]!==1)continue;const T=[0,1,2].map(k=>vert(ix[i*3+k]));if((T[0][0]+T[1][0]+T[2][0])/3<hw*.5)continue;const e=[1,2].map(k=>[T[k][0]-T[0][0],T[k][1]-T[0][1],T[k][2]-T[0][2]]),nx=e[0][1]*e[1][2]-e[0][2]*e[1][1],ny=e[0][2]*e[1][0]-e[0][0]*e[1][2],nz=e[0][0]*e[1][1]-e[0][1]*e[1][0];if(Math.abs(nx)<.6*Math.hypot(nx,ny,nz))continue;gl.push(T)}
  const span=z=>{let lo=9,hi=-9;for(const T of gl)for(let k=0;k<3;k++){const a=T[k],b=T[(k+1)%3];if((a[2]-z)*(b[2]-z)>0||a[2]===b[2])continue;const y=a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2]);lo=Math.min(lo,y);hi=Math.max(hi,y)}return hi>lo?[lo,hi]:null};
  const mid=(z0+z1)/2;let g0=null;for(let z=mid;z>z0-.5;z-=.02){if(span(z))g0=z;else if(g0!==null)break}if(g0!==null&&g0>z0-.42&&g0<z0+.25)z0=g0-.055;
  let belt=9;for(let z=z0;z<z1;z+=.05){const s=span(z);if(s)belt=Math.min(belt,s[0])}if(belt>8)belt=m.min[1]+(m.max[1]-m.min[1])*.62;
  const zs=[],tops=[];for(let i=0;i<=N;i++){const z=z0+(z1-z0)*i/N;zs.push(z);let s=-9;for(let q=-.06;q<.061;q+=.02){const e=span(z+q);if(e)s=Math.max(s,e[1])}for(let q=.06;q<.5&&z<mid&&s<0;q+=.02){const e=span(z+q);if(e)s=e[1]}tops.push(Math.min(yMax,s>0?s+.05:belt+.03))}
  let tall=0;for(let z=z0;z<z1;z+=.05){const e=span(z);if(e)tall=Math.max(tall,e[1]-e[0])}const near=(z,h)=>{for(let q=0;q<.9;q+=.02)for(const w of [z+q,z-q]){const e=span(w);if(e&&e[1]-e[0]>h)return e[0]}return belt};
  const lows=zs.map(z=>{const a=near(z,.03),b=near(z,tall*.6);return a>b+.05?b:a});   // a rounded window corner is not the belt line
  // loose parts: wing mirrors belong to the door
  const par=new Int32Array(p.length/3),key=new Map();for(let i=0;i<par.length;i++){const k=Math.round(p[i*3]*2e3)+','+Math.round(p[i*3+1]*2e3)+','+Math.round(p[i*3+2]*2e3);if(key.has(k))par[i]=key.get(k);else{key.set(k,i);par[i]=i}}
  const find=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a};for(let i=0;i<nt;i++){const a=find(ix[i*3]);for(const k of [1,2]){const b=find(ix[i*3+k]);if(a!==b)par[b]=a}}
  const bb=new Map();for(let i=0;i<ix.length;i++){const j=ix[i],r=find(j);let b=bb.get(r);if(!b)bb.set(r,b=[9,-9,9,-9,9,-9]);for(let k=0;k<3;k++){b[k*2]=Math.min(b[k*2],p[j*3+k]);b[k*2+1]=Math.max(b[k*2+1],p[j*3+k])}}
  const mirror=(r,s)=>{const b=bb.get(r),xi=s>0?b[0]:-b[1],xo=s>0?b[1]:-b[0];return xi>hw*.6&&xo>hw*.8&&b[2]>belt-.2&&b[3]-b[2]<.6&&b[5]-b[4]<.55&&b[4]>z0+.25&&b[5]<z1+.45};
  const R=new Build(),D=[new Build(),new Build()],polys=[[],[]],segs=[[],[]],put=(B,q,add=0)=>{const id=q.map(v=>{const l=Math.hypot(v[3],v[4],v[5])||1;return B.v(v[0],v[1],v[2],v[3]/l,v[4]/l,v[5]/l,v[6],v[7],v[8],v[9],v[10],v[11]+add)});for(let k=1;k+1<id.length;k++)B.i.push(id[0],id[k],id[k+1])};
  for(let i=0;i<nt;i++){const T=[0,1,2].map(k=>vert(ix[i*3+k])),cx=(T[0][0]+T[1][0]+T[2][0])/3,s=cx>0?0:1,sg=s?-1:1,sl=T[0][11];
    if(mirror(find(ix[i*3]),sg)){put(R,T,224);put(D[s],T,224);continue}   // tag 7: mirrors ride on the door and can break off
    const z=T.map(v=>v[2]),y=T.map(v=>v[1]);if(cx*sg<hw*.6||sl===2||sl===6||sl===3||sl===13||sl!==T[1][11]||Math.min(...z)>=z1||Math.max(...z)<=z0||Math.max(...y)<=y0||sl!==1&&sl!==19&&T.reduce((q,v)=>q+v[4],0)>up&&Math.min(...y)>belt-.16){put(R,T);continue}   // shoulder and cowl facing up stay
    const rest=(q,f)=>{const o=cut(q,v=>-f(v));if(o.length>2)put(R,o)};let q=T;
    for(const f of [v=>v[2]-z0,v=>z1-v[2],v=>v[1]-y0]){if(q.length>2){rest(q,f);q=cut(q,f)}}if(q.length<3)continue;
    for(let k=0;k<N;k++){let u=cut(cut(q,v=>v[2]-zs[k]),v=>zs[k+1]-v[2]);if(u.length<3)continue;const top=v=>tops[k]+(tops[k+1]-tops[k])*(v[2]-zs[k])/(zs[k+1]-zs[k])-v[1];const line=v=>lows[k]+(lows[k+1]-lows[k])*(v[2]-zs[k])/(zs[k+1]-zs[k])-drop-v[1];rest(u,top);u=cut(u,top);if(u.length<3)continue;if(sl!==1&&sl!==19){rest(u,line);u=cut(u,line);if(u.length<3)continue}   // pillars stay with the body, the door gets its own frame
      put(R,u,32<<s);put(D[s],u);polys[s].push(u);if(sl!==1&&sl!==19)for(let e=0;e<u.length;e++){const a=u[e],b=u[(e+1)%u.length];for(const [on,d] of [[v=>v[2]-z0,[0,0,-1]],[v=>v[2]-z1,[0,0,1]],[v=>v[1]-y0,[0,-1,0]],[line,[0,1,0]]])if(Math.abs(on(a))<2e-5&&Math.abs(on(b))<2e-5&&Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>.002)segs[s].push([a,b,d])}}}
  const doors=[0,1].map(s=>{if(polys[s].length<4)return null;const sg=s?-1:1,B=D[s],H=new Build(),O=new Build(),L=new Build(),skin=polys[s].filter(u=>u[0][11]!==1&&u[0][11]!==19);let mx=0;for(const u of polys[s])for(const v of u)mx=Math.max(mx,v[0]*sg);
    const strip=(X,a,b,d,x0,x1,col,slot)=>{const P=[[a[0]-sg*x0,a[1],a[2]],[b[0]-sg*x0,b[1],b[2]],[b[0]-sg*x1,b[1],b[2]],[a[0]-sg*x1,a[1],a[2]]],e=P[1].map((v,k)=>v-P[0][k]),f=P[2].map((v,k)=>v-P[0][k]),k=(e[1]*f[2]-e[2]*f[1])*d[0]+(e[2]*f[0]-e[0]*f[2])*d[1]+(e[0]*f[1]-e[1]*f[0])*d[2];X.quad(k>0?P:P.reverse(),col,slot)};
    for(const [a,b,d] of segs[s]){strip(B,a,b,d,0,.056,[205,205,205],0);strip(H,a,b,d.map(v=>-v),.004,.13,[150,150,150],0);const o=v=>v.map((x,k)=>k<3?x-d[k]*.004:x);strip(H,o(a),o(b),d.map(v=>-v),.02,.036,[12,12,13],12)}   // door edge; jamb with its rubber seal
    const inner=(X,u,off,col,slot)=>{const id=u.map(v=>{const l=Math.hypot(v[3],v[4],v[5])||1;return X.v(v[0]-sg*off,v[1],v[2],-v[3]/l,-v[4]/l,-v[5]/l,W[0],W[1],...col,slot)});for(let k=1;k+1<id.length;k++)X.i.push(id[0],id[k+1],id[k])};
    const out=u=>u.reduce((q,v)=>q+v[3],0)*sg>60;for(const u of skin)if(out(u))inner(B,u,.056,[135,135,135],0);for(const u of polys[s])inner(O,u.map(v=>[v[0],v[1],v[2],-v[3],-v[4],-v[5]]).reverse(),.12,[4,4,5],12);
    if(frame&&gl.length){const G2=[];for(const T of gl)G2.push(T);const at=(z)=>{let best=null;for(const T of G2)for(let k=0;k<3;k++){const a=T[k],b=T[(k+1)%3];if((a[2]-z)*(b[2]-z)>0||a[2]===b[2])continue;const u=(z-a[2])/(b[2]-a[2]),y=a[1]+(b[1]-a[1])*u,x=a[0]+(b[0]-a[0])*u;if(!best||y>best[1])best=[x,y,z];if(y<=(best[4]??9)){best[3]=x;best[4]=y}}return best};
      let z=z0+.056,e=null;const top=[],low=[];for(;z<z1-.01;z+=.03){const q=at(z);if(!q||q[1]-q[4]<.03){if(top.length)break;continue}top.push([q[0],q[1],z]);low.push([q[3],q[4],z])}
      if(top.length>3){{const h=[];top.forEach((v,i)=>{while(h.length>1){const a=top[h[h.length-2]],b=top[h[h.length-1]];if((b[1]-a[1])*(v[2]-a[2])<=(v[1]-a[1])*(b[2]-a[2]))h.pop();else break}h.push(i)});for(let k=0;k+1<h.length;k++)for(let i=h[k]+1;i<h[k+1];i++){const a=top[h[k]],b=top[h[k+1]];top[i][1]=a[1]+(b[1]-a[1])*(top[i][2]-a[2])/(b[2]-a[2])}}   // one clean arch
        const f=top.map((v,i)=>{const a=top[Math.max(0,i-2)],b=top[Math.min(top.length-1,i+2)];return[(a[0]+v[0]+b[0])/3,(a[1]+v[1]+b[1])/3,v[2]]}),n0=f[0],P=[[low[0][0],belt-.01,n0[2]-.012],[(low[0][0]+n0[0])/2,(belt+n0[1])/2,n0[2]-.012],[n0[0],n0[1],n0[2]-.012],...f.slice(1),[low[low.length-1][0],belt-.01,Math.min(z1-.01,f[f.length-1][2]+.03+Math.max(0,f[f.length-1][1]-belt)*.35)]];
        const dir=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],y=b[1]-a[1],zz=b[2]-a[2],l=Math.hypot(y,zz)||1;return[zz/l,-y/l]}),ring=P.map((p,i)=>{const [ny,nz]=dir[i],o=(w,x)=>[(p[0]+x)*sg,p[1]+ny*w,p[2]+nz*w];return[o(-.008,.004),o(.03,.004),o(.03,-.034),o(-.008,-.034)]});
        for(let i=0;i+1<ring.length;i++)for(let k=0;k<4;k++){const a=ring[i],b=ring[i+1],k2=(k+1)%4,q=[a[k],b[k],b[k2],a[k2]];B.quad(s?q:q.reverse(),k===0?[26,26,28]:[190,190,190],k===0?12:0)}}}
    // lining: panel, padded insert, armrest, pull handle, map pocket, speaker
    const ta=z0+.075,tb=z1-.1,ya=y0+.075,yb=belt-.004,clip=(u,a,b,c2,d)=>cut(cut(cut(cut(u,v=>v[2]-a),v=>b-v[2]),v=>v[1]-c2),v=>d-v[1]);
    const panel=(a,b,c2,d,off,col)=>{for(const u of skin){if(!out(u))continue;const q=clip(u,a,b,c2,d);if(q.length>2){inner(L,q,off,col,12);for(let e=0;e<q.length;e++){const v=q[e],w=q[(e+1)%q.length];for(const [on,dr] of [[r=>r[2]-a,[0,0,-1]],[r=>r[2]-b,[0,0,1]],[r=>r[1]-c2,[0,-1,0]],[r=>r[1]-d,[0,1,0]]])if(Math.abs(on(v))<2e-5&&Math.abs(on(w))<2e-5)strip(L,v,w,dr,.05,off,col,12)}}}};
    panel(ta,tb,ya,yb,.078,[15,15,16]);panel(ta,tb,yb-.035,yb,.1,[9,9,10]);panel(ta+.05,tb-.16,belt-.2,belt-.06,.088,[34,30,27]);const g=B.geo(),X=(z,y)=>{const q=probe(g,s?'x-':'x+',z,y);return(q===null?mx*sg:q)-sg*.07};
    const box=(a,b,y2,y3,dp,col,o)=>{const x=X((a+b)/2,(y2+y3)/2),x2=x-sg*dp;L.box(Math.min(x,x2),Math.max(x,x2),y2,y3,a,b,col,12,o)},ln=tb-ta;box(ta+ln*.16,ta+ln*.72,belt-.275,belt-.245,.045,[8,8,9],{tz:1.06});box(ta+ln*.2,ta+ln*.68,belt-.245,belt-.215,.07,[13,13,14],{tz:.95,tx:.88});box(ta+ln*.3,ta+ln*.4,belt-.215,belt-.209,.045,[60,61,64]);box(ta+ln*.8,ta+ln*.9,belt-.13,belt-.11,.024,[120,122,126],{tz:.85});box(ta+ln*.06,ta+ln*.6,ya+.02,ya+.12,.035,[10,10,11],{tz:1.04,tx:1.2});
    {const cz=tb-.13,cy=ya+.13,x=X(cz,cy)-sg*.022,ring=(r0,r1,col,o)=>{const K=18;for(let k=0;k<K;k++){const at=(e,r)=>[x-sg*o,cy+Math.sin(e/K*Math.PI*2)*r,cz+Math.cos(e/K*Math.PI*2)*r],P=[at(k,r0),at(k,r1),at(k+1,r1),at(k+1,r0)];L.quad(s?P.reverse():P,col,12)}};ring(.066,.084,[40,40,42],.012);ring(0,.066,[6,6,7],.008)}
    if(wall)strip(H,[mx*sg,y0,z1+.05],[mx*sg,belt,z1+.05],[0,0,-1],.06,mx,[9,9,10],12);
    return{door:B.geo(),hole:H.geo(),dark:O.geo(),trim:L.geo(),hinge:[mx*sg*.93,z1]}});
  return{geo:R.geo(),z:[z0,z1],belt,y0,doors}}
/** add-ons. Local origin = mount point (roof centre / boot edge) */
export function addons(){const B=()=>new Build(),K=[10,10,11],G=[150,152,158];const o={};
  let b=B();b.box(-.56,.56,.02,.06,-.13,.13,K,12);for(const s of [-1,1])b.box(s>0?.17:-.55,s>0?.55:-.17,.06,.17,-.11,.11,[10,30,200],5,{tx:.93,tz:.7});b.box(-.17,.17,.06,.13,-.1,.1,[200,205,210],12,{tz:.8});o.lightbar=b.geo();
  b=B();b.box(-.27,.27,.01,.05,-.09,.09,K,12);b.box(-.25,.25,.05,.21,-.07,.07,[255,205,40],7,{tz:.55});for(const s of [1,-1])b.quad([[-.22*s,.065,.072*s],[.22*s,.065,.072*s],[.215*s,.2,.044*s],[-.215*s,.2,.044*s]],[255,255,255],9,[[0,1],[1,1],[1,0],[0,0]]);o.taxisign=b.geo();
  b=B();b.box(-.6,.6,-.01,.05,-.07,.06,[255,255,255],11,{tz:.4,sz:-.04});o.sp_lip=b.geo();
  b=B();b.box(-.62,.62,-.02,.12,-.1,.14,[255,255,255],11,{tz:.18,sz:-.11,tx:.95});o.sp_duck=b.geo();
  const wing=(w,h,ch,rake)=>{const q=B();for(const s of [-1,1]){q.box(s*w*.55-.018,s*w*.55+.018,-.03,h,-.07,.07,K,12,{sz:-.05});q.box(s*w-.012,s*w+.012,h-.07,h+.13,-ch*.7,ch*.6,[255,255,255],11)}
    q.quad([[-w,h,ch*.5],[w,h,ch*.5],[w,h+rake,-ch*.5],[-w,h+rake,-ch*.5]],[255,255,255],11);q.quad([[w,h-.03,ch*.5],[-w,h-.03,ch*.5],[-w,h+rake-.02,-ch*.5],[w,h+rake-.02,-ch*.5]],K,12);q.quad([[-w,h-.03,ch*.5],[w,h-.03,ch*.5],[w,h,ch*.5],[-w,h,ch*.5]],[255,255,255],11);q.quad([[w,h+rake-.02,-ch*.5],[-w,h+rake-.02,-ch*.5],[-w,h+rake,-ch*.5],[w,h+rake,-ch*.5]],K,12);return q.geo()};
  o.sp_gt=wing(.78,.3,.27,.05);o.sp_drag=wing(.7,.5,.42,.12);
  b=B();for(const s of [-1,1])b.box(s*.12-.035,s*.12+.035,-.04,.04,-.12,.08,G,12);o.exhaust=b.geo();return o}

/** joins geometries that already are in the batch format */
export function mergeParts(...L){const g=new THREE.BufferGeometry(),n=L.reduce((a,q)=>a+q.attributes.position.count,0);for(const [k,T,s,nm] of [['position',Float32Array,3],['normal',Int8Array,4,true],['uv',Float32Array,2],['vcol',Uint8Array,4,true]]){const a=new T(n*s);let o=0;for(const q of L){a.set(q.attributes[k].array,o);o+=q.attributes[k].array.length}g.setAttribute(k,new THREE.BufferAttribute(a,s,!!nm))}
  const I=[];let o=0;for(const q of L){for(const i of q.index.array)I.push(i+o);o+=q.attributes.position.count}g.setIndex(I);return g}
