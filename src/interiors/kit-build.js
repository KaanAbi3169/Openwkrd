// Turns a recorded Ctx (kit-api.js) into meshes: wall/floor shells with openings, baked light + AO, doors, windows, text.
import * as THREE from 'three';
import {Mesher,rgb,mul} from './kit-api.js';
import {LAYER,TILE,TINT,GLOSS,matSolid,matGlass,matShade,matText,matWindow} from './kit-mats.js';
const PI=Math.PI,T=.1; // half wall thickness
let M=null;export const materials=()=>M||(M={solid:matSolid(),glass:matGlass(),shade:matShade(),win:matWindow()});
const SIDE={s:{ax:'x',n:[0,1]},n:{ax:'x',n:[0,-1]},w:{ax:'z',n:[1,0]},e:{ax:'z',n:[-1,0]}};
const line=(r,k)=>k==='s'?r.z-r.d/2:k==='n'?r.z+r.d/2:k==='w'?r.x-r.w/2:r.x+r.w/2;

/** choose axis + adjoining rooms for every opening */
function resolve(c){for(const o of c.openings){o.sides=[];const probe=o.y+o.h*.5;for(const r of c.rooms){if(probe<r.y||probe>r.y+r.h)continue;for(const k in SIDE){if((r.noWall||[]).includes(k))continue;const ax=SIDE[k].ax;if(o.axis&&o.axis!==ax)continue;const L=line(r,k),a=ax==='x'?o.x:o.z,b=ax==='x'?o.z:o.x,m=ax==='x'?r.x:r.z,h=(ax==='x'?r.w:r.d)/2;if(Math.abs(b-L)<.16&&a>m-h-.01&&a<m+h+.01)o.sides.push({r,k})}}
  if(!o.sides.length){console.warn('[kit '+c.b.kind+'] opening is not on a wall',o.t,o.x,o.z);o.bad=true;continue}o.axis=o.axis||SIDE[o.sides[0].k].ax;o.sides=o.sides.filter(s=>SIDE[s.k].ax===o.axis);const s=o.sides[0],L=line(s.r,s.k);if(o.axis==='x')o.z=L;else o.x=L}}
function breaks(a,b,step,extra=[]){const l=[a,b,...extra.filter(v=>v>a+.001&&v<b-.001)];if(b-a>1.4)l.push(a+.14,a+.5,b-.14,b-.5);l.sort((x,y)=>x-y);const o=[l[0]];for(let i=1;i<l.length;i++){const p=o[o.length-1],q=l[i];if(q-p<.004)continue;const n=Math.ceil((q-p)/step-.001);for(let k=1;k<=n;k++)o.push(p+(q-p)*k/n)}return o}
const aoE=d=>1-.42*Math.exp(-Math.max(0,d)/.33);
const boxC=(x,z,hx,hz,y0,y1)=>({x,z,hx,hz,y0,y1,yaw:0,tag:'interior'});

function shell(c){const m=c.M,quad=(P,n,col,uv,L,g,ao)=>c._q(m,P[0],P[1],P[2],P[3],n,col,uv,L,g,0,ao);
  for(const r of c.rooms){const x0=r.x-r.w/2,x1=r.x+r.w/2,z0=r.z-r.d/2,z1=r.z+r.d/2,y0=r.y,y1=r.y+r.h,nw=r.noWall||[];
    const step=r.w*r.d>420?1.6:r.w*r.d>160?1.1:.8,HF=c.holes.filter(h=>y0>0&&Math.abs(h.y-y0)<.3),HC=c.holes.filter(h=>Math.abs(h.y-y1)<.6);
    for(const [mat,color,y,up,H] of [[r.floor,r.floorColor,y0,1,HF],[r.ceil,r.ceilColor,y1,-1,HC]]){if(up<0&&r.noCeil)continue;const L=LAYER[mat]||0,ts=1/TILE[L],g=up>0?(r.gloss??GLOSS[mat]??0):0,col=rgb(color||(mat==='plain'?'#e8e5dc':TINT[mat]||'#cccccc'));
      const X=breaks(x0,x1,step,H.flatMap(h=>[h.x-h.w/2,h.x+h.w/2])),Z=breaks(z0,z1,step,H.flatMap(h=>[h.z-h.d/2,h.z+h.d/2])),id=[];
      for(const z of Z)for(const x of X){const a=(nw.includes('w')?1:aoE(x-x0-T))*(nw.includes('e')?1:aoE(x1-T-x))*(nw.includes('s')?1:aoE(z-z0-T))*(nw.includes('n')?1:aoE(z1-T-z));id.push(m.v(x,y,z,0,up,0,col,x*ts,z*ts,L,g,0,a))}
      for(let j=0;j<Z.length-1;j++)for(let i=0;i<X.length-1;i++){const cx=(X[i]+X[i+1])/2,cz=(Z[j]+Z[j+1])/2;if(H.some(h=>Math.abs(cx-h.x)<h.w/2&&Math.abs(cz-h.z)<h.d/2))continue;const a=id[j*X.length+i],b=a+1,d=a+X.length,e=d+1;if(up>0){m.t(a,d,e);m.t(a,e,b)}else{m.t(a,e,d);m.t(a,b,e)}}}
    for(const k in SIDE){if(nw.includes(k))continue;const S=SIDE[k],xAx=S.ax==='x',L0=line(r,k),nn=xAx?S.n[1]:S.n[0],pl=L0+nn*T,a0=xAx?x0:z0,a1=xAx?x1:z1,i0=a0+(nw.includes(xAx?'w':'s')?0:T),i1=a1-(nw.includes(xAx?'e':'n')?0:T);
      const O=c.openings.filter(o=>!o.bad&&o.sides.some(s=>s.r===r&&s.k===k)).map(o=>{const q=xAx?o.x:o.z;return{o,a:q-o.w/2,b:q+o.w/2,y0:o.y,y1:o.y+o.h}});
      const sk=r.skirt===false?0:.11,wa=r.wains,A=breaks(i0,i1,step,O.flatMap(o=>[o.a,o.b])),Y=breaks(y0,y1,1,[y0+sk,...(wa?[y0+wa.h,y0+wa.h+.06]:[]),...O.flatMap(o=>[o.y0,o.y1])]);
      const mat=r['wall_'+k]||r.wall,L=LAYER[mat]||0,ts=1/TILE[L],g=(GLOSS[mat]||0)*.7,col=rgb(r['color_'+k]||(!r['wall_'+k]&&r.wallColor)||TINT[mat]||'#dddddd'),skc=rgb(r.skirt||'#3a2a20'),wL=wa?LAYER[wa.mat||'woodpanel']:0,wc=wa?rgb(wa.color||TINT[wa.mat||'woodpanel']):null;
      const V=(u,v,w)=>xAx?[u,v,w]:[w,v,u],fw=k==='s'||k==='e';
      for(let i=0;i<A.length-1;i++)for(let j=0;j<Y.length-1;j++){const u0=A[i],u1=A[i+1],v0=Y[j],v1=Y[j+1],cu=(u0+u1)/2,cv=(v0+v1)/2;if(O.some(o=>cu>o.a&&cu<o.b&&cv>o.y0&&cv<o.y1))continue;
        let q=col,l=L,s=ts,gg=g,off=0;if(sk&&cv<y0+sk){q=skc;l=0;s=1;gg=.2;off=.012}else if(wa&&cv<y0+wa.h){q=wc;l=wL;s=1/TILE[wL];gg=(GLOSS[wa.mat||'woodpanel']||0)*.7}else if(wa&&cv<y0+wa.h+.06){q=mul(wc,1.3);l=0;gg=.2;off=.02}
        const w=pl+nn*off,f=(u,v)=>aoE(u-i0)*aoE(i1-u)*aoE(v-y0)*(r.noCeil?1:aoE((y1-v)*1.3)),a=fw?u0:u1,b=fw?u1:u0;
        quad([V(a,v0,w),V(b,v0,w),V(b,v1,w),V(a,v1,w)],[S.n[0],0,S.n[1]],q,[a*s,v0*s,b*s,v1*s],l,gg,[f(a,v0),f(b,v0),f(b,v1),f(a,v1)])}
      for(const {o,a,b,y0:v0,y1:v1} of O){const col2=rgb(o.t==='win'?o.frame:o.style==='open'||o.style==='none'?(o.frameColor||r.wallColor||TINT[mat]):o.style==='vault'?'#7d858d':o.frameColor||o.color),d0=L0,d1=pl;
        const face=(p,q)=>{const e=p[1].map((v,i)=>v-p[0][i]),f=p[2].map((v,i)=>v-p[0][i]);if((e[1]*f[2]-e[2]*f[1])*q[0]+(e[2]*f[0]-e[0]*f[2])*q[1]+(e[0]*f[1]-e[1]*f[0])*q[2]<0)p=[p[1],p[0],p[3],p[2]];quad(p,q,col2,[0,0,1,1],0,.1,[.8,.8,.8,.8])};
        face([V(a,v0,d0),V(a,v0,d1),V(a,v1,d1),V(a,v1,d0)],V(1,0,0));face([V(b,v0,d0),V(b,v0,d1),V(b,v1,d1),V(b,v1,d0)],V(-1,0,0));face([V(a,v1,d0),V(b,v1,d0),V(b,v1,d1),V(a,v1,d1)],[0,-1,0]);if(v0>y0+.02)face([V(a,v0,d0),V(b,v0,d0),V(b,v0,d1),V(a,v0,d1)],[0,1,0]);
        const cc=o.t==='win'?o.frame:o.trim===false||['open','none','vault'].includes(o.style)?(typeof o.trim==='string'?o.trim:null):(o.trim||mul(o.color,.6));
        if(cc){const wd=.07,bx=(u,v,w,h)=>xAx?c.box(u,v,d1+nn*.012,w,h,.03,cc,{shadow:false,gloss:.15}):c.box(d1+nn*.012,v,u,.03,h,w,cc,{shadow:false,gloss:.15});bx(a-wd/2,v0,wd,v1-v0+wd);bx(b+wd/2,v0,wd,v1-v0+wd);bx((a+b)/2,v1,b-a,wd);
          if(o.t==='win'){if(v0>y0+.1)xAx?c.box((a+b)/2,v0-.05,d1+nn*.05,b-a+.2,.05,.16,cc,{shadow:false}):c.box(d1+nn*.05,v0-.05,(a+b)/2,.16,.05,b-a+.2,cc,{shadow:false});
            const n=Math.max(1,Math.round((b-a)/1.1));const mb=(u,v,w,h)=>xAx?c.box(u,v,L0+nn*.03,w,h,.04,cc,{shadow:false}):c.box(L0+nn*.03,v,u,.04,h,w,cc,{shadow:false});if(!o.plain){for(let i=0;i<=n;i++)mb(a+.02+(b-a-.04)*i/n,v0,.04,v1-v0);for(const v of [v0,v1-.04,...(v1-v0>1.2&&!o.glass?[v0+(v1-v0)*.55]:[])])mb((a+b)/2,v,b-a,.04)}
            if(o.curtain){const X=(a+b)/2;for(const s of [-1,1]){const u=X+s*((b-a)/2+.05);c.at(xAx?u:d1+nn*.1,xAx?d1+nn*.1:u,xAx?(nn>0?0:PI):nn*PI/2,()=>c.curtain(0,0,0,{w:.42,h:v1-Math.max(y0+.05,v0-.35)+.12,y:Math.max(y0+.05,v0-.35),color:o.curtain}))}}}}}
      const seg=(u0,u1,ya=y0,yb=y1)=>{if(u1-u0>.02)c.colliders.push(xAx?boxC((u0+u1)/2,L0,(u1-u0)/2,T,ya,yb):boxC(L0,(u0+u1)/2,T,(u1-u0)/2,ya,yb))};
      let p=a0-T;for(const o of O.filter(o=>o.o.t==='door').sort((q,w)=>q.a-w.a)){seg(p,o.a);p=o.b;if(y1-o.y1>.05)seg(o.a,o.b,o.y1,y1)}seg(p,a1+T)}
    const slab=(ya,yb,H)=>{let R=[[x0,z0,x1,z1]];for(const h of H){const a=h.x-h.w/2,b=h.x+h.w/2,e=h.z-h.d/2,f=h.z+h.d/2;R=R.flatMap(([p,q,s,t])=>{const a2=Math.max(a,p),b2=Math.min(b,s),e2=Math.max(e,q),f2=Math.min(f,t);if(a2>=b2||e2>=f2)return[[p,q,s,t]];return[[p,q,a2,t],[b2,q,s,t],[a2,q,b2,e2],[a2,f2,b2,t]].filter(r=>r[2]-r[0]>.01&&r[3]-r[1]>.01)})}for(const [p,q,s,t] of R)c.colliders.push(boxC((p+s)/2,(q+t)/2,(s-p)/2,(t-q)/2,ya,yb))};
    if(r.y>.05)slab(r.y-.25,r.y,HF);if(!r.noCeil)slab(y1+.02,y1+.27,HC)}}

const roomAt=(c,x,y,z)=>{for(const r of c.rooms)if(Math.abs(x-r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2&&y>=r.y-.2&&y<=r.y+r.h+.2)return r.i;return -1};
function fixtures(c){for(const r of c.rooms){if(r.dark||c.lights.some(l=>l.fixture!=='none'&&roomAt(c,l.x,l.y??l.ly+1,l.z)===r.i))continue;const nx=Math.max(1,Math.round(r.w/4.6)),nz=Math.max(1,Math.round(r.d/4.6));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)c.lights.push({x:r.x-r.w/2+r.w*(i+.5)/nx,y:null,z:r.z-r.d/2+r.d*(j+.5)/nz,ly:r.y,c:rgb('#fff1dc'),r:6.5,int:1,fixture:'panel',yaw:0})}
  for(const l of c.lights){const r=c.rooms[roomAt(c,l.x,l.y??l.ly+1,l.z)];if(l.y==null)l.y=r?r.y+r.h-.12:l.ly+2.9;const f=l.fixture,top=r?r.y+r.h:l.y+.12,o={yaw:l.yaw||0,shadow:false},E={...o,emis:1},col=l.c.map(v=>Math.min(1,v*1.05));
    if(f==='panel'){c.box(l.x,top-.05,l.z,.66,.05,.66,'#d5d7d8',{...o,skip:'t'});c.box(l.x,top-.06,l.z,.56,.02,.56,col,E);l.y=top-.25}
    else if(f==='tube'){c.box(l.x,top-.07,l.z,.2,.07,1.3,'#cfd2d4',{...o,skip:'t'});for(const s of [-.05,.05])c.box(l.x+s*Math.cos(o.yaw),top-.1,l.z-s*Math.sin(o.yaw),.04,.04,1.2,col,E);l.y=top-.3}
    else if(f==='pendant'){const h=l.drop||.8,R=l.size||.24;c.cyl(l.x,top-h,l.z,.012,h,'#1b1b1d',{seg:5,shadow:false});c.cyl(l.x,top-h-.2,l.z,R,.22,l.shade||'#23262b',{r2:.05,seg:12,open:true,shadow:false});c.cyl(l.x,top-h-.195,l.z,R*.93,.02,col,{seg:12,emis:1,shadow:false});l.y=top-h-.35}
    else if(f==='bulb'){c.cyl(l.x,top-.45,l.z,.01,.45,'#1b1b1d',{seg:4,shadow:false});c.ball(l.x,top-.5,l.z,.06,col,{seg:7,emis:1});l.y=top-.6}
    else if(f==='spot'){c.cyl(l.x,top-.18,l.z,.055,.18,'#1d1f23',{seg:8,shadow:false});c.cyl(l.x,top-.19,l.z,.045,.015,col,{seg:8,emis:1,shadow:false});l.y=top-.25}
    else if(f==='chandelier'){const k=l.size||1;c.prop('chandelier',l.x,l.z,0,{y:top-.95*k,collide:false,shadow:false,scale:k});for(let i=0;i<4;i++){const a=i*PI/2+.4;c.ball(l.x+Math.sin(a)*.44*k,top-.5*k,l.z+Math.cos(a)*.44*k,.055*k,col,{seg:6,emis:1})}l.y=top-1.1*k}}}

/** returns f(x,y,z,nx,ny,nz,ao) -> [r,g,b,day] */
function bakery(c){const n=c.rooms.length,vis=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:.05));
  for(const o of c.openings)if(!o.bad&&o.sides.length>1){const a=o.sides[0].r.i,b=o.sides[1].r.i,k=o.style==='open'||o.style==='none'?Math.min(.85,.25+o.w*.16):o.t==='win'?.55:o.style==='bars'?.6:o.glass?.35:.1;vis[a][b]=vis[b][a]=Math.max(k,vis[a][b])}
  for(const a of c.rooms)for(const b of c.rooms)if(a.i<b.i&&((a.noWall||[]).length||(b.noWall||[]).length||c.holes.some(h=>Math.abs(h.y-b.y)<.3||Math.abs(h.y-a.y)<.3))&&Math.abs(a.x-b.x)<=(a.w+b.w)/2+.1&&Math.abs(a.z-b.z)<=(a.d+b.d)/2+.1)vis[a.i][b.i]=vis[b.i][a.i]=Math.max(.7,vis[a.i][b.i]);
  const Lt=c.lights.map(l=>({...l,room:roomAt(c,l.x,l.y,l.z)})),W=c.openings.filter(o=>!o.bad&&(o.t==='win'&&!o.glass||o.ent&&o.glass!==false)).map(o=>{const s=o.sides[0],N=SIDE[s.k].n;return{x:o.x+N[0]*.1,y:o.y+o.h*.55,z:o.z+N[1]*.1,nx:N[0],nz:N[1],a:Math.sqrt(o.w*o.h)*(o.ent?.6:1),room:s.r.i}});
  const amb=c.rooms.map(r=>{const A=2*(r.w*r.d+r.w*r.h+r.d*r.h),q=[0,0,0,0];for(const l of Lt){const v=l.room<0?0:vis[l.room][r.i];if(v<.08)continue;const e=l.int*v*l.r*l.r*.42/A;for(let k=0;k<3;k++)q[k]+=l.c[k]*e}for(const w of W)q[3]+=vis[w.room][r.i]*w.a*w.a*3.2/A;for(let k=0;k<3;k++)q[k]=Math.min(.5,q[k]);q[3]=Math.min(.45,q[3]);return q}),out=[0,0,0,0];
  return(x,y,z,nx,ny,nz,ao)=>{let ri=roomAt(c,x+nx*.14,y+ny*.14,z+nz*.14);if(ri<0)ri=roomAt(c,x,y,z);const r=c.rooms[ri],a=ri>=0?amb[ri]:amb[0]||out,h=.82+.18*ny;for(let k=0;k<4;k++)out[k]=a[k]*h;
    for(const l of Lt){const dx=l.x-x,dy=l.y-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz,R=l.r*l.r;if(d2>=R)continue;const v=l.room<0||ri<0?1:vis[l.room][ri],d=Math.sqrt(d2)||.01,t=1-d2/R,s=v*l.int*t*t*1.15*(.16+.84*Math.max(0,(dx*nx+dy*ny+dz*nz)/d))/(1+d2*.045);out[0]+=l.c[0]*s;out[1]+=l.c[1]*s;out[2]+=l.c[2]*s}
    for(const w of W){const v=ri<0?1:vis[w.room][ri];if(v<.08)continue;const dx=w.x-x,dy=w.y-y,dz=w.z-z,d=Math.hypot(dx,dy,dz)||.01,R=3.5+w.a*2.6;if(d>R)continue;const t=1-d*d/(R*R),em=Math.max(0,-(dx*w.nx+dz*w.nz)/d);out[3]+=v*t*t*em*(.12+.88*Math.max(0,(dx*nx+dy*ny+dz*nz)/d))*Math.min(1.5,w.a)*.85}
    const q=ao*(r?.dim??1);for(let k=0;k<4;k++)out[k]*=q;return out}}
const enc=v=>{v=Math.sqrt(Math.max(0,v)/4)*255;return v>255?255:v};
function geom(m,bake,ox=0,oy=0,oz=0,yaw=0){const n=m.n,g=new THREE.BufferGeometry(),lit=new Uint8Array(n*4),mt=new Uint8Array(n*4),co=new Uint8Array(n*4),no=new Int8Array(n*4),c=Math.cos(yaw),s=Math.sin(yaw);
  for(let i=0;i<n;i++){const a=i*3,b=i*4,x=m.p[a],y=m.p[a+1],z=m.p[a+2],nx=m.nr[a],ny=m.nr[a+1],nz=m.nr[a+2],l=bake(x*c+z*s+ox,y+oy,-x*s+z*c+oz,nx*c+nz*s,ny,-nx*s+nz*c,m.m[b+3]);for(let k=0;k<4;k++)lit[b+k]=enc(l[k]);mt[b]=m.m[b];mt[b+1]=Math.min(1,m.m[b+1])*255;mt[b+2]=Math.min(1,m.m[b+2])*255;for(let k=0;k<3;k++)co[b+k]=Math.min(1,Math.sqrt(Math.max(0,m.c[a+k])))*255;no[b]=nx*127;no[b+1]=ny*127;no[b+2]=nz*127}
  const A=(k,a,q,nrm)=>g.setAttribute(k,new THREE.BufferAttribute(a,q,nrm));A('position',m.p.slice(0,n*3),3);A('normal',no,4,true);A('uv',m.u.slice(0,n*2),2);A('aLit',lit,4,true);A('aMat',mt,4,true);A('aCol',co,4,true);
  g.setIndex(new THREE.BufferAttribute(n<65536?new Uint16Array(m.idx.subarray(0,m.ni)):m.idx.slice(0,m.ni),1));g.computeBoundingSphere();return g}

/* ---- doors ---- */
function doorParts(c,o){const w=o.w,h=o.h,parts=[],yaw=o.axis==='x'?0:PI/2,col=o.color,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const mk=(x,z,fn,meta)=>{const m=c.mesh('door',o.x+x*cs+z*sn,o.z-x*sn+z*cs,yaw,fn,{y:o.y});m.userData={yaw,...meta};parts.push(m);return m};
  const leaf=(W,dir)=>k=>{const cx=dir*W/2;
    if(o.style==='bars'){const n=Math.round(W/.12);for(let i=0;i<=n;i++)k.cyl(dir*i*W/n,.02,0,.014,h-.04,'#50555c',{seg:6,shadow:false,gloss:.6});for(const y of [.05,h*.45,h-.09])k.box(cx,y,0,W,.05,.04,'#474c53',{shadow:false,gloss:.5});k.box(dir*(W-.1),h*.43,0,.16,.22,.07,'#33373d',{shadow:false});return}
    const mat=o.mat||(o.style==='slide'?'metal':'woodpanel');
    if(o.glass||o.ent&&o.glass!==false){for(const s of [0,1])k.box(dir*(s?W-.05:.05),.01,0,.1,h-.02,.05,col,{shadow:false,gloss:.3});k.box(cx,.01,0,W-.2,.28,.05,col,{shadow:false,gloss:.3});k.box(cx,h-.13,0,W-.2,.12,.05,col,{shadow:false,gloss:.3})}
    else{k.box(cx,.01,0,W-.012,h-.02,.045,col,{mat,shadow:false,gloss:.25});if(mat==='woodpanel')for(const [y,hh] of [[.15,h*.36],[h*.5,h*.4]])for(const s of [-1,1])k.box(cx,y,s*.024,W*.66,hh,.012,col,{shadow:false,gloss:.3})}
    for(const s of [-1,1]){k.box(dir*(W-.09),1,s*.045,.03,.16,.02,'#c8ccd1',{shadow:false,gloss:.9});k.box(dir*(W-.13),1.06,s*.065,.12,.022,.022,'#c8ccd1',{shadow:false,gloss:.9})}};
  if(o.style==='vault'){const R=Math.min(w,h)/2-.12,cy=h/2; // static steel ring + round door hinged on the -x side; outside (lobby) is local -z
    c.at(o.x,o.z,yaw,()=>{const N=24,K=c.M,q=c.T,st=rgb('#8f979f');const pt=(a,rr,z)=>{const X=Math.sin(a)*rr,Y=cy+Math.cos(a)*rr;return[q.x+X*q.c+z*q.s,q.y+Y,q.z-X*q.s+z*q.c]},sq=(a,z)=>pt(a,(w/2)/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a))),z);
      for(let i=0;i<N;i++){const a=i/N*PI*2,b=(i+1)/N*PI*2;for(const s of [-1,1]){const z=s*.16,p=[pt(a,R,z),pt(b,R,z),sq(b,z),sq(a,z)];c._q(K,...(s>0?[p[1],p[0],p[3],p[2]]:p),[s*q.s,0,s*q.c],st,[0,0,.4,.4],LAYER.metal,.7,0,[.75,.75,1,1])}
        const am=(a+b)/2,nx=-Math.sin(am);c._q(K,pt(b,R,-.16),pt(a,R,-.16),pt(a,R,.16),pt(b,R,.16),[nx*q.c,-Math.cos(am),-nx*q.s],rgb('#c9b06a'),[0,0,.3,.3],LAYER.metal,.9,0,[.9,.9,.9,.9])}
      for(let i=0;i<12;i++){const a=i/12*PI*2;for(const s of [-1,1])c.cyl(Math.sin(a)*(R+.09),cy+Math.cos(a)*(R+.09),s>0?.16:-.2,.035,.04,'#d5d9de',{axis:'z',seg:6,shadow:false,gloss:.9})}},o.y);
    const X=R+.05,d=mk(-X,0,k=>{k.cyl(X,cy,-.2,R-.01,.36,'#a9b1b9',{axis:'z',seg:28,mat:'metal',gloss:.9,shadow:false});k.cyl(X,cy,-.26,R*.8,.06,'#8b939c',{axis:'z',seg:28,mat:'metal',gloss:.8,shadow:false});k.cyl(X,cy,-.3,R*.42,.05,'#c7a552',{axis:'z',seg:22,mat:'metal',gloss:1,shadow:false});k.cyl(X,cy,.16,R*.72,.05,'#c7ccd2',{axis:'z',seg:22,mat:'metal',gloss:.8,shadow:false});
      for(let i=0;i<8;i++){const a=i/8*PI*2;k.cyl(X+Math.sin(a)*R*.62,cy+Math.cos(a)*R*.62,.2,.07,.1,'#dde1e6',{axis:'z',seg:9,gloss:1,shadow:false});k.cyl(X+Math.sin(a)*R*.9,cy+Math.cos(a)*R*.9,-.215,.04,.03,'#dfe3e8',{axis:'z',seg:7,gloss:1,shadow:false})}
      for(const y of [-.75,.5])k.box(.02,cy+y,-.1,.2,.24,.36,'#6f767e',{shadow:false,gloss:.7})},{hang:'vault',dir:1,W:w});
    const wh=c.mesh('wheel',0,0,0,k=>{for(let i=0;i<5;i++){const a=i/5*PI*2;for(let j=0;j<6;j++){const t=.05+j*.06;k.box(Math.sin(a)*t,Math.cos(a)*t-.02,0,.045,.045,.045,'#d9dee4',{shadow:false,gloss:1})}k.ball(Math.sin(a)*.42,Math.cos(a)*.42,0,.05,'#30343a',{seg:7,gloss:.8})}k.cyl(0,0,-.04,.08,.12,'#d9dee4',{axis:'z',seg:12,gloss:1,shadow:false})});
    const p=c.parts[c.parts.length-1];p.parent=d;p.bakeAt=[o.x-.5*sn,o.y+cy,o.z-.5*cs,yaw];p.local=[X,cy,-.36];wh.userData={hang:'wheel'};parts.push(wh);return parts}
  const hang=o.style==='slide'?'slide':'swing';if(w>1.55){mk(-w/2,0,leaf(w/2,1),{hang,dir:1,W:w/2});mk(w/2,0,leaf(w/2,-1),{hang,dir:-1,W:w/2})}else mk(-w/2,0,leaf(w,1),{hang,dir:1,W:w});return parts}

/** Build everything in LOCAL space; the caller positions group. */
export function build(c){if(!c.rooms.length)c.room({x:0,z:4,w:8,d:8});if(!c.ent)c.entrance(0,0);resolve(c);for(const o of c.openings)o.parts=!o.bad&&o.t==='door'&&o.style!=='open'&&o.style!=='none'?doorParts(c,o):[];
  fixtures(c);const mt=materials(),g=new THREE.Group(),disp=[],bake=bakery(c);g.name='interior:'+c.b.kind;shell(c);
  for(const o of c.openings)if(o.t==='win'&&o.glass&&!o.bad)o.axis==='x'?c.glass(o.x,o.y,o.z,o.w,o.h,.02,{alpha:.1}):c.glass(o.x,o.y,o.z,.02,o.h,o.w,{alpha:.1});
  const add=(geo,mat,ro,name)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.renderOrder=ro;g.add(m);disp.push(geo);return m};
  add(geom(c.M,bake),mt.solid,0,'static');let tris=c.M.ni/3;
  const P=[],N=[],UV=[],AW=[],I=[];for(const o of c.openings){if(o.bad||!(o.ent||o.t==='win'&&!o.glass))continue;const s=o.sides[0],n=SIDE[s.k].n,x=o.axis==='x',m=x?o.x:o.z,a=m-o.w/2,b=m+o.w/2,q=(x?o.z:o.x)-(x?n[1]:n[0])*(o.ent?.06:0),V=(u,v)=>x?[u,v,q]:[q,v,u],f=s.k==='s'||s.k==='e'?[a,b]:[b,a],i=P.length/3,h0=o.y,h1=o.y+o.h;
    P.push(...V(f[0],h0),...V(f[1],h0),...V(f[1],h1),...V(f[0],h1));const vi={street:0,skyline:1,sea:2,yard:3}[o.view||'street']||0;for(let k=0;k<4;k++){N.push(n[0],0,n[1]);AW.push(-n[0],-n[1],vi,o.level||0)}UV.push(0,0,1,0,1,1,0,1);I.push(i,i+1,i+2,i,i+2,i+3)}
  const F=(a,n)=>new THREE.Float32BufferAttribute(a,n);
  if(I.length){const q=new THREE.BufferGeometry();q.setAttribute('position',F(P,3));q.setAttribute('normal',F(N,3));q.setAttribute('uv',F(UV,2));q.setAttribute('aW',F(AW,4));q.setIndex(I);add(q,mt.win,0,'windows')}
  if(c.glassM.ni){add(geom(c.glassM,bake),mt.glass,3,'glass');tris+=c.glassM.ni/3}
  if(c.shadows.length){const sp=[],su=[],ss=[],si=[];for(const [x,y,z,w,d,yaw,k] of c.shadows){const cs=Math.cos(yaw),sn=Math.sin(yaw),bl=.24,hx=w/2+bl-.05,hz=d/2+bl-.05,i=sp.length/3;for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){sp.push(x+u*hx*cs+v*hz*sn,y+.012,z-u*hx*sn+v*hz*cs);su.push(u*hx,v*hz);ss.push(hx-bl,hz-bl,bl,k)}si.push(i,i+1,i+2,i,i+2,i+3)}
    const q=new THREE.BufferGeometry();q.setAttribute('position',F(sp,3));q.setAttribute('uv',F(su,2));q.setAttribute('aS',F(ss,4));q.setIndex(si);add(q,mt.shade,1,'shade');tris+=si.length/3}
  if(c.txt.q.length){const tm=new Mesher();for(const q of c.txt.q){const hw=q.w/2,hh=q.h/2,V=(u,v)=>[q.x+u*q.c,q.y+v,q.z-u*q.s];c._q(tm,V(-hw,-hh),V(hw,-hh),V(hw,hh),V(-hw,hh),[q.s,0,q.c],[1,1,1],[q.r[0],q.r[3],q.r[2],q.r[1]],0,0,q.e,[1,1,1,1])}
    const tx=new THREE.CanvasTexture(c.txt.cv);tx.flipY=false;tx.premultiplyAlpha=true;tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;const m=matText(tx);add(geom(tm,bake),m,0,'text');disp.push(tx,m);tris+=tm.ni/3}
  for(const p of c.parts){const b=p.bakeAt,geo=b?geom(p.m,bake,b[0],b[1],b[2],b[3]):geom(p.m,bake,p.x,p.y,p.z,p.yaw);p.mesh.geometry=geo;p.mesh.material=mt.solid;disp.push(geo);tris+=p.m.ni/3;if(p.parent){p.mesh.position.set(...p.local);p.parent.add(p.mesh)}else{p.mesh.position.set(p.x,p.y,p.z);p.mesh.rotation.y=p.yaw;g.add(p.mesh)}}
  return{group:g,lights:c.lights.filter(l=>l.int>=.5).map(l=>({x:l.x,y:l.y,z:l.z,c:l.c,r:l.r,int:l.int})),tris,doors:c.openings.filter(o=>o.parts.length),dispose(){for(const d of disp)d.dispose();g.removeFromParent()}}}
