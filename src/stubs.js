// Minimal stand-ins so the game always boots. Used when a module file is missing or throws in create().
import * as THREE from 'three';
const nop=()=>{};
export const STUBS={
 render:G=>{const r=new THREE.WebGLRenderer({canvas:G.canvas,antialias:false});r.setSize(innerWidth,innerHeight,false);G.scene.background=new THREE.Color(0x9ec4e0);G.scene.add(new THREE.HemisphereLight(0xffffff,0x887766,2),new THREE.DirectionalLight(0xfff0dd,2));
   return{r,quality:{tier:1,shadow:false,drawDist:300},draw(){const w=innerWidth,h=innerHeight;if(r.domElement.width!==w){r.setSize(w,h,false);G.camera3.aspect=w/h;G.camera3.updateProjectionMatrix()}r.render(G.scene,G.camera3)}}},
 sky:G=>({night:0,wet:0,weather:'clear',setWeather:nop,update(dt){G.state.d.time=(G.state.d.time+dt/60)%24}}),
 fx:()=>new Proxy({},{get:(t,k)=>k in t?t[k]:(k==='update'||k==='init'||k==='then'?undefined:nop),set:(t,k,v)=>(t[k]=v,true)}),
 audio:()=>({play:nop,loop:()=>({set:nop,stop:nop}),radio:{station:0,next:nop,name:()=>''},setVolume:nop}),
 terrain:G=>{const g=new THREE.PlaneGeometry(1200,1200,100,100);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,G.city.height(p.getX(i),p.getZ(i)));g.computeVertexNormals();G.scene.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x777a70})));const m=new THREE.MeshBasicMaterial({color:0x333438});for(const e of G.city.edges){const A=G.city.nodes[e.a],B=G.city.nodes[e.b];const q=new THREE.Mesh(new THREE.PlaneGeometry(e.axis==='x'?e.len:e.w,e.axis==='x'?e.w:e.len).rotateX(-Math.PI/2),m);q.position.set((A.x+B.x)/2,.05+G.city.height((A.x+B.x)/2,(A.z+B.z)/2),(A.z+B.z)/2);G.scene.add(q)}return{}},
 props:()=>({}),
 world:()=>({}),
 buildings:G=>{const B=G.city.buildings,m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0xb7a48c}),B.length),M=new THREE.Matrix4();B.forEach((b,i)=>{M.makeScale(b.hx*2,b.h+3,b.hz*2).setPosition(b.x,b.y+b.h/2-1.5,b.z);m.setMatrixAt(i,M);G.collision.add({x:b.x,z:b.z,hx:b.hx,hz:b.hz,y0:b.y-5,y1:b.y+b.h,tag:'building',data:b})});G.scene.add(m);return{group:m,openDoor:nop,closeDoor:nop,setVisible(v){m.visible=v}}},
 interiors:()=>({current:null,enter:async()=>{},exit:async()=>{},registerKit:nop}),
 characters:G=>({create(){const o=new THREE.Group(),m=new THREE.Mesh(new THREE.CapsuleGeometry(.3,1.2,4,8),new THREE.MeshLambertMaterial({color:0x3366aa}));m.position.y=.9;o.add(m);return{object:o,play:nop,update:nop,setLook:nop,hold:nop,dispose(){o.removeFromParent()},bone:()=>o,setLOD:nop}},randomLook:()=>({})}),
 actors:G=>{const list=[];const A={list,spawn(o){const a={id:Math.random(),kind:'ped',yaw:0,speed:0,health:100,maxHealth:100,armor:0,dead:false,vehicle:null,weapon:'fists',radius:.32,...o,pos:new THREE.Vector3(o.x||0,0,o.z||0),vel:new THREE.Vector3(),model:G.characters.create(o.look)};a.pos.y=G.collision.floorAt(a.pos.x,a.pos.z);a.object=a.model.object;G.scene.add(a.object);a.move=(x,z)=>{a.vel.x=x;a.vel.z=z};list.push(a);return a},remove(a){a.model.dispose();const i=list.indexOf(a);if(i>=0)list.splice(i,1)},near:(x,z,r,f)=>list.filter(a=>Math.hypot(a.pos.x-x,a.pos.z-z)<r&&(!f||f(a))),update(dt){for(const a of list){if(!a.vehicle){a.pos.x+=a.vel.x*dt;a.pos.z+=a.vel.z*dt;G.collision.resolveCircle(a.pos,a.radius);a.pos.y=G.collision.floorAt(a.pos.x,a.pos.z,a.pos.y+.6)}a.object.position.copy(a.pos);a.object.rotation.y=a.yaw}}};return A},
 vehicles:()=>({list:[],spawn:()=>null,remove:nop,near:()=>[],models:{}}),
 player:G=>{const h=G.city.buildings[G.city.pois.home_start[0]].door;const a=G.actors.spawn({kind:'player',x:h.x+Math.sin(h.yaw)*2,z:h.z+Math.cos(h.yaw)*2});return Object.assign(a,{update(){const i=G.input.move,y=G.camera?G.camera.yaw:0,s=G.input.is('sprint')?7:4;const fx=Math.sin(y),fz=Math.cos(y);const x=(fx*i.y-fz*i.x)*s,z=(fz*i.y+fx*i.x)*s;a.move(x,z);if(x||z)a.yaw=Math.atan2(x,z)},teleport(x,z,yaw=0){a.pos.set(x,G.collision.floorAt(x,z),z);a.yaw=yaw},enterVehicle:nop,exitVehicle:nop})},
 camera:G=>({yaw:0,pitch:.25,shake:nop,cut:nop,release:nop,lateUpdate(){const c=G.camera3,p=G.player.pos;this.yaw-=G.input.look.dx;this.pitch=Math.max(-.6,Math.min(1.2,this.pitch+G.input.look.dy));const d=5,cp=Math.cos(this.pitch);c.position.set(p.x-Math.sin(this.yaw)*d*cp,p.y+1.6+Math.sin(this.pitch)*d,p.z-Math.cos(this.yaw)*d*cp);c.lookAt(p.x,p.y+1.5,p.z)}}),
 combat:()=>({weapons:{},damage:nop,explode:nop,give:nop,equip:nop,fire:nop}),
 traffic:()=>({density:1,clear:nop}),peds:()=>({density:1,clear:nop,panic:nop}),
 police:()=>({stars:0,heat:0,crime:nop,setStars:nop,clear:nop}),
 shops:()=>({open:nop}),garage:()=>({open:nop}),empire:()=>({open:nop}),
 missions:()=>({active:null,start:nop,list:[]}),heists:()=>({active:null,start:nop}),activities:()=>({active:null,start:nop}),
 ui:G=>{let el=document.createElement('div');el.style.cssText='position:absolute;left:10px;top:10px;font:12px monospace';G.uiRoot.append(el);return{toast:t=>{el.textContent=t},objective:t=>{el.textContent=t||''},dialog:async()=>{},prompt:nop,menu:async()=>null,marker:()=>0,removeMarker:nop,fade:async()=>{},banner:nop,progress:nop,timer:nop,setRoute:nop}},
};
