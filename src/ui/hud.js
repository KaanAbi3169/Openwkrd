// In-game HUD. Reads game state, writes to the DOM only on change (see dom.js).
import {el,T,H,K,S,X,esc} from './dom.js';import {icon,gunIcon,iconId} from './icons.js';import {money,clamp} from '../core/util.js';
export function createHud(G,ui,map){
  const st=l=>{const i=el('i');const e=el('div.stones',{style:'--c:'+l},i);e.i=i;return e};
  const hp=st('#e9e4d8'),ar=st('#4b9bff'),sm=st('#ffb21a');sm.classList.add('s');const clock=el('div.clock.num'),street=el('div#street');
  const mm=el('div#mm',{role:'button','aria-label':'Karte öffnen',onclick:()=>ui.openMap()},map.canvas,clock,el('div.bars',null,hp,ar,sm));
  const pb=el('button.sq',{html:icon('phone'),'data-k':'Tab','aria-label':'Handy',onclick:()=>ui.openPhone()}),bdg=el('i.badge',{hidden:true,style:'font-style:normal'});pb.append(bdg);
  const sys=el('div#sys',null,pb,el('button.sq',{html:icon('pause'),'data-k':'Esc','aria-label':'Pause',onclick:()=>ui.pause()}));
  const cash=el('div#cash.num'),delta=el('div#delta.num'),evade=st('var(--gold)'),stars=el('div#stars',{html:Array(5).fill(icon('star')).join('')},evade),wi=el('div'),wa=el('b.num'),wr=el('small.num'),wpn=el('div#wpn',null,el('div',null,wa,wr),wi);
  const stat=el('div#stat',null,cash,stars,wpn,delta);
  const tl=el('span'),tv=el('b.num'),timer=el('div#timer',{hidden:true},tl,tv),obj=el('div#obj',{hidden:true}),pl=el('span'),pbz=st('var(--gold)'),prog=el('div#prog',{hidden:true},pl,pbz),hint=el('div#hint',{hidden:true}),top=el('div#top',null,timer,obj,prog,hint);
  const toasts=el('div#toasts',{role:'status'});const sub=el('div#sub',{hidden:true}),act=el('button.act',{hidden:true,'data-q':1}),actIc=el('span'),actTx=el('span');act.append(actIc,actTx);
  const sp=el('b.num'),gr=el('span.gear'),vn=el('small'),rev=st('var(--ink)');rev.classList.add('rev');const speedo=el('div#speedo',{hidden:true},sp,el('div',null,el('div',{style:'display:flex;gap:8px;align-items:baseline'},el('small',{textContent:'km/h'}),gr),rev,vn));
  const bot=el('div#bot',null,sub,el('div#act2',null,speedo,act)),cross=el('div#cross',{hidden:true,html:[0,90,180,270].map(a=>`<i style="--a:${a}deg"></i>`).join('')+'<u></u>'}),hit=el('div#hit',{html:[45,135,225,315].map(a=>`<i style="--a:${a}deg"></i>`).join('')}),vig=el('div#vig'),dm=[0,1,2].map(()=>el('div.dmg')),tags=el('div');
  const node=el('div.layer#hud',null,vig,tags,...dm,cross,hit,mm,street,sys,stat,el('div#mid',null,top,toasts),bot);const Hd={el:node,toasts,bits:[mm,street,sys,stat,top,bot,cross,hit,vig,tags,...dm],act,vig};
  act.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();ui.snd('ui_tap');G.input.tap('interact')});
  let diT=0,dsum=0,dt0=0,stT=0,lastSt='',lastDi='',subT=0,tEnd=null,tVal=0,tShown=-1,slow=0,wid='',ammoK='',clk='',objT='',prompt=null,actK='',dmg=[],lastHp=null,radioN='',spread=9;
  G.bus.on('money',e=>{if(!e||!e.delta)return;dsum=dt0>0?dsum+e.delta:e.delta;dt0=2.2;T(delta,(dsum>0?'+':'')+money(dsum));K(delta,'neg',dsum<0);K(delta,'on',true)});
  G.bus.on('hitmarker',e=>{hit.classList.remove('on');K(hit,'kill',!!(e&&e.kill));void 0;requestAnimationFrame(()=>hit.classList.add('on'))});
  G.bus.on('playerRespawn',()=>{vig._t=0;S(vig,'opacity','0')});G.bus.on('playerHurt',e=>{const f=e&&e.from;S(vig,'opacity','1');vig._t=.18;if(!f)return;const d=dm.reduce((a,b)=>(a._l||0)<(b._l||0)?a:b);d._l=1.1;d._x=f.x;d._z=f.z});
  /* API */
  ui.toast=(text,o={})=>{if(typeof o==='string')o={kind:o};text=String(text??'');if(!text)return;const last=toasts.lastChild;if(last&&last._x===text&&!last._o){last._l=3.2;return}const kc={ok:'var(--green)',good:'var(--green)',success:'var(--green)',bad:'var(--red)',error:'var(--red)',warn:'var(--gold)',money:'var(--green)'}[o.kind]||'var(--gold)',ic=iconId(o.icon)||(o.kind==='bad'||o.kind==='error'?'warn':o.kind==='ok'||o.kind==='good'?'check':'info');
    const t=el('div.toast',{style:'--tc:'+kc,html:icon(ic)+'<span>'+esc(text)+'</span>'});t._x=text;t._l=Math.min(7,2.6+text.length*.035);toasts.append(t);while(toasts.children.length>4)toasts.firstChild.remove()};
  ui.objective=t=>{t=t||'';if(t===objT)return;objT=t;T(obj,t);H(obj,!!t);if(t){obj.classList.remove('new');requestAnimationFrame(()=>obj.classList.add('new'))}};
  ui.subtitle=(t,secs)=>{if(!t){subT=0;H(sub,false);return}T(sub,t);H(sub,true);subT=secs||Math.max(2.2,1.2+String(t).length*.055)};
  ui.prompt=t=>{prompt=t||null;slow=0};
  ui.hudBusy=()=>!prog.hidden;ui.progress=(label,v)=>{if(v==null){H(prog,false);return}T(pl,label||'');X(pbz.i,v);H(prog,true)};
  ui.timer=(secs,label)=>{if(secs==null){tEnd=null;H(timer,false);return}tEnd=Math.max(0,secs);if(label!=null||tShown<0)T(tl,label||'Zeit');drawT();H(timer,true)};
  const drawT=()=>{const s=Math.ceil(tEnd-.001);if(s!==tShown){if(s<=10&&s<tShown&&s>0)ui.snd('ui_tap');tShown=s;T(tv,(s/60|0)+':'+String(s%60).padStart(2,'0'));K(timer,'hot',s<=10)}};
  Hd.hint=(html)=>{if(html){hint.innerHTML=html;H(hint,true)}else H(hint,false)};
  Hd.badge=n=>{T(bdg,n);H(bdg,n>0)};
  const v3=new G.THREE.Vector3();
  const tagsUpdate=()=>{const p=G.player.pos;for(const m of map.marks.values()){if(!m.world){if(m.tag){m.tag.remove();m.tag=null}continue}const d=Math.hypot(m.x-p.x,m.z-p.z);if(d>400||d<4||ui.busy){if(m.tag)H(m.tag,false);continue}v3.set(m.x,(m.y??0)+2.6,m.z).project(G.camera3);const on=v3.z<1&&Math.abs(v3.x)<.96&&Math.abs(v3.y)<.92;if(!m.tag){const sp=el('span',{html:icon(m.blip||'pin')});m.tag=el('div.tag',null,sp,m.dEl=el('b.num'));m.tag.firstChild.style.background=m.color;tags.append(m.tag)}H(m.tag,on);if(!on)continue;T(m.dEl,d<995?Math.round(d/5)*5+' m':(d/1000).toFixed(1).replace('.',',')+' km');S(m.tag,'transform',`translate(${(v3.x*.5+.5)*innerWidth/ui.scale|0}px,${(-v3.y*.5+.5)*innerHeight/ui.scale|0}px) translateX(-50%)`)}};
  Hd.update=dt=>{const p=G.player,d=G.state.d;if(!p)return;const v=p.vehicle;
    map.draw(dt);map.gps(dt);tagsUpdate();
    if(dt0>0&&(dt0-=dt)<=0)K(delta,'on',false);if(subT>0&&(subT-=dt)<=0)H(sub,false);
    if(tEnd!=null&&tEnd>0){tEnd=Math.max(0,tEnd-dt);drawT()}
    X(hp.i,p.health/(p.maxHealth||100));
    if(vig._t>0){vig._t-=dt;if(vig._t<=0)vig._t=0}else{const f=p.health/(p.maxHealth||100);S(vig,'opacity',f<.3&&!p.dead?(.35+.35*(1-f/.3)).toFixed(1):'0')}
    for(const q of dm)if(q._l>0){q._l-=dt;S(q,'opacity',q._l<=0?'0':Math.min(1,q._l*1.6).toFixed(1));const a=Math.atan2(q._x-p.pos.x,q._z-p.pos.z)-(G.camera?.yaw||0);S(q,'transform',`rotate(${Math.round(-a*57.3/3)*3}deg)`)}
    const aim=!!p.aiming&&!v,showX=(aim||v&&G.input.is('aim'))&&!p.scoped;H(cross,showX);if(showX){const k=Math.round(7+Math.min(14,Math.hypot(p.vel?.x||0,p.vel?.z||0)*2)+(G.input.is('fire')?5:0));if(k!==spread){spread=k;cross.style.setProperty('--g',k+'px')}K(cross,'foe',!!p.autoAim)}
    if(v){const kmh=Math.round(Math.abs(v.speed||0)*3.6),M=G.vehicles.models?.[v.model]||{},ts=M.topSpeed>90?M.topSpeed/3.6:M.topSpeed||45;T(sp,kmh);const f=Math.abs(v.speed||0)/ts,gn=v.gear!=null?v.gear:v.speed<-.5?-1:kmh<1?0:1+Math.min(4,f*5|0),rp=v.rpm!=null&&v.rpm<=1.2?v.rpm:gn<1?f*3:.35+(f*5%1)*.6;T(gr,gn<0||gn==='R'?'R':gn===0?'N':gn);X(rev.i,rp);K(rev,'hot',rp>.9||(v.health??1000)<300)}
    slow-=dt;if(slow>0)return;slow=.12;
    T(cash,money(d.cash));K(cash,'big',d.cash>=1e6);{const few=subT>0&&(!!v||innerWidth<760)&&innerWidth>innerHeight;K(toasts,'few',few);if(few&&stT>0)stT=.1}X(ar.i,(p.armor||0)/100);H(ar,p.armor>0);const sa=p.stamina==null?1:p.stamina>1?p.stamina/100:p.stamina;X(sm.i,sa);H(sm,sa<.98);K(hp,'low',p.health<25&&!p.dead);
    const n=G.police?.stars||0;H(stars,n>0);if(n!==stars._n){stars._n=n;[...stars.children].forEach((s,i)=>s.classList.toggle('on',i<n))}{const hid=n>0&&!!G.police.hidden;K(stars,'hid',hid);if(hid)X(evade.i,G.police.evade)}
    const w=p.weapon||'fists';if(w!==wid){wid=w;wi.innerHTML=gunIcon(w);H(wpn,w!=='fists')}
    if(w!=='fists'){const s=d.weapons[w]||{},W=G.combat?.weapons?.[w];const mag=W&&W.mag>0,c=mag?(s.clip??Math.min(s.ammo,W.mag)):'',r=mag?s.ammo:'';const k=c+'/'+r;if(k!==ammoK){ammoK=k;T(wa,c);T(wr,mag?' '+r:'')}}
    const h=Math.floor(d.time),mi=Math.floor((d.time%1)*60/5)*5;const ck=String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0');T(clock,ck);
    if(!map.place().inside){const s=map.street(p.pos.x,p.pos.z);if(s!==lastSt){lastSt=s;if(s){T(street,s);stT=3.5;K(street,'on',true)}else if(stT>0)stT=.1}const di=map.district(p.pos.x,p.pos.z);if(di===lastDi)diT=0;else{ui.dropTown();if((diT+=.12)>.9||!lastDi){if(!lastDi&&G.Q.get('auto')||ui.district(di)){lastDi=di;diT=0}}}}if(stT>0&&(stT-=.12)<=0)K(street,'on',false);
    if(p.pos.x>2400){const b=G.interiors?.current;const nm=b&&(b.building?.name||b.name);if(nm&&nm!==lastSt){lastSt=nm;T(street,nm);stT=4;K(street,'on',true)}}
    H(speedo,!!v&&!G.camera?.inCar);if(v){const fl=!v.wrecked&&!!v.tyres&&(!v.tyres[0]||!v.tyres[1]||!v.tyres[2]||!v.tyres[3]);K(vn,'bad',fl);T(vn,fl?'Reifen platt':G.vehicles.models?.[v.model]?.name||'');const rn=G.audio?.radio?.name?.()||'';if(rn&&rn!==radioN&&radioN)ui.toast(rn,{icon:'radio'});radioN=rn}else radioN='';
    const cur=G.interact.current;let lb=prompt||(cur?G.interact.label():''),ic='hand',key='E';if(cur&&/betreten|verlassen/i.test(lb))ic='door';if(G.player.entering)lb='';else if(!lb&&ui.dev!=='touch'&&!v&&ui.controls.near){lb=(ui.controls.near.driver?'Fahrer rauswerfen':'Einsteigen');ic='car';key='F'}
    const k=lb+ic+ui.dev;if(k!==actK){actK=k;H(act,!!lb);if(lb){actIc.innerHTML=ui.dev==='mouse'?`<kbd class="keycap">${key}</kbd>`:ui.dev==='pad'?`<kbd class="keycap">${key==='E'?'▼':'Y'}</kbd>`:icon(ic);T(actTx,lb)}}};
  Hd.always=dt=>{for(const t of [...toasts.children]){t._l-=dt;if(t._l<=0&&!t._o){t._o=1;t.classList.add('out');t._l=0}if(t._o&&(t._o+=dt)>1.3)t.remove()}};
  Hd.reset=()=>{ui.objective(null);ui.timer(null);ui.progress(null,null);ui.subtitle(null);lastDi='';lastSt='';prompt=null};
  /* weapon wheel */
  const wh=el('div.layer#wheel',{hidden:true}),mid=el('div.mid');let ws=[],wsel=-1,ptr=false;const W=ui.wheel={isOpen:false,open(x,y){if(W.isOpen||ui.busy||!G.started)return;const own=Object.keys(d().weapons);const order=Object.keys(G.combat?.weapons||{});own.sort((a,b)=>order.indexOf(a)-order.indexOf(b));if(own.length<2)return;W.isOpen=true;ptr=false;ws=own;wh.replaceChildren(mid);const n=own.length,z=n>10?54:n>7?62:70,R=Math.min(260,Math.min(innerWidth,innerHeight)/2/ui.scale-z/2-8);
      own.forEach((id,i)=>{const a=i/n*Math.PI*2;const b=el('button.w',{html:gunIcon(id),'aria-label':nm(id),style:`width:${z}px;height:${z}px;margin:${-z/2}px;transform:translate(${Math.sin(a)*R}px,${-Math.cos(a)*R}px)`});b.addEventListener('pointerdown',e=>{e.stopPropagation();sel(i);W.release(true)});wh.append(b)});wsel=-1;sel(Math.max(0,own.indexOf(G.player.weapon)));wh.hidden=false;W._ts=G.timeScale;G.timeScale=.22;ui.snd('ui_tap')},
    point(x,y){const dx=x-innerWidth/2,dy=y-innerHeight/2;if(Math.hypot(dx,dy)<50)return;ptr=true;W.dir(dx,dy)},dir(dx,dy){if(Math.hypot(dx,dy)<.4)return;ptr=true;const n=ws.length;sel(Math.round((Math.atan2(dx,-dy)/(Math.PI*2)+1)*n)%n)},_nx:0,_ny:0,nudge(dx,dy){W._nx=W._nx*.8+dx;W._ny=W._ny*.8+dy;if(Math.hypot(W._nx,W._ny)>14)W.dir(W._nx,W._ny)},
    release(force){if(!W.isOpen||!force&&!ptr&&ui.dev==='touch')return;const id=ws[wsel];W.close();if(id)try{G.combat.equip(G.player,id)}catch(e){console.error(e)}},close(){if(!W.isOpen)return;W.isOpen=false;wh.hidden=true;G.timeScale=W._ts||1}};
  const d=()=>G.state.d,nm=id=>G.combat?.weapons?.[id]?.name||id;const sel=i=>{if(i===wsel)return;wsel=i;const id=ws[i];[...wh.querySelectorAll('.w')].forEach((b,k)=>b.classList.toggle('sel',k===i));const q=d().weapons[id]||{},w=G.combat?.weapons?.[id];mid.innerHTML=`<b>${esc(nm(id))}</b><span>${w&&w.mag>0?(q.clip??0)+' / '+q.ammo+' Schuss':'Nahkampf'}</span>`};
  wh.addEventListener('pointerdown',e=>{if(e.target===wh||e.target===mid)W.close()});Hd.wheel=wh;
  return Hd}
