// Vegetation pack: raw/sfdl/palms.glb (CC-BY "Low Poly Palms Pack" by Rusoski) + procedurally painted leaf atlas -> assets/nature.glb/.json/.webp
// usage: node tools/build-nature.mjs     (the atlas stores colour premultiplied in linear space: shader divides by alpha => no fringes in mips)
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
import {createRequire} from 'module';import {serve} from './serve.mjs';const {chromium}=createRequire(import.meta.url)('playwright');
await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const d=await io.read('raw/sfdl/palms.glb');fs.mkdirSync('raw/pw',{recursive:true});fs.writeFileSync('raw/pw/palm0.png',d.getRoot().listTextures()[0].getImage());
const mul=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
function palm(num,height,maxH,maxD,leafTris){
  const N=d.getRoot().listNodes().filter(n=>n.getMesh()&&new RegExp(`^Palm ${num}\\D`).test(n.getName()));const get=n=>{const pr=n.getMesh().listPrimitives()[0],P=pr.getAttribute('POSITION'),U=pr.getAttribute('TEXCOORD_0'),I=pr.getIndices(),M=n.getWorldMatrix();const o={p:[],u:[],i:Array.from(I.getArray()),dry:/Dry/.test(pr.getMaterial().getName())};for(let i=0;i<P.getCount();i++){o.p.push(...mul(M,P.getElement(i,[])));o.u.push(...U.getElement(i,[]))}return o};
  const bark=get(N.find(n=>/Bark/.test(n.getName())));let y0=1e9,y1=-1e9;for(let i=1;i<bark.p.length;i+=3){y0=Math.min(y0,bark.p[i]);y1=Math.max(y1,bark.p[i])}
  // trunk centreline from horizontal slices
  const K=8,sl=Array.from({length:K},()=>[0,0,0,0,0]);const n=bark.p.length/3;for(let i=0;i<n;i++){const y=bark.p[i*3+1],k=Math.min(K-1,Math.floor((y-y0)/(y1-y0)*(K-.001)));const s=sl[k];s[0]+=bark.p[i*3];s[1]+=y;s[2]+=bark.p[i*3+2];s[3]++}
  let pts=sl.filter(s=>s[3]>2).map(s=>[s[0]/s[3],s[1]/s[3],s[2]/s[3]]);pts.forEach((q,k)=>{let r=0,c=0;for(let i=0;i<n;i++)if(Math.abs(bark.p[i*3+1]-q[1])<(y1-y0)/K*.6){r+=Math.hypot(bark.p[i*3]-q[0],bark.p[i*3+2]-q[2]);c++}q.push(r/Math.max(1,c))});
  const sc=height/(y1-0),o=pts[0].slice();const T=p=>[(p[0]-o[0])*sc,p[1]*sc,(p[2]-o[2])*sc];pts=pts.map(q=>[...T(q),Math.max(.09,Math.min(.24,q[3]*sc))]);pts[0][1]=-.3;pts[0][3]*=1.25;
  const pick=(l,m)=>l.length<=m?l:Array.from({length:m},(_,k)=>l[Math.floor(k*l.length/m)]);
  const L=N.filter(n=>/Leaves/.test(n.getName())&&!/Bunch/.test(n.getName())).map(get);const H=pick(L.filter(l=>!l.dry),maxH),D=pick(L.filter(l=>l.dry),maxD);
  const leaves=[...H,...D].map(l=>{const p=[];for(let i=0;i<l.p.length;i+=3)p.push(...T(l.p.slice(i,i+3)));const [ix]=MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(l.i),new Float32Array(p),3,new Float32Array(l.u),2,[.6,.6],null,leafTris*3,1,[]);return{p,u:l.u,i:Array.from(ix),dry:l.dry}});
  let c=pts[pts.length-1],R=0;for(const l of leaves)for(let i=0;i<l.p.length;i+=3)R=Math.max(R,Math.hypot(l.p[i]-c[0],l.p[i+1]-c[1],l.p[i+2]-c[2]));return{trunk:pts,leaves,head:c.slice(0,3),R}}
const palms={palm1:palm(1,9.5,24,9,10),palm2:palm(4,7,22,9,10),palm3:palm(9,.55,11,0,12)};
const s=await serve(0);const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('pageerror',e=>console.log('PAGE',e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text()));
await p.goto(`http://localhost:${s.port}/tools/nature.html`);await p.waitForFunction(()=>window.ready);const o=await p.evaluate(x=>window.run(x),palms);await b.close();s.close();
await sharp(Buffer.from(o.rgba,'base64'),{raw:{width:1024,height:1024,channels:4}}).webp({quality:82,alphaQuality:90,exact:true}).toFile('assets/nature.webp');
const doc=new Document(),buf=doc.createBuffer(),scene=doc.createScene(),meta={_imp:o.imp};const acc=(a,t,n)=>doc.createAccessor().setArray(a).setType(t).setNormalized(!!n).setBuffer(buf);
for(const [name,g] of Object.entries(o.geo)){const c=new Uint8Array(g.c.length/3*4);let mx=[-1e9,-1e9,-1e9],mn=[1e9,1e9,1e9];for(let i=0;i<g.c.length/3;i++){for(let k=0;k<3;k++){c[i*4+k]=Math.min(255,g.c[i*3+k]*200);mx[k]=Math.max(mx[k],g.p[i*3+k]);mn[k]=Math.min(mn[k],g.p[i*3+k])}c[i*4+3]=Math.round(Math.max(0,Math.min(1,g.s[i]))*255)} // rgb = AO*200/255, a = wind sway
  const pr=doc.createPrimitive().setAttribute('POSITION',acc(new Float32Array(g.p),'VEC3')).setAttribute('NORMAL',acc(Int8Array.from(g.n,x=>Math.round(x*127)),'VEC3',true)).setAttribute('TEXCOORD_0',acc(Uint16Array.from(g.uv,x=>Math.round(x*65535)),'VEC2',true)).setAttribute('_AO',acc(c,'VEC4',true)).setIndices(acc(new Uint16Array(g.i),'SCALAR'));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)));meta[name]={size:mx.map((x,k)=>+(x-mn[k]).toFixed(2)),tris:g.i.length/3};console.log(name,JSON.stringify(meta[name]))}
const out=await io.writeBinary(doc);fs.writeFileSync('assets/nature.glb',out);fs.writeFileSync('assets/nature.json',JSON.stringify(meta));console.log('nature.glb',out.length>>10,'k  webp',fs.statSync('assets/nature.webp').size>>10,'k');
