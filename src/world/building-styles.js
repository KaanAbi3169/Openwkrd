// Architecture: turns one city.js building into a spec (deterministic), then into base geometry (massing, always drawn)
// and detail geometry (fire escapes, cornices, balconies …, only near the camera).
import {makeRng} from '../core/util.js';import {W,F,T} from './building-mat.js';import {rgb} from './building-geo.js';import {fascia,awning,wear} from './facade-fit.js';
import {balcony,balconyStyle,bay,bush,cornerTower,deck,dish,dormer,flag,mansard,parapet,plant,quoins,roofLine,skylight,stairHouse,villaDrive,waterTank} from './building-parts.js';
/** picture of assets/rooms.webp behind the shop windows, +1 */
const ROOM={clothing:1,cafe:2,bar:2,restaurant:2,burger:2,club:2,casino_small:2,kiosk:3,pawnshop:4,jewelry:4,gunshop:4,barber:5,office:12,office_small:12,hotel:12,bank:12,casino:12,police:12,hospital:12,penthouse:12,estate:11,gym:12};
/** room picture seen through the glass door */
export const doorPicture=b=>ROOM[b.kind]?ROOM[b.kind]-1:b.seed%6;
const H=Math.PI/2,{round,max,min,abs,floor,sin,cos,PI}=Math;
export const DOORS={home:{w:1.25,h:2.3,n:1,lay:F.dHome,slide:false},apt:{w:1.6,h:2.45,n:1,lay:F.dApt,slide:false},glass:{w:2.6,h:2.5,n:2,lay:F.dGlass,slide:true},steel:{w:1.35,h:2.4,n:1,lay:F.dSteel,slide:false},villa:{w:2.2,h:2.7,n:2,lay:F.dHome,slide:false}};
const SHOP=new Set(['pawnshop','kiosk','bar','restaurant','clothing','cafe','barber','gunshop','casino_small','club','burger','jewelry','gym','hotel','bank','casino','estate','cardealer','police','hospital','penthouse','office','office_small']);
const HOME=new Set(['apartment','apartment_poor','house','home_start','villa']);
const AWN=['#7d3029','#36523f','#2f4358','#8f7040','#573241','#3a3a3e'],NEON=['#ff2f7d','#22d3ff','#ffb21a','#a24dff','#2bff9a','#ff5a2a'];
/** gap to the next building on each side (0 front,1 right,2 back,3 left) and its height */
export function neighbours(city){const by=new Map();for(const b of city.core.buildings){(by.get(b.block)||by.set(b.block,[]).get(b.block)).push(b)}
  for(const b of city.core.buildings){b._nb=[0,1,2,3].map(k=>{const a=b.yaw+k*H,nx=round(sin(a)),nz=round(cos(a)),ex=nx?b.hx:b.hz,wx=nx?b.hz:b.hx;let g=99,h=0;for(const o of by.get(b.block)){if(o===b)continue;const dx=o.x-b.x,dz=o.z-b.z,al=dx*nx+dz*nz,la=abs(dx*nz)+abs(dz*nx),oe=nx?o.hx:o.hz,ow=nx?o.hz:o.hx;if(al<=0||la>wx+ow-.5)continue;const q=al-ex-oe;if(q<g-.1){g=q;h=o.h}else if(q<g+.1)h=min(h,o.h)}return{g:max(0,g),h}})}}
export function makeSpec(b){
  const R=makeRng(b.seed^0x5bd1),k=b.kind,d=b.look||b.district,s={R:b.seed,kind:k,shop:SHOP.has(k),home:HOME.has(k),h:b.h,fh:b.fh,w:b.w,d:b.d,trim:'#cfc6b4',roofC:'#8a8782',bay:2.8,alt:0,vols:[],fire:false,crown:'cornice'};
  s.det=b._nb[1].g>1.8&&b._nb[3].g>1.8;s.awn=R.pick(AWN);s.neon=R.pick(NEON);s.neon2=R.pick(NEON);
  const poi={penthouse:'varro',casino:'casino',police:'police',hospital:'hospital',cardealer:'cars',burger:'burger',club:'club'}[k];
  const wareK=['warehouse','workshop','gang_hq','garage'].includes(k);
  let st;
  if(poi)st=poi;else if(k==='bank'&&/Zentral/.test(b.name))st='cbank';else if(k==='bank')st='bank';else if(k==='villa')st='villa';else if(wareK)st='ware';
  else if(k==='kiosk'&&/Tanke/.test(b.name||''))st='tanke';
  else if(d==='neon')st='times';else if(d==='downtown'||b.floors>10)st=b.floors<8?'loft':'tower';else if(d==='gosse')st='tene';else if(d==='altstadt')st='loft';else if(d==='gartenstadt')st=s.det&&b.floors<3?'house':'brown';else if(d==='strand')st='deco';else if(d==='hafen'||d==='suedpier')st='brickw';else st='tene';
  s.st=st;s.door=st==='villa'?'villa':wareK?'steel':k==='home_start'||k==='house'?'home':k==='apartment'||k==='apartment_poor'?'apt':k==='gang_hq'?'steel':'glass';
  if(k==='bar'&&d!=='neon')s.door='apt';
  s.doorC=R.pick(['#2f4a3a','#6b2a22','#28405c','#3a2a20','#7a5a2c','#1f2326']);
  // ground floor window layer
  s.g=s.shop?{pawnshop:F.kiosk,kiosk:F.kiosk,gunshop:F.kiosk,clothing:F.shop2,jewelry:F.shop2,hotel:F.lobby,office:F.lobby,estate:F.shop2,penthouse:F.lobby,bank:F.bars,casino_small:F.shop,club:F.shop}[k]||F.shop:F.low;s.gAlt=0;s.gBay=3.4;s.fasc=s.shop?R.pick(['#4a5058','#7a4238','#3f6b5e','#4a5680','#8a6c48','#5c2f33','#c4b795','#2f4a6b']):null;
  if(st==='tene'){s.wal=R.pick([W.brick,W.brick,W.old,W.old,W.patch,W.crumble,W.pale]);s.col=s.wal===W.brick?R.pick(['#c9a294','#b98f82','#a88278']):s.wal===W.old?R.pick(['#bda59a','#a88f86','#9a8a86']):s.wal===W.crumble?R.pick(['#c2b08c','#a9b0a0','#b99a86','#a7a29a']):R.pick(['#c8bcae','#b8a590','#a99c96']);s.trim=R.pick(['#8e8473','#6d4a3c','#55604f','#7c776e','#b5a88f']);s.win=F.slum;s.alt=1;s.bay=2.6;s.fire=R.chance(.8);s.gAlt=s.shop?4:0;if(k==='home_start'){s.wal=W.crumble;s.col='#c9b98d';s.trim='#6f8c63';s.doorC='#4d7a4a';s.fire=true}}
  if(st==='loft'){s.cast=R.chance(.45);if(s.cast){s.wal=R.pick([W.stucco,W.stucco,W.ashlar]);s.col=R.pick(['#e6dfcf','#d9d3c4','#c8cdc6','#d8c4a6','#b9c2c8','#cfa892','#8f9d94']);s.trim=s.col;s.win=R.pick([F.arch,F.tall]);s.bay=2.5}else{s.wal=R.pick([W.brick,W.brick,W.pale,W.old]);s.col=R.pick(['#c4a496','#b48d7e','#cbb9ab','#a87f72']);s.trim=R.pick(['#d8ceb8','#b9ab92','#6e7a6c','#8d4f3e']);s.win=F.tall;s.alt=2;s.bay=2.7;s.fire=R.chance(.4)}if(!s.shop)s.g=F.tall;else if(s.g===F.shop&&R.chance(.6)){s.g=F.arcade;s.gBay=3}}
  if(st==='brown'){s.wal=R.pick([W.ashlar,W.stucco,W.brick,W.ashlar,W.pale]);s.col=s.wal===W.brick?R.pick(['#b98f82','#a87a6c']):R.pick(['#8a5a44','#7a4c3a','#9a6a50','#a88468','#6e473a','#b89a7c','#8d6a5c']);s.trim=s.wal===W.brick?'#d8ceb8':s.col;s.win=F.tall;s.bay=2.5;s.bow=!s.shop&&b.w>7.5&&R.chance(.6);s.bowSide=R.chance(.5)?-1:1;s.stoop=!s.shop;if(!s.shop)s.g=F.tall;s.doorC=R.pick(['#26392e','#5e1f1a','#1f2d45','#1c1c1e','#6b4a26'])}
  if(st==='house'){s.wal=R.pick([W.clap,W.clap,W.pale,W.brick]);s.col=R.pick(['#e8e4d8','#c9d6d8','#e2d3ac','#b8c7b0','#d9b8a4','#a9b7c9']);if(s.wal===W.brick)s.col='#c9a294';s.trim='#f2efe6';s.win=F.house;s.g=F.house;s.bay=3;s.roof='gable';s.tile=R.pick([W.tile,W.slate,W.slate]);s.garage=b.w>11.5}
  if(st==='villa'){s.classic=R.chance(.5)||/Falken/.test(b.name||'');s.wal=W.stucco;s.col=s.classic?R.pick(['#f1e6d0','#ead9b8','#f0e9dd','#e8cdb0']):R.pick(['#f2f1ec','#e9e6df','#dcdedd']);s.trim='#f7f3e8';s.win=s.classic?F.villa:F.pan;s.g=s.win;s.bay=s.classic?3:3.8;s.tile=W.tile}
  if(st==='brickw'){s.wal=R.pick([W.brick,W.old,W.pale,W.conc]);s.col=R.pick(['#b08a7c','#a5948a','#b9a598']);s.trim='#6b6a66';s.win=F.grid;s.bay=3.6;if(!s.shop)s.g=F.grid;s.fire=R.chance(.3)}
  if(st==='ware'){s.wal=d==='gosse'||R.chance(.6)&&k!=='garage'?R.pick([W.old,W.brick,W.pale]):R.pick([W.corr,W.corr,W.rust]);s.col=s.wal>=W.corr?R.pick(['#8fa3ad','#b7b3a6','#a35c44','#6f8a7c','#c2a970']):R.pick(['#b08a7c','#a5948a','#b9a598']);s.trim='#5c6063';s.win=F.high;s.g=k==='workshop'?F.work:F.dock;s.bay=4.6;s.gBay=4.6;s.crown='para';s.lowGable=s.det;if(k==='garage'){s.g=F.shutter;s.col=['#c9ced2','#d9a03c','#7f8f9c'][b.seed%3];s.gBay=4.4}}
  if(st==='deco'){s.wal=W.stucco;s.col=R.pick(['#f2c9b8','#bfe0d6','#f5e4b8','#cfd9ee','#f0eee6','#f3b9b0','#b9dce6']);s.trim=R.pick(['#ffffff','#f28f7c','#3fa3a0','#f7e08a']);s.win=F.deco;s.bay=3.2;s.alt=0;s.crown='step';if(!s.shop)s.g=F.balc;}
  if(st==='tower'||st==='times'){const res=/apartment|restaurant/.test(k);s.tv=st==='times'?R.pick(['grid','ribbon','glass','lime']):res?R.pick(['pre','pre','lime','resi','grid']):k==='hotel'?R.pick(['lime','grid','bronze','pre']):R.pick(['glass','glass','bronze','ribbon','lime','lime','grid']);if(b.floors<18&&st==='tower'&&R.chance(.6))s.tv='pre';
    const V={pre:[F.tall,R.pick([W.brick,W.pale,W.ashlar]),['#c4a89a','#cdbba6','#b99c8c','#d8ccb6'],2.7],lime:[F.grid,W.ashlar,['#d9cdb4','#cfc4ae','#c4b596','#dcd6c8'],2.9],resi:[F.resi,W.panel,['#c9ccca','#b9aea0','#e0dcd2'],4],grid:[F.grid,W.panel,['#cfccc4','#b8b4ac','#9ea3a6','#7d7f82'],3.2],ribbon:[F.ribbon,W.conc,['#c6c2b8','#a79f93','#8b9096','#d8d4ca'],3.6],glass:[F.glass,W.plain,['#8fa7b3'],3.2],bronze:[F.fins,W.plain,['#8a7355'],3.2]}[s.tv];
    s.win=V[0];s.wal=V[1];s.col=R.pick(V[2]);s.bay=V[3];s.trim=s.tv==='glass'?'#9fb0b8':s.tv==='bronze'?'#a98d66':s.col;s.roofC='#77787a';s.crown='para';s.spire=b.floors>24&&R.chance(.6);s.gBay=3.6;if(!s.shop)s.g=F.lobby;if(s.tv==='pre'){s.crown='cornice';s.alt=0;if(s.wal!==W.ashlar&&b.floors>5){s.stone=b.floors>14?3:2;s.stoneC=R.pick(['#d9d1bf','#cfc5b0','#c9c4b8'])}}}
  if(st==='times')s.dark=true;
  if(st==='police'){s.wal=W.brick;s.col='#b98f82';s.win=F.tall;s.g=F.bars;s.gcol='#d9d1bf';s.gwal=W.ashlar;s.gBay=3.1;s.bay=2.8;s.trim='#dcd4c2';s.crown='cornice'}
  if(st==='hospital'){s.wal=W.stucco;s.col='#eef1ef';s.win=F.hosp;s.g=F.lobby;s.bay=3.4;s.trim='#2f8f9d';s.crown='para'}
  if(st==='cars'){s.wal=W.facade;s.col='#e9ecee';s.win=F.glass;s.g=F.lobby;s.bay=3.4;s.gBay=4;s.trim='#f4f6f7';s.crown='para'}
  if(st==='burger'){s.wal=W.mosaic;s.col='#f1ead8';s.win=F.neon;s.g=F.shop;s.trim='#d7261e';s.crown='para'}
  if(st==='tanke'){s.wal=W.facade;s.col='#eef0ea';s.win=F.neon;s.g=F.shop;s.trim='#0b6e4f';s.crown='para'}
  if(st==='club'){s.wal=W.facade;s.col='#2a2733';s.win=0;s.g=0;s.trim='#17151c';s.crown='para';s.neon='#ff35c8';s.neon2='#26e0ff'}
  if(st==='casino'){s.wal=W.ashlar;s.col='#d9bd84';s.win=F.arch;s.g=F.lobby;s.trim='#f0d79a';s.bay=2.9;s.crown='cornice'}
  if(st==='bank'||st==='cbank'){s.wal=W.ashlar;s.col=st==='cbank'?'#ddd5c3':'#d6cbb2';s.win=F.tall;s.g=F.bars;s.trim='#e9e1cf';s.bay=3.2;s.crown='cornice'}
  if(st==='varro'){s.wal=W.ashlar;s.col='#2c2f36';s.win=F.fins;s.g=F.lobby;s.trim='#d8b06a';s.crown='none'}
  if(b.fh>4&&s.win!==F.high&&st!=='cars')s.win=F.high;
  s.gh=b.fh;s.rw=s.gh; // first storey
  /* volumes: main body + setbacks {x,z,w,d,y0,y1} in building space */
  const w=b.w,D=b.d,h=b.h;
  if(st==='tower'||st==='times'){const n=b.floors,f=b.fh;if(n<12||s.tv==='resi'&&n<20)s.vols=[{x:0,z:0,w,d:D,y0:0,y1:h}];
    else{const p=max(3,round(n*R.range(.16,.4)))*f,m=min(w,D),deco=s.tv==='lime'||s.tv==='pre',i1=min(m*.13,2.6),narrow=max(0,(w-34)*.35);s.vols=[{x:0,z:0,w,d:D,y0:0,y1:p}];const z1=-R.range(0,.6);
      if(deco){const q=p+round((n-p/f)*R.range(.45,.65))*f;s.vols.push({x:0,z:z1,w:w-2*i1-narrow,d:D-2*i1,y0:p,y1:q});s.vols.push({x:0,z:z1,w:w-4.2*i1-narrow*1.3,d:D-4*i1,y0:q,y1:h});s.crown='deco'}
      else s.vols.push({x:R.pick([-1,0,1])*(narrow*.3),z:z1,w:w-2*i1-narrow,d:D-1.8*i1,y0:p,y1:h})}}
  else if(st==='cbank')s.vols=[{x:0,z:0,w,d:D,y0:0,y1:4*b.fh},{x:0,z:-1.5,w:w-9,d:D-6,y0:4*b.fh,y1:7*b.fh},{x:0,z:-1.5,w:w-20,d:D-9,y0:7*b.fh,y1:h}];
  else if(st==='varro')s.vols=[{x:0,z:0,w,d:D,y0:0,y1:5*b.fh}];
  else if(st==='villa'&&s.classic&&w>17){const m=w*.52,q=(w-m)/2+.6,f1=b.fh+.25;s.vols=[{x:0,z:0,w:m,d:D,y0:0,y1:h}];for(const c of[-1,1])s.vols.push({x:c*(m/2+q/2-.6),z:-1.1,w:q,d:D-3.4,y0:0,y1:(b.seed>>2)%3&&w>24?f1:f1,wing:true})}
  else if(st==='villa'&&!s.classic)s.vols=[{x:0,z:0,w,d:D,y0:0,y1:b.fh+.35},{x:-w*.13,z:-1.4,w:w*.74,d:D-2.8,y0:b.fh+.35,y1:h}];
  else if(st==='house'&&s.garage)s.vols=[{x:-1.8,z:0,w:w-3.6,d:D,y0:0,y1:h},{x:w/2-1.8,z:-.6,w:3.6,d:D-1.2,y0:0,y1:2.9,gar:true}];
  else if(st==='police'&&b.floors>5)s.vols=[{x:0,z:0,w,d:D,y0:0,y1:h-2*b.fh},{x:-w*.2,z:0,w:w*.6,d:D-2,y0:h-2*b.fh,y1:h}];
  else s.vols=[{x:0,z:0,w,d:D,y0:0,y1:h}];
  s.top=s.vols.reduce((a,v)=>v.y1>a.y1?v:a);s.solid=[];s.fine=[];shape(b,s);return s}
/** outline of the plain street houses: mansard, corner tower, bay, shaped parapet. Own random stream, the rest of the house stays as it was */
function shape(b,s){const st=s.st,n=b._nb;if(!['tene','loft','brown','brickw'].includes(st)||s.lowGable)return;const R=makeRng(b.seed^0x4d17),open=k=>n[k].g>6,v=s.vols[0],corner=open(1)?1:open(3)?-1:0,ok=b.floors>2&&s.kind!=='home_start';
  if(ok&&!b._board&&st!=='brickw'&&v.w>6.5&&v.d>8&&R.chance({brown:.34,loft:.3,tene:.1}[st])){const w=R.pick([W.slate,W.slate,W.plain]);s.mans={h:2.7,i:1.15,w,c:w===W.slate?R.pick(['#8d9096','#7b8288','#9a8f88']):R.pick(['#6f8f80','#58646a']),dc:s.wal===W.brick?'#d8ceb8':s.trim,sl:[1,open(1)?1:0,n[2].g>1.5?1:0,open(3)?1:0]}}
  if(ok&&corner&&st!=='brickw'&&!s.cast&&v.w>9&&R.chance(.55)){s.tow={m:corner,r:R.range(1.75,2.1),k:R.range(1.5,2.3),dome:R.chance(.3),c:R.pick(['#7fa08c','#8d9096','#6f8f80','#8a5a4a'])};s.fire=false;s.bow=false}
  if(!s.mans&&!b._board&&s.crown==='cornice'&&R.chance(.42))s.para=R.int(0,3);
  if(ok&&!s.bow&&!s.tow&&!s.fire&&!s.cast&&st!=='brickw'&&v.w>8.5&&R.chance(.38))s.bays=R.pick([1,1,2]);
  if(st==='brickw'&&b.floors>2&&v.w>14&&v.d>12&&R.chance(.4))s.pent=true}

/* ================================================================= base (massing) ================================================================= */
/** set the drawing frame to side k of volume v; returns side length */
const snap=v=>abs(v)<1e-6?0:abs(v)>.999999?Math.sign(v):v;   // houses of the regions stand at any angle
function side(g,b,v,k){const c=snap(cos(b.yaw)),s=snap(sin(b.yaw)),ks=[0,1,0,-1][k],kc=[1,0,-1,0][k],out=k&1?v.w/2:v.d/2,lx=v.x+ks*out,lz=v.z+kc*out;g.frame(b.x+lx*c+lz*s,b.y,b.z-lx*s+lz*c,b.yaw+k*H);return k&1?v.d:v.w}
const centre=(g,b)=>g.frame(b.x,b.y,b.z,b.yaw);
const cells=(L,bay)=>max(1,round(L/bay));
/** opening inside a facade cell (left, right as fraction); layers not listed fill the whole cell */
const OPEN={[F.low]:[.24,.77],[F.tall]:[.29,.71],[F.slum]:[.26,.74],[F.bars]:[.27,.73],[F.house]:[.29,.71],[F.villa]:[.33,.67]};
/** bare wall of a street-level piece: [x0,x1] in side coordinates, everything between the openings */
function bare(out,wl,x0,x1,m){if(!wl){out.push([x0,x1]);return}const o=OPEN[wl];if(!o)return;const w=(x1-x0)/m;for(let i=0;i<=m;i++)out.push([i?x0+w*(i-1+o[1]):x0,i<m?x0+w*(i+o[0]):x1])}
/** pieces of the street front beside the door: [x0,x1,cells,layer] */
const fronts=(L,s,wl)=>{const e=L/2,dx=DOORS[s.door].w/2;return[[-e,-dx],[dx,e]].filter(([a,z])=>z-a>=.05).map(([a,z])=>[a,z,cells(z-a,s.gBay),z-a<1.3?0:wl])};
/** bare wall of the street front, known before the houses are built (the props come first) */
export function frontWall(b){const s=makeSpec(b),v=s.vols[0],n=b._nb[0],out=[];for(const [a,z,m,w] of fronts(v.w,s,n.g>6?s.g:0))bare(out,w,a,z,m);return out}
/** a place for a painting of about w metres on side k, or null; keeps clear of the downpipe at the left edge */
function wallSpot(b,k,L,w,R){const c=(b._bare?.[k]||[]).filter(q=>k||q[0]!==b._paint).map(([a,z])=>[max(a,-L/2+.5),min(z,L/2-.15)]).filter(([a,z])=>z-a>1.15);if(!c.length)return null;const [a,z]=R.pick(c),W=min(w,z-a-.1);return[R.range(a+W/2,z-W/2),W]}
const SLOT=1.8;   // metres
export const base=(g,sg,b,s,ground)=>{b._bare=[[],[],[],[]];s.solid.length=s.fine.length=0;const nb=b._nb;g.seed=b.seed%251;g.room=ROOM[b.kind]||0;g.front=s.fasc?rgb(s.fasc):null;
  const D=DOORS[s.door],main=s.vols[0];
  s.fill=[];for(const k of [1,3]){const n=nb[k];if(!(n.g>.04&&n.g<SLOT)||main.gar)continue;   // a slot no one could walk through is walled up, set back from both fronts
    const sg=k===1?1:-1,e=main.x+sg*main.w/2,o=e+sg*n.g/2,y1=min(main.y1,n.h)-.35,z0=main.z-main.d/2+.12,z1=main.z+main.d/2-.12,x0=min(e,o),x1=max(e,o);s.fill.push([x0,x1,z0,z1,y1]);
    centre(g,b);g.ao(.5,.8).col(s.col).mat(0,W.old,0,0);for(const [za,zb,f] of [[z0,z1,1],[z0,z1,2],[z0,z1,16]])g.box(x0,x1,ground-.4,y1,za,zb,f)}
  for(let vi=0;vi<s.vols.length;vi++){const v=s.vols[vi];
    for(let k=0;k<4;k++){const L=side(g,b,v,k),n=nb[k],blocked=vi===0&&n.g<1.2,tight=vi===0&&n.g<2.4;
      let y=v.y0,vf=round(v.y0/s.fh);
      if(vi===0){ // street level
        const gh=min(s.gh,v.y1),street=n.g>6;let wl=street?s.g:k===2&&n.g>3?s.home?s.g:0:0;const al=street?s.gAlt:0;
        const gw=s.gwal??s.wal;g.ao(.62,1).col(s.gcol||s.col).mat(wl,gw,0,al);
        if(k===0){const dx=D.w/2;for(const [x0,x1,m,wk] of fronts(L,s,wl)){bare(b._bare[0],wk,x0,x1,m);g.mat(wk,gw,0,al);g.face(x0,x1,0,gh,0,x0<0?0:20,0,(x0<0?0:20)+m,1)}
          g.mat(0,gw).ao(.95,1).face(-dx,dx,D.h,gh)}
        else{const m=cells(L,wl===s.g?s.gBay:s.bay);bare(b._bare[k],wl,-L/2,L/2,m);g.face(-L/2,L/2,0,gh,0,40*k,0,40*k+m,1)}
        g.ao(.5,.62).col('#77736b').mat(0,W.conc).face(-L/2,L/2,ground-.6,0);
        y=gh;vf=1}
      else if(v.wing)g.ao(.5,.62).col('#77736b').mat(0,W.conc).face(-L/2,L/2,ground-.6,.02);
      if(v.gar)continue;
      if(y>=v.y1-.05)continue;
      const wide=n.g>=2.4||vi>0;let wn=wide?s.win:(s.st==='tower'||s.st==='times')?s.win:tight&&!blocked?s.win:0;
      const nf=max(1,round((v.y1-y)/s.fh)),nc=cells(L,(!wide&&s.st!=='tower'&&s.st!=='times')?s.bay*1.9:s.bay);
      const wa=k&&blocked&&s.wal===W.crumble?W.old:s.wal,al=k===2||k===0?s.alt:s.alt===2?0:s.alt,lo=vi===0&&s.stone&&nf>s.stone?s.stone:0;g.ao(1,1);
      if(lo)g.col(s.stoneC).mat(wn,W.ashlar,0,al).face(-L/2,L/2,y,y+lo*s.fh,0,k*40,vf,k*40+nc,vf+lo);
      g.col(s.col).mat(wn,wa,0,al).face(-L/2,L/2,y+lo*s.fh,v.y1,0,k*40,vf+lo,k*40+nc,vf+nf)}
    centre(g,b);
    // roof
    const x0=v.x-v.w/2,x1=v.x+v.w/2,z0=v.z-v.d/2,z1=v.z+v.d/2;
    const up=s.vols.some(o=>o!==v&&abs(o.y0-v.y1)<.1);
    if(v.gar){g.mat(F.garage,s.wal).col(s.col).ao(.8,1);const L=side(g,b,v,0);g.face(-L/2+.2,L/2-.2,0,2.6,.03);centre(g,b)}
    if(s.roof==='gable'&&!v.gar)gable(g,s,v,(x1-x0)>(z1-z0));
    else if(s.st==='villa'&&s.classic)hip(g,s,v);
    else if(s.lowGable){gable(g,{...s,tile:s.wal===W.rust?W.rust:W.corr,rise:.16,tc:'#9a9d9c',over:.25},v,false)}
    else if(s.mans)mansard(g,b,s,v,side,centre);
    else{g.ao(1).mat(0,W.gravel).col(s.st==='villa'?'#d8d3c6':s.roofC).flat(x0,x1,z0,z1,v.y1);
      const p=s.st==='villa'?.25:s.crown==='para'?1:.75,t=.28;g.mat(0,s.wal).col(s.col).ao(.95,1);if(!(v.gar)){ // parapet as four thin boxes (outer faces flush with the wall)
        const yy=v.y1;g.box(x0,x1,yy,yy+p,z1-t,z1,19);g.box(x0,x1,yy,yy+p,z0,z0+t,19);g.box(x0,x0+t,yy,yy+p,z0+t,z1-t,28);g.box(x1-t,x1,yy,yy+p,z0+t,z1-t,28)}}
    if(vi>0||s.st==='tower')ledge(g,s,v)}
  g.near=true;   // from here on: what a phone shows with three pixels beyond 240 m
  if(s.crown==='cornice')for(let k=0;k<4;k++){if(k===2&&nb[2].g<2.4||k&&nb[k].g<2.4||s.vols.length>1&&s.st!=='cbank')continue;const L=side(g,b,main,k),e=L/2,y=main.y1;g.mat(0,W.plain).col(s.trim).ao(.8,1).box(-e-.03,e+.03,y-.32,y+.17,0,.62,61)}
  if(s.para!=null){const L=side(g,b,main,0);parapet(g,s,main,L,s.para,b.seed)}
  if(s.tow)cornerTower(g,b,s,main,s.tow.m,centre);
  if(s.bow){side(g,b,main,0);const x0=D.w/2+.75,x1=main.w/2-.25;if(x1-x0>1.8)bay(g,s,s.bowSide<0?-x1:x0,s.bowSide<0?-x0:x1,0,main.y1-1,.95,F.tall,0)}
  if(s.bays){const L=side(g,b,main,0),e=L/2,q=min(3.4,e-1.2);for(const c of s.bays>1?[-1,1]:[b.seed&1?1:-1])bay(g,s,c*(e-.75-q/2)-q/2,c*(e-.75-q/2)+q/2,s.gh,main.y1-.75,.8,s.win===F.arch?F.tall:s.win,1)}
  g.near=b.floors<9;roofStuff(g,b,s);g.near=false;const f=LAND[s.st];if(f)f(g,sg,b,s,false);signs(sg,b,s)};
function ledge(g,s,v){if(s.tv==='glass'||s.tv==='bronze'||s.st==='villa')return;const o=.3,x0=v.x-v.w/2-o,x1=v.x+v.w/2+o,z0=v.z-v.d/2-o,z1=v.z+v.d/2+o;g.mat(0,s.wal).col(s.col,1.08).ao(.8,1).box(x0,x1,v.y1-.5,v.y1+.08,z0,z1,47)}
function gable(g,s,v,alongX){const r=s.rise||.62,o=s.over??.55,y=v.y1,x0=v.x-v.w/2,x1=v.x+v.w/2,z0=v.z-v.d/2,z1=v.z+v.d/2;const t=s.tile;
  if(alongX){const hy=v.d/2*r,zc=v.z,e=o*r;g.ao(1).mat(0,t).col(s.tc||'#b9aca0');g.quad(x0-o,y-e,z1+o,x1+o,y-e,z1+o,x1+o,y+hy,zc,x0-o,y+hy,zc);g.quad(x1+o,y-e,z0-o,x0-o,y-e,z0-o,x0-o,y+hy,zc,x1+o,y+hy,zc);g.mat(0,s.wal).col(s.col);g.tri3(x1,y,z1,x1,y,z0,x1,y+hy-.1,zc);g.tri3(x0,y,z0,x0,y,z1,x0,y+hy-.1,zc)}
  else{const hy=v.w/2*r,xc=v.x,e=o*r;g.ao(1).mat(0,t).col(s.tc||'#b9aca0');g.quad(x1+o,y-e,z1+o,x1+o,y-e,z0-o,xc,y+hy,z0-o,xc,y+hy,z1+o);g.quad(x0-o,y-e,z0-o,x0-o,y-e,z1+o,xc,y+hy,z1+o,xc,y+hy,z0-o);g.mat(0,s.wal).col(s.col);g.tri3(x0,y,z1,x1,y,z1,xc,y+hy-.1,z1);g.tri3(x1,y,z0,x0,y,z0,xc,y+hy-.1,z0)}}
function hip(g,s,v){const o=.7,x0=v.x-v.w/2-o,x1=v.x+v.w/2+o,z0=v.z-v.d/2-o,z1=v.z+v.d/2+o,y=v.y1-.05,m=min(x1-x0,z1-z0)/2,hy=m*.5,c0='#c9a690';g.ao(1).mat(0,s.tile).col(c0);const a=x0+m,b=x1-m,c=z0+m,d=z1-m,Y=y+.2;
  g.quad(x0,Y,z1,x1,Y,z1,b,Y+hy,d,a,Y+hy,d);g.quad(x1,Y,z0,x0,Y,z0,a,Y+hy,c,b,Y+hy,c);g.quad(x1,Y,z1,x1,Y,z0,b,Y+hy,c,b,Y+hy,d);g.quad(x0,Y,z0,x0,Y,z1,a,Y+hy,d,a,Y+hy,c);
  g.col(c0,.82);for(const[p,q,u,w,e,f]of[[x0,z1,a,d],[x1,z1,b,d],[x0,z0,a,c],[x1,z0,b,c]])g.beam(p,Y+.03,q,u,Y+hy+.04,w,.2);if(b-a>.3||d-c>.3)g.beam(a,Y+hy+.05,c,b,Y+hy+.05,d,.24);   // ridge tiles
  g.mat(0,W.plain).col('#efe8d8');g.box(x0,x1,y-.02,Y+.02,z0,z1,15);g.ao(.5).quad(x0,y,z0,x1,y,z0,x1,y,z1,x0,y,z1);g.mat(0,W.plain).col('#8f8a80').ao(.9);g.box(x0-.09,x1+.09,Y-.06,Y+.03,z1-.02,z1+.1,61);
  if(v===s.vols[0]){s.roofW=s.tile;s.roofC2=c0;const n=v.w>13?3:2;if(m>5)for(let i=0;i<n;i++){const x=v.x+(i-(n-1)/2)*v.w*(n>2?.27:.4),k=1.7;dormer(g,x,Y+k*.5-.06,z1-k,z1-k-4.1,1.35,1.35,s,'#f4eee0')}
    for(const e of[-1,1]){const X=v.x+e*v.w*.33,Z=v.z-v.d*.12,q=Y+hy*.55,t=Y+hy+1;g.mat(0,W.brick).col('#b08a7c').ao(.8,1).box(X-.5,X+.5,q-1.6,t,Z-.35,Z+.35,15);g.mat(0,W.plain).col('#d9d2c4').ao(1).box(X-.6,X+.6,t,t+.16,Z-.45,Z+.45,63);g.col('#8a4a36');for(const u of[-.24,.24])g.cyl(X+u,Z,.13,t+.16,t+.55,7)}}}
/** things that shape the skyline: water tanks, bulkheads, AC, chimneys, crowns */
function roofStuff(g,b,s){if(['house','villa','burger','tanke','cbank','varro','cars'].includes(s.st)||s.lowGable){return}const R=makeRng(b.seed^0x77aa),v=s.top,M=s.mans,y=v.y1+(M?M.h:0),hw=v.w/2-1.2-(M?M.i:0),hd=v.d/2-1.2-(M?M.i:0);centre(g,b);if(hw<1||hd<1.5)return;const at=(x,z)=>[v.x+x,v.z+z];
  const tall=b.floors>9;
  if(tall&&s.crown==='deco'){let w=v.w*.72,d=v.d*.72,yy=y;const n=b.floors>22?3:2;for(let i=0;i<n;i++){const hh=[3.6,3,2.6][i];g.mat(i?0:s.win,s.wal).col(s.col).ao(1);const x0=v.x-w/2,x1=v.x+w/2,z0=v.z-d/2,z1=v.z+d/2;const nx=cells(w,s.bay),nz=cells(d,s.bay);g.face2=0;g.quad(x0,yy,z1,x1,yy,z1,x1,yy+hh,z1,x0,yy+hh,z1,0,0,nx,1);g.quad(x1,yy,z0,x0,yy,z0,x0,yy+hh,z0,x1,yy+hh,z0,0,0,nx,1);g.quad(x0,yy,z0,x0,yy,z1,x0,yy+hh,z1,x0,yy+hh,z0,0,0,nz,1);g.quad(x1,yy,z1,x1,yy,z0,x1,yy+hh,z0,x1,yy+hh,z1,0,0,nz,1);
      g.mat(0,W.plain,T.glow).col('#ffc67a').box(x0-.12,x1+.12,yy+hh-.35,yy+hh-.1,z0-.12,z1+.12,15);g.mat(0,s.wal).col(s.col,.9).flat(x0,x1,z0,z1,yy+hh);yy+=hh;w*=.68;d*=.68}
    if(s.spire){const c=b.seed%3;if(c===0){g.mat(0,W.slate).col('#7fa08c');g.lathe(v.x,v.z,[[w*.75,yy],[w*.4,yy+4],[.25,yy+12],[.12,yy+20],[0,yy+22]],8)}else{g.mat(0,W.plain).col('#c9ced2');g.lathe(v.x,v.z,[[w*.6,yy],[w*.55,yy+3],[.5,yy+4.5],[.3,yy+13],[0,yy+20]],6)}g.mat(0,W.plain,T.beacon).col('#7a1010').box(v.x-.25,v.x+.25,yy+20,yy+20.6,v.z-.25,v.z+.25,63)}
    return}
  const box=(x,z,w,h,d,c,wl)=>{const[X,Z]=at(x,z);g.mat(0,wl).col(c).ao(.8,1).box(X-w/2,X+w/2,y,y+h,Z-d/2,Z+d/2,31)};
  const bx=R.range(-.5,.5)*hw,bz=-hd*.45;if(tall){box(bx,bz,min(7,hw),4,min(6,hd),'#8f9294',W.panel);const[X,Z]=at(bx,bz);s.solid.push([X-min(7,hw)/2,X+min(7,hw)/2,y,y+4,Z-min(6,hd)/2,Z+min(6,hd)/2])}else{const[X,Z]=at(bx,bz);stairHouse(g,s,X,Z,y,min(3,hw*1.4),3.4,2.75,'#a89f92',s.wal)}
  if(s.pent){const w=v.w*.56,d=v.d*.5,[X,Z]=at(-sgn(bx)*(hw-w/2)*.6,hd-d/2-1.6),h=3.1;g.mat(F.pan,W.plain).col('#3f4548').ao(1);const c=max(1,round(w/3.6));g.face(X-w/2,X+w/2,y,y+h,Z+d/2,0,0,c,1);g.quad(X+w/2,y,Z+d/2,X+w/2,y,Z-d/2,X+w/2,y+h,Z-d/2,X+w/2,y+h,Z+d/2,0,0,max(1,round(d/3.6)),1);g.quad(X-w/2,y,Z-d/2,X-w/2,y,Z+d/2,X-w/2,y+h,Z+d/2,X-w/2,y+h,Z-d/2,0,0,max(1,round(d/3.6)),1);g.mat(0,W.plain).col('#5a5f61');g.box(X-w/2,X+w/2,y,y+h,Z-d/2,Z-d/2+.2,2);g.box(X-w/2-.7,X+w/2+.7,y+h,y+h+.28,Z-d/2-.2,Z+d/2+1.1,63);s.solid.push([X-w/2,X+w/2,y,y+h+.28,Z-d/2,Z+d/2]);return}
  if(s.spire){const[X,Z]=at(bx,bz);g.mat(0,W.plain).col('#c4c8cc').ao(1);g.lathe(X,Z,[[.7,y+4],[.45,y+12],[.15,y+22],[0,y+24]],6);g.mat(0,W.plain,T.beacon).col('#7a1010').box(X-.25,X+.25,y+22,y+22.6,Z-.25,Z+.25,63)}
  else if(tall){const c=s.neon;if(b.floors>20&&(s.tv==='glass'||s.tv==='ribbon'||s.tv==='bronze')){g.mat(0,W.plain,T.glow).col(R.pick(['#bfe4ff','#ffe2b0','#bfe4ff',c]));g.box(v.x-v.w/2-.06,v.x+v.w/2+.06,y+.35,y+.75,v.z-v.d/2-.06,v.z+v.d/2+.06,15)}
    if(b.floors>16&&hw>6&&hd>6&&R.chance(.45)){s.pad=1;const[X,Z]=at(-sgn(bx)*(hw*.45),hd*.3);s.padAt=[X,Z];g.mat(0,W.conc).col('#5a5f62');g.cyl(X,Z,4.4,y+1,y+1.35,12);g.mat(0,W.plain).col('#666').box(X-2,X+2,y,y+1,Z-2,Z+2,15)}}
  const tank=['tene','loft','brown','brickw'].includes(s.st)||s.tv==='pre'||s.tv==='lime';
  if(tank&&hw>2.6&&R.chance(s.st==='brown'?.12:.62)){const[X,Z]=at(-(sgn(bx))*hw*R.range(.35,.7),R.range(-.2,.6)*hd*.8),r=R.range(1.25,1.7),l=R.range(1.6,3.2);waterTank(g,s,X,Z,y,r,l,R.pick(['#8a6a4c','#7a5d45','#95775a']))}
  const n=R.int(1,3);for(let i=0;i<n;i++){const w=R.range(1.3,2.6),[X,Z]=at(R.range(-1,1)*(hw-w/2),R.range(-.1,.85)*hd),d=R.range(1.1,1.7);if(s.solid.some(q=>X+w/2>q[0]&&X-w/2<q[1]&&Z+d/2>q[4]&&Z-d/2<q[5]))continue;plant(g,s,X,Z,y,w,d,R.range(.8,1.2),R)}}
const sgn=x=>x<0?-1:1;

/* ================================================================= signs ================================================================= */
function signs(sg,b,s){const m=s.vols[0],D=DOORS[s.door],R=makeRng(b.seed^0x99),st=s.st;if(!b.name&&b.kind!=='villa'){side(sg,b,m,0);const w=.5;sg.num(R.int(0,39),D.w/2+.34+w/2,1.95,.05,w);return}
  if(!b.name)return;const e=b.name+'|'+b.kind;side(sg,b,m,0);
  if(['casino','club','varro','cbank','bank','burger','tanke','cars','police','hospital'].includes(st)){return}
  const y=st==='bank'?4.6:st==='ware'?3.5:3.02,H=st==='ware'?1.15:st==='bank'?.8:st==='villa'?.4:s.shop||s.st==='times'?.66:.55;
  if(st==='villa'){sg.name(e,0,3.1,.09,.42,3);return}
  const big=(b.kind==='hotel'||b.kind==='office'||b.kind==='estate');
  sg.name(e,0,big?3.1:y,big?.62:st==='ware'?.32:s.fasc?.36:.1,H,b.w-1);
  if(big&&b.floors>7){const v=s.top;side(sg,b,v,0);sg.name(e,0,v.y1-1.6,.16,2.4,v.w*.86);const L=side(sg,b,v,b._nb[1].g>b._nb[3].g?1:3);sg.name(e,0,v.y1-1.6,.16,2.2,L*.8)}
  if(b.kind==='pawnshop'&&s.h>8){side(sg,b,m,0);sg.blade('PFAND',m.w/2-.9,3.7,.1,.8,3)}
  const bl={hotel:'HOTEL',bar:'BAR',cafe:'CAFÉ',casino_small:'SPIEL',clothing:'MODE',restaurant:'GRILL',kiosk:'24H'}[b.kind];
  if(bl&&s.h>7&&(b.kind==='hotel'||R.chance(.55))){side(sg,b,m,0);const h=b.kind==='hotel'?min(9,s.h-4.5):2.9,w=h*80/300;sg.blade(bl,(R.chance(.5)?-1:1)*(m.w/2-.8),4,.15,w,h)}}

/* ================================================================= landmarks ================================================================= */
function columns(g,xs,y0,y1,r,z=0){for(const x of xs){g.ao(.75,1).lathe(x,z,[[r*1.25,y0],[r*1.25,y0+.5],[r,y0+.7],[r*.88,y1-.9],[r*1.3,y1-.35],[r*1.3,y1]],10,-H,H)}}
function pediment(g,x0,x1,y,h,d){g.ao(.9,1).box(x0,x1,y-1.1,y,0,d,45);g.tri3(x0,y,d,x1,y,d,(x0+x1)/2,y+h,d);const c=(x0+x1)/2;g.quad(x1,y,d,x1,y,-.3,c,y+h,-.3,c,y+h,d);g.quad(x0,y,-.3,x0,y,d,c,y+h,d,c,y+h,-.3)}
const LAND={
  varro(g,sg,b,s){ // twisting bronze-glass tower with golden edges and a split crown
    const y0=5*b.fh,top=b.h,n=27,a0=min(b.w,b.d)*.385,tw=PI*.5;centre(g,b);const ring=[];for(let i=0;i<=n;i++){const t=i/n,a=t*tw,r=a0*(1-.26*t*t)*(1+.05*sin(t*PI)),y=y0+(top-y0)*t,ch=r*.62;const p=[];for(let k=0;k<4;k++){for(const q of[-1,1]){const lx=q*ch,lz=r,c=cos(a+k*H),sn=sin(a+k*H);p.push([lx*c+lz*sn,y,-lx*sn+lz*c])}}ring.push(p)}
    for(let i=0;i<n;i++)for(let k=0;k<8;k++){const A=ring[i][k],B=ring[i][(k+1)%8],C=ring[i+1][(k+1)%8],E=ring[i+1][k],edge=k&1;g.ao(1).mat(edge?F.glass:F.fins,W.plain).col('#ffffff');g.quad(A[0],A[1],A[2],B[0],B[1],B[2],C[0],C[1],C[2],E[0],E[1],E[2],k*20,i*2,k*20+(edge?1:3),i*2+2);
      if(edge){const f=.03,q=1.012;g.mat(0,W.plain,T.glow).col('#ffb64a');g.quad(A[0]*q,A[1],A[2]*q,A[0]*q+(B[0]-A[0])*.1,A[1],A[2]*q+(B[2]-A[2])*.1,E[0]*q+(C[0]-E[0])*.1,E[1],E[2]*q+(C[2]-E[2])*.1,E[0]*q,E[1],E[2]*q)}}
    const tr=ring[n];for(let k=0;k<4;k++){const A=tr[k*2],B=tr[k*2+1],hh=[14,8,11,6][k];g.mat(F.fins,W.plain).col('#fff');g.quad(A[0],top,A[2],B[0],top,B[2],B[0],top+hh,B[2],A[0],top+hh*.55,A[2],0,0,2,3);g.quad(B[0]*.97,top,B[2]*.97,A[0]*.97,top,A[2]*.97,A[0]*.97,top+hh*.55,A[2]*.97,B[0]*.97,top+hh,B[2]*.97,0,0,2,3);g.mat(0,W.plain,T.glow).col('#ffd38a').beam(A[0],top+hh*.55,A[2],B[0],top+hh,B[2],.35)}
    // cantilevered sky terrace around the crown (walkable, see TERRACE in buildings.js)
    const D=14;g.ao(1).mat(0,W.plain).col('#6d727b').box(-D,D,top-.9,top,-D,D,63);g.mat(0,W.plain,T.glow).col('#ffb64a').box(-D-.06,D+.06,top-.62,top-.44,-D-.06,D+.06,15);
    g.mat(0,W.plain).col('#c9a25a');for(const e of[-D+.12,D-.12]){g.box(-D,D,top+1.02,top+1.12,e-.07,e+.07,63);g.box(e-.07,e+.07,top+1.02,top+1.12,-D,D,63);for(let i=0;i<=14;i++){const p=-D+.12+i*(2*D-.24)/14;g.box(p-.04,p+.04,top,top+1.05,e-.04,e+.04,15);g.box(e-.04,e+.04,top,top+1.05,p-.04,p+.04,15)}}
g.mat(0,W.plain).col('#d8dde0').lathe(0,0,[[1.1,top],[.7,top+12],[.3,top+26],[0,top+34]],8);g.mat(0,W.plain,T.beacon).col('#7a1010').box(-.3,.3,top+32,top+32.8,-.3,.3,63);
    side(g,b,s.vols[0],0);g.mat(0,W.plain).col('#2a2320').ao(1).box(-4.5,4.5,3.05,3.45,0,2.6,61);g.mat(0,W.plain,T.glow).col('#ffd38a').box(-4.55,4.55,3.12,3.2,.02,2.66,13);side(sg,b,s.vols[0],0);sg.name('Varro Tower|penthouse',0,4.2,.4,1.1,14);for(const x of[-b.w/2+.5,b.w/2-.5]){g.mat(0,W.ashlar).col('#d8b06a').box(x-.35,x+.35,0,17.6,0,.3,13)}},
  cbank(g,sg,b,s){const L=side(g,b,s.vols[0],0),h=3*b.fh+1,cw=min(26,L*.66);const xs=[];const n=8;for(let i=0;i<n;i++){const x=-cw/2+cw*i/(n-1);if(abs(x)<1.6)continue;xs.push(x)}g.mat(0,W.stucco).col('#eee7d8');columns(g,xs,.05,h,.62,.02);g.mat(0,W.ashlar).col('#e6dfcd');pediment(g,-cw/2-1.2,cw/2+1.2,h+1.1,4.4,.75);side(sg,b,s.vols[0],0);sg.name('Varro Zentralbank|bank',0,h+.55,.86,1.5,cw);sg.icon('dollar',0,h+2.6,.86,2.2,2.2,2);
    const v=s.vols[2];centre(g,b);const y=v.y1+.4;g.mat(F.arch,W.ashlar).col('#e6dfcd').ao(1);const r=min(v.d,v.w)*.42;g.lathe(v.x,v.z,[[r,y],[r,y+3.4]],16,0,PI*2,8);g.mat(0,W.slate).col('#7fae98');const pr=[];for(let i=0;i<=5;i++){const a=i/5*H*.93;pr.push([r*1.04*cos(a),y+3.4+r*.95*sin(a)])}g.lathe(v.x,v.z,pr,16);const yy=y+3.4+r*.95;g.mat(0,W.plain,T.glow).col('#ffd890').lathe(v.x,v.z,[[.9,yy-.3],[.9,yy+1.6]],8);g.mat(0,W.plain).col('#d8b45a').lathe(v.x,v.z,[[1.2,yy+1.6],[.2,yy+3],[0,yy+6]],8)},
  bank(g,sg,b,s){const L=side(g,b,s.vols[0],0),h=2*b.fh-.4,xs=[];const c=min(L/2-.6,5.5);for(const x of[-c,-c*.5,c*.5,c])if(abs(x)>1.9)xs.push(x);g.mat(0,W.stucco).col('#efe8d8');columns(g,xs,.05,h,.42,.02);g.mat(0,W.ashlar).col('#e6dfcd');pediment(g,-c-.8,c+.8,h+1.1,2.2,.55);side(sg,b,s.vols[0],0);sg.name(b.name+'|bank',0,h+.55,.64,.8,2*c)},
  casino(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0);const h=b.h;g.mat(0,W.plain,T.neon).col('#ffb21a').ao(1);for(const x of[-L/2+.25,L/2-.25]){g.box(x-.18,x+.18,4.4,h+3,0,.35,13)}
    g.mat(0,W.plain).col('#3a1414').lathe(0,0,[[5.6,3.3],[5.6,4.5],[0,4.5]],18,-H,H);g.mat(0,W.plain,T.bulbs).col('#ffd27a').lathe(0,0,[[5.68,3.32],[5.68,4.48]],24,-H,H,42);g.mat(0,W.plain,T.glow).col('#ffc46a');for(let i=0;i<18;i++){const a=-H+PI*i/18,c=-H+PI*(i+1)/18;g.tri3(0,3.29,0,5.6*sin(c),3.29,5.6*cos(c),5.6*sin(a),3.29,5.6*cos(a))}
    g.mat(0,W.plain,T.screen).col('#fff').face(-L/2+1,L/2-1,8.6,15.6,.25,0,0,2,1);g.mat(0,W.plain).col('#7a5a1c').box(-L/2+.7,L/2-.7,8.3,15.9,0,.2,61);g.mat(0,W.plain).col('#2a0d12').box(-L/2+.6,L/2-.6,17.3,20.7,0,.4,61);g.mat(0,W.plain,T.bulbs).col('#ffd27a').face(-L/2+.6,L/2-.6,20.75,21.2,.42,0,0,40,1);g.face(-L/2+.6,L/2-.6,16.8,17.25,.42,0,0,40,1);
    side(sg,b,v,0);sg.name('Casino Royal Varro|casino',.9,19,.5,2.5,L-3.6);for(const k of[1,3]){const l=side(sg,b,v,k);if(b._nb[k].g>3)sg.name('Casino Royal Varro|casino',0,h-3,.3,2.4,l*.9)}side(sg,b,v,0);sg.blade('CASINO',-L/2-.2+1.2,9,.45,3.2,12);
    centre(g,b);const y=h+.6;g.mat(0,W.ashlar).col('#e6cf9a').lathe(0,0,[[5,y],[5,y+3]],16);const pr=[];for(let i=0;i<=6;i++){const a=i/6*H;pr.push([5.2*cos(a)*(1+.12*sin(a*2)),y+3+5.6*sin(a)])}g.mat(0,W.plain).col('#d9a93a').lathe(0,0,pr,16);for(let i=0;i<8;i++){const a=i*PI/4;g.mat(0,W.plain,T.neon).col('#ffb21a');for(let j=0;j<5;j++){const p=pr[j],q=pr[j+1];g.beam(p[0]*1.02*sin(a),p[1],p[0]*1.02*cos(a),q[0]*1.02*sin(a),q[1],q[0]*1.02*cos(a),.16)}}g.mat(0,W.plain).col('#e9c25a').lathe(0,0,[[.4,y+8.5],[.15,y+12],[0,y+14]],6)},
  police(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0),q=DOORS[s.door].w/2,t=s.top,st='#dcd4c2';   // stone portal with blue globe lamps, flags, letters on a frame on the roof
    g.mat(0,W.ashlar).col(st).ao(.85,1);for(const x of[-1,1]){const a=x*(q+.62);g.box(a-.38,a+.38,0,.5,0,.52,29);g.box(a-.3,a+.3,.5,2.95,0,.42,13);g.box(a-.38,a+.38,2.95,3.15,0,.52,61)}
    g.box(-q-1.15,q+1.15,3.15,4.15,0,.5,61);g.box(-q-1.3,q+1.3,4.15,4.36,0,.72,61);g.tri3(-q-1.3,4.36,.6,q+1.3,4.36,.6,0,5.35,.6);g.quad(q+1.35,4.34,.74,q+1.35,4.34,0,0,5.42,0,0,5.42,.74);g.quad(-q-1.35,4.34,0,-q-1.35,4.34,.74,0,5.42,.74,0,5.42,0);g.quad(q+1.35,4.2,.74,q+1.35,4.36,.74,0,5.44,.74,0,5.26,.74);g.quad(-q-1.35,4.2,.74,0,5.26,.74,0,5.44,.74,-q-1.35,4.36,.74);
    for(const x of[-1,1]){const a=x*(q+1.75);g.mat(0,W.plain).col('#1f2a24').ao(1);g.beam(a,2.25,.02,a,2.45,.5,.07);g.beam(a,1.95,.02,a,2.4,.42,.05);g.lathe(a,.5,[[.05,2.4],[.13,2.5],[.13,2.56]],8);g.mat(0,W.plain,T.glow).col('#5f97ff').lathe(a,.5,[[.12,2.56],[.24,2.7],[.27,2.84],[.2,3],[0,3.08]],10);g.mat(0,W.plain).col('#1f2a24').lathe(a,.5,[[.1,3.06],[.05,3.14],[0,3.26]],8);if(L/2>q+4.2)flag(g,x*(q+3.6),s.gh+.7,'#22457f','#e6e0d2')}
    side(sg,b,v,0);sg.name(b.name+'|police',0,3.65,.52,.72,2*q+2.1);
    for(let k=0;k<4;k++){if(k===2||k&&b._nb[k].g<6)continue;const l=side(g,b,t,k),w=min(9,l*.55),h=w*100/420,y=t.y1+.95;g.mat(0,W.plain).col('#2b2d30').ao(1);for(let i=0;i<=4;i++){const x=-w/2+w*i/4;g.beam(x,t.y1,-.35,x,y+h,-.35,.07);g.beam(x,t.y1,-1.4,x,y+h*.8,-.38,.05)}for(const u of[y+.05,y+h-.05])g.beam(-w/2,u,-.33,w/2,u,-.33,.06);side(sg,b,t,k);sg.icon('polizei',0,y+h/2,-.25,w,h,1)}
    if(b.floors>5){centre(g,b);const y=t.y1;g.mat(0,W.plain).col('#c94436');for(const[x,z]of[[-1,-1],[1,-1],[0,1]])g.beam(t.x+x,y,z,t.x+x*.12,y+16,z*.12,.16);for(let i=1;i<7;i++){const q=1-i/8,yy=y+i*2.2;g.col(i&1?'#e9e9e6':'#c94436').beam(t.x-q,yy,-q,t.x+q,yy,-q,.1);g.beam(t.x+q,yy,-q,t.x,yy,q,.1);g.beam(t.x,yy,q,t.x-q,yy,-q,.1)}g.mat(0,W.plain,T.beacon).col('#7a1010').box(t.x-.2,t.x+.2,y+16,y+16.5,-.2,.2,63)}},
  hospital(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0);g.mat(0,W.plain).col('#e9efef').ao(1).box(-min(5,L/2),min(5,L/2),3,3.7,0,2.5,61);g.mat(0,W.plain,T.glow).col('#ff4a3a').box(-min(5,L/2)-.03,min(5,L/2)+.03,3,3.1,.02,2.54,13);side(sg,b,v,0);sg.icon('notauf',0,3.36,2.56,3.6,.52,1);sg.name(b.name+'|hospital',0,5.1,.12,1,L-1);
    const y=v.y1;g.mat(0,W.plain).col('#2f8f9d').box(L/2-4.6,L/2-.4,y-4.4,y-.2,0,.3,61);sg.icon('cross',L/2-2.5,y-2.3,.36,3.8,3.8,1);for(const k of[1,3])if(b._nb[k].g>3){side(sg,b,v,k);sg.icon('cross',0,y-2.6,.16,4,4,1)}centre(g,b);const r=min(v.w,v.d)*.36;g.mat(0,W.conc).col('#4e6a62').cyl(0,2,r,y+1.6,y+1.95,16);g.mat(0,W.plain).col('#888').box(-r*.5,r*.5,y,y+1.6,1,3,15);centre(sg,b);sg.roof('heli',0,y+2.02,2,r*1.7)},
  cars(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0);const o=.7;g.mat(0,W.facade).col('#f4f6f7').ao(1).box(-L/2,L/2,b.h-1.1,b.h+1.5,0,o,61);g.box(-L/2,-L/2+.7,0,b.h-1.1,0,o,13);g.box(L/2-.7,L/2,0,b.h-1.1,0,o,13);g.box(-L/2+.7,L/2-.7,b.fh-.3,b.fh+.2,0,o*.6,61);g.mat(0,W.plain,T.glow).col('#dcecff').box(-L/2+.7,L/2-.7,b.h-1.2,b.h-1.1,.1,o-.05,33);side(sg,b,v,0);sg.name('Autohaus Prestige|cardealer',0,b.h+.2,o+.05,1.7,L-1.5);sg.name('Autohaus Prestige|cardealer',0,3.1,.12,.7,5)},
  burger(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0),h=v.y1;g.mat(0,W.awning,T.none).col('#e2342a').ao(1);g.quad(-L/2,2.7,1.3,L/2,2.7,1.3,L/2,3.35,0,-L/2,3.35,0);g.mat(0,W.plain).col('#d7261e').box(-L/2,L/2,h-.5,h+1,0,.35,61);g.mat(0,W.plain,T.neon).col('#ffd23a').box(-L/2,L/2,h-.62,h-.5,.05,.42,45);side(sg,b,v,0);sg.name('Fettes Brötchen|burger',0,h+.28,.42,1.25,L-.6);
    centre(g,b);const X=0,Z=v.d/2-4.2,y=h+6.1,q=2.6;g.mat(0,W.plain).col('#c9ccd0').cyl(X,Z,.32,h,y,8);g.ao(.8,1).col('#d08a3c').lathe(X,Z,[[0,y-.05],[q*.8,y],[q,y+.45],[q*.98,y+.8]],16);g.col('#5a2c14').lathe(X,Z,[[q*1.03,y+.8],[q*1.06,y+1.1],[q*1.02,y+1.45]],16);g.col('#ffc52e').lathe(X,Z,[[q*1.12,y+1.42],[q*1.06,y+1.56]],8);g.col('#5fb336').lathe(X,Z,[[q*1.0,y+1.55],[q*1.17,y+1.68],[q*1.02,y+1.85]],18);g.col('#d63b2a').lathe(X,Z,[[q*1.03,y+1.83],[q*1.0,y+2.1]],14);g.ao(.9,1).col('#dc963f').lathe(X,Z,[[q*1.03,y+2.08],[q*1.04,y+2.4],[q*.9,y+3.1],[q*.58,y+3.6],[0,y+3.85]],16);g.col('#fff2cf');for(let i=0;i<14;i++){const a=i*2.4,r=q*(.2+.55*((i*.37)%1)),yy=y+3.72-r*r*.19;g.box(X+sin(a)*r-.09,X+sin(a)*r+.09,yy,yy+.1,Z+cos(a)*r-.13,Z+cos(a)*r+.13,29)}g.mat(0,W.plain,T.neon).col('#ff3d2e').lathe(X,Z,[[q*1.25,y-.25],[q*1.25,y-.08]],20)},
  tanke(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0),h=v.y1,w=min(L/2,8);g.mat(0,W.plain).col('#0b6e4f').ao(1).box(-w,w,h+.6,h+1.35,0,3.4,61);g.mat(0,W.plain,T.glow).col('#ffe04a').box(-w-.03,w+.03,h+.6,h+.75,.03,3.43,13);g.mat(0,W.plain,T.glow).col('#f4f8ff');for(let i=-2;i<=2;i++)g.quad(i*w*.38-.6,h+.58,.8,i*w*.38+.6,h+.58,.8,i*w*.38+.6,h+.58,2.4,i*w*.38-.6,h+.58,2.4);side(sg,b,v,0);sg.name(b.name+'|kiosk',0,h+.98,3.5,.85,2*w-.5);sg.blade('24H',L/2-.7,h+1.2,.2,1,3.6)},
  club(g,sg,b,s){const v=s.vols[0],L=side(g,b,v,0),h=v.y1;g.ao(1);const n=6;for(let i=0;i<n;i++){const x=-L/2+1.3+(L-2.6)*i/(n-1);if(abs(x)<1.7)continue;g.mat(0,W.stucco).col('#4a3f5c').lathe(x,.05,[[.6,.05],[.6,.6],[.42,.8],[.4,h-3.2],[.62,h-2.7],[.62,h-2.3]],10,-H,H);g.mat(0,W.plain,T.neon).col(i&1?'#26e0ff':'#ff35c8');g.box(x-.05,x+.05,.9,h-3.3,.47,.55,13);g.box(x-.7,x+.7,h-2.45,h-2.3,.6,.7,61)}
    const wide=/Elysium/.test(b.name);g.mat(0,W.plain,T.screen).col('#fff').face(-L/2+1.6,L/2-1.6,wide?5:4.4,min(h-3.6,10),.12,0,0,2,1);g.mat(0,W.plain).col('#17131f').box(-L/2,L/2,h-2.3,h+1.4,0,.75,61);g.mat(0,W.plain,T.led).col('#ff35c8').box(-L/2,L/2,h+1.4,h+1.55,.55,.8,29);g.mat(0,W.plain,T.led).col('#26e0ff').box(-L/2,L/2,h-2.45,h-2.3,.55,.8,45);g.mat(0,W.plain).col('#0f0c14').box(-2.6,2.6,2.7,3.5,0,1.8,61);g.mat(0,W.plain,T.bulbs).col('#ff7ae0').face(-2.6,2.6,2.75,3.45,1.82,0,0,13,2);
    side(sg,b,v,0);sg.name(b.name+'|club',0,h-.45,.82,min(3.4,(L-1)*120/620),L-1);sg.blade('CLUB',L/2-.8,3.8,.3,1.5,5.6);if(!wide&&h>15){g.mat(0,W.plain,T.screen).col('#fff').face(-L/2+1,L/2-1,12,h-4,.14,0,0,2,3)}}
};

/* ================================================================= detail (near only) ================================================================= */
export function detail(g,b,s){for(const _ of detailSteps(g,b,s));}
/** the same in small steps, for the streamed tiles */
export function*detailSteps(g,b,s){g.seed=b.seed%251;const R=makeRng(b.seed^0x3c3c),v=s.vols[0],L=side(g,b,v,0),D=DOORS[s.door],dx=D.w/2,nb=b._nb,st=s.st;
  /* door niche + frame */
  const dz=-.42;g.ao(.8,1).mat(0,s.wal).col(s.col,.8);g.quad(-dx,0,0,-dx,0,dz,-dx,D.h,dz,-dx,D.h,0);g.quad(dx,0,dz,dx,0,0,dx,D.h,0,dx,D.h,dz);g.ao(.55).quad(-dx,D.h,dz,dx,D.h,dz,dx,D.h,0,-dx,D.h,0);
  g.ao(1).mat(0,W.conc).col('#8d8a82').flat(-dx,dx,dz,.02,.015);
  if(s.shop&&D.slide){const m=doorPicture(b),z=dz-.07;g.mat(0,W.plain,T.view).col('#ffffff').quad(-dx,0,z,dx,0,z,dx,D.h,z,-dx,D.h,z,m*10+1.7-dx,0,m*10+1.7+dx,D.h)}   // glass doors look into the same shop as the windows
  else{const V=-1.9;g.mat(0,W.stucco,T.inside).col(s.shop?'#d8cdb8':'#b9a07c');g.quad(-dx,0,V,dx,0,V,dx,D.h,V,-dx,D.h,V);g.quad(-dx,0,dz,-dx,0,V,-dx,D.h,V,-dx,D.h,dz);g.quad(dx,0,V,dx,0,dz,dx,D.h,dz,dx,D.h,V);g.quad(-dx,D.h,V,dx,D.h,V,dx,D.h,dz,-dx,D.h,dz);g.mat(0,W.wood,T.inside).col('#6b4a30').flat(-dx,dx,V,dz,.01)}
  const fc=s.shop&&D.slide?'#4c5358':s.trim,ft=.13;g.ao(1).mat(0,W.plain).col(fc);g.box(-dx-ft,-dx,0,D.h+ft,-.1,.09,13);g.box(dx,dx+ft,0,D.h+ft,-.1,.09,13);g.box(-dx,dx,D.h,D.h+ft,-.1,.09,33);
  if(D.n===1||!D.slide){g.mat(0,W.plain,T.glow).col('#ffd9a0').box(-.14,.14,D.h+.2,D.h+.42,.05,.25,61)}
  if(st==='villa'||st==='house')g.mat(0,W.ashlar).col('#d8d0be').ao(.7,1).box(-dx-.5,dx+.5,-.8,.015,.01,1.15,29);
  /* shop fascia + awning */
  const y1=s.gh,lm=!!LAND[st]&&st!=='varro'&&st!=='times',street=k=>nb[k].g>6;
  if(s.fasc&&!lm&&st!=='ware'){for(let k=0;k<4;k++){if(k===2||k&&!street(k))continue;const l=side(g,b,v,k);fascia(g,b,s,l,k,dx);if(s.st==='times'||(b.look||b.district)==='neon'){g.mat(0,W.plain,T.neon).col(s.neon).box(-l/2+.05,l/2-.05,2.62,2.68,.05,.2,45)}
      if((b.seed+k)%5<3&&s.g!==F.lobby&&s.g!==F.arcade&&s.kind!=='bar'){const a0=k?-l/2+.4:dx+.5,a1=l/2-.4;if(a1-a0>.8){awning(g,a0,a1,s.awn);if(!k)awning(g,-a1,-a0,s.awn)}}}}
  const f=DET[st];yield;
  for(let k=0;k<4;k++){if(k===2&&nb[2].g<2.4)continue;if(k&&nb[k].g<2.4)continue;const l=side(g,b,v,k);cornice(g,b,s,v,l,k);
    if(f)f(g,b,s,v,l,k,R);side(g,b,v,k);wear(g,b,s,v,l,k,b._bare?.[k],k?null:b._paint);yield}
  if(st==='tower'||st==='times')for(let k=0;k<4;k+=1){if(k&&!street(k))continue;const l=side(g,b,v,k);towerFoot(g,b,s,v,l,k)}
  /* canopies */
  side(g,b,v,0);if(!lm&&(b.kind==='hotel'||b.kind==='office'||b.kind==='estate'||b.kind==='apartment_lux')){const c=b.kind==='apartment_lux'?AWN[1+b.seed%3]:'#2c3034',o=b.kind==='apartment_lux'?3:2.1;if(b.kind==='apartment_lux'){g.mat(0,W.plain).col(c).ao(1);g.lathe(0,0,[[0,0]],1);const n=6;for(let i=0;i<n;i++){const a=PI*i/n,e=PI*(i+1)/n,r=1.5,q=.7;g.quad(cos(a)*r,2.55+sin(a)*q,o,cos(a)*r,2.55+sin(a)*q,.05,cos(e)*r,2.55+sin(e)*q,.05,cos(e)*r,2.55+sin(e)*q,o);g.tri3(0,2.55,o,cos(a)*r,2.55+sin(a)*q,o,cos(e)*r,2.55+sin(e)*q,o)}g.col('#c8a24a');for(const x of[-1.42,1.42])g.box(x-.04,x+.04,0,2.55,o-.12,o-.04,15)}
    else{g.mat(0,W.plain).col(c).ao(1).box(-2.6,2.6,2.75,3.45,0,o*.28,61);g.mat(0,W.plain).col(c).box(-2.2,2.2,2.72,2.86,0,o,61);g.mat(0,W.plain,T.glow).col('#ffe2b0');for(const x of[-1.4,0,1.4])g.quad(x-.2,2.71,.9,x+.2,2.71,.9,x+.2,2.71,1.3,x-.2,2.71,1.3)}}
  roofDetail(g,b,s,R)}
function cornice(g,b,s,v,l,k){if(s.crown==='none'||s.lowGable||['house','villa'].includes(s.st)||LAND[s.st]&&!['bank','cbank','casino','police'].includes(s.st))return;if(s.vols.length>1&&s.st!=='cbank'&&s.crown!=='cornice')return;const y=v.y1,e=l/2;
  if(s.crown==='cornice'){g.mat(0,W.plain).col(s.trim).ao(.85,1);g.box(-e,e,y-.75,y-.35,0,.22,61);g.box(-e-.05,e+.05,y-.35,y-.05,0,.5,61);g.box(-e-.1,e+.1,y-.05,y+.2,0,.68,61);const n=min(12,round(l/1.4));if(k===0)for(let i=0;i<n;i++){const x=-e+(i+.5)*l/n;g.box(x-.11,x+.11,y-.75,y-.35,.2,.46,13)}
    if(k===0&&n<12&&s.st!=='tene')for(let i=0;i<=n;i++){const x=-e+i*l/n;if(abs(x)<e-.2)g.box(x-.09,x+.09,y-1.05,y-.75,0,.16,61)}}
  else if(s.crown==='step'&&k===0){g.mat(0,W.stucco).col(s.col).ao(1).box(-l*.22,l*.22,y,y+1.6,-.2,.12,31);g.box(-l*.11,l*.11,y+1.6,y+2.5,-.2,.12,31);g.mat(0,W.plain).col(s.trim).box(-l*.22,l*.22,y+1.5,y+1.68,0,.2,61)}
  else{g.mat(0,W.plain).col(s.trim).ao(1).box(-e-.04,e+.04,y+(s.crown==='para'?.92:.7),y+(s.crown==='para'?1.06:.84),-.3,.12,61)}}
/** zig-zag iron fire escape over the bays x0..x1 */
function fireEscape(g,b,s,x0,x1,y1){const f=s.fh,n=floor((y1-s.gh-.4)/f),o=1.05,c='#23211f';g.mat(0,W.plain).col(c).ao(.9,1);for(let i=0;i<=n;i++){const y=s.gh+i*f+.22;if(y>y1-1.4)break;g.box(x0,x1,y-.07,y,.02,o,61);
    for(const h of[.5,.95]){g.quad(x0,y+h-.03,o,x1,y+h-.03,o,x1,y+h+.03,o,x0,y+h+.03,o);g.box(x0,x0+.05,y+h-.03,y+h+.03,.02,o,4);g.box(x1-.05,x1,y+h-.03,y+h+.03,.02,o,8)}
    const m=4;for(let j=0;j<=m;j++){const x=x0+.02+(x1-x0-.04)*j/m;g.quad(x-.022,y,o,x+.022,y,o,x+.022,y+.95,o,x-.022,y+.95,o)}
    if(i<n&&y+f<y1-1.4){const d=i&1?1:-1,a=d>0?x0+.5:x1-.5,e=d>0?x1-.6:x0+.6;{const z=.8,L=d>0?1:-1,X0=L>0?a:e,X1=L>0?e:a,Y0=L>0?y:y+f-.05,Y1=L>0?y+f-.05:y;g.quad(X0,Y0-.09,z,X1,Y1-.09,z,X1,Y1+.05,z,X0,Y0+.05,z);g.quad(X1,Y1-.09,.3,X0,Y0-.09,.3,X0,Y0+.05,.3,X1,Y1+.05,.3)}for(let q=1;q<8;q++){const t=q/8,x=a+(e-a)*t,yy=y+f*t;g.quad(x-.11,yy,.8,x+.11,yy,.8,x+.11,yy,.3,x-.11,yy,.3)}}}
  const y=s.gh+.22;g.beam(x0+.35,2.5,o-.15,x0+.35,y,o-.15,.05);g.beam(x0+.75,2.5,o-.15,x0+.75,y,o-.15,.05);for(let q=0;q<3;q++)g.beam(x0+.35,2.7+q*.35,o-.15,x0+.75,2.7+q*.35,o-.15,.035)}
function towerFoot(g,b,s,v,l,k){const e=l/2,stone=['lime','pre','grid','resi'].includes(s.tv);const n=cells(l,s.bay);g.mat(0,s.wal).col(s.trim).ao(.9,1);
  g.box(-e,e,s.gh-.12,s.gh+.22,0,.28,61);
  if(s.tv==='lime'){const y2=min(v.y1,s.fh*9);for(let i=0;i<=n;i+=1){const x=-e+l*i/n;g.box(max(-e,x-.22),min(e,x+.22),s.gh+.2,y2,0,.26,i%2?13:13)}g.box(-e,e,y2,y2+.4,0,.36,61)}
  if(s.tv==='pre'){g.box(-e,e,s.gh+s.fh*2-.1,s.gh+s.fh*2+.2,0,.3,61)}
  if(s.tv==='pre'&&s.stone){const y=s.gh+s.stone*s.fh;g.box(-e,e,y-.14,y+.16,0,.3,61);quoins(g,e,y+.2,min(v.y1-.8,y+s.fh*6),s.stoneC)
    for(let i=0;i<n;i++)for(let f=1;f<min(round(v.y1/s.fh),7);f++){const x=-e+(i+.5)*l/n,Y=f*s.fh;g.mat(0,W.stucco).col(s.stoneC).ao(.9,1);g.box(x-.78,x+.78,Y+2.64,Y+2.9,0,.17,f>3?33:45);g.box(x-.12,x+.12,Y+2.6,Y+3,0,.22,f>3?33:45)}}
  if(s.tv==='resi'){const bs=balconyStyle(b,s),R=makeRng(b.seed^0x33a1^k),c=l/n,two=b.seed&1;for(let f=1;f<min(18,round(v.y1/s.fh));f++)for(let i=0;i<n;i++){if(two?i&1:(i+f)&1)continue;const x=-e+c*i;balcony(g,x+c*.06,x+c*.95,f*s.fh+.05,1.35,bs,R,s.lite?f>6?2:f>3?1:0:f>7?1:0)}}}
function roofDetail(g,b,s,R){centre(g,b);for(const f of s.fine)f(g);if(['house','villa','varro','cbank'].includes(s.st)||s.lowGable||b.floors>14)return;const v=s.vols[0],M=s.mans,y=v.y1+(M?M.h:0);centre(g,b);const hw=v.w/2-1-(M?M.i:0),hd=v.d/2-1-(M?M.i:0);if(hw<1||hd<1)return;g.mat(0,W.plain).col('#3a3a3a').ao(1);
  // antenna, pipes, chimney
  const x=R.range(-hw,hw),z=hd*.75;g.beam(x,y,z,x,y+3.2,z,.06);for(let i=0;i<4;i++)g.beam(x-.7+i*.1,y+2+i*.33,z,x+.7-i*.1,y+2+i*.33,z,.035);
  g.mat(0,W.brick).col('#a88a7e');const cx=R.range(-hw,hw);g.box(cx-.4,cx+.4,y,y+1.9,-hd*.1-.3,-hd*.1+.3,31);g.mat(0,W.plain).col('#6d3a2a').cyl(cx,-hd*.1,.16,y+1.9,y+2.35,6);
  if(!M&&(s.st==='tene'||s.st==='brown')){for(let i=0;i<2;i++){const X=R.range(-hw,hw);dish(g,X,y+.75,v.z+v.d/2-.15)}}
  // life on the roof: terrace, washing, skylight, wherever nothing big stands
  const Q=makeRng(b.seed^0x2f19),free=(x0,x1,z0,z1)=>x0>v.x-hw&&x1<v.x+hw&&z0>v.z-hd&&z1<v.z+hd&&!s.solid.some(q=>x1>q[0]&&x0<q[1]&&z1>q[4]&&z0<q[5]),put=(w,d,fn)=>{for(let t=0;t<6;t++){const x=v.x+Q.range(-hw+w/2,hw-w/2),z=v.z+Q.range(-hd+d/2,hd-d/2);if(free(x-w/2,x+w/2,z-d/2,z+d/2)){fn(x,z);s.solid.push([x-w/2,x+w/2,y,y,z-d/2,z+d/2]);return}}},keep=s.solid.length;
  if(!b._board&&s.kind!=='warehouse'){if(Q.chance(.3))put(4.2,3.6,(x,z)=>deck(g,x-2.1,x+2.1,z-1.8,z+1.8,y,Q));if(Q.chance(.35))put(4.4,1.6,(x,z)=>roofLine(g,x-2,x+2,z,y,Q));if(Q.chance(.4))put(2,1.6,(x,z)=>skylight(g,x,z,y,1.8,1.4))}s.solid.length=keep}
const DET={
  tene(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2;
    if(k===0||s.fire&&b._nb[k].g>6){if(s.fire&&n>=3){let i=k?floor(n/2)-1:(b.seed&1?0:n-2);const x0=-e+i*bw+.25;fireEscape(g,b,s,x0,x0+2*bw-.5,v.y1-.6)}}
    g.mat(0,W.plain).col(s.trim).ao(.9,1).box(-e,e,s.gh-.05,s.gh+.13,0,.14,29);
    if(k===0){ // stone surround at the entrance
      if(!s.shop){const d=DOORS[s.door],x=d.w/2+.13;g.box(-x-.28,-x,0,d.h+.13,0,.2,13);g.box(x,x+.28,0,d.h+.13,0,.2,13);g.box(-x-.4,x+.4,d.h+.13,d.h+.5,0,.42,61)}
      if(s.kind==='home_start'){for(let f=1;f<5;f++)for(let i=0;i<n;i++){const x=-e+(i+.5)*bw,y=f*s.fh+.62;g.mat(0,W.plain).col('#8a5234').box(x-.6,x+.6,y-.24,y,.02,.3,61);g.mat(0,W.hedge).col('#d8e0c0').box(x-.56,x+.56,y,y+.18,.04,.28,29);g.mat(0,W.plain).col('#e2453a');for(let q=0;q<4;q++)g.box(x-.45+q*.28,x-.33+q*.28,y+.14,y+.26,.1,.22,29)}}
      // washing line across two bays
      if(n>3&&R.chance(.7)){const f=R.int(1,max(1,b.floors-2)),i=s.fire&&(b.seed&1)?n-2:0,x0=-e+(i+.2)*bw,x1=x0+bw*1.6,y=f*s.fh+s.fh*.98;g.mat(0,W.plain).col('#ddd').ao(1);g.beam(x0,y,.75,x1,y,.75,.025);g.col('#333').beam(x0,y,0,x0,y,.8,.04);g.beam(x1,y,0,x1,y,.8,.04);const m=5;for(let q=0;q<m;q++){const x=x0+.2+(x1-x0-.5)*q/m,w=R.range(.35,.6),h=R.range(.5,.95);g.mat(0,W.stucco).col(R.pick(['#e9e6dc','#c1473c','#3f6fa8','#e0b84a','#6f8f6a','#d98fa6','#2f3440']));g.quad(x,y-h,.8,x+w,y-h,.78,x+w,y,.75,x,y,.75);g.quad(x+w,y-h,.77,x,y-h,.79,x,y,.74,x+w,y,.74)}}}
    // graffiti on the plinth
    if(R.chance(k?.9:.45)){const p=wallSpot(b,k,l,R.range(2,2.7),R);if(p){const [x,w]=p,y=w<1.9?.5:.1;g.mat(R.pick([F.graf1,F.graf2,F.graf3]),s.wal).col(s.col).ao(1);graf(g,x-w/2,x+w/2,y,y+w,s.gh)}}
    if(R.chance(.6)){const x=-e+.25;g.mat(0,W.plain).col('#5a5550').ao(1).box(x-.07,x+.07,.2,v.y1-.6,0,.14,13)}},
  loft(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2;
    if(s.cast){g.mat(0,W.stucco).col(s.trim,1.06).ao(.92,1);for(let i=0;i<=n;i++){const x=-e+i*bw;for(let f=1;f<b.floors;f++){if(f>(k?2:4))break;const y=f*s.fh;g.box(max(-e,x-.16),min(e,x+.16),y+.3,y+s.fh-.32,0,.24,13);g.box(max(-e,x-.24),min(e,x+.24),y+s.fh-.42,y+s.fh-.26,0,.32,61)}}for(let f=1;f<b.floors;f++)g.box(-e,e,f*s.fh-.14,f*s.fh+.2,0,.34,61)}
    else{g.mat(0,W.plain).col(s.trim).ao(.9,1).box(-e,e,s.gh-.05,s.gh+.2,0,.22,61);if(k===0)for(let i=0;i<n;i++)for(let f=1;f<b.floors;f++){const x=-e+(i+.5)*bw,y=f*s.fh;const q=f>2?33:45;g.box(x-.72,x+.72,y+.36,y+.5,0,.22,q);g.box(x-.75,x+.75,y+2.6,y+2.86,0,.2,q)}
      if(s.fire&&k===0&&n>=3){const i=b.seed&1?0:n-2,x0=-e+i*bw+.2;fireEscape(g,b,s,x0,x0+2*bw-.4,v.y1-.6)}}
    if(k===0&&!s.shop){const d=DOORS[s.door],x=d.w/2+.13;g.mat(0,W.stucco).col(s.trim);g.box(-x-.32,-x,0,d.h+.2,0,.3,13);g.box(x,x+.32,0,d.h+.2,0,.3,13);g.box(-x-.45,x+.45,d.h+.2,d.h+.55,0,.55,61)}
    if(k===0&&s.shop)for(const x of[-e+.18,e-.18]){g.mat(0,W.stucco).col(s.trim).ao(.8,1).box(x-.18,x+.18,0,2.68,0,.2,13)}},
  brown(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2,t=s.trim;g.mat(0,W.stucco).col(t,1.12).ao(.9,1);g.box(-e,e,s.gh-.1,s.gh+.15,0,.16,61);
    if(k===0)for(let i=0;i<n;i++)for(let f=1;f<b.floors;f++){const x=-e+(i+.5)*bw;if(s.bow&&(s.bowSide<0?x<-DOORS[s.door].w/2-.6:x>DOORS[s.door].w/2+.6))continue;const y=f*s.fh;const q=f>2?33:45;g.box(x-.72,x+.72,y+2.62,y+2.9,0,.26,q);g.box(x-.68,x+.68,y+.34,y+.5,0,.2,q)}
    if(k!==0)return;
    if(s.stoop){ // door hood, side walls of the stoop, two low steps, iron area railings (walk-through at the door)
      const d=DOORS[s.door],x=d.w/2+.14;g.mat(0,W.stucco).col(t,1.12).ao(.85,1);g.box(-x-.3,-x,0,d.h+.15,0,.34,13);g.box(x,x+.3,0,d.h+.15,0,.34,13);g.box(-x-.5,x+.5,d.h+.15,d.h+.5,0,.7,61);
      const f=stripOut(b),q=f-.25;if(q>1.4){for(const c of[-1,1]){const a=c*(x+.34),z=min(1.9,q);g.mat(0,W.stucco).col(t,1.05).ao(.75,1);const lo=min(a,a+c*.34),hi=max(a,a+c*.34);g.quad(lo,0,z,hi,0,z,hi,.55,z,lo,.55,z);g.quad(lo,.55,z,hi,.55,z,hi,1.25,0,lo,1.25,0);const o=c>0?hi:lo;g.quad(c>0?o:o,0,c>0?z:0,o,0,c>0?0:z,o,c>0?1.25:.55,c>0?0:z,o,c>0?.55:1.25,c>0?z:0);const u=c>0?lo:hi;g.quad(u,0,c>0?0:z,u,0,c>0?z:0,u,c>0?.55:1.25,c>0?z:0,u,c>0?1.25:.55,c>0?0:z);g.mat(0,W.stucco).col(t).box(lo-.05,hi+.05,0,.95,z-.05,z+.35,31);
          fence(g,a+c*.55,c*(e-.05),q,.95,'#1b1c1e',.24);g.mat(0,W.hedge).col('#a9b98a').ao(.6,1);const p0=a+c*.8,p1=c*(e-.35);if(abs(p1-p0)>.8&&((b.seed>>2)&1))g.box(min(p0,p1),max(p0,p1),0,.75,q-.65,q-.15,29)}}}},
  house(g,b,s,v,l,k,R){const e=l/2;if(k===0){const w=min(l*.44,3.2),o=1.7;g.mat(0,W.wood).col('#e9e6dc').ao(1);const y=2.75;g.mat(0,s.tile).col('#a89c92').quad(-w,y,o,w,y,o,w,y+.7,0,-w,y+.7,0);g.mat(0,W.plain).col('#f2efe6');g.box(-w,w,y-.2,y,o-.12,o,61);for(const x of[-w+.08,-1.1,1.1,w-.08])g.box(x-.07,x+.07,0,y-.2,o-.14,o,15);
      const f=stripOut(b),q=f-.35;const L=b.w/2+min(b._nb[3].g,b._nb[1].g,5)/2-.15;for(const c of[-1,1]){const far=c*L,gx=s.garage&&c>0;const near=c*1.0;if(gx){fence(g,near,b.w/2-3.8,q,.85,'#f3f1ea',.2)}else fence(g,near,far,q,.85,'#f3f1ea',.2)}
      g.mat(0,W.brick).col('#b08a7c').box(-e+.8,-e+1.5,v.y1,v.y1+3.4,-v.d*.5-.4,-v.d*.5+.3,31)}},
  villa(g,b,s,v,l,k,R){const e=l/2,f=b.fh;if(s.classic){quoins(g,e,.1,v.y1-.3,'#f4eee0');g.mat(0,W.stucco).col('#f4eee0').ao(.9,1).box(-e-.05,e+.05,f-.06,f+.16,0,.12,61);g.box(-e-.02,e+.02,v.y1-.34,v.y1-.02,0,.3,61);const m=round(l/.7);g.col('#e6decc');for(let i=0;i<m;i++){const x=-e+(i+.5)*l/m;g.box(x-.07,x+.07,v.y1-.32,v.y1-.06,.28,.62,61)}}if(k===0){const o=2.6,w=min(4.2,e-.5);
      if(s.classic){g.mat(0,W.stucco).col('#f7f3e8');const xs=[-w,-w*.45,w*.45,w];for(const x of xs)g.ao(.8,1).lathe(x,o-.4,[[.34,0],[.34,.3],[.24,.42],[.21,f-.55],[.34,f-.3],[.34,f-.1]],10);g.ao(1).box(-w-.5,w+.5,f-.1,f+.4,0,o,61);balcony(g,-w-.4,w+.4,f+.42,o-.08,{kind:'bars',slab:'#f7f3e8',rail:'#26272a'},null)}
      else{g.mat(0,W.wood).col('#9a6a42').ao(1).box(-w-1,w+1,f-.12,f+.3,0,o,61);g.mat(0,W.plain).col('#2c2f31');for(const x of[-w-.8,w+.8])g.box(x-.08,x+.08,0,f-.12,o-.3,o-.14,15);g.mat(0,W.plain,T.glow).col('#ffd9a0').quad(-w,f-.13,.6,w,f-.13,.6,w,f-.13,.75,-w,f-.13,.75)}
      garden(g,b,s,R)}
    if(!s.classic){const y=s.vols[0].y1;g.mat(0,W.plain).col('#b8d0d8').ao(1).box(-e+.1,e-.1,y+.25,y+1.05,-.12,-.08,19)}},
  brickw(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2;g.mat(0,s.wal).col(s.col,.95).ao(.9,1);for(let i=0;i<=n;i++){const x=-e+i*bw;g.box(max(-e,x-.25),min(e,x+.25),0,v.y1,0,.22,13)}g.mat(0,W.plain).col('#8d8a80').box(-e,e,s.gh-.1,s.gh+.12,0,.26,61);if(s.fire&&k===0&&n>=3&&b.floors>2)fireEscape(g,b,s,-e+.4,-e+.4+bw*1.5,v.y1-.6)},
  ware(g,b,s,v,l,k,R){const n=cells(l,s.bay),e=l/2;g.mat(0,W.plain).col(s.trim).ao(1);if(s.wal<W.corr){g.mat(0,s.wal).col(s.col,.95);for(let i=0;i<=n;i++){const x=-e+i*l/n;g.box(max(-e,x-.28),min(e,x+.28),0,v.y1,0,.24,13)}}else for(const x of[-e+.1,e-.1])g.box(x-.1,x+.1,0,v.y1,0,.12,13);
    if(k===0){const d=DOORS.steel;g.mat(0,W.corr).col('#6f7679').ao(1);g.quad(-1.6,2.62,1.2,1.6,2.62,1.2,1.6,2.95,0,-1.6,2.95,0);const m=cells(l/2-d.w/2,s.gBay),q=(l/2-d.w/2)/m;for(const c of[-1,1])for(let i=0;i<m;i++){const x=c*(d.w/2+q*(i+.5));g.mat(0,W.plain).col('#15161a').ao(1);for(const a of[-q*.4,q*.4])g.box(x+a-.13,x+a+.13,.35,1,0,.28,61);g.mat(0,W.plain,T.glow).col('#ffd28a').box(x-.22,x+.22,min(4.9,v.y1-.6),min(5.1,v.y1-.4),0,.4,61)}
      if(s.kind==='garage'){for(let i=0;i<4;i++){g.mat(0,W.plain).col('#17181a').ao(.8,1).cyl(-e+.75,.55,.36,i*.24,.22+i*.24,10)}g.mat(0,W.plain,T.neon).col(s.neon).box(-e,e,v.y1-.25,v.y1-.12,.05,.16,61)}
      if(s.kind==='gang_hq'||s.wal===W.old){const p=wallSpot(b,k,l,2.8,R);if(p){const [x,w]=p;g.mat(R.pick([F.graf1,F.graf2,F.graf3]),s.wal).col(s.col);graf(g,x-w/2,x+w/2,.1,.1+w,s.gh)}}}
    if(s.lowGable&&k===1){centre(g,b);for(let i=0;i<3;i++)if(v.d>12){const z=(i-1)*v.d*.28;g.mat(0,W.plain).col('#8f9596').ao(1).lathe(v.x,z,[[.35,v.y1+v.w*.08-.2],[.35,v.y1+v.w*.08+.7],[.6,v.y1+v.w*.08+.75],[.5,v.y1+v.w*.08+1.1],[0,v.y1+v.w*.08+1.25]],8)}}
    if(k===1&&b._nb[1].g>4&&(b.look||b.district)==='hafen'){const o=g.sub(-l*.2,0,1.75);g.mat(0,W.corr,T.uv).col('#c3c6c4').ao(.8,1);g.lathe(0,0,[[1.5,0],[1.5,8],[.3,9.6],[0,9.7]],12,0,PI*2,3);g.pop(o)}},
  deco(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2,BS={...balconyStyle(b,s),slab:s.col};for(let f=1;f<b.floors;f++){const y=f*s.fh;g.mat(0,W.stucco).col(s.trim).ao(.9,1).box(-e-.03,e+.03,y+2.68,y+2.82,0,.42,61);if(k===0&&f%2===1)for(let i=0;i<n;i++){const x=-e+(i+.5)*bw;if(abs(x)<1.7||(i+f)%2)continue;balcony(g,x-1.2,x+1.2,y+.1,1,BS,R)}}
    if(k===0){const t=v.y1+3.2;g.mat(0,W.stucco).col(s.trim).ao(1).box(-.55,.55,s.gh+.2,t,0,.7,61);g.mat(0,W.plain,T.neon).col(s.neon);for(const x of[-.62,.62])g.box(x-.05,x+.05,s.gh+.3,t-.1,.55,.68,13);g.mat(0,W.plain,T.neon).col(s.neon2).box(-e,e,s.gh+.05,s.gh+.14,.05,.2,45)}},
  times(g,b,s,v,l,k,R){},
  police(g,b,s,v,l,k,R){const n=cells(l,s.bay),bw=l/n,e=l/2;quoins(g,e,s.gh+.3,v.y1-.8,s.trim);g.mat(0,W.ashlar).col(s.trim).ao(.9,1);g.box(-e-.02,e+.02,s.gh-.1,s.gh+.3,0,.2,61);g.box(-e,e,0,.6,0,.12,29);for(let i=0;i<n;i++)for(let f=1;f<min(round(v.y1/s.fh),7);f++){const x=-e+(i+.5)*bw,y=f*s.fh;g.box(x-.72,x+.72,y+.34,y+.5,0,.2,61);g.box(x-.78,x+.78,y+2.6,y+2.92,0,.14,45);g.box(x-.12,x+.12,y+2.56,y+3,0,.2,45)}},
  casino(g,b,s,v,l,k,R){g.mat(0,W.plain,T.bulbs).col('#ffd27a').ao(1).face(-l/2,l/2,b.fh+1.3,b.fh+1.7,.08,0,0,round(l*2),1)}
};
function graf(g,x0,x1,y0,y1,gh=3.5){const z=.03,sh=y=>.62+.38*min(1,y/gh);g.ao(sh(y0),sh(y1));   // same soiling as the wall around it
  g.face(x0,x1,y0,y1,z)}
/** free depth between facade and sidewalk */
function stripOut(b){return b._front}
function fence(g,x0,x1,z,h,c,st){const a=min(x0,x1),e=max(x0,x1);if(e-a<.3)return;const n=max(1,min(18,round((e-a)/st)));g.mat(0,W.plain).col(c).ao(1);const G=x=>g.gnd?g.gnd(x,z):0;for(const y of[.2,h-.12]){g.quad(a,y+G(a),z,e,y+G(e),z,e,y+.06+G(e),z,a,y+.06+G(a),z);g.quad(e,y+G(e),z-.03,a,y+G(a),z-.03,a,y+.06+G(a),z-.03,e,y+.06+G(e),z-.03)}for(let i=0;i<=n;i++){const x=a+(e-a)*i/n,y=G(x),w=st*.22;g.quad(x-w,y,z+.01,x+w,y,z+.01,x+w,y+h,z+.01,x-w,y+h,z+.01);g.quad(x+w,y,z-.04,x-w,y,z-.04,x-w,y+h,z-.04,x+w,y+h,z-.04)}}
/** villa plot: wall with open gate, drive, pool, hedge, lanterns */
function garden(g,b,s,R){const q=b._front-.45,X=b.w/2+min(4,min(b._nb[1].g,b._nb[3].g)/2)-.2,G=(x,z)=>g.gnd(x,z),wc=s.classic?'#ead9b8':'#e4e1d8',gw=1.7;
  const wall=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=max(1,round(L/3)),dx=(x1-x0)/L,dz=(z1-z0)/L,nx=-dz*.14,nz=dx*.14;for(let i=0;i<n;i++){const a=i/n,c=(i+1)/n,ax=x0+(x1-x0)*a,az=z0+(z1-z0)*a,bx=x0+(x1-x0)*c,bz=z0+(z1-z0)*c,ya=G(ax,az),yb=G(bx,bz),h=1.35;g.mat(0,W.stucco).col(wc).ao(.7,1);g.quad(ax-nx,ya-.4,az-nz,bx-nx,yb-.4,bz-nz,bx-nx,yb+h,bz-nz,ax-nx,ya+h,az-nz);g.quad(bx+nx,yb-.4,bz+nz,ax+nx,ya-.4,az+nz,ax+nx,ya+h,az+nz,bx+nx,yb+h,bz+nz);g.mat(0,W.plain).col('#f4efe2').ao(1).quad(ax-nx*1.5,ya+h,az-nz*1.5,bx-nx*1.5,yb+h,bz-nz*1.5,bx+nx*1.5,yb+h,bz+nz*1.5,ax+nx*1.5,ya+h,az+nz*1.5);
      g.mat(0,W.hedge).col('#a9b98a').ao(.7,1);const hx=nx*4,hz=nz*4;if(i%2===0){g.quad(ax-nx+hx*0,ya+h,az-nz,bx-nx,yb+h,bz-nz,bx-nx,yb+h+.5,bz-nz,ax-nx,ya+h+.5,az-nz);g.quad(bx+nx,yb+h,bz+nz,ax+nx,ya+h,az+nz,ax+nx,ya+h+.5,az+nz,bx+nx,yb+h+.5,bz+nz);g.quad(ax-nx,ya+h+.5,az-nz,bx-nx,yb+h+.5,bz-nz,bx+nx,yb+h+.5,bz+nz,ax+nx,ya+h+.5,az+nz)}}};
  // wall() expects its outside on the left of the direction, so run along +x for the street front
  const V=villaDrive(b),e=b.w/2+.3;wall(V.c<0?-e:-X,q,-gw-.3,q);wall(gw+.3,q,V.c>0?e:X,q);   // the wall ends at the garage drive
  {const x=V.c*(e-.05),y=G(x,q);g.mat(0,W.stucco).col(wc).ao(.7,1).box(x-.26,x+.26,y-.4,y+1.75,q-.26,q+.26,31);g.mat(0,W.plain).col('#f4efe2').ao(1).box(x-.32,x+.32,y+1.75,y+1.88,q-.32,q+.32,63)}
  for(const c of[-1,1]){const x=c*(gw+.3),y=G(x,q);g.mat(0,W.stucco).col(wc).ao(.7,1).box(x-.3,x+.3,y-.4,y+2.05,q-.3,q+.3,31);g.mat(0,W.plain).col('#f4efe2').ao(1).box(x-.36,x+.36,y+2.05,y+2.2,q-.36,q+.36,63);g.mat(0,W.plain,T.glow).col('#ffd9a0').box(x-.14,x+.14,y+2.2,y+2.55,q-.14,q+.14,63);
    // open iron gate leaf, folded inwards
    const gx=c*gw;g.mat(0,W.plain).col('#1d1e20').ao(1);for(const h of[.2,1.7])g.box(gx-.03,gx+.03,y+h,y+h+.07,q-1.75,q-.25,63);for(let i=0;i<8;i++){const z=q-.3-i*.2;g.box(gx-.018,gx+.018,y+.1,y+1.75+.25*sin(i/7*PI),z-.018,z+.018,15)}}
  // path
  g.mat(0,W.ashlar).col('#cfc6b2').ao(1);const m=4;for(let i=0;i<m;i++){const z0=2.6+(q-2.6)*i/m,z1=2.6+(q-2.6)*(i+1)/m,l=.06;g.quad(-1.1,G(-1.1,z1)+l,z1,1.1,G(1.1,z1)+l,z1,1.1,G(1.1,z0)+l,z0,-1.1,G(-1.1,z0)+l,z0)}
  // pool on the side without the drive
  const c=-V.c,p0=c>0?2.6:-X+.9,p1=c>0?X-.9:-2.6,z0=3,z1=q-1.2;if(p1-p0>4.4&&z1-z0>2.6){let yt=-9;for(const x of[p0,p1])for(const z of[z0,z1])yt=max(yt,G(x,z));yt+=.12;g.mat(0,W.ashlar).col('#e6dfcf').ao(.8,1);g.quad(p0,yt-2.5,z1,p1,yt-2.5,z1,p1,yt,z1,p0,yt,z1);g.quad(p0,yt-2.5,z0,p0,yt-2.5,z1,p0,yt,z1,p0,yt,z0);g.quad(p1,yt-2.5,z1,p1,yt-2.5,z0,p1,yt,z0,p1,yt,z1);const a=.8;g.ao(1);g.flat(p0,p0+a,z0,z1,yt);g.flat(p1-a,p1,z0,z1,yt);g.flat(p0+a,p1-a,z0,z0+a,yt);g.flat(p0+a,p1-a,z1-a,z1,yt);g.mat(0,W.mosaic,T.water).col('#5fd0e0').flat(p0+a,p1-a,z0+a,z1-a,yt-.1);
    g.mat(0,W.wood).col('#f0ece0');for(let i=0;i<2;i++){const x=(p0+p1)/2+(i-.5)*1.6;g.box(x-.3,x+.3,yt+.2,yt+.28,z0-.05,z0+.65,61);g.quad(x-.3,yt+.28,z0,x+.3,yt+.28,z0,x+.3,yt+.75,z0-.5,x-.3,yt+.75,z0-.5)}}}
/** Times-Square dressing, part of the base mesh because it shapes the night skyline */
LAND.times=(g,sg,b,s)=>{const R=makeRng(b.seed^0x1717);const v=s.vols[0],top=v.y1;for(let k=0;k<4;k++){if(k&&b._nb[k].g<6)continue;const l=side(g,b,v,k),e=l/2;let y=s.gh+1.1;const lim=min(top-1,s.gh+30);let i=0;
    while(y<lim-3){const h=min(R.range(4.5,10),lim-y),w=min(l-.8,h*R.range(1.4,2.6)),x=R.range(-1,1)*(e-.4-w/2);g.mat(0,W.plain).col('#121317').ao(1).box(x-w/2-.2,x+w/2+.2,y-.2,y+h+.2,0,.5,61);
      if((i+b.seed)%3===2&&h<8){side(sg,b,v,k);sg.ad(R.int(0,5),x,y+h/2,.56,min(w,h*2),h)}else g.mat(0,W.plain,T.screen).col('#fff').face(x-w/2,x+w/2,y,y+h,.53,0,0,max(1,w/h),1);
      if(w<l*.6&&l-w>6){const x2=x>0?-e+2.2:e-2.2;g.mat(0,W.plain).col('#121317').box(x2-1.6,x2+1.6,y,y+h,0,.4,61);g.seed=(g.seed+37)%251;g.mat(0,W.plain,T.screen).col('#fff').face(x2-1.4,x2+1.4,y+.2,y+h-.2,.43,0,0,.4,1)}
      g.seed=(g.seed+53)%251;y+=h+.7;i++}
    g.mat(0,W.plain,T.led).col(s.neon2).box(-e,e,s.gh+.35,s.gh+.75,.02,.3,61);
    g.mat(0,W.plain,T.neon).col(s.neon);for(const x of[-e+.12,e-.12])g.box(x-.1,x+.1,lim,top,0,.16,13)}
  const t=s.top;if(b.floors>20){const l=side(g,b,t,0);g.mat(0,W.plain,T.screen).col('#fff').face(-l*.36,l*.36,t.y1-9,t.y1-1.5,.12,0,0,2,1)}};
/** solid garden walls, fences, stoops and pools: add(lx,lz,hx,hz,h,abs) in the front frame of the building (z = distance from the facade) */
export function yardBoxes(b,s,add,G){const f=b._front;
  if(s.st==='villa'){const q=f-.45,X=b.w/2+min(4,min(b._nb[1].g,b._nb[3].g)/2)-.2;const V=villaDrive(b);for(const c of[-1,1]){const n=3,E=c===V.c?b.w/2+.5:X;for(let i=0;i<n;i++){const a=1.7+(E-1.7)*i/n,e=1.7+(E-1.7)*(i+1)/n;add(c*(a+e)/2,q,(e-a)/2,.16,1.8,'wall')}}
    const c=-V.c,p0=c>0?2.6:-X+.9,p1=c>0?X-.9:-2.6,z0=3,z1=q-1.2;if(p1-p0>4.4&&z1-z0>2.6){let yt=-9;for(const x of[p0,p1])for(const z of[z0,z1])yt=max(yt,G(x,z));add((p0+p1)/2,(z0+z1)/2,(p1-p0)/2,(z1-z0)/2,null,'pool',yt+.12)}}
  if(s.st==='house'){const q=f-.35,L=b.w/2+min(b._nb[3].g,b._nb[1].g,5)/2-.15;for(const c of[-1,1]){const far=s.garage&&c>0?b.w/2-3.8:L;if(far>1.3)add(c*(1+far)/2,q,(far-1)/2,.06,.95,'fence')}}
  if(s.st==='brown'&&s.stoop&&f-.25>1.4){const q=f-.25,x=DOORS[s.door].w/2+.14,e=b.w/2;for(const c of[-1,1]){const z=min(1.9,q);add(c*(x+.51),z/2+.15,.22,z/2+.15,1,'fence');const a=x+.89;if(e-.05-a>.3)add(c*(a+e-.05)/2,q,(e-.05-a)/2,.05,.95,'fence')}}}
