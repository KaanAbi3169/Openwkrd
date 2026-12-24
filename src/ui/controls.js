// Touch, mouse and gamepad -> G.input. Every touch pointer is tracked by id on window level, so nothing can get stuck.
import {el,K,H,S} from './dom.js';import {icon,gunIcon} from './icons.js';
// id:[x,y,size] = centre distance from the action-side/bottom edge, in px at scale 1
const FOOT={fire:[96,112,82],jump:[40,40,58],crouch:[112,33,50],sprint:[176,42,52],aim:[38,172,56],reload:[178,110,48],weapon:[140,190,56],enter:[66,227,56]};
const CAR={gas:[56,66,90],brake:[152,50,70],handbrake:[140,130,54],nitro:[50,154,54],fire:[204,112,54],horn:[212,42,46],exit:[36,218,54],siren:[104,194,48],radio:[158,194,46],view:[210,194,46]};
const HELI={up:[56,66,86],down:[150,50,70],fire:[136,128,58],exit:[36,218,54],radio:[104,194,46]};
const MAP={exit:'enter',up:'jump',down:'crouch'};   // UI button -> input button (helicopter lift = jump/crouch)
const IC={fire:'fist',jump:'jump',crouch:'crouch',sprint:'run',aim:'aim',reload:'reload',weapon:'fist',enter:'car',gas:'gas',brake:'brake',handbrake:'park',nitro:'nitro',horn:'horn',exit:'exit',siren:'siren',radio:'radio',view:'camera',up:'up',down:'down',left:'left',right:'right'};
const NAME={fire:'Angriff',jump:'Springen',crouch:'Ducken',sprint:'Sprinten',aim:'Zielen',reload:'Nachladen',weapon:'Waffe wechseln, halten für Auswahl',enter:'Einsteigen',gas:'Gas',brake:'Bremse',handbrake:'Handbremse',nitro:'Nitro',horn:'Hupe',exit:'Aussteigen',siren:'Sirene',radio:'Radio',view:'Kamera wechseln',up:'Steigen',down:'Sinken',left:'Links lenken',right:'Rechts lenken'};
export {IC as PAD_ICON,NAME as PAD_NAME};
export function createControls(G,ui){
  const I=G.input,L=el('div.layer#ctl'),B={},P=new Map();const cfg=()=>G.state.d.settings;let mode='',visible=false,held={},steerL=0,steerR=0,aimOn=false,runLock=false,sprintOn=false;
  const stick=el('div#stick',{html:`<div class="ring"></div><div class="lk">${icon('lock')}</div><div class="nub"></div>`}),nub=stick.lastChild;L.append(stick);
  for(const k in IC){B[k]=el('div.b',{html:icon(IC[k]),'data-b':k,role:'button','aria-label':NAME[k]});if(k==='fire')B[k].classList.add('fire');if(k==='gas'||k==='up')B[k].classList.add('go');if(k==='brake')B[k].classList.add('stop');L.append(B[k])}
  const C={el:L,buttons:B,mode:()=>mode};
  const down=b=>{held[b]=(held[b]||0)+1;if(held[b]===1)I.down(b)},up=b=>{if(!held[b])return;if(--held[b]===0)I.up(b)};
  const buzz=()=>{if(cfg().haptic!==false)try{navigator.vibrate&&navigator.vibrate(8)}catch{}};
  const scale=()=>(cfg().btnSize||1)*(innerWidth<innerHeight?Math.min(1,innerWidth/420):Math.min(1,innerHeight/372));
  const lefty=()=>!!cfg().lefty;
  let sx=0,sy=0; // stick rest position
  /* Placement. Own positions live in settings.pads[mode, +'P' for upright][button] = [x, y, size]: shift in layout px away from the action side / the bottom, and a size factor. */
  const TAB={foot:FOOT,car:CAR,heli:HELI},probe=el('div',{style:'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'});G.uiRoot.append(probe);
  C.padKey=md=>md+(innerWidth<innerHeight?'P':'');
  /** every control of a mode as {x,y,d} = centre and diameter in px, plus k (scale), ax/ay (px per unit of the stored shift) */
  C.spots=(md,pads=cfg().pads?.[C.padKey(md)]||{})=>{const cs=getComputedStyle(probe),px=n=>parseFloat(cs['padding'+n])||0,W=G.uiRoot.clientWidth||innerWidth,H=G.uiRoot.clientHeight||innerHeight,k=scale(),left=lefty(),port=innerWidth<innerHeight,o={};
    const put=(id,cx,cy,d,mir)=>{const q=pads[id]||[0,0,1],flip=mir?!left:left;d=id==='stick'?d:Math.max(44,Math.round(d*(q[2]||1)));const ax=flip?1:-1,r=d/2+2;o[id]={id,d,k,ax:ax*k,ay:-k,x:Math.min(W-r,Math.max(r,(flip?cx:W-cx)+ax*k*q[0])),y:Math.min(H-r,Math.max(r,H-cy-k*q[1]))}};
    const m=Math.max(6,px(left?'Left':'Right')),mb=Math.max(6,px('Bottom')),T=TAB[md];for(const id in T)put(id,m+T[id][0]*k,mb+T[id][1]*k,Math.max(44,Math.round(T[id][2]*k)));
    if(md==='car'&&cfg().steer!=='stick'){const d=Math.round((port?70:78)*k),mo=Math.max(10,px(left?'Right':'Left'));['left','right'].forEach((id,i)=>put(id,mo+(left?1-i:i)*(d+10)+d/2,Math.max(14,px('Bottom'))+14+d/2,d,true))}else put('stick',96,port?104:92,116,true);return o};
  C.layout=()=>{const q=C.spots(mode||'foot');for(const id in q){const s=q[id];if(id==='stick'){sx=s.x;sy=s.y;continue}const e=B[id].style;e.width=e.height=s.d+'px';e.left=Math.round(s.x-s.d/2)+'px';e.top=Math.round(s.y-s.d/2)+'px'}
    G.uiRoot.classList.toggle('lefty',lefty()&&ui.dev==='touch');S(L,'--op',cfg().btnOpacity??.85);home()};
  const home=()=>{stick.style.transform=`translate(${sx}px,${sy}px)`;nub.style.transform='';stick.style.opacity=.6};
  const steer=()=>{I.touchSteer=steerR-steerL};
  const setSprint=v=>{if(v===sprintOn)return;sprintOn=v;v?down('sprint'):up('sprint');K(stick,'run',v);K(B.sprint,'on',v)};
  C.setAim=v=>{if(v===aimOn)return;aimOn=v;v?down('aim'):up('aim');K(B.aim,'on',v)};
  const moveStick=(p,x,y)=>{let dx=x-p.x0,dy=y-p.y0;const R=52,l=Math.hypot(dx,dy);if(l>R*1.35&&!p.far){/* floating base follows a runaway thumb sideways, not upwards */if(dy>-R){p.x0+=dx*(1-R*1.35/l);p.y0+=dy*(1-R*1.35/l);dx=x-p.x0;dy=y-p.y0}}
    const m=Math.min(1,l/R),a=Math.atan2(dx,-dy),q=l>5?Math.max(.12,m):0;if(mode==='foot'||mode==='heli'||cfg().steer==='stick'){I.touchMove=I.touchMove||{x:0,y:0};I.touchMove.x=Math.sin(a)*q;I.touchMove.y=Math.cos(a)*q}if(mode!=='foot')I.touchSteer=Math.sin(a)*q;if(mode==='heli'){const f=Math.cos(a)*q;tilt(f>.3?1:f<-.3?-1:0)}
    if(mode==='foot'){if(l>R*1.18&&dy<0)setSprint(true);else if(!p.btnSprint&&l<R*.95)setSprint(false);p.lock=dy<-R*1.75&&Math.abs(dx)<R*1.3;K(stick,'lock',p.lock)}
    const c=Math.min(l,R);stick.style.transform=`translate(${p.x0}px,${p.y0}px)`;nub.style.transform=`translate(${Math.sin(a)*c}px,${-Math.cos(a)*c}px)`};
  let tl=0;const tilt=t=>{if(t===tl)return;if(tl)up(tl>0?'gas':'brake');tl=t;if(t)down(t>0?'gas':'brake')};
  const endStick=p=>{if(p.lock&&mode==='foot'){runLock=true;K(stick,'lock',true);home();nub.style.transform='translate(0,-52px)';stick.style.opacity=1;I.touchMove={x:0,y:1};return}stopStick()};
  const stopStick=()=>{tilt(0);runLock=false;K(stick,'lock',false);setSprint(false);I.touchMove=null;if(mode!=='foot')I.touchSteer=null;home()};
  const press=(b,p)=>{buzz();K(B[b],'dn',true);p.b=b;
    if(b==='left'){steerL=1;steer()}else if(b==='right'){steerR=1;steer()}
    else if(b==='aim')C.setAim(!aimOn);else if(b==='sprint'){setSprint(!sprintOn);const s=[...P.values()].find(q=>q.k==='stick');if(s)s.btnSprint=sprintOn}
    else if(b==='weapon'){p.t=setTimeout(()=>{p.wheel=true;ui.wheel.open(p.x,p.y)},260)}
    else down(MAP[b]||b)};
  const release=p=>{const b=p.b;K(B[b],'dn',false);if(b==='left'){steerL=0;steer()}else if(b==='right'){steerR=0;steer()}else if(b==='aim'||b==='sprint'){}else if(b==='weapon'){clearTimeout(p.t);if(p.wheel)ui.wheel.release();else if(!p.dead)I.tap('next')}else up(MAP[b]||b)};
  const onDown=e=>{if(!visible||P.has(e.pointerId))return;e.preventDefault();I.lastDevice='touch';const t=e.target.closest&&e.target.closest('[data-b]');const p={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,k:'look'};
    if(t){p.k='btn';press(t.dataset.b,p)}
    else{const left=lefty()?e.clientX>innerWidth*.6:e.clientX<innerWidth*.4,low=e.clientY>innerHeight*.36;const useStick=mode!=='car'||cfg().steer==='stick';if((left&&low||Math.hypot(e.clientX-sx,e.clientY-sy)<76)&&useStick&&![...P.values()].some(q=>q.k==='stick')){if(runLock)stopStick();p.k='stick';const m=60;p.x0=Math.max(m,Math.min(innerWidth-m,p.x0));p.y0=Math.min(innerHeight-m,p.y0);stick.style.opacity=1;moveStick(p,p.x,p.y)}}
    P.set(e.pointerId,p)};
  const onMove=e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(p.k==='stick')moveStick(p,p.x,p.y);else if(p.wheel)ui.wheel.point(p.x,p.y);else if(p.k==='look'||p.b==='fire'||p.b==='aim')look(dx,dy,.0062)};
  const onUp=e=>{const p=P.get(e.pointerId);if(!p)return;P.delete(e.pointerId);if(p.k==='stick')endStick(p);else if(p.k==='btn')release(p)};
  const look=(dx,dy,k)=>I.addLook(dx*k,dy*k) /* camera applies sensitivity, invert and zoom */;
  C.releaseAll=()=>{for(const [id,p] of [...P]){p.dead=true;P.delete(id);if(p.k==='btn')release(p)}if(I.touchMove||runLock||sprintOn)stopStick();steerL=steerR=0;I.touchSteer=null;C.setAim(false);for(const b in held)if(held[b]){held[b]=0;I.up(b)}for(const b in B)K(B[b],'dn',false);home();ui.wheel.close()};
  L.addEventListener('pointerdown',onDown);addEventListener('pointermove',onMove);addEventListener('pointerup',onUp);addEventListener('pointercancel',onUp);
  // the iOS/Android browser must not start scroll/zoom/callout gestures or emulate mouse events
  L.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});for(const g of ['gesturestart','contextmenu','dblclick'])document.addEventListener(g,e=>{if(!/INPUT|TEXTAREA/.test(e.target?.tagName||''))e.preventDefault()});   // text fields keep their paste menu
  addEventListener('blur',C.releaseAll);document.addEventListener('visibilitychange',()=>{if(document.hidden)C.releaseAll()});
  const rs=()=>{C.releaseAll();C.layout()};addEventListener('resize',rs);addEventListener('orientationchange',rs);new ResizeObserver(()=>C.layout()).observe(G.uiRoot);

  /* ---- desktop mouse ---- */
  // edge = view turn while the cursor touches the window border; only used where the browser refuses to capture the mouse
  let lockAt=0,lockFail=false,wasLocked=false;const edge={x:0,y:0};const cv=G.canvas;C.mouseLocked=()=>document.pointerLockElement===cv;
  C.grab=()=>{if(ui.dev!=='mouse'||lockFail||C.mouseLocked()||!G.started||ui.busy)return;try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{if(!wasLocked)lockFail=true})}catch{lockFail=true}};
  document.addEventListener('pointerlockerror',()=>{if(!wasLocked)lockFail=true});document.addEventListener('pointerlockchange',()=>{if(C.mouseLocked()){wasLocked=true;lockFail=false;lockAt=performance.now();return}up('fire');up('aim');held.fire=held.aim=0;if(G.started&&!ui.busy&&!G.paused&&document.hasFocus()&&!C.expectUnlock)ui.pause();C.expectUnlock=false});
  cv.addEventListener('mousedown',e=>{if(ui.dev!=='mouse'||!G.started||ui.busy)return;I.lastDevice='kb';if(!lockFail&&!C.mouseLocked()){C.grab();return}if(e.button===0)down('fire');if(e.button===2)down('aim');if(e.button===1){e.preventDefault();ui.wheel.open()}});
  addEventListener('mouseup',e=>{if(ui.dev!=='mouse')return;if(e.button===0&&held.fire)up('fire');if(e.button===2&&held.aim)up('aim');if(e.button===1)ui.wheel.release()});
  addEventListener('mousemove',e=>{if(ui.dev!=='mouse'||!G.started||ui.busy)return;if(ui.wheel.isOpen){ui.wheel.nudge(e.movementX,e.movementY);return}if(!C.mouseLocked()&&!lockFail)return;
    if(lockFail){const f=(v,n)=>{const b=n*.06;return v<b?v/b-1:v>n-b?1-(n-v)/b:0};edge.x=f(e.clientX,innerWidth);edge.y=f(e.clientY,innerHeight)*.5}
    // browsers report one huge jump when they capture or re-centre the cursor: never pass it to the camera
    const dx=e.movementX,dy=e.movementY;if(performance.now()-lockAt<80||Math.max(Math.abs(dx),Math.abs(dy))>Math.min(350,innerWidth*.3))return;
    look(dx,dy,.0024)});
  document.addEventListener('mouseleave',()=>{edge.y=0});C.edge=dt=>{if(lockFail&&!C.mouseLocked()&&ui.dev==='mouse'&&G.started&&!ui.busy&&!G.paused&&document.hasFocus()&&(edge.x||edge.y))look(edge.x*dt,edge.y*dt,2.4)};
  addEventListener('wheel',e=>{if(ui.dev==='mouse'&&G.started&&!ui.busy&&!G.player?.vehicle)I.tap(e.deltaY>0?'next':'prev')},{passive:true});

  /* ---- gamepad (standard mapping) ---- */
  const prev=[];let padMove=false,rep=0;const pb=(b,now,was)=>{if(now&&!was)down(b);else if(!now&&was)up(b)};let padHeld={};
  const hold=(b,now)=>{pb(b,now,padHeld[b]);padHeld[b]=now};
  const pad=dt=>{const l=navigator.getGamepads?navigator.getGamepads():null;let g=null;if(l)for(const q of l)if(q&&q.connected&&q.buttons.length>=12){g=q;break}if(!g){if(padMove){padMove=false;I.touchMove=null;for(const b in padHeld)hold(b,false)}return}
    const v=i=>(g.buttons[i]?g.buttons[i].value:0)>.35,ed=i=>v(i)&&!prev[i],dz=x=>Math.abs(x)<.16?0:(x-Math.sign(x)*.16)/.84,ax=g.axes.map(dz);if(g.buttons.some(b=>b.pressed)||ax.some(a=>a))ui.setDev('pad');
    if(ui.busy){rep-=dt;const x=(v(15)?1:0)-(v(14)?1:0)||(Math.abs(ax[0])>.5?Math.sign(ax[0]):0),y=(v(13)?1:0)-(v(12)?1:0)||(Math.abs(ax[1])>.5?Math.sign(ax[1]):0);if(x||y){if(rep<=0){rep=pad.on?.13:.35;pad.on=true;ui.scr.nav(y?0:x,y)}}else{rep=0;pad.on=false}if(ed(0))ui.scr.accept();if(ed(1)||ed(9))ui.scr.top()?.back();for(const b in padHeld)if(padHeld[b])hold(b,false);if(padMove){padMove=false;I.touchMove=null}}
    else if(G.started){const heli=/heli/.test(G.player?.vehicle?.model||''),car=!!G.player?.vehicle,m=ax[0]||ax[1];if(m){padMove=true;I.touchMove={x:ax[0],y:-ax[1]};if(car)I.touchSteer=ax[0]}else if(padMove){padMove=false;I.touchMove=null;I.touchSteer=null}
      if(ui.wheel.isOpen)ui.wheel.dir(ax[2],ax[3]);else if(ax[2]||ax[3])look(ax[2]*dt*60,ax[3]*dt*60,.045);
      hold('sprint',!car&&(v(10)||(padHeld.sprint&&!!m)));hold('gas',car&&(heli?ax[1]<-.3:v(7)));hold('brake',car&&(heli?ax[1]>.3:v(6)));hold('aim',!car&&v(6));hold('fire',car?v(5):v(7));hold('jump',heli?v(7):!car&&v(0));hold('handbrake',car&&v(0));hold('crouch',heli?v(6):!car&&v(1));hold('horn',car&&v(1));hold('reload',!car&&v(2));hold('nitro',car&&v(2));hold('enter',v(3));hold('lookback',v(11));hold('interact',v(13));hold('siren',car&&v(4));
      if(!car){if(ed(4))ui.wheel.open();if(prev[4]&&!v(4))ui.wheel.release();if(ed(5))I.tap('next')}if(ed(15))I.tap('radio');if(ed(14)&&car)I.tap('view');if(ed(12))ui.openPhone();if(ed(8))ui.openMap();if(ed(9))ui.pause()}
    for(let i=0;i<g.buttons.length;i++)prev[i]=v(i)};

  /* ---- per frame: which buttons make sense right now ---- */
  let acc=0,wIcon='',mIcon='',nv=null;C.near=null;
  C.show=v=>{if(v===visible)return;visible=v;K(L,'off',!v);if(!v)C.releaseAll()};
  C.update=(dt)=>{const p=G.player;if(!p)return;const v=p.vehicle;acc-=dt;const md=!v?'foot':/heli/.test(v.model)?'heli':'car';
    if(md!==mode){C.releaseAll();mode=md;acc=0;const st=md==='car'&&cfg().steer!=='stick';for(const k in B)H(B[k],k==='left'||k==='right'?st:(md==='car'?CAR:md==='heli'?HELI:FOOT)[k]);H(stick,!st);C.layout()}
    if(!G.input.is('aim')&&aimOn){aimOn=false;held.aim=0;K(B.aim,'on',false)}
    if(nv&&nv!==v){nv.controls.nitro=false;nv=null}
    if(v&&v.nitroMax&&v.controls&&(p.seat||0)===0){nv=v;v.controls.nitro=G.input.nitro();S(B.nitro,'--n',Math.round((v.nitro||0)*50)*2+'%');K(B.nitro,'burn',v.nitroActive);K(B.nitro,'low',v.nitro<.05)}
    if(acc>0)return;acc=.15;const w=p.weapon||'fists',W=G.combat?.weapons?.[w]||{},gun=w!=='fists'&&!/fist|melee/.test(W.type||'')&&!/knife|bat/.test(w);
    if(w!==wIcon){wIcon=w;B.weapon.innerHTML=gunIcon(w)}const fi=gun?'fire':'fist';if(fi!==mIcon){mIcon=fi;B.fire.innerHTML=icon(fi)}
    if(md==='foot'){let near=null;try{const l=G.vehicles.near(p.pos.x,p.pos.z,5.2,q=>!q.wrecked);let b=1e9;for(const q of l){const d=(q.pos.x-p.pos.x)**2+(q.pos.z-p.pos.z)**2;if(d<b){b=d;near=q}}}catch{}C.near=near;H(B.enter,!!near&&!p.entering);const thr=/grenade|rocket/.test(w);H(B.aim,gun);H(B.reload,gun&&!thr);if(!gun&&aimOn)C.setAim(false);H(B.weapon,Object.keys(G.state.d.weapons).length>1)}
    else{C.near=null;const M=v.mods||{},pol=/police|ambulance/.test(v.model);H(B.nitro,md==='car'&&!!(v.nitroMax??M.nitro));H(B.siren,md==='car'&&pol);H(B.fire,gun&&!/sniper|rocket|rifle|shotgun/.test(w)||md==='heli'&&!!v.armed);H(B.handbrake,md==='car'&&!/boat/.test(v.model));H(B.radio,!/bike/.test(v.model));H(B.view,md==='car'&&!!G.vehicles.view?.cabins?.has(v)&&(p.seat||0)===0)}};
  C.always=dt=>{dt=Math.min(dt,.05)||.016;pad(dt);C.edge(dt)};C.held=held;return C}
