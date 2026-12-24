// Portraits of the main characters for calls and the phone, photographed in the game itself -> assets/face_<id>.webp
// usage: node tools/portraits.mjs [id,id]   (the eight heads of the main story need their head_* files; run again after a change of a look or a head)
import {createRequire} from 'module';import {launch} from '../qa/lib.mjs';import fs from 'fs';
const sharp=createRequire(import.meta.url)('sharp'),S=192,only=(process.argv[2]||'').split(',').filter(Boolean);
// hour, distance, camera side, mood
const SET={mika:[9.2,1.5,-.5],hilde:[16.5,1.5,.5,'happy'],ede:[14,1.55,-.5,'happy'],kralle:[17.2,1.55,.55],jo:[10,1.5,-.55],voltage:[21.4,1.5,.5],brandl:[9.5,1.5,.5],falkenhorst:[18.2,1.55,-.55],
  harms:[17,1.55,-.5],rosi:[18.4,1.5,.5,'happy'],fiete:[8.6,1.55,.5],selma:[17.6,1.5,-.5],lasse:[10.4,1.5,.5,'happy'],kessler:[16,1.55,-.55]};
const g=await launch({q:'tier=3&nostory=1&off=police,traffic,peds,missions',w:480,h:480,dpr:2,seed:4});await g.ev(()=>{__G.uiRoot.style.display='none'});
for(const [id,[hour,dist,side,mood]] of Object.entries(SET)){if(only.length&&!only.includes(id))continue;
  const r=await g.ev(async([id,hour,dist,side,mood])=>{const G=__G,{CAST}=await import('/src/missions/story/cast.js'),c=CAST[id],h=c.home,C=G.collision;G.state.d.time=hour;G.sky.setWeather('clear',.1,50);
    const P=G.city.pois,b=G.city.buildings[(P[h?.poi||(id==='brandl'?'police':id==='mika'?'home_start':'penthouse')]||P.home_start)[0]];const d=h?.at?{x:h.at[0],z:h.at[1],yaw:h.at[2]}:b?b.door:{x:0,z:0,yaw:0},out=h?.at?0:id==='voltage'?3.4:4.2;const x=d.x+Math.sin(d.yaw)*out,z=d.z+Math.cos(d.yaw)*out;
    if(window._pa&&!window._pa.isPlayer)G.actors.remove(window._pa);let a;G.player.teleport(id==='mika'?x:x+14,z,d.yaw);if(id==='mika')a=G.player;else a=G.actors.spawn({kind:'npc',look:c.look,x,z,yaw:d.yaw,faction:'friend'});window._pa=a;a.idleClip='idle';
    for(let i=0;i<120;i++){G.sim(.1,1/30);await new Promise(r=>setTimeout(r,25))}
    a.face?.(d.yaw);a.yaw=d.yaw;G.sim(.5,1/30);const o=new G.THREE.Vector3();a.model.headPos(o);const y=d.yaw+side,F=a.model.face;if(F&&mood)F.mood(mood);G.characters.key.set(-.5*Math.sign(side),.42,.755,.42);
    G.camera.cut({pos:{x:o.x+Math.sin(y)*dist,y:o.y+.02,z:o.z+Math.cos(y)*dist},look:{x:o.x,y:o.y-.05,z:o.z},fov:2*Math.atan(.185/dist)*180/Math.PI});G.sim(.6,1/30);return{face:!!F,b:b?.kind,d:[x,z].map(Math.round)}},[id,hour,dist,side,mood]);
  await g.ev(()=>{for(let i=0;i<6;i++){__G.step(1/60);__G.render.draw(1/60)}});const buf=await g.page.screenshot();const f=`assets/face_${id}.webp`;await sharp(buf).resize(S,S,{kernel:'lanczos3'}).webp({quality:82}).toFile(f);await sharp(buf).toFile(`qa/out/face_${id}.png`);console.log(id,JSON.stringify(r),fs.statSync(f).size)}
console.log(await g.errors());await g.close();
