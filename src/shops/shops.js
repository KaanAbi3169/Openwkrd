// Shops front door. open(kind,building) → Promise (resolves when the screen closes).
// kinds: clothing wardrobe barber jewelry gunshop burger kiosk cafe restaurant bar club casino casino_small hotel gym pawnshop bank atm hospital taxi cardealer estate garage home
// Also: giveLoot(id,n) · hasTool(id)/useTool(id) (lockpick jammer drill bag) · respect() 0-100 · drunk(0..1) · taxi() · wear(look) commit a look
// Bus out: clothesChanged {look} · disguise {by} · foodBought · weaponBought · toolBought · carBought · trained · taxiRide · lootAdded {id,n}
import * as E from './economy.js';
import {createGoods} from './goods.js';
import {createClothes} from './clothes.js';
import {Orbit} from './panel.js';
import {clamp} from '../core/util.js';
export default function create(G){
  const D=()=>E.ensure(G.state.d),safe=(f,v)=>{try{const r=f();return r===undefined?v:r}catch(e){console.warn('[shops]',e);return v}};
  let level=0,busy=null,open_=null;
  /* ---- live camera on the real player ---- */
  const cam=new Orbit(G),FR={body:[.98,3.5],top:[1.32,1.9],head:[1.66,1.05],legs:[.62,2],feet:[.2,1.35]};
  const stage={cam,on(P,mode='body'){const p=G.player;if(p.vehicle)return;let best=p.yaw,bd=-1;for(let i=0;i<16;i++){const a=p.yaw+i*Math.PI/8,r=G.collision.raycast(p.pos.x,p.pos.y+1.25,p.pos.z,Math.sin(a),0,Math.cos(a),4);const d=(r?r.t:4)-(i===0?-.3:i===1||i===15?-.15:0);if(d>bd+.05){bd=d;best=a}}
      stage.yaw=best;p.yaw=best;safe(()=>p.face(best));const [h,d]=FR[mode];cam.start({t:{x:p.pos.x,y:p.pos.y+h,z:p.pos.z},yaw:best+.38,pitch:.05,dist:d*(innerHeight>innerWidth?1.35:1),zoomIn:1.35,min:.7,max:4.6,pMin:-.18,pMax:.7,fov:38,floor:p.pos.y+.12,limit(c,m){const cp=Math.cos(c.pitch),r=G.collision.raycast(c.x,c.y,c.z,Math.sin(c.yaw)*cp,Math.sin(c.pitch),Math.cos(c.yaw)*cp,m+.2);return r?Math.max(.62,Math.min(m,r.t-.2)):m}});cam.bind(P);stage.mode=mode},
    focus(mode,back){if(!cam.on)return;const p=G.player,[h,d]=FR[mode];stage.mode=mode;cam.t.y=p.pos.y+h;cam.dist=d*(innerHeight>innerWidth?1.35:1);cam.yaw=stage.yaw+(back?Math.PI-.5:.38);cam.pitch=mode==='feet'?.28:.05},
    off(){cam.stop();safe(()=>G.camera?.snap?.())}};
  /* ---- respect: clothes + jewellery + homes ---- */
  const respect=()=>E.respect(D(),clothes.wornItems());
  /* ---- being drunk ---- */
  const drunk=n=>{level=clamp(level+n)};
  const H={respect,drunk,drunkLevel:()=>level,stage};
  const goods=createGoods(G,H),clothes=createClothes(G,H),T=goods.T;
  const MAP={clothing:b=>clothes.store(b),wardrobe:b=>clothes.wardrobe(b),barber:b=>clothes.barber(b),jewelry:b=>T.jewelry(b),gunshop:b=>T.guns(b),gym:b=>T.gym(b),pawnshop:b=>T.pawn(b),bank:b=>T.bank(b),atm:()=>T.atm(),hospital:b=>T.hospital(b),taxi:()=>T.taxi(),cardealer:b=>T.cardealer(b),estate:b=>T.estate(b),hotel:b=>T.hotel(b),garage:()=>G.garage.open(),home:b=>clothes.wardrobe(b)};
  for(const k of ['burger','kiosk','cafe','restaurant','bar','club','casino','casino_small'])MAP[k]=b=>T.food(b,k);
  const ALIAS={guns:'gunshop',food:'burger',pawn:'pawnshop',jewellery:'jewelry',dealer:'cardealer',cars:'cardealer',clothes:'clothing',hair:'barber',doctor:'hospital',home_start:'home',villa:'home',penthouse:'home'};
  function open(kind,b){kind=ALIAS[kind]||kind;if(busy)return busy;const f=MAP[kind];if(!f){console.warn('[shops] unknown kind',kind);return Promise.resolve(null)}if(G.player.dead)return Promise.resolve(null);D();goods.fit();b=b||G.interiors?.current?.building||null;open_=kind;
    return busy=Promise.resolve(safe(()=>f(b),null)).finally(()=>{busy=null;open_=null;G.bus.emit('shopClosed',{kind})})}

  /* ---- loot + tools ---- */
  const giveLoot=(id,n=1)=>{if(!E.LOOT[id])return false;const d=D();d.loot[id]=(d.loot[id]||0)+n;G.bus.emit('lootAdded',{id,n});return true};
  const hasTool=id=>(D().inventory[id]||0)>0,useTool=id=>{const d=D();if(!hasTool(id))return false;if(id==='drill'||id==='bag')return true;if(--d.inventory[id]<=0)delete d.inventory[id];return true};
  G.bus.on('enterVehicle',({vehicle:v}={})=>{if(!v||v._gb||v.owner==='player'||v.carId||v.missionCar||v.stolenBy!=='player')return;v._gb=1;if(Math.random()>.3)return;const p=E.basePrice(G,v.model),pool=p>6e4?['watch','laptop','necklace','sunnies']:p>2e4?['phone','camera','sunnies','ring']:['radio','phone','radio','sunnies'],id=pool[Math.random()*pool.length|0];giveLoot(id);safe(()=>G.ui.toast(`Handschuhfach: ${E.LOOT[id][0]}`,{kind:'good',icon:'hand'}))});

  /* ---- counters: kits usually add their own interaction; add one where they did not ---- */
  let ids=[];const drop=()=>{ids.forEach(i=>G.interact.remove(i));ids=[]};
  const LABEL={bank:'Schalter',gym:'Training',barber:'Platz nehmen',hospital:'Anmeldung',hotel:'Empfang',cardealer:'Verkaufsberater',estate:'Beratung',pawnshop:'Versetzen',burger:'Bestellen',bar:'Bestellen',club:'Bar',cafe:'Bestellen',restaurant:'Bestellen'};
  G.bus.on('interiorEnter',e=>{drop();const b=e?.building,k=e?.kind||b?.kind,q=e?.points||{};if(!b||!MAP[k]||k==='garage')return;const p=q.counter||q.register||(Array.isArray(q.teller)?q.teller[0]:q.teller)||q.bar||q.desk;if(!p)return;
    for(const o of G.interact.list.values())if(Math.hypot(o.x-p.x,o.z-p.z)<4&&Math.abs((o.y??p.y)-p.y)<2&&!/verlassen|raus|aufzug|kasse|überfall|raub/i.test(typeof o.label==='string'?o.label:''))return;
    ids.push(G.interact.add({x:p.x,y:p.y,z:p.z,r:2.1,label:`${LABEL[k]||'Einkaufen'} · ${b.name||''}`,fn:()=>open(k,b)}))});
  G.bus.on('interiorExit',drop);
  G.bus.on('playerRespawn',()=>{level=0});

  const M={open,giveLoot,hasTool,useTool,respect,drunk,taxi:()=>open('taxi'),wear:clothes.commit,clothes,goods,stage,E,fit:goods.fit,get drunkLevel(){return level},get current(){return open_},
    init(){D();clothes.init();goods.applyAttach();goods.fit()},
    onStart(){level=0;D();clothes.starter();goods.applyAttach();goods.fit()},
    update(dt){goods.update(dt);if(level>0){level=Math.max(0,level-dt/95);const L=level,t=G.time;if(!G.interiors?.current||L>.4)G.input.addLook(Math.sin(t*.83)*L*.011,Math.sin(t*1.31)*L*.004);const v=G.player.vehicle;if(v&&v.controls&&v.driver===G.player)v.controls.steer=clamp(v.controls.steer+Math.sin(t*1.7)*L*.35,-1,1);safe(()=>G.player.model.setLoco({drunk:L}));if(level===0)safe(()=>G.player.model.setLoco({drunk:0}))}},
    always(dt){if(cam.on)cam.apply(dt);else if(level>.15&&!G.paused){const t=G.time,c=G.camera3;c.rotateZ(Math.sin(t*1.1)*level*.07);c.rotateX(Math.sin(t*.77)*level*.02)}goods.step(dt);goods.always(dt)}};
  G.bus.on('loaded',()=>{if(G.ready){D();goods.applyAttach();goods.fit()}});
  return M}
