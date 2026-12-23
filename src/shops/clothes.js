// Clothing store (3 tiers), wardrobe with outfit slots, barber. Live try-on on the real player model; nothing is kept unless paid for.
import * as E from './economy.js';
import {openPanel} from './panel.js';
import {money} from '../core/util.js';
/* Item: {id,part,val,sex?,name,tier,price,main:slot,color,colors?,cat}. Own list is only used while characters.ITEMS is empty. */
const SLOT={Head:1,Body:8,Legs:13,Feet:17,Hat:24,Glasses:26,Mask:29,Chain:28,Watch:30,Gloves:32,Vest:35,Bag:20};
const CAT={Body:'top',Legs:'legs',Feet:'shoes',Hat:'head',Glasses:'acc',Mask:'acc',Chain:'acc',Watch:'acc',Gloves:'acc',Bag:'acc',Vest:'acc'};
const TABS=[['top','Oberteile'],['legs','Hosen'],['shoes','Schuhe'],['head','Mützen'],['acc','Accessoires']];
const FRAME={top:'top',legs:'legs',shoes:'feet',head:'head',acc:'head',Bag:'top',Watch:'body',Gloves:'body',Chain:'top',Vest:'top'};
const T=(s,part,l)=>l.map(([val,name,tier,price,color])=>({id:`${s||'x'}_${part}_${val}`,part,val,sex:s,name,tier,price,color}));
const FALLBACK=[
  ...T('m','Body',[['casual','T-Shirt',1,18],['hoodie','Kapuzenpulli',1,38],['farmer','Latzhemd',1,30],['worker','Warnweste',1,34],['beach','Offenes Hemd',2,95],['punk','Lederjacke',2,240],['adventurer','Feldjacke',2,190],['suit','Maßanzug',3,1900]]),
  ...T('m','Legs',[['casual','Jeans',1,28],['farmer','Arbeitsjeans',1,24],['hoodie','Kurze Hose',1,20],['worker','Cargohose',1,36],['beach','Badeshorts',2,60],['punk','Zerrissene Jeans',2,120],['adventurer','Feldhose',2,110],['suit','Anzughose',3,850]]),
  ...T('m','Feet',[['casual','Turnschuhe',1,35],['worker','Arbeitsschuhe',1,45],['hoodie','Sportschuhe',1,48],['beach','Badelatschen',2,40],['punk','Stiefel',2,160],['adventurer','Wanderstiefel',2,150],['suit','Lederschuhe',3,720]]),
  ...T('f','Body',[['casual','Top',1,18],['worker','Warnweste',1,34],['punk','Lederjacke',2,240],['adventurer','Feldjacke',2,190],['soldier','Taktikoberteil',2,170],['dress','Kleid',3,1500],['suit','Blazer',3,1900]]),
  ...T('f','Legs',[['casual','Hose',1,28],['worker','Cargohose',1,36],['punk','Lederhose',2,150],['adventurer','Feldshorts',2,110],['soldier','Taktikhose',2,130],['dress','Rock',3,700],['suit','Anzughose',3,850]]),
  ...T('f','Feet',[['casual','Turnschuhe',1,35],['worker','Arbeitsschuhe',1,45],['punk','Stiefel',2,160],['adventurer','Wanderstiefel',2,150],['soldier','Schnürstiefel',2,170],['dress','Pumps',3,620],['suit','Lederschuhe',3,720]]),
  ...T(null,'Hat',[['cap','Kappe',1,15,'#22252b'],['capback','Kappe verkehrt',1,15,'#b3161d'],['beanie','Wollmütze',1,14,'#16264f'],['bandana','Kopftuch',1,9,'#b3161d'],['bucket','Anglerhut',2,55,'#c8a878'],['headphones','Kopfhörer',2,180,'#14151a'],['fedora','Filzhut',3,540,'#2b2622']]),
  ...T(null,'Glasses',[['square','Kantige Brille',1,20,'#0a0b0e'],['sport','Sportbrille',2,85,'#1f6fd6'],['aviator','Pilotenbrille',3,390,'#2a2118']]),
  ...T(null,'Mask',[['bandana','Halstuch vorm Mund',1,12,'#b3161d'],['ski','Skimaske',1,25,'#141518']]),
  ...T(null,'Gloves',[[1,'Handschuhe',1,16,'#17181a']]),
  ...T('m','Bag',[['adventurer','Rucksack',2,130]]),
];
const HAIRCOL=['#1a120c','#3b2416','#6b4226','#a5673f','#d9b46a','#efe3c0','#8d9096','#f2efe8','#b3161d','#d8488f','#1f6fd6','#2f7d3b'];
const HEADNAME={casual:'Kurz',suit:'Scheitel',hoodie:'Sportlich',beach:'Strandmatte',punk:'Irokese',adventurer:'Wild',farmer:'Strohkopf',worker:'Feierabend',dress:'Offen',soldier:'Zopf'};
export function createClothes(G,H){
  const D=()=>E.ensure(G.state.d),safe=(f,v)=>{try{const r=f();return r===undefined?v:r}catch(e){console.warn('[clothes]',e);return v}};
  const C=()=>G.characters,parts=()=>G.assets.meta.chars.parts,sex=()=>D().look.sex==='f'?'f':'m';
  let cache=null,from=null,crime=0;
  /** Catalogue: the characters module owns the real one; normalise whatever fields it uses. */
  function items(){const src=C().ITEMS;if(cache&&from===src&&cache.n===src?.length)return cache;from=src;const native=src&&src.length;
    const l=(native?src:FALLBACK).map(i=>{const col=i.color||(Array.isArray(i.colors)?i.colors[0]:null)||null;return{id:i.id,part:i.part,sex:i.sex||null,name:i.name,tier:i.tier||1,price:i.price||20,val:i.val??i.value,main:i.slot??i.main??SLOT[i.part],color:typeof col==='string'?col:null,sw:Array.isArray(i.colors)?i.colors.filter(c=>typeof c==='string'):null,cat:i.part==='Head'?'hair':CAT[i.part]||'acc',raw:native?i:null}}).filter(i=>i.name);
    l.n=src?.length;return cache=l}
  const find=id=>items().find(i=>i.id===id);
  const allowed=i=>(!i.sex||i.sex===sex())&&(i.raw||i.val===undefined||!['Head','Body','Legs','Feet','Bag'].includes(i.part)||parts()[`${sex()}_${i.val}_${i.part}`]);
  /** new look with the item on; col overrides the main colour */
  function put(look,i,col){let l;if(i.raw&&C().apply)l=C().apply({...look,colors:{...look.colors}},i.raw,col);else{l={...look,colors:{...look.colors}};l[i.part]=i.val;for(const s of i.part==='Body'?[8,9,10,11,12]:i.part==='Legs'?[13,14,15,16]:i.part==='Feet'?[17,18,19]:[i.main])delete l.colors[s]}
    const c=col||(i.raw?null:i.color);l={...l,colors:{...l.colors}};if(c&&i.main!=null)l.colors[i.main]=c;return l}
  const show=l=>safe(()=>G.player.model.setLook(l,true));
  const revert=()=>safe(()=>G.player.applyLook());
  /** make a look permanent; a real change of outfit helps against a running search once per crime */
  function commit(look){const d=D(),old=JSON.stringify(d.look);d.look=JSON.parse(JSON.stringify(look));revert();if(JSON.stringify(d.look)===old)return;G.bus.emit('clothesChanged',{look:d.look});const p=G.police,s=p?.stars||0;if(s>0&&p.hidden&&!crime){crime=1;safe(()=>s<=2?p.clear():p.setStars(s-1));G.bus.emit('disguise',{by:'clothes'});safe(()=>G.ui.toast(s<=2?'Neues Outfit. Die Beschreibung passt nicht mehr.':'Neues Outfit. Ein Stern weniger.',{kind:'good',icon:'shirt'}))}}
  G.bus.on('wanted',e=>{if(!e||e.stars===0)crime=0});
  const own=id=>D().wardrobe.find(w=>(w.id||w)===id);
  const worn=()=>D().worn??={};
  const wear=(i,col)=>{const d=D(),w=own(i.id);if(w&&col)w.color=col;const l=put(d.look,i,col||w?.color),W=worn();W[i.part]=i.id;if(l.Legs!==d.look.Legs&&i.part==='Body')delete W.Legs;if(l.Body!==d.look.Body&&i.part==='Legs')delete W.Body;if(!l.Hat)delete W.Hat;if(!l.Mask)delete W.Mask;commit(l)};
  const wornItems=()=>Object.values(worn()).map(find).filter(Boolean);
  const off=part=>{const d=D();let l={...d.look,colors:{...d.look.colors}};if(C().ITEMS?.length&&C().remove)l=C().remove(l,part);else delete l[part];delete worn()[part];commit(l)};
  const cur=(i,l)=>l.colors?.[i.main]||i.color||partCol(l,i);
  function partCol(l,i){const p=C().people,c=p?.cast({...l,_c:null}),m=c&&p.meta[c[{Body:'T',Legs:'L',Feet:'F',Head:'H'}[i.part]]]?.mean,v=m&&(m[i.main]||m[{Body:8,Legs:13,Feet:17,Head:1}[i.part]]);return v?'#'+new G.THREE.Color(...v.map(x=>Math.min(1,x))).getHexString():'#8d9096'}
  const swatch=(i,col)=>{const l=put(D().look,i,col);return[cur(i,l)]};
  const frame=i=>H.stage.focus(FRAME[i.part]||FRAME[i.cat]||'body',i.part==='Bag');

  /* ---- store ---- */
  function tierOf(b){const k=b?.district||(b?.door?G.city.districtAt(b.door.x,b.door.z):'gosse');return k==='downtown'||k==='sonnenberg'?3:k==='altstadt'||k==='strand'||k==='neon'?2:1}
  const TNAME=['','Aus zweiter Hand, erste Wahl','Was man gerade trägt','Maßarbeit und Anprobe'];
  function store(b){const t=tierOf(b),has=i=>allowed(i)&&i.cat!=='hair'&&(t===1?i.tier===1:t===2?i.tier===2||(i.tier===1&&i.price>=30)||(i.tier===3&&i.price<1300):i.tier>=3||(i.tier===2&&i.price>=280));const all=items().filter(has),tabs=TABS.filter(q=>all.some(i=>i.cat===q[0])).map(([id,label])=>({id,label}));
    const P=openPanel(G,{title:b?.name||'Mode',sub:TNAME[t],tabs,hint:'Ziehen zum Drehen, Finger spreizen zum Zoomen',onTab:c=>tab(c),onClose:()=>{revert();H.stage.off()}});H.stage.on(P,'body');
    const tab=(c,s)=>{revert();P.ext();const l=all.filter(i=>i.cat===c);P.list(l.map(i=>({id:i.id,i,label:i.name,sub:['','Einfach','Marke','Luxus','Couture'][i.tier]+`, +${[0,1,4,10,16][i.tier]} Respekt`,swatch:swatch(i,own(i.id)?.color),price:own(i.id)?null:i.price,tag:worn()[i.part]===i.id?'angezogen':own(i.id)?'gekauft':''})),r=>{if(!r)return;const i=r.i,w=own(i.id);let col=w?.color||null;const base=D().look;const draw=()=>show(put(base,i,col));draw();frame(i);
        const acts=()=>{const dye=w&&col!==(w.color||null),cost=w?(dye?Math.max(5,Math.round(i.price*.25)):0):i.price;P.actions({label:w?(dye?'Umfärben':'Anziehen'):'Kaufen',price:cost,pri:true,dis:w&&!dye&&worn()[i.part]===i.id,fn:()=>{if(cost&&!P.pay(cost,i.name))return;if(!w)D().wardrobe.push({id:i.id,color:col});wear(i,col);if(!w)G.bus.emit('clothesBought',{id:i.id,price:i.price});safe(()=>G.player.play('Interact',{upper:true,loop:false}));tab(c,i.id);P.note(w?'':`Steht dir. Respekt: ${H.respect()} von 100`,'ok')}})};
        P.ext(P.colors(cur(i,put(base,i,col)),v=>{col=v;draw();acts()},i.sw?.length>3?i.sw:undefined));acts()},s||l[0]?.id)};P.tab(tabs[0].id);return P.result}

  /* ---- wardrobe ---- */
  function wardrobe(b){const tabs=[{id:'fit',label:'Outfits'},...TABS.map(([id,label])=>({id,label}))];const P=openPanel(G,{title:'Kleiderschrank',sub:`Respekt ${H.respect()} von 100`,tabs,onTab:c=>tab(c),onClose:()=>{revert();H.stage.off()}});H.stage.on(P,'body');
    const tab=(c,s)=>{revert();P.ext();const d=D();P.title(null,`Respekt ${H.respect()} von 100`);
      if(c==='fit'){H.stage.focus('body');P.list([0,1,2,3,4,5].map(n=>({id:'o'+n,n,label:`Outfit ${n+1}`,sub:d.outfits[n]?'Gespeichert':'Leer',swatch:d.outfits[n]?[8,13,17].map(k=>cur({main:k,part:{8:'Body',13:'Legs',17:'Feet'}[k]},d.outfits[n].look)):null})),r=>{if(!r)return;const o=d.outfits[r.n];if(o)show(o.look);else revert();P.actions({label:o?'Überschreiben':'Aktuelles speichern',pri:!o,fn:()=>{d.outfits[r.n]=JSON.parse(JSON.stringify({look:d.look,worn:worn()}));tab(c,r.id);P.note('Gespeichert.','ok')}},o?{label:'Anziehen',pri:true,fn:()=>{d.worn={...o.worn};commit(o.look);tab(c,r.id)}}:null)},s||'o0');return}
      const l=d.wardrobe.map(w=>({w,i:find(w.id||w)})).filter(q=>q.i&&q.i.cat===c&&allowed(q.i));if(!l.length){P.text('Hier hängt noch nichts. Kleidung gibt es in den Läden mit dem Hemd auf der Karte.');P.actions();return}
      P.list(l.map(({w,i})=>({id:i.id,i,w,label:i.name,swatch:swatch(i,w.color),tag:worn()[i.part]===i.id?'angezogen':''})),r=>{if(!r)return;const i=r.i,on=worn()[i.part]===i.id,can=!['Body','Legs','Feet'].includes(i.part);show(put(d.look,i,r.w.color));frame(i);P.actions({label:on?(can?'Ablegen':'Angezogen'):'Anziehen',pri:true,dis:on&&!can,fn:()=>{on?off(i.part):wear(i,r.w.color);tab(c,i.id)}})},s||l[0].i.id)};P.tab('fit');return P.result}

  /* ---- barber ---- */
  const cuts=()=>Object.keys(parts()).map(k=>k.match(/^([mf])_(\w+?)_Head$/)).filter(m=>m&&m[1]===sex()&&!['swat','worker','farmer'].includes(m[2])).map(m=>m[2]);
  function barber(b){const P=openPanel(G,{title:b?.name||'Friseur',sub:'Einmal ordentlich, bitte',tabs:[{id:'cut',label:'Schnitt'},{id:'col',label:'Farbe'},{id:'beard',label:'Bart'}],onTab:c=>tab(c),onClose:()=>{revert();H.stage.off()}});H.stage.on(P,'head');
    const bare=l=>{const q={...l,colors:{...l.colors}};delete q.Hat;delete q.Mask;return q};
    const tab=(c,s)=>{const d=D();P.ext();show(bare(d.look));H.stage.focus('head');
      if(c==='cut'){P.list(cuts().map(h=>({id:h,label:HEADNAME[h]||h,price:h===d.look.Head?null:35,tag:h===d.look.Head?'trägst du':''})),r=>{if(!r)return;show({...bare(d.look),Head:r.id});const same=r.id===d.look.Head;P.actions({label:same?'Passt schon':'Schneiden',price:same?0:35,pri:true,dis:same,fn:()=>{if(!P.pay(35,'Friseur'))return;commit({...d.look,Head:r.id});snip();tab(c,r.id);P.note('Frisch.','ok')}})},s||d.look.Head);return}
      const slot=c==='col'?1:'Beard';
      if(c==='col'){let col=cur({main:1,part:'Head'},d.look);const was=col;P.text('Zieh dir eine Farbe. Augenbrauen gehen mit.');P.ext(P.colors(col,v=>{col=v;show(tint(bare(d.look),v));act()},HAIRCOL));const act=()=>P.actions({label:'Färben',price:col===was?0:25,pri:true,dis:col===was,fn:()=>{if(!P.pay(25,'Friseur'))return;commit(tint(d.look,col));snip();tab(c);P.note('Einwirken, auswaschen, fertig.','ok')}});act();return}
      const B=[['none','Glatt rasiert',12],['stubble','Dreitagebart',15],['goatee','Kinnbart',25],['full','Vollbart',30]],now=d.look.Beard||'none';if(sex()==='f'){P.text('Hier gibt es für dich nichts zu rasieren.');P.actions();return}
      P.list(B.map(q=>({id:q[0],label:q[1],price:q[0]===now?null:q[2],tag:q[0]===now?'trägst du':''})),r=>{if(!r)return;const l=v=>({...v,Beard:r.id==='none'?undefined:r.id});show(l(bare(d.look)));const q=B.find(z=>z[0]===r.id);P.actions({label:r.id===now?'Passt schon':'Rasieren',price:r.id===now?0:q[2],pri:true,dis:r.id===now,fn:()=>{if(!P.pay(q[2],'Friseur'))return;commit(l(d.look));snip();tab(c,r.id)}})},s||now)};
    const tint=(l,v)=>({...l,colors:{...l.colors,1:v}}),snip=()=>safe(()=>G.audio.play('reload',{vol:.35,rate:1.9}));P.tab('cut');return P.result}

  /** the clothes a new game starts with belong to the wardrobe */
  function starter(){const d=D(),w=worn();for(const part of ['Body','Legs','Feet','Hat','Glasses','Chain','Watch','Bag','Mask','Gloves']){if(!d.look[part]||w[part])continue;const l=items().filter(q=>q.part===part&&allowed(q)&&(q.raw?q.raw.val:q.val)===d.look[part]),i=l.find(q=>q.color===d.look.colors?.[q.main])||l[0];if(!i)continue;w[part]=i.id;if(!own(i.id))d.wardrobe.push({id:i.id,color:d.look.colors?.[i.main]||null})}}
  return{store,wardrobe,barber,commit,wear,off,wornItems,items,put,starter,init(){}}}
