// Exteriors of every building. Base mesh (massing, windows, roofs, crowns) = a few big chunks, always visible, so the skyline has no
// LOD seam. Detail (fire escapes, cornices, balconies, awnings, door niches, gardens) = one mesh per block, built on demand near the camera.
import * as THREE from 'three';import {Geo,level} from './building-geo.js';import {F,facadeArray,makeMaterial,makeSignMaterial,W} from './building-mat.js';
import {doorPicture,neighbours,makeSpec,base,detail,yardBoxes,DOORS} from './building-styles.js';import {Signs} from './building-signs.js';import {createWindows} from './windows3d.js';import {fine,THIN} from './facade-fit.js';import {SIDEWALK} from './city.js';
export const LABEL={apartment:'Mietshaus',apartment_poor:'Mietskaserne',apartment_lux:'Apartmenthaus',house:'Haus',villa:'Villa',warehouse:'Lagerhaus',workshop:'Werkstatt'};
const POOL=12,CELL=125;
export default function create(G){
  const t0=performance.now(),B=G.city.core.buildings,ht=G.city.height,group=new THREE.Group();group.name='buildings';
  const img=G.assets.textures.facade.image,mat=makeMaterial(G,facadeArray(img)),U=mat.userData.U;G.assets.textures.facade.dispose();
  const st=G.assets.tex('facade_signs'),smat=makeSignMaterial(G,st,U),t1=performance.now();
  neighbours(G.city);const sp=B.map(makeSpec),sg=new Signs(G.assets.meta.facade_signs),parts=new Map(),byBlock=new Map();
  const blocks=new Map(G.city.blocks.map(b=>[b.id,b])),col=o=>G.collision.add(o);
  const leaf=new Geo(B.length*5),quads=[];const leafAt=[];
  for(const b of B){const s=sp[b.id],k=blocks.get(b.block),sn=Math.round(Math.sin(b.yaw)),cs=Math.round(Math.cos(b.yaw));
    b._front=k?Math.max(0,(cs>0?k.z1-b.door.z:cs<0?b.door.z-k.z0:sn>0?k.x1-b.door.x:b.door.x-k.x0)-SIDEWALK):0;
    let lo=0;for(const u of[-1,1])for(const v of[-1,1])lo=Math.min(lo,ht(b.x+u*b.hx,b.z+v*b.hz)-b.y);
    const key=Math.floor(b.x/CELL)*100+Math.floor(b.z/CELL);let g=parts.get(key);if(!g){parts.set(key,g=new Geo(16384));g.rec=quads}
    base(g,sg,b,s,lo);(byBlock.get(b.block)||byBlock.set(b.block,[]).get(b.block)).push(b);
    /* collision: footprint with a shallow niche at the door */
    const D=DOORS[s.door],R=.45,add=(lx,lz,hx,hz,y0,y1,tag='building')=>col({x:b.x+lx*cs+lz*sn,z:b.z-lx*sn+lz*cs,hx:sn?hz:hx,hz:sn?hx:hz,y0:b.y+y0,y1:b.y+y1,tag,data:b});
    s.vols.forEach((v,i)=>{if(i||v.gar){add(v.x,v.z,v.w/2,v.d/2,i&&v.y0>0?v.y0:lo-3,v.y1);return}
      add(v.x,v.z-R/2,v.w/2,v.d/2-R/2,lo-3,v.y1);const x0=v.x-v.w/2,x1=v.x+v.w/2,z=v.d/2-R/2;for(const[a,e]of[[x0,-D.w/2],[D.w/2,x1]])if(e-a>.05)add((a+e)/2,z,(e-a)/2,R/2,lo-3,v.y1)});
    for(const[x0,x1,y0,y1,z0,z1]of s.solid)add((x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,y0,y1,'roof');   // stair houses, tanks, plant, mansards
    for(const f of s.fill||[])add((f[0]+f[1])/2,(f[2]+f[3])/2,(f[1]-f[0])/2,(f[3]-f[2])/2,lo-3,f[4]);
    if(s.st==='varro'){add(0,0,b.w*.36,b.w*.36,s.vols[0].y1,b.h-.9);const D=14;add(0,0,D,D,b.h-.9,b.h);add(0,0,4.6,4.6,b.h,b.h+9,'crown');for(const e of[-D+.12,D-.12]){add(0,e,D,.12,b.h,b.h+1.1,'rail');add(e,0,.12,D,b.h,b.h+1.1,'rail')}}
    const loc=(x,z)=>[b.door.x+x*cs+z*sn,b.door.z-x*sn+z*cs];
    yardBoxes(b,s,(x,z,hx,hz,h,tag,top)=>{const[X,Z]=loc(x,z),y=ht(X,Z);col({x:X,z:Z,hx:sn?hz:hx,hz:sn?hx:hz,y0:y-2.5,y1:h===null?b.y+top:y+h,tag,data:b})},(x,z)=>{const[X,Z]=loc(x,z);return ht(X,Z)-b.y});
    G.interact.add({x:b.door.x+sn*.8,y:b.door.y,z:b.door.z+cs*.8,r:1.9,building:b,label:`${b.name||LABEL[b.kind]||'Gebäude'} betreten`,fn:()=>{api.openDoor(b.id);G.interiors&&G.interiors.enter&&G.interiors.enter(b)},when:()=>!(G.interiors&&G.interiors.current)});
    /* closed leaf, drawn for all doors; replaced by an animated one near the player */
    leafAt[b.id]=leaf.nv;leaf.seed=b.seed%251;leaf.frame(b.door.x,b.door.y,b.door.z,b.yaw);leaf.mat(D.lay,W.plain,0,D.lay===60?0:9).col(D.lay===60?[0,0,0]:D.lay===61?'#8e979c':s.doorC).ao(.8,1);const w=D.w/D.n;for(let i=0;i<D.n;i++){if(D.lay===60)leaf.col([doorPicture(b)*20+10,i*255,0]);leaf.face(   // glass leaves: red = room picture, green = left / right leaf
      -D.w/2+i*w,-D.w/2+(i+1)*w,.02,D.h,-.3,i?1:0,0,i?0:1,1)}}
  const mesh=(geo,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;group.add(m);return m};
  let baseTris=0;const cells=[];for(const g of parts.values()){baseTris+=(g.ni+g.J.length)/3;const m=mesh(g.build());m.geometry.computeBoundingBox();cells.push(m)}
  /** far cells lose roofs, bays and cornices, very far ones everything but walls and roof planes: other ranges of the same index buffer, no extra draw call */
  const trim=p=>{const q=G.render?.quality?.tier??1,far=[180,240,700,1e9][q],plain=[330,420,1000,1e9][q];for(const m of cells){const g=m.geometry,b=g.boundingBox,d=Math.hypot(Math.max(b.min.x-p.x,0,p.x-b.max.x),Math.max(b.min.z-p.z,0,p.z-b.max.z));level(g,d<far?0:d<plain?1:2)}};
  const far=mesh(leaf.build(),false);far.frustumCulled=false;const fp=far.geometry.attributes.position,fp0=fp.array.slice();fp.setUsage(THREE.DynamicDrawUsage);
  const win=createWindows(G,mat,quads);group.add(win.group);
  const signs=sg.mesh(smat);group.add(signs);if(sg.missing.size)console.warn('signs missing (run tools/facades.mjs)',[...sg.missing].join(', '));
  /* ---- animated door leaves ---- */
  const lg=new Geo(32);lg.box(0,1,0,1,-.025,.025,3+4+8+16);const pg=new THREE.BufferGeometry();{const s=lg.build();for(const k of['position','normal','aUV'])pg.setAttribute(k,s.attributes[k]);pg.setIndex(s.index)}
  const N=POOL*2,aL=new THREE.InstancedBufferAttribute(new Uint8Array(N*4),4),aC=new THREE.InstancedBufferAttribute(new Uint8Array(N*4),4,true);pg.setAttribute('aL',aL);pg.setAttribute('aC',aC);
  const im=new THREE.InstancedMesh(pg,mat,N);im.frustumCulled=false;im.castShadow=false;im.receiveShadow=true;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(im);
  const slots=Array.from({length:POOL},()=>({id:-1,t:0,to:0,hold:0,drawn:-1})),M=new THREE.Matrix4(),zero=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<N;i++)im.setMatrixAt(i,zero);
  const showFar=(id,on)=>{const n=DOORS[sp[id].door].n*12,o=leafAt[id]*3;for(let i=0;i<n;i++)fp.array[o+i]=on?fp0[o+i]:fp0[o+i%3];fp.addUpdateRange(o,n);fp.needsUpdate=true};
  const assign=(sl,id)=>{if(sl.id>=0)showFar(sl.id,true);sl.id=id;sl.t=sl.to=sl.hold=0;sl.drawn=-1;const i=slots.indexOf(sl)*2;if(id<0){im.setMatrixAt(i,zero);im.setMatrixAt(i+1,zero);im.instanceMatrix.needsUpdate=true;return}
    showFar(id,false);const p=leafAt[id];for(let k=0;k<2;k++){const q=Math.min(k,DOORS[sp[id].door].n-1)*4+p;for(let c=0;c<4;c++){aL.array[(i+k)*4+c]=far.geometry.attributes.aL.array[q*4+c];aC.array[(i+k)*4+c]=c===3?245:far.geometry.attributes.aC.array[q*4+c]}}aL.needsUpdate=aC.needsUpdate=true};
  const place=sl=>{if(sl.drawn===sl.t)return;sl.drawn=sl.t;const b=B[sl.id],D=DOORS[sp[b.id].door],i=slots.indexOf(sl)*2,w=D.w/D.n,e=sl.t*sl.t*(3-2*sl.t),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    for(let k=0;k<2;k++){if(k>=D.n){im.setMatrixAt(i+k,zero);continue}const sd=k?1:-1;let hx=sd*D.w/2,yaw=b.yaw,off=k?-w:0;if(D.slide)hx+=sd*e*w*.94;else yaw+=-sd*e*1.75;
      const cy=Math.cos(yaw),sy=Math.sin(yaw),z=-.3-(D.slide&&e>0?.02*k:0),px=b.door.x+hx*c+z*s+off*cy,pz=b.door.z-hx*s+z*c-off*sy;
      M.set(w*cy,0,sy,px,0,D.h-.02,0,b.door.y+.02,-w*sy,0,cy,pz,0,0,0,1);im.setMatrixAt(i+k,M)}im.instanceMatrix.needsUpdate=true};
  const slotFor=(id,force)=>{if(id>=B.length)return null;let s=slots.find(s=>s.id===id);if(s||!force)return s;const p=G.camera3.position;s=slots.find(s=>s.id<0)||slots.filter(s=>!s.to&&s.t<.01).sort((a,b)=>dd(B[b.id],p)-dd(B[a.id],p))[0]||slots[0];assign(s,id);return s};
  const dd=(b,p)=>(b.door.x-p.x)**2+(b.door.z-p.z)**2;
  const near=[],refreshDoors=()=>{const p=G.camera3.position;near.length=0;for(const b of B){const d=dd(b,p);if(d<1600)near.push([d,b.id])}near.sort((a,b)=>a[0]-b[0]);if(near.length>POOL)near.length=POOL;const want=new Set(near.map(n=>n[1]));for(const s of slots)if(s.id>=0&&!want.has(s.id)&&!s.to&&s.t<.01)assign(s,-1);for(const id of want)if(!slots.some(s=>s.id===id)){const s=slots.find(s=>s.id<0);if(s)assign(s,id)}};
  /* ---- detail chunks ---- */
  const chunks=[...byBlock].map(([id,list])=>{const k=blocks.get(id)||{x0:list[0].x,x1:list[0].x,z0:list[0].z,z1:list[0].z};return{id,list,x0:k.x0,x1:k.x1,z0:k.z0,z1:k.z1,mesh:null,d:0}});let job=null;const scratch=new Geo(32768);
  const gen=b=>{scratch.gnd=(x,z)=>ht(scratch.ox+x*scratch.c+z*scratch.s,scratch.oz-x*scratch.s+z*scratch.c)-b.y;const s=sp[b.id];s.lite=(G.render?.quality?.tier??1)<2;detail(scratch,b,s)};
  const stepJob=ms=>{const t=performance.now();while(job){if(job.i<job.c.list.length)gen(job.c.list[job.i++]);else{job.c.mesh=mesh(scratch.build());job=null}if(performance.now()-t>ms)return}};
  const startJob=c=>{scratch.reset();scratch.both=-THIN;job={c,i:0}};
  const dist=(c,p)=>Math.hypot(Math.max(c.x0-p.x,0,p.x-c.x1),Math.max(c.z0-p.z,0,p.z-c.z1),Math.max(0,p.y-25));
  const range=()=>[75,100,140,190][G.render&&G.render.quality?G.render.quality.tier:1]||120;
  let tick=0,lx=1e9,lz=1e9;
  const scan=()=>{const p=G.camera3.position;if(p.x>2400)return;trim(p);const r=range(),jump=Math.hypot(p.x-lx,p.z-lz)>60;lx=p.x;lz=p.z;let best=null;
    for(const c of chunks){c.d=dist(c,p);if(c.mesh){c.mesh.visible=c.d<r;c.mesh.castShadow=c.d<28;fine(c.mesh,c.d,G.render?.quality?.tier??1);if(c.d>r+90){group.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null}}else if(c.d<r+30&&!(job&&job.c===c)&&(!best||c.d<best.d))best=c}
    if(jump){if(job)stepJob(1e9);for(const c of chunks)if(!c.mesh&&c.d<55){startJob(c);stepJob(1e9)}U.uNear.value=[38,60,80,100][G.render&&G.render.quality?G.render.quality.tier:1]||60}
    else if(!job&&best)startJob(best)};
  const api={group,farSkyline:true,material:mat,signMaterial:smat,signMeta:G.assets.meta.facade_signs,specs:sp,windows:win,
    openDoor(id,hold=4){const s=slotFor(id,true);if(!s){const d=G.city.buildings[id].door;G.audio?.play?.('door_open',{pos:{x:d.x,y:d.y+1,z:d.z}});return}   // houses of the regions: painted door
      if(!s.to&&s.t<.05)G.audio&&G.audio.play&&G.audio.play('door_open',{pos:{x:B[id].door.x,y:B[id].y+1,z:B[id].door.z}});s.to=1;s.hold=hold},
    closeDoor(id){const s=slotFor(id);if(s&&s.to){s.to=0;s.hold=0;G.audio&&G.audio.play&&G.audio.play('door_close',{pos:{x:B[id].door.x,y:B[id].y+1,z:B[id].door.z}})}},
    setVisible(v){group.visible=v},
    /** build every detail chunk around (x,z) now (cut scenes, teleports) */
    warm(x,z,r=90){if(job)stepJob(1e9);const p={x,y:0,z};for(const c of chunks)if(!c.mesh&&dist(c,p)<r){startJob(c);stepJob(1e9)}},
    stats:()=>({baseTris,signQuads:sg.nv/4,detail:chunks.filter(c=>c.mesh).length,bootMs:api.bootMs,texMs:api.texMs}),
    /** coloured light of LED walls on side streets (door fronts are lit by terrain) */
    init(){const T=G.terrain;if(!T||!T.addLight)return;const WARM=new Set([F.arcade,F.shop,F.shop2,F.kiosk]);
      for(const b of B){const s=sp[b.id];if(!WARM.has(s.g))continue;const col=['#ffd2a0','#ffe6c8','#ffc68c','#f2ecff'][b.seed&3];   // lit shop windows spill onto the pavement
        for(let k=0;k<4;k++){if(k&&!(b._nb[k].g>6))continue;const a=b.yaw+k*Math.PI/2,sx=Math.sin(a),cx=Math.cos(a),o=(k&1?b.w:b.d)/2+1.6,l=(k&1?b.d:b.w)-3,n=Math.max(1,Math.round(l/4.5));for(let i=0;i<n;i++){const q=n>1?(i/(n-1)-.5)*l:0;T.addLight(b.x+sx*o+cx*q,b.z+cx*o-sx*q,4.6,col,.19)}}}
      for(const b of B){if(sp[b.id].st!=='times')continue;for(const k of[1,3])if(b._nb[k].g>6){const a=b.yaw+k*Math.PI/2,o=b.w/2+5;T.addLight(b.x+Math.sin(a)*o,b.z+Math.cos(a)*o,12,['#ff2fa0','#22d8ff','#8a5cff'][(b.seed+k)%3],.5)}}},
    lateUpdate(dt){if(G.camera3.position.x>2400||!group.visible)return;tick-=dt;if(tick<=0||Math.hypot(G.camera3.position.x-lx,G.camera3.position.z-lz)>60){tick=.2;scan();refreshDoors()}if(job)stepJob(1.5);
      if(mat.userData.own){U.uTime.value+=dt;if(G.sky){U.uNight.value=G.sky.night||0;U.uWet.value=G.sky.wet||0}}
      const pl=G.player,foot=pl&&!pl.vehicle&&!pl.dead;
      for(const s of slots){if(s.id<0)continue;const D=DOORS[sp[s.id].door];if(D.slide&&foot){if(dd(B[s.id],pl.pos)<7){if(!s.to){s.to=1}s.hold=Math.max(s.hold,.6)}}
        if(s.to){s.hold-=dt;if(s.hold<=0)s.to=0}const v=D.slide?2.2:1.8;if(s.t!==s.to)s.t=s.to?Math.min(1,s.t+dt*v):Math.max(0,s.t-dt*v);place(s)}}};
  G.scene.add(group);api.texMs=t1-t0;api.bootMs=performance.now()-t0;return api}
