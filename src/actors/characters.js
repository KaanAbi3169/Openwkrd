// Character models: one SkinnedMesh per person (one draw call), shared material, palette + skin matrices in one tiny texture per instance.
//   G.characters.create(look) -> model  (see bottom for the full model API); G.characters.randomLook(district,sex,role), .ITEMS, .LOOKS, .apply(look,item)
import * as THREE from 'three';
import {Rig,J} from './anim-rig.js';
import {ROOT,LOOPS,UPPER} from './anim-poses.js';
import {Anim} from './anim-ctl.js';
import {GUNS,PROPS,propGeo} from './anim-guns.js';
import {accessory,shell,gloves,mask,pack,calves} from './anim-gear.js';
import {ITEMS,LOOKS,randomLook,apply,remove,defaults,previewLook} from './clothing.js';
const PARTS=['Head','Body','Legs','Feet','Bag'],SLOTS=39,TW=32,TH=9,PAL=248; // 62 bones*4 texels, then 39 palette texels, last texel = params
const lin=new THREE.Color();
/** gloss per slot (leather, sunglasses, gold...) */
const GLOSS=[.12,.22,.9,.05,.1,.1,.1,.1,.05,.05,.08,.1,.1,.05,.08,.1,.1,.14,.12,.1,.1,.1,.1,.1, .06,.06,1.1,.7,1.6,.03,.3,1.4,.2,.1,1.5,.12,.2,.1,.1];

function makeMaterial(G){
  const wet=G.sky&&G.sky.uniforms&&G.sky.uniforms.uWet||{value:0},night=G.sky&&G.sky.uniforms&&G.sky.uniforms.uNight||{value:0};
  const m=new THREE.MeshPhongMaterial({color:0xffffff,specular:0xffffff,shininess:26});m.name='character';
  m.onBeforeCompile=s=>{s.uniforms.uWet=wet;s.uniforms.uNight=night;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float _slot;varying vec4 vPal;varying vec4 vPar;varying float vAo;')
      .replace('#include <skinning_vertex>',`#include <skinning_vertex>
      {int j=${PAL}+int(_slot+.5);vPal=texelFetch(boneTexture,ivec2(j%${TW},j/${TW}),0);vPar=texelFetch(boneTexture,ivec2(${TW-1},${TH-1}),0);
       vAo=mix(.80,1.,smoothstep(0.,.9,position.y))*mix(1.,.86,(1.-smoothstep(.0,.13,abs(position.x)))*smoothstep(1.02,.7,position.y));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vPal;varying vec4 vPar;varying float vAo;uniform float uWet;uniform float uNight;')
      .replace('#include <color_fragment>','float wetK=clamp(max(uWet*vPar.z,vPar.y),0.,1.);diffuseColor.rgb=vPal.rgb*vAo*mix(1.,.62,wetK);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.12,.06),vPar.x*.55);')
      .replace('#include <specularmap_fragment>','float specularStrength=vPal.a*.55+wetK*.55;')
      .replace('#include <opaque_fragment>',`{float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);vec3 up=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);
        outgoingLight+=(diffuseColor.rgb*.75+.05)*rim*mix(vec3(.62,.70,.85),vec3(.16,.2,.34),uNight)*(.45+.55*clamp(dot(normal,up)*.7+.5,0.,1.));outgoingLight+=vec3(1.,.25,.15)*vPar.x*.25;}
      #include <opaque_fragment>`);
  };m.customProgramCacheKey=()=>'bordstein-char';return m}
function gunMaterial(){return new THREE.MeshPhongMaterial({vertexColors:true,specular:0x555555,shininess:40})}

/** Skeleton stand-in: three only needs boneTexture, bones.length and update() */
class Pose{constructor(){this.uuid=THREE.MathUtils.generateUUID();this.bones=NOBONES;this.boneInverses=[];this.boneMatrices=new Float32Array(TW*TH*4);const t=this.boneTexture=new THREE.DataTexture(this.boneMatrices,TW,TH,THREE.RGBAFormat,THREE.FloatType);t.generateMipmaps=false;t.needsUpdate=true;this.boneMatrices.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0);for(let i=59;i<62;i+=2)this.boneMatrices.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],i*16)}
  update(){}computeBoneTexture(){return this}pose(){}calculateInverses(){}dispose(){this.boneTexture.dispose()}}
const NOBONES=[],SPH=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.5);

export default function create(G){
  const rigs={m:new Rig('m',G.assets.rigs.m),f:new Rig('f',G.assets.rigs.f)},meta=G.assets.meta.chars.parts,mat=makeMaterial(G),gmat=gunMaterial(),parts=new Map(),geos=new Map(),list=new Set();
  let tick=0;
  // the field shorts use a slot of the shoes for their cloth: 17 -> 13, waistband 13 -> 15
  const NOMAP={},SHORTS={17:13,13:15},remap=k=>k.startsWith('f_adventurer_Legs')?SHORTS:NOMAP;
  const derived=new Map(),cached=(k,f)=>{let v=derived.get(k);if(!v)derived.set(k,v=f());return v},LOW={casual:1,dress:1,suit:1,worker:1},SHORT={adventurer:[.40,0],punk:[.42,0],soldier:[.40,14]};
  /** canonical (y-up, metres) typed arrays of one part */
  function part(key){let p=parts.get(key);if(p!==undefined)return p;const g=G.assets.packs.chars[key];if(!g){parts.set(key,null);return null}
    const re=remap(key);const P=g.attributes.position,N=g.attributes.normal,n=P.count,S=g.attributes._slot,I=g.attributes.skinIndex,W=g.attributes.skinWeight;p={n,pos:new Float32Array(n*3),nor:new Int8Array(n*4),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n),idx:null};
    for(let i=0;i<n;i++){p.pos[i*3]=P.getX(i)*100;p.pos[i*3+1]=P.getZ(i)*100;p.pos[i*3+2]=-P.getY(i)*100;p.nor[i*4]=N.getX(i)*127;p.nor[i*4+1]=N.getZ(i)*127;p.nor[i*4+2]=-N.getY(i)*127;p.slot[i]=re[S.getX(i)]??S.getX(i);
      for(let k=0;k<4;k++){p.si[i*4+k]=I.getComponent(i,k);p.sw[i*4+k]=Math.round(W.getComponent(i,k)*255)}}
    p.idx=g.index?Uint16Array.from(g.index.array):Uint16Array.from({length:n},(_,i)=>i);parts.set(key,p);return p}
  const head=(l,s,lo)=>{const q=part(`${s}_${l.Head}_Head${lo?'_lo':''}`),b=s==='m'&&(!lo||l.Beard==='full')&&l.Beard||'';return q&&(l.Hat||l.Mask||b)?cached(['h',s,l.Head,lo,l.Hat==='headphones'?'':!!l.Hat,l.Mask||'',b].join(),()=>mask(q,{...l,Beard:b},s)):q};
  const keyOf=(l,lo)=>[l.sex,...PARTS.map(p=>l[p]||''),l.Hat||'',l.Glasses||'',l.Chain||'',l.Watch?1:0,l.Mask||'',l.Gloves||0,l.Vest||'',l.Badge?1:0,l.sex==='m'&&l.Beard||'',lo].join('|');
  function geometry(l,lo){const k=keyOf(l,lo);let g=geos.get(k);if(g){g.userData.used=tick;return g}
    const s=l.sex,sf=lo?'_lo':'',L=[],body=part(`${s}_${l.Body}_Body`);
    for(const p of PARTS){if(!l[p])continue;const q=part(`${s}_${l[p]}_${p}${sf}`);if(!q)continue;
      if(p==='Head')L.push(head(l,s,lo));else if(p==='Body'){const long=l.Gloves==='long';L.push(l.Gloves?cached(['g',s,l.Body,lo,long].join(),()=>gloves(q,long?.2:.575)):q);if(l.Vest)L.push(vest(l,s))}else if(p==='Bag'){L.push(cached('bag'+lo,()=>pack(q)),vest({Body:l.Body,Vest:'straps'},s))}
      else{const c=p==='Legs'&&s==='f'&&LOW[l.Feet]&&SHORT[l.Legs];if(c)L.push(cached('c'+l.Legs+lo,()=>calves(part((c[1]?'f_casual_Legs':'f_dress_Legs')+sf),...c)));L.push(q)}}
    if(l.Hat)L.push(accessory('hat',l.Hat,s));else if(l.Mask==='ski')L.push(accessory('ski','ski',s));if(l.Glasses&&!lo)L.push(accessory('glasses',l.Glasses,s));if(l.Chain)L.push(accessory('chain',l.Chain===true?'chain':l.Chain,s,body));if(l.Watch&&!lo)L.push(accessory('watch','watch',s,body));if(l.Badge&&!lo)L.push(accessory('badge','badge',s,body));
    let n=0,m=0;for(const q of L){n+=q.n;m+=q.idx.length}const pos=new Float32Array(n*3),nor=new Int8Array(n*4),si=new Uint8Array(n*4),sw=new Uint8Array(n*4),sl=new Uint8Array(n),idx=n>65535?new Uint32Array(m):new Uint16Array(m);let a=0,b=0;
    for(const q of L){pos.set(q.pos,a*3);nor.set(q.nor,a*4);si.set(q.si,a*4);sw.set(q.sw,a*4);sl.set(q.slot,a);const I=q.idx;for(let i=0;i<I.length;i++)idx[b+i]=I[i]+a;a+=q.n;b+=I.length}
    g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));const ib=new THREE.InterleavedBuffer(nor,4);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(ib,3,0,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));g.setAttribute('_slot',new THREE.BufferAttribute(sl,1));g.setIndex(new THREE.BufferAttribute(idx,1));
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.5);g.boundingBox=new THREE.Box3(new THREE.Vector3(-1.2,-.3,-1.2),new THREE.Vector3(1.2,2.2,1.2));g.userData={ref:0,used:tick,tris:m/3};geos.set(k,g);if(geos.size>90)evict();return g}
  const vests=new Map();const vest=(l,s)=>{const k=s+l.Body+l.Vest;let v=vests.get(k);if(!v)vests.set(k,v=shell(part(`${s}_${l.Body}_Body_lo`),l.Vest,s));return v};
  function evict(){const f=[...geos].filter(([,g])=>!g.userData.ref).sort((a,b)=>a[1].userData.used-b[1].userData.used);for(const [k,g] of f.slice(0,30)){g.dispose();geos.delete(k)}}
  function palette(M,l){const o=PAL*4;for(let i=0;i<SLOTS;i++){M[o+i*4]=M[o+i*4+1]=M[o+i*4+2]=.2;M[o+i*4+3]=GLOSS[i]}
    for(const p of PARTS){const c=l[p]&&meta[`${l.sex}_${l[p]}_${p}`];if(c)for(const s in c.cols)if(+s>0||p==='Head'||!l.Head)M.set(c.cols[s],o+((l[p]==='adventurer'&&p==='Legs'&&l.sex==='f'?SHORTS[s]:0)||s)*4)}
    const D=defaults(l);for(const s in D){lin.set(D[s]);M.set([lin.r,lin.g,lin.b],o+s*4)}
    const C=l.colors;if(C)for(const s in C)if(C[s]&&+s<SLOTS){lin.set(C[s]);M[o+s*4]=lin.r;M[o+s*4+1]=lin.g;M[o+s*4+2]=lin.b}
    if(!(C&&C[3])){for(let k=0;k<3;k++)M[o+12+k]=M[o+4+k]*.6}for(let k=0;k<3;k++)M[o+37*4+k]=M[o+k]*.62+M[o+4+k]*.3}
  const wm=new THREE.Matrix4(),q4=new THREE.Quaternion(),v3=new THREE.Vector3(),o3=new THREE.Vector3(),s3=new THREE.Vector3();
  class Model{
    constructor(look){this.look=norm(look);this.rig=rigs[this.look.sex];this.anim=new Anim(this.rig);this.pose=new Pose();this.M=this.pose.boneMatrices;this.lod=0;this.acc=0;this.flash=0;this.wet=0;this.outdoor=1;this.proxies=null;this.gun=null;this.gunMesh=null;this.prop=null;this.tickOff=Math.random()*.1;
      const o=this.object=new THREE.Group();o.name='character';o.userData.model=this;this.mesh=new THREE.SkinnedMesh(undefined,mat);this.mesh.bindMode=THREE.DetachedBindMode;this.mesh.skeleton=this.pose;this.mesh.frustumCulled=true;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.matrixAutoUpdate=false;o.add(this.mesh);this.mesh.boundingSphere=SPH;this.dirty=true;this._look();list.add(this);this.pre=true;this.update(0);this.pre=false;this.force=true}
    _geo(){this.dirty=false;const g=geometry(this.look,this.lod>0);if(this.mesh.geometry===g)return;if(this.mesh.geometry.userData.ref)this.mesh.geometry.userData.ref--;g.userData.ref++;this.mesh.geometry=g;this.mesh.boundingSphere=g.boundingSphere}
    _look(){if(!this.dirty)this._geo();palette(this.M,this.look);this.object.scale.setScalar(this.look.scale||1);this.anim.idleClip='idle';this.force=true}
    /** merge changes into the look (colours merge too); pass replace=true for a new person */
    setLook(l,replace){const old=this.look.sex;this.look=norm(replace?l:{...this.look,...l,colors:{...this.look.colors,...l.colors}});if(old!==this.look.sex){this.rig=rigs[this.look.sex];const a=new Anim(this.rig);a.loco=this.anim.loco;a.gk=this.anim.gk;this.anim=a}this._look()}
    setLoco(o){this.anim.setLoco(o)}
    play(n,o){return this.anim.play(n,o)}
    stop(w){this.anim.stop(w)}
    playing(n){return this.anim.playing(n)}
    reload(d){return this.anim.reload(d)}
    fire(k){this.anim.fire(k)}
    flinch(dx,dz,k){this.anim.flinch(dx,dz,k)}
    hit(){this.flash=1;this.force=true}
    /** impulse {x,y,z} in WORLD m/s */
    ragdoll(i){const y=this.object.rotation.y,c=Math.cos(y),s=Math.sin(y),x=i?i.x||0:0,z=i?i.z||0:0;this.anim.ragdoll(x*c-z*s,i?i.y||0:0,x*s+z*c,(Math.random()-.5)*6);this.force=true}
    getUp(o){return this.anim.getUp(o)}
    get down(){return this.anim.down}
    setLOD(n){n=n|0;if(n===this.lod)return;this.lod=n;if(!this.dirty)this._geo();this.mesh.castShadow=n<2;if(this.gunMesh)this.gunMesh.castShadow=n<1}
    hold(name){if(name==='fists'||name==='none')name=null;if(name===this.gun)return;this.gun=name||null;this.anim.gk=name?GUNS[name]||null:null;this.anim.gun=name;this._held()}
    /** hand prop: phone radio cig bottle food bag (hides the weapon) */
    setProp(n){if(n===this.prop)return;this.prop=n||null;this.anim.prop=n;this._held()}
    _held(){const n=this.prop||this.gun;let g=null;if(n)g=this.prop||n==='bat'?propGeo(n):G.assets.packs.guns&&G.assets.packs.guns[n];if(!g){if(this.gunMesh)this.gunMesh.visible=false;return}
      if(!this.gunMesh){this.gunMesh=new THREE.Mesh(g,gmat);this.gunMesh.matrixAutoUpdate=false;this.gunMesh.castShadow=this.lod<1;this.object.add(this.gunMesh)}this.gunMesh.geometry=g;this.gunMesh.visible=true;this.heldDef=this.prop?PROPS[this.prop]:GUNS[n]||{g:[0,0],s:1};this.force=true}
    update(dt){tick++;if(this.dirty&&!this.pre)this._geo();const a=this.anim;this.acc+=dt;if(this.flash>0){this.flash=Math.max(0,this.flash-dt*5)}
      const step=this.lod===0?0:this.lod===1?1/31:.1;if(!this.force&&(this.acc+(step>.05?this.tickOff*.0:0)<step||!this.object.visible))return;const d=Math.min(this.acc,.25);this.acc=0;this.force=false;
      a.update(d,this.object.rotation.y);const up=a.up&&!a.up.end&&a.up.prop||a.act&&a.act.prop||null;if(this.autoProp!==up){const was=this.autoProp;this.autoProp=up;if(up)this.setProp(up);else if(this.prop===was)this.setProp(null)}
      const M=this.M;a.write(M);const k=(TW*TH-1)*4;M[k]=this.flash;M[k+1]=this.wet;M[k+2]=this.outdoor;this.pose.boneTexture.needsUpdate=true;
      const m=this.gunMesh;if(m&&m.visible){const h=this.heldDef,s=h.s||1;q4.fromArray(a.gq);v3.set(0,h.g[0]*s,h.g[1]*s).applyQuaternion(q4);m.matrix.compose(o3.fromArray(a.gp).sub(v3),q4,s3.setScalar(s));m.matrixWorldNeedsUpdate=true}
      if(this.proxies)for(const n in this.proxies)this._proxy(n)}
    _proxy(n){const o=this.proxies[n],i=J[n],S=this.anim.S;o.position.fromArray(S.P,i*3);o.quaternion.fromArray(S.D,i*4)}
    /** Object3D that follows a joint (axes = model axes in the T-pose). Names: Head Neck Chest Hips Body WristL WristR FootL FootR UpperArmL ... */
    bone(n){n=BN[n]||n;if(J[n]===undefined)n='Chest';if(!this.proxies)this.proxies={};if(!this.proxies[n]){const o=this.proxies[n]=new THREE.Object3D();o.name=n;this.object.add(o);this._proxy(n)}return this.proxies[n]}
    /** world position of a joint without creating a proxy */
    jointPos(n,out){n=BN[n]||n;this.object.updateWorldMatrix(true,false);return out.fromArray(this.anim.S.P,(J[n]||0)*3).applyMatrix4(this.object.matrixWorld)}
    headPos(out){const S=this.anim.S;this.object.updateWorldMatrix(true,false);q4.fromArray(S.D,24);return out.set(0,.14,.03).applyQuaternion(q4).add(o3.fromArray(S.P,18)).applyMatrix4(this.object.matrixWorld)}
    /** muzzle world position; optional second vector receives the barrel direction */
    muzzle(out,dir){this.object.updateWorldMatrix(true,false);const h=this.gunMesh&&!this.prop&&this.gunMesh.visible&&GUNS[this.gun];wm.copy(this.object.matrixWorld);if(h){wm.multiply(this.gunMesh.matrix);out.set(0,h.m[0],h.m[1]).applyMatrix4(wm)}else out.fromArray(this.anim.gp).applyMatrix4(wm);if(dir)dir.set(0,0,1).transformDirection(wm);return out}
    dispose(){this.object.removeFromParent();const g=this.mesh.geometry;if(g.userData.ref)g.userData.ref--;this.pose.dispose();list.delete(this)}
  }
  const BN={UpperArmL:'UaL',UpperArmR:'UaR',LowerArmL:'LaL',LowerArmR:'LaR',WristL:'WrL',WristR:'WrR',ShoulderL:'ShL',ShoulderR:'ShR',UpperLegL:'UlL',UpperLegR:'UlR',LowerLegL:'LlL',LowerLegR:'LlR',FootL:'FtL',FootR:'FtR',HandL:'WrL',HandR:'WrR'};
  const DEF={m:{Head:'suit',Body:'casual',Legs:'casual',Feet:'casual'},f:{Head:'casual',Body:'casual',Legs:'casual',Feet:'casual'}};
  function norm(l){l=l||{};const s=l.sex==='f'?'f':'m',o={...l,sex:s,colors:{...l.colors}};for(const p of ['Head','Body','Legs','Feet'])if(!meta[`${s}_${o[p]}_${p}`])o[p]=DEF[s][p];if(o.Bag){o.Bag=typeof o.Bag==='string'&&meta[`${s}_${o.Bag}_Bag`]?o.Bag:s==='m'?'adventurer':null}return o}
  // convert the raw parts in small slices so the first crowd does not hitch
  let queue=null;const warm=()=>{if(!queue){queue=[];for(const k in meta){queue.push(k+'_lo')}for(const k in meta)queue.push(k);for(const s of ['m','f'])for(const v of ['tactical','hivis','armor'])queue.push(()=>vest({Body:'casual',Vest:v},s));for(const h of ['suit','hoodie','beach','casual'])for(const lo of [true,false])for(const b of lo?['full']:['stubble','goatee','full'])queue.push(()=>head({sex:'m',Head:h,Beard:b},'m',lo))}const t=performance.now();while(queue.length&&performance.now()-t<1.2){const q=queue.shift();typeof q==='string'?part(q):q()}};
  const api={update(){if(!queue||queue.length)warm()},create:l=>new Model(l),randomLook,ITEMS,LOOKS,apply,remove,previewLook,ROOT,rigs,list,material:mat,
    /** all playable names */
    clips:()=>[...Object.keys(Rig.defs),...G.assets.rigs.m.animations.map(a=>a.name)],LOOPS,UPPER,
    init(){for(const s of ['m','f'])for(const c of ['idle','Walk','Run','jump','fall','crouch','drive','fall_back','fall_front','getup_back','getup_front','HitRecieve','Punch_Right','Punch_Left','cower','panic_arms','guard'])rigs[s].clip(c);
      if(G.interiors)G.bus.on('interiorEnter',()=>{for(const m of list)m.outdoor=0});G.bus.on('interiorExit',()=>{for(const m of list)m.outdoor=1})}};
  return api;
}
