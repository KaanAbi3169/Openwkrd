// Tuning workshop. Drive to the blue marker in front of a garage POI -> the real car (paint, mods, plate) stands on a turntable in a studio set.
// API: open(vehicle,building?) → Promise · active · apply(vehicle,mods) commit without UI · sell(vehicle) → amount
import {openPanel,Orbit} from './panel.js';
import * as E from './economy.js';
import {buildSet,carShadow,studioLight,Burst} from './set.js';
import {preview} from './empire.js';
import {MODELS,WHEELS,SPOILERS,LIVERIES,perf} from '../vehicles/models.js';
import {money,clamp} from '../core/util.js';
export const CLOSED=/^(police|policesuv|ambulance|firetruck|bus|taxi|boat|heli)$/;
const FIN={gloss:'Glanz',metal:'Metallic',matte:'Matt',pearl:'Perleffekt'},LV={engine:['Serienmotor','Chip & Luftfilter','Schmiedekolben','Rennmotor'],brakes:['Serienbremse','Gelochte Scheiben','Sechskolben','Keramik'],suspension:['Serienfahrwerk','Sportfedern','Gewindefahrwerk','Rennfahrwerk'],armor:['Kein Schutz','Türplatten','Karosseriepanzer','Vollpanzer']};
const NEON=['#ff2d55','#ff7a00','#ffd60a','#34ff6b','#19e3ff','#2f6bff','#b03bff','#ffffff'];
const t100=(()=>{const c=new Map();return(id,m)=>{const P=perf(id,m),k=id+P.a0.toFixed(3)+P.p.toFixed(1)+P.v.toFixed(2);let t=c.get(k);if(t)return t;let u=0;t=0;while(u<27.78&&t<60){u+=(Math.min(P.a0,P.p/Math.max(u,.1))-P.k*u*u-.1)*.02;t+=.02}if(t>=59)t=(MODELS[id]?.t100||12)*perf(id,{}).a0/P.a0;c.set(k,t);return t}})();
/** bars for a model + mods; b = mods after the change */
export function statBars(id,a,b=a){if(!perf||!id)return[];try{const A=perf(id,a||{}),B=perf(id,b||{}),r=(l,x,y,t)=>({label:l,a:x,b:y,text:t});return[r('Tempo',A.v/98,B.v/98,Math.round(B.v*3.6)+' km/h'),r('Antritt',2.8/t100(id,a||{}),2.8/t100(id,b||{}),t100(id,b||{}).toFixed(1).replace('.',',')+' s'),r('Bremsen',A.brake/1.75,B.brake/1.75),r('Grip',A.mu/1.45,B.mu/1.45),r('Panzerung',.08+(1-A.armor)*1.5,.08+(1-B.armor)*1.5)]}catch{return[]}}

export default function create(G){
  const safe=(f,v)=>{try{const r=f();return r===undefined?v:r}catch(e){console.warn('[garage]',e);return v}};
  const cam=new Orbit(G);let S=null;const ids=[],beams=[];
  const garages=()=>(G.city.pois.garage||[]).map(i=>G.city.buildings[i]);
  const spot=b=>G.empire?.kerb?.(b)||{x:b.door.x+Math.sin(b.door.yaw)*5,z:b.door.z+Math.cos(b.door.yaw)*5};
  const seen=()=>{const p=G.police;if(!p||!(p.stars>0))return false;if(p.hidden===false)return true;const q=G.player.pos;return (G.actors?.near?.(q.x,q.z,32,a=>a.kind==='cop'&&!a.dead)||[]).length>0};
  const isOwn=v=>!!v.carId;
  function open(v,b){if(S)return S.P.result;v=v||G.player.vehicle;if(!v)return Promise.resolve(null);
    if(CLOSED.test(v.model)||v.role==='supply'||v.testDrive){safe(()=>G.ui.toast('Den Wagen fasst hier keiner an.',{kind:'bad',icon:'car'}));return Promise.resolve(null)}
    if(seen()){safe(()=>G.ui.toast('Die Bullen schauen zu. Häng sie erst ab.',{kind:'bad',icon:'police'}));return Promise.resolve(null)}
    b=b||garages().sort((x,y)=>Math.hypot(x.door.x-v.pos.x,x.door.z-v.pos.z)-Math.hypot(y.door.x-v.pos.x,y.door.z-v.pos.z))[0];
    const disc=G.state.d.businesses?.werkstatt?.9:1,base=E.basePrice(G,v.model),price=(k,x)=>Math.round(E.modPrice(base,k,x)*disc);
    const was=G.paused;G.paused=true;for(const n of ['throttle','steer'])if(v.controls)v.controls[n]=0;
    const set=buildSet(G,'tuning',{title:b?.name||'Tuning'}),O=set.origin,burst=new Burst(G);G.scene.add(set.group);
    const info=G.vehicles.models?.[v.model]||{},name=info.name||v.model;const cur={...v.mods};cur.paint=v.paint||cur.paint;cur.finish=cur.finish||info.finish||'gloss';cur.plate=v.plate||cur.plate||'PV 1';
    const bike=info.kind==='bike';let w=null,sh=null,lift=0,liftTo=0,spin=0,key='',drawT=0,next=null,sel=null;
    const tabs=[['fix','Reparatur'],['paint','Lack'],!bike&&['livery','Folie'],!bike&&['wheels','Felgen'],['engine','Motor'],['brakes','Bremsen'],['suspension','Fahrwerk'],['armor','Panzerung'],!bike&&['spoiler','Spoiler'],!bike&&['neon','Neon'],!bike&&['tint','Scheiben'],['plate','Kennzeichen'],['sell','Verkaufen']].filter(Boolean).map(([id,label])=>({id,label}));
    const show=m=>{const k=JSON.stringify(m);if(k===key)return;key=k;const o=w;w=preview(G,v.model,m.paint,m,m.plate);if(!w){w=o;return}w.object.position.set(O.x,.07+lift,O.z);w.object.rotation.y=spin;G.scene.add(w.object);if(o)o.dispose()};
    const queue=m=>{next=m;if(drawT<=0){drawT=.09;show(next);next=null}};
    const P=openPanel(G,{title:b?.name||'Tuning',sub:name,tabs,tab:'fix',onTab:t=>{sel=null;queue(cur);tab(t)},onClose:()=>{cam.stop();const s=S;S=null;w?.dispose();sh.removeFromParent();sh.geometry.dispose();sh.material.dispose();burst.dispose();set.dispose();G.paused=was;if(s.gone){safe(()=>G.player.exitVehicle({instant:true}));safe(()=>G.vehicles.remove(v));if(b){const q=G.empire.side(b,0,2.4);safe(()=>G.player.teleport(q.x,q.z,q.yaw))}}else safe(()=>G.audio.play('door_car'))}});
    S={P,set,v,step(dt){if((drawT-=dt)<0&&next){drawT=.09;show(next);next=null}lift+=(liftTo-lift)*(1-Math.exp(-7*dt));spin+=dt*.12*(cam.idle>1.5?1:0);if(w){w.object.position.y=.07+lift;w.object.rotation.y=spin;w.raw?.update?.(dt)}sh.rotation.y=spin;sh.material.opacity=1-lift*.5;burst.step(dt);cam.apply(dt);studioLight(G,'tuning')}};
    show(cur);sh=carShadow(w?.hx||1,w?.hz||2.2);sh.position.set(O.x,.078,O.z);G.scene.add(sh);
    cam.start({t:{x:O.x,y:.7,z:O.z},yaw:.75,pitch:.17,dist:6.9,zoomIn:1.35,min:3.2,max:7.6,pMin:.02,pMax:.9,fov:44,floor:.3,limit:set.limit});cam.bind(P);
    const view=(yaw,pitch,dist,y=.7)=>{cam.yaw=yaw+spin;cam.pitch=pitch;cam.dist=dist;cam.t.y=y;cam.idle=0};
    /** pay → animation → keep */
    async function install(patch,cost,why,mode){if(cost>0&&!P.pay(cost,'Tuning'))return false;P.busy=true;const hz=w?.hz||2.2,hx=w?.hx||1;const at=(lx,ly,lz)=>{const c=Math.cos(spin),s=Math.sin(spin);return[O.x+lx*c+lz*s,ly,O.z-lx*s+lz*c]};const wait=t=>new Promise(r=>G.manual?r():setTimeout(r,t*1000));
      try{if(mode==='paint'){for(let i=0;i<3;i++){burst.fire(...at(hx*(i%2?1.2:-1.2),.8,(i-1)*hz*.7),{mist:true,color:patch.paint||cur.paint,spread:1.8,n:22});safe(()=>G.audio.play('swing',{rate:.5,vol:.5}));await wait(.24)}}
        else{const under=mode==='wheel'||mode==='under';if(under)liftTo=.55;await wait(under?.35:.05);for(let i=0;i<4;i++){burst.fire(...(under?at((i%2?1:-1)*hx*.95,.35+lift,(i<2?1:-1)*hz*.6):mode==='rear'?at((i%2?1:-1)*.5,.9,-hz*.92):at((i%2?1:-1)*.35,.85,hz*.8)),{n:17});safe(()=>G.audio.play(i%2?'pickup':'punch',{rate:1.6,vol:.5}));await wait(.18)}liftTo=0}}finally{P.busy=false}
      Object.assign(cur,patch);for(const k in cur)if(cur[k]==null)delete cur[k];apply(v,cur);queue({...cur});P.note(why||'Eingebaut.','ok');G.bus.emit('carTuned',{vehicle:v,patch});return true}
    const full=()=>P.ext(P.stats(statBars(v.model,cur,cur)));
    // option list: opts [{id,label,sub,patch,price,sw}]
    const ops={focus:null};
    const options=(opts,mode,isOn,{bars}={})=>{P.list(opts.map(o=>({id:o.id,label:o.label,sub:o.sub,swatch:o.sw?[o.sw]:null,price:isOn(o)?null:o.price,tag:isOn(o)?'verbaut':''})),i=>{if(!i)return;const o=opts.find(q=>q.id===i.id),on=isOn(o);sel=o;const m={...cur,...o.patch};queue(m);if(bars)P.ext(P.stats(statBars(v.model,cur,m)));else P.ext();P.actions({label:on?'Verbaut':'Einbauen',price:on?0:o.price,pri:true,dis:on,fn:async()=>{if(await install(o.patch,o.price,null,mode)){tab(P.cur,o.id);P.note('Eingebaut.','ok')}}})},ops.focus??opts.find(isOn)?.id??opts[0].id);ops.focus=null};
    // trading an old part in is worth 25 % of its price, never more than the new part costs
    const step=(k,i)=>i?Math.max(0,price(k,i)-Math.round(price(k,cur[k]|0)*.25)):0;
    const level=(k,mode)=>options(LV[k].map((l,i)=>({id:k+i,label:l,sub:i?`Stufe ${i}`:'Ab Werk',patch:{[k]:i},price:step(k,i)})),mode,o=>(cur[k]|0)===o.patch[k],{bars:true});
    const free=(list,k,mode,none)=>options([{id:k+'_0',label:none,sub:'Ab Werk',patch:{[k]:null},price:0},...Object.entries(list).map(([id,l])=>({id:k+id,label:l,patch:{[k]:id},price:price(k,id)}))],mode,o=>(cur[k]||null)===o.patch[k]);
    const T={
      fix(){view(.75,.17,6.9);const hp=Math.round(v.health??1000),c=Math.round(E.repairPrice(base,hp)*disc);P.text(P.kv('Zustand',Math.round(hp/10)+' %'),P.kv('Wert',money(isOwn(v)?E.sellValue(base,cur,hp):E.scrapValue(G.state.d,base,hp))),P.kv('Papiere',isOwn(v)?'in Ordnung':'keine'),...(disc<1?[P.kv('Chefrabatt','10 %')]:[]));full();P.actions({label:hp>=995?'Läuft wie neu':'Reparieren',price:hp>=995?0:c,pri:true,dis:hp>=995,fn:async()=>{if(!P.pay(c,'Reparatur'))return;safe(()=>G.vehicles.repair(v));v.health=Math.max(v.health||0,1000);await install({},0,'','engine');tab('fix');P.note('Beulen raus, Öl drin.','ok')}})},
      paint(){view(.95,.2,6.6);let col=cur.paint,fin=cur.finish,sec=cur.paint2||null,second=false;const draw=()=>{const cost=price('paint',1)+(fin!==cur.finish?price('finish',fin):0)+(sec!==(cur.paint2||null)?price('paint2',1):0),same=col===cur.paint&&fin===cur.finish&&sec===(cur.paint2||null);queue({...cur,paint:col,finish:fin,...(sec?{paint2:sec}:{})});
          P.actions({label:'Lackieren',price:same?0:cost,pri:true,dis:same,fn:async()=>{const hot=(G.police?.stars||0)>0;if(await install({paint:col,finish:fin,...(sec?{paint2:sec}:{})},cost,'','paint')){if(hot){safe(()=>G.police.clear());v.wantedLook=false;G.bus.emit('disguise',{by:'respray'})}tab('paint');P.note(hot?'Neue Farbe, neues Leben. Die Fahndung läuft ins Leere.':'Frisch lackiert.','ok')}}})};
        P.list([...Object.entries(FIN).map(([id,l])=>({id,label:l,sub:id==='gloss'?'Der Klassiker':'',price:id===cur.finish?null:price('finish',id),tag:id===cur.finish?'aktuell':''})),{id:'second',label:'Zweite Farbe',sub:'Für Folie und Anbauteile',price:price('paint2',1)}],i=>{if(!i)return;second=i.id==='second';if(!second)fin=i.id;P.ext(P.colors(second?(sec||info.paint2||'#16181c'):col,c=>{if(second)sec=c;else col=c;draw()}));draw()},fin)},
      livery(){view(1.35,.14,6.4);free(LIVERIES,'livery','paint','Keine Folie')},
      wheels(focus){view(1.45,.06,4.3,.45);let rim=cur.rimColor||'#c9ced4';const opts=[{id:'w0',label:'Serienfelge',sub:'Ab Werk',patch:{wheels:null},price:0},...Object.entries(WHEELS).filter(([k])=>k!==info.wheel).map(([k,l])=>({id:'w'+k,label:l,patch:{wheels:k},price:price('wheels',1)}))],isW=o=>(cur.wheels||null)===o.patch.wheels;
        const act=()=>{const o=sel,sameC=rim===(cur.rimColor||'#c9ced4'),cost=(isW(o)?0:o.price)+(sameC?0:price('rimColor',1)),patch={...o.patch,...(sameC?{}:{rimColor:rim})};queue({...cur,...patch});P.actions({label:isW(o)&&sameC?'Montiert':'Montieren',price:cost,pri:true,dis:isW(o)&&sameC,fn:async()=>{if(await install(patch,cost,'','wheel')){tab('wheels',o.id);P.note('Sitzt. Radmuttern nachziehen nicht vergessen.','ok')}}})};
        P.list(opts.map(o=>({id:o.id,label:o.label,sub:o.sub,price:isW(o)?null:o.price,tag:isW(o)?'montiert':''})),i=>{if(!i)return;sel=opts.find(o=>o.id===i.id);act()},focus||opts.find(isW)?.id||'w0');P.ext(P.colors(rim,c=>{rim=c;act()},['#c9ced4','#f4f4f2','#17181b','#5a5e64','#d9a514','#b3161d','#1f6fd6','#c46a2b']))},
      engine(){view(.35,.24,5.4,.75);const L=LV.engine.map((l,i)=>({id:'engine'+i,label:l,sub:i?`Stufe ${i}`:'Ab Werk',patch:{engine:i},price:step('engine',i)}));for(const [t,l,s] of [['turbo','Turbolader','Pfeift, schiebt, säuft'],['nitro','Lachgas','Kurzer Schub auf Knopfdruck']])L.push({id:t,label:l,sub:s,patch:{[t]:1},price:price(t,1),t});options(L,'engine',o=>o.t?!!cur[o.t]:(cur.engine|0)===o.patch.engine,{bars:true})},
      brakes(){view(1.45,.06,4.4,.45);level('brakes','wheel')},suspension(){view(1.5,.05,5.2,.5);level('suspension','under')},armor(){view(1.2,.2,6.4);level('armor','rear')},
      spoiler(){view(2.5,.28,5.6,.85);free(SPOILERS,'spoiler','rear','Kein Spoiler')},
      neon(){view(1.1,.1,6.2,.5);options([{id:'n0',label:'Kein Unterlicht',patch:{neon:null},price:0},...NEON.map((c,i)=>({id:'n'+c,label:['Rot','Orange','Gelb','Grün','Eisblau','Blau','Violett','Weiß'][i],sw:c,patch:{neon:c},price:price('neon',1)}))],'under',o=>(cur.neon||null)===o.patch.neon)},
      tint(){view(1.25,.2,5,.95);options([0,1,2,3].map(i=>({id:'t'+i,label:['Klarglas','Leicht getönt','Dunkel','Limo-Schwarz'][i],sub:i===3?'Fahrer kaum zu erkennen':'',patch:{tint:i||null},price:i?Math.round(price('tint',1)*(1+i*.5)):0})),'rear',o=>(+cur.tint||0)===(o.patch.tint||0))},
      plate(){view(Math.PI+.35,.12,4.2,.6);let txt=String(cur.plate);P.text('Höchstens acht Zeichen. Sauber gestanzt, steht in keiner Datei.');const act=()=>{const t=txt.toUpperCase().replace(/[^A-Z0-9ÄÖÜ -]/g,'').trim().slice(0,8),same=!t||t===cur.plate;queue({...cur,plate:t||cur.plate});P.actions({label:'Anschrauben',price:same?0:price('plate',1),pri:true,dis:same,fn:async()=>{if(await install({plate:t},price('plate',1),'','rear')){tab('plate');P.note('Neues Schild, neue Identität.','ok')}}})};P.ext(P.input(txt,8,t=>{txt=t;act()}));act()},
      sell(){view(.75,.17,6.9);const own=isOwn(v),hp=v.health??1000,n=own?value(v):E.scrapValue(G.state.d,base,hp);P.text(own?'Für Umbauten gibt es nur einen Bruchteil zurück.':'Keine Papiere, keine Fragen. Heiße Ware geht in Teilen weg, und jeder weitere Wagen am selben Tag bringt weniger.',P.kv('Neupreis',money(base)),P.kv('Zustand',Math.round(hp/10)+' %'),P.kv('Angebot',money(n)));P.actions({label:own?'Verkaufen':'Ausschlachten',pri:true,fn:async()=>{if(!await P.confirm(own?'Wagen verkaufen?':'Wagen ausschlachten?',`${name} geht für ${money(n)} weg.`,'Weg damit'))return;S.gone=true;payout(v,n);P.close('sold')}})}};
    function tab(t,focus){ops.focus=focus??null;P.ext();T[t](focus)}
    P.tab('fix');return P.result}
  /** offer for a car from the player's garage; one that was stolen first never gets paper value */
  function value(v){const d=E.ensure(G.state.d),c=d.cars.find(q=>q.id===v.carId),base=E.basePrice(G,v.model);return c&&!c.stolen?E.sellValue(base,v.mods,v.health??1000):E.scrapValue(d,base,v.health??1000)}
  function apply(v,m){v.mods={...m};if(m.plate)v.plate=m.plate;safe(()=>G.vehicles.applyMods(v,v.mods));safe(()=>G.empire?.sync?.(v))}
  function payout(v,n){const d=E.ensure(G.state.d),c=v.carId&&d.cars.find(q=>q.id===v.carId);if(c&&!c.stolen)E.gain(G,n,c.price||n,'Autoverkauf');else{G.state.earn(n,'Ausgeschlachtet');E.noteScrap(d);G.bus.emit('carScrapped',{model:v.model,n})}if(c)G.empire.dropCar(c.id);safe(()=>G.audio.play('cash'))}
  /** Sell without UI (missions, tests). Removes the vehicle. */
  function sell(v){const n=value(v);payout(v,n);if(G.player.vehicle===v)safe(()=>G.player.exitVehicle({instant:true}));safe(()=>G.vehicles.remove(v));return n}
  return{open,apply,sell,value,get active(){return!!S},get _s(){return S},
    init(){for(const b of garages()){const k=spot(b);ids.push(G.interact.add({x:k.x,z:k.z,r:6.5,vehicle:true,label:'Tuning · '+b.name,when:()=>!!G.player.vehicle&&Math.abs(G.player.vehicle.speed||0)<5&&!CLOSED.test(G.player.vehicle.model),fn:()=>open(G.player.vehicle,b)}));const m=safe(()=>G.fx.marker({x:k.x,y:G.collision.groundAt(k.x,k.z),z:k.z},{color:'#19c8ff',r:2}));if(m)beams.push(m)}},
    always(dt){if(S)S.step(Math.min(dt||1/60,.05))}}}
