// Workshop props (Poly Haven, CC0; raw/shop/<id>, old_tyre from raw/ph) -> assets/shop.glb/.json, shop.webp (albedo x AO, alpha = gloss), shop_n.webp (normal xy, B = metalness).
// usage: node tools/build-shop.mjs
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier as S} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),A=2048,src={};
const load=async i=>src[i]??=await io.read(fs.existsSync(`raw/shop/${i}`)?`raw/shop/${i}/${i}.gltf`:`raw/ph/${i}/${i}.gltf`);
// name: [asset, triangles, scale, material]; cells of 512 px, the hand tools share one cell of four 256 px parts
const BIG={chest:['metal_tool_chest',3000,1],cart:['tool_cart',2600,1],shelf:['steel_frame_shelves_01',1500,.1],toolbox:['metal_toolbox',1500,1],vice:['bench_vice_01',1100,1],jerrycan:['metal_jerrycan_green',1100,1],oiltin:['oil_tin',500,1],cans:['spray_paint_bottles_02',900,1],
  extinguisher:['korean_fire_extinguisher_01',1300,1],stool:['metal_stool_01',1100,1],welder:['portable_welding_cart',3600,1],drill:['old_drill_press',2200,1],handtruck:['hand_truck',1500,1],barrel:['Barrel_01',900,1],tyre:['old_tyre',900,1]};
const SMALL={wrench:['combination_wrench',260,1.5],adjustable:['adjustable_wrench',320,1.4],hammer:['cross_pein_hammer',260,1.1],pipewrench:['pipe_wrench',420,1.1]};
const cells=[...Object.entries(BIG).map(([n,a],i)=>[n,a,i%4*512,(i>>2)*512,512]),...Object.entries(SMALL).map(([n,a],i)=>[n,a,1536+i%2*256,1536+(i>>1)*256,256])];
const col=Buffer.alloc(A*A*4),nor=Buffer.alloc(A/2*A/2*3),out=new Document(),buf=out.createBuffer(),scene=out.createScene(),meta={},acc=(a,t,n)=>out.createAccessor().setArray(a).setType(t).setNormalized(!!n).setBuffer(buf);
for(const [name,[id,budget,scale],X,Y,C] of cells){const d=await load(id),mats=d.getRoot().listMaterials(),mt=mats.find(m=>m.getAlphaMode()!=='BLEND'),im=(t,c)=>sharp(Buffer.from(t.getImage())).resize(c,c,{kernel:'lanczos3'}).removeAlpha().toColorspace('srgb').raw().toBuffer(),h=C/2;
  const [a,r,n,rs]=await Promise.all([im(mt.getBaseColorTexture(),C),im(mt.getMetallicRoughnessTexture(),C),im(mt.getNormalTexture(),h),im(mt.getMetallicRoughnessTexture(),h)]);let mean=0;for(let i=0;i<C*C;i++)mean+=r[i*3]/C/C;const flat=mean<40;
  for(let y=0;y<C;y++)for(let x=0;x<C;x++){const i=(y*C+x)*3,o=((Y+y)*A+X+x)*4,ao=flat?1:Math.pow(r[i]/255,.7);for(let c=0;c<3;c++)col[o+c]=a[i+c]*ao;col[o+3]=255-Math.min(247,r[i+1])}
  for(let y=0;y<h;y++)for(let x=0;x<h;x++){const i=(y*h+x)*3,o=((Y/2+y)*A/2+X/2+x)*3;nor[o]=n[i];nor[o+1]=n[i+1];nor[o+2]=rs[i+2]}
  const prims=[];for(const nd of d.getRoot().listNodes()){const m=nd.getMesh();if(m)for(const p of m.listPrimitives())if(p.getMaterial()===mt)prims.push([nd,p])}
  const tot=prims.reduce((s,q)=>s+q[1].getIndices().getCount()/3,0),P=[],NN=[],U=[],I=[];
  for(const [nd,pr] of prims){const w=nd.getWorldMatrix(),pa=pr.getAttribute('POSITION'),na=pr.getAttribute('NORMAL'),ua=pr.getAttribute('TEXCOORD_0'),N=pa.getCount(),p=new Float32Array(N*3),q=new Float32Array(N*5);
    for(let i=0;i<N;i++){const e=pa.getElement(i,[]),f=na.getElement(i,[]),u=ua.getElement(i,[]),g=[0,1,2].map(k=>w[k]*f[0]+w[4+k]*f[1]+w[8+k]*f[2]),l=Math.hypot(...g)||1;for(let k=0;k<3;k++){p[i*3+k]=(w[k]*e[0]+w[4+k]*e[1]+w[8+k]*e[2]+w[12+k])*scale;q[i*5+k]=g[k]/l}q[i*5+3]=u[0];q[i*5+4]=u[1]}
    const have=pr.getIndices().getCount()/3,want=Math.max(8,Math.round(budget*have/tot))*3;let ix=new Uint32Array(pr.getIndices().getArray());if(want<ix.length){[ix]=S.simplifyWithAttributes(ix,p,3,q,5,[.25,.25,.25,.6,.6],null,want,1,['Prune']);if(ix.length>want*1.4)[ix]=S.simplifySloppy(ix,p,3,null,want,1)}
    const map=new Map(),f=x=>.006+Math.min(1,Math.max(0,x-Math.floor(x)))*.988;for(const v of ix){if(!map.has(v)){map.set(v,P.length/3);P.push(p[v*3],p[v*3+1],p[v*3+2]);NN.push(q[v*5],q[v*5+1],q[v*5+2]);U.push((X+f(q[v*5+3])*C)/A,(Y+f(q[v*5+4])*C)/A)}I.push(map.get(v))}}
  const mn=[9,9,9],mx=[-9,-9,-9];P.forEach((v,i)=>{mn[i%3]=Math.min(mn[i%3],v);mx[i%3]=Math.max(mx[i%3],v)});
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(out.createPrimitive().setAttribute('POSITION',acc(new Float32Array(P),'VEC3')).setAttribute('NORMAL',acc(Int8Array.from(NN,x=>Math.round(x*127)),'VEC3',true)).setAttribute('TEXCOORD_0',acc(Uint16Array.from(U,x=>Math.round(x*65535)),'VEC2',true)).setIndices(acc(new Uint16Array(I),'SCALAR')))));
  meta[name]={tris:I.length/3,min:mn.map(x=>+x.toFixed(2)),max:mx.map(x=>+x.toFixed(2))};console.log(name,JSON.stringify(meta[name]))}
await sharp(col,{raw:{width:A,height:A,channels:4}}).webp({quality:78,alphaQuality:60,exact:true}).toFile('assets/shop.webp');await sharp(nor,{raw:{width:A/2,height:A/2,channels:3}}).webp({quality:82}).toFile('assets/shop_n.webp');
fs.writeFileSync('assets/shop.glb',await io.writeBinary(out));fs.writeFileSync('assets/shop.json',JSON.stringify(meta));for(const f of ['glb','webp'])console.log(f,fs.statSync('assets/shop.'+f).size>>10,'k');console.log('n',fs.statSync('assets/shop_n.webp').size>>10,'k');
