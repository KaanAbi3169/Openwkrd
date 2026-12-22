// Shadow close-up, camera-translation stability (no swimming) and a street-level reference with real cars/furniture geometry.
import {launch} from './lib.mjs';const tier=process.argv[2]||'2';const g=await launch({q:`tier=${tier}&off=terrain,props,buildings,camera,player,actors,characters,vehicles,traffic,peds,police,missions,ui`});
await g.ev(()=>{const G=__G,T=G.THREE;G.scene.traverse(o=>{if(o.isMesh&&o.name!=='sky'&&o.name!=='rain'&&!o.isInstancedMesh)o.receiveShadow=true;if(o.isInstancedMesh){o.castShadow=o.receiveShadow=true}});const b=G.city.blocks.find(b=>b.open==='park'),x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;window.C={x,z,y:G.city.height(x,z)};
 const add=(geo,px,pz,col,ry=0)=>{const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,vertexColors:!!geo.attributes.color,roughness:.6,envMapIntensity:2}));m.position.set(x+px,C.y,z+pz);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;G.scene.add(m)};
 const F=G.assets.packs.street;Object.keys(F).slice(0,8).forEach((k,i)=>add(F[k],-9+i*2.4,2,0xffffff));add(G.assets.geo('cars','car_sedan'),-3,-4,0xb8b8c0,.7);add(G.assets.geo('cars','car_pickup'),4,-4,0xc8a060,-.5);add(new T.BoxGeometry(.2,5,.2).translate(0,2.5,0),0,-1,0x888888);
 G.camera.lateUpdate=()=>{}});
const cam=(dx,h)=>g.ev(([dx,h])=>{const c=__G.camera3;__G.state.d.time=h;c.position.set(C.x+1+dx,C.y+3.2,C.z+11);c.rotation.set(-.2,0,0);c.updateMatrixWorld()},[dx,h]);
for(const h of [8,18.6,23]){await cam(0,h);await g.shot(`qa/out/render-sh-${h}-t${tier}.png`)}
// stability: shadow factor on the light grid must not change when the camera moves; compare light-space texel phase
console.log('phase',JSON.stringify(await g.ev(()=>{const G=__G,s=G.render.sunLight.shadow,out=[];for(let i=0;i<5;i++){G.camera3.position.x+=.037;G.camera3.updateMatrixWorld();for(let k=0;k<3;k++)G.render.draw(1/60);const v=new G.THREE.Vector4(C.x,C.y,C.z,1).applyMatrix4(s.matrix);out.push([(v.x*s.mapSize.x)%1,(v.y*s.mapSize.y)%1].map(n=>+n.toFixed(3)))}return out})));
const e=await g.errors();console.log(e.length+' errors',e.slice(0,3));g.logs.slice(0,3).forEach(l=>console.log(l));await g.close();
