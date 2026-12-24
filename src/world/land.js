// Natural ground of everything outside the old city: coast outlines, elevation, river, reservoir. Pure functions, no state, no rendering.
// Roads, pads and tiles are laid over it in ground.js. Metres, x east, z south.
import {makeRng,lerp} from '../core/util.js';
export const SEA=-1.2,DEEP=-8;
/** the old city: its ground, blocks and random sequence stay exactly as they are */
export const CORE={x0:-430,x1:830,z0:-740,z1:700},inCore=(x,z)=>x>CORE.x0&&x<CORE.x1&&z>CORE.z0&&z<CORE.z1;
/** tile grid of the streamed world; the old city covers 5 x 6 whole tiles */
export const TX=252,TZ=240,OX=-430,OZ=-740,TI0=-9,TI1=10,TJ0=-7,TJ1=11;
/** edge of the playable world (interiors start at x = 2500) */
export const WORLD={x0:-2698,x1:2200,z0:-2420,z1:2140};
export const LAKE=58;                                                   // water level of the reservoir
const R=makeRng(90210),TAB=new Float32Array(65536);for(let i=0;i<65536;i++)TAB[i]=R();
/** value noise 0..1, one lattice cell per unit */
export const vn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=i&255,b=i+1&255,c=(j&255)<<8,d=(j+1&255)<<8;return(TAB[a|c]*(1-u)+TAB[b|c]*u)*(1-v)+(TAB[a|d]*(1-u)+TAB[b|d]*u)*v};
export const fbm=(x,z)=>vn(x,z)*.55+vn(x*2.1+17,z*2.1+5)*.28+vn(x*4.3+41,z*4.3+11)*.17;
/** smooth step from a (0) to b (1); a may be the larger one */
export const ss=(a,b,v)=>{v=(v-a)/(b-a);v=v<0?0:v>1?1:v;return v*v*(3-2*v)};
const smin=(a,b,k)=>{const h=Math.max(0,Math.min(1,.5+.5*(b-a)/k));return b+(a-b)*h-k*h*(1-h)};
/** 1 inside the rectangle, fading to 0 over f metres outside */
const box=(x,z,x0,x1,z0,z1,f)=>1-ss(0,f,Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1)));
/* ---- coasts: outline, slope of the shore (rise per metre), roughness of the line in metres ---- */
const poly=(id,wob,p)=>{const P={id,wob,p,x0:1e9,x1:-1e9,z0:1e9,z1:-1e9};for(const [x,z] of p){P.x0=Math.min(P.x0,x);P.x1=Math.max(P.x1,x);P.z0=Math.min(P.z0,z);P.z1=Math.max(P.z1,z)}return P};
export const COAST=[
  poly('main',26,[[-620,-880],[-590,-600],[-560,-330],[-585,-60],[-560,240],[-640,520],[-610,830],[-760,1180],[-900,1460],[-1250,1640],[-1700,1560],[-2080,1700],[-2420,1400],[-2560,900],[-2500,300],[-2590,-300],[-2520,-900],[-2590,-1500],[-2450,-2080],[-2000,-2290],[-1400,-2230],[-900,-2310],[-300,-2240],[300,-2310],[900,-2230],[1350,-2080],[1560,-1700],[1480,-1300],[1240,-980],[1010,-880],[700,-905],[420,-865],[150,-895],[-100,-862],[-350,-905]]),
  poly('air',5,[[960,-560],[1300,-650],[1800,-610],[2080,-520],[2110,640],[1900,745],[1200,765],[980,640],[935,200],[950,-250]]),
  poly('sued',24,[[-470,1010],[-200,935],[150,965],[480,925],[720,1040],[765,1300],[640,1560],[420,1800],[215,1905],[190,1770],[110,1735],[40,1780],[20,1925],[-250,1900],[-520,1700],[-600,1350]]),
  poly('marsch',22,[[960,960],[1300,905],[1640,1010],[1780,1300],[1650,1620],[1350,1800],[1050,1700],[920,1400]]),
  poly('leucht',9,[[600,1850],[690,1815],[755,1880],[720,1965],[630,1960]])];
/** signed distance to an outline, positive inside */
const inside=(P,x,z)=>{const p=P.p;let d=1e18,s=1;for(let i=0,j=p.length-1;i<p.length;j=i++){const ax=p[i][0],az=p[i][1],ex=p[j][0]-ax,ez=p[j][1]-az,wx=x-ax,wz=z-az,t=Math.max(0,Math.min(1,(wx*ex+wz*ez)/(ex*ex+ez*ez))),bx=wx-ex*t,bz=wz-ez*t;d=Math.min(d,bx*bx+bz*bz);const c1=z>=az,c2=z<p[j][1],c3=ex*wz>ez*wx;if(c1&&c2&&c3||!c1&&!c2&&!c3)s=-s}return-s*Math.sqrt(d)};
const segD=(x,z,a,b)=>{const ex=b[0]-a[0],ez=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez)));return[Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t),t]};
const lineD=(x,z,L)=>{let d=1e9,q=0;for(let i=0;i<L.length-1;i++){const[e,t]=segD(x,z,L[i],L[i+1]);if(e<d){d=e;q=(i+t)/(L.length-1)}}return[d,q]};
/* ---- water inland ---- */
export const RIVER=[[-612,-1420],[-690,-1290],[-668,-1150],[-700,-1010],[-640,-840]];         // sea level, from the foot of the dam to the bay
export const LAKE_AXIS=[[-600,-1545],[-520,-1700],[-430,-1850],[-300,-2010]];                  // reservoir behind the dam
export const DAM={a:[-712,-1476],b:[-508,-1446],y:62};
const lakeR=q=>70+46*Math.sin(Math.min(1,q*1.25)*Math.PI*.8);
/** distance inside the reservoir's shore line (negative outside) */
export const lakeIn=(x,z)=>{if(x<-820||x>-120||z<-2200||z>-1380)return-999;const[d,q]=lineD(x,z,LAKE_AXIS);return lakeR(q)-d+(vn(x/42,z/42)-.5)*26};
export const QUARRY={x:-1390,z:-1960,r:150};
/** elevation wanted at (x,z) when no coast is near */
function elev(id,x,z){
  if(id==='air')return 3.4;
  if(id==='marsch'){const m=vn(x/46,z/46)*.6+vn(x/19+7,z/19)*.4;return lerp(-2.5,1.9,ss(.28,.66,m))}
  if(id==='leucht')return 5+3*fbm(x/60,z/60);
  if(id==='sued'){const hill=Math.exp(-(((x+300)/210)**2+((z-1560)/190)**2));return 3.4+hill*27*(.7+.6*fbm(x/90,z/90))+3.2*fbm(x/110,z/110)*ss(40,220,Math.hypot(x-130,z-1240))}
  // mainland: industry flats, suburbs, farmland, wooded hills
  const roll=fbm(x/420,z/420),fine=fbm(x/95,z/95);
  const flat=box(x,z,-1010,-500,-700,1000,130);                                                 // refinery, rail yard, harbour
  const sub=box(x,z,-1900,-950,-640,620,240);                                                   // suburbs: gentle
  let h=lerp(9+34*roll*roll*1.7+fine*3,6+roll*9,sub);h=lerp(h,3.4,flat);
  const n=ss(-760,-1250,z);h+=n*box(x,z,-2700,-900,-2600,-1000,260)*(4+44*fbm(x/330+9,z/330));h+=26*ss(.5,.85,vn(x/260+50,z/260))*box(x,z,-2700,-1000,760,1700,200);   // hinterland rolls higher
  const k=box(x,z,-560,1240,-2600,-880,430);                                                    // wooded hills
  if(k>0){const up=ss(-930,-1720,z),back=1-.45*ss(-2000,-2330,z),r1=1-Math.abs(vn(x/300+3,z/300)*2-1),r2=1-Math.abs(vn(x/130,z/130+8)*2-1);
    const top=25+up*back*(26+70*vn(x/430+2,z/430+4)+82*r1*r1*r1+17*r2)+ss(-900,-1150,z)*18*r2*r1+fine*6;h=lerp(h,top,k)}
  const notch=Math.exp(-(((x-46)/95)**2))*ss(-1130,-900,z);h=lerp(h,17,notch);                  // gap where the north bridge lands
  const peak=Math.exp(-(((x-420)/150)**2+((z+1850)/140)**2));h=lerp(h,172,peak*.92);            // summit of the observatory
  // reservoir basin and the gorge below the dam
  if(x>-1000&&x<60&&z<-600&&z>-2350){const li=lakeIn(x,z);if(li>-170){const rim=LAKE+9+7*fine;h=lerp(h,Math.max(h,rim),ss(-170,-20,li));if(li>-26)h=li>0?LAKE-1-Math.min(17,li*.42):Math.min(h,LAKE-1+(-li)*.5);else h=smin(h,LAKE+12+(-li-26)*(1.25+.5*fine),6)}
    const[d,q]=lineD(x,z,RIVER),bed=13+q*q*26,side=lerp(1.15,.32,ss(.15,.8,q));const g=SEA-2.4+Math.max(0,d-bed)*side;if(g<h)h=smin(g,h,6)}
  const qd=Math.hypot(x-QUARRY.x,z-QUARRY.z)+(vn(x/33,z/33)-.5)*34;                             // terraced pit
  if(qd<QUARRY.r+30){const dep=Math.max(0,Math.min(1,(QUARRY.r-qd)/92))*32,st=8,f=dep/st,t=Math.floor(f)+ss(.7,1,f%1);h=lerp(h,Math.max(h,30),ss(QUARRY.r+30,QUARRY.r,qd))-t*st}
  return h}
/** dredged harbour basins in front of the quays: rectangle, depth, slope of the banks */
const BASIN=[{x0:-640,x1:-500,z0:-30,z1:300,y:-7.5,k:.85},{x0:60,x1:170,z0:1700,z1:1800,y:-5.5,k:.55}];
const SLOPE={main:.11,air:.75,sued:.075,marsch:.05,leucht:.8};
/** natural ground height, valid outside CORE (inside it returns the sea bed) */
export function natural(x,z){let b=DEEP;for(const P of COAST){if(x<P.x0-110||x>P.x1+110||z<P.z0-110||z>P.z1+110)continue;
    let s=inside(P,x,z);if(s<-90)continue;const cliff=P.id==='main'?box(x,z,-520,1420,-2600,-800,160):0,near=ss(230,60,s);
    if(near>0)s+=((vn(x/150+P.wob,z/150)-.5)*2*P.wob+(vn(x/37,z/37)-.5)*P.wob*.5)*near;
    let k=SLOPE[P.id];if(cliff>0){k=lerp(k,1.25,cliff*(1-.93*Math.exp(-(((x-1290)/150)**2+((z+1010)/140)**2))));}else if(P.id==='main')k=lerp(k,.7,box(x,z,-800,-500,-620,820,120));   // rock armour along the industry shore
    k*=lerp(.65+1.1*vn(x/210+31,z/210),1,ss(.2,.6,k));
    let h;if(s<=0)h=SEA+s*Math.max(.12,Math.min(k,.5));else{const e=elev(P.id,x,z)-SEA;h=e<=0?SEA+Math.max(e,-s*.08):SEA+smin(s*k,e,Math.min(4+cliff*10,Math.max(.4,e*.5)));if(h<SEA&&e>0)h=SEA+Math.min(e,s*k*.5)}
    if(h>b)b=h}
  for(const q of BASIN){const d=Math.max(q.x0-x,x-q.x1,q.z0-z,z-q.z1);if(d<20)b=Math.min(b,q.y+Math.max(0,d)*q.k)}
  return b<DEEP?DEEP:b}
/** surface of the water at (x,z): reservoir or sea */
export const waterLevel=(x,z)=>x>-820&&x<-120&&z<-1470&&z>-2200&&lakeIn(x,z)>-30?LAKE:SEA;
