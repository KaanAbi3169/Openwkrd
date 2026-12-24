// Prop catalogue. src: 'geo:<fn>' procedural (props-geo.js) or '<pack>:<mesh>'. dist = draw distance (m), box [hx,hz,h] = collision, m = mass kg,
// knock: a car (or explosion) can tear it loose. v = minimum impact speed (m/s) to break it.
const k=(src,dist,box,m,o={})=>({src,dist,box,m,knock:true,v:2.2,...o}),s=(src,dist,box,o={})=>({src,dist,box,m:0,knock:false,...o});
export const TYPES={
  lamp:k('geo:lamp',210,[.14,.14,8],150,{shadow:1,v:5}),lamp_old:k('geo:lamp_old',150,[.16,.16,4.4],90,{scan:'lamp_old',lod:45,shadow:1,v:4}),
  tl:k('geo:tl',190,[.16,.16,6],140,{shadow:1,v:5}),tl_arm:k('geo:tl_arm',210,[.18,.18,6],190,{shadow:1,v:5}),
  pole:k('geo:pole',85,[.06,.06,2.7],18),namepole:k('geo:namepole',95,[.06,.06,3],22),
  hydrant:k('geo:hydrant',70,[.18,.18,.8],70,{scan:'hydrant',lod:30,v:3}),bin:k('geo:bin',75,[.3,.3,.95],28),postbox:k('geo:postbox',80,[.31,.27,1.3],75),phonebox:k('geo:phonebox',110,[.5,.5,2.4],160,{scan:'*phonebox',lod:34,v:4,shadow:1}),
  atm:s('geo:atm',95,[.45,.33,2.1]),newsbox:k('geo:newsbox',70,[.26,.23,1.1],32,{tint:1}),bench:k('geo:bench',80,[.88,.3,.5],45,{scan:'bench',lod:30}),dumpster:k('geo:dumpster',110,[.98,.6,1.4],320,{tint:1,shadow:1,v:3}),
  trashbags:k('geo:trashbags',70,null,14,{scan:'trashbags',lod:30,r:.6,half:[.7,.4,.35]}),bollard:k('geo:bollard',60,[.1,.1,.9],26,{v:3}),meter:k('geo:meter',60,[.1,.1,1.5],20),busstop:k('geo:busstop',130,[2,.12,2.4],420,{v:7,shadow:1,off:-.62}),
  roofboard:s('geo:roofboard',340,null),billboard:s('geo:billboard',300,[2.8,.2,7.6],{shadow:1}),ledtower:s('geo:ledtower',400,[1.6,1.6,14],{shadow:1}),
  container:s('geo:container',260,[1.22,3.03,2.6],{tint:1,shadow:1}),umbrella:k('geo:umbrella',120,null,9,{tint:1,shadow:1,r:.3,half:[.5,.5,1.2]}),lounger:k('geo:lounger',75,null,9,{tint:1,r:.5,half:[.32,.9,.3]}),
  lifeguard:s('geo:lifeguard',220,[1.2,1.2,4.5],{shadow:1}),stall:k('geo:stall',120,[1.45,.95,2.4],130,{shadow:1,v:3}),planter:k('geo:planter',75,[.5,.5,.6],240,{v:5}),pit:s('geo:pit',65,null),
  railing:k('geo:railing',120,[1.5,.08,1.15],85,{v:7}),subway:s('geo:subway',130,null,{shadow:1}),hotdog:k('geo:hotdog',110,[.9,.5,1.5],120,{shadow:1,v:2.5}),steamstack:k('geo:steamstack',150,[.32,.32,2.9],48,{shadow:1}),
  crane:s('geo:crane',460,null,{shadow:1}),fountain:s('geo:fountain',220,null,{shadow:1}),table:k('geo:table',70,[.5,.5,.75],26),statue:s('geo:statue',900,null,{shadow:1}),
  cone:k('street:cone',75,null,4,{v:.5,r:.3,half:[.2,.2,.33]}),bicycle:k('street:bicycle',55,null,14,{tint:1,v:1,r:.7}),crate:k('street:crate',90,[.5,.5,1],38,{shadow:1}),pallet:k('street:pallet',60,null,18,{r:.7}),
  boxes:k('street:boxes',65,null,10,{scan:'boxes',lod:26,r:.6}),barrier:k('street:barrier',90,[.8,.25,.95],210,{scan:'barrier',lod:40,v:5}),barrel:k('street:barrel',90,[.36,.36,1.05],45,{scan:'barrel',lod:40,shadow:1}),tires:k('street:tires',60,null,24,{scan:'tires',lod:26,r:.6}),
  planks:s('props:planks',60,null),pipes:s('props:pipes',80,[.5,1.9,.8]),wreck:s('props:wreck',110,[1,2.2,1.2],{shadow:1}),trash_open:k('props:trash_open',80,[.6,.6,1.3],190,{v:3}),debris:s('props:debris',60,null),
  palm1:s('nature:palm1',75,[.17,.17,8],{veg:1,shadow:1,far:1}),palm2:s('nature:palm2',75,[.17,.17,6],{veg:1,shadow:1,far:1}),palm3:s('nature:palm3',60,null,{veg:1,far:1}),
  shed:s('geo:shed',230,null,{shadow:1}),shedpost:k('geo:shedpost',90,[.07,.07,2.6],40,{v:6,shadow:1}),scaff:s('geo:scaff',210,null,{shadow:1}),
  ashcan:k('scan:bin',62,[.3,.3,.95],24,{shadow:1}),ashcan2:k('scan:bin2',62,[.3,.3,.95],24,{shadow:1}),utilbox:k('scan:utilbox',95,[.33,.27,1.4],190,{v:5,shadow:1}),planterbox:k('scan:planterbox',70,[.52,.25,.5],90,{v:4}),
  tree1:s('trees:tree1',72,[.2,.2,5],{veg:2,shadow:1,far:1}),tree2:s('trees:tree2',72,[.3,.3,5],{veg:2,shadow:1,far:1}),pine:s('nature:pine',72,[.2,.2,6],{veg:1,shadow:1,far:1}),cypress:s('nature:cypress',72,[.3,.3,5],{veg:1,shadow:1,far:1}),
  // light trees for whole woods (the trees above have ten times the triangles), loose rocks and what lies on farm land
  oak:s('nature:tree1',72,[.24,.24,5],{veg:1,shadow:1,far:1}),beech:s('nature:tree2',72,[.22,.22,5],{veg:1,shadow:1,far:1}),
  crag1:s('geo:crag1',380,[2.7,2.1,5.2],{shadow:1}),crag2:s('geo:crag2',380,[2.7,2.1,5.2],{shadow:1}),crag3:s('geo:crag3',380,[2.7,2.1,5.2],{shadow:1}),
  boulder:s('geo:boulder',150,[.7,.6,.9],{shadow:1}),bale:s('geo:bale',190,[.66,.62,1.25],{shadow:1}),logs:s('geo:logs',120,[1.9,.8,1.3],{shadow:1}),
  bush:s('nature:bush',60,null,{veg:1,shadow:1,far:1}),hedge:s('nature:hedge',95,[1,.35,1.05],{veg:1,shadow:1}),grass:s('nature:grass',42,null,{veg:1}),flower:s('nature:flower',46,null,{veg:1}),dune:s('nature:dune',55,null,{veg:1}),fern:s('nature:fern',42,null,{veg:1}),
};
// free slots for the streamed regions (props-inst.js): what can be in view there at the same time
export const ROOM={pine:620,oak:340,beech:340,tree1:120,tree2:90,cypress:120,palm1:70,palm2:70,palm3:90,bush:620,hedge:240,grass:1500,flower:420,dune:1100,fern:800,boulder:260,crag1:200,crag2:200,crag3:200,bale:90,logs:24,lamp:90,lamp_old:90,tl:24,tl_arm:24,pole:60,hydrant:16,bin:40,postbox:12,bench:60,dumpster:30,trashbags:30,bollard:60,busstop:8,billboard:10,container:260,umbrella:40,lounger:40,stall:24,planter:40,planterbox:40,railing:80,table:40,cone:40,crate:60,pallet:60,boxes:40,barrier:60,barrel:80,tires:50,planks:20,pipes:30,wreck:16,trash_open:16,debris:16,bicycle:24,utilbox:20,ashcan:20,pit:60,crane:4,imp:5200,imp2:900,signs:160,boards:14,glow:260,lens:90};
