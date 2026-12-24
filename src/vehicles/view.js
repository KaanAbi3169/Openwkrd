// Draws every vehicle in ~4 draw calls: one BatchedMesh (bodies, wheels, add-ons, doors), one shadow-only BatchedMesh of low-poly proxies, one instanced quad mesh for contact shadows and all light effects.
import * as THREE from 'three';
import {clamp} from '../core/util.js';
import {convert,plates,splitDoors,addons,probe,wheelRig,brakeDisc,caliper,heavyWheel,mergeParts} from './parts.js';
import {tessellate,splitPanels,weld,tagKit} from './panels.js';
import {makeMaterial,makeDecals,makeData,makeCages,makeShadowDepth,W,PREVIEW0,FINISH,LIV} from './material.js';
import {NODES,cage,sampleCage} from './deform.js';
import {readMid,addShared} from './lod.js';import {MODELS,KITS,EXHAUSTS,perf} from './models.js';import {kitGeo,exhaustGeo} from './kits.js';import {bikeTyre,withoutStand,sideStand,standAt} from './bike-parts.js';
import {createCabins} from './cabin.js';import {probeUniforms} from '../render/probe.js';
const MAXI=1100,MAXL=420,HIDE=new THREE.Matrix4().makeScale(0,0,0);
const FXV=/*glsl*/`attribute vec4 aP;attribute vec4 aU;attribute vec4 aV;attribute vec4 aC;varying vec2 vQ;varying vec4 vC;varying float vK;varying float vD;uniform float uMul;
void main(){vQ=position.xy;bool road=aP.w>.5&&aP.w<1.5||aP.w>2.5&&aP.w<3.5;
#ifdef ROAD
 if(!road){gl_Position=vec4(2.,2.,2.,1.);return;}
#else
 if(road&&uMul>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
#endif
 vC=aC;vK=aP.w;vec3 c=aP.xyz,w;vec3 tc=cameraPosition-c;float d=length(tc);tc/=max(d,.01);
 if(aP.w<1.5||aP.w>2.5&&aP.w<3.5)w=c+aU.xyz*vQ.x+aV.xyz*vQ.y;
 else if(aP.w<2.5){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float s=aU.x*(1.+d*.012);w=c+(r*vQ.x+u*vQ.y)*s+tc*.35;vC.rgb*=clamp(dot(aV.xyz,tc)*1.3+aV.w,0.,1.);}
 else{float t=vQ.y*.5+.5;vec3 sd=normalize(cross(aV.xyz,tc)+1e-5);w=c+aV.xyz*t+sd*vQ.x*mix(.09,aU.x,t);vC.rgb*=1.-.75*abs(dot(normalize(aV.xyz),tc));}
 vD=d;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(aP.w<1.5||aP.w>2.5&&aP.w<3.5)gl_Position.z-=.0006*gl_Position.w;}`;
const FXF=/*glsl*/`varying vec2 vQ;varying vec4 vC;varying float vK;varying float vD;uniform float uHaze;
/* MSAA extrapolates varyings past the quad edge; pow() of a negative base is NaN on phones */
void main(){vec3 c=vec3(0.);float a=0.;vec2 q=clamp(vQ,-1.,1.);float r=length(q);
 if(vK<.5){vec2 e=1.-smoothstep(vec2(.5),vec2(1.),abs(q)),k=1.-smoothstep(vec2(.55),vec2(.92),abs(q));a=(e.x*e.y*.6+k.x*k.y*.4)*vC.a;}
 else if(vK<1.5){float t=q.y*.5+.5;float w=mix(.16,.92,t);float x1=(q.x-.2*(1.-t))/w,x2=(q.x+.2*(1.-t))/w;float b=exp(-x1*x1*4.5)+exp(-x2*x2*4.5);c=vC.rgb*b*smoothstep(0.,.1,t)*pow(1.-t,1.25)*smoothstep(1.,.75,abs(q.x));}
 else if(vK<2.5){float g=max(0.,1.-r);c=vC.rgb*(g*g*g*.7+exp(-r*r*42.)*1.6);c+=vC.rgb*.16*max(0.,1.-abs(q.y)*18.)*pow(max(0.,1.-abs(q.x)),2.);}
 else if(vK<3.5){float g=max(0.,1.-r);c=vC.rgb*g*g;}
 else{float t=q.y*.5+.5;float x=1.-abs(q.x);c=vC.rgb*x*x*pow(1.-t,1.6)*uHaze;}
#ifdef ROAD
 c*=13.;
#endif
 float f=1.-smoothstep(110.,240.,vD);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*f,a*(1.-smoothstep(60.,95.,vD)));}`;
const FRAMELESS=new Set(['coupe','sport','muscle','roadster']),SILL={compact:.2,cruiser:.2,pickup:.24,van:.27,minivan:.27,ambulance:.27,offroad:.2,truck:.5,firetruck:.45,bus:.3};   // door windows without a frame; height of the door's lower edge above the lowest point of the body
export function createView(G){
  const A=G.assets,mc=A.meta.cars,mv=A.meta.vehicles||{},geos=new Map(),V={geos,meta:{},cell:null};
  V.near=42;V.full=1e9;const atlas=A.tex('cars'),atlasM=A.tex('cars_mr',{srgb:false}),atlas2=A.tex('vehicles'),dec=makeDecals(),data=makeData(),D=data.image.data,cages=makeCages(),DF=cages.image.data;V.names=dec.names;
  const c3=x=>({value:new THREE.Color(x)});
  const U={uVeh:{value:data},uDef:{value:cages},uAtlas:{value:atlas},uAtlasM:{value:atlasM},uAtlas2:{value:atlas2},uDecal:{value:dec.tex},uEnv:{value:null},uEnvOn:{value:0},uT:{value:0},uNight:{value:0},uWet:{value:0},uSkyTop:c3(0x4f8fd0),uSkyHor:c3(0xbfd3dd),uGnd:c3(0x4a4a48),...(G.render?.probe?.U||probeUniforms())};
  /* ---- geometry library ---- */
  const add=addons();for(const k in add)geos.set(k,add[k]);
  const src=(n)=>A.packs.cars[n]||A.packs.vehicles?.[n];
  const wheelR={},designs=Object.keys(mc);for(const id of designs){const R=wheelR[id]=mc[id].wheelR,base=wheelRig(convert([src('wheel_'+id)]),R),D0=brakeDisc(R);geos.set('wheel_'+id,['bus','firetruck','truck'].includes(id)?heavyWheel(R,mc[id].wheelW/2).geo():mergeParts(base,D0.geo()))}
  geos.set('caliper',caliper(1,[58,59,62]));geos.set('caliper_s',caliper(1,[190,14,12]));
  for(const b of ['bike1','bike2'])for(const e of ['f','r'])geos.set(`wheel_${b}_${e}`,bikeTyre(convert([src(`wheel_${b}_${e}`)]),b==='bike1'?.67:.8));for(const r of ['heli_rotor','heli_tailrotor'])geos.set(r,convert([src(r)]));for(const b of ['bike1','bike2'])geos.set('fork_'+b,convert([src('fork_'+b)]));
  // where the wheel shows its tread width: used to fit wide tyres
  for(const M of Object.values(MODELS)){const id=M.geo;if(V.meta[id])continue;const m=mc[id]||mv[id];V.meta[id]=m;const hi=convert([src('car_'+id)]);const pl=M.kind==='car'?plates(hi,m):null;geos.set('hi_'+id,pl&&pl.count?convert([hi2(src('car_'+id))],pl):id==='bike2'?withoutStand(hi):hi);if(M.kind==='bike')geos.set('stand_'+id,sideStand(id));
    const L=[{geo:src('car_'+id+'_lo')}];if(M.kind==='car')m.wheels.forEach(w=>{const wd=mc[id]?id:M.wheel,s=m.wheelR/wheelR[wd];L.push({geo:src('wheel_'+wd+'_lo'),x:w[0],y:w[1],z:w[2],flip:w[0]<0,s,sx:s})});else if(M.kind==='bike')m.wheels.forEach((w,i)=>L.push({geo:src(`wheel_${id}_${i?'r':'f'}_lo`),x:w[0],y:w[1],z:w[2]}));
    geos.set('far_'+id,convert(L,pl&&pl.count?pl:null));
    m.wz1=m.wheels.length?m.wheels[0][2]:1;m.wz0=m.wheels.length?m.wheels[m.wheels.length-1][2]:-1;m.tw=m.wheels.length?Math.abs(m.wheels[0][0]):.6;
    if(M.kind==='car'){const zf=M.door?M.door[1]:m.wz1-m.wheelR-.1,z0=M.door?M.door[0]:zf-1.02;const S=splitDoors(tessellate(geos.get('hi_'+id),z0),m,z0,id==='muscle'?zf-.2:zf,{frame:!FRAMELESS.has(id),sill:SILL[id],wall:id==='muscle',...(id==='muscle'?{up:110,drop:.035}:{})});S.doors.forEach((d,s)=>{if(!d)return;geos.set(`door_${id}_${s}`,weld(d.door));geos.set(`hole_${id}_${s}`,d.hole);geos.set(`trim_${id}_${s}`,d.trim);geos.set(`dark_${id}_${s}`,d.dark);(m.doors=m.doors||[])[s]=d.hinge});m.door=[z0,zf];m.cutZ=S.z;m.belt=S.belt;m.sill=S.y0;m.doorZ=(z0+zf)/2;
      const Q=splitPanels(S.geo,m,id,{v8:M.engine==='v8'||M.mass>2100});geos.set('hi_'+id,Q.geo);geos.set('far_'+id,Q.far(geos.get('far_'+id)));m.panels={};for(const k in Q.parts){const q=Q.parts[k];m.panels[k]={hinge:q.hinge,c:q.c,h:q.h};geos.set(`part_${id}_${k}`,q.geo);geos.set(`bay_${id}_${k}`,q.bay)}
      m.roof=probe(hi,'y',0,(z0+zf)/2-.25)??m.max[1];const bz=m.min[2]+.22;m.boot=[0,probe(hi,'y',0,bz)??m.max[1]*.7,bz];const by=m.min[1]+.12;m.exh=[0,by,(probe(hi,'z-',.12,by)??m.min[2])]}
    else m.doorZ=0}
  function hi2(g){return{geo:g}}
  /* ---- batches ---- */
  const mids=readMid(A.bins.car_mid,geos);V.mids=mids.size;let nv=0,ni=0;for(const g of geos.values()){nv+=g.attributes.position.count;ni+=g.index.count}for(const x of mids.values())ni+=x.length;
  const mat=makeMaterial(G,U),bm=new THREE.BatchedMesh(MAXI,nv,ni,mat);bm.name='vehicles';bm.frustumCulled=false;bm.sortObjects=false;bm.receiveShadow=true;bm.raycast=()=>{};
  const gid=new Map();for(const [k,g] of geos)gid.set(k,bm.addGeometry(g));const lod2=new Map();for(const [k,x] of mids)lod2.set(k,addShared(bm,gid.get(k),x));const level=(k,mid)=>mid&&lod2.get(k)||gid.get(k);
  {const i=bm.addInstance(gid.get('sp_lip'));bm.setColorAt(i,new THREE.Color(0,0,0));bm.setMatrixAt(i,HIDE);bm.setVisibleAt(i,false)}   // creates the per-instance texture before any warm-up compile
  // shadow-only proxies
  let sv=0,si=0;for(const [k,g] of geos)if(k.startsWith('far_')){sv+=g.attributes.position.count;si+=g.index.count}
  class ShadowBatch extends THREE.BatchedMesh{onBeforeRender(){this._multiDrawCount=0}onBeforeShadow(r,o,c,sc,geo,m){THREE.BatchedMesh.prototype.onBeforeRender.call(this,r,null,sc,geo,m)}}
  const sm=new ShadowBatch(100,sv,si,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));sm.name='vehicle-shadows';sm.customDepthMaterial=makeShadowDepth(U);sm.castShadow=true;sm.frustumCulled=false;sm.sortObjects=false;sm.raycast=()=>{};const sid=new Map();for(const [k,g] of geos)if(k.startsWith('far_'))sid.set(k,sm.addGeometry(g));{const i=sm.addInstance([...sid.values()][0]);sm.setColorAt(i,new THREE.Color(0,0,0));sm.deleteInstance(i)}
  // quads
  const q=new THREE.InstancedBufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));q.setIndex([0,1,2,0,2,3]);const fa=new Float32Array(MAXL*16),ib=new THREE.InstancedInterleavedBuffer(fa,16);ib.setUsage(THREE.DynamicDrawUsage);['aP','aU','aV','aC'].forEach((n,i)=>q.setAttribute(n,new THREE.InterleavedBufferAttribute(ib,4,i*4)));q.instanceCount=0;
  const fm=new THREE.Mesh(q,new THREE.ShaderMaterial({name:'vehicle-fx',vertexShader:FXV,fragmentShader:FXF,uniforms:{uHaze:{value:.25},uMul:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));fm.name='vehicle-fx';fm.frustumCulled=false;fm.renderOrder=3;
  // light on the road multiplies what is already there (texture and markings stay readable). Needs the HDR target, tier 0 keeps the additive version
  const rm=new THREE.Mesh(q,fm.material.clone());rm.material.name='vehicle-road-light';rm.material.defines={ROAD:1};rm.material.blendSrc=THREE.DstColorFactor;rm.material.blendDst=THREE.OneFactor;rm.name='vehicle-road';rm.frustumCulled=false;rm.renderOrder=2;rm.raycast=()=>{};
  const all=[bm,sm,rm,fm];if(G.Q.get('noveh')!=='1')G.scene.add(...all);
  let nq=0;const quad=(k,x,y,z,ux,uy,uz,vx,vy,vz,vw,r,g,b,a)=>{if(nq>=MAXL)return;const o=nq++*16;fa[o]=x;fa[o+1]=y;fa[o+2]=z;fa[o+3]=k;fa[o+4]=ux;fa[o+5]=uy;fa[o+6]=uz;fa[o+7]=0;fa[o+8]=vx;fa[o+9]=vy;fa[o+10]=vz;fa[o+11]=vw;fa[o+12]=r;fa[o+13]=g;fa[o+14]=b;fa[o+15]=a};
  /* ---- per vehicle ---- */
  const rows=[];for(let i=PREVIEW0-1;i>=0;i--)rows.push(i);const prow=[];for(let i=PREVIEW0;i<PREVIEW0+16;i++)prow.push(i);
  const col=new THREE.Color(),tag=new THREE.Color(),M1=new THREE.Matrix4(),M2=new THREE.Matrix4(),M3=new THREE.Matrix4();
  const inst=(k,row,kind)=>{const i=bm.addInstance(gid.get(k));bm.setColorAt(i,tag.setRGB(row,kind,0,THREE.LinearSRGBColorSpace));return i};
  const set=(o,i,r,g,b,a)=>{const k=o+i*4;D[k]=r;D[k+1]=g;D[k+2]=b;D[k+3]=a};
  const hex=(h,f)=>{try{col.set(h||f)}catch{col.set(f)}return col};
  /** paint, livery, plate … of row from mods */
  function dress(row,M,mods,plate,m){const o=row*W*4,p=hex(mods.paint,M.paint);set(o,0,p.r,p.g,p.b,FINISH[mods.finish||M.finish||'gloss']||0);const L=mods.livery===undefined?M.livery:mods.livery,ln=LIV[L]??(L&&L!=='none'?LIV.company:0);const q=hex(mods.paint2,M.paint2);set(o,1,q.r,q.g,q.b,ln);const r=hex(mods.rimColor,'#b9bcc2');set(o,2,r.r,r.g,r.b,clamp(+mods.tint||0));
    D[o+48]=Math.max(0,TY.indexOf(mods.tyres));D[o+19]=M.decal||0;set(o,5,m.max[0]-(M.kind==='car'?.06:0),m.min[1],m.max[1],Math.max(m.max[2],-m.min[2]));if(ln===LIV.company)D[o+19]=[2,3,4,5,8,9][mods.company??row%6];D[o+42]=mods.plate?dec.cell(mods.plate):plate;if(m.ws){D[o+44]=m.ws.n[0];D[o+45]=m.ws.d}data.needsUpdate=true}
  const TY=['street','sport','slick','rain','terrain'];
  /** kit / exhaust fitted to a body: made on first use, the batch grows when its reserve is used up */
  function fitted(k,make){if(geos.has(k))return k;let g;try{g=make()}catch(e){console.warn('[kit]',k,e);return null}const n=g.attributes.position.count,i=g.index.count;if(!i)return null;if(bm.unusedVertexCount<n||bm.unusedIndexCount<i)bm.setGeometrySize(bm.geometry.attributes.position.count+Math.max(24e3,n),bm.geometry.index.count+Math.max(48e3,i));geos.set(k,g);gid.set(k,bm.addGeometry(g));return k}
  const kitOf=(M,m,k)=>()=>tagKit(kitGeo(geos.get('hi_'+M.geo),m,k),m),spGeo=s=>s===true||s===1?'sp_lip':s===2?'sp_duck':s===3?'sp_gt':s===4?'sp_drag':'sp_'+s;
  const calKey=(M,mods)=>(mods.brakes|0)>0||M.brake>1.05||['sport','coupe','muscle','roadster'].includes(M.id)?'caliper_s':'caliper';
  const wheelKey=(M,m,mods)=>geos.has('wheel_'+mods.wheels)&&M.kind==='car'?mods.wheels:designs.includes(M.wheel)?M.wheel:M.geo;
  function attach(M,m,mods){const L=[];if(M.siren&&(M.livery==='police'))L.push(['lightbar',[0,m.roof,m.doorZ-.3]]);if(M.livery==='taxi')L.push(['taxisign',[0,m.roof,m.doorZ-.3]]);const sg=mods.spoiler&&spGeo(mods.spoiler);if(sg&&geos.has(sg)&&M.kind==='car')L.push([sg,m.boot]);if(M.kind==='car'){const hi=geos.get('hi_'+M.geo),q=(k,f)=>{const n=fitted(k,f);if(n)L.push([n,[0,0,0]])},ex=mods.exhaust||((mods.engine|0)>1||mods.turbo?'twin':null);if(EXHAUSTS[ex])q(`ex_${M.geo}_${ex}`,()=>exhaustGeo(hi,m,ex));if(KITS[mods.kit])q(`kit_${M.geo}_${mods.kit}`,kitOf(M,m,mods.kit))}return L}
  V.attach=v=>{if(!rows.length)return false;const M=v.M,m=v.m;const w=v.w={row:rows.pop(),body:-1,wheels:[],cal:[],att:[],doors:[null,null],far:null,vis:true,sh:-1,pan:{},wear:true};w.body=inst('hi_'+M.geo,w.row,0);w.far=w.mid=false;w.sh=sm.addInstance(sid.get('far_'+M.geo));sm.setColorAt(w.sh,tag.setRGB(w.row,0,0,THREE.LinearSRGBColorSpace));
    D.fill(0,w.row*W*4,(w.row+1)*W*4);build(v);return true};
  function build(v){const w=v.w,M=v.M,m=v.m;for(const i of w.wheels)bm.deleteInstance(i);for(const i of w.cal)bm.deleteInstance(i);for(const a of w.att)bm.deleteInstance(a.i);w.wheels.length=0;w.att.length=0;w.cal.length=0;dress(w.row,M,v.mods,v.plateCell,m);
    const wk=wheelKey(M,m,v.mods);w.ws=M.kind==='car'?m.wheelR/wheelR[wk]:1;w.wx=w.ws*(M.id==='bus'||M.mass>7000?1.25:1);
    w.far=null;w.wk=m.wheels.map((p,i)=>M.kind==='bike'?`wheel_${M.geo}_${i?'r':'f'}`:'wheel_'+wk);for(const k of w.wk)w.wheels.push(inst(k,w.row,1));if(M.kind==='car'&&M.mass<6000)m.wheels.forEach(()=>w.cal.push(inst(calKey(M,v.mods),w.row,1)));
    for(const [k,p] of attach(M,m,v.mods))w.att.push({i:inst(k,w.row,k.startsWith('kit_')||k.startsWith('ex_')?3:2),k,p});
    if(M.kind==='heli')for(const k of ['heli_rotor','heli_tailrotor'])w.att.push({i:inst(k,w.row,2),k,p:mv[k].at});if(m.fork)w.att.push({i:inst('fork_'+M.geo,w.row,2),k:'fork',p:m.fork.at});if(M.kind==='bike')w.att.push({i:inst('stand_'+M.geo,w.row,2),k:'stand',p:standAt(M.geo)});v.dirty=true}
  V.rebuild=build;
  V.detach=v=>{const w=v.w;if(!w)return;V.cabins.detach(v);bm.deleteInstance(w.body);for(const i of w.wheels)bm.deleteInstance(i);for(const i of w.cal)bm.deleteInstance(i);for(const a of w.att)bm.deleteInstance(a.i);closeUp(w);sm.deleteInstance(w.sh);rows.push(w.row);v.w=null};
  V.lamps=v=>{const o=v.w.row*W*4,l=v.lamp;if(D[o+12]!==l.head||D[o+13]!==l.brake||D[o+14]!==l.rev||D[o+15]!==l.siren||D[o+40]!==l.bl||D[o+41]!==l.br){D[o+12]=l.head;D[o+13]=l.brake;D[o+14]=l.rev;D[o+15]=l.siren;D[o+40]=l.bl;D[o+41]=l.br;data.needsUpdate=true}};
  /* ---- damage: shape, missing parts, glass, lamps, bullet holes ---- */
  const LID=['hood','bumperF','bumperR','boot'],DOOR=['doorL','doorR'],P3=[0,0,0],E3=new THREE.Euler();
  const disp=(v,x,y,z)=>v.def?sampleCage(v.def,v.m.cage||(v.m.cage=cage(v.m)),x,y,z,P3):(P3[0]=P3[1]=P3[2]=0,P3);
  /** bit per part that must not be drawn with the body: far away only what is really gone, close up also what swings on its own */
  function mask(v,far){const p=v.pan;let k=0;for(let s=0;s<2;s++)if(p&&p[DOOR[s]]===2||!far&&v.w.doors?.[s])k|=1<<s;if(p){LID.forEach((n,i)=>{if(p[n]===2||p[n]===1&&!far)k|=4<<i});if(p.mirrorL===2)k|=64;if(p.mirrorR===2)k|=128}return k}
  V.wear=v=>{if(v.w)v.w.wear=true};
  function writeWear(row,v){const o=row*W*4,m=v.m,q=v.def;D[o+16]=v.dirt||0;D[o+17]=v.burnt||0;D[o+18]=q?1:0;D[o+43]=v.scr||0;if(q){const c=m.cage||(m.cage=cage(m)),k=v.crack||[.1,(m.belt||1)+.2];set(o,6,c.lo[0],c.lo[1],c.lo[2],0);set(o,7,c.inv[0],c.inv[1],c.inv[2],D[o+31]);set(o,8,...v.glass);set(o,9,...v.lampX);set(o,13,k[0],k[1],(v.id||1)*.377%1,v.holes.length);v.holes.forEach((h,i)=>set(o,14+i,...h));DF.set(q,row*NODES*4);cages.addUpdateRange(row*NODES*4,NODES*4);cages.needsUpdate=true}data.needsUpdate=true}
  /** world matrix of a part that swings: bonnet and lids about their hinge, a bumper hangs from one end */
  V.panelMatrix=(v,k,a,M)=>{const m=v.m,s=DOOR.indexOf(k);if(s>=0){const h=m.doors[s],d=disp(v,h[0],(m.belt||1)*.7,h[1]),x=h[0]+d[0],z=h[1]+d[2];M.makeRotationY((s?1:-1)*a*1.2);M.setPosition(x,0,z);M3.makeTranslation(-x,0,-z)}
    else{const q=m.panels[k];if(k==='hood'||k==='boot'){const d=disp(v,0,q.hinge[0],q.hinge[1]),y=q.hinge[0]+d[1],z=q.hinge[1]+d[2];M.makeRotationX(k==='hood'?-a:a);M.setPosition(0,y,z);M3.makeTranslation(0,-y,-z)}
      else{const f=v.ang?.[k]?.s||1,g=a*Math.min(.5,(m.min[1]+.02)/(m.max[0]*1.7)/.2),x=-f*m.max[0]*.85,d=disp(v,x,q.c[1],q.c[2]);M.makeRotationFromEuler(E3.set(0,-f*(k==='bumperF'?1:-1)*g*.9,-f*g));M.setPosition(x+d[0],q.c[1]+d[1],q.c[2]+d[2]);M3.makeTranslation(-x-d[0],-q.c[1]-d[1],-q.c[2]-d[2])}}
    M.multiply(M3);return M.premultiply(v.object.matrix)};
  function closeUp(w){for(let s=0;s<2;s++)if(w.doors[s]){for(const i of w.doors[s])bm.deleteInstance(i);w.doors[s]=null}for(const k in w.pan){for(const i of w.pan[k])if(i>=0)bm.deleteInstance(i);delete w.pan[k]}w.cut=-1}
  /** a torn-off part with its own copy of paint and shape */
  V.snapshot=(v,k)=>{if(rows.length<4||!v.w)return null;const s=DOOR.indexOf(k),g=v.M.geo,row=rows.pop(),o=row*W*4,src=v.w.row*W*4;if(v.w.wear){v.w.wear=false;writeWear(v.w.row,v)}D.copyWithin(o,src,src+W*4);for(const i of [12,13,14,15,40,41])D[o+i]=0;D[o+31]=(v.pan?.mirrorL===2?64:0)|(v.pan?.mirrorR===2?128:0);D[o+47]=1;if(v.def){DF.copyWithin(row*NODES*4,v.w.row*NODES*4,(v.w.row+1)*NODES*4);cages.addUpdateRange(row*NODES*4,NODES*4);cages.needsUpdate=true}data.needsUpdate=true;
    let c,h;if(s<0)({c,h}=v.m.panels[k]);else{const B=v.m.doorBox||(v.m.doorBox=[]);if(!B[s]){const q=geos.get(`door_${g}_${s}`);q.computeBoundingBox();const b=q.boundingBox;B[s]={c:[(b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2],h:[Math.max(.05,(b.max.x-b.min.x)/2),(b.max.y-b.min.y)/2,(b.max.z-b.min.z)/2]}}({c,h}=B[s])}
    const d=disp(v,...c);return{row,c:c.map((x,i)=>x+d[i]),h:[...h],i:(s<0?[`part_${g}_${k}`]:[`door_${g}_${s}`,`trim_${g}_${s}`]).map(n=>{const i=inst(n,row,3);bm.setMatrixAt(i,HIDE);return i})}};
  /** first triangle of the straight body hit by a ray in body space -> {x,y,z,slot,pane} */
  V.trace=(id,o,d)=>{const g=geos.get('hi_'+id),p=g.attributes.position.array,c=g.attributes.vcol.array,ix=g.index.array;let t0=9,hit=null;for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,e=ix[i+2]*3,ax=p[a],ay=p[a+1],az=p[a+2],ux=p[b]-ax,uy=p[b+1]-ay,uz=p[b+2]-az,vx=p[e]-ax,vy=p[e+1]-ay,vz=p[e+2]-az,px=d.y*vz-d.z*vy,py=d.z*vx-d.x*vz,pz=d.x*vy-d.y*vx,det=ux*px+uy*py+uz*pz;if(det<1e-9)continue;const sx=o.x-ax,sy=o.y-ay,sz=o.z-az,u=(sx*px+sy*py+sz*pz)/det;if(u<0||u>1)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,w=(d.x*qx+d.y*qy+d.z*qz)/det;if(w<0||u+w>1)continue;const t=(vx*qx+vy*qy+vz*qz)/det;if(t>-.05&&t<t0){t0=t;hit=ix[i]}}
    return hit===null?null:{x:o.x+d.x*t0,y:o.y+d.y*t0,z:o.z+d.z*t0,slot:c[hit*4+3]&31,pane:Math.round(c[hit*4+1]/36)}};
  V.moveSnapshot=(h,M)=>{for(const i of h.i)bm.setMatrixAt(i,M)};
  V.freeSnapshot=h=>{for(const i of h.i)bm.deleteInstance(i);rows.push(h.row)};
  const rot=(M,a,b)=>{const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),e=M.elements;e[0]=ca;e[1]=0;e[2]=-sa;e[3]=0;e[4]=sa*sb;e[5]=cb;e[6]=ca*sb;e[7]=0;e[8]=sa*cb;e[9]=-sb;e[10]=ca*cb;e[11]=0;e[15]=1;return M};
  const scl=(M,x,y,z)=>{const e=M.elements;e[0]*=x;e[1]*=x;e[2]*=x;e[4]*=y;e[5]*=y;e[6]*=y;e[8]*=z;e[9]*=z;e[10]*=z;return M};
  const MS=new THREE.Matrix4(),AX=new THREE.Vector3(),PV=new THREE.Vector3(),PO=new THREE.Vector3();
  /** motorbike front end: turn by the steering angle about the raked axis of the fork */
  const steer=(f,a)=>{AX.fromArray(f.axis);PV.fromArray(f.at);PO.copy(PV);MS.makeRotationAxis(AX,a);PV.applyMatrix4(MS);return MS.setPosition(PO.sub(PV))};
  const vis=(i,b)=>{if(bm.getVisibleAt(i)!==b)bm.setVisibleAt(i,b)};
  /** v.object.matrix = body transform, v.base = chassis plane transform */
  V.update=(v,d,max)=>{const w=v.w;if(!w)return;if(w.wear){w.wear=false;writeWear(w.row,v)}const hide=d>max||v.hidden;if(hide){if(w.vis){w.vis=false;closeUp(w);vis(w.body,false);for(const i of w.wheels)vis(i,false);for(const i of w.cal)vis(i,false);for(const a of w.att)vis(a.i,false);sm.setVisibleAt(w.sh,false)}return}
    const NEAR=V.near,far=d>(w.far?NEAR-3:NEAR+3),mid=!far&&d>(w.mid?V.full-1:V.full+1),sw=far!==w.far||mid!==w.mid||!w.vis;if(sw){w.far=far;w.mid=mid;w.vis=true;vis(w.body,true);bm.setGeometryIdAt(w.body,far?gid.get('far_'+v.M.geo):level('hi_'+v.M.geo,mid));if(!far){w.wheels.forEach((i,n)=>bm.setGeometryIdAt(i,level(w.wk[n],mid)));for(const a of w.att)if(a.k==='fork')bm.setGeometryIdAt(a.i,level('fork_'+v.M.geo,mid))}bm.setColorAt(w.body,tag.setRGB(w.row,far?4:0,0,THREE.LinearSRGBColorSpace));for(const i of w.wheels)vis(i,!far);for(const i of w.cal)vis(i,!far);for(const a of w.att)vis(a.i,a.k!=='fork'&&a.k!=='stand'||!far)}
    const sh=d<62;if(sm.getVisibleAt(w.sh)!==sh)sm.setVisibleAt(w.sh,sh);if(!v.dirty&&!sw)return;
    bm.setMatrixAt(w.body,v.object.matrix);sm.setMatrixAt(w.sh,v.object.matrix);
    if(!far){const P=v.m.wheels,k=w.ws,bike=v.M.kind==='bike';for(let i=0;i<w.wheels.length;i++){const p=P[i],px=p[0]+(bike?0:Math.sign(p[0])*(v.P.track||0)),fr=p[2]>v.m.wz1-.3,rt=p[0]<-.01,wi=(fr?0:2)+(rt?1:0),hub=v.hub?v.hub[wi]:0,off=v.wo[wi],fl=v.tyres[(fr?0:2)+(rt?1:0)]?0:-.07*(v.m.wheelR/.3);let dx=0,dz=0,toe=0;if(hub>.01){const q=disp(v,p[0],p[1],p[2]);dx=clamp(q[0],-.2,.2)*.8;dz=clamp(q[2],-.3,.3)*.8;toe=(rt?-1:1)*hub*(fr?-.24:.12)}rot(M1,(fr&&!bike?v.steerA:0)+toe+(rt?Math.PI:0),rt?-v.spin:v.spin);scl(M1,w.wx,k,k);if(hub>.01)M1.premultiply(M3.makeRotationZ((rt?-1:1)*hub*.3));   // bent suspension: toe, camber and the wheel pushed back
          M1.setPosition(px+dx,p[1]+off+fl+(v.wreckT&&!bike?-.1:0),p[2]+dz);if(bike&&fr&&v.m.fork)M1.premultiply(steer(v.m.fork,v.steerA));M2.multiplyMatrices(v.base,M1);bm.setMatrixAt(w.wheels[i],M2);if(w.cal.length){const R=v.m.wheelR;rot(M1,(fr?v.steerA:0)+toe+(rt?Math.PI:0),0);scl(M1,1,R,R);M1.setPosition(px+dx,p[1]+off+fl+(v.wreckT&&!bike?-.1:0),p[2]+dz);M2.multiplyMatrices(v.base,M1);bm.setMatrixAt(w.cal[i],M2)}}}
    for(const a of w.att){if(a.k==='heli_rotor')rot(M1,v.rotor,0);else if(a.k==='heli_tailrotor')rot(M1,0,v.rotor*3);else if(a.k==='stand')rot(M1,0,(v.standA||0)*1.42);else M1.identity();if(v.def&&(a.p[0]||a.p[1]||a.p[2])){const q=disp(v,a.p[0],a.p[1],a.p[2]);M1.setPosition(a.p[0]+q[0],a.p[1]+q[1],a.p[2]+q[2]);if(a.k.startsWith('sp_')&&v.pan.boot){if(v.pan.boot===2){bm.setMatrixAt(a.i,HIDE);continue}V.panelMatrix(v,'boot',v.ang.boot?.a||0,M2);bm.setMatrixAt(a.i,M2.multiply(M1));continue}}else M1.setPosition(a.p[0],a.p[1],a.p[2]);if(a.k==='fork')M1.premultiply(steer(v.m.fork,v.steerA));M2.multiplyMatrices(v.object.matrix,M1);bm.setMatrixAt(a.i,M2)}
    for(let s=0;s<2;s++){const lost=v.pan?.[DOOR[s]]===2,op=Math.max(v.doorA[s],v.ang?.[DOOR[s]]?.a||0);let D2=w.doors[s];if((op>.01||lost)&&!far&&v.m.doors&&v.m.doors[s]){if(!D2){D2=w.doors[s]=[inst(`door_${v.M.geo}_${s}`,w.row,3),inst(`hole_${v.M.geo}_${s}`,w.row,3),inst(`trim_${v.M.geo}_${s}`,w.row,3),inst(`dark_${v.M.geo}_${s}`,w.row,3)];w.cut=-1}if(!lost){V.panelMatrix(v,DOOR[s],op,M2);bm.setMatrixAt(D2[0],M2);bm.setMatrixAt(D2[2],M2)}vis(D2[0],!lost);vis(D2[2],!lost);bm.setMatrixAt(D2[1],v.object.matrix);bm.setMatrixAt(D2[3],v.object.matrix)}else if(D2){for(const i of D2)bm.deleteInstance(i);w.doors[s]=null;w.cut=-1}}
    // bonnet, boot lid and bumpers that swing or are gone, and what sits behind them
    if(v.m.panels&&(v.pan||w.cut>3))for(const k of LID){const st=far||!v.pan?0:v.pan[k]||0;let q=w.pan[k];if(!st||!v.m.panels[k]){if(q){for(const i of q)if(i>=0)bm.deleteInstance(i);delete w.pan[k];w.cut=-1}continue}
      if(!q){q=w.pan[k]=[inst(`bay_${v.M.geo}_${k}`,w.row,3),-1];w.cut=-1}bm.setMatrixAt(q[0],v.object.matrix);if(st===1){if(q[1]<0){q[1]=inst(`part_${v.M.geo}_${k}`,w.row,3);w.cut=-1}V.panelMatrix(v,k,v.ang[k]?.a||0,M2);bm.setMatrixAt(q[1],M2)}else if(q[1]>=0){bm.deleteInstance(q[1]);q[1]=-1;w.cut=-1}}
    // with a cabin behind it the door leaves a real opening in the body, otherwise a dark panel closes the gap
    {const c=mask(v,far),k=c+(v.cab?256:0);if(w.cut!==k){w.cut=k;D[w.row*W*4+31]=c;data.needsUpdate=true;for(const d of w.doors)if(d)vis(d[3],!v.cab)}}
    v.dirty=false};
  /* ---- light quads + contact shadows, rebuilt every frame ---- */
  const P=new THREE.Vector3();const F=new THREE.Vector3(),L=new THREE.Vector3(),N=new THREE.Vector3();
  const pt=(v,x,y,z)=>P.set(x,y,z).applyMatrix4(v.object.matrix);
  V.fx=(list,cam,night,t,real)=>{nq=0;const cx=cam.x,cz=cam.z;for(let i=0;i<list.length;i++){const v=list[i],w=v.w;if(!w||!w.vis)continue;const d=v.camD;const e=v.base.elements,m=v.m,X=v.pos.x,Y=v.pos.y,Z=v.pos.z;L.set(e[0],e[1],e[2]);N.set(e[4],e[5],e[6]);F.set(e[8],e[9],e[10]);const air=clamp(1-(Y-v.gy)*.35);
      const kind=v.M.kind;if(d<92&&kind!=='boat'&&!v.sunk&&air>.02){const bx=kind==='bike'?.42:m.max[0]*1.12,bz=(m.max[2]-m.min[2])/2*1.1,oz=(m.max[2]+m.min[2])/2,gy=v.gy+.035;const a=(real?.88:.92)*air*(kind==='bike'?.7:1);quad(0,X+F.x*oz,gy+F.y*oz,Z+F.z*oz,L.x*bx,L.y*bx,L.z*bx,F.x*bz,F.y*bz,F.z*bz,0,0,0,0,a)}
      const l=v.lamp;if(d>210||v.wrecked)continue;const nz=.25+night*.75;
      if(l.head>.05&&kind!=='heli'){const hl=m.head,fz=hl?hl[2]:m.max[2]-.12,hx=kind==='bike'?0:hl?hl[0]:m.max[0]*.68,hy=hl?hl[1]:m.min[1]+(m.max[1]-m.min[1])*.36,k=l.head*nz;
        if(d<110&&night>.12&&air>.5&&kind!=='boat'){const len=9.5,g=Math.min(1,night*1.4)*(G.render?.hdr?.25:.07)*l.head*(v.lampX?1-(v.lampX[0]+v.lampX[1])/2:1);quad(1,X+F.x*(fz+len),v.gy+.05+F.y*(fz+len),Z+F.z*(fz+len),L.x*3.6,L.y*3.6,L.z*3.6,F.x*len,F.y*len,F.z*len,0,g,g*.95,g*.86,0)}
        for(let s=-1;s<2;s+=2){if(!hx&&s>0)break;if(v.lampX&&v.lampX[s>0?0:1])continue;pt(v,hx*s,hy,fz+.02);const c=k*.8;quad(2,P.x,P.y,P.z,.42,0,0,F.x,F.y,F.z,0,c,c*.93,c*.78,0);if(d<48&&night>.3){const b=night*.4*l.head;quad(4,P.x,P.y,P.z,1.15,0,0,F.x*8,F.y*8-.55,F.z*8,0,b,b*.93,b*.8,0)}}}
      if(l.head>.05||l.brake>.05){const tl=m.tail,rz=tl?tl[2]:m.min[2]+.1,hx=kind==='bike'?0:tl?tl[0]:m.max[0]*.7,hy=tl?tl[1]:m.min[1]+(m.max[1]-m.min[1])*.42,k=(l.head*.3*nz+l.brake*.9);for(let s=-1;s<2;s+=2){if(!hx&&s>0)break;if(v.lampX&&v.lampX[s>0?2:3])continue;pt(v,hx*s,hy,rz-.02);quad(2,P.x,P.y,P.z,.34,0,0,-F.x,-F.y,-F.z,0,k,k*.05,k*.03,0)}
        if(night>.2&&d<70){const g=(l.head*.05+l.brake*.2)*night*(G.render?.hdr?1:.4);quad(3,X+F.x*(rz-.9),v.gy+.05+F.y*(rz-.9),Z+F.z*(rz-.9),L.x*1.9,L.y*1.9,L.z*1.9,F.x*1.7,F.y*1.7,F.z*1.7,0,g,g*.06,g*.04,0)}}
      if(l.siren>0){const ph=(t*1.55)%1;for(let s=-1;s<2;s+=2){const p=(ph+(s>0?.5:0))%1,on=p<.42&&(p*7.15)%1>.35?1:0;if(!on)continue;pt(v,s*.36,(m.roof||m.max[1])+.12,(v.M.livery==='police'?m.doorZ-.3:m.max[2]*.55));quad(2,P.x,P.y,P.z,1.3,0,0,0,1,0,1,.15,.45,2.2,0);if(night>.1&&d<120)quad(3,X+L.x*s*2,v.gy+.06,Z+L.z*s*2,7,0,0,0,0,7,0,.02*night,.07*night,.42*night,0)}}
      if(v.neon&&d<110&&air>.4){const k=.35+night*.75,sx=m.max[0]*1.75,sz=m.max[2]*1.3;quad(3,X,v.gy+.055,Z,L.x*sx,L.y*sx,L.z*sx,F.x*sz,F.y*sz,F.z*sz,0,v.neon.r*k,v.neon.g*k,v.neon.b*k,0)}
      if(v.nitroActive){for(let s=-1;s<2;s+=2){pt(v,s*.12,m.min[1]+.12,m.min[2]-.15);quad(2,P.x,P.y,P.z,.55+Math.random()*.25,0,0,0,1,0,1,.3,.65,2.4,0)}}}
    q.instanceCount=nq;fm.visible=nq>0;rm.visible=nq>0&&night>.12&&!!G.render?.hdr;fm.material.uniforms.uMul.value=rm.visible?1:0;if(nq){ib.clearUpdateRanges();ib.addUpdateRange(0,nq*16);ib.needsUpdate=true}};
  V.sky=()=>{const q=G.render?.quality?.tier??2;V.near=V.mids?[28,42,60,90][q]:q<2?30:42;V.full=V.mids?[6,9,18,40][q]:1e9;const s=G.sky,u=s&&s.uniforms;U.uT.value=G.time%1000;U.uNight.value=s?.night||0;U.uWet.value=s?.wet||0;fm.material.uniforms.uHaze.value=.22+.3*(s?.wet||0);if(u&&u.uSkyTop){U.uSkyTop.value.copy(u.uSkyTop.value);U.uSkyHor.value.copy(u.uFogColor.value);const e=s.envMap;U.uEnv.value=e&&e.isCubeTexture?e:null;U.uEnvOn.value=U.uEnv.value?1:0}else{const n=1-(s?.night||0)*.95;U.uSkyTop.value.setRGB(.09*n,.26*n,.62*n);U.uSkyHor.value.setRGB(.55*n+.01,.68*n+.012,.78*n+.025)}U.uGnd.value.copy(U.uSkyHor.value).multiplyScalar(.28)};
  /* ---- stand-alone object for shops / thumbnails ---- */
  V.preview=(id,mods={},cabin=false)=>{let still=null;const M=MODELS[id];if(!M)return null;const m=V.meta[M.geo],row=prow.shift();prow.push(row);const g=new THREE.Group();g.name='preview_'+id;const mats=[0,1,2,3].map(k=>{const a=makeMaterial(G,U);a.userData.u={uRow:{value:new THREE.Vector2(row,k)}};return a});V.sky();
    const mesh=(k,kind)=>{const o=new THREE.Mesh(geos.get(k),mats[kind]);o.castShadow=true;o.raycast=()=>{};return o};let neon=null;
    const api={apply(md){mods={...md};g.clear();D.fill(0,row*W*4,(row+1)*W*4);dress(row,M,mods,(id.length*7)%112,m);D[row*W*4+12]=.55;const hurt=mods.damage;if(hurt?.def){writeWear(row,{...hurt,m,id:3,dirt:0});D[row*W*4+31]=mask({pan:hurt.pan,w:{}},true)}const pf=perf(id,mods),low=M.kind==='car'?pf.lower:0;const b=mesh('hi_'+M.geo,0);b.position.y=-low;g.add(b);if(hurt?.pan){const bay=k=>{const o=mesh(k,3);o.position.y=-low;g.add(o)};for(const k of LID)if(hurt.pan[k]===2)bay(`bay_${M.geo}_${k}`);DOOR.forEach((k,s)=>{if(hurt.pan[k]===2)bay(`hole_${M.geo}_${s}`)})}const wk=wheelKey(M,m,mods),s=M.kind==='car'?m.wheelR/wheelR[wk]:1;m.wheels.forEach((p,i)=>{const o=mesh(M.kind==='bike'?`wheel_${M.geo}_${i?'r':'f'}`:'wheel_'+wk,1);o.position.set(p[0]+Math.sign(p[0])*(M.kind==='car'?pf.track:0),p[1],p[2]);o.rotation.y=p[0]<-.01?Math.PI:0;o.scale.set(s,s,s);g.add(o)});
        for(const [k,p] of attach(M,m,mods)){const o=mesh(k,2);o.position.set(p[0],p[1]-low,p[2]);g.add(o)}if(M.kind==='heli')for(const k of ['heli_rotor','heli_tailrotor']){const o=mesh(k,2);o.position.set(...mv[k].at);g.add(o)}still?.dispose();still=cabin&&V.cabins?.still(M.geo,mods,row)||null;if(still){still.object.position.y=-low;g.add(still.object);D[row*W*4+47]=1}data.needsUpdate=true;if(m.fork){const o=mesh('fork_'+M.geo,2);o.position.set(...m.fork.at);g.add(o)}if(M.kind==='bike'){const o=mesh('stand_'+M.geo,2);o.position.set(...standAt(M.geo));g.add(o)}
        if(mods.neon){neon=neon||new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color()}},vertexShader:'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform vec3 c;void main(){float g=max(0.,1.-length(q));gl_FragColor=vec4(c*g*g*1.5,1.);}'}));neon.material.uniforms.c.value.set(mods.neon);neon.scale.set(m.max[0]*1.9,1,m.max[2]*1.35);neon.position.y=.03;g.add(neon)}return g},
      dispose(){still?.dispose();still=null;g.removeFromParent();g.clear();for(const a of mats)a.dispose();if(neon){neon.geometry.dispose();neon.material.dispose()}},model:id};g.userData=api;g.apply=api.apply;g.dispose=api.dispose;api.apply(mods);return g};
  /** wiper phase 0..1; runs in rain while somebody drives, always finishes the stroke */
  V.wipe=(v,dt)=>{if(!v.m.ws||!v.w)return;const r=G.sky?.rain||0,on=v.wipeOn=r>.06&&v.engineOn&&!v.wrecked&&!!(v.driver||v._tr);if(!on&&!v.wipeT)return;const per=r>.55?1.05:1.7;v.wipeT=(v.wipeT||0)+dt/per;if(v.wipeT>=1)v.wipeT=on?v.wipeT%1:0;if(v.camD>45)return;const p=.5-.5*Math.cos(Math.min(1,v.wipeT)*Math.PI*2);const o=v.w.row*W*4+46;if(D[o]!==p){D[o]=p;data.needsUpdate=true}};
  V.batch=bm;V.dataTex=data;V.U=U;V.cabins=createCabins(G,V);return V}
