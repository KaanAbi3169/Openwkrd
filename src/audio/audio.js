// BORDSTEIN audio. Everything is synthesised at runtime (no sample files).
//   play(name,{pos,vol,rate,delay}) -> {stop,set}   loop(name,{pos,vol,rate}) -> {set({vol,rate,pos}),stop()}   radio:{station,list,next(),set(i),name(),song(),onCar(b)}
//   setVolume({sfx,music})  unlock()  names -> sfx.js. Engines, sirens, skids, wind, ambience, rain and music drive themselves from game state:
//   loops requested with {vehicle} (engine/siren/skid) therefore return a silent handle: motors.js already voices that vehicle
//   other modules only need to set vehicle.controls/speed/rpm/gear, police.stars, sky.*, interiors.current. Rain is owned here (sky.noRainSound), thunder by sky.
import {createEngine} from './engine.js';import {createMotors} from './motors.js';import {createAmbience} from './ambience.js';import {createRadio} from './radio.js';
const NOP={set(){},stop(){}};
export default function create(G){
  const E=createEngine(G),M=createMotors(G,E),A=createAmbience(G,E,M),radio=createRadio(G,E);let acc=0,unlocked=false,stars=0,paused=null,heart=null,tMoney=-9,worldOn=true,lastPos=null;
  if(G.sky&&typeof G.sky==='object')G.sky.noRainSound=true;
  const safe=f=>{try{return f()}catch(e){console.warn('[audio]',e)}};
  function unlock(){const c=safe(E.start);if(!c)return false;if(c.state!=='running'&&!document.hidden){const p=c.resume();p&&p.catch&&p.catch(()=>{})}
    if(!unlocked){unlocked=true;safe(()=>{if(navigator.audioSession)navigator.audioSession.type='playback'});const b=c.createBuffer(1,1,22050),s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(0);E.setVolume(G.state.d.settings)}   // iOS: silent buffer inside the gesture; 'playback' ignores the ringer switch
    return true}
  // iOS only accepts touchend/click; the context may be 'interrupted' by calls, so listeners stay for good
  for(const e of ['touchend','pointerup','click','keydown'])addEventListener(e,()=>{if(!E.ctx||E.ctx.state!=='running')unlock()},{capture:true,passive:true});
  const vis=()=>{const c=E.ctx;if(!c)return;if(document.hidden)c.state==='running'&&c.suspend().catch(()=>{});else unlocked&&c.resume().catch(()=>{})};document.addEventListener('visibilitychange',vis);addEventListener('pagehide',()=>E.ctx&&E.ctx.suspend().catch(()=>{}));addEventListener('pageshow',vis);
  // footstep surface from the place; callers just say 'step'
  const surface=(n,p)=>{if(n!=='step'&&n!=='step_grass')return n;const I=G.interiors?.current;if(I)return/bank|hospital|police|garage|warehouse|workshop|kiosk|burger/.test(I.kind||'')?'step':'step_wood';const q=p||G.player?.pos;if(!q)return n;if(M.onBridge)return'step_metal';const c=G.city;if(n==='step_grass'){return c.districtAt(q.x,q.z)==='strand'?'step_sand':n}if((G.sky?.wet||0)>.45)return'step_wet';return n};
  const api={radio,E,handlesRadio:false,
    play(name,o){return safe(()=>E.play(surface(name,o&&o.pos),o))||NOP},
    loop(name,o){if(o&&o.vehicle)return NOP;return safe(()=>radio.kit(name,o?.vol??.5)||E.loop(name,o))||NOP},
    setVolume(o){E.setVolume(o)},unlock,
    get place(){return A.place},
    debug:()=>({state:E.ctx?E.ctx.state:'none',voices:E.count(),loops:E.loops.length,stats:{...E.stats},pending:E.pending,place:A.place,amb:Object.fromEntries(Object.entries(A.own).filter(([,l])=>l.vol>.01).map(([k,l])=>[k,+l.vol.toFixed(2)])),motor:{cls:M.cls,rpm:Math.round(M.rpm)},radio:radio.debug()}),
    init(){if(G.sky&&typeof G.sky==='object')G.sky.noRainSound=true;radio.load();safe(()=>E.setVolume(G.state.d.settings))},
    onStart(){radio.load();stars=G.police?.stars||0},
    always(dt){
      E.pump(4,G.started?12:1);if(!E.ready)return;acc+=dt;if(acc<.03)return;const h=Math.min(acc,.1);acc=0;if(E.ctx.state!=='running')return;
      // listener: the player (camera when far away, e.g. cut scenes and title fly-over), orientation from the camera
      const L=E.L,c=G.camera3,m=c.matrixWorld.elements,p=G.started&&G.player?.pos,cp=c.position,use=p&&Math.hypot(p.x-cp.x,p.z-cp.z)<16?p:cp;L.x=use.x;L.y=use.y+(use===p?1.5:0);L.z=use.z;L.rx=m[0];L.rz=m[2];const l=Math.hypot(L.rx,L.rz)||1;L.rx/=l;L.rz/=l;
      const I=!!G.interiors?.current;if(I!==L.in){L.in=I;E.setRoom(I)}E.slow=G.timeScale<.95?Math.max(.45,Math.sqrt(G.timeScale)):1;
      const on=G.started&&!G.paused;if(on!==worldOn){worldOn=on;E.world.gain.setTargetAtTime(on?1:0,E.ctx.currentTime,.06)}
      if(on){safe(()=>M.update(h));safe(()=>A.update(h));
        const P=G.player,low=P&&!P.dead&&P.health>0&&P.health<(P.maxHealth||100)*.25;if(low&&!heart)heart=E.loop('heartbeat',{vol:.7},'heart');else if(!low&&heart){heart.stop();heart=null}}
      E.updateLoops();safe(()=>radio.update(h))}};
  /* ---- self-driven one-shots (cooldown groups in E.play swallow doubles from explicit calls) ---- */
  const on=(e,f)=>G.bus.on(e,d=>safe(()=>f(d||{})));
  on('wanted',({stars:n=0})=>{if(n>stars)E.play('wanted',{vol:.7+.06*n,rate:1+.02*n});stars=n});
  on('money',({delta=0,why=''})=>{const t=G.time;if(!G.started||!delta||t-tMoney<1.2)return;tMoney=t;if(delta>0)E.play('cash',{vol:delta<50?.5:.9});else E.play('ui_buy',{vol:.8})});
  on('vehicleHit',({vehicle:v,impulse=0,actor})=>{if(actor||!v)return;let s=Math.abs(impulse);if(s>90)s/=v.mass||1400;if(s<1.2)return;const n=s<5?'crash_s':s<11?'crash_m':'crash_l';E.play(n,{pos:v.pos,vol:n==='crash_s'?Math.min(1,.3+s*.15):Math.min(1,.5+s*.05)});if(s>7)E.play('glass',{pos:v.pos,vol:.7,delay:.05})});
  on('vehicleDestroyed',({vehicle:v})=>E.play('explosion',{pos:v?.pos,cd:.35}));on('explosion',({pos})=>E.play('explosion',{pos,cd:.12}));
  on('missionPass',()=>E.play('mission_pass'));on('missionFail',()=>{if(!G.player?.dead)E.play('mission_fail')});on('playerDied',()=>E.play('wasted'));on('busted',()=>E.play('busted'));on('rank',()=>E.play('rank',{delay:.25}));
  on('interiorEnter',()=>E.play('door_open',{vol:.8,cd:1}));on('interiorExit',()=>E.play('door_close',{vol:.8,cd:1}));
  on('shot',({actor,weapon})=>{if(actor&&actor===G.player&&!/rocket|grenade|knife|bat|fists/.test(weapon))E.play('casing',{vol:.8,delay:.42,cd:.09})});
  on('bulletWhiz',()=>E.play('ricochet',{vol:.5,cd:.18}));on('propHit',({pos})=>pos&&E.play('hit_metal',{pos,vol:.6,cd:.06}));on('pickup',()=>E.play('pickup',{vol:.8}));
  return api}
