// showroom and home garage. usage: node qa/set-rooms.mjs prefix [tier] [port]
import {launch} from './lib.mjs';const [pre='r',tier='3',port]=process.argv.slice(2),P=port==='port';
const g=await launch({w:P?390:1100,h:P?844:560,q:'off=traffic,peds,police&tier='+tier});
try{await g.ev(async()=>{const G=__G;const {loadShop}=await import('./src/shops/studio.js');await loadShop(G);G.state.d.cash=5e6;const b=G.city.buildings[G.city.pois.cardealer[0]];G.player.teleport(b.door.x,b.door.z,0);G.shops.open('cardealer',b)});
await g.sim(1.5);await g.shot(`qa/out/${pre}-show.png`);await g.ev(()=>{[...document.querySelectorAll('.bs-tabs button')].find(b=>/Luxus/.test(b.textContent))?.click()});await g.sim(1.5);await g.shot(`qa/out/${pre}-show2.png`);
await g.ev(()=>document.querySelector('.bs-x').click());await g.sim(1);
await g.ev(()=>{const G=__G,E=G.empire,h=E.props.find(p=>/pent|villa|loft/i.test(p.id+p.name))||E.props.at(-1);window.__h=h.id;const d=G.state.d;(d.homes||(d.homes=[])).includes(h.id)||d.homes.push(h.id);for(const [m,c] of [['sport','#c81d25'],['suv','#1b2430'],['muscle','#e07b12'],['roadster','#f0ede4']])d.cars.push({id:'q'+m,model:m,paint:c,mods:{paint:c},plate:'PV 1',home:h.id,health:1000,price:1});E.openGarage(h.id)});
await g.sim(1.5);await g.shot(`qa/out/${pre}-home.png`);console.log(await g.ev(()=>[__h,!!__G.studio]),await g.stats(),await g.errors(),g.logs.filter(l=>!/404/.test(l)).slice(0,6))}finally{await g.close()}
