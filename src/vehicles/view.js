// Draws every vehicle in ~4 draw calls: one BatchedMesh (bodies, wheels, add-ons, doors), one shadow-only BatchedMesh of low-poly proxies, one instanced quad mesh for contact shadows and all light effects.
import * as THREE from 'three';
import {clamp} from '../core/util.js';
import {convert,plates,splitDoors,addons,probe,wheelRig,brakeDisc,caliper,heavyWheel,mergeParts} from './parts.js';
import {makeMaterial,makeDecals,makeData,W,PREVIEW0,FINISH,LIV} from './material.js';
import {MODELS,KITS,EXHAUSTS,perf} from './models.js';import {kitGeo,exhaustGeo} from './kits.js';import {bikeTyre,withoutStand,sideStand,standAt} from './bike-parts.js';
import {createCabins} from './cabin.js';import {probeUniforms} from '../render/probe.js';
const MAXI=900,MAXL=420,HIDE=new THREE.Matrix4().makeScale(0,0,0);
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
  V.near=42;const atlas=A.tex('cars'),atlasM=A.tex('cars_mr',{srgb:false}),atlas2=A.tex('vehicles'),dec=makeDecals(),data=makeData(),D=data.image.data;V.names=dec.names;
  const c3=x=>({value:new THREE.Color(x)});
  const U={uVeh:{value:data},uAtlas:{value:atlas},uAtlasM:{value:atlasM},uAtlas2:{value:atlas2},uDecal:{value:dec.tex},uEnv:{value:null},uEnvOn:{value:0},uT:{value:0},uNight:{value:0},uWet:{value:0},uSkyTop:c3(0x4f8fd0),uSkyHor:c3(0xbfd3dd),uGnd:c3(0x4a4a48),...(G.render?.probe?.U||probeUniforms())};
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
    if(M.kind==='car'){const zf=M.door?M.door[1]:m.wz1-m.wheelR-.1,z0=M.door?M.door[0]:zf-1.02;const S=splitDoors(geos.get('hi_'+id),m,z0,id==='muscle'?zf-.2:zf,{frame:!FRAMELESS.has(id),sill:SILL[id],wall:id==='muscle',...(id==='muscle'?{up:110,drop:.035}:{})});geos.set('hi_'+id,S.geo);S.doors.forEach((d,s)=>{if(!d)return;geos.set(`door_${id}_${s}`,d.door);geos.set(`hole_${id}_${s}`,d.hole);geos.set(`trim_${id}_${s}`,d.trim);geos.set(`dark_${id}_${s}`,d.dark);(m.doors=m.doors||[])[s]=d.hinge});m.door=[z0,zf];m.cutZ=S.z;m.belt=S.belt;m.sill=S.y0;m.doorZ=(z0+zf)/2;
      m.roof=probe(hi,'y',0,(z0+zf)/2-.25)??m.max[1];const bz=m.min[2]+.22;m.boot=[0,probe(hi,'y',0,bz)??m.max[1]*.7,bz];const by=m.min[1]+.12;m.exh=[0,by,(probe(hi,'z-',.12,by)??m.min[2])]}
    else m.doorZ=0}
  function hi2(g){return{geo:g}}
  /* ---- batches ---- */
  let nv=0,ni=0;for(const g of geos.values()){nv+=g.attributes.position.count;ni+=g.index.count}
  const mat=makeMaterial(G,U),bm=new THREE.BatchedMesh(MAXI,nv,ni,mat);bm.name='vehicles';bm.frustumCulled=false;bm.sortObjects=false;bm.receiveShadow=true;bm.raycast=()=>{};
  const gid=new Map();for(const [k,g] of geos)gid.set(k,bm.addGeometry(g));
  {const i=bm.addInstance(gid.get('sp_lip'));bm.setColorAt(i,new THREE.Color(0,0,0));bm.setMatrixAt(i,HIDE);bm.setVisibleAt(i,false)}   // creates the per-instance texture before any warm-up compile
  // shadow-only proxies
  let sv=0,si=0;for(const [k,g] of geos)if(k.startsWith('far_')){sv+=g.attributes.position.count;si+=g.index.count}
  class ShadowBatch extends THREE.BatchedMesh{onBeforeRender(){this._multiDrawCount=0}onBeforeShadow(r,o,c,sc,geo,m){THREE.BatchedMesh.prototype.onBeforeRender.call(this,r,null,sc,geo,m)}}
  const sm=new ShadowBatch(72,sv,si,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));sm.name='vehicle-shadows';sm.castShadow=true;sm.frustumCulled=false;sm.sortObjects=false;sm.raycast=()=>{};const sid=new Map();for(const [k,g] of geos)if(k.startsWith('far_'))sid.set(k,sm.addGeometry(g));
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
  const spGeo=s=>s===true||s===1?'sp_lip':s===2?'sp_duck':s===3?'sp_gt':s===4?'sp_drag':'sp_'+s;
  const calKey=(M,mods)=>(mods.brakes|0)>0||M.brake>1.05||['sport','coupe','muscle','roadster'].includes(M.id)?'caliper_s':'caliper';
  const wheelKey=(M,m,mods)=>geos.has('wheel_'+mods.wheels)&&M.kind==='car'?mods.wheels:designs.includes(M.wheel)?M.wheel:M.geo;
  function attach(M,m,mods){const L=[];if(M.siren&&(M.livery==='police'))L.push(['lightbar',[0,m.roof,m.doorZ-.3]]);if(M.livery==='taxi')L.push(['taxisign',[0,m.roof,m.doorZ-.3]]);const sg=mods.spoiler&&spGeo(mods.spoiler);if(sg&&geos.has(sg)&&M.kind==='car')L.push([sg,m.boot]);if(M.kind==='car'){const hi=geos.get('hi_'+M.geo),q=(k,f)=>{const n=fitted(k,f);if(n)L.push([n,[0,0,0]])},ex=mods.exhaust||((mods.engine|0)>1||mods.turbo?'twin':null);if(EXHAUSTS[ex])q(`ex_${M.geo}_${ex}`,()=>exhaustGeo(hi,m,ex));if(KITS[mods.kit])q(`kit_${M.geo}_${mods.kit}`,()=>kitGeo(hi,m,mods.kit))}return L}
  V.attach=v=>{if(!rows.length)return false;const M=v.M,m=v.m;const w=v.w={row:rows.pop(),body:-1,wheels:[],cal:[],att:[],doors:[null,null],far:null,vis:true,sh:-1};w.body=inst('hi_'+M.geo,w.row,0);w.far=false;w.sh=sm.addInstance(sid.get('far_'+M.geo));
    D.fill(0,w.row*W*4,(w.row+1)*W*4);build(v);return true};
  function build(v){const w=v.w,M=v.M,m=v.m;for(const i of w.wheels)bm.deleteInstance(i);for(const i of w.cal)bm.deleteInstance(i);for(const a of w.att)bm.deleteInstance(a.i);w.wheels.length=0;w.att.length=0;w.cal.length=0;dress(w.row,M,v.mods,v.plateCell,m);
    const wk=wheelKey(M,m,v.mods);w.ws=M.kind==='car'?m.wheelR/wheelR[wk]:1;w.wx=w.ws*(M.id==='bus'||M.mass>7000?1.25:1);
    m.wheels.forEach((p,i)=>w.wheels.push(inst(M.kind==='bike'?`wheel_${M.geo}_${i?'r':'f'}`:'wheel_'+wk,w.row,1)));if(M.kind==='car'&&M.mass<6000)m.wheels.forEach(()=>w.cal.push(inst(calKey(M,v.mods),w.row,1)));
    for(const [k,p] of attach(M,m,v.mods))w.att.push({i:inst(k,w.row,2),k,p});
    if(M.kind==='heli')for(const k of ['heli_rotor','heli_tailrotor'])w.att.push({i:inst(k,w.row,2),k,p:mv[k].at});if(m.fork)w.att.push({i:inst('fork_'+M.geo,w.row,2),k:'fork',p:m.fork.at});if(M.kind==='bike')w.att.push({i:inst('stand_'+M.geo,w.row,2),k:'stand',p:standAt(M.geo)});v.dirty=true}
  V.rebuild=build;
  V.detach=v=>{const w=v.w;if(!w)return;V.cabins.detach(v);bm.deleteInstance(w.body);for(const i of w.wheels)bm.deleteInstance(i);for(const i of w.cal)bm.deleteInstance(i);for(const a of w.att)bm.deleteInstance(a.i);for(const d of w.doors)if(d)for(const i of d)bm.deleteInstance(i);sm.deleteInstance(w.sh);rows.push(w.row);v.w=null};
  V.lamps=v=>{const o=v.w.row*W*4,l=v.lamp;if(D[o+12]!==l.head||D[o+13]!==l.brake||D[o+14]!==l.rev||D[o+15]!==l.siren||D[o+40]!==l.bl||D[o+41]!==l.br){D[o+12]=l.head;D[o+13]=l.brake;D[o+14]=l.rev;D[o+15]=l.siren;D[o+40]=l.bl;D[o+41]=l.br;data.needsUpdate=true}};
  V.wear=v=>{const o=v.w.row*W*4;D[o+16]=v.dirt;D[o+17]=v.burnt;D[o+18]=v.dents.length;D[o+43]=v.scr||0;v.dents.forEach((d,i)=>set(o,6+i,d.x,d.y,d.z,d.w));data.needsUpdate=true};
  const rot=(M,a,b)=>{const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),e=M.elements;e[0]=ca;e[1]=0;e[2]=-sa;e[3]=0;e[4]=sa*sb;e[5]=cb;e[6]=ca*sb;e[7]=0;e[8]=sa*cb;e[9]=-sb;e[10]=ca*cb;e[11]=0;e[15]=1;return M};
  const scl=(M,x,y,z)=>{const e=M.elements;e[0]*=x;e[1]*=x;e[2]*=x;e[4]*=y;e[5]*=y;e[6]*=y;e[8]*=z;e[9]*=z;e[10]*=z;return M};
  const MS=new THREE.Matrix4(),AX=new THREE.Vector3(),PV=new THREE.Vector3(),PO=new THREE.Vector3();
  /** motorbike front end: turn by the steering angle about the raked axis of the fork */
  const steer=(f,a)=>{AX.fromArray(f.axis);PV.fromArray(f.at);PO.copy(PV);MS.makeRotationAxis(AX,a);PV.applyMatrix4(MS);return MS.setPosition(PO.sub(PV))};
  const vis=(i,b)=>{if(bm.getVisibleAt(i)!==b)bm.setVisibleAt(i,b)};
  /** v.object.matrix = body transform, v.base = chassis plane transform */
  V.update=(v,d,max)=>{const w=v.w;if(!w)return;const hide=d>max||v.hidden;if(hide){if(w.vis){w.vis=false;vis(w.body,false);for(const i of w.wheels)vis(i,false);for(const i of w.cal)vis(i,false);for(const a of w.att)vis(a.i,false);sm.setVisibleAt(w.sh,false)}return}
    const NEAR=V.near,far=d>(w.far?NEAR-3:NEAR+3),sw=far!==w.far||!w.vis;if(sw){w.far=far;w.vis=true;vis(w.body,true);bm.setGeometryIdAt(w.body,gid.get((far?'far_':'hi_')+v.M.geo));for(const i of w.wheels)vis(i,!far);for(const i of w.cal)vis(i,!far);for(const a of w.att)vis(a.i,a.k!=='fork'&&a.k!=='stand'||!far)}
    const sh=d<62;if(sm.getVisibleAt(w.sh)!==sh)sm.setVisibleAt(w.sh,sh);if(!v.dirty&&!sw)return;
    bm.setMatrixAt(w.body,v.object.matrix);sm.setMatrixAt(w.sh,v.object.matrix);
    if(!far){const P=v.m.wheels,k=w.ws,bike=v.M.kind==='bike';for(let i=0;i<w.wheels.length;i++){const p=P[i],px=p[0]+(bike?0:Math.sign(p[0])*(v.P.track||0)),fr=p[2]>v.m.wz1-.3,rt=p[0]<-.01,off=v.wo[(fr?0:2)+(rt?1:0)],fl=v.tyres[(fr?0:2)+(rt?1:0)]?0:-.07*(v.m.wheelR/.3);rot(M1,(fr&&!bike?v.steerA:0)+(rt?Math.PI:0),rt?-v.spin:v.spin);scl(M1,w.wx,k,k);M1.setPosition(px,p[1]+off+fl+(v.wreckT&&!bike?-.1:0),p[2]);if(bike&&fr&&v.m.fork)M1.premultiply(steer(v.m.fork,v.steerA));M2.multiplyMatrices(v.base,M1);bm.setMatrixAt(w.wheels[i],M2);if(w.cal.length){const R=v.m.wheelR;rot(M1,(fr?v.steerA:0)+(rt?Math.PI:0),0);scl(M1,1,R,R);M1.setPosition(px,p[1]+off+fl+(v.wreckT&&!bike?-.1:0),p[2]);M2.multiplyMatrices(v.base,M1);bm.setMatrixAt(w.cal[i],M2)}}}
    for(const a of w.att){if(a.k==='heli_rotor')rot(M1,v.rotor,0);else if(a.k==='heli_tailrotor')rot(M1,0,v.rotor*3);else if(a.k==='stand')rot(M1,0,(v.standA||0)*1.42);else M1.identity();M1.setPosition(a.p[0],a.p[1],a.p[2]);if(a.k==='fork')M1.premultiply(steer(v.m.fork,v.steerA));M2.multiplyMatrices(v.object.matrix,M1);bm.setMatrixAt(a.i,M2)}
    for(let s=0;s<2;s++){const op=v.doorA[s];let D2=w.doors[s];if(op>.01&&!far&&v.m.doors&&v.m.doors[s]){if(!D2){D2=w.doors[s]=[inst(`door_${v.M.geo}_${s}`,w.row,3),inst(`hole_${v.M.geo}_${s}`,w.row,3),inst(`trim_${v.M.geo}_${s}`,w.row,3),inst(`dark_${v.M.geo}_${s}`,w.row,3)];w.cut=-1}const h=v.m.doors[s];rot(M1,(s?1:-1)*-op*1.2*-1,0);M1.setPosition(h[0],0,h[1]);M3.makeTranslation(-h[0],0,-h[1]);M1.multiply(M3);M2.multiplyMatrices(v.object.matrix,M1);bm.setMatrixAt(D2[0],M2);bm.setMatrixAt(D2[2],M2);bm.setMatrixAt(D2[1],v.object.matrix);bm.setMatrixAt(D2[3],v.object.matrix)}else if(D2){for(const i of D2)bm.deleteInstance(i);w.doors[s]=null;w.cut=-1}}
    // with a cabin behind it the door leaves a real opening in the body, otherwise a dark panel closes the gap
    {const c=(w.doors[0]?1:0)+(w.doors[1]?2:0),k=c+(v.cab?4:0);if(w.cut!==k){w.cut=k;const o=w.row*W*4+48,z=v.m.door||[0,0];D[o+1]=z[0];D[o+2]=z[1];D[o+3]=c;data.needsUpdate=true;for(const d of w.doors)if(d){vis(d[3],!v.cab)}}}
    v.dirty=false};
  /* ---- light quads + contact shadows, rebuilt every frame ---- */
  const P=new THREE.Vector3();const F=new THREE.Vector3(),L=new THREE.Vector3(),N=new THREE.Vector3();
  const pt=(v,x,y,z)=>P.set(x,y,z).applyMatrix4(v.object.matrix);
  V.fx=(list,cam,night,t,real)=>{nq=0;const cx=cam.x,cz=cam.z;for(let i=0;i<list.length;i++){const v=list[i],w=v.w;if(!w||!w.vis)continue;const d=v.camD;const e=v.base.elements,m=v.m,X=v.pos.x,Y=v.pos.y,Z=v.pos.z;L.set(e[0],e[1],e[2]);N.set(e[4],e[5],e[6]);F.set(e[8],e[9],e[10]);const air=clamp(1-(Y-v.gy)*.35);
      const kind=v.M.kind;if(d<92&&kind!=='boat'&&!v.sunk&&air>.02){const bx=kind==='bike'?.42:m.max[0]*1.12,bz=(m.max[2]-m.min[2])/2*1.1,oz=(m.max[2]+m.min[2])/2,gy=v.gy+.035;const a=(real?.88:.92)*air*(kind==='bike'?.7:1);quad(0,X+F.x*oz,gy+F.y*oz,Z+F.z*oz,L.x*bx,L.y*bx,L.z*bx,F.x*bz,F.y*bz,F.z*bz,0,0,0,0,a)}
      const l=v.lamp;if(d>210||v.wrecked)continue;const nz=.25+night*.75;
      if(l.head>.05&&kind!=='heli'){const hl=m.head,fz=hl?hl[2]:m.max[2]-.12,hx=kind==='bike'?0:hl?hl[0]:m.max[0]*.68,hy=hl?hl[1]:m.min[1]+(m.max[1]-m.min[1])*.36,k=l.head*nz;
        if(d<110&&night>.12&&air>.5&&kind!=='boat'){const len=9.5,g=Math.min(1,night*1.4)*(G.render?.hdr?.25:.07)*l.head;quad(1,X+F.x*(fz+len),v.gy+.05+F.y*(fz+len),Z+F.z*(fz+len),L.x*3.6,L.y*3.6,L.z*3.6,F.x*len,F.y*len,F.z*len,0,g,g*.95,g*.86,0)}
        for(let s=-1;s<2;s+=2){if(!hx&&s>0)break;pt(v,hx*s,hy,fz+.02);const c=k*.8;quad(2,P.x,P.y,P.z,.42,0,0,F.x,F.y,F.z,0,c,c*.93,c*.78,0);if(d<48&&night>.3){const b=night*.4*l.head;quad(4,P.x,P.y,P.z,1.15,0,0,F.x*8,F.y*8-.55,F.z*8,0,b,b*.93,b*.8,0)}}}
      if(l.head>.05||l.brake>.05){const tl=m.tail,rz=tl?tl[2]:m.min[2]+.1,hx=kind==='bike'?0:tl?tl[0]:m.max[0]*.7,hy=tl?tl[1]:m.min[1]+(m.max[1]-m.min[1])*.42,k=(l.head*.3*nz+l.brake*.9);for(let s=-1;s<2;s+=2){if(!hx&&s>0)break;pt(v,hx*s,hy,rz-.02);quad(2,P.x,P.y,P.z,.34,0,0,-F.x,-F.y,-F.z,0,k,k*.05,k*.03,0)}
        if(night>.2&&d<70){const g=(l.head*.05+l.brake*.2)*night*(G.render?.hdr?1:.4);quad(3,X+F.x*(rz-.9),v.gy+.05+F.y*(rz-.9),Z+F.z*(rz-.9),L.x*1.9,L.y*1.9,L.z*1.9,F.x*1.7,F.y*1.7,F.z*1.7,0,g,g*.06,g*.04,0)}}
      if(l.siren>0){const ph=(t*1.55)%1;for(let s=-1;s<2;s+=2){const p=(ph+(s>0?.5:0))%1,on=p<.42&&(p*7.15)%1>.35?1:0;if(!on)continue;pt(v,s*.36,(m.roof||m.max[1])+.12,(v.M.livery==='police'?m.doorZ-.3:m.max[2]*.55));quad(2,P.x,P.y,P.z,1.3,0,0,0,1,0,1,.15,.45,2.2,0);if(night>.1&&d<120)quad(3,X+L.x*s*2,v.gy+.06,Z+L.z*s*2,7,0,0,0,0,7,0,.02*night,.07*night,.42*night,0)}}
      if(v.neon&&d<110&&air>.4){const k=.35+night*.75,sx=m.max[0]*1.75,sz=m.max[2]*1.3;quad(3,X,v.gy+.055,Z,L.x*sx,L.y*sx,L.z*sx,F.x*sz,F.y*sz,F.z*sz,0,v.neon.r*k,v.neon.g*k,v.neon.b*k,0)}
      if(v.nitroActive){for(let s=-1;s<2;s+=2){pt(v,s*.12,m.min[1]+.12,m.min[2]-.15);quad(2,P.x,P.y,P.z,.55+Math.random()*.25,0,0,0,1,0,1,.3,.65,2.4,0)}}}
    q.instanceCount=nq;fm.visible=nq>0;rm.visible=nq>0&&night>.12&&!!G.render?.hdr;fm.material.uniforms.uMul.value=rm.visible?1:0;if(nq){ib.clearUpdateRanges();ib.addUpdateRange(0,nq*16);ib.needsUpdate=true}};
  V.sky=()=>{V.near=(G.render?.quality?.tier??2)<2?30:42;const s=G.sky,u=s&&s.uniforms;U.uT.value=G.time%1000;U.uNight.value=s?.night||0;U.uWet.value=s?.wet||0;fm.material.uniforms.uHaze.value=.22+.3*(s?.wet||0);if(u&&u.uSkyTop){U.uSkyTop.value.copy(u.uSkyTop.value);U.uSkyHor.value.copy(u.uFogColor.value);const e=s.envMap;U.uEnv.value=e&&e.isCubeTexture?e:null;U.uEnvOn.value=U.uEnv.value?1:0}else{const n=1-(s?.night||0)*.95;U.uSkyTop.value.setRGB(.09*n,.26*n,.62*n);U.uSkyHor.value.setRGB(.55*n+.01,.68*n+.012,.78*n+.025)}U.uGnd.value.copy(U.uSkyHor.value).multiplyScalar(.28)};
  /* ---- stand-alone object for shops / thumbnails ---- */
  V.preview=(id,mods={},cabin=false)=>{let still=null;const M=MODELS[id];if(!M)return null;const m=V.meta[M.geo],row=prow.shift();prow.push(row);const g=new THREE.Group();g.name='preview_'+id;const mats=[0,1,2].map(k=>{const a=makeMaterial(G,U);a.userData.u={uRow:{value:new THREE.Vector2(row,k)}};return a});V.sky();
    const mesh=(k,kind)=>{const o=new THREE.Mesh(geos.get(k),mats[kind]);o.castShadow=true;o.raycast=()=>{};return o};let neon=null;
    const api={apply(md){mods={...md};g.clear();D.fill(0,row*W*4,(row+1)*W*4);dress(row,M,mods,(id.length*7)%112,m);D[row*W*4+12]=.55;const pf=perf(id,mods),low=M.kind==='car'?pf.lower:0;const b=mesh('hi_'+M.geo,0);b.position.y=-low;g.add(b);const wk=wheelKey(M,m,mods),s=M.kind==='car'?m.wheelR/wheelR[wk]:1;m.wheels.forEach((p,i)=>{const o=mesh(M.kind==='bike'?`wheel_${M.geo}_${i?'r':'f'}`:'wheel_'+wk,1);o.position.set(p[0]+Math.sign(p[0])*(M.kind==='car'?pf.track:0),p[1],p[2]);o.rotation.y=p[0]<-.01?Math.PI:0;o.scale.set(s,s,s);g.add(o)});
        for(const [k,p] of attach(M,m,mods)){const o=mesh(k,2);o.position.set(p[0],p[1]-low,p[2]);g.add(o)}if(M.kind==='heli')for(const k of ['heli_rotor','heli_tailrotor']){const o=mesh(k,2);o.position.set(...mv[k].at);g.add(o)}still?.dispose();still=cabin&&V.cabins?.still(M.geo,mods)||null;if(still){still.object.position.y=-low;g.add(still.object);D[row*W*4+47]=1}data.needsUpdate=true;if(m.fork){const o=mesh('fork_'+M.geo,2);o.position.set(...m.fork.at);g.add(o)}if(M.kind==='bike'){const o=mesh('stand_'+M.geo,2);o.position.set(...standAt(M.geo));g.add(o)}
        if(mods.neon){neon=neon||new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color()}},vertexShader:'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform vec3 c;void main(){float g=max(0.,1.-length(q));gl_FragColor=vec4(c*g*g*1.5,1.);}'}));neon.material.uniforms.c.value.set(mods.neon);neon.scale.set(m.max[0]*1.9,1,m.max[2]*1.35);neon.position.y=.03;g.add(neon)}return g},
      dispose(){still?.dispose();still=null;g.removeFromParent();g.clear();for(const a of mats)a.dispose();if(neon){neon.geometry.dispose();neon.material.dispose()}},model:id};g.userData=api;g.apply=api.apply;g.dispose=api.dispose;api.apply(mods);return g};
  /** wiper phase 0..1; runs in rain while somebody drives, always finishes the stroke */
  V.wipe=(v,dt)=>{if(!v.m.ws||!v.w)return;const r=G.sky?.rain||0,on=v.wipeOn=r>.06&&v.engineOn&&!v.wrecked&&!!(v.driver||v._tr);if(!on&&!v.wipeT)return;const per=r>.55?1.05:1.7;v.wipeT=(v.wipeT||0)+dt/per;if(v.wipeT>=1)v.wipeT=on?v.wipeT%1:0;if(v.camD>45)return;const p=.5-.5*Math.cos(Math.min(1,v.wipeT)*Math.PI*2);const o=v.w.row*W*4+46;if(D[o]!==p){D[o]=p;data.needsUpdate=true}};
  V.batch=bm;V.dataTex=data;V.U=U;V.cabins=createCabins(G,V);return V}
