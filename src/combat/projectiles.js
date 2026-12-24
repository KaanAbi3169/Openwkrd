// Grenades and rockets: pooled meshes, swept collision, bounce, fuse. Also burning ground (fireArea).
import * as THREE from 'three';
const G0=14; // gravity of thrown things (snappier than 9.81)
export function createProjectiles(G,C){
  const pool=[],areas=[];let mat=null,rocketGeo=null;const V=new THREE.Vector3(),D=new THREE.Vector3(),O=new THREE.Vector3(),up=new THREE.Vector3(0,0,1);
  for(let i=0;i<10;i++)pool.push({on:false,type:'',pos:new THREE.Vector3(),vel:new THREE.Vector3(),t:0,fuse:0,by:null,mesh:null,spin:0,trail:0,rest:false,w:null,warned:false});
  for(let i=0;i<8;i++)areas.push({on:false,x:0,y:0,z:0,r:0,t:0,by:null,tick:0,fx:null});
  const geoRocket=()=>{if(rocketGeo)return rocketGeo;const parts=[[new THREE.CylinderGeometry(.05,.05,.42,8),0,[.12,.13,.12]],[new THREE.ConeGeometry(.075,.24,8),.3,[.45,.05,.03]],[new THREE.CylinderGeometry(.03,.07,.1,8),-.26,[.1,.1,.1]]];const pos=[],nor=[],col=[];
    for(const [g,y,c] of parts){g.translate(0,y,0);g.rotateX(Math.PI/2);const n=g.toNonIndexed();pos.push(...n.attributes.position.array);nor.push(...n.attributes.normal.array);for(let i=0;i<n.attributes.position.count;i++)col.push(...c)}
    rocketGeo=new THREE.BufferGeometry();rocketGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));rocketGeo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));rocketGeo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return rocketGeo};
  function launch(type,from,vel,by,w,fuse){let p=pool.find(q=>!q.on);if(!p){p=pool[0];end(p)}mat=mat||new THREE.MeshLambertMaterial({vertexColors:true});
    if(!p.mesh){p.mesh=new THREE.Mesh(geoRocket(),mat);p.mesh.name='projectile';G.scene.add(p.mesh)}p.mesh.geometry=type==='rocket'?geoRocket():(G.assets.geo('guns','grenade')||geoRocket());
    p.on=true;p.type=type;p.pos.copy(from);p.vel.copy(vel);p.t=0;p.fuse=fuse;p.by=by;p.w=w;p.trail=0;p.rest=false;p.warned=false;p.spin=6+Math.random()*6;p.mesh.visible=true;p.mesh.position.copy(from);p.mesh.scale.setScalar(type==='rocket'?1:1.25);p.mesh.rotation.set(Math.random()*6,0,Math.random()*6);return p}
  function end(p){p.on=false;if(p.mesh)p.mesh.visible=false;p.by=null}
  const boom=p=>{const x=p.pos.x,y=p.pos.y,z=p.pos.z,by=p.by,w=p.w;end(p);O.set(x,y,z);C.explode(O,w.radius,w.dmg,by,{weapon:w.id})};
  return{pool,
    /** launch velocity that reaches `to` from `from`; range is clamped to max */
    arc(from,to,max,out){let dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;let d=Math.hypot(dx,dz);if(d>max){dx*=max/d;dz*=max/d;d=max}const T=Math.max(.45,Math.min(1.7,d/16));return out.set(dx/T,dy/T+.5*G0*T,dz/T)},
    gravity:G0,
    throwGrenade(from,vel,by,w,fuse){return launch('grenade',from,vel,by,w,fuse??w.fuse)},
    fireRocket(from,dir,by,w){V.copy(dir).multiplyScalar(38);return launch('rocket',from,V,by,w,5)},
    /** burning ground for `dur` seconds */
    fireArea(pos,r=2,dur=6,by=null){let a=areas.find(q=>!q.on)||areas[0];a.fx?.stop?.();a.on=true;a.x=pos.x;a.y=pos.y;a.z=pos.z;a.r=r;a.t=dur;a.by=by;a.tick=0;a.fx=G.fx?.fire?.(pos,{dur,size:Math.min(2,.55*r)})},
    /** nearest live grenade, for AI dodging */
    threat(x,z,r){for(const p of pool)if(p.on&&p.type==='grenade'&&(p.pos.x-x)**2+(p.pos.z-z)**2<r*r)return p;return null},
    clear(){for(const p of pool)if(p.on)end(p);for(const a of areas){a.on=false;a.fx?.stop?.()}},
    update(dt){
      for(const p of pool){if(!p.on)continue;p.t+=dt;p.fuse-=dt;if(p.fuse<=0){boom(p);continue}
        if(p.type==='rocket'){const s=Math.min(75,p.vel.length()+dt*90);p.vel.setLength(s);D.copy(p.vel).normalize();const h=C.trace(p.pos,D,s*dt+.25,p.by,p.t<.4?p.by?.vehicle:null);
          if(h&&h.kind){p.pos.addScaledVector(D,Math.max(0,h.t-.15));boom(p);continue}p.pos.addScaledVector(p.vel,dt);p.mesh.quaternion.setFromUnitVectors(up,D);
          p.trail+=dt;while(p.trail>.018){p.trail-=.018;V.copy(p.pos).addScaledVector(D,-.4-p.trail*s);G.fx?.smoke?.(V,{size:.42,color:0xb9b4ab,alpha:.42,life:1.1,up:.25});}G.fx?.glow?.(V.copy(p.pos).addScaledVector(D,-.35),0xffa030,1.1,.05)}
        else if(!p.rest){p.vel.y-=G0*dt;let left=dt;for(let k=0;k<3&&left>1e-4;k++){const s=p.vel.length();if(s<.05)break;D.copy(p.vel).divideScalar(s);const h=C.trace(p.pos,D,s*left+.09,p.by,p.by?.vehicle);if(!h||!h.kind){p.pos.addScaledVector(p.vel,left);break}
            const go=Math.max(0,h.t-.09);p.pos.addScaledVector(D,go);left-=go/s;const vn=p.vel.x*h.nx+p.vel.y*h.ny+p.vel.z*h.nz;if(vn>=0){p.pos.addScaledVector(p.vel,left);break}
            const e=h.kind==='actor'?.1:.36;p.vel.x-=(1+e)*vn*h.nx;p.vel.y-=(1+e)*vn*h.ny;p.vel.z-=(1+e)*vn*h.nz;p.vel.multiplyScalar(.78);if(vn<-2)G.audio?.play?.('hit_metal',{pos:p.pos,vol:.5,rate:.8,cd:.08});if(h.ny>.6&&Math.abs(vn)<1.1){p.vel.y=0;if(p.vel.length()<.7)p.rest=true}}
          if(p.pos.y<(G.city.SEA??-1.2)&&p.pos.x<2900){G.fx?.splash?.(p.pos);G.audio?.play?.('splash',{pos:p.pos});end(p);continue}
          p.mesh.rotation.x+=dt*p.spin*Math.min(1,p.vel.length()*.2);p.mesh.rotation.z+=dt*p.spin*.6*Math.min(1,p.vel.length()*.2)}
        if(p.on){p.mesh.position.copy(p.pos);if(p.type==='grenade'){p.trail+=dt;const blink=p.fuse<1?.1:.28;if(p.trail>blink){p.trail=0;G.fx?.glow?.(p.pos,0xff3020,.55,.09)}}}}
      for(const a of areas){if(!a.on)continue;a.t-=dt;if(a.t<=0){a.on=false;continue}if((a.tick-=dt)<=0){a.tick=.4;for(const q of G.actors.list)if(!q.dead&&!q.vehicle&&(q.pos.x-a.x)**2+(q.pos.z-a.z)**2<a.r*a.r&&Math.abs(q.pos.y-a.y)<2)C.damage(q,5,{by:a.by,type:'fire',pos:q.pos});
          for(const v of G.vehicles?.list||[])if(v&&v.pos&&!v.wrecked&&(v.pos.x-a.x)**2+(v.pos.z-a.z)**2<(a.r+1)**2)C.damage(v,14,{by:a.by,type:'fire'})}}}}}
