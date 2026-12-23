// Shared state. Everything lasting lives in the artifact database; without it the page runs on memory and says so.
import {ROLES,DEPTS,STATES} from './data.js';
export const S={mode:'laden',tickets:new Map(),roles:new Map(),messages:new Map(),events:new Map(),runs:new Map(),memory:new Map(),project:new Map(),settings:new Map(),shots:new Map(),live:new Set(),demo:null};
const subs=new Set();let db=null,due=0;
export const onChange=f=>subs.add(f);
export const changed=()=>{if(due)return;due=setTimeout(()=>{due=0;for(const f of subs)f()},30)};
const COL=['tickets','roles','messages','events','runs','memory','project','settings','shots'];
export async function boot(){
  try{db=await window.claude?.use?.('db')}catch{db=null}
  if(!db){S.mode='lokal';changed();return}
  const wait=new Set(COL),timer=setTimeout(()=>{if(S.mode==='laden'){S.mode='langsam';changed()}},10000);
  for(const c of COL){let q=db.collection(c);if(c==='messages'||c==='events'||c==='runs')q=q.orderBy('at','desc').limit(c==='runs'?300:400);
    q.onSnapshot(s=>{S[c]=new Map(s.docs.map(d=>[d.id,{...d.data(),id:d.id}]));if(!s.metadata?.fromCache){wait.delete(c);if(!wait.size){clearTimeout(timer);S.mode='db'}}changed()},e=>{clearTimeout(timer);S.mode='fehler';S.err=e.code;changed()})}
}
const chain=new Map();
export const canSave=()=>S.mode==='db'||S.mode==='lokal';
/** one write at a time per document */
export function put(col,id,data,merge=false){
  if(!canSave())return Promise.reject({code:'unavailable'});
  const body={...data};delete body.id;
  if(!db){const old=merge?S[col].get(id)||{}:{};S[col].set(id,{...old,...body,id});changed();return Promise.resolve()}
  const key=col+'/'+id,p=(chain.get(key)||Promise.resolve()).catch(()=>{}).then(()=>merge?db.doc(key).update(body):db.doc(key).set(body));chain.set(key,p);return p}
export const patch=(col,id,data)=>put(col,id,data,true);
export function del(col,id){if(!db){S[col].delete(id);changed();return Promise.resolve()}return db.doc(col+'/'+id).delete()}
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const now=()=>new Date().toISOString();
export const log=(kind,text,o={})=>put('events',uid(),{at:now(),kind,text,source:'nexus',...o}).catch(()=>{});
export const say=(ch,from,text,o={})=>put('messages',uid(),{at:now(),ch,from,text,...o});
/* ---- roles ---- */
export function roles(){const out=ROLES.map(r=>({...r,active:true,...(S.roles.get(r.id)||{}),id:r.id}));for(const r of S.roles.values())if(r.custom)out.push({active:true,duties:[],files:[],tests:[],...r});return out}
export const role=id=>roles().find(r=>r.id===id);
export const depts=()=>[...DEPTS,...[...S.settings.values()].filter(s=>s.kind==='dept')];
export const dept=id=>depts().find(d=>d.id===id)||{id,name:id,short:id,color:'#8a94a3'};
export const cfg=()=>({dayLimit:40,parallel:2,paused:false,tier:'default',project:'BORDSTEIN',sprint:'',...(S.settings.get('main')||{})});
export const tickets=()=>[...S.tickets.values()].sort((a,b)=>(a.prio??2)-(b.prio??2)||(a.n||0)-(b.n||0));
export const nextNo=()=>1+Math.max(0,...[...S.tickets.values()].map(t=>t.n||0));
export const state=id=>STATES.find(s=>s.id===id)||STATES[0];
export const isOpen=t=>!['fertig','gestoppt'].includes(t.status);
export const blockedBy=t=>(t.deps||[]).map(d=>S.tickets.get(d)).filter(d=>d&&d.status!=='fertig');
/** two open tickets that want to change the same file or folder */
export function conflicts(t){const hit=(a,b)=>a===b||a.endsWith('/')&&b.startsWith(a)||b.endsWith('/')&&a.startsWith(b);
  return tickets().filter(o=>o.id!==t.id&&isOpen(o)&&isOpen(t)&&!(t.deps||[]).includes(o.id)&&!(o.deps||[]).includes(t.id)&&(t.files||[]).some(f=>(o.files||[]).some(g=>hit(f,g))))}
/** status of a role, only from real data: running AI calls and ticket states */
export function statusOf(r){
  if(S.demo)return S.demo.get(r.id)||'verfuegbar';
  if(!r.active)return'offline';if(S.live.has(r.id))return'analysiert';
  const m=tickets().filter(t=>t.role===r.id),h=s=>m.some(t=>t.status===s);
  if(h('fehler'))return'fehler';if(h('umsetzung'))return'arbeitet';if(h('test')||h('qualitaet'))return'testet';if(h('freigabe'))return'freigabe';if(h('blockiert'))return'blockiert';
  if(m.some(t=>t.status==='fertig'&&Date.now()-Date.parse(t.done||t.updated||0)<864e5))return'fertig';return'verfuegbar'}
export const currentTicket=r=>tickets().find(t=>t.role===r.id&&['umsetzung','test','qualitaet','fehler','freigabe'].includes(t.status))||tickets().find(t=>t.role===r.id&&isOpen(t));
export async function newTicket(o){const id=uid(),n=o.n||nextNo(),t={n,title:'',desc:'',dept:'',role:'',prio:2,status:'backlog',deps:[],files:[],accept:[],evidence:[],sprint:'',milestone:'',due:'',approval:false,created:now(),updated:now(),...o};t.history=[{at:now(),by:o.by||'CEO',text:'Angelegt als '+state(t.status).name}];await put('tickets',id,t);log('ticket',`N-${n} angelegt: ${t.title}`,{ticket:id,role:t.role});return id}
export async function move(id,status,by,text,extra={}){const t=S.tickets.get(id);if(!t)return;await patch('tickets',id,{status,updated:now(),history:[...(t.history||[]),{at:now(),by,text}],...extra});log('ticket',`N-${t.n} ${state(status).name}: ${text}`,{ticket:id,role:t.role})}
