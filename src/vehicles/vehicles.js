// Vehicles: catalogue, spawning, simulation scheduling, damage, mods, sound. Rendering in view.js, dynamics in physics.js.
// API: models, list, spawn(model,x,z,yaw,opts), remove(v), near(x,z,r,filter), repair(v), applyMods(v,mods), previewObject(model,opts), wheels/spoilers/liveries (id -> German label)
import * as THREE from 'three';
import {clamp,damp,wrap} from '../core/util.js';
import {MODELS,WHEELS,SPOILERS,LIVERIES,perf} from './models.js';
import {createView} from './view.js';
import {createPhysics} from './physics.js';
import {createDamage,SOUND,STRAIGHT,NONE} from './damage.js';
import {BOUNDS} from '../world/city.js';
const CAP=64;
export default function create(G){
  const view=createView(G),list=[],models={};let nid=1,pcur=null;
  for(const [id,M] of Object.entries(MODELS)){M.topSpeed=M.kmh/3.6;M.accel=+(27.78/M.t100).toFixed(2);const m=view.meta[M.geo];M.length=+(m.max[2]-m.min[2]).toFixed(2);models[id]=M}
  const T=new THREE.Vector3(),U=new THREE.Vector3(),E=new THREE.Euler(0,0,0,'YXZ'),Q1=new THREE.Quaternion(),R1=new THREE.Matrix4(),R2=new THREE.Matrix4();
  const fx=(n,...a)=>{try{G.fx?.[n]?.(...a)}catch{}},snd=(n,pos,vol=1,rate=1)=>{try{G.audio?.play?.(n,{pos,vol,rate})}catch{}};
  const local=(v,x,y,z,o)=>o.set(x,y,z).applyMatrix4(v.object.matrix);
  /* ---- physics callbacks ---- */
  /** sound of a collision: the audio engine picks it by strength, masses and material when it can */
  const crashSnd=(p,j,a,b)=>{if(G.audio?.crash)try{return G.audio.crash({pos:p,impulse:j,a,b,mass:a.mass})}catch{}snd(j>10?'crash_l':j>4.5?'crash_m':'crash_s',p,clamp(.25+j*.07),.9+Math.random()*.2)};
  const hooks={
    impact(v,j,px,pz,nx,nz,other,box){const now=G.time,y=v.pos.y+v.height*.35;v.sleep=0;if(j>.8){v.scr=Math.min(1,(v.scr||0)+Math.min(.3,j*.035));view.wear(v)}
      if(j>1.2){const s=Math.sin(v.yaw),c=Math.cos(v.yaw),f=v.cz+v.hz,r=v.cz-v.hz,fn=-(nx*s+nz*c);dmg.crush(v,{x:px,y,z:pz,nx,nz,j,o:other,b:box,slide:Math.abs(v.vel.x*nz-v.vel.z*nx)});
        const q=fn>.5?(f-v.cz-v.hz)*.92:fn<-.5?(r-v.cz+v.hz)*.92:0;v.pos.x+=s*q;v.pos.z+=c*q}   // the crushed end stays in contact: the rest of the car keeps moving in
      if(j>1.5&&now>v.hitT){v.hitT=now+.14;T.set(px,y,pz);if(v.camD<70){fx('sparks',T.clone(),null,Math.min(26,4+j*2|0));if(j>5)fx('dust',T.clone(),{n:4,size:.8});crashSnd(T.clone(),j,v,other||box)}
        G.bus.emit('vehicleHit',{vehicle:v,impulse:j,other:other||undefined,box:box||undefined,x:px,z:pz})}
      if(j>2.4){const by=other?other.driver:v.driver;v.damage((j-2.4)**1.32*7.5*(v.M.mass>4000?.45:1)*(v.isPlayer?.8:1),{type:'crash',by,quiet:true})}
      const s=Math.sin(v.yaw),c=Math.cos(v.yaw),side=nx*c-nz*s;if(v.M.kind==='car'&&j>10&&Math.abs(side)>.6&&v.mass<9000&&!(box&&box.y1-v.pos.y>v.height*.7)){v.tipV+=Math.sign(side)*Math.min(5.2,(j-7.5)*.36*(v.M.cg/.5));v.tip=v.tip||Math.sign(side)*.01}
      if(v.M.kind==='bike'&&j>7.5)throwRiders(v,nx*j*.5,nz*j*.5)},
    /** sliding along a wall or another vehicle, every step while they touch */
    rub(v,px,pz,speed,o){if(v.camD<60)G.audio?.scrape?.(v,{pos:new THREE.Vector3(px,v.pos.y+.6,pz),speed,mat:G.audio.materialOf(o)})},
    /** rolls onto its side (up = +1: left side up) and onto the roof */
    side(v,up,w){if(w<.8||v.M.kind!=='car')return;const s=Math.sin(v.yaw),c=Math.cos(v.yaw),j=2+w*1.3;dmg.crush(v,{x:v.pos.x-c*up*v.hx,y:v.pos.y+v.height*.5,z:v.pos.z+s*up*v.hx,nx:c*up,nz:-s*up,j,slide:4});if(v.camD<70){T.copy(v.pos);fx('sparks',T.clone(),null,12);crashSnd(T.clone(),j,v,null)}},
    roof(v,w){dmg.roof(v,2+w*1.6);v.damage(30+w*14,{type:'crash',by:v.driver});if(v.camD<70){T.copy(v.pos);fx('sparks',T.clone(),null,14);fx('dust',T.clone(),{n:5,size:1});crashSnd(T.clone(),4+w*2,v,null)}},
    land(v,drop){if(drop>3){v.landT=G.time;if(v.camD<70){fx('dust',v.pos.clone(),{n:6,size:1});if(!v.isPlayer)snd('car_land',v.pos.clone(),clamp(drop*.05),1)}if(v.isPlayer)G.bus.emit('vehicleLand',{vehicle:v,speed:drop})}if(drop>11&&!v.M.crush)v.damage((drop-11)*28,{type:'crash',by:v.driver});if(v.M.kind==='bike'&&drop>13)throwRiders(v,v.vel.x*.2,v.vel.z*.2)}};
  const phys=createPhysics(G,hooks),dmg=createDamage(G,view,{fx,snd,floor:phys.floor});
  function throwRiders(v,ix,iz){const vx=v.vel.x,vz=v.vel.z;for(const a of [...v.occupants])if(a){eject(v,a);try{a.ragdoll?.({x:-ix*.3+vx*.6-ix,y:4.2,z:-iz*.3+vz*.6-iz})}catch{}}v.fallen=true;v.sleep=0}
  /** driver's seat: behind the wheel of the cabin model, never lower than the floor */
  function driverSeat(M,m){const y=m.min[1]+.12,c=G.assets?.meta?.cabins?.[M.geo];return c?[c.eye[0],Math.max(y,c.eye[1]-.93),c.eye[2]+.32]:[.36,y,m.doorZ-.12]}
  function eject(v,a){try{if(a===G.player&&G.player.exitVehicle&&G.player.vehicle===v)G.player.exitVehicle({force:true,fast:true});if(a.vehicle===v)a.leaveVehicle?.({silent:true})}catch(e){console.error('[vehicles eject]',e)}if(v.driver===a)v.driver=null;const i=v.occupants.indexOf(a);if(i>=0)v.occupants[i]=undefined}
  /* ---- vehicle ---- */
  const near=(x,z,r,f)=>{const o=[];for(const v of list){const dx=v.pos.x-x,dz=v.pos.z-z;if(dx*dx+dz*dz<=r*r&&(!f||f(v)))o.push(v)}return o.sort((a,b)=>(a.pos.x-x)**2+(a.pos.z-z)**2-(b.pos.x-x)**2-(b.pos.z-z)**2)};
  const cleanMods=m=>{const o={...(m||{})};if(o.neon===true)o.neon='#22d3ff';return o};
  const proto={dmg:STRAIGHT,hurt:SOUND,loose:NONE,
    seatPos(i,out=new THREE.Vector3()){const M=this.M,m=this.m,s=M.seat||(m.seatAt=m.seatAt||driverSeat(M,m));if(M.kind==='bike'&&i>0)return local(this,...(M.pillion||s),out);const r=i>>1;return local(this,i%2?-s[0]:s[0],s[1],s[2]-r*(M.id==='bus'?1.7:.92),out)},
    doorPos(i,out=new THREE.Vector3()){const s=i%2?-1:1,z=(this.m.doors?this.m.door[0]-.12:this.m.doorZ)-(i>>1)*(this.model==='bus'?1.7:.95),x=(this.hx+(this.M.kind==='bike'?.35:.5))*s,a=Math.sin(this.yaw),c=Math.cos(this.yaw);out.set(this.pos.x+a*z+c*x,this.pos.y,this.pos.z+c*z-a*x);if(this.M.kind!=='boat')out.y=phys.floor(out.x,out.z,this.pos.y+.7);return out},
    setDoor(i,on){const s=i&1;const w=this.doorT[s];this.doorT[s]=on?1:0;this.doorHold[s]=on?G.time+3.5:0;this.sleep=0;if(w!==this.doorT[s]&&this.camD<40&&this.pan?.[s?'doorR':'doorL']!==2)snd('door_car',this.pos,.55,on?1:.92)},
    openDoor(i=0){this.setDoor(i,1)},closeDoor(i=0){this.setDoor(i,0)},
    honk(t=.5){this.hornT=Math.max(this.hornT,t)},
    shootTyre(i){if(!this.tyres[i])return;this.tyres[i]=0;this.sleep=0;snd('tire',this.pos,.7);local(this,this.m.tw*(i&1?-1:1),.3,i<2?this.m.wz1:this.m.wz0,U);fx('dust',U.clone(),{n:4,size:.5})},
    repair(){api.repair(this)},
    damage(n,src={}){if(this.removed||this.wrecked||this.invulnerable||!(n>0))return;this.sleep=0;const by=src.by||null;if(by)this.lastBy=by;n*=this.P.armor;const p=src.pos;
      if(src.type==='bullet'&&p){R1.copy(this.object.matrix).invert();T.set(p.x,p.y,p.z).applyMatrix4(R1);if(this.M.kind==='car'&&this.M.mass<9000&&!this.mods.armor)for(let i=0;i<4;i++){const wx=this.m.tw*(i&1?-1:1),wz=i<2?this.m.wz1:this.m.wz0;if(this.tyres[i]&&Math.abs(T.x-wx)<.45&&Math.hypot(T.y-this.m.wheelR,T.z-wz)<this.m.wheelR*1.25&&Math.random()<.6){this.shootTyre(i);break}}
        const q=T.clone();if(src.dir)U.copy(src.dir).transformDirection(R1);else U.set(-q.x,.6-q.y,-q.z*.3);const h=dmg.bullet(this,q,U);if(h&&h.slot===1&&G.time>(this.glassT||0)){this.glassT=G.time+.3;fx('glass',new THREE.Vector3(p.x,p.y,p.z),src.dir||null,6);snd('glass',p,.4,1.1)}}
      if(src.type==='explosion'){if(p&&n>25){const dx=this.pos.x-p.x,dz=this.pos.z-p.z,l=Math.hypot(dx,dz);if(l>.3)dmg.crush(this,{x:this.pos.x-dx/l*this.hx,y:this.pos.y+.7,z:this.pos.z-dz/l*this.hz,nx:dx/l,nz:dz/l,j:Math.min(11,3+n*.05)})}if(!this.kinematic){const dx=this.pos.x-(p?.x??this.pos.x),dz=this.pos.z-(p?.z??this.pos.z),l=Math.hypot(dx,dz)||1,k=Math.min(8,n*.03)*Math.min(1.4,1500/this.mass);this.vel.x+=dx/l*k;this.vel.z+=dz/l*k;this.vel.y+=k*.5;this.w0+=(Math.random()-.5)*k*.4}}
      this.health=Math.max(0,this.health-n);if(this.health<620&&this.M.kind!=='heli'){dmg.ensure(this);dmg.tune(this)}if(this.health<=0&&!this.fireT){if(src.type==='explosion'||src.type==='rocket')explode(this,by);else this.fireT=G.time+(this.isPlayer?5.5:3+Math.random()*2)}}};
  function explode(v,by,cause='explosion'){if(v.wrecked||v.removed)return;v.health=0;v.wrecked=true;v.wreckT=G.time;v.engineOn=false;v.exploded=true;v.fireT=0;v.nitroActive=false;v.controls.siren=v.controls.horn=false;by=by||v.lastBy||null;
    if(cause!=='water'){v.burnt=1;v.tyres.fill(0);v.kinematic=false;dmg.blast(v)}
    v.sleep=0;view.wear(v);G.bus.emit('vehicleDestroyed',{vehicle:v,by,cause,exploded:true});for(const a of [...v.occupants])if(a&&a.vehicle===v)eject(v,a);
    if(cause!=='water'){const p={x:v.pos.x,y:v.pos.y+.5,z:v.pos.z};if(G.combat?.explode)try{G.combat.explode(p,6.5,180,by,{source:v})}catch(e){console.error('[vehicles explode]',e)}else fx('explosion',new THREE.Vector3(p.x,p.y,p.z),5);v.vel.y=Math.min(v.vel.y+(v.mass<4000?2.4:1),v.mass<4000?6:3);v.w0+=(Math.random()-.5)*2.4;v.grounded=false;fx('fire',v.pos.clone(),{size:1.6,n:3,dur:14,follow:v.object})}}
  const cos=(v)=>{v.P=perf(v.model,v.mods);v.neon=v.mods.neon?new THREE.Color(v.mods.neon):null;v.nitroMax=v.mods.nitro?1:0;v.lower=v.M.kind==='car'?v.P.lower:0};
  function spawn(model,x,z,yaw=0,o={}){const M=MODELS[model];if(!M)return null;if(list.length>=CAP){const far=list.filter(v=>!v.persistent&&!v.driver&&!v._tr&&!v._park&&v.camD>90).sort((a,b)=>b.camD-a.camD)[0]||list.filter(v=>v.wrecked&&v.camD>40)[0];if(far)remove(far);if(list.length>=CAP+20)return null}
    const m=view.meta[M.geo],v=Object.create(proto);const mods=cleanMods(o.mods);if(o.paint)mods.paint=o.paint;
    Object.assign(v,{id:nid++,model,M,m,name:M.name,class:M.class,yaw,speed:0,vel:new THREE.Vector3(),pos:new THREE.Vector3(x,0,z),mass:M.mass,seats:M.seats,hx:M.kind==='bike'?.36:M.kind==='heli'?1.15:Math.min(m.max[0],m.tw+.32),hz:0,cz:0,height:m.max[1],health:1000,maxHealth:1000,engineOn:false,locked:false,driver:null,occupants:[],controls:{steer:0,throttle:0,brake:0,handbrake:false,horn:false,siren:false,lift:0,nitro:false},mods,plate:'',persistent:!!o.persistent,owner:o.owner||null,role:o.role||null,wrecked:false,object:new THREE.Object3D(),base:new THREE.Matrix4(),bike:M.kind==='bike',kind:M.kind,hideOccupants:!M.open,rpm:0,gear:1,nitro:mods.nitro?1:0,nitroActive:false,removed:false,
      w0:0,ax:0,ay:0,steerS:0,steerA:0,spin:Math.random()*6,pitch:0,roll:0,gp:0,gr:0,gy:0,bp:0,br:0,yo:0,heave:0,heaveV:0,tip:0,tipV:0,flipT:0,flipped:false,fallen:false,grounded:true,airT:0,wade:0,wo:new Float32Array(4),wt:new Float32Array(4),tyres:[1,1,1,1],slip:0,skid:0,wheelspin:0,lock:0,gripS:1,rotor:Math.random()*6,I:1,rad:1,sleep:0,lastYaw:yaw,lastSp:0,hitT:0,hornT:0,fireT:0,smokeT:0,drownT:0,def:null,pan:null,ang:null,glass:null,lampX:null,hub:null,holes:null,crack:null,scr:0,calm:true,dirt:o.dirt??(o.role==='traffic'||o.role==='parked'?Math.random()**2*.8:.05),burnt:0,camD:0,dirty:true,lamp:{head:0,brake:0,rev:0,siren:0,bl:0,br:0},doorT:[0,0],doorA:[0,0],doorHold:[0,0],bornT:G.time,plateCell:0,isPlayer:false,kinematic:false,remote:false});
    v.hz=(m.max[2]-m.min[2])/2*(M.kind==='heli'?.5:.98);v.cz=M.kind==='heli'?.4:(m.max[2]+m.min[2])/2;v.rad=Math.hypot(v.hx,v.hz)+Math.abs(v.cz);v.I=M.kind==='boat'||M.kind==='heli'?4:Math.max(.55,m.wz1*-m.wz0*(M.mass>4000?1.25:1.05));
    v.plateCell=(v.id*37)%112;const pt=o.plate||mods.plate;if(pt)mods.plate=pt;v.plate=pt||view.names[v.plateCell];Object.defineProperty(v,'paint',{get(){return this.mods.paint||M.paint},enumerable:true});
    v.pos.y=o.y??(M.kind==='boat'?phys.water(x,z):phys.floor(x,z,1e4));cos(v);if(!view.attach(v))return null;v.object.name='vehicle_'+model;v.object.matrixAutoUpdate=false;v.object.userData.vehicle=v;G.scene.add(v.object);if(M.kind==='car'||M.kind==='bike'){v.pos.y+=.0;phys.ground(v);v.pos.y=Math.max(v.gy,o.y??-1e9);v.pitch=v.gp;v.roll=v.gr}if(v.dirt)view.wear(v);list.push(v);pose(v);v.camD=Math.hypot(x-G.camera3.position.x,z-G.camera3.position.z);return v}
  function remove(v){if(!v||v.removed)return;const i=list.indexOf(v);if(i<0)return;for(const a of [...v.occupants])if(a&&a.vehicle===v)eject(v,a);v.removed=true;list.splice(i,1);view.detach(v);v.object.removeFromParent();for(const s of sounds)if(s.v===v)hush(s);if(siren.v===v)hush(siren);if(skids.v===v)hush(skids)}
  /** world matrices from pos/yaw/attitude */
  function pose(v){const k=v.M.kind,o=v.object;E.set(-v.pitch,v.yaw,v.roll);Q1.setFromEuler(E);v.base.makeRotationFromQuaternion(Q1);const e=v.base.elements;e[12]=v.pos.x;e[13]=v.pos.y+v.yo;e[14]=v.pos.z;
    let y=v.heave-v.lower,rz=v.br+v.tip,lift=0;if(v.tip){const a=Math.abs(v.tip),s=Math.sin(a),c=Math.cos(a);lift=Math.max(0,s*v.m.max[0]*.92+(c<0?-c*(v.topY||v.m.max[1])*.96:0));}const cg=k==='bike'?0:v.M.cg;
    if(!v.tyres[0]||!v.tyres[1]||!v.tyres[2]||!v.tyres[3]){if(k==='car'){rz+=((v.tyres[0]+v.tyres[2])-(v.tyres[1]+v.tyres[3]))*.02;y-=.03}}
    E.set(-v.bp,0,rz,'XYZ');R1.makeRotationFromEuler(E);E.order='YXZ';if(v.tip){R1.setPosition(0,lift,0)}else{T.set(0,cg,0).applyMatrix4(R1);R1.setPosition(-T.x,cg-T.y+y,-T.z)}
    if(k==='bike'&&Math.abs(rz)>1)R1.elements[13]+=.2;if(v.tip||k==='bike'){v.object.matrix.multiplyMatrices(v.base,R1);v.base.copy(v.object.matrix)}else v.object.matrix.multiplyMatrices(v.base,R1);
    for(let i=0;i<4;i++)v.wo[i]=v.tip?-.06:clamp(v.wt[i],-.1,.1);o.matrixWorld.copy(o.matrix);o.matrix.decompose(o.position,o.quaternion,o.scale);o.matrixWorldNeedsUpdate=true;v.dirty=true}
  /* ---- sound ---- */
  const mkS=()=>({v:null,h:null,key:''}),sounds=[mkS(),mkS(),mkS(),mkS()],siren=mkS(),skids=mkS();
  const hush=s=>{try{s.h?.stop?.()}catch{}s.h=null;s.v=null;s.key=''};
  const play=(s,v,key,vol,rate)=>{if(s.v!==v||s.key!==key||!s.h){hush(s);s.v=v;s.key=key;try{s.h=G.audio?.loop?.(key,{pos:v.pos,vol,rate,class:v.M.engine,vehicle:v})||null}catch{s.h=null}if(!s.h){s.v=null;return}}try{s.h.set({vol,rate,pos:v.pos,rpm:v.rpm,load:v.controls.throttle})}catch{}};
  const ENG={bike:'engine_bike',chopper:'engine_bike',boat:'engine_boat',diesel:'engine_truck',heli:'heli'};const cand=[];
  function audio(){cand.length=0;let sv=null,sd=170;for(const v of list){if(v.engineOn&&!v.wrecked&&(v.camD<48||v.isPlayer||v.M.kind==='heli'&&v.camD<190))cand.push(v);if(v.lamp.siren&&v.camD<sd){sd=v.camD;sv=v}}cand.sort((a,b)=>(a.isPlayer?-1:a.camD)-(b.isPlayer?-1:b.camD));
    const want=cand.slice(0,4);for(const s of sounds)if(s.v&&!want.includes(s.v))hush(s);for(const v of want){const s=sounds.find(q=>q.v===v)||sounds.find(q=>!q.v);if(!s)continue;play(s,v,ENG[v.M.engine]||'engine',(v.isPlayer?.62:.34)+(Math.abs(v.controls.throttle)||0)*.2,.55+v.rpm*1.25*(v.M.engine==='sport'?1.12:1)+(v.nitroActive?.15:0))}
    if(sv)play(siren,sv,'siren',.7,1);else if(siren.h)hush(siren);const p=pcur;if(p&&p.skid>.25&&p.surf!=='grass'&&p.surf!=='sand')play(skids,p,'skid',clamp(p.skid)*.7,.85+clamp(Math.abs(p.speed)/40)*.3);else if(skids.h)hush(skids)}
  /* ---- per frame effects of one vehicle ---- */
  function effects(v,dt){const c=v.controls,l=v.lamp,night=G.sky?.night||0,k=v.M.kind,live=!v.wrecked&&!v.sunk,man=v.driver||v.remote||v._tr;const av=Math.abs(v.speed);
    l.head=damp(l.head,live&&man&&(night>.18||(G.sky?.wet||0)>.55||v.M.kind==='bike')?1:0,9,dt);if(l.head<.01)l.head=0;const bk=live&&man&&((c.brake>.1&&v.speed>.4)||(c.throttle<-.1&&v.speed>.5)||c.handbrake||(c.throttle<=0&&av<.3&&v.engineOn)||v.ax<-3);l.brake=bk?1:0;l.rev=live&&v.speed<-.25&&k==='car'?1:0;l.siren=live&&v.M.siren&&c.siren?1:0;
    const blink=(G.time*1.45+v.id*.37)%1<.5?1:0,alarm=live&&v.alarmUntil>G.time&&blink;const st=v._tr?.turn??v.indicator??0;l.bl=(alarm||v.hazard&&blink||st<0&&blink)?1:0;l.br=(alarm||v.hazard&&blink||st>0&&blink)?1:0;view.lamps(v);
    for(let s=0;s<2;s++){if(v.doorHold[s]&&G.time>v.doorHold[s]){v.doorT[s]=0;v.doorHold[s]=0}if(v.doorA[s]!==v.doorT[s]){const d=v.doorT[s]-v.doorA[s];v.doorA[s]=Math.abs(d)<.01?v.doorT[s]:v.doorA[s]+d*Math.min(1,dt*8);v.dirty=true}}
    if(v.hornT>0||c.horn&&live){v.hornT=Math.max(0,v.hornT-dt);if(G.time>(v.hornN||0)&&v.camD<90){v.hornN=G.time+.42;if(G.audio?.horn)G.audio.horn(v,.45);else snd('horn',v.pos,.75,v.M.mass>4000?.7:v.M.mass<1000?1.2:1)}}
    if(alarm&&G.time>(v.alarmN||0)&&v.camD<70){v.alarmN=G.time+.7;if(G.audio?.horn)G.audio.horn(v,.3);else snd('horn',v.pos,.5,1.15)}
    if(v.camD<90){if((v.smokeT-=dt)<=0){v.smokeT=.12;const e=v.m.max[2]*(v.M.engine==='sport'?-.6:.72);
        if(!v.wrecked&&v.health<420&&k!=='bike'){local(v,0,v.m.max[1]*.62,e,T);const q=1-v.health/420;fx('smoke',T.clone(),{n:1,size:.7+q*.9,color:q>.6?0x1c1c1e:0x8a8a8c,alpha:.3+q*.3,life:1.3,up:1.4})}if(v.fireT){local(v,0,v.m.max[1]*.6,e,T);fx('fire',T.clone(),{size:.9,n:2,dur:.25})}
        if(v.wrecked&&v.burnt>0&&G.time-v.wreckT<30){local(v,0,v.m.max[1]*.6,0,T);fx('smoke',T.clone(),{n:1,size:1.7,color:0x151516,alpha:.45,life:2.2,up:2})}
        if(k==='boat'&&v.afloat&&av>5){local(v,0,0,v.m.min[2],T);fx('splash',T.clone(),.5+av*.02)}if(v.wade>.05&&v.wade<1&&av>4){fx('splash',v.pos.clone(),.8)}
        if(v.surf&&v.gripS<.85&&av>7&&v.grounded&&k!=='heli'&&k!=='boat'){local(v,0,.1,v.m.wz0,T);fx('dust',T.clone(),{n:1,size:.9})}
        if(v.skid>.45&&v.grounded&&k!=='boat'){for(let s=-1;s<2;s+=2){if(k==='bike'&&s>0)break;local(v,k==='bike'?0:v.m.tw*s,.12,v.m.wz0,T);fx('smoke',T.clone(),{n:1,size:.75+v.skid*.7,color:0xd8d8da,alpha:.16+.16*v.skid,life:1.1,up:.5})}}}
      if(v.skid>.3&&v.grounded&&(k==='car'||k==='bike')&&v.gripS>.75){const S=v.sk||(v.sk=[new THREE.Vector3(),new THREE.Vector3(),0]);for(let i=0;i<(k==='bike'?1:2);i++){local(v,k==='bike'?0:v.m.tw*(i?-1:1),0,v.m.wz0,T);T.y=v.gy+.02;const d=S[i].distanceToSquared(T);if(!v.skOn)S[i].copy(T);else if(d>.16){if(d<9)fx('skid',S[i].clone(),T.clone(),v.m.wheelW||.2,.35+.4*v.skid);S[i].copy(T)}}v.skOn=true}else v.skOn=false}}
  function fate(v,dt){if(v.fireT&&!v.wrecked&&G.time>=v.fireT)explode(v,v.lastBy);else if(!v.fireT&&!v.wrecked&&v.health<130&&v.health>0&&v.M.kind!=='boat')v.fireT=G.time+7;
    if(v.wade>.75&&v.M.kind!=='boat'&&v.pos.x<2500){v.drownT+=dt;if(v.drownT>.5)v.engineOn=false;if(v.drownT>1.3&&v.occupants.some(a=>a))for(const a of [...v.occupants])if(a)eject(v,a);if(v.drownT>5&&!v.wrecked){explode(v,null,'water')}if(v.wade>v.height+1.5){v.sunk=true;v.hidden=true}}else if(!v.wrecked)v.drownT=0;
    if(!v.persistent&&!v.isPlayer){if(v.wrecked&&G.time-v.wreckT>45&&v.camD>55||v.sunk&&G.time-v.wreckT>4||!v.occupants.some(a=>a)&&!v.driver&&!v._tr&&!v._park&&v.camD>320&&G.time-v.bornT>5)return remove(v),true}return false}
  let fpN=0;
  const api={models,list,wheels:WHEELS,spoilers:SPOILERS,liveries:LIVERIES,playerInput:false,ceiling:phys.CEIL,spawn,remove,near,perf:(id,mods)=>{const P=perf(id,mods);return{topSpeed:P.v*3.6,accel:P.a0,power:P.p,grip:P.mu,brake:P.brake,armor:1-P.armor}},
    repair(v){if(!v||v.removed)return;v.health=1000;v.wrecked=false;v.exploded=false;v.burnt=0;v.fireT=0;dmg.repair(v);v.tyres.fill(1);v.tip=v.tipV=0;v.flipped=v.fallen=false;v.wreckT=0;v.drownT=0;v.sunk=v.hidden=false;v.sinkY=0;v.dirt=0;v.scr=0;v.sleep=0;view.wear(v);pose(v)},
    applyMods(v,mods={}){if(!v||v.removed)return;v.mods=cleanMods({...v.mods,...mods});if(mods.plate)v.plate=mods.plate;const had=v.nitroMax;cos(v);if(v.nitroMax&&!had)v.nitro=1;if(!v.nitroMax)v.nitro=0;view.rebuild(v);view.wear(v);v.sleep=0;pose(v)},
    previewObject:(model,opts={})=>{const mods=opts.mods?{...opts.mods,...(opts.paint?{paint:opts.paint}:{})}:opts;return view.preview(model,opts.damage?{...mods,damage:dmg.still(null,null,opts.damage)}:mods,!!opts.cabin)},
    /** bodywork for the save file (null = straight) and back */
    damageState:v=>dmg.save(v),setDamage:(v,o)=>dmg.load(v,o),
    /** 0..1000: mechanical health less what the bodywork needs. The number shops go by */
    condition:v=>Math.round((v.health??1000)*(1-.45*dmg.bodywork(v))),
    /** knock from something that is not part of the collision world (street furniture): point, normal into the vehicle, change of speed */
    bump:(v,x,y,z,nx,nz,j)=>{if(v&&!v.removed)dmg.crush(v,{x,y,z,nx,nz,j,b:{x,z,hx:.12,hz:.12,y0:y-.5,y1:y+1.5}})},
    update(dt){if(dt<=0)return;const cam=G.camera3.position,pv=G.player?.vehicle||null;pcur=pv;fpN++;
      for(const v of list){v.camD=Math.hypot(v.pos.x-cam.x,v.pos.z-cam.z,(v.pos.y-cam.y)*.5);v.isPlayer=v===pv;if(!v.driver){const d=v.occupants[0];if(d&&d.vehicle===v)v.driver=d}else if(v.driver.vehicle!==undefined&&v.driver.vehicle!==v&&!v._tr)v.driver=null}
      for(const v of list){if(v.kinematic){v.sleep=0;continue}const c=v.controls,on=v.isPlayer&&v.nitroMax&&v.engineOn&&!v.wrecked&&(c.nitro||G.input.is('nitro')||G.input.is('sprint'))&&v.nitro>.01&&c.throttle>.1&&v.speed>3;if(on){v.nitro=Math.max(0,v.nitro-dt/4.2);if(!v.nitroActive)snd('nitro',v.pos,.8)}else if(v.nitroMax)v.nitro=Math.min(1,v.nitro+dt/22);v.nitroActive=!!on;
        const idle=!v.driver&&!v.remote&&!v.doorHold[0]&&!v.doorHold[1]&&v.M.kind!=='boat'&&(v.M.kind!=='heli'||v.rpm<=0)&&!v.tipV&&v.grounded&&v.wade<.3&&Math.abs(v.vel.x)+Math.abs(v.vel.z)+Math.abs(v.vel.y)<.12&&Math.abs(v.w0)<.05&&Math.abs(v.heaveV)<.02&&Math.abs(v.ax)<.2;v.sleep=idle?v.sleep+dt:0;
        if(v.sleep>.6||v.M.kind==='boat'&&!v.driver&&v.camD>120){v.vel.set(0,0,0);v.speed=0;v.w0=0;v.skid=0;continue}phys.step(v,dt)}
      // vehicle against vehicle: only pairs with an awake dynamic member
      for(let i=0;i<list.length;i++){const a=list[i];for(let j=i+1;j<list.length;j++){const b=list[j],da=!a.kinematic&&a.sleep<=.6,db=!b.kinematic&&b.sleep<=.6;if(!da&&!db)continue;const dx=a.pos.x-b.pos.x;if(dx>14||dx<-14)continue;const dz=a.pos.z-b.pos.z;if(dz>14||dz<-14)continue;phys.pair(a,b)}}
      for(let i=list.length-1;i>=0;i--)fate(list[i],dt)},
    lateUpdate(dt){view.sky();const max=Math.min(G.render?.quality?.drawDist||300,340);for(const v of list){if(v.kinematic){phys.rail(v,dt,v.camD<55||(fpN+v.id)%4===0);pose(v)}else if(v.sleep<=.6||v.doorA[0]!==v.doorT[0]||v.doorA[1]!==v.doorT[1])pose(v);effects(v,dt);dmg.update(v,dt);view.wipe(v,dt);view.update(v,v.camD,max)}dmg.parts(dt);view.cabins.update(list,dt);view.fx(list,G.camera3.position,G.sky?.night||0,G.time,!!G.render?.quality?.shadow);audio()},
    always(){if(G.paused)for(const s of [...sounds,siren,skids])if(s.h)hush(s)},view,phys,dmg};
  return api}
