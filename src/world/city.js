// Port Varro – deterministic city DATA (no meshes). Single source of truth for roads, blocks, lots, POIs, heights.
import {makeRng,smooth,clamp,hash} from '../core/util.js';
export const XS=[-480,-370,-260,-155,-50,55,160,270,375,480], ZS=[-480,-370,-260,-155,-50,55,160,270,375,470];
const WX=[16,12,12,18,14,14,18,12,12,16], WZ=[16,12,12,18,14,14,18,12,12,16];   // carriageway width per grid line (18/16 = 4 lanes, else 2)
export const SIDEWALK=3.6, CURB=.14, SEA=-1.2, HALF=480;
export const DISTRICTS={gosse:{name:'Die Gosse',mood:'slum'},altstadt:{name:'Altstadt',mood:'old'},sonnenberg:{name:'Sonnenberg',mood:'villa'},hafen:{name:'Freihafen',mood:'industrial'},downtown:{name:'Varro City',mood:'towers'},gartenstadt:{name:'Gartenstadt',mood:'suburb'},suedpier:{name:'Südpier',mood:'harbour'},strand:{name:'Goldstrand',mood:'beach'},neon:{name:'Neonviertel',mood:'nightlife'}};
// district by block index (col i: XS[i]..XS[i+1], row j)
export function districtOf(i,j){if(i<=2)return j<=3?'gosse':j<=6?'hafen':'suedpier';if(i<=5)return j<=1?'altstadt':j<=5?'downtown':'strand';return j<=2?'sonnenberg':j<=5?'gartenstadt':j===6?'neon':'strand'}
export function districtAt(x,z){let i=0,j=0;while(i<8&&x>XS[i+1])i++;while(j<8&&z>ZS[j+1])j++;return districtOf(i,j)}
const OPEN={ '4,3':'park','4,4':'park','0,8':'lot','7,8':'pier' };       // blocks without buildings
const CUT=new Set(['h4:4']);                                             // removed road: row line 4 between col 4 and 5 (Volkspark spans 2 blocks)
// Terrain: flat city, Sonnenberg hill NE, coast falling into the sea all around, wide beach in the south.
export function height(x,z){let h=0;const hx=smooth(170,430,x),hz=smooth(-150,-420,z);h+=26*hx*hz;
  const n=Math.sin(x*.021)*6+Math.sin(z*.017+1.3)*6;const south=smooth(470+22,470+120,z+n*.4)*7,north=smooth(-500,-560,z+n)*(8+h),west=smooth(-500,-522,x)*8,east=smooth(500,565,x+n)*(8+h);
  return h-Math.max(south,north,west,east)}
export const isWater=(x,z)=>height(x,z)<SEA;

export function buildCity(){
  const R=makeRng(20270),city={XS,ZS,WX,WZ,SEA,nodes:[],edges:[],blocks:[],buildings:[],pois:{},parking:[],height,districtAt};
  const N=(i,j)=>i*10+j;
  for(let i=0;i<10;i++)for(let j=0;j<10;j++)city.nodes.push({id:N(i,j),i,j,x:XS[i],z:ZS[j],edges:[],hw:WX[i]/2,hd:WZ[j]/2});
  const edge=(a,b,w,axis)=>{const A=city.nodes[a],B=city.nodes[b],e={id:city.edges.length,a,b,w,axis,lanes:w>=16?2:1,len:Math.hypot(A.x-B.x,A.z-B.z)};city.edges.push(e);A.edges.push(e.id);B.edges.push(e.id)};
  for(let i=0;i<10;i++)for(let j=0;j<10;j++){if(i<9&&!CUT.has('h'+j+':'+i))edge(N(i,j),N(i+1,j),WZ[j],'x');if(j<9)edge(N(i,j),N(i,j+1),WX[i],'z')}
  for(const n of city.nodes)n.signal=n.edges.length>=3&&(WX[n.i]>=16||WZ[n.j]>=16||(n.i>=3&&n.i<=6));

  /* ---- blocks, lots, buildings ---- */
  const STY={gosse:{f:[2,5],lot:[13,19],dep:[12,17],gap:[1,5]},altstadt:{f:[3,5],lot:[11,16],dep:[13,18],gap:[0,0]},sonnenberg:{f:[2,2],lot:[24,32],dep:[15,20],gap:[8,12],set:9},hafen:{f:[1,2],lot:[26,38],dep:[22,30],gap:[5,9],set:3},downtown:{f:[8,30],lot:[24,34],dep:[24,30],gap:[1,4],set:2},gartenstadt:{f:[1,2],lot:[15,20],dep:[11,14],gap:[5,8],set:6},suedpier:{f:[1,3],lot:[18,28],dep:[16,24],gap:[3,7],set:1},strand:{f:[3,9],lot:[18,28],dep:[16,20],gap:[4,8],set:3},neon:{f:[2,7],lot:[15,24],dep:[16,22],gap:[0,2],set:.5}};
  const KIND={gosse:['apartment','apartment','apartment','apartment_poor','pawnshop','kiosk','bar','apartment_poor'],altstadt:['apartment','bar','restaurant','clothing','apartment','cafe','barber'],sonnenberg:['villa'],hafen:['warehouse','warehouse','workshop','office_small'],downtown:['office','office','hotel','apartment_lux','office','restaurant'],gartenstadt:['house'],suedpier:['warehouse','bar','workshop','restaurant'],strand:['hotel','apartment_lux','restaurant','apartment','cafe'],neon:['club','bar','casino_small','restaurant','clothing','hotel']};
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){const d=districtOf(i,j),open=OPEN[i+','+j]||null;
    const b={i,j,id:i*9+j,district:d,open,x0:XS[i]+WX[i]/2,x1:XS[i+1]-WX[i+1]/2,z0:ZS[j]+WZ[j]/2,z1:ZS[j+1]-WZ[j+1]/2,lots:[]};
    if(i===4&&j===3)b.z1=ZS[4];if(i===4&&j===4)b.z0=ZS[4];city.blocks.push(b);if(open)continue;
    const S=STY[d],set=(S.set||0)+SIDEWALK+.3,ix0=b.x0+set,ix1=b.x1-set,iz0=b.z0+set,iz1=b.z1-set;
    // four frontages: S side(+z) N side(-z) full width, W/E sides between them. yaw = direction the door faces
    const row=(a0,a1,side)=>{let p=a0;while(p<a1-9){let w=R.range(...S.lot);if(a1-(p+w)<11)w=a1-p;w=Math.min(w,a1-p);const dep=R.range(...S.dep);const gap=Math.min(R.range(...S.gap),Math.max(0,w-10));const bw=w-gap;const c=p+bw/2+gap/2;
        let x,z,ww=bw,dd=dep,yaw;if(side==='n'){x=c;z=iz0+dep/2;yaw=Math.PI}else if(side==='s'){x=c;z=iz1-dep/2;yaw=0}else if(side==='w'){x=ix0+dep/2;z=c;yaw=-Math.PI/2}else{x=ix1-dep/2;z=c;yaw=Math.PI/2}
        const tall=d==='downtown'?Math.round(R.range(S.f[0],S.f[1])*(1-Math.min(.6,Math.hypot(x-0,z-0)/420))):R.int(...S.f);
        const B={id:city.buildings.length,block:b.id,district:d,x,z,w:ww,d:dd,yaw,floors:Math.max(1,tall),kind:R.pick(KIND[d]),seed:R.int(1,1e9),name:null,poi:null};
        B.fh=B.kind==='warehouse'||B.kind==='workshop'?6.2:3.3;b.lots.push(B);city.buildings.push(B);p+=w}};
    row(ix0,ix1,'n');row(ix0,ix1,'s');const m=S.dep[1]+3;if(iz1-iz0>2*m+12){row(iz0+m,iz1-m,'w');row(iz0+m,iz1-m,'e')}}

  /* ---- fixed points of interest: [kind, name, district, near x, near z, floors] – converts the nearest free building ---- */
  const P=[['home_start','Omas Bude','gosse',-315,-315,3],['pawnshop','Pfandhaus Kralle','gosse',-260,-370,2],['gunshop','Eisenwaren Bronko','gosse',-155,-260,2],['kiosk','Späti 24','gosse',-370,-260,1],['garage','Schrauber-Ede Tuning','gosse',-370,-155,1],['gang_hq','Kartell-Lagerhaus','gosse',-480,-370,2],['hospital','St. Varro Klinik','gosse',-155,-155,5],
   ['clothing','Zweite Hand','gosse',-260,-155,2],['clothing','Nadelstreif Couture','downtown',55,-155,3],['clothing','Boulevard Mode','altstadt',55,-370,3],['bank','Sparkasse Altstadt','altstadt',-50,-370,2],['bank','Varro Zentralbank','downtown',55,55,9],['bank','Goldstrand Privatbank','strand',160,270,4],['police','Polizeipräsidium','downtown',-155,55,6],['police','Wache Neon','neon',375,160,2],
   ['cardealer','Autohaus Prestige','downtown',160,-50,2],['garage','Chrom & Oktan','neon',270,270,1],['garage','Docks Customs','hafen',-260,55,1],['gunshop','Hafen-Arsenal','hafen',-370,55,1],['jewelry','Juwelier Kronberg','downtown',-50,160,3],['club','Club Elysium','neon',375,270,3],['casino','Casino Royal Varro','neon',480,270,4],['estate','Immobilien Sternberg','downtown',55,-50,6],
   ['penthouse','Varro Tower','downtown',-50,55,34],['villa','Villa Falkenhorst','sonnenberg',375,-370,2],['warehouse','Depot 17','hafen',-480,160,1],['burger','Fettes Brötchen','gosse',-155,-370,1],['burger','Fettes Brötchen','strand',55,375,1],['burger','Fettes Brötchen','gartenstadt',375,55,1],['kiosk','Tanke Ost','gartenstadt',270,-50,1],['kiosk','Tanke Hafen','hafen',-260,160,1],['gym','Eisenkeller','hafen',-155,160,2],['barber','Salon Klinge','altstadt',-50,-260,2],['office','Reederei Marlow','suedpier',-370,375,3],['hospital','Strandklinik','strand',160,375,3]];
  for(const [kind,name,d,x,z,fl] of P){let best=null,bd=1e9;for(const b of city.buildings){if(b.poi||b.district!==d)continue;const q=Math.hypot(b.x-x,b.z-z)-(b.w>15?8:0);if(q<bd){bd=q;best=b}}if(!best){console.warn('no lot for',name);continue}
    best.kind=kind;best.name=name;best.poi=kind;best.floors=fl;best.fh=['garage','warehouse','gang_hq','cardealer'].includes(kind)?5.2:3.6;(city.pois[kind]=city.pois[kind]||[]).push(best.id)}
  const NAMES={bar:['Zum Anker','Kneipe Molle','Schluckspecht','Bar Mitternacht','Die Kajüte'],restaurant:['Trattoria Lupo','Drachenwok','Grillhaus Adler','Bistro Vert'],cafe:['Café Kranz','Kaffeewerk','Zuckerguss'],club:['Pulsar','Club Voltage'],clothing:['Modehaus Lenz','Streetwear 77'],hotel:['Hotel Meridian','Hotel Passat','Grand Varro'],kiosk:['Kiosk Yilmaz','Büdchen'],pawnshop:['An & Verkauf'],barber:['Haarscharf'],casino_small:['Spielhalle Joker'],warehouse:['Lagerhaus'],workshop:['Werkstatt'],office:['Varro Versicherung','Helios AG','Nordbank','Kontor'],office_small:['Speditionsbüro']};
  for(const b of city.buildings){if(!b.name&&NAMES[b.kind])b.name=makeRng(b.seed).pick(NAMES[b.kind]);b.h=b.floors*b.fh;b.y=height(b.x,b.z);
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw);b.front=Math.abs(s)>.5?b.d:b.d; // depth along facing
    // for side rows (yaw ±90°) w runs along z: footprint in world axes:
    b.hx=Math.abs(s)>.5?b.d/2:b.w/2;b.hz=Math.abs(s)>.5?b.w/2:b.d/2;
    b.door={x:b.x+s*(b.d/2),z:b.z+c*(b.d/2),yaw:b.yaw,y:0};b.door.y=height(b.door.x+s*1.5,b.door.z+c*1.5)+CURB;b.y=b.door.y;b.enterable=true}
  // kerbside parking spots, along 2-lane roads
  for(const e of city.edges){if(e.lanes>1)continue;const A=city.nodes[e.a],B=city.nodes[e.b];for(const sd of [-1,1]){const n=Math.floor((e.len-40)/7.5);for(let k=0;k<n;k++){if(hash(e.id,k,sd+7)>.33)continue;const t=20+k*7.5+3;const x=e.axis==='x'?A.x+t:A.x+sd*(e.w/2-1.15),z=e.axis==='x'?A.z+sd*(e.w/2-1.15):A.z+t;city.parking.push({x,z,yaw:e.axis==='x'?(sd>0?Math.PI/2:-Math.PI/2):(sd>0?Math.PI:0)*1,edge:e.id})}}}
  Object.assign(city,roadApi(city));return city}

// Right-hand traffic. Lane centre for travelling edge e from node `from`; lane 0 = right-most.
function roadApi(city){const {nodes,edges}=city;
  const other=(e,n)=>e.a===n?e.b:e.a;
  const laneOffset=(e,lane=0)=>e.lanes===1?Math.min(1.9,e.w/4):e.w/2-2.2-lane*3.6;
  // point at distance t from the start node; returns {x,z,yaw}
  const lanePoint=(e,from,t,lane=0,out={})=>{const A=nodes[from],B=nodes[other(e,from)];const dx=(B.x-A.x)/e.len,dz=(B.z-A.z)/e.len,o=laneOffset(e,lane);out.x=A.x+dx*t-dz*o;out.z=A.z+dz*t+dx*o;out.yaw=Math.atan2(dx,dz);return out};
  const nearestNode=(x,z)=>{let b=null,d=1e9;for(const n of nodes){const q=(n.x-x)**2+(n.z-z)**2;if(q<d){d=q;b=n}}return b};
  const nearestEdge=(x,z)=>{let b=null,d=1e9,t=0;for(const e of edges){const A=nodes[e.a],B=nodes[e.b];const u=clamp(((x-A.x)*(B.x-A.x)+(z-A.z)*(B.z-A.z))/(e.len*e.len));const q=Math.hypot(A.x+(B.x-A.x)*u-x,A.z+(B.z-A.z)*u-z);if(q<d){d=q;b=e;t=u*e.len}}return{edge:b,dist:d,t}};
  const onRoad=(x,z)=>{const n=nearestEdge(x,z);return n.dist<=n.edge.w/2};
  // A* over nodes -> array of {x,z} centre-line points from start to goal (GPS)
  const path=(x0,z0,x1,z1)=>{const s=nearestEdge(x0,z0),g=nearestEdge(x1,z1);const pt=q=>{const A=nodes[q.edge.a],B=nodes[q.edge.b],u=q.t/q.edge.len;return{x:A.x+(B.x-A.x)*u,z:A.z+(B.z-A.z)*u}};const S=pt(s),E=pt(g);if(s.edge===g.edge)return[S,E];
    const D=new Map(),prev=new Map(),open=new Set();const f=n=>Math.abs(nodes[n].x-E.x)+Math.abs(nodes[n].z-E.z);for(const n of [s.edge.a,s.edge.b]){D.set(n,Math.hypot(nodes[n].x-S.x,nodes[n].z-S.z));open.add(n)}
    let end=-1;while(open.size){let c=-1,m=1e9;for(const n of open){const q=D.get(n)+f(n);if(q<m){m=q;c=n}}open.delete(c);if(c===g.edge.a||c===g.edge.b){end=c;break}for(const ei of nodes[c].edges){const e=edges[ei],o=other(e,c),q=D.get(c)+e.len;if(q<(D.get(o)??1e9)){D.set(o,q);prev.set(o,c);open.add(o)}}}
    const r=[E];for(let c=end;c!==undefined&&c>=0;c=prev.get(c))r.unshift({x:nodes[c].x,z:nodes[c].z});r.unshift(S);return r};
  // traffic light: 'g'|'y'|'r' for traffic travelling along axis ('x'|'z') at node n, world time t seconds. 24 s cycle, offset per node.
  const signal=(n,axis,t)=>{if(!n.signal)return'g';const p=(t+n.id*5)%24,q=axis==='x'?p:(p+12)%24;return q<9?'g':q<11?'y':'r'};
  // random point on a sidewalk within [rmin,rmax] of (x,z): {x,z,edge,side}
  const sidewalkNear=(x,z,rmin,rmax,rng=Math.random)=>{for(let k=0;k<24;k++){const a=rng()*Math.PI*2,r=rmin+(rmax-rmin)*rng(),px=clamp(x+Math.sin(a)*r,-486,486),pz=clamp(z+Math.cos(a)*r,-486,476);const q=nearestEdge(px,pz),e=q.edge,A=nodes[e.a];const t=clamp(q.t,12,e.len-12),sd=rng()<.5?-1:1,o=e.w/2+SIDEWALK*.55;const X=e.axis==='x'?A.x+t:A.x+sd*o,Z=e.axis==='x'?A.z+sd*o:A.z+t;const d=Math.hypot(X-x,Z-z);if(d>=rmin*.8&&d<=rmax*1.2)return{x:X,z:Z,edge:e,side:sd,t}}return null};
  return{other,laneOffset,lanePoint,nearestNode,nearestEdge,onRoad,path,signal,sidewalkNear}}
