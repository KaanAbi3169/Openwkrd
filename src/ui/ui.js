// UI module: HUD, touch/mouse/gamepad controls, map, phone, menus, dialogue, title. API: docs/CONTRACT.md "ui", plus
//   sms(from,text) · pause() · settings() · photo() · openMap() · district(name) · minigame(opts)->bool · closeMenu() · closeDialog()
//   menuView {x,y,w,h} (0..1, screen part left free by an open menu) · busy (an overlay is open) · dev 'touch'|'mouse'|'pad' · icon(name) · autoDialog
import {el,K,S} from './dom.js';import {injectStyle} from './style.js';import {icon,gunIcon} from './icons.js';import {createScreens} from './screens.js';import {createControls} from './controls.js';import {createMap} from './map.js';import {createHud} from './hud.js';import {createPhone} from './phone.js';import {createTitle} from './title.js';import {createPads} from './pads.js';import {createSaves} from './saves.js';
export default function create(G){
  injectStyle();const root=G.uiRoot,Q=G.Q;const ui={busy:false,dev:matchMedia('(pointer:coarse)').matches||('ontouchstart'in window)?'touch':'mouse',ticks:new Set(),icon,gunIcon,menuView:null,autoDialog:!!Q.get('autodialog')};
  const lazyQ=[];ui.lazy=f=>lazyQ.push(f);const waits=new Set();
  // resolves after secs of game OR real time, whichever comes first (works in headless tests too)
  ui.wait=secs=>new Promise(r=>{const w={t:secs,f:()=>{if(waits.delete(w)){clearTimeout(w.i);r()}}};waits.add(w);w.i=setTimeout(w.f,secs*1000)});
  ui.fadeEl=el('div.layer#fade');root.append(ui.fadeEl);const ban=el('div.layer#ban',{hidden:true});root.append(ban);
  const scr=ui.scr=createScreens(G,ui);const map=ui.map=createMap(G,ui);const hud=ui.hud=createHud(G,ui,map);const ctl=ui.controls=createControls(G,ui);const phone=createPhone(G,ui);const title=createTitle(G,ui);createPads(G,ui);createSaves(G,ui);
  root.insertBefore(ctl.el,ui.fadeEl);root.insertBefore(hud.el,ui.fadeEl);root.insertBefore(hud.wheel,ui.fadeEl);K(ctl.el,'off',true);K(hud.el,'off',true);
  ui.setDev=d=>{if(d===ui.dev&&ui._d)return;ui._d=1;ui.dev=d;root.classList.toggle('mouse',d!=='touch');if(d!=='touch')ctl.releaseAll();ui.rescale?.()};ui.setDev(ui.dev);
  // interface scale for mouse, keyboard and gamepad (1 = phone size)
  ui.rescale=()=>{ui.scale=ui.dev==='touch'?1:Math.max(1,Math.min(3,innerHeight/720,innerWidth/1180)*(G.state.d.settings.uiSize||1));root.style.setProperty('--uz',ui.scale.toFixed(3));root.style.setProperty('--tx',ui.dev==='touch'?G.state.d.settings.textSize||1:1);map.resize()};ui.rescale();
  ui.refresh=()=>{const b=scr.stack.length>0;if(b&&!ui.busy)ctl.releaseAll();ui.busy=b};
  addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&!Q.get('forcetouch')){if(ui.dev!=='mouse')ui.setDev('mouse')}else if(e.pointerType!=='mouse')ui.setDev('touch');try{G.audio?.unlock?.()}catch{}root.classList.remove('keys')},true);
  addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName||'')&&e.target.type!=='range')return;try{G.audio?.unlock?.()}catch{}const t=scr.top(),c=e.code;
    if(t){const A={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]}[c];if(A){if(e.target.type==='range'&&A[0])return;e.preventDefault();scr.nav(...A)}else if(c==='Enter'||c==='Space'){e.preventDefault();if(!e.repeat)scr.accept()}else if(c==='Escape'||c==='Tab'&&t.kind==='phone'||c==='KeyM'&&t.kind==='map'){e.preventDefault();if(e.repeat)return;c==='Tab'?t.close():t.back()}else if(c==='Tab')e.preventDefault();return}
    if(!G.started||e.repeat)return;if(/^(Arrow|Key|Shift|Space)/.test(c)&&ui.dev==='touch')ui.setDev('mouse');if(c==='Escape')ui.pause();else if(c==='KeyM')ui.openMap();else if(c==='Tab'){e.preventDefault();ui.openPhone()}else if(/^Digit[1-9]$/.test(c)){const o=Object.keys(G.combat?.weapons||{}).filter(w=>G.state.d.weapons[w]),w=o[+c[5]-1];if(w)G.combat.equip?.(G.player,w)}});

  ui.fade=(black,secs=.4)=>{const f=ui.fadeEl;f.style.transitionDuration=secs+'s';void f.offsetWidth;f.style.opacity=black?1:0;return ui.wait(secs+.03)};
  ui.marker=o=>map.add(o);ui.updateMarker=map.update;ui.removeMarker=map.remove;ui.setRoute=map.setRoute;
  ui.openMap=()=>{if(G.input.locked&&!ui.busy)return;map.openFull()};ui.openPhone=p=>{if(G.input.locked&&!ui.busy)return;phone.open(p)};ui.closePhone=phone.close;
  ui.closeDialog=()=>{for(const s of [...scr.stack])if(s.kind==='dialog')s.back()};ui.closeMenu=()=>{for(const s of [...scr.stack])if(s.kind==='menu')s.back()};

  /* ---- banners ---- */
  const BK={pass:['#ffb21a','#ffb21a','#14120c',4],fail:['#ff6a5e','#d42a20','#f3efe6',3.6],wasted:['#ff6a5e','#d42a20','#f3efe6',4],busted:['#7fb2ff','#2458b8','#f3efe6',4],rank:['#ffb21a','#c9c4b7','#ffb21a',3.6],mission:['#f3efe6','#c9c4b7','#6d6a62',3],warn:['#ffb21a','#ffb21a','#14120c',3]};
  const kindOf=(t,k)=>/erledigt/i.test(t)?'wasted':/verhaftet/i.test(t)?'busted':{good:'pass',success:'pass',ok:'pass',dead:'wasted',bad:'fail',error:'fail',heist:'warn',info:'mission'}[k]||(BK[k]?k:'mission');
  const bq=[];let bt=0,town=false;const recent={};const nextB=()=>{const b=bq.shift();town=!!(b&&b.town);if(!b){ban.hidden=true;return}ban.className='layer';ban.replaceChildren(b.node);ban.hidden=false;bt=b.t;b.snd&&ui.snd(b.snd)};
  const push=b=>{if(bq.length>3)bq.shift();bq.push(b);if(bt<=0)nextB();else if(b.urgent){bt=0;bq.splice(bq.indexOf(b),1);bq.unshift(b);nextB()}};
  ui.banner=(t,sub,kind)=>{const k=kindOf(String(t),kind),n=performance.now();if(recent[k]&&recent[k][0]===t&&n-recent[k][1]<1500)return;recent[k]=[t,n];const [c,a,b,s]=BK[k];const tape=()=>el('div.tape',{style:`--t1:${a};--t2:${b}`});push({t:s,urgent:k==='wasted'||k==='busted',node:el('div.bb',{style:`padding:0;--bc:${c}`},tape(),el('div',{style:'padding:12px 20px 14px'},el('h1',{textContent:t}),sub?el('p',{textContent:sub}):null),tape())})};
  ui.dropTown=()=>{if(bt>0&&town){bt=0;nextB()}};
  /* returns false while another banner is on screen; the HUD asks again */
  ui.district=n=>{if(!n)return true;if(bt>0||scr.stack.length||root.classList.contains('cine')||ui.hudBusy())return false;push({t:2.4,town:true,node:el('div.town',null,el('b',{textContent:n}),el('span',{textContent:'Port Varro'}))});return true};
  const soon=(k,f)=>ui.wait(.12).then(()=>{if(!recent[k]||performance.now()-recent[k][1]>4000)f()});
  G.bus.on('playerDied',()=>soon('wasted',()=>ui.banner('ERLEDIGT','Port Varro vergisst schnell.','wasted')));G.bus.on('busted',()=>soon('busted',()=>ui.banner('VERHAFTET','Alles, was du sagst, wird teuer.','busted')));
  G.bus.on('rank',e=>{ui.banner(e.rank,'Neuer Rang','rank');ui.snd('mission_pass')});
  G.bus.on('missionPass',e=>soon('pass',()=>ui.banner('Mission geschafft',e&&e.title,'pass')));
  for(const e of ['playerDied','busted'])G.bus.on(e,()=>{phone.close();map.full.open&&map.full.close();ui.wheel.close()});
  G.bus.on('loaded',()=>title.merge());G.bus.on('beforeSave',d=>{d.savedAt=Date.now()});

  /* ---- rotate suggestion ---- */
  let rot=null,rotNo=false;const rotCheck=()=>{const p=innerWidth<innerHeight&&ui.dev==='touch'&&!rotNo&&!Q.get('auto');if(p&&!rot){rot=el('div#rot',{html:icon('rotate')+'<span>Quer gehalten siehst du mehr von der Stadt.</span>'},el('button',{html:icon('x'),'aria-label':'Ausblenden',onclick:()=>{rotNo=true;rotCheck()}}));root.append(rot)}else if(!p&&rot){rot.remove();rot=null}};
  addEventListener('resize',()=>{ui.rescale();rotCheck()});

  let saveT=150;const autosave=()=>{if(!G.started||Q.get('auto')||G.missions?.active||G.heists?.active||G.activities?.active||G.player?.dead||G.police?.stars>0||G.interiors?.current)return false;return G.state.save()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){autosave();if(G.started&&!ui.busy&&!Q.get('auto'))ui.pause()}});
  Object.assign(ui,{titleSet:title.set,init(){title.merge();title.apply();rotCheck();if(!Q.get('auto'))title.title()},
    onStart(mode){title.merge();title.apply();hud.reset();map.setWaypoint(null);title.resetTips();if(mode==='new'&&!G.state.d.flags.sms)G.state.d.flags.sms=[{f:'Oma',t:'Der Schlüssel liegt unterm Blumentopf. Im Kühlschrank ist noch Suppe. Und such dir endlich was Anständiges, oder wenigstens was Einträgliches.',d:1,h:8}];hud.badge(phone.unread())},
    update(dt){hud.update(dt);title.tips(dt);if((saveT-=dt)<0){saveT=150;autosave()}},
    always(dt){const rd=dt/(G.timeScale||1);for(const w of [...waits])if((w.t-=rd)<=0)w.f();if(lazyQ.length)try{lazyQ.shift()()}catch(e){console.warn('[ui.lazy]',e)}for(const f of ui.ticks)f(rd);ctl.always(rd);hud.always(rd);if(bt>0){bt-=rd;if(bt<.35)ban.classList.add('gone');if(bt<=0){bt=0;nextB()}}
      if(!G.started){title.fly(rd);return}const cine=root.classList.contains('cine'),cut=cine||G.camera?.mode==='cut',free=!ui.busy&&!cut;const hide=scr.stack.some(s=>['photo','map','pause','menu','dialog','ask'].includes(s.kind))||cut||G.player?.dead||map.full.open;
      const showH=!hide,photo=scr.stack.some(s=>s.kind==='photo');for(const c of hud.bits)K(c,'hideme',!showH);K(hud.toasts,'hideme',photo);{const mv=ui.menuView;K(hud.toasts,'mn',!!mv);K(hud.toasts,'scrn',!mv&&scr.stack.length>0);if(mv)S(hud.toasts,'--mx',mv.x.toFixed(3))}K(hud.el,'off',false);
      const on=free&&!G.input.locked&&ui.dev==='touch'&&!G.player?.dead&&!G.paused;ctl.show(on);if(!ui.busy&&!G.paused)ctl.update(rd);if(map.full.draw)map.full.draw()}});
  return ui}
