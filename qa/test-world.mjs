// The big world. Part 1 (data, no browser): old city unchanged, road graph connected and drivable, houses clear of the roads, routes.
// Part 2 (browser): streaming along the ring road, memory after leaving, every region by teleport. `node qa/test-world.mjs data` runs part 1 only.
import {createHash} from 'crypto';
import {buildCity} from '../src/world/city.js';
import {SEA,WORLD,CORE} from '../src/world/land.js';
import {along,surfaceAt,latticeHeight,state,padD} from '../src/world/ground.js';
import {OUTER,REGIONS} from '../src/world/outland.js';
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'  ok  ':'FAIL  ')+m)};
const t0=performance.now(),city=buildCity(),ms=performance.now()-t0;
/* ---- the old city, against the hashes of the last version without regions ---- */
const OLD={nodes:'0c91fb809e4e28cb3c94a209',edges:'95a72ff72ecd653709dc01cb',buildings:'1b22c3810faf544ccfc3ed84',parking:'dc140077f673a5f7986238da',blocks:'55f210298a8b9b71e3dd8c27'};
for(const k in OLD)ok(createHash('sha256').update(JSON.stringify(city.core[k])).digest('hex').slice(0,24)===OLD[k],`${k} of the old city are unchanged (${city.core[k].length})`);
ok(city.core.buildings.every((b,i)=>city.buildings[i]===b)&&city.core.edges.every((e,i)=>city.edges[i]===e)&&city.core.parking.every((p,i)=>city.parking[i]===p),'old houses, roads and parking keep their numbers; new ones follow');
const NE=city.edges.filter(e=>e.pts),NB=city.buildings.filter(b=>b.outer),km=NE.reduce((s,e)=>s+e.len,0)/1000;
let land=0;for(let x=WORLD.x0+10;x<WORLD.x1;x+=20)for(let z=WORLD.z0+10;z<WORLD.z1;z+=20)if(!city.inCore(x,z)&&latticeHeight(x,z)>SEA)land+=400;
console.log(`      ${((WORLD.x1-WORLD.x0)/1000).toFixed(2)} x ${((WORLD.z1-WORLD.z0)/1000).toFixed(2)} km, ${(land/1e6).toFixed(1)} km² new land, ${km.toFixed(1)} km new roads, ${NB.length} new houses, ${city.nodes.length} junctions, data built in ${Math.round(ms)} ms`);
ok(WORLD.x1<=2300&&land>9e6&&km>30&&NB.length>500,'size of the new world');
/* ---- graph ---- */
{const seen=new Set([0]),q=[0];while(q.length){const n=city.nodes[q.pop()];for(const e of n.edges){const o=city.other(city.edges[e],n.id);if(!seen.has(o)){seen.add(o);q.push(o)}}}ok(seen.size===city.nodes.length,`road graph is connected (${seen.size}/${city.nodes.length})`)}
/* ---- every road can be driven ---- */
{let jump=0,at='',steep=0,sat='',grade=0,off=0,wet=0,P={},S={};for(const e of NE){let y0=null;const a=e.cut[0]+.2,b=e.len-e.cut[1]-.2;for(const o of[-.62,0,.62]){y0=null;for(let s=a;s<b;s+=.5){along(e,s,P);const x=P.x-P.dz*o*e.w/2,z=P.z+P.dx*o*e.w/2,y=city.height(x,z);if(y0!==null){const d=Math.abs(y-y0);if(d>jump){jump=d;at=`${e.name} s=${s|0}`}}y0=y;if(Math.abs(y-P.y)>.35)off++;if(y<SEA+.5)wet++}}
    for(let s=a;s<b-10;s+=5){const p={},q={};along(e,s,p);along(e,s+10,q);const g=Math.abs(q.y-p.y)/10;if(g>grade){grade=g;sat=e.name+' s='+(s|0)}if(g>.16)steep++}}
  ok(jump<.16,`no step in any lane (largest ${jump.toFixed(3)} m per half metre, ${at})`);ok(steep===0,`no road steeper than 16 % (steepest ${(grade*100).toFixed(1)} %, ${sat})`);ok(off===0,`the ground follows the road axis everywhere (${off} points off)`);ok(wet===0,`no road under water (${wet})`)}
/* ---- junctions: no step between road and crossing ---- */
{let worst=0,w='';for(const n of city.nodes){if(!n.arms||n.arms.length<2)continue;for(const a of n.arms){const P={};for(const d of[-1.2,-.3,.3,1.2]){const s=a.e.a===n.id?a.c+d:a.e.len-a.c-d;along(a.e,s,P);const h=Math.abs(city.height(P.x,P.z)-n.y);if(h>worst+Math.abs(d)*.12){worst=h;w=n.key+' '+a.e.name}}}}ok(worst<.3,`crossings are level with their roads (${worst.toFixed(2)} m, ${w})`)}
/* ---- houses ---- */
{let on=0,ov=0,fl=0,first='';const S={},cor=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v])=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return[b.x+u*b.w/2*c+v*b.d/2*s,b.z-u*b.w/2*s+v*b.d/2*c]});
  for(const b of NB){const c=Math.cos(b.yaw),s=Math.sin(b.yaw);for(let u=-1;u<=1;u+=.25)for(let v=-1;v<=1;v+=.25){const q=surfaceAt(b.x+u*b.w/2*c+v*b.d/2*s,b.z-u*b.w/2*s+v*b.d/2*c,false,S);if(q&&q.o.t<2&&q.type!=='grass'){on++;first=first||b.id+' '+b.kind+' on '+(q.o.e?.name||'junction');u=v=9}}
    const g=latticeHeight(b.door.x,b.door.z);if(b.y<g-.35||b.y>g+3){fl++;console.log('      door',b.id,b.kind,(b.y-g).toFixed(2),b.x|0,b.z|0)}}
  for(let i=0;i<NB.length;i++)for(let j=i+1;j<NB.length;j++){const a=NB[i],b=NB[j];if(Math.hypot(a.x-b.x,a.z-b.z)>40)continue;const A=cor(a),B=cor(b);let sep=false;for(const R of[A,B])for(let k=0;k<2;k++){const nx=R[k+1][1]-R[k][1],nz=R[k][0]-R[k+1][0],p=q=>q.map(([x,z])=>x*nx+z*nz),x=p(A),y=p(B);if(Math.max(...x)<Math.min(...y)+.01||Math.max(...y)<Math.min(...x)+.01)sep=true}if(!sep)ov++}
  ok(on===0,`no house on a road (${on}${first?', '+first:''})`);ok(ov===0,`no house inside another (${ov})`);ok(fl===0,`doors stand on the ground (${fl} off)`)}
/* ---- routes ---- */
{const home=city.buildings[city.pois.home_start[0]].door,by={};for(const e of NE){const p={};along(e,e.len/2,p);const d=city.districtAt(p.x,p.z);(by[d]||(by[d]=[])).push(p)}let miss=[],t=0,mx=0,n=0;const len=[];
  for(const d in by){const p=by[d][by[d].length>>1],a=performance.now(),r=city.path(home.x,home.z,p.x,p.z),dt=performance.now()-a;t+=dt;mx=Math.max(mx,dt);n++;const q=r&&r[r.length-1];if(!r||r.length<2||Math.hypot(q.x-p.x,q.z-p.z)>40)miss.push(d);else len.push(d+' '+r.reduce((s,v,i)=>i?s+Math.hypot(v.x-r[i-1].x,v.z-r[i-1].z):0,0).toFixed(0)+' m')}
  ok(!miss.length&&n>=8,`navigation from home to ${n} regions${miss.length?' – missing '+miss:''} (${len.join(', ')})`);ok(mx<12,`route search ${(t/n).toFixed(1)} ms on average, ${mx.toFixed(1)} ms at most`)}
if(process.argv[2]==='data'){console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0)}
/* ================================================================ browser ================================================================ */
