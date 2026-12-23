// Pure economy rules + tables (no three.js, no DOM). Used by shops, garage, empire and qa/test-economy.mjs.
// All balance numbers of the shop side live here; docs/ECONOMY.md explains them.
import {clamp} from '../core/util.js';
export const DAY_H=24;   // 1 game hour = 60 s played, so a business day is 24 minutes of play

/* ---- save data defaults (called on new game, load and before every access path) ---- */
export function ensure(d){
  d.inventory??={};d.loot??={};d.outfits??=[];d.skills??={strength:0,stamina:0};d.gym??={day:0,n:0};d.jewels??=[];d.flags??={};d.scrap??={day:0,n:0};
  d.stocks??={};const s=d.stocks;s.fair??={};s.imp??={};s.own??={};s.avg??={};s.hist??={};for(const c of STOCKS){s.fair[c.id]??=c.base;s.imp[c.id]??=0;s.own[c.id]??=0;s.avg[c.id]??=0;s.hist[c.id]??=[c.base]}
  d.econH??=0;d.nextId??=1;d.events??=[];d.wardrobe??=[];d.cars??=[];d.properties??=[];d.businesses??={};d.home??='home_start';
  if(!d.properties.some(p=>p.id==='home_start'))d.properties.unshift({id:'home_start',price:0});
  for(const c of d.cars)c.id??=d.nextId++;
  return d}

/* ---- goods ---- */
export const LOOT={radio:['Autoradio',35],phone:['Handy',55],sunnies:['Designerbrille',70],camera:['Kamera',120],laptop:['Laptop',190],watch:['Armbanduhr',260],ring:['Goldring',340],necklace:['Halskette',720],silver:['Tafelsilber',900],jewels:['Schmuckbeutel',3200],goldbar:['Goldbarren',8500],painting:['Gemälde',14000],diamonds:['Rohdiamanten',22000]};
export const TOOLS={lockpick:['Dietrich','Öffnet verschlossene Autos leise. Einmal benutzbar.',45,10],jammer:['Störsender','Verzögert den Alarm beim nächsten Überfall.',650,3],drill:['Kernbohrer','Für Tresore, die keiner freiwillig aufmacht.',4200,1],bag:['Große Sporttasche','Mehr Platz für Beute.',380,1]};
// food: heal = health, drunk 0..1, st = stamina refill
export const FOOD={
 burger:[['fries','Pommes Schranke',6,18],['burger','Fetter Klassiker',9,30],['double','Doppelter Bordstein',14,50],['menu','Menü mit allem',22,85],['cola','Eiskalte Brause',4,8]],
 kiosk:[['water','Wasser',2,5],['roll','Belegtes Brötchen',5,16],['choc','Schokoriegel',3,9],['energy','Energydrink',6,6,0,1],['beer','Dosenbier',4,4,.22],['plaster','Pflasterpäckchen',28,45],['firstaid','Verbandskasten',85,100]],
 cafe:[['coffee','Kaffee, schwarz',4,6,0,1],['cake','Käsekuchen',7,22],['breakfast','Großes Frühstück',19,65]],
 restaurant:[['soup','Tagessuppe',14,35],['pasta','Pasta des Hauses',26,60],['steak','Rinderfilet',58,100],['wine','Glas Rotwein',12,5,.25],['champagne','Flasche Schampus',240,10,.6]],
 bar:[['beer','Großes Bier',6,5,.22],['schnaps','Schnaps',5,2,.35],['whiskey','Alter Whiskey',22,3,.4],['nuts','Erdnüsse',3,8],['round','Lokalrunde',180,5,.25],['coffee','Ernüchterungskaffee',5,4,-.6]],
};FOOD.club=[['longdrink','Longdrink',16,4,.32],['shot','Neon-Shot',12,2,.4],['bottle','Flaschentisch',900,10,.7],['water','Stilles Wasser',9,6,-.2]];FOOD.casino=FOOD.casino_small=FOOD.bar;FOOD.hotel=FOOD.restaurant;
export const AMMO={pistol:[24,30],pistol2:[21,45],revolver:[12,40],smg:[60,75],smg2:[60,90],rifle:[60,150],rifle2:[60,180],shotgun:[16,60],sawed:[12,45],sniper:[10,220],grenade:[1,320],rocket:[1,2400]};
export const WEAPON_PRICE={knife:60,bat:45,pistol:450,pistol2:1200,revolver:1900,smg:3200,smg2:5800,sawed:1500,shotgun:4200,rifle:9500,rifle2:16500,sniper:28000,grenade:320,rocket:95000};
export const ATTACH={mag:['Großes Magazin','Mehr Munition mit einem Schwung.',.35],silencer:['Schalldämpfer','Schüsse alarmieren weniger Leute.',.45],grip:['Griffstück','Weniger Rückstoß.',.25]};
export const JEWELS=[['chain_silver','Silberkette',420,2],['ring_signet','Siegelring',1600,4],['watch_steel','Stahluhr «Kontor»',3800,7],['chain_gold','Panzerkette Gold',8900,10],['watch_gold','Golduhr «Varro»',24e3,16],['grillz','Goldzähne',36e3,18],['watch_diamond','Brillantuhr «Kronberg»',145e3,28]];

/* ---- vehicles ---- */
export const CAR_PRICE={compact:7800,hatchback:14e3,wagon:19e3,sedan:26e3,minivan:23e3,van:27e3,pickup:32e3,offroad:46e3,coupe:58e3,suv:72e3,truck:85e3,limo:165e3,sport:189e3,bike1:9500,bike2:34e3,boat:120e3,heli:1.4e6};
export const basePrice=(G,model)=>{const m=G.vehicles?.models?.[model];return Math.round((m&&m.price)||CAR_PRICE[model]||18e3)};
// tuning price for one option, scales softly with the car value
const T={paint:.006,finish:.01,paint2:.004,rimColor:.004,wheels:.018,spoiler:.012,neon:.02,tint:.008,plate:.003,livery:.012,engine:.05,brakes:.028,suspension:.018,turbo:.11,nitro:.08,armor:.07,tyres:.014,height:.006,track:.006,exhaust:.012,kit:.03,trim:.01,map:.022};
const MIN={paint:90,finish:140,paint2:70,rimColor:60,wheels:260,spoiler:220,neon:380,tint:120,plate:75,livery:240,engine:650,brakes:380,suspension:240,turbo:1900,nitro:1400,armor:1100,tyres:280,height:160,track:140,exhaust:240,kit:850,trim:190,map:420};
const CARB=[0,1,2.3,4.2];
export function modPrice(base,key,val){const k=key in T?key:'paint';if(['engine','brakes','suspension','armor'].includes(k)){const l=clamp(+val||0,0,3);return l?Math.round((MIN[k]+base*T[k])*CARB[l]/5)*5:0}
  if(val===null||val===undefined||val===false||val===0||val==='')return 0;const f=k==='finish'?({gloss:.4,metal:1,matte:1.3,pearl:2.2}[val]||1):1;return Math.round((MIN[k]+base*T[k])*f/5)*5}
/** Money already sunk into upgrades (cosmetics excluded: they have no resale value). */
export const modsValue=(base,m={})=>['engine','brakes','suspension','armor','turbo','nitro','tyres','map','kit','exhaust'].reduce((a,k)=>a+(m[k]?modPrice(base,k,m[k]):0),0);
export const SELL_OWN=.55,SELL_MODS=.25;
export const sellValue=(base,mods,health=1000)=>Math.round((base*SELL_OWN+modsValue(base,mods)*SELL_MODS)*(.4+.6*clamp(health/1000)));
/** Scrap price for a car that is not yours. Falls 25 % with each car sold on the same day. */
export const scrapValue=(d,base,health=1000)=>{const n=d.scrap&&d.scrap.day===d.day?d.scrap.n:0;return Math.max(40,Math.round(Math.min(3200,base*.04)*(.35+.65*clamp(health/1000))*.75**n))};
export const noteScrap=d=>{if(d.scrap.day!==d.day)d.scrap={day:d.day,n:0};d.scrap.n++};
export const repairPrice=(base,health)=>Math.round((25+base*.05)*(1-clamp(health/1000)));

/* ---- properties. Building = poi, or the closest `kind` in `district` to `near` ([poi kind,index] or 'park') ---- */
export const PROPS=[
 {id:'home_start',name:'Omas Bude',price:0,poi:'home_start',slots:1,desc:'Durchgelegene Matratze, aber deine.'},
 {id:'flat',name:'Mietskaserne, 3. Stock',price:25e3,kind:'apartment',district:'gosse',near:['gunshop',0],slots:2,desc:'Feuerleiter, dünne Wände, keine Fragen.'},
 {id:'brown',name:'Stadthaus Gartenstadt',price:68e3,kind:'house',district:'gartenstadt',near:['burger',2],slots:3,desc:'Rotbrauner Stein, sieben Stufen, Einfahrt hinten.'},
 {id:'loft',name:'Loft Altstadt',price:12e4,kind:'apartment',district:'altstadt',near:['clothing',2],slots:4,desc:'Gusseisen, hohe Decken, Lastenaufzug für die Autos.'},
 {id:'beach',name:'Strandapartment',price:48e4,kind:'apartment_lux',alt:'apartment',district:'strand',near:['burger',1],slots:6,desc:'Meerblick, Bohlenweg und Tiefgarage.'},
 {id:'park',name:'Residenz am Volkspark',price:145e4,kind:'apartment_lux',district:'downtown',near:'park',slots:7,desc:'Portier, Marmor, Blick ins Grüne.'},
 {id:'villa',name:'Villa Falkenhorst',price:22e5,poi:'villa',slots:8,desc:'Pool, Hang, Tor. Die Nachbarn grüßen.'},
 {id:'penthouse',name:'Varro Tower Penthouse',price:55e5,poi:'penthouse',slots:10,desc:'Ganz oben. Port Varro liegt dir zu Füßen.'}];

/* ---- businesses: income per game day at 100 % stock, before upgrades and staff ---- */
export const BIZ=[
 {id:'imbiss',name:'Imbiss Molle',price:12e3,income:1100,wage:90,days:4,poi:'burger',i:0,risk:.5,desc:'Fett läuft immer.'},
 {id:'waschsalon',name:'Waschsalon Schaum',price:28e3,income:2300,wage:170,days:6,kind:'apartment',district:'gosse',near:['pawnshop',0],risk:.6,desc:'Hier wird mehr gewaschen als Hemden.'},
 {id:'werkstatt',name:'Schrauber-Ede',price:65e3,income:4900,wage:380,days:5,poi:'garage',i:0,risk:.7,perk:'10 % Rabatt auf Tuning',desc:'Ede bleibt, du kassierst.'},
 {id:'taxi',name:'Taxi Varro 44',price:14e4,income:9500,wage:800,days:6,kind:'workshop',alt:'warehouse',district:'suedpier',near:['office',0],risk:.6,perk:'Taxifahrten gratis',desc:'Vierzehn Wagen, neun fahren.'},
 {id:'bar',name:'Bar Mitternacht',price:26e4,income:16e3,wage:1300,days:5,kind:'bar',district:'altstadt',near:['barber',0],risk:.9,desc:'Wer hier trinkt, redet.'},
 {id:'club',name:'Club Elysium',price:75e4,income:41e3,wage:3600,days:4,poi:'club',i:0,risk:1.2,desc:'Die Schlange reicht bis zur Kreuzung.'},
 {id:'reederei',name:'Reederei Marlow',price:16e5,income:8e4,wage:7e3,days:7,poi:'office',i:0,risk:1,desc:'Container fragt man nicht, was drin ist.'},
 {id:'casino',name:'Casino-Anteil 49 %',price:4e6,income:18e4,wage:14e3,days:8,poi:'casino',i:0,risk:1.3,desc:'Das Haus gewinnt. Du bist das halbe Haus.'}];
export const bizDef=id=>BIZ.find(b=>b.id===id);
export const TILL_DAYS=4;
export const upPrice=(b,l)=>Math.round(b.price*[.3,.45,.6][l]/100)*100;   // level l -> l+1
export const hirePrice=b=>Math.round(b.price*.05/10)*10;
export const newBiz=b=>({price:b.price,level:0,staff:1,stock:1,till:0,closed:0,safe:0,total:0});
/** Gross income per game day at the current stock state. */
export const gross=(b,s)=>b.income*(1+.28*s.level)*(.7+.3*Math.min(1,s.staff)+.14*Math.max(0,s.staff-1));
export const perDay=(b,s)=>s.closed>0?0:Math.round(gross(b,s)*(s.stock>0?1:.25)-b.wage*s.staff);
export const tillCap=(b,s)=>Math.round(gross(b,s)*TILL_DAYS);
export const stockPrice=(b,s)=>Math.round(gross(b,s)*b.days*.22*(1-s.stock));
/** Advance all businesses, bank interest and the stock market by h game hours of PLAY time (sleeping does not count). */
export function advance(d,h,rnd=Math.random){ensure(d);const out=[];while(h>0){const q=Math.min(1,h);h-=q;const o=Math.floor(d.econH);d.econH+=q;
    for(const b of BIZ){const s=d.businesses[b.id];if(!s)continue;if(s.closed>0){s.closed=Math.max(0,s.closed-q);if(!s.closed)out.push({t:'reopen',id:b.id});continue}
      const inc=perDay(b,s)*q/DAY_H,cap=tillCap(b,s),add=Math.max(-s.till,Math.min(inc,cap-s.till));s.till+=add;if(add>0)s.total+=add;const had=s.stock>0;s.stock=Math.max(0,s.stock-q/DAY_H/b.days);if(had&&!s.stock)out.push({t:'empty',id:b.id});if(s.safe>0)s.safe=Math.max(0,s.safe-q)}
    if(Math.floor(d.econH)>o){stockHour(d,rnd);if(Math.floor(d.econH)%DAY_H===0){const i=interest(d);if(i>0){d.bank+=i;d.earned+=i;out.push({t:'interest',n:i})}out.push({t:'day'})}}}
  return out}
export const interest=d=>Math.round(Math.min(5000,d.bank*.004));
/** Chance per game day that something happens to an owned business. */
export function rollEvent(d,rnd=Math.random){const own=BIZ.filter(b=>d.businesses[b.id]&&!d.businesses[b.id].closed&&!d.businesses[b.id].safe&&!d.events.some(e=>e.id===b.id));if(!own.length||d.events.length>1)return null;const b=own[Math.floor(rnd()*own.length)];if(rnd()>.34*b.risk)return null;
  const s=d.businesses[b.id],raid=rnd()<.4,n=Math.round(gross(b,s)*(raid?.8:1.1)/10)*10;return{type:raid?'raid':'racket',id:b.id,n,until:d.econH+18}}

/* ---- stock market ---- */
export const STOCKS=[
 {id:'VRB',name:'Varro Bank AG',base:142,vol:.012,desc:'Hasst Banküberfälle.'},{id:'PRM',name:'Prestige Motors',base:88,vol:.016,desc:'Jedes Wrack ist schlechte Presse.'},
 {id:'KOR',name:'Kordon Sicherheit',base:37,vol:.02,desc:'Lebt von der Angst der Leute.'},{id:'FBR',name:'Fettes Brötchen AG',base:19,vol:.013,desc:'Solange einer Hunger hat.'},{id:'MRL',name:'Marlow Logistik',base:210,vol:.018,desc:'Schiffe, Kräne, Papierkram.'}];
export const FEE=.012,MAX_POS=3e5;
export const quote=(d,id)=>Math.max(1,d.stocks.fair[id]*(1+d.stocks.imp[id]));
const gauss=r=>(r()+r()+r()+r()-2)*1.73;
export function stockHour(d,rnd=Math.random){const s=d.stocks;for(const c of STOCKS){const f=s.fair[c.id];s.fair[c.id]=clamp(f*Math.exp(c.vol*gauss(rnd)+.012*Math.log(c.base/f)),c.base*.3,c.base*3);s.imp[c.id]*=.93;const h=s.hist[c.id];h.push(+quote(d,c.id).toFixed(2));if(h.length>48)h.shift()}}
export const impact=(d,id,x)=>{const s=d.stocks;s.imp[id]=clamp((s.imp[id]||0)+x,-.14,.14)};
export const stocksValue=d=>STOCKS.reduce((a,c)=>a+(d.stocks?.own?.[c.id]||0)*quote(d,c.id),0);
/** n>0 buys, n<0 sells. Returns cash delta (already including the fee) or null when not allowed. */
export function trade(G,id,n){const d=G.state.d,s=d.stocks,q=quote(d,id);n=Math.trunc(n);if(!n)return null;if(n>0){if((s.own[id]+n)*q>MAX_POS*1.0001)return null;const c=Math.ceil(n*q*(1+FEE));if(!G.state.spend(c,'Aktien'))return null;s.avg[id]=(s.avg[id]*s.own[id]+n*q)/(s.own[id]+n);s.own[id]+=n;return-c}
  n=Math.min(-n,s.own[id]);if(!n)return null;const c=Math.floor(n*q*(1-FEE));s.own[id]-=n;const basis=n*s.avg[id];if(!s.own[id])s.avg[id]=0;gain(G,c,basis,'Aktien');return c}
/** Credit money that is partly a refund: only the profit counts as "earned". */
export function gain(G,n,basis,why){const d=G.state.d,e=d.earned;G.state.earn(n,why);d.earned=e+Math.max(0,Math.round(n-basis))}

/* ---- respect: what you wear, drive and own ---- */
export function respect(d,items){let r=0;const by=items||[];for(const i of by)r+=[0,1,4,10,16][i.tier||1]||0;for(const j of JEWELS)if(d.jewels.includes(j[0])&&d.jewelOff!==j[0])r+=j[3];r+=Math.min(30,d.properties.reduce((a,p)=>a+Math.log10(1+(p.price||0)/5e3)*5,0));return Math.min(100,Math.round(r))}
export const haggle=r=>1+Math.min(.1,r*.0015);
