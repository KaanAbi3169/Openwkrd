// Bikes, boat, helicopter (cars: tools/build-cars.mjs) -> assets/vehicles.{glb,json,webp}
// usage: node tools/build-vehicles.mjs     Sources (CC-BY, see docs/CREDITS.md): raw/sfdl/{bobber,hyper,md500,boat3}.glb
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

/* ---- textured: bikes, heli, boat -> own 2048 x 1280 atlas ---- */
const AW=2048,AH=1280,tiles=[];const tile=(x,y,n=512)=>([u,v])=>{u-=Math.floor(u);v-=Math.floor(v);return[(x+1.5+u*(n-3))/AW,(y+1.5+v*(n-3))/AH]};
async function img(tex,fn){const {data}=await sharp(tex.getImage()).resize(512,512,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer({resolveWithObject:true});const o=Buffer.alloc(data.length);for(let i=0;i<data.length;i+=3){const q=fn(data[i],data[i+1],data[i+2],(i/3)%512,(i/3/512)|0);o[i]=Math.min(255,q[0]);o[i+1]=Math.min(255,q[1]);o[i+2]=Math.min(255,q[2])}return{png:await sharp(o,{raw:{width:512,height:512,channels:3}}).png().toBuffer(),px:data}}
const blue=v=>[v*.12,v*.38,v],grey=v=>[v,v,v],luma=(r,g,b)=>.3*r+.59*g+.11*b;
function comps(list){const id=new Map(),key=p=>p.map(x=>x.toFixed(3)).join();const par=[];const g=p=>{const k=key(p);let i=id.get(k);if(i===undefined){i=par.length;id.set(k,i);par.push(i)}return i};const find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};const R=list.map(t=>{const a=t.T.map(v=>g(v.p));par[find(a[1])]=find(a[0]);par[find(a[2])]=find(a[0]);return a[0]});const C=new Map();list.forEach((t,i)=>{const c=find(R[i]);let o=C.get(c);if(!o)C.set(c,o={t:[],a:[1e9,1e9,1e9],b:[-1e9,-1e9,-1e9]});o.t.push(t);t.T.forEach(v=>v.p.forEach((x,k)=>{o.a[k]=Math.min(o.a[k],x);o.b[k]=Math.max(o.b[k],x)}))});return[...C.values()]}
// centre of the lamp faces at the front (1) or rear (-1), for the light sprites
function lampAt(S,f){const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];let n=0;for(let i=0;i<S.count;i++)if(S.s[i]===8&&S.p[i*3+2]*f>0){n++;for(let k=0;k<3;k++){a[k]=Math.min(a[k],S.p[i*3+k]);b[k]=Math.max(b[k],S.p[i*3+k])}}if(!n)throw Error('no lamp');return[0,f3((a[1]+b[1])/2),f3(f>0?b[2]:a[2])]}
// outside views of a triangle list from 90 directions: which triangles are ever seen, and how open the sky is above a vertex
function views(B,clear){const N=640,ND=90,seen=new Uint8Array(B.length),zs=[],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],see=B.map(t=>clear(t));see.forEach((c,i)=>{if(c)seen[i]=1});
 for(let q=0;q<ND;q++){const y=1-1.6*(q+.5)/ND,h=Math.sqrt(1-y*y),an=q*2.39996,D=[Math.cos(an)*h,y,Math.sin(an)*h],U=nrm([D[2],0,-D[0]]),V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]],zb=new Float32Array(N*N).fill(-9),id=new Int32Array(N*N).fill(-1);
  const pr=p=>{const c=[p[0],p[1]-.6,p[2]];return[(dot(c,U)/2.7+.5)*N,(dot(c,V)/2.7+.5)*N,dot(c,D)]};
  B.forEach((t,ti)=>{if(see[ti])return;const [a,b,c]=t.T.map(v=>pr(v.p)),ar=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(ar)<1e-9)return;
   for(let Y=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5));Y+.5<=Math.max(a[1],b[1],c[1])&&Y<N;Y++)for(let X=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5));X+.5<=Math.max(a[0],b[0],c[0])&&X<N;X++){const x=X+.5,y=Y+.5,w1=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/ar,w2=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/ar;if(w1<0||w2<0||w1+w2>1)continue;const z=a[2]+w1*(b[2]-a[2])+w2*(c[2]-a[2]),i=Y*N+X;if(z>zb[i]){zb[i]=z;id[i]=ti}}});
  for(const i of id)if(i>=0)seen[i]=1;zs.push({D,pr,zb})}
 return{seen,ao(S){for(let i=0;i<S.count;i++){if(S.s[i]!==10)continue;const p=S.p.slice(i*3,i*3+3),n=S.n.slice(i*3,i*3+3);let w=0,o=0;for(const {D,pr,zb} of zs){const k=dot(n,D);if(k<.05)continue;w+=k;const [x,y,z]=pr(p.map((v,j)=>v+n[j]*.012)),X=Math.floor(x),Y=Math.floor(y);if(X<0||Y<0||X>=N||Y>=N||z>zb[Y*N+X]-.008)o+=k}const v=Math.round(255*(.3+.7*(w?o/w:1)));S.c[i*4]=S.c[i*4+1]=S.c[i*4+2]=v}return S}}}
const thin=(S,n,err)=>{const nv=S.count,at=new Float32Array(nv*5);for(let i=0;i<nv;i++){at.set(S.n.slice(i*3,i*3+3),i*5);at.set([S.uv[i*2]*8,S.uv[i*2+1]*8],i*5+3)}const [ix,e]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(S.i),new Float32Array(S.p),3,at,5,[.35,.35,.35,.5,.5],null,Math.min(n*3,S.i.length),err,['Prune']);const Q=new Soup(),m=new Map();for(const i of ix){let j=m.get(i);if(j===undefined){j=Q.v(S.p.slice(i*3,i*3+3),S.n.slice(i*3,i*3+3),S.uv.slice(i*2,i*2+2),S.c.slice(i*4,i*4+4),S.s[i]);m.set(i,j)}Q.i.push(j)}console.log('  thin',S.i.length/3,'->',ix.length/3,'err',e.toFixed(4));return Q};
{ // chopper: a one-off custom bike made of plain materials -> colour swatches in the atlas, maker's badges left out
 const d=await io.read('raw/sfdl/bobber.glb'),K=1.1,CX=-.06,SW={chrome:[176,177,180],metall:[128,129,131],black_paint:[26,26,28],black_plastic:[40,40,42],greu_plastic:[60,60,62],brown_skin:[98,74,62],'Material.006':[70,54,48],new_black:[30,30,31],'Material.001':[34,34,35],'Material.004':[38,38,39],Material:[8,8,8],red_paint:[74,74,78],gold_paint:[122,98,82],yelow_plastic:[150,118,98],'BezierCurve.016__0':[38,38,40],material:[23,72,215],'bak.001':[20,62,186],'Material.005':[205,205,206]},names=Object.keys(SW);
 const sx=1792,sy=1024;for(let i=0;i<names.length;i++)tiles.push({left:sx+(i%8)*32,top:sy+(i>>3)*32,input:{create:{width:32,height:32,channels:3,background:{r:SW[names[i]][0],g:SW[names[i]][1],b:SW[names[i]][2]}}}});
 const PIC={'Material.003':[1792,1152],diskl:[1920,1152]};for(const m of d.getRoot().listMaterials()){const t=PIC[m.getName()];if(t)tiles.push({left:t[0],top:t[1],input:await sharp(m.getBaseColorTexture().getImage()).resize(128,128).removeAlpha().modulate({saturation:.25}).png().toBuffer()})}
 const uvOf=m=>{if(PIC[m])return tile(...PIC[m],128);const i=names.indexOf(m);if(i<0)throw Error('material '+m);const u=[(sx+(i%8)*32+16)/AW,(sy+(i>>3)*32+16)/AH];return()=>u};
 const X=p=>[p[2]*K,p[1]*K,-(p[0]-CX)*K],XN=n=>[n[2],n[1],-n[0]],WH={f:['001','090','092','099','113','108','100'],r:['011','089','102','093','112','052','010','098']},wf=X([-.74,.31,0]),wr=X([.62,.31,0]);const B=[],F=[],R=[];
 for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;const nm=n.getName(),L=WH.f.some(k=>nm.startsWith('Cylinder.'+k+'_'))?F:WH.r.some(k=>nm.startsWith('Cylinder.'+k+'_'))?R:B;tris(n,(t,mat)=>{const k=mat.getName();if(k==='hild')return;L.push({T:t.map(v=>({p:X(v.p),n:XN(v.n),uv:v.uv||[0,0]})),k})})}
 const vw=views(B,()=>false),lampOf={fara:[.95,.93,.85],'hild.001':[.6,.02,.02]};
 const soup=(L,o=[0,0,0])=>{const S=new Soup();for(const t of L){const l=lampOf[t.k];push(S,t.T.map(v=>({...v,p:v.p.map((x,k)=>x-o[k])})),l?()=>WHITE:uvOf(t.k),l?col(l):[255,255,255,255],l?8:10)}return weld(S)};
 const SF=soup(F,wf),SR=soup(R,wr),SB=soup(B.filter((t,i)=>vw.seen[i]));
 emit('wheel_bike1_f',thin(SF,3400,.01));emit('wheel_bike1_r',thin(SR,3400,.01));emit('wheel_bike1_f_lo',thin(SF,260,.2));emit('wheel_bike1_r_lo',thin(SR,260,.2));
 const H=vw.ao(thin(SB,20000,.01)),L=thin(SB,1700,.3),[a,b]=H.bb();emit('car_bike1',H);emit('car_bike1_lo',L);meta.bike1={min:a.map(f3),max:b.map(f3),wheelR:.341,wheels:[wf.map(f3),wr.map(f3)],head:lampAt(H,1),tail:lampAt(H,-1),tris:H.i.length/3,lo:L.i.length/3}}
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
 const vw=views(B,t=>{const m=[0,1].map(i=>(t.T[0].uv[i]+t.T[1].uv[i]+t.T[2].uv[i])/3);return alpha(t.k,...m)<90}),seen=vw.seen;
 function alpha(k,u,v){const m=M[k],x=Math.floor((u-Math.floor(u))*m.W),y=Math.floor((v-Math.floor(v))*m.W);return m.a.data[(y*m.W+x)*4+3]}
 function rgb(k,u,v){const m=M[k],x=Math.floor((u-Math.floor(u))*m.W),y=Math.floor((v-Math.floor(v))*m.W);return m.a.data.subarray((y*m.W+x)*4,(y*m.W+x)*4+3)}
 // lamps are cut out of the shell by colour: LAMP(k, rgb, centre) -> linear colour or null
 const LAMP=(k,[r,g,b],p,uv)=>k==='6'&&p[2]>.5&&p[1]>.7&&Math.min(r,g,b)>95&&Math.max(r,g,b)-Math.min(r,g,b)<24&&alpha(k,...uv)>200?[.95,.93,.85]:k==='11'&&p[2]<-.55&&p[1]>.6&&r>150&&b>70&&g<r*.5?[.6,.02,.02]:null;
 const soup=(L,o=[0,0,0])=>{const S=new Soup();for(const t of L){const m=[0,1].map(i=>(t.T[0].uv[i]+t.T[1].uv[i]+t.T[2].uv[i])/3),c=[0,1,2].map(i=>(t.T[0].p[i]+t.T[1].p[i]+t.T[2].p[i])/3),lc=LAMP(t.k,rgb(t.k,...m),c,m),gl=alpha(t.k,...m)<90;push(S,t.T.map(v=>({...v,p:v.p.map((x,k)=>x-o[k])})),lc||gl?()=>WHITE:M[t.k].uv,lc?col(lc):gl?col([.05,.06,.07]):[255,255,255,255],lc?8:gl?1:10)}return weld(S)};
 const V=B.filter((t,i)=>seen[i]);console.log('hyper seen',V.length,'of',B.length);
 const wf=[0,.316,.827],wr=[0,.337,-.827],SF=soup(F,wf),SR=soup(R,wr),SB=soup(V);
 emit('wheel_bike2_f',thin(SF,2600,.02));emit('wheel_bike2_r',thin(SR,2600,.02));emit('wheel_bike2_f_lo',thin(SF,260,.2));emit('wheel_bike2_r_lo',thin(SR,260,.2));
 const H=vw.ao(thin(SB,24000,.02)),L=thin(SB,1700,.3),[a,b]=H.bb();emit('car_bike2',H);emit('car_bike2_lo',L);meta.bike2={min:a.map(f3),max:b.map(f3),wheelR:.316,wheels:[wf,wr],head:lampAt(H,1),tail:lampAt(H,-1),tris:H.i.length/3,lo:L.i.length/3}}
{ // helicopter, civil repaint, rocket pods removed
 const d=await io.read('raw/sfdl/md500.glb'),N=d.getRoot().listNodes().filter(n=>n.getMesh()),by=s=>N.find(n=>n.getName().startsWith(s));const T=await img(by('Helicopter_').getMesh().listPrimitives()[0].getMaterial().getBaseColorTexture(),(r,g,b,x,y)=>{const l=luma(r,g,b);if(x>448&&y>40)return grey(l*.8);if(r>110&&g<80&&b<80)return[r,g*.5,b*.5];if(l>120&&Math.abs(r-b)<30)return grey(l);if(l<22)return grey(l);return blue(185+(l-70)*.18)});tiles.push({left:0,top:512,input:T.png});const uvf=tile(0,512);
 const S=new Soup(),L=[];tris(by('Helicopter_'),t=>L.push({T:t}));for(const c of comps(L)){const w=Math.max(Math.abs(c.a[0]),Math.abs(c.b[0]));if(c.t.length===42&&w>1.5)continue;if(c.t.length===24&&w>1.3)continue;for(const t of c.t)push(S,t.T,uvf,[255,255,255,255],10)}
 tris(by('Cockpit_'),T2=>push(S,T2,()=>WHITE,col([.05,.05,.055]),0));tris(by('Glass_'),T2=>push(S,T2,()=>WHITE,col([.03,.035,.045]),1));
 S.box([-.08,.52,1.62],[.08,.62,1.72],WHITE,col([.95,.93,.85]),8);S.box([-.05,.4,-.3],[.05,.47,-.2],WHITE,col([.6,.02,.02]),8);
 const OZ=.35;S.map(p=>[p[0],p[1],p[2]+OZ]);for(const [nm,node,o] of [['rotor','Top_rotor_',[0,2.6,-.08]],['tailrotor','Tail_Rotor_',[.16,1.79,-4.505]]]){const R=new Soup();tris(by(node),T2=>push(R,T2.map(v=>({...v,p:v.p.map((x,k)=>x-o[k])})),uvf,[255,255,255,255],10));emit('heli_'+nm,weld(R));meta['heli_'+nm]={at:[o[0],o[1],f3(o[2]+OZ)]}}
 finish('heli',S,{ratio:.5,err:.02})}
{ // speedboat
 const d=await io.read('raw/sfdl/boat3.glb'),n=d.getRoot().listNodes().find(n=>n.getMesh());const T=await img(n.getMesh().listPrimitives()[0].getMaterial().getBaseColorTexture(),(r,g,b)=>[r,g,b]);tiles.push({left:512,top:512,input:T.png});const S=new Soup();tris(n,t=>push(S,t,tile(512,512),[255,255,255,255],10));
 S.map(p=>[p[0]*7.6,(p[1]+.075)*7.6,p[2]*7.6]);finish('boat',S,{ratio:.35,err:.03})}
await sharp({create:{width:AW,height:AH,channels:3,background:'#888'}}).composite(tiles).webp({quality:88,smartSubsample:true}).toFile('assets/vehicles.webp');
fs.writeFileSync('assets/vehicles.glb',await io.writeBinary(doc));fs.writeFileSync('assets/vehicles.json',JSON.stringify(meta));
for(const f of ['glb','json','webp'])console.log('vehicles.'+f,fs.statSync('assets/vehicles.'+f).size);console.log(JSON.stringify(meta,null,0));
