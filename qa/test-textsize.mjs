// Text size setting on the phone: sentences grow, nothing leaves the screen. node qa/test-textsize.mjs [shots]
import {launch} from './lib.mjs';let bad=0;const ok=(c,m,x='')=>{console.log((c?'ok   ':'FAIL ')+m,typeof x==='string'?x:JSON.stringify(x));if(!c)bad++};
const g=await launch({w:844,h:390,touch:true,q:'forcetouch=1&off=police,traffic,peds,missions,audio,buildings,props&tier=0'}),{ev,page}=g;
const tick=n=>ev(n=>{for(let i=0;i<n;i++)__G.step(1/60)},n);
const set=v=>ev(v=>{const G=__G;G.state.d.settings.textSize=v;G.ui.saveSettings()},v);
// parts of the text that lie outside the window or outside their own box
const out=sel=>ev(sel=>{const o=[];for(const e of document.querySelectorAll(sel)){const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).visibility==='hidden')continue;if(r.left<-1||r.right>innerWidth+1)o.push([e.id||e.className,Math.round(r.left),Math.round(r.right)]);if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX==='visible'&&getComputedStyle(e).display!=='inline')o.push(['inner',e.id||e.className,e.scrollWidth,e.clientWidth])}return o},sel);
const hgt=s=>ev(s=>{const e=document.querySelector(s);return e?+(parseFloat(getComputedStyle(e).fontSize)*(e.currentCSSZoom||1)).toFixed(1):0},s);
const T='Fahr zum Hafen und hol die Kisten aus Depot 17, bevor die Leute von Falkenhorst dort auftauchen.';
const views={
  hud:[()=>{const u=__G.ui;u.objective('');u.objective(T0);u.subtitle(T0+' Und lass dich nicht erwischen, Kleiner.',60);u.toast('Neuer Kontakt: Schrauber-Ede');u.progress('Beschattung läuft',.4)},'#obj,#sub,.toast,#prog','#sub'],
  options:[()=>{__G.ui.settings()},'.sheet .set,.sheet .set *','.sheet .set'],
  confirm:[()=>{__G.ui.confirm('Spielstand löschen?',T0,{bad:1})},'.sheet .tx,.sheet .btn','.sheet .tx'],
  shop:[()=>{__G.ui.menu({title:'Waffenladen',subtitle:'Nur mit Schein. Oder ohne.',items:[{label:'Schrotflinte „Türsteher“',sub:'Laut, breit, überzeugend',price:4200,group:'Waffen'},{label:'Schutzweste',sub:'Hält eine Weile',price:900,group:'Schutz'},{label:'Munition für alles zusammen',sub:'60 Schuss',price:350,group:'Waffen'}],footer:'Bezahlt wird bar'})},'.menu .it,.menu .it *,.menu .sb','.menu .it'],
  dialog:[()=>{__G.ui.autoDialog=0;__G.ui.dialog([{who:'Schrauber-Ede',text:T0}])},'.dlg .wh,.dlg .tx','.dlg .tx'],
  phone:[()=>{__G.ui.openPhone()},'.phone .ln,.phone .msg',null]};
for(const [w,h] of [[844,390],[390,844]]){await page.setViewportSize({width:w,height:h});await tick(2);
  for(const n in views){const [open,sel,one]=views[n],size={};for(const v of [1,1.3]){await set(v);await ev(([f,t])=>{window.T0=t;(0,eval)('('+f+')')()},[open.toString(),T]);await tick(4);await page.waitForTimeout(120);
      if(one)size[v]=await hgt(one);const o=await out(n==='shop'&&w<h?'.menu .sb,.menu .tabs button':sel);   // upright the goods are a strip to swipe
      if(n==='shop'){const c=await ev(()=>{const t=document.querySelector('.menu .tabs');return[t.clientHeight,t.firstChild.offsetHeight]});ok(c[0]>=c[1],`${w}x${h} shop tabs at ${v} are not squeezed`,c)}ok(!o.length,`${w}x${h} ${n} at ${v} stays inside`,o.slice(0,4));if(process.argv[2]&&v>1)await g.shot(`qa/out/text-${n}-${w}.png`);
      await ev(()=>{const u=__G.ui;for(let i=0;i<4&&u.scr.stack.length;i++)u.scr.top().back();u.objective('');u.subtitle('');u.progress()});await tick(2)}
    if(one)ok(size[1.3]>size[1]*1.25,`${w}x${h} ${n} text grows`,size)}}
await set(1);const e=await g.errors();ok(!e.length,'no errors',e.slice(0,2));await g.close();process.exit(bad?1:0);
