// Visual + functional test for render/sky. usage: node qa/test-render.mjs [tier] [list e.g. 6.5,12,19.5,23,rain,storm,fog,in] [noscene]
import {launch} from './lib.mjs';import {createRequire} from 'module';
const tier=process.argv[2]||'2',list=(process.argv[3]||'6.5,12,19.5,23,rain').split(','),off=process.argv[4]||'';
const g=await launch({q:'tier='+tier+(off?'&off='+off:'')});
await g.ev(()=>{const G=__G,T=G.THREE,p=G.player.pos;window.P0={x:p.x,z:p.z};
  // material probe: grey/white/colour, Lambert + Standard + metal, emissive neon
  const grp=new T.Group(),S=new T.SphereGeometry(.5,24,16),M=[new T.MeshLambertMaterial({color:0x808080}),new T.MeshStandardMaterial({color:0x808080,roughness:.8}),new T.MeshStandardMaterial({color:0xb01818,roughness:.25,metalness:.5,envMapIntensity:2}),new T.MeshStandardMaterial({color:0xffffff,roughness:.08,metalness:1,envMapIntensity:2.4}),new T.MeshLambertMaterial({color:0xf0f0f0}),new T.MeshBasicMaterial({color:new T.Color(3,.4,1.8)})];
  M.forEach((m,i)=>{const s=new T.Mesh(S,m);s.position.set((i-2.5)*1.25,.5,0);s.castShadow=s.receiveShadow=true;grp.add(s)});G.scene.add(grp);window.grp=grp;
  G.scene.traverse(o=>{if(o.isMesh&&o.name!=='sky'&&o.name!=='rain'&&!o.material.transparent&&(o.geometry.type==='PlaneGeometry'||o.isInstancedMesh)){o.castShadow=o.isInstancedMesh;o.receiveShadow=true}})});
const hi=+process.argv[5]||0;await g.ev(h=>{window.HI=h},hi);
for(const it of list){await g.ev(it=>{const G=__G,c=G.camera3;const h=+it;G.state.d.time=isNaN(h)?(it==='nightrain'?23:14):h;if(it==='in'){G.interiors.current={};}G.sky.setWeather(it==='nightrain'?'rain':isNaN(h)&&it!=='in'?it:'clear',0,99);G.step(1/60);
   const e=G.city.nodes[55];const x=e.x,z=e.z;c.position.set(x+3,G.city.height(x,z)+2.6,z+4);window.grp.position.set(x-22,G.city.height(x,z)+.1,z-1);window.grp.rotation.y=Math.PI/2;
   const dir=(G.state.d.time<12)?1:-1;if(dir>0)window.grp.position.x=x+26;c.lookAt(x+dir*20,G.city.height(x,z)+5,z);if(window.HI){c.position.set(240,62,330);const a=(G.state.d.time-5.8)/14.3*Math.PI;c.lookAt(240+Math.cos(a)*50*(window.HI),74,330+(window.HI<2?-40:23));if(window.HI===3){const d=G.sky.night>.9?G.sky.uniforms.uSunDir.value:G.sky.sunDir;c.lookAt(240+d.x*50,62+d.y*50,330+d.z*50)}}c.updateMatrixWorld();const p=c.position.clone(),q=c.quaternion.clone();G.camera.lateUpdate=()=>{c.position.copy(p);c.quaternion.copy(q);c.updateMatrixWorld()}},it);
  await g.sim(.4);await g.shot(`qa/out/render-${it}-t${tier}${hi||''}.png`);if(it==='in')await g.ev(()=>{__G.interiors.current=null});console.log(it,JSON.stringify(await g.stats()),JSON.stringify(await g.ev(()=>({...__G.render.stats,night:__G.sky.night,wet:__G.sky.wet}))))}
const e=await g.errors();console.log(e.length+' errors');e.slice(0,8).forEach(x=>console.log(' -',x.slice(0,400)));g.logs.slice(0,8).forEach(l=>console.log('log',l));await g.close();
