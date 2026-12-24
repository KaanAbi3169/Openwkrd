// Who sounds how. Eighteen base speakers (age, sex, size); every pedestrian gets one of them plus small personal deviations from the actor id, so a person
// always keeps the same voice. Story characters and the player have fixed voices. Numbers feed voice.js: f0 Hz, tract = formant scale (1 = grown man),
// oq open quotient, tilt dB, breath, rough (jitter/shimmer), creak, rate, range (melody), wob (slow pitch wander).
export const PROFILES=[
  {id:'m_jung',   sex:'m',age:20,f0:128,tract:1.02,oq:.58,tilt:5,breath:.05,rough:.2,creak:.12,rate:1.12,range:1.15},
  {id:'m_mitte',  sex:'m',age:35,f0:112,tract:1,   oq:.58,tilt:5.5,breath:.05,rough:.25,creak:.15,rate:1.02,range:1},
  {id:'m_tief',   sex:'m',age:42,f0:88, tract:.94, oq:.55,tilt:6,breath:.04,rough:.3,creak:.35,rate:.94,range:.85},
  {id:'m_massig', sex:'m',age:48,f0:96, tract:.92, oq:.6, tilt:7.5,breath:.08,rough:.4,creak:.2,rate:.92,range:.9},
  {id:'m_nasal',  sex:'m',age:33,f0:134,tract:1.04,oq:.55,tilt:4,breath:.04,rough:.2,creak:.05,rate:1.1,range:1.2,f1:.94,f3:1.05},
  {id:'m_rauh',   sex:'m',age:54,f0:104,tract:.97, oq:.6, tilt:6,breath:.16,rough:1.1,creak:.4,rate:.96,range:.8},
  {id:'m_alt',    sex:'m',age:72,f0:138,tract:.99, oq:.64,tilt:8,breath:.17,rough:.9,creak:.25,rate:.85,range:.95,wob:.9},
  {id:'m_hager',  sex:'m',age:28,f0:119,tract:1.05,oq:.54,tilt:4.5,breath:.06,rough:.25,creak:.2,rate:1.16,range:1.05},
  {id:'m_ruhig',  sex:'m',age:39,f0:100,tract:.98, oq:.66,tilt:9,breath:.09,rough:.2,creak:.25,rate:.9,range:.7},
  {id:'f_jung',   sex:'f',age:21,f0:226,tract:1.18,oq:.64,tilt:7,breath:.09,rough:.15,creak:.12,rate:1.12,range:1.2},
  {id:'f_mitte',  sex:'f',age:36,f0:203,tract:1.15,oq:.62,tilt:7,breath:.08,rough:.18,creak:.12,rate:1.04,range:1.05},
  {id:'f_tief',   sex:'f',age:44,f0:172,tract:1.1, oq:.6, tilt:7,breath:.07,rough:.35,creak:.3,rate:.96,range:.85},
  {id:'f_hell',   sex:'f',age:27,f0:248,tract:1.21,oq:.62,tilt:5.5,breath:.06,rough:.15,creak:.05,rate:1.14,range:1.3},
  {id:'f_rauchig',sex:'f',age:50,f0:166,tract:1.12,oq:.66,tilt:8,breath:.17,rough:.9,creak:.35,rate:.95,range:.85},
  {id:'f_alt',    sex:'f',age:74,f0:192,tract:1.13,oq:.66,tilt:9,breath:.18,rough:.8,creak:.2,rate:.84,range:1,wob:.9},
  {id:'f_kraft',  sex:'f',age:40,f0:210,tract:1.12,oq:.55,tilt:4,breath:.04,rough:.3,creak:.1,rate:1,range:1.15},
  {id:'f_ruhig',  sex:'f',age:31,f0:196,tract:1.16,oq:.7, tilt:10,breath:.13,rough:.12,creak:.15,rate:.94,range:.8},
  {id:'teen',     sex:'m',age:15,f0:168,tract:1.12,oq:.6, tilt:6,breath:.08,rough:.35,creak:.05,rate:1.16,range:1.25}];
/** story characters (ids of missions/story/cast.js) */
export const CAST_VOICES={
  mika:{sex:'m',f0:108,tract:.985,oq:.57,tilt:5,breath:.07,rough:.45,creak:.3,rate:1.03,range:.95},
  hilde:{sex:'f',f0:184,tract:1.12,oq:.66,tilt:8.5,breath:.19,rough:.95,creak:.25,rate:.86,range:1.05,wob:1},
  ede:{sex:'m',f0:92,tract:.95,oq:.6,tilt:6.5,breath:.12,rough:.85,creak:.35,rate:.95,range:.85},
  kralle:{sex:'m',f0:141,tract:1.04,oq:.54,tilt:4,breath:.08,rough:.6,creak:.2,rate:1.1,range:1.2,f1:.94,f3:1.05},
  jo:{sex:'f',f0:214,tract:1.16,oq:.6,tilt:6,breath:.07,rough:.2,creak:.15,rate:1.14,range:1.1},
  voltage:{sex:'f',f0:178,tract:1.13,oq:.62,tilt:6,breath:.11,rough:.45,creak:.3,rate:1.06,range:1.25},
  brandl:{sex:'f',f0:176,tract:1.1,oq:.57,tilt:5,breath:.05,rough:.25,creak:.25,rate:.99,range:.8},
  falkenhorst:{sex:'m',f0:98,tract:.96,oq:.67,tilt:9,breath:.16,rough:.75,creak:.55,rate:.8,range:.75,wob:.7},
  bronko:{sex:'m',f0:80,tract:.9,oq:.58,tilt:6,breath:.07,rough:.7,creak:.4,rate:.9,range:.75},
  radio:{sex:'m',f0:116,tract:.98,oq:.56,tilt:4,breath:.03,rough:.12,creak:.1,rate:1.08,range:1.35},
  thug:{sex:'m',f0:101,tract:.96,oq:.56,tilt:4.5,breath:.06,rough:.6,creak:.3,rate:1.04,range:.95},
  guard:{sex:'m',f0:94,tract:.94,oq:.57,tilt:5,breath:.05,rough:.35,creak:.25,rate:.98,range:.8},
  cop:{sex:'m',f0:115,tract:.99,oq:.54,tilt:3.5,breath:.04,rough:.3,creak:.1,rate:1.05,range:.95},
  guest:{sex:'f',f0:222,tract:1.17,oq:.63,tilt:7,breath:.08,rough:.15,creak:.08,rate:1.08,range:1.25},
  debtor:{sex:'m',f0:131,tract:1.02,oq:.63,tilt:7.5,breath:.13,rough:.45,creak:.1,rate:1.14,range:1.2},
  vip:{sex:'f',f0:168,tract:1.1,oq:.66,tilt:8.5,breath:.12,rough:.3,creak:.4,rate:.88,range:.95},
  foreman:{sex:'m',f0:97,tract:.93,oq:.57,tilt:4.5,breath:.08,rough:.75,creak:.25,rate:1,range:.95},
  crew:{sex:'m',f0:122,tract:1.01,oq:.58,tilt:5,breath:.06,rough:.3,creak:.15,rate:1.08,range:1.05},
  boss:{sex:'m',f0:90,tract:.95,oq:.6,tilt:7,breath:.08,rough:.45,creak:.5,rate:.86,range:.7}};
const hash=s=>{s=String(s);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return(h^h>>>15)>>>0};
const M=PROFILES.filter(p=>p.sex==='m'),F=PROFILES.filter(p=>p.sex==='f');
/** fixed voice for id (string/number), sex 'm'|'f', scale = body height (1 = average), old = grey-haired */
export function personal(id,sex='m',scale=1,old=false){const h=hash(id),L=(sex==='f'?F:M).filter(p=>old?p.age>60:p.age<=70||h%9===0),b=L[h%L.length],d=(k,a)=>1+a*(((h>>>k)&15)/7.5-1),k=1/Math.max(.8,Math.min(1.25,scale));
  return{...b,f0:b.f0*d(4,.06)*(1+(k-1)*.8),tract:b.tract*d(8,.022)*(1+(k-1)*.7),rate:b.rate*d(12,.06),range:b.range*d(16,.14),breath:b.breath*d(20,.3),rough:b.rough*d(24,.25),seed:(h%97)+1}}
export function castVoice(id){const c=CAST_VOICES[id];return c?{oq:.6,tilt:6,breath:.05,rough:.25,creak:.1,rate:1,range:1,...c,id,seed:hash(id)%97+1}:null}
const cache=new WeakMap();
/** voice of an actor: story id first, then the look */
export function speaker(a){if(!a)return castVoice('mika');let p=cache.get(a);if(p)return p;const id=a.cast||a.castId||a._cast||a.storyId;p=castVoice(id);if(!p){const l=a.look||{};if(a.isPlayer||a.kind==='player')p=castVoice('mika');else p=personal(a.id??a.uid??a.name??Math.random(),l.sex==='f'?'f':'m',l.scale||1,!!(l.old||l.age>60))}cache.set(a,p);return p}
