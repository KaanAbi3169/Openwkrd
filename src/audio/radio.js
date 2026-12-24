// Music director: title theme, car radio (6 stations), shop/club music, tension layer driven by wanted level, heists and missions.
import {STATIONS,SONGS} from './songs.js';import {Deck} from './deck.js';
const LOOK=.7,OFF=STATIONS.length-1;
// interior kind -> [station, volume, low-pass]
const SHOP={club:[2,.95,15000],bar:[0,.34,3600],casino:[3,.34,4200],casino_small:[1,.3,4000],restaurant:[3,.26,3600],cafe:[3,.26,3600],hotel:[3,.22,3200],clothing:[1,.3,4500],barber:[0,.28,3800],gym:[2,.36,5000],burger:[4,.24,3200],kiosk:[4,.2,2600],pawnshop:[0,.22,2600],gunshop:[1,.2,2600],garage:[0,.3,3200],workshop:[4,.26,3000],cardealer:[3,.24,3800],jewelry:[3,.18,3600],home_start:[0,.16,2400],penthouse:[3,.28,5000],villa:[3,.24,4500]};
const ALIAS={club:2,techno:2,music_club:2,lounge:3,jazz:3,elevator:3,music:3,muzak:3,radio:0,hiphop:0,beats:0,rap:0,neon:1,synth:1,synthwave:1,pop:1,volksfunk:4,polka:4};
export function createRadio(G,E){
  const st=()=>G.state.d.settings;let station=0,lastNext=-9,inCar=false,mode='none',alive=false,intro=0,identI=Math.floor(Math.random()*3),told='',kitMusic=null;
  let prog=null;                 // {key, station, idx, deck, next, bornAt, parkedAt}
  let ten=null,tenOn=false,tenPrep=false,level=0,calm=0,out=null,lp=null;const epoch=Math.random()*400;
  const live=()=>E.ready&&E.ctx.state==='running';
  const ensure=()=>{if(out)return;const c=E.ctx;out=c.createGain();lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=16000;lp.Q.value=.3;out.connect(lp).connect(E.musicDuck)};
  const drop=(p,f=.2)=>{if(!p)return;p.dead=true;p.deck&&p.deck.stop(f);p.next&&p.next.stop(f)};
  // every station is "on air": the entry point depends on the clock, always at a section start
  function open(key,songs,s){drop(prog,.18);const c=E.ctx,p=prog={key,station:s,songs,idx:0,deck:null,next:null,parked:0,dead:false};const t=epoch+c.currentTime+s*71;p.idx=Math.floor(t/150)%songs.length;const d=p.deck=new Deck(c,SONGS[songs[p.idx]],out);
    d.prepare(()=>{if(p.dead)return;const S=d.c.starts.filter(x=>x.b<d.c.bars*.72);p.bar=key==='thema'?0:S[1+Math.floor(t/11)%Math.max(1,S.length-1)]?.b||0;p.ready=true})}
  const want={key:'',vol:0,lp:16000,songs:null,station:-1};
  function decide(dt){const P=G.player,I=G.interiors?.current,stars=G.police?.stars||0,hid=G.police?.hidden,heist=G.heists?.active,car=!!(P&&P.vehicle);inCar=car;
    want.key='';want.vol=0;want.lp=16000;
    // tension level 0..3 with a slow release
    let l=stars>=4?3:stars>=2?2:stars>=1?1:0;if(hid&&l>1)l--;if(heist)l=Math.max(l,stars?2:1);if(G.bossFight||G.combat?.gangWar?.active)l=Math.max(l,2);if(!G.started||P?.dead)l=0;
    if(l>=level){level=l;calm=0}else if((calm+=dt)>3.5){level=l;calm=0}
    if(!G.started){want.key='thema';want.songs=['thema'];want.station=-1;want.vol=.8;return}
    if(P?.dead||G.player?.busted)return;
    if(car&&station!==OFF){if(level<3){const s=STATIONS[station];want.key=s.id;want.songs=s.songs;want.station=station;want.vol=G.paused?.3:.85;want.lp=16000}return}
    if(I&&!car){const k=I.kind||I.building?.kind,q=kitMusic||SHOP[k];if(q&&level<2){const s=STATIONS[q[0]];want.key=s.id;want.songs=s.songs;want.station=q[0];want.vol=q[1]*(G.paused?.4:1);want.lp=q[2]}}}
  const toast=(t,icon='radio')=>{try{G.ui?.toast?.(t,{icon,kind:'radio'})}catch{}};
  function announce(p){if(!inCar||p.station<0||want.station!==p.station)return;const s=STATIONS[p.station],g=p.deck.song,k=s.id+g.id;if(told===k)return;told=k;toast(`♪ ${g.title} – ${g.artist}`)}
  function ident(){const s=STATIONS[station];if(!s.idents.length||!inCar)return;toast(s.idents[identI++%s.idents.length]);if(live())E.play('jingle',{vol:.5})}
  const R={list:STATIONS.map((s,i)=>({id:s.id,name:s.name,icon:s.icon,freq:s.freq,genre:s.freq?`${s.freq} MHz · ${['Boom Bap','Synthwave','Techno & Drum’n’Bass','House & Bossa','Polka & Walzer'][i]}`:'Radio aus'})),
    get station(){return station},set station(i){R.set(i)},
    name:()=>STATIONS[station].name,
    song:()=>prog&&prog.deck&&prog.station>=0?{title:prog.deck.song.title,artist:prog.deck.song.artist}:null,
    set(i){i=((+i||0)%STATIONS.length+STATIONS.length)%STATIONS.length;if(i===station)return R.name();station=i;st().station=i;told='';if(live()&&(inCar))E.play('radio_tune');intro=i===OFF?0:2.6;return R.name()},
    next(){const t=performance.now()/1000;if(t-lastNext<.22)return R.name();lastNext=t;return R.set(station+1)},
    onCar(on){if(on){intro=6+Math.random()*4;if(live()&&station!==OFF)E.play('radio_tune',{vol:.7})}},
    get level(){return level},get mode(){return mode},bytes:()=>(prog?.deck.bytes||0)+(ten?.bytes||0),debug:()=>({mode,level,want:{...want},prog:prog&&{key:prog.key,ready:!!prog.ready,song:prog.deck.song.id,bytes:prog.deck.bytes,src:prog.deck.src.length,end:prog.deck.end},ten:ten&&{on:tenOn,ready:ten.ready,bytes:ten.bytes,src:ten.src.length}})};
  R.load=()=>{const i=st()?.station;if(typeof i==='number')station=Math.max(0,Math.min(OFF,i|0))};
  /** interior kits may ask for music through audio.loop('club'|'lounge'|…) */
  R.kit=(name,vol)=>{const s=ALIAS[name];if(s===undefined)return null;const q=kitMusic=[s,Math.min(1,s===2?vol*1.1:vol*.7),s===2?15000:4000];return{set(o){if(o&&o.vol!=null)q[1]=o.vol*.7},stop(){if(kitMusic===q)kitMusic=null}}};
  R.update=dt=>{if(!live())return;ensure();decide(dt);const c=E.ctx,now=c.currentTime;
    // --- programme (radio / shop / title) ---
    if(want.key&&(!prog||prog.key!==want.key)){if(!(prog&&prog.dead===false&&prog.key===want.key))open(want.key,want.songs,want.station)}
    const p=prog;if(p&&p.ready&&!p.dead){const on=want.key===p.key,d=p.deck;
      if(on&&!d.playing){if(p.parked&&d.t0!=null){const b=Math.ceil((now+.1-d.t0)/d.c.barDur);if(b<d.c.bars-2)d.start(d.t0+b*d.c.barDur,b,1,.35);else{p.idx=(p.idx+1)%p.songs.length;open(p.key,p.songs,p.station);return}}else d.start(now+.08,p.bar||0,1,.25);p.parked=0;announce(p)}
      if(!on&&d.playing){d.volume(0,.09);p.parked=now;d.playing=false;for(const s of d.src)try{s.stop(now+.5)}catch{}d.src.length=0;d._v=9}
      if(!on&&!d.playing&&now-p.parked>75){drop(p);prog=null}
      if(on&&d.playing){d.tick(now+LOOK);
        if(!d.song.loop){if(!p.next&&now>d.end-22){p.idx=(p.idx+1)%p.songs.length;const n=p.next=new Deck(c,SONGS[p.songs[p.idx]],out);n.prepare()}
          if(now>d.end+.4&&p.next&&p.next.ready){const o=p.deck;p.deck=p.next;p.next=null;p.deck.start(now+.35,0,1,.05);o.stop(1.2);announce(p);if(p.station===station)intro=20}}}}
    if(intro>0&&(intro-=dt)<=0&&inCar&&station!==OFF)ident();
    if(Math.abs((R._v??-1)-want.vol)>.01){R._v=want.vol;if(want.vol>0)out.gain.setTargetAtTime(want.vol,now,.12)}if(want.vol>0&&R._lp!==want.lp){R._lp=want.lp;lp.frequency.setTargetAtTime(want.lp,now,.1)}
    // --- tension ---
    const tv=level&&!G.paused&&(!inCar||station===OFF||level>=3);if(level&&!ten&&!tenPrep){tenPrep=true;const d=new Deck(c,SONGS.spannung,E.musicDuck);d.prepare().then(()=>{ten=d})}
    if(ten){if(tv){ten.level=level;if(!tenOn){tenOn=true;calm=0;ten.start(now+.08,0,.8,.8)}ten.volume([0,.62,.75,.85][level],.4);ten.tick(now+LOOK)}else if(tenOn){tenOn=false;ten.volume(0,.5);ten.playing=false;for(const s of ten.src)try{s.stop(now+2)}catch{}ten.src.length=0;ten._v=9}}
    mode=tenOn?'spannung':want.key||'none'};
  G.bus.on('interiorExit',()=>{kitMusic=null});
  return R}
