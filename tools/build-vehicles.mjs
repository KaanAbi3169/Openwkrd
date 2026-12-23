// Bikes, boat, helicopter (cars: tools/build-cars.mjs) -> assets/vehicles.{glb,json,webp}
// usage: node tools/build-vehicles.mjs     Sources (CC-BY, see docs/CREDITS.md): raw/sfdl/{bobber,hyper,heli2,runabout}.glb (seats: assets/cabins.glb)
// _slot: 0 body (cars atlas) 1 glass 5 emergency light 8 vertex-colour lamp 10 textured (vehicles.webp: blue hues = paint, warm hues = paint2) 11 paint2
// UV of slots 0/11 point at the pure-paint / pure-white texel of cars.webp. Forward +Z, origin on the ground (boat: water line) between the axles.
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const WHITE=[1568/2048,1056/2048],PAINT=[1632/2048,1056/2048];
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},f3=x=>+x.toFixed(3);
const doc=new Document(),scene=doc.createScene(),buf=doc.createBuffer(),meta={};
class Soup{constructor(){this.p=[];this.n=[];this.uv=[];this.c=[];this.s=[];this.i=[]}get count(){return this.p.length/3}
  v(p,n,uv,c,s){this.p.push(...p);this.n.push(...n);this.uv.push(...uv);this.c.push(...c);this.s.push(s);return this.count-1}
  map(f){for(let i=0;i<this.count;i++){const q=f(this.p.slice(i*3,i*3+3));for(let k=0;k<3;k++)this.p[i*3+k]=q[k]}return this}
  box(a,b,uv,c,s){for(const [ax,sg] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){const u=(ax+1)%3,w=(ax+2)%3,n=[0,0,0];n[ax]=sg;const q=[[a[u],a[w]],[b[u],a[w]],[b[u],b[w]],[a[u],b[w]]].map(([x,y])=>{const p=[];p[ax]=sg>0?b[ax]:a[ax];p[u]=x;p[w]=y;return this.v(p,n,uv,c,s)});this.i.push(...(sg>0?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[2],q[1],q[0],q[3],q[2]]))}}
  bb(){const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(let i=0;i<this.p.length;i++){a[i%3]=Math.min(a[i%3],this.p[i]);b[i%3]=Math.max(b[i%3],this.p[i])}return[a,b]}}
const col=c=>[...c.slice(0,3).map(x=>Math.max(0,Math.min(255,Math.round(x*255)))),255];
function emit(name,S){const acc=(a,t,n)=>doc.createAccessor().setArray(a).setType(t).setNormalized(!!n).setBuffer(buf);const n=new Int8Array(S.n.map(x=>Math.max(-127,Math.min(127,Math.round(x*127)))));
  const pr=doc.createPrimitive().setAttribute('POSITION',acc(new Float32Array(S.p),'VEC3')).setAttribute('NORMAL',acc(n,'VEC3',true)).setAttribute('TEXCOORD_0',acc(new Float32Array(S.uv),'VEC2')).setAttribute('COLOR_0',acc(new Uint8Array(S.c),'VEC4',true)).setAttribute('_SLOT',acc(new Uint8Array(S.s),'SCALAR')).setIndices(acc(new Uint16Array(S.i),'SCALAR'));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)));console.log(name,'tris',S.i.length/3,'verts',S.count)}
function lo(S,ratio,err){const map=new Map(),pos=[],src=[],rem=[];for(let i=0;i<S.count;i++){const k=S.p.slice(i*3,i*3+3).map(x=>Math.round(x*1e3)).join()+'|'+S.s[i]+'|'+S.uv.slice(i*2,i*2+2).map(x=>x.toFixed(3))+'|'+S.c.slice(i*4,i*4+3);let r=map.get(k);if(r===undefined){r=src.length;map.set(k,r);pos.push(...S.p.slice(i*3,i*3+3));src.push(i)}rem.push(r)}
  const [o]=MeshoptSimplifier.simplify(new Uint32Array(S.i.map(i=>rem[i])),new Float32Array(pos),3,Math.floor(S.i.length*ratio/3)*3,err,[]);const R=new Soup();
  for(let t=0;t<o.length;t+=3){const q=[0,1,2].map(k=>src[o[t+k]]),P=q.map(i=>S.p.slice(i*3,i*3+3)),u=P[1].map((x,k)=>x-P[0][k]),v=P[2].map((x,k)=>x-P[0][k]),n=nrm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);q.forEach((i,k)=>R.i.push(R.v(P[k],n,S.uv.slice(i*2,i*2+2),S.c.slice(i*4,i*4+4),S.s[i])))}return R}
function weld(S){const m=new Map(),R=new Soup(),r=[];for(let i=0;i<S.count;i++){const k=S.p.slice(i*3,i*3+3).map(x=>x.toFixed(4)).join()+S.n.slice(i*3,i*3+3).map(x=>x.toFixed(2)).join()+S.uv.slice(i*2,i*2+2).map(x=>x.toFixed(4)).join()+S.c.slice(i*4,i*4+3)+S.s[i];let q=m.get(k);if(q===undefined)m.set(k,q=R.v(S.p.slice(i*3,i*3+3),S.n.slice(i*3,i*3+3),S.uv.slice(i*2,i*2+2),S.c.slice(i*4,i*4+4),S.s[i]));r.push(q)}R.i=S.i.map(i=>r[i]);return R}
// triangles of a node in world space: cb([{p,n,uv}x3], material)
function tris(node,cb){const M=node.getWorldMatrix(),mm=(v,w)=>[0,1,2].map(k=>M[k]*v[0]+M[4+k]*v[1]+M[8+k]*v[2]+M[12+k]*w);for(const pr of node.getMesh().listPrimitives()){const A=pr.getAttribute('POSITION'),N=pr.getAttribute('NORMAL'),U=pr.getAttribute('TEXCOORD_0'),I=pr.getIndices(),n=I?I.getCount():A.getCount();for(let i=0;i<n;i+=3)cb([0,1,2].map(k=>{const j=I?I.getScalar(i+k):i+k;return{p:mm(A.getElement(j,[]),1),n:nrm(mm(N.getElement(j,[]),0)),uv:U?U.getElement(j,[]):[0,0]}}),pr.getMaterial())}}
const push=(S,T,uvf,c,s)=>S.i.push(...T.map(v=>S.v(v.p,v.n,uvf(v.uv),c,s)));
function finish(id,S,{wheels,wheelR,ratio=.35,err=.03,extra={}}){S=weld(S);const [a,b]=S.bb();emit('car_'+id,S);const L=weld(lo(S,ratio,err));emit('car_'+id+'_lo',L);meta[id]={min:a.map(f3),max:b.map(f3),wheelR:f3(wheelR||0),wheels:(wheels||[]).map(w=>w.map(f3)),tris:S.i.length/3,lo:L.i.length/3,...extra}}

/* front end that turns: rotation about the steering axis (point P, unit vector A) */
const turn=(P,A,w)=>{const c=Math.cos(w),s=Math.sin(w),q=v=>{const d=A[0]*v[0]+A[1]*v[1]+A[2]*v[2],x=[A[1]*v[2]-A[2]*v[1],A[2]*v[0]-A[0]*v[2],A[0]*v[1]-A[1]*v[0]];return v.map((e,k)=>e*c+x[k]*s+A[k]*d*(1-c))};return{p:p=>q(p.map((x,k)=>x-P[k])).map((x,k)=>x+P[k]),n:q}};
/** split one soup by a predicate on the welded index of a triangle: body, fork (relative to the pivot) */
const centred=(S,P)=>{const R=new Soup();for(const k of ['p','n','uv','c','s','i'])R[k]=S[k].slice();return R.map(p=>p.map((x,k)=>x-P[k]))};

/* ---- textured: bikes, heli, boat -> own 2048 x 1280 atlas ---- */
const AW=2048,AH=1280,tiles=[];const tile=(x,y,n=512)=>([u,v])=>{u-=Math.floor(u);v-=Math.floor(v);return[(x+1.5+u*(n-3))/AW,(y+1.5+v*(n-3))/AH]};
async function img(tex,fn){const {data}=await sharp(tex.getImage()).resize(512,512,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer({resolveWithObject:true});const o=Buffer.alloc(data.length);for(let i=0;i<data.length;i+=3){const q=fn(data[i],data[i+1],data[i+2],(i/3)%512,(i/3/512)|0);o[i]=Math.min(255,q[0]);o[i+1]=Math.min(255,q[1]);o[i+2]=Math.min(255,q[2])}return{png:await sharp(o,{raw:{width:512,height:512,channels:3}}).png().toBuffer(),px:data}}
const blue=v=>[v*.12,v*.38,v],grey=v=>[v,v,v],luma=(r,g,b)=>.3*r+.59*g+.11*b;
function comps(list){const id=new Map(),key=p=>p.map(x=>x.toFixed(3)).join();const par=[];const g=p=>{const k=key(p);let i=id.get(k);if(i===undefined){i=par.length;id.set(k,i);par.push(i)}return i};const find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};const R=list.map(t=>{const a=t.T.map(v=>g(v.p));par[find(a[1])]=find(a[0]);par[find(a[2])]=find(a[0]);return a[0]});const C=new Map();list.forEach((t,i)=>{const c=find(R[i]);let o=C.get(c);if(!o)C.set(c,o={t:[],a:[1e9,1e9,1e9],b:[-1e9,-1e9,-1e9]});o.t.push(t);t.T.forEach(v=>v.p.forEach((x,k)=>{o.a[k]=Math.min(o.a[k],x);o.b[k]=Math.max(o.b[k],x)}))});return[...C.values()]}
// centre of the lamp faces at the front (1) or rear (-1), for the light sprites
function lampAt(S,f){const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];let n=0;for(let i=0;i<S.count;i++)if(S.s[i]===8&&S.p[i*3+2]*f>0){n++;for(let k=0;k<3;k++){a[k]=Math.min(a[k],S.p[i*3+k]);b[k]=Math.max(b[k],S.p[i*3+k])}}if(!n)throw Error('no lamp');return[0,f3((a[1]+b[1])/2),f3(f>0?b[2]:a[2])]}
// outside views of a triangle list from 90 directions: which triangles are ever seen, and how open the sky is above a vertex
function views(B,clear,SZ=2.7,CY=.6){const QZ=SZ/2.7;const N=640,ND=90,seen=new Uint8Array(B.length),zs=[],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],see=B.map(t=>clear(t));see.forEach((c,i)=>{if(c)seen[i]=1});
 for(let q=0;q<ND;q++){const y=1-1.6*(q+.5)/ND,h=Math.sqrt(1-y*y),an=q*2.39996,D=[Math.cos(an)*h,y,Math.sin(an)*h],U=nrm([D[2],0,-D[0]]),V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]],zb=new Float32Array(N*N).fill(-9),id=new Int32Array(N*N).fill(-1);
  const pr=p=>{const c=[p[0],p[1]-CY,p[2]];return[(dot(c,U)/SZ+.5)*N,(dot(c,V)/SZ+.5)*N,dot(c,D)]};
  B.forEach((t,ti)=>{if(see[ti])return;const [a,b,c]=t.T.map(v=>pr(v.p)),ar=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(ar)<1e-9)return;
   for(let Y=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5));Y+.5<=Math.max(a[1],b[1],c[1])&&Y<N;Y++)for(let X=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5));X+.5<=Math.max(a[0],b[0],c[0])&&X<N;X++){const x=X+.5,y=Y+.5,w1=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/ar,w2=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/ar;if(w1<0||w2<0||w1+w2>1)continue;const z=a[2]+w1*(b[2]-a[2])+w2*(c[2]-a[2]),i=Y*N+X;if(z>zb[i]){zb[i]=z;id[i]=ti}}});
  for(const i of id)if(i>=0)seen[i]=1;zs.push({D,pr,zb})}
 return{seen,ao(S,only=10){for(let i=0;i<S.count;i++){if(only?S.s[i]!==only:![0,10,11,12,18].includes(S.s[i]))continue;const p=S.p.slice(i*3,i*3+3),n=S.n.slice(i*3,i*3+3);let w=0,o=0;for(const {D,pr,zb} of zs){const k=dot(n,D);if(k<.05)continue;w+=k;const [x,y,z]=pr(p.map((v,j)=>v+n[j]*.012*QZ)),X=Math.floor(x),Y=Math.floor(y);if(X<0||Y<0||X>=N||Y>=N||z>zb[Y*N+X]-.008*QZ)o+=k}const v=Math.round(255*(.3+.7*(w?o/w:1)));for(let j=0;j<3;j++)S.c[i*4+j]=Math.round(S.c[i*4+j]*v/255)}return S}}}
const thin=(S,n,err)=>{const nv=S.count,at=new Float32Array(nv*5);for(let i=0;i<nv;i++){at.set(S.n.slice(i*3,i*3+3),i*5);at.set([S.uv[i*2]*8,S.uv[i*2+1]*8],i*5+3)}const [ix,e]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(S.i),new Float32Array(S.p),3,at,5,[.35,.35,.35,.5,.5],null,Math.min(n*3,S.i.length),err,['Prune']);const Q=new Soup(),m=new Map();for(const i of ix){let j=m.get(i);if(j===undefined){j=Q.v(S.p.slice(i*3,i*3+3),S.n.slice(i*3,i*3+3),S.uv.slice(i*2,i*2+2),S.c.slice(i*4,i*4+4),S.s[i]);m.set(i,j)}Q.i.push(j)}console.log('  thin',S.i.length/3,'->',ix.length/3,'err',e.toFixed(4));return Q};
{ // chopper: a one-off custom bike made of plain materials -> colour swatches in the atlas, maker's badges left out
 const d=await io.read('raw/sfdl/bobber.glb'),K=1.1,CX=-.06,SW={chrome:[176,177,180],metall:[128,129,131],black_paint:[26,26,28],black_plastic:[40,40,42],greu_plastic:[60,60,62],brown_skin:[98,74,62],'Material.006':[70,54,48],new_black:[30,30,31],'Material.001':[34,34,35],'Material.004':[38,38,39],Material:[8,8,8],red_paint:[74,74,78],gold_paint:[122,98,82],yelow_plastic:[150,118,98],'BezierCurve.016__0':[38,38,40],material:[23,72,215],'bak.001':[20,62,186],'Material.005':[205,205,206]},names=Object.keys(SW);
 const sx=1792,sy=1024;for(let i=0;i<names.length;i++)tiles.push({left:sx+(i%8)*32,top:sy+(i>>3)*32,input:{create:{width:32,height:32,channels:3,background:{r:SW[names[i]][0],g:SW[names[i]][1],b:SW[names[i]][2]}}}});
 const PIC={'Material.003':[1792,1152],diskl:[1920,1152]};for(const m of d.getRoot().listMaterials()){const t=PIC[m.getName()];if(t)tiles.push({left:t[0],top:t[1],input:await sharp(m.getBaseColorTexture().getImage()).resize(128,128).removeAlpha().modulate({saturation:.25}).png().toBuffer()})}
 const uvOf=m=>{if(PIC[m])return tile(...PIC[m],128);const i=names.indexOf(m);if(i<0)throw Error('material '+m);const u=[(sx+(i%8)*32+16)/AW,(sy+(i>>3)*32+16)/AH];return()=>u};
 const X=p=>[p[2]*K,p[1]*K,-(p[0]-CX)*K],XN=n=>[n[2],n[1],-n[0]],WH={f:['001','090','092','099','113','108','100'],r:['011','089','102','093','112','052','010','098']},wf=X([-.74,.31,0]),wr=X([.62,.31,0]);const B=[],F=[],R=[],FP=[0,.93,.405],FA=nrm([0,.919,-.395]);
 for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;const nm=n.getName();let y0=9,z0=9,z1=-9;tris(n,t=>t.forEach(v=>{const q=X(v.p);y0=Math.min(y0,q[1]);z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2])}));const fork=z0>.28&&(z0+z1)/2>.39||y0>1&&z0>.15,L=WH.f.some(k=>nm.startsWith('Cylinder.'+k+'_'))?F:WH.r.some(k=>nm.startsWith('Cylinder.'+k+'_'))?R:B;tris(n,(t,mat)=>{const k=mat.getName();if(k==='hild')return;L.push({fork,T:t.map(v=>({p:X(v.p),n:XN(v.n),uv:v.uv||[0,0]})),k})})}
 const vw=views(B,()=>false),lampOf={fara:[.95,.93,.85],'hild.001':[.6,.02,.02]};
 const soup=(L,o=[0,0,0])=>{const S=new Soup();for(const t of L){const l=lampOf[t.k];push(S,t.T.map(v=>({...v,p:v.p.map((x,k)=>x-o[k])})),l?()=>WHITE:uvOf(t.k),l?col(l):[255,255,255,255],l?8:10)}return weld(S)};
 const SF=soup(F,wf),SR=soup(R,wr),SB=soup(B.filter((t,i)=>vw.seen[i]));
 emit('wheel_bike1_f',thin(SF,3400,.01));emit('wheel_bike1_r',thin(SR,3400,.01));emit('wheel_bike1_f_lo',thin(SF,260,.2));emit('wheel_bike1_r_lo',thin(SR,260,.2));
 const vis=B.filter((t,i)=>vw.seen[i]),SN=soup(vis.filter(t=>!t.fork)),SG=soup(vis.filter(t=>t.fork));console.log('chopper fork',SG.i.length/3,'frame',SN.i.length/3);const kf=SG.i.length/(SG.i.length+SN.i.length),H=vw.ao(thin(SN,Math.round(20000*(1-kf)),.01)),FK=vw.ao(thin(SG,Math.round(20000*kf),.01)),L=thin(SB,1700,.3),[a,b]=SB.bb();emit('car_bike1',H);emit('fork_bike1',centred(FK,FP));emit('car_bike1_lo',L);meta.bike1={min:a.map(f3),max:b.map(f3),fork:{at:FP,axis:FA.map(f3)},wheelR:.341,wheels:[wf.map(f3),wr.map(f3)],head:lampAt(FK,1),tail:lampAt(H,-1),tris:H.i.length/3,lo:L.i.length/3}}
{ // sport bike: 260 k triangles -> what can be seen from outside, simplified with normals and UVs kept
 const d=await io.read('raw/sfdl/hyper.glb'),LEAN=5.46*Math.PI/180,up=(p,q=Math.cos(LEAN),w=Math.sin(LEAN))=>[p[0]*q-p[1]*w,p[0]*w+p[1]*q,p[2]],M={};   // the original leans on its side stand

 const nm=s=>s.replace('bike_lowblinn','').replace('SG','');
 const LAY={6:[1024,0,512],7:[1536,0,512],11:[1024,512,512],12:[1536,512,512],8:[1024,1024,256],9:[1280,1024,256],10:[1536,1024,256]};
 for(const m of d.getRoot().listMaterials()){const k=nm(m.getName()),[x,y,n]=LAY[k];const a=await sharp(m.getBaseColorTexture().getImage()).ensureAlpha().raw().toBuffer({resolveWithObject:true}),W=a.info.width,ot=m.getOcclusionTexture(),oc=ot?await sharp(ot.getImage()).resize(W,W).removeAlpha().raw().toBuffer():null;
  const o=Buffer.alloc(W*W*3);for(let i=0;i<W*W;i++){let [r,g,b]=a.data.subarray(i*4,i*4+3);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=(mx-mn)/(mx+1);let q;
   if((k==='9'||k==='10')&&sat<.4){const l=Math.min(luma(r,g,b),62);q=l<34?[40,40,41]:grey(l)}                        // tyre maker's lettering goes
   else if(r>g&&g>b&&sat>.4&&g/r>.5&&(k==='6'||k==='7'))q=blue(Math.min(255,mx*.86));                                   // bodywork takes the paint colour
   else if(r>g&&g>b&&sat>.4&&g/r>.35)q=[r*.8,r*.66,r*.55];                                                            // fork tubes: bronze
   else if((k==='6'||k==='7')&&sat<.12&&mn>200)q=blue(219);else if(sat>.3)q=[mx*.72,mn*.35,mn*.35];else q=[r,g,b];
   const f=oc?.45+.55*oc[i*3]/255:1;for(let c=0;c<3;c++)o[i*3+c]=Math.min(255,q[c]*f)}
  tiles.push({left:x,top:y,input:await sharp(o,{raw:{width:W,height:W,channels:3}}).resize(n,n,{kernel:'lanczos3'}).png().toBuffer()});M[k]={a,W,uv:tile(x,y,n)}}
 const B=[],F=[],R=[];for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;tris(n,(t,mat)=>{const k=nm(mat.getName());(k==='10'?R:k==='9'?F:B).push({T:t.map(v=>({p:up(v.p),n:up(v.n),uv:v.uv})),k})})}
 // connected parts -> front end: everything of the running gear in front, without fairing, lamps, dash and head stock. The source is parked on full lock: straighten it
 const FP=[0,.75,.62],FA=nrm([0,.914,-.407]),LOCK=.22;{const id=new Map(),par=[],f=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x},key=p=>{const q=p.map(x=>x.toFixed(4)).join();let i=id.get(q);if(i===undefined){i=par.length;par.push(i);id.set(q,i)}return i};const I=B.map(t=>{const q=t.T.map(v=>key(v.p));par[f(q[1])]=f(q[0]);par[f(q[2])]=f(q[0]);return q[0]}),C=new Map();
  B.forEach((t,i)=>{const r=f(I[i]);let c=C.get(r);if(!c)C.set(r,c={k:t.k,a:[9,9,9],b:[-9,-9,-9]});for(const v of t.T)for(let q=0;q<3;q++){c.a[q]=Math.min(c.a[q],v.p[q]);c.b[q]=Math.max(c.b[q],v.p[q])}});
  for(const c of C.values()){const m=[0,1,2].map(q=>(c.a[q]+c.b[q])/2);c.fork=c.k==='12'&&c.a[2]>.4&&c.b[2]<1.02&&m[2]>.46&&(c.b[1]<.68||!(Math.abs(m[0])<.006||Math.abs(m[0])<.085&&(m[2]>.77||c.a[1]>.995)||c.a[1]>1.03))}
  const T=turn(FP,FA,-LOCK),fix=t=>t.T.forEach(v=>{v.p=T.p(v.p);v.n=T.n(v.n)});let k=0;B.forEach((t,i)=>{if(C.get(f(I[i])).fork){t.fork=true;fix(t);k++}});F.forEach(fix);console.log('sport fork',k)}
 const vw=views(B,t=>{const m=[0,1].map(i=>(t.T[0].uv[i]+t.T[1].uv[i]+t.T[2].uv[i])/3);return alpha(t.k,...m)<90}),seen=vw.seen;
 function alpha(k,u,v){const m=M[k],x=Math.floor((u-Math.floor(u))*m.W),y=Math.floor((v-Math.floor(v))*m.W);return m.a.data[(y*m.W+x)*4+3]}
 function rgb(k,u,v){const m=M[k],x=Math.floor((u-Math.floor(u))*m.W),y=Math.floor((v-Math.floor(v))*m.W);return m.a.data.subarray((y*m.W+x)*4,(y*m.W+x)*4+3)}
 // lamps are cut out of the shell by colour: LAMP(k, rgb, centre) -> linear colour or null
 const LAMP=(k,[r,g,b],p,uv)=>k==='6'&&p[2]>.5&&p[1]>.7&&Math.min(r,g,b)>95&&Math.max(r,g,b)-Math.min(r,g,b)<24&&alpha(k,...uv)>200?[.95,.93,.85]:k==='11'&&p[2]<-.55&&p[1]>.6&&r>150&&b>70&&g<r*.5?[.6,.02,.02]:null;
 const soup=(L,o=[0,0,0])=>{const S=new Soup();for(const t of L){const m=[0,1].map(i=>(t.T[0].uv[i]+t.T[1].uv[i]+t.T[2].uv[i])/3),c=[0,1,2].map(i=>(t.T[0].p[i]+t.T[1].p[i]+t.T[2].p[i])/3),lc=LAMP(t.k,rgb(t.k,...m),c,m),gl=alpha(t.k,...m)<90;push(S,t.T.map(v=>({...v,p:v.p.map((x,k)=>x-o[k])})),lc||gl?()=>WHITE:M[t.k].uv,lc?col(lc):gl?col([.05,.06,.07]):[255,255,255,255],lc?8:gl?1:10)}return weld(S)};
 const V=B.filter((t,i)=>seen[i]);console.log('hyper seen',V.length,'of',B.length);
 {const a=[9,9,9],b=[-9,-9,-9];for(const t of F)for(const v of t.T)for(let q=0;q<3;q++){a[q]=Math.min(a[q],v.p[q]);b[q]=Math.max(b[q],v.p[q])}console.log('front wheel box',a.map(f3),b.map(f3))}
 const wf=[0,.316,.827],wr=[0,.337,-.827],SF=soup(F,wf),SR=soup(R,wr),SB=soup(V);
 emit('wheel_bike2_f',thin(SF,2600,.02));emit('wheel_bike2_r',thin(SR,2600,.02));emit('wheel_bike2_f_lo',thin(SF,260,.2));emit('wheel_bike2_r_lo',thin(SR,260,.2));
 const SN=soup(V.filter(t=>!t.fork)),SG=soup(V.filter(t=>t.fork)),kf=SG.i.length/(SG.i.length+SN.i.length);console.log('fork share',f3(kf));const H=vw.ao(thin(SN,Math.round(24000*(1-kf)),.02)),FK=vw.ao(thin(SG,Math.round(24000*kf),.02)),L=thin(SB,1700,.3),[a,b]=SB.bb();emit('car_bike2',H);emit('fork_bike2',centred(FK,FP));emit('car_bike2_lo',L);meta.bike2={min:a.map(f3),max:b.map(f3),fork:{at:FP,axis:FA.map(f3)},wheelR:.316,wheels:[wf,wr],head:lampAt(H,1),tail:lampAt(H,-1),tris:H.i.length/3,lo:L.i.length/3}}
// generic pieces for heli and boat
function ball(S,c,r,cl,slot,uv=WHITE,n=10){const o=S.count;for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){const t=a/n*Math.PI,f=b/n*2*Math.PI,q=[Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)];S.v(q.map((x,k)=>c[k]+x*r),q,uv,cl,slot)}const w=n+1;for(let a=0;a<n;a++)for(let b=0;b<n;b++){const i=o+a*w+b;S.i.push(i,i+1,i+w+1,i,i+w+1,i+w)}}
// vertex AO from the depth pictures of views(): v = open share of the sky, 0.3 .. 1
const G255=[255,255,255,255];
/* cabins that ride with the vehicle pack (same format as assets/cabins.glb, same atlas) */
const {MeshoptDecoder}=await import('meshoptimizer');await MeshoptDecoder.ready;const cabDoc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read('assets/cabins.glb');
/** triangles of a donor cabin whose vertices all lie in a box */
function donor(id,a,b){const pr=cabDoc.getRoot().listNodes().find(n=>n.getName()==='cab_'+id).getMesh().listPrimitives()[0],A=k=>pr.getAttribute(k),I=pr.getIndices().getArray(),o=[];for(let t=0;t<I.length;t+=3){const T=[0,1,2].map(k=>{const j=I[t+k];return{p:A('POSITION').getElement(j,[]),n:A('NORMAL').getElement(j,[]),uv:A('TEXCOORD_0').getElement(j,[]),c:col(A('COLOR_0').getElement(j,[])),s:A('_SLOT').getScalar(j)}});if(T.every(v=>v.s===0&&v.p.every((x,k)=>x>=a[k]&&x<=b[k])))o.push(T)}return o}
const DARK=[1300/2048,400/1024],PANEL=(u,v)=>[(1024+u*512)/2048,(768+v*205)/1024];
function screen(S,c,w,h,tilt,slot,tile){const cs=Math.cos(tilt),sn=Math.sin(tilt),n=[0,sn,-cs],q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{const u=(1+x)/2,v=(1-y)/2;return S.v([c[0]-x*w/2,c[1]+y*h/2*cs,c[2]+y*h/2*sn],n,tile?[(tile[0]+u*tile[2])/2048,(tile[1]+v*tile[2])/1024]:PANEL(u,v),tile?[u*255,v*255,255,255]:G255,slot)});S.i.push(q[0],q[1],q[2],q[0],q[2],q[3])}
{ // light twin helicopter: hollow shell with cut-out windows -> real cockpit behind clear glass
 const d=await io.read('raw/sfdl/heli2.glb'),K=1.08,O=[0,-1.5,1.2],X=(p,o=O)=>p.map((x,k)=>(x-o[k])*K),N=new Map(d.getRoot().listNodes().filter(n=>n.getMesh()).map(n=>[+n.getName().split('_')[1],n]));
 const get=(id,o)=>{const L=[];tris(N.get(id),T=>L.push(T.map(v=>({...v,p:X(v.p,o)}))));return L},add=(S,id,c,s,o)=>{for(const T of get(id,o))push(S,T,()=>s===0||s===11?PAINT:WHITE,c,s)},small=(id,c,s,n,e,o)=>{const S=new Soup();add(S,id,c,s,o);return thin(weld(S),n,e)},join=(S,Q)=>{const b=S.count;for(const k of ['p','n','uv','c','s'])for(const x of Q[k])S[k].push(x);for(const x of Q.i)S.i.push(x+b)};
 const TRIM=col([.022,.023,.025]),STEEL=col([.05,.052,.055]);const S=new Soup();
 join(S,small(4,G255,0,4900,.004));for(const id of [34,37,52])add(S,id,G255,0);add(S,15,G255,0);add(S,7,G255,11);for(const id of [5,8,35,38,28,17,18])add(S,id,TRIM,12);
 for(const id of [20,22,40,42])add(S,id,col([.03,.035,.045]),1);
 for(const id of [44,46,48])join(S,small(id,STEEL,12,id===48?1300:1100,.02));
 ball(S,X([0,-1.02,3.55]),.085,col([.95,.93,.85]),8);ball(S,X([0,-.33,-4.42]),.04,col([.9,.9,.9]),8);ball(S,X([0,1.93,-4.3]),.045,col([.6,.02,.02]),8);
 // inner walls of the cabin: dark lining instead of paint
 {const n0=S.i.length;let k=0;for(let t=0;t<n0;t+=3){const q=[0,1,2].map(j=>S.i[t+j]);if(S.s[q[0]]!==0)continue;const c=[0,1,2].map(a=>q.reduce((m,i)=>m+S.p[i*3+a],0)/3),n=[0,1,2].map(a=>q.reduce((m,i)=>m+S.n[i*3+a],0)/3);if(c[2]<-.3||c[2]>3.5||c[1]>2.35)continue;const ax=[0,1.45,Math.min(2.4,Math.max(.6,c[2]))];if(n.reduce((m,x,a)=>m+x*(c[a]-ax[a]),0)<-.02){k++;q.forEach((i,j)=>{S.i[t+j]=S.v(S.p.slice(i*3,i*3+3),S.n.slice(i*3,i*3+3),WHITE,col([.045,.046,.05]),12)})}}console.log('  lining',k);
  for(const z of [.2,.6,1,1.5,2,2.4,2.8,3.2]){let lo=9,hi=-9,w=0;for(let i=0;i<S.count;i++)if(S.s[i]===0&&Math.abs(S.p[i*3+2]-z)<.12){const y=S.p[i*3+1];lo=Math.min(lo,y);hi=Math.max(hi,y);if(Math.abs(y-.9)<.12)w=Math.max(w,Math.abs(S.p[i*3]))}console.log('  hull z',z,lo.toFixed(2),hi.toFixed(2),'half width at floor',w.toFixed(2))}}
 const B=[];for(let t=0;t<S.i.length;t+=3)B.push({T:[0,1,2].map(k=>({p:S.p.slice(S.i[t+k]*3,S.i[t+k]*3+3)}))});const vw=views(B,()=>false,11,1.2);
 for(const [nm,ids,o] of [['rotor',[[10,TRIM],[11,col([.55,.42,.02])],[13,STEEL],[30,STEEL],[32,STEEL]],[.023,1.42,1.565]],['tailrotor',[[50,STEEL]],[0,.415,-3.615]]]){let R=new Soup();for(const [id,c] of ids){const n=N.get(id).getMesh().listPrimitives()[0].getIndices().getCount()/3;n>1000?join(R,small(id,c,12,id===10?2400:700,.01,o)):add(R,id,c,12,o)}R=weld(R);emit('heli_'+nm,R);meta['heli_'+nm]={at:X(o).map(f3)}}
 // cockpit: four seats of the donor cabin, console, two screens, two dials, sticks and pedals
 const C=new Soup(),seat=[...donor('pickup',[.08,.5,-.1],[.66,1.4,.68])],F=.78;for(const [x,z] of [[.37,1.55],[-.37,1.55],[.37,.62],[-.37,.62]])for(const T of seat)C.i.push(...T.map(v=>C.v([(v.p[0]-.37)*1.02+x,v.p[1]-.53+F+.17,v.p[2]-.3+z],v.n,v.uv,v.c,0)));
 const G=(a,b,k=200)=>C.box(a,b,DARK,[k,k,k,255],0);G([-.6,F-.02,.1],[.6,F+.02,2.45],150);G([-.42,F-.02,2.45],[.42,F+.02,2.9],150);G([-.11,F,1.35],[.11,F+.36,2.35],190);for(const x of [.37,-.37])for(const z of [1.32,.4])G([x-.2,F,z],[x+.2,F+.18,z+.42],110);G([-.62,F+.56,2.38],[.62,F+.74,2.6],210);G([-.2,F,2.3],[.2,F+.58,2.58],190);G([-.62,F,.1],[.62,F+1.2,.14],150);
 for(const x of [.37,-.37]){G([x-.012,F,2.02],[x+.012,F+.54,2.044],120);G([x-.03,F+.5,1.99],[x+.03,F+.62,2.05],120);for(const q of [-.1,.1])G([x+q-.04,F+.06,2.5],[x+q+.04,F+.16,2.53],110)}
 screen(C,[0,F+.65,2.375],.26,.15,.2,2);screen(C,[.37,F+.65,2.375],.42,.16,.2,2);screen(C,[-.37,F+.65,2.375],.42,.16,.2,2);screen(C,[.46,F+.65,2.368],.13,.13,.2,3,[1792,256,256]);screen(C,[.28,F+.65,2.368],.13,.13,.2,4,[1792,512,256]);
 const H=vw.ao(weld(S),0),[a,b]=H.bb(),L=thin(H,1500,.25);emit('car_heli',H);emit('car_heli_lo',L);emit('cab_heli',weld(C));
 meta.heli={min:a.map(f3),max:b.map(f3),wheelR:0,wheels:[],tris:H.i.length/3,lo:L.i.length/3,cab:{wheel:[.37,F+.4,2.05],axis:[0,0,-1],r:.1,eye:[.37,F+1.16,1.62],look:.8,tris:C.i.length/3}}}
{ // varnished wooden runabout, own colours: painted hull, oxblood and cream leather; lettering, flag and maker's marks left out
 const d=await io.read('raw/sfdl/runabout.glb'),K=.84,O=[0,-.72,.3],X=p=>p.map((x,k)=>(x-O[k])*K),mats=d.getRoot().listMaterials(),TX={},CR=[.68,.62,.5],OX=[.2,.022,.018];
 // name of the material -> tile; teal becomes oxblood leather, white cream
 const POS={Mat_3:[512,512,512],blanc:[0,512,256],Mat_0:[256,512,256],'Mat.1':[0,768,256],Mat_2:[256,768,256],'Mat.4_0':[0,1024,256],'Mat.1_0':[256,1024,256],'Mat.1_1':[512,1024,256],jonction:[768,1024,256],arriere:[0,256,256],Cube_2_1__0:[256,256,256]};
 for(const m of mats){const t=POS[m.getName()];if(!t)continue;const {data,info}=await sharp(m.getBaseColorTexture().getImage()).resize(t[2],t[2],{fit:'fill'}).removeAlpha().raw().toBuffer({resolveWithObject:true});for(let i=0;i<data.length;i+=3){const [r,g,b]=data.subarray(i,i+3),l=luma(r,g,b);if(b>r+40){const k=l/140;data[i]=124*k;data[i+1]=40*k;data[i+2]=36*k}else if(m.getName()==='blanc'&&l>150){data[i]=216;data[i+1]=207;data[i+2]=188}}
  tiles.push({left:t[0],top:t[1],input:await sharp(data,{raw:info}).png().toBuffer()});TX[m.getName()]=t}
 const CHR=[(1792+16)/AW,(1024+16)/AH],S=new Soup(),C=new Soup(),bad=new Map();
 const skip=/^(Extrude_(3|2|1|4)_Mat|Extrude_Mat|flag|Cube_2_4_2|configcars|Paresoleil)/,wheel=/^(Subdivision_Surface_4_|Cylinder_3_(chrome|Mat))/;
 const cap={'Subdivision_Surface_4_rouge_0':500,'PONT_1_Mat_0':1100};
 for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;const nm=n.getName();if(skip.test(nm))continue;let Q=new Soup();const w=wheel.test(nm);
  tris(n,(t,mat)=>{const k=mat.getName(),T=t.map(v=>({...v,p:X(v.p)}));if(w){push(Q,T,()=>DARK,[230,230,230,255],1);return}
   const cu=[0,1].map(i=>Math.floor((T[0].uv[i]+T[1].uv[i]+T[2].uv[i])/3)),tl=TX[k];
   if(/^coque/.test(nm))push(Q,T,()=>PAINT,G255,0);else if(/^bande/.test(nm))push(Q,T,()=>PAINT,G255,11);else if(k==='Mat.1_2')push(Q,T,()=>WHITE,col([.03,.035,.045]),19);
   else if(/^fond/.test(nm))push(Q,T,()=>WHITE,col([.16,.03,.025]),12);
   else if(tl){for(const v of T)for(const i of [0,1]){const q=v.uv[i]-cu[i];if(q<-.01||q>1.01)bad.set(nm,(bad.get(nm)||0)+1)}const f=v=>Math.min(1,Math.max(0,v));push(Q,T.map(v=>({...v,uv:v.uv.map((x,i)=>f(x-cu[i]))})),([u,v])=>[(tl[0]+1.5+u*(tl[2]-3))/AW,(tl[1]+1.5+v*(tl[2]-3))/AH],G255,18)}
   else if(/chrome|Mat\.3/i.test(k))push(Q,T,()=>CHR,G255,10);
   else push(Q,T,()=>WHITE,col(k==='material'?CR:k==='rouge'?OX:k==='Mat_1'?[.1,.03,.008]:mat.getBaseColorFactor()),12)});
  Q=weld(Q);const nt=Q.i.length/3,lim=cap[nm]||(/^assise.*_Mat/.test(nm)?1100:/^assise.*rouge/.test(nm)?500:/^fond/.test(nm)?900:/^(PONT_Mat|coque)/.test(nm)?1900:/^Extrude_2_2/.test(nm)?1300:/^(Symmetry|marche|Sweep_2|PARE)/.test(nm)?900:Math.max(60,Math.min(260,Math.round(nt*.4))));if(nt>lim)Q=thin(Q,lim,.012);
  const D=w?C:S,b=D.count;for(const k of ['p','n','uv','c','s'])for(const x of Q[k])D[k].push(x);for(const x of Q.i)D.i.push(x+b)}
 console.log('  uv outside a tile',[...bad]);
 // lining of the open cockpit: hull seen from inside, and a sole under the slats
 {const n0=S.i.length;for(let t=0;t<n0;t+=3){const q=[0,1,2].map(j=>S.i[t+j]);if(S.s[q[0]]!==0)continue;const c=[1,2].map(a=>q.reduce((m,i)=>m+S.p[i*3+a],0)/3);if(c[0]<.05||c[1]<-.75||c[1]>2.3)continue;S.i.push(...[q[0],q[2],q[1]].map(i=>S.v(S.p.slice(i*3,i*3+3).map((x,k)=>k?x:x*.985),S.n.slice(i*3,i*3+3).map(x=>-x),WHITE,col([.05,.012,.009]),12)))}
  S.box([-1.02,.08,-.7],[1.02,.115,2.05],WHITE,col([.045,.02,.01]),12);S.box([-1.05,.1,-.62],[1.05,.76,-.58],WHITE,col([.06,.016,.012]),12);S.box([-1,.1,2.0],[1,1.0,2.04],WHITE,col([.03,.012,.008]),12)}
 const lb=X([0,.6,5.2]);ball(S,[.07,lb[1],lb[2]],.035,col([.05,.8,.15]),8);ball(S,[-.07,lb[1],lb[2]],.035,col([.8,.03,.02]),8);ball(S,X([0,.2,-4.1]),.04,col([.95,.93,.85]),8);
 const B=[];for(let t=0;t<S.i.length;t+=3)B.push({T:[0,1,2].map(k=>({p:S.p.slice(S.i[t+k]*3,S.i[t+k]*3+3)}))});const vw=views(B.filter((t,i)=>S.s[S.i[i*3]]!==19),()=>false,9.6,.6),H=vw.ao(weld(S),0),[a,b]=H.bb(),L=thin(H,1800,.25);
 const wb=C.bb(),wc=[0,1,2].map(k=>f3((wb[0][k]+wb[1][k])/2));wc[2]=f3(wb[0][2]+.05);emit('car_boat',H);emit('car_boat_lo',L);emit('cab_boat',weld(C));
 meta.boat={min:a.map(f3),max:b.map(f3),wheelR:0,wheels:[],head:[.07,f3(lb[1]),f3(lb[2])],tail:[.03,...X([0,.2,-4.15]).slice(1).map(f3)],tris:H.i.length/3,lo:L.i.length/3,cab:{open:1,wheel:wc,axis:[0,0,-1],r:.3,eye:[wc[0],f3(wc[1]+.5),f3(wc[2]-.62)],look:.8,tris:C.i.length/3}}}
/* bus and fire engine: their source has no interior. Dashboard, wheel, pedals and seats of the truck cabin, own floor, benches, grab poles and bulkhead */
{const inBox=(id,a,b,slot=0)=>{const pr=cabDoc.getRoot().listNodes().find(n=>n.getName()==='cab_'+id).getMesh().listPrimitives()[0],A=k=>pr.getAttribute(k),I=pr.getIndices().getArray(),o=[];for(let t=0;t<I.length;t+=3){const T=[0,1,2].map(k=>{const j=I[t+k];return{p:A('POSITION').getElement(j,[]),n:A('NORMAL').getElement(j,[]),uv:A('TEXCOORD_0').getElement(j,[]),c:A('COLOR_0').getElement(j,[]).map(x=>Math.round(x*255)),s:A('_SLOT').getScalar(j)}});if(T.every(v=>(slot<0?v.s>0:v.s===slot)&&v.p.every((x,k)=>x>=a[k]&&x<=b[k])))o.push(T)}return o};
 const ALL=[[-9,-9,-9],[9,9,9]],CM=JSON.parse(fs.readFileSync('assets/cabins.json')).truck,dash=[...inBox('truck',[-1.02,1.05,2.09],[1.0,1.72,2.95]),...inBox('truck',[-.37,.77,2.08],[.36,1.4,2.84])].filter((T,i,L)=>i===L.findIndex(q=>q.every((v,k)=>v.p.every((x,a)=>x===T[k].p[a])))),live=inBox('truck',...ALL,-1),seat=inBox('truck',[.25,.94,1.2],[.9,2.08,2.3]);
 const sm=new Soup();for(const T of seat)sm.i.push(...T.map(v=>sm.v(v.p,v.n,v.uv,v.c,0)));const seatLo=thin(weld(sm),110,.12),SX=.575;console.log('truck parts',dash.length,live.length,seat.length,seatLo.i.length/3);
 const put=(C,L,f,s)=>{for(const T of L)C.i.push(...T.map(v=>C.v(f(v.p),v.n,v.uv,v.c,s??v.s)))},putLo=(C,f)=>{const b=C.count;for(let i=0;i<seatLo.count;i++)C.v(f(seatLo.p.slice(i*3,i*3+3)),seatLo.n.slice(i*3,i*3+3),seatLo.uv.slice(i*2,i*2+2),seatLo.c.slice(i*4,i*4+4),0);C.i.push(...seatLo.i.map(i=>i+b))};
 const base=(C,dz,kx)=>{const f=p=>[p[0]*kx,p[1],p[2]+dz];put(C,dash,f);put(C,live,f);put(C,seat,f,0);put(C,seat.map(T=>T.map(v=>({...v,p:[v.p[0]-2*SX,...v.p.slice(1)]}))),f,0);const cab={wheel:[CM.wheel[0]*kx,CM.wheel[1],CM.wheel[2]+dz].map(f3),axis:CM.axis,r:CM.r,eye:[CM.eye[0]*kx,CM.eye[1],CM.eye[2]+dz].map(f3),look:CM.look};return cab};
 const G=C=>(a,b,k=190)=>C.box(a,b,DARK,[k,k,k,255],0);
 {const C=new Soup(),dz=.84,kx=.93,cab=base(C,dz,kx),g=G(C),z=dz-.92; // crew bench behind the driver, wall to the pump room
  for(const x of [SX,-SX])put(C,seat.map(T=>T.map(v=>({...v,p:[v.p[0]-SX+x,...v.p.slice(1)]}))),p=>[p[0]*kx,p[1],p[2]+z],0);
  g([-1.06,.74,.98],[1.06,.78,3.7],150);g([-1.06,.78,.94],[1.06,2.42,.99],170);g([-.16,.78,2.2],[.16,1.32,3.1],200);for(const x of [.98,-.98])g([x-.015,1,1.72],[x+.015,2.35,1.75],255);
  const W=weld(C);emit('cab_firetruck',W);meta.firetruck={cab:{...cab,tris:W.i.length/3}}}
 {const C=new Soup(),dz=2.12,kx=.95,cab=base(C,dz,kx),g=G(C);
  for(let k=1;k<=10;k++)for(const x of [.62,-.62]){const z=dz-k*.85;putLo(C,p=>[(p[0]-SX)*1.4+x,p[1],p[2]+z]);if(k%2){const px=Math.sign(x)*.2;g([px-.016,.79,z+1.3],[px+.016,2.56,z+1.332],255)}}
  g([-1.04,.74,-5.3],[1.04,.79,5],150);for(const x of [.62,-.62]){g([x-.4,.79,-5.2],[x+.4,.95,3.0],120);g([x*1.05-.014,2.3,-5],[x*1.05+.014,2.328,3.4],255)}   // plinth under the benches, hand rails
  g([.12,.79,3.3],[1.02,1.62,3.33],180);g([-1.02,.79,3.3],[-.5,1.5,3.33],180);
  const W=weld(C);emit('cab_bus',W);meta.bus={cab:{...cab,tris:W.i.length/3}}}}
await sharp({create:{width:AW,height:AH,channels:3,background:'#888'}}).composite(tiles).webp({quality:88,smartSubsample:true}).toFile('assets/vehicles.webp');
fs.writeFileSync('assets/vehicles.glb',await io.writeBinary(doc));fs.writeFileSync('assets/vehicles.json',JSON.stringify(meta));
for(const f of ['glb','json','webp'])console.log('vehicles.'+f,fs.statSync('assets/vehicles.'+f).size);console.log(JSON.stringify(meta,null,0));
