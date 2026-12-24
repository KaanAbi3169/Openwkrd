import * as THREE from 'three';
import {Bus} from './core/bus.js';import {Input} from './core/input.js';import {Collision} from './core/collision.js';
import {Assets} from './core/assets.js';import {State} from './core/state.js';import createInteract from './core/interact.js';
import {buildCity,height} from './world/city.js';import {MANIFEST} from './manifest.js';import {STUBS} from './stubs.js';
// Creation AND update order. Each file default-exports create(G) -> module object (may be async). See docs/CONTRACT.md
const MODULES=[
 ['render',()=>import('./render/renderer.js')],['sky',()=>import('./render/sky.js')],['fx',()=>import('./render/fx.js')],
 ['audio',()=>import('./audio/audio.js')],['terrain',()=>import('./world/terrain.js')],['props',()=>import('./world/props.js')],['buildings',()=>import('./world/buildings.js')],['world',()=>import('./world/stream.js')],['interiors',()=>import('./interiors/interiors.js')],
 ['characters',()=>import('./actors/characters.js')],['actors',()=>import('./actors/actors.js')],['vehicles',()=>import('./vehicles/vehicles.js')],['player',()=>import('./actors/player.js')],
 ['combat',()=>import('./combat/combat.js')],['traffic',()=>import('./ai/traffic.js')],['peds',()=>import('./ai/peds.js')],['police',()=>import('./ai/police.js')],
 ['shops',()=>import('./shops/shops.js')],['garage',()=>import('./shops/garage.js')],['empire',()=>import('./shops/empire.js')],
 ['missions',()=>import('./missions/missions.js')],['heists',()=>import('./missions/heists.js')],['activities',()=>import('./missions/activities.js')],
 ['ui',()=>import('./ui/ui.js')],['camera',()=>import('./actors/camera.js')],
];
const Q=new URLSearchParams(location.search);
const G=window.__G={THREE,Q,bus:new Bus(),input:new Input(),time:0,dt:0,frame:0,timeScale:1,paused:true,started:false,errors:[],order:[]};
const fail=(id,e)=>{const m=id+': '+(e&&e.stack||e);if(G.errors.length<200&&!G.errors.includes(m)){G.errors.push(m);console.error('[module '+id+']',e)}};
addEventListener('error',e=>fail('window',e.error||e.message));addEventListener('unhandledrejection',e=>fail('promise',e.reason));
G.state=new State(G.bus);G.city=buildCity();G.collision=new Collision(height);G.scene=new THREE.Scene();G.camera3=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,1400);G.uiRoot=document.getElementById('ui');G.canvas=document.getElementById('gl');
G.interact=createInteract(G);
/** Advance the world by dt seconds (no rendering). */
G.step=dt=>{G.dt=dt;G.time+=dt;G.frame++;G.input.begin();
  if(!G.paused){for(const m of G.order)if(m.o.update)try{m.o.update(dt)}catch(e){fail(m.id,e)}try{G.interact.update(dt)}catch(e){fail('interact',e)}for(const m of G.order)if(m.o.lateUpdate)try{m.o.lateUpdate(dt)}catch(e){fail(m.id,e)}}
  for(const m of G.order)if(m.o.always)try{m.o.always(dt)}catch(e){fail(m.id,e)}   // always(): runs even when paused (menus, title)
  G.input.end()};
/** Test helper: simulate s seconds quickly without rendering. */
G.sim=(s,dt=1/30)=>{for(let t=0;t<s;t+=dt)G.step(dt);return G.time};
/** mode 'new' | 'continue' ; slot */
G.start=(mode='new',slot=0)=>{G.state.slot=slot;if(mode==='continue'){if(!G.state.load(slot))G.state.reset()}else G.state.reset();G.paused=false;G.started=true;for(const m of G.order)if(m.o.onStart)try{m.o.onStart(mode)}catch(e){fail(m.id,e)}G.bus.emit('gameStart',{mode})};
async function boot(){
  {const t=document.createElement('canvas').getContext('webgl2');if(!t){const m=document.getElementById('bootmsg');m.innerHTML='Dein Browser gibt die Grafik gerade nicht frei. Schließ ihn ganz, öffne ihn neu und schalte in den Einstellungen unter „System“ die Grafik- oder Hardwarebeschleunigung ein.';return}t.getExtension('WEBGL_lose_context')?.loseContext()}
  const bar=document.getElementById('bar'),msg=document.getElementById('bootmsg');
  G.assets=new Assets('./assets/');await G.assets.load(MANIFEST,p=>bar.style.width=(p*80)+'%');
  const mods=await Promise.all(MODULES.map(async([id,imp])=>{if(Q.get('off')&&Q.get('off').split(',').includes(id))return[id,null];try{return[id,await imp()]}catch(e){fail(id,e);return[id,null]}}));
  let n=0;for(const [id,m] of mods){let o=null;msg.textContent='Baue '+({terrain:'Straßen',buildings:G.city.buildings.length+' Gebäude',vehicles:'Fahrzeuge',characters:'Bewohner'}[id]||'Port Varro')+' …';if(n%4===0||id==='buildings')await new Promise(r=>setTimeout(r));if(m)try{o=await m.default(G)}catch(e){fail(id,e)}if(!o)o=STUBS[id](G);G[id]=o;G.order.push({id,o});bar.style.width=(80+20*++n/mods.length)+'%'}
  for(const m of G.order)if(m.o.init)try{await m.o.init()}catch(e){fail(m.id,e)}   // init(): every G.<module> exists now
  if(G.render.prepare&&!Q.get('auto')){msg.textContent='Bereite die Grafik vor …';await G.render.prepare()}
  document.getElementById('boot').remove();G.ready=true;G.bus.emit('ready');
  if(Q.get('auto'))G.start('new');
  let last=performance.now();const loop=now=>{requestAnimationFrame(loop);if(G.manual||G.minFrame&&now-last<G.minFrame)return;const raw=(now-last)/1000;last=now;G.rawDt=raw;G.step(Math.min(raw,1/20)*G.timeScale);try{G.render.draw(raw)}catch(e){fail('draw',e)}};requestAnimationFrame(loop)}
boot().catch(e=>{fail('boot',e);const m=document.getElementById('bootmsg');if(m)m.textContent='Start fehlgeschlagen: '+e.message});
