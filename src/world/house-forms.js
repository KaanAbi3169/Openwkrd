// Detached houses of the suburbs, villages and farms: six kinds of house with their own roof, porch, bays, dormers and chimneys.
// houseSpec picks form and paint (deterministic), houseRoof builds what is always drawn, houseDetail what is seen from close by.
// Frame of everything here: centre of the building, x = right seen from the house, z = towards the street.
import {W,F,T} from './building-mat.js';import {bay,chair,dormer} from './building-parts.js';
const {min,max,round,abs,cos,sin,PI}=Math;
const PAINT=[['#efece3','#f6f3ea'],['#efece3','#3c4a45'],['#cfd6d8','#f6f3ea'],['#93a6b3','#f3f0e7'],['#8f9f88','#f3f0e7'],['#e0d3a8','#f8f5ec'],['#6d7f8d','#efece3'],['#b8a98f','#f4f1e8'],['#66776a','#e9e4d4'],['#a3604c','#f1ede2'],['#56636f','#e7e4da'],['#d9c1a9','#f6f3ea'],['#c5cdb8','#f6f3ea']];
const BRICK=['#c39a8a','#b38473','#cbb09c','#a98476'],SHINGLE=['#66696c','#5a5450','#77675a','#83827d','#74504a','#5d6a64','#4d5359'],DOOR=['#7c2a24','#24405c','#2f4a3a','#2a2c2e','#8a6a2c','#4b2f45','#6d4a30'];
export const PORCH=1.95;   // depth of a covered porch

/** form, paint and volumes of a house; w,h = size of the plot building, D = depth */
export function houseSpec(b,s,R){const w=b.w,D=b.d,fh=b.fh,home=!s.shop,one=b.floors<2;
  const f=s.form=!home?R.pick(['colonial','square','cottage']):one?R.pick(['ranch','ranch','cottage']):w<11?R.pick(['cottage','square','square','colonial','gambrel']):R.pick(['colonial','colonial','cross','cross','cross','square','gambrel','gambrel','ranch','cottage']);
  const brick=R.chance(f==='colonial'||f==='ranch'?.36:.16),half=!brick&&R.chance(.22),p=R.pick(PAINT);
  s.wal=brick?W.brick:R.chance(.13)?W.stucco:W.clap;s.col=brick?R.pick(BRICK):p[0];s.trim=brick?'#f3efe4':p[1];
  if(half){s.gwal=W.brick;s.gcol=R.pick(BRICK)}
  s.win=F.house;if(!s.shop)s.g=F.house;s.bay=3;s.tile=W.slate;s.tc=R.pick(SHINGLE);s.roof=f;s.roofW=W.slate;s.roofC2=s.tc;s.dormW=W.plain;s.doorC=R.pick(DOOR);
  s.gab=brick?{w:R.chance(.5)?W.clap:W.brick,c:null}:{w:f==='cross'||R.chance(.3)?W.slate:s.wal,c:s.col};if(s.gab.c===null)s.gab.c=s.gab.w===W.brick?s.col:'#efece3';
  s.garage=home&&w>11.5;s.fenceT=!home?0:R.pick([0,0,1,1,2]);s.chim=R.pick([-1,-1,1]);s.pick=R.int(0,5);
  const y1=f==='ranch'||f==='gambrel'?fh:b.floors*fh,mw=s.garage?w-3.6:w,mx=s.garage?-1.8:0;
  s.rise=f==='colonial'?min(3.9,D/2*.72):f==='square'?min(mw,D)/2*.6:f==='ranch'?D/2*.4:f==='cottage'?min(4.4,mw/2*.74):f==='cross'?min(3.8,D/2*.68):2.75+(D/2-1.25)*.44;
  s.vols=[{x:mx,z:0,w:mw,d:D,y0:0,y1}];b.h=y1;   // real height of the walls: far skyline, sun map and neighbours read it
  if(s.garage)s.vols.push({x:w/2-1.8,z:D/2-.6-3.2,w:3.6,d:min(6.4,D-1.2),y0:0,y1:2.75,gar:true});
  const left=mx-mw/2;   // the wing or bay stands on the side without the garage
  if(f==='cross'&&-left>5.4){const ww=min(4.5,-left-1.25);s.wing={x0:left+.02,x1:left+ww,o:1.35};s.vols.push({x:left+ww/2+.01,z:D/2+.575,w:ww-.02,d:1.55,y0:0,y1,wing:true,front:true})}
  else if((f==='colonial'||f==='ranch'||f==='square')&&home&&-left>4.6&&R.chance(f==='ranch'?.7:.4)){const c=(left-1.05)/2;s.bayAt=[max(left+.35,c-1.55),min(-1.15,c+1.55)]}
  const r=mx+mw/2,E=.06;
  s.porch=!home?null:f==='cross'?{x0:s.wing?s.wing.x1:left+E,x1:r-E,k:'post'}:f==='cottage'?{x0:left+E,x1:r-E,k:'pier'}:f==='square'?{x0:s.bayAt?-1.7:left+E,x1:r-E,k:s.pick%2?'pier':'post'}:f==='gambrel'?(s.pick%3?{x0:-1.75,x1:min(1.75,r-E),k:'temple'}:{x0:left+E,x1:r-E,k:'post'}):f==='colonial'?{x0:-1.75,x1:min(1.75,r-E),k:s.pick%3?'temple':'hood'}:{x0:-1.5,x1:min(r-E,3),k:'post'};
  if(s.porch&&(b.set??6)<PORCH+.9)s.porch={x0:-1.35,x1:1.35,k:'hood'};
  return s}

/* ---------------------------------------------------------------- helpers: faces given by their corners and the side they look to ---------------------------------------------------------------- */
const turn=(n,a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];return(uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2]<0};
const Q=(g,n,a,b,c,d)=>turn(n,a,b,c)?g.quad(...b,...a,...d,...c):g.quad(...a,...b,...c,...d);
const T3=(g,n,a,b,c)=>turn(n,a,b,c)?g.tri3(...b,...a,...c):g.tri3(...a,...b,...c);
const axis=ax=>ax==='x'?(u,y,t)=>[u,y,t]:(u,y,t)=>[t,y,u];
const TH=.2;   // height of the boards along the roof edge
/** saddle roof with thickness: boards along eaves and gables, closed underneath. ax = direction of the ridge; ends[0/1] = open gable at the low/high end */
export function saddle(g,s,[x0,x1,z0,z1],ax,y,h,{ea=.5,ra=.35,ends=[1,1],wall=[1,1],gab=s.gab,back=true}={}){const X=ax==='x',P=axis(ax),u0=X?x0:z0,u1=X?x1:z1,t0=X?z0:x0,t1=X?z1:x1,tm=(t0+t1)/2,m=(t1-t0)/2,k=h/m,U0=u0-(ends[0]?ra:0),U1=u1+(ends[1]?ra:0),Y=y+h+.05,ye=y-ea*k+.05;
  g.ao(1).mat(0,s.tile).col(s.tc);for(const c of[-1,1]){const e=tm+c*(m+ea);Q(g,P(0,1,c),P(U0,ye,e),P(U1,ye,e),P(U1,Y,tm),P(U0,Y,tm))}
  g.mat(0,gab.w).col(gab.c).ao(.95,1);if(wall[0])T3(g,P(-1,0,0),P(u0,y,t0),P(u0,y,t1),P(u0,y+h,tm));if(wall[1])T3(g,P(1,0,0),P(u1,y,t0),P(u1,y,t1),P(u1,y+h,tm));
  g.mat(0,W.plain).col(s.trim);for(const c of[-1,1]){const e=tm+c*(m+ea),w=tm+c*m;if(c<0&&!back)continue;g.ao(1);Q(g,P(0,0,c),P(U0,ye-TH,e),P(U1,ye-TH,e),P(U1,ye,e),P(U0,ye,e));g.ao(.5);Q(g,[0,-1,0],P(U0,ye-TH,w),P(U1,ye-TH,w),P(U1,ye-TH,e),P(U0,ye-TH,e))}
  for(const[on,U,u,q]of[[ends[0],U0,u0,-1],[ends[1],U1,u1,1]])if(on)for(const c of[-1,1]){const e=tm+c*(m+ea);g.ao(1);Q(g,P(q,0,0),P(U,ye-TH,e),P(U,Y-TH*1.15,tm),P(U,Y,tm),P(U,ye,e));g.ao(.5);Q(g,[0,-1,0],P(U,ye-TH,e),P(u,ye-TH,e),P(u,Y-TH*1.15,tm),P(U,Y-TH*1.15,tm))}g.ao(1)}
/** hipped roof with the same boards */
export function hipped(g,s,[x0,x1,z0,z1],y,h,ea=.7){const m=min(x1-x0,z1-z0)/2,k=h/m,ye=y-ea*k+.05,Y=y+h+.05,a=x0+m,b=x1-m,c=z0+m,d=z1-m,A=x0-ea,B=x1+ea,C=z0-ea,E=z1+ea;g.ao(1).mat(0,s.tile).col(s.tc);
  Q(g,[0,1,1],[A,ye,E],[B,ye,E],[b,Y,d],[a,Y,d]);Q(g,[0,1,-1],[A,ye,C],[B,ye,C],[b,Y,c],[a,Y,c]);Q(g,[1,1,0],[B,ye,C],[B,ye,E],[b,Y,d],[b,Y,c]);Q(g,[-1,1,0],[A,ye,C],[A,ye,E],[a,Y,d],[a,Y,c]);
  g.mat(0,W.plain).col(s.trim);Q(g,[0,0,1],[A,ye-TH,E],[B,ye-TH,E],[B,ye,E],[A,ye,E]);Q(g,[0,0,-1],[A,ye-TH,C],[B,ye-TH,C],[B,ye,C],[A,ye,C]);Q(g,[1,0,0],[B,ye-TH,C],[B,ye-TH,E],[B,ye,E],[B,ye,C]);Q(g,[-1,0,0],[A,ye-TH,C],[A,ye-TH,E],[A,ye,E],[A,ye,C]);
  g.ao(.5);const v=ye-TH;Q(g,[0,-1,0],[A,v,z1],[B,v,z1],[B,v,E],[A,v,E]);Q(g,[0,-1,0],[A,v,C],[B,v,C],[B,v,z0],[A,v,z0]);Q(g,[0,-1,0],[A,v,z0],[x0,v,z0],[x0,v,z1],[A,v,z1]);Q(g,[0,-1,0],[x1,v,z0],[B,v,z0],[B,v,z1],[x1,v,z1]);
  g.ao(1).col(s.tc,.8).mat(0,s.tile);for(const[p,q,r,t]of[[A,E,a,d],[B,E,b,d],[A,C,a,c],[B,C,b,c]])g.beam(p,ye+.02,q,r,Y+.02,t,.13);return{Y,k,ye}}
/** barn-shaped roof whose steep lower part holds the bedroom floor; windows in both gable ends and a long dormer to the street */
function gambrel(g,b,s,v,side,centre){const x0=v.x-v.w/2,x1=v.x+v.w/2,m=v.d/2,y=v.y1,h1=2.75,i=1.25,h2=(m-i)*.44,ra=.3,A=x0-ra,B=x1+ra,Y1=y+h1,Y2=Y1+h2;
  g.ao(1).mat(0,s.tile).col(s.tc);for(const c of[-1,1]){Q(g,[0,.4,c],[A,y-.22,c*(m+.42)],[B,y-.22,c*(m+.42)],[B,Y1,c*(m-i)],[A,Y1,c*(m-i)]);Q(g,[0,1,c*.4],[A,Y1,c*(m-i)],[B,Y1,c*(m-i)],[B,Y2+.05,0],[A,Y2+.05,0])}
  g.mat(0,W.plain).col(s.trim);for(const c of[-1,1]){const e=c*(m+.42);g.ao(1);Q(g,[0,0,c],[A,y-.42,e],[B,y-.42,e],[B,y-.22,e],[A,y-.22,e]);g.ao(.5);Q(g,[0,-1,0],[A,y-.42,c*m],[B,y-.42,c*m],[B,y-.42,e],[A,y-.42,e]);
    for(const[X,q]of[[A,-1],[B,1]]){g.ao(1);Q(g,[q,0,0],[X,y-.42,e],[X,Y1-.12,c*(m-i-.13)],[X,Y1,c*(m-i)],[X,y-.22,e]);Q(g,[q,0,0],[X,Y1-.24,c*(m-i-.1)],[X,Y2-.19,0],[X,Y2+.05,0],[X,Y1,c*(m-i)])}}
  for(const k of[1,3]){side(g,b,v,k);const e=m-i,n=max(1,round(2*e/3));g.ao(.95,1).mat(F.house,s.gab.w===W.slate?s.wal:s.gab.w).col(s.gab.c).face(-e,e,y,Y1,0,40*k,1,40*k+n,2);g.mat(0,s.gab.w===W.slate?s.wal:s.gab.w);g.tri3(-m,y,0,-e,y,0,-e,Y1,0);g.tri3(e,y,0,m,y,0,e,Y1,0);g.tri3(-e,Y1,0,e,Y1,0,0,Y2,0)}
  centre(g,b);const w=min(v.w*.36,4.4),dx=v.x,zf=m-.34,zb=m-i-.9,ya=y+.32,yb=Y1-.12,n=max(2,round(2*w/2.4));   // long dormer
  g.mat(F.house,s.wal===W.brick?W.clap:s.wal).col(s.wal===W.brick?'#efece3':s.col).ao(.9,1).face(dx-w,dx+w,ya-.3,yb,zf,7,1,7+n,2);g.mat(0,s.wal===W.brick?W.clap:s.wal);for(const c of[-1,1])Q(g,[c,0,0],[dx+c*w,ya-.3,zb],[dx+c*w,ya-.3,zf],[dx+c*w,yb,zf],[dx+c*w,yb,zb]);
  const yt=yb+.62;g.mat(0,s.tile).col(s.tc).ao(1);Q(g,[0,1,.3],[dx-w-.25,yb+.06,zf+.35],[dx+w+.25,yb+.06,zf+.35],[dx+w+.25,yt,zb-.7],[dx-w-.25,yt,zb-.7]);g.mat(0,W.plain).col(s.trim);Q(g,[0,0,1],[dx-w-.25,yb-.12,zf+.35],[dx+w+.25,yb-.12,zf+.35],[dx+w+.25,yb+.06,zf+.35],[dx-w-.25,yb+.06,zf+.35]);
  g.ao(.5);Q(g,[0,-1,0],[dx-w-.25,yb-.12,zf],[dx+w+.25,yb-.12,zf],[dx+w+.25,yb-.12,zf+.35],[dx-w-.25,yb-.12,zf+.35]);g.ao(1);for(const c of[-1,1])Q(g,[c,0,0],[dx+c*(w+.25),yb-.12,zf+.35],[dx+c*(w+.25),yt-.2,zb-.7],[dx+c*(w+.25),yt,zb-.7],[dx+c*(w+.25),yb+.06,zf+.35]);return Y2}
function chimney(g,x,z,y0,yt,w=.95,d=.62){const was=g.near;g.mat(0,W.brick).col('#ad8272').ao(.8,1).box(x-w/2,x+w/2,y0,yt+.06,z-d/2,z+d/2,15);g.near=true;g.mat(0,W.conc).col('#b9b3a6').ao(1).box(x-w/2-.08,x+w/2+.08,yt,yt+.12,z-d/2-.08,z+d/2+.08,63);g.mat(0,W.plain).col('#8a5040');for(const c of w>d?[-1,1]:[0])g.cyl(x+c*w*.22,z,.12,yt+.12,yt+.48,6);g.near=was}
/** dormers on the street slope of a roof with its ridge along x */
function dormers(g,s,v,y,h,xs,w=1.25,dh=1.3){const k=h/(v.d/2),yd=y+.55,p=w*.3,z1=v.z+v.d/2,zf=z1-(yd-y)/k,zb=z1-(yd+dh+p-y)/k-.1;for(const x of xs)dormer(g,x,yd-.1,zf,zb,w,dh,s,s.wal===W.brick?'#efece3':s.trim)}

/** walls of the front wing: plain sides, windows to the street, brick below when the house has it */
export function houseWing(g,b,s,v,side){for(const k of[0,1,3]){const L=side(g,b,v,k),e=L/2,n=k?1:max(1,round(L/2.4)),wl=k?0:F.house;g.ao(.5,.62).col('#77736b').mat(0,W.conc).face(-e,e,-.9,0);const ya=s.gwal?s.gh:0;if(ya)g.ao(.62,1).col(s.gcol).mat(wl,s.gwal).face(-e,e,0,ya,0,3,0,3+n,1);if(v.y1>ya+.1)g.ao(ya?1:.7,1).col(s.col).mat(wl,s.wal).face(-e,e,ya,v.y1,0,3,ya?1:0,3+n,round(v.y1/s.fh))}}
/** everything above the walls; always drawn. Called once per volume */
export function houseRoof(g,b,s,v,vi,side,centre){const x0=v.x-v.w/2,x1=v.x+v.w/2,z0=v.z-v.d/2,z1=v.z+v.d/2,y=v.y1,f=s.form;
  if(v.gar){g.mat(F.garage,s.wal).col(s.col).ao(.8,1);const L=side(g,b,v,0);g.face(-L/2+.35,L/2-.35,0,2.25,.03);g.near=true;g.mat(0,W.plain).col(s.trim).ao(1);for(const c of[-1,1])g.box(c*(L/2-.35)-.07,c*(L/2-.35)+.07,0,2.35,0,.08,13);g.box(-L/2+.28,L/2-.28,2.25,2.39,0,.09,61);g.near=false;centre(g,b);
    if(f==='square'||f==='ranch')hipped(g,s,[x0,x1,z0,z1],y,.95,.35);else saddle(g,s,[x0,x1,z0,z1],'z',y,1.25,{ea:.3,ra:.3,wall:[1,1]});centre(g,b);return}
  if(v.front){const h=min(s.rise-.35,v.w/2*.92),m=s.vols[0],k=s.rise/(m.d/2),zr=m.d/2-h/k-.4;   // front gable: its ridge runs back into the main roof
    const X=[x0,x1,zr,z1],w=v.w/2,xm=v.x,kk=h/w,ea=.42,ye=y-ea*kk+.05,Y=y+h+.05,zE=z1+.38,at=yy=>m.d/2+.5-(yy-(y-.5*k+.05))/k;   // z where the main slope has the height yy
    g.ao(1).mat(0,s.tile).col(s.tc);for(const c of[-1,1])Q(g,[c,1,0],[xm+c*(w+ea),ye,min(z1,at(ye))],[xm+c*(w+ea),ye,zE],[xm,Y,zE],[xm,Y,at(Y)]);
    g.mat(0,s.gab.w).col(s.gab.c).ao(.95,1).tri3(X[0],y,z1,X[1],y,z1,xm,y+h,z1);g.mat(0,W.plain).col(s.trim);
    for(const c of[-1,1]){const e=xm+c*(w+ea);g.ao(1);Q(g,[0,0,1],[e,ye-TH,zE],[xm,Y-TH*1.15,zE],[xm,Y,zE],[e,ye,zE]);Q(g,[c,0,0],[e,ye-TH,m.d/2+.4],[e,ye-TH,zE],[e,ye,zE],[e,ye,m.d/2+.4]);g.ao(.5);Q(g,[0,-1,0],[e,ye-TH,zE],[e,ye-TH,z1],[xm,Y-TH*1.15,z1],[xm,Y-TH*1.15,zE]);Q(g,[0,-1,0],[e,ye-TH,m.d/2],[e,ye-TH,zE],[xm+c*w,ye-TH,zE],[xm+c*w,ye-TH,m.d/2])}
    attic(g,xm,y+h*.34,z1,s);return}
  if(f==='gambrel'){const Y=gambrel(g,b,s,v,side,centre);chimney(g,x0+1.1,-.4,v.y1+2.6,Y+.95);return}
  if(f==='square'){const r=hipped(g,s,[x0,x1,z0,z1],y,s.rise,.78);if(v.w>7)dormers(g,s,{...v,d:2*min(v.w,v.d)/2,z:z1-min(v.w,v.d)/2},y,s.rise,[v.x],1.9,1.15);chimney(g,v.x+s.chim*v.w*.22,-v.d*.16,y+s.rise*.4,r.Y+.55);return}
  if(f==='ranch'){if(s.pick<3)hipped(g,s,[x0,x1,z0,z1],y-.1,s.rise,.85);else saddle(g,s,[x0,x1,z0,z1],'x',y-.1,s.rise,{ea:.85,ra:.6});chimney(g,v.x-v.w*.2,-.8,y+s.rise*.5,y+s.rise+.7,1.3,.7);return}
  if(f==='cottage'){saddle(g,s,[x0,x1,z0,z1],'z',y,s.rise,{ea:.65,ra:.7});for(const c of[-1,1])attic(g,v.x+c*.62,y+s.rise*.3,z1,s,c);chimney(g,v.x+v.w*.27*s.chim,-v.d*.12,y+s.rise*.3,y+s.rise+.45);return}
  saddle(g,s,[x0,x1,z0,z1],'x',y,s.rise,{ea:.5,ra:.35});
  if(f==='colonial'){const n=v.w>10?3:2;dormers(g,s,v,y,s.rise,Array.from({length:n},(_,i)=>v.x+(i-(n-1)/2)*v.w*(n>2?.3:.46)));   // chimney outside on the gable wall
    const e=x0-.28;g.mat(0,W.brick).col('#ad8272').ao(.7,1).box(e-.28,x0+.02,-.7,y*.62,-1.05,.45,29);g.quad(e-.28,y*.62,.45,x0,y*.62,.45,x0,y*.62+.5,.12,e-.28,y*.62+.5,.12);chimney(g,e,-.3,y*.62,y+s.rise+1,.56,.84)}
  else chimney(g,v.x+v.w*.18,-.2,y+s.rise*.7,y+s.rise+.95)}
/** small window in a gable */
function attic(g,x,y,z,s,c=0){const w=c?.42:.48,h=1.05;g.mat(F.attic,W.plain).col('#c9c4b6').ao(1).face(x-w,x+w,y,y+h,z+.02);const was=g.near;g.near=true;g.mat(0,W.plain).col(s.trim);for(const q of[-1,1])g.box(x+q*w-.05,x+q*w+.05,y,y+h,z,z+.07,13);g.box(x-w-.05,x+w+.05,y+h,y+h+.12,z,z+.09,61);g.box(x-w-.08,x+w+.08,y-.08,y,z,z+.1,61);g.near=was}

/* ---------------------------------------------------------------- close range ---------------------------------------------------------------- */
const round2=(g,x,z,y0,y1,r)=>g.lathe(x,z,[[r*1.5,y0],[r*1.5,y0+.1],[r,y0+.18],[r*.86,y1-.16],[r*1.35,y1-.08],[r*1.35,y1]],9);
/** porch, steps, corner boards, gutters, letter box, fence */
export function houseDetail(g,b,s,v,fence,R){const zf=v.z+v.d/2,x0=v.x-v.w/2,x1=v.x+v.w/2,y=v.y1,lite=s.lite,o=PORCH,P=s.porch;
  /* boards on the corners, over the base and under the roof */
  if(s.wal!==W.brick&&s.wal!==W.stucco){g.mat(0,W.plain).col(s.trim).ao(.85,1);const t=.13;for(const[X,q]of[[x0,-1],[x1,1]])for(const[Z,r]of[[zf,1],[v.z-v.d/2,-1]]){const a=min(X,X-q*t),e=max(X,X-q*t),ya=s.gwal?s.gh:0;Q(g,[0,0,r],[a-(q<0?.03:0),ya,Z+r*.03],[e+(q>0?.03:0),ya,Z+r*.03],[e+(q>0?.03:0),y,Z+r*.03],[a-(q<0?.03:0),y,Z+r*.03]);Q(g,[q,0,0],[X+q*.03,ya,Z+r*.03],[X+q*.03,ya,Z-r*t],[X+q*.03,y,Z-r*t],[X+q*.03,y,Z+r*.03])}}
  if(s.gwal){g.mat(0,W.plain).col(s.trim).ao(1).box(x0-.02,x1+.02,s.gh-.08,s.gh+.1,zf-.02,zf+.07,61)}
  const w=s.wing;if(w){g.mat(0,W.plain).col(s.trim).ao(.85,1);for(const[X,q]of[[w.x0,-1],[w.x1,1]]){const Z=zf+w.o;g.box(min(X+q*.03,X-q*.13),max(X+q*.03,X-q*.13),0,y,Z-.13,Z+.03,13)}if(!lite){g.box(w.x0,w.x1,s.gh-.1,s.gh+.12,zf+w.o-.02,zf+w.o+.06,61);if(s.pick%2){const X=(w.x0+w.x1)/2,h=min(s.rise-.35,(w.x1-w.x0)/2*.92);g.box(X-.05,X+.05,y+h*.72,y+h,zf+w.o+.3,zf+w.o+.37,63);g.beam(X-.75,y+h-.78,zf+w.o+.34,X+.75,y+h-.78,zf+w.o+.34,.09)}}}
  if(s.bayAt){const[a,e]=s.bayAt,t=s.gh-.35,O=g.sub(0,0,zf);bay(g,{...s,fh:t-.02,wal:s.gwal||s.wal,col:s.gcol||s.col},a,e,0,t,.75,F.house,0);const m=(a+e)/2,q=min(.8,(e-a)*.25);g.mat(0,s.tile).col(s.tc).ao(1);Q(g,[0,1,1],[a+q-.12,t+.18,.95],[e-q+.12,t+.18,.95],[e-q-.1,t+.62,0],[a+q+.1,t+.62,0]);T3(g,[-1,1,.5],[a-.2,t+.18,0],[a+q-.12,t+.18,.95],[a+q+.1,t+.62,0]);T3(g,[1,1,.5],[e-q+.12,t+.18,.95],[e+.2,t+.18,0],[e-q-.1,t+.62,0]);g.pop(O)}
  /* porch */
  if(P){const a=P.x0,e=P.x1,yb=2.62,yt=min(s.gh-.05,3.22),z=zf,E=.3;
    if(P.k==='hood'){g.mat(0,s.tile).col(s.tc).ao(1);const q=1.25,Y=2.62,H=.62,d=1.15;for(const c of[-1,1]){Q(g,[c,1,0],[c*q,Y,z],[c*q,Y,z+d],[0,Y+H,z+d],[0,Y+H,z])}g.mat(0,W.plain).col(s.trim);T3(g,[0,0,1],[-q+.08,Y,z+d-.06],[q-.08,Y,z+d-.06],[0,Y+H-.04,z+d-.06]);g.ao(.6);Q(g,[0,-1,0],[-q,Y,z],[q,Y,z],[q,Y,z+d],[-q,Y,z+d]);g.ao(1);for(const c of[-1,1]){g.beam(c*(q-.15),Y-.02,z+d-.15,c*(q-.15),Y-.95,z+.04,.09);g.box(c*(q-.15)-.045,c*(q-.15)+.045,Y-1.05,Y,z,z+.08,13)}
      g.mat(0,W.ashlar).col('#bdb6a6').ao(.7,1).box(-1.1,1.1,-.8,.02,z+.01,z+1.25,29)}
    else{g.mat(0,P.k==='pier'?W.conc:W.wood).col(P.k==='pier'?'#a8a297':'#b9b1a2').ao(.6,1).box(a,e,-.8,.02,z+.01,z+o,61);
      const beam=(xa,xe)=>{g.mat(0,W.plain).col(s.trim).ao(.9,1).box(xa,xe,yb-.02,yb+.26,z+o-.26,z+o-.08,47)};beam(a,e);for(const X of[a+.02,e-.2])g.box(X,X+.18,yb-.02,yb+.26,z,z+o-.26,44);
      if(P.k==='temple'){const h=(e-a)/2*.5,m=(a+e)/2;saddle(g,s,[a,e,z-.05,z+o-.1],'z',yb+.24,h,{ea:.22,ra:.24,ends:[0,1],wall:[0,1],gab:{w:W.plain,c:s.trim}})}
      else if(s.form==='cottage'){const h=.62;g.mat(0,s.tile).col(s.tc).ao(1);Q(g,[0,1,.4],[a-E,yb+.2,z+o+E],[e+E,yb+.2,z+o+E],[e+E,yb+.2+h,z],[a-E,yb+.2+h,z])}
      else{g.mat(0,s.tile).col(s.tc).ao(1);Q(g,[0,1,.4],[a-.12,yb+.2,z+o+E],[e+E,yb+.2,z+o+E],[e,yt+.12,z],[a-.02,yt+.12,z])}
      if(P.k!=='temple'){const q=s.form==='cottage'?E:.12,h=s.form==='cottage'?yb+.82:yt+.12;g.mat(0,W.plain).col(s.trim).ao(1);Q(g,[0,0,1],[a-q,yb+.04,z+o+E],[e+E,yb+.04,z+o+E],[e+E,yb+.2,z+o+E],[a-q,yb+.2,z+o+E]);T3(g,[1,0,0],[e+E*.6,yb+.1,z+o],[e+.02,yb+.1,z],[e+.02,h-.04,z]);T3(g,[-1,0,0],[a-.02,yb+.1,z+o],[a-.02,yb+.1,z],[a-.02,h-.04,z])}
      g.mat(0,W.wood).col('#cfd6d2').ao(.45);Q(g,[0,-1,0],[a,yb+.05,z],[e,yb+.05,z],[e,yb+.05,z+o+(P.k==='temple'?0:E)],[a,yb+.05,z+o+(P.k==='temple'?0:E)]);
      /* posts: at both ends, beside the door and evenly between */
      const zp=z+o-.17,X=[a+.17,e-.17];if(P.k!=='temple')for(const c of[-1,1]){const p=c*1.12;if(p>a+.6&&p<e-.6)X.push(p);const far=c<0?a+.17:e-.17,L=abs(far-p),n=round(L/2.6);if(p>a&&p<e)for(let i=1;i<n;i++)X.push(p+(far-p)*i/n)}
      X.sort((p,q)=>p-q);for(const x of X){if(P.k==='pier'){g.mat(0,s.gwal||W.brick).col(s.gcol||'#ad8272').ao(.7,1).box(x-.24,x+.24,0,1.02,zp-.24,zp+.24,15);g.mat(0,W.conc).col('#cfc8b8').ao(1).box(x-.29,x+.29,1.02,1.1,zp-.29,zp+.29,63);g.mat(0,W.plain).col(s.trim).ao(.9,1);const r=.19,t=.12;for(const[p,q,u,w2,n]of[[-1,1,1,1,[0,0,1]],[1,1,1,-1,[1,0,0]],[1,-1,-1,-1,[0,0,-1]],[-1,-1,-1,1,[-1,0,0]]])Q(g,n,[x+p*r,1.1,zp+q*r],[x+u*r,1.1,zp+w2*r],[x+u*t,yb,zp+w2*t],[x+p*t,yb,zp+q*t])}
        else if(P.k==='temple'){g.mat(0,W.plain).col(s.trim).ao(.9,1);round2(g,x,zp,.02,yb,.13)}
        else{g.mat(0,W.plain).col(s.trim).ao(.85,1).box(x-.07,x+.07,0,yb,zp-.07,zp+.07,15);if(!lite)for(const c of[-1,1])if(x+c*.5>a&&x+c*.5<e)g.beam(x,yb-.42,zp,x+c*.42,yb-.02,zp,.07)}}
      /* railing with an opening at the door */
      if(P.k!=='temple'&&s.form!=='ranch'){g.mat(0,W.plain).col(s.trim).ao(1);for(let i=0;i<X.length-1;i++){const p=X[i]+.08,q=X[i+1]-.08;if(q-p<.5||(p<.9&&q>-.9))continue;g.box(p,q,.84,.9,zp-.035,zp+.035,63);g.box(p,q,.12,.16,zp-.02,zp+.02,lite?1:63);const n=lite?0:round((q-p)/.17);for(let j=1;j<n;j++){const x=p+(q-p)*j/n;g.box(x-.018,x+.018,.16,.84,zp-.018,zp+.018,lite?1:13)}}
        for(const X2 of[a+.17,e-.17]){if(X2===a+.17&&w)continue;g.box(X2-.035,X2+.035,.84,.9,z,zp,60);const n=lite?0:9;for(let j=1;j<n;j++){const Z=z+(zp-z)*j/n;g.box(X2-.018,X2+.018,.12,.84,Z-.018,Z+.018,12)}}}
      if(e-1.6>1.2&&P.k!=='temple'&&!lite&&s.pick!==1){chair(g,1.95,.02,z+.62,R.pick(['#e8e4d8','#6f8c7a','#8a5a3c','#55687a']),.35);if(e>4)chair(g,3,.02,z+.6,'#e8e4d8',-.3)}}}
  else{g.mat(0,W.ashlar).col('#d8d0be').ao(.7,1).box(-1.4,1.4,-.8,.015,zf+.01,zf+1.15,29)}
  /* gutter pipes */
  if(!lite&&s.form!=='gambrel'){g.mat(0,W.plain).col(s.trim,.92).ao(.9,1);for(const X of[x0+.22,x1-.22])if(!(w&&X<w.x1))g.box(X-.045,X+.045,.15,y-.3,zf+.02,zf+.11,13)}
  /* garden: fence or nothing, letter box */
  const f=b._front,L=b.w/2+min(b._nb[3].g,b._nb[1].g,5)/2-.15;g.sub(0,0,b.d/2);if(s.fenceT&&f>2.6){const q=f-.35,c=s.fenceT>1?'#9b8a74':'#f3f1ea',h=.85;for(const m of[-1,1]){const far=s.garage&&m>0?b.w/2-3.8:m*L;fence(g,m,far,q,h,c,lite?.36:.24)}}
  if(s.home&&f>3&&b.outer){const x=1.45,z=f-.12,y0=g.gnd?g.gnd(x,z):0;g.mat(0,W.wood).col('#7a6a58').ao(.8,1).box(x-.05,x+.05,y0-.2,y0+1.05,z-.05,z+.05,15);const c=R.pick(['#2b2e31','#e6e3da','#7c2a24','#33506b']);g.mat(0,W.plain).col(c).ao(1);const n=5,r=.12,a0=y0+1.18;g.box(x-r,x+r,y0+1.05,a0,z-.3,z+.24,47);for(let i=0;i<n;i++){const a=PI*i/n,e=PI*(i+1)/n;g.quad(x+cos(a)*r,a0+sin(a)*r,z+.24,x+cos(a)*r,a0+sin(a)*r,z-.3,x+cos(e)*r,a0+sin(e)*r,z-.3,x+cos(e)*r,a0+sin(e)*r,z+.24);g.tri3(x,a0,z+.24,x+cos(a)*r,a0+sin(a)*r,z+.24,x+cos(e)*r,a0+sin(e)*r,z+.24);g.tri3(x,a0,z-.3,x+cos(e)*r,a0+sin(e)*r,z-.3,x+cos(a)*r,a0+sin(a)*r,z-.3)}g.col('#b3362a').box(x+r,x+r+.02,a0-.02,a0+.2,z-.05,z+.02,63)}}

/** solid parts in front of the house: add(x,z,hx,hz,h[,tag,top]) in the frame of the facade (z = distance from the wall) */
export function houseBoxes(b,s,add){const P=s.porch,f=b._front;
  if(s.fenceT&&f>2.6){const q=f-.35,L=b.w/2+min(b._nb[3].g,b._nb[1].g,5)/2-.15;for(const c of[-1,1]){const far=s.garage&&c>0?b.w/2-3.8:L;if(far>1.3)add(c*(1+far)/2,q,(far-1)/2,.06,.95,'fence')}}
  if(s.bayAt){const[a,e]=s.bayAt;add((a+e)/2,.3,(e-a)/2-.35,.36,null,'building',s.gh)}
  if(P&&P.k!=='hood'){const o=PORCH-.17,r=P.k==='pier'?.24:.09;for(const x of[P.x0+.17,P.x1-.17])add(x,o,r,r,2.6,'fence');
    if(P.k!=='temple'&&s.form!=='ranch')for(const c of[-1,1]){const far=c<0?P.x0+.17:P.x1-.17;if(c*far>1.6){add((far+c*1.12)/2,o,abs(far-c*1.12)/2,.06,.95,'fence');if(!(c<0&&s.wing))add(far,o/2,.05,o/2,.95,'fence')}}}}
/** places in front of the wall that are taken by porch, bay or wing: no bushes there */
export const taken=(s,u)=>!!(s&&(s.porch&&u>s.porch.x0-.4&&u<s.porch.x1+.4||s.bayAt&&u>s.bayAt[0]-.3&&u<s.bayAt[1]+.3||s.wing&&u<s.wing.x1+.4));
