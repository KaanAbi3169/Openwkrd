// Built-out parts that give the houses a shape of their own: balconies people live on, mansards with dormers, corner towers, bays, shaped parapets,
// roof houses, water tanks, plant. base() uses what shapes the outline (always drawn), detail() the small things near the camera.
import {makeRng,hash} from '../core/util.js';import {W,F,T} from './building-mat.js';
/** garage drive of a villa in the front frame of the house: side -1|1, centre x, half width. Terrain, garden wall, hedges and pool all follow it */
export const villaDrive=b=>{const c=hash(b.seed,3)<.5?-1:1;return{c,x:c*(b.w/2+2.6),h:2}};
const {round,max,min,abs,floor,sin,cos,PI}=Math,H=PI/2,IRON='#26272a',STEEL='#a9afb1',sgn=x=>x<0?-1:1;

/* ================================================================= balconies ================================================================= */
/** one railing style per house: bars, smoked glass between posts, solid upstand, corrugated sheet */
export function balconyStyle(b,s){const R=makeRng(b.seed^0x6ba1),kind=s.tv==='resi'?R.pick(['glass','solid','sheet','bars']):'bars';
  return{kind,slab:R.pick(['#b9b5aa','#a7a39a','#c4c0b4']),rail:kind==='bars'?R.pick([IRON,IRON,'#3d4a45','#5a4c40']):STEEL,panel:kind==='glass'?R.pick(['#54666c','#4c5c58','#5d6466']):R.pick(['#b4573a','#3f6f78','#c9a24c','#8c9a86','#d2cec2','#7d4a43'])}}
/** balcony in front of x0..x1, floor at y, depth o. lod 0 = everything, 1 = no furniture and fewer bars. ends: draw left / right return */
export function balcony(g,x0,x1,y,o,st,R,lod=0){const w=x1-x0,h=.98,t=.05;
  if(lod>1){const P=st.kind==='solid'||st.kind==='sheet';g.mat(0,W.conc).col(st.slab).ao(.95,1).box(x0,x1,y-.17,y,0,o,P?45:61);g.mat(0,W.plain).col(st.rail).ao(1);   // high up: slab, handrail and a coarse grid in the same places
    if(P||st.kind!=='bars'){g.mat(0,st.kind==='solid'?W.stucco:st.kind==='sheet'?W.corr:W.plain).col(st.panel).ao(.82,1).box(x0,x1,y+.05,y+h,o-.06,o-.02,17);g.box(x0,x0+.03,y+.05,y+h,.04,o-.06,4);g.box(x1-.03,x1,y+.05,y+h,.04,o-.06,8);return}
    g.box(x0,x1,y+h,y+h+.045,o-.07,o-.02,17);const m=round(w/.3);for(let i=0;i<=m;i++){const x=x0+.015+(w-.03)*i/m,q=i%4?.012:.026;g.quad(x-q,y,o-.035,x+q,y,o-.035,x+q,y+h,o-.035,x-q,y+h,o-.035)}return}
  g.mat(0,W.conc).col(st.slab).ao(.95,1).box(x0,x1,y-.17,y,0,o,61);g.col(st.slab,.8).ao(1).box(x0+.03,x1-.03,y-.21,y-.17,.05,o-.04,13);   // slab with drip edge
  g.mat(0,W.plain).col(st.rail).ao(1);const n=max(2,round(w/1.15));
  g.box(x0,x1,y+h,y+h+.045,o-.075,o-.015,lod?17:61);g.box(x0,x0+.06,y+h,y+h+.045,0,o-.02,28);g.box(x1-.06,x1,y+h,y+h+.045,0,o-.02,28);
  for(let i=0;i<=n;i++){const x=x0+t/2+(w-t)*i/n;g.box(x-t/2,x+t/2,y,y+h,o-.07,o-.02,13)}
  if(st.kind==='bars'){g.box(x0,x1,y+.09,y+.12,o-.06,o-.03,17);const m=round(w/(lod?.24:.125));for(let i=1;i<m;i++){const x=x0+w*i/m;g.quad(x-.009,y+.1,o-.035,x+.009,y+.1,o-.035,x+.009,y+h,o-.035,x-.009,y+h,o-.035)}
    const q=round(o/(lod?.3:.15));for(let i=1;i<q;i++){const z=o*i/q-.03;g.quad(x0+.02,y+.02,z-.01,x0+.02,y+.02,z+.01,x0+.02,y+h,z+.01,x0+.02,y+h,z-.01);g.quad(x1-.02,y+.02,z+.01,x1-.02,y+.02,z-.01,x1-.02,y+h,z-.01,x1-.02,y+h,z+.01)}}
  else{const wl=st.kind==='solid'?W.stucco:st.kind==='sheet'?W.corr:W.plain,a=st.kind==='solid'?0:.09,e=h-(st.kind==='solid'?.12:.1);g.mat(0,wl).col(st.panel).ao(.82,1);
    if(st.kind==='solid'){g.box(x0,x1,y+a,y+e,o-.12,o+.012,19);g.box(x0-.01,x0+.1,y+a,y+e,0,o,28);g.box(x1-.1,x1+.01,y+a,y+e,0,o,28)}
    else{for(let i=0;i<n;i++){const u=x0+t+(w-t)*i/n+.02,v=x0+(w-t)*(i+1)/n-.02;g.box(u,v,y+a,y+e,o-.055,o-.035,lod?1:19)}for(const x of[x0+.02,x1-.04])g.box(x,x+.02,y+a,y+e,.06,o-.1,12)}}
  if(lod||!R)return;
  // what people keep out there
  const free=[];for(let x=x0+.35;x<x1-.3;x+=.62)free.push(x);const spot=()=>free.length?free.splice(floor(R()*free.length),1)[0]:null;let x;
  if(R.chance(.55)){const m=R.int(1,3);for(let i=0;i<m;i++)if((x=spot())!=null){const r=R.range(.12,.19),ph=r*1.7,z=o-.3;g.mat(0,W.plain).col(R.pick(['#a65a3a','#8f4c33','#d8d3c6','#3f4649'])).ao(.8,1).lathe(x,z,[[r*.72,y],[r,y+ph],[r*.86,y+ph]],7);bush(g,x,y+ph,z,r*1.7,R.range(.35,.75),R)}}
  if(R.chance(.35)&&(x=spot())!=null){const c=R.pick(['#e8e6df','#3c4a42','#a8432f','#c9a24c']);chair(g,x,y,o*.45,c,R.range(-.6,.6))}
  if(R.chance(.22)&&w>1.8){const a=x0+.25,e=min(x1-.25,a+1.3);g.mat(0,W.plain).col('#d5d8d8').ao(1);for(const z of[.35,.6])g.beam(a,y+.92,z,e,y+.92,z,.02);for(const q of[a,e]){g.beam(q,y,.3,q,y+.92,.62,.02);g.beam(q,y,.65,q,y+.92,.33,.02)}for(let q=a+.05;q<e-.3;q+=R.range(.32,.5))cloth(g,q,R.range(.25,.36),y+.92,R.range(.4,.75),R.chance(.5)?.35:.6,R)}
  if(R.chance(.16)){const c=R.pick(['#b5463a','#4a6f86','#c8a45a','#5d7a5c']),Y=y+2.35;g.mat(0,W.awning).col(c).ao(1);g.quad(x0,Y-.42,o+.05,x1,Y-.42,o+.05,x1,Y,.03,x0,Y,.03);g.ao(.45).quad(x1,Y-.43,o+.05,x0,Y-.43,o+.05,x0,Y-.01,.03,x1,Y-.01,.03);g.ao(.9,1).quad(x0,Y-.58,o+.06,x1,Y-.58,o+.06,x1,Y-.42,o+.05,x0,Y-.42,o+.05)}
  if(R.chance(.14))dish(g,x1-.1,y+h+.1,o-.05,.36)}
/** two crossed tufts and a cap of leaves */
export function bush(g,x,y,z,r,h,R){g.mat(0,W.hedge).col(R.pick(['#a9b98a','#8fae7c','#c3c48a'])).ao(.55,1);const a0=R()*3;for(let i=0;i<5;i++){const a=a0+i*PI*2/5,c=cos(a)*r,s=sin(a)*r,c2=cos(a+PI*.4)*r,s2=sin(a+PI*.4)*r;g.tri3(x+c*.45,y,z+s*.45,x+c2*.45,y,z+s2*.45,x+c*.3,y+h,z+s*.3);g.quad(x+c2,y+h*.4,z+s2,x+c,y+h*.4,z+s,x+c*.35,y+h*1.05,z+s*.35,x+c2*.35,y+h*1.05,z+s2*.35)}}
export function chair(g,x,y,z,c,yaw){const o=g.sub(x,y,z,yaw);g.mat(0,W.plain).col(c).ao(.8,1);g.box(-.23,.23,.4,.44,-.22,.24,63);g.quad(-.23,.44,-.2,.23,.44,-.2,.23,.88,-.3,-.23,.88,-.3);g.quad(.23,.44,-.23,-.23,.44,-.23,-.23,.88,-.33,.23,.88,-.33);for(const a of[-.21,.21])for(const q of[-.2,.21])g.box(a-.015,a+.015,0,.4,q-.015,q+.015,15);g.pop(o)}
function cloth(g,x,w,y,h,z,R){g.mat(0,W.stucco).col(R.pick(['#e9e6dc','#b94c40','#46709f','#d9b757','#6f8f6a','#cf93a4','#343944','#e3ddcf'])).ao(.85,1);g.quad(x,y-h,z+.02,x+w,y-h,z+.02,x+w,y,z+.01,x,y,z+.01);g.quad(x+w,y-h,z-.01,x,y-h,z-.01,x,y,z,x+w,y,z)}
export function dish(g,x,y,z,r=.42){const o=g.sub(x,y+.35,z,.5);g.mat(0,W.plain).col('#d5d6d3').ao(.8,1);const n=10;for(let i=0;i<n;i++){const a=i/n*PI*2,c=(i+1)/n*PI*2;g.tri3(0,0,0,cos(a)*r,sin(a)*r+.06,.16,cos(c)*r,sin(c)*r+.06,.16);g.tri3(0,0,-.02,cos(c)*r,sin(c)*r+.06,.14,cos(a)*r,sin(a)*r+.06,.14)}g.col('#555').beam(0,-.1,.05,0,.1,.45,.03);g.beam(0,-.45,0,0,0,0,.05);g.pop(o)}

/* ================================================================= roof shapes (base mesh) ================================================================= */
/** gabled dormer standing on a slope; frame: x along the wall, z out. zf = front plane, zb = where it has vanished in the roof */
export function dormer(g,x,y,zf,zb,w,h,s,c){const e=w/2,p=w*.3,was=g.near;g.near=true;g.mat(F.grid,s.dormW??W.plain).col(c).ao(.95,1).face(x-e,x+e,y,y+h,zf);g.mat(0,W.plain).col(c).ao(.8,1);g.box(x-e,x+e,y,y+h,zb,zf,12);
  g.tri3(x-e,y+h,zf,x+e,y+h,zf,x,y+h+p,zf);const o=.14,q=o*p/e;g.mat(0,s.roofW||W.slate).col(s.mans?.c||s.roofC2||'#8d9096').ao(1);
  g.quad(x+e+o,y+h-q,zf+o,x+e+o,y+h-q,zb,x,y+h+p+.03,zb,x,y+h+p+.03,zf+o);g.quad(x-e-o,y+h-q,zb,x-e-o,y+h-q,zf+o,x,y+h+p+.03,zf+o,x,y+h+p+.03,zb);
  g.mat(0,W.plain).col(c,1.08).ao(1);for(const m of[-1,1]){const X=x+m*(e+o),z=zf+o+.01;m>0?g.quad(X,y+h-q-.1,z,X,y+h-q+.02,z,x,y+h+p+.03,z,x,y+h+p-.09,z):g.quad(X,y+h-q-.1,z,x,y+h+p-.09,z,x,y+h+p+.03,z,X,y+h-q+.02,z)}g.near=was}
/** steep storey under the roof. sl = sides that slope (street sides and free backs), the others end in a fire wall. side(k) sets the frame of side k */
export function mansard(g,b,s,v,side,centre){const M=s.mans,h=M.h,i=M.i,sl=M.sl,y=v.y1,Y=y+h;
  for(let k=0;k<4;k++){const L=side(g,b,v,k),e=L/2,l=sl[(k+3)%4]?i:0,r=sl[(k+1)%4]?i:0;
    if(sl[k]){g.mat(0,M.w).col(M.c).ao(.9,1).quad(-e,y,0,e,y,0,e-r,Y,-i,-e+l,Y,-i);g.mat(0,W.plain).col(s.trim).ao(1);g.quad(-e+l-.05,Y-.14,-i+.12,e-r+.05,Y-.14,-i+.12,e-r+.05,Y+.1,-i+.12,-e+l-.05,Y+.1,-i+.12);g.quad(-e+l-.05,Y+.1,-i+.12,e-r+.05,Y+.1,-i+.12,e-r+.05,Y+.1,-i-.2,-e+l-.05,Y+.1,-i-.2);
      const n=max(1,round(L/s.bay)),st=n>7?2:1;for(let j=0;j<n;j+=st){const x=-e+(j+.5)*L/n;if(x-.8<-e+l+.3||x+.8>e-r-.3)continue;dormer(g,x,y+.42,-.16,-i,1.32,1.62,s,M.dc)}}
    else g.mat(0,s.wal).col(s.col,.95).ao(.95,1).quad(-e,y,0,e,y,0,e-r,Y+.35,0,-e+l,Y+.35,0)}
  centre(g,b);const x0=v.x-v.w/2+(sl[3]?i:0),x1=v.x+v.w/2-(sl[1]?i:0),z0=v.z-v.d/2+(sl[2]?i:0),z1=v.z+v.d/2-(sl[0]?i:0);g.ao(1).mat(0,W.gravel).col(s.roofC).flat(x0,x1,z0,z1,Y);
  for(const[k,X]of[[3,x0],[1,x1]])if(!sl[k]){g.mat(0,W.plain).col('#8f8b83').ao(1);const q=k===1?-1:1;g.box(min(X,X+q*.3),max(X,X+q*.3),Y,Y+.38,z0,z1,q>0?25:21)}
  s.solid.push([x0,x1,y,Y,z0,z1])}
/** round or angular tower on a street corner, from the first floor over the eaves. m = +1 right, -1 left */
export function cornerTower(g,b,s,v,m,centre){const r=s.tow.r,n=8,cx=v.x+m*(v.w/2-r*.55),cz=v.z+v.d/2-r*.55,y0=s.gh,y1=v.y1+(s.mans?s.mans.h*.55:.9),nf=round((v.y1-y0)/s.fh);centre(g,b);
  const P=(q,R,y)=>{const a=(q-.5)*PI*2/n;return[cx+sin(a)*R,y,cz+cos(a)*R]},R=r/cos(PI/n),ring=(ra,ya,rb,yb,u)=>{for(let i=0;i<n;i++){const a=P(i,ra,ya),c=P(i+1,ra,ya),d=P(i+1,rb,yb),e=P(i,rb,yb);if(u!=null)g.quad(...a,...c,...d,...e,200+i,1,201+i,1+u);else g.quad(...a,...c,...d,...e)}};
  g.mat(0,W.stucco).col(s.trim).ao(.6,1);ring(R*.25,y0-.75,R*.8,y0-.3);ring(R*.8,y0-.3,R*1.06,y0-.05);ring(R*1.06,y0-.05,R*1.06,y0+.14);g.ao(1);ring(R*1.06,y0+.14,R,y0+.2);
  g.mat(s.towWin||F.tall,s.wal).col(s.col).ao(1);ring(R,y0,R,y0+nf*s.fh,nf);g.mat(0,W.stucco).col(s.trim).ao(.9,1);for(let f=2;f<=nf;f++){const y=y0+(f-1)*s.fh;ring(R*1.05,y-.12,R*1.05,y+.08);ring(R*1.05,y+.08,R,y+.1)}
  const ye=y0+nf*s.fh;g.mat(0,s.wal).col(s.col);ring(R,ye,R,y1);g.mat(0,W.stucco).col(s.trim).ao(.7,1);ring(R*1.02,y1-.35,R*1.2,y1);ring(R*1.2,y1,R*1.2,y1+.16);
  const hr=r*s.tow.k;g.mat(0,W.slate).col(s.tow.c).ao(1);if(s.tow.dome){const m2=5;for(let i=0;i<m2;i++){const a=i/m2*H,c=(i+1)/m2*H;ring(R*1.14*cos(a),y1+.16+hr*.62*sin(a),max(.02,R*1.14*cos(c)),y1+.16+hr*.62*sin(c))}}else{ring(R*1.26,y1+.1,R*.72,y1+hr*.42);ring(R*.72,y1+hr*.42,.03,y1+hr)}
  const ty=y1+(s.tow.dome?hr*.62:hr);g.mat(0,W.plain).col('#5d6a62').ao(1).lathe(cx,cz,[[.16,ty-.1],[.07,ty+.15],[.14,ty+.3],[.05,ty+.45],[0,ty+1.5]],6)}
/** shaped top of the street front: arch, steps, gable or a panel between piers */
export function parapet(g,s,v,L,kind,seed){const y=v.y1+.2,w=min(L*.34,3.4),c=s.trim;g.mat(0,s.wal).col(s.col).ao(1);const cap=(a,e,Y,d=.1)=>{g.mat(0,W.plain).col(c).ao(1).box(a-.08,e+.08,Y,Y+.14,-.34,d+.06,63);g.mat(0,s.wal).col(s.col)};
  if(kind===0){const n=10,h=min(1.5,w*.5);for(let i=0;i<n;i++){const a=PI*i/n,e=PI*(i+1)/n,xa=cos(a)*w,xe=cos(e)*w,ya=y+sin(a)*h,ye=y+sin(e)*h;g.quad(xe,y-.2,.06,xa,y-.2,.06,xa,ya,.06,xe,ye,.06);g.quad(xa,y-.2,-.3,xe,y-.2,-.3,xe,ye,-.3,xa,ya,-.3);g.mat(0,W.plain).col(c);g.quad(xe,ye+.02,.16,xa,ya+.02,.16,xa,ya+.02,-.34,xe,ye+.02,-.34);g.quad(xe,ye-.16,.16,xa,ya-.16,.16,xa,ya+.02,.16,xe,ye+.02,.16);g.mat(0,s.wal).col(s.col)}g.mat(0,W.stucco).col(c,1.05).lathe(0,.06,[[0,0]],1);const o=y+h*.42,r=h*.24;for(let i=0;i<10;i++){const a=i*PI/5,e=(i+1)*PI/5;g.tri3(0,o,.1,sin(a)*-r,o+cos(a)*r,.1,sin(e)*-r,o+cos(e)*r,.1)}}
  else if(kind===1){g.box(-w,w,y-.2,y+.75,-.3,.06,15);cap(-w,-w*.55,y+.75);cap(w*.55,w,y+.75);g.box(-w*.55,w*.55,y+.75,y+1.5,-.3,.06,15);cap(-w*.55,w*.55,y+1.5)}
  else if(kind===2){g.box(-w,w,y-.2,y+.2,-.3,.06,15);g.tri3(-w,y+.2,.06,w,y+.2,.06,0,y+.2+w*.42,.06);g.tri3(w,y+.2,-.3,-w,y+.2,-.3,0,y+.2+w*.42,-.3);g.mat(0,W.plain).col(c);const t=y+.2+w*.42;g.quad(w+.15,y+.14,.18,w+.15,y+.14,-.4,0,t+.08,-.4,0,t+.08,.18);g.quad(-w-.15,y+.14,-.4,-w-.15,y+.14,.18,0,t+.08,.18,0,t+.08,-.4);g.quad(w+.15,y,.18,w+.15,y+.14,.18,0,t+.08,.18,0,t-.08,.18);g.quad(-w-.15,y,.18,0,t-.08,.18,0,t+.08,.18,-w-.15,y+.14,.18)}
  else{const e=L/2,n=max(2,round(L/3.2));for(let i=0;i<=n;i++){const x=-e+.22+(L-.44)*i/n;g.mat(0,s.wal).col(s.col).box(x-.22,x+.22,y-.2,y+1.15,-.32,.1,15);cap(x-.22,x+.22,y+1.15)}g.mat(0,W.plain).col(c);for(let i=0;i<n;i++){const a=-e+.44+(L-.44)*i/n,z=-e+(L-.44)*(i+1)/n;g.box(a,z,y+.72,y+.86,-.2,-.02,63);const m=max(2,round((z-a)/.5));for(let j=0;j<m;j++){const x=a+(z-a)*(j+.5)/m;g.box(x-.05,x+.05,y,y+.72,-.16,-.06,15)}}}}
/** angular bay window from the first floor (or the ground) to y1 */
export function bay(g,s,A,B,y0,y1,o,win,f0){const a=min(.8,(B-A)*.25),t=s.trim,m=max(1,round((B-A-2*a)/2.3)),nf=round((y1-y0)/s.fh);g.col(s.col).ao(1).mat(win,s.wal);
  g.quad(A+a,y0,o,B-a,y0,o,B-a,y0+nf*s.fh,o,A+a,y0+nf*s.fh,o,5,f0,5+m,f0+nf);g.mat(0,s.wal);g.quad(A,y0,0,A+a,y0,o,A+a,y1,o,A,y1,0);g.quad(B-a,y0,o,B,y0,0,B,y1,0,B-a,y1,o);
  const belt=(y,h,q)=>{g.quad(A-q,y,0,A+a-q*.4,y,o+q,A+a-q*.4,y+h,o+q,A-q,y+h,0);g.quad(A+a-q*.4,y,o+q,B-a+q*.4,y,o+q,B-a+q*.4,y+h,o+q,A+a-q*.4,y+h,o+q);g.quad(B-a+q*.4,y,o+q,B+q,y,0,B+q,y+h,0,B-a+q*.4,y+h,o+q);g.quad(A-q,y+h,0,A+a-q*.4,y+h,o+q,B-a+q*.4,y+h,o+q,B+q,y+h,0)};
  g.mat(0,W.stucco).col(t,1.08).ao(1);for(let f=0;f<=nf;f++)belt(y0+f*s.fh-.12,.2,.1);belt(y1-.05,.24,.18);
  if(y0>1){g.ao(.55,.9);g.quad(B-a,y0-.12,o,A+a,y0-.12,o,A+a,y0-.8,0,B-a,y0-.8,0);g.tri3(A,y0-.12,0,A+a,y0-.8,0,A+a,y0-.12,o);g.tri3(B,y0-.12,0,B-a,y0-.12,o,B-a,y0-.8,0)}}

/* ================================================================= things on the roof ================================================================= */
/** stair house with a sloping lid, door and lamp; x,z = centre, door side = -z */
export function stairHouse(g,s,x,z,y,w,d,h,c,wl){g.mat(0,wl).col(c).ao(.75,1);const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,l=h*.42;
  g.quad(x1,y,z0,x0,y,z0,x0,y+h,z0,x1,y+h,z0);g.quad(x0,y,z1,x1,y,z1,x1,y+l,z1,x0,y+l,z1);for(const[X,m]of[[x0,0],[x1,1]])m?g.quad(X,y,z1,X,y,z0,X,y+h,z0,X,y+l,z1):g.quad(X,y,z0,X,y,z1,X,y+l,z1,X,y+h,z0);
  g.mat(0,W.plain).col('#6d6f6e').ao(1);g.quad(x0-.12,y+l-.04,z1+.12,x1+.12,y+l-.04,z1+.12,x1+.12,y+h+.05,z0+.5,x0-.12,y+h+.05,z0+.5);g.box(x0-.12,x1+.12,y+h-.04,y+h+.06,z0-.2,z0+.52,63);
  g.mat(0,W.plain).col('#5a3b32').ao(.8,1).box(x-.45,x+.45,y,y+2.05,z0-.05,z0,30);g.mat(0,W.plain,T.glow).col('#ffd9a0').box(x-.1,x+.1,y+2.12,y+2.28,z0-.14,z0,63);s.solid.push([x0,x1,y,y+(h+l)/2,z0,z1])}
/** wooden water tank. far = barrel, cone and legs (base mesh), near = braces, hoops, ladder, pipe */
export function waterTank(g,s,X,Z,y,r,l,c){const q=r*.68;g.mat(0,W.plain).col('#4a4643').ao(1);for(const[a,e]of[[1,1],[1,-1],[-1,1],[-1,-1]])g.box(X+a*q-.08,X+a*q+.08,y,y+l,Z+e*q-.08,Z+e*q+.08,15);
  g.mat(0,W.wood).col(c).ao(.75,1).lathe(X,Z,[[r,y+l],[r*.93,y+l+3]],10);g.mat(0,W.slate).col('#6a5f55').ao(1).lathe(X,Z,[[r*1.1,y+l+2.94],[0,y+l+4.1]],10);
  s.solid.push([X-r,X+r,y,y+l+3.2,Z-r,Z+r]);s.fine.push(g=>tankFine(g,X,Z,y,r,l))}
function tankFine(g,X,Z,y,r,l){const q=r*.68;g.mat(0,W.plain).col('#4a4643').ao(1);for(const e of[-1,1]){g.beam(X-q,y+.2,Z+e*q,X+q,y+l-.2,Z+e*q,.05);g.beam(X+q,y+.2,Z+e*q,X-q,y+l-.2,Z+e*q,.05);g.beam(X+e*q,y+.2,Z-q,X+e*q,y+l-.2,Z+q,.05)}
  g.box(X-r*.95,X+r*.95,y+l-.12,y+l,Z-r*.95,Z+r*.95,63);g.col('#38332f');for(const h of[.35,1.1,1.85,2.6]){const R=r*(1-.07*h/3)+.03;g.lathe(X,Z,[[R,y+l+h],[R,y+l+h+.06]],10)}
  g.col('#6a5f55').ao(.5).lathe(X,Z,[[r*.9,y+l+2.95],[r*1.1,y+l+2.94]],10);g.col('#4a4643').ao(1);for(const e of[-.18,.18])g.beam(X+e,y,Z-r-.12,X+e,y+l+3,Z-r-.08,.035);for(let h=.4;h<l+2.9;h+=.42)g.box(X-.18,X+.18,y+h,y+h+.03,Z-r-.13,Z-r-.09,3);g.beam(X,y,Z,X,y+l,Z,.18)}
/** air handling unit; near: fans, louvres, feet */
export function plant(g,s,x,z,y,w,d,h,R){const f=.22;g.mat(0,W.facade).col(R.pick(['#b4b7b6','#a4a9a8','#c0bfb6'])).ao(.8,1).box(x-w/2,x+w/2,y+f,y+f+h,z-d/2,z+d/2,31);s.solid.push([x-w/2,x+w/2,y,y+f+h,z-d/2,z+d/2]);s.fine.push(g=>{g.near=true;plantFine(g,x,z,y,w,d,h,f);g.near=false})}
function plantFine(g,x,z,y,w,d,h,f){g.mat(0,W.plain).col('#4c4d4c').ao(1);for(const a of[-1,1])g.box(x+a*w*.36-.07,x+a*w*.36+.07,y,y+f,z-d/2,z+d/2,15);
  g.mat(0,W.shutter).col('#8c908f').ao(1);g.face(x-w/2+.12,x+w/2-.12,y+f+.12,y+f+h-.12,z+d/2+.012);g.quad(x+w/2-.12,y+f+.12,z-d/2-.012,x-w/2+.12,y+f+.12,z-d/2-.012,x-w/2+.12,y+f+h-.12,z-d/2-.012,x+w/2-.12,y+f+h-.12,z-d/2-.012);
  const n=max(1,round(w/1.3));for(let i=0;i<n;i++){const X=x-w/2+w*(i+.5)/n,r=min(w/n,d)*.38;g.mat(0,W.plain).col('#5b5f5f').ao(1).lathe(X,z,[[r,y+f+h],[r,y+f+h+.16],[r*.88,y+f+h+.16],[r*.86,y+f+h+.03],[0,y+f+h+.03]],10);g.col('#2c2e2f');for(let j=0;j<4;j++){const a=j*H+i,cs=cos(a),sn=sin(a),t=.09,Y=y+f+h+.07;g.quad(X-sn*t,Y,z+cs*t,X+sn*t,Y,z-cs*t,X+cs*r*.84+sn*t,Y+.05,z+sn*r*.84-cs*t,X+cs*r*.84-sn*t,Y+.05,z+sn*r*.84+cs*t)}}}
/** glass pyramid over a stairwell */
export function skylight(g,x,z,y,w,d){g.mat(0,W.conc).col('#8b8880').ao(.8,1).box(x-w/2-.1,x+w/2+.1,y,y+.3,z-d/2-.1,z+d/2+.1,31);g.mat(0,W.plain).col('#5f7480').ao(1);const Y=y+.3,t=Y+min(w,d)*.36;g.tri3(x-w/2,Y,z+d/2,x+w/2,Y,z+d/2,x,t,z);g.tri3(x+w/2,Y,z+d/2,x+w/2,Y,z-d/2,x,t,z);g.tri3(x+w/2,Y,z-d/2,x-w/2,Y,z-d/2,x,t,z);g.tri3(x-w/2,Y,z-d/2,x-w/2,Y,z+d/2,x,t,z);g.col('#3c4346');for(const[a,e]of[[1,1],[1,-1],[-1,1],[-1,-1]])g.beam(x+a*w/2,Y,z+e*d/2,x,t+.02,z,.05)}
/** roof terrace near the camera: planks, planters, chairs, parasol, string of lamps */
export function deck(g,x0,x1,z0,z1,y,R){g.mat(0,W.wood).col('#b08a62').ao(1).box(x0,x1,y,y+.12,z0,z1,31);const Y=y+.12;for(const[a,e]of[[x0+.3,z1-.3],[x1-.3,z1-.3],[x0+.3,z0+.3]]){g.mat(0,W.wood).col('#7a5a3e').ao(.8,1).box(a-.28,a+.28,Y,Y+.45,e-.28,e+.28,31);bush(g,a,Y+.42,e,.32,R.range(.5,1),R)}
  const cx=(x0+x1)/2,cz=(z0+z1)/2;g.mat(0,W.plain).col('#d8d4c8').ao(1).cyl(cx,cz,.42,Y+.68,Y+.72,10);g.col('#55585a').cyl(cx,cz,.03,Y,Y+2.3,6);const c=R.pick(['#c9493a','#e6dfcf','#3f6f78','#d8a23c']);g.mat(0,W.awning).col(c).lathe(cx,cz,[[1.25,Y+1.95],[0,Y+2.45]],8);g.ao(.45);for(let i=0;i<8;i++){const a=i*PI/4,e=a+PI/4;g.tri3(cx,Y+2.44,cz,cx+sin(a)*1.25,Y+1.94,cz+cos(a)*1.25,cx+sin(e)*1.25,Y+1.94,cz+cos(e)*1.25)}
  for(let i=0;i<3;i++){const a=i*2.1+R();chair(g,cx+sin(a)*.95,Y,cz+cos(a)*.95,'#e8e4d8',a)}
  g.mat(0,W.plain).col('#2b2a28').ao(1);const p=[[x0+.1,z0+.1],[x1-.1,z0+.1],[x1-.1,z1-.1],[x0+.1,z1-.1]];for(const[a,e]of p)g.beam(a,Y,e,a,Y+2.4,e,.05);for(let i=0;i<4;i++){const[a,e]=p[i],[c2,f]=p[(i+1)%4];for(let j=0;j<4;j++){const t=j/4,u=(j+1)/4,q=t=>Y+2.35-.35*sin(t*PI);g.mat(0,W.plain).col('#2b2a28');g.beam(a+(c2-a)*t,q(t),e+(f-e)*t,a+(c2-a)*u,q(u),e+(f-e)*u,.018);if(j)g.mat(0,W.plain,T.glow).col('#ffd9a0').box(a+(c2-a)*t-.035,a+(c2-a)*t+.035,q(t)-.1,q(t),e+(f-e)*t-.035,e+(f-e)*t+.035,63)}}}
/** washing line across a roof */
export function roofLine(g,x0,x1,z,y,R){g.mat(0,W.plain).col('#6b5a48').ao(1);for(const x of[x0,x1]){g.beam(x,y,z,x,y+2,z,.07);g.beam(x,y+1.95,z-.45,x,y+1.95,z+.45,.05)}g.col('#ddd');for(const q of[-.4,.4])g.beam(x0,y+1.95,z+q,x1,y+1.95,z+q,.015);for(let x=x0+.3;x<x1-.6;x+=R.range(.45,.9))cloth(g,x,R.range(.35,.6),y+1.94,R.range(.55,1.1),z+(R.chance(.5)?.4:-.4),R)}
/** corner stones on both ends of a facade */
export function quoins(g,e,y0,y1,c){g.mat(0,W.stucco).col(c).ao(.95,1);const q=.44;for(let y=y0,i=0;y<y1-.2&&i<60;y+=q,i++)for(const m of[-1,1]){const w=i&1?.38:.6,x0=m<0?-e:e-w;g.box(x0,x0+w,y+.025,min(y1,y+q-.025),0,.07,m<0?25:21)}}
/** flag on a slanted pole over an entrance */
export function flag(g,x,y,c1,c2){g.mat(0,W.plain).col('#c9ccca').ao(1);g.beam(x,y,.05,x,y+1.5,1.7,.06);g.lathe(x,1.72,[[.07,y+1.5],[0,y+1.62]],6);const n=5,P=i=>[1.68-i*.24,y+1.46-i*.215];for(let i=0;i<n;i++){const[a,ya]=P(i),[c,yc]=P(i+1),h=1.05,w=.05*sin(i*1.4),w2=.05*sin((i+1)*1.4);for(const[p,q,col]of[[0,.5,c1],[.5,1,c2]]){g.mat(0,W.stucco).col(col).ao(.85,1);g.quad(x+w,ya-h*q,a,x+w2,yc-h*q,c,x+w2,yc-h*p,c,x+w,ya-h*p,a);g.quad(x+w2-.01,yc-h*q,c,x+w-.01,ya-h*q,a,x+w-.01,ya-h*p,a,x+w2-.01,yc-h*p,c)}}}
