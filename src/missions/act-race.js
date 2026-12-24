// Street races and time trials. Routes are derived from the road graph (avenues, bridges, park ring), never from fixed coordinates.
import {clamp} from '../core/util.js';
import {receipt} from './heist-board.js';
import {BRIDGES,ISLAND,EAST} from '../world/city.js';import {RACES} from '../world/regions/play.js';
const RIV=[['Turbo-Toni','muscle','#d8481e',.97],['Lady Schub','sport','#7a2bd0',1.03],['Zylinder-Zoe','coupe','#12a39a',1],['Der Notar','roadster','#e8e4da',.94],['Bleifuß-Bernd','hatchback','#e5b400',.9],['Kurven-Kim','coupe','#d81e6a',.98]];
export default function(G,A,K){const C=G.city,P=()=>G.player;const R={routes:[],best:()=>K.bag('race',{times:{},wins:{}})};
 const node=(x,z)=>C.nearestNode(x,z);
 const chain=(pts,loop)=>{const N=pts.map(p=>node(p[0],p[1]));if(loop)N.push(N[0]);const out=[];for(let i=1;i<N.length;i++){for(const q of C.path(N[i-1].x,N[i-1].z,N[i].x,N[i].z)){const l=out[out.length-1];if(!l||Math.hypot(l.x-q.x,l.z-q.z)>2)out.push({x:q.x,z:q.z})}}
  for(let i=1;i<out.length-1;){const a=out[i-1],b=out[i],c=out[i+1],d=(b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z);if(d<0&&Math.abs((b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x))<1){out.splice(i,1);if(i>1)i--}else i++}
  if(loop&&Math.hypot(out[0].x-out[out.length-1].x,out[0].z-out[out.length-1].z)<3)out.pop();return out};
 const add=(id,name,desc,pts,o)=>{const c=o.raw?pts.map(([x,z])=>({x,z})):chain(pts,o.loop);const L=K.line(c,{off:1.6,R:11,ds:6,lat:10,brake:9,vmax:46,loop:!!o.loop});if(L.length<20)return;const laps=o.loop?o.laps||2:1,total=L.len*laps;let t0=0;for(let i=0;i<L.length;i++)t0+=(L.len/L.length)/Math.min(L[i].v,34);t0*=laps;
  const n=Math.max(4,Math.round(L.len/(o.gap||120))),cps=[];for(let i=1;i<=n;i++){const s=i===n?(o.loop?0:L.len):L.len*i/n;let k=0;while(k<L.length-1&&L[k].s<s)k++;cps.push({x:L[k].x,z:L[k].z,s:i===n?L.len:L[k].s})}
  R.routes.push({id,name,desc,L,laps,total,cps,prize:o.prize,unlock:o.unlock||0,par:[t0*1.32,t0*1.55,t0*1.9],cls:o.cls||0})};
 // anchors
 const park=C.blocks.find(b=>b.open==='park'),sq=C.blocks.find(b=>b.open==='square'),I=ISLAND,E=EAST,mx=(I.x0+I.x1)/2,ex=(E.x0+E.x1)/2,b0=BRIDGES[0],b1=BRIDGES[1];
 const w=q=>[I.x0+(I.x1-I.x0)*q[0],I.z0+(I.z1-I.z0)*q[1]],e=q=>[E.x0+(E.x1-E.x0)*q[0],E.z0+(E.z1-E.z0)*q[1]];
 if(park)add('park','Parkrunde','Einmal um den Volkspark, zwei Runden',[[park.x0,park.z0],[park.x1,park.z0],[park.x1,park.z1],[park.x0,park.z1]],{loop:true,laps:2,prize:600});
 if(sq)add('neon','Neonkarussell','Enge Kurven rund um den Neonplatz',[[sq.x0-92,sq.z0-62],[sq.x1,sq.z0-62],[sq.x1,sq.z1+62],[sq.x0-92,sq.z1+62]],{loop:true,laps:3,prize:900,unlock:2000});
 add('alleen','Alleen-Sprint','Die Fünfte Allee von Nord nach Süd, Vollgas',[w([.6,0]),w([.6,.5]),w([.6,1])],{prize:1500,unlock:6000,cls:1});
 add('bruecken','Brückenschleife','Über beide Brücken und zurück',[[b0.x0,b0.z],[b0.x1,b0.z],[b1.x1,b1.z],[b1.x0,b1.z]],{loop:true,laps:2,prize:2600,unlock:15000,cls:1});
 add('hafen','Hafenkurs','Container, Pfützen, schlechte Laune',[e([0,.5]),e([1,.5]),e([1,.98]),e([.35,.98])],{loop:true,laps:2,prize:3200,unlock:30000,cls:1});
 add('hoehen','Sonnenberg-Klassiker','Durch die Villen, dann über die Kronenbrücke',[e([.4,0]),e([1,.12]),e([1,.4]),[b0.x1,b0.z],[b0.x0,b0.z],[mx,b0.z]],{prize:5000,unlock:80000,cls:2});
 add('grosser','Großer Preis von Port Varro','Die ganze Stadt, eine Runde',[w([.1,.02]),w([.9,.02]),[b0.x0,b0.z],[b0.x1,b0.z],e([1,.6]),[b1.x1,b1.z],[b1.x0,b1.z],w([.6,1]),w([.1,.8])],{loop:true,laps:1,prize:12000,unlock:250000,cls:2});
 for(const r of RACES)add(r.id,r.name,r.desc,r.raw||r.nodes.map(k=>{const n=C.nodes.find(q=>q.key===k);return[n.x,n.z]}),{...r,raw:!!r.raw});
 R.byId=id=>R.routes.find(r=>r.id===id);
 const poseAt=(L,s,lat)=>{const n=L.length;if(L.loop)s=((s%L.len)+L.len)%L.len;let i=0;while(i<n-1&&L[i+1].s<=s)i++;const a=L[i],b=L[L.loop?(i+1)%n:Math.min(n-1,i+1)],c=L[Math.max(0,i-1)];let dx=b.x-a.x,dz=b.z-a.z;if(!dx&&!dz){dx=a.x-c.x;dz=a.z-c.z}const l=Math.hypot(dx,dz)||1,u=(s-a.s)/l;dx/=l;dz/=l;return{x:a.x+dx*l*u-dz*lat,z:a.z+dz*l*u+dx*lat,yaw:Math.atan2(dx,dz)}};
 R.pose=poseAt;const fmt=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0').replace('.',',')}`;R.fmt=fmt;
 const open=r=>G.state.d.earned>=r.unlock;

 async function begin(o={}){const r=R.byId(o.route)||R.routes[0];let mode=o.mode,bet=o.bet||0;
  if(!mode){const best=R.best().times[r.id];mode=await K.menu({title:r.name,subtitle:r.desc,items:[{id:'race',label:'Rennen gegen fünf Gegner',sub:`${(r.total/1000).toFixed(1).replace('.',',')} km, Preisgeld ${K.money(prize(r))}`,icon:'race'},{id:'trial',label:'Zeitfahren',sub:`Gold unter ${fmt(r.par[0])}${best?', Bestzeit '+fmt(best):''}`,icon:'clock'}]});if(!mode)return false;
   if(mode==='race'){const f=G.state.funds();const b=await K.menu({title:'Einsatz',subtitle:'Sieg dreifach, Platz 2 anderthalbfach, Platz 3 Einsatz zurück',items:[0,100,500,2500,10000].filter(x=>x<=f).map(x=>({id:'b'+x,label:x?K.money(x):'Ohne Einsatz'}))});if(!b)return false;bet=+b.slice(1)}}
  if(K.busy())return false;return go(r,mode,bet)}
 const prize=r=>Math.round(r.prize*(1+Math.min(1,G.state.d.earned/1e6))/10)*10;
 function go(r,mode,bet){const J=A.begin(mode==='race'?'race':'trial',r.name);if(!J)return false;if(bet&&!G.state.spend(bet,'Rennwette'))bet=0;const L=r.L,p=P(),AI=mode==='race'?5:0;
  let car=p.vehicle;if(!car||p.seat!==0||car.wrecked||['boat','heli'].includes(car.model)){car=J.S.vehicle(r.cls>1?'sport':r.cls?'coupe':'hatchback',L[0].x,L[0].z,0,{paint:'#c4182b',role:'job',owner:'player'});if(car){car.locked=false;K.safe(()=>p.enterVehicle(car,0,{instant:true}))}}
  if(!car||p.vehicle!==car){J.end(false,{sub:'Kein Fahrzeug'});return false}
  const den=G.traffic?.density;K.safe(()=>{G.traffic.density=.3;G.traffic.clear?.()});const grid=i=>L.loop?-7-i*4.2:4+(AI-i)*4.2;
  const start=poseAt(L,grid(AI),AI%2?1.9:-1.9);const field=[];for(let i=0;i<AI;i++){const [name,m,paint,sk]=RIV[(i+r.cls)%RIV.length],q=poseAt(L,grid(i),i%2?1.9:-1.9);const v=J.S.vehicle(r.cls?m:['hatchback','coupe','muscle'][i%3],q.x,q.z,q.yaw,{paint,role:'racer'});if(!v)continue;const d=J.S.actor({kind:'npc',role:'racer',x:q.x,z:q.z,name});if(d){d.brain=null;d.sitIn(v,0)}const ap=K.autopilot(v,L,{speed:30+r.cls*4,skill:sk*(.9+r.cls*.05),ghost:4});ap.hold=true;ap.lap=0;field.push({name,v,ap,sk,done:0,s0:grid(i),q})}
  const cur=R.cur=J;const me={i:0,lap:0,cp:0,prog:0};let cd=3.6,shown=4,t=0,rank=AI+1,mk=null,mk2=null,out=0,finished=false;J.race={r,me,field,car,get t(){return t},get rank(){return rank},mode};
  const cpMark=()=>{mk?.remove();mk2?.remove();mk2=null;const last=me.lap===r.laps-1&&me.cp===r.cps.length-1,c=r.cps[me.cp];mk=J.S.marker({x:c.x,z:c.z,r:7,color:last?'#34c759':'#ffb21a',label:last?'Ziel':'Kontrollpunkt',blip:last?'race':'flag'});if(!last){const n=r.cps[(me.cp+1)%r.cps.length];mk2=J.S.marker({x:n.x,z:n.z,r:4,color:'#7d8590',label:'Danach',blip:'dot',world:false})}K.route({x:c.x,z:c.z})};
  K.putVehicle(car,start.x,start.z,start.yaw);cpMark();K.objective(mode==='race'?`${r.name}: Platz 1 holen`:`${r.name}: Gold unter ${fmt(r.par[0])}`);K.banner(r.name,r.laps>1?r.laps+' Runden':'Von Start bis Ziel','race');
  J.onEnd=()=>{K.safe(()=>{if(den!==undefined)G.traffic.density=den});for(const f of field){f.v.autopilot=null;K.stopCar(f.v)}};
  const track=()=>{let b=1e9,bi=me.i;const N=L.length;for(let k=-3;k<22;k++){const j=L.loop?(me.i+k+N)%N:clamp(me.i+k,0,N-1),d=(L[j].x-car.pos.x)**2+(L[j].z-car.pos.z)**2;if(d<b){b=d;bi=j}}if(b<900)me.i=bi;let s=L[me.i].s;const base=me.cp?r.cps[me.cp-1].s:0;if(L.loop&&me.cp===0&&s>L.len*.6)s-=L.len;if(L.loop&&me.cp===r.cps.length-1&&s<L.len*.4)s+=L.len;me.prog=me.lap*L.len+Math.max(L.loop&&!me.lap&&!me.cp?-60:base-20,s)};
  const progOf=f=>f.done?1e9-f.done:f.ap.prog;
  const finish=()=>{finished=true;const B=R.best(),old=B.times[r.id];if(!old||t<old)B.times[r.id]=+t.toFixed(2);G.bus.emit('raceEnd',{route:r.id,rank,time:t,mode});
   if(mode==='trial'){const m=r.par.findIndex(x=>t<=x),key=r.id+'_m',had=B.wins[key]||0,lv=m<0?0:3-m;const gain=lv>had?Math.round(prize(r)*[0,.35,.6,1][lv]):lv?Math.round(prize(r)*.08):0;B.wins[key]=Math.max(had,lv);J.end(lv>0,{pay:gain,title:lv?['','Bronze','Silber','Gold'][lv]:'Zu langsam',sub:`${fmt(t)}${!old||t<old?', neue Bestzeit':''}`,rep:lv});return}
   const pz=[1,.45,.2][rank-1]||0,win=Math.round(prize(r)*pz),bw=Math.round(bet*([3,1.5,1][rank-1]||0));K.stat('races');if(rank===1){B.wins[r.id]=(B.wins[r.id]||0)+1;K.stat('raceWins')}
   const rows=[{name:'Du',t,me:1},...field.map(f=>({name:f.name,t:f.done||t+Math.max(.6,(r.total-progOf(f))/24)}))].sort((a,b)=>a.t-b.t);const sum=win+bw;J.end(rank<=3,{pay:sum,title:rank===1?'Sieg!':`Platz ${rank}`,sub:sum?K.money(sum):'Kein Preisgeld',rep:rank===1?4:rank<=3?1:0});
   receipt(G,{title:rank===1?'Gewonnen':`Platz ${rank}`,sub:r.name,rows:rows.map((q,i)=>({label:`${i+1}. ${q.name}`,value:fmt(q.t),me:q.me})),total:sum,totalLabel:'Gewinn',button:'Weiter'})};
  J.update=dt=>{if(finished)return;if(cd>0){cd-=dt;const c=Math.ceil(cd);K.putVehicle(car,start.x,start.z,start.yaw);if(car.controls)car.controls.handbrake=true;if(c<shown&&c>0){shown=c;K.banner(String(c),'','count');K.sfx('ui_tap',{rate:.7})}if(cd<=0){K.banner('Los!','','count');K.sfx('ui_buy',{rate:1.4});if(car.controls)car.controls.handbrake=false;for(const f of field){f.ap.hold=false}K.timer(null)}for(const f of field)if(f.v.controls)f.v.controls.handbrake=true;return}
   t+=dt;if(p.vehicle!==car){out+=dt;if(out>1&&!J.warn){J.warn=1;K.toast('Zurück ins Auto! Zehn Sekunden.','warn','race')}if(out>11){J.end(false,{title:'Aufgegeben',sub:bet?'Einsatz verloren':''});return}}else out=0;if(car.wrecked){J.end(false,{title:'Totalschaden',sub:bet?'Einsatz verloren':''});return}
   track();const c=r.cps[me.cp];if(Math.hypot(c.x-car.pos.x,c.z-car.pos.z)<15){me.cp++;K.sfx('ui_tap',{rate:1.3});if(me.cp>=r.cps.length){me.cp=0;me.lap++;if(me.lap>=r.laps){finish();return}K.toast(me.lap===r.laps-1?'Letzte Runde!':`Runde ${me.lap+1}`,'info','race')}cpMark()}
   let n=1;for(const f of field){const pr=progOf(f);if(!f.done&&pr>=r.total){f.done=t;f.ap.speed=12}if(f.done||pr>me.prog)n++;const gap=pr-me.prog;f.ap.skill=f.sk*(.9+r.cls*.05)*clamp(1-gap*.0022,.78,1.22)}rank=n;
   J.ut=(J.ut||0)-dt;if(J.ut<=0){J.ut=.2;K.progress(AI?`Platz ${rank} von ${AI+1}${r.laps>1?`, Runde ${me.lap+1}/${r.laps}`:''}, ${fmt(t)}`:fmt(t),clamp(me.prog/r.total))}};
  return true}
 R.begin=begin;R.go=go;A.offer('race',o=>{begin(o)});A.offer('trial',o=>{begin({...o,mode:'trial'})});
 for(const r of R.routes){const q=poseAt(r.L,0,0),k=K.kerb(q.x,q.z),s={x:k.x,z:k.z};K.spot({...s,label:()=>r.name+' fahren',name:'Rennen: '+r.name,color:'#ff2fa8',blip:'race',vehicle:'both',r:2.6,when:()=>open(r),fn:()=>begin({route:r.id})});A.list.push({id:'race',name:r.name,desc:r.desc,icon:'race',...s,get reward(){return prize(r)}})}
 return R}
