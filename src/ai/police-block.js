// Roadblocks on the predicted route: two cars across the road, officers behind them, barriers that fly, a spike strip that eats tyres.
import {wrap,dist2} from '../core/util.js';
import {inView} from './police-data.js';
export default function createBlocks(G,S){const T=G.THREE,blocks=[];const B={blocks};let geo,mat,bgeo,bmat;
  function spikeGeo(){const p=[],c=[],tri=(a,b,d,col)=>{for(const v of [a,b,d]){p.push(...v);c.push(...col)}};const L=.5,dk=[.035,.035,.04],me=[.55,.57,.6],ye=[.7,.5,.03];
    // unit strip: 1 m wide, tiled over the road
    for(let i=0;i<8;i++){const x=-.5+i/8,X=x+1/8,k=i%4<1?ye:dk;tri([x,.05,-L/2],[x,.05,L/2],[X,.05,L/2],k);tri([x,.05,-L/2],[X,.05,L/2],[X,.05,-L/2],k);for(const z of [-.14,.12]){const m=x+1/16,w=.022;tri([m-w,.05,z+w],[m+w,.05,z+w],[m,.17,z],me);tri([m+w,.05,z+w],[m,.05,z-w],[m,.17,z],me);tri([m,.05,z-w],[m-w,.05,z+w],[m,.17,z],me)}}
    for(const z of [-L/2,L/2]){const a=[-.5,0,z],b=[.5,0,z],d=[.5,.05,z],e=[-.5,.05,z];if(z>0){tri(a,b,d,dk);tri(a,d,e,dk)}else{tri(b,a,e,dk);tri(b,e,d,dk)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g}
  const init=()=>{if(geo)return;geo=spikeGeo();mat=new T.MeshLambertMaterial({vertexColors:true});bgeo=G.assets.packs?.street?.barrier||null;bmat=new T.MeshLambertMaterial({vertexColors:true,color:new T.Color(3.2,.95,.3)})};

  /** Walk the graph straight on from the player's heading; returns a mid-edge point `dist` metres ahead. */
  B.predict=(dist)=>{const t=S.target,ci=G.city,q=ci.nearestEdge(t.x,t.z);let e=q.edge;if(q.dist>e.w/2+6)return null;const A=ci.nodes[e.a],Bn=ci.nodes[e.b],l=Math.hypot(t.vx,t.vz);if(l<4)return null;
    const fwd=((Bn.x-A.x)*t.vx+(Bn.z-A.z)*t.vz)>0;let from=fwd?e.a:e.b,got=fwd?e.len-q.t:q.t;
    for(let k=0;k<8;k++){/* bridges are closed at the far head */if(e.bridge&&(k>0||got>dist))return{edge:e,from,t:e.len-22,bridge:e.bridge};if(got>=dist&&k>0)return{edge:e,from,t:e.len/2};const to=ci.other(e,from),N=ci.nodes[to],F=ci.nodes[from];const h=Math.atan2(N.x-F.x,N.z-F.z);let b=null,bs=9;for(const id of N.edges){if(id===e.id)continue;const o=ci.edges[id],M=ci.nodes[ci.other(o,to)],a=Math.abs(wrap(Math.atan2(M.x-N.x,M.z-N.z)-h))+(o.lanes>1?0:.2);if(a<bs){bs=a;b=o}}if(!b)return null;e=b;from=to;got+=e.len}
    return null};

  /** Bridge head nearest to the player: closes the way to the other land mass (4+ stars). */
  B.bridgeHead=()=>{const t=S.target,ci=G.city;let b=null,bd=230;for(const e of ci.edges){if(!e.bridge||blocks.some(q=>q.bridge===e.bridge))continue;for(const from of [e.a,e.b]){const p=ci.lanePoint(e,from,e.len-22,0,{}),d=dist2(p.x,p.z,t.x,t.z);const near=ci.nodes[from];if(d>=80&&d<bd&&dist2(near.x,near.z,t.x,t.z)<d){bd=d;b={edge:e,from,t:e.len-22,bridge:e.bridge}}}}return b};
  B.tryPlace=(r,forced)=>{if(blocks.length>=2)return false;if(forced)return place(r,forced);const b=S.stars>=4&&B.bridgeHead();if(b&&place(r,b))return true;
    // straight avenues are visible for a long way: near only when hidden, otherwise far out in the haze
    const p=B.predict(120);if(p&&place(r,p))return true;const q=B.predict(200);return !!q&&place(r,q)};
  const place=(r,p)=>{const ci=G.city,o=ci.lanePoint(p.edge,p.from,p.t,0,{}),A=ci.nodes[p.from],N=ci.nodes[ci.other(p.edge,p.from)];const u=p.t/p.edge.len,cx=A.x+(N.x-A.x)*u,cz=A.z+(N.z-A.z)*u,yaw=o.yaw,s=Math.sin(yaw),k=Math.cos(yaw);
    if(dist2(cx,cz,S.target.x,S.target.z)<75||S.cars.busy(cx,cz,16))return false;const y=G.collision.groundAt(cx,cz);if(dist2(cx,cz,S.target.x,S.target.z)<150&&inView(G,cx,y+1,cz,60))return false;
    init();const units=[],w=p.edge.w;const off=Math.min(w*.27,4.2);
    for(const sd of [-1,1]){if(S.cars.units.length>=S.cap())break;const un=S.cars.spawn({model:r.model,x:cx-k*off*sd,z:cz+s*off*sd,yaw:yaw+Math.PI/2+sd*.22,crew:2,swat:r.swat,weapons:r.weapons,state:'block'});if(un)units.push(un)}
    if(!units.length)return false;for(const un of units){for(const c of un.crew){c.a.leaveVehicle?.();c.state='engage';c.cover=null;c.react=.4;c.block=true;
        const q=un.v.pos,side=(Math.random()-.5)*2.4;c.a.warp?.(q.x+s*2.2-k*side,q.z+k*2.2+s*side,yaw+Math.PI)}un.v.controls.siren=true}
    const b={units,bridge:p.bridge||null,x:cx,z:cz,yaw,s,k,w,t:0,near:1e9,passed:0,spikes:null,bar:[]};
    // spikes 11 m in front of the cars (towards the player), leaving a gap on one side
    const sx=cx-s*11,sz=cz-k*11,gap=Math.random()<.5?-1:1,sw=w*.72;b.spike={x:sx-k*gap*w*.12,z:sz+s*gap*w*.12,hw:sw/2};const m=new T.Mesh(geo,mat);m.scale.set(sw,1,1);m.rotation.y=yaw;m.position.set(b.spike.x,G.collision.groundAt(b.spike.x,b.spike.z)+.06,b.spike.z);G.scene.add(m);b.spikes=m;
    if(bgeo)for(const sd of [-1,1]){const x=cx-s*4.5-k*sd*w*.3,z=cz-k*4.5+s*sd*w*.3,q=new T.Mesh(bgeo,bmat);q.rotation.y=yaw;q.position.set(x,G.collision.groundAt(x,z)+.05,z);G.scene.add(q);b.bar.push({m:q,vx:0,vy:0,vz:0,hit:false})}
    blocks.push(b);G.bus.emit('roadblock',{x:cx,z:cz});return true};
  const drop=b=>{b.spikes?.removeFromParent();for(const q of b.bar)q.m.removeFromParent();b.bar.length=0;const i=blocks.indexOf(b);if(i>=0)blocks.splice(i,1);for(const u of b.units)if(u.state==='block')u.state='onfoot',u.outT=0};
  const spiked=new WeakMap();
  B.update=dt=>{for(let i=blocks.length-1;i>=0;i--){const b=blocks[i];b.t+=dt;
      for(const v of G.vehicles.list){const dx=v.pos.x-b.x,dz=v.pos.z-b.z;if(dx*dx+dz*dz>700||Math.abs(v.speed)<2)continue;
        // strip crossing, tested at both axles
        const s=Math.sin(v.yaw),c=Math.cos(v.yaw);for(const e of [1,-1]){const x=v.pos.x+s*v.hz*.62*e-b.spike.x,z=v.pos.z+c*v.hz*.62*e-b.spike.z,lon=x*b.s+z*b.k,lat=-x*b.k+z*b.s;if(Math.abs(lon)<.35+Math.abs(v.speed)*dt*.6&&Math.abs(lat)<b.spike.hw+v.hx*.6){const last=spiked.get(v)||0;const bit=e>0?1:2;if(last&bit)continue;spiked.set(v,last|bit);for(const w of e>0?[0,1]:[2,3])S.hitTyre(v,w,true);G.fx?.sparks?.(v.pos,{x:0,y:1,z:0},8)}}
        for(const q of b.bar)if(!q.hit&&dist2(q.m.position.x,q.m.position.z,v.pos.x,v.pos.z)<v.hz+.9){q.hit=true;q.vx=(v.vel?.x||0)*.9;q.vz=(v.vel?.z||0)*.9;q.vy=2.5+Math.abs(v.speed)*.12;G.audio?.crash?.({pos:v.pos,impulse:3+Math.abs(v.speed)*.25,a:v,b:'plastic',mass:300})}}
      for(const q of b.bar)if(q.hit&&q.vy>-90){const p=q.m.position;p.x+=q.vx*dt;p.z+=q.vz*dt;p.y+=q.vy*dt;q.vy-=20*dt;q.m.rotation.x+=5*dt;q.m.rotation.z+=3*dt;const g=G.collision.groundAt(p.x,p.z)+.1;if(p.y<g){p.y=g;if(Math.abs(q.vy)<4){q.vy=-100;q.m.rotation.set(Math.PI/2,q.m.rotation.y,0)}else{q.vy*=-.35;q.vx*=.5;q.vz*=.5}}}
      const d=dist2(S.target.x,S.target.z,b.x,b.z);b.near=Math.min(b.near,d);if(b.near<45&&d>b.near+35)b.passed+=dt;
      if(b.passed>1){for(const u of b.units)if(u.state==='block')S.cars.remount(u);b.done=true}
      const idle=!S.stars||b.t>50&&d>90||b.done||d>330;if(idle&&(d>70&&!inView(G,b.x,b.spikes.position.y+.6,b.z,30)||d>330||(!S.stars&&(b.off=(b.off||0)+dt)>25)))drop(b)}};
  B.reset=()=>{for(const b of [...blocks])drop(b)};
  return B}
