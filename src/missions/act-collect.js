// Golden crown caps, 50 hidden all over town and 30 in the regions around it, one instanced mesh.
import {makeRng} from '../core/util.js';
import {isWater,STATUE} from '../world/city.js';import {CAPS} from '../world/regions/play.js';
const N=50;
export default function(G,A,K){const R=makeRng(90210),T=G.THREE,L=[],C=G.collision,st=()=>K.bag('korken',{got:[]});
 const free=(x,z,r=.7)=>{if(isWater(x,z))return false;const g=C.groundAt(x,z);let hit=false;C.query(x,z,r,q=>{if(hit||q.y1<g+.3||q.y0>g+2.4)return;const dx=x-q.x,dz=z-q.z;if(Math.abs(dx*q.c-dz*q.s)<q.hx+r&&Math.abs(dx*q.s+dz*q.c)<q.hz+r)hit=true});if(hit)return false;for(const b of G.city.buildings){const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),dx=x-b.x,dz=z-b.z;if(Math.abs(dx*c-dz*s)<b.hx+.5&&Math.abs(dx*s+dz*c)<b.hz+.5)return false}return true};
 const put=(x,z,min=62)=>{if(!free(x,z)||L.some(q=>Math.hypot(q.x-x,q.z-z)<min))return false;L.push({i:L.length,x,z,y:C.groundAt(x,z)+.75});return true};
 // open spaces first (corners off the beaten track), bridge crowns, then back yards and kerbs over the whole graph
 for(const b of G.city.blocks)if(b.open)for(let k=0,n=0;k<30&&n<(b.open==='park'?5:2);k++)if(put(b.x0+(b.x1-b.x0)*(.08+R()*.84),b.z0+(b.z1-b.z0)*(.08+R()*.84),45))n++;
 for(const b of G.city.bridges||[])put((b.x0+b.x1)/2,b.z+(b.w/2-1.6)*(R()<.5?1:-1));
 for(let k=0;k<9000&&L.length<N;k++){const b=G.city.core.buildings[Math.floor(R()*G.city.core.buildings.length)],y=b.yaw||0,back=k<5000?b.hz+1+R()*3:-(b.hz+1.6+R()*1.5),o=(R()-.5)*b.hx*1.8;put(b.x-Math.sin(y)*back+Math.cos(y)*o,b.z-Math.cos(y)*back-Math.sin(y)*o,k<7000?78:40)}
 while(L.length>N)L.pop();for(const[x,z]of CAPS)L.push({i:L.length,x,z,y:C.groundAt(x,z)+.75});
 const g=new T.CylinderGeometry(.3,.36,.16,42,1);{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);if(r>.2&&p.getY(i)<0){const a=Math.atan2(z,x),k=1+.07*Math.cos(a*21);p.setX(i,x*k);p.setZ(i,z*k)}}g.rotateX(Math.PI/2);g.computeVertexNormals()}
 const m=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:'#ffc02e',metalness:.75,roughness:.28,emissive:'#7a4a00',emissiveIntensity:.55}),L.length),M=new T.Matrix4(),Z=new T.Matrix4().makeScale(0,0,0);m.frustumCulled=false;m.count=0;G.scene.add(m);
 let tick=0,near=[],mks=new Map();const rm=i=>{const k=mks.get(i);if(k){K.safe(()=>G.ui.removeMarker(k));mks.delete(i)}};
 const X={list:L,free,left:()=>L.filter(q=>!st().got.includes(q.i)),
  hint(){const p=G.player.pos;let b=null,d=1e9;for(const q of X.left()){const e=Math.hypot(q.x-p.x,q.z-p.z);if(e<d){d=e;b=q}}if(!b){K.toast('Du hast alle Kronkorken.','success','star');return false}const c=100;if(!G.state.spend(c,'Kronkorken-Tipp')){K.toast('Der Tipp kostet 100 $.','warn');return false}X.tip=b.i;K.safe(()=>G.ui.map?.setWaypoint?.({x:b.x,z:b.z,label:'Kronkorken'}));K.toast('Der nächste Kronkorken ist auf der Karte.','success','star');return true},
  take(q){const s=st();if(s.got.includes(q.i))return;s.got.push(q.i);rm(q.i);tick=0;const n=s.got.length;K.sfx('pickup');K.fx('sparks',{x:q.x,y:q.y,z:q.z},null,10);const pay=100+n*10+(n%10===0?n*150:0)+(n===L.length?50000:0);G.state.earn(pay,'Kronkorken');K.banner(n===L.length?'Alle Kronkorken!':'Goldener Kronkorken',`${n} von ${L.length}`,'pass');K.stat('caps');G.bus.emit('collectible',{n,total:L.length})},
  onStart(){tick=0;for(const i of [...mks.keys()])rm(i)},
  update(dt){const p=G.player.pos;tick-=dt;if(tick<=0){tick=.5;near=K.indoor()?[]:L.filter(q=>Math.hypot(q.x-p.x,q.z-p.z)<95&&!st().got.includes(q.i));for(const i of [...mks.keys()])if(!near.some(q=>q.i===i))rm(i);for(const q of near)if(!mks.has(q.i)&&Math.hypot(q.x-p.x,q.z-p.z)<70)mks.set(q.i,K.safe(()=>G.ui.marker({x:q.x,z:q.z,color:'#ffc02e',label:'Kronkorken',blip:'star',world:false,minor:true})));m.count=near.length;if(!near.length)return}
   const r=G.player.vehicle?2.6:1.5;for(let i=0;i<near.length;i++){const q=near[i];M.makeRotationY(G.time*2.2+q.i).setPosition(q.x,q.y+Math.sin(G.time*2+q.i)*.1,q.z);m.setMatrixAt(i,M);if(Math.abs(q.x-p.x)<r&&Math.abs(q.z-p.z)<r&&Math.abs(q.y-p.y-.8)<2.4){X.take(q);return}}if(near.length)m.instanceMatrix.needsUpdate=true}};
 A.offer('caps',()=>X.hint(),{name:'Kronkorken-Tipp',desc:'100 $ für den nächsten goldenen Kronkorken',icon:'star',anywhere:true});return X}
