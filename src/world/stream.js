// Streams the land around the city in tiles of 252 x 240 m: ground, roads, water, houses, plants and collision near the camera,
// a cheap height field for the rest (far.js). Every tile is built by a generator in slices of a few milliseconds; far tiles are thrown away.
import * as THREE from 'three';
import {TX,TZ,OX,OZ,TI0,TI1,TJ0,TJ1} from './land.js';
import {trimLattice} from './ground.js';
import {indexTiles,buildGround,buildWater,key,inGrid,useNodes} from './tile-ground.js';
import {createFar} from './far.js';
import {createHouses} from './tile-houses.js';
import {createPlants} from './tile-props.js';
import {createMarks} from './landmarks.js';
import {createTurf} from './turf.js';
const BUDGET=2.6,SOLID=150,NEAR=150,EMPTY={edges:[],nodes:[],pads:[],houses:[],patches:[]};
export default function create(G){const T=G.terrain,city=G.city;if(!T||!T.material)return{};
  const t0=performance.now();useNodes(city.nodes);const index=indexTiles(city),far=createFar(G,T.uniforms),group=new THREE.Group();group.name='world';group.matrixAutoUpdate=false;G.scene.add(group);group.add(far.group);T.water.add(far.water);
  const tiles=new Map(),stat={maxSlice:0,maxStep:0,at:0,slices:0,built:0,dropped:0,over:0};let job=null,scan=0,lx=1e9,lz=1e9,ema=.4;
  const plug=[],houses=createHouses(G,index,group);if(houses){plug.push(houses);houses.bind(t=>tiles.has(t.k))}const plants=createPlants(G,index);if(houses)plants.bind(houses.marks);plug.push(plants);const marks=createMarks(G,group),turf=createTurf(G,group,(x,z)=>{const i=Math.floor((x-OX)/TX),j=Math.floor((z-OZ)/TZ);return inGrid(i,j)?plants.occupied(tiles.get(key(i,j)),x,z):1});   // further layers: {next(tiles), solid(tile,on), look(tile), drop(tile)}
  const dist=(t,x,z)=>Math.hypot(Math.max(t.x0-x,0,x-t.x0-TX),Math.max(t.z0-z,0,z-t.z0-TZ));
  const radius=()=>Math.min(900,(G.render?.quality?.drawDist||400)*.9+90);
  const full=()=>Math.min(260,radius()*.5);
  const mesh=(g,m)=>{const q=new THREE.Mesh(g,m);q.matrixAutoUpdate=false;return q};
  function*build(t){const d=index.get(t.k)||EMPTY,r=yield*buildGround(d,t.i,t.j);yield;const m=t.ground=mesh(r.geo,T.material);m.name='tile';m.receiveShadow=true;t.near=r.near;t.farR=r.far;t.cols=r.cols;lod(t,t.d<full());group.add(m);
    if(r.hmin<60){const w=yield*buildWater(t.i,t.j);if(w){const q=t.water=mesh(w,T.water.material);q.renderOrder=-2;q.name='tilewater';T.water.add(q)}}
    far.show(t.k,false);t.ready=true;stat.built++}
  const lod=(t,near)=>{t.lod=near;const r=near?t.near:t.farR;t.ground.geometry.setDrawRange(r[0],r[1])};
  function drop(t){if(job&&job.t===t)job=null;t.gone=true;tiles.delete(t.k);for(const p of plug)p.drop?.(t);if(t.ground){group.remove(t.ground);t.ground.geometry.dispose()}if(t.water){T.water.remove(t.water);t.water.geometry.dispose()}solid(t,false);if(t.ready)far.show(t.k,true);stat.dropped++}
  const solid=(t,on)=>{if(on&&!t.ids&&t.cols)t.ids=t.cols.map(c=>G.collision.add(c));else if(!on&&t.ids){for(const i of t.ids)G.collision.remove(i);t.ids=null}for(const p of plug)p.solid?.(t,on)};
  const pos=()=>{const c=G.camera3.position,p=G.player&&G.player.pos;return p&&p.x<2400&&Math.hypot(p.x-c.x,p.z-c.z)<400?p:c};
  function look(){const c=pos(),x=c.x,z=c.z;if(x>2400)return;const R=radius(),F=full(),i0=Math.floor((x-R-OX)/TX),i1=Math.floor((x+R-OX)/TX),j0=Math.floor((z-R-OZ)/TZ),j1=Math.floor((z+R-OZ)/TZ);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=key(i,j);if(tiles.has(k)||!inGrid(i,j)&&!index.has(k))continue;const t={k,i,j,x0:OX+i*TX,z0:OZ+j*TZ,d:0};t.d=dist(t,x,z);if(t.d<R)tiles.set(k,t)}
    for(const t of tiles.values()){t.d=dist(t,x,z);if(t.d>R+150){drop(t);continue}if(t.ready){const n=t.d<F+(t.lod?40:0);if(n!==t.lod)lod(t,n)}solid(t,!!t.cols&&t.d<SOLID);for(const p of plug)p.look?.(t,c)}
    marks?.look(c);    trimLattice((i,j)=>{const t=tiles.get(key(i,j));if(t)return true;return Math.hypot(Math.max(OX+i*TX-x,0,x-OX-(i+1)*TX),Math.max(OZ+j*TZ-z,0,z-OZ-(j+1)*TZ))<R+300})}
  const next=near=>{const N=Math.min(NEAR,near);let b=null;for(const t of tiles.values())if(!t.ready&&(!b||t.d<b.d))b=t;const ground=b&&{t:b,g:build(b),k:'ground',n:0};if(b&&b.d<N)return ground;let far=ground;for(const p of plug){const g=p.next?.(tiles,N);if(g&&g.t.d<N)return g;far=far||g}return far};   // near: ground, houses, plants; then the same further out
  /** work until ms are used up; a job may stop at every yield */
  function run(ms,near=1e9){const s=performance.now();let n=0;for(;;){if(!job){job=next(near);if(!job)break;if(job.t.d>near){job=null;break}}const c=performance.now(),r=job.g.next(),q=performance.now()-c;if(q>stat.maxStep){stat.maxStep=q;stat.at=job.k+' '+job.n}stat.trace?.(job,q);job.n++;ema+=(Math.min(q,3)-ema)*.12;if(r.done){const t=job.t;job=null;if(t.d<SOLID&&t.cols)solid(t,true)}n++;if(performance.now()-s+ema*1.5>ms)break}   // stop early enough that the next step still fits
    const d=performance.now()-s;if(n&&ms<100){stat.slices++;stat.maxSlice=Math.max(stat.maxSlice,d);if(d>4)stat.over++}return n}
  const api={group,marks,turf,houses,tiles,far,stat,index,plug,
    /** build everything within r metres of (x,z) at once: teleport, cut scene, start of the game */
    warm(r=130){look();run(1e9,r)},
    visible(v){group.visible=v},
    lateUpdate(dt){const c=pos();if(c.x>2400){return}const j=Math.hypot(c.x-lx,c.z-lz);scan-=dt;if(scan<=0||j>40){scan=.25;look();if(j>140)run(1e9,130);lx=c.x;lz=c.z}run(BUDGET);turf.update(c);marks?.update(dt)},
    always(){const out=!(G.interiors&&G.interiors.current);if(group.visible!==out)group.visible=out}};
  api.bootMs=performance.now()-t0;return api}
