// Property + business empire: homes with garages, companies with income, incidents, supply runs, stock market, net-worth dashboard.
// API: open(tab) · owns(propId) · props/biz (resolved, with .b = building) · homeOf(building) · addCar({model,paint,mods,plate,price,stolen,home})→entry|null · slots()
//      store(vehicle,propId) · take(carId,propId) · dropCar(id) · openGarage(propId) · sleep(propId) · supply(bizId) · advance(hours)
// Bus in:  businessRestock {id,amount}      Bus out: empireDelivery {id,phase:'start|picked|done|fail',from,to} · propertyBought {id} · businessBought {id} · businessEvent {type,id,n}
import {openPanel,Orbit} from './panel.js';
import * as E from './economy.js';
import {buildSet,carShadow,studioLight} from './set.js';
import {money,clamp,guarded} from '../core/util.js';
export default function create(G){
  const T=G.THREE,B=G.city.buildings,D=()=>E.ensure(G.state.d),safe=guarded('empire');
  const toast=(t,kind='info',icon)=>safe(()=>G.ui.toast(t,{kind,icon}));
  /* ---- resolve buildings ---- */
  const used=new Set();
  const find=o=>{if(o.poi)return B[(G.city.pois[o.poi]||[])[o.i||0]];const pk=(G.city.areas||[]).find(a=>a.kind==='park'||a.type==='park'),nb=o.near==='park'?(pk?{door:{x:(G.city.XS[pk.i0]+G.city.XS[pk.i1+1])/2,z:(G.city.ZS[pk.j0]+G.city.ZS[pk.j1+1])/2}}:B[0]):B[(G.city.pois[o.near[0]]||[])[o.near[1]]]||B[0],at=[nb.door.x,nb.door.z];let best=null,bd=1e9;for(const k of [o.kind,o.alt]){if(!k||best)continue;for(const b of B){if(b.poi||used.has(b.id)||b.kind!==k||b.district!==o.district)continue;const d=Math.hypot(b.door.x-at[0],b.door.z-at[1]);if(d<bd){bd=d;best=b}}}
    if(!best)for(const b of B){if(b.poi||used.has(b.id)||b.district!==o.district)continue;const d=Math.hypot(b.door.x-at[0],b.door.z-at[1]);if(d<bd){bd=d;best=b}}return best};
  const mk=o=>{const b=find(o);if(b)used.add(b.id);return{...o,b}};
  const props=E.PROPS.map(mk),biz=E.BIZ.map(mk);
  const own=id=>D().properties.some(p=>p.id===id),pdef=id=>props.find(p=>p.id===id);
  const side=(b,r,f)=>{const s=Math.sin(b.door.yaw),c=Math.cos(b.door.yaw);return{x:b.door.x-c*r+s*f,z:b.door.z+s*r+c*f,y:b.door.y,yaw:b.door.yaw}};   // r metres to the right when facing out
  const signAt=b=>side(b,Math.min(b.w/2-.8,3.1),1.3);
  /** nearest street, bridges excluded */
  function edgeAt(x,z){let b=null,d=1e9,t=0;for(const e of G.city.core.edges){if(e.bridge)continue;const A=G.city.nodes[e.a],C=G.city.nodes[e.b],u=clamp(((x-A.x)*(C.x-A.x)+(z-A.z)*(C.z-A.z))/(e.len*e.len)),q=Math.hypot(A.x+(C.x-A.x)*u-x,A.z+(C.z-A.z)*u-z);if(q<d){d=q;b=e;t=u*e.len}}return{edge:b,t}}
  /** stopping place on the road in front of a building */
  function kerb(b,off=0){const p=side(b,0,6),q=edgeAt(p.x,p.z),e=q.edge,A=G.city.nodes[e.a],t=clamp(q.t+off,Math.min(13,e.len/2),Math.max(e.len-13,e.len/2)),o=e.w/2-1.3,sd=e.axis==='x'?(p.z>A.z?1:-1):(p.x>A.x?1:-1);return e.axis==='x'?{x:A.x+t,z:A.z+sd*o,yaw:sd>0?Math.PI/2:-Math.PI/2}:{x:A.x+sd*o,z:A.z+t,yaw:sd>0?Math.PI:0}}
  function freeKerb(b){for(const o of [0,7,-7,13,-13,19,-19]){const k=kerb(b,o);if(!(G.vehicles.near?.(k.x,k.z,4.4)||[]).some(v=>v.persistent||v.occupants?.[0]===G.player)){for(const v of G.vehicles.near?.(k.x,k.z,4.4)||[])safe(()=>G.vehicles.remove(v));return k}}return kerb(b)}

  /* ---- signs in front of everything that can be bought (1 draw call) ---- */
  const cv=document.createElement('canvas');cv.width=256;cv.height=192;{const g=cv.getContext('2d');g.fillStyle='#8d2f22';g.fillRect(0,0,256,192);g.fillStyle='#f6efe0';g.fillRect(8,8,240,176);g.fillStyle='#8d2f22';g.fillRect(8,8,240,52);g.textAlign='center';g.fillStyle='#f6efe0';g.font='700 27px Impact,"Arial Narrow",sans-serif';g.fillText('IMMOBILIEN STERNBERG',128,44,220);g.fillStyle='#1b1c20';g.font='900 74px Impact,"Arial Narrow",sans-serif';g.fillText('ZU',128,118);g.fillText('HABEN',128,178,210)}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const sg=new T.BufferGeometry(),pos=[],uv=[],nor=[],idx=[];const quad=(p,n,u)=>{const b=pos.length/3;for(const q of p)pos.push(...q);for(let i=0;i<4;i++)nor.push(...n);for(const q of u)uv.push(...q);idx.push(b,b+1,b+2,b,b+2,b+3)};
  const bx=(x,y,z,w,h,d)=>{const X=x-w/2,x1=x+w/2,y1=y+h,Z=z-d/2,z1=z+d/2,u=[[.1,.95],[.1,.95],[.1,.95],[.1,.95]];quad([[X,y,z1],[x1,y,z1],[x1,y1,z1],[X,y1,z1]],[0,0,1],u);quad([[x1,y,Z],[X,y,Z],[X,y1,Z],[x1,y1,Z]],[0,0,-1],u);quad([[x1,y,z1],[x1,y,Z],[x1,y1,Z],[x1,y1,z1]],[1,0,0],u);quad([[X,y,Z],[X,y,z1],[X,y1,z1],[X,y1,Z]],[-1,0,0],u);quad([[X,y1,z1],[x1,y1,z1],[x1,y1,Z],[X,y1,Z]],[0,1,0],u)};
  bx(-.5,0,0,.07,1.95,.07);bx(.5,0,0,.07,1.95,.07);for(const s of [1,-1])quad([[-.62*s,.95,.05*s],[.62*s,.95,.05*s],[.62*s,1.87,.05*s],[-.62*s,1.87,.05*s]],[0,0,s],[[0,0],[1,0],[1,1],[0,1]]);
  sg.setAttribute('position',new T.Float32BufferAttribute(pos,3));sg.setAttribute('normal',new T.Float32BufferAttribute(nor,3));sg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sg.setIndex(idx);
  const signs=new T.InstancedMesh(sg,new T.MeshLambertMaterial({map:tex}),props.length+biz.length);signs.frustumCulled=false;signs.count=0;signs.castShadow=true;G.scene.add(signs);
  let ids=[],blips=[],beams=[];
  function refresh(){const d=D(),M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1);let n=0;ids.forEach(i=>G.interact.remove(i));ids=[];for(const i of blips)safe(()=>G.ui.removeMarker(i));blips=[];for(const m of beams)safe(()=>m?.remove?.());beams=[];
    const blip=(b,o)=>{const i=safe(()=>G.ui.marker({x:b.door.x,y:b.door.y,z:b.door.z,world:false,...o}));if(i!=null)blips.push(i)};
    for(const p of props){if(!p.b)continue;const s=signAt(p.b);if(!own(p.id)){M.compose(new T.Vector3(s.x,p.b.door.y-.02,s.z),q.setFromAxisAngle(up,s.yaw),one);signs.setMatrixAt(n++,M);ids.push(G.interact.add({x:s.x+Math.sin(s.yaw)*.8,y:s.y,z:s.z+Math.cos(s.yaw)*.8,r:1.9,label:`${p.name} · ${money(p.price)}`,fn:()=>offer('prop',p.id)}));blip(p.b,{blip:'sale',color:'#9aa0a8',label:p.name+' (zu haben)',minor:true})}
      else{const k=kerb(p.b);ids.push(G.interact.add({x:s.x,y:s.y,z:s.z,r:1.9,label:'Garage · '+p.name,fn:()=>openGarage(p.id)}));ids.push(G.interact.add({x:k.x,z:k.z,r:6.5,vehicle:true,label:'Wagen einparken',when:()=>!!G.player.vehicle&&Math.abs(G.player.vehicle.speed||0)<5&&!G.missions?.active,fn:()=>store(G.player.vehicle,p.id)}));const bm=safe(()=>G.fx.marker({x:k.x,y:G.collision.groundAt(k.x,k.z),z:k.z},{color:'#2f8cff',r:1.7}));if(bm&&bm.remove)beams.push(bm);blip(p.b,{blip:'home',color:'#34c759',label:p.name})}}
    for(const z of biz){if(!z.b)continue;const s=side(z.b,-Math.min(z.b.w/2-.8,3.1),1.3);const o=d.businesses[z.id];if(!o){M.compose(new T.Vector3(s.x,z.b.door.y-.02,s.z),q.setFromAxisAngle(up,s.yaw),one);signs.setMatrixAt(n++,M);blip(z.b,{blip:'sale',color:'#9aa0a8',label:z.name+' (zu haben)',minor:true})}else blip(z.b,{blip:'business',color:'#ffb21a',label:z.name});
      ids.push(G.interact.add({x:s.x+Math.sin(s.yaw)*.8,y:s.y,z:s.z+Math.cos(s.yaw)*.8,r:1.9,label:()=>{const c=G.state.d.businesses[z.id];return c?(c.till>=1?`Abkassieren · ${money(c.till)}`:'Verwalten · '+z.name):`${z.name} · ${money(z.price)}`},fn:()=>{const c=G.state.d.businesses[z.id];if(!c)return offer('biz',z.id);if(c.till>=1)collect(z.id);else manage(z.id)}}))}
    signs.count=n;signs.instanceMatrix.needsUpdate=true}

  /* ---- buying ---- */
  const cam=new Orbit(G);
  function offer(kind,id){const o=kind==='prop'?pdef(id):biz.find(z=>z.id===id),b=o.b,P=openPanel(G,{title:o.name,sub:kind==='prop'?'Immobilien Sternberg':'Firma zu verkaufen',onClose:()=>cam.stop()});
    const h=Math.min(b.h,16);cam.start({t:{x:b.door.x,y:b.door.y+h*.42,z:b.door.z},yaw:b.door.yaw+.45,pitch:.12,dist:clamp(h*1.7,13,24),min:9,max:30,pMin:-.02,pMax:.8,fov:48,spin:0,floor:b.door.y+.7});cam.bind(P);P.orbit=cam;details(P,kind,o);return P.result}
  function details(P,kind,o){if(kind==='prop'){const x=P.text(o.desc);x.append(P.kv('Garagenplätze',o.slots),P.kv('Bett & Speichern','ja'),P.kv('Kleiderschrank','ja'),P.kv('Respekt','+'+Math.round(Math.log10(1+o.price/5e3)*5)),P.kv('Dein Geld',money(G.state.funds())))}
    else{const s=E.newBiz(o),x=P.text(o.desc);x.append(P.kv('Gewinn pro Tag (24 Min.)',money(E.perDay(o,s))),P.kv('Löhne',money(o.wage)+' je Kraft'),P.kv('Lager reicht',o.days+' Tage'),P.kv('Risiko',o.risk<.65?'gering':o.risk<1?'mittel':'hoch'));if(o.perk)x.append(P.kv('Vorteil',o.perk))}
    P.actions({label:'Kaufen',price:o.price,pri:true,dis:G.state.funds()<o.price,fn:()=>{if(!P.pay(o.price,o.name))return;if(kind==='prop')ownProp(o.id);else ownBiz(o.id);P.close(true)}});if(G.state.funds()<o.price)P.note(`Dir fehlen ${money(o.price-G.state.funds())}.`)}
  function ownProp(id){const o=pdef(id),d=D();if(own(id))return;d.properties.push({id,price:o.price});d.home=id;refresh();safe(()=>G.ui.banner(o.name,'Gehört jetzt dir.','pass'));G.bus.emit('propertyBought',{id});G.state.save()}
  function ownBiz(id){const o=E.bizDef(id),d=D();if(d.businesses[id])return;d.businesses[id]=E.newBiz(o);refresh();safe(()=>G.ui.banner(o.name,'Neuer Chef, gleicher Dreck.','pass'));G.bus.emit('businessBought',{id});G.state.save()}
  function collect(id){const s=D().businesses[id];if(!s||s.till<1)return 0;const n=Math.floor(s.till);s.till-=n;G.state.earn(n,E.bizDef(id).name);safe(()=>G.audio.play('cash'));safe(()=>G.fx.money(G.player.pos));if(s.stock<.15)toast(`${E.bizDef(id).name}: Lager fast leer.`,'warn');return n}

  /* ---- management panel for one business ---- */
  function manage(id,P0){const o=E.bizDef(id);const P=P0||openPanel(G,{full:true,title:o.name,sub:'Firma'});
    const draw=()=>{const d=D(),s=d.businesses[id],ev=d.events.find(e=>e.id===id);const x=P.text();x.append(P.kv('Kasse',`${money(s.till)} / ${money(E.tillCap(o,s))}`),P.kv('Gewinn pro Tag',s.closed>0?`geschlossen (${Math.ceil(s.closed)} Std.)`:money(E.perDay(o,s))),P.kv('Lager',Math.round(s.stock*100)+' %'),P.kv('Personal',`${s.staff} / 4`),P.kv('Ausbau',`Stufe ${s.level} / 3`),P.kv('Insgesamt verdient',money(s.total)));
      if(ev)x.append(P.kv(ev.type==='raid'?'Razzia':'Schutzgeld',money(ev.n)+` · noch ${Math.max(1,Math.ceil(ev.until-d.econH))} Std.`));
      const rows=[];const near=here(id);const rs=E.stockPrice(o,s);
      rows.push({id:'till',label:'Kasse abholen',sub:near?'Bar auf die Hand':'Nur vor Ort',price:Math.floor(s.till),dis:!near||s.till<1});
      rows.push({id:'stock',label:'Lager auffüllen lassen',sub:'Großhändler, sofort',price:rs,dis:rs<1});rows.push({id:'run',label:'Ware selbst holen',sub:'Lieferwagen vom Hafen, kostet nur Sprit',price:'gratis',dis:s.stock>.9||!!run});
      if(s.level<3)rows.push({id:'up',label:`Ausbau auf Stufe ${s.level+1}`,sub:'+28 % Einnahmen',price:E.upPrice(o,s.level)});if(s.staff<4)rows.push({id:'hire',label:'Kraft einstellen',sub:`+14 % Einnahmen, ${money(o.wage)} Lohn pro Tag`,price:E.hirePrice(o)});if(s.staff>0)rows.push({id:'fire',label:'Kraft entlassen',sub:'Ohne Personal läuft der Laden auf Sparflamme'});
      if(ev)rows.unshift({id:'pay',label:ev.type==='raid'?'Bußgeld zahlen':'Schutzgeld zahlen',sub:ev.type==='raid'?'Sonst zwei Tage dicht':'Oder fahr hin und klär das selbst',price:ev.n});
      rows.push({id:'sell',label:'Firma verkaufen',sub:'60 % des investierten Geldes',price:Math.round(s.price*.6)});
      const keep=P.sel()?.id;P.list(rows,i=>{if(!i)return;P.actions({label:{till:'Abholen',stock:'Auffüllen',run:'Tour starten',up:'Ausbauen',hire:'Einstellen',fire:'Entlassen',pay:'Zahlen',sell:'Verkaufen'}[i.id],pri:true,dis:i.dis,price:typeof i.price==='number'&&!['till','sell'].includes(i.id)?i.price:0,fn:()=>act(i)})},rows.some(r=>r.id===keep)?keep:rows[0].id);P.root.querySelector('.bs-list').prepend(x)};
    const act=async i=>{const d=D(),s=d.businesses[id];
      if(i.id==='till')collect(id);else if(i.id==='stock'){if(!P.pay(i.price,'Ware'))return;s.stock=1}else if(i.id==='run'){await P.close();supply(id);return}
      else if(i.id==='up'){if(!P.pay(i.price,'Ausbau'))return;s.level++;s.price+=i.price}else if(i.id==='hire'){if(!P.pay(i.price,'Personal'))return;s.staff++}else if(i.id==='fire')s.staff--;
      else if(i.id==='pay'){if(!P.pay(i.price,'Firma'))return;settle(id)}
      else if(i.id==='sell'){if(!await P.confirm('Wirklich verkaufen?',`${o.name} geht für ${money(i.price)} weg. Die Kasse gibt es obendrauf.`,'Verkaufen'))return;const n=Math.floor(s.till);delete d.businesses[id];d.events=d.events.filter(e=>e.id!==id);E.gain(G,i.price,s.price,'Verkauf');if(n)G.state.earn(n,o.name);refresh();P.close();return}
      draw()};draw();return P.result}
  const here=id=>{const b=biz.find(z=>z.id===id)?.b;if(!b)return false;const c=G.interiors?.current;return (c&&(c.building||c)?.id===b.id)||Math.hypot(b.door.x-G.player.pos.x,b.door.z-G.player.pos.z)<14};

  /* ---- incidents ---- */
  const settle=(id,safeH=30)=>{const d=D();d.events=d.events.filter(e=>e.id!==id);const s=d.businesses[id];if(s)s.safe=safeH};
  function fire(ev){const d=D(),o=E.bizDef(ev.id);d.events.push(ev);G.bus.emit('businessEvent',ev);toast(ev.type==='raid'?`Razzia in «${o.name}». Bußgeld ${money(ev.n)}, sonst machen sie den Laden dicht.`:`«${o.name}» soll Schutzgeld zahlen: ${money(ev.n)}. Zahl, oder fahr hin.`,'warn','business')}
  let fight=null;
  function incidents(){const d=D();for(const e of [...d.events]){if(e.until>d.econH)continue;const s=d.businesses[e.id],o=E.bizDef(e.id);if(!s){settle(e.id);continue}if(fight&&fight.id===e.id)continue;const lost=Math.round(s.till*(e.type==='raid'?.3:.8));s.till-=lost;s.closed=e.type==='raid'?48:24;settle(e.id,60);toast(e.type==='raid'?`«${o.name}» ist zwei Tage versiegelt.`:`«${o.name}» wurde zerlegt. ${money(lost)} aus der Kasse sind weg.`,'bad','business')}
    if(!fight&&!G.interiors?.current)for(const e of d.events){if(e.type!=='racket')continue;const b=biz.find(z=>z.id===e.id)?.b;if(b&&Math.hypot(b.door.x-G.player.pos.x,b.door.z-G.player.pos.z)<42&&!G.missions?.active&&!G.heists?.active){thugs(e,b);break}}}
  function thugs(e,b){const l=[],n=2+(E.bizDef(e.id).price>2e5?2:1),gang=safe(()=>G.combat.gangs.turfAt(b.door.x,b.door.z))||'kralle';for(let i=0;i<n;i++){const p=side(b,(i-(n-1)/2)*1.7,2.6+i%2),o={raider:true,y:b.door.y,yaw:b.door.yaw,health:90,weapon:['pistol','bat','pistol','smg'][i]};
      const a=safe(()=>G.combat.gangs?G.combat.gangs.spawnMember(gang,p.x,p.z,o):G.actors.spawn({kind:'gang',role:'gang',faction:gang,x:p.x,z:p.z,...o}));if(!a)continue;safe(()=>a.brain?.attack?.(G.player));l.push(a)}
    if(!l.length)return;safe(()=>l[0].say('Heute ist Zahltag, Chef.'));safe(()=>G.ui.objective('Vertreib die Schutzgeldtruppe'));fight={id:e.id,l,b}}
  function stepFight(){if(!fight)return;const alive=fight.l.filter(a=>!a.dead&&!a.removed),far=Math.hypot(fight.b.door.x-G.player.pos.x,fight.b.door.z-G.player.pos.z)>110;if(alive.length&&!far&&!G.player.dead)return;safe(()=>G.ui.objective(null));if(!alive.length){settle(fight.id,96);toast(`«${E.bizDef(fight.id).name}» hat jetzt vier Tage Ruhe.`,'good','business')}else for(const a of alive)safe(()=>G.actors.remove(a));const dead=fight.l.filter(a=>a.dead&&!a.removed);setTimeout(()=>dead.forEach(a=>a.removed||safe(()=>G.actors.remove(a))),2e4);fight=null}

  /* ---- supply run ---- */
  let run=null;const depot=B[(G.city.pois.warehouse||[])[0]];
  function supply(id){const z=biz.find(q=>q.id===id);if(!z||!D().businesses[id])return false;if(run||G.missions?.active||G.heists?.active||G.activities?.active){toast('Eins nach dem anderen.','bad');return false}
    const k=freeKerb(depot),v=safe(()=>G.vehicles.spawn('van',k.x,k.z,k.yaw,{paint:'#d9d4c8',persistent:true,owner:'player',role:'supply'}),null);if(!v){toast('Gerade kein Lieferwagen frei.','bad');return false}v.missionCar=true;
    run={id,z,v,phase:0,to:kerb(z.b),mk:safe(()=>G.ui.marker({x:k.x,y:depot.door.y,z:k.z,color:'#ffb21a',label:'Lieferwagen',blip:'delivery',world:true}))};safe(()=>G.ui.objective(`Hol den Lieferwagen am ${depot.name}`));safe(()=>G.ui.setRoute({x:k.x,z:k.z}));G.bus.emit('empireDelivery',{id,phase:'start',from:k,to:run.to});return true}
  function endRun(ok,why){const r=run;run=null;safe(()=>G.ui.removeMarker(r.mk));safe(()=>G.ui.objective(null));safe(()=>G.ui.setRoute(null));r.beam?.remove?.();const s=D().businesses[r.id];if(ok&&s){s.stock=1;s.total+=0;safe(()=>G.audio.play('mission_pass'));toast(`«${r.z.name}» ist wieder voll.`,'good','business')}else toast(why||'Lieferung geplatzt.','bad','business');G.bus.emit('empireDelivery',{id:r.id,phase:ok?'done':'fail'});
    if(G.player.vehicle===r.v)safe(()=>G.player.exitVehicle({instant:true}));r.v.persistent=false;r.v.missionCar=false;if(ok)safe(()=>G.vehicles.remove(r.v))}
  function stepRun(){if(!run)return;const r=run,v=r.v;if(v.wrecked||v.removed){endRun(false,'Der Lieferwagen ist Schrott.');return}if(G.player.dead){endRun(false);return}if(Math.hypot(v.pos.x-G.player.pos.x,v.pos.z-G.player.pos.z)>160&&r.phase){endRun(false,'Der Lieferwagen steht irgendwo. Du nicht.');return}
    if(!r.phase){if(G.player.vehicle===v){r.phase=1;safe(()=>G.ui.removeMarker(r.mk));r.mk=safe(()=>G.ui.marker({x:r.to.x,y:r.z.b.door.y,z:r.to.z,color:'#ffb21a',label:r.z.name,blip:'delivery',world:true}));safe(()=>G.ui.objective(`Bring die Ware zu «${r.z.name}»`));safe(()=>G.ui.setRoute({x:r.to.x,z:r.to.z}));r.beam=safe(()=>G.fx.marker({x:r.to.x,y:G.collision.groundAt(r.to.x,r.to.z),z:r.to.z},{color:'#ffb21a',r:3}));G.bus.emit('empireDelivery',{id:r.id,phase:'picked',to:r.to})}}
    else if(Math.hypot(v.pos.x-r.to.x,v.pos.z-r.to.z)<7&&Math.abs(v.speed||0)<2)endRun(true)}

  /* ---- cars & home garages ---- */
  const slotsOf=id=>pdef(id)?.slots||0,inHome=id=>D().cars.filter(c=>c.home===id&&!c.sold),slots=()=>D().properties.reduce((a,p)=>a+slotsOf(p.id),0);
  const freeHome=pref=>{const l=[pref,D().home,...D().properties.map(p=>p.id)].filter(Boolean);return l.find(h=>own(h)&&inHome(h).length<slotsOf(h))||null};
  const live=c=>G.vehicles.list?.find(v=>v.carId===c.id&&!v.wrecked&&!v.removed);
  function addCar({model,paint='#8d9096',mods={},plate,price=0,stolen=false,home,health=1000}){const h=freeHome(home);if(!h)return null;const d=D(),c={id:d.nextId++,model,paint,mods:{...mods},plate:plate||mods.plate||null,price,stolen,home:h,health,out:false,wreck:false};d.cars.push(c);return c}
  /** copy the current state of a live vehicle into its save entry */
  function sync(v){const c=D().cars.find(q=>q.id===v.carId);if(c){c.paint=v.paint;c.mods={...v.mods};c.plate=v.plate??v.mods?.plate??c.plate;c.health=Math.round(v.health??1000);c.cond=G.vehicles.condition?.(v)??c.health;c.dmg=G.vehicles.damageState?.(v)||null}return c}
  function store(v,home){if(!v)return false;if(v.testDrive||v.missionCar){toast('Der Wagen gehört hier nicht hin.','bad');return false}if(/police|ambulance|bus|taxi|truck|heli|boat/.test(v.model)){toast('Zu auffällig. Den will hier keiner sehen.','bad');return false}if((G.police?.stars||0)>0){toast('Nicht mit den Bullen im Nacken.','bad');return false}
    let c=v.carId&&sync(v);if(c){if(c.home!==home){if(inHome(home).length>=slotsOf(home)){toast('Hier ist kein Platz mehr.','bad');return false}c.home=home}}
    else{if(inHome(home).length>=slotsOf(home)){toast(`Garage voll (${slotsOf(home)} Plätze).`,'bad');return false}c=addCar({model:v.model,paint:v.paint,mods:v.mods,plate:v.plate,price:Math.round(E.basePrice(G,v.model)*.04),stolen:true,home,health:Math.round(v.health??1000)});if(c){c.cond=G.vehicles.condition?.(v)??c.health;c.dmg=G.vehicles.damageState?.(v)||null}}
    c.out=false;safe(()=>G.player.exitVehicle({instant:true}));safe(()=>G.vehicles.remove(v));const s=side(pdef(home).b,0,2);G.player.teleport(s.x,s.z,s.yaw);safe(()=>G.audio.play('door_close'));toast(`${carName(c.model)} geparkt (${inHome(home).length}/${slotsOf(home)}).`,'good','car');G.state.save();return true}
  /** puts an owned car on the road: at = building to park by, spot = exact place */
  function take(id,home,at,spot){const d=D(),c=d.cars.find(q=>q.id===id);if(!c||c.wreck)return null;const old=live(c);if(old){sync(old);safe(()=>G.vehicles.remove(old))}const b=spot?null:at||pdef(home||c.home).b,k=spot||landing(c.model,b)||freeKerb(b);const v=safe(()=>G.vehicles.spawn(c.model,k.x,k.z,k.yaw,{paint:c.paint,mods:{...c.mods},plate:c.plate||undefined,owner:'player',persistent:true}),null);if(!v)return null;v.carId=c.id;v.owner='player';v.persistent=true;v.locked=false;if(c.health<1000)v.health=Math.max(300,c.health);if(c.dmg)safe(()=>G.vehicles.setDamage(v,c.dmg));c.out=true;return v}
  /** helicopters land on the nearest open lot, boats wait on the nearest water */
  function landing(m,b){if(m==='heli'){let best=null,d=1e9;for(const k of G.city.blocks){if(!k.open)continue;const x=(k.x0+k.x1)/2,z=(k.z0+k.z1)/2,q=Math.hypot(x-b.door.x,z-b.door.z)*(k.open==='lot'||k.open==='pier'?1:1.6);if(q<d){d=q;best={x,z,yaw:0}}}return best}
    if(m==='boat'){const H=G.city.baseHeight||G.city.height;for(let r=20;r<700;r+=12)for(let i=0;i<20;i++){const a=i/20*6.283,x=b.door.x+Math.sin(a)*r,z=b.door.z+Math.cos(a)*r;let ok=true;for(const [u,v] of [[0,0],[7,0],[-7,0],[0,7],[0,-7]])if(H(x+u,z+v)>G.city.SEA-1.2||G.city.height(x+u,z+v)>G.city.SEA-1.2)ok=false;if(ok)return{x,z,yaw:a}}}return null}
  function dropCar(id){const d=D(),i=d.cars.findIndex(c=>c.id===id);if(i>=0)d.cars.splice(i,1)}
  const carName=m=>G.vehicles.models?.[m]?.name||m;
  G.bus.on('vehicleDestroyed',e=>{const v=e?.vehicle;if(v?.carId){const c=D().cars.find(q=>q.id===v.carId);if(c){c.out=false;c.wreck=true;toast(`Dein ${carName(c.model)} ist hin. Die Versicherung wartet in der Garage.`,'bad','car')}}});
  const insure=c=>Math.round(120+E.basePrice(G,c.model)*.07);
  let view=null;
  /** Home garage: your cars stand in their bays, camera glides from one to the next. */
  function openGarage(home){const h=pdef(home),set=buildSet(G,'home',{slots:h.slots}),objs=[];const wasPaused=G.paused;G.paused=true;
    const P=openPanel(G,{title:h.name,sub:'Garage',onClose:()=>{cam.stop();view=null;for(const o of objs){o.sh.removeFromParent();o.sh.geometry.dispose();o.sh.material.dispose();o.dispose()}set.dispose();G.paused=wasPaused}});view=set;
    const O=set.origin;G.scene.add(set.group);cam.start({t:{x:O.x+set.bays[0].x,y:.75,z:O.z-1.4},yaw:.1,pitch:.34,dist:6.6,min:3.4,max:9,pMin:.03,pMax:.7,fov:44,spin:0,floor:.35,limit:set.limit});cam.bind(P);
    const draw=sel=>{for(const o of objs)o.dispose(),o.sh.removeFromParent();objs.length=0;const l=inHome(home);l.forEach((c,i)=>{if(c.out&&live(c)||c.wreck)return;const w=preview(G,c.model,c.paint,c.mods,c.plate,false,c.dmg);if(!w)return;const b=set.bays[i];w.object.position.set(O.x+b.x,0,O.z+b.z);w.object.rotation.y=b.yaw;G.scene.add(w.object);const sh=carShadow(w.hx,w.hz);sh.position.set(O.x+b.x,.012,O.z+b.z);G.scene.add(sh);w.sh=sh;objs.push(w)});
      P.title(null,`Garage · ${l.length}/${h.slots} belegt`);if(!l.length){P.text('Hier steht noch nichts. Fahr mit einem Wagen vor die Tür und park ihn ein, oder kauf einen im Autohaus Prestige.');P.actions();return}
      P.list(l.map(c=>({id:c.id,label:carName(c.model),swatch:[c.paint||'#888888'],sub:c.wreck?'Totalschaden':c.out&&live(c)?'unterwegs':c.stolen?'geklaut, ohne Papiere':'gehört dir',tag:(c.cond??c.health)<900&&!c.wreck?`Zustand ${Math.round((c.cond??c.health)/10)} %`:''})),i=>{if(!i)return;const c=l.find(q=>q.id===i.id),n=l.indexOf(c);cam.t.x=O.x+set.bays[n].x;const w=c.wreck;
        P.actions(w?{label:'Abschreiben',fn:()=>{dropCar(c.id);draw()}}:null,w?{label:'Versicherung',price:insure(c),pri:true,fn:()=>{if(!P.pay(insure(c),'Versicherung'))return;c.wreck=false;c.health=c.cond=1000;c.dmg=null;draw(c.id)}}:{label:c.out&&live(c)?'Herholen':'Rausfahren',pri:true,fn:async()=>{await P.close();const v=take(c.id,home);if(v)safe(()=>G.player.enterVehicle(v,0,{instant:true}));else toast('Die Einfahrt ist blockiert.','bad')}})},sel??l[0].id)};draw();return P.result}

  /* ---- sleeping & saving ---- */
  async function sleep(id){const d=D();if((G.police?.stars||0)>0){toast('Mit Blaulicht vor der Tür schläft keiner.','bad');return false}G.input.lock();try{await safe(()=>G.ui.fade(true,.6),null);d.time+=8;if(d.time>=24){d.time-=24;d.day++;G.bus.emit('newDay',{day:d.day})}if(own(id))d.home=id;G.player.health=G.player.maxHealth;G.player.stamina=1;for(const v of G.vehicles.list||[])if(v.carId)sync(v);G.state.save();await safe(()=>G.ui.fade(false,.8),null)}finally{G.input.unlock()}toast('Ausgeschlafen und gespeichert.','good','save');return true}
  const homeOf=b=>b&&props.find(p=>p.b&&p.b.id===b.id&&own(p.id));

  /* ---- dashboard ---- */
  const spark=(h,w=96,hh=30)=>{const a=Math.min(...h),b=Math.max(...h),n=h.length;const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox',`0 0 ${w} ${hh}`);s.setAttribute('width','100%');s.setAttribute('height',hh);s.setAttribute('preserveAspectRatio','none');const p=document.createElementNS(s.namespaceURI,'polyline');p.setAttribute('points',h.map((v,i)=>`${(n<2?0:i/(n-1)*w).toFixed(1)},${(hh-3-(v-a)/((b-a)||1)*(hh-6)).toFixed(1)}`).join(' '));p.setAttribute('fill','none');p.setAttribute('stroke','#ffb21a');p.setAttribute('stroke-width','2');p.setAttribute('vector-effect','non-scaling-stroke');s.append(p);return s};
  const worth=()=>{const d=D();return{cash:d.cash,bank:d.bank,prop:d.properties.reduce((a,p)=>a+p.price,0),biz:Object.values(d.businesses).reduce((a,b)=>a+b.price,0),cars:d.cars.reduce((a,c)=>a+(c.price||0)*.6,0),stocks:E.stocksValue(d),till:Object.values(d.businesses).reduce((a,b)=>a+b.till,0)}};
  function open(tab='sum'){const P=openPanel(G,{full:true,title:'Imperium',sub:G.state.rank(),tabs:[{id:'sum',label:'Vermögen'},{id:'biz',label:'Firmen'},{id:'prop',label:'Immobilien'},{id:'stock',label:'Börse'}],tab,onTab:t=>(T[t]||T.sum)()});
    const T={sum(){const w=worth(),d=D(),tot=Object.values(w).reduce((a,b)=>a+b,0),x=P.text();const inc=biz.reduce((a,z)=>a+(d.businesses[z.id]?E.perDay(z,d.businesses[z.id]):0),0);x.append(P.kv('Gesamtvermögen',money(tot)),P.kv('Bargeld',money(w.cash)),P.kv('Bank',money(w.bank)),P.kv('Immobilien',money(w.prop)),P.kv('Firmen',money(w.biz)),P.kv('Offene Kassen',money(w.till)),P.kv('Fuhrpark',money(w.cars)),P.kv('Aktien',money(w.stocks)),P.kv('Einkommen pro Tag',money(inc)),P.kv('Zinsen pro Tag',money(E.interest(d))),P.kv('Respekt',G.shops?.respect?.()??0));P.ext();P.actions()},
      biz(){const d=D();P.ext();P.list(biz.map(z=>{const s=d.businesses[z.id],ev=d.events.find(e=>e.id===z.id);return{id:z.id,label:z.name,sub:s?(ev?(ev.type==='raid'?'Razzia läuft':'Schutzgeld gefordert'):s.closed>0?'geschlossen':`Kasse ${money(s.till)}, Lager ${Math.round(s.stock*100)} %`):`${money(E.perDay(z,E.newBiz(z)))} pro Tag`,price:s?`${money(E.perDay(z,s))}/Tag`:z.price,tag:s?'deins':''}}),i=>{if(!i)return;const s=d.businesses[i.id],z=biz.find(q=>q.id===i.id);P.actions({label:'Route',fn:()=>{safe(()=>G.ui.setRoute({x:z.b.door.x,z:z.b.door.z}));P.close()}},s?{label:'Verwalten',pri:true,fn:async()=>{await P.close();manage(i.id)}}:null);if(!s)P.note('Kauf vor Ort oder bei Immobilien Sternberg.')},biz[0].id)},
      prop(){const d=D();P.ext();P.list(props.map(p=>({id:p.id,label:p.name,sub:own(p.id)?`${inHome(p.id).length}/${p.slots} Autos`:`${p.slots} Garagenplätze`,price:own(p.id)?(d.home===p.id?'Zuhause':'deins'):p.price})),i=>{if(!i)return;const p=pdef(i.id);P.actions({label:'Route',fn:()=>{safe(()=>G.ui.setRoute({x:p.b.door.x,z:p.b.door.z}));P.close()}},own(p.id)?{label:d.home===p.id?'Startpunkt':'Als Startpunkt',pri:true,dis:d.home===p.id,fn:()=>{d.home=p.id;d.flags.spawnHome=true;T.prop();P.note('Beim nächsten Laden startest du dort.','ok')}}:null)},props[0].id)},
      stock(sel){const d=D(),s=d.stocks;let pct=25;P.list(E.STOCKS.map(c=>{const h=s.hist[c.id],q=E.quote(d,c.id),ch=(q/(h[Math.max(0,h.length-25)]||q)-1)*100;return{id:c.id,label:c.name,sub:s.own[c.id]?`${s.own[c.id]} Stück, ${money(s.own[c.id]*q)}`:c.desc,price:'$'+q.toFixed(2).replace('.',','),tag:(ch>=0?'+':'')+ch.toFixed(1).replace('.',',')+' %'}}),i=>{if(!i){return}const id=i.id,q=E.quote(d,id),max=Math.max(0,Math.floor(Math.min(G.state.funds()/(q*(1+E.FEE)),E.MAX_POS/q-s.own[id])));const w=document.createElement('div'),lab=document.createElement('div');lab.className='bs-sub';
          const upd=()=>{const nb=Math.floor(max*pct/100),ns=Math.ceil(s.own[id]*pct/100);lab.textContent=`Menge ${pct} %  ·  Gebühr 1,2 %  ·  höchstens ${money(E.MAX_POS)} je Firma`;const prof=s.own[id]?(q/s.avg[id]-1)*100:0;P.actions({label:`Verkaufen (${ns})`,dis:!ns,fn:()=>{const c=E.trade(G,id,-ns);if(c){P.money();safe(()=>G.audio.play('cash'));T.stock(id);P.note(`${ns} Stück verkauft, ${money(c)} erhalten.`,'ok')}}},{label:`Kaufen (${nb})`,price:Math.ceil(nb*q*(1+E.FEE)),pri:true,dis:!nb,fn:()=>{if(E.trade(G,id,nb)!=null){P.money();safe(()=>G.audio.play('ui_buy'));T.stock(id);P.note(`${nb} Stück gekauft.`,'ok')}}});if(s.own[id])P.note(`Einstand $${s.avg[id].toFixed(2).replace('.',',')}, Stand ${(prof>=0?'+':'')+prof.toFixed(1).replace('.',',')} %`,prof>=0?'ok':'bad')};
          w.append(spark(s.hist[id]),P.range('Menge in Prozent',1,100,pct,v=>{pct=v;upd()}),lab);P.ext(w);upd()},sel||'VRB')}};
    P.tab(tab);return P.result}

  /* ---- interior hooks ---- */
  let inIds=[];
  G.bus.on('interiorEnter',e=>{const b=e?.building,h=homeOf(b);inIds.forEach(i=>G.interact.remove(i));inIds=[];if(!b)return;const q=e.points||{};const taken=(p,re)=>{for(const o of G.interact.list.values())if(Math.hypot(o.x-p.x,o.z-p.z)<2&&re.test(typeof o.label==='function'?'':o.label))return true;return false};
    const add=(p,label,fn,re)=>{if(p&&!taken(p,re))inIds.push(G.interact.add({x:p.x,y:p.y,z:p.z,r:1.8,label,fn}))};
    if(h){add(q.bed,'Schlafen und speichern',()=>sleep(h.id),/schlaf|bett|speicher/i);add(q.wardrobe,'Kleiderschrank',()=>G.shops.open('wardrobe',b),/schrank|umziehen|garderobe/i)}
    const z=biz.find(x=>x.b?.id===b.id);if(z&&D().businesses[z.id]){const p=q.desk||q.safe||q.register||q.counter;if(p)inIds.push(G.interact.add({x:p.x+.9,y:p.y,z:p.z,r:1.4,label:()=>{const c=D().businesses[z.id];return c&&c.till>=1?`Abkassieren · ${money(c.till)}`:'Chefbüro'},fn:()=>{const c=D().businesses[z.id];if(c&&c.till>=1)collect(z.id);else if(c)manage(z.id)}}))}});
  G.bus.on('interiorExit',()=>{inIds.forEach(i=>G.interact.remove(i));inIds=[]});
  G.bus.on('businessRestock',e=>{const s=D().businesses[e?.id];if(s)s.stock=clamp(s.stock+(e.amount??1))});
  /* ---- your deeds move the market ---- */
  const imp=(id,x)=>E.impact(D(),id,x);
  G.bus.on('vehicleDestroyed',()=>imp('PRM',-.006));G.bus.on('wanted',e=>{if(e?.stars>=3)imp('KOR',.02)});G.bus.on('playerDied',()=>imp('KOR',-.005));
  const heist=e=>{const s=JSON.stringify(e||{});if(/bank/i.test(s)){imp('VRB',-.09);imp('KOR',.06)}else imp('KOR',.03)};G.bus.on('heistPass',heist);G.bus.on('heistDone',heist);G.bus.on('crime',e=>{if(e?.type==='bank_robbery')heist({t:'bank'})});G.bus.on('foodBought',()=>imp('FBR',.0025));G.bus.on('empireDelivery',e=>{if(e.phase==='done')imp('MRL',.012)});G.bus.on('missionPass',()=>imp('MRL',-.004));

  function report(l){for(const e of l){if(e.t==='empty')toast(`«${E.bizDef(e.id).name}»: Lager leer, nur noch Laufkundschaft.`,'warn','business');else if(e.t==='reopen')toast(`«${E.bizDef(e.id).name}» hat wieder auf.`,'good','business');else if(e.t==='interest')toast(`Zinsen: ${money(e.n)}`,'good','bank');else if(e.t==='day'){const v=E.rollEvent(D());if(v)fire(v)}}}
  const advance=h=>{const l=E.advance(D(),h);report(l);incidents();return l};
  let acc=0,tick=0;
  const M={open,manage,props,biz,owns:own,homeOf,kerb,freeKerb,addCar,store,take,dropCar,sync,openGarage,sleep,supply,collect,advance,slots,freeHome,inHome,worth,offer,carName,side,refresh,cam,ownProp,ownBiz,get run(){return run},get fight(){return fight},_event:fire,
    init(){D();refresh()},onStart(mode){run=null;fight=null;const d=D();for(const c of d.cars)c.out=false;refresh();if(mode==='continue'&&d.flags.spawnHome&&own(d.home)){const s=side(pdef(d.home).b,0,2.2);G.player.teleport(s.x,s.z,s.yaw)}},
    update(dt){acc+=dt;if((tick+=dt)<.5)return;tick=0;const h=acc/60;acc=0;report(E.advance(D(),h));incidents();stepFight();stepRun()},
    always(dt){cam.apply(dt);if(view)studioLight(G,'home')}};
  G.bus.on('beforeSave',()=>{D();for(const v of G.vehicles?.list||[])if(v.carId)sync(v)});G.bus.on('loaded',()=>{if(G.ready){D();refresh()}});
  return M}

/** Uniform wrapper around G.vehicles.previewObject. Falls back to the raw body mesh so shops never show an empty stage. */
export function preview(G,model,paint,mods={},plate,cabin=false,damage=null){let r=null;try{r=G.vehicles.previewObject?.(model,{paint,mods:{...mods},plate:plate||mods.plate,cabin,damage})}catch(e){console.warn('[preview]',e)}
  const meta=G.assets.meta.cars?.[model];let hx=meta?(meta.max[0]-meta.min[0])/2:1,hz=meta?(meta.max[2]-meta.min[2])/2:2.2;if(r){const o=r.object||r;return{object:o,raw:r,hx:r.hx||hx,hz:r.hz||hz,dispose(){o.removeFromParent();try{(r.dispose||o.userData?.dispose||o.dispose)?.call(r)}catch{}}}}
  const g=G.assets.packs.cars?.['car_'+model]||G.assets.packs.cars?.car_sedan;if(!g)return null;const T=G.THREE,o=new T.Group(),mt=new T.MeshLambertMaterial({color:paint||'#888888'}),wm=new T.MeshLambertMaterial({color:'#1a1a1c'});o.add(new T.Mesh(g,mt));const wg=G.assets.packs.cars['wheel_'+model];for(const w of meta?.wheels||[]){const m=new T.Mesh(wg,wm);m.position.set(...w);if(w[0]<0)m.rotation.y=Math.PI;o.add(m)}return{object:o,raw:null,hx,hz,dispose(){o.removeFromParent();mt.dispose();wm.dispose()}}}
