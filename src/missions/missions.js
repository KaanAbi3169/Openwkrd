// Story missions: host for mission runs, contact markers, phone calls, checkpoints/retry, rewards, saving.
// API: G.missions = {list, active, start(id,{phase,force}), fail(reason), complete(), retry(fromStart), abort(), status(id), available(), next()}
// Events: missionStart {id,title}, missionPhase {id,phase}, missionPass {id,title,reward}, missionFail {id,title,reason}, unlock {key}
import {STORY,CHAPTERS} from './story/index.js';
import {Run,CANCEL,flat} from './story/run.js';
import {CAST,line} from './story/cast.js';
import {money} from '../core/util.js';

export default function create(G){
  const BY=Object.fromEntries(STORY.map(m=>[m.id,m]));
  const S=()=>G.state.d.missions;
  let run=null,pend=null,contacts=new Map(),scan=0,ring=null,ringT=0,callEl=null,left=[],failWait=null,busy=false,openT=0;
  const done=id=>S().done.includes(id);
  const ready=m=>!done(m.id)&&(m.req||[]).every(done)&&(!m.when||m.when(G));
  const list=STORY.map((m,i)=>({id:m.id,n:i+1,title:m.title,chapter:m.chapter,chapterName:CHAPTERS[m.chapter],giver:m.giver?CAST[m.giver].name:'',desc:m.desc,reward:m.reward,
    get status(){return M.status(m.id)},get done(){return done(m.id)}}));

  const M={list,cast:CAST,chapters:CHAPTERS,active:null,lastFailed:null,contact:null,get run(){return run},
    status:id=>done(id)?'done':run&&run.def.id===id?'active':ready(BY[id])?'available':'locked',
    available:()=>STORY.filter(ready),next:()=>STORY.find(ready)||null,progress:()=>S().done.length/STORY.length,
    start(id,o={}){const def=BY[id];if(!def||run||busy)return false;if(!o.force&&!ready(def))return false;if(G.heists?.active||G.activities?.active)return G.ui.toast?.('Erst die laufende Sache zu Ende bringen.'),false;
      if(failWait)failWait=null;hangup();const c=contacts.get(id);M.contact=c&&c.actor?{id:def.giver,actor:c.actor}:null;if(c){c.actor=null;dropContact(id)}
      for(const k of [...contacts.keys()])dropContact(k);
      run=new Run(G,M,def);if(o.data)run.data=o.data;M.active={id,title:def.title,phase:0};if(G.player.vehicle&&!def.inCar)G.player.exitVehicle?.({instant:true});
      G.bus.emit('missionStart',{id,title:def.title});run.card=[def.title,CHAPTERS[def.chapter],'mission'];if(def.chapter>=3)G.player.armor=Math.max(G.player.armor||0,50);go(o.phase||0);return true},
    get ease(){return run&&eased.k===run.def.id+run.pi?eased.n:0},
    fail(reason='Mission abgebrochen'){if(run)M._failed(run,reason)},
    /** Force success (debug / tests). */
    complete(){if(run)pass(run)},
    abort(){if(!run&&!failWait)return;if(failWait){failWait=null;closeFail();return}const r=run;r.kill();r.cleanup();G.ui.closeDialog?.();G.ui.closeMenu?.();run=null;M.active=null;S().active=null;G.bus.emit('missionFail',{id:r.def.id,title:r.def.title,reason:'Abgebrochen',aborted:true});scan=0},
    retry(fromStart=false){const f=failWait;if(!f)return false;failWait=null;closeFail();run=f.run;M.active={id:run.def.id,title:run.def.title,phase:run.pi};G.ui.fade?.(false,.3);if(G.player.dead)try{G.player.respawn?.({x:run.snap.x,z:run.snap.z})}catch{}
      if(fromStart&&run.first){run.snap=run.first;run.pi=0}run.restore();G.bus.emit('missionStart',{id:run.def.id,title:run.def.title,retry:true});
      // every failed attempt at the same checkpoint makes the next one a little kinder
      const k=run.def.id+run.pi;eased=eased.k===k?{k,n:Math.min(3,eased.n+1)}:{k,n:1};G.player.armor=Math.max(G.player.armor||0,Math.min(100,40*eased.n));go(run.pi);return true},
    _phase(r){M.active.phase=r.pi;if(r.pi===0&&!r.first)r.first=r.snap;S().active={id:r.def.id,phase:r.pi,data:r.snap.data};G.bus.emit('missionPhase',{id:r.def.id,phase:r.pi,name:r.def.phases[r.pi].id});if(r.pi>0&&r.attempts===0)G.state.save?.()},
    _failed(r,reason){if(r!==run||r.dead)return;r.kill();r.cleanup();run=null;M.active=null;M.lastFailed={id:r.def.id,phase:r.pi,reason};G.ui.closeDialog?.();G.ui.closeMenu?.();G.audio?.play?.('mission_fail');G.ui.banner?.('Gescheitert',reason,'fail');G.bus.emit('missionFail',{id:r.def.id,title:r.def.title,reason});
      failWait={run:r,reason,t:0,shown:false}},
    _leave(e){left.push({e,t:G.time+25})},
    leftovers:()=>left.length,flush(){for(const l of left.splice(0))drop(l.e)},
    onStart(mode){ // called by main on new game / continue
      if(run){run.kill();run.cleanup();run=null}M.active=null;failWait=null;closeFail();for(const k of [...contacts.keys()])dropContact(k);hangup();M.flush();scan=0;ringT=8;openT=0;
      if(G.Q.get('nostory'))return;
      if(mode==='new'){if(!G.Q.get('auto')||G.Q.get('story'))pend={id:STORY[0].id,phase:0}}
      else if(S().active&&BY[S().active.id]&&!done(S().active.id)){const a=S().active;S().active=null;pend={id:a.id,phase:a.phase||0,data:a.data,ask:true}}},
    update(dt){
      if(run)run.update(dt);
      if(pend&&!run){openT+=dt;if(openT>.3){const p=pend;pend=null;if(p.ask)resume(p);else M.start(p.id,p)}}
      if(failWait&&!failWait.shown){failWait.t+=dt;const dead=G.player.dead||G.player.dying;if(dead&&failWait.t<9)failWait.t2=0;else{failWait.t2=(failWait.t2||0)+dt;if(failWait.t2>(failWait.t>2.5?.9:1.4)){failWait.shown=true;askRetry()}}}
      if((scan-=dt)<=0){scan=.5;sweep()}
      if(!run&&!failWait&&!pend)phone(dt)},
  };

  let eased={k:'',n:0};
  async function go(i){const r=run;const tok=r.snap&&r.attempts;try{await r.play(i);if(r===run&&!r.dead)pass(r)}catch(e){if(e!==CANCEL){console.error('[missions]',e);G.errors.push('missions: '+(e.stack||e));if(r===run&&!r.dead)M._failed(r,'Etwas ist schiefgelaufen')}}}

  function pass(r){const d=r.def,D=G.state.d,rw={...(d.reward||{}),...(r.data.reward||{})},ex=r.data.extra;if(ex){rw.cash=Math.max(0,(rw.cash||0)+ex.cash);rw.rep=Math.max(0,(rw.rep||0)+ex.rep)}r.kill();r.cleanup(true);run=null;M.active=null;M.lastFailed=null;if(!done(d.id))S().done.push(d.id);S().active=null;
    if(rw.cash)G.state.earn(rw.cash,'Mission');if(rw.rep)D.rep=(D.rep||0)+rw.rep;for(const k of rw.unlock||[]){D.flags['unlock_'+k]=true;G.bus.emit('unlock',{key:k})}for(const [w,n] of rw.weapons||[])try{G.combat.give?.(w,n)}catch{}if(rw.flags)Object.assign(D.flags,rw.flags);
    const sub=[rw.cash?'+'+money(rw.cash):'',rw.rep?'+'+rw.rep+' Respekt':'',rw.note||''].filter(Boolean).join(' · ');
    G.audio?.play?.('mission_pass');G.ui.banner?.('Mission geschafft',sub,'pass');G.bus.emit('missionPass',{id:d.id,title:d.title,reward:rw});G.state.save?.();scan=1.5;ringT=12;d.after?.(G)}

  async function askRetry(){const f=failWait;let id=null;try{id=await G.ui.menu?.({title:'Mission gescheitert',subtitle:f.run.def.title+' – '+f.reason,items:[{id:'cp',label:f.run.pi?'Ab Checkpoint wiederholen':'Nochmal versuchen',icon:'retry'},...(f.run.pi?[{id:'start',label:'Von vorn beginnen',icon:'restart'}]:[]),{id:'quit',label:'Später',sub:'Der Auftrag bleibt offen.',icon:'close'}]})}catch(e){console.warn(e)}
    if(failWait!==f)return;if(id==='cp')M.retry();else if(id==='start')M.retry(true);else{failWait=null;S().active=null;scan=0;ringT=60}}
  const closeFail=()=>{G.ui.closeMenu?.()};
  async function resume(p){busy=true;let y=null;try{y=await G.ui.menu?.({title:'Weiterspielen',subtitle:'Offener Auftrag: '+BY[p.id].title,items:[{id:'go',label:'Mission fortsetzen'},{id:'no',label:'Erst mal frei herumlaufen'}]})}catch{}busy=false;
    if(y==='go'){ // resume in front of the giver / at the player's saved position
      M.start(p.id,{phase:p.phase,data:p.data,force:true})}else scan=0}

  /* ---------- contact markers in the world ---------- */
  const spot=m=>{const r=spot.r||(spot.r=new Run(G,M,STORY[0]));return m.at?m.at(r):r.home(m.giver)};
  function addContact(m){const p=spot(m),c=CAST[m.giver];const lab=()=>(G.police?.stars>0?'Erst die Polizei abhängen':'Mit '+c.name+' reden');const use=()=>{if(G.police?.stars>0){G.ui.toast?.('Mit Blaulicht im Rücken redet hier keiner mit dir.');G.audio?.play?.('ui_error');return}M.start(m.id)};const base={prio:true,x:p.x,z:p.z,r:2.6,fn:use,label:lab,when:()=>!run&&!failWait};
    contacts.set(m.id,{m,p,actor:null,mark:G.ui.marker?.({x:p.x,y:G.collision.groundAt(p.x,p.z),z:p.z,color:c.color,label:c.name+': '+m.title,mission:m.id,blip:c.blip||'flag',edge:true,world:true,r:1.5}),ids:[G.interact.add({...base}),G.interact.add({...base,r:6,vehicle:true})]})}
  function dropContact(id){const c=contacts.get(id);if(!c)return;contacts.delete(id);G.ui.removeMarker?.(c.mark);for(const i of c.ids)G.interact.remove(i);if(c.actor)G.actors.remove(c.actor)}
  function sweep(){const p=G.player?.pos;if(!p)return;
    if(!run&&!failWait&&!pend&&!G.Q.get('nostory')){for(const m of STORY)if(m.giver&&!m.callOnly&&ready(m)&&!contacts.has(m.id)&&![...contacts.values()].some(c=>c.m.giver===m.giver))addContact(m);
      for(const [id,c] of contacts){if(done(id)||!ready(c.m)){dropContact(id);continue}const d=flat(p,c.p),L=CAST[c.m.giver];
        if(d<75&&!c.actor){c.actor=G.actors.spawn({kind:'npc',look:L.look,x:c.p.x,z:c.p.z,yaw:c.p.out??0,health:400,faction:'friend'});Object.assign(c.actor,{invulnerable:true,noVehicleHit:true,_mission:true,_friend:true,_cast:c.m.giver});c.actor.brain={update(a){const q=G.player.pos,e=flat(a.pos,q);a.move(0,0);if(e<7)a.face(Math.atan2(q.x-a.pos.x,q.z-a.pos.z));if(e<5&&!a._hi){a._hi=1;a.play?.('Wave',{loop:false,upper:true})}if(e>14)a._hi=0}}}
        else if(d>95&&c.actor){G.actors.remove(c.actor);c.actor=null}}}
    for(let i=left.length-1;i>=0;i--){const l=left[i],d=flat(l.e.pos,p);if(l.e===G.player.vehicle){l.t=G.time+25;continue}if(d>90||G.time>l.t&&d>45||G.time>l.t+120){left.splice(i,1);drop(l.e)}}}
  function drop(e){try{if(e._isVeh){if(G.vehicles.list.includes(e)&&e!==G.player.vehicle)G.vehicles.remove(e)}else if(G.actors.list.includes(e))G.actors.remove(e)}catch(x){console.warn(x)}}

  /* ---------- phone ---------- */
  function hangup(){if(callEl){callEl.remove();callEl=null}ring=null}
  function phone(dt){if(ring){ring.t-=dt;ring.s-=dt;if(ring.s<=0){ring.s=3.2;G.audio?.play?.('phone')}if(ring.t<=0){hangup();ringT=90}return}
    if(G.paused||G.input.locked||G.interiors?.current||G.player.dead||G.police?.stars>0||G.heists?.active||G.activities?.active)return;ringT-=dt;if(ringT>0)return;
    const m=STORY.find(m=>ready(m)&&m.call&&!G.state.d.flags['called_'+m.id]);if(!m){ringT=5;return}showCall(m)}
  function showCall(m){const c=CAST[m.call.from||m.giver];ring={m,t:22,s:0};const el=callEl=document.createElement('div');el.className='mission-call';el.style.cssText='position:absolute;right:calc(12px + env(safe-area-inset-right));top:calc(64px + env(safe-area-inset-top));width:min(250px,60vw);padding:12px;border-radius:14px;background:var(--panel,rgba(12,13,16,.86));color:var(--ink,#f3efe6);font:14px/1.3 var(--body,system-ui);z-index:30;pointer-events:auto;box-shadow:0 6px 24px rgba(0,0,0,.4)';
    const h=document.createElement('div');h.style.cssText='display:flex;gap:10px;align-items:center;margin-bottom:10px';h.innerHTML=`<span style="font-size:26px;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:${c.color}33">${c.icon}</span><span><b style="font:700 17px var(--disp,system-ui)">${c.name}</b><br><small style="opacity:.75">ruft an …</small></span>`;const r=document.createElement('div');r.style.cssText='display:flex;gap:8px';
    const bt=(t,bg,f)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText=`flex:1;min-height:44px;border:0;border-radius:10px;background:${bg};color:#fff;font:700 14px var(--body,system-ui)`;b.onclick=f;r.append(b)};bt('Annehmen','#1f9d46',()=>answer(m));bt('Später','rgba(255,255,255,.16)',()=>{hangup();G.audio?.play?.('phone_off');ringT=120});el.append(h,r);G.uiRoot.append(el)}
  async function answer(m){hangup();G.audio?.play?.('phone_up');G.state.d.flags['called_'+m.id]=true;const c=m.call;busy=true;try{await Promise.race([Promise.resolve(G.ui.dialog?.(c.lines.map(l=>({...line(l),phone:true})))),new Promise(r=>setTimeout(r,60000))])}catch{}busy=false;if(run||!ready(m))return;
    if(m.callOnly){M.start(m.id);return}const p=spot(m);G.ui.setRoute?.({x:p.x,z:p.z});G.ui.toast?.(CAST[m.giver].name+' ist auf der Karte markiert.')}
  M.answer=()=>ring&&answer(ring.m);M.ringing=()=>ring&&ring.m.id;

  G.bus.on('playerDied',()=>{if(run&&!run.inHeist)M._failed(run,'Du bist draufgegangen')});
  G.bus.on('busted',()=>{if(run&&!run.inHeist)M._failed(run,'Du wurdest verhaftet')});
  return M}
