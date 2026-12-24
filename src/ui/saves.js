// Save slots: copy to the clipboard or a file, read one back, fetch the previous state, delete.
import {el} from './dom.js';import {icon} from './icons.js';import {money} from '../core/util.js';
const WHY={format:'Das ist kein Spielstand aus Port Varro.',checksum:'Der Text ist unvollständig. Kopier ihn noch einmal ganz.',newer:'Der Spielstand stammt aus einer neueren Version des Spiels.'};
const when=t=>t?new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const line=q=>`Tag ${q.day}, ${q.missions?.done?.length||0} Aufträge, ${money((q.cash||0)+(q.bank||0))}`;
export function createSaves(G,ui){
  const S=G.state,busy=i=>G.started&&i===S.slot;
  const bad=t=>{ui.snd('ui_error');ui.toast(t,{icon:'save',kind:'bad'})},good=t=>ui.toast(t,{icon:'save',kind:'ok'});
  const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{}const a=el('textarea',{value:t,style:'position:fixed;opacity:0;top:0'});G.uiRoot.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();return ok};
  ui.saves=()=>{const body=el('div.body.scroll.slots');
    const act=(ic,label,fn)=>el('button.btn',{html:icon(ic)+`<span>${label}</span>`,onclick:fn});
    const row=i=>{const q=S.peek(i),b=S.backup(i),live=busy(i);
      return el('div.svc',null,el('div.svh',null,el('div.n',{textContent:i+1}),el('div',null,el('b',{textContent:q?line(q):'Leer'}),el('span',{textContent:q?(live?'Läuft gerade. ':'')+(q.savedAt?'Gespeichert am '+when(q.savedAt):''):'Kein Spielstand'}))),
        q||b?el('div.sva',null,q?act('save','Kopieren',async()=>{const t=await S.exportSlot(i);if(await copy(t))good('Spielstand kopiert. Füg ihn irgendwo ein, zum Beispiel in deine Notizen.');else text(t)}):null,
          q?act('up','Als Datei',async()=>{const u=URL.createObjectURL(new Blob([await S.exportSlot(i)],{type:'text/plain'})),a=el('a',{href:u,download:`bordstein-${i+1}.txt`});a.click();setTimeout(()=>URL.revokeObjectURL(u),4e3)}):null,
          b&&!live?act('back','Stand vom '+when(b.d.savedAt||b.at),async()=>{if(!await ui.confirm('Älteren Stand holen?',`${line(b.d)}. Der jetzige Stand bleibt dafür als Sicherung liegen.`,{yes:'Holen',no:'Lassen'}))return;S.restore(i)?good('Älterer Stand ist wieder da.'):bad('Das hat nicht geklappt.');draw()}):null,
          !live?act('trash','Löschen',async()=>{if(await ui.confirm('Spielstand löschen?',`Spielstand ${i+1} und seine Sicherung sind danach endgültig weg.`,{bad:true,yes:'Löschen',no:'Behalten'})){S.remove(i);draw()}}):null):null)};
    const text=t=>{const a=el('textarea.code',{value:t,readOnly:true,rows:5});ui.sheet('Spielstand als Text',el('div.body',null,el('p',{textContent:'Automatisch kopieren geht hier nicht. Markier den Text und kopier ihn selbst.'}),a),{pause:true});a.focus();a.select()};
    const inp=el('textarea.code',{rows:3,placeholder:'BORDSTEIN1…','aria-label':'Kopierter Spielstand'}),file=el('input',{type:'file',accept:'.txt,text/plain',hidden:true,onchange:async()=>{const f=file.files[0];file.value='';if(!f)return;if(f.size>4e6)return bad(WHY.format);inp.value=await f.text();read()}});
    const read=async()=>{let d;if(!inp.value.trim())return bad('Füg zuerst den kopierten Text ein.');try{d=await S.readExport(inp.value)}catch(e){return bad(WHY[e.message]||'Der Spielstand ist beschädigt und wurde nicht übernommen.')}
      let s;const pick=el('div.body.slots',null,el('p',{textContent:line(d)+'. Wohin damit?'}),[0,1,2].map(i=>{const q=S.peek(i);return el('button.slot',{disabled:busy(i),onclick:()=>{s.close();if(!S.put(i,d))return bad('Dein Browser erlaubt hier kein Speichern.');inp.value='';good('Übernommen auf Platz '+(i+1)+'.');draw()}},el('div.n',{textContent:i+1}),el('div',null,el('b',{textContent:q?line(q):'Leer'}),el('span',{textContent:busy(i)?'Läuft gerade, nur im Hauptmenü möglich':q?'Wird ersetzt, bleibt aber als Sicherung liegen':'Frei'})))}));s=ui.sheet('Platz wählen',pick,{pause:true})};
    const draw=()=>body.replaceChildren(...[0,1,2].map(row),el('div.svc',null,el('b',{textContent:'Spielstand einlesen'}),inp,el('div.sva',null,act('check','Text einlesen',read),act('plus','Datei wählen',()=>file.click())),file));draw();ui.sheet('Spielstände',body,{pause:true})}}
