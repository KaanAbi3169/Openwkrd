// Views of every district. usage: node qa/test-buildings.mjs [names,comma] [hours,comma]  -> qa/out/bld_<name>_<hour>.png
import {launch} from './lib.mjs';const only=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):null,hours=(process.argv[3]||'12,22').split(',').map(Number);
const g=await launch({q:(process.argv[4]||'')+'&off='+(process.argv[5]??'traffic,peds,police,missions,activities,ui,empire,shops,garage,heists')});
console.log('boot',JSON.stringify(await g.ev(()=>__G.buildings.stats&&__G.buildings.stats())));
await g.ev(()=>{const G=__G;G.uiRoot.style.display='none';const o=G.render.draw.bind(G.render);window.__view=null;G.render.draw=dt=>{if(window.__view){const v=window.__view,c=G.camera3;c.position.set(...v.p);c.lookAt(...v.l);c.fov=v.f||62;c.updateProjectionMatrix();c.updateMatrixWorld();for(let i=0;i<40;i++)G.buildings.lateUpdate&&G.buildings.lateUpdate(.21)}o(dt)}});
const V=await g.ev(()=>{const C=__G.city,B=C.buildings,H=C.height;const o={};
  const front=(b,dist,h,side=0,ly)=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw);const X=b.door.x+s*dist+c*side,Z=b.door.z+c*dist-s*side;return{p:[X,Math.max(b.y,H(X,Z)+.1)+h,Z],l:[b.door.x,b.y+(ly??Math.min(b.h*.45,14)),b.door.z]}};
  const pick=(f,n=0)=>B.filter(f)[n];const poi=(k,n=0)=>B[C.pois[k][n]];
  const street=(d,n=6,side=14)=>{const b=B.filter(b=>b.district===d&&Math.abs(Math.sin(b.yaw))<.5)[n];return front(b,8,1.9,side,5)};
  for(const d of['gosse','altstadt','downtown','sonnenberg','gartenstadt','hafen','suedpier','strand','neon'])o[d]=street(d,d==='neon'?3:7,d==='hafen'?20:17);
  o.gosse2=front(poi('home_start'),13,2.2,5);o.ave={p:[C.XS[2]-4,2.2,C.ZS[3]+20],l:[C.XS[2]+2,9,C.ZS[1]]};o.ave2={p:[C.XS[3],2.4,C.ZS[13]],l:[C.XS[3],26,C.ZS[9]]};
  o.square={p:[C.XS[2]+20,3,C.ZS[10]-6],l:[C.XS[2]+34,16,C.ZS[9]-14]};
  for(const[n,k,i,dd,h]of[['varro','penthouse',0,15,3],['cbank','bank',1,15,3],['casino','casino',0,15,3],['police','police',0,15,3],['hospital','hospital',0,14,3],['cars','cardealer',0,14,3],['garage','garage',0,16,2.5],['burger','burger',0,15,2.5],['club','club',0,14,3],['tanke','kiosk',1,18,3],['bank','bank',0,14,2.2],['gun','gunshop',0,12,2],['villa','villa',0,17,7]])if(C.pois[k]&&poi(k,i))o[n]=front(poi(k,i),dd,h,dd*.45,Math.min(poi(k,i).h*.45,k==='penthouse'?60:11));
  {const t=pick(b=>b.name&&b.name.startsWith('Tanke'));o.tanke=front(t,16,3,7)}
  o.villa2=front(B.filter(b=>b.kind==='villa')[9],15,8,9,1);o.house2=front(B.filter(b=>b.district==='gartenstadt')[30],9,1.8,5,4);
  o.varrotop={p:[poi('penthouse').x+120,150,poi('penthouse').z+130],l:[poi('penthouse').x,130,poi('penthouse').z]};
  o.park={p:[0,2.5,C.ZS[5]+20],l:[20,40,C.ZS[8]]};o.bridge={p:[330,12,C.ZS[9]-2],l:[60,45,C.ZS[9]+60]};o.sky={p:[430,45,330],l:[0,55,100]};o.roof={p:[-60,28,-430],l:[40,40,60]};
  const db=poi('kiosk');o.door=front(db,3.2,1.7,1.2,1.4);const hb=poi('home_start');o.door2=front(hb,3.4,1.7,1,1.4);return o});
for(const h of hours){await g.ev(h=>{__G.state.d.time=h;__G.sky.setWeather&&__G.sky.setWeather('clear',0)},h);await g.sim(.3);
  for(const n in V){if(only&&!only.includes(n))continue;await g.ev(v=>{window.__view=v},V[n]);await g.shot(`qa/out/bld_${n}_${h}.png`);const s=await g.stats();const r=await g.ev(()=>{const G=__G,s=G.render.stats||{};let c=0,t=0;const f=new G.THREE.Frustum().setFromProjectionMatrix(new G.THREE.Matrix4().multiplyMatrices(G.camera3.projectionMatrix,G.camera3.matrixWorldInverse));G.buildings.group&&G.buildings.group.traverse(o=>{if(o.isMesh&&o.visible&&(!o.frustumCulled||f.intersectsObject(o))){c++;t+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1)}});return{bld:c,tris:Math.round(t)}});console.log(n,h,JSON.stringify(r),JSON.stringify(s))}}
const e=await g.errors();console.log(e.length+' errors');e.slice(0,8).forEach(x=>console.log(' -',x.slice(0,400)));g.logs.slice(0,8).forEach(l=>console.log(l.slice(0,900)));await g.close();
