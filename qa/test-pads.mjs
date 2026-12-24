// Touch button editor and save slots, by real touch. node qa/test-pads.mjs
import {launch} from './lib.mjs';let bad=0;const ok=(c,m,x='')=>{console.log((c?'ok   ':'FAIL ')+m,typeof x==='string'?x:JSON.stringify(x));if(!c)bad++};
const near=(a,b,d=2)=>Math.abs(a-b)<=d;
for(const [w,h] of [[844,390],[390,844]]){
  const g=await launch({w,h,touch:true,q:'forcetouch=1&off=police,traffic,peds,missions,audio,buildings,props&tier=0'}),{ev,page}=g,cdp=await page.context().newCDPSession(page);const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
  const tick=n=>ev(n=>{for(let i=0;i<n;i++)__G.step(1/60)},n);const mid=s=>ev(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,r.width]},s);const tap=async s=>{const [x,y]=await mid(s);await T('touchStart',[[x,y]]);await T('touchEnd',[]);await page.waitForTimeout(40)};
  const drag=async(s,x,y)=>{const a=await mid(s);await T('touchStart',[[a[0],a[1]]]);for(let i=1;i<=4;i++)await T('touchMove',[[a[0]+(x-a[0])*i/4,a[1]+(y-a[1])*i/4]]);await T('touchEnd',[]);await page.waitForTimeout(40);
    // synthetic touches: headless Chromium never sends the click of the first tap after a swipe, on a bare page as well. Spend it on empty ground
    await T('touchStart',[[w/2,h*.55]]);await T('touchEnd',[]);await page.waitForTimeout(20)};
  await tick(20);const t=`${w}x${h}`,j0=await mid('#ctl [data-b=jump]'),f0=await mid('#ctl [data-b=fire]');await ev(()=>{__G.ui.editPads('foot')});await tick(2);await g.shot(`qa/out/pads-${w}.png`);
  const e0=await mid('.pads [data-p=jump]');ok(near(e0[0],j0[0])&&near(e0[1],j0[1]),t+' editor shows the real place',[e0,j0]);
  const all=await ev(()=>{const o=[];for(const m of ['foot','car','heli']){const s=Object.values(__G.ui.controls.spots(m));for(const a of s)for(const b of s)if(a.id<b.id&&Math.hypot(a.x-b.x,a.y-b.y)<(a.d+b.d)/2-2)o.push(m+':'+a.id+'/'+b.id)}return o});ok(!all.length,t+' standard layout has no overlaps',all);
  // to a free spot, onto another button, onto the pause button
  const X=w>h?560:60,Y=w>h?180:620;await drag('.pads [data-p=jump]',X,Y);let e=await mid('.pads [data-p=jump]');ok(near(e[0],X)&&near(e[1],Y),t+' button follows the finger',e);
  await drag('.pads [data-p=jump]',f0[0],f0[1]);e=await mid('.pads [data-p=jump]');ok(near(e[0],X)&&near(e[1],Y),t+' refuses a taken spot',e);
  const p=await mid('#sys button:last-child');await drag('.pads [data-p=jump]',p[0],p[1]);e=await mid('.pads [data-p=jump]');ok(near(e[0],X)&&near(e[1],Y),t+' keeps the pause button free',e);
  await tap('.pads [aria-label="Größer"]');const big=await mid('.pads [data-p=jump]');ok(big[2]>e[2]+3,t+' button grows',[e[2],big[2]]);
  await tap('.pads .btn.pri');await tick(3);const j1=await mid('#ctl [data-b=jump]');ok(near(j1[0],X)&&near(j1[1],Y)&&near(j1[2],big[2]),t+' game uses the new place',j1);
  await T('touchStart',[[X,Y]]);const on=await ev(()=>__G.input.is('jump'));await T('touchEnd',[]);ok(on&&!await ev(()=>__G.input.is('jump')),t+' moved button jumps');
  const turned=await ev(()=>{const G=__G,s=G.state.d.settings;s.lefty=true;G.ui.controls.layout();const q=G.ui.controls.spots('foot').jump;s.lefty=false;G.ui.controls.layout();return q.x});ok(near(turned,w-X),t+' left-handed mirrors it',turned);
  const kept=await ev(()=>JSON.parse(localStorage.getItem('bordstein.settings')).pads);ok(!!kept?.[w>h?'foot':'footP']?.jump,t+' stored for this orientation',kept);
  await ev(()=>{__G.ui.editPads('foot')});await tick(2);await page.evaluate(()=>[...document.querySelectorAll('.pads .btn')].find(b=>/Zur/.test(b.textContent)).click());await tap('.pads .btn.pri');await tick(3);const j2=await mid('#ctl [data-b=jump]');ok(near(j2[0],j0[0])&&near(j2[1],j0[1])&&near(j2[2],j0[2]),t+' reset',j2);
  for(const m of ['car','heli']){await ev(m=>{__G.ui.editPads(m)},m);await tick(2);await g.shot(`qa/out/pads-${w}-${m}.png`);await tap('.pads .btn.pri')}
  if(w>h){ // ---- saves ----
    const r=await ev(async()=>{const S=__G.state,o={};const now=Date.now;let t=now();Date.now=()=>t;for(let i=0;i<3;i++)S.remove(i);
      S.d.cash=111;S.save(1);o.nobak=S.backup(1);S.d.cash=222;t+=60e3;S.save(1);o.bak1=S.backup(1).d.cash;S.d.cash=333;t+=60e3;S.save(1);o.bak2=S.backup(1).d.cash;S.d.cash=444;t+=20*60e3;S.save(1);o.bak3=S.backup(1).d.cash;
      o.restored=S.restore(1)&&S.peek(1).cash;o.undo=S.backup(1).d.cash;S.restore(1);
      localStorage.setItem('bordstein.save.1','{"cash":4');o.broken=S.peek(1)?.cash;o.loads=S.load(1)&&S.d.cash;S.d.cash=444;S.save(1);
      const old=S.d.id;S.reset();S.d.cash=5;S.save(1);o.other=S.backup(1).d.cash;t+=30*60e3;S.save(1);o.otherKept=S.backup(1).d.id===old;
      const text=await S.exportSlot(1);o.len=text.length;const d=await S.readExport('Mein Stand:\n'+text.slice(0,50)+'\n'+text.slice(50));o.round=d.cash;S.put(2,d);o.put=S.peek(2).cash;
      o.err={};const E=async(k,x)=>{try{await S.readExport(x);o.err[k]='accepted'}catch(e){o.err[k]=e.message}};await E('junk','hallo');await E('cut',text.slice(0,-9));await E('empty','');
      const {encode}=await import('/src/core/savefile.js');const base=JSON.parse(JSON.stringify(S.d));await E('newer',await encode({...base,v:99}));await E('shape',await encode({...base,cash:'<b>1</b>'}));await E('list',await encode([1]));await E('miss',await encode({v:1}));
      const x=await S.readExport(await encode({...base,cars:[{id:1,name:'<img src=x onerror=alert(1)>'}],flags:JSON.parse('{"__proto__":{"evil":1}}')}));o.html=x.cars[0].name;o.evil=({}).evil===undefined&&x.flags.evil===undefined;Date.now=now;return o});
    ok(r.nobak===null&&r.bak1===111&&r.bak2===111&&r.bak3===333,'copy moves on every 15 minutes',r);ok(r.restored===333&&r.undo===444,'older state comes back and can be undone');ok(r.broken===333&&r.loads===333,'broken slot falls back to its copy');ok(r.other===444&&r.otherKept,'a new game leaves the old one as copy');
    ok(r.round===5&&r.put===5,'export and import round trip',r.len+' characters');ok(r.err.junk==='format'&&r.err.cut==='checksum'&&r.err.empty==='format'&&r.err.newer==='newer'&&r.err.shape==='shape'&&r.err.list==='shape'&&r.err.miss==='shape','bad text is refused',r.err);ok(!/[<>]/.test(r.html)&&r.evil,'foreign text cannot smuggle markup or prototypes',r.html);
    await ev(()=>{__G.ui.saves()});await tick(2);await g.shot('qa/out/saves.png');await ev(()=>{__G.ui.scr.top().close();__G.ui.settings()});await tick(2);await g.shot('qa/out/settings.png')}
  const er=await g.errors();ok(!er.length,t+' no errors',er.slice(0,3));await g.close()}
console.log(bad?bad+' FAILED':'ALL PASSED');process.exit(bad?1:0);
