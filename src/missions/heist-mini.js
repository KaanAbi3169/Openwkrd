// Touch mini-games (DOM/SVG panels): wires, lockpick, safe, keypad, drill, circuit, arm.
// mini(G).run(type,{title,diff 0-2,time,...}) -> Promise<{ok,score,cancelled}>. tick(dt) is driven from heists.always().
import {kit} from './heist-kit.js';
import {clamp,wrap,makeRng} from '../core/util.js';

const CSS=`
.hm{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 120% at 50% 40%,rgba(8,9,12,.86),rgba(4,5,7,.97));font-family:var(--body,system-ui,sans-serif);color:var(--ink,#f3efe6);touch-action:none;user-select:none;-webkit-user-select:none;pointer-events:auto;padding:max(8px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));box-sizing:border-box}
.hm *{box-sizing:border-box}
.hm-card{display:flex;flex-direction:column;width:min(100%,800px);max-height:100%;gap:8px}
.hm-head{display:flex;align-items:center;gap:12px;min-height:44px}
.hm-tt{flex:1;min-width:0}.hm-tt b{display:block;font:800 22px/1.05 var(--disp,Impact,sans-serif);letter-spacing:.02em;text-transform:uppercase;overflow-wrap:anywhere}
.hm-tt span{font-size:13px;line-height:1.25;color:#c9c3b4;display:block}
.hm-time{font:800 24px/1 var(--disp,Impact,sans-serif);min-width:58px;text-align:right;font-variant-numeric:tabular-nums}.hm-time.low{color:var(--red,#ff3b30)}
.hm-x{width:44px;height:44px;border:0;border-radius:8px;background:rgba(255,255,255,.1);color:inherit;font-size:20px;line-height:1;flex:none;padding:0}
.hm-body{display:flex;gap:12px;align-items:stretch;justify-content:center;min-height:0;flex:1}
.hm-body svg{display:block;max-width:100%;touch-action:none}
.hm-plate{background:linear-gradient(170deg,#353a42,#1d2025);border:1px solid #4d545e;border-radius:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.5)}
.hm-btn{min-height:56px;border:0;border-radius:10px;background:var(--gold,#ffb21a);color:#17130a;font:800 20px/1 var(--disp,Impact,sans-serif);letter-spacing:.03em;text-transform:uppercase;padding:0 18px;box-shadow:0 4px 0 #9a6500}
.hm-btn.on,.hm-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #9a6500}.hm-btn.b{background:#7fb6d9;box-shadow:0 4px 0 #35617d}.hm-btn:disabled{filter:grayscale(1) brightness(.6)}
.hm-res{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,6,8,.6);font:800 44px/1 var(--disp,Impact,sans-serif);text-transform:uppercase;animation:hmr .25s ease-out;pointer-events:none}
.hm-res.g{color:var(--green,#34c759)}.hm-res.r{color:var(--red,#ff3b30)}@keyframes hmr{from{opacity:0;transform:scale(1.25)}}
.hm-shake{animation:hms .28s}@keyframes hms{25%{transform:translateX(-7px)}50%{transform:translateX(6px)}75%{transform:translateX(-3px)}}
.hm-meter{height:16px;border-radius:4px;background:#0d0f12;overflow:hidden;position:relative;border:1px solid #454b54}.hm-meter i{position:absolute;inset:0 auto 0 0;width:100%;transform-origin:0 50%;background:var(--gold,#ffb21a)}
.hm-lab{font-size:13px;color:#c9c3b4;display:flex;justify-content:space-between;margin-bottom:3px}
.hm-col{display:flex;flex-direction:column;gap:8px;justify-content:center}
.kp{display:grid;grid-template-columns:repeat(3,64px);gap:7px;padding:10px;align-content:center}.kp button{height:50px;border:0;border-radius:7px;background:#e4dfd2;color:#1b1c1f;font:800 24px/1 var(--disp,Impact,sans-serif);box-shadow:0 3px 0 #8d887b;padding:0}.kp button:active{transform:translateY(2px);box-shadow:0 1px 0 #8d887b}
.kp .no{background:#4a4d53;color:#8b8e94;box-shadow:0 3px 0 #2b2d31}.kp .ye{background:#ffb21a}.kp .ok{background:#34c759}.kp .ac{background:#2f8cff;color:#fff;box-shadow:0 3px 0 #17508f;font-size:18px}.kp .de{background:#c2453b;color:#fff;box-shadow:0 3px 0 #6d221c;font-size:18px}
.lcd{background:#0b1a12;border:2px solid #29332d;border-radius:8px;padding:10px;min-width:210px;display:flex;flex-direction:column;gap:5px;justify-content:flex-start;font-variant-numeric:tabular-nums}
.lcd .r{display:flex;gap:6px}.lcd .r i{width:42px;height:32px;border-radius:4px;display:flex;align-items:center;justify-content:center;font:800 22px/1 var(--disp,monospace);font-style:normal;background:#13281c;color:#7dffb0}.lcd .r i.no{background:#25302a;color:#7d8a82}.lcd .r i.ye{background:#ffb21a;color:#17130a}.lcd .r i.ok{background:#34c759;color:#06210e}.lcd .r i.cu{outline:2px solid #7dffb0}
.cg{display:grid;gap:4px;padding:10px;margin:auto}.cg button{border:0;padding:0;border-radius:6px;background:#12171c;position:relative}.cg svg{width:100%;height:100%;transition:transform .14s}
@media (orientation:portrait){.hm-card{gap:12px}.hm-body{flex-direction:column;align-items:center}.hm-tt b{font-size:24px}.kp{grid-template-columns:repeat(3,84px)}.kp button{height:56px}.hm-wide{width:100%}}
@media (max-height:420px){.hm-tt b{font-size:20px}.kp button{height:46px}.lcd .r i{height:28px}}
@media (prefers-reduced-motion:reduce){.hm-res,.hm-shake{animation:none}}`;
const NS='http://www.w3.org/2000/svg';
export const h=(t,a={},...c)=>{const svg=/^(svg|g|path|circle|rect|line|text|defs|linearGradient|radialGradient|stop|polygon|ellipse|clipPath)$/.test(t),e=svg?document.createElementNS(NS,t):document.createElement(t);for(const k in a){if(k==='on')for(const n in a.on)e.addEventListener(n,a.on[n],{passive:false});else if(k==='css')e.style.cssText=a.css;else if(k==='text')e.textContent=a.text;else if(a[k]!=null&&a[k]!==false)e.setAttribute(k,a[k])}for(const x of c.flat())if(x!=null)e.append(x);return e};
export const addCSS=(id,css)=>{if(!document.getElementById(id)){const s=document.createElement('style');s.id=id;s.textContent=css.replace(/(^|[},{\n]\s*)(\.(?:hm|pb|rs|kp|lcd|cg)\b)/g,'$1#ui $2');document.head.append(s)}};
const portrait=()=>innerHeight>innerWidth;
const svgPt=(s,e)=>{const m=s.getScreenCTM().inverse();return{x:e.clientX*m.a+e.clientY*m.c+m.e,y:e.clientX*m.b+e.clientY*m.d+m.f}};

export function mini(G){
 if(G._mini)return G._mini;const K=kit(G),M=G._mini={current:null,run,tick};let queue=Promise.resolve();
 function run(type,o={}){const p=queue.then(()=>open(type,o));queue=p.catch(()=>{});return p}
 function open(type,o){addCSS('hm-css',CSS);return new Promise(res=>{
   const g={type,o,diff:o.diff||0,t:o.time||0,limit:!!o.time,over:0,rng:makeRng(o.seed||Math.random()*1e9),ended:false};
   const time=h('div',{class:'hm-time'}),sub=h('span',{text:o.sub||''}),body=h('div',{class:'hm-body'}),card=h('div',{class:'hm-card'},h('div',{class:'hm-head'},h('div',{class:'hm-tt'},h('b',{text:o.title||''}),sub),time,h('button',{class:'hm-x',text:'✕','aria-label':'Abbrechen',on:{click:()=>finish(false,true)}})),body);
   const el=h('div',{class:'hm','data-mini':type},card);Object.assign(g,{el,card,body,time,sub,hint:t=>{sub.textContent=t},shake:()=>{card.classList.remove('hm-shake');void card.offsetWidth;card.classList.add('hm-shake')},win:()=>finish(true),lose:()=>finish(false),sfx:(n,v=.6,rate=1)=>K.sfx(n,{vol:v,rate})});
   el.addEventListener('contextmenu',e=>e.preventDefault());
   let close=mount(G,el);
   function finish(ok,cancelled){if(g.ended)return;g.ended=true;g.ok=ok;g.cancelled=!!cancelled;g.game.stop?.();if(!cancelled){g.sfx(ok?'pickup':'ui_error',.8);el.append(h('div',{class:'hm-res '+(ok?'g':'r'),text:ok?(o.okText||'Geschafft'):(o.failText||'Vermasselt')}))}g.over=cancelled?.01:.85}
   g.done=()=>{close();M.current=null;res({ok:!!g.ok,cancelled:g.cancelled,score:g.score??(g.limit?g.t/o.time:1)})};
   M.current=g;g.game=GAMES[type](g);g.solve=()=>g.game.solve?g.game.solve():g.win()})}
 function tick(dt){const g=M.current;if(!g)return;if(g.ended){g.over-=dt;if(g.over<=0)g.done();return}
   if(g.limit){g.t-=dt;const s=Math.max(0,g.t).toFixed(g.t<10?1:0);if(s!==g._s){g._s=s;g.time.textContent=s;g.time.classList.toggle('low',g.t<8)}if(g.t<=0){g.lose();return}}
   g.game.tick?.(dt)}
 return M}
// Put a full-screen element on the UI (G.ui.panel when present, plain overlay otherwise). returns close()
export function mount(G,el){let done=false;try{if(G.ui.panel){const p=G.ui.panel(el,{bare:true,full:true});if(el.isConnected)return()=>{if(done)return;done=true;try{p&&p.close&&p.close()}catch(e){}el.remove()}}}catch(e){console.warn('[panel]',e)}
 G.uiRoot.append(el);G.input.lock();return()=>{if(done)return;done=true;el.remove();G.input.unlock()}}

const COL=['#e8412f','#2f8cff','#f7c62b','#2fc46a','#f3efe6','#b45cff'],SYM=['▲','●','■','★','✚','◆'];
const GAMES={
 /* connect every wire to the terminal shown in the schematic; the sabotage wire must stay loose */
 wires(g){const n=4+Math.min(1,g.diff),trap=g.diff>=1,P=portrait(),H=P?430:262,W=P?360:Math.round(H*Math.min(800,innerWidth-24)/Math.min(262,innerHeight-82)),R=g.rng,N=n+(trap?1:0);const sh=a=>{for(let i=a.length-1;i>0;i--){const j=R.int(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
   const cols=sh([0,1,2,3,4,5]).slice(0,N),left=sh(cols.slice()),syms=sh([0,1,2,3,4,5]).slice(0,n),right=sh(cols.slice(0,n)),trapC=trap?cols[n]:-1,symOf=c=>syms[cols.indexOf(c)];
   g.hint(trap?'Zieh jedes Kabel an sein Symbol. Das Kabel mit ⚡ ist die Sabotageleitung: Finger weg.':'Zieh jedes Kabel an das Symbol aus dem Schaltplan.');
   const y=(i,m)=>62+(H-86)*(m===1?.5:i/(m-1)),lx=P?46:70,rx=W-(P?46:70),done=new Set(),wires={};
   const svg=h('svg',{viewBox:`0 0 ${W} ${H}`,class:'hm-plate hm-wide',css:P?'width:100%;max-height:70vh':'height:min(262px,calc(100vh - 82px));width:100%'});
   // schematic strip
   const strip=h('g');const cw=Math.min(120,(W-40)/N);cols.forEach((c,i)=>{const x=W/2+cw*(i+.5-N/2);strip.append(h('rect',{x:x-cw/2+4,y:8,width:cw-8,height:30,rx:5,fill:'#0f1216'}),h('line',{x1:x-cw/2+12,y1:23,x2:x+2,y2:23,stroke:COL[c],'stroke-width':7,'stroke-linecap':'round'}),h('text',{x:x+cw/4,y:30,fill:'#f3efe6','font-size':19,'text-anchor':'middle',text:c===trapC?'⚡':SYM[symOf(c)]}))});svg.append(strip);
   const L=h('g'),D=h('g'),E=h('g');svg.append(E,L,D);
   right.forEach((c,i)=>{const yy=y(i,n);E.append(h('rect',{x:rx-22,y:yy-20,width:W-rx+22,height:40,rx:6,fill:'#14171b',stroke:'#59616c'}),h('circle',{cx:rx,cy:yy,r:13,fill:'#090a0c',stroke:'#8c949f','stroke-width':3}),h('text',{x:rx+30,y:yy+8,fill:'#f3efe6','font-size':22,'text-anchor':'middle',text:SYM[symOf(c)]}));});
   const path=(x0,y0,x1,y1)=>`M${x0} ${y0}C${x0+(x1-x0)*.45} ${y0} ${x1-(x1-x0)*.45} ${y1+14} ${x1} ${y1}`;
   left.forEach((c,i)=>{const yy=y(i,N);const p=h('path',{d:path(0,yy,lx+26,yy),stroke:COL[c],'stroke-width':11,fill:'none','stroke-linecap':'round'}),q=h('circle',{cx:lx+26,cy:yy,r:9,fill:'#d99a4e',stroke:'#7b4d1c','stroke-width':3});L.append(p,q);wires[c]={p,q,y:yy}});
   let drag=null;const set=(c,x,yy)=>{const w=wires[c];w.p.setAttribute('d',path(0,w.y,x,yy));w.q.setAttribute('cx',x);w.q.setAttribute('cy',yy)};const home=c=>set(c,lx+26,wires[c].y);
   const connect=(c,i)=>{if(c!==trapC&&right[i]===c){done.add(c);set(c,rx,y(i,n));wires[c].q.setAttribute('fill','#34c759');g.sfx('ui_tap',.7,1.2);if(done.size===n)g.win()}else{home(c);g.shake();g.sfx('ui_error');g.t-=c===trapC?9:5;g.errors=(g.errors||0)+1}};
   svg.addEventListener('pointerdown',e=>{const p=svgPt(svg,e);let b=32,k=null;for(const c of left)if(!done.has(c)){const d=Math.abs(p.y-wires[c].y);if(p.x<lx+90&&d<b){b=d;k=c}}if(k!==null){drag=k;try{svg.setPointerCapture(e.pointerId)}catch{}set(k,p.x,p.y);L.append(wires[k].p,wires[k].q)}});
   svg.addEventListener('pointermove',e=>{if(drag===null)return;const p=svgPt(svg,e);set(drag,p.x,p.y)});
   const up=e=>{if(drag===null)return;const p=svgPt(svg,e),c=drag;drag=null;let hit=-1;right.forEach((_,i)=>{if(p.x>rx-55&&Math.abs(p.y-y(i,n))<30)hit=i});if(hit<0||done.has(right[hit]))home(c);else connect(c,hit)};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',()=>{if(drag!==null){home(drag);drag=null}});
   g.body.append(svg);return{solve(){right.forEach((c,i)=>{if(!done.has(c))connect(c,i)})},pairs:()=>right.map((c,i)=>({from:[lx+26,wires[c].y],to:[rx,y(i,n)]})),svg}},

 /* drag = angle of the pick, hold = turn the cylinder */
 lockpick(g){const stages=1+g.diff,tol=[10,7,5][g.diff],R=g.rng;let st=0,ang=0,turn=0,hold=false,stress=0,picks=g.o.picks||4,sweet;const next=()=>{sweet=R.range(-78,78);ang=0;turn=0;stress=0};next();
   g.hint('Links ziehen: Dietrich bewegen. Rechts halten: Schloss drehen. Zittert er, lass los.');
   const cyl=h('g'),pick=h('g'),dots=h('g'),info=h('div',{css:'font-size:15px;text-align:center'});
   const svg=h('svg',{viewBox:'0 0 300 260',css:portrait()?'width:min(100%,360px)':'height:min(270px,calc(100vh - 82px));aspect-ratio:300/260'},h('defs',{},h('radialGradient',{id:'lk'},h('stop',{offset:'0','stop-color':'#e2c27a'}),h('stop',{offset:'.75','stop-color':'#a37a35'}),h('stop',{offset:'1','stop-color':'#5b3f17'}))),h('circle',{cx:150,cy:140,r:112,fill:'#23262b',stroke:'#596069','stroke-width':4}),h('circle',{cx:150,cy:140,r:86,fill:'url(#lk)'}),cyl,pick,dots);
   cyl.append(h('circle',{cx:150,cy:140,r:56,fill:'#c49a4c',stroke:'#4d3513','stroke-width':3}),h('path',{d:'M150 108a17 17 0 0 1 9 31l7 43h-32l7-43a17 17 0 0 1 9-31z',fill:'#150f07'}));
   pick.append(h('line',{x1:150,y1:138,x2:150,y2:14,stroke:'#12151a','stroke-width':10,'stroke-linecap':'round'}),h('line',{x1:150,y1:138,x2:150,y2:14,stroke:'#c7ced8','stroke-width':6,'stroke-linecap':'round'}),h('rect',{x:141,y:0,width:18,height:34,rx:5,fill:'#c2453b'}));
   for(let i=0;i<stages;i++)dots.append(h('circle',{cx:150+(i-(stages-1)/2)*22,cy:248,r:7,fill:'#3a3f47'}));
   let lp=null;const area=h('div',{css:'touch-action:none;display:flex;cursor:grab',on:{pointerdown:e=>{lp={id:e.pointerId,x:e.clientX};try{area.setPointerCapture(e.pointerId)}catch{}},pointermove:e=>{if(lp&&lp.id===e.pointerId){if(!hold)ang=clamp(ang+(e.clientX-lp.x)*.45,-90,90);lp.x=e.clientX}},pointerup:()=>{lp=null}}},svg);
   const btn=h('button',{class:'hm-btn',text:'Drehen',css:'min-width:150px;min-height:92px;touch-action:none',on:{pointerdown:e=>{e.preventDefault();hold=true;btn.classList.add('on');try{btn.setPointerCapture(e.pointerId)}catch{}},pointerup:()=>{hold=false;btn.classList.remove('on')},pointercancel:()=>{hold=false;btn.classList.remove('on')}}});
   g.body.append(area,h('div',{class:'hm-col'},info,btn));
   const show=()=>{info.textContent=`Dietriche: ${picks}  ·  Schloss ${Math.min(st+1,stages)}/${stages}`};show();
   return{tick(dt){const err=Math.max(0,Math.abs(ang-sweet)-tol),max=90*clamp(1-err/42),J=hold&&turn>=max-.5&&max<89;if(hold){turn=Math.min(max,turn+150*dt)}else{turn=Math.max(0,turn-260*dt);stress=Math.max(0,stress-dt*1.5)}
       if(J){stress+=dt;if(stress>.75){stress=0;picks--;hold=false;btn.classList.remove('on');g.shake();g.sfx('glass',.5,1.8);show();if(picks<=0){g.lose();return}ang=0}}
       if(turn>=89.5){dots.children[st].setAttribute('fill','#34c759');g.sfx('ui_buy');st++;if(st>=stages){g.win();return}next();hold=false;btn.classList.remove('on');show()}
       const sh=J?Math.sin(G_now()*90)*3:0;cyl.setAttribute('transform',`rotate(${turn.toFixed(1)} 150 140)`);pick.setAttribute('transform',`rotate(${(ang+turn*.25+sh).toFixed(1)} 150 140)`)},
     solve(){ang=sweet;hold=true},state:()=>({ang,sweet,hold,turn,st,picks}),area,btn}},

 /* stethoscope safe dial: three numbers, alternating direction */
 safe(g){const R=g.rng,code=[R.int(12,88),R.int(5,95),R.int(12,88)];while(Math.abs(code[1]-code[0])<15)code[1]=R.int(5,95);while(Math.abs(code[2]-code[1])<15)code[2]=R.int(5,95);
   let v=0,st=0,dir=0,dwell=0,amp=0,last=0,dragA=null,mv=0,ph=0;const want=i=>i%2?-1:1,S=portrait()?320:264;
   const dial=h('g'),bars=[],led=[0,1,2].map(i=>h('div',{css:'width:58px;height:44px;border-radius:6px;background:#0d0f12;border:1px solid #454b54;display:flex;align-items:center;justify-content:center;font:800 24px/1 var(--disp,sans-serif)',text:'--'})),arrow=h('div',{css:'font:800 20px/1.1 var(--disp,sans-serif);text-align:center;color:var(--gold,#ffb21a);text-transform:uppercase'});
   for(let i=0;i<100;i+=2){const a=i*3.6*Math.PI/180,r0=i%10?100:93;dial.append(h('line',{x1:Math.sin(a)*r0,y1:-Math.cos(a)*r0,x2:Math.sin(a)*108,y2:-Math.cos(a)*108,stroke:'#f3efe6','stroke-width':i%10?1.5:3}));if(!(i%10))dial.append(h('text',{x:Math.sin(a)*78,y:-Math.cos(a)*78+6,'text-anchor':'middle','font-size':17,'font-weight':800,fill:'#f3efe6',text:i,transform:`rotate(${i*3.6} ${Math.sin(a)*78} ${-Math.cos(a)*78})`}))}
   dial.prepend(h('circle',{r:112,fill:'#15171b',stroke:'#747c88','stroke-width':3}));dial.append(h('circle',{r:56,fill:'url(#sf)',stroke:'#2a2d33','stroke-width':3}));for(let i=0;i<12;i++)dial.append(h('rect',{x:-3,y:-56,width:6,height:12,rx:2,fill:'#3b4048',transform:`rotate(${i*30})`}));
   const svg=h('svg',{viewBox:'-125 -132 250 262',css:`width:${S}px;height:min(${S*1.05}px,calc(100vh - 82px));touch-action:none`},h('defs',{},h('radialGradient',{id:'sf',cx:'.35',cy:'.3'},h('stop',{offset:'0','stop-color':'#f4f6f8'}),h('stop',{offset:'1','stop-color':'#737b86'}))),h('circle',{r:122,fill:'#2b2f36'}),dial,h('polygon',{points:'-9,-130 9,-130 0,-108',fill:'#ff3b30'}));
   const scope=h('div',{class:'hm-plate',css:'display:flex;align-items:center;gap:3px;height:74px;padding:6px 10px;width:220px;background:#07110c'});for(let i=0;i<24;i++){const b=h('i',{css:'flex:1;height:100%;background:#3ddc84;transform:scaleY(.05);border-radius:2px'});bars.push(b);scope.append(b)}
   g.hint('Dreh langsam. Schlägt das Stethoskop voll aus, kurz stehen bleiben.');
   const turnTo=()=>{arrow.textContent=st>2?'Offen':(want(st)>0?'↻ Rechtsrum':'↺ Linksrum')};turnTo();
   const add=d=>{v+=d;mv=d};
   svg.addEventListener('pointerdown',e=>{const p=svgPt(svg,e);dragA=Math.atan2(p.x,-p.y);try{svg.setPointerCapture(e.pointerId)}catch{}});svg.addEventListener('pointermove',e=>{if(dragA===null)return;const p=svgPt(svg,e),a=Math.atan2(p.x,-p.y);add(-wrap(a-dragA)/(Math.PI*2)*100*.5*-1);dragA=a});const up=()=>{dragA=null};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
   g.body.append(svg,h('div',{class:'hm-col',css:'align-items:center'},arrow,scope,h('div',{css:'display:flex;gap:8px'},led)));
   // v grows when turning right; number under the pointer = (-v) mod 100
   const num=()=>((-v%100)+100)%100;
   return{tick(dt){const n=num(),c=code[st];let d=Math.abs(n-c);d=Math.min(d,100-d);if(Math.abs(v-last)>.02)dir=Math.sign(v-last);if(Math.floor(v)!==Math.floor(last))g.sfx('ui_tap',.12+.25*amp,1.6);const good=dir===want(st)||d<1.4;last=v;
       const target=good?clamp(1-(d-1)/11):.08;amp+=(target-amp)*Math.min(1,dt*10);ph+=dt*9;for(let i=0;i<24;i++)bars[i].style.transform=`scaleY(${Math.max(.05,amp*amp*(.55+.45*Math.sin(ph*2+i*1.7)*Math.sin(ph+i*.6)))})`;scope.style.boxShadow=d<1.4?'0 0 0 3px #34c759':'none';
       if(d<1.4&&good){dwell+=dt;if(dwell>.42){led[st].textContent=String(c).padStart(2,'0');led[st].style.color='#34c759';g.sfx('vault',.5,1.5);st++;dwell=0;turnTo();if(st>2){g.win();return}}}else dwell=0;
       dial.setAttribute('transform',`rotate(${(v*3.6).toFixed(2)})`)},
     solve(){if(st<3){const c=code[st];v=-c;last=v-.5*want(st)}},state:()=>({n:num(),code,st,v}),setV:x=>{last=v;v=x},svg}},

 /* four-digit code, coloured feedback after each attempt */
 keypad(g){const R=g.rng,D=[1,2,3,4,5,6,7,8,9,0];const len=4,tries=[8,7,6][g.diff];const pool=D.slice();const code=g.o.code||Array.from({length:len},()=>pool.splice(R.int(0,pool.length-1),1)[0]);const known=g.o.known||0;let cur=[],n=0;
   g.hint('Grün: richtig. Gelb: falsche Stelle. Grau: kommt nicht vor.'+(known?' Die blauen Ziffern kennt ihr schon.':''));
   const lcd=h('div',{class:'lcd'}),keys={},foot=h('div',{css:'font-size:14px;color:#8fd9ae'});const rows=[];const row=()=>{const cells=Array.from({length:len},(_,i)=>h('i',{class:i===0?'cu':''}));const r=h('div',{class:'r'},cells);rows.push(cells);lcd.insertBefore(r,foot);while(rows.length>(innerHeight<420?6:8)){rows.shift();lcd.firstChild.remove()}return cells};lcd.append(foot);
   let cells=row();const paint=()=>{cells.forEach((c,i)=>{c.textContent=cur[i]??(i<known?code[i]:'');c.style.color=cur[i]===undefined&&i<known?'#6db6ff':'';c.className=i===cur.length?'cu':''});foot.textContent=`Versuche: ${tries-n}`};
   const press=k=>{if(g.ended)return;g.sfx('ui_tap',.5,1+k*.05);if(cur.length<len){cur.push(k);paint()}};
   const enter=()=>{if(cur.length<len){g.shake();return}n++;let ok=0;cur.forEach((k,i)=>{const s=code[i]===k?'ok':code.includes(k)?'ye':'no';if(s==='ok')ok++;cells[i].className=s;cells[i].style.color='';const b=keys[k];if(!b.classList.contains('ok'))b.className=s});if(ok===len){g.win();return}g.sfx('ui_error',.6);if(n>=tries){foot.textContent='Code war '+code.join('');g.lose();return}cur=[];cells=row();paint()};
   const pad=h('div',{class:'kp hm-plate'});for(const k of [1,2,3,4,5,6,7,8,9,'C',0,'OK']){const b=h('button',{text:k==='C'?'⌫':k,class:k==='C'?'de':k==='OK'?'ac':'','aria-label':k==='C'?'Löschen':String(k),on:{click:()=>k==='C'?(cur.pop(),paint()):k==='OK'?enter():press(k)}});keys[k]=b;pad.append(b)}
   for(let i=0;i<(g.o.ruled||0);i++){const w=D.filter(d=>!code.includes(d));const k=w[(i*3+R.int(0,2))%w.length];keys[k].className='no'}
   paint();g.body.append(lcd,pad);return{solve(){cur=code.slice();paint();enter()},code,keys}},

 /* hold to press the drill; stay in the green temperature band */
 drill(g){const hard=[[1,1.25,.9,1.5],[1,1.4,1.1,1.7],[1.2,1.6,1.2,2]][g.diff];let heat=.25,depth=0,hold=false,jam=0,cool=3,coolT=0,rot=0,lay=0,snd=null;const P=portrait(),W=P?360:470,H=P?230:200;
   g.hint('Halten zum Bohren, loslassen zum Abkühlen. Bleib im grünen Bereich.');
   const x0=P?150:200,wL=(W-x0-24)/4,bit=h('g'),holes=h('g'),spark=h('g'),svg=h('svg',{viewBox:`0 0 ${W} ${H}`,class:'hm-plate hm-wide',css:P?'width:100%':'flex:1;min-width:0;max-height:calc(100vh - 82px)'});
   const cy=H/2;for(let i=0;i<4;i++)svg.append(h('rect',{x:x0+i*wL,y:14,width:wL-3,height:H-28,fill:['#7b838e','#59616c','#8d8064','#444a53'][i]}),h('text',{x:x0+(i+.5)*wL,y:H-24,'font-size':13,fill:'#fff','text-anchor':'middle',text:['Stahl','Panzer','Beton','Riegel'][i]}));
   const hole=h('rect',{x:x0,y:cy-9,width:0,height:18,fill:'#0a0b0d'});svg.append(hole,bit,spark);
   bit.append(h('rect',{x:-135,y:-34,width:92,height:68,rx:9,fill:'#d8432f'}),h('rect',{x:-118,y:24,width:28,height:62,rx:6,fill:'#26292e'}),h('rect',{x:-46,y:-16,width:22,height:32,fill:'#30343a'}));const steel=h('rect',{x:-26,y:-7,width:200,height:14,fill:'#c9d0d8'}),fl=h('g');bit.append(steel,fl);for(let i=0;i<12;i++)fl.append(h('line',{x1:i*17,y1:-7,x2:i*17+8,y2:7,stroke:'#5c646e','stroke-width':3}));bit.append(h('polygon',{points:'174,-7 190,0 174,7',fill:'#eef2f6'}));
   for(let i=0;i<8;i++)spark.append(h('line',{stroke:'#ffd35a','stroke-width':3,'stroke-linecap':'round',opacity:0}));
   const hm=h('div',{css:'position:absolute;top:0;bottom:0;width:4px;background:#fff;left:0'}),hb=h('div',{class:'hm-meter',css:'height:26px;background:linear-gradient(90deg,#244a6b 0 35%,#1f7a3d 45% 72%,#c98412 80%,#d12c20 92%)'},hm),dp=h('i'),dl=h('span',{text:'0 %'}),st=h('span',{text:'kalt'});
   const btn=h('button',{class:'hm-btn',text:'Bohren',css:'min-height:78px;flex:1.6;touch-action:none',on:{pointerdown:e=>{e.preventDefault();hold=true;btn.classList.add('on');try{btn.setPointerCapture(e.pointerId)}catch{}},pointerup:()=>{hold=false;btn.classList.remove('on')},pointercancel:()=>{hold=false;btn.classList.remove('on')}}});
   const cb=h('button',{class:'hm-btn b',text:'Kühlen 3',css:'flex:1;min-height:78px;font-size:17px;padding:0 8px',on:{click:()=>doCool()}});const doCool=()=>{if(cool>0){cool--;coolT=.6;cb.textContent='Kühlen '+cool;cb.disabled=!cool;g.sfx('splash',.4,1.6)}};
   g.body.append(svg,h('div',{class:'hm-col',css:P?'width:100%':'width:290px'},h('div',{},h('div',{class:'hm-lab'},h('span',{text:'Temperatur'}),st),hb),h('div',{},h('div',{class:'hm-lab'},h('span',{text:'Bohrtiefe'}),dl),h('div',{class:'hm-meter'},dp)),h('div',{css:'display:flex;gap:8px;margin-top:4px'},btn,cb)));
   return{stop(){snd?.stop?.()},tick(dt){lay=Math.min(3,Math.floor(depth*4));const k=hard[lay];if(jam>0){jam-=dt;heat=Math.max(.3,heat-dt*.22);st.textContent='Klemmt!';if(jam<=0)btn.disabled=false}else{if(hold){heat+=dt*.34*k*(1.15-heat*.35);const good=heat>.4&&heat<.76;depth+=dt*(good?.075:heat<=.4?.018:.05)/Math.sqrt(k)*(g.o.speed||1);rot+=dt*900;if(!snd)snd=K_loop(g)}else{heat-=dt*.24;if(snd){snd.stop?.();snd=null}}if(coolT>0){coolT-=dt;heat-=dt*.7}heat=clamp(heat,.05,1.02);st.textContent=heat<.4?'zu kalt':heat<.76?'perfekt':heat<.92?'heiß':'kritisch';if(heat>=1){jam=2.6;hold=false;btn.classList.remove('on');btn.disabled=true;g.shake();g.sfx('crash_s',.6);snd?.stop?.();snd=null;g.t-=4;g.jams=(g.jams||0)+1}}
       const x=x0+depth*(W-x0-24);hole.setAttribute('width',Math.max(0,x-x0).toFixed(1));bit.setAttribute('transform',`translate(${(x-190).toFixed(1)} ${(cy+(hold?Math.sin(rot)*1.2:0)).toFixed(1)})`);fl.setAttribute('transform',`translate(${(rot*.05%17-17).toFixed(1)} 0)`);const gl=clamp((heat-.5)*2);steel.setAttribute('fill',`rgb(${201+54*gl|0},${208-120*gl|0},${216-180*gl|0})`);
       for(let i=0;i<8;i++){const s=spark.children[i],on=hold&&heat>.3;s.setAttribute('opacity',on?1:0);if(on){const a=2.2+Math.random()*1.9,l=8+Math.random()*26*heat;s.setAttribute('x1',Math.min(x,x));s.setAttribute('y1',cy);s.setAttribute('x2',x+Math.cos(a)*l*1.6);s.setAttribute('y2',cy+Math.sin(a)*l*1.6)}}
       hm.style.left=(heat*98).toFixed(1)+'%';dp.style.transform=`scaleX(${depth})`;dl.textContent=Math.floor(depth*100)+' %';if(depth>=1){snd?.stop?.();snd=null;g.win()}},
     solve(){depth=1},state:()=>({heat,depth,jam}),setHold:v=>{if(!jam||jam<=0)hold=v}}},

 /* rotate the tiles until the data line runs from entry to exit */
 circuit(g){const P=portrait(),C=P?[4,4,5][g.diff]:[5,6,7][g.diff],Rn=P?[4,5,6][g.diff]:[3,4,4][g.diff],R=g.rng,N=C*Rn;   // side bits: 1 up 2 right 4 down 8 left
   const id=(x,y)=>y*C+x,sy=R.int(0,Rn-1);let pathC,ey;for(;;){const seen=new Set();let x=0,y=sy;pathC=[[x,y]];seen.add(id(x,y));let ok=true;while(ok){if(x===C-1&&R()<.55)break;const o=[[1,0],[0,1],[0,-1],[1,0]].filter(([a,b])=>x+a<C&&y+b>=0&&y+b<Rn&&!seen.has(id(x+a,y+b)));if(!o.length){ok=x===C-1;break}const [a,b]=R.pick(o);x+=a;y+=b;seen.add(id(x,y));pathC.push([x,y])}if(ok&&pathC.length>=C+1){ey=y;break}}
   const T=new Array(N).fill(0),rot=new Array(N).fill(0),vis=new Array(N).fill(0),bitOf=(a,b)=>a>0?2:a<0?8:b>0?4:1;pathC.forEach(([x,y],i)=>{const p=i?pathC[i-1]:[-1,y],q=i<pathC.length-1?pathC[i+1]:[C,y];T[id(x,y)]=bitOf(p[0]-x,p[1]-y)|bitOf(q[0]-x,q[1]-y)});for(let i=0;i<N;i++)if(!T[i])T[i]=R.pick([5,3,3,7]);
   const spin=(m,k)=>{for(;k>0;k--)m=(m<<1|m>>3)&15;return m};const sol=rot.slice();for(let i=0;i<N;i++){rot[i]=R.int(0,3);vis[i]=rot[i]}{const [fx,fy]=pathC[0];if(spin(T[id(fx,fy)],rot[id(fx,fy)])===T[id(fx,fy)]){rot[id(fx,fy)]=(rot[id(fx,fy)]+1)%4;vis[id(fx,fy)]=rot[id(fx,fy)]}}
   const aw=Math.min(innerWidth-70,760),ah=innerHeight-(P?220:100),sz=Math.floor(Math.min((aw-20)/C,(ah-20)/Rn,84))-4,cells=[];g.hint('Tippe die Bauteile, bis die Leitung von links nach rechts durchläuft.');
   const grid=h('div',{class:'cg hm-plate',css:`grid-template-columns:repeat(${C},${sz}px);grid-auto-rows:${sz}px`});
   for(let i=0;i<N;i++){const s=h('svg',{viewBox:'0 0 60 60'});const m=T[i];const ln=[];if(m&1)ln.push('M30 30V0');if(m&2)ln.push('M30 30H60');if(m&4)ln.push('M30 30V60');if(m&8)ln.push('M30 30H0');const p=h('path',{d:ln.join(''),stroke:'#5a6470','stroke-width':12,fill:'none','stroke-linecap':'butt'}),c=h('circle',{cx:30,cy:30,r:9,fill:'#5a6470'});s.append(p,c);const b=h('button',{'aria-label':'Bauteil '+(i+1),on:{click:()=>turn(i)}},s);cells.push({s,p,c});grid.append(b)}
   const tip=(t,y,l)=>h('div',{css:`display:grid;grid-auto-rows:${sz}px;gap:4px;padding:10px 0;align-content:center;width:26px;margin:${P?'0':'auto 0'}`},Array.from({length:Rn},(_,r)=>h('div',{css:'display:flex;align-items:center;justify-content:center;font-size:22px;color:'+(l?'#34c759':'#ffb21a'),text:r===y?t:''})));
   const wrap2=h('div',{css:'display:flex;align-items:center;justify-content:center'},tip('▶',sy,1),grid,tip('▶',ey,0));g.body.append(wrap2);
   const flow=()=>{const on=new Set(),st=[[0,sy,8]];let win=false;while(st.length){const [x,y,f]=st.pop();if(x<0||y<0||x>=C||y>=Rn)continue;const i=id(x,y),m=spin(T[i],rot[i]);if(!(m&f)||on.has(i))continue;on.add(i);if(x===C-1&&y===ey&&m&2)win=true;if(m&1)st.push([x,y-1,4]);if(m&2)st.push([x+1,y,8]);if(m&4)st.push([x,y+1,1]);if(m&8)st.push([x-1,y,2])}for(let i=0;i<N;i++){const c=on.has(i)?(win?'#34c759':'#ffb21a'):'#5a6470';cells[i].p.setAttribute('stroke',c);cells[i].c.setAttribute('fill',c);cells[i].s.style.transform=`rotate(${vis[i]*90}deg)`}return win};
   const turn=i=>{if(g.ended)return;rot[i]=(rot[i]+1)%4;vis[i]++;g.sfx('ui_tap',.5);if(flow())g.win()};flow();return{solve(){for(const [x,y] of pathC){const i=id(x,y);while(rot[i]!==sol[i]&&!g.ended)turn(i)}}}},

 /* tap when the shrinking ring meets the circle */
 arm(g){const S=g.o.strength??(.3+g.diff*.22),P=portrait();let bar=0,ph=1,sp=.95,combo=0,flash=0,fc='#fff',wind=1.2;g.hint('Drück genau dann, wenn der Ring den Kreis trifft.');
   const arms=h('g'),ring=h('circle',{cx:0,cy:0,r:70,fill:'none',stroke:'#ffb21a','stroke-width':7}),core=h('circle',{cx:0,cy:0,r:34,fill:'#23262b',stroke:'#f3efe6','stroke-width':4}),txt=h('text',{x:0,y:6,'text-anchor':'middle','font-size':17,'font-weight':800,fill:'#f3efe6',text:'JETZT'});
   const skin2=g.o.skin||'#8d5a3b';const svg=h('svg',{viewBox:'-200 -120 400 230',css:P?'width:100%':'height:min(270px,calc(100vh - 84px));flex:1;min-width:0'},h('rect',{x:-200,y:72,width:400,height:38,rx:6,fill:'#5b3a20'}),h('rect',{x:-200,y:72,width:400,height:7,fill:'#83552f'}),arms);
   // two forearms meeting in the middle
   arms.append(h('path',{d:'M-150 78L-96 78L-8 -42L-34 -62Z',fill:'#e0a982'}),h('path',{d:'M-168 78L-96 78L-84 60L-122 24Z',fill:'#2f4d73'}),h('path',{d:'M150 78L96 78L8 -42L34 -62Z',fill:skin2}),h('path',{d:'M172 78L96 78L82 58L124 20Z',fill:'#7c1f1c'}),h('ellipse',{cx:0,cy:-60,rx:34,ry:27,fill:'#e0a982'}),h('path',{d:'M-4 -86q34 0 36 26q0 26 -30 27q18 -26 -6 -53z',fill:skin2}),...[0,1,2,3].map(i=>h('line',{x1:-22+i*3,y1:-74+i*9,x2:0+i*2,y2:-76+i*9,stroke:'#a26d4b','stroke-width':3,'stroke-linecap':'round'})));
   const tgt=h('svg',{viewBox:'-90 -90 180 180',css:`width:${P?210:190}px;height:${P?210:190}px;touch-action:none`},core,txt,ring);const mk=h('i',{css:'left:0;width:100%;transform:scaleX(.5);background:linear-gradient(90deg,#34c759,#34c759)'});
   const btn=h('button',{'aria-label':'Drücken',css:'border:0;background:none;padding:0;touch-action:none',on:{pointerdown:e=>{e.preventDefault();hit()}}},tgt);
   g.body.append(h('div',{class:'hm-col',css:P?'width:100%':'flex:1;min-width:0'},svg,h('div',{class:'hm-lab'},h('span',{text:'Du'}),h('span',{text:g.o.name||'Gegner'})),h('div',{class:'hm-meter',css:'background:#c2453b'},mk)),h('div',{class:'hm-col',css:'align-items:center'},btn));
   const hit=()=>{if(wind>0||g.ended)return;const r=26+ph*60,e=Math.abs(r-34);if(e<5){bar+=.17+combo*.012;combo++;fc='#34c759';g.sfx('punch',.4,1.5)}else if(e<12){bar+=.085;combo=0;fc='#ffb21a';g.sfx('ui_tap',.6)}else{bar-=.075;combo=0;fc='#ff3b30';g.sfx('ui_error',.4)}flash=.18;ph=1;sp=Math.min(1.9,sp+.035)};
   return{hit,state:()=>({ph,bar}),tick(dt){if(wind>0){wind-=dt;txt.textContent=Math.ceil(Math.max(0,wind)/.4)||'JETZT';if(wind<=0)txt.textContent='JETZT'}else{ph-=dt*sp;if(ph<-.05){ph=1;combo=0;bar-=.05}bar-=dt*S*(.09+.05*Math.sin(G_now()*1.7))}flash-=dt;core.setAttribute('fill',flash>0?fc:'#23262b');ring.setAttribute('r',Math.max(4,26+ph*60));bar=clamp(bar,-1,1);arms.setAttribute('transform',`rotate(${(bar*46).toFixed(1)} 0 78)`);mk.style.transform=`scaleX(${(bar+1)/2})`;if(bar>=1)g.win();else if(bar<=-1)g.lose()},solve(){bar=1}}}
};
const G_now=()=>performance.now()/1000;
const K_loop=()=>{try{return window.__G.audio.loop('drill',{vol:.5})}catch{return null}};
