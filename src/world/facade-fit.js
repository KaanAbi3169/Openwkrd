// Street wear of the near facades: moulded shop fronts, belt courses, corner strips, drain pipes, conduits, meters, standpipes, air conditioners, ducts.
// Drawn into the detail chunks only (buildings.js). Everything has its own random stream, so nothing else on the house moves when this file changes.
import {makeRng} from '../core/util.js';import {W,T} from './building-mat.js';import {level} from './building-geo.js';
const {round,max,min,abs,PI}=Math,H=PI/2,IRON='#3b3a38',ZINC='#8b8e8e',COPPER='#6f8a7c';
/** window opening (left, bottom, right, top as fraction of the cell) of the layers that take an air conditioner */
const OPEN={24:[.279,.188,.721,.794],28:[.307,.152,.693,.788]};
function pipe(g,x,z,r,y0,y1,c){g.mat(0,W.plain).col(c).ao(.85,1).cyl(x,z,r,y0,y1,6,r,false);for(let y=y0+1.2;y<y1;y+=2.6)g.box(x-r*1.6,x+r*1.6,y,y+.06,0,z+r*1.15,13)}
/** moulded sign band over a shop front: bead, panels, cornice, consoles, swan neck lamps. x ranges leave the door sign free */
export function fascia(g,b,s,l,k,dx){const e=l/2-.05,y0=2.68,y1=min(3.3,s.gh-.02),c=s.fasc;
  g.mat(0,W.plain).col(c).ao(1).box(-e,e,y0,y1,0,.13,61);
  g.col(c,1.12).ao(.8,1).box(-e,e,y0,y0+.06,0,.2,61);g.box(-e,e,y1-.1,y1-.045,0,.24,61);g.box(-e-.03,e+.03,y1-.045,y1+.02,0,.33,61);
  g.col(c,1.05).ao(.75,1);for(const x of[-e+.13,e-.13]){g.box(x-.13,x+.13,y0-.12,y1-.1,0,.25,61);g.box(x-.1,x+.1,y0-.24,y0-.12,0,.17,61)}   // consoles
  g.near=true;const from=k?-e+.35:dx+.75;for(const m of k?[1]:[-1,1]){const a=k?-e+.35:from,z=e-.35,w=z-a;if(w<1)continue;const n=max(1,round(w/2.2)),q=w/n;for(let i=0;i<n;i++){let x0=a+q*i+.08,x1=a+q*(i+1)-.08;if(m<0)[x0,x1]=[-x1,-x0];const u=y0+.13,v=y1-.17,t=.03;g.col(c,1.2).ao(1);g.box(x0,x1,v-t,v,.13,.155,s.lite?33:61);g.box(x0,x1,u,u+t,.13,.155,s.lite?17:29);g.box(x0,x0+t,u,v,.13,.155,s.lite?1:13);g.box(x1-t,x1,u,v,.13,.155,s.lite?1:13);
      if(s.st!=='times'&&b.district!=='neon'&&(b.seed>>3)%5<3&&y1+.3<s.gh+1&&!(s.form&&b.floors<2)){const x=(x0+x1)/2;g.mat(0,W.plain).col('#22221f').ao(1);g.beam(x,y1,.12,x,y1+.26,.2,.03);g.beam(x,y1+.26,.2,x,y1+.24,.52,.03);const o=g.sub(x,y1+.02,.54,0);g.lathe(0,0,[[.15,0],[.11,.1],[.03,.2]],s.lite?6:8);g.mat(0,W.plain,T.glow).col('#ffd9a0').lathe(0,0,[[0,.03],[.12,.03]],s.lite?5:8);g.pop(o);g.mat(0,W.plain)}}}g.near=false}
/** awning with cheeks, front bar and wall box between a0 and a1 */
export function awning(g,a0,a1,c){const Y=2.66,y=2.24,z=1.2;g.mat(0,W.awning).col(c).ao(1);g.quad(a0,y,z,a1,y,z,a1,Y,.2,a0,Y,.2);
  const n=max(2,round((a1-a0)/.34)),w=(a1-a0)/n;for(let i=0;i<n;i++){const x=a0+w*i,h=.2;g.ao(.9,1).quad(x,y-h*.72,z+.012,x+w,y-h*.72,z+.012,x+w,y,z,x,y,z);g.tri3(x,y-h*.72,z+.012,x+w*.5,y-h,z+.014,x+w,y-h*.72,z+.012)}   // scalloped valance
  g.ao(.42).quad(a1,y-.012,z,a0,y-.012,z,a0,Y-.012,.2,a1,Y-.012,.2);g.ao(.4).quad(a1,y-.15,z-.004,a0,y-.15,z-.004,a0,y,z-.004,a1,y,z-.004);
  g.ao(.8);g.tri3(a0,y,.2,a0,y,z,a0,Y,.2);g.tri3(a1,y,z,a1,y,.2,a1,Y,.2);g.ao(.4);g.tri3(a0+.01,y,z,a0+.01,y,.2,a0+.01,Y,.2);g.tri3(a1-.01,y,.2,a1-.01,y,z,a1-.01,Y,.2);
  g.mat(0,W.plain).col(IRON).ao(.9);g.box(a0,a1,Y-.03,Y+.07,.13,.25,61);for(const x of[a0+.05,a1-.05]){g.beam(x,2.2,.14,x,y-.02,z-.03,.03)}}
/** distance up to which a detail mesh also draws its small fittings (they stand at the end of the index), per quality tier */
export const FINE=[24,34,60,1e9];
export const THIN=.08,PLAIN=[34,46,100,1e9];   // from PLAIN metres on nothing thinner than THIN is drawn
export const fine=(mesh,d,tier)=>level(mesh.geometry,d<FINE[tier]?0:d<PLAIN[tier]?1:2);
const SKIP=new Set(['house','villa','varro','cbank','cars','tanke','club','burger','casino','times']);
/** wear for side k of the main body; bare = wall pieces without openings at street level */
export function wear(g,b,s,v,l,k,bare,busy){if(SKIP.has(s.st))return;const R=makeRng(b.seed^0x7e19^(k*977)),e=l/2,top=v.y1,gh=s.gh,tall=top>40,iron=s.wal>=W.corr,lay=OPEN[s.win],street=!k||b._nb[k].g>6,n=max(1,round(l/s.bay)),bw=l/n,F=round(top/s.fh);
  const up=min(top,gh+s.fh*7);
  // belt courses: a raised band of the same masonry every storey or two
  if(!iron&&!tall&&['tene','brown','loft','brickw'].includes(s.st)&&!s.cast&&R.chance(.75)){const step=R.chance(.5)?1:2;g.mat(0,s.wal).col(s.col,R.pick([.82,.9,1.12])).ao(.9,1);for(let f=2;f<F;f+=step){const y=f*s.fh;g.box(-e,e,y-.16,y+.1,0,.055,f>4?33:49)}}
  // corner strips
  if(!iron&&!tall&&R.chance(.6)&&s.st!=='brickw'){const c=R.pick([s.trim,s.col]);if(R.chance(.5)){g.mat(0,s.wal).col(s.col,1.08).ao(.95,1);for(const x of[-e+.24,e-.24])g.box(x-.24,x+.24,gh+.15,top-.75,0,.075,13)}else{g.mat(0,W.stucco).col(c,1.05).ao(.9,1);const q=s.lite?.6:.42;for(let y=gh+.2,i=0;y<up-1&&i<48;y+=q,i++)for(const m of[-1,1]){const w=i&1?.34:.52,x0=m<0?-e:e-w;g.box(x0,x0+w,y+.02,y+q-.02,0,.05,m<0?i&1?9:9:5)}}}
  // drain pipe with hopper
  if(top<45&&R.chance(street?.55:.9)){const x=(R.chance(.5)?-1:1)*(e-.12),c=R.pick([IRON,ZINC,COPPER,s.trim]);pipe(g,x,.1,.055,.12,top-.7,c);g.lathe(x,.1,[[.06,top-.95],[.15,top-.62],[.15,top-.5]],6);g.beam(x,.14,.1,x,.06,.24,.1)}
  g.near=true;   // small fittings: drawn only close to the camera (fineRange)
  // conduits: a loom along the storey line, drops to meters
  if(!iron&&R.chance(.7)&&top<60){const y=gh+R.range(.22,.34),x0=-e+R.range(.1,.6),x1=e-R.range(.1,1.5),m=max(2,round((x1-x0)/2.4));g.mat(0,W.plain).col('#1d1c1b').ao(1);for(const [dy,sg,t]of[[0,.05,.028],[.05,.09,.018]])for(let i=0;i<m;i++){const a=x0+(x1-x0)*i/m,c=x0+(x1-x0)*(i+1)/m,h=(a+c)/2;g.beam(a,y+dy,.2,h,y+dy-sg,.21,t);g.beam(h,y+dy-sg,.21,c,y+dy,.2,t)}
    const ux=x0+(x1-x0)*R.range(.1,.9);if(F>2&&lay){const cx=(round((ux+e)/bw))*bw-e;if(abs(cx)<e-.2)g.beam(cx,y,.03,cx,min(top-1,y+s.fh*R.int(1,3)),.03,.03)}}
  // street level fittings on free wall
  const free=(bare||[]).map(([a,z])=>[max(a,-e+.35),min(z,e-.35)]).filter(([a,z])=>z-a>.55&&!(busy!=null&&a<=busy&&z>=busy));const spot=w=>{for(let t=0;t<4;t++){const q=free.length&&R.pick(free);if(q&&q[1]-q[0]>w){const x=R.range(q[0]+w/2,q[1]-w/2);free.splice(free.indexOf(q),1);if(x-q[0]>.9)free.push([q[0],x-w/2-.1]);if(q[1]-x>.9)free.push([x+w/2+.1,q[1]]);return x}}return null};
  let x;if(R.chance(.55)&&(x=spot(.5))!=null){g.mat(0,W.plain).col(R.pick(['#8d2a20','#7a6a34','#8d2a20'])).ao(.9,1);g.box(x-.05,x+.05,.42,.62,0,.12,61);for(const q of[-.13,.13]){g.beam(x,.55,.1,x+q,.58,.26,.1);g.beam(x+q,.58,.26,x+q*1.1,.57,.33,.13)}g.col('#b5ab8a').box(x-.2,x+.2,.78,.9,0,.02,29)}
  if(R.chance(.6)&&(x=spot(.6))!=null){const m=R.int(1,3);for(let i=0;i<m;i++){const q=x+(i-(m-1)/2)*.34;g.mat(0,W.plain).col('#7c8184').ao(.85,1);g.box(q-.13,q+.13,1.25,1.62,0,.13,61);g.lathe(q,.13,[[.085,1.36],[.085,1.5],[0,1.53]],8,-H,H);g.col(IRON).beam(q,1.62,.05,q,gh+.2,.05,.035)}}
  if(R.chance(.5)&&(x=spot(.7))!=null){const y=R.range(2,2.5);g.mat(0,W.shutter).col('#8b8e90').ao(.85,1).box(x-.3,x+.3,y,y+.42,0,.07,61);g.mat(0,W.plain).col('#5b5f60');g.box(x-.34,x+.34,y+.42,y+.46,0,.12,61)}
  if(!k&&!s.shop&&!iron){const c='#26251f',d=1.05;for(const m of[-1,1]){const X=m*d;g.mat(0,W.plain).col(c).ao(1);g.box(X-.05,X+.05,2,2.2,0,.03,61);g.beam(X,2.12,.03,X,2.2,.16,.03);g.mat(0,W.plain,T.glow).col('#ffcf8a').lathe(X,.17,[[.06,1.98],[.085,2.1],[.05,2.2]],6);g.mat(0,W.plain).col(c).lathe(X,.17,[[.1,2.2],[0,2.29]],6)}}
  g.near=false;
  // window air conditioners with a stained bracket
  if(lay&&s.st!=='bank'&&top<70)for(let f=1;f<min(F,8);f++)for(let i=0;i<n;i++){if(!R.chance(s.st==='tower'?.05:s.win===24?.05:.13))continue;const X=-e+(i+.5)*bw,y=f*s.fh+lay[1]*s.fh+.05,w=.33;if(s.fire&&!k&&(i<2||i>n-3))continue;g.mat(0,W.plain).col(R.pick(['#b9b5a6','#9a9a94','#c4bfae'])).ao(.75,1).box(X-w,X+w,y,y+.4,-.06,.36,61);g.mat(0,W.shutter).col('#6f716e').ao(1).face(X-w+.05,X+w-.05,y+.05,y+.35,.366);g.near=true;g.mat(0,W.plain).col(IRON);g.beam(X-w+.05,y-.02,.33,X-w+.05,y-.3,.02,.025);g.beam(X+w-.05,y-.02,.33,X+w-.05,y-.3,.02,.025);g.near=false}
  // kitchen duct up the side or rear wall
  if(k&&!street&&s.shop&&top<40&&n>2&&b._nb[k].g>2.6&&R.chance(.7)){const X=-e+round(n*R.range(.3,.7))*bw,q=.21;g.mat(0,W.plain).col('#9a9d9c').ao(.85,1).box(X-q,X+q,2.5,top+1.1,.1,.1+q*2,15);g.box(X-q,X+q,2.2,2.62,-.05,.1+q*2,61);g.col('#7d807f');for(let y=3.6;y<top;y+=1.9)g.box(X-q-.03,X+q+.03,y,y+.05,0,.13+q*2,61);g.lathe(X,.1+q,[[.2,top+1.1],[.2,top+1.45],[.34,top+1.5],[0,top+1.7]],8)}}
