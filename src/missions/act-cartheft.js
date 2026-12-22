// Schrauber-Ede's wish list: four cars a day, delivered to the tuning garage in one piece.
import {makeRng} from '../core/util.js';
const POOL=[['compact','hatchback','wagon','minivan'],['sedan','pickup','offroad','taxi'],['suv','muscle','coupe','limo'],['roadster','sport','coupe','suv']];
export default function(G,A,K){const g=K.building('garage');if(!g)return{};const name=m=>G.vehicles.models?.[m]?.name||m,price=m=>G.vehicles.models?.[m]?.price||15000;
 const D=()=>{const d=K.bag('ede',{day:-1,list:[],n:0});if(d.day!==G.state.d.day||!d.list.length){d.day=G.state.d.day;const R=makeRng(d.day*977+13),lv=G.state.d.earned>150000?1:0;d.list=POOL.map((p,i)=>({m:p[(R()*p.length)|0],done:false})).filter((x,i,a)=>a.findIndex(y=>y.m===x.m)===i)}return d};
 const pay=(m,v)=>Math.round((250+Math.pow(price(m),.82)*.55)*(v?Math.max(.3,Math.min(1,(v.health??1000)/(v.maxHealth||1000))):1)/10)*10;
 const f=K.front(g,4),k=K.kerb(f.x,f.z),s={x:k.x-Math.sin(k.yaw)*9,z:k.z-Math.cos(k.yaw)*9};
 function hunt(o={}){const d=D(),e=d.list.find(x=>x.m===o.model)||d.list.find(x=>!x.done);if(!e)return false;const J=A.begin('cartheft','Autoklau');if(!J)return false;
  const t=A.door(P(),260,1200)||{x:s.x,z:s.z,yaw:0},q=K.freeSpot(t.x,t.z,2.6,18),v=J.S.vehicle(e.m,q.x,q.z,t.yaw||0,{role:'prep'});if(!v){J.end(false,{sub:'Der Wagen ist weg'});return false}v.locked=true;let stage='find',ow=null;J.stats=()=>({v,stage,e});J.txt=`Klau den Wagen: ${name(e.m)}`;J.goal(q.x,q.z,J.txt,{label:name(e.m),blip:'car',color:'#ff3b30',r:2.4});
  J.update=dt=>{if(v.wrecked||!G.vehicles.list.includes(v)){J.end(false,{sub:'Schrott kauft Ede nicht'});return}
   if(stage==='find'){if(G.player.vehicle===v){stage='bring';J.txt='Bring den Wagen zu Schrauber-Ede. Ohne Kratzer.';J.goal(s.x,s.z,J.txt,{label:'Schrauber-Ede',blip:'wrench',r:4.5});if(price(e.m)>40000||Math.random()<.45){K.setStars(price(e.m)>90000?2:1);K.toast('Die Alarmanlage war doch an.','warn','siren')}else{ow=J.S.actor({kind:'ped',role:'civ',x:t.fx??q.x+3,z:t.fz??q.z+3});if(ow){ow.brain=K.walker(v.pos.x,v.pos.z,4.5);K.safe(()=>ow.say('Hey! Mein Auto!'))}}}}
   else if(K.dist(s)<6&&G.player.vehicle===v&&K.stopped(v,2)){if(K.stars()>0){if(!J.hot){J.hot=1;K.objective('Ede will keine Bullen auf dem Hof. Häng sie ab.')}return}deliver(v,e,J)}else if(J.hot&&!K.stars()){J.hot=0;K.objective(J.txt)}};return true}
 const P=()=>G.player.pos;
 function deliver(v,e,J){const m=pay(e.m,v);K.safe(()=>G.player.exitVehicle({instant:true}));e.done=true;const d=D();d.n++;K.stat('delivered');const all=d.list.every(x=>x.done),bonus=all?Math.round(m*.8+1500):0;if(J)J.end(true,{pay:m+bonus,title:all?'Liste komplett':'Wagen abgeliefert',sub:K.money(m+bonus),rep:all?6:2});else{G.state.earn(m+bonus,'Schrauber-Ede');G.state.d.rep+=2;K.banner(all?'Liste komplett':'Wagen abgeliefert',K.money(m+bonus),'pass')}
  const i=G.state.d.cars.length;K.later('vehicle',v);K.safe(()=>{if(G.player.vehicle!==v){G.vehicles.remove(v)}})}
 async function board(){const d=D(),open=d.list.filter(x=>!x.done);const id=await K.menu({title:'Edes Wunschzettel',subtitle:open.length?'„Bring mir, was draufsteht. Kratzer ziehen wir ab.“':'„Für heute bin ich satt. Morgen neue Liste.“',items:d.list.map(e=>({id:e.m,label:name(e.m),sub:e.done?'Geliefert':'Tipp anfordern: Ede weiß, wo einer steht',tag:e.done?'Erledigt':'+'+K.money(pay(e.m)),disabled:e.done,icon:'car'}))});if(id)hunt({model:id})}
 A.offer('cartheft',hunt,{name:'Edes Wunschzettel',desc:'Gesuchte Autos klauen und abliefern',icon:'car',...s});
 K.spot({...s,label:'Wunschzettel ansehen',name:'Edes Wunschzettel',color:'#ff7a1a',blip:'car',r:1.6,fn:board});
 const own=()=>{const v=G.player.vehicle;return v&&v.owner!=='player'&&D().list.find(e=>!e.done&&e.m===v.model)};
 G.interact.add({x:s.x,y:K.ground(s.x,s.z),z:s.z,r:6,vehicle:true,label:()=>'Abliefern: '+K.money(pay(G.player.vehicle.model,G.player.vehicle)),when:()=>!K.busy()&&!K.stars()&&!!own(),fn:()=>deliver(G.player.vehicle,own())});
 return{data:D,pay,hunt,board,spot:s}}
