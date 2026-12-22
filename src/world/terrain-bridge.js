// Suspension bridges from city.bridges: arched deck, sidewalks, railings (collision), towers (0 masonry, 1 steel), main cables, hangers.
import {CURB,SIDEWALK as SW} from './city.js';
import {Builder,L,K} from './terrain-geo.js';
const STONE={A:L.slabs,kind:K.kerb,tint:[.95,.84,.68],wear:.2},TRIM={A:L.concrete,kind:K.kerb,tint:[1.08,.99,.84]};
/** ctx {B, strip, steps, slab, col}. Returns {bulbs:[x,y,z...], cable(b,x)->y} */
export function buildBridges(C,{B,strip,steps,col}){const bulbs=[];
  C.bridges.forEach((b,bi)=>{const N=32,LEN=b.x1-b.x0,xs=Array.from({length:N+1},(_,i)=>b.x0+LEN*i/N),hy=xs.map(x=>C.height(x,b.z)),D=x=>{const u=Math.min(N-1e-6,Math.max(0,(x-b.x0)/LEN*N)),i=Math.floor(u);return hy[i]+(hy[i+1]-hy[i])*(u-i)};
    const nr=x=>{const d=(D(x+2)-D(x-2))/4,l=Math.hypot(d,1);return[-d/l,1/l,0]},HW=b.w/2,R=HW-SW,opt={M:x=>D(x),lat:xs,nrm:x=>nr(x)};
    const e=C.edges.find(q=>q.bridge&&q.bridge.name===b.name),L0=e?e.len-C.nodes[e.a].hw-C.nodes[e.b].hw:LEN,h0=e?C.nodes[e.a].hw:9;
    const road={A:L.asphalt,kind:K.road+3,tint:[.8,.8,.83],wear:.2,p:(x,z)=>[z-b.z,x-b.x0,2*R+h0*64,L0]};
    const steel=bi?{A:L.concrete,kind:K.kerb,tint:[.34,.45,.5]}:{A:L.concrete,kind:K.kerb,tint:[.4,.37,.33]};
    for(let i=0;i<N;i++){const x=xs[i],q=xs[i+1],a=hy[i],c=hy[i+1],n=nr((x+q)/2);B.quad([x,a,b.z-R],[x,a,b.z+R],[q,c,b.z+R],[q,c,b.z-R],n,road);
      B.quad([x,a-1.5,b.z-HW],[x,a-1.5,b.z+HW],[q,c-1.5,b.z+HW],[q,c-1.5,b.z-HW],[0,-1,0],{...steel,tint:[.25,.27,.28]});
      for(const s of [-1,1]){const zo=b.z+s*HW,o=zo+s*.22;B.quad([x,a-1.5,o],[x,a+CURB+.12,o],[q,c+CURB+.12,o],[q,c-1.5,o],[0,0,s],steel);B.quad([x,a+CURB+.12,o],[x,a+CURB+.12,zo],[q,c+CURB+.12,zo],[q,c+CURB+.12,o],[0,1,0],steel);B.quad([x,a+CURB,zo],[x,a+CURB+.12,zo],[q,c+CURB+.12,zo],[q,c+CURB,zo],[0,0,-s],steel);
        const zi=zo+s*.04,zj=zo+s*.16;for(const [u,v] of [[1.12,1.24],[.72,.78],[.42,.48]]){B.quad([x,a+CURB+u,zi],[x,a+CURB+v,zi],[q,c+CURB+v,zi],[q,c+CURB+u,zi],[0,0,-s],steel);B.quad([x,a+CURB+u,zj],[x,a+CURB+v,zj],[q,c+CURB+v,zj],[q,c+CURB+u,zj],[0,0,s],steel);if(u>1)B.quad([x,a+CURB+v,zi],[x,a+CURB+v,zj],[q,c+CURB+v,zj],[q,c+CURB+v,zi],[0,1,0],steel)}
        for(const f of [0,.5]){const px=x+(q-x)*f,py=D(px)+CURB;B.box(px-.05,px+.05,py,py+1.16,Math.min(zi,zj),Math.max(zi,zj),steel,false)}
        col({x:(x+q)/2,z:zo+s*.1,hx:(q-x)/2,hz:.12,y0:Math.min(a,c)-1.5,y1:Math.max(a,c)+1.3,tag:'rail'})}}
    for(const s of [-1,1]){strip('x',b.z+s*R,s,b.x0,b.x1,[1,1],'downtown',false,opt);steps('x',b.z+s*R,s,b.x0,b.x1,x=>D(x))}
    // towers
    const T=[b.x0+LEN*.23,b.x1-LEN*.23],top=bi?45:41,zi=HW+.45,zo=bi?HW+2.9:HW+4.6,hxT=bi?1.5:2.7,cz=HW+1.35;
    for(const x of T){for(const s of [-1,1]){const z0=Math.min(s*zi,s*zo)+b.z,z1=Math.max(s*zi,s*zo)+b.z;col({x,z:(z0+z1)/2,hx:hxT,hz:(z1-z0)/2,y0:-10,y1:top,tag:'bridge'})}
      if(!bi){ // masonry: battered legs, twin pointed arches, cornices
        for(const s of [-1,1]){const z0=b.z+s*zi,z1=b.z+s*zo;for(const [y0,y1,g] of [[-8.3,1,.9],[1,24,.2],[24,top,0]])B.box(x-hxT-g,x+hxT+g,y0,y1,Math.min(z0,z1+s*g),Math.max(z0,z1+s*g),STONE)}
        const spring=17,peak=27,cy=30;const arch=(za,zb)=>{const m=(za+zb)/2,n=7,p=[];for(let i=0;i<=n*2;i++){const u=i/(n*2),w=Math.abs(u*2-1);p.push([za+(zb-za)*u,spring+(peak-spring)*Math.sqrt(Math.max(0,1-w**1.7))])}for(let i=0;i<p.length-1;i++){const [z0,y0]=p[i],[z1,y1]=p[i+1];for(const s of [-1,1])B.quad([x+s*hxT,y0,z0],[x+s*hxT,cy,z0],[x+s*hxT,cy,z1],[x+s*hxT,y1,z1],[s,0,0],STONE);const nz=(z0+z1)/2<m?1:-1;B.quad([x-hxT,y0,z0],[x+hxT,y0,z0],[x+hxT,y1,z1],[x-hxT,y1,z1],[0,-.8,nz*.6],{...STONE,tint:[.62,.55,.45]})}};
        arch(b.z-zi,b.z-.9);arch(b.z+.9,b.z+zi);B.box(x-hxT,x+hxT,spring-1.2,cy,b.z-.9,b.z+.9,STONE,false);B.quad([x-hxT,spring-1.2,b.z-.9],[x-hxT,spring-1.2,b.z+.9],[x+hxT,spring-1.2,b.z+.9],[x+hxT,spring-1.2,b.z-.9],[0,-1,0],STONE);
        B.box(x-hxT,x+hxT,cy,top-1,b.z-zi,b.z+zi,STONE);for(const [y,g] of [[cy-.4,.25],[top-2.4,.5],[top-.9,.8]])B.box(x-hxT-g,x+hxT+g,y,y+.9,b.z-zo-g,b.z+zo+g,TRIM)}
      else{ // steel: twin legs, portals, X bracing, finials, stone footing
        for(const s of [-1,1]){const z0=b.z+Math.min(s*zi,s*zo),z1=b.z+Math.max(s*zi,s*zo);B.box(x-hxT-1.6,x+hxT+1.6,-8.3,.9,z0-(s<0?1.6:0),z1+(s>0?1.6:0),STONE);B.box(x-hxT,x+hxT,.9,top,z0,z1,steel);B.box(x-hxT-.3,x+hxT+.3,top,top+.7,z0-.3,z1+.3,steel);B.box(x-.35,x+.35,top+.7,top+3.4,(z0+z1)/2-.35,(z0+z1)/2+.35,steel)}
        for(const [y0,y1] of [[14,16.4],[27,29],[top-3,top-.6]])B.box(x-1.1,x+1.1,y0,y1,b.z-zi,b.z+zi,steel);for(const y of [14,27,top-3])B.quad([x-1.1,y,b.z-zi],[x-1.1,y,b.z+zi],[x+1.1,y,b.z+zi],[x+1.1,y,b.z-zi],[0,-1,0],steel);
        for(const [y0,y1] of [[16.4,27],[29,top-3]])for(const s of [-1,1]){const a=[b.z-s*zi,y0],c=[b.z+s*zi,y1],w=.55;for(const f of [-1,1])B.quad([x+f*.4,a[1],a[0]],[x+f*.4,a[1]+w*2,a[0]],[x+f*.4,c[1],c[0]],[x+f*.4,c[1]-w*2,c[0]],[f,0,0],steel)}}}
    // cables: parabola between the towers, straight-ish back stays to stone anchor blocks on the quays
    const mid=(T[0]+T[1])/2,low=D(mid)+3.2,tp=top-(bi?-.4:.2),half=(T[1]-T[0])/2,A0=b.x0+4.6,A1=b.x1-4.6;const cy=x=>{if(x>=T[0]&&x<=T[1])return low+(tp-low)*((x-mid)/half)**2;const u=x<T[0]?(x-A0)/(T[0]-A0):(A1-x)/(A1-T[1]);return 2.6+(tp-2.6)*(u*.78+u*u*.22)};
    const X=[];for(let i=0;i<=7;i++)X.push(A0+(T[0]-A0)*i/7);for(let i=1;i<=20;i++)X.push(T[0]+(T[1]-T[0])*i/20);for(let i=1;i<=7;i++)X.push(T[1]+(A1-T[1])*i/7);
    const cab={A:L.concrete,kind:K.kerb,tint:bi?[.42,.5,.54]:[.5,.46,.4]},r=.27;
    for(const s of [-1,1]){const z=b.z+s*cz;for(let i=0;i<X.length-1;i++){const x=X[i],q=X[i+1],y=cy(x),v=cy(q);for(const [ay,az,by,bz,n] of [[r,0,0,r,[0,.7,.7]],[0,r,-r,0,[0,-.7,.7]],[-r,0,0,-r,[0,-.7,-.7]],[0,-r,r,0,[0,.7,-.7]]])B.quad([x,y+ay,z+az],[x,y+by,z+bz],[q,v+by,z+bz],[q,v+ay,z+az],n,cab);bulbs.push(x,y+.5,z,(x+q)/2,(y+v)/2+.4,z)}
      for(let x=b.x0+9;x<b.x1-8;x+=3.8){if(Math.min(Math.abs(x-T[0]),Math.abs(x-T[1]))<hxT+.6)continue;const y0=D(x)+CURB,y1=cy(x);if(y1-y0<1.2)continue;const w=.055,zh=b.z+s*(HW+.2);for(const [ax,az,n] of [[w,0,[0,0,1]],[w,0,[0,0,-1]],[0,w,[1,0,0]],[0,w,[-1,0,0]]])B.quad([x-ax,y0,zh-az],[x+ax,y0,zh+az],[x+ax,y1,z+az],[x-ax,y1,z-az],n,cab)}
      for(const x of [b.x0+5.4,b.x1-6]){B.box(x-1.7,x+1.7,-1,3.1,z-1.1,z+1.5,STONE);B.box(x-1.9,x+1.9,3.1,3.5,z-1.3,z+1.7,TRIM);col({x,z:z+.2,hx:1.8,hz:1.4,y0:-2,y1:3.5,tag:'bridge'})}}
  });return bulbs}
