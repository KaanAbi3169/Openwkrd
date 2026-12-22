// Heists: shop robberies, three banks, armoured truck. API (G.heists):
//   active {type:'bank'|'prep',id,name,phase}|null   start(buildingId,{plan,mission,method}) -> bool   open(bankKey?) planning board   abort(reason?)
//   banks: BANKS data + rec/prep/plan/unlocked/cooldown   truck   small   mini.run(type,opts) -> Promise<{ok}> (touch mini-games, reusable)
// Events: heistStart heistPhase heistPass heistFail {reason} heistEnd {success,take} heistPrep robbery {building,kind,amount}
import {kit} from './heist-kit.js';import {mini} from './heist-mini.js';import {receipt} from './heist-board.js';
import small from './heist-small.js';import bank from './heist-bank.js';import truck from './heist-truck.js';
export default function create(G){
  const H={active:null,last:null},K=H.kit=kit(G);H.mini=mini(G);H.small=small(G);H.banks=bank(G,H);H.truck=truck(G,H);
  Object.assign(H,{
    start:(id,o)=>H.banks.start(id,o),open:key=>H.banks.open(key),abort:r=>H.banks.fail(r||'Abgeblasen.'),receipt:o=>receipt(G,o),
    list:()=>H.banks.BANKS.map(B=>({key:B.key,name:B.name,id:H.banks.bOf(B).id,unlocked:H.banks.unlocked(B),cooldown:H.banks.cooldown(B),max:H.banks.maxTake(B),done:H.banks.rec(B).n,best:H.banks.rec(B).best})),
    init(){ // planning spots: safehouse doors and every bank
      const home=()=>G.missions?.active?false:G.state.d.earned>=600;
      for(const [k,i,f] of [['home_start',0,-3.2],['penthouse',0,3.4],['villa',0,3.4]]){const b=K.building(k,i);if(!b)continue;const q=K.front(b,1.6),x=q.x+Math.cos(q.yaw)*f,z=q.z-Math.sin(q.yaw)*f;K.spot({x,z,y:b.door.y,r:1.2,label:'Coup planen',name:'Coup-Planung',color:'#ff3b30',blip:k==='home_start'?'mask':null,fn:()=>H.open(),when:()=>home()&&(k==='home_start'||(G.state.d.properties||[]).some(p=>p.id===b.id||p.building===b.id||p.kind===k||p.id===k))})}
      for(const B of H.banks.BANKS){const b=H.banks.bOf(B);if(!b)continue;const q=K.front(b,2),w=Math.min(5,b.w/2);K.spot({x:q.x+Math.cos(q.yaw)*w,z:q.z-Math.sin(q.yaw)*w,y:b.door.y,r:1.1,label:()=>B.name+' ausspähen',name:'Coup: '+B.name,color:'#ff3b30',blip:'mask',fn:()=>H.open(B.key),when:()=>home()&&H.banks.unlocked(B)&&H.banks.cooldown(B)<=0})}
      G.bus.on('interiorEnter',e=>{const p=e.points||{},a=[].concat(p.desk||p.board||[])[0];if(a&&/home_start|penthouse|villa/.test(e.kind||e.building?.kind))H._desk=G.interact.add({x:a.x,y:a.y||0,z:a.z,r:1.6,label:'Coup planen',when:()=>!K.busy()&&home(),fn:()=>H.open()})});
      G.bus.on('interiorExit',()=>{if(H._desk){G.interact.remove(H._desk);H._desk=null}})},
    onStart(){if(H.active)H.banks.fail('Neustart');H.truck.end();K.clearTrash()},
    update(dt){K.update(dt);H.banks.update(dt);H.small.update(dt);H.truck.update(dt)},
    always(dt){H.mini.tick(dt)}});
  return H}
