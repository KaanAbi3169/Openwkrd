// Suburb houses: every form occurs, the painted door sits in its opening, the way to the door is free, geometry is sound and small enough. node qa/test-forms.mjs
import {launch} from './lib.mjs';let bad=0;const ok=(c,m,x='')=>{console.log((c?'ok   ':'FAIL ')+m,typeof x==='string'?x:JSON.stringify(x));if(!c)bad++};
const g=await launch({q:'tier=1&off=police,traffic,peds,missions,activities,heists,audio&nostory=1',w:844,h:390,seed:3});
const r=await g.ev(async()=>{const G=__G,M=await import('/src/world/building-styles.js'),{Geo}=await import('/src/world/building-geo.js'),{Signs}=await import('/src/world/building-signs.js');
  const o={n:0,forms:{},paint:new Set(),nan:0,open:[],way:[],out:[],float:[],base:0,maxBase:0,near:0,maxNear:0,flat:0};const bg=new Geo(65536),dg=new Geo(65536),sg=new Signs(G.buildings.signMeta);
  for(const b of G.city.buildings){const s=b._spec;if(!b.outer||!s?.form)continue;o.n++;o.forms[s.form]=(o.forms[s.form]||0)+1;o.paint.add(s.wal+s.col+s.tc);b._front=b.set??6;const D=M.DOORS[s.door],c=Math.cos(b.yaw),q=Math.sin(b.yaw);
    bg.reset();bg.rec=null;M.base(bg,sg,b,s,-.5);const t=(bg.ni+bg.J.length)/3;o.base+=t;o.maxBase=Math.max(o.maxBase,t);dg.reset();dg.gnd=()=>0;s.lite=true;M.detail(dg,b,s);const u=(dg.ni+dg.J.length)/3;o.near+=u;o.maxNear=Math.max(o.maxNear,u);
    /* a wall quad that covers the middle of the doorway = opening in the wrong place */
    const I=[...bg.I.subarray(0,bg.ni),...bg.J],L=i=>{const X=bg.P[i*3]-b.x,Z=bg.P[i*3+2]-b.z;return[X*c-Z*q,bg.P[i*3+1]-b.y,X*q+Z*c]};let hit=false,at=0;
    for(let i=0;i<I.length;i+=3){const A=L(I[i]),B=L(I[i+1]),C=L(I[i+2]);if(Math.abs(A[2]-b.d/2)>.02||Math.abs(B[2]-b.d/2)>.02||Math.abs(C[2]-b.d/2)>.02)continue;for(const px of[-D.w*.35,0,D.w*.35]){const sd=(p,q,r)=>(p-r[0])*(q[1]-r[1])-(q[0]-r[0])*(1.2-r[1]),d1=sd(px,A,B),d2=sd(px,B,C),d3=sd(px,C,A);if(!(Math.min(d1,d2,d3)<0&&Math.max(d1,d2,d3)>0))hit=true}}
    if(hit)o.open.push(b.id);
    for(const[g,k]of[[bg,1.4],[dg,9]])for(let i=0;i<g.nv;i++){const X=g.P[i*3]-b.x,Y=g.P[i*3+1]-b.y,Z=g.P[i*3+2]-b.z,x=X*c-Z*q,z=X*q+Z*c;if(!Number.isFinite(X+Y+Z)){o.nan++;continue}if(k<2&&(Math.abs(x)>b.w/2+k||z>b.d/2+2.1||z<-b.d/2-k)||Y>s.vols[0].y1+s.rise+4.6){(o.out.length<6)&&o.out.push([b.id,s.form,+x.toFixed(1),+Y.toFixed(1),+z.toFixed(1)]);break}}
    /* way to the door: 90 cm on both sides of the path stay free of posts, rails, fences and bays */
    M.yardBoxes(b,s,(x,z,hx,hz,h,tag)=>{if(!(hx>0&&hz>0)||Math.abs(x)-hx<.72&&z-hz<b._front)o.way.push([b.id,s.form,tag,+x.toFixed(2),+z.toFixed(2),+hx.toFixed(2),+hz.toFixed(2)])},()=>0)}
  o.paint=o.paint.size;o.base=Math.round(o.base/o.n);o.near=Math.round(o.near/o.n);return o});
console.log(JSON.stringify(r));
ok(['colonial','cross','square','gambrel','ranch','cottage'].every(f=>r.forms[f]>20),'all six forms occur',r.forms);ok(r.paint>120,'many combinations of wall, paint and roof',r.paint);
ok(!r.nan,'no broken vertices');ok(!r.open.length,'the opening in the wall is where the door is',[r.open.length,r.open.slice(0,5)]);ok(!r.out.length,'nothing sticks out of the plot',r.out);
ok(!r.way.length,'the way to the door is free',[r.way.length,r.way.slice(0,4)]);ok(r.base<330,'triangles of walls and roof per house',[r.base,r.maxBase]);ok(r.near<900,'triangles close to the camera per house (phone)',[r.near,r.maxNear]);
/* a person really walks from the pavement to the door */
const walk=await g.ev(async()=>{const G=__G,out=[];const L=G.city.buildings.filter(b=>b.outer&&b._spec?.form&&b.kind==='house'&&b.set>3);for(const f of['colonial','cross','square','gambrel','ranch','cottage']){const b=L.filter(b=>b._spec.form===f)[7],s=Math.sin(b.yaw),c=Math.cos(b.yaw),d=b.set+1;G.player.teleport(b.door.x+s*d,b.door.z+c*d,b.yaw+Math.PI);for(let k=0;k<70;k++){G.sim(.1,1/30);await new Promise(r=>setTimeout(r,8))}
  G.player.teleport(b.door.x+s*d,b.door.z+c*d,b.yaw+Math.PI);G.camera.yaw=b.yaw+Math.PI;const bg=G.input.begin.bind(G.input);G.input.begin=()=>{bg();const P=G.player.pos,a=Math.atan2(b.door.x-P.x,b.door.z-P.z)-G.camera.yaw;G.input.move.x=-Math.sin(a);G.input.move.y=Math.cos(a)};for(let i=0;i<150;i++)G.step(1/30);G.input.begin=bg;const P=G.player.pos;out.push([f,+Math.hypot(P.x-b.door.x,P.z-b.door.z).toFixed(2)])}return out});
ok(walk.every(w=>w[1]<1.5),'a person walks from the pavement to the door',walk);const e=await g.errors();ok(!e.length,'no errors',e);await g.close();console.log(bad?bad+' FAILED':'ALL PASSED');process.exit(bad?1:0);
