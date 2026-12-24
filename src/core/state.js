// Persistent progress. Everything in S.d is plain JSON and saved to localStorage.
import {encode,decode} from './savefile.js';
const KEY='bordstein.save.',BAK='.bak',VERSION=1,MIN=6e4;
export const RANKS=[[0,'Straßenkind'],[2500,'Kleinganove'],[15e3,'Hehler'],[6e4,'Vollstrecker'],[2e5,'Drahtzieher'],[6e5,'Unterboss'],[1e6,'Millionär'],[3e6,'Multimillionär'],[1e7,'König von Port Varro']];
const OLDLOOK='{"sex":"m","Head":"casual","Body":"casual","Legs":"casual","Feet":"casual","colors":{}}';   // first outfit until December 2026: whoever never changed it gets the jacket
const fresh=()=>({v:VERSION,id:Math.random().toString(36).slice(2,10),cash:40,bank:0,earned:0,rep:0,time:8,day:1,health:100,armor:0,pos:null,
  look:{sex:'m',Head:'casual',Body:'adventurer',Legs:'casual',Feet:'casual',colors:{8:'#5b5a3c',9:'#cfc8b6'}},wardrobe:[],weapons:{fists:{ammo:-1}},weapon:'fists',
  cars:[],properties:[],businesses:{},missions:{done:[],active:null},heists:{},stats:{kills:0,stolen:0,driven:0,walked:0,arrests:0,deaths:0,heists:0,races:0},flags:{},settings:{quality:'auto',sfx:1,music:.7,sens:1,invertY:false,lefty:false,uiSize:1,textSize:1}});
export class State{
  constructor(bus){this.bus=bus;this.d=fresh();this.slot=0}
  // money: always go through these. why = short German text for the toast ('Mission', 'Raub', …)
  earn(n,why=''){n=Math.round(n);if(n<=0)return;const r=this.rank();this.d.cash+=n;this.d.earned+=n;this.bus.emit('money',{delta:n,why});if(this.rank()!==r)this.bus.emit('rank',{rank:this.rank()})}
  spend(n,why=''){n=Math.round(n);if(this.funds()<n)return false;const c=Math.min(this.d.cash,n);this.d.cash-=c;this.d.bank-=n-c;this.bus.emit('money',{delta:-n,why});return true}
  lose(n,why=''){n=Math.min(this.d.cash,Math.round(n));if(n>0){this.d.cash-=n;this.bus.emit('money',{delta:-n,why})}return n}
  funds(){return this.d.cash+this.d.bank}
  netWorth(){const p=this.d.properties.reduce((a,x)=>a+(x.price||0),0),b=Object.values(this.d.businesses).reduce((a,x)=>a+(x.price||0),0),c=this.d.cars.reduce((a,x)=>a+(x.price||0)*.6,0);const t=this.d.stocks||{},k=Object.keys(t.own||{}).reduce((a,i)=>a+(t.own[i]||0)*Math.max(1,(t.fair?.[i]||0)*(1+(t.imp?.[i]||0))),0);return this.funds()+p+b+c+k}
  rank(){const w=this.netWorth();let r=RANKS[0][1];for(const [m,n] of RANKS)if(w>=m)r=n;return r}
  has(slot=this.slot){return!!this.peek(slot)}
  _get(slot){try{return JSON.parse(localStorage.getItem(KEY+slot))}catch{return null}}
  /** the copy kept beside a slot: {at, d}; see _keep() */
  backup(slot=this.slot){try{const b=JSON.parse(localStorage.getItem(KEY+slot+BAK));return b&&b.d?b:null}catch{return null}}
  /** saved data of a slot; falls back to the copy when the slot itself is unreadable */
  peek(slot){try{if(localStorage.getItem(KEY+slot)==null)return null}catch{return null}return this._get(slot)||this.backup(slot)?.d||null}
  // Before a slot is overwritten the old content moves to the copy: at most every 15 minutes within one game, at once when another game takes the slot (then kept for a day)
  _keep(slot,id){const old=this._get(slot);if(!old)return;const b=this.backup(slot),age=b?Date.now()-b.at:0;if(!b||old.id!==id||(b.d.id===old.id?age>15*MIN:age>1440*MIN))try{localStorage.setItem(KEY+slot+BAK,JSON.stringify({at:Date.now(),d:old}))}catch{}}
  _put(slot,d){const t=JSON.stringify(d);this._keep(slot,d.id);try{localStorage.setItem(KEY+slot,t)}catch{localStorage.removeItem(KEY+slot+BAK);localStorage.setItem(KEY+slot,t)}}
  save(slot=this.slot){this.bus.emit('beforeSave',this.d);try{this._put(slot,this.d);this.bus.emit('saved',{slot});return true}catch{return false}}
  remove(slot){try{localStorage.removeItem(KEY+slot);localStorage.removeItem(KEY+slot+BAK)}catch{}}
  /** swap a slot with its copy, so this can be undone */
  restore(slot){const b=this.backup(slot),old=this._get(slot);if(!b)return false;try{localStorage.setItem(KEY+slot,JSON.stringify(b.d));if(old)localStorage.setItem(KEY+slot+BAK,JSON.stringify({at:Date.now(),d:old}));else localStorage.removeItem(KEY+slot+BAK);return true}catch{return false}}
  /** slot as text, and text back into checked data; put() writes such data into a slot */
  async exportSlot(slot){const d=this.peek(slot);return d?encode(d):null}
  readExport(text){return decode(text,VERSION)}
  put(slot,d){try{this._put(slot,d);return true}catch{return false}}
  load(slot=this.slot){try{const s=this.peek(slot);if(!s)return false;const f=fresh();if(JSON.stringify(s.look)===OLDLOOK)s.look=f.look;this.d={...f,...s,stats:{...f.stats,...s.stats},settings:{...f.settings,...s.settings},missions:{...f.missions,...s.missions}};this.slot=slot;this.bus.emit('loaded',this.d);return true}catch{return false}}
  reset(){const st=this.d.settings;this.d=fresh();this.d.settings=st;this.bus.emit('loaded',this.d)}
}
