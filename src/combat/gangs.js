// Three gangs with turf, reputation and grudges. rep −100..100 per faction in G.state.d.flags.gangRep, lost turf in flags.turf.
// API: factions, rep(f), addRep(f,n,why), hostile(f), turfAt(x,z)->faction|null, spawnMember(f,x,z,opts), attack(f,n) hit squad, war(f,{waves,pos,onEnd})
import {createCombatBrain} from './brain.js';
export const FACTIONS={
  kralle:{id:'kralle',name:'Die Kralle',color:'#d3322b',dark:'#5a1512',turf:['gosse','hafen'],weapons:['pistol','pistol','bat','smg','sawed','knife'],hard:['rifle','smg','shotgun'],tone:{spot:['Kralle vergisst nicht!','Schnappt ihn, Jungs!','Das ist unser Block!','Du blutest gleich, Kleiner!']},warn:['Verpiss dich, das ist Krallen-Land.','Was glotzt du?','Knarre weg oder Zähne weg.']},
  neonbrut:{id:'neonbrut',name:'Neonbrut',color:'#ff2fa8',dark:'#3a1040',turf:['neon'],weapons:['smg','pistol2','smg','knife'],hard:['smg2','rifle2','smg2'],tone:{spot:['Licht aus für dich!','Tanz, Opfer!','Neonbrut, Feuer frei!']},warn:['Falscher Club, Süßer.','Gästeliste. Du stehst nicht drauf.','Steck das Ding weg, du Vogel.']},
  falken:{id:'falken',name:'Die Falken',color:'#e5b63a',dark:'#1c1c22',turf:['sonnenberg'],weapons:['pistol2','revolver','shotgun','smg2'],hard:['rifle2','rifle','sniper'],tone:{spot:['Ziel erfasst.','Erledigt das. Diskret.','Der Herr hat sich verlaufen.']},warn:['Privatgrund, der Herr.','Wir behalten Sie im Auge.','Bitte die Waffe wegstecken. Letzte Bitte.']},
};
export function createGangs(G,C){
  const amb=[];let spawnT=4,raidT=90,warnT=0,war=null;const flags=()=>{const f=G.state.d.flags||(G.state.d.flags={});f.gangRep=f.gangRep||{kralle:0,neonbrut:0,falken:0};f.turf=f.turf||{};return f};
  const rep=f=>flags().gangRep[f]||0;
  function addRep(f,n,why){if(!FACTIONS[f])return;const r=flags().gangRep,a=r[f]||0,b=Math.max(-100,Math.min(100,a+n));r[f]=b;G.bus.emit('gangRep',{faction:f,rep:b,delta:n,why});if(a>-30&&b<=-30)G.ui?.toast?.(`${FACTIONS[f].name} will deinen Kopf`,{kind:'bad',icon:'gang'});if(a>-60&&b<=-60)raidT=Math.min(raidT,60)}
  const hostile=f=>rep(f)<=-30;
  const owner=d=>{const t=flags().turf;if(d in t)return t[d];for(const f in FACTIONS)if(FACTIONS[f].turf.includes(d))return f;return null};
  const turfAt=(x,z)=>x>2900?null:owner(G.city.districtAt(x,z));
  const test=(a,b)=>b===G.player?a.warUnit||a.raider||hostile(a.faction)||a.grudge:b.kind==='gang'&&b.faction!==a.faction||(b.ally&&(a.warUnit||a.raider));
  /** opts: weapon, hard, health, armor, raider, warUnit, brain (combat brain overrides) */
  function spawnMember(f,x,z,o={}){const K=FACTIONS[f];if(!K)return null;const pick=l=>l[Math.random()*l.length|0];const pool=o.hard?K.hard:K.weapons;const weapon=o.weapon||pick(pool);let look=null;try{look=G.characters.randomLook?.(G.city.districtAt(x,z),undefined,'gang',f)||{}}catch{look={}}
    // gang colours on top / trousers
    look={...look,colors:{...(look.colors||{})}};for(const k of [8,9])look.colors[k]=k===8?K.color:K.dark;look.gang=f;
    const a=G.actors.spawn({kind:'gang',role:'gang',faction:f,look,x,z,y:o.y,yaw:o.yaw??Math.random()*6.28,health:o.health||(o.hard?130:100),armor:o.armor??(o.hard?35:0),weapon});if(!a)return null;a.raider=!!o.raider;a.warUnit=!!o.warUnit;
    createCombatBrain({faction:f,accuracy:o.hard?.62:.46,aggression:.35+Math.random()*.5,weapon,grenades:o.hard&&Math.random()<.35?1:0,barks:K.tone,hostile:test,...o.brain}).bind(a);if(o.raider||o.warUnit){a.brain.grudge.add(G.player.id);a.hostile=true}return a}
  function seen(x,z){const c=G.camera3,e=c.matrixWorld.elements,dx=x-c.position.x,dz=z-c.position.z,d=Math.hypot(dx,dz);if(d>75)return false;return(-e[8]*dx-e[10]*dz)/d>.35&&G.collision.clear({x:c.position.x,y:c.position.y,z:c.position.z},{x,y:G.collision.groundAt(x,z)+1,z},0)}
  const spot=(r0,r1)=>{const p=G.player.pos;for(let i=0;i<10;i++){const s=G.city.sidewalkNear(p.x,p.z,r0,r1);if(s&&!seen(s.x,s.z))return s}return null};
  function group(){const p=G.player.pos,f=turfAt(p.x,p.z);if(!f)return;const s=spot(38,75);if(!s||turfAt(s.x,s.z)!==f)return;const n=2+(Math.random()*2|0);const night=G.sky?.night||0;for(let i=0;i<n+(night>.5?1:0);i++){const an=i/n*6.28+Math.random(),x=s.x+Math.sin(an)*1.1,z=s.z+Math.cos(an)*1.1;const a=spawnMember(f,x,z,{yaw:an+Math.PI,brain:{leash:42,home:{x,z},sight:34}});if(a)amb.push(a)}}
  /** hit squad that hunts the player */
  function attack(f,n=3,o={}){const s=spot(32,60);if(!s)return[];const l=[];for(let i=0;i<n;i++){const a=spawnMember(f,s.x+(i%2)*1.3,s.z+(i>>1)*1.3,{raider:true,hard:o.hard??rep(f)<-80,...o});if(a){a.brain.attack(G.player);a.brain.last.t=G.time+18;amb.push(a);l.push(a)}}return l}
  function startWar(f,o={}){if(war||!FACTIONS[f])return null;const p=o.pos||G.player.pos;war={f,wave:0,waves:o.waves||3,left:[],pos:{x:p.x,z:p.z},wait:2.5,onEnd:o.onEnd,district:G.city.districtAt(p.x,p.z),total:0,killed:0};G.ui?.banner?.('BANDENKRIEG',`${FACTIONS[f].name} schlägt zurück`,'warn');G.bus.emit('gangWarStart',{faction:f,district:war.district});return war}
  function endWar(won){const w=war;war=null;G.ui?.progress?.(null);if(won){flags().turf[w.district]=null;addRep(w.f,-15,'Krieg');G.state.earn(1500+w.waves*900,'Revier erobert');G.ui?.banner?.('REVIER EROBERT',G.city&&w.district?`${FACTIONS[w.f].name} zieht ab`:'','good')}for(const a of w.left)if(!a.dead){a.warUnit=false;a.raider=false}G.bus.emit('gangWarEnd',{faction:w.f,won,district:w.district});w.onEnd?.(won)}
  function stepWar(dt){const w=war,p=G.player;w.left=w.left.filter(a=>!a.dead&&!a.removed);if(p.dead||Math.hypot(p.pos.x-w.pos.x,p.pos.z-w.pos.z)>130){endWar(false);return}
    G.ui?.progress?.(`Welle ${Math.max(1,w.wave)} / ${w.waves}`,w.total?1-w.left.length/w.total:0);if(w.left.length)return;if(w.wave>=w.waves&&w.wait<=0){endWar(true);return}if(w.wave>=w.waves){w.wait-=dt;return}if((w.wait-=dt)>0)return;w.wave++;w.wait=w.wave>=w.waves?.5:4;w.left=attack(w.f,3+w.wave,{warUnit:true,hard:w.wave>=3});w.total=w.left.length;if(!w.total){w.wave--;w.wait=1}}
  return{factions:FACTIONS,rep,addRep,hostile,turfAt,owner,spawnMember,attack,war:startWar,get activeWar(){return war},members:amb,density:1,
    clear(){for(const a of amb)if(!a.removed)G.actors.remove(a);amb.length=0},
    reset(){for(const a of amb)if(!a.removed)G.actors.remove(a);amb.length=0;war=null;spawnT=20;raidT=120;flags()},
    init(){G.bus.on('actorDied',e=>{const a=e.actor;if(a.kind!=='gang'||e.by!==G.player||a.scripted)return;addRep(a.faction,a.warUnit?-2:-7,'Mord');for(const f in FACTIONS)if(f!==a.faction&&rep(f)<40)addRep(f,1.5,'Feind meines Feindes')});
      G.bus.on('actorHurt',e=>{if(e.actor.kind==='gang'&&e.by===G.player)e.actor.grudge=true})},
    update(dt){const p=G.player;for(let i=amb.length-1;i>=0;i--){const a=amb[i];if(a.removed){amb.splice(i,1);continue}const d=Math.hypot(a.pos.x-p.pos.x,a.pos.z-p.pos.z);if(a.dead){if(d>140)amb.splice(i,1);continue}if(d>125&&!a.warUnit||d>95&&a.raider&&G.time-a.brain.last.t>25){G.actors.remove(a);amb.splice(i,1)}}
      if(war){stepWar(dt);return}
      if(p.pos.x>2900||p.dead||G.missions?.active||G.heists?.active)return;
      if((spawnT-=dt)<=0){spawnT=5+Math.random()*5;const alive=amb.reduce((n,a)=>n+(a.dead?0:1),0),tier=G.render?.quality?.tier??2;if(alive<(tier<1?3:tier<2?5:7)*this.density&&Math.random()<.55)group()}
      if((raidT-=dt)<=0){raidT=170+Math.random()*160;for(const f in FACTIONS)if(rep(f)<=-60&&Math.random()<.6){attack(f,2+(rep(f)<-80?2:1));break}}
      // locals warn an armed stranger, then lose patience
      if((warnT-=dt)<=0){warnT=.6;if(!p.vehicle&&p.weapon!=='fists')for(const a of amb){if(a.dead||a.brain.state!=='idle'||hostile(a.faction))continue;const d=Math.hypot(a.pos.x-p.pos.x,a.pos.z-p.pos.z);if(d<7&&G.collision.clear(a.pos,p.pos)){a.face(Math.atan2(p.pos.x-a.pos.x,p.pos.z-a.pos.z));a.annoyed=(a.annoyed||0)+(p.aiming?2.5:.6);if(a.annoyed>.5&&!a.warned){a.warned=true;const l=FACTIONS[a.faction].warn;a.say(l[Math.random()*l.length|0]);warnT=1.5}if(a.annoyed>(rep(a.faction)>20?14:7)){a.brain.attack(p);addRep(a.faction,-2,'Provokation')}break}}}}}}
