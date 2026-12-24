// BORDSTEIN FX – every particle in ONE draw call, every decal in a second, mission markers in a third.
// Particles are stateless on the CPU: a spawn writes 22 floats into a ring buffer, the vertex shader does the motion.
import * as THREE from 'three';
import {CELL,buildAtlas} from './fx-atlas.js';

const N_FIX=48,N=1400,STR=22;               // first N_FIX slots are persistent glows, the rest is the ring
const D_HOLE=96,D_BLOOD=64,D_SKID=224,DN=D_HOLE+D_BLOOD+D_SKID,DSTR=18;
const MK=24,EM=32;
const BB=0,STRETCH=1,FLAT=2,SEG=3,HEAT=4;   // billboard modes
const rnd=Math.random,rs=()=>Math.random()*2-1;

const VERT=`precision highp float;
uniform float uTime;uniform vec3 uLight;
attribute vec4 iP,iV,iS,iC,iX;attribute vec2 iE;
varying vec2 vUv;varying vec4 vC;varying float vAdd;
void main(){
  float t=uTime-iP.w,L=iV.w;
  if(t<0.||t>L||L<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  bool keep=L>1e7;float a=keep?0.:t/L;float mode=floor(iX.w+.001),add=(iX.w-mode)/.9;
  float k=iS.z;float e=k>.001?(1.-exp(-k*t))/k:t;
  float ea=1.-(1.-a)*(1.-a);float size=mix(iS.x,iS.y,ea);
  vec3 p=iP.xyz+iV.xyz*e;p.y-=.5*iS.w*t*t;bool rest=p.y<iE.x;p.y=max(p.y,iE.x);
  vec2 q=position.xy;float rot=iX.y*(1.+(rest?0.:t*.35));
  vec3 col=iC.rgb;float al=iC.a;
  if(keep){al*=.75+.25*sin(uTime*3.2+iX.y);size=iS.x;rot=0.;}
  else al*=(iX.z>0.?smoothstep(0.,iX.z,a):1.)*(1.-a*a);
  vec3 toC=cameraPosition-p;float dist=length(toC);vec3 wp;
  if(mode==3.){                               // tracer: bolt flying from iP to iP+iV
    vec3 d=iV.xyz;float len=max(length(d),.01);float h=clamp(a*1.25,0.,1.),tl=max(0.,h-iE.y/len);
    vec3 ax=d/len;vec3 c=iP.xyz+d*mix(tl,h,q.y+.5);vec3 r=normalize(cross(ax,cameraPosition-c)+vec3(1e-5));
    float w=iS.x*(1.+length(cameraPosition-c)*.035);wp=c+r*q.x*w;al=iC.a;
  }else if(mode==1.){                         // stretched along velocity
    vec3 v=iV.xyz*(k>.001?exp(-k*t):1.);v.y-=iS.w*t;if(rest)v.y=0.;float sp=length(v)+1e-4;vec3 ax=v/sp;
    vec3 r=normalize(cross(ax,toC)+vec3(1e-5));wp=p+r*q.x*size+ax*q.y*(size+sp*iE.y);
  }else if(mode==2.){                         // flat on the ground
    float c=cos(iX.y),s=sin(iX.y);wp=p+vec3(q.x*c-q.y*s,0.,q.x*s+q.y*c)*size;
  }else{
    float c=cos(rot),s=sin(rot);vec2 o=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*size;
    vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    wp=p+R*o.x+U*o.y;
    if(size>.6)al*=clamp((dist-.5)/(size*.8+.6),0.,1.);   // no full-screen overdraw when the camera is inside
  }
  if(mode==4.){col*=mix(vec3(1.35,1.15,.8),vec3(.75,.16,.05),smoothstep(0.,.75,a));add*=1.-smoothstep(.35,.95,a);}
  col*=mix(uLight,vec3(1.),step(.02,add));
  al*=1.-smoothstep(260.,520.,dist);
  float cell=floor(iX.x+.5);vec2 cv=vec2(mod(cell,4.),floor(cell/4.));
  vUv=(cv+.012+(q+.5)*.976)*.25;vC=vec4(col,al);vAdd=add;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  if((mode==0.||mode==4.)&&size>.35){vec4 b=projectionMatrix*viewMatrix*vec4(wp+toC/dist*(add>.5&&size>3.?min(size*2.5,dist*.85):min(size*.6,dist*.6)),1.);gl_Position.z=b.z/b.w*gl_Position.w;} // depth bias: no hard cut where puffs meet the ground
}`;
const FRAG=`precision mediump float;
uniform sampler2D uTex;varying vec2 vUv;varying vec4 vC;varying float vAdd;
void main(){vec4 t=texture2D(uTex,vUv);float a=t.a*vC.a;if(a<.004)discard;
  gl_FragColor=vec4(vC.rgb*t.rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-vAdd));}`;

const DVERT=`precision highp float;
uniform float uTime;uniform vec3 uLight;
attribute vec4 dP,dN,dT,dC;attribute vec2 dX; // dP pos+birth, dN normal+life, dT tangent+halfWidth, dC colour+alpha, dX cell,halfLen (negative = grows)
varying vec2 vUv;varying vec4 vC;
void main(){float t=uTime-dP.w;if(dN.w<=0.||t<0.||t>dN.w){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 n=dN.xyz,f=dT.xyz,r=cross(f,n);float hl=abs(dX.y),g=dX.y<0.?.25+.75*(1.-exp(-t*.55)):1.;
  vec3 p=dP.xyz+(r*position.x*2.*dT.w+f*position.y*2.*hl)*g+n*.018;
  float dist=distance(p,cameraPosition);p+=n*dist*.0012;
  float al=dC.a*(1.-smoothstep(.8,1.,t/dN.w))*(1.-smoothstep(90.,150.,dist));
  float cell=floor(dX.x+.5);vec2 cv=vec2(mod(cell,4.),floor(cell/4.));vUv=(cv+.012+(position.xy+.5)*.976)*.25;
  vC=vec4(dC.rgb*uLight,al);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const DFRAG=`precision mediump float;uniform sampler2D uTex;varying vec2 vUv;varying vec4 vC;
void main(){vec4 t=texture2D(uTex,vUv);float a=t.a*vC.a;if(a<.01)discard;gl_FragColor=vec4(vC.rgb*t.rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a=a;}`;

const MVERT=`precision highp float;uniform float uTime;attribute vec4 mP,mC;varying vec4 vC;varying float vH;varying float vA;varying float vK;varying float vF;
void main(){if(mP.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float pul=1.+.035*sin(uTime*3.+mP.x);vec3 p=vec3(position.x*mP.w*pul,position.y*mC.a,position.z*mP.w*pul)+mP.xyz;
  vF=abs(dot(normalize(vec2(position.x,position.z)),normalize(cameraPosition.xz-p.xz+1e-4)));vH=position.y;vA=atan(position.x,position.z);vC=mC;{vec3 cd=cameraPosition-mP.xyz;cd.y*=.5;vK=mix(.3,1.,smoothstep(5.,26.,length(cd)-mP.w))*smoothstep(-.2,2.5,distance(p,cameraPosition));}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const MFRAG=`precision highp float;uniform float uTime;varying vec4 vC;varying float vH;varying float vA;varying float vK;varying float vF;
void main(){float g=(1.-vH);float rim=smoothstep(0.,.75,vF),a=.2*g*g*g*vK*rim+.6*smoothstep(.05,.0,vH);   // soft light column; close up only the ring on the ground stays strong
  a+=.05*g*vK*rim*smoothstep(.75,1.,sin(vH*16.-uTime*3.));a*=.86+.14*sin(vA*6.+uTime*1.2);
  gl_FragColor=vec4(mix(vec3(dot(vC.rgb,vec3(.3,.59,.11))),vC.rgb,.72)*(1.+.4*smoothstep(.09,0.,vH)),1.);   // muted, no hard edge at the silhouette
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a=a;}`;

export default function create(G){
  const tex=buildAtlas();
  const uni={uTime:{value:0},uTex:{value:tex},uLight:{value:new THREE.Vector3(1,1,1)}};
  const quad=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),3));g.setIndex([0,1,2,0,2,3]);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);return g};
  /* ---------- buffers ---------- */
  const A=new Float32Array(N*STR),ib=new THREE.InstancedInterleavedBuffer(A,STR);ib.setUsage(THREE.DynamicDrawUsage);
  const pg=quad();[['iP',4,0],['iV',4,4],['iS',4,8],['iC',4,12],['iX',4,16],['iE',2,20]].forEach(([n,s,o])=>pg.setAttribute(n,new THREE.InterleavedBufferAttribute(ib,s,o)));pg.instanceCount=N;
  const pm=new THREE.ShaderMaterial({uniforms:uni,vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  const pMesh=new THREE.Mesh(pg,pm);
  const D=new Float32Array(DN*DSTR),db=new THREE.InstancedInterleavedBuffer(D,DSTR);db.setUsage(THREE.DynamicDrawUsage);
  const dg=quad();[['dP',4,0],['dN',4,4],['dT',4,8],['dC',4,12],['dX',2,16]].forEach(([n,s,o])=>dg.setAttribute(n,new THREE.InterleavedBufferAttribute(db,s,o)));dg.instanceCount=DN;
  const dMesh=new THREE.Mesh(dg,new THREE.ShaderMaterial({uniforms:uni,vertexShader:DVERT,fragmentShader:DFRAG,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const cg=new THREE.InstancedBufferGeometry(),cyl=new THREE.CylinderGeometry(1,1,1,28,1,true).translate(0,.5,0);cg.index=cyl.index;cg.setAttribute('position',cyl.attributes.position);cg.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);
  const mp=new THREE.InstancedBufferAttribute(new Float32Array(MK*4),4),mc=new THREE.InstancedBufferAttribute(new Float32Array(MK*4),4);cg.setAttribute('mP',mp);cg.setAttribute('mC',mc);cg.instanceCount=0;
  const mMesh=new THREE.Mesh(cg,new THREE.ShaderMaterial({uniforms:uni,vertexShader:MVERT,fragmentShader:MFRAG,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  [[dMesh,3,'fx-decals'],[mMesh,8,'fx-markers'],[pMesh,20,'fx-particles']].forEach(([m,o,n])=>{m.frustumCulled=false;m.renderOrder=o;m.name=n;m.visible=false;m.matrixAutoUpdate=false;m.castShadow=m.receiveShadow=false;m.userData.noOutline=m.userData.fx=true;G.scene.add(m)});

  /* ---------- ring writers ---------- */
  let T=0,head=N_FIX,lo=1e9,hi=-1,wrapped=false,alive=0,dAlive=0,fixed=0,dlo=1e9,dhi=-1,frame=-1,flushed=false;
  const col=new THREE.Color(),rgb=c=>{if(c&&c.isColor)col.copy(c);else if(Array.isArray(c))col.setRGB(c[0],c[1],c[2]);else col.set(c);return col};
  const qual=()=>{const q=G.render&&G.render.quality,t=q?q.tier??2:2;return t<=0?.45:t===1?.7:t===2?1:1.25};
  const cnt=n=>Math.max(1,Math.round(n*qual()));
  let FLOOR=-1e4,STR_L=0,DELAY=0;             // extra params for the next emits (kept out of the arg list)
  // Uploads stay dirty until a frame was really drawn (tests step many times without drawing)
  const drawn=()=>G.render?.r?.info?.render.frame??G.frame;
  const touch=()=>{if(flushed&&drawn()!==frame){lo=dlo=1e9;hi=dhi=-1;flushed=false}};
  function write(i,cell,mode,add,x,y,z,vx,vy,vz,life,s0,s1,drag,grav,r,g,b,a,rot,fade){touch();const o=i*STR;
    A[o]=x;A[o+1]=y;A[o+2]=z;A[o+3]=T+DELAY;A[o+4]=vx;A[o+5]=vy;A[o+6]=vz;A[o+7]=life;A[o+8]=s0;A[o+9]=s1;A[o+10]=drag;A[o+11]=grav;A[o+12]=r;A[o+13]=g;A[o+14]=b;A[o+15]=a;A[o+16]=cell;A[o+17]=rot;A[o+18]=fade;A[o+19]=mode+add*.9;A[o+20]=FLOOR;A[o+21]=STR_L;
    if(i<lo)lo=i;if(i>hi)hi=i;if(life<1e7&&T+DELAY+life>alive)alive=T+DELAY+life}
  const emit=(cell,mode,add,x,y,z,vx,vy,vz,life,s0,s1,drag,grav,r,g,b,a,rot,fade)=>{write(head,cell,mode,add,x,y,z,vx,vy,vz,life,s0,s1,drag,grav,r,g,b,a,rot,fade);if(++head>=N)head=N_FIX};
  const reset=()=>{FLOOR=-1e4;STR_L=0;DELAY=0};
  const dHead=[0,0,0],dBase=[0,D_HOLE,D_HOLE+D_BLOOD],dCap=[D_HOLE,D_BLOOD,D_SKID];
  function decal(ring,cell,x,y,z,nx,ny,nz,tx,ty,tz,hw,hl,life,r,g,b,a){const i=dBase[ring]+dHead[ring];dHead[ring]=(dHead[ring]+1)%dCap[ring];touch();const o=i*DSTR;
    D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=T;D[o+4]=nx;D[o+5]=ny;D[o+6]=nz;D[o+7]=life;D[o+8]=tx;D[o+9]=ty;D[o+10]=tz;D[o+11]=hw;D[o+12]=r;D[o+13]=g;D[o+14]=b;D[o+15]=a;D[o+16]=cell;D[o+17]=hl;
    if(i<dlo)dlo=i;if(i>dhi)dhi=i;if(T+life>dAlive)dAlive=T+life}
  const tan=new THREE.Vector3(),nv=new THREE.Vector3();
  function decalN(ring,cell,p,n,size,life,r,g,b,a,grow){nv.set(n?n.x:0,n?n.y:1,n?n.z:0);if(nv.lengthSq()<.01)nv.set(0,1,0);nv.normalize();const an=rnd()*6.28;
    // tangent: any vector in the plane, rotated by an
    let ax=Math.abs(nv.y)>.9?1:0,ay=ax?0:1;tan.set(ax,ay,0).addScaledVector(nv,-(ax*nv.x+ay*nv.y)).normalize();const bx=nv.y*tan.z-nv.z*tan.y,by=nv.z*tan.x-nv.x*tan.z,bz=nv.x*tan.y-nv.y*tan.x,c=Math.cos(an),s=Math.sin(an);
    decal(ring,cell,p.x,p.y,p.z,nv.x,nv.y,nv.z,tan.x*c+bx*s,tan.y*c+by*s,tan.z*c+bz*s,size,grow?-size:size,life,r,g,b,a)}
  const floorAt=p=>{try{const y=G.collision.floorAt(p.x,p.z,p.y+.6);return y}catch{return p.y}};

  /* ---------- emitters (fires, smoke columns, money rain …) ---------- */
  const ems=[];for(let i=0;i<EM;i++)ems.push({on:false,kind:'',x:0,y:0,z:0,t:0,dur:0,acc:0,size:1,color:null,follow:null,id:0});
  let eid=1;
  function emitter(kind,p,o){let e=ems[0];for(const q of ems){if(!q.on){e=q;break}if(q.t>e.t)e=q}
    e.on=true;e.kind=kind;e.x=p.x;e.y=p.y;e.z=p.z;e.t=0;e.acc=1;e.dur=o.dur??1e9;e.size=o.size||1;e.color=o.color??null;e.follow=o.follow||null;e.oy=o.oy||0;const id=e.id=eid++;
    return{stop(){if(e.id===id)e.on=false},set(q){if(e.id===id){if(q.pos){e.x=q.pos.x;e.y=q.pos.y;e.z=q.pos.z}if(q.size)e.size=q.size}},remove(){this.stop()}}}
  const P={x:0,y:0,z:0},Q={x:0,y:0,z:0};
  function runEmitters(dt){for(const e of ems){if(!e.on)continue;e.t+=dt;if(e.t>e.dur){e.on=false;continue}
      if(e.follow){const f=e.follow.pos||e.follow;e.x=f.x;e.y=f.y+e.oy;e.z=f.z}const c=G.camera3.position,d2=(c.x-e.x)**2+(c.z-e.z)**2;if(d2>300*300)continue;
      const k=e.t>e.dur-2?Math.max(.2,(e.dur-e.t)/2):1,rate=(e.kind==='fire'?15:e.kind==='money'?22:5.5)*qual()*(d2>90*90?.5:1);e.acc+=dt*rate;P.x=e.x;P.y=e.y;P.z=e.z;
      while(e.acc>=1){e.acc-=1;if(e.kind==='fire')flame(P,e.size*k);else if(e.kind==='money')bill(P,e.size);else puff(P,e.size*k,e.color??0x2b2926,.5,3.6,1.7)}}}
  const puff=(p,s,c,a,life,up)=>{rgb(c);const m=.85+rnd()*.3;emit(rnd()<.5?CELL.smoke1:CELL.smoke2,BB,0,p.x+rs()*.18*s,p.y,p.z+rs()*.18*s,rs()*.35+.25,up*(.8+rnd()*.5),rs()*.35+.15,life*(.8+rnd()*.4),s*.55,s*2.5,.35,-.1,col.r*m,col.g*m,col.b*m,a,rnd()*6.28,.12)};
  const flame=(p,s)=>{emit(CELL.flame,HEAT,.75,p.x+rs()*.35*s,p.y+(.25+rnd()*.15)*s,p.z+rs()*.35*s,rs()*.25,(1.3+rnd()*1.1)*Math.sqrt(s),rs()*.25,.45+rnd()*.4,s*(.75+rnd()*.35),s*.2,.4,-.6,1.9,1.05,.42,.85,rnd()*6.28,.1);
    if(rnd()<.24)(Q.x=p.x,Q.y=p.y+s*1.1,Q.z=p.z,puff)(Q,s*.8,0x26221f,.34,2.6,1.9);if(rnd()<.2){STR_L=.03;emit(CELL.streak,STRETCH,1,p.x+rs()*.3*s,p.y+.3*s,p.z+rs()*.3*s,rs()*.9,2+rnd()*2,rs()*.9,.9+rnd()*.6,.045,.01,.5,-.4,3,1.2,.3,1,0,0);STR_L=0}};
  const bill=(p,s=1)=>{FLOOR=p.f??floorAt(p)+.03;emit(CELL.note,BB,0,p.x+rs()*.4*s,p.y+rnd()*.3,p.z+rs()*.4*s,rs()*2.4*s,2.2+rnd()*2.6,rs()*2.4*s,2.6+rnd()*1.6,.27,.25,1.7,2.1,.62,.86,.55,1,rs()*7,0);FLOOR=-1e4};

  /* ---------- public effects ---------- */
  const fx={
    time:()=>T,qualityScale:qual,
    /** opts {size,color,alpha,life,n,up,dur,follow}. With dur (secs, Infinity ok) or follow it becomes a column and returns {stop,set}. */
    smoke(p,o={}){if(o.dur||o.follow)return emitter('smoke',p,o);const n=cnt(o.n||1);for(let i=0;i<n;i++)puff(p,o.size||1,o.color??0x8a8782,o.alpha??.42,o.life||1.8,o.up??.9)},
    /** opts {size,dur,follow}. Without dur: one burst of flames (call each few frames). */
    fire(p,o={}){if(o.dur||o.follow)return emitter('fire',p,o);const n=cnt(o.n||2);for(let i=0;i<n;i++)flame(p,o.size||1)},
    sparks(p,n,count=8){const k=cnt(count),x=n?n.x:0,y=n?n.y:1,z=n?n.z:0;STR_L=.028;FLOOR=p.y-1.6;for(let i=0;i<k;i++){const s=2.5+rnd()*5;emit(CELL.streak,STRETCH,1,p.x,p.y,p.z,(x+rs()*.75)*s,(y+rnd()*.7)*s,(z+rs()*.75)*s,.22+rnd()*.35,.035,.012,1.2,11,3.4,1.9,.7,1,0,0)}reset();emit(CELL.soft,BB,1,p.x+x*.05,p.y+y*.05,p.z+z*.05,0,0,0,.08,.5,.3,0,0,2,1.2,.5,.8,0,0)},
    blood(p,d,amount=1){if(G.state?.d?.settings?.blood===false)return;const f=floorAt(p),k=cnt(9*amount),x=d?d.x:0,z=d?d.z:0;FLOOR=f+.02;STR_L=.02;for(let i=0;i<k;i++){const s=1+rnd()*3.2;emit(CELL.splat,STRETCH,0,p.x,p.y,p.z,x*s+rs()*1.1,rnd()*2.2,z*s+rs()*1.1,.35+rnd()*.35,.05+rnd()*.07,.03,.6,9.5,.42,.012,.016,.95,0,0)}reset();
      emit(CELL.smoke1,BB,0,p.x,p.y,p.z,x*1.2,.3,z*1.2,.32,.16,.62,2,0,.4,.015,.02,.6,rnd()*6,0);
      P.x=p.x+x*(.5+rnd()*.9);P.z=p.z+z*(.5+rnd()*.9);P.y=f+.005;decalN(1,CELL.pool,P,null,.16+rnd()*.22,55,.3,.008,.012,.85,false)},
    /** growing puddle under a body */
    bloodPool(p,size=.7){if(G.state?.d?.settings?.blood===false)return;P.x=p.x;P.z=p.z;P.y=floorAt(p)+.008;decalN(1,CELL.pool,P,null,size,80,.26,.006,.01,.92,true)},
    dust(p,o={}){const n=cnt(o.n||3),s=o.size||.7;rgb(o.color??0xb5a58c);const r=col.r,g=col.g,b=col.b;for(let i=0;i<n;i++)emit(CELL.smoke1+(i&1),BB,0,p.x+rs()*.2,p.y+.2*s,p.z+rs()*.2,rs()*1.1,.25+rnd()*.6,rs()*1.1,.5+rnd()*.6,s*.35,s*1.5,1.6,0,r,g,b,o.alpha??.36,rnd()*6.28,.08)},
    /** Impact puff + chips on concrete */
    impact(p,n){const x=n?n.x:0,y=n?n.y:1,z=n?n.z:0;for(let i=0,k=cnt(2);i<k;i++)emit(CELL.smoke1+(i&1),BB,0,p.x+x*.05,p.y+y*.05,p.z+z*.05,x*(.6+rnd())+rs()*.3,y*.8+.3*rnd(),z*(.6+rnd())+rs()*.3,.35+rnd()*.35,.1,.6,2.4,0,.62,.57,.5,.5,rnd()*6,0);
      FLOOR=p.y-2;for(let i=0,k=cnt(4);i<k;i++)emit(CELL.chunk,BB,0,p.x,p.y,p.z,x*(1+rnd()*2)+rs(),y*2+rnd()*2,z*(1+rnd()*2)+rs(),.45+rnd()*.3,.045,.03,.4,10,.42,.39,.35,1,rs()*12,0);reset()},
    muzzle(p,d,size=1){const s=.3*size;emit(CELL.star,BB,1,p.x+d.x*.1*size,p.y+d.y*.1*size,p.z+d.z*.1*size,0,0,0,.055,s*1.5,s*1.9,0,0,2.6,1.75,.8,1,rnd()*6.28,0);
      STR_L=.012;emit(CELL.streak,STRETCH,1,p.x+d.x*.14*size,p.y+d.y*.14*size,p.z+d.z*.14*size,d.x*30,d.y*30,d.z*30,.045,s*.55,s*.4,16,0,2.8,1.6,.6,1,0,0);STR_L=0;
      emit(CELL.soft,BB,1,p.x,p.y,p.z,0,0,0,.07,1.8*size,1.4*size,0,0,1,.55,.2,.55*(.55+.45*(G.sky?.night??0)),0,0);
      const f=floorAt(p);if(p.y-f<3)emit(CELL.soft,FLAT,1,p.x+d.x*1.2,f+.05,p.z+d.z*1.2,0,0,0,.08,7*size,6*size,0,0,1,.58,.24,.12+.5*(G.sky?.night??0),0,0);   // fake light pool
      if(rnd()<.6)emit(CELL.smoke1,BB,0,p.x+d.x*.2,p.y+d.y*.2,p.z+d.z*.2,d.x*1.4,.5,d.z*1.4,.55,.1,.6*size,2,0,.7,.7,.7,.2,rnd()*6,0)},
    /** brass casing (visual only) */
    casing(p,d){FLOOR=p.y-1.42;emit(CELL.chunk,BB,0,p.x,p.y,p.z,-d.z*(1.4+rnd())+rs()*.3,1.8+rnd(),d.x*(1.4+rnd())+rs()*.3,1.4,.032,.032,.2,9.8,1.05,.72,.25,1,rs()*20,0);reset()},
    tracer(a,b,o){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=Math.hypot(x,y,z);if(l<1.5)return;STR_L=Math.min(9,l*.6);rgb(o?.color??0xffd9a0);emit(CELL.streak,SEG,.9,a.x,a.y,a.z,x,y,z,Math.min(.16,Math.max(.045,l/420)),.03,.03,0,0,col.r*2.4,col.g*2,col.b*1.6,.95,0,0);STR_L=0},
    explosion(p,size=5){const s=size/5,f=floorAt(p),near=p.y-f<3.2*s,x=p.x,y=Math.max(p.y,f+.3),z=p.z;
      emit(CELL.soft,BB,1,x,y+.6*s,z,0,0,0,.2,11*s,7*s,0,0,2.6,1.9,1,1,0,0);emit(CELL.star,BB,1,x,y+.7*s,z,0,0,0,.12,6*s,9*s,0,0,2.4,1.8,1,.9,rnd()*6,0);
      if(near){emit(CELL.ring,FLAT,.55,x,f+.12,z,0,0,0,.42,1.5*s,17*s,0,0,1.2,1.05,.85,.75,0,0);emit(CELL.soft,FLAT,1,x,f+.07,z,0,0,0,.5,16*s,12*s,0,0,1.7,.8,.3,.8,0,0)}
      emit(CELL.ring,BB,.7,x,y+.8*s,z,0,0,0,.3,1*s,11*s,0,0,.9,.85,.8,.3,0,0);
      for(let i=0,k=cnt(9);i<k;i++){const a=rnd()*6.28,v=3+rnd()*5;emit(CELL.smoke1+(i&1),BB,0,x,y+.4*s,z,Math.cos(a)*v*.6*s,(1.2+rnd()*2.4)*s,Math.sin(a)*v*.6*s,1.9+rnd()*1.8,1.6*s,(4.2+rnd()*1.6)*s,1.7,-.5,.1,.092,.085,.7,rnd()*6.28,.16)}
      for(let i=0,k=cnt(14);i<k;i++){const a=rnd()*6.28,v=(2+rnd()*5.5)*s,u=rnd();DELAY=rnd()*.06;emit(CELL.flame,HEAT,.7,x+rs()*.3*s,y+.3*s+rnd()*.6*s,z+rs()*.3*s,Math.cos(a)*v,u*5*s,Math.sin(a)*v,.4+rnd()*.5,1.5*s,(3+rnd()*1.3)*s,3.2,-1.2,2.1,1.25,.55,.95,rnd()*6.28,.02)}DELAY=0;
      STR_L=.035;FLOOR=f;for(let i=0,k=cnt(22);i<k;i++){const a=rnd()*6.28,v=(5+rnd()*13)*Math.sqrt(s);emit(CELL.streak,STRETCH,1,x,y+.4,z,Math.cos(a)*v,(3+rnd()*9)*Math.sqrt(s),Math.sin(a)*v,.5+rnd()*.8,.075,.02,.8,10,3.6,1.9,.65,1,0,0)}STR_L=0;
      for(let i=0,k=cnt(14);i<k;i++){const a=rnd()*6.28,v=(3+rnd()*8)*Math.sqrt(s),m=.08+rnd()*.14;emit(CELL.chunk,BB,0,x,y+.3,z,Math.cos(a)*v,(4+rnd()*7)*Math.sqrt(s),Math.sin(a)*v,1.5+rnd()*1.2,.13+rnd()*.22,.12,.25,10.5,m,m*.95,m*.9,1,rs()*14,0)}reset();
      if(near){for(let i=0,k=cnt(12);i<k;i++){const a=i/k*6.28+rnd()*.3,v=(7+rnd()*3)*s;emit(CELL.smoke1+(i&1),BB,0,x+Math.cos(a)*.6*s,f+.35,z+Math.sin(a)*.6*s,Math.cos(a)*v,.5,Math.sin(a)*v,1+rnd()*.8,.9*s,2.9*s,2.4,0,.5,.45,.38,.42,rnd()*6,.05)}
        P.x=x;P.y=f+.01;P.z=z;decalN(0,CELL.scorch,P,null,2.6*s,90,.02,.018,.016,.88,false)}
      P.x=x;P.y=y+.5*s;P.z=z;emitter('smoke',P,{dur:4.5,size:1.5*s,color:0x23201d})},
    glass(p,d,n=14){const f=floorAt(p);FLOOR=f+.02;for(let i=0,k=cnt(n);i<k;i++){const s=1+rnd()*3;emit(CELL.shard,BB,.25,p.x+rs()*.3,p.y+rs()*.3,p.z+rs()*.3,(d?d.x:0)*s+rs()*1.6,rnd()*2.4,(d?d.z:0)*s+rs()*1.6,.9+rnd()*.8,.06+rnd()*.1,.06,.3,10,.75,.92,1,.85,rs()*16,0)}reset()},
    /** Money shower. opts {n,dur} */
    money(p,o={}){if(o.dur)return emitter('money',p,o);for(let i=0,k=cnt(o.n||14);i<k;i++)bill(p,o.size||1)},
    splash(p,size=1){const s=size;for(let i=0,k=cnt(16);i<k;i++){const a=rnd()*6.28,v=(.6+rnd()*1.8)*s;STR_L=.03;emit(CELL.spray,STRETCH,.15,p.x,p.y,p.z,Math.cos(a)*v,(2.5+rnd()*4)*Math.sqrt(s),Math.sin(a)*v,.6+rnd()*.5,.12*s,.3*s,.3,10,.78,.88,.95,.7,0,0)}STR_L=0;
      for(let i=0,k=cnt(4);i<k;i++)emit(CELL.smoke1,BB,0,p.x+rs()*.4*s,p.y+.3*s,p.z+rs()*.4*s,0,.9*s,0,.8,.6*s,2*s,1,1,.85,.92,.96,.4,rnd()*6,.05);emit(CELL.ring,FLAT,.1,p.x,p.y+.06,p.z,0,0,0,1.3,.6*s,6*s,0,0,.85,.93,1,.55,0,0)},
    /** One skid segment from a to b (ground points), w = tyre width */
    skid(a,b,w=.22,alpha=.6){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=Math.hypot(x,y,z);if(l<.05||l>6)return;const tx=x/l,ty=y/l,tz=z/l;// normal = up made perpendicular
      const nx=-ty*tx,ny=1-ty*ty,nz=-ty*tz,nl=Math.hypot(nx,ny,nz)||1;decal(2,CELL.skid,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,nx/nl,ny/nl,nz/nl,tx,ty,tz,w/2,l/2+.04,40,.012,.012,.013,alpha)},
    bulletHole(p,n,size=.085){decalN(0,CELL.hole,p,n,size*(.85+rnd()*.35),60,1,1,1,1,false)},
    scorch(p,r=1.5){decalN(0,CELL.scorch,p,null,r,60,.02,.018,.016,.85,false)},
    /** life in seconds; omit it for a persistent, softly pulsing glow. Returns {remove,set(pos)} */
    glow(p,color=0xffc040,size=1,life=0){rgb(color);const r=col.r*1.3,g=col.g*1.3,b=col.b*1.3;if(life>0){emit(CELL.soft,BB,1,p.x,p.y,p.z,0,0,0,life,size,size*.6,0,0,r,g,b,.9,0,0);return{remove(){},set(){}}}
      let i=0;while(i<N_FIX&&A[i*STR+7]>0)i++;if(i>=N_FIX)return{remove(){},set(){}};write(i,CELL.soft,BB,.95,p.x,p.y,p.z,0,0,0,1e9,size,size,0,0,r,g,b,.55,rnd()*6,0);fixed++;let ok=true;
      return{set(q,al){if(!ok)return;touch();const o=i*STR;A[o]=q.x;A[o+1]=q.y;A[o+2]=q.z;if(al!=null)A[o+15]=al;if(i<lo)lo=i;if(i>hi)hi=i},remove(){if(!ok)return;ok=false;fixed--;touch();A[i*STR+7]=0;if(i<lo)lo=i;if(i>hi)hi=i}}},
    /** Translucent light cylinder. {color,r,h} → {remove,set({pos,color,r})} */
    marker(p,{color=0xffc21a,r=1,h}={}){let i=0;while(i<MK&&mp.array[i*4+3]>0)i++;if(i>=MK)return{remove(){},set(){}};const put=(q,c,R,H)=>{const o=i*4;if(q){mp.array[o]=q.x;mp.array[o+1]=(q.y??G.collision.floorAt(q.x,q.z))-.04;mp.array[o+2]=q.z}if(R)mp.array[o+3]=R;if(c!=null){rgb(c);mc.array[o]=col.r*1.5;mc.array[o+1]=col.g*1.5;mc.array[o+2]=col.b*1.5}if(H)mc.array[o+3]=H;mp.needsUpdate=mc.needsUpdate=true;let n=0;for(let j=0;j<MK;j++)if(mp.array[j*4+3]>0)n=j+1;cg.instanceCount=n};
      put(p,color,r,h||Math.min(2.6,1+r*.75));let ok=true;return{set(o){ok&&put(o.pos||(o.x!=null?o:null),o.color,o.r,o.h)},remove(){if(!ok)return;ok=false;mp.array[i*4+3]=0;put(null,null,0,0)}}},
    /** remove every particle, decal and emitter (respawn, scene change) */
    clearAll(){touch();for(let i=N_FIX;i<N;i++)A[i*STR+7]=0;for(let i=0;i<DN;i++)D[i*DSTR+7]=0;for(const e of ems)e.on=false;lo=dlo=0;hi=N-1;dhi=DN-1;alive=dAlive=0},
    update(dt){T+=dt;uni.uTime.value=T;const n=G.sky?.night??0,l=uni.uLight.value;l.set(1-.72*n,1-.68*n,1-.58*n);runEmitters(dt)},
    always(){touch();
      if(hi>=0){ib.clearUpdateRanges();ib.addUpdateRange(lo*STR,(hi-lo+1)*STR);ib.needsUpdate=true;if(!flushed)frame=drawn();flushed=true}
      if(dhi>=0){db.clearUpdateRanges();db.addUpdateRange(dlo*DSTR,(dhi-dlo+1)*DSTR);db.needsUpdate=true;if(!flushed)frame=drawn();flushed=true}
      pMesh.visible=fixed>0||alive>T;dMesh.visible=dAlive>T;mMesh.visible=cg.instanceCount>0},
    debug:()=>({alive:alive>T,head,fixed,emitters:ems.filter(e=>e.on).length,decals:dHead.slice()}),
  };
  return fx}
