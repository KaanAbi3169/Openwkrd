// Houses: no holes between wall and window, parts stay on their plot, roofs carry a person, triangle budget. node qa/test-houses.mjs
import {createRequire} from 'node:module';import {launch} from './lib.mjs';const sharp=createRequire(import.meta.url)('sharp');let bad=0;const ok=(c,m,x='')=>{console.log((c?'ok   ':'FAIL ')+m,x);if(!c)bad++};
const g=await launch({q:'tier=2&off=police,traffic,peds,missions,activities,heists,audio',w:844,h:475,seed:3});
const r=await g.ev(()=>{const G=__G,S=G.buildings.specs,o={tris:G.buildings.stats().baseTris,nan:0,out:[],solid:0,badSolid:[],kinds:{}};
  for(const m of G.buildings.group.children){const p=m.geometry?.attributes?.position;if(p&&!m.isInstancedMesh)for(let i=0;i<p.array.length;i++)if(!Number.isFinite(p.array[i])){o.nan++;break}}
  for(const b of G.city.core.buildings){const s=S[b.id];for(const k of['tow','mans','bays','bow','pent','stone'])if(s[k])o.kinds[k]=(o.kinds[k]||0)+1;if(s.para!=null)o.kinds.para=(o.kinds.para||0)+1;
    for(const q of s.solid){o.solid++;if(!(q[1]>q[0]&&q[3]>q[2]&&q[5]>q[4])||q[0]<-b.w/2-.01||q[1]>b.w/2+.01||q[4]<-b.d/2-.01||q[5]>b.d/2+.01)o.badSolid.push(b.id)}}
  // stand on ten roofs of every new shape
  o.stand=[];for(const k of['mans','tow','para','pent']){let n=0;for(const b of G.city.core.buildings){const s=S[b.id];if(s[k]==null||n>9)continue;n++;const y=G.collision.floorAt(b.x,b.z,1e3);if(!(y>=b.y+s.vols[0].y1-.1&&y<b.y+b.h+9))o.stand.push([k,b.id,+(y-b.y).toFixed(1),b.h])}}return o});
ok(r.tris<260000,'base mesh of all houses under 260 000 triangles',r.tris);ok(!r.nan,'no broken vertices');ok(!r.badSolid.length,'roof parts stand on their own roof',[r.solid,r.badSolid.slice(0,5)]);ok(!r.stand.length,'roofs carry a person',r.stand.slice(0,5));
ok(['tow','mans','bays','bow','pent','stone','para'].every(k=>r.kinds[k]>1),'every shape occurs',JSON.stringify(r.kinds));
// nothing hangs in the air: every small part touches a body of its house or its roof furniture
const fl=await g.ev(async()=>{const G=__G,M=await import('/src/world/building-styles.js'),{Geo}=await import('/src/world/building-geo.js'),bad={},g=new Geo(65536);let n=0;for(const b of G.city.core.buildings){const s=G.buildings.specs[b.id];g.reset();g.gnd=()=>0;M.detail(g,b,s);const c=Math.cos(b.yaw),q=Math.sin(b.yaw),v0=s.vols[0],roof=v0.y1+(s.mans?s.mans.h:0);
  for(let i=0;i<g.nv;i++){const X=g.P[i*3]-b.x,Y=g.P[i*3+1]-b.y,Z=g.P[i*3+2]-b.z,x=X*c-Z*q,z=X*q+Z*c;if(Y<v0.y1+.4)continue;const near=v=>x>v.x-v.w/2-1.8&&x<v.x+v.w/2+1.8&&z>v.z-v.d/2-1.8&&z<v.z+v.d/2+1.8&&Y<v.y1+3.6;if(s.vols.some((v,j)=>j&&near(v)))continue;if(s.vols.length===1&&Y<roof+9.5)continue;if(Y<roof+3.6&&Math.abs(x-v0.x)<v0.w/2+.8&&Math.abs(z-v0.z)<v0.d/2+.8)continue;(bad[s.st+(s.tv?':'+s.tv:'')]??=new Set()).add(b.id);n++}}return{n,bad:Object.fromEntries(Object.entries(bad).map(([k,v])=>[k,[v.size,[...v].slice(0,3)]]))}});
ok(!fl.n,'no part of a house floats',fl.n?JSON.stringify(fl.bad):'');
// garage drives of the villas: a car fits through from the kerb to the end
const dr=await g.ev(async()=>{const G=__G,{villaDrive}=await import('/src/world/building-parts.js'),bad=[];let n=0,ctl=0;for(const b of G.city.core.buildings){if(b.district!=='sonnenberg')continue;n++;const V=villaDrive(b),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  for(const m of[1,-1])for(let v=b._front+4;v>-8;v-=.5){const x=b.door.x+c*V.x*m+s*v,z=b.door.z-s*V.x*m+c*v,y=G.collision.groundAt(x,z);let hit=null;G.collision.overlapRect(x,z,1,.4,b.yaw,y+.4,y+1.4,k=>{hit=k.b?.tag??k.tag??JSON.stringify(Object.keys(k))});if(hit!=null){m>0?bad.push([b.id,+v.toFixed(1),hit]):ctl++;break}}}return{n,ctl,bad}});   // m -1: control, the garden wall on the other side must stop the car
ok(dr.n>10&&dr.ctl>dr.n*.8&&!dr.bad.length,'garage drives of the villas are free',JSON.stringify([dr.n,dr.ctl,dr.bad.length,dr.bad.slice(0,8)]));
// no tree, bush or bench stands in a pool
const po=await g.ev(()=>{const G=__G,bad=[];let n=0;for(const k of G.collision.boxes.values()){if(k.tag!=='pool')continue;n++;for(const p of G.props.items)if(p.y<k.y1+1&&Math.abs(p.x-k.x)<k.hx-.3&&Math.abs(p.z-k.z)<k.hz-.3)bad.push(p.t.id)}return{n,props:G.props.items.length,bad}});
ok(po.n>10&&!po.bad.length,'pools are free of trees and furniture',JSON.stringify([po.n,po.props,po.bad.slice(0,6)]));
// holes: a glaring box stands inside the house, 60 cm behind the walls. Whatever shows of it from the street is a hole
await g.ev(()=>{const G=__G,T=G.THREE;G.state.d.time=12;G.sky.setWeather('clear',.1,50);document.querySelector('#ui').style.display='none';const m=window._box=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xff00ff,fog:false,toneMapped:false}));G.scene.add(m)});
const views=await g.ev(()=>{const G=__G,S=G.buildings.specs,o=[];for(const [st,n] of[['tene',2],['loft',2],['brown',3],['police',1],['tower',1]]){const L=G.city.core.buildings.filter(b=>S[b.id].st===st&&b._nb[0].g>12&&b.w>9&&b.h>12&&!(st==='tower'&&S[b.id].tv!=='pre'));for(let i=0;i<n&&i<L.length;i++)o.push(L[Math.floor(L.length*(i+.4)/n)].id)}return o});
let all=0;for(const id of views){let hit=0;for(const a of[-1,1]){await g.ev(([id,a])=>{const G=__G,b=G.city.core.buildings[id],v=G.buildings.specs[id].vols[0],s=Math.sin(b.yaw),c=Math.cos(b.yaw),at=(x,y,z)=>[b.x+c*x+s*z,b.y+y,b.z-s*x+c*z];G.buildings.warm(b.x,b.z,60);const S=G.buildings.specs[id],y0=S.shop||S.g===37?S.gh+.2:.2,y1=v.y1-.7;_box.position.set(...at(v.x,(y0+y1)/2,v.z));_box.rotation.y=b.yaw;_box.scale.set(v.w-1.2,y1-y0,v.d-1.2);   // furnished shops are meant to be looked into
      
      const pos=at(a*(b.w/2+3),2.2,b.d/2+Math.min(b._front+9,16)),look=at(a*b.w*.12,Math.min(b.h*.55,9),b.d/2);G.player.teleport(pos[0],pos[2],b.yaw);G.camera.cut({pos,look,fov:58})},[id,a]);await g.sim(.2);await g.shot('qa/out/leak.png');
    const{data,info}=await sharp('qa/out/leak.png').removeAlpha().raw().toBuffer({resolveWithObject:true}),W=info.width,H=info.height;for(let i=0;i<W*H*3;i+=3)if(data[i]>data[i+1]*1.6+40&&data[i+2]>data[i+1]*1.6+40)hit++}
  all+=hit;ok(hit<3,'no hole in the walls of house '+id,hit+' pixels')}
const e=await g.errors();ok(!e.length,'no errors',e.slice(0,2));await g.close();process.exit(bad?1:0);
