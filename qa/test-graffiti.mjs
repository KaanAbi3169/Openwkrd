// no painting may lie across a window, shop front or door: checks every ground-level painting against the bare wall the building reports
import {launch} from './lib.mjs';const g=await launch({q:'tier=1&off=traffic,peds,police',w:480,h:270,dpr:1});
const r=await g.ev(()=>{const G=__G,B=G.city.buildings,o={withWall:0,none:0,signs:0,bad:[]};const spans=b=>b._bare?.[0]||[];for(const b of B)spans(b).length?o.withWall++:o.none++;
 let mesh=null;const hits=[];const seen=G.props.paintings;for(const q of seen){o.signs++;let best=null,bd=1e9;for(const b of B){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=q.x-b.door.x,dz=q.z-b.door.z,u=dx*c-dz*s,v=dx*s+dz*c;if(Math.abs(v)<.3&&Math.abs(u)<b.w/2&&Math.abs(v)<bd){bd=Math.abs(v);best=[b,u]}}
  if(!best)continue;const [b,u]=best;if(!spans(b).some(([a,z])=>u-q.w/2>=a-.02&&u+q.w/2<=z+.02))o.bad.push([b.id,+u.toFixed(2),q.w])}return o});
console.log(JSON.stringify({...r,bad:r.bad.slice(0,5)}));console.log(r.signs>20&&!r.bad.length?'ok   street paintings on bare wall only':'FAIL street paintings '+r.bad.length,r.signs);const e=await g.errors();if(e.length)console.log('FAIL errors',e);await g.close();
