// Street furniture, vegetation, signs, lamps, traffic lights: everything small that dresses the city. Placement: props-place.js, geometry: props-geo.js.
// API: streetName(x,z) hitTest(x,z,r)->id|null knock(id,{x,y,z}) blast(pos,r,by) benches[] atms[]
import * as THREE from 'three';
import {V_NAMES,H_NAMES} from './props-names.js';import {GEO,MIXED,scanGeo,HEADS,glowGeo,lensGeo,jetGeo} from './props-geo.js';import {TYPES,ROOM} from './props-types.js';
import {materials} from './props-mat.js';import {place} from './props-place.js';import {Instancer} from './props-inst.js';import {Bodies} from './props-phys.js';
import {height,CURB,SEA} from './city.js';import {pathD,lakeE,plazaD,fieldD,lawnFree,PLAZA} from './terrain-park.js';
const V3=THREE.Vector3,UP=new V3(0,1,0);
export default function create(G){
  const city=G.city,A=G.assets,root=new THREE.Group();root.name='props';root.matrixAutoUpdate=false;G.scene.add(root);
  const mat=materials(G),I=new Instancer(G,root),NI=A.meta.nature._imp,nat={_imp:{...NI,...A.meta.trees._imp,oak:NI.tree1,beech:NI.tree2}},RC=A.meta.signs;
  /* ---- targets ---- */
  const T={};let tid=0;
  for(const [id,d] of Object.entries(TYPES)){const [pk,nm]=d.src.split(':');const raw=pk==='geo'?GEO[nm]():A.geo(pk,nm),pack=n=>A.geo('scan',n);if(!raw)continue;const geo=d.scan?(d.scan[0]==='*'?MIXED[d.scan.slice(1)](pack):scanGeo(pack(d.scan))):pk==='scan'?scanGeo(raw):raw,sm=d.scan||pk==='scan';const t=T[id]={...d,id,geo,i:tid++};
    if(!geo.boundingBox)geo.computeBoundingBox();t.bb=geo.boundingBox;t.target=I.target(id,geo,d.veg===2?mat.veg2:d.veg?mat.veg:sm?mat.scan:mat.solid,{ex:d.tint?{instanceColor:3}:{},shadow:!!d.shadow});t.g=I.group(t.target,d.scan?d.lod:d.dist,0,!!d.far||!!d.scan);if(d.scan)t.g2=I.group(I.target(id+'~',raw,mat.solid,{ex:d.tint?{instanceColor:3}:{}}),d.dist,d.lod);}
  const plane=new THREE.PlaneGeometry(1,1),card=new THREE.PlaneGeometry(1,1);card.translate(0,.5,0);
  const qx={aRect:4,aGlow:1},signs=I.target('signs',plane,mat.signs,{ex:qx,order:2}),boards=I.target('boards',plane,mat.boards,{ex:qx,order:2}),imp=I.target('imp',card,mat.imp,{ex:{aRect:4}}),imp2=I.target('imp2',card,mat.imp2,{ex:{aRect:4}});
  const gDecal=I.group(signs,46),gSign=I.group(signs,88),gBoard=I.group(boards,360),gGraf=I.group(signs,105);
  const glow=I.target('glow',glowGeo(),mat.glow,{ex:{aG:4,aC:4},order:6}),lens=I.target('lens',lensGeo(),mat.lens,{ex:{aS:2},order:6});const gGlow=I.group(glow,300),gLens=I.group(lens,210),gBeacon=I.group(glow,950);
  const impG={};for(const id in T)if(T[id].far)impG[id]=I.group(T[id].veg===2?imp2:imp,id==='bush'?120:id==='palm3'?100:270,T[id].dist);
  const impFar={};for(const id of['pine','oak','beech'])if(T[id])impFar[id]=I.group(imp,620,270);   // every third tree of a wood, larger, up to the end of the streamed tiles
  for(const t of I.targets)t.room=ROOM[t.id.replace('~','')]||0;
  /* ---- items ---- */
  const items=[],hash=new Map(),HC=8,hk=(x,z)=>Math.floor(x/HC)*4096+Math.floor(z/HC);
  const own=G.collision.ground!==height;                       // the terrain module replaced the ground function (then it knows the kerbs)
  const road=(x,z)=>{const n=city.nearestEdge(x,z);return n.dist<n.edge.w/2+.05};
  const TR=G.terrain,sy=TR?.surfaceY;const ground=(x,z)=>{if(sy)return sy(x,z);const g=G.collision.groundAt(x,z);return own||g<-.3||height(x,z)!==g?g:road(x,z)?g:g+CURB};
  const M=new THREE.Matrix4(),L=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new V3(),P=new V3(),E=new THREE.Euler(),C=new THREE.Color();
  const compose=(x,y,z,yaw,sx,sy,sz)=>M.compose(P.set(x,y,z),Q.setFromAxisAngle(UP,yaw),S.set(sx,sy,sz));
  const lamps=[],benches=[],atms=[],steam=[],water=[];
  let cur=null;const DEAD={id:-1,t:{id:''},state:9,h:[],kids:[]},spare=[];   // cur: tile that is being dressed (stream below)
  const addGlow=(it,g,h,x,z,R,c,fl,y0)=>{const e=1.5,sx=(ground(x+e,z)-ground(x-e,z))/(2*e),sz=(ground(x,z+e)-ground(x,z-e))/(2*e),ok=v=>Math.abs(v)<.3?v:0;M.makeTranslation(x,y0+h,z);const hd=I.add(g,x,z,[M.toArray(),[h,ok(sx),ok(sz),TR?.addLight&&!cur?-R:R],[...c,fl||0]]);if(it)it.h.push(hd)};
  function add(type,x,z,yaw,o={}){
    if(type==='_glow'){addGlow(null,gBeacon,30,x,z,9,[1,.8,.45],0,ground(x,z));return null}
    const t=T[type];if(!t)return null;const y=(o.y??ground(x,z))+(o.lift||0),sc=o.sc||1;const it={id:cur&&spare.length?spare.pop():items.length,t,x,y,z,yaw,sc,syy:o.syy||1,h:[],kids:[],box:null,state:0,hp:t.id==='barrel'?25:t.id==='hydrant'?60:80};items[it.id]=it;if(cur)cur.items.push(it);
    const d=[compose(x,y,z,yaw,sc,sc*it.syy,sc).toArray()];if(t.tint){C.set(o.tint||'#e8e4da');d.push([C.r,C.g,C.b])}it.tint=d[1];it.h.push(I.add(t.g,x,z,d));if(t.g2)it.h.push(I.add(t.g2,x,z,d));
    if(t.far){const q=nat._imp[type],s2=sc;it.h.push(I.add(impG[type],x,z,[compose(x,y-.05,z,0,q.w*s2,q.h*s2,q.w*s2).toArray(),q.rect]))}
    if(t.box){const [hx,hz,h]=t.box,of=t.off||0;it.boxDef={x:x+Math.sin(yaw)*of,z:z+Math.cos(yaw)*of,hx:hx*sc,hz:hz*sc,y0:y-.5,y1:y+h*sc,yaw,tag:'prop',data:{prop:it.id,breakable:t.knock}};if(cur)boxAt(cur,it.boxDef,it);else it.box=G.collision.add(it.boxDef)}
    if(t.knock){const k=hk(x,z);let l=hash.get(k);if(!l)hash.set(k,l=[]);l.push(it)}
    if(o.glow){const g=o.glow,old=type==='lamp_old',r=old?0:2.02;addGlow(it,gGlow,old?3.9:7.95,x+Math.sin(yaw)*r,z+Math.cos(yaw)*r,g.R,g.c,g.fl,y);if(!g.fl&&!cur)lamps.push({x:x+Math.sin(yaw)*r,z:z+Math.cos(yaw)*r,r:g.R*1.3,k:.3,color:'#'+C.setRGB(...g.c).getHexString()})}
    if(o.lens)for(const l of o.lens){const [hx,hy,hz]=l.h;L.makeTranslation(hx,hy,hz);M.copy(compose(x,y,z,yaw,1,1,1)).multiply(L);it.h.push(I.add(gLens,x,z,[M.toArray(),[l.phase,l.axis]]))}
    if(type==='bench'&&!cur)benches.push({x,z,y,yaw,id:it.id,used:0});if(o.atm)atms.push(it);if(o.steam)steam.push({x,y:y+2.9,z,s:1,it});if(o.water)water.push([x,y,z]);
    return it}
  /* ---- streamed tiles (tile-props.js) add and remove their own pieces while the game runs; their collision boxes exist only near the player ---- */
  const BC=24,boxAt=(b,def,it)=>{const k=hk2(def.x,def.z);let c=b.boxes.get(k);if(!c)b.boxes.set(k,c={x:(Math.floor(def.x/BC)+.5)*BC,z:(Math.floor(def.z/BC)+.5)*BC,on:false,l:[]});c.l.push({def,it,id:null})},hk2=(x,z)=>Math.floor(x/BC)*4096+Math.floor(z/BC);
  const boxOn=(c,on)=>{c.on=on;for(const q of c.l){const it=q.it;if(on){if(it){if(!it.state&&it.box==null)it.box=G.collision.add(q.def)}else q.id=G.collision.add(q.def)}else if(it)unbox(it);else if(q.id!==null){G.collision.remove(q.id);q.id=null}}};
  const stream={open:()=>({s:I.open(),items:[],boxes:new Map(),done:false}),
    /** run f() so that add(), quad() and plant() put everything into batch b */
    use(b,f){cur=b;I.sink=b.s;try{return f()}finally{cur=null;I.sink=null}},
    seal(b){I.seal(b.s);b.done=true},
    close(b){for(const c of b.boxes.values())if(c.on)boxOn(c,false);I.close(b.s);for(const it of b.items){unbox(it);let i=gone.indexOf(it);if(i>=0)gone.splice(i,1);const q=B.list.find(q=>q.ref===it);if(q)B.remove(q);if(it.t.knock){const l=hash.get(hk(it.x,it.z));i=l?l.indexOf(it):-1;if(i>=0)l.splice(i,1)}items[it.id]=DEAD;spare.push(it.id)}b.items=[]},
    /** collision boxes around (x,z) */
    near(b,x,z){for(const c of b.boxes.values()){const d=(c.x-x)**2+(c.z-z)**2;if(!c.on&&d<5200)boxOn(c,true);else if(c.on&&d>9000)boxOn(c,false)}},
    /** a plant or rock without its own record: cheaper than add() for thousands of them */
    plant(type,x,y,z,yaw,sc,syy=1,wood=false){const t=T[type];if(!t)return;I.add(t.g,x,z,[compose(x,y,z,yaw,sc,sc*syy,sc).toArray()]);if(t.g2)I.add(t.g2,x,z,[M.toArray()]);
      if(t.far){const q=nat._imp[type],w=q.w*sc,h=q.h*sc*syy;I.add(impG[type],x,z,[compose(x,y-.05,z,0,w,h,w).toArray(),q.rect]);if(wood&&impFar[type])I.add(impFar[type],x,z,[compose(x,y-.3,z,0,w*1.7,h*1.12,w*1.7).toArray(),q.rect])}
      if(t.box){const[hx,hz,h]=t.box;boxAt(cur,{x,z,hx:hx*sc,hz:hz*sc,y0:y-.5,y1:y+h*sc*syy,yaw,tag:'prop',data:{}},null)}}};
  const paintings=[];   // graffiti on house fronts, for the tests
  function quad(atlas,rect,o){const p=o.parent,x=p?p.x:o.x,z=p?p.z:o.z,yw=p?p.yaw:o.yaw||0;let g=atlas==='boards'?gBoard:o.flat?gDecal:p?gSign:gGraf;const w=o.w,h=o.h||o.w;
    if(p){L.compose(P.set(o.x,o.y,o.z),Q.setFromAxisAngle(UP,o.yaw||0),S.set(w,h,1));const loc=L.clone();M.copy(compose(p.x,p.y,p.z,p.yaw,p.sc,p.sc,p.sc)).multiply(L);const d=[M.toArray(),rect,[o.glow||0]];p.h.push(I.add(g,x,z,d));p.kids.push({t:g.t,loc,rect,glow:o.glow||0})}
    else if(o.flat){const y=ground(x,z)+.025;M.compose(P.set(x,y,z),Q.setFromEuler(E.set(-Math.PI/2,0,yw)),S.set(w,h,1));I.add(g,x,z,[M.toArray(),rect,[0]]);if(o.steam)steam.push({x,y,z,s:0})}
    else{paintings.push({x,z,w});I.add(g,x,z,[compose(x,o.y,z,yw,w,h,1).toArray(),rect,[o.glow||0]])}}
  const park=()=>({fx:PLAZA.x,fz:PLAZA.z,free:lawnFree,d:(x,z)=>Math.min(pathD(x,z),lakeE(x,z)-1,plazaD(x,z),fieldD(x,z))});
  const info=place(G,{add,quad,ground,rects:RC,park});
  if(TR?.manholes)TR.manholes.forEach((m,i)=>{if(m.x<260&&i%3===0)steam.push({x:m.x,y:m.y,z:m.z,s:0})});
  I.bake();
  for(const a of atms){const s=Math.sin(a.yaw),c=Math.cos(a.yaw);G.interact.add({x:a.x+s*.8,y:a.y,z:a.z+c*.8,r:1.5,label:'Geldautomat benutzen',when:()=>!!G.shops?.open,fn:()=>G.shops.open('atm')})}
  /* ---- water jets (hydrants + fountain) ---- */
  const jets=new THREE.InstancedMesh(jetGeo(),mat.jet,8);jets.frustumCulled=false;jets.renderOrder=5;jets.count=0;jets.matrixAutoUpdate=false;root.add(jets);const spouts=[];
  /* ---- physics ---- */
  const B=new Bodies(24,(x,z,y)=>{const g=ground(x,z);return g<SEA-.3?SEA-2.5:g}),gone=[],queue=[];
  const camP=G.camera3.position,imp3=new V3(),at=new V3();
  const half=t=>{if(t.half)return t.half;const b=t.bb,s=b.max.clone().sub(b.min);return[Math.max(.08,Math.min(s.x/2,(t.box?t.box[0]:.6)+.12)),s.y/2,Math.max(.08,Math.min(s.z/2,(t.box?t.box[1]:.6)+.12))]};
  const unbox=it=>{if(it.box!=null){G.collision.remove(it.box);it.box=null}};
  function knock(id,j,pt){const it=items[id];if(!it||it.state||!it.t.knock)return false;it.state=1;it.time=G.time;gone.push(it);for(const h of it.h)I.hide(h);unbox(it);
    if(B.list.length>=B.max)B.remove(B.list[0]);const hf=half(it.t).map(v=>v*it.sc),b=B.spawn({pos:new V3(it.x,it.y+hf[1]+.02,it.z),quat:Q.setFromAxisAngle(UP,it.yaw),half:hf,ref:it,scale:it.sc});
    imp3.set(j?.x||0,j?.y||0,j?.z||0);at.set(it.x,it.y+Math.min(hf[1]*.75,.6),it.z);if(pt)at.set(pt.x,pt.y??at.y,pt.z);else at.x+=(Math.random()-.5)*hf[0];B.push(b,at,imp3);b.v.y+=Math.min(2.6,imp3.length()*.16);
    if(it.t.id==='hydrant'&&spouts.length<7){spouts.push({x:it.x,y:it.y+.1,z:it.z,r:1.5,h:4.4,end:G.time+25,next:0});G.audio?.play?.('splash',{pos:it,vol:.8})}
    if((it.t.id==='lamp'||it.t.id==='tl'||it.t.id==='tl_arm'||it.t.id==='lamp_old')&&G.fx?.sparks)G.fx.sparks({x:it.x,y:it.y+.4,z:it.z},{x:0,y:1,z:0},10);
    return true}
  const explode=(it,by,delay)=>{if(it.boom)return;it.boom=true;queue.push({it,by,t:G.time+delay})};
  const nearItems=(x,z,r,f)=>{for(let i=Math.floor((x-r)/HC);i<=Math.floor((x+r)/HC);i++)for(let j=Math.floor((z-r)/HC);j<=Math.floor((z+r)/HC);j++){const l=hash.get(i*4096+j);if(l)for(const it of l)if(!it.state)f(it)}};
  function hitTest(x,z,r=0){let b=null,bd=1e9;nearItems(x,z,r+2,it=>{const t=it.t,R=t.r||Math.min(1,Math.max(t.box[0],t.box[1])),d=Math.hypot(it.x-x,it.z-z)-R-r;if(d<0&&d<bd){bd=d;b=it.id}});return b}
  function blast(p,r,by){const R=r*1.15;nearItems(p.x,p.z,R,it=>{const dx=it.x-p.x,dz=it.z-p.z,d=Math.hypot(dx,dz);if(d>R||Math.abs(it.y-p.y)>r+4)return;if(it.t.id==='barrel'){explode(it,by,.12+d*.03);return}const k=(1-d/R)*13*Math.min(1,60/it.t.m+.25);if(k<it.t.v*.6)return;knock(it.id,{x:dx/(d||1)*k,y:k*.5,z:dz/(d||1)*k})});
    for(const b of B.list){const dx=b.p.x-p.x,dz=b.p.z-p.z,d=Math.hypot(dx,dz);if(d<R){const k=(1-d/R)*9;imp3.set(dx/(d||1)*k,k*.7,dz/(d||1)*k);at.copy(b.p);at.y-=.1;at.x+=.1;B.push(b,at,imp3)}}}
  G.bus.on('propHit',e=>{const it=items[e.box?.data?.prop];if(!it||it.state)return;it.hp-=e.dmg||10;const id=it.t.id;if(it.hp<=0&&id==='barrel')explode(it,G.player,.05);else if(it.hp<=0&&(id==='hydrant'||it.t.m<50)){const p=G.player?.pos||camP,dx=it.x-p.x,dz=it.z-p.z,d=Math.hypot(dx,dz)||1;knock(it.id,{x:dx/d*2,y:.6,z:dz/d*2})}});
  function vehicles(dt){const l=G.vehicles?.list;if(!l)return;for(const v of l){if(!v.pos||!v.vel||v.wrecked&&!v.vel.x)continue;const vx=v.vel.x,vz=v.vel.z,sp=Math.hypot(vx,vz);if(sp<.5||(v.pos.x-camP.x)**2+(v.pos.z-camP.z)**2>19600)continue;
      const s=Math.sin(v.yaw),c=Math.cos(v.yaw),ah=.12+sp*dt*1.6,hx=v.hx||.95,hz=v.hz||2.2,vy=v.pos.y;
      nearItems(v.pos.x,v.pos.z,hz+ah+2,it=>{const t=it.t;if(sp<t.v||vy>it.y+1.6||vy<it.y-1.6)return;const bx=it.boxDef?it.boxDef.x:it.x,bz=it.boxDef?it.boxDef.z:it.z,dx=bx-v.pos.x,dz=bz-v.pos.z,lx=dx*c-dz*s,lz=dx*s+dz*c;let rx=t.r||.3,rz=rx;if(t.box){const a=it.yaw-v.yaw,ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a));rx=t.box[0]*ca+t.box[1]*sa;rz=t.box[0]*sa+t.box[1]*ca}
        const ax=Math.abs((vx*c-vz*s))*dt*1.6;if(Math.abs(lx)>hx+rx+ax||Math.abs(lz)>hz+rz+ah)return;if((dx*vx+dz*vz)<0&&Math.abs(lz)>hz*.8)return;
        const mv=v.mass||1400,mr=t.m/(mv+t.m),k=sp*(1-mr)*Math.min(1.05,.55+30/(t.m+30));const ox=(dx*vz-dz*vx)/(sp*3)*.12;
        const j={x:vx/sp*k+vz/sp*ox*k*.3,y:k*.12,z:vz/sp*k-vx/sp*ox*k*.3};const pt={x:bx-vx/sp*.15,y:it.y+.5,z:bz-vz/sp*.15};
        if(t.id==='barrel'&&sp>8)explode(it,v.driver||null,.1);else knock(it.id,j,pt);if(t.m>18&&sp>3)G.vehicles.bump?.(v,pt.x,vy+.5,pt.z,-vx/sp,-vz/sp,Math.min(9,sp*mr*4+(t.m>60?1.2:.5)));   // posts and bins leave a dent
        const loss=Math.min(.35,mr*1.1);v.vel.x*=1-loss;v.vel.z*=1-loss;if(t.m>60&&v.damage)try{v.damage(Math.min(40,sp*t.m*.008),{type:'crash',pos:pt})}catch{}
        G.audio?.crash?.({pos:it,impulse:sp*.5,a:'metal',b:G.audio.materialOf({data:{prop:t.id}}),mass:t.m});if(t.m>25)G.fx?.dust?.({x:it.x,y:it.y,z:it.z},{n:3,size:.6});if(v===G.player?.vehicle&&t.m>30)G.camera?.shake?.(Math.min(.35,t.m*sp*.00012))});
      for(const b of B.list){if(b.p.y>vy+1.6)continue;const dx=b.p.x-v.pos.x,dz=b.p.z-v.pos.z,lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)>hx+.25||Math.abs(lz)>hz+.3)continue;const rel=((vx-b.v.x)*vx+(vz-b.v.z)*vz)/sp;if(rel>.5){at.set(b.p.x-vx/sp*.2,b.p.y-.12,b.p.z-vz/sp*.2);imp3.set(vx/sp*rel*.9,rel*.1,vz/sp*rel*.9);B.push(b,at,imp3)}}}}
  /* ---- dynamic instances ---- */
  const dynSlots=new Map();const dyn=t=>{let n=0;for(const b of B.list){const it=b.ref;if(it.t.target===t){t.ex.length&&(t.at[1].array.set(it.tint,n*3));n++}for(const k of it.kids)if(k.t===t){t.at[1].array.set(k.rect,n*4);t.at[2].array[n]=k.glow;n++}}return n};
  function writeDyn(){dynSlots.clear();for(const b of B.list){const it=b.ref,m=B.matrix(b);let s=dynSlots.get(it.t.target)||0;I.write(it.t.target,s,m);dynSlots.set(it.t.target,s+1);for(const k of it.kids){s=dynSlots.get(k.t)||0;I.write(k.t,s,L.multiplyMatrices(m,k.loc));dynSlots.set(k.t,s+1)}}I.flush()}
  function respawn(){for(let i=gone.length-1;i>=0;i--){const it=gone[i];if(G.time-it.time<12||Math.hypot(it.x-camP.x,it.z-camP.z)<130)continue;const b=B.list.find(b=>b.ref===it);if(b){if(Math.hypot(b.p.x-camP.x,b.p.z-camP.z)<110)continue;B.remove(b)}it.state=0;it.boom=false;it.hp=it.t.id==='barrel'?25:60;for(const h of it.h)I.show(h);if(it.boxDef)it.box=G.collision.add(it.boxDef);gone.splice(i,1)}}
  /* ---- ambience ---- */
  let steamT=0,steamSel=[],selT=0,respT=0;const SO={size:1,color:0xdfe3e6,alpha:.2,life:2.6,up:1.1,n:1},sp3={x:0,y:0,z:0};
  function ambience(dt){if((selT-=dt)<0){selT=.6;steamSel=steam.filter(s=>{s.d=Math.hypot(s.x-camP.x,s.z-camP.z);return s.d<95&&!(s.it&&s.it.state)}).sort((a,b)=>a.d-b.d).slice(0,6)}
    if((steamT-=dt)<0&&G.fx?.smoke){steamT=.16;for(const s of steamSel){sp3.x=s.x;sp3.y=s.y+.1;sp3.z=s.z;SO.size=s.s?1.15:.8;SO.up=s.s?1.7:1;SO.alpha=s.s?.3:.17;G.fx.smoke(sp3,SO)}}
    let n=0;for(let i=spouts.length-1;i>=0;i--){const s=spouts[i];if(G.time>s.end){spouts.splice(i,1);continue}if(G.time>s.next&&G.fx?.splash){s.next=G.time+.45;G.fx.splash({x:s.x+(Math.random()-.5)*2,y:s.y,z:s.z+(Math.random()-.5)*2},.35)}const e=Math.min(1,(s.end-G.time)/3);jets.setMatrixAt(n++,compose(s.x,s.y,s.z,0,s.r*e,s.h*e,s.r*e))}
    for(const [x,y,z] of water)if(Math.hypot(x-camP.x,z-camP.z)<170){jets.setMatrixAt(n++,compose(x,y+3.3,z,0,1.5,1.3,1.5));if(n<8)jets.setMatrixAt(n++,compose(x,y+2.1,z,.3,3.6,.9,3.6))}
    jets.count=n;jets.visible=n>0;if(n)jets.instanceMatrix.needsUpdate=true}
  /* ---- street names ---- */
  let sx=1e9,sz=0,sn='';const areaAt=(x,z)=>city.blocks.find(b=>b.open&&b.name&&x>b.x0+4&&x<b.x1-4&&z>b.z0+4&&z<b.z1-4);
  function streetName(x,z){if(Math.abs(x-sx)+Math.abs(z-sz)<2)return sn;sx=x;sz=z;if(!city.inCore(x,z))return sn=city.placeName(x,z);const a=areaAt(x,z);if(a)return sn=a.name;if(Math.hypot(x-city.statue.x,z-city.statue.z)<40)return sn='Lotseninsel';const q=city.nearestEdge(x,z),e=q.edge;if(!e||q.dist>75)return sn=city.districtAt(x,z)?'Hafenbecken':'';if(e.bridge)return sn=e.bridge.name;if(e.pts)return sn=e.name;const n=city.nodes[e.a];return sn=e.axis==='x'?H_NAMES[n.j]:V_NAMES[n.i]}
  const quality=()=>{const t=G.render?.quality?.tier??2;I.scale=[.6,.8,1,1.2][t]??1;I.nearK=[.5,.72,1,1.25][t]??1;I.shadowR=[0,60,75,95][t]??75;mat.u.far.value=300*I.scale;I.dirty=true};G.bus.on('quality',quality);quality();
  const api={add,quad,rects:RC,ground,stream,paintings,cells:()=>I.list,lamps,streetName,hitTest,knock,blast,benches,atms,items,info,sheds:info.sheds,root,
    counts(){const o={calls:0,tris:0,by:{}};root.traverse(m=>{if(m.isInstancedMesh&&m.visible&&m.count){o.calls++;const g=m.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3*m.count;o.tris+=n;o.by[m.name.slice(6)||'jets']=[m.count,Math.round(n)]}});return o},
    init(){quality()},
    update(dt){if(G.interiors?.current)return;vehicles(dt);for(let i=queue.length-1;i>=0;i--){const q=queue[i];if(G.time<q.t)continue;queue.splice(i,1);const it=q.it;if(it.state===0){it.state=2;it.time=G.time;gone.push(it);for(const h of it.h)I.hide(h);unbox(it)}G.combat?.explode?.({x:it.x,y:it.y+.5,z:it.z},5.5,130,q.by)}
      if(B.list.length)B.step(dt);if((respT-=dt)<0){respT=1.3;if(gone.length)respawn()}ambience(dt)},
    always(){const inn=!!G.interiors?.current;if(root.visible===inn)root.visible=!inn;if(inn)return;mat.u.sig.value=G.time%2400;I.update(G.camera3,dyn);if(B.list.length)writeDyn()}};
  return api}
