// Wardrobe data: shop catalogue (ITEMS), fixed presets (LOOKS) and believable random people (randomLook).
// Item: {id,part,val,sex:'m'|'f'|null,name,tier:1..4,price,slot:main palette slot,color:main colour,set:{slot:hex},colors:[swatches]}
const SLOTS_OF={Body:[8,9,10,11,12],Legs:[13,14,15,16],Feet:[17,18,19],Bag:[20,21,22,23],Hat:[24,25],Glasses:[26,27],Chain:[28],Mask:[29],Watch:[30,31],Gloves:[32],Badge:[34],Vest:[35,36]};
const MAIN={Body:8,Legs:13,Feet:17,Bag:20,Hat:24,Glasses:26,Chain:28,Mask:29,Watch:30,Gloves:32,Vest:35};
/** garments whose visible main colour is not the first slot of the part */
export const MAINOF={m_Legs_adventurer:14,m_Legs_worker:14,m_Feet_casual:18,m_Feet_adventurer:18,m_Feet_worker:18,m_Feet_hoodie:18,m_Feet_farmer:18,f_Feet_adventurer:18,f_Feet_punk:18,f_Feet_soldier:18,f_Legs_soldier:14};
import {pick} from '../core/util.js';
import {castRandom} from './people.js';
const ITEMS=[];
const add=(sex,part,list)=>{for(const [val,name,tier,price,set,alts,slot] of list){const s=slot??MAINOF[`${sex}_${part}_${val}`]??MAIN[part],color=set[s]||null;const base=`${sex||'x'}_${part}_${val}`;let id=base,n=2;while(ITEMS.some(i=>i.id===id))id=base+n++;ITEMS.push({id,part,val,sex,name,tier,price,slot:s,color,set,colors:color?[color,...(alts||[])]:alts||[]})}};
const DARK=['#22252b','#3a2a22','#1d2a44'],BASIC=['#e8e6df','#22252b','#8c1f22','#2c5a8c','#4d6b3c'],COUT=['#14151a','#e9e3d6','#5a1420','#1b2b4a','#2c4a3a'];
add('m','Body',[
  ['casual','Verwaschenes T-Shirt',1,15,{8:'#9a9284'},BASIC],
  ['farmer','Gebrauchtes Latzhemd',1,22,{8:'#8a3a30',9:'#3c5170',10:'#8a3a30'},BASIC],
  ['casual','Vereinsshirt Port Varro',1,29,{8:'#1f5fae'},BASIC],
  ['hoodie','Kapuzenpulli Block 9',1,38,{8:'#3b3f47'},BASIC],
  ['worker','Warnweste mit Hemd',1,34,{8:'#d9dcd6',9:'#e8762a',10:'#3a4a5c'},['#f0d21c','#7ad13a'],9],
  ['beach','Tanktop Hafenbad',1,24,{8:'#e8e6df'},BASIC],
  ['hoodie','Kapuzenpulli Nachtschicht',2,120,{8:'#5a1f6e'},BASIC],
  ['punk','Lederkutte',2,260,{8:'#1b1a1c',9:'#b9b4aa'},DARK],
  ['adventurer','Feldjacke',2,190,{8:'#5b5a3c',9:'#cfc8b6'},DARK],
  ['casual','Markenshirt Schnittkante',2,85,{8:'#101114'},BASIC],
  ['adventurer','Wildlederjacke',3,980,{8:'#8a5a34',9:'#efe9dc'},DARK],
  ['suit','Sakko von der Stange',2,340,{8:'#3a3f48',9:'#e8e6df',10:'#7a1f28'},COUT],
  ['suit','Maßanzug Mitternacht',3,2400,{8:'#141c33',9:'#f2f0ea',10:'#23407a'},COUT],
  ['suit','Smoking Opernball',4,9800,{8:'#0c0d10',9:'#f8f6f0',10:'#0c0d10'},COUT],
  ['suit','Couture-Sakko Goldfaden',4,45000,{8:'#a8862f',9:'#0e0f12',10:'#0e0f12'},COUT],
]);
add('m','Legs',[
  ['casual','Jeans zweiter Hand',1,18,{13:'#45566e'},DARK],
  ['farmer','Arbeitsjeans',1,24,{13:'#39495f'},DARK],
  ['hoodie','Kurze Sporthose',1,20,{13:'#2a2d33'},BASIC],
  ['worker','Cargohose',1,36,{13:'#4a4234',14:'#6b5f49'},DARK],
  ['beach','Badeshorts',1,26,{13:'#1f7fa8',14:'#f2efe8'},BASIC],
  ['casual','Schwarze Röhrenjeans',2,110,{13:'#15161a'},DARK],
  ['punk','Zerrissene Jeans',2,140,{13:'#30415c'},DARK],
  ['adventurer','Feldhose',2,115,{13:'#4b4632',14:'#6a6246'},DARK],
  ['suit','Stoffhose',2,150,{13:'#3a3f48'},COUT],
  ['suit','Anzughose Mitternacht',3,890,{13:'#141c33'},COUT],
  ['suit','Smokinghose',4,3600,{13:'#0c0d10'},COUT],
]);
add('m','Feet',[
  ['casual','Ausgelatschte Turnschuhe',1,16,{17:'#cfcabd',18:'#7c2a26'},BASIC],
  ['beach','Badelatschen',1,15,{17:'#2b6ea3'},BASIC],
  ['worker','Arbeitsschuhe',1,45,{17:'#2a2420',18:'#7a5430'},DARK],
  ['hoodie','Laufschuhe Asphalt',2,130,{17:'#f0eee8',18:'#15161a'},BASIC],
  ['punk','Kampfstiefel',2,170,{17:'#17171a'},DARK],
  ['adventurer','Wanderstiefel',2,150,{17:'#2a2420',18:'#6a4a2c'},DARK],
  ['casual','Sammlerschuhe Nummer 7',3,1450,{17:'#f4f2ec',18:'#d8a51c'},BASIC],
  ['suit','Lederschuhe',2,220,{17:'#2a1a12'},DARK],
  ['suit','Rahmengenähte Schuhe',3,1200,{17:'#3a1f12'},DARK],
  ['suit','Lackschuhe Maßleisten',4,6200,{17:'#08080a'},DARK],
]);
add('f','Body',[
  ['casual','Verwaschenes Shirt',1,15,{8:'#b9b2a4'},BASIC],
  ['casual','Vereinsshirt Port Varro',1,29,{8:'#1f5fae'},BASIC],
  ['worker','Warnweste mit Hemd',1,34,{8:'#e8762a',9:'#e6e8e2',10:'#3a4a5c'},['#f0d21c','#7ad13a']],
  ['casual','Markenshirt Schnittkante',2,85,{8:'#101114'},BASIC],
  ['punk','Kurze Lederjacke',2,240,{8:'#1b1a1c',9:'#c23a5a'},DARK],
  ['adventurer','Feldhemd',2,150,{8:'#5b6a48',10:'#5b6a48'},BASIC],
  ['soldier','Taktikoberteil',2,170,{8:'#3a4030',9:'#5a604a'},DARK],
  ['suit','Blazer von der Stange',2,320,{8:'#3a3f48',9:'#f2f0ea'},COUT],
  ['suit','Maßblazer Elfenbein',3,2600,{8:'#e6dcc6',9:'#14151a'},COUT],
  ['dress','Sommerkleid',2,130,{8:'#d85a3a',9:'#f0e6d0'},BASIC],
  ['dress','Cocktailkleid',3,1900,{8:'#7a1430',9:'#14151a'},COUT],
  ['dress','Abendkleid Opernball',4,16500,{8:'#0f3d3a',9:'#c9a03a'},COUT],
  ['suit','Couture-Blazer Goldfaden',4,45000,{8:'#a8862f',9:'#0e0f12'},COUT],
]);
add('f','Legs',[
  ['casual','Hose zweiter Hand',1,18,{13:'#46556a'},DARK],
  ['worker','Cargohose',1,36,{13:'#6b5f49',14:'#4a4234'},DARK],
  ['adventurer','Feldshorts',1,32,{13:'#7a6a48',14:'#5a4c30',15:'#4a3a24'},DARK],
  ['punk','Zerrissene Jeans',2,150,{13:'#1c1d22'},DARK],
  ['soldier','Taktikhose',2,130,{13:'#2a2e26',14:'#4a5040'},DARK],
  ['suit','Stoffhose',2,150,{13:'#3a3f48'},COUT],
  ['suit','Maßhose Elfenbein',3,980,{13:'#e6dcc6'},COUT],
  ['suit','Seidenhose',4,4200,{13:'#14151a'},COUT],
]);
add('f','Feet',[
  ['casual','Turnschuhe',1,16,{17:'#d8d4ca'},BASIC],
  ['worker','Arbeitsschuhe',1,45,{17:'#7a5430'},DARK],
  ['punk','Plateaustiefel',2,190,{17:'#101013',18:'#26262b'},DARK],
  ['adventurer','Wanderstiefel',2,150,{17:'#2a2420',18:'#6a4a2c'},DARK],
  ['soldier','Schnürstiefel',2,170,{17:'#15161a',18:'#2c2d30'},DARK],
  ['dress','Pumps',2,180,{17:'#7a1430'},COUT],
  ['suit','Lederschuhe',3,720,{17:'#1c1512'},DARK],
  ['dress','Abendschuhe Goldriemen',4,5400,{17:'#c9a03a'},COUT],
]);
add(null,'Hat',[
  ['cap','Kappe Hafenbrise',1,15,{24:'#22314f',25:'#1a2540'},BASIC],
  ['capback','Kappe verkehrt herum',1,15,{24:'#a3222a',25:'#7a161c'},BASIC],
  ['beanie','Wollmütze',1,16,{24:'#2f3a30',25:'#3f4c40'},BASIC],
  ['bandana','Kopftuch',1,15,{24:'#8c1f22',25:'#8c1f22'},BASIC],
  ['bucket','Anglerhut',2,65,{24:'#b89a6a',25:'#8a7048'},BASIC],
  ['headphones','Kopfhörer Tiefbass',2,280,{24:'#c8322a',25:'#15161a'},BASIC],
  ['cap','Kappe mit Goldstick',3,640,{24:'#101114',25:'#c9a03a'},BASIC],
  ['fedora','Filzhut',3,860,{24:'#2b2622',25:'#15120f'},COUT],
  ['fedora','Panamahut Handgeflochten',4,3900,{24:'#e9dfc4',25:'#15161a'},COUT],
]);
add(null,'Glasses',[
  ['square','Tankstellenbrille',1,15,{26:'#0a0b0e',27:'#1b1b1d'},['#5a1420','#1d3a6a']],
  ['sport','Sportbrille',2,95,{26:'#1f6fd6',27:'#101114'},['#e8762a','#2fae6a']],
  ['aviator','Pilotenbrille',3,480,{26:'#2a2118',27:'#c9a03a'},['#0a0b0e','#2c4a3a']],
  ['square','Hornbrille Atelier',4,2900,{26:'#1a120c',27:'#5a3418'},['#0a0b0e','#2c4a3a']],
]);
add(null,'Chain',[
  ['chain','Vergoldete Kette',1,45,{28:'#c79a2e'},['#c8ccd2']],
  ['chain','Goldkette 18 Karat',3,3200,{28:'#e0ac2c'},['#dfe3ea']],
  ['big','Panzerkette massiv',4,28000,{28:'#eab52e'},['#e8ecf2']],
]);
add(null,'Watch',[
  [true,'Plastikuhr',1,20,{30:'#1a1a1c',31:'#b8c4b0'},BASIC],
  [true,'Stahluhr',2,390,{30:'#9aa0a8',31:'#1d2a44'},['#c9a03a']],
  [true,'Golduhr Chronograf',4,18500,{30:'#d9a520',31:'#f4f0e4'},['#dfe3ea']],
]);
add(null,'Mask',[
  ['bandana','Halstuch vorm Mund',1,15,{29:'#8c1f22'},BASIC],
  ['ski','Skimaske',1,25,{29:'#141518'},BASIC],
]);
add(null,'Gloves',[
  [true,'Arbeitshandschuhe',1,16,{32:'#6a5a3c'},DARK],
  [true,'Lederhandschuhe',3,420,{32:'#17120f'},DARK],
]);
add(null,'Vest',[
  ['hivis','Sicherheitsweste',1,19,{35:'#f0d21c',36:'#e6e8e2'},['#e8762a']],
  ['tactical','Einsatzweste',2,460,{35:'#23262a',36:'#2e3236'},DARK],
  ['armor','Schutzweste',3,1500,{35:'#15171b',36:'#2a2d33'},DARK],
]);
add('m','Bag',[['adventurer','Rucksack',2,130,{20:'#5a4a30'},DARK]]);

const clone=l=>({...l,colors:{...(l&&l.colors)}});
const wipe=(l,p)=>{for(const s of SLOTS_OF[p]||[])delete l.colors[s]};
/** put one item on; colour overrides the item's main colour. Dresses bring their skirt and leave with it. */
export function apply(look,item,color){
  const l=clone(look),p=item.part;if(item.sex&&item.sex!==(l.sex==='f'?'f':'m'))return l;
  wipe(l,p);l[p]=item.val;Object.assign(l.colors,item.set);if(color)l.colors[item.slot]=color;
  if(p==='Body'){if(item.val==='dress'){wipe(l,'Legs');l.Legs='dress';l.colors[13]=l.colors[8]}else if(l.Legs==='dress'){wipe(l,'Legs');l.Legs='casual';l.colors[13]='#2b3342'}}
  if(p==='Legs'&&l.Body==='dress'){wipe(l,'Body');l.Body='casual';l.colors[8]='#e8e6df'}
  if(p==='Mask'&&item.val==='ski')delete l.Hat;if(p==='Hat'&&l.Mask==='ski')delete l.Mask;
  return l}
/** take an accessory off (garments fall back to the plain shirt, jeans, sneakers) */
export function remove(look,part){const l=clone(look);wipe(l,part);if(part==='Body'||part==='Legs'){if(l.Body==='dress'||l.Legs==='dress'){wipe(l,'Body');wipe(l,'Legs');l.Body=l.Legs='casual'}else l[part]='casual'}else if(part==='Feet')l.Feet='casual';else delete l[part];return l}
/** neutral mannequin for shop previews */
export const previewLook=sex=>sex==='f'?{sex:'f',Head:'casual',Body:'casual',Legs:'casual',Feet:'casual',colors:{8:'#c9c5bb',13:'#3a4250',17:'#d8d4ca'}}:{sex:'m',Head:'suit',Body:'casual',Legs:'casual',Feet:'casual',colors:{8:'#c9c5bb',13:'#3a4250',17:'#d8d4ca',18:'#55585e'}};
export const defaults=()=>DEF;
const DEF={24:'#22252b',25:'#15171b',26:'#0a0b0e',27:'#1b1b1d',28:'#d9a520',29:'#141518',30:'#1a1a1c',31:'#d8dade',32:'#17181a',34:'#e0b13a',35:'#1d2430',36:'#141a24'};

/* ---- people ---- */
const R=Math.random,ch=p=>R()<p;
const SKIN=['#f0c8a4','#e6b48c','#d9a077','#c68a5e','#a86f46','#8a5534','#6b3f26','#4e2c1b'];
const HAIR=['#17110d','#17110d','#2a1a10','#3b2416','#5a3820','#8a5a30','#c49a58','#8d9096'];
const JEANS=['#2b3a54','#45566e','#1c1e24','#5c6b80','#33302c'],DULL=['#5a564c','#3b3f47','#6a4a3a','#40503e','#7a7468','#2a3346','#6e2a28'],
  FRESH=['#e8e6df','#c8452e','#2c6ea8','#e0a82c','#3f8a5a','#d87a9a','#22252b'],SOFT=['#d8cdb8','#a8b8c4','#7d4a3c','#8a9a7a','#e8e2d4','#5a6a80'],
  TWEED=['#4a4d55','#5b5348','#2e3a4e','#3c4438','#6b6f76'],SUITS=['#1c2230','#2c2f36','#3a3f48','#4a3f36','#14151a'],ELEG=['#e9e3d6','#14151a','#5a1420','#1b2b4a','#c4b08a'],TIE=['#7a1f28','#23407a','#2c5a44','#a8862f','#2a2c33'],SHOES=['#e8e6df','#cfcabd','#22252b','#15161a','#5a5f68','#7c2a26','#2c4a7a','#e8e6df'],LEATHER=['#1c1512','#3a1f12','#101013'];
const C=(l,o)=>{Object.assign(l.colors,o);return l};
/** outfit builders: k = [Body, Legs, Feet] + colours */
const O={
  hood:(l,p)=>l.sex==='m'?C(Object.assign(l,{Body:'hoodie',Legs:ch(.75)?'casual':'hoodie',Feet:'hoodie'}),{8:pick(p),13:pick(JEANS),18:pick(SHOES)}):C(Object.assign(l,{Body:'casual',Legs:ch(.5)?'casual':'punk',Feet:'casual'}),{8:pick(p),13:pick(JEANS),17:pick(SHOES)}),
  tee:(l,p)=>C(Object.assign(l,{Body:'casual',Legs:'casual',Feet:'casual'}),l.sex==='m'?{8:pick(p),13:pick(JEANS),18:pick(SHOES)}:{8:pick(p),13:pick(JEANS),17:pick(SHOES)}),
  punk:(l,p)=>C(Object.assign(l,{Body:'punk',Legs:'punk',Feet:'punk'}),{8:pick(['#1b1a1c','#3a2a22','#2a2d33']),9:pick(p),13:pick(['#1c1d22','#30415c'])}),
  field:(l,p)=>l.sex==='m'?C(Object.assign(l,{Body:'adventurer',Legs:'casual',Feet:'adventurer'}),{8:pick(p),9:pick(SOFT),13:pick(JEANS)}):C(Object.assign(l,{Body:'adventurer',Legs:ch(.4)?'adventurer':'casual',Feet:'adventurer'}),{8:pick(p),10:l.colors[0],13:pick(JEANS)}),
  suit:(l,p)=>{const c=pick(p);return C(Object.assign(l,{Body:'suit',Legs:'suit',Feet:'suit'}),{8:c,9:pick(['#f2f0ea','#c8d4e4','#e8e2d4']),...(l.sex==='m'?{10:pick(TIE)}:{}),13:c,17:pick(LEATHER)})},
  dress:(l,p)=>{const c=pick(p);return C(Object.assign(l,{Body:'dress',Legs:'dress',Feet:'dress'}),{8:c,9:pick(ELEG),13:c,17:pick(ELEG)})},
  beach:l=>l.sex==='m'?C(Object.assign(l,{Body:'beach',Legs:'beach',Feet:'beach'}),{8:pick(FRESH),13:pick(FRESH),14:'#f2efe8'}):C(Object.assign(l,{Body:'casual',Legs:'adventurer',Feet:'casual'}),{8:pick(FRESH),13:pick(SOFT),17:pick(SHOES)}),
  work:(l)=>{Object.assign(l,{Body:'worker',Legs:'worker',Feet:'worker'});const v=pick(['#e8762a','#f0d21c','#e8762a']),t=pick(['#5b5341','#3a4250','#4a4a48']);return C(l,l.sex==='m'?{9:v,10:pick(DULL),14:t}:{8:v,10:pick(DULL),13:t})},
  overall:l=>l.sex==='m'?C(Object.assign(l,{Body:'farmer',Legs:'farmer',Feet:'farmer'}),{8:pick(DULL),9:'#34486a',13:'#34486a'}):O.field(l,DULL),
};
/** district -> weighted outfits + accessory chances {hat, glasses, chain} */
const W={
  gosse:[[['hood',DULL],4],[['tee',DULL],3],[['punk',DULL],1.3],[['field',DULL],1],[['overall'],.7]],
  hafen:[[['work'],3],[['overall'],2],[['tee',DULL],2],[['field',DULL],1.4],[['hood',DULL],1]],
  altstadt:[[['tee',FRESH],3],[['punk',FRESH],1.2],[['field',SOFT],2],[['dress',FRESH],1.5],[['suit',TWEED],1],[['hood',FRESH],1]],
  downtown:[[['suit',SUITS],5],[['tee',FRESH],1.6],[['dress',ELEG],1.4],[['field',SOFT],1],[['hood',DULL],.5]],
  gartenstadt:[[['tee',SOFT],3],[['field',SOFT],2],[['hood',SOFT],1.5],[['dress',SOFT],1.2],[['suit',TWEED],.6],[['overall'],.4]],
  sonnenberg:[[['suit',['#e9e3d6','#14151a','#3c1a22','#1b2b4a','#6b6f76']],3],[['dress',ELEG],3],[['tee',SOFT],1.4],[['beach'],.6]],
  strand:[[['beach'],5],[['tee',FRESH],3],[['dress',FRESH],1.5]],
  neon:[[['punk',FRESH],3],[['tee',FRESH],2],[['dress',FRESH],2],[['hood',FRESH],1.5],[['suit',SUITS],1]],
};
const ACC={gosse:[.42,.08,.14],hafen:[.4,.06,.03],altstadt:[.2,.22,.06],downtown:[.05,.18,.03],gartenstadt:[.18,.14,.02],sonnenberg:[.14,.42,.16],strand:[.35,.5,.12],neon:[.2,.3,.25]};
const ALIAS={slum:'gosse',harbor:'hafen',industrial:'hafen',beach:'strand',villa:'sonnenberg',suburb:'gartenstadt',chinatown:'altstadt'};
const HEADS={m:['suit','suit','hoodie','beach','casual','adventurer'],f:['casual','casual','adventurer','suit','dress']};
export const GANGS={kralle:['#b3261f','#3a1210'],neonbrut:['#ff2fa8','#2a1030'],falken:['#e5b63a','#1c1c22'],varro:['#23304a','#e8e6df'],kartell:['#3f7a4a','#1c241c']};
function weighted(l){let s=0;for(const q of l)s+=q[1];s*=R();for(const q of l)if((s-=q[1])<=0)return q[0];return l[0][0]}
const hat=(l,v,a,b)=>{l.Hat=v;l.colors[24]=a;l.colors[25]=b||a};
/** person of a district and trade. sex 'm'|'f' optional, role: civ cop swat gang clerk business worker medic guard, faction only for gang */
export function randomLook(district,sex,role,faction){
  const d=W[district]?district:ALIAS[district]||'gartenstadt';if(role==='swat')sex=sex||'m';if(sex!=='m'&&sex!=='f')sex=ch(role==='gang'||role==='worker'||role==='guard'?.2:.5)?'f':'m';
  const m=sex==='m',l={sex,Head:pick(HEADS[sex]),colors:{0:pick(SKIN),1:pick(HAIR)},scale:(m?1:.985)*(.965+R()*.07)};if(l.colors[0]<'#8b'&&l.colors[1]>'#5b')l.colors[1]='#17110d';if(m&&ch(.4))l.Beard=pick(['stubble','stubble','goatee','full']);
  const c=l.colors;
  switch(role){
    case'cop':O.tee(l,['#1b2a4a']);Object.assign(l,{Legs:'suit',Feet:'suit',Badge:1});C(l,{13:'#141b2c',17:'#0c0d10',18:'#0c0d10',35:'#121826',36:'#0c111c'});if(ch(.75))hat(l,'police','#18243f','#0d1220');if(ch(.45))l.Vest='tactical';if(ch(.2)){l.Glasses='aviator'}if(l.Head==='adventurer'&&m)l.Head='suit';l.Beard=ch(.2)?'stubble':undefined;break;
    case'swat':if(m){Object.assign(l,{Head:'swat',Body:'swat',Legs:'swat',Feet:'swat'});C(l,{8:'#20252c',9:'#14171b',13:'#20252c',14:'#101215'})}else{Object.assign(l,{Body:'soldier',Legs:'soldier',Feet:'soldier',Mask:'ski',Vest:'tactical',Gloves:'long'});C(l,{8:'#20252c',9:'#20252c',13:'#101215',14:'#20252c',35:'#14171b',36:'#0e1013'})}delete l.Beard;break;
    case'gang':{const g=GANGS[faction]||null,p=g?[g[0]]:['#7a1f28','#2a2d33','#3b3f47','#2c3a5a'];weighted([[()=>O.hood(l,p),3],[()=>O.punk(l,p),2],[()=>O.tee(l,p),2]])();if(faction==='falken'||faction==='varro'){O.suit(l,['#1c1c22']);if(m)c[10]=g[0]}if(l.Body==='punk'&&g)c[9]=g[0];
      if(m&&l.Head==='suit'&&ch(.25))l.Head='punk';const hc=g?g[0]:p[0];if(l.Body!=='suit'&&ch(.55))hat(l,pick(['bandana','beanie','capback','cap']),hc,g?g[1]:'#15161a');if(ch(.18)&&l.Hat!=='bandana'){l.Mask='bandana';c[29]=hc}if(ch(.4))l.Chain=ch(.3)?'big':'chain';if(ch(.2))l.Glasses='square';break}
    case'clerk':if(d==='downtown'||d==='sonnenberg'){O.suit(l,SUITS)}else{O.tee(l,['#a8322a','#1f5f8a','#2f6a4a']);if(ch(.4))hat(l,'cap',c[8],c[8])}break;
    case'business':O.suit(l,SUITS);l.Watch=true;C(l,{30:'#9aa0a8'});if(ch(.2))l.Glasses='square';break;
    case'worker':O.work(l);if(ch(.7)){l.Head='worker';C(l,{4:pick(['#f0c21c','#e8e6df','#e8762a'])});delete l.Beard}else if(ch(.6))hat(l,'beanie',pick(DULL));if(ch(.4)){l.Gloves=true;c[32]='#6a5a3c'}break;
    case'medic':O.tee(l,['#e9ecee']);l.Legs='suit';l.Vest='hivis';C(l,{13:'#1f2a44',17:'#e9ecee',18:'#1c1f26',35:'#c62f28',36:'#e9ecee'});l.Gloves=true;c[32]='#5a9ac8';break;
    case'guard':if(d==='downtown'||d==='sonnenberg'||d==='neon'){O.suit(l,['#101114']);C(l,{10:'#101114'});l.Glasses='square'}else{O.tee(l,['#23262c']);l.Legs='suit';l.Vest='armor';l.Badge=1;C(l,{13:'#16181c',17:'#0c0d10',18:'#0c0d10'});if(ch(.6))hat(l,'cap','#16181c','#101114')}break;
    default:{const [k,p]=weighted(W[d].filter(q=>m?q[0][0]!=='dress':true));O[k](l,p);const a=ACC[d];
      if(ch(a[0])){const o=d==='sonnenberg'?['fedora']:d==='strand'?['bucket','cap','capback']:d==='altstadt'?['beanie','bucket','headphones','cap']:['cap','beanie','capback','cap'];if(l.Body!=='suit'&&l.Body!=='dress'||d==='sonnenberg')hat(l,pick(o),pick(d==='sonnenberg'?ELEG:DULL),pick(DULL))}
      if(m&&l.Head==='hoodie'&&l.Body==='suit')l.Head='suit';if(l.Body==='punk'&&!l.Hat&&ch(.4)){l.Head='punk';c[1]=pick(['#b3161d','#2f7d3b','#d8488f','#17110d'])}if(k==='work'&&ch(.4)&&!l.Hat){l.Head='worker';delete l.Beard}if(k==='overall'&&m&&ch(.3)&&!l.Hat)l.Head='farmer';
      if(ch(a[1])){l.Glasses=pick(['square','aviator','sport']);if(l.Glasses==='sport')c[26]='#1f4f9a'}if(ch(a[2]))l.Chain='chain';if(ch(d==='sonnenberg'||d==='downtown'?.4:.12))l.Watch=true;if(m&&ch(.05))l.Bag='adventurer'}}
  if(l.Mask)delete l.Beard;return castRandom(l,role,faction)}
/** fixed presets */
const S=(sex,Head,Body,Legs,Feet,colors,o)=>({sex,Head,Body,Legs,Feet,colors,...o});
export const LOOKS={
  start:S('m','suit','hoodie','casual','casual',{0:'#d9a077',1:'#2a1a10',8:'#5a564c',13:'#3a4a60',17:'#cfcabd',18:'#7c2a26'},{Beard:'stubble'}),
  start_f:S('f','casual','casual','casual','casual',{0:'#d9a077',1:'#2a1a10',8:'#7a7468',13:'#3a4a60',17:'#cfcabd'}),
  rich:S('m','suit','suit','suit','suit',{0:'#d9a077',1:'#17110d',8:'#141c33',9:'#f2f0ea',10:'#a8862f',13:'#141c33',17:'#2a1a12',30:'#d9a520'},{Watch:true}),
  heist:S('m','suit','casual','casual','punk',{8:'#15161a',13:'#15161a',17:'#101013',29:'#101114',32:'#101114'},{Mask:'ski',Gloves:true,Vest:'armor'}),
  heist_f:S('f','casual','casual','punk','punk',{8:'#15161a',13:'#15161a',29:'#101114',32:'#101114'},{Mask:'ski',Gloves:true,Vest:'armor'}),
};
export {ITEMS};
