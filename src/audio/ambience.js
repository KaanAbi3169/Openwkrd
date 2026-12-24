// Ambience: decides from city data (district, biome, areas, bridges, water, streets), clock and weather what the place sounds like. No fixed coordinates.
import {clamp} from '../core/util.js';
const rnd=(a,b)=>a+Math.random()*(b-a);
/** what belongs to a place. city: traffic bed; leaf, birds, insects: nature; env: reverb; the rest are beds of that name; ev: events per minute */
export const PLACES={
  downtown:{city:1,birds:.08,env:'street',wet:.5,life:.24,ev:{taxi:3,sirene:.8,ubahn:.8}},
  neon:{city:1,env:'street',wet:.55,life:.4,night:1,ev:{taxi:3,sirene:1,ubahn:.8}},
  altstadt:{city:.62,birds:.2,env:'street',wet:.6,life:.24,ev:{kraehe:.3,taxi:1,sirene:.5,dose:.3}},
  gosse:{city:.72,birds:.08,env:'street',wet:.5,life:.08,ev:{taxi:1.4,sirene:1.1,hund:1.2,dose:.9,schuss:.35,ubahn:.5}},
  hafen:{city:.42,harbour:1,industry:.35,env:'open',wet:.35,ev:{kran:1.3,hund:.7,schiff:.8,taxi:.4}},
  suedpier:{city:.42,harbour:.9,birds:.1,env:'open',wet:.25,life:.12,ev:{schiff:.8,taxi:.5}},
  gartenstadt:{city:.3,leaf:.6,birds:.75,insects:.8,env:'open',wet:.22,ev:{kraehe:.4,hund:1,taxi:.3}},
  strand:{city:.26,breeze:.7,birds:.08,insects:.35,env:'open',wet:.15,life:.3,ev:{}},
  sonnenberg:{city:.1,leaf:.9,breeze:.5,birds:.9,insects:1,env:'open',wet:.22,ev:{kraehe:.5,hund:.5,eule:.6}},
  industry:{city:.35,industry:1,env:'street',wet:.42,ev:{kraehe:.3,kran:1.4,zug:.5,hund:.4,taxi:.3}},
  forest:{city:.04,leaf:1,birds:1,insects:.9,env:'forest',wet:.45,ev:{kraehe:1,eule:1,flugzeug:.15}},
  airport:{city:.3,airport:1,breeze:.5,env:'open',wet:.3,ev:{kraehe:.5,flugzeug:1.6}},
  coast:{city:.05,breeze:1,insects:.5,env:'open',wet:.15,ev:{schiff:.5}},
  farmland:{city:.05,farm:1,breeze:.8,leaf:.35,birds:.6,insects:1,env:'open',wet:.15,ev:{kraehe:1.3,kuh:1,hund:.4,eule:.4,flugzeug:.2,zug:.25}},
  mountain:{city:.02,breeze:1,leaf:.4,birds:.3,insects:.3,env:'open',wet:.4,ev:{kraehe:.8,flugzeug:.2}}};
/** unknown ids of new regions: by words in the name */
const WORDS=[[/indust|fabrik|werk|refin|raffin/,'industry'],[/forest|wald|wood/,'forest'],[/air|flug/,'airport'],[/coast|küste|kueste|cliff|bucht|beach/,'coast'],[/farm|feld|land|acker|dorf|village/,'farmland'],[/mount|berg|fels|desert/,'mountain'],[/port|dock|harbo/,'hafen']];
const memo={};export const placeOf=d=>PLACES[d]||(memo[d]??=PLACES[(WORDS.find(([re])=>re.test(String(d||'').toLowerCase()))||[0,'downtown'])[1]]);
const LIVELY={club:.9,bar:.8,casino:.8,casino_small:.6,restaurant:.75,cafe:.5,burger:.6,hotel:.25,cardealer:.12,bank:.25,hospital:.18,police:.18,clothing:.15},BIG=/bank|casino|warehouse|club|hospital|police|cardealer|garage|church|museum|hall/;
const EV={taxi:[40,120],hund:[25,75],dose:[9,24],schuss:[230,420],kran:[45,130],eule:[18,55],kuh:[40,110],kraehe:[18,70],zug:[120,320]};
export function createAmbience(G,E,M,H){
  const own={},T={},tgt={},A={place:'',tgt,noise:0,env:'open',d:'downtown'};let tScan=0,ps={x:0,y:0,z:0},water=null,surf=false,wd=1e9,sq=null,sqd=1e9,clubs=null,club=null,lp=0,under=false;
  const loop=(k,name=k)=>own[k]||(own[k]=E.loop(name,{vol:0},'amb'));
  const every=(k,a,b,dt)=>{T[k]=(T[k]??rnd(a*.3,b*.7))-dt;if(T[k]<=0){T[k]=rnd(a,b);return true}return false};
  const at=(r0,r1,h=6)=>{const a=Math.random()*6.283,r=rnd(r0,r1);ps.x=E.L.x+Math.sin(a)*r;ps.z=E.L.z+Math.cos(a)*r;ps.y=E.L.y+h;return ps};
  const inRect=(a,x,z)=>{const c=G.city,x0=c.XS[a.i0],x1=c.XS[a.i1+1],z0=c.ZS[a.j0],z1=c.ZS[a.j1+1];return{x:(x0+x1)/2,z:(z0+z1)/2,d:Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1))}};
  function scan(){const c=G.city,L=E.L,x=L.x,z=L.z,h=c.baseHeight||c.height,sea=(c.SEA??-1.2);
    A.d=c.biomeAt?.(x,z)||c.districtAt(x,z);M.onBridge=under=false;for(const b of c.bridges||[])if(x>b.x0-4&&x<b.x1+4&&Math.abs(z-b.z)<b.w/2+3){const deck=c.height?.(x,z)??0;if(L.y<deck-2.5)under=true;else M.onBridge=true;break}
    for(const t of c.tunnels||[])if(x>t.x0&&x<t.x1&&z>t.z0&&z<t.z1)under=true;
    // nearest water on 12 rays; surf = open beach, otherwise river/harbour
    wd=1e9;for(let r=6;r<=130&&wd>1e8;r+=r<40?8:18)for(let k=0;k<12;k++){const a=k*.5236,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(h(X,Z)<sea){wd=r;water=water||{x:0,y:0,z:0};water.x=X;water.y=sea;water.z=Z;break}}if(wd>1e8)water=null;
    surf=!!water&&/strand|coast|küste|beach/.test(c.biomeAt?.(water.x,water.z)||c.districtAt(water.x,water.z));
    sq=null;sqd=1e9;let park=1e9;for(const a of c.areas||[]){const q=inRect(a,x,z);if(a.type==='square'){if(q.d<sqd){sqd=q.d;sq=q}}else park=Math.min(park,q.d)}A.park=park;
    if(!clubs)clubs=['club','casino'].flatMap(k=>(c.pois?.[k]||[]).map(i=>c.buildings[i]).filter(Boolean)).concat(c.buildings.filter(b=>b.kind==='club'&&!b.poi));
    club=null;let cd=60;for(const b of clubs){const d=Math.hypot(b.door.x-x,b.door.z-z);if(d<cd){cd=d;club=b}}
    const e=c.nearestEdge?.(x,z);M.soft=!!e&&!M.onBridge&&e.dist>(e.edge.w/2+4.5)&&(park<1||surf||A.d==='sonnenberg')}
  A.update=dt=>{const L=E.L,I=G.interiors?.current,sky=G.sky||{},v=G.player?.vehicle,car=!!v,open=car&&(G.vehicles?.models?.[v.model]?.open||/bike|boat/.test(v.model));for(const k in tgt)tgt[k]=0;
    const h=G.state.d.time,night=clamp(sky.night??(h<6||h>20?1:0)),rain=clamp(sky.rain??(/rain|storm/.test(sky.weather)?1:0)),storm=sky.weather==='storm'?.25+.75*rain:0,deep=h>1&&h<5?.5:1;
    if(!I&&(tScan-=dt)<=0){tScan=.6;scan()}
    if(I){const k=I.kind||I.building?.kind||'',lively=LIVELY[k]||0,big=BIG.test(k);A.place='innen:'+k;tgt.room=1;tgt.hum=/bank|police|hospital|burger|kiosk|garage|warehouse|club|office/.test(k)?.55:.2;if(/garage|warehouse|workshop/.test(k))tgt.garage=1;if(/club|bar|restaurant|casino/.test(k))tgt.crowd_bar=lively*.9;else tgt.crowd=lively*.7;tgt.rain_roof=rain*.4;tgt.city=.14;M.wind=0;for(const n of ['crowd','crowd_bar'])if(own[n])own[n].has=false;A.env=big?'hall':'room';E.setEnv(A.env,big?.5:.32)}
    else{const d=A.d||'downtown',Q=placeOf(d),inPark=A.park<1,busy=(Q.city??.5)*(inPark?.42:1)*(M.onBridge?.6:1),shore=water?clamp(1-wd/120):0,day=1-night,dry=1-rain*.85,dawn=h>4.5&&h<9?1.35:1,green=A.park<30?1:0;A.place=under?'tunnel':M.onBridge?'brücke':inPark?'park':sqd<4?'platz':surf&&wd<60?'strand':water&&wd<45?'wasser':d;
      A.env=under?'tunnel':inPark||surf&&wd<60||M.onBridge?'open':Q.env||'street';E.setEnv(A.env,(under?.95:inPark?.25:Q.wet??.4)*(car&&!open?.55:1));
      const c0=busy*(1-.4*night*(Q.night?0:1))*deep;tgt.city=c0*(night>.5&&!Q.night?.55:1);tgt.night=busy*night*.9;
      tgt.birds=day*dry*dawn*Math.max(green,Q.birds||0);tgt.crickets=night*dry*Math.max(A.park<25?.8:0,Q.insects||0);tgt.trees=Math.max(green*.6,Q.leaf||0)*(.55+.45*storm+.2*rain);tgt.breeze=Math.max(Q.breeze||0,shore*.4);
      for(const n of ['farm','industry','airport','harbour'])if(Q[n])tgt[n]=Q[n]*(n==='farm'?day*dry:n==='industry'?1-.45*night:1);
      if(water){(surf?loop('waves'):loop('river')).set({pos:water});if(surf)tgt.waves=1+storm*.4;else tgt.river=clamp(1.15-wd/70)}
      if(M.onBridge)tgt.river=Math.max(tgt.river||0,.6);if(under){tgt.drips=1;tgt.city*=.6}
      // crowds: big square, night life, boardwalk, shopping hours
      const sqv=sq?clamp(1-sqd/90):0,life=d==='neon'?.35+.4*night:d==='strand'&&surf?.4*day:(Q.life||0)*day;tgt.crowd=Math.max(sqv*.95,life)*dry*deep;const cr=loop('crowd');if(sqv>life&&sqd>1&&sq)cr.set({pos:{x:sq.x,y:L.y,z:sq.z}});else cr.has=false;
      if(sq&&sqd<100){tgt.screens=.5+.5*night;loop('screens').set({pos:sqd<6?{x:L.x,y:L.y+9,z:L.z}:{x:sq.x,y:L.y+9,z:sq.z}})}
      if(club&&(h>19||h<6)){tgt.club_thump=1;loop('club_thump').set({pos:club.door,cut:520})}
      tgt.rain=(under?.25:car?.35:1)*rain*(1+.7*storm);tgt.rain_roof=car&&!open&&!under?rain*(.95+.4*storm):0;tgt.rain_leaves=rain*Math.max(green,Q.leaf||0)*.8*(car?.4:1);const high=clamp((L.y-8)/40);M.wind=clamp(.1*shore+(M.onBridge?.35:0)+storm*.45+high*.5+(sky.weather==='cloudy'?.06:0))*(car?.4:1);
      if(G.started&&!G.paused)events(dt,Q,{car,night,day,rain,deep})}
    const k=1-Math.exp(-dt*1.6);for(const n in tgt){if(!tgt[n]&&!own[n])continue;const l=loop(n);l.vol+=(tgt[n]-l.vol)*k;if(l.vol<.004&&tgt[n]===0)l.vol=0}
    // ambience colour: muffled indoors, slightly closed in a car
    const f=I?650:car&&!open?3800:18000;if(E.ready&&f!==lp){lp=f;E.ambLp.frequency.setTargetAtTime(f,E.ctx.currentTime,.12);E.ambG.gain.setTargetAtTime(I?.8:car?.75:1,E.ctx.currentTime,.12)}};
  function events(dt,Q,{car,night,day,rain,deep}){const L=E.L,e=Q.ev||{},quiet=car?.6:1,go=n=>{const r=(e[n]||0)*(n==='hund'||n==='schuss'||n==='eule'?night>.4?1.4:n==='hund'?.35:0:n==='taxi'?deep*(rain>.5?.7:1):n==='kuh'||n==='kraehe'?day:1);return r>0&&every(n,38/r,95/r,dt)};
    if(go('taxi'))H.far(at(...EV.taxi),quiet);if(go('sirene'))E.play('siren_far',{vol:quiet*rnd(.6,1),rate:rnd(.94,1.05),dur:rnd(6,13)});
    if(!car&&A.park>4&&go('ubahn'))E.play('subway',{vol:.8});if(go('hund'))E.play('dog',{pos:at(...EV.hund,0),vol:.9,rate:rnd(.85,1.2)});if(!car&&go('dose'))E.play('can',{pos:at(...EV.dose,0),vol:.8});
    if(go('schuss'))for(let i=0,n=2+Math.random()*4|0,p={...at(...EV.schuss,0)};i<n;i++)E.play('gun_far',{pos:p,delay:i*rnd(.18,.4),vol:.8});if(go('kran'))E.play('crane',{pos:at(...EV.kran,14),vol:.9,rate:rnd(.9,1.1)});
    if(go('kraehe'))E.play('crow',{pos:at(...EV.kraehe,9),vol:quiet,rate:rnd(.92,1.08)});if(go('eule'))E.play('owl',{pos:at(...EV.eule,7),vol:.9,rate:rnd(.94,1.05)});if(go('kuh'))E.play('cow',{pos:at(...EV.kuh,0),vol:.9,rate:rnd(.88,1.1)});if(go('flugzeug'))E.play('plane',{vol:quiet*rnd(.7,1),rate:rnd(.9,1.05)});if(go('zug'))E.play('train',{pos:at(...EV.zug,0),vol:.9});
    if(water&&wd<95&&day>.3&&rain<.6&&every('moewe',surf?5:9,surf?17:30,dt)){at(15,60,14);ps.x+=(water.x-L.x)*.5;ps.z+=(water.z-L.z)*.5;E.play('gull',{pos:ps,vol:quiet,rate:rnd(.9,1.12)})}
    if(water&&every('schiff',50,140,dt)){const q=200/Math.max(20,wd);ps.x=L.x+(water.x-L.x)*q;ps.z=L.z+(water.z-L.z)*q;ps.y=0;E.play('ship_horn',{pos:ps,vol:1,rate:rnd(.92,1.08)})}}
  A.own=own;for(const n of ['city','birds','crickets','waves','river','crowd','screens','club_thump','rain','rain_roof','hum'])tgt[n]=0;return A}
