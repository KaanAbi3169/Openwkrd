// Static world collision: oriented boxes in a uniform grid + analytic ground height.
// box = {id,x,z,hx,hz,y0,y1,yaw,c,s,tag,data}  (hx,hz half extents; yaw about Y)
const CELL=16;
export class Collision{
  constructor(ground){this.ground=ground;this.boxes=new Map();this.grid=new Map();this.nid=1;this._q=0}
  groundAt(x,z){return this.ground(x,z)}
  _cells(b,f){const ex=Math.abs(b.hx*b.c)+Math.abs(b.hz*b.s),ez=Math.abs(b.hx*b.s)+Math.abs(b.hz*b.c);
    for(let i=Math.floor((b.x-ex)/CELL);i<=Math.floor((b.x+ex)/CELL);i++)for(let j=Math.floor((b.z-ez)/CELL);j<=Math.floor((b.z+ez)/CELL);j++)f(i*100003+j)}
  add({x,z,hx,hz,y0=-10,y1=50,yaw=0,tag='',data=null}){const b={id:this.nid++,x,z,hx,hz,y0,y1,yaw,c:Math.cos(yaw),s:Math.sin(yaw),tag,data,q:0};this.boxes.set(b.id,b);this._cells(b,k=>{let l=this.grid.get(k);if(!l)this.grid.set(k,l=[]);l.push(b)});return b.id}
  remove(id){const b=this.boxes.get(id);if(!b)return;this.boxes.delete(id);this._cells(b,k=>{const l=this.grid.get(k);if(l){const i=l.indexOf(b);if(i>=0)l.splice(i,1)}})}
  query(x,z,r,f){const q=++this._q;for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){const l=this.grid.get(i*100003+j);if(l)for(const b of l)if(b.q!==q){b.q=q;f(b)}}}
  // Push a vertical capsule (radius r, feet y, height h) out of boxes. Mutates pos{x,y,z}. step = climbable ledge. Returns true when touched.
  resolveCircle(pos,r,h=1.8,step=.45){let hit=false;for(let it=0;it<3;it++){let any=false;this.query(pos.x,pos.z,r,b=>{
      if(pos.y+h<b.y0||pos.y+step>=b.y1)return;const dx=pos.x-b.x,dz=pos.z-b.z;const lx=dx*b.c-dz*b.s,lz=dx*b.s+dz*b.c;
      const cx=Math.max(-b.hx,Math.min(b.hx,lx)),cz=Math.max(-b.hz,Math.min(b.hz,lz));let ox=lx-cx,oz=lz-cz;const d=ox*ox+oz*oz;if(d>=r*r)return;let nx,nz,push;
      if(d>1e-8){const l=Math.sqrt(d);nx=ox/l;nz=oz/l;push=r-l}else{const px=b.hx-Math.abs(lx),pz=b.hz-Math.abs(lz);if(px<pz){nx=Math.sign(lx)||1;nz=0;push=px+r}else{nx=0;nz=Math.sign(lz)||1;push=pz+r}}
      pos.x+=(nx*b.c+nz*b.s)*push;pos.z+=(-nx*b.s+nz*b.c)*push;hit=any=true});if(!any)break}return hit}
  // Highest standable surface at (x,z) not above maxY: ground or box tops.
  floorAt(x,z,maxY=1e9){let y=this.ground(x,z);this.query(x,z,.01,b=>{if(b.y1<=maxY&&b.y1>y&&this._in(b,x,z,0))y=b.y1});return y}
  _in(b,x,z,pad){const dx=x-b.x,dz=z-b.z;return Math.abs(dx*b.c-dz*b.s)<=b.hx+pad&&Math.abs(dx*b.s+dz*b.c)<=b.hz+pad}
  // Ray vs boxes + ground. dir must be unit. Returns {t,x,y,z,nx,ny,nz,box|null} or null.
  raycast(ox,oy,oz,dx,dy,dz,max=200,filter){let best=max,hb=null,nx=0,ny=0,nz=0;const q=++this._q;
    const test=b=>{if(b.q===q)return;b.q=q;if(filter&&!filter(b))return;const rx=ox-b.x,rz=oz-b.z;const lx=rx*b.c-rz*b.s,lz=rx*b.s+rz*b.c,mx=dx*b.c-dz*b.s,mz=dx*b.s+dz*b.c;
      let t0=-1e9,t1=best,ax=-1,sg=0;const S=[[lx,mx,-b.hx,b.hx],[oy,dy,b.y0,b.y1],[lz,mz,-b.hz,b.hz]];for(let i=0;i<3;i++){const [o,d,a,c]=S[i];if(Math.abs(d)<1e-9){if(o<a||o>c)return;continue}let u=(a-o)/d,v=(c-o)/d,s=-1;if(u>v){const w=u;u=v;v=w;s=1}if(u>t0){t0=u;ax=i;sg=s}if(v<t1)t1=v;if(t0>t1)return}
      if(t0<0||t0>=best)return;best=t0;hb=b;const l=[0,0,0];l[ax]=sg;nx=l[0]*b.c+l[2]*b.s;ny=l[1];nz=-l[0]*b.s+l[2]*b.c};
    // walk grid cells
    let i=Math.floor(ox/CELL),j=Math.floor(oz/CELL);const si=dx>0?1:-1,sj=dz>0?1:-1;let ti=Math.abs(dx)<1e-9?1e9:((i+(dx>0?1:0))*CELL-ox)/dx,tj=Math.abs(dz)<1e-9?1e9:((j+(dz>0?1:0))*CELL-oz)/dz;const di=Math.abs(CELL/dx)||1e9,dj=Math.abs(CELL/dz)||1e9;let t=0;
    for(let n=0;n<200&&t<=best;n++){const l=this.grid.get(i*100003+j);if(l)for(const b of l)test(b);if(ti<tj){t=ti;ti+=di;i+=si}else{t=tj;tj+=dj;j+=sj}}
    // ground march
    let g=null;const st=Math.max(1,best/60);let py=oy-this.ground(ox,oz);if(py>=0)for(let s=st;s<=best+st;s+=st){const u=Math.min(s,best),y=oy+dy*u-this.ground(ox+dx*u,oz+dz*u);if(y<0){let a=Math.max(0,s-st),b=u;for(let k=0;k<8;k++){const m=(a+b)/2;if(oy+dy*m-this.ground(ox+dx*m,oz+dz*m)<0)b=m;else a=m}g=a;break}}
    if(g!==null&&g<best){return{t:g,x:ox+dx*g,y:oy+dy*g,z:oz+dz*g,nx:0,ny:1,nz:0,box:null}}
    return hb?{t:best,x:ox+dx*best,y:oy+dy*best,z:oz+dz*best,nx,ny,nz,box:hb}:null}
  clear(a,b,h=1.4){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.hypot(dx,dy,dz)||1;const r=this.raycast(a.x,a.y+h,a.z,dx/l,dy/l,dz/l,l);return !r||r.t>l-.3} // line of sight
  // Oriented rectangle (vehicle) vs boxes. cb({nx,nz,depth,px,pz,box}) for each contact, normal pointing out of the static box.
  overlapRect(x,z,hx,hz,yaw,y0,y1,cb){const c=Math.cos(yaw),s=Math.sin(yaw),R=Math.hypot(hx,hz);this.query(x,z,R,b=>{if(y1<b.y0||y0>=b.y1)return;const dx=x-b.x,dz=z-b.z;
      // axes: vehicle right(c,-s) fwd(s,c); box right/fwd
      const A=[[c,-s],[s,c],[b.c,-b.s],[b.s,b.c]];let best=1e9,bx=0,bz=0;for(const [ax,az] of A){const d=dx*ax+dz*az;const ra=hx*Math.abs(ax*c-az*s)+hz*Math.abs(ax*s+az*c),rb=b.hx*Math.abs(ax*b.c-az*b.s)+b.hz*Math.abs(ax*b.s+az*b.c);const o=ra+rb-Math.abs(d);if(o<=0)return;if(o<best){best=o;const g=d<0?-1:1;bx=ax*g;bz=az*g}}
      // contact point: average of the vehicle corners deepest inside
      let px=0,pz=0,n=0;for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const wx=x+u*hx*c+v*hz*s,wz=z-u*hx*s+v*hz*c;if(this._in(b,wx,wz,.05)){px+=wx;pz+=wz;n++}}
      if(!n){const lx=Math.max(-b.hx,Math.min(b.hx,dx*b.c-dz*b.s)),lz=Math.max(-b.hz,Math.min(b.hz,dx*b.s+dz*b.c));px=b.x+lx*b.c+lz*b.s;pz=b.z-lx*b.s+lz*b.c;n=1}
      cb({nx:bx,nz:bz,depth:best,px:px/n,pz:pz/n,box:b})})}
}
