// Ground around the houses of the regions: garden paths, drives, forecourts and the cars parked on them. Runs once with the city data.
import {addPatch,groundHeight,state} from './ground.js';
import {makeSpec} from './building-styles.js';
import {hash} from '../core/util.js';
const FORE={strand:'sidewalk',hafen:'asphalt',altstadt:'sidewalk'};
export function dressHouses(city){city.patches=[];
  for(const b of city.buildings){if(!b.outer)continue;const s=b._spec=makeSpec(b),c=Math.cos(b.yaw),n=Math.sin(b.yaw),L=b.set||0;if(L<.3)continue;const at=(u,v)=>[b.door.x+u*c+v*n,b.door.z-u*n+v*c];
    const patch=(u,hu,surf,style,len=L)=>{const[x,z]=at(u,0),p=addPatch({x,z,yaw:b.yaw,hu,len:len-.02,y0:b.y-.03,surf,style,b:b.id});city.patches.push(p);return p};
    const car=(u,v,turn=0)=>{const[x,z]=at(u,v);city.parking.push({x,z,yaw:b.yaw+turn,edge:b.edge,yard:true})};
    if(b.kind==='house'||b.kind==='villa'){patch(0,b.kind==='villa'?1.1:.7,'sidewalk','path');if(s.garage){const u=b.w/2-1.8;patch(u,1.65,'sidewalk','drive');if(L>5.5&&hash(b.seed,11)<.55)car(u,Math.min(L-2.7,L*.5+.4),hash(b.seed,12)<.7?Math.PI:0)}}
    else if(b.kind==='apartment'&&L>1.5)patch(0,1.2,'sidewalk','path');
    else{const f=FORE[b.look]||'sidewalk',hu=b.w/2+(b.look==='altstadt'?0:.7);patch(0,hu,f,f==='asphalt'?'yard':L>9?'lot':'fore');if(L>4.8&&b.kind!=='kiosk'){const m=Math.floor((b.w/2-2.2)/2.7);for(let i=1;i<=m;i++)for(const sd of[-1,1])if(hash(b.seed,i,sd+5)<.42)car(sd*i*2.7,Math.max(2.9,L-2.8),hash(b.seed,i,sd+9)<.6?Math.PI:0)}}}
  /* cars in the marked bays of the car parks: columns of 2.7 m, double rows every 17 m (the pattern of the ground shader) */
  for(const p of state().pads){if(p.kind!=='lot')continue;let e=0,d=1e9;for(const o of city.edges)for(let i=0;o.pts&&i<o.pts.length;i+=3){const h=Math.hypot(o.pts[i]-p.x,o.pts[i+2]-p.z);if(h<d){d=h;e=o.id}}
    const m=Math.floor(p.hx/2.7-.5),q=p.id==='mietwagen'?.5:.36;
    for(let j=0;j*17<2*p.hz;j++)for(const s of[-1,1])for(let i=-m;i<m;i++){const v=j*17+s*2.6+1.2-p.hz,h=hash(p.x|0,i,j*2+s);if(Math.abs(v)>p.hz-2.4||h>q)continue;const u=(i+.5)*2.7;city.parking.push({x:p.x+u*p.c+v*p.s,z:p.z-u*p.s+v*p.c,yaw:p.yaw+(h<q*.6?0:Math.PI),edge:e,yard:true})}}
  return city}
