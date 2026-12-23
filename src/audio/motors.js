// Vehicle sound: gear/rpm driven 3-layer engine for the player's vehicle, single layer for the nearest others, sirens, skids, wind, turbo, bridge hum.
import {CLASSES} from './engines.js';
const LV=['lo','mid','hi'],clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,SKIP={};
const guess=id=>/heli/.test(id)?'heli':/boat/.test(id)?'boat':/bike2/.test(id)?'bike':/bike/.test(id)?'chopper':/truck|bus|van|ambul/.test(id)?'diesel':/sport/.test(id)?'sport':/coupe|muscle|pickup|suv|offroad/.test(id)?'v8':/compact|hatch/.test(id)?'compact':'sedan';
export function createMotors(G,E){
  const M={cls:null,rpm:0,load:0,layers:[]};let cur=null,gear=1,shift=0,thrOld=0,boost=0,tScan=0,wasOn=false;
  const own={};const L=(k,name)=>own[k]||(own[k]=E.loop(name,{vol:0},k));
  const slots=Array.from({length:4},()=>({v:null,l:null,c:''})),sir=Array.from({length:3},()=>({v:null,l:null}));
  const clsOf=v=>{const m=G.vehicles?.models?.[v.model],e=m&&m.engine;return e&&(CLASSES[e]||e==='heli')?e:guess(String(v.model))};M.clsOf=clsOf;
  const setLayers=c=>{if(M.cls===c)return;for(const l of M.layers)l.stop(.15);M.cls=c;M.layers=c&&CLASSES[c]?LV.map(x=>E.loop(`eng_${c}_${x}`,{vol:0},'eng')):c==='heli'?[E.loop('heli',{vol:0},'eng')]:[]};
  // an engine/heli/siren/skid loop started by another module close to (or without position while driving) a vehicle we already voice is muted, ours wins
  const dedupe=()=>{for(const l of E.loops){if(l.own)continue;const n=l.name;const eng=n.startsWith('eng_')||n==='heli',si=n.startsWith('siren')&&n!=='siren_far',sk=n==='skid'||n==='skid_dirt';if(!eng&&!si&&!sk)continue;let m=false;const near=v=>v&&(!l.has||Math.hypot(v.pos.x-l.p.x,v.pos.z-l.p.z)<7);if(eng){m=near(cur)&&M.layers.length>0;for(const s of slots)if(s.v&&l.has&&near(s.v))m=true}else if(si){for(const s of sir)if(s.v&&near(s.v))m=true}else m=near(cur);l.mute=m}};
  const rel=(s)=>{if(s.l)s.l.stop(.25);s.l=null;s.v=null};
  function scan(){const P=E.L,list=G.vehicles?.list||[];
    // nearest running vehicles
    const best=[];for(const v of list){if(!v||v===cur||!v.pos||v.wrecked||!(v.engineOn||v.driver&&v.engineOn!==false))continue;const d=(v.pos.x-P.x)**2+(v.pos.z-P.z)**2;if(d>(v.M?.kind==='heli'?190*190:75*75))continue;if(best.length<4||d<best[best.length-1].d){best.push({v,d});best.sort((a,b)=>a.d-b.d);if(best.length>4)best.pop()}}
    for(const s of slots)if(s.v&&!best.some(b=>b.v===s.v))rel(s);
    for(const b of best){if(slots.some(s=>s.v===b.v))continue;const s=slots.find(x=>!x.v);if(!s)break;const c=clsOf(b.v);if(c==='heli'&&E.loops.some(l=>!l.own&&l.name==='heli'))continue;s.v=b.v;s.c=c;s.l=E.loop(c==='heli'?'heli':`eng_${c}_mid`,{vol:0,pos:b.v.pos},'npc')}
    const on=list.filter(v=>v&&v.pos&&!v.wrecked&&v.controls&&v.controls.siren&&(v.pos.x-P.x)**2+(v.pos.z-P.z)**2<300*300).sort((a,b)=>Math.hypot(a.pos.x-P.x,a.pos.z-P.z)-Math.hypot(b.pos.x-P.x,b.pos.z-P.z)).slice(0,3);
    for(const s of sir)if(s.v&&!on.includes(s.v))rel(s);for(const v of on){if(sir.some(s=>s.v===v))continue;const s=sir.find(x=>!x.v);if(!s)break;s.v=v;s.l=E.loop(/ambul|fire/.test(v.model)?'siren_yelp':'siren',{vol:0,pos:v.pos,rate:.97+Math.random()*.06},'siren')}
    dedupe()}
  M.update=dt=>{const pl=G.player,v=pl&&pl.vehicle||null;
    if(v!==cur){cur=v;gear=v&&v.gear||1;boost=0;wasOn=false;setLayers(v?clsOf(v):null);tScan=0}
    if((tScan-=dt)<=0){tScan=.3;scan()}
    let sk=0,skD=0,wind=0;
    if(v){const C=CLASSES[M.cls],sp=Math.abs(v.speed||0),c=v.controls||SKIP,mod=v.mods||SKIP,on=v.engineOn!==false&&!v.wrecked,thr=on?clamp(Math.max(c.throttle||0,sp<.5&&c.brake>0&&v.speed<0?c.brake:0)):0;
      if(on&&!wasOn&&C&&sp<2)E.play('starter',{pos:v.pos,vol:.8});wasOn=on;
      M.load+=(thr-M.load)*Math.min(1,dt*9);
      if(C){const top=(G.vehicles?.models?.[v.model]?.kmh||170)/3.6;let n;
        if(typeof v.rpm==='number'&&v.rpm<=1.6)n=v.rpm;else{const N=C.gears,gt=g=>top*Math.pow(g/N,.82);let g=clamp(gear,1,N)|0;if(sp>gt(g)*(.72+.24*thr)&&g<N)g++;else if(g>1&&sp<gt(g-1)*(.5+.16*thr))g--;if(g!==gear){gear=g;shift=.16}n=.13+.85*sp/gt(g)+(sp<2?thr*.4:0)}
        const g=v.gear;if(typeof g==='number'&&g!==gear){if(g>0&&gear>0){shift=.15;E.play('gearshift',{pos:v.pos,vol:.7});if(g>gear&&mod.turbo)E.play('blowoff',{pos:v.pos});if(g<gear&&n>.6&&(M.cls==='sport'||M.cls==='v8'))E.play('backfire',{pos:v.pos,vol:.4,cd:.8})}gear=g}
        shift=Math.max(0,shift-dt);const want=C.idle*(1+.02*Math.sin(G.time*7.3))+(C.red-C.idle)*clamp((n-.13)/.87,0,1.06);M.rpm+=(want-M.rpm)*Math.min(1,dt*18);
        boost+=((mod.turbo?thr*clamp(n*1.3):0)-boost)*Math.min(1,dt*3);
        if(thrOld>.7&&thr<.15){if(boost>.45)E.play('blowoff',{pos:v.pos});else if(n>.7&&/sport|v8|bike|chopper/.test(M.cls)&&(mod.engine|0)+(M.cls==='sport'?1:0)>0)E.play('backfire',{pos:v.pos,vol:.55,cd:1.2})}thrOld=thr;
        const r=C.rpm,x=Math.log(Math.max(200,M.rpm)),l0=Math.log(r[0]),l1=Math.log(r[1]),l2=Math.log(r[2]);const m=clamp((x-l0)/(l1-l0)),h=clamp((x-l1)/(l2-l1));
        const vol=on?(.42+.5*M.load+.22*h)*(shift>0?.55:1)*(1+(mod.engine|0)*.05)*({twin:1.06,big:1.2,quad:1.12,side:1.16}[mod.exhaust]||1):0,cut=700+M.rpm*(M.load*2.2+.45)+M.load*2600,W=[Math.sqrt(1-m),Math.sqrt(m*(1-h)),Math.sqrt(h)];
        for(let i=0;i<3;i++){const q=M.layers[i];q.has=false;q.vol=vol*W[i];q.rate=M.rpm/r[i];q.cut=cut}
        L('turbo','nitro').vol=0}
      else if(M.layers[0]){const q=M.layers[0],lift=on?.6+.4*clamp(sp/20+Math.abs(c.lift||0)*.4):0;M.rpm+=((on?1:0)-M.rpm)*Math.min(1,dt*.7);q.has=false;q.vol=.6*lift*clamp(M.rpm*1.4);q.rate=.45+.55*M.rpm+.06*(c.lift||0)}
      if(typeof v.skid==='number')sk=v.skid<.12?0:clamp(v.skid);else if(typeof v.slip==='number')sk=clamp((v.slip-.25)*1.3);else if(v.vel){const sx=v.vel.x||0,sz=v.vel.z||0,lat=Math.abs(-Math.cos(v.yaw)*sx+Math.sin(v.yaw)*sz);sk=clamp((lat-2.4)/6);if(c.handbrake&&sp>5)sk=Math.max(sk,.6);if(c.brake>.9&&v.speed>9)sk=Math.max(sk,.22)}
      const k=G.vehicles?.models?.[v.model]?.kind;if(k==='boat'||k==='heli'||(v.wheelsOnGround===0))sk=0;
      const e=v.pos,br=k==='car'||k==='bike'||!k?M.onBridge:false;L('bridge','bridge_hum').vol=br?clamp(sp/22)*.75:0;own.bridge.rate=.55+sp/34;
      if(sk>.05&&M.soft){skD=sk;sk=0}if((G.sky?.wet||0)>.4)sk*=.45;
      wind=clamp((sp-9)/45)**1.2*(G.vehicles?.models?.[v.model]?.open?1:.55)}
    else{if(own.bridge)own.bridge.vol=0;boost=0;thrOld=0}
    const S=L('skid','skid');S.vol=sk*.8;S.rate=.86+sk*.25;S.has=false;const SD=L('skidd','skid_dirt');SD.vol=skD;SD.has=false;
    const w=L('wind','wind');w.vol=Math.max(wind*1.5,M.wind||0);w.rate=.8+wind*.9;
    for(const s of slots)if(s.v){const q=s.v,C=CLASSES[s.c],sp=Math.abs(q.speed||0);s.l.set({pos:q.pos});if(!C){s.l.vol=.8;continue}const n=typeof q.rpm==='number'&&q.rpm<=1.6&&q.rpm>0?q.rpm:.16+.55*((sp%13)/13)*(sp>1?1:0)+sp/110;const rpm=C.idle+(C.red-C.idle)*clamp(n);s.l.rate=Math.max(.42,rpm/C.rpm[1]);s.l.vol=.36+.3*clamp(q.controls?.throttle||0)+.2*clamp(sp/20);s.l.cut=1100+rpm*.9}
    for(const s of sir)if(s.v){s.l.set({pos:s.v.pos,vol:s.v===cur?.42:.8})}};
  M.own=own;return M}
