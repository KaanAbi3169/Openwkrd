// Shared source loader for tools/build-people.mjs: reads a character GLB into one soup (metres, y up, facing +z, feet at y=0) with materials and joints.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {Matrix4,Vector3,Matrix3} from 'three';import sharp from 'sharp';
export const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
/** height = standing height in metres; drop = materials that are never visible */
export async function load(file,{height=1.8,drop=null,posed=false}={}){
  const d=await io.read(file),mats=[],V={p:[],n:[],uv:[],m:[],j:[],w:[]},I=[];let J=null,SK=null;const skin=d.getRoot().listSkins()[0];
  if(skin){const ib=skin.getInverseBindMatrices();J=skin.listJoints().map((j,i)=>({name:j.getName().replace(/_0*\d+$/,''),p:posed?j.getWorldTranslation():new Vector3().setFromMatrixPosition(new Matrix4().fromArray(ib.getElement(i,[])).invert()).toArray()}));
    if(posed)SK=new Map(d.getRoot().listSkins().map(k=>{const b=k.getInverseBindMatrices();return[k,k.listJoints().map((j,i)=>new Matrix4().fromArray(j.getWorldMatrix()).multiply(new Matrix4().fromArray(b.getElement(i,[]))))]}))}
  for(const n of d.getRoot().listNodes()){if(!n.getMesh())continue;const W=n.getSkin()?new Matrix4():new Matrix4().fromArray(n.getWorldMatrix()),N=new Matrix3().getNormalMatrix(W);
    for(const pr of n.getMesh().listPrimitives()){const mt=pr.getMaterial(),nm=mt?.getName()||'';if(drop&&drop.test(nm))continue;let mi=mats.findIndex(q=>q.mt===mt);if(mi<0){mi=mats.length;const sg=mt?.getExtension('KHR_materials_pbrSpecularGlossiness');mats.push({mt,name:nm,tex:sg?.getDiffuseTexture()||mt?.getBaseColorTexture(),fac:(sg?sg.getDiffuseFactor():mt?.getBaseColorFactor())||[1,1,1,1],nor:mt?.getNormalTexture(),occ:mt?.getOcclusionTexture(),alpha:mt?.getAlphaMode()!=='OPAQUE'})}
      const P=pr.getAttribute('POSITION'),Q=pr.getAttribute('NORMAL'),U=pr.getAttribute('TEXCOORD_0'),j=pr.getAttribute('JOINTS_0'),w=pr.getAttribute('WEIGHTS_0'),b=V.m.length,v=new Vector3(),e=[];
      for(let i=0;i<P.getCount();i++){let M=W,NM=N;const sk=SK&&n.getSkin()&&SK.get(n.getSkin());if(sk&&j){const ji=j.getElement(i,[]),wi=w.getElement(i,[]);M=new Matrix4().multiplyScalar(0);for(let k=0;k<4;k++)for(let q=0;q<16;q++)M.elements[q]+=sk[ji[k]].elements[q]*wi[k];NM=new Matrix3().getNormalMatrix(M)}
        v.fromArray(P.getElement(i,e)).applyMatrix4(M);V.p.push(v.toArray());if(Q)v.fromArray(Q.getElement(i,e)).applyMatrix3(NM).normalize();else v.set(0,0,1);V.n.push(v.toArray());V.uv.push(U?[...U.getElement(i,e)].slice(0,2):[0,0]);V.m.push(mi);V.j.push(j&&skin?[...j.getElement(i,e)].slice(0,4):null);V.w.push(w&&skin?[...w.getElement(i,e)].slice(0,4):null)}
      const X=pr.getIndices();const c=X?X.getCount():P.getCount();for(let i=0;i<c;i++)I.push(b+(X?X.getScalar(i):i))}}
  // orientation: skinned meshes come in all axes, joints tell which way is up and front
  let R=new Matrix4();if(J){const f=re=>{const l=J.filter(q=>re.test(q.name));return l.length&&new Vector3().fromArray(l[0].p)};
    const hd=f(/(^|_|:)head$/i)||f(/spine\.006/),hp=f(/hips?$|pelvis/i),L=f(/(upperarm_l|LeftArm|L_Upperarm)$/i),Rr=f(/(upperarm_r|RightArm|R_Upperarm)$/i);
    if(hd&&hp&&L&&Rr){const up=hd.clone().sub(hp).normalize(),lf=L.clone().sub(Rr);const snap=q=>{const a=q.toArray(),k=a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs)));return new Vector3().setComponent(k,Math.sign(a[k]))};const u=snap(up),l=snap(lf),fr=l.clone().cross(u);R.set(l.x,l.y,l.z,0,u.x,u.y,u.z,0,fr.x,fr.y,fr.z,0,0,0,0,1)}else console.log('axes?',!!hd,!!hp,!!L,!!Rr)}
  const v=new Vector3(),ap=a=>v.fromArray(a).applyMatrix4(R).toArray();V.p=V.p.map(ap);V.n=V.n.map(ap);if(J)J.forEach(q=>q.p=ap(q.p));
  let y0=1e9,y1=-1e9;const used=new Set(I);used.forEach(i=>{y0=Math.min(y0,V.p[i][1]);y1=Math.max(y1,V.p[i][1])});const s=height/(y1-y0);let cx=0,cz=0,c=0;used.forEach(i=>{const q=V.p[i];if(q[1]>y0+(y1-y0)*.45&&q[1]<y0+(y1-y0)*.6){cx+=q[0];cz+=q[2];c++}});cx/=c;cz/=c;if(J){const h=J.find(q=>/hips?$|pelvis/i.test(q.name));cx=h.p[0];cz=h.p[2]}
  const mv=q=>[(q[0]-cx)*s,(q[1]-y0)*s,(q[2]-cz)*s];V.p=V.p.map(mv);if(J)J.forEach(q=>q.p=mv(q.p));
  return{V,I,mats,J,scale:s}}
/** decoded texture (max size) */
export async function pixels(tex,max=1024,alpha=false){if(!tex)return null;const {data,info}=await sharp(tex.getImage()).resize(max,max,{fit:'fill',kernel:'lanczos3'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});return{d:data,w:info.width,h:info.height}}
export async function materialPixels(m,max=512){const lin=x=>Math.pow(x,1/2.2);const f=m.fac.slice(0,3).map(lin);let t=await pixels(m.tex,max);if(!t){t={w:max,h:max,d:Buffer.alloc(max*max*4,255)}}else m.has=true;const d=t.d;const n=await pixels(m.nor,max),o=await pixels(m.occ,max);
  for(let i=0;i<max*max;i++){let k=1;if(n){const x=n.d[i*4]/127.5-1,y=n.d[i*4+1]/127.5-1;k*=1-.55*Math.min(1,Math.hypot(x,y))*1}if(o)k*=.45+.55*o.d[i*4]/255;for(let c=0;c<3;c++)d[i*4+c]=Math.min(255,d[i*4+c]*f[c]*k)}return t}

/** connected pieces of the welded mesh: per vertex component id */
export function pieces(V,I){const id=new Map(),r=new Int32Array(V.p.length),par=[];V.p.forEach((q,i)=>{const k=V.m[i]+'|'+q.map(x=>Math.round(x*4e3)).join();let c=id.get(k);if(c===undefined){c=par.length;par.push(c);id.set(k,c)}r[i]=c});const f=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};
  for(let t=0;t<I.length;t+=3){const a=f(r[I[t]]);par[f(r[I[t+1]])]=a;par[f(r[I[t+2]])]=a}return r.map(x=>f(x))}
