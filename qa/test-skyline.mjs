// Skyline across the river from the east shore, from a bridge and from an avenue. usage: node qa/test-skyline.mjs [tier] [hours/weathers]
import {launch} from './lib.mjs';const tier=process.argv[2]||'2';const g=await launch({q:`tier=${tier}&off=terrain,props,camera,player,actors,characters,vehicles,traffic,peds,police,missions,combat,ui,buildings`});
await g.ev(()=>{const G=__G,T=G.THREE;G.camera.lateUpdate=()=>{};window.IM=G.buildings.group;IM.castShadow=IM.receiveShadow=true;IM.frustumCulled=false;
 // emulate the buildings module: hide real boxes beyond drawDist; stand-in water
 const w=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x10262e,roughness:.12,metalness:.6,envMapIntensity:2}));w.position.y=-1.2;G.scene.add(w);
 window.cull=()=>{const c=G.camera3.position,D=G.render.quality.drawDist,M=new T.Matrix4();G.city.buildings.forEach((b,i)=>{const on=Math.hypot(b.x-c.x,b.z-c.z)<D;M.makeScale(on?b.hx*2:0,on?b.h+3:0,on?b.hz*2:0).setPosition(b.x,b.y+b.h/2-1.5,b.z);IM.setMatrixAt(i,M)});IM.instanceMatrix.needsUpdate=true}});
const V={shore:[384,5,60,0,45,40],bridge:[300,14,310,60,60,420],avenue:[138,3,-100,138,30,300],far:[640,16,-330,60,45,80],south:[60,30,690,60,60,300]};
for(const it of (process.argv[3]||'12,19.4,23').split(','))for(const v in V){if(isNaN(+it)&&v!=='shore')continue;await g.ev(([it,p])=>{const G=__G,c=G.camera3,h=+it;G.state.d.time=isNaN(h)?15:h;G.sky.setWeather(isNaN(h)?it:'clear',0,99);c.position.set(p[0],p[1],p[2]);c.lookAt(p[3],p[4],p[5]);c.updateMatrixWorld();cull();G.sky.refreshEnv()},[it,V[v]]);await g.sim(.3);await g.shot(`qa/out/render-line-${it}-${v}.png`)}
console.log(JSON.stringify(await g.stats()),await g.errors(),g.logs.slice(0,4));await g.close();
