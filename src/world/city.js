// Port Varro – deterministic city DATA (no meshes), laid out like New York: a long island ("Manhattan" side) with wide avenues (N-S)
// and tight cross streets (E-W), a big central park, midtown + financial skylines, an East River with two suspension bridges, and a
// "Brooklyn/Queens" side with docks, row houses, a villa hill and a boardwalk beach. Single source of truth for roads, blocks, lots, POIs, heights.
import {makeRng,smooth,clamp,hash} from '../core/util.js';
import {CORE,WORLD} from './land.js';import {groundHeight,deckOver,along} from './ground.js';import {extendCity,outerDistrict,OUTER,SPOTS} from './outland.js';import {dressHouses} from './dress.js';
// Column lines 0-5 = island avenues, 6-9 = east side. Row lines 0-19 = streets every 62 m; the east side only uses odd rows 3..17.
export const XS=[-230,-138,-46,46,138,230,400,495,590,685], ZS=Array.from({length:20},(_,k)=>-620+62*k);
const WX=[18,16,16,16,16,18,16,12,12,16], WZ=ZS.map((_,k)=>[0,4,9,12,15,19].includes(k)?16:11);   // carriageway widths; >=16 = 4 lanes
export const SIDEWALK=3.6, CURB=.14, SEA=-1.2;
export const BOUNDS=WORLD;                                                // playable world incl. water; the old city alone is CORE (land.js)
export {CORE};export const inCore=(x,z)=>x>CORE.x0&&x<CORE.x1&&z>CORE.z0&&z<CORE.z1;
export const ISLAND={x0:-243,x1:243,z0:-633,z1:571}, EAST={x0:387,x1:698,z0:-446,z1:446}, STATUE={x:-330,z:610,r:30}; // land rectangles; statue islet in the harbour
export const BRIDGES=[{name:'Kronenbrücke',row:9},{name:'Varro Bridge',row:15}].map(b=>({...b,z:ZS[b.row],x0:239,x1:392,w:16+2*SIDEWALK,rise:9}));
// district ids are stable; mood = New York reference for the art direction
export const DISTRICTS={gosse:{name:'Die Gosse',mood:'Harlem/Bronx tenements'},altstadt:{name:'Altstadt',mood:'Greenwich Village/SoHo cast iron and brick'},sonnenberg:{name:'Sonnenberg',mood:'villa hill'},hafen:{name:'Freihafen',mood:'Red Hook docks'},downtown:{name:'Varro City',mood:'Midtown and Financial District towers'},gartenstadt:{name:'Gartenstadt',mood:'Brooklyn/Queens brownstone rows'},suedpier:{name:'Südpier',mood:'Hudson piers'},strand:{name:'Goldstrand',mood:'Coney Island boardwalk'},neon:{name:'Neonviertel',mood:'Times Square'},...OUTER};
// district by block column i (0-4 island, 6-8 east) and row line j (north edge)
export function districtOf(i,j){
  if(i<=4){if(j<=3)return'gosse';if(j<=11)return(i===1||i===2)&&(j===9||j===10)?'neon':'downtown';if(i===0)return'suedpier';return j<=14?'altstadt':'downtown'}
  if(j<=5)return'sonnenberg';if(j>=15)return'strand';return i===6&&j>=9?'hafen':'gartenstadt'}
export function districtAt(x,z){if(!inCore(x,z))return outerDistrict(x,z);let j=clamp(Math.floor((z+620)/62),0,18);if(x<315)return districtOf(clamp(Math.floor((x+230)/92),0,4),j);j=clamp(j,3,16);if(j%2===0)j--;return districtOf(6+clamp(Math.floor((x-400)/95),0,2),j)}
// merged open areas (block columns i0..i1, rows j0..j1): inner roads are removed
export const AREAS=[{type:'park',name:'Volkspark',i0:1,i1:3,j0:4,j1:7},{type:'square',name:'Neonplatz',i0:2,i1:2,j0:9,j1:9},{type:'green',name:'Batteriepark',i0:2,i1:3,j0:18,j1:18}];
const EAST_OPEN={'6,13':'lot','8,15':'pier'};
const land=(r,x,z,n)=>{const d=Math.max(r.x0-x,x-r.x1,r.z0-z,z-r.z1);return smooth(0,5,d+n)};
/** Terrain without bridges (seabed under them). */
export const baseHeight=(x,z)=>inCore(x,z)?coreBase(x,z):groundHeight(x,z,true);
function coreBase(x,z){const n=Math.sin(x*.05)*.5+Math.sin(z*.043+1.3)*.5-.8;
  let a=-land(ISLAND,x,z,n)*8;
  const hill=22*smooth(470,640,x)*smooth(-170,-390,z);
  const south=smooth(EAST.z1+4,EAST.z1+110,z+Math.sin(x*.021)*8)*7;                 // wide sand beach
  const rest=smooth(0,5,Math.max(EAST.x0-x,x-EAST.x1-(z>EAST.z1?0:0),EAST.z0-z)+n), rock=smooth(0,45,Math.max(x-EAST.x1,EAST.z0-z));
  const b=x>315?Math.max(-8,hill*(1-rock)-Math.max(south,x<EAST.x0?rest*8:rock*8)):-8;
  const s=2.2-smooth(STATUE.r-6,STATUE.r+4,Math.hypot(x-STATUE.x,z-STATUE.z))*10.2;
  return Math.max(a,b,s,-8)}
export function bridgeAt(x,z){for(const b of BRIDGES)if(x>b.x0&&x<b.x1&&Math.abs(z-b.z)<=b.w/2)return b;return null}
/** Standable ground: terrain, or the arched deck when (x,z) lies on a bridge. */
export function height(x,z){if(!inCore(x,z))return groundHeight(x,z);const b=bridgeAt(x,z);if(b){const t=(x-b.x0)/(b.x1-b.x0);return b.rise*Math.sin(Math.PI*t)**2}
  const h=coreBase(x,z);return h<-.05?Math.max(h,deckOver(x,z)):h}                  // decks of the new bridges begin at the quays
export const isWater=(x,z)=>height(x,z)<SEA;

export function buildCity(){
  const R=makeRng(20270),city={XS,ZS,WX,WZ,SEA,BOUNDS,bounds:BOUNDS,bridges:BRIDGES,areas:AREAS,statue:STATUE,nodes:[],edges:[],blocks:[],buildings:[],pois:{},parking:[],height,baseHeight,districtAt};
  const inArea=(i,j)=>AREAS.find(a=>i>=a.i0&&i<=a.i1&&j>=a.j0&&j<=a.j1);
  const ids=new Map(),key=(i,j)=>i+','+j;
  const pend=[];const want=(i,j,i2,j2,w,axis,bridge)=>pend.push([i,j,i2,j2,w,axis,bridge]);
  for(let j=0;j<20;j++)for(let i=0;i<5;i++){const a=inArea(i,j-1),b=inArea(i,j);if(!(a&&a===b))want(i,j,i+1,j,WZ[j],'x')}
  for(let i=0;i<6;i++)for(let j=0;j<19;j++){const a=inArea(i-1,j),b=inArea(i,j);if(!(a&&a===b))want(i,j,i,j+1,WX[i],'z')}
  for(let j=3;j<=17;j+=2){for(let i=6;i<9;i++)want(i,j,i+1,j,WZ[j],'x');if(j<17)for(let i=6;i<10;i++)want(i,j,i,j+2,WX[i],'z')}
  for(const b of BRIDGES)want(5,b.row,6,b.row,16,'x',b);
  const node=(i,j)=>{const k=key(i,j);let n=ids.get(k);if(n===undefined){n=city.nodes.length;ids.set(k,n);city.nodes.push({id:n,i,j,x:XS[i],z:ZS[j],edges:[],hw:WX[i]/2,hd:WZ[j]/2})}return n};
  for(const [i,j,i2,j2,w,axis,br] of pend){const a=node(i,j),b=node(i2,j2),A=city.nodes[a],B=city.nodes[b],e={id:city.edges.length,a,b,w,axis,lanes:w>=16?2:1,len:Math.hypot(A.x-B.x,A.z-B.z),bridge:br||null};city.edges.push(e);A.edges.push(e.id);B.edges.push(e.id)}
  for(const n of city.nodes)n.signal=n.edges.length>=3&&(n.i<=5||n.i===6||n.i===9||n.j===9||n.j===15);

  /* ---- blocks, lots, buildings ---- */
  const STY={gosse:{f:[4,6],lot:[10,16],dep:[16,20],gap:[0,0]},altstadt:{f:[3,7],lot:[9,16],dep:[17,20.5],gap:[0,0]},sonnenberg:{f:[2,2],lot:[24,32],dep:[15,20],gap:[8,12],set:9},hafen:{f:[1,3],lot:[26,38],dep:[22,30],gap:[4,8],set:2},downtown:{f:[8,20],lot:[20,34],dep:[19.5,20.8],gap:[0,1.5]},gartenstadt:{f:[3,4],lot:[8.5,13],dep:[13,16],gap:[0,0],set:3.2},suedpier:{f:[1,4],lot:[20,32],dep:[18,20.5],gap:[1,4]},strand:{f:[2,8],lot:[16,28],dep:[16,20],gap:[2,6],set:2},neon:{f:[8,24],lot:[17,28],dep:[19.5,20.8],gap:[0,0]}};
  const KIND={gosse:['apartment','apartment','apartment','apartment_poor','pawnshop','kiosk','bar','apartment_poor'],altstadt:['apartment','bar','restaurant','clothing','apartment','cafe','barber','apartment'],sonnenberg:['villa'],hafen:['warehouse','warehouse','workshop','office_small'],downtown:['office','office','hotel','apartment_lux','office','restaurant'],gartenstadt:['house','house','house','house','apartment','kiosk'],suedpier:['warehouse','bar','workshop','restaurant'],strand:['hotel','apartment_lux','restaurant','apartment','cafe'],neon:['club','bar','casino_small','restaurant','clothing','hotel','office']};
  // Skyline: midtown peak and financial-district peak, 12-storey prewar walls beside the park
  const towers=(x,z,r)=>{const mid=Math.exp(-(((x-10)/170)**2+((z+20)/95)**2)),fin=Math.exp(-(((x-60)/130)**2+((z-450)/85)**2));const parkSide=z>-372&&z<-124;return Math.round(parkSide?9+r()*7:8+r()*8+(mid*34+fin*32)*(.35+.65*r()))};
  const addBlock=(i,j,j2,o)=>{const b={i,j,id:city.blocks.length,district:districtOf(i,j),open:null,x0:XS[i]+WX[i]/2,x1:XS[i+1]-WX[i+1]/2,z0:ZS[j]+WZ[j]/2,z1:ZS[j2]-WZ[j2]/2,lots:[],...o};city.blocks.push(b);return b};
  const fill=b=>{const d=b.district,S=STY[d],set=(S.set||0)+SIDEWALK+.3,ix0=b.x0+set,ix1=b.x1-set,iz0=b.z0+set,iz1=b.z1-set;
    const row=(a0,a1,side)=>{let p=a0;while(p<a1-7){let w=R.range(...S.lot);if(a1-(p+w)<S.lot[0]*.85)w=a1-p;w=Math.min(w,a1-p);const dep=Math.min(R.range(...S.dep),(iz1-iz0)/2-.4);const gap=Math.min(R.range(...S.gap),Math.max(0,w-10));const bw=w-gap;const c=p+w/2;
        let x,z,yaw;if(side==='n'){x=c;z=iz0+dep/2;yaw=Math.PI}else if(side==='s'){x=c;z=iz1-dep/2;yaw=0}else if(side==='w'){x=ix0+dep/2;z=c;yaw=-Math.PI/2}else{x=ix1-dep/2;z=c;yaw=Math.PI/2}
        const kind=d==='downtown'&&b.j>=4&&b.j<=7?R.pick(['apartment_lux','apartment_lux','hotel','apartment','restaurant']):R.pick(KIND[d]);
        const B={id:city.buildings.length,block:b.id,district:d,x,z,w:bw,d:dep,yaw,floors:d==='downtown'||d==='neon'?towers(x,z,R):R.int(...S.f),kind,seed:R.int(1,1e9),name:null,poi:null};
        B.fh=B.kind==='warehouse'||B.kind==='workshop'?6.2:3.3;if(B.fh>6)B.floors=Math.min(B.floors,2);b.lots.push(B);city.buildings.push(B);p+=w}};
    row(ix0,ix1,'n');row(ix0,ix1,'s');const m=S.dep[1]+3;if(iz1-iz0>2*m+12){row(iz0+m,iz1-m,'w');row(iz0+m,iz1-m,'e')}};
  for(const a of AREAS)addBlock(a.i0,a.j0,a.j1+1,{x1:XS[a.i1+1]-WX[a.i1+1]/2,open:a.type,name:a.name});
  for(let j=0;j<19;j++)for(let i=0;i<5;i++)if(!inArea(i,j))fill(addBlock(i,j,j+1));
  for(let j=3;j<17;j+=2)for(let i=6;i<9;i++){const open=EAST_OPEN[key(i,j)]||null;const b=addBlock(i,j,j+2,{open});if(!open)fill(b)}

  /* ---- fixed points of interest: [kind, name, district, near x, near z, floors] – converts the nearest free building ---- */
  const P=[['home_start','Omas Bude','gosse',-90,-500,5],['pawnshop','Pfandhaus Kralle','gosse',-20,-460,4],['gunshop','Eisenwaren Bronko','gosse',90,-440,4],['kiosk','Späti 24','gosse',-150,-470,3],['garage','Schrauber-Ede Tuning','gosse',-190,-530,2],['gang_hq','Kartell-Lagerhaus','gosse',180,-580,2],['hospital','St. Varro Klinik','gosse',180,-420,7],
   ['clothing','Zweite Hand','gosse',20,-560,4],['clothing','Nadelstreif Couture','downtown',90,-95,6],['clothing','Boulevard Mode','altstadt',0,220,4],['bank','Kiezkasse Altstadt','altstadt',-90,160,4],['bank','Varro Zentralbank','downtown',10,420,9],['bank','Goldstrand Privatbank','strand',545,345,4],['police','Polizeipräsidium','downtown',180,350,8],['police','Wache Neon','neon',-110,40,4],
   ['cardealer','Autohaus Prestige','downtown',-190,90,3],['garage','Chrom & Oktan','downtown',-190,-20,2],['garage','Docks Customs','hafen',425,90,1],['gunshop','Hafen-Arsenal','hafen',470,220,1],['jewelry','Juwelier Kronberg','downtown',90,-30,7],['club','Club Elysium','neon',-90,-10,5],['casino','Casino Royal Varro','neon',-20,40,9],['estate','Immobilien Sternberg','downtown',180,60,12],
   ['penthouse','Varro Tower','downtown',20,95,58],['villa','Villa Falkenhorst','sonnenberg',660,-400,2],['warehouse','Depot 17','hafen',425,-20,1],['burger','Fettes Brötchen','gosse',-60,-400,2],['burger','Fettes Brötchen','strand',620,410,1],['burger','Fettes Brötchen','gartenstadt',540,40,2],['kiosk','Tanke Ost','gartenstadt',620,-150,1],['kiosk','Tanke Hafen','hafen',470,100,1],['gym','Eisenkeller','altstadt',180,180,3],['barber','Salon Klinge','altstadt',60,280,4],['office','Reederei Marlow','suedpier',-190,400,4],['hospital','Strandklinik','strand',450,345,5]];
  for(const [kind,name,d,x,z,fl] of P){let best=null,bd=1e9;for(const b of city.buildings){if(b.poi||b.district!==d)continue;const q=Math.hypot(b.x-x,b.z-z)-(b.w>15?8:0);if(q<bd){bd=q;best=b}}if(!best){console.warn('no lot for',name);continue}
    best.kind=kind;best.name=name;best.poi=kind;best.floors=fl;best.fh=['garage','warehouse','gang_hq','cardealer'].includes(kind)?5.2:3.6;(city.pois[kind]=city.pois[kind]||[]).push(best.id)}
  const NAMES={bar:['Zum Anker','Kneipe Molle','Schluckspecht','Bar Mitternacht','Die Kajüte'],restaurant:['Trattoria Lupo','Drachenwok','Grillhaus Adler','Bistro Vert'],cafe:['Café Kranz','Kaffeewerk','Zuckerguss'],club:['Pulsar','Club Voltage'],clothing:['Modehaus Lenz','Streetwear 77'],hotel:['Hotel Meridian','Hotel Passat','Grand Varro'],kiosk:['Kiosk Yilmaz','Büdchen'],pawnshop:['An & Verkauf'],barber:['Haarscharf'],casino_small:['Spielhalle Joker'],warehouse:['Lagerhaus'],workshop:['Werkstatt'],office:['Varro Versicherung','Helios AG','Nordbank','Kontor'],office_small:['Speditionsbüro']};
  for(const b of city.buildings){if(!b.name&&NAMES[b.kind])b.name=makeRng(b.seed).pick(NAMES[b.kind]);b.h=b.floors*b.fh;b.y=height(b.x,b.z);
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw);b.front=Math.abs(s)>.5?b.d:b.d; // depth along facing
    // for side rows (yaw ±90°) w runs along z: footprint in world axes:
    b.hx=Math.abs(s)>.5?b.d/2:b.w/2;b.hz=Math.abs(s)>.5?b.w/2:b.d/2;
    b.door={x:b.x+s*(b.d/2),z:b.z+c*(b.d/2),yaw:b.yaw,y:0};b.door.y=height(b.door.x+s*1.5,b.door.z+c*1.5)+CURB;b.y=b.door.y;b.enterable=true}
  // kerbside parking spots, along 2-lane roads
  for(const e of city.edges){if(e.lanes>1||e.bridge)continue;const A=city.nodes[e.a],B=city.nodes[e.b];for(const sd of [-1,1]){const n=Math.floor((e.len-32)/7.5);for(let k=0;k<n;k++){if(hash(e.id,k,sd+7)>.33)continue;const t=16+k*7.5+3;const x=e.axis==='x'?A.x+t:A.x+sd*(e.w/2-1.15),z=e.axis==='x'?A.z+sd*(e.w/2-1.15):A.z+t;city.parking.push({x,z,yaw:e.axis==='x'?(sd>0?Math.PI/2:-Math.PI/2):(sd>0?Math.PI:0)*1,edge:e.id})}}}
  /* ---- everything outside the old city is appended (outland.js); city.core keeps the old part for code that builds only that ---- */
  city.core={nodes:city.nodes.map(n=>({...n,edges:n.edges.slice()})),edges:city.edges.slice(),blocks:city.blocks,buildings:city.buildings.slice(),parking:city.parking.slice(),rect:CORE};
  extendCity(city);dressHouses(city);
  // where the new roads leave the old city: openings in quay walls, pavements and railings
  city.exits=[{side:'w',x0:-262,x1:-239,z0:-70,z1:-54},{side:'n',x0:38,x1:54,z0:-655,z1:-628},{side:'e',x0:693,x1:716,z0:-70,z1:-54},{side:'s',x0:130,x1:146,z0:566,z1:592}];
  /** name of a place outside the old city: sight, road, or district */
  city.spots=SPOTS;city.placeName=(x,z)=>{const q=city.nearestEdge(x,z);if(q.edge&&q.edge.pts&&q.dist<q.edge.w/2+(q.edge.sw||0)+3&&q.edge.name)return q.edge.name;let b=null;for(const s of SPOTS)if((!b||s.r<b.r)&&Math.hypot(x-s.x,z-s.z)<s.r)b=s;if(b)return b.name;return q.edge&&q.edge.pts&&q.dist<45?q.edge.name:DISTRICTS[districtAt(x,z)]?.name||''};
  city.inCore=inCore;Object.assign(city,roadApi(city));return city}

// Right-hand traffic. Lane centre for travelling edge e from node `from`; lane 0 = right-most.
function roadApi(city){const {nodes,edges}=city,NE=city.core.edges.length,Q={};
  const other=(e,n)=>e.a===n?e.b:e.a;
  const laneOffset=(e,lane=0)=>e.lanes===1?Math.min(1.9,e.w/4):e.w/2-2.2-lane*3.6;
  // point at distance t from the start node; returns {x,z,yaw}
  const lanePoint=(e,from,t,lane=0,out={})=>{const o=laneOffset(e,lane);if(e.pts){const f=e.a===from?1:-1;along(e,f>0?t:e.len-t,Q);const dx=Q.dx*f,dz=Q.dz*f;out.x=Q.x-dz*o;out.z=Q.z+dx*o;out.yaw=Math.atan2(dx,dz);return out}
    const A=nodes[from],B=nodes[other(e,from)];const dx=(B.x-A.x)/e.len,dz=(B.z-A.z)/e.len;out.x=A.x+dx*t-dz*o;out.z=A.z+dz*t+dx*o;out.yaw=Math.atan2(dx,dz);return out};
  /** any edge, straight or curved: point t metres from node a, `off` metres to the right of the direction a->b -> {x,z,yaw,dx,dz} */
  const edgePoint=(e,t,off=0,out={})=>{if(e.pts){along(e,t,Q);out.dx=Q.dx;out.dz=Q.dz;out.x=Q.x-Q.dz*off;out.z=Q.z+Q.dx*off}else{const A=nodes[e.a],B=nodes[e.b];out.dx=(B.x-A.x)/e.len;out.dz=(B.z-A.z)/e.len;out.x=A.x+out.dx*t-out.dz*off;out.z=A.z+out.dz*t+out.dx*off}out.yaw=Math.atan2(out.dx,out.dz);return out};
  /* the new roads lie in a grid of 120 m cells; the old ones are few enough for a plain loop */
  const GC=120,cells=new Map(),gk=(i,j)=>i*4096+j,box={x0:1e9,x1:-1e9,z0:1e9,z1:-1e9};for(const n of city.core.nodes){box.x0=Math.min(box.x0,n.x);box.x1=Math.max(box.x1,n.x);box.z0=Math.min(box.z0,n.z);box.z1=Math.max(box.z1,n.z)}
  for(let i=NE;i<edges.length;i++){const e=edges[i],p=e.pts;for(let k=0;k<e.cum.length-1;k++){const a=k*3,x0=Math.min(p[a],p[a+3]),x1=Math.max(p[a],p[a+3]),z0=Math.min(p[a+2],p[a+5]),z1=Math.max(p[a+2],p[a+5]);for(let u=Math.floor(x0/GC);u<=Math.floor(x1/GC);u++)for(let v=Math.floor(z0/GC);v<=Math.floor(z1/GC);v++){const c=gk(u,v);(cells.get(c)||cells.set(c,[]).get(c)).push(e,k)}}}
  const nearestNode=(x,z)=>{let b=null,d=1e9;for(const n of nodes){const q=(n.x-x)**2+(n.z-z)**2;if(q<d){d=q;b=n}}return b};
  const nearestEdge=(x,z)=>{let b=null,d=1e9,t=0;const bd=Math.hypot(Math.max(box.x0-x,0,x-box.x1),Math.max(box.z0-z,0,z-box.z1));
    const old=()=>{for(let i=0;i<NE;i++){const e=edges[i],A=nodes[e.a],B=nodes[e.b];const u=clamp(((x-A.x)*(B.x-A.x)+(z-A.z)*(B.z-A.z))/(e.len*e.len));const q=Math.hypot(A.x+(B.x-A.x)*u-x,A.z+(B.z-A.z)*u-z);if(q<d){d=q;b=e;t=u*e.len}}};
    if(bd<200)old();
    const ci=Math.floor(x/GC),cj=Math.floor(z/GC),fx=x-ci*GC,fz=z-cj*GC,m=Math.min(fx,GC-fx,fz,GC-fz);
    for(let r=0;r<48&&(r?m+(r-1)*GC:0)<d;r++)for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j+=(i===ci-r||i===ci+r||!r)?1:2*r){const l=cells.get(gk(i,j));if(l)for(let q=0;q<l.length;q+=2){const e=l[q],k=l[q+1],p=e.pts,a=k*3,dx=p[a+3]-p[a],dz=p[a+5]-p[a+2],u=clamp(((x-p[a])*dx+(z-p[a+2])*dz)/(dx*dx+dz*dz)),w=Math.hypot(p[a]+dx*u-x,p[a+2]+dz*u-z);if(w<d){d=w;b=e;t=e.cum[k]+(e.cum[k+1]-e.cum[k])*u}}}
    if(bd>=200&&bd<d)old();return{edge:b,dist:d,t}};
  const onRoad=(x,z)=>{const n=nearestEdge(x,z);return n.dist<=n.edge.w/2};
  // A* over nodes -> array of {x,z} centre-line points from start to goal (GPS)
  const path=(x0,z0,x1,z1)=>{const s=nearestEdge(x0,z0),g=nearestEdge(x1,z1);if(s.edge.pts||g.edge.pts)return far(s,g);const pt=q=>{const A=nodes[q.edge.a],B=nodes[q.edge.b],u=q.t/q.edge.len;return{x:A.x+(B.x-A.x)*u,z:A.z+(B.z-A.z)*u}};const S=pt(s),E=pt(g);if(s.edge===g.edge)return[S,E];
    const D=new Map(),prev=new Map(),open=new Set();const f=n=>Math.abs(nodes[n].x-E.x)+Math.abs(nodes[n].z-E.z);for(const n of [s.edge.a,s.edge.b]){D.set(n,Math.hypot(nodes[n].x-S.x,nodes[n].z-S.z));open.add(n)}
    let end=-1;while(open.size){let c=-1,m=1e9;for(const n of open){const q=D.get(n)+f(n);if(q<m){m=q;c=n}}open.delete(c);if(c===g.edge.a||c===g.edge.b){end=c;break}for(const ei of nodes[c].edges){if(ei>=NE)continue;const e=edges[ei],o=other(e,c),q=D.get(c)+e.len;if(q<(D.get(o)??1e9)){D.set(o,q);prev.set(o,c);open.add(o)}}}
    const r=[E];for(let c=end;c!==undefined&&c>=0;c=prev.get(c))r.unshift({x:nodes[c].x,z:nodes[c].z});r.unshift(S);return r};
  /* long routes: fastest way over all roads, binary heap; curved roads give all their points */
  const cost=e=>12/(e.spd||12),VM=12/23;
  const walk=(e,a,b,out)=>{if(!e.pts){out.push(edgePoint(e,b));return}const c=e.cum;if(a<b){for(let i=0;i<c.length;i++)if(c[i]>a+1&&c[i]<b-1)out.push({x:e.pts[i*3],z:e.pts[i*3+2]})}else for(let i=c.length-1;i>=0;i--)if(c[i]<a-1&&c[i]>b+1)out.push({x:e.pts[i*3],z:e.pts[i*3+2]});out.push(edgePoint(e,b))};
  const far=(s,g)=>{const out=[edgePoint(s.edge,s.t)];if(s.edge===g.edge){walk(s.edge,s.t,g.t,out);return out}
    const n=nodes.length,D=new Float64Array(n).fill(1e12),via=new Int32Array(n).fill(-1),done=new Uint8Array(n),E=edgePoint(g.edge,g.t),hp=[],hv=[];const h=i=>Math.hypot(nodes[i].x-E.x,nodes[i].z-E.z)*VM;
    const push=(v,i)=>{let k=hp.length;hp.push(v);hv.push(i);while(k){const p=k-1>>1;if(hp[p]<=v)break;hp[k]=hp[p];hv[k]=hv[p];k=p}hp[k]=v;hv[k]=i},pop=()=>{const r=hv[0],v=hp.pop(),i=hv.pop(),m=hp.length;if(m){let k=0;for(;;){let c=2*k+1;if(c>=m)break;if(c+1<m&&hp[c+1]<hp[c])c++;if(hp[c]>=v)break;hp[k]=hp[c];hv[k]=hv[c];k=c}hp[k]=v;hv[k]=i}return r};
    const cs=cost(s.edge),cg=cost(g.edge);D[s.edge.a]=s.t*cs;D[s.edge.b]=(s.edge.len-s.t)*cs;push(D[s.edge.a]+h(s.edge.a),s.edge.a);push(D[s.edge.b]+h(s.edge.b),s.edge.b);let best=1e12,end=-1;
    while(hp.length){const v=hp[0],c=pop();if(done[c])continue;if(v>=best)break;done[c]=1;for(const[q,l]of[[g.edge.a,g.t],[g.edge.b,g.edge.len-g.t]])if(c===q&&D[c]+l*cg<best){best=D[c]+l*cg;end=c}
      for(const i of nodes[c].edges){const e=edges[i],o=e.a===c?e.b:e.a,q=D[c]+e.len*cost(e);if(q<D[o]){D[o]=q;via[o]=i;push(q+h(o),o)}}}
    if(end<0)return[out[0],E];const chain=[];for(let c=end;via[c]>=0;){const e=edges[via[c]];chain.unshift([e,c]);c=other(e,c)}
    const first=chain.length?other(chain[0][0],chain[0][1]):end;walk(s.edge,s.t,first===s.edge.a?0:s.edge.len,out);for(const[e,to]of chain)walk(e,to===e.b?0:e.len,to===e.b?e.len:0,out);walk(g.edge,end===g.edge.a?0:g.edge.len,g.t,out);return out};
  // traffic light: 'g'|'y'|'r' for traffic travelling along axis ('x'|'z') at node n, world time t seconds. 24 s cycle, offset per node. New crossings know the phase of every arm (n.sg[edge id]).
  const signal=(n,axis,t,e)=>{if(!n.signal)return'g';if(n.sg&&e)axis=n.sg[e.id]||axis;const p=(t+n.id*5)%24,q=axis==='x'?p:(p+12)%24;return q<9?'g':q<11?'y':'r'};
  // random point on a sidewalk within [rmin,rmax] of (x,z): {x,z,edge,side}
  const sidewalkNear=(x,z,rmin,rmax,rng=Math.random)=>{for(let k=0;k<24;k++){const a=rng()*Math.PI*2,r=rmin+(rmax-rmin)*rng(),px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;const q=nearestEdge(px,pz),e=q.edge,A=nodes[e.a];const sd=rng()<.5?-1:1,o=e.w/2+SIDEWALK*.55;let X,Z,t;
      if(e.pts){if(!e.sw)continue;t=clamp(q.t,e.cut[0]+3,e.len-e.cut[1]-3);edgePoint(e,t,sd*o,Q2);X=Q2.x;Z=Q2.z}else{t=clamp(q.t,12,e.len-12);X=e.axis==='x'?A.x+t:A.x+sd*o;Z=e.axis==='x'?A.z+sd*o:A.z+t}const d=Math.hypot(X-x,Z-z);if(d>=rmin*.8&&d<=rmax*1.2)return{x:X,z:Z,edge:e,side:sd,t}}return null},Q2={};
  // which pavement: side of point (x,z) on the edge of a nearestEdge result; same sign convention as sidewalkNear
  const sideOf=(q,x,z)=>{const e=q.edge;if(e.pts){edgePoint(e,q.t,0,Q2);return(x-Q2.x)*-Q2.dz+(z-Q2.z)*Q2.dx>=0?1:-1}const A=nodes[e.a];return(e.axis==='x'?z-A.z:x-A.x)>=0?1:-1};
  /** point o metres beside the centre line on `side`: yaw = driving direction on that side, face = looking at the road */
  const sidePoint=(e,t,side,o,out={})=>{const f=e.pts||e.axis==='x'?side:-side;edgePoint(e,t,f*o,out);out.face=Math.atan2(f*out.dz,-f*out.dx);if(f<0)out.yaw=Math.atan2(-out.dx,-out.dz);return out};
  // distance from node n to the mouth of edge e: the crossing area ends there
  const mouth=(n,e)=>e.cut?e.cut[e.a===n.id?0:1]:e.axis==='x'?n.hw:n.hd;
  return{other,laneOffset,lanePoint,edgePoint,sideOf,sidePoint,mouth,nearestNode,nearestEdge,onRoad,path,signal,sidewalkNear}}
