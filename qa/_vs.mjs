import {launch} from './lib.mjs';
const out='/home/user/Openwkrd/qa/out/veh_';const only=process.argv[2];
const g=await launch({w:1200,h:675,q:'off=props,buildings,interiors,peds,traffic,police,missions,heists,activities,empire,garage,shops,ui,audio,actors,player,camera'});
try{
 const look=(p,t)=>g.ev(([p,t])=>{const c=__G.camera3;c.position.set(...p);c.fov=50;c.updateProjectionMatrix();c.lookAt(...t);c.updateMatrixWorld()},[p,t]);
 const X=await g.ev(()=>{const G=__G,C=G.city;G.state.d.time=11;const e=C.edges.find(q=>q.axis==='z'&&!q.bridge&&q.len>100&&q.w>=16);const n=C.nodes[e.a],m=C.nodes[e.b];window.O=[n.x,Math.min(n.z,m.z)+50];
  window.mk=(id,x,z,y,o={})=>{const v=G.vehicles.spawn(id,O[0]+x,O[1]+z,y,{persistent:true,dirt:0,...o});if(v){const d={vehicle:v};v.driver=d;v.occupants[0]=d;v.controls.handbrake=true;v.engineOn=true}return v};
  window.clear=()=>{for(const v of [...G.vehicles.list])G.vehicles.remove(v)};return O});
 const cam=(a,b)=>look([X[0]+a[0],a[1],X[1]+a[2]],[X[0]+b[0],b[1],X[1]+b[2]]);
 const S={
 day:[()=>{let i=0;for(const id of Object.keys(__G.vehicles.models)){if(['boat','heli','bus','firetruck','truck'].includes(id))continue;mk(id,-9+(i%7)*3.1,-7+Math.floor(i/7)*7,.5);i++}},.4,[-2,7,16],[0,.3,0]],
 near:[()=>{mk('sport',0,0,.6,{paint:'#d81e2c',mods:{spoiler:'gt',wheels:'coupe',rimColor:'#d4a017',livery:'racing',neon:'#22d3ff'}});const v=mk('police',-4,-1,.6);v.controls.siren=true;mk('taxi',4,-1,.6)},.3,[1,2.1,7],[0,.6,0]],
 big:[()=>{mk('bus',-7,-4,.45);mk('truck',-1.5,-4,.45);mk('firetruck',4,-5,.45);mk('van',1,3,.8);mk('ambulance',6,2,.5);mk('monster',10,-4,.5)},.3,[1,4,16],[1,1.2,0]],
 dmg:[()=>{const v=mk('coupe',0,0,-.5);v.setDoor(0,1);v.setDoor(1,1);const w=mk('sedan',4.2,0,-.5);for(const [x,z] of [[1,2.2],[-1,1.5]]){const c=Math.cos(w.yaw),s=Math.sin(w.yaw);w.damage(150,{type:'explosion',pos:{x:w.pos.x+x*c+z*s,y:.7,z:w.pos.z-x*s+z*c}})}w.vel.set(0,0,0);w.w0=0;const q=mk('hatchback',-4.4,0,-.5);q.damage(9e3,{type:'explosion'})},.8,[0,2.3,8],[0,.6,0]],
 bike:[()=>{mk('bike1',-1.4,0,.9);mk('bike2',.6,0,.9);mk('heli',6,-6,.7);mk('roadster',3.6,1,.6)},.3,[1,2,6.5],[1.5,.9,0]],
 night:[()=>{__G.state.d.time=23;const v=mk('police',-5,-3,.35);v.controls.siren=true;mk('sport',0,0,.35,{mods:{neon:'#b026ff',finish:'pearl'}});mk('sedan',4.5,-3,Math.PI+.35);mk('taxi',9,-4,.35);mk('bus',-10,-8,.35)},1,[1,3.2,12],[0,.8,0]],
 boat:[()=>{__G.state.d.time=10;const B=__G.city.bridges[0];const b=__G.vehicles.spawn('boat',O[0]=(B.x0+B.x1)/2,O[1]=B.z-45,.8,{persistent:true,dirt:0})},.5,null]};
 for(const k in S){if(only&&!only.split(',').includes(k))continue;await g.ev(()=>clear());await g.ev(S[k][0]);await g.sim(S[k][1]);if(S[k][2])await cam(S[k][2],S[k][3]);else{const o=await g.ev(()=>O);await look([o[0]-3,2.6,o[1]+9],[o[0],-1,o[1]])}await g.shot(out+k+'.png')}
 console.log(await g.errors(),g.logs.filter(l=>!/404/.test(l)).slice(0,3).join('\n').slice(0,2500));
}finally{await g.close()}
