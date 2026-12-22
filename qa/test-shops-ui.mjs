// Screenshots of every shop screen. usage: node qa/test-shops-ui.mjs [land|port] [kind,kind]
import {launch} from './lib.mjs';
const port=process.argv[2]==='port',K=(process.argv[3]||'clothing,wardrobe,barber,gunshop,kiosk,bar,gym,pawnshop').split(',');
const g=await launch({w:port?390:844,h:port?844:390,q:'off=traffic,peds,police'});
try{await g.ev(()=>{const G=__G;G.state.d.cash=5e5;for(const id of ['phone','ring','gold'])G.shops.giveLoot(id,2);G.state.d.weapons.pistol={ammo:20};
  for(const b of ['clothing','barber','gunshop'])0});
for(const k of K){const [kind,poi,tab,idx]=k.split(':');
  const r=await g.ev(([kind,poi,tab,idx])=>{const G=__G;let b=null;const l=G.city.pois[poi||kind]||[];if(l.length)b=G.city.buildings[l[+idx||0]];window.__r=0;let p;if(kind==='tuning'){const c=G.empire.addCar({model:'sport',paint:'#1f6fd6',mods:{},price:0});return'n/a'}
    p=kind==='empire'?G.empire.open(tab||undefined):G.shops.open(kind,b);Promise.resolve(p).then(v=>window.__r=1);const t=tab&&kind!=='empire'&&document.querySelector(`.bs-tabs button[data-id="${tab}"]`);t&&t.click();return !!document.querySelector('.bs')},[kind,poi,tab,idx]);
  await g.sim(.8);await g.shot(`qa/out/shop-${port?'p':'l'}-${kind}${tab?'-'+tab:''}.png`);
  await g.ev(()=>{const x=document.querySelector('.bs-x');x&&x.click()});await g.sim(.1);
  console.log(k,r,await g.ev(()=>[!!document.querySelector('.bs'),__G.input.locked,__G.paused]));}
console.log(await g.errors(),g.logs.filter(l=>!/404/.test(l)).slice(0,12))}finally{await g.close()}
