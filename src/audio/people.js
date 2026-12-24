// People: speech from the displayed text, cries and breath, footsteps by shoe, ground, pace and wetness, clothes, falls.
//   say(actor,text,secs,{mood})   speak(text,{pos,role,who,mood,phone})   vocal(actor,kind,{vol})   hurt(actor,strength 0..1)   line({id,text,mood})   step(actor,{speed,surface,foot})
import {clamp} from '../core/util.js';
import {speaker,castVoice,personal} from './speakers.js';
const R=Math.random,lv=x=>Math.pow(10,x/20);
/** loudness per mood relative to normal speech (dB) */
const LOUD={neutral:0,calm:-2,friendly:0,happy:1,annoyed:2,angry:5,shout:8,scared:6,sad:-3,whisper:-12,tired:-3,pain:1,threat:1,hurry:2};
const FACE={fear:'scared',sad:'sad',angry:'angry',surprise:'happy',smile:'friendly',focus:'neutral',neutral:'neutral'};
/** mood from the text itself */
export function moodOfText(t){const up=(t.match(/[A-ZÄÖÜ]{4,}/g)||[]).length,ex=(t.match(/!/g)||[]).length;if(/\b(hilfe|mama|nicht schießen|bitte nicht|mörder|polizei\? schnell)\b/i.test(t))return ex||up?'scared':'sad';if(up)return'shout';if(ex>1)return'angry';if(/^(ey|he|hey|halt|weg|raus|stopp?|polizei|stehen|los)\b.*!/i.test(t))return'angry';if(ex)return/\b(danke|schön|moin|hallo|mahlzeit|morgen|frisch|heiße)\b/i.test(t)?'happy':'annoyed';if(/^(moin|hallo|tag|guten|na |n.abend|mahlzeit|danke|bitte)/i.test(t))return'friendly';if(/…/.test(t))return'tired';return'neutral'}
const SHOE_F={casual:'sneaker',adventurer:'boot',punk:'boot',suit:'heel',dress:'heel',soldier:'boot',worker:'boot',beach:'barefoot',swat:'boot'},SHOE_M={casual:'sneaker',hoodie:'sneaker',farmer:'boot',worker:'boot',adventurer:'boot',punk:'boot',suit:'leather',beach:'barefoot',soldier:'boot',swat:'boot'};
const GROUND={asphalt:'asphalt',road:'asphalt',sidewalk:'stone',stone:'stone',rock:'stone',cobble:'stone',grass:'grass',dirt:'dirt',mud:'dirt',forest:'dirt',field:'dirt',gravel:'gravel',sand:'sand',wood:'wood',metal:'metal',tile:'tile',marble:'tile',carpet:'carpet',water:'water',snow:'snow'};
const ROOM=[[/hotel|penthouse|villa|casino|home|flat|apartment|safehouse/,'carpet'],[/bank|hospital|police|burger|restaurant|clothing|museum|lobby|mall|metro|cafe/,'tile'],[/garage|warehouse|workshop|factory|parking/,'asphalt'],[/container|ship|gang/,'metal']];
export function createPeople(G,E,M){
  const P={mode:'synth',active:0,said:0},live=[],recent=[],feet=new WeakMap(),cryT=new WeakMap();let talk=null,run=0,breathT=0,flip=0,tStep=0,idle=20;
  const now=()=>E.now(),posOf=a=>a?.pos,isMe=a=>a&&a===G.player;
  /* ---------- speech ---------- */
  const split=t=>{const out=[];let c='';for(const s of t.split(/(?<=[.!?…])\s+/)){if((c+' '+s).length>70&&c){out.push(c);c=s}else c=c?c+' '+s:s}if(c)out.push(c);return out};
  function utter(text,prof,mood,{actor=null,pos=null,secs=0,vol=1,phone=false,main=false,ref=5}={}){const H={dead:false,parts:[],actor,end:0,main,stop(f=.06){H.dead=true;for(const p of H.parts)p.stop(f)}};if(!E.ready||E.ctx.state!=='running'||E.vol.voice<=0)return H;
    const wait=Math.max(0,(actor&&cryT.get(actor)||0)-now());const pace=secs>0?clamp(text.length/(14.8*prof.rate)/secs,.86,1.22):1,pf={...prof,rate:prof.rate*pace,range:prof.range},pieces=split(text).slice(0,main?12:3),seed=1+(R()*1e6|0),lvl=lv((main?-6:-3.5)+(LOUD[mood]||0))*vol;let at=0;live.push(H);P.said++;const t0=now();
    const next=i=>{if(H.dead||i>=pieces.length){H.end=Math.max(H.end,at);return}const job=E.forge.get({k:'say',spec:{text:pieces[i],prof:pf,mood,seed:seed+i}},main?4:3);
      job.then(r=>{if(H.dead)return;const t=now();if(!i&&t-t0>1.2&&!main){H.end=t;return}if(at<t+.01)at=t+.02+(i?0:wait);const p=actor?posOf(actor):pos;for(const q of r.parts){const s=E.playData(q.data,r.sr,{pos:p,ref:ref*(LOUD[mood]>3?1.8:1),vol:lvl,at:at+q.at,bus:phone?E.phone:main?E.speech:E.people,score:main?14:7.5,echo:.2});H.parts.push(s)}at+=r.dur+.12;H.end=at;next(i+1)},()=>{H.end=now()})};next(0);return H}
  const old=(k,win=.6)=>{const t=now();for(let i=recent.length-1;i>=0;i--)if(t-recent[i].t>win)recent.splice(i,1);if(recent.some(r=>r.k===k))return true;recent.push({k,t});return false};
  /** browser voices are only an option (settings), never the default */
  const browser=(text,prof,vol)=>{const S=globalThis.speechSynthesis;if(!S)return false;const v=S.getVoices().filter(x=>/^de/i.test(x.lang));if(!v.length)return false;const u=new SpeechSynthesisUtterance(text.replace(/[„“…]/g,' '));u.voice=v[(prof.seed||0)%v.length];u.lang='de-DE';u.pitch=clamp((prof.f0||120)/(prof.f0>155?200:115),.5,1.7);u.rate=clamp(prof.rate*1.05,.7,1.4);u.volume=clamp(vol*E.vol.voice*E.vol.sfx);S.cancel();S.speak(u);return true};
  /** somebody in the street says the line shown in the bubble */
  P.say=(a,text,secs=2.6,o={})=>{if(!a||!text||P.mode==='off'||a.dead)return;const p=posOf(a);if(!p)return;const g=E.gainAt(p,5);if(g<.05)return;if(old((a.id??'')+text))return;
    for(const h of [...live])if(h.actor===a&&!h.main)h.stop();const barks=live.filter(h=>!h.main&&!h.dead);if(barks.length>=4){let far=null,m=g;for(const h of barks){const q=E.gainAt(posOf(h.actor)||p,5);if(q<m){m=q;far=h}}if(!far)return;far.stop()}
    const pf=speaker(a);let mood=o.mood||moodOfText(text);if(a.phone||/warteschleife|polizei\?/i.test(text)&&mood==='neutral')mood='hurry';if(P.mode==='browser'&&g>.3&&browser(text,pf,g))return;if(g>.6)E.duckAmb(.6,Math.min(5,text.length*.07));return utter(text,pf,mood,{actor:a,secs:secs*.9,vol:o.vol??1})};
  P.speak=(text,o={})=>{if(!text||P.mode==='off')return;const a=o.actor;if(old((a?.id??'')+text))return;const pf=o.who&&castVoice(o.who)||(a?speaker(a):castVoice(o.role)||personal(o.role||text,o.sex||'m'));return utter(text,pf,o.mood||moodOfText(text),{actor:a,pos:o.pos,vol:o.vol??1,phone:!!o.phone,secs:o.secs})};
  /** story line (dialogue screen or subtitle): in front of everything, music and city step back */
  P.line=(q,o={})=>{if(q&&q.text&&old('line'+q.text,2.5))return;P.hush();if(!q||!q.text||P.mode==='off')return;const pf=castVoice(q.id)||personal(q.who||q.id||'x',o.sex||(/frau|oma|tante|kundin|donna|schwester/i.test(q.who||'')?'f':'m')),mood=FACE[q.mood]||q.mood&&LOUD[q.mood]!==undefined&&q.mood||moodOfText(q.text),secs=o.secs||q.text.length*.062;E.duck(.42,secs+.3);E.duckAmb(.6,secs+.3);if(P.mode==='browser'&&browser(q.text,pf,1)){talk={stop(){speechSynthesis.cancel()},end:0};return}talk=utter(q.text,pf,mood,{main:true,secs,phone:!!o.phone});return talk};
  P.hush=()=>{if(talk){talk.stop();talk=null}};
  /* ---------- cries, breath ---------- */
  /** kind: see LIB in voice.js */
  P.vocal=(a,kind,o={})=>{if(!a||P.mode==='off'&&!/scream|pain|die|effort|breath|hit/.test(kind))return;const p=isMe(a)?null:posOf(a),ref={scream:16,fall:16,pain_big:9,die:7,startled:7,laugh:6,cough:6}[kind]||5;if(p&&E.gainAt(p,ref)<.03||!E.ready||E.ctx.state!=='running')return;const grp=/hit|pain|die/.test(kind)?'ouch':kind;if(kind!=='die'&&old('v'+(a.id??'me')+grp,o.cd??.45))return;cryT.set(a,now()+.45);const pf=speaker(a),t=now();for(const h of live)if(h.actor===a&&!h.main)h.stop(.03);
    E.forge.get({k:'say',spec:{vocal:kind,v:R()*6|0,prof:pf}},3).then(r=>{if(now()-t<(kind==='breath'?1:.35))E.playData(r.data,r.sr,{pos:p,ref,vol:r.gain*(o.vol??1),bus:E.people,score:/scream|fall|big/.test(kind)?9:6,echo:.25,rate:.97+.06*R()})},()=>{})};
  P.hurt=(a,k=.4)=>P.vocal(a,k>.6?'pain_big':k>.22?'pain':'hit',{vol:.75+.4*k});
  /* ---------- steps ---------- */
  P.ground=p=>{const I=G.interiors?.current;if(I){const k=I.kind||I.building?.kind||'';for(const [re,s] of ROOM)if(re.test(k))return s;return'wood'}if(M.onBridge&&(p.y||0)>2&&p===G.player?.pos&&/dirt|water/.test(G.terrain?.surface?.(p.x,p.z)||''))return'metal';return GROUND[G.terrain?.surface?.(p.x,p.z)]||(G.city?.districtAt?.(p.x,p.z)==='strand'?'sand':'asphalt')};
  P.shoe=a=>{const l=a?.look||{};return(l.sex==='f'?SHOE_F:SHOE_M)[l.Feet]||'sneaker'};
  P.step=(a,{speed,surface,vol=1}={})=>{const p=a?.pos||E.L,me=isMe(a),sp=speed??a?.speed??1.5,f=feet.get(a||P)||{n:0};f.n^=1;if(a)feet.set(a,f);const g=surface||P.ground(p),shoe=P.shoe(a),wet=!G.interiors?.current&&(G.sky?.wet||0)>.35&&/asphalt|stone|wood|metal/.test(g),run=clamp((sp-1.2)/5),pos=me?null:p,side=me?(f.n?.1:-.1):0;
    const v=vol*(.62+.75*run)*(a?.crouch?.3:1),rate=(f.n?1.025:.975)*(1.03-.1*run)*(a?.look?.scale?1/Math.sqrt(a.look.scale):1),o={pos,pan:side,rate};E.play('st_'+g,{...o,vol:v,v:(R()*4|0)*2+f.n,wait:.06});if(!/grass|sand|water|snow|carpet/.test(g))E.play('sh_'+shoe,{...o,vol:v,wait:.06});if(wet)E.play('st_wet',{...o,vol:v*.75,wait:.06});
    if(me){if(run>.5||R()<.4)E.play(run>.5?'cloth_fast':'cloth',{vol:.5+.4*run,delay:.03+.05*R(),wait:.05});if(run>.4&&a.weapon&&a.weapon!=='fists')E.play('gear',{vol:.6,delay:.06,wait:.05})}};
  function steps(dt){const L=E.L,near=[];for(const a of G.actors?.list||[]){if(!a||a===G.player||a.vehicle||a.dead||a.isDown||a.hidden||a.swimming||!a.pos)continue;const s=Math.abs(a.speed||0);if(s<.5)continue;const d=(a.pos.x-L.x)**2+(a.pos.z-L.z)**2+(a.pos.y-L.y+1.5)**2;if(d<(s>3.5?400:196))near.push([d,a,s])}
    near.sort((x,y)=>x[0]-y[0]);for(let i=0;i<Math.min(6,near.length);i++){const [,a,s]=near[i],f=feet.get(a)||{n:0,q:R()};f.q=(f.q||0)+s*dt/(.42+.21*s);if(f.q>=1){f.q%=1;feet.set(a,f);P.step(a,{speed:s,vol:.95})}else feet.set(a,f)}}
  /* ---------- frame ---------- */
  P.update=dt=>{const t=now();for(let i=live.length-1;i>=0;i--){const h=live[i];if(h.dead||h.end&&t>h.end+.2){live.splice(i,1);continue}if(h.actor&&!h.main){const p=posOf(h.actor);if(h.actor.dead||h.actor.removed)h.stop(.05);else if(p&&(flip+i)%3===0)for(const s of h.parts)s.move?.(p)}}flip++;P.active=live.length;
    if((tStep+=dt)>.045){steps(tStep);tStep=0}
    // the player gets out of breath
    const a=G.player;if(a&&!a.vehicle&&!a.dead){const s=a.speed||0;run=clamp(run+(s>5?dt/7:s>3?dt/40:-dt/6));if((breathT-=dt)<0&&run>.45){breathT=2.6-1*run;P.vocal(a,'breath',{vol:.35+.7*run,cd:.2})}}
    // quiet life around: a cough, a laugh, clearing the throat
    if((idle-=dt)<0){idle=9+18*R();const l=(G.actors?.list||[]).filter(q=>q!==G.player&&!q.dead&&!q.vehicle&&!q.isDown&&q.kind==='ped'&&Math.hypot(q.pos.x-E.L.x,q.pos.z-E.L.z)<16);if(l.length)P.vocal(l[R()*l.length|0],['cough','laugh','laugh','sigh','whistle'][R()*5|0],{vol:.7})}};
  /* ---------- events ---------- */
  const on=(e,f)=>G.bus.on(e,d=>{try{f(d||{})}catch(x){console.warn('[audio]',e,x)}});
  on('actorHurt',({actor:a,amount=5,type})=>{if(!a||a.dead||a.health<=0)return;if(type==='drown')return P.vocal(a,'cough',{cd:1.4});if(type==='fire')return P.vocal(a,'pain_big',{cd:1.3});P.hurt(a,clamp(amount/45+(type==='bullet'?.25:0)))});
  on('actorDied',({actor:a})=>{if(a)P.vocal(a,R()<.7?'die':'pain_big',{cd:.1})});
  on('actorBump',({b,speed=1})=>{if(b&&speed>2)P.vocal(b,speed>4.5?'startled':'hit',{vol:.8})});
  on('actorLand',({actor:a,speed=0})=>{if(!a)return;const pos=isMe(a)?null:a.pos;if(speed>8)E.play('bodyfall',{pos,vol:clamp(speed/13)});if(speed>7&&!a.dead)P.vocal(a,speed>11?'pain_big':'effort')});
  on('dialogLine',q=>{P.dialog=true;P.line(q,{phone:q.phone})});on('dialogEnd',()=>{P.dialog=false;P.hush()});
  P.live=live;return P}
