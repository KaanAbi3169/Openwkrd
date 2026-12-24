// Bank jobs: travel -> entry -> control -> alarm/vault -> loot -> escape -> drop-off -> split. Also the prep jobs.
import {kit} from './heist-kit.js';
import {mini} from './heist-mini.js';
import {board,receipt} from './heist-board.js';
import {BANKS,LOOT,APPROACH,CREW,PREP,MASKS,CAP,CAP_CREW,CAP_BAG,JAM} from './heist-data.js';
import {clamp,wrap,makeRng} from '../core/util.js';
const V3=(x,y,z)=>({x,y,z}),avg=v=>Array.isArray(v)?(v[0]+v[1])/2:v;

export default function bank(G,H){const K=kit(G),M=mini(G),T=G.THREE;let run=null,prep=null;
 const R=makeRng((Date.now()^0x51ed)&0xffffff),D=()=>{const d=G.state.d.heists;d.banks=d.banks||{};d.prep=d.prep||{};d.plans=d.plans||{};return d};
 const bOf=B=>G.city.buildings.find(b=>b.name===B.name),byId=id=>{const b=G.city.buildings[id];return BANKS.find(q=>q.name===b?.name)||BANKS[0]},crewOf=id=>CREW.find(c=>c.id===id);
 const API={BANKS,bOf,
  rec:B=>D().banks[B.key]||(D().banks[B.key]={last:-99,n:0,best:0}),
  prep:B=>D().prep[B.key]||(D().prep[B.key]={}),
  plan:B=>D().plans[B.key]||(D().plans[B.key]={approach:B.tier?'stealth':'loud',crew:B.tier?['mara','nadel','brecher']:['otto'],mask:'black'}),
  unlocked:B=>G.state.d.earned>=B.unlock&&(B.tier===0||API.rec(BANKS[B.tier-1]).n>0)||API.rec(B).n>0||!!G.state.d.flags['unlock_bank_'+B.key],
  cooldown:B=>Math.max(0,B.cool-(K.day()-API.rec(B).last)),
  maxTake:B=>B.loot.reduce((a,l)=>a+avg(l[1]),0),
  hasTool:K.hasTool,
  capacity:p=>CAP+(K.hasTool('bag')?CAP_BAG:0)+p.crew.filter(c=>crewOf(c).role!=='driver').length*CAP_CREW,
  estimate:(B,p)=>{let w=API.capacity(p),v=0;for(const [,val,kg] of B.loot.slice().sort((a,b)=>avg(b[1])/b[2]-avg(a[1])/a[2])){const k=Math.min(1,w/kg);v+=avg(val)*k;w-=kg*k;if(w<=0)break}return Math.round(v*.9/1000)*1000},
  get run(){return run},get prepRun(){return prep},start,startPrep,abort,open,update,fail:r=>run?fail(r):prep&&prepEnd(false,r)};

 async function open(key){if(run||prep||K.busy()){K.toast('Erst die laufende Sache zu Ende bringen.','warn');return}const r=await board(G,API,key);if(!r)return;if(r.action==='prep')startPrep(r.bank,r.kind);else start(bOf(r.bank).id,{plan:r.plan})}

 /* ============================================================ the job */
 function start(id,o={}){if(run||prep||(!o.mission&&G.activities?.active))return false;const B=byId(id),b=G.city.buildings[id];const p=JSON.parse(JSON.stringify(o.plan||API.plan(B)));if(p.approach==='con'&&!API.prep(B).uniform&&!o.mission)p.approach='stealth';
   const S=K.scope();run={B,b,id,plan:p,S,o,prep:{...API.prep(B),...(K.hasTool('drill')?{drill:true}:{})},phase:'travel',t:0,pt:0,crew:[],loot:0,weight:0,cap:API.capacity(p),lost:0,ap:p.approach,civs:[],guards:[],cops:[],stacks:[],resp:null,susp:0,alarmed:false,took:0};
   H.active={type:'bank',id,name:B.name,phase:'travel'};G.bus.emit('heistStart',{id,name:B.name,approach:p.approach});K.banner(B.name,APPROACH[p.approach].name,'heist');
   const pp=G.player.pos;
   if(run.prep.car&&!K.indoor()){const k=K.kerb(pp.x,pp.z);const f=K.freeSpot(k.x,k.z,2.6,14);run.car=S.vehicle('coupe',f.x,f.z,k.yaw,{paint:'#1b1d22',owner:'player',mods:{engine:2,armor:2,brakes:2,suspension:1,tint:1}});if(run.car)run.carMk=S.marker({x:f.x,z:f.z,color:'#2f8cff',label:'Fluchtwagen',blip:'car',r:1.5})}
   p.crew.forEach((cid,i)=>{const c=crewOf(cid),a=S.actor({kind:'npc',role:'gang',faction:'player',ally:true,x:pp.x+Math.sin(i*2.1)*2.4,y:pp.y,z:pp.z+Math.cos(i*2.1)*2.4,yaw:0,health:140+c.skill*60,armor:60,look:crewLook(c),name:c.name});if(!a)return;K.arm(a,c.role==='gunner'?(c.skill>2?'rifle':'smg'):'pistol');a.brain=K.companion({slot:i,seat:i+1,acc:.35+c.skill*.17,enemies:foes});run.crew.push({c,a,i,brain:a.brain})});
   if(p.approach==='stealth'&&!o.mission){const h=G.state.d.time;if(h>5&&h<22){G.state.d.time=22.5;K.toast('Ihr wartet, bis die Stadt schläft.','info','clock')}}
   const f=K.front(b,1.3);run.door={x:f.x,z:f.z,y:b.door.y};run.mk=S.marker({x:f.x,z:f.z,y:b.door.y,color:'#ff3b30',label:B.name,blip:'bank',r:1.3});K.route({x:f.x,z:f.z});K.objective(`Fahr zur ${B.name}.`);
   if(run.crew[0])K.sub(`${run.crew[0].c.name}: ${['Alle angeschnallt? Gut. Ich nämlich nicht.','Rein, raus, reich. So einfach.','Wenn das schiefgeht, kennen wir uns nicht.'][R.int(0,2)]}`,4);
   S.interact({x:f.x+Math.sin(b.door.yaw)*.4,y:b.door.y,z:f.z+Math.cos(b.door.yaw)*.4,r:3.2,label:()=>run.ap==='loud'?'Masken auf und rein':run.ap==='stealth'?'Hintertür knacken':'Als Techniker reingehen',when:()=>run&&run.phase==='travel',fn:enter});
   S.on('interiorEnter',e=>{if(run&&e.building&&e.building.id===id&&run.phase==='travel')inside(e)});S.on('interiorExit',()=>{if(run&&['control','loot'].includes(run.phase))outside()});
   S.on('actorHurt',e=>{if(!run)return;if(e.actor===G.player&&run.loot>0&&e.type!=='fall'){const n=Math.round(run.loot*.012);run.loot-=n;run.lost+=n;K.fx('money',G.player.pos);if(G.time>(run.lt||0)){run.lt=G.time+5;K.toast(`Treffer! ${K.money(n)} aus der Tasche gefallen`,'warn','cash')}}
     if(run.guards.includes(e.actor)&&!e.actor.hostile&&!e.actor.dead)guardAlert(e.actor);if(e.by===G.player&&run.civs.includes(e.actor))scare(.5)});
   S.on('actorDied',e=>{if(!run)return;const c=run.crew.find(q=>q.a===e.actor);if(c){K.toast(`${c.c.name} ist raus. Der Anteil verfällt.`,'warn','skull');run.cap=Math.max(CAP+(K.hasTool("bag")?CAP_BAG:0),run.cap-(c.c.role==='driver'?0:CAP_CREW))}});
   S.on('playerDied',()=>fail('Du bist zu Boden gegangen. Die Beute ist weg.'));S.on('busted',()=>fail('Verhaftet. Die Beute liegt jetzt in der Asservatenkammer.'));
   return true}
 const cops=[];
 const foes=()=>{if(!run)return null;const L=[];for(const g of run.guards)if(g.hostile)L.push(g);for(const c of run.cops)L.push(c);if(K.stars()&&!K.indoor())for(const c of G.actors.near(G.player.pos.x,G.player.pos.z,30,q=>q.kind==='cop',cops)||[])L.push(c);return L};
 const crewLook=c=>({sex:c.sex,...c.look,colors:{...c.look.colors}});
 const phase=(n,obj)=>{run.phase=n;run.pt=0;H.active.phase=n;if(obj)K.objective(obj);G.bus.emit('heistPhase',{id:run.id,phase:n})};
 const alive=role=>run.crew.find(q=>q.c.role===role&&!q.a.dead);

 /* ---------------- masks */
 const pick=(o,ks)=>{const r={};for(const k of ks)if(o&&o[k]!==undefined)r[k]=o[k];return r};
 const balaclava=(L,m)=>{L.Mask='ski';delete L.Hat;delete L.Glasses;L.colors[29]='#17191d'};
 function mask(on){const p=G.player,m=MASKS.find(q=>q.id===run.plan.mask)||MASKS[0];
   if(on&&!run.masked){run.masked=true;run.look=JSON.parse(JSON.stringify(G.state.d.look));dress()}
   else if(!on&&run.masked){run.masked=false;for(const w of run.worn||[])w.removeFromParent();run.worn=[];K.safe(()=>p.model.setLook(run.look));K.safe(()=>p.showWeapon?.());for(const q of run.crew)if(!q.a.dead)K.safe(()=>q.a.model.setLook(crewLook(q.c)))}}
 function dress(){const p=G.player,m=MASKS.find(q=>q.id===run.plan.mask)||MASKS[0];for(const w of run.worn||[])w.removeFromParent();run.worn=[];const L=JSON.parse(JSON.stringify(run.look));L.colors={...(L.colors||{})};const con=run.ap==='con'&&!run.alarmed;if(con){L.Body='worker';L.Legs='worker';L.Feet='worker';L.colors=pick(L.colors,[0,1,2,3,4,5,6,7])}else balaclava(L,m);K.safe(()=>p.model.setLook(L));if(!con)wear(p,m);
   for(const q of run.crew){if(q.a.dead)continue;const l=crewLook(q.c);if(con){l.Body='worker';l.Legs='worker';l.Feet='worker'}else balaclava(l,m);K.safe(()=>q.a.model.setLook(l));if(!con)wear(q.a,m);K.safe(()=>q.a.showWeapon?.())}K.safe(()=>p.showWeapon?.())}
 let maskGeo=null;const maskMat={};
 function wear(a,m){ // rigid face plate on the head bone
   if(m.id==='black')return;const b=K.safe(()=>a.model.bone('Head'),null);if(!b||!b.isObject3D)return;if(!maskGeo){maskGeo=new T.SphereGeometry(.118,14,10,Math.PI*.13,Math.PI*.74,Math.PI*.2,Math.PI*.62);maskGeo.scale(1,1.22,1.02)}
   if(!maskMat[m.id]){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle=m.c;x.fillRect(0,0,128,128);x.fillStyle=x.strokeStyle='#0b0b0c';x.beginPath();x.ellipse(40,50,13,9,-.15,0,7);x.fill();x.beginPath();x.ellipse(88,50,13,9,.15,0,7);x.fill();x.beginPath();x.moveTo(64,60);x.lineTo(57,78);x.lineTo(71,78);x.fill();if(m.id==='bone'){x.lineWidth=3;for(let i=0;i<8;i++)x.strokeRect(40+i*6,92,6,13)}else if(m.id==='red'){x.beginPath();x.moveTo(34,88);x.quadraticCurveTo(64,118,94,88);x.quadraticCurveTo(64,102,34,88);x.fill();x.lineWidth=5;x.beginPath();x.moveTo(24,34);x.lineTo(54,44);x.moveTo(104,34);x.lineTo(74,44);x.stroke()}else x.fillRect(44,96,40,5);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;maskMat[m.id]=new T.MeshLambertMaterial({map:t,side:T.DoubleSide})}
   const q=new T.Mesh(maskGeo,maskMat[m.id]);const s=new T.Vector3();b.updateWorldMatrix(true,false);b.getWorldScale(s);const k=1/(s.x||1);q.scale.setScalar(k);q.position.set(0,.125*k,.012*k);b.add(q);run.worn.push(q)}

 /* ---------------- entry */
 async function enter(){if(run.entering)return;run.entering=true;const r0=run;
   if(run.ap==='stealth'){const pc=alive('hacker');const r=await M.run('lockpick',{title:'Hintertür',diff:Math.max(0,run.B.tier-(pc&&pc.c.skill>2?1:0)),time:60,picks:4+(pc?1:0)});if(run!==r0)return;if(!r.ok){run.entering=false;if(!r.cancelled){run.fails=(run.fails||0)+1;K.toast(run.fails>1?'Das Schloss ist hin. Jetzt geht es nur noch laut.':'Dietriche abgebrochen. Noch ein Versuch.','warn');if(run.fails>1)run.ap='loud'}return}}
   mask(true);run.enterT=G.time+3;K.safe(()=>G.interiors.enter(run.b))}
 const one=n=>{const p=run.pts[n];return Array.isArray(p)?p[0]:p};
 const safePos=(x,y,z,r=.45)=>{const p=V3(x,y,z);G.collision.resolveCircle(p,r);return p};
 function anchors(e){const P=run.pts={...(e.points||{})},ex=one('exit')||{x:G.player.pos.x,y:G.player.pos.y,z:G.player.pos.z,yaw:G.player.yaw},y=ex.y||0;const sp=[].concat(P.spawn||[]);const dir=sp[0]?Math.atan2(sp[0].x-ex.x,sp[0].z-ex.z):G.player.yaw;const s=Math.sin(dir),c=Math.cos(dir),at=(f,r,yaw)=>({...safePos(ex.x+s*f-c*r,y,ex.z+c*f+s*r),yaw:yaw??dir});
   P.exit=one('exit')||{...at(1,0),yaw:dir};P.vaultDoor=one('vaultDoor')||one('vault_door')||at(11,0,dir+Math.PI);P.vault=one('vault')||at(14,0);P.securityPanel=one('securityPanel')||one('security')||at(8,4);P.backExit=one('backExit')||null;P.spawn=sp.length?sp:[at(4,-2),at(5,2),at(6,-3),at(7,1)];P.teller=[].concat(P.teller||[]);if(!P.teller.length)P.teller=[at(9,-2,dir+Math.PI),at(9,0,dir+Math.PI)]}
 const vaultLeaf=()=>K.safe(()=>G.interiors.door?.('vault')||G.interiors.door?.('vaultDoor'),null);

 function inside(e){const B=run.B;anchors(e);const P=run.pts;run.mk?.remove();K.route(null);mask(true);run.inT=0;run.in=K.scope();
   for(const q of run.crew){if(q.a.vehicle)K.safe(()=>q.a.leaveVehicle({silent:true}));if(q.c.role==='driver'){q.wait=true;q.a.hidden=true;q.a.brain=null;q.a.invulnerable=true;q.a.move(0,0);K.place(q.a,2600,400)}}
   const lk=vaultLeaf();K.safe(()=>{lk?.close?.();lk?.lock?.()});
   const here=G.actors.list.filter(a=>a!==G.player&&!a.dead&&a.faction!=='player'&&!a.ally&&K.dist(a.pos,P.exit)<60&&a.pos.x>2400);   // people placed by the interior kit
   for(const a of here){if(a.role==='guard'||a.kind==='guard')run.guards.push(a);else run.civs.push(a)}
   const spots=P.spawn.concat(P.lobby||[]);
   if(run.ap==='stealth'){for(const a of run.civs.splice(0))K.safe(()=>G.actors.remove(a));const be=P.backExit;if(be){const y=be.yaw??0,q=safePos(be.x+Math.sin(y)*1.1,be.y||0,be.z+Math.cos(y)*1.1);run.warp=()=>K.safe(()=>G.player.teleport(q.x,q.z,y,q.y))}}
   else for(let i=run.civs.length,k=0;i<B.civ&&k<12;i++,k++){const s=spots[(i*2+1)%spots.length],q=safePos(s.x+R.range(-1.4,1.4),s.y||0,s.z+R.range(-1.4,1.4));const a=run.in.actor({kind:'npc',role:'civ',x:q.x,y:q.y,z:q.z,yaw:R.range(0,6)});if(a)run.civs.push(a)}
   const gp=[].concat(P.guard||[],P.teller[0]||[],P.vaultDoor,P.securityPanel,spots).filter(Boolean);
   for(let i=run.guards.length,k=0;i<B.guards&&k<10;i++,k++){const s=gp[i%gp.length],y=s.yaw||0,q=safePos(s.x+Math.sin(y)*1.2+R.range(-.6,.6),s.y||0,s.z+Math.cos(y)*1.2+R.range(-.6,.6));const a=run.in.actor({kind:'guard',role:'guard',faction:'guard',x:q.x,y:q.y,z:q.z,yaw:y,health:70+B.tier*25,armor:B.tier*20});if(a)run.guards.push(a)}
   while(run.guards.length>B.guards){const a=run.guards.pop();K.safe(()=>G.actors.remove(a))}
   for(const a of run.guards){a.hostile=false;K.arm(a,B.tier>1?'smg':'pistol');a.brain=patrol(a,gp)}
   for(const a of run.civs)a._calm=0;
   phase('control');buildLoot();
   const pn=P.securityPanel,vd=P.vaultDoor;run.pm=run.in.marker({x:pn.x,y:pn.y||0,z:pn.z,color:'#2f8cff',label:'Alarmkasten',blip:'bolt',r:.8});run.in.interact({x:pn.x,y:pn.y||0,z:pn.z,r:2,label:'Alarmkasten öffnen',when:()=>run&&!run.alarmedOff&&!run.busy,fn:panel});
   run.vm=run.in.marker({x:vd.x,y:vd.y||0,z:vd.z,color:'#ffb21a',label:'Tresor',blip:'vault',r:.9});run.in.interact({x:vd.x,y:vd.y||0,z:vd.z,r:2.6,label:()=>run.stage?'Zweite Sperre öffnen':'Tresor öffnen',when:()=>run&&!run.open&&!run.busy,fn:vaultGo});
   if(run.ap==='loud'){K.banner('Hände hoch!','Halt die Leute mit der Waffe in Schach','heist');K.sfx('scream',{pos:G.player.pos});scare(1);run.resp=B.resp.loud+(alive('gunner')?8:0);if(K.useTool('jammer')){run.resp+=JAM;K.toast(`Störsender läuft: ${JAM} Sekunden mehr Zeit.`,'success','clock')}siren();K.objective('Geiseln unten halten. Alarmkasten kappen oder direkt zum Tresor.');for(const g of run.guards)g._aim=1.1+R()*1.2}
   else if(run.ap==='stealth')K.objective('Schleich an den Wachen vorbei zum Alarmkasten.');else{K.objective('Benimm dich. Red mit der Kasse oder geh zum Alarmkasten.');const t=P.teller[0];run.in.interact({x:t.x+Math.sin(t.yaw||0)*1.4,y:t.y||0,z:t.z+Math.cos(t.yaw||0)*1.4,r:1.8,label:'Den Techniker spielen',when:()=>run&&!run.bluffed&&!run.alarmed,fn:bluff})}}
 const doorOut=()=>({x:run.b.door.x,y:run.b.door.y,z:run.b.door.z});

 /* ---------------- people */
 function patrol(a,L){let i=R.int(0,L.length-1),w=R.range(0,3),pt=0;return{kind:'patrol',update(a,dt){if(K.down(a))return;if(w>0){w-=dt;a.move(0,0);return}const s=L[i%L.length],y=s.yaw||0;pt+=dt;if(K.goTo(a,s.x+Math.sin(y)*1.5,s.z+Math.cos(y)*1.5,1.35,dt)<.9||pt>9){pt=0;w=R.range(2,5);i+=R.int(1,Math.max(1,L.length-1));a.move(0,0);K.look(a,s.x+Math.sin(y)*4,s.z+Math.cos(y)*4)}}}}
 function guardAlert(g){if(!g||g.hostile||g.dead||g.surr)return;g.hostile=true;g.faction='enemy';g.brain=K.hostile({acc:.25+run.B.tier*.12,range:12,speed:3.8,see:40});if(!run.alarmed)trip(run.ap==='loud'?0:3)}
 function scare(n){for(const a of run.civs)if(!a.dead&&!a._gone){a._calm=Math.max(a._calm,n);cower(a)}}
 function cower(a){if(a._down)return;a._down=true;a.brain=K.statue();a.crouch=true;K.safe(()=>a.play('HandsUp',{loop:true,fade:.2}))}
 function people(dt){const p=G.player,gn=alive('gunner'),gun=gn&&K.dist(gn.a.pos)<14;
   for(const a of run.civs){if(a.dead||a._gone)continue;const f=K.aimedAt?K.aimedAt(a):0;if(f){a._calm=1;cower(a)}else a._calm-=dt*(gun?.012:.026)*(p.aiming?.6:1);
     if(a._down&&a._calm<=0&&run.ap==='loud'){a._down=false;a.crouch=false;K.safe(()=>a.model.stop?.());K.safe(()=>a.say('Ich hol Hilfe!'));const e=one('exit');a.brain=K.walker(e.x,e.z,3.4,q=>{q._gone=true;q.hidden=true;q.brain=null;q.invulnerable=true;K.toast('Eine Geisel ist entkommen. Die Polizei weiß Bescheid.','warn');if(run&&run.resp)run.resp=Math.max(Math.min(8,run.resp),run.resp-18)})}}
   for(const g of run.guards){if(g.dead||g.hostile||K.down(g)||g.surr)continue;const d=K.dist(g.pos),off=Math.abs(wrap(Math.atan2(p.pos.x-g.pos.x,p.pos.z-g.pos.z)-g.yaw));
     if(run.ap==='loud'||run.alarmed){if(K.aimedAt&&K.aimedAt(g)&&d<9){g._cow=(g._cow||0)+dt;if(g._cow>.7+run.B.tier*.5){g.surr=true;g.faction='civ';K.arm(g,'fists');g.brain=K.statue();K.safe(()=>g.play('HandsUp',{loop:true,fade:.2}));K.safe(()=>g.say('Okay! Für den Lohn nicht!'));continue}}else g._aim=(g._aim??1.5)-dt;if(g._aim<=0)guardAlert(g);continue}
     const see=d<(p.crouch?6:9.5)&&off<.95&&K.safe(()=>G.collision.clear(g.pos,p.pos),true),hear=!p.crouch&&p.speed>4.8&&d<6;
     if(run.ap==='stealth'){if(see||hear){run.susp+=dt*(see?.75*(1.25-d/12)+.16:.35);K.look(g,p.pos.x,p.pos.z)}}else if(see&&(p.aiming||p.speed>5||(run.open&&d<5)))run.susp+=dt*(p.aiming?1.2:.22)}
   if(run.ap!=='loud'&&!run.alarmed){run.susp=clamp(run.susp+dt*(run.ap==='con'?(run.bluffed===2?.004:.01):-.16),0,1);K.progress(run.ap==='con'?'Misstrauen':'Entdeckung',run.susp);if(run.susp>=1){K.toast('Aufgeflogen!','warn','siren');trip(0);for(const g of run.guards)guardAlert(g)}}}
 function trip(delay){if(run.alarmed)return;run.alarmed=true;if(run.ap==='loud')return;K.progress(null);const jam=K.useTool('jammer')?JAM:0;const quiet=run.alarmedOff;run.resp=Math.min(run.resp??1e9,run.B.resp[run.ap]*(run.ap==='loud'?1:.65)+delay+(quiet?30:0))+jam;if(!quiet){siren()}scare(1);K.banner('Alarm!','Polizei in '+Math.round(run.resp)+' Sekunden'+(jam?'. Dein Störsender hält sie auf.':''),'warn');if(run.ap==='con')dress();if(run.phase==='control')K.objective('Alarm! Schnell zum Tresor.')}
 function siren(){run.siren=K.safe(()=>G.audio.loop('alarm',{vol:.5}),null);const s=run.siren;K.safe(()=>G.interiors.setAlarm?.(true));run.in?.add(()=>{s?.stop?.();K.safe(()=>G.interiors.setAlarm?.(false))})}
 async function bluff(){const r0=run;const Q=[{q:'„Sie sind der Neue von der Tresorwartung?“',a:[['Klar. Türscharnier quietscht, sagt die Zentrale.',1],['Welcher Tresor?',0],['Ich? Äh. Ja. Nein. Vielleicht.',0]]},{q:'„Der Techniker kommt doch immer dienstags.“',a:[['Heute ist Dienstag. Irgendwo.',0],['Notfall. Ihr Alarm hat heute Nacht dreimal gefunkt.',1],['Dann komm ich halt nie wieder.',0]]},{q:'„Haben Sie einen Ausweis dabei?“',a:[['Liegt im Wagen. Soll ich Ihren Chef holen lassen?',1],['Den hat mein Hund gefressen.',0],['Hände hoch! Spaß.',0]]}];const q=Q[R.int(0,2)];
   const id=await K.menu({title:'An der Kasse',subtitle:q.q,items:q.a.map((x,i)=>({id:String(i),label:x[0]}))});if(run!==r0||id===null||id===undefined)return;run.bluffed=q.a[+id][1]?2:1;if(run.bluffed===2){run.susp=Math.max(0,run.susp-.4);K.sub('Kasse: „Na dann. Hinten, der Kasten.“')}else{run.susp=Math.min(.95,run.susp+.3);K.sub('Kasse: „Aha … Ich ruf da mal kurz an.“')}}

 /* ---------------- alarm box + vault */
 async function solve(type,o){const r0=run;run.busy=true;const r=await M.run(type,o);if(run!==r0)return{ok:false,dead:true};run.busy=false;return r}
 const hk=()=>alive('hacker')?.c.skill||0;
 async function panel(){const r=await solve('wires',{title:'Alarmkasten',diff:clamp(run.B.tier-(hk()>1?1:0),0,2),time:34-run.B.tier*4+hk()*3});if(r.dead||r.cancelled)return;if(r.ok){run.alarmedOff=true;run.pm.remove();run.siren?.stop?.();K.safe(()=>G.interiors.setAlarm?.(false));if(run.resp!==null)run.resp+=40;K.toast(run.resp!==null?'Leitung gekappt. 40 Sekunden gewonnen.':'Alarm ist tot. Jetzt der Tresor.','success','bolt');if(!run.open)K.objective('Zum Tresor.')}else if(run.ap!=='loud'&&!run.alarmed){K.toast('Kurzschluss! Das haben alle gehört.','warn');trip(4);for(const g of run.guards)guardAlert(g)}else if(run.resp>0)run.resp=Math.max(Math.min(6,run.resp),run.resp-8)}
 async function vaultGo(){const B=run.B,P=run.prep,opts=[];
   opts.push({id:'drill',label:P.drill?'Industriebohrer ansetzen':'Akkuschrauber und Hoffnung',sub:P.drill?'Laut, schnell, kühl.':'Laut und langsam. Der richtige Bohrer fehlt.'},{id:'safe',label:'Zahlenrad abhören',sub:'Leise. Braucht ruhige Finger.'},{id:'keypad',label:'Code eingeben',sub:P.cams||hk()?'Ihr kennt schon ein paar Ziffern.':'Du rätst. Mit System.'});
   if(run.last&&run.stage)opts.splice(opts.findIndex(o=>o.id===run.last),1);
   const r0=run;run.busy=true;const m=run.o.method||await K.menu({title:run.stage?'Innere Tür':'Tresortür',subtitle:B.name,items:opts});if(run!==r0)return;run.busy=false;if(!m)return;
   const d=B.tier,h=hk();let r;if(m==='drill'){if(run.ap!=='loud'&&!run.alarmed)run.susp+=.35;r=await solve('drill',{title:'Tresorbohrung',diff:clamp(d-(P.drill?1:0),0,2),time:P.drill?60:75,speed:P.drill?1.3:.85})}else if(m==='safe')r=await solve('safe',{title:'Zahlenrad',diff:d,time:70+h*8});else r=await solve('keypad',{title:'Tresorcode',diff:clamp(d-(h>2?1:0),0,2),time:60+h*6,known:(P.cams?2:0)||(h>1?1:0),ruled:h});
   if(r.dead||r.cancelled)return;if(!r.ok){K.toast('Die Sperre hält. Noch mal.','warn');if(run.ap!=='loud'&&!run.alarmed)run.susp=Math.min(1,run.susp+.4);return}run.last=m;
   if(B.double&&!run.stage){run.stage=1;K.toast('Eine Tür offen. Die zweite kennt keine Gnade.','success');K.sfx('vault');return}openVault()}
 function openVault(){run.open=true;run.vm.remove();K.sfx('vault');const l=vaultLeaf();K.safe(()=>{l?.unlock?.();l?.open?.()});K.safe(()=>G.camera.shake(.25));phase('loot');const v=run.pts.vault,d=run.pts.vaultDoor;run.vk=run.in.marker({x:v.x,y:v.y||0,z:v.z,color:'#34c759',label:'Beute',blip:'cash',r:1});
   K.objective('Pack ein, was reinpasst. Dann raus.');K.banner('Der Tresor ist offen','Leicht und wertvoll zuerst','heist');
   const y=d.yaw||0;run.crew.filter(q=>q.c.role!=='driver'&&!q.a.dead).forEach((q,i)=>{q.a.brain.o.goal=i===0?safePos(v.x+1.3,v.y||0,v.z+.9):{...safePos(d.x+Math.sin(y)*1.8+Math.cos(y)*1.2,v.y||0,d.z+Math.cos(y)*1.8-Math.sin(y)*1.2),yaw:y}})}

 /* ---------------- loot */
 let geos=null;
 function lootGeo(){if(geos)return geos;const g='#6b9a5e',b='#e8e2cf';const bundles=n=>{const L=[];for(let y=0;y<n;y++)for(let i=0;i<3;i++)for(let k=0;k<3;k++){const x=(i-1)*.23,z=(k-1)*.16;L.push([x,.13+y*.07,z,.21,.062,.145,y%2?'#5f8c54':g],[x,.13+y*.07,z,.06,.066,.148,b])}return L},Q=[4,3,2,1];
   const pal=[[0,.05,0,.82,.1,.56,'#7b5a35']];geos={cash:Q.map(n=>K.boxes([...pal,...bundles(n*2)])),gold:Q.map(n=>{const L=[...pal];for(let y=0;y<n;y++){const m=4-(y>>1);for(let i=0;i<m;i++)for(let k=0;k<2;k++)L.push([(i-(m-1)/2)*.19,.145+y*.085,(k-.5)*.27,.15,.075,.24,y%2?'#f0a91c':'#ffc63a'])}return K.boxes(L)}),coins:Q.map(n=>{const L=[...pal];for(let i=0;i<n;i++)L.push([(i%2-.5)*.38,.23+(i>>1)*.26,0,.34,.25,.42,'#9b7443'],[(i%2-.5)*.38,.35+(i>>1)*.26,0,.12,.03,.12,'#4f3a1f']);return K.boxes(L)}),bonds:Q.map(n=>{const L=[[0,.35,0,.6,.7,.4,'#474d55']];for(let i=0;i<n;i++)L.push([-.12+(i%2)*.25,.72+(i>>1)*.05,0,.22,.045,.3,'#e6dab4'],[-.12+(i%2)*.25,.725+(i>>1)*.05,0,.05,.05,.3,'#a3271d']);return K.boxes(L)}),box:Q.map(n=>{const o=n===4,L=[[0,.8,0,1,1.6,.42,'#5e6670']];for(let r=0;r<5;r++)for(let c=0;c<3;c++){const op=!o&&(r+c)%2===0,x=(c-1)*.31,y=.22+r*.3;if(op)L.push([x,y,.212,.28,.26,.01,'#14161a'],[x-.14,y,.33,.02,.26,.24,'#8f99a5']);else L.push([x,y,.22,.28,.26,.02,'#a4aeba'],[x+.08,y,.24,.04,.04,.02,'#d8b04a'])}return K.boxes(L)})};return geos}
 function buildLoot(){const g=lootGeo(),P=run.pts,v=P.vault,L=[].concat(P.loot||[]);run.stacks=run.B.loot.map(([type,val,w],i)=>{let s=L[i],yaw=s?.yaw||0;if(!s){const n=run.B.loot.length,a=i/n*Math.PI*2+.3,r=1.7+(i%2)*.75;s=safePos(v.x+Math.sin(a)*r,v.y||0,v.z+Math.cos(a)*r,.5);yaw=a+Math.PI}const value=Array.isArray(val)?Math.round(R.range(...val)/100)*100:val;const m=K.mesh(g[type][0]);m.userData.shared=true;m.position.set(s.x,s.y||0,s.z);m.rotation.y=yaw;run.in.object(m);const st={type,value,w,left:4,mesh:m,x:s.x,y:s.y||0,z:s.z,locked:type==='box'};
     st.iid=run.in.interact({x:s.x,y:st.y,z:s.z,r:1.75,label:()=>st.locked?'Schließfach knacken':`${LOOT[type].name} einpacken (${K.money(st.value*st.left/4)})`,when:()=>run&&run.phase==='loot'&&st.left>0&&run.grab!==st&&!run.busy,fn:()=>grab(st)});return st})}
 async function grab(s){if(run.weight+s.w/4>run.cap+.01){K.toast('Die Taschen sind voll. Raus hier!','warn','bag');return}if(s.locked){const r=await solve('lockpick',{title:'Schließfach',diff:0,time:22,picks:3+(hk()?1:0)});if(r.dead||r.cancelled)return;if(!r.ok){s.left=0;K.toast('Schloss verklemmt. Vergiss das Fach.','warn');return}s.locked=false}run.grab=s;run.gt=0;K.safe(()=>G.player.play('Interact',{loop:true,upper:true,fade:.15}))}
 const stopGrab=()=>{if(!run.grab)return;run.grab=null;K.safe(()=>G.player.model?.stop?.())};
 function take(s,me){if(s.left<=0||run.weight+s.w/4>run.cap+.01)return false;s.left--;run.weight+=s.w/4;run.loot+=Math.round(s.value/4);run.took++;s.mesh.geometry=lootGeo()[s.type][4-s.left]||s.mesh.geometry;if(!s.left&&s.type!=='box'&&s.type!=='bonds')s.mesh.visible=false;if(me){K.sfx('cash',{vol:.5});K.fx('money',{x:s.x,y:(s.y||0)+.6,z:s.z})}return true}
 function looting(dt){const s=run.grab;if(s){if(K.dist(s)>2.4||!s.left||G.player.dead)stopGrab();else{run.gt+=dt/(s.type==='gold'?1.25:.85);if(run.gt>=1){run.gt=0;if(!take(s,true)){stopGrab();K.toast('Mehr geht nicht rein.','warn','bag')}}}}
   run.ct=(run.ct||0)+dt;let n=0,sk=0;for(const q of run.crew)if(q.c.role!=='driver'&&!q.a.dead){n++;sk+=q.c.skill}if(n&&run.ct>4.2-sk*.35){run.ct=0;let o=null;for(const q of run.stacks)if(q.left>0&&q!==run.grab&&!q.locked&&q.type!=='coins'&&(!o||q.value/q.w>o.value/o.w))o=q;if(o)take(o)}
   if(run._l!==run.loot){run._l=run.loot;K.progress(`Tasche ${K.money(run.loot)}, ${Math.round(run.weight)} von ${run.cap} kg`,run.weight/run.cap)}
   if(!run.full&&run.weight>=run.cap-.6){run.full=true;K.objective('Voll! Raus zum Ausgang.');run.vk?.remove();exitMark()}else if(!run.em&&run.took>0)exitMark()}
 function exitMark(){if(run.em)return;const e=run.pts.exit;run.em=run.in.marker({x:e.x,y:e.y||0,z:e.z,color:'#34c759',label:'Ausgang',blip:'exit',r:1});
   const b=run.pts.backExit;if(b){run.in.marker({x:b.x,y:b.y||0,z:b.z,color:'#34c759',label:'Hinterausgang',blip:'exit',r:.9});run.in.interact({x:b.x,y:b.y||0,z:b.z,r:1.9,label:'Hinten raus',when:()=>run&&run.phase==='loot',fn:()=>K.safe(()=>G.interiors.exit())})}}

 /* ---------------- police inside */
 function wave(){const B=run.B,e=run.pts.exit;let n=0;for(const a of run.cops)if(!a.dead)n++;for(let i=0;i<Math.min(B.wave,B.max-n);i++){const q=safePos(e.x+R.range(-1,1),e.y||0,e.z+R.range(-.6,.6));const a=run.in.actor({kind:'cop',role:B.tier>1?'swat':'cop',faction:'police',x:q.x,y:q.y,z:q.z,yaw:e.yaw||0,health:B.tier>1?130:95,armor:B.tier*25});if(!a)continue;K.arm(a,B.copW[i%2]);a.hostile=true;a.heist=true;a.brain=K.hostile({acc:.28+B.tier*.09,range:13,speed:3.9,see:70});run.cops.push(a)}}
 function police(dt){if(run.resp===null)return;const b=run.resp;run.resp-=dt;if(run.resp>0){if(Math.ceil(b)!==Math.ceil(run.resp))K.timer(Math.ceil(run.resp),'Polizei');return}
   if(!run.arrived){run.arrived=true;K.timer(null);run.wt=0;K.alarm(doorOut(),run.B.stars);K.banner('Polizei vor der Tür','Kämpf dich raus','warn');K.sfx('wanted')}run.wt-=dt;if(run.wt<=0){run.wt=13;wave()}}

 /* ---------------- outside: car + drop-off */
 function outside(){const B=run.B;K.progress(null);K.timer(null);stopGrab();run.siren?.stop?.();for(const q of run.crew)q.brain.o.goal=null;run.in.dispose(true);run.in=null;run.cops.length=0;run.guards.length=0;run.civs.length=0;
   if(run.loot<=0){if(run.alarmed||run.ap==='loud')K.setStars(2);fail('Ohne Beute raus. Peinlich.');return}
   if(run.ap==='loud'||run.alarmed){K.crime('bank_robbery',{pos:doorOut(),witness:true,amount:run.loot});K.setStars(run.arrived?B.stars:Math.max(2,B.stars-1))}else{run.late=G.time+(run.ap==='con'?45:70);K.toast('Niemand hat etwas gemerkt. Noch nicht.','success')}
   const f=run.door,k=K.kerb(f.x,f.z);let car=run.car&&!run.car.wrecked?run.car:null;const drv=run.crew.find(q=>q.c.role==='driver');const s=K.freeSpot(k.x,k.z,2.4,16);
   if(drv){drv.wait=false;drv.a.hidden=false;drv.a.invulnerable=false;if(!car)car=run.car=run.S.vehicle(drv.c.skill>2?'suv':'sedan',s.x,s.z,k.yaw,{owner:'player',mods:{engine:drv.c.skill>2?2:0,armor:drv.c.skill-1}});else K.putVehicle(car,s.x,s.z,k.yaw);if(car)car.locked=false;K.place(drv.a,f.x+1.5,f.z+1);drv.a.brain=drv.brain}
   else if(car&&K.dist(car.pos,f)>60)K.putVehicle(car,s.x,s.z,k.yaw);
   run.carMk?.remove();run.carMk=null;if(car){car.engineOn=true;run.carMk=run.S.marker({x:car.pos.x,z:car.pos.z,color:'#2f8cff',label:'Fluchtwagen',blip:'car',r:1.6})}
   if(drv&&car)run.S.interact({x:car.pos.x,y:car.pos.y,z:car.pos.z,r:3.5,vehicle:true,label:()=>`${drv.c.name} fahren lassen`,when:()=>run&&run.phase==='escape'&&!run.chauf&&G.player.vehicle===car&&K.stopped(car,3)&&!drv.a.dead,fn:()=>chauffeur(drv,car),_follow:car});
   const h=K.building(B.hide)||run.b,hf=K.front(h,3),hq=K.kerb(hf.x,hf.z);run.hide={x:hq.x,z:hq.z};run.S.marker({x:hq.x,z:hq.z,color:'#ffb21a',label:B.hideName,blip:'home',r:5});K.route(run.hide);phase('escape',`Bring die Beute zu ${B.hideName}.`)}
 // seat the crew driver at the wheel and the player beside them
 function chauffeur(drv,car){const P=G.player;run.chauf=true;for(const q of run.crew)if(q.a.vehicle===car)q.a.leaveVehicle({silent:true});P.leaveVehicle({silent:true});drv.a.sitIn(car,0);drv.a.brain=null;P.sitIn(car,1);G.bus.emit('enterVehicle',{vehicle:car,seat:1});let s=2;for(const q of run.crew)if(q!==drv&&!q.a.dead){q.a.sitIn(car,s++);q.brain.o.stay=car}
   const v=17+drv.c.skill*4;K.autopilot(car,K.road(car.pos.x,car.pos.z,run.hide.x,run.hide.z,{off:2.2,vmax:v}),{speed:v,stopAtEnd:true,ghost:6,chauffeur:true});K.sub(`${drv.c.name}: ${drv.c.skill>2?'Festhalten. Und nicht aufs Polster bluten.':'Ich nehm die Abkürzung. Glaub ich.'}`)}
 function takeWheel(c){const P=G.player,q=run.crew.find(q=>q.a===c.driver);run.chauf=false;c.autopilot=null;if(P.vehicle!==c){if(q)q.a.brain=q.brain;for(const x of run.crew)x.brain.o.stay=null;return}K.toast('Übernimm das Steuer und schüttel sie ab.','info');if(q)q.a.leaveVehicle({silent:true});P.leaveVehicle({silent:true});P.sitIn(c,0);G.bus.emit('enterVehicle',{vehicle:c,seat:0});if(q){q.a.sitIn(c,1);q.a.brain=q.brain}for(const x of run.crew)x.brain.o.stay=null}
 function escape(dt){const p=G.player,c=run.car;if(run.late&&G.time>run.late){run.late=0;K.alarm(doorOut(),run.ap==='con'?1:2);K.toast('Der Raub wurde entdeckt. Fahndung läuft.','warn','siren')}
   if(run.carMk&&p.vehicle){run.carMk.remove();run.carMk=null}if(run.chauf&&(p.vehicle!==c||c.autopilot?.done&&K.stars()>0))takeWheel(c);
   if(K.dist(run.hide)<8&&(!p.vehicle||K.stopped(p.vehicle,3))){if(K.stars()>0){if(!run.hot){run.hot=true;K.objective('Mit der Polizei im Schlepptau? Häng sie erst ab.')}}else{pay();return}}
   if(run.hot&&!K.stars()){run.hot=false;K.objective(`Bring die Beute zu ${run.B.hideName}.`)}}

 /* ---------------- end */
 function pay(){const r=run,B=r.B,rec=API.rec(B),gross=Math.round(r.loot),rows=[{label:'Beute',value:gross}];if(r.lost)rows.push({label:'Unterwegs verloren',value:K.money(r.lost)});let left=gross;for(const q of r.crew){if(q.a.dead){rows.push({label:q.c.name+' (ausgefallen)',value:'0 %'});continue}const n=Math.round(gross*q.c.cut/100);left-=n;rows.push({label:`${q.c.name}, ${q.c.cut} %`,value:n,neg:true})}const fee=Math.round(gross*.05);left-=fee;rows.push({label:'Geldwäsche, 5 %',value:fee,neg:true});
   rec.n++;rec.best=Math.max(rec.best,gross);rec.last=K.day();const p=API.prep(B);for(const k in p)delete p[k];K.stat('heists');K.stat('loot',gross);G.state.d.rep+=10*(B.tier+1);G.state.earn(left,'Coup');K.sfx('mission_pass');K.banner('Coup gelungen',K.money(left)+' für dich','pass');cleanup();const e={id:r.id,name:B.name,take:gross,cut:left,approach:r.ap,success:true};H.last=e;G.bus.emit('heistPass',e);G.bus.emit('heistEnd',e);if(!r.o.mission){G.state.save();receipt(G,{title:'Abrechnung',sub:B.name+', '+APPROACH[r.ap].name,rows,total:left,totalLabel:'Dein Anteil',button:'Einstecken'})}}
 function fail(reason='Der Coup ist geplatzt.'){if(!run)return;const r=run;if(r.phase!=='travel')API.rec(r.B).last=K.day()-r.B.cool+1;cleanup();K.sfx('mission_fail');if(!r.o.mission)K.banner('Coup gescheitert',reason,'fail');const e={id:r.id,name:r.B.name,reason,success:false};H.last=e;G.bus.emit('heistFail',e);G.bus.emit('heistEnd',e)}
 function cleanup(){const r=run;mask(false);if(r.car)r.car.autopilot=null;for(const q of r.crew)if(q.a.hidden){K.safe(()=>G.actors.remove(q.a));r.S.forget(q.a)}r.in?.dispose(true);r.S.dispose();if(M.current){const g=M.current;g.game.stop?.();g.ended=true;g.cancelled=true;g.over=0}run=null;H.active=null;K.objective(null);K.progress(null);K.timer(null);K.route(null)}
 function abort(){if(run)fail('Abgeblasen.');else if(prep)prepEnd(false,'Abgeblasen.')}

 /* ============================================================ prep jobs */
 function startPrep(B,kind){if(run||prep||K.busy())return false;const S=K.scope(),b=bOf(B);prep={B,kind,S,t:0};H.active={type:'prep',id:b.id,name:PREP[kind].name,phase:kind};const pr=prep;K.banner(PREP[kind].name,'Vorbereitung: '+B.name,'heist');
   S.on('playerDied',()=>prepEnd(false,'Du bist zu Boden gegangen.'));S.on('busted',()=>prepEnd(false,'Verhaftet.'));
   const hb=K.building(B.hide),hf=K.front(hb,3),drop=K.kerb(hf.x,hf.z),deliver=(txt,test)=>{pr.stage='deliver';pr.txt=txt;pr.mk?.remove();pr.mk=S.marker({x:drop.x,z:drop.z,color:'#ffb21a',label:B.hideName,blip:'home',r:5});K.route(drop);K.objective(txt);pr.test=()=>K.dist(drop)<7.5&&(!G.player.vehicle||K.stopped(G.player.vehicle,3))&&test()};pr.drop=drop;
   if(kind==='cams'){const f=K.front(b,2.6),y=f.yaw,c=Math.cos(y),s=Math.sin(y),hw=b.w/2+3;const P=[[-hw,0],[hw,0],[0,15]].map(([l,d])=>K.freeSpot(f.x+c*l+s*d,f.z-s*l+c*d,.5,8));pr.pts=P;pr.i=0;const next=()=>{pr.mk?.remove();if(pr.i>=P.length){prepEnd(true);return}const q=P[pr.i];pr.hold=0;pr.mk=S.marker({x:q.x,z:q.z,color:'#2f8cff',label:'Beobachtungspunkt',blip:'camera',r:1.5});K.route(q);K.objective(`Bank auskundschaften: Punkt ${pr.i+1} von ${P.length}. Kurz stehen bleiben.`)};pr.tick=dt=>{const q=P[pr.i];if(!q)return;if(K.dist(q)<2.2&&!G.player.vehicle){pr.hold+=dt;K.progress('Kameras notieren',pr.hold/3);if(pr.hold>=3){K.progress(null);K.sfx('ui_buy');K.sub(['„Zwei Kameras vorn. Eine ist Attrappe.“','„Wachwechsel, wenn der Kaffee alle ist.“','„Der Filialleiter nimmt Geburtstage als Code. Natürlich.“'][pr.i],3.5);pr.i++;next()}}else if(pr.hold){pr.hold=0;K.progress(null)}};next()}
   else if(kind==='drill'){const w=G.city.buildings.filter(q=>['warehouse','workshop'].includes(q.kind)&&!q.poi&&(q.district==='hafen'||q.district==='suedpier'));const t=w[R.int(0,w.length-1)],f=K.front(t,3.2),c=K.freeSpot(f.x,f.z,.9,10),y=K.ground(c.x,c.z);const m=K.mesh(K.boxes([[0,.32,0,1.1,.6,.6,'#c93f2c'],[0,.66,0,1.12,.08,.62,'#8d2a1d'],[-.4,.32,.31,.1,.62,.03,'#e6b23c'],[.4,.32,.31,.1,.62,.03,'#e6b23c'],[0,.8,0,.5,.05,.06,'#22252a'],[0,.74,.02,.05,.14,.05,'#22252a']]));m.position.set(c.x,y,c.z);S.object(m);pr.guards=[0,1,2].map(i=>{const q=K.freeSpot(c.x+Math.sin(i*2.1)*3.5,c.z+Math.cos(i*2.1)*3.5,.5,6);const a=S.actor({kind:'gang',role:'gang',faction:'enemy',x:q.x,z:q.z,yaw:i*2,health:80});if(a){K.arm(a,i?'bat':'pistol');a.brain=K.statue()}return a}).filter(Boolean);
     const wake=()=>{if(pr.woke)return;pr.woke=true;for(const a of pr.guards){a.hostile=true;a.brain=K.hostile({acc:.3,speed:5})}K.safe(()=>pr.guards[0]?.say('Finger weg vom Bohrer!'))};S.on('actorHurt',e=>{if(pr.guards.includes(e.actor))wake()});pr.mk=S.marker({x:c.x,z:c.z,color:'#ff3b30',label:'Bohrer',blip:'wrench',r:1.4});K.route(c);K.objective('Hol den Industriebohrer. Er ist bewacht.');pr.at=c;
     pr.tick=()=>{if(!pr.woke&&K.dist(c)<9)wake()};S.interact({x:c.x,y,z:c.z,r:2.2,label:'Bohrer mitnehmen',when:()=>!pr.got,fn:()=>{pr.got=true;wake();m.visible=false;K.sfx('pickup');deliver(`Bring den Bohrer zu ${B.hideName}.`,()=>true)}})}
   else{const car=kind==='car',from=G.city.buildings.filter(q=>q.district===(car?'sonnenberg':'altstadt')),t=from[R.int(0,from.length-1)],k=K.kerb(t.door.x,t.door.z),s=K.freeSpot(k.x,k.z,2.6,18);const v=pr.v=S.vehicle(car?'coupe':'van',s.x,s.z,k.yaw,car?{paint:'#1d4f9c',role:'prep'}:{paint:'#e9e6dc',role:'prep'});if(!v){prepEnd(false,'Das Fahrzeug ist weg.');return false}v.locked=false;
     if(!car){pr.d=S.actor({kind:'npc',role:'worker',x:s.x,z:s.z});if(pr.d){pr.d.sitIn(v,0);const go=()=>{const n=G.city.nodes[R.int(0,G.city.core.nodes.length-1)];K.autopilot(v,K.road(v.pos.x,v.pos.z,n.x,n.z,{off:2.4,vmax:11}),{speed:11,passes:false,ghost:9,onEnd:()=>pr===prep&&!pr.stage&&go()})};go()}}
     pr.mk=S.marker({x:s.x,z:s.z,color:'#ff3b30',label:car?'Sportwagen':'Wäschewagen',blip:'car',r:2});K.route(s);K.objective(car?'Klau den Sportwagen in Sonnenberg.':'Schnapp dir den Lieferwagen der Wäscherei. Er ist auf Tour.');
     pr.tick=dt=>{if(v.wrecked||!G.vehicles.list.includes(v)){prepEnd(false,'Der Wagen ist Schrott.');return}if(!pr.stage){pr.mt=(pr.mt||0)-dt;if(pr.mt<=0){pr.mt=.25;pr.mk.move(v.pos.x,v.pos.z)}if(G.player.vehicle===v){v.autopilot=null;if(car){K.setStars(2);K.toast('Alarmanlage! Die Nachbarn rufen an.','warn','siren')}deliver(`Bring den Wagen zu ${B.hideName}.`,()=>G.player.vehicle===v)}}}}
   return true}
 function prepEnd(ok,reason){const pr=prep;if(!pr)return;prep=null;H.active=null;K.objective(null);K.progress(null);K.route(null);if(pr.v&&G.player.vehicle===pr.v&&ok)K.safe(()=>G.player.exitVehicle({instant:true}));pr.S.dispose();if(ok){API.prep(pr.B)[pr.kind]=true;G.state.d.rep+=2;G.state.earn(400+pr.B.tier*600,'Vorbereitung');K.sfx('mission_pass');K.banner(PREP[pr.kind].done,pr.B.name,'pass');G.state.save()}else K.banner('Vorbereitung gescheitert',reason||'','fail');G.bus.emit('heistPrep',{bank:pr.B.key,kind:pr.kind,ok})}

 function update(dt){if(prep){prep.t+=dt;prep.tick?.(dt);if(prep&&prep.stage==='deliver'){const hot=K.stars()>0;if(prep.hot&&!hot){prep.hot=false;K.objective(prep.txt)}if(prep.test()){if(hot){if(!prep.hot){prep.hot=true;K.objective('Erst die Polizei abhängen.')}}else prepEnd(true)}}}
   if(!run)return;run.t+=dt;run.pt+=dt;if(run.entering&&run.enterT&&G.time>run.enterT){run.entering=false;run.enterT=0}
   // heavy bags slow you down (runs after player.update, before the next actor step)
   if(run.weight>CAP*.5&&!G.player.vehicle&&G.player.wx!==undefined){const k=1-.24*clamp((run.weight/run.cap-.4)/.6);G.player.wx*=k;G.player.wz*=k}
   if(run.phase==='control'||run.phase==='loot'){run.inT+=dt;if(run.warp&&run.inT>.25){run.warp();run.warp=null}people(dt);if(run)police(dt);if(run&&run.phase==='loot')looting(dt)}
   else if(run.phase==='escape')escape(dt);
   if(run)for(const o of G.interact.list.values())if(o._follow){o.x=o._follow.pos.x;o.z=o._follow.pos.z;o.y=o._follow.pos.y}}
 return API}
