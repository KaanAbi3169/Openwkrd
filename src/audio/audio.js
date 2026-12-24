// BORDSTEIN audio. Everything is synthesised at runtime (no sample files). See docs/AUDIO.md.
//   play(name,{pos,vol,rate,delay,cd}) -> {stop,set}      loop(name,{pos,vol,rate}) -> {set({vol,rate,pos}),stop()}      names: sfx.js (old names keep working)
//   horn(vehicle,secs,vol)  honk(vehicle,'tap'|'double'|'greet'|'annoyed'|'angry'|'furious'|'panic')
//   crash({pos,impulse,a,b,mass})  scrape(vehicle,{pos,speed,mat})  part(name,pos)  impact(material,pos,vol)
//   say(actor,text,secs,{mood})  speak(text,{pos,role,phone})  vocal(actor,'scream'|'pain'|'laugh'|...)  hurt(actor,0..1)  step(actor,{speed,surface})
//   weapon(id,'fire'|'reload'|'empty',actor)   voice.mode = 'synth'|'browser'|'off'   setVolume({sfx,music,voice,mute})   unlock()   radio
//   Engines, tyres, sirens, wind, ambience, rain, footsteps of pedestrians and music drive themselves from game state; loops requested with {vehicle} therefore
//   return a silent handle. Rain is owned here (sky.noRainSound), thunder by sky.
import {createEngine} from './engine.js';import {createMotors} from './motors.js';import {createAmbience} from './ambience.js';import {createRadio} from './radio.js';import {createHorns} from './horns.js';import {createCrash,materialOf} from './crash.js';import {createPeople} from './people.js';import {pick} from '../ai/barks.js';import {DISTRICTS} from '../world/city.js';
const NOP={set(){},stop(){}},clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
/** reload = the real handling steps; times as part of the reload time */
const RELOAD={pistol:[[.12,'w_magout'],[.6,'w_magin'],[.86,'w_rack']],smg:[[.12,'w_magout'],[.6,'w_magin'],[.86,'w_rack']],rifle:[[.14,'w_magout'],[.58,'w_magin'],[.84,'w_bolt']],revolver:[[.08,'w_cyl'],[.3,'casing'],[.36,'casing'],[.55,'w_shell'],[.66,'w_shell'],[.9,'w_cyl']],shotgun:[[.14,'w_shell'],[.32,'w_shell'],[.5,'w_shell'],[.68,'w_shell'],[.9,'pump']],sawed:[[.08,'w_cyl'],[.28,'shell'],[.5,'w_shell'],[.64,'w_shell'],[.9,'w_cyl']],sniper:[[.12,'w_magout'],[.55,'w_magin'],[.82,'w_bolt']],rocket:[[.2,'w_tube'],[.7,'w_tube']],grenade:[[.1,'w_pin']]};
const LIKE={pistol2:'pistol',smg2:'smg',rifle2:'rifle'},MELEE={fists:'swing',knife:'swing',bat:'swing_heavy'};
export default function create(G){
  const E=createEngine(G),M=createMotors(G,E),H=createHorns(G,E),X=createCrash(G,E),P=createPeople(G,E,M),A=createAmbience(G,E,M,H),radio=createRadio(G,E);let acc=0,unlocked=false,stars=0,beat=0,radioT=0,call=null,tMoney=-9,worldOn=true,cost=0;
  if(G.sky&&typeof G.sky==='object')G.sky.noRainSound=true;
  const safe=f=>{try{return f()}catch(e){console.warn('[audio]',e)}};
  const volumes=s=>({sfx:s?.sfx,music:s?.music,voice:s?.voice??1,mute:!!s?.mute}),apply=()=>{const s=G.state.d.settings||{};E.setVolume(volumes(s));P.mode=s.voices||'synth'};
  function unlock(){const c=safe(E.start);if(!c)return false;if(c.state!=='running'&&!document.hidden){const p=c.resume();p&&p.catch&&p.catch(()=>{})}
    if(!unlocked){unlocked=true;safe(()=>{if(navigator.audioSession)navigator.audioSession.type='playback'});const b=c.createBuffer(1,1,22050),s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(0);apply()}   // iOS: silent buffer inside the gesture; 'playback' ignores the ringer switch
    return true}
  // iOS only accepts touchend/click; the context may be 'interrupted' by calls, so listeners stay for good
  for(const e of ['touchend','pointerup','click','keydown'])addEventListener(e,()=>{if(!E.ctx||E.ctx.state!=='running')unlock()},{capture:true,passive:true});
  const vis=()=>{const c=E.ctx;if(!c)return;if(document.hidden)c.state==='running'&&c.suspend().catch(()=>{});else unlocked&&c.resume().catch(()=>{})};document.addEventListener('visibilitychange',vis);addEventListener('pagehide',()=>E.ctx&&E.ctx.suspend().catch(()=>{}));addEventListener('pageshow',vis);
  const near=(p,q,r)=>p&&q&&Math.abs(p.x-q.x)<r&&Math.abs(p.z-q.z)<r;
  /** nearest person to a position, for calls that only pass a place */
  const who=p=>{let b=null,m=2.5;for(const a of G.actors?.list||[]){if(!a.pos)continue;const d=(a.pos.x-p.x)**2+(a.pos.z-p.z)**2;if(d<m){m=d;b=a}}return b||(near(G.player?.pos,p,1)?G.player:null)};
  /* old names that are more than one sample today */
  const cry=(kind,o)=>{const a=o.pos?who(o.pos):G.player;if(a)P.vocal(a,kind,{vol:o.vol===undefined?1:clamp(o.vol*1.3)})},hit=(n,s)=>o=>o.pos?X.crash({pos:o.pos,impulse:s*(.55+.45*(o.vol??1)),mass:o.rate>1.1?500:o.rate<.8?3000:1400,vol:Math.min(1,.5+(o.vol??1)*.5)}):E.play(n,o);
  const step=s=>o=>{const pl=G.player,a=!o.pos||near(pl?.pos,o.pos,.8)?pl:who(o.pos);P.step(a,{surface:s,vol:o.vol===undefined?1:clamp(.45+o.vol*1.1,.2,1.1)})};
  const SPECIAL={horn:o=>{if(!o.pos||!H.at(o.pos,.5,o.vol===undefined?1:clamp(o.vol*1.33)))H.far(o.pos||E.L,o.vol??1)},taxi_horn:o=>H.far(o.pos||E.L,o.vol??1),horn_truck:o=>{if(!o.pos||!H.at(o.pos,.6))E.play('horn_truck',{...o,dur:.6})},
    step:step(),step_grass:step('grass'),step_sand:step('sand'),step_wood:step('wood'),step_metal:step('metal'),step_wet:step('water'),hurt_m(){},hurt_f(){},scream:o=>cry('scream',o),crash_s:hit('cr_dent',2.6),crash_m:hit('cr_crunch',6.5),crash_l:hit('cr_heavy',12.5),
    punch:o=>E.play(o.rate>1.4?'hit_body':Math.random()<.3?'punch_body':'punch',{...o,rate:o.rate>1.4?1:o.rate}),land:o=>{E.play('land',o);const p=o.pos||G.player?.pos;if(p)E.play('st_'+P.ground(p),{pos:near(p,G.player?.pos,.8)?null:p,vol:(o.vol??1)*1.3,rate:.85})},
    door_open:o=>E.play('door_open',o),explosion:o=>{E.play('explosion',o);const p=o.pos;if(!p)return;const d=Math.hypot(p.x-E.L.x,p.z-E.L.z);if(d<60)E.play('cr_debris',{pos:p,vol:1,delay:.35,rate:.8});if(d<13){E.stun(clamp(1.1-d/13));E.play('tinnitus',{vol:clamp(1.2-d/13)})}}};
  const api={radio,E,handlesRadio:false,materialOf,
    play(name,o){return safe(()=>{const s=SPECIAL[name];if(!s)return E.play(name,o);if(!E.ready||E.ctx.state!=='running')return NOP;return s(o||{})})||NOP},
    loop(name,o){if(o&&o.vehicle)return NOP;return safe(()=>radio.kit(name,o?.vol??.5)||E.loop(name,o))||NOP},
    /** the player's own press is read from the controls, so the horn sounds exactly as long as the button is held */
    horn(v,secs=.3,vol=1){safe(()=>{if(!E.ready||v&&v===G.player?.vehicle&&v.controls?.horn)return;H.press(v,secs,vol)})},honk(v,mood){return safe(()=>E.ready?H.honk(v,mood):0)||0},
    crash(o){safe(()=>X.crash(o))},scrape(v,o){safe(()=>E.ready&&X.scrape(v,o))},part(n,p,vol){safe(()=>X.part(n,p,vol))},impact(m,p,vol){safe(()=>X.impact(m,p,vol))},
    say(a,t,secs,o){return safe(()=>P.say(a,t,secs,o))},speak(t,o){return safe(()=>P.speak(t,o))},line(q,o){return safe(()=>P.line(q,o))},vocal(a,k,o){safe(()=>P.vocal(a,k,o))},hurt(a,k){safe(()=>P.hurt(a,k))},step(a,o){safe(()=>P.step(a,o))},
    /** gunshot, reload handling or dry trigger of a weapon id */
    weapon(id,what='fire',a=G.player,o={}){safe(()=>{const me=a===G.player,pos=me?null:a?.pos,k=LIKE[id]||id;if(what==='fire'){E.play(MELEE[id]||id,{pos,vol:me?1:.95,...o});if(id==='shotgun')E.play('pump',{pos,delay:.34,vol:.9})}
      else if(what==='empty')E.play('empty',{pos,...o});else{const L=o.secs||1.5;for(const [t,n] of RELOAD[k]||RELOAD.pistol)E.play(n,{pos,vol:me?1:.7,delay:(o.delay||0)+t*L,wait:.3})}})},
    voice:{get mode(){return P.mode},set mode(m){P.mode=m;if(m!=='browser')safe(()=>globalThis.speechSynthesis?.cancel())},get browser(){return!!globalThis.speechSynthesis?.getVoices?.().some(v=>/^de/i.test(v.lang))}},
    setVolume(o){E.setVolume(o);if(o&&o.voices)api.voice.mode=o.voices},unlock,
    get place(){return A.place},
    debug:()=>({state:E.ctx?E.ctx.state:'none',forge:E.forge.mode,voices:E.count(),loops:E.loops.length,mb:+(E.bytes/1e6).toFixed(1),musicMb:+((E.musicBytes||0)/1e6).toFixed(1),env:E.env,talk:P.active,stats:{...E.stats},pending:E.pending,place:A.place,amb:Object.fromEntries(Object.entries(A.own).filter(([,l])=>l.vol>.01).map(([k,l])=>[k,+l.vol.toFixed(2)])),motor:{cls:M.cls,rpm:Math.round(M.rpm)},cost:+cost.toFixed(3),radio:radio.debug()}),
    init(){if(G.sky&&typeof G.sky==='object')G.sky.noRainSound=true;radio.load();safe(apply)},
    onStart(){radio.load();safe(apply);stars=G.police?.stars||0},
    always(dt){const t0=performance.now();
      E.pump(G.started?2:7,G.started?4:1);if(!E.ready)return;safe(X.flush);acc+=dt;if(acc<.03)return;const h=Math.min(acc,.1);acc=0;if(E.ctx.state!=='running')return;
      // listener: the player (camera when far away, e.g. cut scenes and title fly-over), orientation from the camera
      const L=E.L,c=G.camera3,m=c.matrixWorld.elements,p=G.started&&G.player?.pos,cp=c.position,use=p&&Math.hypot(p.x-cp.x,p.z-cp.z)<16?p:cp;L.x=use.x;L.y=use.y+(use===p?1.5:0);L.z=use.z;L.rx=m[0];L.rz=m[2];const l=Math.hypot(L.rx,L.rz)||1;L.rx/=l;L.rz/=l;
      L.in=!!G.interiors?.current;E.slow=G.timeScale<.95?Math.max(.45,Math.sqrt(G.timeScale)):1;
      const on=G.started&&!G.paused;if(on!==worldOn){worldOn=on;if(!on&&!P.dialog)P.hush();E.world.gain.setTargetAtTime(on?1:0,E.ctx.currentTime,.06)}
      if(on){safe(()=>M.update(h));safe(()=>A.update(h));safe(()=>H.update(h));safe(X.update);safe(()=>P.update(h));
        const a=G.player,low=a&&!a.dead&&a.health>0&&a.health<(a.maxHealth||100)*.25;if(low&&E.now()>beat){const k=clamp(a.health/((a.maxHealth||100)*.25));beat=E.now()+.62+.33*k;E.play('heartbeat',{vol:.9-.4*k})}
        if(call&&E.now()>call.t){const c=call;call=null;if(!P.dialog)P.speak(c.text,{who:'radio',phone:true,mood:'hurry',vol:.55})}}
      E.updateLoops();E.musicBytes=radio.bytes?.()||0;safe(()=>radio.update(h));cost+=(performance.now()-t0-cost)*.02}};
  /* ---- self-driven one-shots ---- */
  const on=(e,f)=>G.bus.on(e,d=>safe(()=>f(d||{})));
  /* wanted level: one sting, then the police radio reports it (small loudspeaker, never over a dialogue, at most every nine seconds) */
  const cop=(k,wait=1.1)=>{const t=E.now();if(!G.started||t<radioT||P.dialog)return;radioT=t+9;const name=DISTRICTS[G.city?.districtAt?.(E.L.x,E.L.z)]?.name||'Port Varro';call={t:t+wait,text:pick(k).replace('{d}',name)}};
  on('wanted',({stars:n=0,prev=stars})=>{if(n>prev){E.play('wanted',{vol:.7+.06*n,rate:1+.02*n,cd:1});cop(n)}else if(!n&&prev>1)cop('clear',.4);stars=n});on('policeSearch',({hidden})=>{if(hidden&&stars>1)cop('hidden',.5)});
  on('money',({delta=0})=>{const t=G.time;if(!G.started||!delta||t-tMoney<1.2)return;tMoney=t;if(delta>0)E.play('cash',{vol:delta<50?.6:1,cd:.3});else E.play('ui_buy',{vol:.9,cd:.3})});
  on('vehicleHit',({vehicle:v,impulse=0,actor,other,box,x,z})=>{if(!v)return;if(actor){X.crash({pos:v.pos,impulse:Math.min(8,impulse),a:'body',b:'body',mass:1400});return}X.crash({pos:x!==undefined?{x,y:v.pos.y+.6,z}:v.pos,impulse,a:'metal',b:other||box||undefined,mass:v.mass||1400})});
  on('vehicleLand',({vehicle:v,speed=4})=>E.play('car_land',{vol:clamp(speed/9,.25,1),cd:.3}));
  on('vehicleDestroyed',({vehicle:v})=>api.play('explosion',{pos:v?.pos,cd:.35}));on('explosion',({pos})=>api.play('explosion',{pos,cd:.12}));
  on('missionPass',()=>E.play('mission_pass',{cd:2}));on('missionFail',()=>{if(!G.player?.dead)E.play('mission_fail',{cd:2})});on('playerDied',()=>E.play('wasted',{cd:2}));on('busted',()=>E.play('busted',{cd:2}));on('rank',()=>E.play('rank',{delay:.25,cd:1}));
  on('interiorEnter',()=>E.play('door_open',{vol:.8,cd:1}));on('interiorExit',()=>E.play('door_close',{vol:.8,cd:1}));
  on('shot',({actor,weapon})=>{if(!actor||actor!==G.player||/rocket|grenade|knife|bat|fists|revolver|sawed/.test(weapon))return;const g=P.ground(actor.pos),n=weapon==='shotgun'?'shell':/grass|dirt|sand|carpet/.test(g)?'casing_soft':'casing';if(Math.random()<.75)E.play(n,{vol:.9,delay:.4+.15*Math.random(),pan:.25})});
  on('bulletWhiz',({pos})=>{E.play('whizz',{vol:.9,cd:.07,pan:Math.random()*1.4-.7});if(Math.random()<.35)E.play('ricochet',{vol:.5,cd:.18,delay:.05})});on('propHit',({pos})=>pos&&E.play('hit_metal',{pos,vol:.7,cd:.06}));on('glassHit',({pos})=>pos&&E.play('glass_s',{pos,vol:.8,cd:.08}));on('pickup',()=>E.play('pickup',{vol:.8,cd:.15}));
  on('enterVehicle',({vehicle:v})=>v&&E.want([v.controls?.siren!==undefined&&v.M?.siren?'siren':'','wind','skid']));
  Object.assign(api,{motors:M,horns:H,crashes:X,people:P});return api}
