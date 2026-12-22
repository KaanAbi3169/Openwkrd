// Ambience: decides from city data (district, areas, bridges, water, streets), clock and weather what the place sounds like. No fixed coordinates.
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,rnd=(a,b)=>a+Math.random()*(b-a);
const LEVEL={downtown:1,neon:1,altstadt:.72,gosse:.7,hafen:.5,suedpier:.5,gartenstadt:.36,strand:.34,sonnenberg:.12};
const LIVELY={club:.9,bar:.75,casino:.8,casino_small:.6,restaurant:.7,cafe:.5,burger:.55,hotel:.25,cardealer:.15,bank:.3,clothing:.2};
export function createAmbience(G,E,M){
  const own={},T={},tgt={};const A={place:'',tgt,noise:0};let tScan=0,ps={x:0,y:0,z:0},water=null,surf=false,wd=1e9,sq=null,sqd=1e9,clubs=null,club=null,lp=0;
  const loop=(k,name=k)=>own[k]||(own[k]=E.loop(name,{vol:0},'amb'));
  const every=(k,a,b,dt)=>{T[k]=(T[k]??rnd(a*.3,b*.7))-dt;if(T[k]<=0){T[k]=rnd(a,b);return true}return false};
  const at=(r0,r1,h=6)=>{const a=Math.random()*6.283,r=rnd(r0,r1);ps.x=E.L.x+Math.sin(a)*r;ps.z=E.L.z+Math.cos(a)*r;ps.y=E.L.y+h;return ps};
  const inRect=(a,x,z)=>{const c=G.city,x0=c.XS[a.i0],x1=c.XS[a.i1+1],z0=c.ZS[a.j0],z1=c.ZS[a.j1+1];return{x:(x0+x1)/2,z:(z0+z1)/2,d:Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1))}};
  function scan(){const c=G.city,L=E.L,x=L.x,z=L.z,h=c.baseHeight||c.height,sea=(c.SEA??-1.2);
    A.d=c.districtAt(x,z);M.onBridge=false;for(const b of c.bridges||[])if(x>b.x0-4&&x<b.x1+4&&Math.abs(z-b.z)<b.w/2+3){M.onBridge=true;break}
    // nearest water on 12 rays; surf = open beach, otherwise river/harbour
    wd=1e9;for(let r=6;r<=130&&wd>1e8;r+=r<40?8:18)for(let k=0;k<12;k++){const a=k*.5236,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(h(X,Z)<sea){wd=r;water=water||{x:0,y:0,z:0};water.x=X;water.y=sea;water.z=Z;break}}if(wd>1e8)water=null;
    surf=!!water&&c.districtAt(water.x,water.z)==='strand';
    sq=null;sqd=1e9;let park=1e9;for(const a of c.areas||[]){const q=inRect(a,x,z);if(a.type==='square'){if(q.d<sqd){sqd=q.d;sq=q}}else park=Math.min(park,q.d)}A.park=park;
    if(!clubs)clubs=['club','casino'].flatMap(k=>(c.pois?.[k]||[]).map(i=>c.buildings[i]).filter(Boolean)).concat(c.buildings.filter(b=>b.kind==='club'&&!b.poi));
    club=null;let cd=60;for(const b of clubs){const d=Math.hypot(b.door.x-x,b.door.z-z);if(d<cd){cd=d;club=b}}
    const e=c.nearestEdge?.(x,z);M.soft=!!e&&!M.onBridge&&e.dist>(e.edge.w/2+4.5)&&(park<1||surf||A.d==='sonnenberg')}
  A.update=dt=>{const L=E.L,I=G.interiors?.current,sky=G.sky||{},car=!!G.player?.vehicle;for(const k in tgt)tgt[k]=0;
    const h=G.state.d.time,night=clamp(sky.night??(h<6||h>20?1:0)),rain=clamp(sky.rain??(/rain|storm/.test(sky.weather)?1:0)),storm=sky.weather==='storm'?1:0,deep=h>1&&h<5?.55:1;
    if(!I&&(tScan-=dt)<=0){tScan=.6;scan()}
    if(I){const k=I.kind||I.building?.kind||'';A.place='innen:'+k;tgt.hum=.7;tgt.crowd=(LIVELY[k]||0)*.8;tgt.rain_roof=rain*.55;tgt.city=.16;M.wind=0;own.crowd&&(own.crowd.has=false)}
    else{const d=A.d||'downtown',busy=(LEVEL[d]??.5)*(A.park<1?.42:1)*(M.onBridge?.6:1),shore=water?clamp(1-wd/120):0,day=1-night,dry=1-rain*.85;A.place=M.onBridge?'brücke':A.park<1?'park':sqd<4?'platz':surf&&wd<60?'strand':water&&wd<45?'wasser':d;
      tgt.city=busy*(1-.35*night*(d==='neon'?0:1))*deep;tgt.birds=day*dry*(A.park<30?1:d==='sonnenberg'?.8:d==='gartenstadt'?.6:.1);tgt.crickets=night*dry*(A.park<25?.8:d==='sonnenberg'?1:d==='gartenstadt'?.75:d==='strand'?.35:0);
      if(water){(surf?loop('waves'):loop('river')).set({pos:water});if(surf)tgt.waves=1+storm*.4;else tgt.river=clamp(1.15-wd/70)}
      if(M.onBridge)tgt.river=Math.max(tgt.river||0,.6);
      // crowds: big square, night life, boardwalk, shopping hours
      const sqv=sq?clamp(1-sqd/90):0,life=d==='neon'?.35+.4*night:d==='strand'&&surf?.4*day:d==='downtown'||d==='altstadt'?.24*day:.06;tgt.crowd=Math.max(sqv*.95,life)*dry*deep;const cr=loop('crowd');if(sqv>life&&sqd>1&&sq)cr.set({pos:{x:sq.x,y:L.y,z:sq.z}});else cr.has=false;
      if(sq&&sqd<100){tgt.screens=.5+.5*night;loop('screens').set({pos:sqd<6?{x:L.x,y:L.y+9,z:L.z}:{x:sq.x,y:L.y+9,z:sq.z}})}
      if(club&&(h>19||h<6)){tgt.club_thump=1;loop('club_thump').set({pos:club.door,cut:520})}
      tgt.rain=rain*(car?.35:1);tgt.rain_roof=car?rain*.9:0;const high=clamp((L.y-8)/40);M.wind=clamp(.1*shore+(M.onBridge?.35:0)+storm*.8+high*.5+(sky.weather==='cloudy'?.06:0))*(car?.4:1);
      if(G.started&&!G.paused){const quiet=car?.6:1;
        if(busy>.45&&every('taxi',d==='downtown'||d==='neon'?7:16,d==='downtown'||d==='neon'?24:50,dt)&&deep===1)E.play('taxi_horn',{pos:at(35,110),vol:.8*quiet,rate:rnd(.88,1.14)});
        if(/downtown|neon|gosse|altstadt/.test(d)&&every('sirene',40,120,dt))E.play('siren_far',{pos:at(160,320,0),vol:quiet,rate:rnd(.94,1.05)});
        if(busy>.6&&!car&&A.park>4&&every('ubahn',45,120,dt))E.play('subway',{vol:.75});
        if(water&&wd<95&&day>.3&&rain<.6&&every('moewe',surf?5:9,surf?17:30,dt)){at(15,60,14);ps.x+=(water.x-L.x)*.5;ps.z+=(water.z-L.z)*.5;E.play('gull',{pos:ps,vol:quiet,rate:rnd(.9,1.12)})}
        if(water&&every('schiff',50,140,dt)){const q=200/Math.max(20,wd);ps.x=L.x+(water.x-L.x)*q;ps.z=L.z+(water.z-L.z)*q;ps.y=0;E.play('ship_horn',{pos:ps,vol:1,rate:rnd(.92,1.08)})}
        if(night>.5&&/gosse|gartenstadt|hafen|sonnenberg/.test(d)&&every('hund',25,80,dt))E.play('dog',{pos:at(25,70,0),vol:.9,rate:rnd(.8,1.2)})}}
    const k=1-Math.exp(-dt*1.6);for(const n in tgt){const l=loop(n);l.vol+=(tgt[n]-l.vol)*k;if(l.vol<.004&&tgt[n]===0)l.vol=0}
    // ambience colour: muffled indoors, slightly closed in a car
    const f=I?650:car&&!G.vehicles?.models?.[G.player.vehicle.model]?.open?3800:18000;if(E.ready&&f!==lp){lp=f;E.ambLp.frequency.setTargetAtTime(f,E.ctx.currentTime,.12);E.ambG.gain.setTargetAtTime(I?.8:car?.75:1,E.ctx.currentTime,.12)}};
  A.own=own;for(const n of ['city','birds','crickets','waves','river','crowd','screens','club_thump','rain','rain_roof','hum'])tgt[n]=0;return A}
