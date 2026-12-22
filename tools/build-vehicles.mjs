// Extra vehicles (vans, bus, trucks, bikes, boat, helicopter …) -> assets/vehicles.{glb,json,webp}
// usage: node tools/build-vehicles.mjs     Sources (CC-BY, see docs/CREDITS.md): raw/sfdl/{vehpack,moto,moto2,md500,boat3}.glb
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

/* ---- rgsdev pack: flat coloured ---- */
{const d=await io.read('raw/sfdl/vehpack.glb');const all=d.getRoot().listNodes();
 const V={van:['Van',.92,/dark_blue/],ambulance:['Ambulance',.92,/white/],truck:['Truck',.92,/dark_green/],bus:['Bus',.86,/light_blue/],limo:['Limousine',.82,/black/],monster:['Monster Truck',.95,/light_blue/],firetruck:['Firetruck',.92,/red/],muscle:['Muscle',.82,/./],roadster:['Roadster',.8,/body_blue/]};
 for(const [id,[nm,sc,paintRe]] of Object.entries(V)){const root=all.find(n=>n.getName()===nm);const S=new Soup();const W=all.filter(n=>n.getName().startsWith(nm+' wheel')&&!n.getName().endsWith('_0'));
  const wl=W.map(w=>{const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];w.traverse(n=>{if(n.getMesh())tris(n,T=>T.forEach(v=>v.p.forEach((x,k)=>{a[k]=Math.min(a[k],x);b[k]=Math.max(b[k],x)})))});return{c:a.map((x,k)=>(x+b[k])/2),r:(b[1]-a[1])/2,w:b[0]-a[0]}});
  const cx=wl.reduce((s,w)=>s+w.c[0],0)/wl.length,zs=wl.map(w=>w.c[2]),cz=(Math.min(...zs)+Math.max(...zs))/2;
  const big={n:0};if(id==='muscle'){const cnt={};root.listChildren().forEach(n=>{const m=n.getMesh()?.listPrimitives()[0];if(m)cnt[m.getMaterial().getName()]=m.getIndices().getCount()});big.n=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0][0]}
  root.listChildren().forEach(n=>{if(!n.getMesh())return;tris(n,(T,m)=>{const k=m.getName(),c=m.getBaseColorFactor();let s=0,uv=WHITE,cc=c;
    if(/window/.test(k)){s=1;cc=[.03,.035,.045]}else if(/headlight/.test(k)){s=8;cc=[.95,.93,.85]}else if(/rear_light/.test(k)){s=8;cc=[.6,.02,.02]}else if(/siren/.test(k)){s=5;cc=[.05,.1,.8]}
    else if(id==='muscle'?k===big.n:paintRe.test(k)){uv=PAINT;cc=[1,1,1]}else if(/black/.test(k))cc=[.018,.018,.02];else if(id==='muscle'&&!/white/.test(k)){s=11;uv=PAINT;cc=[1,1,1]}
    if(id==='firetruck'&&/body_grey/.test(k))cc=[.5,.53,.58];push(S,T,()=>uv,col(cc),s)})});
  S.map(p=>[(p[0]-cx)*sc,p[1]*sc,(p[2]-cz)*sc]);let wheels=wl.map(w=>[(w.c[0]-cx)*sc,w.r*sc,(w.c[2]-cz)*sc]);
  if(id==='truck'){const cut=.45,sh=2.3;const sft=p=>p[2]<cut?[p[0],p[1],p[2]-sh]:p;S.map(sft);wheels=wheels.map(sft);S.box([-1.16,1.02,-4.55],[1.16,3.3,.42],PAINT,[255,255,255,255],11);S.box([-1.18,.9,-4.57],[1.18,1.02,.42],WHITE,[14,14,15,255],0);for(const sg of [-1,1])S.box([sg>0?.72:-1,.62,-4.62],[sg>0?1:-.72,.74,-4.56],WHITE,[153,5,5,255],8);
    const zz=wheels.map(w=>w[2]),c2=(Math.min(...zz)+Math.max(...zz))/2;S.map(p=>[p[0],p[1],p[2]-c2]);wheels.forEach(w=>w[2]-=c2)}
  wheels.sort((a,b)=>b[2]-a[2]||b[0]-a[0]);finish(id,S,{wheels,wheelR:wl[0].r*sc,extra:{wheelW:f3(wl[0].w*sc)}})}}

/* ---- textured: bikes, heli, boat -> own 1024 atlas ---- */
const tiles=[];const tile=(x,y)=>([u,v])=>{u-=Math.floor(u);v-=Math.floor(v);return[(x+1.5+u*509)/1024,(y+1.5+v*509)/1024]};
async function img(tex,fn){const {data}=await sharp(tex.getImage()).resize(512,512,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer({resolveWithObject:true});const o=Buffer.alloc(data.length);for(let i=0;i<data.length;i+=3){const q=fn(data[i],data[i+1],data[i+2],(i/3)%512,(i/3/512)|0);o[i]=Math.min(255,q[0]);o[i+1]=Math.min(255,q[1]);o[i+2]=Math.min(255,q[2])}return{png:await sharp(o,{raw:{width:512,height:512,channels:3}}).png().toBuffer(),px:data}}
const blue=v=>[v*.12,v*.38,v],grey=v=>[v,v,v],luma=(r,g,b)=>.3*r+.59*g+.11*b;
function comps(list){const id=new Map(),key=p=>p.map(x=>x.toFixed(3)).join();const par=[];const g=p=>{const k=key(p);let i=id.get(k);if(i===undefined){i=par.length;id.set(k,i);par.push(i)}return i};const find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};const R=list.map(t=>{const a=t.T.map(v=>g(v.p));par[find(a[1])]=find(a[0]);par[find(a[2])]=find(a[0]);return a[0]});const C=new Map();list.forEach((t,i)=>{const c=find(R[i]);let o=C.get(c);if(!o)C.set(c,o={t:[],a:[1e9,1e9,1e9],b:[-1e9,-1e9,-1e9]});o.t.push(t);t.T.forEach(v=>v.p.forEach((x,k)=>{o.a[k]=Math.min(o.a[k],x);o.b[k]=Math.max(o.b[k],x)}))});return[...C.values()]}
// source x = forward -> +Z
async function bike(id,file,tx,ty,len,fw,rw,fn,lamp){const d=await io.read('raw/sfdl/'+file);const node=d.getRoot().listNodes().find(n=>n.getMesh()&&n.getMesh().listPrimitives()[0].getAttribute('TEXCOORD_0'));const tex=node.getMesh().listPrimitives()[0].getMaterial().getBaseColorTexture();const T=await img(tex,fn);tiles.push({left:tx,top:ty,input:T.png});
  const L=[];tris(node,t=>L.push({T:t}));const xs=L.flatMap(t=>t.T.map(v=>v.p[0])),zs=L.flatMap(t=>t.T.map(v=>v.p[2]));const sc=len/(Math.max(...xs)-Math.min(...xs)),cz=(Math.min(...zs)+Math.max(...zs))/2,cx=(fw[0]+rw[0])/2,y0=Math.min(fw[1]-fw[2],rw[1]-rw[2]);const X=p=>[(p[2]-cz)*-sc,(p[1]-y0)*sc,(p[0]-cx)*sc],XN=n=>[-n[2],n[1],n[0]];
  const B=new Soup(),F=new Soup(),R=new Soup();const uvf=tile(tx,ty);
  for(const c of comps(L)){let S=B,o=null;for(const [w,W] of [[fw,F],[rw,R]])if(c.a[0]>w[0]-w[2]*1.04&&c.b[0]<w[0]+w[2]*1.04&&c.a[1]>w[1]-w[2]*1.04&&c.b[1]<w[1]+w[2]*1.04&&c.b[2]-c.a[2]<w[2]*.7&&Math.abs((c.a[0]+c.b[0])/2-w[0])+Math.abs((c.a[1]+c.b[1])/2-w[1])<w[2]*1.1){S=W;o=X([w[0],w[1],cz])}
    for(const t of c.t){const u=[0,1,2].reduce((a,k)=>{const q=t.T[k].uv;a[0]+=q[0]/3;a[1]+=q[1]/3;return a},[0,0]);const px=(Math.floor((u[1]-Math.floor(u[1]))*512)*512+Math.floor((u[0]-Math.floor(u[0]))*512))*3;const lc=lamp&&S===B&&lamp(T.px[px],T.px[px+1],T.px[px+2],X(t.T[0].p));
      const V=t.T.map(v=>{const p=X(v.p);if(o){p[0]-=o[0];p[1]-=o[1];p[2]-=o[2]}return{p,n:XN(v.n),uv:v.uv}});push(S,V,lc?()=>WHITE:uvf,lc?col(lc):[255,255,255,255],lc?8:10)}}
  const w=[fw,rw].map(w=>X([w[0],w[1],cz]));emit('wheel_'+id+'_f',weld(F));emit('wheel_'+id+'_r',weld(R));emit('wheel_'+id+'_f_lo',weld(lo(F,.2,.06)));emit('wheel_'+id+'_r_lo',weld(lo(R,.2,.06)));finish(id,B,{wheels:w,wheelR:fw[2]*sc,ratio:.3,err:.03})}
await bike('bike1','moto.glb',0,0,2.42,[-1553.52,146.97,21.12],[-1660.15,146.1,19.6],(r,g,b)=>r-b>45?blue(Math.min(255,Math.max(r,g,b)*1.25)):grey(luma(r,g,b)*1.15),(r,g,b,p)=>p[2]>.62&&p[1]>.95&&p[1]<1.18&&luma(r,g,b)>120?[.95,.93,.85]:null);
await bike('bike2','moto2.glb',512,0,2.08,[10.49,.67,.89],[5.815,.795,.915],(r,g,b)=>g-Math.max(r,b)>6?blue(g>130&&r<60?215:Math.min(255,70+g*1.6)):r-b>40?[r,g,b]:grey(luma(r,g,b)*(luma(r,g,b)>200?.5:1)),(r,g,b,p)=>r>150&&g>160&&b<130?[.95,.93,.85]:r>150&&g>90&&g<170&&b<120?[.9,.35,.03]:r>110&&g<70?[.6,.02,.02]:null);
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
await sharp({create:{width:1024,height:1024,channels:3,background:'#888'}}).composite(tiles).webp({quality:88,smartSubsample:true}).toFile('assets/vehicles.webp');
fs.writeFileSync('assets/vehicles.glb',await io.writeBinary(doc));fs.writeFileSync('assets/vehicles.json',JSON.stringify(meta));
for(const f of ['glb','json','webp'])console.log('vehicles.'+f,fs.statSync('assets/vehicles.'+f).size);console.log(JSON.stringify(meta,null,0));
