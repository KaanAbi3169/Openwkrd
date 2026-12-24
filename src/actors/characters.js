// Character models: one SkinnedMesh per person (one draw call), shared material, palette + skin matrices in one tiny texture per instance.
//   G.characters.create(look) -> model  (see bottom for the full model API); G.characters.randomLook(district,sex,role), .ITEMS, .LOOKS, .apply(look,item)
import * as THREE from 'three';
import {Rig,J} from './anim-rig.js';
import {ROOT,LOOPS,UPPER} from './anim-poses.js';
import {Anim} from './anim-ctl.js';
import {GUNS,PROPS,propGeo} from './anim-guns.js';
import {accessory,shell,gloves,pack} from './anim-gear.js';
import {createPeople} from './people.js';
import {Face} from './face.js';
import {ITEMS,LOOKS,randomLook,apply,remove,defaults,previewLook} from './clothing.js';
const SLOTS=39,TW=32,TH=10,PAL=248,FACE=288; // 62 bones*4 texels, 39 palette texels, 4 texels of face weights, last texel = params
const lin=new THREE.Color(),KEY={value:new THREE.Vector4(0,0,1,0)};
/** gloss per slot (leather, sunglasses, gold...) */
const GLOSS=[.11,.22,.09,.09,.09,.1,.1,.1,.05,.05,.08,.1,.1,.05,.08,.1,.1,.14,.12,.1,.1,.1,.1,.1, .06,.06,1.1,.7,1.6,.03,.3,1.4,.2,.1,1.5,.12,.2,.1,.1];

const PARS='varying vec4 vPal;varying vec4 vPar;varying float vAo;varying vec4 vHair;varying vec3 vTuv;varying vec2 vKind;';
/** direct light on people: skin lets red light creep round the terminator and has two highlights, hair shines along the strand, cloth stays soft */
const LIGHT=`
varying vec3 vViewPosition;
struct BlinnPhongMaterial{vec3 diffuseColor;vec3 specularColor;float specularShininess;float specularStrength;};
float gx(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
void RE_Direct_BlinnPhong(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in BlinnPhongMaterial material,inout ReflectedLight reflectedLight){
 vec3 L=directLight.direction,V=geometryViewDir,N=geometryNormal,H=normalize(L+V);float d=dot(N,L),nl=saturate(d),nv=max(dot(N,V),.05),nh=saturate(dot(N,H)),vh=saturate(dot(V,H)),g=material.specularStrength;
 vec3 w=vec3(.24,.11,.075)*vKind.x+.10*vKind.y,W=clamp((d+w)/(1.+w),0.,1.);reflectedLight.directDiffuse+=W*directLight.color*BRDF_Lambert(material.diffuseColor);
 float r=clamp(.92-g*1.05,.22,.92),a=r*r,fr=pow(1.-vh,5.),vis=.25/mix(nl*nv*2.+.001,nl+nv,a);vec3 F=vec3(clamp(.02+g*.16,.03,.5));float sp;
 if(vKind.y>.5){vec3 up=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]),T=normalize(up-N*dot(up,N)+vec3(1e-4));float th=dot(T+N*.12,H),th2=dot(T-N*.10,H);sp=.018*pow(max(0.,1.-th*th),60.);reflectedLight.directSpecular+=directLight.color*nl*(sp+material.diffuseColor*.30*pow(max(0.,1.-th2*th2),18.));return;}
 sp=gx(a,nh)*vis;if(vKind.x>.5){sp=(gx(.30,nh)*.62+gx(.12,nh)*.38)*vis*.8;F=vec3(.028);}
 reflectedLight.directSpecular+=nl*directLight.color*(F+(1.-F)*fr)*min(sp,6.);
}
void RE_IndirectDiffuse_BlinnPhong(const in vec3 irradiance,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in BlinnPhongMaterial material,inout ReflectedLight reflectedLight){reflectedLight.indirectDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor)*(1.+vKind.x*vec3(.03,.0,-.01));}
#define RE_Direct RE_Direct_BlinnPhong
#define RE_IndirectDiffuse RE_IndirectDiffuse_BlinnPhong
`;
function makeMaterial(G,people,tex){
  const wet=G.sky&&G.sky.uniforms&&G.sky.uniforms.uWet||{value:0},night=G.sky&&G.sky.uniforms&&G.sky.uniforms.uNight||{value:0};KEY.value.w=0;   // KEY: film light on people in cutscenes, direction in view space, w = strength
  const m=new THREE.MeshPhongMaterial({color:0xffffff,specular:0xffffff,shininess:26});m.name='character';
  m.onBeforeCompile=s=>{s.uniforms.uWet=wet;s.uniforms.uNight=night;s.uniforms.uKey=KEY;s.uniforms.uSkins={value:tex};s.uniforms.uMorph=people.morph;s.uniforms.uLay=people.layers;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 _slot;attribute float _paint;attribute float _mid;uniform highp sampler2D uMorph;uniform float uLay[16];attribute vec2 _tuv;'+PARS)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      if(_mid>.5){float w[16];float any=0.;for(int i=0;i<4;i++){vec4 q=texelFetch(boneTexture,ivec2((${FACE}+i)%${TW},(${FACE}+i)/${TW}),0);any+=dot(abs(q),vec4(1.));for(int c=0;c<4;c++)w[i*4+c]=q[c];}
        if(any>.004){float d[44];int b=int(_mid+.5)*11;for(int i=0;i<11;i++){vec4 q=texelFetch(uMorph,ivec2((b+i)%2046,(b+i)/2046),0);for(int c=0;c<4;c++)d[i*4+c]=q[c];}
          ${people.scale.map((k,i)=>`transformed+=w[${i}]*${k.toFixed(4)}*vec3(d[${i*3}],d[${i*3+1}],d[${i*3+2}]);`).join('')}}}`)
      .replace('#include <skinning_vertex>',`#include <skinning_vertex>
      {int j=${PAL}+int(_slot.x+.5);vTuv=vec3(_tuv,_slot.y>254.5?-1.:_slot.y>99.5?uLay[int(_slot.y-99.5)]:_slot.y);{int h=${PAL}+37;vHair=vec4(texelFetch(boneTexture,ivec2(h%${TW},h/${TW}),0).rgb,_paint+(_mid>.5?4.:0.));}{int k=int(_slot.x+.5);vKind=vec2(k==0||(k>1&&k<5)?1.:0.,k==1?1.:0.);}
       vPal=texelFetch(boneTexture,ivec2(j%${TW},j/${TW}),0);vPar=texelFetch(boneTexture,ivec2(${TW-1},${TH-1}),0);
       vAo=mix(.80,1.,smoothstep(0.,.9,position.y))*mix(1.,.86,(1.-smoothstep(.0,.13,abs(position.x)))*smoothstep(1.02,.7,position.y));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS+'uniform float uWet;uniform float uNight;uniform vec4 uKey;uniform mediump sampler2DArray uSkins;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}')
      .replace('#include <lights_phong_pars_fragment>',LIGHT)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      #if BDPORE
      if(vKind.x>.5&&vTuv.z>-.5){float k=1.-smoothstep(.0006,.0022,max(length(dFdx(vTuv.xy)),length(dFdy(vTuv.xy))));if(k>0.){float h=(vn(vTuv.xy*vec2(620.,560.))*.6+vn(vTuv.xy*vec2(1300.,1200.))*.4)*.00042*k;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-gr);}}
      #endif`)
      .replace('#include <color_fragment>','float wetK=clamp(max(uWet*vPar.z,vPar.y),0.,1.);\n        vec3 base=vPal.rgb;float gloss=mod(vPal.a,10.);{vec2 tuv=vTuv.xy;vec4 tx=texture(uSkins,vec3(tuv,max(vTuv.z,0.)));if(vTuv.z>-.5){if(tx.a<.42)discard;gloss*=.3+.5*dot(tx.rgb,vec3(.33));base*=vPal.a>9.9?vec3(dot(tx.rgb,vec3(.3,.55,.15))+.03):tx.rgb;}\n          float vh=vHair.a>1.5?vHair.a-4.:vHair.a;bool own=vHair.a>1.5;if(own&&vh>0.){float n=hh(floor(tuv*vec2(1500.,420.))),c=clamp((1.-tx.a)*2.1,0.,1.)*smoothstep(0.,.35,vh);base=mix(base,vHair.rgb*(.75+.7*n),min(c,.95));}else if(own&&vh<-.01){float n=hh(floor(tuv*vec2(1100.,900.))),c=clamp((1.-tx.a)*2.1,0.,1.)*smoothstep(0.,.18,-vh);base=mix(base,vHair.rgb*(.8+.5*n),c*mix(.42,.95,smoothstep(.5,.85,-vh)));}\n          else if(abs(vh)>.01){float f=clamp(1.-length(fwidth(tuv))*260.,0.,1.),n=mix(.5,hh(floor(tuv*vec2(900.,420.))),f);float a=vh>0.?smoothstep(.12,.55,vh):smoothstep(.03,.8,-vh);a*=vh>0.?1.:mix(.75+.5*n,1.,smoothstep(.6,1.,-vh));base=mix(base,vHair.rgb*(.62+.76*n),clamp(a,0.,.96));}}\n        if(vTuv.z>-.5)base=max(base,vec3(0.))+vec3(.016,.017,.02)*exp(-28.*dot(base,vec3(.33)));diffuseColor.rgb=base*vAo*mix(1.,.62,wetK);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.12,.06),vPar.x*.55);')
      .replace('#include <specularmap_fragment>','float specularStrength=gloss*.55+wetK*.55;')
      .replace('#include <opaque_fragment>',`{float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);vec3 up=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);
        outgoingLight+=(diffuseColor.rgb*.7+.018)*rim*(1.-.55*vKind.x)*mix(vec3(.62,.70,.85),vec3(.16,.2,.34),uNight)*(.45+.55*clamp(dot(normal,up)*.7+.5,0.,1.));outgoingLight+=vec3(1.,.25,.15)*vPar.x*.25;
        if(uKey.w>0.){float kl=max(0.,dot(normal,uKey.xyz)*.8+.2);outgoingLight+=diffuseColor.rgb*vec3(1.,.93,.84)*(kl*kl*uKey.w);}}
      #include <opaque_fragment>`);
  };m.defines={...m.defines,BDPORE:(G.render?.quality?.tier??2)>1?1:0};m.customProgramCacheKey=()=>'bordstein-char';return m}
function gunMaterial(){return new THREE.MeshPhongMaterial({vertexColors:true,specular:0x555555,shininess:40})}

/** Skeleton stand-in: three only needs boneTexture, bones.length and update() */
class Pose{constructor(){this.uuid=THREE.MathUtils.generateUUID();this.bones=NOBONES;this.boneInverses=[];this.boneMatrices=new Float32Array(TW*TH*4);const t=this.boneTexture=new THREE.DataTexture(this.boneMatrices,TW,TH,THREE.RGBAFormat,THREE.FloatType);t.generateMipmaps=false;t.needsUpdate=true;this.boneMatrices.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0);for(let i=59;i<62;i+=2)this.boneMatrices.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],i*16)}
  update(){}computeBoneTexture(){return this}pose(){}calculateInverses(){}dispose(){this.boneTexture.dispose()}}
const NOBONES=[],SPH=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.5);

export default function create(G){
  const TIER=G.render?.quality?.tier??2;
  const rigM=new Rig('m',G.assets.rigs.m),rigs={m:rigM,f:new Rig('f',G.assets.rigs.f,rigM)},meta=G.assets.meta.chars.parts,people=createPeople(G),TEX=TIER>=3?1024:TIER>=2?768:512,mat=makeMaterial(G,people,people.texture(TEX)),gmat=gunMaterial(),geos=new Map(),list=new Set();
  let tick=0;
  const derived=new Map(),cached=(k,f)=>{let v=derived.get(k);if(!v)derived.set(k,v=f());return v};
  const bag=()=>cached('bag',()=>{const g=G.assets.packs.people.bag,P=g.attributes.position,N=g.attributes.normal,n=P.count,p={n,pos:new Float32Array(n*3),nor:new Int8Array(n*4),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n),idx:Uint16Array.from(g.index.array)};for(let i=0;i<n;i++){p.pos[i*3]=P.getX(i)*100;p.pos[i*3+1]=P.getZ(i)*100;p.pos[i*3+2]=-P.getY(i)*100;p.nor[i*4]=N.getX(i)*127;p.nor[i*4+1]=N.getZ(i)*127;p.nor[i*4+2]=-N.getY(i)*127;p.slot[i]=g.attributes._slot.getX(i);p.si[i*4]=5;p.sw[i*4]=255}return pack(p)});
  const keyOf=(l,lo)=>{const c=people.cast(l);return[people.headKey(l,lo),c.T,c.L,c.F,l.Bag?1:0,l.Hat||'',l.Glasses||'',l.Chain||'',l.Watch?1:0,l.Gloves||0,l.Vest||'',l.Badge?1:0].join('|')};
  function geometry(l,lo){const k=keyOf(l,lo);let g=geos.get(k);if(g){g.userData.used=tick;return g}
    const s='m',c=people.cast(l),L=[],body=people.bit(c.T,'T',false),long=l.Gloves==='long';
    L.push(people.head(l,lo));{const q=people.top(c.T,lo,c.H);L.push(l.Gloves?cached(['g',c.T,lo,long,!!people.meta[c.H].own].join(),()=>gloves(q,long?.25:.69)):q)}L.push(people.bit(c.L,'L',lo),people.bit(c.F,'F',lo));
    if(l.Vest&&!people.OWNVEST.has(c.T))L.push(vest(c.T,l.Vest));if(l.Bag)L.push(bag(),vest(c.T,'straps'));
    if(l.Hat&&l.Mask!=='ski'&&!people.OWNHAT.has(c.H))L.push(l.Hat==='cap'||l.Hat==='capback'?people.cap(c.H,l.Hat==='capback',lo):people.fit(accessory('hat',l.Hat,s),'hat',c.H));if(l.Glasses&&!lo&&c.H!=='gang1'&&c.H!=='swat')L.push(people.fit(accessory('glasses',l.Glasses,s),'glasses',c.H));
    if(l.Chain)L.push(cached('chain'+l.Chain+c.T,()=>accessory('chain',l.Chain===true?'chain':l.Chain,s,body)));if(l.Watch&&!lo)L.push(cached('watch'+c.T,()=>accessory('watch','watch',s,body)));if(l.Badge&&!lo&&!people.OWNVEST.has(c.T))L.push(cached('badge'+c.T,()=>accessory('badge','badge',s,body)));
    for(let i=L.length;i--;)if(!L[i])L.splice(i,1);
    let n=0,m=0;for(const q of L){n+=q.n;m+=q.idx.length}const pos=new Float32Array(n*3),nor=new Int8Array(n*4),si=new Uint8Array(n*4),sw=new Uint8Array(n*4),sl=new Uint8Array(n*2),uv=new Uint16Array(n*2),idx=n>65535?new Uint32Array(m):new Uint16Array(m),mid=L.some(q=>q.mid)&&new Float32Array(n);let a=0,b=0;
    for(const q of L){pos.set(q.pos,a*3);nor.set(q.nor,a*4);si.set(q.si,a*4);sw.set(q.sw,a*4);for(let i=0;i<q.n;i++){const w=q.slot[i];sl[(a+i)*2]=w;sl[(a+i)*2+1]=q.uv&&w<24?q.lay:255}if(q.uv)uv.set(q.uv,a*2);if(q.mid)mid.set(q.mid,a);const I=q.idx;for(let i=0;i<I.length;i++)idx[b+i]=I[i]+a;a+=q.n;b+=I.length}
    g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));const ib=new THREE.InterleavedBuffer(nor,4);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(ib,3,0,true));g.setAttribute('_paint',new THREE.InterleavedBufferAttribute(ib,1,3,true));g.setAttribute('_tuv',new THREE.BufferAttribute(uv,2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));if(mid){g.setAttribute('_mid',new THREE.BufferAttribute(mid,1));}g.setAttribute('_slot',new THREE.BufferAttribute(sl,2));g.setIndex(new THREE.BufferAttribute(idx,1));
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.5);g.boundingBox=new THREE.Box3(new THREE.Vector3(-1.2,-.3,-1.2),new THREE.Vector3(1.2,2.2,1.2));g.userData={ref:0,used:tick,tris:m/3,face:!!mid};geos.set(k,g);if(geos.size>90)evict();return g}
  const vests=new Map();const vest=(id,type)=>{const k=id+type;let v=vests.get(k);if(!v)vests.set(k,v=shell(people.bit(id,'T',false),type,'m'));return v};
  function evict(){const f=[...geos].filter(([,g])=>!g.userData.ref).sort((a,b)=>a[1].userData.used-b[1].userData.used);for(const [k,g] of f.slice(0,30)){g.dispose();geos.delete(k)}}
  function palette(M,l){const o=PAL*4;for(let i=0;i<SLOTS;i++){M[o+i*4]=M[o+i*4+1]=M[o+i*4+2]=.2;M[o+i*4+3]=GLOSS[i]}
    const D=defaults(l);for(const s in D){lin.set(D[s]);M.set([lin.r,lin.g,lin.b],o+s*4)}
    const C=l.colors;if(C)for(const s in C)if(C[s]&&+s>19&&+s<SLOTS){lin.set(C[s]);M[o+s*4]=lin.r;M[o+s*4+1]=lin.g;M[o+s*4+2]=lin.b}
    people.palette(M,o,l,GLOSS)}
  const wm=new THREE.Matrix4(),q4=new THREE.Quaternion(),v3=new THREE.Vector3(),o3=new THREE.Vector3(),s3=new THREE.Vector3();
  class Model{
    constructor(look){this.look=norm(look);this.rig=rigs[this.look.sex];this.anim=new Anim(this.rig);this.pose=new Pose();this.M=this.pose.boneMatrices;this.lod=0;this.acc=0;this.flash=0;this.wet=0;this.outdoor=1;this.proxies=null;this.gun=null;this.gunMesh=null;this.prop=null;this.tickOff=Math.random()*.1;
      const o=this.object=new THREE.Group();o.name='character';o.userData.model=this;this.mesh=new THREE.SkinnedMesh(undefined,mat);this.mesh.bindMode=THREE.DetachedBindMode;this.mesh.skeleton=this.pose;this.mesh.frustumCulled=true;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.matrixAutoUpdate=false;o.add(this.mesh);this.mesh.boundingSphere=SPH;this.dirty=true;this._look();list.add(this);this.pre=true;this.update(0);this.pre=false;this.force=true}
    _geo(){this.dirty=false;const g=geometry(this.look,this.lod>0);if(this.mesh.geometry===g)return;if(this.mesh.geometry.userData.ref)this.mesh.geometry.userData.ref--;g.userData.ref++;this.mesh.geometry=g;this.mesh.boundingSphere=g.boundingSphere;if(g.userData.face&&!this.face)this.face=new Face(people.names)}
    _look(){if(!this.dirty)this._geo();palette(this.M,this.look);this.object.scale.setScalar((this.look.scale||1)*(this.look.sex==='f'?.945:1));this.anim.idleClip='idle';this.headId=people.cast(this.look).H;this.force=true}
    /** merge changes into the look (colours merge too); pass replace=true for a new person */
    setLook(l,replace){const old=this.look.sex;this.look=norm(replace?l:{...this.look,...l,colors:{...this.look.colors,...l.colors}});if(old!==this.look.sex){this.rig=rigs[this.look.sex];const a=new Anim(this.rig);a.loco=this.anim.loco;a.gk=this.anim.gk;this.anim=a}this._look()}
    setLoco(o){this.anim.setLoco(o)}
    play(n,o){return this.anim.play(n,o)}
    stop(w){this.anim.stop(w)}
    reach(side,x,y,z,up){this.anim.reach(side,x,y,z,up)}
    playing(n){return this.anim.playing(n)}
    reload(d){return this.anim.reload(d)}
    fire(k){this.anim.fire(k)}
    flinch(dx,dz,k){this.anim.flinch(dx,dz,k)}
    hit(){this.flash=1;this.force=true}
    /** impulse {x,y,z} in WORLD m/s; o: base velocity, h height of the hit (m above the feet), tone, legs, flat, dead */
    ragdoll(i,o={}){this._root();this.anim.yaw=this.object.rotation.y;this.anim.ragdoll(o.base,i,o);this.force=true;return this.anim.rag}
    _root(){const p=this.object.position,R=this.anim.R;R[0]=p.x;R[1]=p.y;R[2]=p.z;R[3]=this.object.scale.x}
    getUp(o){this._root();this.anim.yaw=this.object.rotation.y;return this.anim.getUp(o)}
    get down(){return this.anim.down}
    setLOD(n){n=n|0;if(n===this.lod)return;this.lod=n;if(!this.dirty)this._geo();this.mesh.castShadow=n<2;if(this.gunMesh)this.gunMesh.castShadow=n<1}
    hold(name){if(name==='fists'||name==='none')name=null;if(name===this.gun)return;this.gun=name||null;if(name){const n=people.armed(this.look);if(n){this.look=norm(n);this._look()}}this.anim.gk=name?GUNS[name]||null:null;this.anim.gun=name;this._held()}
    /** hand prop: phone radio cig bottle food bag (hides the weapon) */
    setProp(n){if(n===this.prop)return;this.prop=n||null;this.anim.prop=n;this._held()}
    _held(){const n=this.prop||this.gun;let g=null;if(n)g=this.prop||n==='bat'?propGeo(n):G.assets.packs.guns&&G.assets.packs.guns[n];if(!g){if(this.gunMesh)this.gunMesh.visible=false;return}
      if(!this.gunMesh){this.gunMesh=new THREE.Mesh(g,gmat);this.gunMesh.matrixAutoUpdate=false;this.gunMesh.castShadow=this.lod<1;this.object.add(this.gunMesh)}this.gunMesh.geometry=g;this.gunMesh.visible=true;this.heldDef=this.prop?PROPS[this.prop]:GUNS[n]||{g:[0,0],s:1};this.force=true}
    update(dt){tick++;if(this.dirty&&!this.pre)this._geo();const a=this.anim;this.acc+=dt;if(this.flash>0){this.flash=Math.max(0,this.flash-dt*5)}
      const step=this.lod===0?0:this.lod===1?1/31:.1;if(!this.force&&(this.acc+(step>.05?this.tickOff*.0:0)<step||!this.object.visible))return;const d=Math.min(this.acc,.25);this.acc=0;this.force=false;people.seen(this.headId);
      this._root();a.update(d,this.object.rotation.y);const up=a.up&&!a.up.end&&a.up.prop||a.act&&a.act.prop||null;if(this.autoProp!==up){const was=this.autoProp;this.autoProp=up;if(up)this.setProp(up);else if(this.prop===was)this.setProp(null)}
      const M=this.M;a.write(M);const k=(TW*TH-1)*4;M[k]=this.flash;M[k+1]=this.wet;M[k+2]=this.outdoor;if(this.face&&this.lod===0)this.face.write(M,FACE*4,d,this.anim);this.pose.boneTexture.needsUpdate=true;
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
  function norm(l){l=l||{};const s=l.sex==='f'?'f':'m',o={...l,sex:s,colors:{...l.colors}};delete o._c;for(const p of ['Head','Body','Legs','Feet'])if(!meta[`${s}_${o[p]}_${p}`])o[p]=DEF[s][p];if(o.Bag){o.Bag=typeof o.Bag==='string'&&meta[`${s}_${o.Bag}_Bag`]?o.Bag:s==='m'?'adventurer':null}return o}
  // convert the raw parts in small slices so the first crowd does not hitch
  let queue=null;const warm=()=>{if(!queue){queue=[];for(const lo of [true,false])for(const id of people.ids)for(const r of 'HTLF')queue.push(()=>people.bit(id,r,lo));for(const v of ['tactical','hivis','armor'])queue.push(()=>vest('joe',v))}const t=performance.now();while(queue.length&&performance.now()-t<1.2)queue.shift()()};
  people.onGuest=id=>{for(const m of list)if((m.look.who||'').split('/')[0]===id){m.look=norm(m.look);m._look()}};
  const api={update(){if(!queue||queue.length)warm()},create:l=>new Model(l),randomLook,ITEMS,LOOKS,apply,remove,previewLook,ROOT,rigs,list,material:mat,people,key:KEY.value,
    /** all playable names */
    clips:()=>[...Object.keys(Rig.defs),...G.assets.rigs.m.animations.map(a=>a.name)],LOOPS,UPPER,
    init(){for(const s of ['m','f'])for(const c of ['idle','walk_u','run_u','sprint_u','pant','jump','fall','crouch','crouch_walk','drive','fall_back','fall_front','getup_back','getup_front','HitRecieve','Punch_Right','Punch_Left','cower','panic_arms','guard'])rigs[s].clip(c);
      if(G.interiors)G.bus.on('interiorEnter',()=>{for(const m of list)m.outdoor=0});G.bus.on('interiorExit',()=>{for(const m of list)m.outdoor=1})}};
  return api;
}
