// Houses of the streamed tiles: same specs, geometry and materials as the old city (buildings.js), but built when a tile comes near and thrown away after.
// Base = walls, roofs, painted doors and signs of one tile; detail = porches, fences, gardens … close to the camera.
import * as THREE from 'three';
import {Geo,lean} from './building-geo.js';import {W} from './building-mat.js';import {Signs} from './building-signs.js';
import {doorPicture,makeSpec,base,detailSteps,yardBoxes,DOORS} from './building-styles.js';import {LABEL} from './buildings.js';
import {marksOf} from './landmarks.js';import {fitLimits,THIN} from './facade-fit.js';import {tierOf} from '../core/util.js';
export function createHouses(G,index,group){const A=G.buildings;if(!A||!A.material)return null;const mat=A.material,ht=G.city.height,scratch=new Geo(32768),bg=new Geo(32768),marks=marksOf(G,index);
  const wallLimits=()=>{const q=tierOf(G);return[[90,130,420,1e9][q],[260,330,900,1e9][q]]};   // see buildings.js
  const mesh=(g,cast,far)=>{const m=new THREE.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;m.name='tilehouses';group.add(m);return lean(m,far)};
  const range=()=>[70,90,130,180][G.render?.quality?.tier??1]||110;
  const specs=t=>t.specs||(t.specs=new Map(t.houses.map(b=>[b.id,b._spec||(b._spec=makeSpec(b))])));
  function lowest(b){let lo=0;const c=Math.cos(b.yaw),s=Math.sin(b.yaw);for(const u of[-1,0,1])for(const v of[-1,0,1]){const x=u*b.w/2,z=v*b.d/2;lo=Math.min(lo,ht(b.x+x*c+z*s,b.z-x*s+z*c)-b.y)}return lo}
  /** walls and signs of a whole tile */
  function*walls(t){t.houses=index.get(t.k)?.houses||[];if(!t.houses.length){t.hbuilt=true;return}const g=bg,sg=new Signs(A.signMeta);g.reset();g.rec=null;const sp=specs(t);t.boxes=[];
    for(const b of t.houses){const s=sp.get(b.id),lo=lowest(b);b._lo=lo;b._front=b.set??6;g.mark();base(g,sg,b,s,lo);const D=DOORS[s.door];g.seed=b.seed%251;g.frame(b.door.x,b.door.y,b.door.z,b.yaw);g.mat(D.lay,W.plain,0,D.lay===60?0:9).col(D.lay===60?[0,0,0]:D.lay===61?'#8e979c':s.doorC).ao(.8,1);const w=D.w/D.n;for(let i=0;i<D.n;i++){if(D.lay===60)g.col([doorPicture(b)*20+10,i*255,0]);g.face(-D.w/2+i*w,-D.w/2+(i+1)*w,.02,D.h,-.3,i?1:0,0,i?0:1,1)}g.ao(1,1);yield}
    if(g.nv){yield;const q=g.build(undefined,false);yield;q.computeBoundingSphere();yield;t.house=mesh(q,true,wallLimits);api.look(t)}
    if(sg.nv){t.signs=sg.mesh(A.signMaterial);t.signs.frustumCulled=true;t.signs.geometry.computeBoundingSphere();t.signs.matrixAutoUpdate=false;group.add(t.signs)}
    if(sg.missing.size)api.missing.push(...sg.missing);t.hbuilt=true}
  /** collision and doors */
  function solid(t,on){if(on&&!t.hids&&t.hbuilt){const ids=t.hids=[],acts=t.acts=[],sp=specs(t);const col=o=>ids.push(G.collision.add(o));for(const o of t.boxes||[])col(o);
      for(const b of t.houses){const s=sp.get(b.id),sn=Math.sin(b.yaw),cs=Math.cos(b.yaw),lo=b._lo,D=DOORS[s.door],R=.45,yaw=b.yaw,add=(lx,lz,hx,hz,y0,y1,tag='building')=>col({x:b.x+lx*cs+lz*sn,z:b.z-lx*sn+lz*cs,hx,hz,y0:b.y+y0,y1:b.y+y1,yaw,tag,data:b});
        s.vols.forEach((v,i)=>{if(i||v.gar){add(v.x,v.z,v.w/2,v.d/2,i&&!v.gar?v.y0:lo-3,v.y1);return}add(v.x,v.z-R/2,v.w/2,v.d/2-R/2,lo-3,v.y1);const x0=v.x-v.w/2,x1=v.x+v.w/2,z=v.d/2-R/2;for(const[a,e]of[[x0,-D.w/2],[D.w/2,x1]])if(e-a>.05)add((a+e)/2,z,(e-a)/2,R/2,lo-3,v.y1)});
        for(const[x0,x1,y0,y1,z0,z1]of s.solid)add((x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,y0,y1,'roof');
        for(const f of s.fill||[])add((f[0]+f[1])/2,(f[2]+f[3])/2,(f[1]-f[0])/2,(f[3]-f[2])/2,lo-3,f[4]);
        const loc=(x,z)=>[b.door.x+x*cs+z*sn,b.door.z-x*sn+z*cs];yardBoxes(b,s,(x,z,hx,hz,h,tag,top)=>{const[X,Z]=loc(x,z),y=ht(X,Z);col({x:X,z:Z,hx,hz,y0:y-2.5,y1:h===null?b.y+top:y+h,yaw,tag,data:b})},(x,z)=>{const[X,Z]=loc(x,z);return ht(X,Z)-b.y});
        acts.push(G.interact.add({x:b.door.x+sn*.8,y:b.door.y,z:b.door.z+cs*.8,r:1.9,building:b,label:`${b.name||LABEL[b.kind]||'Gebäude'} betreten`,fn:()=>{A.openDoor(b.id);G.interiors?.enter?.(b)},when:()=>!(G.interiors&&G.interiors.current)}))}}
    else if(!on&&t.hids){for(const i of t.hids)G.collision.remove(i);for(const a of t.acts)G.interact.remove(a);t.hids=t.acts=null}}
  function*porches(t){const sp=specs(t);scratch.reset();scratch.both=-THIN;for(const b of t.houses){scratch.gnd=(x,z)=>ht(scratch.ox+x*scratch.c+z*scratch.s,scratch.oz-x*scratch.s+z*scratch.c)-b.y;const s=sp.get(b.id);s.lite=(G.render?.quality?.tier??1)<2;scratch.mark();yield*detailSteps(scratch,b,s);yield}
    const q=scratch.nv?scratch.build(undefined,false):null;yield;q?.computeBoundingSphere();yield;if(!tilesHas(t)){q?.dispose();return}if(q)t.porch=mesh(q,t.d<30,fitLimits(G));t.pbuilt=true}
  let tilesHas=()=>true;
  const api={missing:[],marks,solid,bind(f){tilesHas=f},
    /** next piece of work: walls of the nearest tile, then its details */
    next(tiles,near=150){let a=null,b=null;const r=range();for(const t of tiles.values()){if(!t.ready)continue;if(!t.hbuilt){if(!a||t.d<a.d)a=t}else if(!t.pbuilt&&t.d<r&&t.houses.length&&(!b||t.d<b.d))b=t}
      if(a&&!(b&&b.d<40&&a.d>=near))return{t:a,g:walls(a),k:'walls',n:0};return b?{t:b,g:porches(b),k:'porches',n:0}:null},
    look(t){if(t.house)t.house.castShadow=t.d<90;if(t.porch){t.porch.visible=t.d<range()+25;t.porch.castShadow=t.d<30;if(t.d>range()+110){free(t.porch);t.porch=null;t.pbuilt=false}}},
    drop(t){for(const k of['house','porch','signs'])if(t[k]){free(t[k]);t[k]=null}solid(t,false)}};
  const free=m=>{group.remove(m);m.geometry.dispose()};
  return api}
