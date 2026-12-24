// Viewpoints and the Ferris wheel: stand still for a moment, the camera looks over the bay. Each new viewpoint pays once.
import {VIEWS} from '../world/regions/play.js';
export default function(G,A,K){const V=G.THREE.Vector3,seen=()=>K.bag('aussicht',{got:[]});let run=null;const M={list:VIEWS,get running(){return run?.id||null},left:()=>VIEWS.filter(v=>!seen().got.includes(v.id))};
 const stop=ok=>{const r=run;if(!r)return;run=null;if(r.wheel)r.wheel.speed=1;K.safe(()=>G.camera.release(!r.wheel&&ok));if(!G.player.dead)K.safe(()=>G.player.control?.(true));if(ok)r.done?.()};
 const begin=r=>{if(run||K.busy()||K.indoor()||G.player.vehicle||G.player.dead||(G.police?.stars||0)>0)return false;run=Object.assign(r,{t:0,p:G.player.pos.clone()});K.safe(()=>G.player.control?.(false));K.safe(()=>G.player.stop?.());return true};
 /** slow pan over the bay, 9 seconds; a tap on the action button or walking on ends it */
 M.look=v=>{if(run)return false;const y=K.ground(v.x,v.z)+v.h,a=new V(v.at[0],v.at[2],v.at[1]),f=new V(v.x,y,v.z),d=a.clone().sub(f).setY(0).normalize(),s=new V(-d.z,0,d.x);if(!begin({id:v.id,len:9,done(){const S=seen();if(S.got.includes(v.id))return;S.got.push(v.id);const n=S.got.length,all=n===VIEWS.length,pay=200+n*25+(all?12000:0);G.state.earn(pay,'Aussichtspunkt');K.banner(all?'Alle Aussichtspunkte':v.name,`${n} von ${VIEWS.length} Aussichtspunkten`,'pass');G.bus.emit('viewpoint',{id:v.id,n})}}))return false;
  const p0=f.clone().addScaledVector(s,-1.6).addScaledVector(d,1.5),p1=f.clone().addScaledVector(s,1.6).addScaledVector(d,2.6).setY(y+1.2),l0=a.clone().addScaledVector(s,-f.distanceTo(a)*.16),l1=a.clone().addScaledVector(s,f.distanceTo(a)*.1);G.player.face?.(Math.atan2(d.x,d.z));K.safe(()=>G.camera.cut({pos:p0,look:l0,fov:52}));K.safe(()=>G.camera.cut({pos:p1,look:l1,fov:42,dur:8.6,ease:'inout'}));K.toast(v.name,'info','flag');return true};
 /** one turn in a cabin */
 const wheel=()=>G.world?.marks?.fx?.wheel;
 M.ride=()=>{const w=wheel();if(!w)return false;if(G.state.funds()<8){K.toast('Eine Runde kostet 8 $.','warn');return false}if(!begin({id:'rad',wheel:w,cab:w.bottom(),len:60,u:0}))return false;w.speed=1.7;G.state.spend(8,'Riesenrad');K.toast('Eine Runde Riesenrad. Weiterlaufen beendet die Fahrt.','info','star');return true};
 const p=new V(),l=new V();
 for(const v of VIEWS)K.spot({x:v.x,z:v.z,label:'Aussicht genießen',name:'Aussicht: '+v.name,color:'#8fd0ff',blip:'flag',r:1.6,when:()=>!run,fn:()=>M.look(v)});
 const w=wheel();if(w)K.spot({x:w.x+9,z:w.z+12,label:'Riesenrad fahren (8 $)',name:'Riesenrad',color:'#ffd36a',blip:'star',r:1.8,when:()=>!run,fn:()=>M.ride()});
 M.update=dt=>{if(!run)return;run.t+=dt;const I=G.input,mv=I?Math.hypot(I.move?.x||0,I.move?.y||0):0;
  if(run.wheel){const u=run.wheel.seat(run.cab,p),done=run.t>10&&(u>.985||u<.05);p.y-=.75;p.z-=5.2;l.set(p.x+90-180*u,p.y-26*Math.sin(Math.PI*u)-3,p.z-160);K.safe(()=>G.camera.cut({pos:p,look:l,fov:60}));if(done)return stop(true)}
  if(G.player.dead||G.player.pos.distanceTo(run.p)>2.5)return stop(false);if(run.t>run.len||run.t>1.2&&mv>.4)stop(run.t>run.len||!run.wheel&&run.t>3)};
 M.onStart=()=>stop(false);return M}
