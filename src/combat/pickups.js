// Things to collect: weapon, ammo, health, armor, money. Pooled meshes, magnet + glow, static spots that refill.
// drop(kind,pos,{id,ammo,amount,life,fn,label}) -> handle {remove()} . fn(pickup) overrides the effect (missions).
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const COL={weapon:0xffc24a,ammo:0xffa030,health:0x3dff7a,armor:0x4aa0ff,money:0x7dff8a,custom:0xffffff};
export function createPickups(G,C){
  const MAX=30,list=[],spots=[];let mat=null;const geos={};const V=new THREE.Vector3();
  const paint=(g,c)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c[0];a[i*3+1]=c[1];a[i*3+2]=c[2]}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g};
  const box=(w,h,d,x,y,z,c)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c);
  const geo=(kind,id)=>{if(kind==='weapon')return G.assets.geo('guns',C.weapons[id]?.geo||'pistol');if(kind==='health')return G.assets.geo('street','health');if(geos[kind])return geos[kind];
    if(kind==='armor')return geos.armor=mergeGeometries([box(.36,.42,.1,0,.27,.07,[.03,.06,.13]),box(.36,.42,.08,0,.27,-.08,[.025,.05,.11]),box(.09,.12,.22,-.13,.52,0,[.02,.04,.09]),box(.09,.12,.22,.13,.52,0,[.02,.04,.09]),box(.13,.1,.03,0,.36,.13,[.5,.55,.6]),box(.12,.13,.04,-.09,.17,.13,[.05,.09,.18]),box(.12,.13,.04,.09,.17,.13,[.05,.09,.18])]);
    if(kind==='ammo')return geos.ammo=mergeGeometries([box(.34,.2,.2,0,.1,0,[.1,.14,.06]),box(.36,.04,.22,0,.21,0,[.07,.1,.04]),box(.12,.03,.04,0,.25,0,[.05,.05,.05]),box(.2,.08,.005,0,.1,.101,[.7,.5,.08])]);
    return geos.money=mergeGeometries([box(.2,.045,.1,0,.03,0,[.17,.34,.15]),box(.045,.049,.104,0,.03,0,[.75,.7,.5]),box(.2,.045,.1,.03,.076,.02,[.2,.4,.18]),box(.045,.049,.104,.03,.076,.02,[.75,.7,.5])])};
  const free=()=>{for(const p of list)if(!p.on)return p;if(list.length<MAX){mat=mat||new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x333333});const m=new THREE.Mesh(geo('money'),mat);m.visible=false;m.name='pickup';G.scene.add(m);const p={on:false,mesh:m,kind:'',pos:new THREE.Vector3(),vy:0,t:0,life:0,id:'',ammo:0,amount:0,fn:null,glow:null,spot:null,ground:0,uid:0};list.push(p);return p}
    let o=null;for(const p of list)if(!p.spot&&!p.fn&&(!o||p.t>o.t))o=p;if(o)hide(o);return o};
  function hide(p){p.on=false;p.mesh.visible=false;p.glow?.remove?.();p.glow=null;if(p.spot){p.spot.p=null;p.spot=null}p.fn=null}
  function drop(kind,pos,o={}){const p=free();if(!p)return{remove(){}};const uid=++p.uid;p.on=true;p.kind=kind;p.pos.set(pos.x,pos.y??G.collision.floorAt(pos.x,pos.z),pos.z);p.pos.y=G.collision.floorAt(p.pos.x,p.pos.z,p.pos.y+.8);p.ground=p.pos.y;p.pos.y+=o.spot?0:.7;p.vy=o.spot?0:2.2;p.t=0;p.life=o.life||1e9;p.id=o.id||'';p.ammo=o.ammo||0;p.amount=o.amount||0;p.fn=o.fn||null;p.label=o.label||null;p.spot=o.spot||null;
    p.mesh.geometry=o.geo||geo(kind,p.id)||geo('money');p.mesh.visible=true;p.mesh.rotation.set(0,Math.random()*6,0);p.mesh.scale.setScalar(kind==='weapon'?(p.id==='pistol'||p.id==='pistol2'||p.id==='revolver'||p.id==='grenade'?1.7:1.15):kind==='money'?1.3:1.15);p.glow=G.fx?.glow?.(p.pos,o.color??COL[kind]??COL.custom,kind==='money'?.75:1.15)||null;return{remove(){if(p.on&&p.uid===uid)hide(p)},pos:p.pos}}
  function take(p){const P=G.player,W=C.weapons[p.id];let msg='',snd='pickup';if(p.fn){const f=p.fn;hide(p);try{f(p)}catch(e){console.warn('[pickup]',e)}G.audio?.play?.('pickup',{pos:P.pos});return true}
    if(p.kind==='health'){if(P.health>=P.maxHealth)return false;P.health=Math.min(P.maxHealth,P.health+(p.amount||50));msg='Verbandskasten'}
    else if(p.kind==='armor'){if(P.armor>=100)return false;P.armor=Math.min(100,P.armor+(p.amount||100));msg='Schutzweste'}
    else if(p.kind==='money'){G.state.earn(p.amount,'Gefunden');snd='cash'}
    else if(p.kind==='ammo'){const id=p.id||P.weapon,w=C.weapons[id];if(!w||w.mag<0)return false;if(!C.give(id,p.ammo||w.mag))return false;msg=w.name+' +'+(p.ammo||w.mag)}
    else if(p.kind==='weapon'){const had=C.has(p.id);if(had&&W.mag<0)return false;const n=C.give(p.id,p.ammo||W?.mag);if(had&&!n)return false;msg=had?W.name+' +'+n:W.name;if(!had&&P.weapon==='fists'&&!P.vehicle)C.equip(P,p.id)}
    if(msg)G.ui?.toast?.(msg,{kind:'good',icon:p.kind});G.bus.emit('pickup',{kind:p.kind,id:p.id,amount:p.amount});G.audio?.play?.(snd,{pos:P.pos,vol:.8});V.copy(p.pos);V.y+=.3;G.fx?.glow?.(V,COL[p.kind]||0xffffff,1.8,.25);hide(p);return true}
  return{list,drop,hide,
    /** refilling spot, spawned only while the player is near */
    addSpot(kind,x,y,z,o={}){const s={kind,x,y,z,every:o.every||180,at:0,p:null,o};spots.push(s);return s},
    init(){for(const k of ['hospital','gym'])for(const id of G.city.pois[k]||[]){const d=G.city.buildings[id].door,s=Math.sin(d.yaw),c=Math.cos(d.yaw);this.addSpot('health',d.x+s*1.6-c*2.6,d.y,d.z+c*1.6+s*2.6,{amount:k==='gym'?50:100})}
      for(const id of G.city.pois.police||[]){const d=G.city.buildings[id].door,s=Math.sin(d.yaw),c=Math.cos(d.yaw);this.addSpot('armor',d.x+s*1.6+c*3,d.y,d.z+c*1.6-s*3,{every:420,amount:50})}},
    reset(){for(const p of list)if(p.on)hide(p);for(const s of spots)s.at=0},
    update(dt){const P=G.player,px=P.pos.x,pz=P.pos.z;
      if(G.frame%30===0)for(const s of spots){const d=Math.hypot(s.x-px,s.z-pz);if(!s.p&&d<90&&G.time>=s.at){drop(s.kind,s,{...s.o,spot:s});for(const p of list)if(p.on&&p.spot===s)s.p=p}else if(s.p&&d>120)hide(s.p)}
      for(const p of list){if(!p.on)continue;p.t+=dt;if(p.t>p.life||p.life<1e8&&(p.pos.x-px)**2+(p.pos.z-pz)**2>150*150){hide(p);continue}
        const rest=p.ground+(p.kind==='weapon'?.42:.16);if(p.vy||p.pos.y>rest+.01){p.vy-=9*dt;p.pos.y+=p.vy*dt;if(p.pos.y<=rest){p.pos.y=rest;p.vy=0}}
        const dx=px-p.pos.x,dz=pz-p.pos.z,d=Math.hypot(dx,dz),ok=!P.dead&&!P.vehicle&&Math.abs(P.pos.y-p.ground)<1.6&&p.t>.45;let gone=false;if(ok&&d<.95){const s=p.spot;if(take(p)){if(s)s.at=G.time+s.every;gone=true}}
        if(gone)continue;if(ok&&d<2.4&&d>.05&&!p.spot&&(p.kind==='money'||p.kind==='ammo')){const k=Math.min(1,dt*6*(1.3-d/2.4));p.pos.x+=dx*k;p.pos.z+=dz*k}
        const m=p.mesh;m.visible=p.life-p.t>5||Math.sin(p.t*14)>-.2;m.position.set(p.pos.x,p.pos.y+(p.vy?0:Math.sin(p.t*2.4)*.05),p.pos.z);m.rotation.y+=dt*1.6;if(p.kind==='weapon')m.rotation.z=p.id==='knife'||p.id==='bat'?1.2:.25;else m.rotation.z=0;
        if(p.glow){V.copy(m.position);V.y+=.15;p.glow.set?.(V)}}}}}
