// Vehicle catalogue + performance maths. kmh = top speed, t100 = 0-100 km/h seconds (0-60 for trucks is implied), grip in g, mass kg.
// geo: body geometry id, wheel: default wheel design, seat: driver seat [x,y,z] (+x = left), door: z range of the front door, cg: centre of gravity height.
import {clamp} from '../core/util.js';
const M=(id,name,cls,price,kmh,t100,grip,mass,o={})=>[id,{id,name,class:cls,price,kmh,t100,grip,mass,drive:'fwd',brake:1.02,cg:.5,df:0,seats:4,steer:.6,geo:id,wheel:id,engine:'sedan',kind:'car',paint:'#b9bdc2',paint2:'#16181c',...o}];
export const MODELS=Object.fromEntries([
 M('compact','Ziko Pico','Kleinwagen',6500,150,12.8,.94,860,{engine:'compact',paint:'#f0c419'}),
 M('hatchback','Ziko Volta','Kompakt',9800,185,9.4,1,1120,{engine:'compact',paint:'#2f6fae'}),
 M('sedan','Meridan Senator','Limousine',18500,212,8.3,1,1480,{paint:'#5b6066'}),
 M('wagon','Meridan Kombi','Kombi',16900,200,9.1,.98,1560,{paint:'#7d1f22'}),
 M('minivan','Harbor Familia','Van',14500,172,11.8,.9,1720,{cg:.66,seats:6,paint:'#6f8a8f'}),
 M('pickup','Kodar Packmann','Pickup',21000,176,10.2,.9,2050,{drive:'rwd',cg:.72,engine:'v8',paint:'#7a3b1e'}),
 M('offroad','Kodar Fels','Geländewagen',27500,162,10.8,.96,1650,{drive:'awd',cg:.7,engine:'v8',off:.95,paint:'#4d5a35'}),
 M('suv','Kodar Massiv','SUV',44000,208,7.6,.97,2180,{drive:'awd',cg:.74,engine:'v8',off:.75,paint:'#1c1d20'}),
 M('coupe','Vantor Stilo','Coupé',52000,248,5.7,1.1,1420,{drive:'rwd',engine:'v8',df:.0000005,paint:'#1446c8',finish:'metal'}),
 M('sport','Corvex Furia','Supersportler',185000,310,3.4,1.26,1310,{drive:'awd',brake:1.25,cg:.4,seats:2,engine:'sport',df:.0000014,paint:'#d81e2c'}),
 M('muscle','Hammerl V8','Muscle-Car',36500,232,5.4,.98,1640,{drive:'rwd',engine:'v8',paint:'#e07b12',paint2:'#101114',livery:'racing'}),
 M('roadster','Corvex Brisa','Roadster',74000,262,4.9,1.15,1240,{drive:'rwd',seats:2,engine:'sport',paint:'#0c8f8f',finish:'pearl'}),
 M('limo','Meridan Kaiser','Stretchlimousine',98000,190,9.6,.92,2850,{drive:'rwd',seats:6,engine:'v8',paint:'#0c0d0f'}),
 M('taxi','Meridan Droschke','Taxi',15500,198,9,1,1520,{geo:'cruiser',wheel:'cruiser',livery:'taxi',paint:'#f7b500',role:'taxi'}),
 M('police','Meridan Streife','Polizei',42000,246,6.1,1.12,1620,{geo:'cruiser',wheel:'cruiser',drive:'awd',brake:1.15,livery:'police',paint:'#f1f3f5',siren:true,engine:'v8'}),
 M('policesuv','Kodar Streife','Polizei',56000,226,6.9,1.04,2250,{geo:'suv',wheel:'suv',drive:'awd',brake:1.12,cg:.72,off:.75,livery:'police',paint:'#f1f3f5',siren:true,engine:'v8'}),
 M('ambulance','Retter 112','Rettungsdienst',48000,172,10.5,.9,2900,{drive:'rwd',cg:.85,livery:'medic',paint:'#f6f4ee',siren:true,seats:4,engine:'diesel'}),
 M('firetruck','Wache 3 Löschzug','Feuerwehr',120000,128,19,.82,9800,{drive:'rwd',cg:1.05,brake:.85,paint:'#c3170f',siren:true,seats:4,engine:'diesel',steer:.66,door:[2.35,3.45],seat:[.555,1.06,2.83]}),
 M('van','Harbor Packer','Transporter',19500,162,13.2,.88,2350,{drive:'rwd',cg:.8,seats:3,engine:'diesel',paint:'#e9e9e6',livery:'company'}),
 M('truck','Goliat Siebeneinhalb','Lkw',46000,124,21,.8,7400,{drive:'rwd',cg:1.1,brake:.85,seats:2,engine:'diesel',steer:.68,door:[1.5,2.6],seat:[.6,1.06,2.07],paint:'#224f8f',paint2:'#e8e6df',livery:'company'}),
 M('bus','Stadtbus Linie 9','Bus',88000,120,24,.8,11500,{drive:'rwd',cg:1.15,brake:.82,seats:8,engine:'diesel',steer:.78,door:[4.1,5.2],seat:[.567,1.06,4.11],paint:'#f2f4f6',paint2:'#0f4fa8',livery:'bus'}),
 M('monster','Kodar Ungetüm','Monstertruck',135000,146,6.4,1,4200,{drive:'awd',cg:1.0,off:1,seats:2,engine:'v8',door:[-.25,.85],paint:'#5b1fb0',crush:true}),
 M('bike1','Donnerbock 1200','Chopper',14500,186,5.9,.98,310,{kind:'bike',drive:'rwd',seats:2,open:true,engine:'chopper',cg:.45,seat:[0,.52,-.32],pillion:[0,.53,-.6],grips:[.31,1.16,.26,-.31,1.16,.26],upright:.3,paint:'#d9620e',finish:'metal'}),
 M('bike2','Viperon 900 RS','Sportmotorrad',24000,282,3.3,1.16,215,{kind:'bike',drive:'rwd',seats:2,open:true,engine:'bike',cg:.45,seat:[0,.52,-.27],pillion:[0,.7,-.6],grips:[.25,.95,.545,-.25,.95,.545],paint:'#12a04a',brake:1.1}),
 M('boat','Seewolf 28','Sportboot',68000,120,9,.5,2100,{kind:'boat',seats:4,open:true,engine:'boat',seat:[.5,.33,.46],paint:'#1c56b8',paint2:'#f08a1c'}),
 M('heli','Libelle MH-5','Hubschrauber',890000,240,7,.5,1300,{kind:'heli',seats:4,engine:'heli',seat:[.37,.8,1.42],paint:'#c81e28'}),
]);
export const WHEELS={compact:'Deckel Drei',coupe:'Fünfstern',hatchback:'Doppelspeiche',minivan:'Stahlfelge',pickup:'Rennstern',sedan:'Sechserkranz',offroad:'Gelände',sport:'Turbine'};
export {KITS,EXHAUSTS} from './kits.js';
// tyre compounds: grip on dry tarmac, factor for the loss in the wet (1 = standard), factor on loose ground
export const TYRES={street:{name:'Straßenreifen',mu:1,wet:1,soft:1},sport:{name:'Sportreifen',mu:1.06,wet:1.15,soft:.92},slick:{name:'Slicks',mu:1.13,wet:2.3,soft:.74},rain:{name:'Regenreifen',mu:.97,wet:.3,soft:1.03},terrain:{name:'Geländereifen',mu:.93,wet:.9,soft:1.26}};
// engine maps: a0 launch, p power, v top speed, rear = grip of the rear axle, lock = steering angle
export const MAPS={sport:{name:'Durchzug',a0:1.05,p:1.04,v:.97,rear:1,lock:1},vmax:{name:'Autobahn',a0:.94,p:1,v:1.06,rear:1.02,lock:1},drift:{name:'Drift',a0:1.03,p:1.03,v:.96,rear:.86,lock:1.25}};
export const HEIGHTS=[-4,-2,3,6];
export const SPOILERS={lip:'Abrisskante',duck:'Entenbürzel',gt:'GT-Flügel',drag:'Drag-Brett'};
export const LIVERIES={racing:'Rennstreifen',side:'Seitenschweif',twotone:'Zweifarbig',checker:'Zielflagge',flames:'Flammen'};
// 0-100 time for launch acceleration a0, power p (W/kg) and top speed v (m/s)
const sprint=(a0,p,v)=>{let u=0,t=0;const k=(Math.min(a0,p/v)-.12)/v/v;while(u<27.78&&t<60){u+=(Math.min(a0,p/Math.max(u,1))-k*u*u-.12)*.02;t+=.02}return t};
const cache=new Map(),KIT={none:{df:0,v:1},street:{df:.00000015,v:1},wide:{df:.0000002,v:.99},race:{df:.0000006,v:.98}};
/** Tuned numbers for a model + mods: a0 launch (m/s²), p power (m²/s³), k drag, mu grip … */
export function perf(id,m={}){const key=id+'|'+(m.engine|0)+(m.brakes|0)+(m.suspension|0)+(m.turbo?1:0)+(m.armor|0)+(m.spoiler?1:0)+'|'+[m.tyres,m.map,m.height,m.track,m.kit].join();let r=cache.get(key);if(r)return r;const M=MODELS[id],b=M.base||(M.base=(()=>{const v=M.kmh/3.6;let lo=v*.6,hi=900;const a0=Math.min(M.grip*9.81*(M.drive==='awd'||M.kind==='bike'?1:.72),27.78/M.t100*1.75);for(let i=0;i<26;i++){const p=(lo+hi)/2;if(sprint(a0,p,v)>M.t100)lo=p;else hi=p}return{a0,p:hi,v}})());
  const e=m.engine|0,boost=1+e*.09+(m.turbo?.16:0),am=1+(m.armor|0)*.035;let p=b.p*boost/am,v=b.v*(1+e*.028+(m.turbo?.045:0));
  const t=TYRES[m.tyres]||TYRES.street,mp=MAPS[m.map],h=+m.height||0,tk=m.track|0,kit=KIT[m.kit]||KIT.none;const a0=b.a0*(1+(boost-1)*.7)/am*(mp?.a0||1);p*=mp?.p||1;v*=(mp?.v||1)*kit.v;r={a0,p,v,k:(Math.min(a0,p/v)-.12)/v/v,mu:M.grip*(1+(m.suspension|0)*.035)*(m.spoiler?1.02:1)*t.mu*(1-h*.005)*(1+tk*.008),wet:t.wet,soft:t.soft*(1+Math.max(0,h)*.012),rear:mp?.rear||1,lock:mp?.lock||1,track:tk*.018,brake:M.brake*(1+(m.brakes|0)*.11),df:M.df+(m.spoiler?.0000005:0)+kit.df,lower:Math.min(.085,(m.suspension|0)*.022-h*.01),stiff:1+(m.suspension|0)*.28,armor:1-(m.armor|0)*.2,gears:M.kind==='car'?(M.kmh>240?7:M.mass>4000?6:5):6};
  cache.set(key,r);return r}
export const isCarKind=k=>k==='car'||k==='bike';
/** gear + rpm from speed; mutates v.gear / v.rpm */
export function gearbox(v,P,dt,thr){const u=Math.abs(v.speed),n=P.gears;if(v.speed<-.5){v.gear=-1;v.rpm+=(clamp(.18+u/9)-v.rpm)*Math.min(1,dt*9);return 1}
  if(v.gear<1)v.gear=1;const top=g=>P.v*1.02*Math.pow(g/n,.82);let cut=1;v.shiftT=Math.max(0,(v.shiftT||0)-dt);
  if(v.shiftT<=0){if(u>top(v.gear)*(.72+.25*thr)&&v.gear<n){v.gear++;v.shiftT=.17}else if(v.gear>1&&u<top(v.gear-1)*(.5+.16*thr)){v.gear--;v.shiftT=.12}}
  if(v.shiftT>0&&u>3)cut=.35;const want=clamp(.13+.87*u/top(v.gear)+(v.wheelspin||0)*.35+(u<2?thr*.35:0));v.rpm+=(want-v.rpm)*Math.min(1,dt*(want>v.rpm?11:8));return cut}
