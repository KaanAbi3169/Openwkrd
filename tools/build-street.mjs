// Scanned street props (Poly Haven, CC0; raw/ph/<id>) -> assets/scan.glb/.json, scan.webp (albedo x AO, alpha = gloss), scan_n.webp (normals). usage: node tools/build-street.mjs
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier as S} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),src={},N=4,C=512;
const load=async i=>src[i]??=await io.read(`raw/ph/${i}/${i}.gltf`);
// atlas cells: [asset, material name]
const CELLS=[['barrel_03','barrel_03'],['cardboard_box_01','cardboard_box_01'],['concrete_road_barrier','concrete_road_barrier'],['fire_hydrant','fire_hydrant_aged'],['metal_trash_can','metal_trash_can'],['metal_trash_can','metal_trash_can_rust'],['korean_public_payphone_01','korean_public_payphone_01'],['old_tyre','old_tyre'],
 ['utility_box_01','utility_box_01'],['planter_box_01','planter_box_01'],['trashbag','trashbag'],['street_lamp_01','street_lamp_01'],['plastic_crate_01','plastic_crate_01'],['modular_street_seating','modular_street_seating_timber'],['modular_street_seating','modular_street_seating_supports'],['modular_street_seating','modular_street_seating_armrests']];
const col=[],nor=[];
for(let k=0;k<CELLS.length;k++){const [id,mn]=CELLS[k],d=await load(id),m=d.getRoot().listMaterials().find(m=>m.getName()===mn),im=t=>sharp(Buffer.from(t.getImage())).resize(C,C,{kernel:'lanczos3'}).removeAlpha().toColorspace('srgb');
  const a=await im(m.getBaseColorTexture()).raw().toBuffer(),r=await im(m.getMetallicRoughnessTexture()).raw().toBuffer(),o=Buffer.alloc(C*C*4);let mean=0;for(let i=0;i<C*C;i++)mean+=r[i*3]/C/C;const flat=mean<40;   // some scans ship an empty AO channel
  for(let i=0;i<C*C;i++){const ao=flat?1:Math.pow(r[i*3]/255,.7);for(let c=0;c<3;c++)o[i*4+c]=a[i*3+c]*ao;o[i*4+3]=255-Math.min(247,r[i*3+1])}
  const left=k%N*C,top=(k/N|0)*C;col.push({input:o,raw:{width:C,height:C,channels:4},left,top});nor.push({input:await sharp(Buffer.from(m.getNormalTexture().getImage())).resize(C/2,C/2).removeAlpha().toBuffer(),left:left/2,top:top/2})}
{const px=Buffer.alloc(2048*2048*4);for(const c of col)for(let y=0;y<C;y++)c.input.copy(px,((c.top+y)*2048+c.left)*4,y*C*4,(y+1)*C*4);await sharp(px,{raw:{width:2048,height:2048,channels:4}}).webp({quality:80,alphaQuality:60,exact:true}).toFile('assets/scan.webp')}
await sharp({create:{width:1024,height:1024,channels:3,background:'#8080ff'}}).composite(nor).webp({quality:84}).toFile('assets/scan_n.webp');
// models: parts = [asset, mesh name regex, triangle budget, {p,ry,rx,s}]
const Y=Math.PI,b=(p,ry,s,rx=0)=>({p,ry,s,rx});
const MODELS={
  barrel:[['barrel_03',/./,420,b([0,0,0],0,1.12)]],barrier:[['concrete_road_barrier',/./,420,b([0,0,0],0,1.12)]],
  boxes:[['cardboard_box_01',/./,260,b([0,.02,0],.2,1.25)],['cardboard_box_01',/./,240,b([.55,.02,.1],1.4,1.1)],['cardboard_box_01',/./,200,b([.12,.42,.02],-.5,1)]],
  hydrant:[['fire_hydrant',/Cylinder\.00[6-9]/,1000,b([-.31,0,0],0,1.05)]],
  bin:[['metal_trash_can',/^(Cylinder)$/,800,b([-.54,0,0],0,1.08)]],
  bin2:[['metal_trash_can',/^(Cylinder\.005)$/,800,b([.54,0,0],0,1.08)]],
  payphone:[['korean_public_payphone_01',/./,1100,b([0,0,0],0,1.05)]],
  tires:[['old_tyre',/./,360,b([0,.1,0],.3,1.1,Y/2)],['old_tyre',/./,340,b([.05,.28,.03],1.3,1.1,Y/2)],['old_tyre',/./,320,b([.52,.3,.05],.5,1.05,-.25)]],
  utilbox:[['utility_box_01',/./,700,b([0,0,0],0,1.25)]],planterbox:[['planter_box_01',/./,500,b([0,0,0],0,1.15)]],
  trashbags:[['trashbag',/./,520,b([0,0,0],0,1.3)],['trashbag',/./,460,b([.56,0,.1],2.1,1.15)],['trashbag',/./,440,b([-.5,0,.08],4.2,1.1)],['trashbag',/./,380,b([.14,0,.5],1.1,.95)],['trashbag',/./,360,b([-.14,.36,-.05],3.3,.95)]],
  lamp_old:[['street_lamp_01',/./,1300,b([0,0,0],0,1.15)]],
  bench:[['modular_street_seating',/^(legs_double|legs_single)$/,900,{node:1,p:[1.16,0,0],s:.86}],['modular_street_seating',/^(back_support_[rl]|arm_rest_0[12]|crossbar)$/,900,{node:1,p:[1.16,0,0],s:.86}],['modular_street_seating',/^(seat|seat_back)$/,420,{node:1,p:[1.16,0,0],s:.86}]],
};
const out=new Document(),buf=out.createBuffer(),scene=out.createScene(),meta={},acc=(a,t,n)=>out.createAccessor().setArray(a).setType(t).setNormalized(!!n).setBuffer(buf);
for(const [name,parts] of Object.entries(MODELS)){const P=[],NN=[],U=[],I=[];
  for(const [id,re,budget,t] of parts){const d=await load(id),prims=[];for(const nd of d.getRoot().listNodes()){const m=nd.getMesh();if(!m||!(re.test(m.getName())))continue;for(const pr of m.listPrimitives()){const c=CELLS.findIndex(q=>q[0]===id&&q[1]===pr.getMaterial().getName());if(c>=0)prims.push([nd,pr,c])}}
    const tot=prims.reduce((a,q)=>a+q[1].getIndices().getCount()/3,0);
    for(const [nd,pr,c] of prims){const w=nd.getWorldMatrix(),A=pr.getAttribute('POSITION'),B=pr.getAttribute('NORMAL'),V=pr.getAttribute('TEXCOORD_0'),n=A.getCount(),p=new Float32Array(n*3),q=new Float32Array(n*5),cy=Math.cos(t.ry||0),sy=Math.sin(t.ry||0),cx=Math.cos(t.rx||0),sx=Math.sin(t.rx||0),s=t.s;
      const rot=v=>{let [x,y,z]=v;[y,z]=[y*cx-z*sx,y*sx+z*cx];return[x*cy+z*sy,y,-x*sy+z*cy]};
      for(let i=0;i<n;i++){const e=A.getElement(i,[]),f=B.getElement(i,[]),mv=(v,o)=>[w[0]*v[0]+w[4]*v[1]+w[8]*v[2]+w[12]*o,w[1]*v[0]+w[5]*v[1]+w[9]*v[2]+w[13]*o,w[2]*v[0]+w[6]*v[1]+w[10]*v[2]+w[14]*o];
        const a=t.node?mv(e,1).map((x,k)=>(x+t.p[k])*s):rot(mv(e,1).map(x=>x*s)).map((x,k)=>x+t.p[k]),g=t.node?mv(f,0):rot(mv(f,0)),l=Math.hypot(...g)||1;for(let k=0;k<3;k++){p[i*3+k]=a[k];q[i*5+k]=g[k]/l}const u=V.getElement(i,[]);q[i*5+3]=u[0];q[i*5+4]=u[1]}
      const want=Math.max(8,Math.round(budget*pr.getIndices().getCount()/3/tot))*3;let ix=new Uint32Array(pr.getIndices().getArray());[ix]=S.simplifyWithAttributes(ix,p,3,q,5,[.25,.25,.25,.6,.6],null,want,1,['Prune']);if(ix.length>want*1.35)[ix]=S.simplifySloppy(ix,p,3,null,want,1);
      const map=new Map(),o=P.length/3;for(const v of ix){if(!map.has(v)){map.set(v,P.length/3);P.push(p[v*3],p[v*3+1],p[v*3+2]);NN.push(q[v*5],q[v*5+1],q[v*5+2]);const f=x=>.006+Math.min(1,Math.max(0,x))*.988;U.push((c%N+f(q[v*5+3]))/N,((c/N|0)+f(q[v*5+4]))/N)}I.push(map.get(v))}}}
  const mn=[9,9,9],mx=[-9,-9,-9];P.forEach((v,i)=>{mn[i%3]=Math.min(mn[i%3],v);mx[i%3]=Math.max(mx[i%3],v)});
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(out.createPrimitive().setAttribute('POSITION',acc(new Float32Array(P),'VEC3')).setAttribute('NORMAL',acc(Int8Array.from(NN,x=>Math.round(x*127)),'VEC3',true)).setAttribute('TEXCOORD_0',acc(Uint16Array.from(U,x=>Math.round(x*65535)),'VEC2',true)).setIndices(acc(new Uint16Array(I),'SCALAR')))));
  meta[name]={tris:I.length/3,min:mn.map(x=>+x.toFixed(2)),max:mx.map(x=>+x.toFixed(2))};console.log(name,JSON.stringify(meta[name]))}
const bin=await io.writeBinary(out);fs.writeFileSync('assets/scan.glb',bin);fs.writeFileSync('assets/scan.json',JSON.stringify(meta));console.log('glb',bin.length>>10,'k col',fs.statSync('assets/scan.webp').size>>10,'k nor',fs.statSync('assets/scan_n.webp').size>>10,'k');
