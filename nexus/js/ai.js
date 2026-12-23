// Calls to Claude on the viewer's own account: queue, limits, stop, honest labels. No API key anywhere.
import {S,cfg,roles,role,dept,tickets,isOpen,put,patch,uid,now,log,changed,state,nextNo,newTicket,conflicts} from './store.js';
let sample=null;export const AI={ready:false,off:'',queue:[],running:0,ctl:new Set()};
export async function bootAI(){try{sample=await window.claude?.use?.('sample')}catch{}AI.ready=!!sample;if(!sample)AI.off='Claude ist in dieser Ansicht nicht verfügbar. Öffne NEXUS angemeldet auf claude.ai.';changed()}
const day=d=>new Date(d).toLocaleDateString('sv');
export const usedToday=()=>[...S.runs.values()].filter(r=>day(r.at)===day(Date.now())).length;
const ERR={not_granted:'Du hast Claude für diese Seite nicht erlaubt.',rate_limited:'Dein Nutzungslimit ist erreicht oder es laufen zu viele Anfragen. Versuch es später erneut.',cancelled:'Abgebrochen.',refused:'Claude hat diese Anfrage abgelehnt. Formuliere sie anders.',invalid_json:'Die Antwort war unvollständig. Bitte noch einmal starten.',session_expired:'Bitte melde dich neu an.',prompt_too_large:'Zu viel Text auf einmal.'};
export const errText=e=>e?.text_de||ERR[e?.code]||'Die Verbindung zu Claude ist abgebrochen. Du kannst es erneut versuchen.';
const pump=()=>{while(AI.queue.length&&AI.running<Math.max(1,cfg().parallel)&&!cfg().paused){const j=AI.queue.shift();AI.running++;j().finally(()=>{AI.running--;changed();pump()})}changed()};
export const stopAll=()=>{for(const c of AI.ctl)c.abort();AI.queue.length=0;changed()};
export const resume=()=>pump();
/** one real model call. who = role ids shown as "Analysiert" while it runs */
export function call(kind,who,input,{json=false,onText,images}={}){
  const fail=t=>Promise.reject({code:'local',text_de:t});
  if(!sample)return fail(AI.off||'Claude wird noch verbunden.');if(cfg().paused)return fail('Alle KI-Aufrufe sind pausiert. Aufheben unter Verwaltung.');
  if(usedToday()+AI.running+AI.queue.length>=cfg().dayLimit)return fail(`Tageslimit von ${cfg().dayLimit} Aufrufen erreicht. Du kannst es unter Verwaltung ändern.`);
  return new Promise((ok,no)=>{AI.queue.push(async()=>{const ctl=new AbortController(),t0=Date.now();AI.ctl.add(ctl);who.forEach(w=>S.live.add(w));changed();let res='ok',out=0;
    try{const o={signal:ctl.signal,cache:false,modelTier:cfg().tier,...(onText&&{onText:u=>onText(u.text)}),...(images&&{images})};const r=json?await sample.json(input,o):await sample(input,o);out=json?JSON.stringify(r).length:r.text.length;ok(json?r:r.text)}
    catch(e){res=e?.code||'fehler';no(e)}
    finally{AI.ctl.delete(ctl);who.forEach(w=>S.live.delete(w));const size=typeof input==='string'?input.length:input.reduce((n,m)=>n+m.content.length,0);put('runs',uid(),{at:now(),kind,who,res,ms:Date.now()-t0,inp:size,out}).catch(()=>{});log('ki',`Aufruf „${kind}“ ${res==='ok'?'beantwortet':'endete mit '+res}`,{role:who[0]||''});changed()}});pump()})}
const clip=(t,n)=>t.length>n?t.slice(0,n)+' …':t;
export function context(short=false){const p=S.project.get('state')||{},open=tickets().filter(isOpen).slice(0,short?14:40),m=S.memory.get('PROJECT_CONTEXT.md')?.text||'';
  return `PROJEKT ${cfg().project}: Open-World-Gangsterspiel im Browser (three.js, WebGL2), Handy zuerst.
Letzter Stand: Commit ${p.commit||'unbekannt'}, Tests ${p.tests?`${p.tests.ok} von ${p.tests.all} bestanden (${p.tests.at})`:'unbekannt'}. Bildrate auf echten Handys: ${p.fps||'nicht gemessen'}.
Offene Tickets:\n${open.map(t=>`- N-${t.n} [${state(t.status).name}] ${t.title} (${role(t.role)?.title||'ohne Rolle'}; Dateien: ${(t.files||[]).join(', ')||'–'})`).join('\n')||'- keine'}
Bekannte Fehler:\n${clip(S.memory.get('BUG_TRACKER.md')?.text||'keine Liste geladen',short?1500:4000)}
${short?'':'Projektwissen:\n'+clip(m,5000)}`}
const RULES=`REGELN: Antworte auf Deutsch, knapp und fachlich konkret. Du kannst in dieser Ansicht nur beraten und planen. Du hast KEINEN Zugriff auf Code, Dateien oder Tests und darfst nie behaupten, etwas geändert, getestet oder gemessen zu haben. Code ändert nur die Claude-Code-Sitzung, die die Tickets abarbeitet. Widersprich dem CEO sachlich mit Begründung und Alternative, wenn ein Wunsch schadet oder unrealistisch ist. Was du nicht weißt, benennst du als offen.`;
const persona=r=>`${r.name}, ${r.title} (${dept(r.dept).name}); zuständig: ${(r.duties||[]).join('; ')}; Dateien: ${(r.files||[]).join(', ')}`;
/* ---- CEO sentence -> work packages ---- */
export async function plan(text,onText){
  const list=roles().filter(r=>r.active);
  const v=await call('Auftrag zerlegen',['direktor','koord'],`Du bist die Leitung des Spielestudios (Studio Director, Technical Director, Projektmanager, Aufgabenkoordinator).
${RULES}
${context()}
ROLLEN (id: Zuständigkeit):\n${list.map(r=>`${r.id}: ${persona(r)}`).join('\n')}

AUFTRAG DES CEO: """${text}"""

Zerlege den Auftrag in 1 bis 7 konkrete, einzeln prüfbare Arbeitspakete. Nutze echte Dateibereiche der Rollen. Abnahmekriterien müssen messbar sein (Test, Bildvergleich, Zahl). Vermeide Doppelungen mit offenen Tickets und nenne sie stattdessen in "einwaende".
Antworte nur mit JSON:
{"titel":"kurzer Name des Auftrags","verstanden":"1 Satz","einwaende":["sachlicher Einwand mit Alternative"],"rueckfragen":["nur wenn unverzichtbar"],"pakete":[{"titel":"","beschreibung":"2-4 Sätze","rolle":"rollen-id","prioritaet":0,"dateien":["src/..."],"abnahme":["..."],"haengt_ab_von":[0],"freigabe_noetig":false}]}
prioritaet: 0 kritisch, 1 hoch, 2 normal, 3 niedrig. haengt_ab_von: Index anderer Pakete. freigabe_noetig true bei Löschungen, Architekturwechsel, Kosten.`,{json:true,onText});
  if(!Array.isArray(v?.pakete)||!v.pakete.length)throw{code:'invalid_json'};
  v.pakete=v.pakete.slice(0,9).map(p=>({titel:String(p.titel||'Ohne Titel'),beschreibung:String(p.beschreibung||''),rolle:list.some(r=>r.id===p.rolle)?p.rolle:'koord',prioritaet:Math.min(3,Math.max(0,p.prioritaet|0)),dateien:(p.dateien||[]).map(String).slice(0,8),abnahme:(p.abnahme||[]).map(String).slice(0,8),deps:(p.haengt_ab_von||[]).filter(Number.isInteger),appr:!!p.freigabe_noetig,on:true}));
  v.einwaende=(v.einwaende||[]).map(String);v.rueckfragen=(v.rueckfragen||[]).map(String);return v}
export async function savePlan(v,text,extra={}){const ids=[];let n=nextNo();for(const p of v.pakete){if(!p.on){ids.push(null);continue}ids.push(await newTicket({n:n++,title:p.titel,desc:p.beschreibung,role:p.rolle,dept:role(p.rolle)?.dept||'',prio:p.prioritaet,files:p.dateien,accept:p.abnahme,approval:p.appr,status:'zugewiesen',order:text,sprint:cfg().sprint,by:'Leitung',...extra}))}
  for(let i=0;i<ids.length;i++){const d=v.pakete[i].deps.map(k=>k!==i&&ids[k]).filter(Boolean);if(ids[i]&&d.length)await patch('tickets',ids[i],{deps:d})}return ids.filter(Boolean)}
/* ---- chat ---- */
export function chat(ch,who,history,onText){const one=who.length===1;
  return call(one?'Einzelgespräch':'Gruppengespräch',who.map(r=>r.id),[{role:'user',content:`${RULES}\n${context(true)}\n\n${one?`Du sprichst als ${persona(who[0])}. Der Nutzer ist CEO und Eigentümer.`:`Du sprichst für mehrere Fachleute in einem Gruppenchat:\n${who.map(persona).join('\n')}\nLass 1 bis 3 Personen antworten, die wirklich etwas beizutragen haben. Jede Wortmeldung beginnt in einer neuen Zeile mit "Vorname Nachname: ". Sie dürfen einander widersprechen.`}\nHöchstens 160 Wörter. Wenn aus dem Gespräch ein Auftrag folgt, empfiehl, ihn mit „Als Auftrag planen“ anzulegen.`},{role:'assistant',content:'Verstanden.'},...history.map(m=>({role:m.from==='ceo'?'user':'assistant',content:m.text}))],{onText})}
/* ---- meeting: either one call that plays all roles or one call per role ---- */
export async function meeting(topic,who,mode,add){
  const base=`${RULES}\n${context(true)}\nBESPRECHUNG. Thema des CEO: """${topic}"""`;
  if(mode==='einer'){const t=await call('Besprechung (1 Aufruf)',who.map(r=>r.id),`${base}\nTeilnehmende:\n${who.map(persona).join('\n')}\nSchreibe ein Gespräch, in dem jede Person mindestens einmal spricht, Einwände nennt und auf andere eingeht. Jede Wortmeldung in neuer Zeile als "Vorname Nachname: ". Danach eine Zeile "Ergebnis: " mit Beschluss und nächsten Schritten. Höchstens 350 Wörter.`);await add('gruppe',t,1);return 1}
  let sofar='',n=0;for(const r of who){const t=await call('Besprechung ('+r.title+')',[r.id],`${base}\nBisherige Beiträge:\n${sofar||'noch keine'}\n\nDu bist ${persona(r)}. Gib deinen eigenen Beitrag in höchstens 90 Wörtern, ohne deinen Namen voranzustellen. Geh auf andere Beiträge ein und widersprich, wenn es fachlich nötig ist.`);sofar+=`${r.name} (${r.title}): ${t}\n`;n++;await add(r.id,t,n)}
  const sum=await call('Besprechung (Ergebnis)',['direktor'],`${base}\nBeiträge:\n${sofar}\nDu bist die Studioleitung. Fasse in höchstens 90 Wörtern zusammen: Beschluss, offene Streitpunkte, nächste Schritte.`);await add('direktor','Ergebnis: '+sum,n+1);return n+1}
export const lookAt=(blob,text)=>call('Bildfehler beschreiben',['bug'],`Du bist Fehleranalyst eines Spielestudios. Auf dem Bild aus dem Spiel ist ein Bereich rot umrandet. Hinweis des CEO: "${text||'keiner'}". Beschreibe nur, was im markierten Bereich sichtbar falsch ist, die wahrscheinliche Fehlerart (z. B. z-fighting, fehlende Fläche, Clipping, schwebendes Objekt, Texturwiederholung, Flimmern) und wie man es prüft. Höchstens 80 Wörter, Deutsch. Unsicheres als Vermutung kennzeichnen.`,{images:blob});
