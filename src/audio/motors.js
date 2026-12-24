// Vehicle sound. Player: full engine (pulling and overrun layers by rpm), start, gears, limiter, turbo, pops, tyres by ground, wind, brakes, suspension, damage.
// The nearest other vehicles: engine + tyre noise with Doppler from the mixer. Sirens by type of vehicle. Reads vehicle fields only, never writes.
import {CLASSES,classOf,engineMix} from './engines.js';import {hornOf} from './horns.js';
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,NONE={},R=Math.random;
const START={i3:'petrol',i4s:'petrol',i4:'petrol',i6:'petrol',v6t:'big',f6:'big',v8:'big',v8m:'big',v8b:'big',tdi:'diesel',hd:'hd',single:'bike',twin:'bike',four:'bike',boat:'boat'};
const SOFT={grass:1,sand:1,dirt:1,gravel:1,mud:1,forest:1,field:1};
export const NPC_SLOTS=5;
export function createMotors(G,E){
  const M={cls:null,rpm:0,load:0,layers:new Map(),soft:false,onBridge:false,wind:0};let cur=null,gear=1,shift=0,thrOld=0,boost=0,tScan=0,wasOn=false,pops=0,flip=0,miss=0,missT=2,heaveOld=0,tyreRun=0,brakeOld=0,stopped=true,mix=[];
  const own={};const L=(k,name=k)=>own[k]||(own[k]=E.loop(name,{vol:0},'motor'));const quiet=()=>{for(const k in own)own[k].vol=0};
  const slots=Array.from({length:NPC_SLOTS},()=>({v:null,eng:new Map(),roll:null,rpm:0,cls:'',old:0,stop:0})),sir=Array.from({length:3},()=>({v:null,l:null,n:''}));M.clsOf=classOf;
  const setMix=(map,list,vol,pos,cut)=>{for(const l of map.values())l._w=0;for(const [n,g,r] of list){let l=map.get(n);if(!l){l=E.loop(n,{vol:0},'eng');map.set(n,l)}l._w=g*vol;l.rate=r;l.cut=cut}for(const l of map.values()){l.vol=l._w;if(pos)l.set({pos});else l.has=false}};
  const drop=(map,f=.2)=>{for(const l of map.values())l.stop(f);map.clear()};
  const groundOf=v=>{const s=v.surf||'asphalt',wet=(G.sky?.wet||0)>.4;return SOFT[s]?'soft':/cobble|sett|stone/.test(s)||s==='rock'?'cobble':wet?'wet':'asphalt'};
  const dmgOf=v=>v.dmg||NONE,bad=v=>Math.max(dmgOf(v).engine||0,v.health<420?clamp((420-v.health)/420)*.9:0);
  /* ---------- other vehicles ---------- */
  const rel=s=>{drop(s.eng);s.roll?.stop(.2);s.roll=null;s.v=null};
  const sirenOf=v=>/ambul/.test(v.model)?'siren_medic':/fire/.test(v.model)?'siren_fire':v.model==='policesuv'?'siren_wail':'siren';
  function scan(){const P=E.L,list=G.vehicles?.list||[],best=[];
    for(const v of list){if(!v||v===cur||!v.pos||v.wrecked||!(v.engineOn||v.driver&&v.engineOn!==false))continue;const d=(v.pos.x-P.x)**2+(v.pos.z-P.z)**2,heli=v.M?.kind==='heli';if(d>(heli?220*220:78*78))continue;const s=heli?d*.05:d/(1+Math.abs(v.speed||0)*.08);if(best.length<NPC_SLOTS||s<best[best.length-1].s){best.push({v,s});best.sort((a,b)=>a.s-b.s);if(best.length>NPC_SLOTS)best.pop()}}
    for(const s of slots)if(s.v&&!best.some(b=>b.v===s.v))rel(s);
    for(const b of best){if(slots.some(s=>s.v===b.v))continue;const s=slots.find(x=>!x.v);if(!s)break;s.v=b.v;s.cls=classOf(b.v);s.rpm=0;s.stop=0;s.kind=b.v.M?.kind||G.vehicles?.models?.[b.v.model]?.kind||'car'}
    const on=list.filter(v=>v&&v.pos&&!v.wrecked&&v.controls?.siren&&(v.M?v.M.siren!==false:true)&&(v.pos.x-P.x)**2+(v.pos.z-P.z)**2<240*240).sort((a,b)=>Math.hypot(a.pos.x-P.x,a.pos.z-P.z)-Math.hypot(b.pos.x-P.x,b.pos.z-P.z)).slice(0,3);
    for(const s of sir)if(s.v&&!on.includes(s.v)){s.l.stop(.25);s.l=null;s.v=null}for(const v of on){if(sir.some(s=>s.v===v))continue;const s=sir.find(x=>!x.v);if(!s)break;s.v=v;s.l=E.loop(sirenOf(v),{vol:0,pos:v.pos,rate:.985+R()*.03},'siren')}
    // the car next to the player: build its sounds before somebody gets in
    if(!cur){let q=null,m=64;for(const v of list)if(v?.pos&&!v.wrecked){const d=(v.pos.x-P.x)**2+(v.pos.z-P.z)**2;if(d<m){m=d;q=v}}if(q&&q!==near0){near0=q;ahead(q)}}
    // loops asked for by other modules for a vehicle that is voiced here stay silent
    for(const l of E.loops){if(l.own)continue;const n=l.name;if(!/^(eng_|heli|siren|skid)/.test(n)||n==='siren_far')continue;const near=v=>v&&(!l.has||Math.hypot(v.pos.x-l.p.x,v.pos.z-l.p.z)<7);l.mute=near(cur)||slots.some(s=>s.v&&l.has&&near(s.v))||sir.some(s=>s.v&&near(s.v))}}
  let near0=null;const ahead=v=>{const n=classOf(v);if(CLASSES[n])E.want([hornOf(v),START[n]?'start_'+START[n]:'','eng_'+n+'_l0','eng_'+n+'_l1','door_car'],1,2)};
  const revs=(v,C,sp)=>{const n=typeof v.rpm==='number'&&v.rpm<=1.6&&v.rpm>0?v.rpm:.16+.55*((sp%13)/13)*(sp>1?1:0)+sp/110;return C.idle+(C.red-C.idle)*clamp((n-.1)/.9)};
  function others(dt){for(const s of slots){const v=s.v;if(!v)continue;if(v.removed||v.wrecked){rel(s);continue}const sp=Math.abs(v.speed||0),c=v.controls||NONE,thr=clamp(c.throttle||0),C=CLASSES[s.cls],e=bad(v);
      if(!C){setMix(s.eng,[['heli',1,.55+.45*clamp(v.rpm??1)]],1,v.pos,18000);continue}
      const want=revs(v,C,sp);s.rpm+=(want-(s.rpm||want))*Math.min(1,dt*10);if(!s.rpm)s.rpm=want;engineMix(s.cls,s.rpm,sp>1&&thr<.08?0:1,mix);if(mix.length>2){mix.sort((a,b)=>b[1]-a[1]);mix.length=2}const mis=e>.35&&R()<dt*3*e;if(mis)E.play('misfire',{pos:v.pos,vol:.35+.4*e});
      setMix(s.eng,mix,(.17+.5*thr+.14*clamp(sp/20))*(C.air||s.cls==='v8b'?1.35:1)*(mis?.3:1),v.pos,1500+s.rpm*(1+thr));
      if(s.kind==='car'||s.kind==='bike'){if(!s.roll)s.roll=E.loop((G.sky?.wet||0)>.4?'roll_wet':'roll_asphalt',{vol:0},'eng');s.roll.set({pos:v.pos,vol:Math.pow(clamp(sp/24,0,1.3),1.4)*(v.M?.mass>4000?1.5:1),rate:.62+.55*clamp(sp/28,0,1.4)});
        if(sp>4)s.stop=1;else if(sp<.6&&s.stop){s.stop=0;if(C.air)E.play('air_brake',{pos:v.pos,vol:.7});else if((v.id||0)%4===0)E.play('squeak_brake',{pos:v.pos,vol:.5})}
        const sk=v.skid||0;if(sk>.35&&s.old<=.35)E.play('skid',{pos:v.pos,vol:clamp(sk)*.8,dur:.45+.5*sk,cd:.5});s.old=sk}}
    for(const s of sir)if(s.v)s.l.set({pos:s.v===cur?null:s.v.pos,vol:s.v===cur?.4:.85})}
  /* ---------- the player's vehicle ---------- */
  function enter(v){for(const s of slots)if(s.v===v)rel(s);drop(M.layers);cur=v;gear=v&&v.gear||1;boost=0;wasOn=false;M.cls=v?classOf(v):null;tScan=0;pops=0;miss=0;stopped=true;quiet();if(v&&CLASSES[M.cls]){M.rpm=0;const n=M.cls;ahead(v);E.want([0,1,2,3].map(i=>`eng_${n}_l${i}`).concat(CLASSES[n].cyl?[`eng_${n}_o0`,`eng_${n}_o1`]:[],[START[n]?'start_'+START[n]:'','engine_off','gearshift','skid','wind','roll_asphalt']))}}
  function drive(v,dt){const C=CLASSES[M.cls],sp=Math.abs(v.speed||0),c=v.controls||NONE,mod=v.mods||NONE,D=dmgOf(v),loose=v.loose||NONE,e=bad(v),kind=v.M?.kind||G.vehicles?.models?.[v.model]?.kind||'car',on=v.engineOn!==false&&!v.wrecked,thr=on?clamp(Math.max(c.throttle||0,sp<.5&&c.brake>0&&v.speed<0?c.brake:0)):0,P=(n,vol,o)=>E.play(n,{pos:v.pos,vol,...o}),pos=v.pos,wheels=kind==='car'||kind==='bike',air=v.grounded===false||v.wheelsOnGround===0;
    if(on&&!wasOn&&C&&sp<2&&START[M.cls]){if(e>.55)P('start_fail',.9);P('start_'+START[M.cls],.9,{delay:e>.55?.9:0,wait:.6});M.rpm=0}if(!on&&wasOn&&C)P('engine_off',.8);wasOn=on;
    M.load+=(thr-M.load)*Math.min(1,dt*9);const wet=(G.sky?.wet||0)>.4;
    if(C){const top=(G.vehicles?.models?.[v.model]?.kmh||170)/3.6;let n;
      if(typeof v.rpm==='number'&&v.rpm<=1.6)n=v.rpm;else{const N=C.gears,gt=g=>top*Math.pow(g/N,.82);let g=clamp(gear,1,N)|0;if(sp>gt(g)*(.72+.24*thr)&&g<N)g++;else if(g>1&&sp<gt(g-1)*(.5+.16*thr))g--;if(g!==gear){gear=g;shift=.16}n=.13+.85*sp/gt(g)+(sp<2?thr*.4:0)}
      const petrol=!C.diesel&&C.cyl,hot=(C.pops||0)+.35*(mod.engine|0)+(mod.exhaust?.4:0),charged=mod.turbo||C.turbo,g=v.gear;
      if(typeof g==='number'&&g!==gear){if(g>0&&gear>0){shift=C.air?.32:.14;P(C.air?'gearshift_air':'gearshift',.8);if(g>gear&&charged&&boost>.4)P(C.air?'air_brake':'blowoff',C.air?.25:.7);if(petrol&&hot>.7&&n>.55&&M.load>.5&&R()<.7)P('backfire',.45,{cd:.35})}gear=g}
      shift=Math.max(0,shift-dt);const lim=n>.985&&thr>.6;flip^=1;
      const want=C.idle*(1+.012*Math.sin(G.time*7.3)+(e>.3?.09*e*Math.sin(G.time*11.7+3*Math.sin(G.time*2.3)):0))+(C.red-C.idle)*clamp((n-.13)/.87,0,1.04);M.rpm+=(want-M.rpm)*Math.min(1,dt*(M.rpm<C.idle*.9?6:18));
      boost+=((charged?thr*clamp(n*1.4)*(C.turbo||1):0)-boost)*Math.min(1,dt*(thr>.2?2.2:7));
      if(thrOld>.6&&thr<.15){if(boost>.4&&!C.diesel)P('blowoff',.5+.5*boost);if(petrol&&hot>.4&&n>.45)pops=.5+.8*n}thrOld=thr;
      if(pops>0){pops-=dt;if(thr>.2)pops=0;else if(R()<dt*7*Math.min(1.6,hot))P(R()<.18*hot?'backfire':'crackle',.35+.4*R(),{cd:.05})}
      // damaged engine: single cylinders drop out, sometimes it bangs in the exhaust
      if(e>.25&&on){if((missT-=dt)<=0){missT=(.12+1.6*R())*(1.25-e);miss=.05+.09*R();P('misfire',.3+.5*e*R())}}miss=Math.max(0,miss-dt);
      const vol=on?(.55+.4*M.load+.12*clamp(n))*(shift>0?.5:1)*(lim&&flip?.4:1)*(miss>0?.25:1)*(1+(mod.engine|0)*.05)*({twin:1.06,big:1.2,quad:1.12,side:1.16}[mod.exhaust]||1)*(loose.includes?.('exhaust')?1.35:1):0;if(lim&&hot>.5&&R()<dt*5)P('crackle',.5);
      engineMix(M.cls,Math.max(C.idle*.35,M.rpm),M.load,mix);setMix(M.layers,mix,vol,null,1500+M.rpm*(M.load*2.4+.7)+M.load*3000);
      const T=L('turbo');T.vol=on&&charged?boost*boost*(C.diesel?.8:1):0;T.rate=.55+.75*clamp(boost*n*1.3);
      if(C.air){if(sp>3)stopped=false;else if(sp<.4&&!stopped){stopped=true;P('air_brake',.9)}}}
    else{M.rpm+=((on?1:0)-M.rpm)*Math.min(1,dt*.7);const l=on?.6+.4*clamp(sp/20+Math.abs(c.lift||0)*.4):.5;setMix(M.layers,M.rpm>.03?[['heli',1,.4+.6*M.rpm+.05*(c.lift||0)]]:[],.85*l*clamp(M.rpm*1.4),null,18000)}
    /* tyres */
    let sk=0;if(wheels&&!air){if(typeof v.skid==='number')sk=v.skid<.12?0:clamp(v.skid);else if(typeof v.slip==='number')sk=clamp((v.slip-.25)*1.3);else if(v.vel){const lat=Math.abs(-Math.cos(v.yaw)*(v.vel.x||0)+Math.sin(v.yaw)*(v.vel.z||0));sk=clamp((lat-2.4)/6);if(c.handbrake&&sp>5)sk=Math.max(sk,.6);if(c.brake>.9&&v.speed>9)sk=Math.max(sk,.22)}}
    const gr=M.soft&&!v.surf?'soft':groundOf(v),ty=v.tyres,flat=ty?[0,1,2,3].filter(i=>!ty[i]).length:0;tyreRun=flat?tyreRun+sp*dt:0;const rim=flat&&tyreRun>140;
    const ro=wheels&&!air?Math.pow(clamp(sp/30,0,1.5),1.25):0,rate=.6+.6*clamp(sp/32,0,1.4);
    L('roll_asphalt').vol=gr==='asphalt'?ro*1.25:0;L('roll_wet').vol=gr==='wet'?ro*1.35:0;L('roll_gravel').vol=gr==='soft'?clamp(sp/12)*.9:0;L('roll_cobble').vol=gr==='cobble'?clamp(sp/14)*1.1:0;for(const k of ['asphalt','wet','gravel','cobble'])own['roll_'+k].rate=rate;own.roll_gravel.cut=v.surf==='grass'?1500:v.surf==='sand'?2400:9000;
    L('roll_flat').vol=flat&&!rim&&wheels&&!air?clamp(sp/7)*1.1:0;own.roll_flat.rate=.45+sp/22;L('roll_rim').vol=rim&&wheels&&!air?clamp(sp/9)*.9:0;own.roll_rim.rate=.6+sp/40;
    const S=L('skid'),W=L('skid_wet'),G2=L('skid_dirt');S.vol=gr==='asphalt'||gr==='cobble'?sk*.9:0;S.rate=.84+.22*sk+.05*clamp(sp/30);W.vol=gr==='wet'?sk:0;W.rate=.8+sp/70;G2.vol=gr==='soft'?Math.max(sk,(v.wheelspin||0)>.3?.6:0):0;G2.rate=.85+sp/60;
    const br=c.brake||0,old=((v.id||0)*7%10)/10;L('brake_squeal').vol=wheels&&!air&&br>.35&&v.speed>.8&&sp<11?Math.sin(Math.PI*clamp(sp/11))*(.25+.6*old+.6*(D.susp||0))*clamp(br*1.2):0;own.brake_squeal.rate=.92+.12*old+sp*.004;
    if(br<.1&&brakeOld>.5&&sp<.4&&C?.air)P('air_brake',.7);brakeOld=br;
    L('bridge_hum').vol=wheels&&M.onBridge?clamp(sp/22)*1.1:0;own.bridge_hum.rate=.55+sp/34;
    // suspension: jolt of the body
    const hv=v.heave||0,j=dt>0?Math.abs(hv-heaveOld)/dt:0;heaveOld=hv;if(wheels&&j>.42&&sp>1)P((D.susp||0)>.35?'susp_bad':'susp',clamp(j*.7,.2,1),{cd:.13,pos:null});
    /* loose bodywork: rattles standing still with the engine, drags when it touches the road */
    const body=Math.max(D.front||0,D.rear||0,D.left||0,D.right||0,D.roof||0),nl=loose.length||0,shake=clamp(sp/18)+(on?.12+.15*M.load:0)+clamp(j*.6);L('rattle').vol=clamp((body>.18?body*.7:0)+nl*.25)*shake*1.2;own.rattle.rate=.85+.3*clamp(sp/30)+.1*body;
    let dragM=0,dragP=0;for(let i=0;i<nl;i++){const k=String(loose[i]);if(/bump/i.test(k))dragP=1;else if(/exhaust|door|side/i.test(k))dragM=Math.max(dragM,.45);else if(/hood|bonnet|trunk|boot|lid|tail/i.test(k)&&R()<dt*clamp(sp/14)*3.2)P('cr_tick',.4+.4*R(),{rate:.75+.2*R(),cd:.18})}if((D.susp||0)>.75)dragM=Math.max(dragM,.6);
    L('drag_metal').vol=air?0:dragM*clamp((sp-1.2)/8);own.drag_metal.rate=.7+.5*clamp(sp/25);L('scrape_plastic').vol=air?0:dragP*clamp((sp-1.2)/8);own.scrape_plastic.rate=.75+.5*clamp(sp/25);
    L('steam').vol=e>.45&&on?clamp((e-.35)*1.4):0;
    return clamp((sp-7)/42)**1.25*(kind==='bike'||kind==='boat'||v.M?.open||G.vehicles?.models?.[v.model]?.open?1.35:.75)}
  M.update=dt=>{const v=G.player?.vehicle||null;if(v!==cur){if(cur&&!v){if(wasOn&&CLASSES[M.cls]&&!cur.wrecked)E.play('engine_off',{pos:cur.pos,vol:.7,delay:.15})}enter(v)}
    if((tScan-=dt)<=0){tScan=.3;scan()}
    let wind=0;if(v)wind=drive(v,dt)||0;else{quiet();thrOld=boost=0;M.rpm=0}
    const w=L('wind');w.vol=Math.max(wind*1.6,M.wind||0);w.rate=.8+wind*.7;
    // the nearest fire
    let fv=null,fd=1600;for(const q of G.vehicles?.list||[]){if(!q.pos||!(q.fireT||q.wrecked&&q.burnt>0&&G.time-(q.wreckT||0)<32))continue;const d=(q.pos.x-E.L.x)**2+(q.pos.z-E.L.z)**2;if(d<fd){fd=d;fv=q}}const F=L('fire');F.vol=fv?1:0;if(fv)F.set({pos:fv.pos});
    others(dt)};
  M.own=own;M.slots=slots;return M}
