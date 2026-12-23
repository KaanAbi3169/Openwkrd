// Turns raw CC0 / CC-BY packs (raw/packs, raw/sfdl) into compact, draw-call-friendly game assets.
// usage: node tools/build-assets.mjs [chars|packs|<pack name>]   (no args = everything)
import {NodeIO,Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplifyPrimitive,prune,dedup} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';import fs from 'fs';
import {PACKS} from './packs.mjs';
await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const only=process.argv[2];
const OUT='assets/';
const lin2=c=>Math.max(0,Math.min(255,Math.round(c*255)));
const mul=(m,p,w=1)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12]*w,m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13]*w,m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]*w];
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};

// generic growable vertex soup -> primitive
class Soup{constructor(){this.p=[];this.n=[];this.uv=[];this.c=[];this.j=[];this.w=[];this.s=[];this.i=[]}get count(){return this.p.length/3}}
function toMesh(doc,name,S,scene,{skin,uv,color,slot,quant}={}){
  const buf=doc.getRoot().listBuffers()[0]||doc.createBuffer();
  const acc=(arr,type,norm)=>doc.createAccessor().setArray(arr).setType(type).setNormalized(!!norm).setBuffer(buf);
  const pr=doc.createPrimitive().setAttribute('POSITION',acc(new Float32Array(S.p),'VEC3'));
  const n8=new Int8Array(S.count*4);for(let i=0;i<S.count;i++)for(let k=0;k<3;k++)n8[i*4+k]=Math.round(S.n[i*3+k]*127);
  // normals as VEC3 int8 (padded by gltf-transform)
  const n3=new Int8Array(S.count*3);for(let i=0;i<n3.length;i++)n3[i]=Math.max(-127,Math.min(127,Math.round(S.n[i]*127)));
  pr.setAttribute('NORMAL',acc(n3,'VEC3',true));
  if(uv)pr.setAttribute('TEXCOORD_0',acc(new Float32Array(S.uv),'VEC2'));
  if(color)pr.setAttribute('COLOR_0',acc(new Uint8Array(S.c),'VEC4',true));
  if(slot)pr.setAttribute('_SLOT',acc(new Uint8Array(S.s),'SCALAR'));
  if(skin){pr.setAttribute('JOINTS_0',acc(new Uint8Array(S.j),'VEC4'));pr.setAttribute('WEIGHTS_0',acc(new Uint8Array(S.w),'VEC4',true))}
  pr.setIndices(acc(S.count>65535?new Uint32Array(S.i):new Uint16Array(S.i),'SCALAR'));
  const node=doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr));scene.addChild(node);return node;
}
function readPrim(S,pr,mtx,{color=[1,1,1,1],slot=0,uvFn,skin,joint}={}){
  const P=pr.getAttribute('POSITION'),N=pr.getAttribute('NORMAL'),U=pr.getAttribute('TEXCOORD_0'),J=pr.getAttribute('JOINTS_0'),W=pr.getAttribute('WEIGHTS_0'),C=pr.getAttribute('COLOR_0');
  const base=S.count,n=P.getCount(),v=[];
  for(let i=0;i<n;i++){
    v.length=3;P.getElement(i,v);S.p.push(...(mtx?mul(mtx,v):v));
    if(N){v.length=3;N.getElement(i,v);S.n.push(...nrm(mtx?mul(mtx,v,0):v))}else S.n.push(0,1,0);
    if(U){const t=[0,0];U.getElement(i,t);S.uv.push(...(uvFn?uvFn(t):t))}else S.uv.push(...(uvFn?uvFn([0,0]):[0,0]));
    const cc=[1,1,1,1];if(C)C.getElement(i,cc);S.c.push(lin2(color[0]*cc[0]),lin2(color[1]*cc[1]),lin2(color[2]*cc[2]),lin2(color[3]));
    S.s.push(slot);
    if(skin){v.length=4;J.getElement(i,v);S.j.push(v[0],v[1],v[2],v[3]);const w=[0,0,0,0];W.getElement(i,w);const s=w[0]+w[1]+w[2]+w[3]||1;let q=w.map(x=>Math.round(x/s*255));q[0]+=255-(q[0]+q[1]+q[2]+q[3]);S.w.push(...q)}
  }
  const I=pr.getIndices();const m=I?I.getCount():n;const flip=mtx&&det(mtx)<0;
  for(let i=0;i<m;i+=3){const a=[0,1,2].map(k=>base+(I?I.getScalar(i+k):i+k));if(flip)a.reverse();S.i.push(...a)}
}
const det=m=>m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5]);
// Simplified copy: weld by position+slot/colour, simplify, then flat-shade.
function lo(S,ratio,err,{skin,keepUV}={}){
  const map=new Map(),pos=[],src=[],rem=new Uint32Array(S.count);
  for(let i=0;i<S.count;i++){const k=[S.p[i*3],S.p[i*3+1],S.p[i*3+2]].map(x=>Math.round(x*2e3)).join()+'|'+S.s[i]+'|'+(keepUV?S.uv.slice(i*2,i*2+2).map(x=>x.toFixed(3)).join():S.c.slice(i*4,i*4+3).join());let r=map.get(k);if(r===undefined){r=pos.length/3;map.set(k,r);pos.push(S.p[i*3],S.p[i*3+1],S.p[i*3+2]);src.push(i)}rem[i]=r}
  const idx=new Uint32Array(S.i.map(i=>rem[i]));
  const [out]=MeshoptSimplifier.simplify(idx,new Float32Array(pos),3,Math.floor(idx.length*ratio/3)*3,err,[]);
  const R=new Soup();
  if(keepUV){ // smooth-ish: reuse source normals
    const rm=new Map();for(const r of out){let q=rm.get(r);if(q===undefined){const i=src[r];q=R.count;rm.set(r,q);R.p.push(...S.p.slice(i*3,i*3+3));R.n.push(...S.n.slice(i*3,i*3+3));R.uv.push(...S.uv.slice(i*2,i*2+2));R.c.push(...S.c.slice(i*4,i*4+4));R.s.push(S.s[i])}R.i.push(q)}return R}
  for(let t=0;t<out.length;t+=3){const q=[0,1,2].map(k=>src[out[t+k]]),a=q.map(i=>S.p.slice(i*3,i*3+3));const u=a[1].map((x,k)=>x-a[0][k]),v=a[2].map((x,k)=>x-a[0][k]);const n=nrm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
    q.forEach((i,k)=>{R.i.push(R.count);R.p.push(...a[k]);R.n.push(...n);R.uv.push(0,0);R.c.push(...S.c.slice(i*4,i*4+4));R.s.push(S.s[i]);if(skin){R.j.push(...S.j.slice(i*4,i*4+4));R.w.push(...S.w.slice(i*4,i*4+4))}})}
  return R;
}
async function save(doc,file){const b=await io.writeBinary(doc);fs.writeFileSync(OUT+file,b);console.log(file,(b.length/1024|0)+'k')}

/* ---------- characters ---------- */
const PARTS=['Head','Body','Legs','Feet'];const OFF={Head:4,Body:8,Legs:13,Feet:17,Bag:20};
export const CHARS={m:{adventurer:'Adventurer',beach:'Beach_Character',suit:'Business_Man',casual:'Casual_Character',farmer:'Farmer',hoodie:'Hoodie_Character',punk:'Punk',swat:'SWAT',worker:'Worker'},
 f:{adventurer:'Adventurer',dress:'Animated_Woman',casual:'Animated_Woman_qJ2gsTUBHL',punk:'Punk',soldier:'Soldier',suit:'Suit',worker:'Worker'}};
async function chars(){
  const doc=new Document(),scene=doc.createScene(),meta={parts:{},rigs:{}};
  for(const g of ['m','f']){
    const dir=`raw/packs/modular-${g==='m'?'men':'women'}/`;
    for(const [id,file] of Object.entries(CHARS[g])){
      const d=await io.read(dir+file+'.glb');
      for(const node of d.getRoot().listNodes().filter(n=>n.getMesh())){
        const nm=node.getName();if(/Pistol|Sword/.test(nm))continue;
        const part=/Head/.test(nm)?'Head':/Body/.test(nm)?'Body':/Legs|Pants/.test(nm)?'Legs':/Feet/.test(nm)?'Feet':'Bag';
        const S=new Soup();let k=OFF[part];const cols={};
        for(const pr of node.getMesh().listPrimitives()){
          const m=pr.getMaterial(),mn=m.getName();let slot;
          if(/^Skin/.test(mn))slot=0;else if(/^Hair|Moustache/.test(mn)||(g==='f'&&part==='Head'&&/DarkBrown|^Red$|^Pink$/.test(mn)&&pr.getAttribute('POSITION').getCount()>1000)||(g==='m'&&id==='punk'&&mn==='Red'))slot=1;
          else if(mn==='Eye'||(g==='f'&&part==='Head'&&mn==='Brown'))slot=2;else if(mn==='Eyebrows')slot=3;else slot=k++;
          cols[slot]=m.getBaseColorFactor().slice(0,3).map(x=>+x.toFixed(4));
          readPrim(S,pr,null,{slot,skin:true});
        }
        const key=`${g}_${id}_${part}`;meta.parts[key]={cols,tris:S.i.length/3};
        toMesh(doc,key,S,scene,{skin:true,slot:true});const L=lo(S,.28,.06,{skin:true});meta.parts[key].lo=L.i.length/3;toMesh(doc,key+'_lo',L,scene,{skin:true,slot:true});
      }
    }
    // rig + clips
    const d=await io.read(dir+Object.values(CHARS[g])[g==='m'?3:2]+'.glb');const r=d.getRoot();
    r.listAnimations().forEach(a=>a.setName(a.getName().split('|').pop()));
    let first=true;for(const n of r.listNodes())if(n.getMesh()){if(first){first=false;const p=n.getMesh().listPrimitives();p.slice(1).forEach(x=>x.dispose());const q=p[0];q.setMaterial(null);const ix=new Uint16Array([0,1,2]);q.setIndices(d.createAccessor().setArray(ix).setType('SCALAR').setBuffer(r.listBuffers()[0]));for(const s of q.listSemantics()){const a=q.getAttribute(s),A=a.getArray(),e=a.getElementSize();q.setAttribute(s,a.clone().setArray(A.slice(0,3*e)))}n.setName('RigDummy')}else n.dispose()}
    // resample: drop constant scale tracks
    for(const a of r.listAnimations())for(const c of a.listChannels())if(c.getTargetPath()==='scale'){c.dispose()}
    await d.transform(prune(),dedup());await save(d,`rig_${g}.glb`);
  }
  await save(doc,'chars.glb');fs.writeFileSync(OUT+'chars.json',JSON.stringify(meta));
}

function mm(a,b){const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}

// optional per-entry colour overrides: e.color '#hex' (whole model) / e.colors {materialName:'#hex'} (sRGB hex -> linear)
const hexLin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
const override=(e,mn)=>{const h=(e.colors&&e.colors[mn])||e.color;return h?hexLin(h):null};
function readObj(S,file,e={}){
  const V=[],N=[],mats={};let cur=[.8,.8,.8];const mtl=file.replace(/\.obj$/,'.mtl');
  if(fs.existsSync(mtl)){let m;for(const l of fs.readFileSync(mtl,'utf8').split('\n')){const t=l.trim().split(/\s+/);if(t[0]==='newmtl')mats[m=t.slice(1).join(' ')]=[.8,.8,.8];if(t[0]==='Kd')mats[m]=t.slice(1,4).map(Number)}}
  const map=new Map();let mn='';
  for(const l of fs.readFileSync(file,'utf8').split('\n')){const t=l.trim().split(/\s+/);
    if(t[0]==='v')V.push(t.slice(1,4).map(Number));else if(t[0]==='vn')N.push(t.slice(1,4).map(Number));else if(t[0]==='usemtl'){mn=t.slice(1).join(' ');cur=override(e,mn)||mats[mn]||cur}
    else if(t[0]==='f'){const c=t.slice(1).map(x=>{const q=x.split('/'),a=q[0]<0?V.length+ +q[0]:q[0]-1,b=q[2]?(q[2]<0?N.length+ +q[2]:q[2]-1):-1;const k=a+'/'+b+'/'+mn;let i=map.get(k);if(i===undefined){i=S.count;map.set(k,i);S.p.push(...V[a]);S.n.push(...(N[b]||[0,1,0]));S.uv.push(0,0);S.c.push(...cur.map(lin2),255);S.s.push(0)}return i});for(let i=1;i+1<c.length;i++)S.i.push(c[0],c[i],c[i+1])}}
}
// "pack:Name" -> finds Name.glb/.gltf/.obj anywhere below raw/packs/pack
function find(ref){if(ref.includes('/'))return 'raw/'+ref;const [pk,n]=ref.split(':');const root='raw/packs/'+pk;let hit;(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.isDirectory())w(d+'/'+e.name);else if([n+'.glb',n+'.gltf',n+'.obj'].includes(e.name))hit=d+'/'+e.name}})(root);return hit||root+'/'+n}

/* ---------- vertex-colour packs (guns, furniture, street props…) see tools/packs.mjs ---------- */
async function pack(name,list){
  const doc=new Document(),scene=doc.createScene(),meta={};
  for(const e of list){
    const f=find(e.file);if(!fs.existsSync(f)){console.log('MISSING',f);continue}
    const S=new Soup();if(f.endsWith('.obj'))readObj(S,f,e);else for(const n of (await io.read(f)).getRoot().listNodes())if(n.getMesh())for(const pr of n.getMesh().listPrimitives()){if(pr.getMode()!==4)continue;const m=pr.getMaterial(),ov=override(e,m?m.getName():'');readPrim(S,pr,n.getWorldMatrix(),{color:ov?[...ov,1]:m?m.getBaseColorFactor():[1,1,1,1]})}
    // rotate (e.yaw in degrees), scale to e.size metres along e.axis (default y), origin bottom-centre (or centre when e.center)
    const yaw=(e.yaw||0)*Math.PI/180,cs=Math.cos(yaw),sn=Math.sin(yaw);
    for(let i=0;i<S.count;i++)for(const A of [S.p,S.n]){const x=A[i*3],z=A[i*3+2];A[i*3]=x*cs+z*sn;A[i*3+2]=-x*sn+z*cs}
    const bb=()=>{const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(let i=0;i<S.count;i++)for(let k=0;k<3;k++){a[k]=Math.min(a[k],S.p[i*3+k]);b[k]=Math.max(b[k],S.p[i*3+k])}return[a,b]};
    let [a,b]=bb();const ax={x:0,y:1,z:2}[e.axis||'y'];const s=e.size/(b[ax]-a[ax]);const o=[(a[0]+b[0])/2,e.center?(a[1]+b[1])/2:a[1],(a[2]+b[2])/2];
    for(let i=0;i<S.count;i++)for(let k=0;k<3;k++)S.p[i*3+k]=(S.p[i*3+k]-o[k])*s;
    [a,b]=bb();let R=S;if(S.i.length/3>(e.maxTris||900))R=lo(S,(e.maxTris||900)/(S.i.length/3),.04);
    toMesh(doc,e.name,R,scene,{color:true});meta[e.name]={size:b.map((x,k)=>+(x-a[k]).toFixed(3)),tris:R.i.length/3};
  }
  await save(doc,name+'.glb');fs.writeFileSync(OUT+name+'.json',JSON.stringify(meta));
}
if(!only||only==='chars')await chars();
for(const [n,l] of Object.entries(PACKS))if(!only||only==='packs'||only===n)await pack(n,l);
