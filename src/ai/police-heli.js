// Police helicopter (5 stars): terrain- and tower-following flight, searchlight, sniper with a warning laser. Can be shot down.
import {clamp,damp,angDamp,wrap,dist2} from '../core/util.js';
const FLOOR=26;                                   // lowest hover height above the street
export default function createHeli(G,S){
  const T=G.THREE,H={v:null,los:false,crashing:false};let cone=null,disc=null,laser=null,snd=null,t=0,planT=0,cool=0,losT=0,aimT=0,sweep=0,leaving=0;const goal={x:0,z:0},aim={x:0,y:0,z:0},vel={x:0,y:0,z:0};
  const sniper={kind:'cop',faction:'police',role:'sniper',id:-5,pos:new T.Vector3(),vel:new T.Vector3(),look:{},dead:false,weapon:'sniper'};
  const up=new T.Vector3(0,-1,0),dv=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  /** Tallest static thing within r metres: rotors must clear it. */
  let topY=0;const visit=q=>{if(q.y1>topY&&q.y1<400)topY=q.y1};
  const top=(x,z,r)=>{topY=G.collision.groundAt(x,z);if(topY<0)topY=0;G.collision.query(x,z,r,visit);return topY};H.top=top;
  function visuals(){if(cone)return;const add={vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false};
    const cg=new T.CylinderGeometry(.25,1,1,20,1,true);cg.translate(0,-.5,0);// soft shaft: bright where looked through its middle, gone at the rim and towards the ground
    cone=new T.Mesh(cg,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.FrontSide,uniforms:{o:{value:.5}},
      vertexShader:'varying float h;varying vec3 n,p;void main(){h=-position.y;n=normalize(normalMatrix*vec3(normal.x,0.,normal.z));vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader:'uniform float o;varying float h;varying vec3 n,p;void main(){float r=abs(dot(normalize(n),normalize(p)));gl_FragColor=vec4(vec3(1.,.97,.88)*o*r*r*r*mix(.42,.035,sqrt(h)),1.);}'}));cone.frustumCulled=false;
    const dg=new T.CircleGeometry(1,28);dg.rotateX(-Math.PI/2);const m=dg.attributes.position.count,d=new Float32Array(m*3);for(let i=0;i<m;i++){const k=i===0?.8:0;d[i*3]=k;d[i*3+1]=k;d[i*3+2]=k*.92}dg.setAttribute('color',new T.BufferAttribute(d,3));disc=new T.Mesh(dg,new T.MeshBasicMaterial({...add,polygonOffset:true,polygonOffsetFactor:-4}));
    const lg=new T.BoxGeometry(.035,1,.035);lg.translate(0,-.5,0);laser=new T.Mesh(lg,new T.MeshBasicMaterial({color:0xff2010,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false,fog:false}));laser.frustumCulled=false;for(const o of [cone,disc,laser]){o.visible=false;o.renderOrder=5;G.scene.add(o)}}
  const beam=(m,ox,oy,oz,tx,ty,tz,w)=>{dv.set(tx-ox,ty-oy,tz-oz);const l=dv.length()||1;m.position.set(ox,oy,oz);m.quaternion.setFromUnitVectors(up,dv.multiplyScalar(1/l));m.scale.set(w,l,w);m.visible=true};
  const hide=()=>{if(cone)cone.visible=disc.visible=laser.visible=false};
  H.spawn=()=>{if(H.v||cool>0||!G.vehicles.models?.heli)return false;const g=S.target,an=Math.random()*6.283;const x=g.x+Math.sin(an)*190,z=g.z+Math.cos(an)*190;const v=G.vehicles.spawn('heli',x,z,Math.atan2(g.x-x,g.z-z),{role:'police',persistent:true,owner:'police',paint:'#16202e'});if(!v)return false;
    visuals();H.v=v;H.crashing=false;v.kinematic=true;v.locked=true;v.engineOn=true;H.x=x;H.z=z;H.y=top(x,z,16)+30;H.yaw=v.yaw;vel.x=vel.y=vel.z=0;planT=0;aimT=0;leaving=0;aim.x=g.x;aim.y=g.y;aim.z=g.z;put(0);snd=G.audio?.loop?.('heli',{pos:v.pos,vol:.9});return true};
  H.remove=()=>{hide();snd?.stop?.();snd=null;const v=H.v;H.v=null;H.los=false;H.crashing=false;if(v&&G.vehicles.list.includes(v))G.vehicles.remove(v)};
  function put(){const v=H.v;v.pos.set(H.x,H.y,H.z);v.vel?.set?.(vel.x,vel.y,vel.z);v.yaw=H.yaw;v.speed=vel.x*Math.sin(H.yaw)+vel.z*Math.cos(H.yaw);if(v.object){v.object.position.copy(v.pos);v.object.rotation.set(H.pitch||0,H.yaw,H.roll||0,'YXZ')}}
  // Pick a hover point near the target that sees it and needs little height; streets and the river beat roof tops.
  function plan(){const g=S.hidden&&S.search?S.search:S.target;const lx=g.x+(S.hidden?0:S.target.vx*1.6),lz=g.z+(S.hidden?0:S.target.vz*1.6);let best=1e9;for(let i=0;i<9;i++){const an=i?Math.random()*6.283:Math.atan2(goal.x-lx,goal.z-lz),r=i?16+Math.random()*26:Math.max(14,Math.min(40,dist2(goal.x,goal.z,lx,lz)));const x=lx+Math.sin(an)*r,z=lz+Math.cos(an)*r,h=Math.max(top(x,z,8)+9,S.target.y+FLOOR);a.set(x,h,z);b.set(lx,S.target.y+1.2,lz);let s=h*1.1+dist2(x,z,H.x,H.z)*.35-(i?0:8);if(!G.collision.clear(a,b,0))s+=90;if(s<best){best=s;goal.x=x;goal.z=z}}}
  H.update=dt=>{t+=dt;if(cool>0)cool-=dt;const v=H.v;if(!v){if(S.stars>=5&&!S.inside)H.spawn();return}
    if(!G.vehicles.list.includes(v)){H.v=null;H.remove();cool=45;return}
    if((v.wrecked||v.health<=0)&&!H.crashing){H.crashing=true;hide();vel.y=Math.min(vel.y,0);H.spin=(Math.random()<.5?-1:1)*4;v.persistent=false}
    if(H.crashing){vel.y-=9*dt;H.x+=vel.x*dt;H.z+=vel.z*dt;H.y+=vel.y*dt;H.yaw+=H.spin*dt;H.roll=(H.roll||0)+dt*.5;const f=G.collision.floorAt(H.x,H.z,H.y+4);if(H.y<=f+1){H.y=f+.4;vel.x=vel.y=vel.z=0;H.roll=.4;put();a.set(H.x,H.y+1,H.z);v.kinematic=false;try{G.combat.explode?.(a,8,140,null)}catch{}snd?.stop?.();snd=null;S.wrecks.push({v,t:0});H.v=null;H.crashing=false;H.los=false;cool=70}else put();return}
    leaving=S.stars<5?leaving+dt:0;
    if(leaving>.1){const d=dist2(H.x,H.z,S.live.x,S.live.z);const l=d||1;goal.x=H.x+(H.x-S.live.x)/l*80;goal.z=H.z+(H.z-S.live.z)/l*80;if(d>230||leaving>30){H.remove();return}}
    else if((planT-=dt)<=0){planT=1.1;plan()}
    // horizontal flight, slowed down while a tower ahead still has to be climbed
    let dx=goal.x-H.x,dz=goal.z-H.z;const d=Math.hypot(dx,dz)||1,sp=Math.hypot(vel.x,vel.z);const look=12+sp*1.7;const need=Math.max(top(H.x,H.z,9),d>3?Math.max(top(H.x+dx/d*Math.min(d,look*.5),H.z+dz/d*Math.min(d,look*.5),9),top(H.x+dx/d*Math.min(d,look),H.z+dz/d*Math.min(d,look),9)):0)+8;
    const wantY=Math.max(need,S.target.y+FLOOR);let vm=Math.min(36,d*.9);if(H.y<need-3)vm*=clamp(1-(need-3-H.y)/14,0,1);
    vel.x=damp(vel.x,dx/d*vm,H.y<need-3?3.5:1.3,dt);vel.z=damp(vel.z,dz/d*vm,H.y<need-3?3.5:1.3,dt);vel.y=damp(vel.y,clamp((wantY-H.y)*1.2,-9,22),2.5,dt);H.x+=vel.x*dt;H.z+=vel.z*dt;H.y+=vel.y*dt;
    const own=top(H.x,H.z,6)+3;if(H.y<own){H.y=Math.min(own,H.y+30*dt);vel.x*=.9;vel.z*=.9}                 // last resort: never inside a tower
    H.yaw=angDamp(H.yaw,sp>9?Math.atan2(vel.x,vel.z):Math.atan2(S.target.x-H.x,S.target.z-H.z),1.6,dt);const f=vel.x*Math.sin(H.yaw)+vel.z*Math.cos(H.yaw),r=-vel.x*Math.cos(H.yaw)+vel.z*Math.sin(H.yaw);H.pitch=damp(H.pitch||0,clamp(f*.011,-.2,.32),3,dt);H.roll=damp(H.roll||0,clamp(r*.012,-.3,.3),3,dt);put();
    snd?.set?.({pos:v.pos,vol:.9,rate:1});
    // eyes
    if((losT-=dt)<=0){losT=.3;H.los=!leaving&&S.canSee(H.x,H.y-1,H.z,0,0,S.hidden?70:120,true,false)}
    // light
    sweep+=dt;let tx,tz;if(S.hidden&&S.search&&!H.los){const s=S.search;tx=s.x+Math.sin(sweep*.7)*s.r*.6;tz=s.z+Math.sin(sweep*1.13+1)*s.r*.6;if(dist2(tx,tz,H.x,H.z)>70){const k=70/dist2(tx,tz,H.x,H.z);tx=H.x+(tx-H.x)*k;tz=H.z+(tz-H.z)*k}}else{tx=S.target.x;tz=S.target.z}
    aim.x=damp(aim.x,tx,3.2,dt);aim.z=damp(aim.z,tz,3.2,dt);aim.y=Math.max(G.collision.groundAt(aim.x,aim.z),G.city.SEA);
    if(leaving){cone.visible=disc.visible=laser.visible=false;return}
    const ny=.35+.65*clamp(G.sky?.night??0);cone.material.uniforms.o.value=.8*ny;disc.material.opacity=.75*ny;const oy=H.y-.6;beam(cone,H.x,oy,H.z,aim.x,aim.y,aim.z,4.6);disc.visible=true;disc.position.set(aim.x,aim.y+.12,aim.z);disc.scale.setScalar(5.2);
    // sniper: laser for 1.5 s, then one shot. Moving targets are hard to hit.
    const P=G.player;if(H.los&&!P.dead&&!S.hidden&&!S.inside){aimT+=dt;if(aimT>2.6){const px=P.pos.x,py=P.pos.y+1.1,pz=P.pos.z;beam(laser,H.x,oy,H.z,px,py,pz,1);laser.visible=aimT<3.8||(aimT*14|0)%2===0;if(aimT>4.2){aimT=-Math.random()*1.5;laser.visible=false;const s=P.vehicle?Math.abs(P.vehicle.speed):Math.hypot(P.vel.x,P.vel.z);const hit=Math.random()<clamp(.8-s*(P.vehicle?.02:.09),.12,.8);a.set(H.x,oy,H.z);b.set(px+(hit?0:(Math.random()<.5?-1:1)*(1+Math.random())),hit?py:P.pos.y,pz+(hit?0:Math.random()-.5));sniper.pos.copy(a);
          G.fx?.muzzle?.(a,dv.copy(b).sub(a).normalize());G.fx?.tracer?.(a,b);G.audio?.play?.('sniper',{pos:v.pos,vol:1});if(hit)try{G.combat.damage(P.vehicle||P,P.vehicle?70:44,{by:sniper,type:'bullet',dir:dv,pos:b,weapon:'sniper'})}catch{}else G.fx?.dust?.(b)}}else laser.visible=false}else{aimT=Math.min(aimT,1);laser.visible=false}};
  H.lateUpdate=()=>{if(H.v&&!H.crashing)put()};
  H.reset=()=>{H.remove();cool=0};
  return H}
