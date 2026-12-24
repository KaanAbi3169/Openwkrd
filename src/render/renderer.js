// Renderer: tone mapping, sun shadow, quality tiers, post, thumbnails, context loss. Sky/light VALUES come from sky.js (G.sky.light).
// G.render = {r, quality, setQuality(0..3|'auto'), draw(rawDt), sunLight, hemi, flash(color,strength,secs?), grade(name|null,secs?), hurt(0..1),
//             thumbnail(object3D,{w,h,yaw,pitch,dist,bg,key,fill})->dataURL, stats, shadowFocus (Vector3|null override)}
// r.info describes the main scene pass only (no shadow, env or post calls); stats.shadowCalls has the shadow pass.
import * as THREE from 'three';
import {patchShading} from './shading.js';import {TIERS,PROFILES,guessTier,topTier,AutoQuality,isDesktop} from './quality.js';import {createPost,GRADES} from './post.js';import {createProbe} from './probe.js';import {createCitySun} from './citysun.js';
import {clamp} from '../core/util.js';
patchShading();
export default function create(G){
  const r=new THREE.WebGLRenderer({canvas:G.canvas,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'});
  r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.CustomToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.shadowMap.autoUpdate=false;r.setClearColor(0x0c0d10,1);
  r.debug.checkShaderErrors=/^(localhost|127\.)/.test(location.hostname);r.info.autoReset=true;
  const scene=G.scene,cam=G.camera3,post=createPost(r),probe=createProbe(G,r);
  const hemi=new THREE.HemisphereLight(0xbcd4ff,0x8a7a66,2),sun=new THREE.DirectionalLight(0xfff0d8,3.5);hemi.name='hemi';sun.name='sun';sun.castShadow=true;
  sun.shadow.bias=-.0003;scene.add(hemi,sun,sun.target);
  if(!scene.fog)scene.fog=new THREE.Fog(0x9ec4e0,60,330);
  const quality={tier:1,shadow:true,drawDist:330,pixelRatio:1,scale:1,auto:true,rain:700};
  const stats={shadowCalls:0,shadowTris:0,ms:16.7};
  const shR=r.shadowMap.render;r.shadowMap.render=function(...a){const i=r.info.render,c=i.calls,t=i.triangles;shR.apply(this,a);if(i.calls>c){stats.shadowCalls=i.calls-c;stats.shadowTris=i.triangles-t}};

  /* ---- size & tiers ---- */
  const env={cam,dir:null,sun:0,rays:0,col:null,wet:0},fxOk=G.Q.get('fx')!=='0';let dirty=true,W=0,H=0,lost=false,T=TIERS[1],prof=null;   // prof: a desktop profile replaces the values of level 3
  const mark=()=>{dirty=true};addEventListener('resize',mark);addEventListener('orientationchange',()=>{mark();setTimeout(mark,250);setTimeout(mark,700)});window.visualViewport&&visualViewport.addEventListener('resize',mark);
  function resize(){dirty=false;W=Math.max(2,innerWidth);H=Math.max(2,innerHeight);const pr=Math.min((devicePixelRatio||1)*(T.over||1),T.pixelRatio,prof?9:Math.sqrt(T.maxPx/(W*H)))*(T.post?1:quality.scale);
    r.setPixelRatio(pr);r.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();quality.pixelRatio=pr;
    if(T.post)post.size(W*pr*quality.scale,H*pr*quality.scale,Math.min(T.msaa,r.capabilities.maxSamples||0),T.bloom,fxOk?T.fx||0:0);else post.free()}
  function apply(tier,scale){const N=prof||TIERS[tier],ch=N!==T||!apply.once;apply.once=true;T=N;quality.profile=prof?prof.id:PROFILES[tier].id;quality.tier=tier;quality.scale=scale;quality.shadow=T.shadow;quality.drawDist=T.drawDist;quality.rain=T.rain;dirty=true;
    if(ch){sun.castShadow=T.shadow;cam.near=.2;cam.far=2200;   // the whole map (1260 x 1440 m) stays visible through the haze; modules cull detail at quality.drawDist
      const s=sun.shadow;if(T.shadow&&s.mapSize.x!==Math.min(T.shadowSize,r.capabilities.maxTextureSize)){s.mapSize.setScalar(Math.min(T.shadowSize,r.capabilities.maxTextureSize));if(s.map){s.map.dispose();s.map=null}}
      s.radius=T.pcf;s.normalBias=T.shadow?T.shadowRadius*2/T.shadowSize*.9:0;const R=T.shadowRadius||10;Object.assign(s.camera,{left:-R,right:R,top:R,bottom:-R,near:1,far:620});s.camera.updateProjectionMatrix();shadowAge=99;
      cam.updateProjectionMatrix();css();G.bus.emit('quality',quality)}}
  let shadowAge=99,citySun=null;
  const forced=G.Q.get('tier'),KEY='bordstein.level',BAD='bordstein.gpucrash',RUN='bordstein.running',aq=new AutoQuality(1,(t,s)=>{apply(t,s);if(aq.auto)try{localStorage.setItem(KEY,t)}catch{}});   // the level this device settled on is where the next visit starts
  /* ---- crash memory: a level that lost the graphics stays out of reach of the automatic mode for two weeks ---- */
  const store=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}},read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const limit=()=>{const [n,t]=(read(BAD)||'').split(',').map(Number);return t&&Date.now()-t<12096e5?clamp(n||0,0,3):3};
  const crashed=()=>{const m=Math.min(limit(),Math.max(0,quality.tier-1));store(BAD,m+','+Date.now());store(KEY,Math.max(0,m-1));aq.max=Math.min(aq.max,m)};
  aq.max=forced!=null?3:Math.min(topTier(r.getContext()),limit());
  if(forced==null){const old=read(RUN);if(old!=null){store(KEY,Math.max(0,(+old||0)-1));store(RUN,null)}   // the last visit died within its first minute: start one level lower
    let done=false;const mark=()=>{if(!done)store(RUN,document.hidden||!G.started||lost?null:quality.tier)};addEventListener('pagehide',()=>store(RUN,null));document.addEventListener('visibilitychange',mark);G.bus.on('quality',mark);
    G.bus.on('gameStart',()=>{mark();setTimeout(()=>{store(RUN,null);done=true},60000)})}
  const seen=()=>{try{const n=localStorage.getItem(KEY);return n===null?null:clamp(+n|0,0,3)}catch{return null}};
  function setQuality(q,save=true){if(q==null)q='auto';const auto=q==='auto',n=auto?Math.min(aq.max,seen()??guessTier(r.getContext())):clamp(Math.round(+q)||0,0,PROFILES.length-1);prof=n>3&&(isDesktop()||forced!=null)?PROFILES[n]:null;const t=Math.min(3,n);   // a save made on a desktop falls back to Ultra on a phone
    quality.auto=auto;quality.level=n;aq.reset(t,auto,prof);apply(t,1);if(save&&G.state.d.settings)G.state.d.settings.quality=auto?'auto':n;return t}
  function setFps(){const f=G.state.d.settings.fps===30?30:60;if(f!==(aq.fps||60))aq.cap(f);G.minFrame=f===30?1000/30-4:0}
  G.bus.on('loaded',d=>{setFps();if(forced==null&&d.settings&&String(d.settings.quality)!==(quality.auto?'auto':String(quality.level)))setQuality(d.settings.quality>limit()?'auto':d.settings.quality,false)});

  /* ---- sun shadow: square frustum ahead of the camera, snapped to shadow texels ---- */
  const L0={dir:new THREE.Vector3(.4,.8,.45).normalize(),color:new THREE.Color(1,.93,.82),intensity:3.6,shadow:1,hemiSky:new THREE.Color(.75,.85,1),hemiGnd:new THREE.Color(.5,.44,.38),hemiI:2,exposure:1,bloom:.4,threshold:1.1};
  const f=new THREE.Vector3(),rt=new THREE.Vector3(),up=new THREE.Vector3(),an=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),lastD=new THREE.Vector3(),lastC=new THREE.Vector3();
  function placeSun(L){
    sun.color.copy(L.color);sun.intensity=L.intensity;sun.shadow.intensity=L.shadow;hemi.color.copy(L.hemiSky);hemi.groundColor.copy(L.hemiGnd);hemi.intensity=L.hemiI;
    if(!T.shadow||L.shadow<=.01){sun.position.copy(cam.position).addScaledVector(L.dir,100);sun.target.position.copy(cam.position);sun.target.updateMatrixWorld();return false}
    if(lastD.dot(L.dir)<.9998||lastC.distanceToSquared(cam.position)>25)shadowAge=99;   // time jump or camera cut: refresh now
    if(++shadowAge<T.shadowEvery)return false;shadowAge=0;lastD.copy(L.dir);lastC.copy(cam.position);
    const R=T.shadowRadius;if(api.shadowFocus)f.copy(api.shadowFocus);else{cam.getWorldDirection(f);f.y=0;const l=f.length();f.multiplyScalar(l>1e-3?R*.62*Math.min(1,l*1.6)/l:0).add(cam.position);
      f.y=G.interiors&&G.interiors.current?cam.position.y:G.collision.groundAt(f.x,f.z)}
    // snap relative to a nearby anchor so the slowly turning sun does not make the texel grid crawl
    rt.crossVectors(Y,L.dir).normalize();up.crossVectors(L.dir,rt);an.set(Math.round(f.x/64)*64,0,Math.round(f.z/64)*64);f.sub(an);const tx=2*R/T.shadowSize,a=f.dot(rt),b=f.dot(up);
    f.addScaledVector(rt,Math.round(a/tx)*tx-a).addScaledVector(up,Math.round(b/tx)*tx-b).add(an);
    sun.target.position.copy(f);sun.shadow.camera.userData.middle=sun.target.position;sun.position.copy(f).addScaledVector(L.dir,380);sun.target.updateMatrixWorld();return true}

  /* ---- grade, flash, hurt ---- */
  const g={sat:.74,con:1.1,vig:.3,tint:[1,1,1]},flashC=new THREE.Color(),fl={a:0,k:3};let gName='normal',gTo=GRADES.normal,gK=4,hurt=0,cssOn=false,overlay=null;
  function css(){const on=!T.post&&gName!=='normal';if(on!==cssOn||on){cssOn=on;G.canvas.style.filter=on?`saturate(${gTo.sat}) contrast(${gTo.con}) brightness(${(gTo.tint[0]+gTo.tint[1]+gTo.tint[2])/3})`:''}}
  function soft(){ // tier 0 has no post pass: one DOM layer replaces flash and hurt vignette
    const a=T.post?0:Math.max(fl.a,0),h=T.post?0:post.U.hurt.value;if(!overlay){if(a<.01&&h<.01)return;overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0';G.canvas.after(overlay)}
    const o=Math.round(Math.max(a,h)*50)/50;if(o===soft.o)return;soft.o=o;if(a>=h)overlay.style.background='#'+flashC.getHexString();else overlay.style.background='radial-gradient(ellipse at center,transparent 45%,rgba(150,12,8,.9) 110%)';overlay.style.opacity=o}
  function grading(dt){const k=1-Math.exp(-gK*dt);g.sat+=(gTo.sat-g.sat)*k;g.con+=(gTo.con-g.con)*k;g.vig+=(gTo.vig-g.vig)*k;for(let i=0;i<3;i++)g.tint[i]+=(gTo.tint[i]-g.tint[i])*k;
    fl.a=Math.max(0,fl.a-fl.k*dt*(.35+fl.a));hurt=Math.max(0,hurt-dt*1.6);const p=G.player,hp=p&&p.maxHealth&&!p.dead&&G.started?p.health/p.maxHealth:1,low=hp<.3?(1-hp/.3)*(.42+.13*Math.sin(G.time*5)):0;
    const U=post.U;U.sat.value=g.sat*(1-low*.8);U.con.value=g.con;U.vig.value=g.vig;U.tint.value.set(g.tint[0],g.tint[1],g.tint[2]);U.hurt.value=Math.min(1,Math.max(hurt,low));U.flash.value.set(flashC.r,flashC.g,flashC.b,Math.min(1,fl.a));if(!T.post||overlay)soft()}
  G.bus.on('actorHurt',e=>{if(e&&e.actor&&e.actor===G.player)hurt=Math.min(.9,hurt+.4)});

  /* ---- context loss ---- */
  let note=null,lostT=0;
  G.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;fence=null;try{if(G.started)G.state.save()}catch{}if(forced==null){if(!document.hidden)crashed();store(RUN,null)}
    clearTimeout(lostT);lostT=setTimeout(()=>{if(!lost||note)return;note=document.createElement('button');note.textContent='Die Grafik war überlastet. Hier drücken: Das Spiel startet mit weniger Details neu.';note.style.cssText='position:fixed;inset:0;margin:auto;width:min(340px,80vw);height:110px;padding:10px;cursor:pointer;z-index:99;border:0;border-radius:10px;background:#ffb21a;color:#0c0d10;font:600 17px/1.3 system-ui';note.onclick=()=>location.reload();document.exitPointerLock?.();document.body.append(note)},2500)});
  G.canvas.addEventListener('webglcontextrestored',()=>{lost=false;clearTimeout(lostT);note&&note.remove();note=null;if(forced==null){setQuality('auto');G.ui?.toast?.('Grafik war überlastet. Details wurden verringert.',{icon:'gear'})}G.bus.emit('gpuRestored');post.free();probe.reset();dirty=true;shadowAge=99;if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}G.sky&&G.sky.refreshEnv&&G.sky.refreshEnv()});

  /* ---- frame ---- */
  // never queue a second frame while the chip still works on the last one: a growing queue is what makes the system reset the graphics
  const gl=r.getContext();let fence=null,wait=0;
  const free=()=>{if(!fence)return true;const s=gl.clientWaitSync(fence,0,0);if(s===gl.TIMEOUT_EXPIRED&&wait<3)return false;gl.deleteSync(fence);fence=null;return true};
  function draw(raw=1/60){
    if(lost)return;if(!G.manual){wait+=raw;if(!free())return;raw=wait;wait=0;if(!document.hidden){aq.sample(raw);stats.ms=aq.ms}}
    paint(raw);if(!G.manual&&!lost){fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}}
  /** build the graphics programs while the loading screen is up, without blocking the browser */
  async function prepare(){if(!r.extensions.has('KHR_parallel_shader_compile'))return;if(dirty)resize();G.buildings?.windows?.update?.();r.setRenderTarget(T.post?post.target:null);
    const p=r.compileAsync(scene,cam).catch(e=>console.warn('[prepare]',e));r.setRenderTarget(null);await Promise.race([p,new Promise(f=>setTimeout(f,25000))])}
  function paint(raw){
    if(dirty)resize();const L=(G.sky&&G.sky.light)||L0;grading(Math.min(raw,.1));
    if(G.city&&G.city.buildings&&!(G.interiors&&G.interiors.current))(citySun=citySun||createCitySun(G,r)).update(L,raw);
    if(G.sky&&G.sky.beforeRender)G.sky.beforeRender(r,quality);
    r.toneMappingExposure=post.U.exposure.value=L.exposure;post.U.bloom.value=L.bloom;stats.shadowCalls=stats.shadowTris=0;
    probe.update(Math.min(raw,.1),quality.tier>1&&fxOk);const W=G.buildings&&G.buildings.windows;if(W)W.update();   // needs the final camera: a stale one leaves holes in the walls
    const sh=placeSun(L);if(sh)r.shadowMap.needsUpdate=true;
    if(G.studio)G.studio.before(cam);   // shop sets: room reflections
    if(T.post){r.setRenderTarget(post.target);r.render(scene,cam);const i=r.info.render,c=i.calls,t=i.triangles,p=i.points,l=i.lines;
      {const u=G.sky&&G.sky.uniforms,inn=G.interiors&&G.interiors.current,day=u?1-u.uNight.value:1;env.dir=L.dir;env.col=L.color;env.sun=inn?0:L.shadow*day;env.rays=inn?0:L.shadow*day*(G.sky?.raysK??1);env.wet=inn?0:u?u.uWet.value:0;post.render(T.fxaa,L.threshold,env)};i.calls=c;i.triangles=t;i.points=p;i.lines=l}
    else{r.setRenderTarget(null);r.render(scene,cam)}}

  /* ---- thumbnails for menus ---- */
  const cache=new Map();let ts=null;
  function thumbnail(o,{w=256,h=192,yaw=.6,pitch=.28,dist=1,bg=null,key=null,fill=1.12}={}){
    const k=key&&key+'|'+w+'x'+h+'|'+yaw+'|'+pitch+'|'+bg;if(k&&cache.has(k))return cache.get(k);if(lost||!o)return'';
    if(!ts){ts={s:new THREE.Scene(),c:new THREE.PerspectiveCamera(28,1,.01,500),box:new THREE.Box3(),v:new THREE.Vector3(),q:new THREE.Vector3(),cv:document.createElement('canvas')};
      const a=new THREE.HemisphereLight(0xdfe9ff,0x8d7f74,2.1),b=new THREE.DirectionalLight(0xfff1de,3.4);b.position.set(-3,5,4);ts.dir=b;ts.s.add(a,b,b.target);ts.s.environmentIntensity=.9}
    ts.s.environment=scene.environment;
    const par=o.parent,vis=o.visible,cul=[],pos=o.position.clone(),qu=o.quaternion.clone(),tg=r.getRenderTarget(),cc=new THREE.Color(),ca=r.getClearAlpha();r.getClearColor(cc);let url='';const rt=new THREE.WebGLRenderTarget(w,h,{samples:4,colorSpace:THREE.SRGBColorSpace});
    try{o.visible=true;o.traverse(m=>{if(m.frustumCulled&&m.isSkinnedMesh){m.frustumCulled=false;cul.push(m)}});ts.s.add(o);o.position.set(0,0,0);o.quaternion.identity();o.updateMatrixWorld(true);ts.box.setFromObject(o,!!cul.length);if(ts.box.isEmpty())ts.box.set(new THREE.Vector3(-.5,0,-.5),new THREE.Vector3(.5,1,.5));ts.box.getCenter(ts.v);
      const c=ts.c;c.aspect=w/h;c.updateProjectionMatrix();const cp=Math.cos(pitch);ts.q.set(Math.sin(yaw)*cp,Math.sin(pitch),Math.cos(yaw)*cp);c.position.copy(ts.v).add(ts.q);c.lookAt(ts.v);c.updateMatrixWorld();
      // fit all 8 box corners exactly
      const tv=Math.tan(c.fov*Math.PI/360),th=tv*c.aspect,R=new THREE.Vector3().setFromMatrixColumn(c.matrixWorld,0),U=new THREE.Vector3().setFromMatrixColumn(c.matrixWorld,1),p=new THREE.Vector3();let D=.01;
      for(let i=0;i<8;i++){p.set(i&1?ts.box.max.x:ts.box.min.x,i&2?ts.box.max.y:ts.box.min.y,i&4?ts.box.max.z:ts.box.min.z).sub(ts.v);const z=p.dot(ts.q);D=Math.max(D,z+Math.abs(p.dot(R))/th,z+Math.abs(p.dot(U))/tv)}
      D*=fill*dist;c.near=D*.02;c.far=D*6;c.updateProjectionMatrix();c.position.copy(ts.v).addScaledVector(ts.q,D);c.updateMatrixWorld();ts.dir.position.copy(ts.v).addScaledVector(R,-3).addScaledVector(U,5).addScaledVector(ts.q,4);ts.dir.target.position.copy(ts.v);ts.dir.target.updateMatrixWorld();
      r.setRenderTarget(rt);if(bg==null)r.setClearColor(0,0);else r.setClearColor(bg,1);r.clear();r.render(ts.s,c);
      const px=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,px);const cv=ts.cv;cv.width=w;cv.height=h;const x=cv.getContext('2d'),im=x.createImageData(w,h);for(let y=0;y<h;y++)im.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);x.putImageData(im,0,0);url=cv.toDataURL('image/webp',.86)
    }catch(e){console.error('[thumbnail]',e)}finally{for(const m of cul)m.frustumCulled=true;o.position.copy(pos);o.quaternion.copy(qu);o.visible=vis;if(par)par.add(o);else ts.s.remove(o);r.setRenderTarget(tg);r.setClearColor(cc,ca);rt.dispose()}
    if(k&&url){if(cache.size>240)cache.delete(cache.keys().next().value);cache.set(k,url)}return url}

  const api={prepare,get maxTier(){return aq.max},profiles:PROFILES,r,post,probe,quality,stats,sunLight:sun,hemi,shadowFocus:null,setQuality,setFps,draw,thumbnail,
    flash(color='#fff',strength=.8,secs=.45){flashC.set(color);fl.a=clamp(strength);fl.k=1/Math.max(.05,secs)},
    hurt(v=.5){hurt=Math.max(hurt,clamp(v))},
    grade(name=null,secs=.7){gName=GRADES[name]?name:'normal';gTo=GRADES[gName];gK=secs>0?3/secs:1e4;css()},
    get hdr(){return T.post&&post.hdr},get lost(){return lost}};
  setQuality(forced!=null?forced:G.state.d.settings.quality,false);if(forced!=null){quality.auto=aq.auto=false}
  return api}
