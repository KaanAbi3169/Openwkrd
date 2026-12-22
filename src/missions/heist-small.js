// Shop robberies: aim at a clerk -> fear meter -> bag fills. Jewellery: smash the display cases.
import {kit} from './heist-kit.js';
import {JAM} from './heist-data.js';
import {clamp,wrap,makeRng} from '../core/util.js';

// [min,max] loot of a full register
export const TILL={kiosk:[90,420],burger:[150,620],cafe:[80,360],barber:[80,320],bar:[160,700],restaurant:[200,950],clothing:[280,1300],pawnshop:[450,1900],gunshop:[700,2500],casino_small:[600,2300],club:[500,2100],hotel:[300,1500],workshop:[120,520],office_small:[80,400]};
const SAY={start:['Bitte nicht schießen!','Okay, okay! Ganz ruhig!','Nimm alles, ich hab Familie!','Nicht schon wieder …'],fill:['Mehr Kleingeld hab ich nicht!','Ich mach ja schon!','Sekunde, die Kasse klemmt!'],slow:['Ich glaube, der blufft …','Du traust dich eh nicht.'],alarm:['Die Polizei ist gleich da, du Pfeife!'],gun:['Jetzt reicht’s! Raus aus meinem Laden!','Falscher Laden, Kleiner!'],empty:['Du schon wieder? Die Kasse ist leer!'],done:['Da! Und jetzt verschwinde!']};

export default function small(G){const K=kit(G),R=makeRng((Date.now()&0xffffff)^77),st=()=>K.bag('robbed',{at:{}});let c=null;
 const cooled=b=>K.day()-(st().at[b.id]??-9)>=1;
 G.bus.on('interiorEnter',e=>{c={b:e.building,kind:e.kind||e.building?.kind,pts:e.points||{},t:0,fear:0,fill:0,state:'idle',S:K.scope(),aim:0,talk:0,shots:null}});
 G.bus.on('interiorExit',()=>{if(!c)return;if(c.state==='rob'||c.state==='fill')K.progress(null);c.S.dispose(true);c=null});
 G.bus.on('actorDied',e=>{if(c&&e.actor===c.clerk&&!c.paid)tillCrack()});
 const first=p=>Array.isArray(p)?p[0]:p;
 function setup(){const P=c.pts,p=G.player.pos;const anchor=first(P.register)||first(P.counter);c.clerk=null;let bd=1e9;for(const a of G.actors.list)if(a.kind==='clerk'&&!a.dead){const d=K.dist(a.pos,anchor||p);if(d<30&&d<bd){bd=d;c.clerk=a}}
   if(!c.clerk&&anchor&&TILL[c.kind]){c.clerk=c.S.actor({kind:'clerk',role:'clerk',x:anchor.x,y:anchor.y||0,z:anchor.z,yaw:anchor.yaw||0,health:80})}
   if(c.clerk){c.nerve=R.range(.15,.95);c.home={x:c.clerk.pos.x,z:c.clerk.pos.z,yaw:c.clerk.yaw}}
   if(c.kind==='jewelry')cases()}
 const aimedAt=a=>{const p=G.player;if(!a||a.dead||p.vehicle)return 0;const W=G.combat.weapons?.[p.weapon],gun=p.weapon!=='fists'&&p.weapon!=='grenade';if(!gun)return 0;const melee=p.weapon==='knife'||p.weapon==='bat';const d=K.dist(a.pos);if(d>(melee?3.2:12))return 0;
   if(p.autoAim&&p.autoAim!==a&&!melee)return 0;if(!(p.aiming||melee&&G.input.is('aim')||p.autoAim===a))return 0;const off=Math.abs(wrap(Math.atan2(a.pos.x-p.pos.x,a.pos.z-p.pos.z)-(p.aiming&&p.aimYaw!==undefined&&!p.autoAim?p.aimYaw:p.yaw)));if(p.autoAim!==a&&off>.5)return 0;
   return melee?.6:p.weapon==='pistol'?1:clamp(.9+(W?.dmg||20)/60,.9,1.7)};
 K.aimedAt=aimedAt;
 const say=(k,force)=>{if(!force&&G.time<c.talk)return;c.talk=G.time+3.4;K.safe(()=>c.clerk.say(R.pick(SAY[k])))};
 function begin(){c.state='rob';c.total=Math.round(R.range(...(TILL[c.kind]||[80,300])));c.clerk.brain=K.statue();c.clerk.stop?.();K.look(c.clerk,G.player.pos.x,G.player.pos.z);K.safe(()=>c.clerk.play('HandsUp',{loop:true,fade:.15}));say('start',true);K.sfx('scream',{pos:c.clerk.pos,vol:.5});
   G.bus.emit('robberyStart',{building:c.b,kind:c.kind});
   for(const a of G.actors.list)if(a!==c.clerk&&a.kind!=='player'&&a.kind!=='cop'&&a.faction!=='player'&&K.dist(a.pos)<18&&!a.dead&&!a.hostile&&a.role!=='guard'&&!a.ally){a.brain=K.statue();K.safe(()=>a.play('HandsUp',{loop:true,fade:.2}))}}
 function alarm(delay){if(c.alarm)return;const jam=(c.kind==='jewelry'||c.total>1000)&&K.useTool('jammer')?JAM:0;if(jam)K.toast(`Störsender läuft: ${JAM} Sekunden mehr Zeit.`,'success','clock');c.alarm=G.time+delay+jam;c.loud=false}
 function finish(){const pay=Math.round(c.total*(c.fill||1));c.state='done';c.paid=true;st().at[c.b.id]=K.day();K.progress(null);if(pay>0){G.state.earn(pay,'Überfall');K.sfx('cash');K.fx('money',G.player.pos);K.toast(`${c.b.name||'Laden'}: ${K.money(pay)} erbeutet`,'money','cash')}K.stat('robberies');K.stat('loot',pay);G.state.d.rep+=2;K.crime('robbery',{pos:doorPos(),witness:c.clerk,amount:pay});if(!c.alarmed)alarm(R.range(4,14));G.bus.emit('robbery',{building:c.b,kind:c.kind,amount:pay});
   if(c.clerk&&!c.clerk.dead&&!c.clerk.hostile){say('done',true);c.clerk.brain=K.walker(c.home.x,c.home.z,1.5,a=>{K.look(a,a.pos.x+Math.sin(c.home.yaw),a.pos.z+Math.cos(c.home.yaw))})}}
 const doorPos=()=>({x:c.b.door.x,y:c.b.door.y,z:c.b.door.z});
 function tillCrack(){if(!c||c.till||c.paid||!cooled(c.b))return;const a=first(c.pts.register)||first(c.pts.counter)||c.home;if(!a||!TILL[c.kind])return;c.till=true;c.state='till';if(!c.total)c.total=Math.round(R.range(...TILL[c.kind]));K.progress(null);let p=0,on=false;const id=c.S.interact({x:a.x,y:a.y||0,z:a.z,r:2.4,label:'Kasse aufhebeln',when:()=>!on&&!c.paid,fn:()=>{on=true}});c.tick2=dt=>{if(!on)return;if(K.dist(a)>2.8){on=false;p=0;K.progress(null);return}p+=dt/4;K.progress('Kasse',p);if(p>=1){on=false;c.tick2=null;c.fill=.5;G.interact.remove(id);finish()}}}
 /* ---- jewellery ---- */
 function cases(){const P=c.pts;let L=[P.loot,P.case,P.cases,P.showcase,P.vitrine].find(a=>Array.isArray(a)&&a.length)||[];if(!L.length){const s=(P.spawn||[]).concat(P.counter||[]);L=s.slice(0,6)}c.cases=L.slice(0,10).map(p=>({p,val:Math.round(R.range(900,2600)/10)*10,open:false}));c.got=0;
   if(!cooled(c.b)){K.toast('Vitrinen leer. Der Juwelier wartet auf Nachschub.','info','gem');c.cases=[];return}
   for(const k of c.cases)k.id=c.S.interact({x:k.p.x,y:k.p.y||0,z:k.p.z,r:1.9,label:'Vitrine einschlagen',when:()=>!k.open,fn:()=>smash(k)})}
 function smash(k){const p=G.player;k.open=true;G.interact.remove(k.id);const v={x:k.p.x,y:(k.p.y||0)+1,z:k.p.z};K.look(p,v.x,v.z);K.safe(()=>p.play(p.weapon==='fists'?'Punch_Right':'Sword_Slash',{loop:false,upper:true,speed:1.4}));K.sfx('glass',{pos:v});K.fx('glass',v,{x:0,y:1,z:0});K.safe(()=>G.camera.shake(.15));
   if(p.weapon==='fists')K.safe(()=>G.combat.damage(p,6,{type:'cut'}));
   if(!c.got){c.siren=K.safe(()=>G.audio.loop('alarm',{vol:.6,pos:v}),null);c.S.add(()=>c&&c.siren?.stop?.()||0);const s=c.siren;c.S.add(()=>s?.stop?.());K.banner('Blitzeinbruch','Raus, bevor die Polizei da ist','heist');K.crime('robbery',{pos:doorPos(),witness:true,amount:5000});alarm(16);c.wanted=3;st().at[c.b.id]=K.day();K.stat('robberies');for(const a of G.actors.list)if(a.role==='guard'&&K.dist(a.pos)<30&&!a.dead){a.faction='enemy';a.hostile=true;K.arm(a,'pistol');a.brain=K.hostile({acc:.35})}else if(a.kind==='clerk'&&K.dist(a.pos)<30)K.safe(()=>a.play('HandsUp',{loop:true}))}
   c.got+=k.val;G.state.earn(k.val,'Schmuck');K.sfx('pickup');const left=c.cases.filter(q=>!q.open).length;if(R()<.2)K.safe(()=>G.shops?.giveLoot?.(R()<.5?'ring':'necklace'));K.toast(`Schmuck ${K.money(k.val)}. ${left?left+' Vitrinen übrig':'Alles leer geräumt'}`,'money','gem');G.bus.emit('robbery',{building:c.b,kind:'jewelry',amount:k.val})}

 return{get ctx(){return c},cooled,_begin:()=>begin(),
  update(dt){if(!c)return;c.t+=dt;if(!c.ready){if(c.t<.35)return;c.ready=true;if(!G.heists?.active)setup()}
   if(G.heists?.active&&c.state==='idle')return;
   if(c.alarm&&!c.alarmed&&G.time>c.alarm){c.alarmed=true;K.alarm(doorPos(),c.wanted||(c.total>1200?2:1));K.sfx('alarm');K.toast('Stiller Alarm! Die Polizei ist unterwegs.','warn','siren')}
   if(c.tick2){c.tick2(dt);return}const a=c.clerk;if(!a||a.dead||!TILL[c.kind])return;const f=K.aimedAt(a);
   if(c.state==='idle'){c.aim=f?c.aim+dt:0;if(c.aim>.35){if(!cooled(c.b)){if(!c.told){c.told=true;say('empty',true);K.toast('Hier ist heute nichts mehr zu holen.','info')}return}begin()}return}
   if(c.state!=='rob')return;
   if(!f&&K.dist(a.pos)>16){c.state='idle';c.aim=0;K.progress(null);alarm(3);return}
   const W=G.state.d.weapons?.[G.player.weapon]?.ammo;if(c.lastAmmo!==undefined&&W<c.lastAmmo){c.fear+=.3;K.sfx('scream',{pos:a.pos,vol:.4})}c.lastAmmo=W;
   c.fear=clamp(c.fear+(f?f*dt*(.62-c.nerve*.3):-dt*.2));K.look(a,G.player.pos.x,G.player.pos.z);
   if(c.fear>.5){if(!c.filling){c.filling=true;K.safe(()=>a.play('Interact',{loop:true,fade:.2}));say('fill',true)}c.fill=Math.min(1,c.fill+dt*c.fear/7.5)}else if(c.filling){c.filling=false;K.safe(()=>a.play('HandsUp',{loop:true,fade:.2}));say('slow')}
   K.progress(c.filling?`Tasche ${K.money(c.total*c.fill)}`:'Angst: ziel weiter auf den Verkäufer',c.filling?c.fill:c.fear);
   if(!c.checked&&c.fill>.45){c.checked=true;if(R()<.25+c.nerve*.45)alarm(R.range(5,11))}
   if(c.fear<.35&&c.t>3){c.brave=(c.brave||0)+dt;if(c.brave>2.2){c.brave=0;if(c.nerve>.68&&!a.hostile){a.hostile=true;a.faction='enemy';K.arm(a,'shotgun');a.brain=K.hostile({acc:.3,range:9,speed:3});say('gun',true);K.progress(null);c.state='fight';alarm(12);return}say('alarm');alarm(3)}}else c.brave=0;
   if(c.fill>=1)finish()}}}
