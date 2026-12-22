// Shared shop screen: list + details beside a free drag area through which the live 3D preview stays visible.
// openPanel(G,opts) -> P. Landscape: panel on the right. Portrait: panel at the bottom. All DOM.
import {money,clamp} from '../core/util.js';
const CSS=`
.bs{position:absolute;inset:0;z-index:60;pointer-events:none;font-family:var(--body,system-ui,sans-serif);color:var(--ink,#f3efe6);--g:var(--gold,#ffb21a);--ln:rgba(243,239,230,.13)}
.bs *{box-sizing:border-box}
.bs-stage{position:absolute;inset:0;pointer-events:auto;touch-action:none;cursor:grab}
.bs-stage:active{cursor:grabbing}
.bs-pan{position:absolute;top:0;right:0;bottom:0;width:min(400px,50vw);display:flex;flex-direction:column;pointer-events:auto;background:rgba(12,13,16,.93);border-left:1px solid var(--ln);padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) 14px;animation:bsR .22s cubic-bezier(.2,.8,.2,1)}
.bs.full .bs-pan{width:auto;left:0;padding-left:max(14px,env(safe-area-inset-left))}
.bs.full .bs-list{grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
@keyframes bsR{from{transform:translateX(30px);opacity:0}}@keyframes bsU{from{transform:translateY(30px);opacity:0}}
.bs-head{display:flex;align-items:center;gap:10px;min-height:44px}
.bs-tt{flex:1;min-width:0}.bs h2{margin:0;font:800 23px/1 var(--disp,Impact,sans-serif);letter-spacing:.005em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-sub{font-size:12px;line-height:1.25;opacity:.72;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-cash{font:700 19px/1 var(--disp,Impact,sans-serif);color:var(--g);font-variant-numeric:tabular-nums;white-space:nowrap}
.bs-cash.no{animation:bsNo .3s}@keyframes bsNo{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.bs button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.bs button:focus-visible{outline:2px solid var(--g);outline-offset:-2px}
.bs-x{width:44px;height:44px;margin-right:-6px;flex:none;position:relative}
.bs-x:before,.bs-x:after{content:'';position:absolute;left:13px;right:13px;top:21px;height:2px;background:currentColor;transform:rotate(45deg)}.bs-x:after{transform:rotate(-45deg)}
.bs-tabs{display:flex;overflow-x:auto;scrollbar-width:none;margin:4px -12px 0 -14px;padding:0 14px;border-bottom:1px solid var(--ln);flex:none;touch-action:pan-x}
.bs-tabs::-webkit-scrollbar{display:none}
.bs-tabs button{flex:none;min-height:44px;padding:0 12px;font-size:14px;font-weight:600;opacity:.62;border-bottom:3px solid transparent}
.bs-tabs button.on{opacity:1;border-color:var(--g)}
.bs-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;display:grid;align-content:start;margin:0 -12px 0 -14px;padding:4px 12px 4px 14px;scrollbar-width:thin;scrollbar-color:#555 transparent}
.bs-it{display:grid;grid-template-columns:auto 1fr auto;gap:2px 10px;align-items:center;width:100%;min-height:50px;padding:6px 10px 6px 8px;text-align:left!important;border-radius:var(--r,10px)!important}
.bs-it.on{background:rgba(255,178,26,.15)!important;box-shadow:inset 0 0 0 1.5px var(--g)}
.bs-it.dis{opacity:.45}
.bs-ic{grid-row:1/3;width:38px;height:38px;border-radius:7px;background:rgba(243,239,230,.09) center/contain no-repeat;overflow:hidden;display:grid;place-items:center}
.bs-ic.wide{width:74px;background-color:#77808a}.bs-ic i{width:50%;height:100%;float:left;display:block}.bs-ic.sw{display:flex}.bs-ic.sw i{flex:1;width:auto}
.bs-nm{font-weight:650;font-size:15px;line-height:1.2;grid-column:2;overflow-wrap:anywhere}.bs-ds{grid-column:2;font-size:12px;line-height:1.3;opacity:.7}
.bs-nm.one{grid-row:1/3}.bs-it{align-content:center}
.bs-pr{grid-column:3;grid-row:1/3;font:700 17px/1 var(--disp,Impact,sans-serif);font-variant-numeric:tabular-nums;text-align:right}
.bs-pr small{display:block;font:600 12px/1.2 var(--body,system-ui);color:var(--green,#34c759)}
.bs-txt{padding:8px 8px 10px;font-size:14px;line-height:1.45}.bs-txt p{margin:0 0 8px}
.bs.full .bs-txt{grid-column:1/-1}.bs.full .bs-txt:has(.bs-kv){display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 18px;align-items:start}.bs.full .bs-txt>p{grid-column:1/-1}
.bs-kv{display:flex;justify-content:space-between;gap:12px;padding:7px 8px;border-bottom:1px solid var(--ln);font-size:14px}.bs-kv b{font-variant-numeric:tabular-nums}
.bs-ext:empty{display:none}.bs-ext{flex:none;padding-top:6px}
.bs-cols{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;padding:2px}
.bs-cols button{flex:none;width:36px;height:36px;border-radius:50%;border:2px solid rgba(255,255,255,.22);box-shadow:0 0 0 0 var(--g)}.bs-hs.on{display:grid}.bs-cols .bs-more{background:conic-gradient(#f33,#fd3,#3d3,#3dd,#33f,#d3d,#f33);order:-1}.bs-cols button.on{border-color:#0c0d10;box-shadow:0 0 0 2.5px var(--g)}
.bs-hs{display:none;grid-template-columns:1fr 1fr;gap:10px;padding:2px}
.bs input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:36px;margin:0;background:none;touch-action:none}
.bs input[type=range]::-webkit-slider-runnable-track{height:12px;border-radius:6px;background:var(--tr,#444)}
.bs input[type=range]::-moz-range-track{height:12px;border-radius:6px;background:var(--tr,#444)}
.bs input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-7px;border-radius:50%;background:var(--th,#f3efe6);border:3px solid #f3efe6;box-shadow:0 1px 4px #000a}
.bs input[type=range]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--th,#f3efe6);border:3px solid #f3efe6}
.bs input[type=text]{width:100%;height:44px;border-radius:var(--r,10px);border:1px solid var(--ln);background:rgba(243,239,230,.08);color:inherit;font:700 20px var(--disp,Impact,sans-serif);text-align:center;text-transform:uppercase}
.bs-st{display:grid;grid-template-columns:auto 1fr auto;gap:3px 10px;align-items:center;font-size:12px;padding:2px}
.bs-st span{height:7px;border-radius:4px;background:rgba(243,239,230,.13);position:relative;overflow:hidden}.bs-st span i,.bs-st span u{position:absolute;left:0;top:0;bottom:0;transition:width .25s}
.bs-st span u{background:var(--green,#34c759)}.bs-st span u.dn{background:var(--red,#ff3b30)}.bs-st span i{background:var(--ink,#f3efe6)}.bs-st b{font-variant-numeric:tabular-nums;text-align:right;min-width:38px}
.bs-note{min-height:0;font-size:13px;line-height:1.3;padding:0 2px;flex:none}.bs-note:not(:empty){padding:6px 2px 0}.bs-note.bad{color:#ff8a80}.bs-note.ok{color:#7be495}
.bs-act{display:flex;gap:8px;padding-top:8px;flex:none}.bs-act:empty{display:none}
.bs-act button{flex:1;min-height:46px;border-radius:var(--r,10px);font-weight:700;font-size:15px;line-height:1.15;background:rgba(243,239,230,.13);padding:4px 8px}
.bs-act button.pri{flex:1.7;background:var(--g);color:#14110a}.bs-act button:disabled{opacity:.4}.bs-act button:active{transform:scale(.98)}
.bs-cf{position:absolute;inset:0;display:grid;place-items:center;background:rgba(5,6,8,.72);pointer-events:auto;z-index:3}
.bs-cf>div{width:min(360px,88vw);background:#15171c;border:1px solid var(--ln);border-radius:14px;padding:18px}.bs-cf h3{margin:0 0 6px;font:800 21px/1.1 var(--disp,Impact,sans-serif)}.bs-cf p{margin:0 0 6px;font-size:14px;line-height:1.4}
.bs-hint{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));font-size:12px;opacity:.75;text-shadow:0 1px 3px #000;transition:opacity .5s}
@media (orientation:portrait){.bs-pan{top:auto;left:0;width:auto;height:54%;border-left:0;border-top:1px solid var(--ln);border-radius:16px 16px 0 0;padding:8px max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) 14px;animation-name:bsU}.bs.full .bs-pan{height:100%;border-radius:0;padding-top:max(10px,env(safe-area-inset-top))}.bs-hint{bottom:auto;top:max(12px,env(safe-area-inset-top))}}
@media (max-height:420px) and (orientation:landscape){.bs-head{min-height:40px}.bs-tabs button{min-height:44px}.bs-it{min-height:46px;padding-top:4px;padding-bottom:4px}.bs-st{font-size:11px;gap:2px 8px;grid-template-columns:auto 1fr auto auto 1fr auto}.bs-st b{min-width:30px}}
#ui.bs-on>*:not(.bs):not(.bs-keep){visibility:hidden!important}
@media (prefers-reduced-motion:reduce){.bs-pan{animation:none}}`;
let styled=false;
const el=(t,c,h)=>{const e=document.createElement(t);if(t==='button')e.dataset.q=1;if(c)e.className=c;if(h!=null)e.textContent=h;return e};
const hsl=(h,s,l)=>{const a=s*Math.min(l,1-l),f=n=>{const k=(n+h*12)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)};
const toHsl=hex=>{const n=parseInt((hex||'#888888').slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,x=Math.max(r,g,b),m=Math.min(r,g,b),d=x-m,l=(x+m)/2;let h=0;if(d)h=x===r?((g-b)/d+6)%6:x===g?(b-r)/d+2:(r-g)/d+4;return[h/6,d?d/(1-Math.abs(2*l-1)):0,l]};
export const SWATCHES=['#14151a','#f2efe8','#8d9096','#b3161d','#e2641b','#f2b90f','#2f7d3b','#12594f','#1f6fd6','#16264f','#5b2a86','#d8488f','#6b4226','#c8a878'];
export function openPanel(G,o={}){
  if(!styled){styled=true;const s=el('style');s.textContent=CSS.replace(/(^|[{},])(\s*)(\.bs)/g,'$1$2#ui $3');document.head.append(s)}
  const root=el('div','bs'+(o.full?' full':'')),stage=el('div','bs-stage'),pan=el('div','bs-pan');
  const head=el('div','bs-head'),tt=el('div','bs-tt'),h=el('h2','',o.title||''),sub=el('div','bs-sub',o.sub||''),cash=el('div','bs-cash'),x=el('button','bs-x');x.setAttribute('aria-label','Schließen');
  tt.append(h,sub);head.append(tt,cash,x);const tabs=el('div','bs-tabs'),list=el('div','bs-list'),ext=el('div','bs-ext'),note=el('div','bs-note'),act=el('div','bs-act');
  pan.append(head);if(o.tabs)pan.append(tabs);pan.append(list,ext,note,act);if(!o.full)root.append(stage);root.append(pan);
  if(!o.full&&o.hint!==false){const hi=el('div','bs-hint',o.hint||'Ziehen zum Drehen');root.append(hi);setTimeout(()=>hi.style.opacity=0,3500)}
  G.uiRoot.append(root);G.uiRoot.classList.add('bs-on');G.input.lock();
  const snd=n=>{try{G.audio.play(n,{vol:.7})}catch{}};
  let done,items=[],sel=null,rows=[],onFocus=null,primary=null,closed=false,noteT=0;const result=new Promise(r=>done=r);
  const P={root,result,drag:null,get closed(){return closed},sel:()=>sel,
    title(t,s){if(t!=null)h.textContent=t;if(s!=null)sub.textContent=s},
    money(){cash.textContent=money(G.state.funds())},
    setTabs(l,cur){tabs.replaceChildren(...l.map(t=>{const b=el('button',t.id===cur?'on':'',t.label);b.onclick=()=>{if(P.busy)return;snd('ui_tap');P.tab(t.id)};b.dataset.id=t.id;return b}))},
    tab(id){for(const b of tabs.children){const on=b.dataset.id===id;b.classList.toggle('on',on);if(on)b.scrollIntoView({block:'nearest',inline:'center'})}P.cur=id;P.note('');o.onTab&&o.onTab(id)},
    // items: {id,label,sub,price,tag,dis,swatch:[hex..],img,wide}
    list(l,f,s=null){items=l;onFocus=f;sel=null;rows=l.map(i=>{const b=el('button','bs-it'+(i.dis?' dis':''));b.dataset.id=i.id;
        if(i.swatch){const c=el('div','bs-ic sw');for(const k of i.swatch){const q=el('i');q.style.background=k;c.append(q)}b.append(c)}else if(i.img){const c=el('div','bs-ic'+(i.wide?' wide':''));c.style.backgroundImage=`url(${i.img})`;b.append(c)}else b.append(el('div'));
        const p=el('div','bs-pr',i.price!=null?(typeof i.price==='number'?money(i.price):i.price):'');if(i.tag)p.append(el('small','',i.tag));b.append(el('div','bs-nm'+(i.sub?'':' one'),i.label));if(i.sub)b.append(el('div','bs-ds',i.sub));b.append(p);
        b.onclick=()=>{if(P.busy)return;snd('ui_tap');P.focus(i.id)};return b});
      list.replaceChildren(...rows);list.scrollTop=0;if(s!=null)P.focus(s,true)},
    focus(id,quiet){sel=items.find(i=>i.id===id)||null;for(const r of rows){const on=!!sel&&r.dataset.id===String(id);r.classList.toggle('on',on);if(on)r.scrollIntoView({block:'nearest'})}if(!quiet)P.note('');if(onFocus)onFocus(sel)},
    text(...n){items=[];rows=[];sel=null;const d=el('div','bs-txt');for(const t of n)d.append(typeof t==='string'?el('p','',t):t);list.replaceChildren(d);return d},
    kv(k,v){const d=el('div','bs-kv');d.append(el('span','',k),el('b','',v));return d},
    append(...n){list.append(...n)},
    ext(...n){ext.replaceChildren(...n)},
    // free colour: swatches + hue + brightness slider
    colors(value,cb,sw=SWATCHES){let [H,S,L]=toHsl(value);const w=el('div'),c=el('div','bs-cols'),q=el('div','bs-hs'),a=el('input'),b=el('input');for(const i of [a,b]){i.type='range';i.min=0;i.max=100;q.append(i)}a.setAttribute('aria-label','Farbton');b.setAttribute('aria-label','Helligkeit');
      const paint=v=>{a.style.setProperty('--tr','linear-gradient(90deg,#f33,#fd3,#3d3,#3dd,#33f,#d3d,#f33)');b.style.setProperty('--tr',`linear-gradient(90deg,#000,${hsl(H,S,.5)},#fff)`);a.style.setProperty('--th',v);b.style.setProperty('--th',v);for(const k of c.children)if(k.dataset.c)k.classList.toggle('on',k.dataset.c===v)};
      for(const s of sw){const k=el('button');k.dataset.c=s;k.style.background=s;k.setAttribute('aria-label','Farbe '+s);k.onclick=()=>{[H,S,L]=toHsl(s);a.value=H*100;b.value=L*100;paint(s);snd('ui_tap');cb(s)};c.append(k)}
      const mo=el('button','bs-more');mo.setAttribute('aria-label','Eigene Farbe mischen');mo.onclick=()=>{P._hs=!P._hs;q.classList.toggle('on',P._hs);snd('ui_tap')};q.classList.toggle('on',!!P._hs);c.append(mo);const go=()=>{H=a.value/100;L=b.value/100;if(S<.12)S=.7;const v=hsl(H,S,clamp(L,.03,.97));paint(v);cb(v)};a.value=H*100;b.value=L*100;a.oninput=b.oninput=go;w.append(c,q);paint(value);return w},
    range(label,min,max,v,cb){const i=el('input');i.type='range';i.min=min;i.max=max;i.value=v;i.setAttribute('aria-label',label);i.style.setProperty('--tr','linear-gradient(90deg,var(--g),rgba(243,239,230,.2))');i.oninput=()=>cb(+i.value);return i},
    input(v,max,cb){const i=el('input');i.type='text';i.maxLength=max;i.value=v;i.autocomplete='off';i.spellcheck=false;i.oninput=()=>cb(i.value);return i},
    // [{label,a:0..1 now,b:0..1 after,text}]
    stats(l){const w=el('div','bs-st');for(const s of l){const bar=el('span'),i=el('i'),u=el('u');const a=clamp(s.a),b=clamp(s.b??s.a);i.style.width=Math.min(a,b)*100+'%';u.style.width=Math.max(a,b)*100+'%';if(b<a)u.className='dn';bar.append(u,i);w.append(el('div','',s.label),bar,el('b','',s.text??Math.round(b*100)))}return w},
    actions(...l){primary=null;act.replaceChildren(...l.filter(Boolean).map(a=>{const b=el('button',a.pri?'pri':'',a.price?`${a.label} · ${money(a.price)}`:a.label);b.disabled=!!a.dis;b.onclick=()=>{if(P.busy)return;a.fn()};if(a.pri)primary=b;return b}))},
    note(t,k=''){note.className='bs-note '+k;note.textContent=t||''},
    /** Central purchase: checks funds, plays the sound, updates the header. */
    pay(n,why){if(n<=0||G.state.spend(n,why)){snd('ui_buy');P.money();return true}snd('ui_error');cash.classList.remove('no');void cash.offsetWidth;cash.classList.add('no');P.note(`Dir fehlen ${money(n-G.state.funds())}.`,'bad');return false},
    confirm(t,s,yes='Ja',no='Abbrechen'){return new Promise(r=>{const c=el('div','bs-cf'),d=el('div'),a=el('div','bs-act');const mk=(l,v,p)=>{const b=el('button',p?'pri':'',l);b.onclick=()=>{snd(v?'ui_tap':'ui_back');c.remove();P._cf=null;r(v)};return b};d.append(el('h3','',t),el('p','',s),a);if(no)a.append(mk(no,false));a.append(mk(yes,true,1));c.append(d);root.append(c);P._cf={ok:()=>a.lastChild.click(),no:()=>a.firstChild.click()}})},
    async close(v){if(closed||P.busy)return;if(o.canClose&&!(await o.canClose()))return;if(closed)return;closed=true;removeEventListener('keydown',key,true);off();clearTimeout(noteT);root.remove();if(!G.uiRoot.querySelector('.bs'))G.uiRoot.classList.remove('bs-on');G.input.unlock();try{o.onClose&&o.onClose()}finally{done(v??null)}}};
  x.onclick=()=>{snd('ui_back');P.close()};
  const key=e=>{if(/INPUT/.test(e.target.tagName||'')&&e.key!=='Escape')return;const k=e.key;if(!['Escape','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))return;e.preventDefault();e.stopImmediatePropagation();
    if(P._cf){if(k==='Enter')P._cf.ok();else if(k==='Escape')P._cf.no();return}if(P.busy)return;
    if(k==='Escape')x.onclick();else if(k==='Enter')primary&&!primary.disabled&&primary.click();else if(k==='ArrowUp'||k==='ArrowDown'){if(!items.length)return;const i=items.indexOf(sel);P.focus(items[clamp(i+(k==='ArrowDown'?1:-1),0,items.length-1)].id)}
    else if(o.tabs){const b=[...tabs.children],i=b.findIndex(t=>t.dataset.id===P.cur);b[clamp(i+(k==='ArrowRight'?1:-1),0,b.length-1)].click()}};
  addEventListener('keydown',key,true);
  // stage drag / pinch / wheel -> P.drag(dx,dy,zoom)
  const pt=new Map();let pin=0;stage.onpointerdown=e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);try{stage.setPointerCapture(e.pointerId)}catch{}pin=0};
  stage.onpointermove=e=>{const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;if(pt.size>1){const [a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pin&&P.drag)P.drag(0,0,pin/d);pin=d}else if(P.drag)P.drag(dx,dy,1)};
  stage.onpointerup=stage.onpointercancel=e=>{pt.delete(e.pointerId);pin=0};stage.onwheel=e=>{P.drag&&P.drag(0,0,1+e.deltaY*.001)};
  const off=G.bus.on('money',()=>P.money());P.money();if(o.tabs)P.setTabs(o.tabs,o.tab||o.tabs[0].id);
  return P}

// Orbit camera that owns G.camera3 while active. Call apply(dt) from a module's always() (runs after every lateUpdate).
export class Orbit{
  constructor(G){this.G=G;this.on=false;this.t={x:0,y:0,z:0};this.c={x:0,y:0,z:0,yaw:0,pitch:.1,dist:4};this.yaw=0;this.pitch=.1;this.dist=4;this.min=1;this.max=9;this.spin=0;this.fov=42;this.pMin=-.1;this.pMax=1.1;this.floor=null}
  start(o){if(!this.on)this.f0=this.G.camera3.fov;Object.assign(this,{spin:0,limit:null},o);Object.assign(this.c,this.t,{yaw:this.yaw,pitch:this.pitch,dist:this.dist*(o.zoomIn||1.15)});this.on=true}
  bind(P){P.drag=(dx,dy,z)=>{this.yaw-=dx*.009;this.pitch=clamp(this.pitch+dy*.006,this.pMin,this.pMax);this.dist=clamp(this.dist*z,this.min,this.max);this.idle=0}}
  stop(){if(!this.on)return;this.on=false;const c=this.G.camera3;c.fov=this.f0;c.updateProjectionMatrix()}
  apply(dt){if(!this.on)return;const c=this.c,k=1-Math.exp(-9*dt),cam=this.G.camera3;this.idle=(this.idle||0)+dt;if(this.spin&&this.idle>2.5)this.yaw+=this.spin*dt;
    for(const q of ['x','y','z'])c[q]+=(this.t[q]-c[q])*k;c.yaw+=(this.yaw-c.yaw)*k;c.pitch+=(this.pitch-c.pitch)*k;c.dist+=(this.dist-c.dist)*k;
    const port=innerHeight>innerWidth,fov=port?this.fov*1.25:this.fov;if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    const cp=Math.cos(c.pitch),sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),h=Math.tan(fov*Math.PI/360)*c.dist;
    let d=c.dist;if(this.limit)d=this.limit(c,d);let px=c.x+sy*cp*d,py=c.y+Math.sin(c.pitch)*d,pz=c.z+cy*cp*d;if(this.floor!=null)py=Math.max(py,this.floor);
    // move the subject out from under the panel
    const pw=Math.min(400,innerWidth*.5)/innerWidth,sx=port?0:pw*h*cam.aspect,sd=port?.54*h:0;cam.position.set(px+cy*sx,py-sd,pz-sy*sx);cam.up.set(0,1,0);cam.lookAt(c.x+cy*sx,c.y-sd,c.z-sy*sx)}
}
