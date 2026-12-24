// Overlay stack (menus, dialogs, sheets) with input lock, pause handling, keyboard/gamepad focus navigation.
import {el,esc} from './dom.js';import {icon,gunIcon,iconId} from './icons.js';import {money} from '../core/util.js';
export function createScreens(G,ui){
  const stack=[],S={stack,top:()=>stack[stack.length-1]};let pauses=0,wasPaused=false;const snd=n=>{try{G.audio?.play?.(n)}catch{}};ui.snd=snd;
  // open(element,{pause,onBack,kind}) -> {close}. pause:true freezes the world.
  S.open=(node,o={})=>{const s={node,...o,prev:document.activeElement,closed:false};node.classList.add('scr');G.uiRoot.insertBefore(node,ui.fadeEl);stack.push(s);ui.dropTown?.();if(o.lock!==false)G.input.lock();
    if(o.pause){if(!pauses++)wasPaused=G.paused;G.paused=true}document.exitPointerLock&&document.pointerLockElement&&document.exitPointerLock();
    s.close=()=>{if(s.closed)return;s.closed=true;stack.splice(stack.indexOf(s),1);node.remove();if(o.lock!==false)G.input.unlock();if(o.pause&&!--pauses&&!wasPaused)G.paused=false;ui.refresh();s.onClose&&s.onClose()};
    s.back=()=>{if(o.onBack){snd('ui_back');o.onBack()}else if(o.onBack!==null){snd('ui_back');s.close()}};ui.refresh();return s};
  const cand=()=>{const t=S.top();return t?[...t.node.querySelectorAll('button:not([disabled]),input,a[href]')].filter(b=>b.offsetParent!==null&&!b.closest('[inert]')):[]};
  S.nav=(dx,dy)=>{const t=S.top();if(!t)return;G.uiRoot.classList.add('keys');if(t.onNav&&t.onNav(dx,dy))return;const c=cand();if(!c.length)return;const a=document.activeElement;if(!c.includes(a)){(t.node.querySelector('.pri:not([disabled])')||c[0]).focus();return}
    if(dx&&a.type==='range'){a.value=+a.value+dx*(+a.step||1)*2;a.dispatchEvent(new Event('input'));return}
    const r=a.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;let b=null,m=1e9;for(const e of c){if(e===a)continue;const q=e.getBoundingClientRect(),ex=q.x+q.width/2-x,ey=q.y+q.height/2-y,f=ex*dx+ey*dy,s=Math.abs(ex*dy)+Math.abs(ey*dx);if(f<6)continue;const v=f+s*2.2;if(v<m){m=v;b=e}}if(b){b.focus();b.scrollIntoView({block:'nearest',inline:'nearest'})}};
  S.accept=()=>{const t=S.top();if(!t)return;if(t.onAccept&&t.onAccept())return;const a=document.activeElement;if(a&&t.node.contains(a)&&a.click)a.click();else S.nav(0,1)};
  G.uiRoot.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&!b.dataset.q)snd(b.dataset.snd||'ui_tap')},true);

  /* ---- generic pieces ---- */
  const head=(title,back,right)=>el('div.hd',null,back?el('button.sq',{html:icon('back'),onclick:back,'aria-label':'Zurück','data-snd':'ui_back'}):null,el('h2',{textContent:title}),right||null);ui.head=head;
  const btn=(label,fn,o={})=>el('button.btn'+(o.cls?'.'+o.cls:''),{html:(o.icon?icon(o.icon):'')+'<span>'+esc(label)+'</span>',onclick:fn,disabled:!!o.disabled});ui.btn=btn;
  const sheet=(title,body,o={})=>{let s;const n=el('div.dim.cen',{onclick:e=>{if(e.target===n&&o.outside!==false)s.back()}},el('div.sheet'+(o.small?'.small':''),null,el('div.kerb'),head(title,o.noBack?null:()=>s.back()),body));s=S.open(n,o);return s};ui.sheet=sheet;

  ui.confirm=(title,text,o={})=>new Promise(res=>{let s;const end=v=>{s.close();res(v)};s=sheet(title,el('div',null,text?el('div.tx',{textContent:text}):null,el('div.row',null,o.single?null:btn(o.no||'Nein',()=>end(false)),btn(o.yes||(o.single?'Alles klar':'Ja'),()=>end(true),{cls:o.bad?'bad':'pri'}))),{small:true,noBack:true,pause:o.pause,onBack:()=>end(false)})});

  // panel(el,{title,pause,onClose,small}) -> {close}: hosts foreign content in our frame.
  ui.panel=(node,o={})=>{const b=el('div.body.scroll',null,node);if(o.bare){const s=S.open(node,o);return{close:s.close,el:node}}const s=sheet(o.title||'',b,{...o,outside:false});return{close:s.close,el:b}};

  /* ---- shop / choice menu ---- */
  let mem=null; // remembers scroll/focus so that shops can re-open the same menu after a purchase without a jump
  ui.menu=(o)=>new Promise(res=>{
    const all=(o.items||[]).filter(Boolean),text=!o.wide&&!all.some(i=>i.price!=null||i.img),groups=[...new Set(all.map(i=>i.group).filter(Boolean))];
    const again=mem&&mem.title===o.title&&performance.now()-mem.t<1500;let tab=again&&groups.includes(mem.tab)?mem.tab:groups[0]||null,foc=-1,rows=[],items=[],done=false;
    const afford=i=>i.price==null||i.price<=0||G.state.funds()>=i.price;
    const cash=el('span.cashy.num',{textContent:money(G.state.funds())});
    const buy=el('button.btn.pri',{'data-q':1,onclick:()=>choose()});const list=el('div.list.scroll');const tabs=groups.length>1?el('div.tabs'):null;
    const node=el('div.menu'+(text?'.text':'')+(o.wide?'.wide':'')+(again?'.quick':''),{role:'dialog','aria-label':o.title||''},el('div.kerb'),el('div.top',null,head(o.title||'',()=>end(null),text&&!o.cash?null:cash),o.subtitle?el('div.sb',{textContent:o.subtitle}):null),tabs,list,o.footer?el('div.fn',{textContent:o.footer}):null,
      text?null:el('div.ft',null,el('button.btn.nar',{html:icon('back'),onclick:()=>step(-1),'aria-label':'Vorheriges'}),buy,el('button.btn.nar',{html:icon('fwd'),onclick:()=>step(1),'aria-label':'Nächstes'})));
    const wrap=el('div',{style:'pointer-events:none'},node);node.style.pointerEvents='auto';const s=S.open(wrap,{kind:'menu',onBack:()=>end(null),onNav:(dx,dy)=>{const d=dx||dy;if(tabs&&dx&&matchMedia('(orientation:landscape)').matches){const k=groups.indexOf(tab)+dx;if(groups[k]){tab=groups[k];build();return true}return true}step(d);return true},onAccept:()=>{choose();return true}});
    const off=G.bus.on('money',()=>{cash.textContent=money(G.state.funds());rows.forEach((r,i)=>r.querySelector('.pr')?.classList.toggle('no',!afford(items[i])))});
    const end=v=>{if(done)return;done=true;mem={title:o.title,tab,foc,sc:list.scrollTop,sl:list.scrollLeft,t:performance.now()};off();s.close();ui.menuView=null;res(v)};
    const focus=(i,quiet)=>{if(i===foc||!items[i])return;rows[foc]?.classList.remove('foc');foc=i;const it=items[i],r=rows[i];r.classList.add('foc');
      if(!text){const n=it.price;buy.innerHTML=(it.disabled||afford(it)?'':icon('lock'))+'<span>'+esc(it.action||(it.disabled?(it.tag||'Nicht verfügbar'):n>0?(afford(it)?'Kaufen für ':'Zu teuer: ')+money(n):n<0?'Verkaufen für '+money(-n):o.action||'Auswählen'))+'</span>';buy.disabled=!!it.disabled;buy.classList.toggle('poor',!it.disabled&&!afford(it))}
      if(!quiet)r.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});try{o.onFocus&&o.onFocus(it.id,it)}catch(e){console.error('[menu onFocus]',e)}};
    const step=d=>{if(!items.length)return;let k=(foc+d+items.length)%items.length;focus(k)};
    const deny=()=>{snd('ui_error');rows[foc]?.classList.remove('shake');void node.offsetWidth;rows[foc]?.classList.add('shake')};
    const choose=()=>{const it=items[foc];if(!it||it.disabled)return deny();if(!afford(it)){deny();ui.toast('Dafür reicht das Geld nicht.',{icon:'cash',kind:'bad'});return}snd(it.price>0?'ui_buy':'ui_tap');end(it.id)};
    const build=()=>{items=tab?all.filter(i=>!i.group||i.group===tab):all;foc=-1;list.replaceChildren();if(tabs)tabs.replaceChildren(...groups.map(g=>el('button'+(g===tab?'.on':''),{textContent:g,onclick:()=>{tab=g;build()}})));
      const anyIm=items.some(i=>i.img||i.icon);rows=items.map((it,i)=>{const im=anyIm?el('div.im'):null;if(im){if(typeof it.img==='string')im.style.backgroundImage=`url("${it.img}")`;else{im.innerHTML=it.icon?(iconId(it.icon)?icon(it.icon):gunIcon(it.icon)):icon(text?'fwd':'box');if(typeof it.img==='function')ui.lazy(()=>{if(done||!im.isConnected)return;const u=it.img();if(u){im.innerHTML='';im.style.backgroundImage=`url("${u}")`}})}}
        const p=it.price,pr=p!=null||it.tag?el('div.pr.num'+(p>0&&!afford(it)?'.no':p<0?'.gain':''),{html:(p==null?'':p===0?'Gratis':p<0?'+'+money(-p):money(p))+(it.tag?'<em>'+esc(it.tag)+'</em>':'')}):null;
        const r=el('button.it'+(im?'':'.noim')+(it.disabled?'.dis':''),{'data-q':1,onclick:()=>{if(text){foc=i;if(it.disabled)return deny();choose();return}if(foc===i)choose();else{snd('ui_tap');focus(i)}}},im,el('div.la'+(it.sub?'':'.solo'),{textContent:it.label??it.id}),it.sub?el('div.su',{textContent:it.sub}):null,pr);if(text)r.addEventListener('pointerenter',()=>{if(ui.dev==='mouse')focus(i,true)});return r});
      list.append(...rows);if(!items.length)list.append(el('div.empty',{textContent:'Hier gibt es gerade nichts.'}));let f=items.findIndex(i=>i.id===o.selected);if(f<0)f=Math.max(0,items.findIndex(i=>!i.disabled));if(again&&mem.tab===tab&&items[mem.foc])f=mem.foc;focus(f,true);if(again&&mem.tab===tab){list.scrollTop=mem.sc;list.scrollLeft=mem.sl}else rows[f]?.scrollIntoView({block:'nearest',inline:'nearest'})};
    build();const land=innerWidth>innerHeight,b=node.getBoundingClientRect(); // free part of the screen for a 3D preview, 0..1
    ui.menuView=land?{x:b.right/innerWidth,y:0,w:1-b.right/innerWidth,h:1}:{x:0,y:0,w:1,h:1-node.offsetHeight*ui.scale/innerHeight};
  });

  /* ---- dialogue ---- */
  const HUE=['#e0a96d','#8fb4d9','#c9c4b7','#d98f8f','#9fc79a','#b9a2d6','#ffb21a'];
  ui.dialog=(lines,o={})=>new Promise(res=>{lines=(Array.isArray(lines)?lines:[lines]).map(l=>typeof l==='string'?{text:l}:l).filter(l=>l&&l.text);if(!lines.length||ui.autoDialog)return res();
    let i=-1,n=0,t=0,done=false;const po=el('div.po'),wh=el('div.wh'),tx=el('div.tx'),box=el('div.dlg',null,el('div',null,po,wh,tx));
    const node=el('div',{onclick:e=>{if(!e.target.closest('.skip'))next()}},box,el('button.btn.skip',{html:'<span>Überspringen</span>'+icon('fwd'),onclick:()=>end()}));const s=S.open(node,{kind:'dialog',onBack:()=>end(),onAccept:()=>{next();return true},onNav:()=>true});
    const end=()=>{if(done)return;done=true;ui.ticks.delete(tick);s.close();G.bus.emit('dialogEnd',{});res()};
    const show=()=>{const l=lines[i],w=l.who||'';wh.textContent=w;wh.hidden=!w;po.hidden=!w;let h=0;for(const c of w)h=(h*31+c.charCodeAt(0))>>>0;po.style.setProperty('--pc',HUE[h%HUE.length]);po.style.backgroundImage=l.portrait?`url("${l.portrait}")`:'';po.textContent=l.portrait?'':w[0]||'';n=0;t=0;draw();G.bus.emit('dialogLine',{phone:!!l.phone,id:l.id||null,who:w,text:l.text,mood:l.mood||null})};
    const draw=()=>{const s=lines[i].text,k=Math.floor(n);tx.innerHTML=esc(s.slice(0,k))+'<i>'+esc(s.slice(k))+'</i>'};
    const next=()=>{if(n<lines[i].text.length){n=1e4;draw();return}snd('ui_tap');if(++i>=lines.length)return end();show()};
    const tick=dt=>{const L=lines[i].text.length;if(n<L){n+=dt*55;draw()}else if((t+=dt)>2.2+L*.045)next()};i=0;show();ui.ticks.add(tick)});

  /* ---- answers in a conversation: choose([{id,label}]) -> Promise<id>; no way back, one of them has to be picked ---- */
  ui.choose=list=>new Promise(res=>{if(ui.autoDialog)return res(list[0].id);let done=false;const end=id=>{if(done)return;done=true;s.close();ui.closeChoose=null;res(id)};
    const s=S.open(el('div',null,el('div.dlg.ask',null,el('div',{role:'group','aria-label':'Antwort wählen'},...list.map(i=>el('button.btn',{html:'<span>'+esc(i.label)+'</span>',onclick:()=>end(i.id)}))))),{kind:'ask',onBack:null});ui.closeChoose=()=>end(list[0].id);if(ui.dev!=='touch')s.node.querySelector('button').focus()});

  /* ---- timing minigame: stop the needle inside the amber zone. minigame({title,text,rounds,zone(0..1),speed,tries}) -> Promise<bool> ---- */
  ui.minigame=(o={})=>new Promise(res=>{const R=o.rounds||3,Z=o.zone||.2;let r=0,miss=0,p=0,d=1,z=.4,v=o.speed||.9,done=false;const zn=el('div.zn'),nd=el('div.nd'),pp=el('div.pp',null,Array.from({length:R},()=>el('i')));
    const go=el('button.btn.pri',{textContent:o.action||'Jetzt!','data-q':1});const node=el('div.dim.cen',null,el('div.mg',null,el('div.kerb'),el('h2',{textContent:o.title||'Schloss knacken'}),el('p',{textContent:o.text||'Drück, wenn der Zeiger im gelben Feld steht.'}),pp,el('div.trk',null,zn,nd),go));
    const place=()=>{const w=Z*Math.pow(.86,r);z=.08+Math.random()*(.84-w);zn.style.left=z*100+'%';zn.style.width=w*100+'%';zn._w=w};const s=S.open(node,{kind:'minigame',onBack:()=>end(false),onAccept:()=>{hit();return true}});
    const end=k=>{if(done)return;done=true;ui.ticks.delete(tick);s.close();res(k)};const hit=()=>{if(p>=z-.012&&p<=z+zn._w+.012){pp.children[r].classList.add('on');snd('ui_buy');if(++r>=R)return end(true);v*=1.15;place()}else{snd('ui_error');go.classList.remove('shake');void go.offsetWidth;go.classList.add('shake');if(++miss>=(o.tries||3))end(false)}};
    node.addEventListener('pointerdown',e=>{e.preventDefault();hit()});let w=0;const tick=dt=>{p+=d*v*dt;if(p>1){p=1;d=-1}if(p<0){p=0;d=1}w=w||nd.parentNode.clientWidth;nd.style.transform=`translateX(${p*(w-5)}px)`};place();ui.ticks.add(tick)});
  return S}
