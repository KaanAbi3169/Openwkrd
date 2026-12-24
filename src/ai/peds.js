// Pedestrians: sidewalk routes, zebra crossings, street life (chats, phone, smoke, benches, dancing, busker, vendor, joggers, park, square, beach),
// fear / flight / hands up / witnesses calling the police / fist fights / armed civilians, robbery at gunpoint, medics. Gang groups live in combat/gangs.js.
import {clamp,wrap,dist2} from '../core/util.js';
import {SIDEWALK} from '../world/city.js';
import {makeEye,makeWalk} from './nav.js';
import {pick,CHATS} from './barks.js';

const CAP=[12,16,21,26];
const BASE={gosse:.8,altstadt:.95,sonnenberg:.4,hafen:.5,downtown:1,gartenstadt:.55,suedpier:.6,strand:1,neon:1.1,industrie:.35,birkenfeld:.5,farmland:.12,kliff:.15,airport:.7,suedbucht:.65,marsch:.12,brackenau:.6,hinterland:.12,bucht:.1};
const CASH={gosse:[4,30],altstadt:[10,70],sonnenberg:[50,260],hafen:[8,60],downtown:[25,160],gartenstadt:[15,90],suedpier:[8,60],strand:[15,110],neon:[20,180],industrie:[8,60],birkenfeld:[15,90],farmland:[10,70],kliff:[50,240],airport:[30,200],suedbucht:[12,100],marsch:[8,50],brackenau:[8,70],hinterland:[8,60],bucht:[10,80]};
const GUNS=['pistol','pistol','revolver','sawed'];
// activity -> animation clip (actors/anim-poses.js)
const ACT={stand:'idle_look',hips:'idle_hips',phone:'phone',text:'text',smoke:'smoke',lean:'lean_wall',arms:'idle_cross',dance:'dance1',sit:'bench',beg:'sit_ground',lie:'lie_back',work:'kneel_work',busker:'dance_slow',vendor:'counter',talk:'talk1',cower:'cower',hands:'handsup',kneel:'kneel_work',cheer:'cheer',squat:'squat',drink:'drink',eat:'eat',listen:'listen'};
const UP=new Set(['phone','text','drink','eat']);
const rnd=(a,b)=>a+(b-a)*Math.random(),chance=p=>Math.random()<p,one=l=>l[Math.random()*l.length|0];

export default function create(G){
  const {city}=G,W=makeWalk(G),eye=makeEye(G),all=[],tmp=[],B0=city.bounds;
  const P={density:1,all,enabled:true,walk:W,ACT,stats:{spawned:0,calls:0,robbed:0,medics:0}};
  const tier=()=>clamp(G.render?.quality?.tier??1,0,3)|0;
  let pathD=null,tSpawn=0,fill=0,burst=0,barkCd=0,lastPX=0,lastPZ=0,bodies=[],medT=0,chatI=0,shooters=0,shotScan=0;
  const wet=()=>G.sky?.wet||0,night=()=>{const h=G.state.d.time;return h>=20||h<5},dayT=()=>{const h=G.state.d.time;return h>6&&h<20};
  // open areas people stroll through: park, square, green + the beach
  const areas=city.blocks.filter(b=>/park|square|green/.test(b.open||'')).map(b=>({type:b.open,x0:b.x0+SIDEWALK+1,x1:b.x1-SIDEWALK-1,z0:b.z0+SIDEWALK+1,z1:b.z1-SIDEWALK-1}));
  areas.push({type:'beach',x0:425,x1:680,z0:450,z1:496});
  const sqA=areas.find(a=>a.type==='square');
  const inA=(a,x,z)=>x>a.x0&&x<a.x1&&z>a.z0&&z<a.z1,distA=(a,x,z)=>Math.hypot(Math.max(a.x0-x,0,x-a.x1),Math.max(a.z0-z,0,z-a.z1));
  const dry=(x,z)=>city.height(x,z)>city.SEA+.35&&!((G.terrain?.waterHeight?.(x,z)??-99)>city.height(x,z)+.05);
  const target=()=>{const p=G.player.pos,d=city.districtAt(p.x,p.z),h=G.state.d.time;let f=h<5?.35:h<7?.5:h<10?.9:h<19?1:h<23?.8:.5;if(d==='neon')f=night()?1.2:.95;if(d==='strand')f=night()?.45:1.1;if(wet()>.4)f*=.65;const sq=sqA&&distA(sqA,p.x,p.z)<30&&h>8;return Math.min(26,Math.round((CAP[tier()]+(sq?6:0))*clamp(BASE[d]*f*(sq?1.3:1),.2,1)*clamp(P.density,0,1.5)))};
  const near=(a,r)=>{const p=G.player.pos;return (a.pos.x-p.x)**2+(a.pos.z-p.z)**2<r*r};
  const say=(p,s,force)=>{const a=p.a;if(!s||a.dead||!force&&(barkCd>0||p.sayCd>G.time)||!near(a,force?26:13))return false;barkCd=force?.35:3.2;p.sayCd=G.time+(force?2.2:14);a.say?.(s);return true};
  const bark=(p,key,force)=>(force||barkCd<=0&&p.sayCd<=G.time)&&near(p.a,force?26:13)?say(p,pick(key),force):false;
  const play=(p,n)=>{if(p.anim===n)return;p.anim=n;p.a.play?.(n,{loop:true,fade:.28,upper:UP.has(n)})};
  const act=(p,k)=>play(p,k==='dance'?(p.dn||(p.dn=one(['dance1','dance2','dance3']))):ACT[k]||k);
  const still=p=>p.a.stop?p.a.stop():p.a.move(0,0);
  const relax=p=>{if(p.anim){p.anim=null;p.a.model?.stop?.()}p.a.sitting=false;p.a.crouch=false;p.a.aiming=false};
  const canSee=(a,b)=>G.collision.clear(a.pos||a,b.pos||b,1.4);
  const faceTo=(p,x,z)=>p.a.face?.(Math.atan2(x-p.a.pos.x,z-p.a.pos.z));

  /* ---------- records ---------- */
  function rec(a,st){const p={a,st,t:0,tk:Math.random()*.15,acc:0,dt:.1,to:null,prev:-1,from:null,cross:null,ce:null,jx:rnd(-.85,.85),jz:rnd(-.85,.85),spd:rnd(1.15,1.65),temper:Math.random(),gun:null,sayCd:G.time+rnd(2,12),anim:null,src:null,srcA:null,fear:0,mate:null,wit:null,callT:0,aimT:0,relT:0,aimNow:false,robbed:false,cash:0,ox:a.pos.x,oz:a.pos.z,stall:0,side:chance(.5)?1:-1,sideT:0,dodge:0,dx:0,dz:0,job:null,car:null,frame:-1,miss:0,shotT:0,burst:0,acts:0,jam:0,act:null,hy:null,area:null,repath:0,fast:rnd(4.6,5.9)};
    if(a.elder){p.spd*=.74;p.fast*=.72}
    const c=CASH[a.district]||CASH.altstadt;p.cash=Math.round(rnd(c[0],c[1]));a.loot=chance(.8)?Math.round(p.cash*.6):0;a.ped=p;
    a.brain={ped:p,update(q,dt){p.frame=G.frame;step(p,dt)}};all.push(p);return p}
  function make({x,z,y,yaw=rnd(-3.1,3.1),role='civ',sex,st='walk',weapon}){const d=city.districtAt(x,z);sex=sex||(role==='worker'?(chance(.86)?'m':'f'):chance(.5)?'m':'f');let look;try{look=G.characters.randomLook(d,sex,role)}catch{}
    const a=G.actors.spawn({kind:'ped',role,faction:'civ',look,x,z,y,yaw,health:80,weapon:'fists'});if(!a)return null;a.ambient=true;a.district=d;a.sex=(a.look&&a.look.sex)||sex;const p=rec(a,st);p.gun=weapon||null;P.stats.spawned++;return p}
  function drop(p,del=true){const i=all.indexOf(p);if(i>=0)all.splice(i,1);if(p.mate){if(p.mate.mate===p)p.mate.mate=null;p.mate=null}p.a.ped=null;p.car=null;if(p.a.brain&&p.a.brain.ped===p)p.a.brain=null;if(del&&!p.a.removed)G.actors.remove(p.a)}

  /* ---------- spawning ---------- */
  let front=false;const spotOK=(x,z,seenOk)=>{if(front&&!eye.inCone(x,z,0))return false;for(let i=0;i<all.length;i++)if((all[i].a.pos.x-x)**2+(all[i].a.pos.z-z)**2<3)return false;return dry(x,z)&&(seenOk||!eye.seen(x,z,16))};
  const DOORS={night:new Set(['club','bar','casino','casino_small']),lean:new Set(['apartment','apartment_poor','bar','kiosk','office','cafe','restaurant','warehouse','workshop','hotel','clothing','pawnshop','house','burger'])},dl=[];
  const doorNear=(set,r0,r1)=>{const p=G.player.pos;dl.length=0;for(const b of city.buildings){const dx=b.door.x-p.x,dz=b.door.z-p.z,d=dx*dx+dz*dz;if(d>r0*r0&&d<r1*r1&&set.has(b.kind))dl.push(b)}return dl.length?one(dl):null};
  const facade=(b,side,out)=>{const s=Math.sin(b.door.yaw),c=Math.cos(b.door.yaw);return{x:b.door.x+c*side+s*out,z:b.door.z-s*side+c*out}};
  const crowd=id=>{let c=0;for(const p of all)if(p.job===id)c++;return c};
  function routeFrom(p,e,side,t){const en=W.ends(e,side,t),q=G.player.pos,c0=W.corner[en[0]],c1=W.corner[en[1]],i=chance(.65)===((c1.x-q.x)**2+(c1.z-q.z)**2<(c0.x-q.x)**2+(c0.z-q.z)**2)?1:0;p.to=W.corner[en[i]];p.prev=en[1-i];p.cross=null}
  function areaPed(r0,r1,seenOk){const p=G.player.pos;for(const a of areas){if(distA(a,p.x,p.z)>r1*.7)continue;if(a.type==='beach'&&(!dayT()||wet()>.3)||a.type!=='square'&&night()&&chance(.7))continue;
      const share=a.type==='square'?.8:a.type==='green'?.35:.6;let n=0;for(const q of all)if(q.area===a)n++;if(n>=target()*share)continue;
      for(let k=0;k<8;k++){const an=rnd(0,6.283),r=a.type==='square'?rnd(Math.min(r0,18),44):rnd(r0,r1),x=p.x+Math.sin(an)*r,z=p.z+Math.cos(an)*r;if(!inA(a,x,z)||a.type==='park'&&pathD&&pathD(x,z)>(k>4?4:0)||!spotOK(x,z,seenOk||r>70))continue;
        const jog=a.type==='park'&&dayT()&&chance(.4),n=make({x,z,st:'area',role:a.type==='beach'?'beach':jog?'sport':a.type==='square'&&night()?'club':'civ'});if(!n)return null;n.area=a;n.t=rnd(5,30);
        if(jog){n.jog=true;n.spd=rnd(2.9,3.6);n.act='walk'}else n.act=a.type==='square'?one(['walk','walk','walk','text','phone','stand','cheer','dance','drink']):a.type==='beach'?one(['lie','lie','sit','walk','walk','dance','drink']):one(['walk','walk','walk','beg','phone','stand','squat','eat']);if(n.act==='sit')n.act='beg';return n}}
    return null}
  function populate(seenOk){const p=G.player.pos,d=city.districtAt(p.x,p.z),day=dayT(),fast=G.player.vehicle&&Math.abs(G.player.vehicle.speed||0)>9,r0=seenOk?9:fast?45:22,r1=fast?105:72;
    if(chance(sqA&&distA(sqA,p.x,p.z)<30?.85:.6)){const q=areaPed(r0,r1,seenOk);if(q)return q}
    const r=Math.random();
    if(night()&&/neon|strand|altstadt|downtown/.test(d)&&r<.5){const b=doorNear(DOORS.night,r0*.6,r1);if(b&&crowd(b.id)<(b.kind==='club'?7:3)){const q=facade(b,rnd(-5,5),rnd(1.3,SIDEWALK-.5));if(spotOK(q.x,q.z,seenOk)){const n=make({x:q.x,z:q.z,role:'club',st:'act'});if(n){n.job=b.id;n.act=b.kind==='club'?one(['dance','dance','dance','smoke','text','hips']):one(['smoke','stand','phone','dance','drink']);n.t=rnd(25,70)}return n}}}
    if(r<.12){const q=city.sidewalkNear(p.x,p.z,r0,r1);if(q&&spotOK(q.x,q.z,seenOk)){const a=rnd(0,6.28),s=Math.sin(a)*.6,c=Math.cos(a)*.6,u=make({x:q.x+s,z:q.z+c,yaw:wrap(a+Math.PI),st:'chat'}),v=u&&make({x:q.x-s,z:q.z-c,yaw:wrap(a),st:'chat'});if(u&&v){u.mate=v;v.mate=u;u.t=v.t=rnd(25,80);u.lead=true}return u}}
    if(r<.2){const b=doorNear(DOORS.lean,r0,r1);if(b&&!crowd(b.id)&&b.w>7){const q=facade(b,(chance(.5)?1:-1)*rnd(1.9,Math.max(2,Math.min(4,b.w/2-1))),.3);if(spotOK(q.x,q.z,seenOk)){const n=make({x:q.x,z:q.z,yaw:b.door.yaw,role:/warehouse|workshop/.test(b.kind)?'worker':b.kind==='office'?'business':'civ',st:'act'});if(n){n.job=b.id;n.act=(d==='gosse'||d==='altstadt')&&chance(.35)?'beg':one(['lean','lean','smoke','phone']);n.hy=b.door.yaw;n.t=rnd(30,90)}return n}}}
    if(r<.26&&day){const q=city.sidewalkNear(p.x,p.z,Math.max(r0,20),r1);if(q&&!q.edge.bridge&&spotOK(q.x,q.z,seenOk)){const k=/hafen|suedpier|industrie|marsch|farmland/.test(d)?'work':/altstadt|downtown|strand|neon|suedbucht/.test(d)&&chance(.4)?'busker':'vendor';let c=0;for(const o of all)if(o.act===k)c++;if(c>(k==='work'?2:0))return null;
        const o=city.sidePoint(q.edge,q.t,q.side,q.edge.w/2+SIDEWALK-.6),yaw=o.face,n=make({x:o.x,z:o.z,yaw,role:k==='work'?'worker':'civ',st:'act'});if(n){n.act=k;n.t=rnd(60,160);n.hy=yaw}return n}}
    if(r<.33&&day){const bs=G.props?.benches||G.terrain?.benches;if(bs&&bs.length)for(let k=0;k<12;k++){const b=one(bs),dd=Math.hypot(b.x-p.x,b.z-p.z);if(dd<r0||dd>r1||b.used>G.time||!spotOK(b.x,b.z,seenOk))continue;b.used=G.time+60;const s=b.yaw||0,n=make({x:b.x+Math.sin(s)*.1,z:b.z+Math.cos(s)*.1,yaw:s,st:'act'});if(n){n.act='sit';n.t=rnd(30,80);n.hy=s;n.a.noCollide=true}return n}}
    const q=city.sidewalkNear(p.x,p.z,r0,r1);if(!q||!spotOK(q.x,q.z,seenOk||r0>=22&&dist2(q.x,q.z,p.x,p.z)>78))return null;
    const jog=day&&chance(/strand|sonnenberg|gartenstadt/.test(d)?.2:.05),role=jog?'sport':d==='downtown'&&day&&chance(.55)?'business':(d==='hafen'||d==='suedpier')&&chance(.5)?'worker':night()&&(d==='neon'||d==='strand')?'club':'civ';
    const n=make({x:q.x,z:q.z,role,weapon:d==='gosse'&&chance(.12)?one(GUNS):null});if(!n)return null;routeFrom(n,q.edge,q.side,q.t);if(jog){n.jog=true;n.spd=rnd(2.9,3.6)}else if(chance(.18))n.phone=one(['phone','text']);else if(night()&&chance(.12)){n.drunk=true;n.spd=.95}return n}

  /* ---------- movement ---------- */
  // steer towards a point; sidesteps people in front, gets unstuck, never walks into water. returns distance left
  function go(p,x,z,sp){const a=p.a,dx=x-a.pos.x,dz=z-a.pos.z,d=Math.hypot(dx,dz);if(d<.05){a.move(0,0);return d}let h=Math.atan2(dx,dz);
    p.stall+=p.dt;if(p.stall>.7){const mv=Math.hypot(a.pos.x-p.ox,a.pos.z-p.oz);if(mv<sp*p.stall*.35&&sp>.4){if(chance(.3))p.side=-p.side;p.sideT=.75;p.jam++}else p.jam=Math.max(0,p.jam-1);p.stall=0;p.ox=a.pos.x;p.oz=a.pos.z}
    if(p.sideT>0){p.sideT-=p.dt;h+=p.side*1.15}
    else if(G.actors.near&&near(a,60)){const s=Math.sin(h),c=Math.cos(h),l=G.actors.near(a.pos.x+s*1.1,a.pos.z+c*1.1,.85,null,tmp)||tmp;for(let i=0;i<l.length;i++){const o=l[i];if(o===a||o.dead||o.vehicle||o===p.srcA)continue;h+=(o.pos.x-a.pos.x)*c-(o.pos.z-a.pos.z)*s>0?-.55:.55;break}}
    if(p.drunk)h+=Math.sin(G.time*1.3+p.spd*40)*.5;const s=Math.sin(h),c=Math.cos(h);if(city.height(a.pos.x+s*1.4,a.pos.z+c*1.4)<city.SEA+.2){a.move(0,0);p.jam++;return d}
    a.targetYaw=null;a.move(s*sp,c*sp);return d}
  const roadClear=p=>{const a=p.a,L=G.vehicles.list;for(let i=0;i<L.length;i++){const v=L[i],s=Math.abs(v.speed||0);if(s<1.2||!v.vel)continue;const dx=a.pos.x-v.pos.x,dz=a.pos.z-v.pos.z;if(Math.hypot(dx,dz)<9+s*2.6&&dx*v.vel.x+dz*v.vel.z>0)return false}return true};
  const lw=(p,l)=>l.to===p.prev?.06:l.cross?.6:1;
  function nextCorner(p){const c=p.to,l=W.links[c.id];let s=0;for(let i=0;i<l.length;i++)s+=lw(p,l[i]);let r=Math.random()*s,k=l[0];for(let i=0;i<l.length;i++){r-=lw(p,l[i]);if(r<=0){k=l[i];break}}p.prev=c.id;p.from=c;p.to=W.corner[k.to];p.cross=k.cross;p.ce=k.edge;if(k.cross){p.st='wait';p.t=0}}
  const sideOf=(q,a)=>city.sideOf(q,a.pos.x,a.pos.z);
  const onWalk=p=>{const q=city.nearestEdge(p.a.pos.x,p.a.pos.z);return q.dist>q.edge.w/2+.3};
  function walk(p){if(!p.to){const q=city.nearestEdge(p.a.pos.x,p.a.pos.z);routeFrom(p,q.edge,sideOf(q,p.a),q.t)}
    const t=p.to,crossing=!!p.cross,d=go(p,t.x+p.jx,t.z+p.jz,crossing?Math.max(p.spd,Math.min(3.2,(p.ce?p.ce.w:12)/6)):p.spd);
    if(p.jam>5){p.jam=0;if(!eye.seen(p.a.pos.x,p.a.pos.z)){drop(p);return}const l=p.prev;p.prev=t.id;p.to=W.corner[l]||W.nearest(p.a.pos.x,p.a.pos.z);p.cross=null;return}
    if(d<.9){nextCorner(p);return}if(p.jog){if(chance(.004))bark(p,'jog');return}if(crossing)return;
    if(p.phone)play(p,p.phone);else if(p.acts<3&&chance(.0016)&&onWalk(p)){p.acts++;p.st='pause';p.t=rnd(4,11);p.act=one(['phone','smoke','stand','text','hips']);still(p)}}

  /* ---------- fear ---------- */
  function scare(p,pos,secs,src){relax(p);if(p.mate){p.mate.mate=null;p.mate=null}p.st='flee';p.src={x:pos.x,z:pos.z};p.srcA=src||null;p.t=secs;p.fear=1;p.to=null;p.cross=null;p.phone=null;p.area=null;p.a.noCollide=false;p.repath=0;if(chance(.5))bark(p,'flee',true);if(chance(.12))G.audio?.vocal?.(p.a,Math.random()<.6?'scream':'startled')}
  function flee(p){const a=p.a,s=p.srcA&&!p.srcA.dead&&!p.srcA.removed?p.srcA.pos:p.src;if(!p.to||(p.repath-=p.dt)<0){ // the corner that leads away from the danger
      p.repath=2.2;const c=p.to&&dist2(p.to.x,p.to.z,a.pos.x,a.pos.z)<2.5?p.to:W.nearest(a.pos.x,a.pos.z);let b=null,bs=-1e9;const ux=a.pos.x-s.x,uz=a.pos.z-s.z,ul=Math.hypot(ux,uz)||1;
      const tryC=q=>{const dx=q.x-a.pos.x,dz=q.z-a.pos.z,l=Math.hypot(dx,dz);if(l<2)return;const v=(dx*ux+dz*uz)/(l*ul)*30+Math.min(60,dist2(q.x,q.z,s.x,s.z))*.3-Math.abs(l-30)*.05+Math.random()*4;if(v>bs){bs=v;b=q}};
      const q=city.nearestEdge(a.pos.x,a.pos.z);if(dist2(c.x,c.z,a.pos.x,a.pos.z)<3)for(const l of W.links[c.id])tryC(W.corner[l.to]);else tryC(c);for(const i of W.ends(q.edge,sideOf(q,a),q.t))tryC(W.corner[i]);p.to=b||c}
    if(go(p,p.to.x+p.jx,p.to.z+p.jz,p.fast)<1.3)p.repath=0;p.t-=p.dt;if(chance(.012))bark(p,'flee');
    if(p.wit&&p.t<7&&dist2(a.pos.x,a.pos.z,s.x,s.z)>17&&report(p)){if(p.st!=='call')onCall(p);return}
    if(p.t<=0){p.st='walk';p.to=null;p.fear=.4;p.wit=null;const v=p.car&&p.car.v;if(v&&!v.driver&&dist2(v.pos.x,v.pos.z,a.pos.x,a.pos.z)<40&&chance(.5)){p.st='tocar';p.t=20}bark(p,'calm')}}
  function cower(p){still(p);act(p,'cower');p.t-=p.dt;if(chance(.02))bark(p,'cower');if(p.t<=0)scare(p,p.src||G.player.pos,rnd(6,10),p.srcA)}

  /* ---------- witnesses: the police module picks the caller, runs the call and the marker (event witnessCall); here people act it out ---------- */
  const report=p=>{const w=p.wit;p.wit=null;P.stats.calls++;let r=null;try{r=G.police?.crime?.(w.type,{pos:w.pos,witness:p.a})}catch(e){console.error('[peds call]',e)}return r==='call'};
  function onCall(p){if(p.st==='fight'||p.st==='shoot'||p.st==='complain')return;relax(p);if(p.mate){p.mate.mate=null;p.mate=null}p.area=null;p.a.noCollide=false;p.cross=null;p.st='call';p.callT=8.2;p.src={x:G.player.pos.x,z:G.player.pos.z};p.srcA=G.player;p.to=null;p.repath=0;bark(p,'call',true)}
  // back away while phoning, crouch behind distance once safe
  function call(p){const a=p.a,pl=G.player.pos,d=dist2(a.pos.x,a.pos.z,pl.x,pl.z);p.callT-=p.dt;play(p,'phone');if(d<16&&p.callT>0){const k=2.1/(d||1);a.move((a.pos.x-pl.x)*k,(a.pos.z-pl.z)*k)}else{still(p);faceTo(p,pl.x,pl.z)}
    if(p.callT<=0){scare(p,pl,rnd(4,8),G.player);return}if(d<5&&!G.player.vehicle&&p.temper<.5)hangUp(p)}
  // intimidated: drops to the ground, which also ends the call for the police module
  function hangUp(p){relax(p);bark(p,'callstop',true);p.a.knockDown?.(1);p.st='cower';p.t=4;p.src={x:G.player.pos.x,z:G.player.pos.z};p.srcA=G.player}
  /** Something conspicuous (alarm, crash): people stop and stare. */
  P.notice=(pos,r=20)=>{for(const p of all){if(!p.a.dead&&(p.a.pos.x-pos.x)**2+(p.a.pos.z-pos.z)**2<r*r)p.a.glance?.(pos.x,(pos.y||0)+1,pos.z,rnd(1.5,3.5));if(p.a.dead||p.fear>.5||p.jog||p.a.vehicle||p.st!=='walk'&&p.st!=='pause'||p.cross)continue;if((p.a.pos.x-pos.x)**2+(p.a.pos.z-pos.z)**2<r*r&&chance(.6)&&onWalk(p)){relax(p);p.st='pause';p.act='stand';p.t=rnd(2.5,5);still(p);faceTo(p,pos.x,pos.z)}}};
  /** Shots, explosions … everyone within r reacts, drivers too. */
  P.panic=(pos,r=45,source=null)=>{const pl=source===G.player||source==='player';for(let i=0;i<all.length;i++){const p=all[i],a=p.a;if(a.dead||a.vehicle||p.job==='medic'||p.st==='fight'||p.st==='shoot'||p.st==='call')continue;const d=dist2(a.pos.x,a.pos.z,pos.x,pos.z);if(d>r||p.st==='hands'&&d<12)continue;if(p.st==='flee'){p.t=Math.max(p.t,7);p.src.x=pos.x;p.src.z=pos.z;continue}
      if(d<11&&chance(.28)){relax(p);p.st='cower';p.t=rnd(3.5,7);p.src={x:pos.x,z:pos.z};p.srcA=pl?G.player:null;bark(p,'cower',true)}else if(p.gun&&pl&&d<16&&p.temper>.75)attack(p,G.player);else scare(p,pos,rnd(8,14),pl?G.player:null)}
    try{G.traffic?.panic?.(pos,r*.8,source)}catch(e){console.error('[traffic panic]',e)}};

  /* ---------- combat ---------- */
  const arm=(p,on)=>{const a=p.a;if(!p.gun)return;a.weapon=on?p.gun:'fists';a.showWeapon?.()};
  function attack(p,t){if(!t||t.dead||p.a.dead)return;relax(p);if(p.mate){p.mate.mate=null;p.mate=null}p.area=null;p.srcA=t;p.st=p.gun?'shoot':'fight';p.t=rnd(14,24);p.shotT=rnd(.5,1.1);p.los=false;p.losT=0;arm(p,true);bark(p,p.gun?'armed':'fight',true)}
  function endFight(p){p.a.aiming=false;arm(p,false);relax(p);p.srcA=null;if(p.car){p.st='tocar';p.t=20}else{p.st='walk';p.to=null}}
  function fight(p){const a=p.a,o=p.srcA;p.t-=p.dt;const d=o?dist2(a.pos.x,a.pos.z,o.pos.x,o.pos.z):99;if(!o||o.dead||o.removed||p.t<0||d>28||o.vehicle&&d>9){endFight(p);return}if(a.health<a.maxHealth*.3&&p.temper<.95){scare(p,o.pos,rnd(8,12),o);return}
    const y=Math.atan2(o.pos.x-a.pos.x,o.pos.z-a.pos.z);if(o.vehicle){const v=o.vehicle;if(d>v.hz+1){go(p,o.pos.x,o.pos.z,4.2);return}still(p);a.face(y);if((p.shotT-=p.dt)<0){p.shotT=rnd(1,1.8);a.play?.('Kick_Right',{loop:false,fade:.08});G.audio?.play?.('hit_body',{pos:a.pos});v.damage?.(6,a);bark(p,'crash')}return}
    if(d>1.3){go(p,o.pos.x,o.pos.z,d>5?5:3.4);a.face(y);return}still(p);a.face(y);if((p.shotT-=p.dt)<0&&!(a.stunUntil>G.time)){p.shotT=rnd(.75,1.5);G.combat?.melee?.(a,o);if(chance(.25))bark(p,'fight')}}
  const AIM={x:0,y:0,z:0},DM={pistol:.42,revolver:.75,sawed:1.2},BU={pistol:3,revolver:2,sawed:1};
  function shoot(p){const a=p.a,o=p.srcA;p.t-=p.dt;const d=o?dist2(a.pos.x,a.pos.z,o.pos.x,o.pos.z):99;if(!o||o.dead||o.removed||p.t<0||d>48){endFight(p);return}if(a.health<a.maxHealth*.3&&p.temper<.9){arm(p,false);scare(p,o.pos,rnd(8,12),o);return}
    if((p.losT-=p.dt)<0){p.losT=.3;p.los=canSee(a,o)}const y=Math.atan2(o.pos.x-a.pos.x,o.pos.z-a.pos.z);if(!p.los||d>(p.gun==='sawed'?9:20)){a.aiming=d<25;go(p,o.pos.x,o.pos.z,4.4);if(d<25)a.face(y);return}
    if((p.sT=(p.sT||0)-p.dt)<0){p.sT=rnd(.8,2);p.sv=one([-1.4,0,0,1.4])}const b=d<5?-1.6:0;a.aiming=true;a.face(y);a.move(Math.cos(y)*p.sv+Math.sin(y)*b,-Math.sin(y)*p.sv+Math.cos(y)*b);
    if(a.stunUntil>G.time||(p.shotT-=p.dt)>0)return;if(!p.burst){if(shooters>=3)return;p.burst=BU[p.gun]||3}shooters++;p.burst--;p.shotT=p.burst?DM[p.gun]||.4:rnd(1,2);
    const sp=o.vel?Math.hypot(o.vel.x,o.vel.z):0,hit=chance(clamp(.5-d*.016-sp*.03,.06,.5)),m=hit?0:rnd(.6,1.4)*(chance(.5)?1:-1);AIM.x=o.pos.x+Math.cos(y)*m;AIM.z=o.pos.z-Math.sin(y)*m;AIM.y=o.pos.y+1.15+(hit?0:rnd(-.3,.7));G.combat?.fire?.(a,AIM)}
  P.attack=(a,t)=>{if(a.ped)attack(a.ped,t)};

  /* ---------- aimed at ---------- */
  function aimed(p){const pl=G.player,a=p.a;if(!pl.aiming||pl.dead||pl.vehicle||/^(fists|knife|bat|grenade)$/.test(pl.weapon||'fists'))return false;const d=dist2(a.pos.x,a.pos.z,pl.pos.x,pl.pos.z);if(d>15)return false;if(pl.autoAim)return pl.autoAim===a;const y=pl.aimYaw||pl.yaw;return Math.abs(wrap(Math.atan2(a.pos.x-pl.pos.x,a.pos.z-pl.pos.z)-y))<.1+.35/Math.max(1,d)&&canSee(a,pl)}
  function hands(p){const a=p.a,pl=G.player;still(p);faceTo(p,pl.pos.x,pl.pos.z);act(p,'hands');if(p.aimNow){p.relT=0;p.aimT+=p.dt;
      if(!p.robbed&&near(a,5)&&p.aimT>1.5){p.robbed=true;P.stats.robbed++;const pos={x:a.pos.x+Math.sin(a.yaw)*.9,y:a.pos.y,z:a.pos.z+Math.cos(a.yaw)*.9};if(G.combat?.dropPickup)G.combat.dropPickup('money',pos,{amount:p.cash,life:45});else G.state.earn(p.cash,'Raub');p.cash=0;a.loot=0;bark(p,'robbed',true);if(!G.police?.crime?.('robbery',{pos:a.pos,victim:a,amount:.5}))p.wit={type:'robbery',pos};G.bus.emit('pedRobbed',{actor:a})}
      else if(chance(.012))bark(p,'hands')}
    else{p.relT+=p.dt;if(p.relT>(p.robbed?.8:2)){if(!p.wit&&chance(.6))p.wit={type:'assault',pos:{x:a.pos.x,y:a.pos.y,z:a.pos.z}};scare(p,pl.pos,rnd(9,13),pl)}}}

  /* ---------- jump out of the way of cars ---------- */
  function dodge(p){const a=p.a,L=G.vehicles.list;for(let i=0;i<L.length;i++){const v=L[i];if(!v.vel)continue;const sp=Math.hypot(v.vel.x,v.vel.z);if(sp<4.5)continue;const dx=a.pos.x-v.pos.x,dz=a.pos.z-v.pos.z;if(dx*dx+dz*dz>900)continue;const ux=v.vel.x/sp,uz=v.vel.z/sp,al=dx*ux+dz*uz;if(al<0||al-v.hz>sp*1.05)continue;const la=dx*uz-dz*ux;if(Math.abs(la)>v.hx+.85)continue;
      if(v._tr&&v._tr.mode==='rail'&&!v._tr.panic)continue;const s=la>=0?1:-1,mine=v===G.player.vehicle;p.dodge=.6;p.soft=false;p.dx=uz*s*5.6;p.dz=-ux*s*5.6;relax(p);a.glance?.(v.pos.x,v.pos.y+1,v.pos.z,2.4);if(mine||chance(.4))bark(p,'dodge',true);if(sp>9&&p.temper<.5&&al<sp*.7)a.play?.('Roll',{loop:false,fade:.05,speed:1.6});p.afterD=mine&&sp>12&&p.st!=='flee'&&chance(.3);return true}return false}

  /* somebody runs straight at a pedestrian: a look, a step aside in good time, and on they go */
  function yieldTo(p){const a=p.a,o=G.player;if(o.vehicle||o.dead||!(o.speed>3)||a.noCollide||a.sitting||a.stunUntil>G.time)return false;const dx=a.pos.x-o.pos.x,dz=a.pos.z-o.pos.z,sp=Math.hypot(o.vel.x,o.vel.z);if(sp<3)return false;const ux=o.vel.x/sp,uz=o.vel.z/sp,al=dx*ux+dz*uz;if(al<.3||al>sp*1.05)return false;const la=dx*uz-dz*ux;if(Math.abs(la)>.8)return false;
    const c=Math.sin(a.yaw)*-ux+Math.cos(a.yaw)*-uz;if(c<-.3&&p.temper>.35&&al>1.6)return false;            // back turned: most notice late or not at all
    const s=Math.abs(la)>.15?Math.sign(la):p.side,k=1.7+1.3*clamp(1.2-al/sp);p.dodge=.42;p.dx=uz*s*k;p.dz=-ux*s*k;p.soft=true;p.anim=null;a.glance?.(o.pos.x,o.pos.y+1.6,o.pos.z,1.8);if(chance(.12))bark(p,'dodge',true);return true}

  /* ---------- think (staggered, 5–9 Hz) ---------- */
  function step(p,dt){p.acc+=dt;if((p.tk-=dt)>0)return;const a=p.a;p.dt=Math.min(.5,p.acc);p.acc=0;p.tk=near(a,45)?.1+Math.random()*.04:.2+Math.random()*.06;if(a.dead||a.vehicle)return;if(a.isDown||a.motion){p.anim=null;return}
    if(p.dodge>0){p.dodge-=p.dt;a.move(p.dx,p.dz);if(p.dodge<=0){if(p.soft){p.soft=false;still(p);return}if(p.afterD){p.afterD=false;scare(p,G.player.pos,rnd(4,7),G.player)}else if(/^(chat|act|pause)$/.test(p.st)){p.st='walk';p.to=null}}return}
    if(p.st!=='flee'&&near(a,45)&&dodge(p))return;
    if(/^(walk|pause|chat|act|area|wait)$/.test(p.st)&&near(a,9)&&yieldTo(p))return;
    if(p.job!=='medic'&&near(a,16)){const pl=G.player,was=p.aimNow;p.aimNow=aimed(p);
      if(p.aimNow&&!/^(hands|fight|shoot)$/.test(p.st)){p.aimT+=p.dt;if(p.st==='call'){if(p.aimT>.2)hangUp(p);return}
        if(p.aimT>.22){p.aimT=0;if(p.gun&&p.temper>.55||p.temper>.965&&near(a,3)){attack(p,pl);return}if(p.st==='flee'?!near(a,7):p.temper>.8&&!near(a,6)){if(p.st!=='flee')scare(p,pl.pos,rnd(8,12),pl)}else{relax(p);p.st='hands';p.relT=0;p.area=null;bark(p,'hands',true)}}}
      else if(!p.aimNow){if(p.st!=='hands'&&!was)p.aimT=0;if(near(a,9)&&/^(walk|pause|act|area)$/.test(p.st))ambientBark(p)}}else p.aimNow=false;
    switch(p.st){
      case'walk':walk(p);break;
      case'wait':{still(p);p.t+=p.dt;const n=city.nodes[p.from.n],sig=n&&n.signal;a.face?.(Math.atan2(p.to.x-p.from.x,p.to.z-p.from.z));if(W.green(n,p.cross,G.time)&&(roadClear(p)||sig&&p.t>30))p.st='walk';else if(p.t>45){p.st='walk';p.cross=null;p.to=p.from;p.prev=-1}break}
      case'pause':still(p);act(p,p.act);p.t-=p.dt;if(p.t<=0){relax(p);p.st='walk'}break;
      case'chat':chat(p);break;case'act':actStep(p);break;case'area':area(p);break;
      case'flee':flee(p);break;case'cower':cower(p);break;case'hands':hands(p);break;case'call':call(p);break;case'fight':fight(p);break;case'shoot':shoot(p);break;
      case'complain':complain(p);break;case'tocar':tocar(p);break;case'medic':medic(p);break;
      default:p.st='walk'}}
  function chat(p){const a=p.a,m=p.mate;still(p);if(!m||m.a.dead||m.st!=='chat'||(p.t-=p.dt)<=0){if(m)m.mate=null;p.mate=null;relax(p);p.st='walk';p.to=null;return}faceTo(p,m.a.pos.x,m.a.pos.z);const sp=p.talk>G.time;play(p,sp?(p.tn||(p.tn=one(['talk1','talk2']))):'listen');
    if(p.lead&&near(a,13)){if(!p.cl&&barkCd<=0){p.cl=CHATS[chatI++%CHATS.length];p.ci=0;p.ct=0}if(p.cl&&(p.ct-=p.dt)<=0){const w=p.ci%2?m:p;say(w,p.cl[p.ci],true);w.talk=G.time+2.2;p.ct=2.7;if(++p.ci>=p.cl.length){p.cl=null;barkCd=9}}}else if(!sp&&chance(.05))p.talk=G.time+rnd(1.5,4)}
  function actStep(p){const a=p.a,k=p.act;still(p);if(p.hy!=null)a.face?.(p.hy);act(p,k);p.t-=p.dt;if(k==='beg'||k==='vendor'||k==='busker'){if(near(a,12)&&chance(.03))bark(p,k)}else if(chance(.007)&&(k==='dance'||k==='work'))bark(p,k);
    if(p.t<=0){if(/^(vendor|busker|beg|work)$/.test(k)){p.t=60;if(!eye.seen(a.pos.x,a.pos.z)&&!near(a,40))drop(p);return}relax(p);a.noCollide=false;p.hy=null;p.job=null;p.st='walk';p.to=null}}
  function area(p){const a=p.a,q=p.area;if(!q){p.st='walk';p.to=null;return}p.t-=p.dt;if(p.act==='walk'){if(!p.gx||p.t<0||p.jam>3||dist2(a.pos.x,a.pos.z,p.gx,p.gz)<1.2){p.jam=0;p.gx=0;const L=q.type==='square'?14:34;for(let k=0;k<12;k++){const x=clamp(a.pos.x+rnd(-L,L),q.x0,q.x1),z=clamp(a.pos.z+rnd(-L,L),q.z0,q.z1);if(dry(x,z)&&dry((x+a.pos.x)/2,(z+a.pos.z)/2)&&(k>8||!pathD||q.type!=='park'||pathD(x,z)<0&&pathD((x+a.pos.x)/2,(z+a.pos.z)/2)<(p.jog?2:3))){p.gx=x;p.gz=z;break}}p.t=p.jog?16:rnd(8,26);if(!p.jog&&q.type==='square'&&chance(.4)){p.act=one(['text','stand','phone','drink']);p.t=rnd(4,12);return}}if(p.gx)go(p,p.gx,p.gz,p.spd);else still(p);if(p.jog&&chance(.004))bark(p,'jog')}
    else{still(p);act(p,p.act);if(p.act==='dance'&&chance(.006))bark(p,'dance');if(p.t<0){if(p.act==='lie'||p.act==='beg'){p.t=60;return}relax(p);p.act='walk';p.gx=0}}}
  function ambientBark(p){if(barkCd>0||p.sayCd>G.time||!chance(.05))return;const pl=G.player,h=G.state.d.time,d=city.districtAt(p.a.pos.x,p.a.pos.z),armed=!pl.vehicle&&(pl.weapon||'fists')!=='fists';
    bark(p,p.fear>.3?'calm':armed&&chance(.7)?'gunseen':(G.police?.stars||0)>0&&chance(.6)?'wanted':wet()>.4&&chance(.5)?'regen':chance(.6)?d:h>4&&h<10?'morgen':h>4&&h<18?'tag':h>4&&h<22?'abend':'nacht')}

  /* ---------- drivers on foot ---------- */
  function complain(p){const a=p.a,o=p.srcA&&!p.srcA.dead?p.srcA:null,v=p.car&&p.car.v;p.t-=p.dt;if(p.t<=0||o&&!near(o,1e4)||o&&dist2(o.pos.x,o.pos.z,a.pos.x,a.pos.z)>26){relax(p);p.st='tocar';p.t=18;return}
    const t=o||v||a,d=dist2(a.pos.x,a.pos.z,t.pos.x,t.pos.z);if(o&&d>2.6&&!(o.vehicle&&d<o.vehicle.hz+1.8)){relax(p);go(p,t.pos.x,t.pos.z,2.4)}else{still(p);faceTo(p,t.pos.x,t.pos.z);play(p,'talk_angry')}if((p.sT=(p.sT||0)-p.dt)<=0){p.sT=3.1;bark(p,'crash',true)}}
  function tocar(p){const c=p.car,v=c&&c.v,a=p.a;p.t-=p.dt;if(!v||p.t<0||v.wrecked||v.driver||!G.vehicles.list.includes(v)||G.player.vehicle===v){p.car=null;p.st='walk';p.to=null;return}
    if(go(p,v.pos.x+Math.cos(v.yaw)*(v.hx+.6),v.pos.z-Math.sin(v.yaw)*(v.hx+.6),2)<1.1){relax(p);if(G.traffic?.reboard?.(c,a))drop(p,false);else{p.car=null;p.st='walk';p.to=null}}}
  /** Take over an actor (car drivers): state flee | complain | fight | walk */
  P.adopt=(a,state='walk',tgt=null,car=null)=>{if(!a||a.dead||a.removed)return null;const p=a.ped||rec(a,'walk');p.car=car;p.tk=.25;if(state==='flee'){const q=tgt?.pos||tgt||a.pos;scare(p,q,rnd(9,14),tgt&&tgt.pos?tgt:null);if(tgt===G.player)bark(p,'jacked',true)}else if(state==='fight')attack(p,tgt||G.player);else if(state==='complain'){p.st='complain';p.srcA=tgt;p.t=rnd(7,11);p.sT=.4}else p.st=state;return p};

  /* ---------- medics ---------- */
  function sendMedics(b){const c=G.traffic.dispatch({model:'ambulance',x:b.a.pos.x,z:b.a.pos.z,siren:true,onArrive:(c,v)=>{const l=[];for(const s of [-1,1]){const p=make({x:v.pos.x-Math.cos(v.yaw)*s*(v.hx+.7),z:v.pos.z+Math.sin(v.yaw)*s*(v.hx+.7),role:'medic',st:'medic'});if(p){p.job='medic';p.body=b.a;p.amb=c;p.sd=s;p.ph=0;l.push(p)}}c.crew=l;P.stats.medics++;if(!l.length)G.traffic.resume(c)}});b.sent=!!c}
  function medic(p){const a=p.a,b=p.body,v=p.amb.v;p.t+=p.dt;if(p.ph===0){if(!b||b.removed||p.t>25){p.ph=2;p.t=0;relax(p)}else if(go(p,b.pos.x+p.sd*.8,b.pos.z+.2,3.4)<.7){p.ph=1;p.t=0;still(p)}}
    else if(p.ph===1){still(p);faceTo(p,b.pos.x,b.pos.z);act(p,'kneel');if(p.sd>0&&p.t>1.5&&!p.said){p.said=true;bark(p,'medic',true)}if(p.t>7){relax(p);p.ph=2;p.t=0;if(!b.removed)G.actors.remove(b)}}
    else if(go(p,v.pos.x-Math.cos(v.yaw)*p.sd*(v.hx+.6),v.pos.z+Math.sin(v.yaw)*p.sd*(v.hx+.6),2.6)<1.2||p.t>14||p.amb.gone){const c=p.amb,l=c.crew,i=l.indexOf(p);if(i>=0)l.splice(i,1);drop(p);if(!l.length)G.traffic.resume(c)}}

  /* ---------- events ---------- */
  P.init=()=>{const bus=G.bus;import('../world/terrain-park.js').then(m=>{pathD=m.pathD||null}).catch(()=>{});
    bus.on('witnessCall',e=>{const p=e.actor&&e.actor.ped;if(p&&!p.a.dead)onCall(p)});
    bus.on('actorHurt',e=>{const p=e.actor&&e.actor.ped,by=e.by;if(!p||p.a.dead||p.job==='medic')return;const a=p.a;if(p.st==='call'){relax(p);p.st='walk'}
      if(by&&p.st!=='fight'&&p.st!=='shoot'){const melee=e.type==='melee'||e.type==='hit';if(p.gun&&p.temper>.35||melee&&p.temper>.62&&a.health>a.maxHealth*.4)attack(p,by);else scare(p,by.pos,rnd(10,15),by)}
      if(by===G.player&&e.type!=='vehicle')for(const q of all)if(q!==p&&!q.a.dead&&/^(walk|wait|pause|chat|act|area)$/.test(q.st)&&dist2(q.a.pos.x,q.a.pos.z,a.pos.x,a.pos.z)<11&&canSee(q.a,a))scare(q,by.pos,rnd(6,10),by)});
    bus.on('actorDied',e=>{const a=e.actor;if(!a||a.kind==='player')return;if(a.ped)drop(a.ped,false);if(a.pos.x>2500)return;
      for(const q of all)if(!q.a.dead&&/^(walk|wait|pause|chat|act|area)$/.test(q.st)&&dist2(q.a.pos.x,q.a.pos.z,a.pos.x,a.pos.z)<18&&canSee(q.a,a)){scare(q,a.pos,rnd(7,12),e.by===G.player?G.player:null);if(chance(.5))bark(q,'body',true)}
      if((a.kind==='ped'||a.kind==='gang')&&!a.vehicle){bodies.push({a,t:G.time,sent:false});if(bodies.length>6)bodies.shift()}});
    bus.on('actorBump',e=>{const p=e.b&&e.b.ped;if(!p)return;p.sayCd=G.time+3;p.a.glance?.(e.a.pos.x,e.a.pos.y+1.6,e.a.pos.z,2.5);if(p.temper>.94&&e.speed>4)attack(p,e.a)});
    bus.on('vehicleHit',e=>{if(e.vehicle&&(e.impulse||0)>4)P.notice(e.vehicle.pos,22)});
    bus.on('playerRespawn',()=>{for(const p of all)if(p.st==='fight'||p.st==='shoot')endFight(p)})};
  P.clear=(x,z,r=30)=>{for(let i=all.length-1;i>=0;i--){const p=all[i];if(p&&(x===undefined||(p.a.pos.x-x)**2+(p.a.pos.z-z)**2<r*r))drop(p)}};
  P.onStart=()=>{P.clear();bodies.length=0;fill=1.5;burst=3};

  P.update=dt=>{const p=G.player&&G.player.pos;if(!p||!P.enabled)return;barkCd-=dt;if((shotScan-=dt)<0){shotScan=.25;shooters=0}
    if(p.x>2400)return;if(Math.hypot(p.x-lastPX,p.z-lastPZ)>50){fill=1.2;burst=3}lastPX=p.x;lastPZ=p.z;fill=Math.max(0,fill-dt);
    for(let i=all.length-1;i>=0;i--){const q=all[i];if(!q)continue;const a=q.a;if(a.removed){drop(q,false);continue}if(q.fear>0&&q.st==='walk')q.fear=Math.max(0,q.fear-dt*.02);
      if(q.frame===G.frame)q.miss=0;else if(++q.miss>8&&!a.dead)step(q,dt);                                  // fallback actor module without brains
    }
    if((tSpawn-=dt)<0||fill>0){tSpawn=.18;const want=target();if(burst>0&&--burst<2){for(let i=0;i<60&&all.length<want;i++){front=i%2===0;populate(true)}front=false}else if(all.length<want)populate(fill>0);
      const fast=G.player.vehicle&&Math.abs(G.player.vehicle.speed||0)>12;for(let i=all.length-1;i>=0;i--){const q=all[i];if(!q)continue;const a=q.a,d=dist2(a.pos.x,a.pos.z,p.x,p.z);if(a.dead){drop(q,false);continue}if((q.job==='medic'||q.st==='call')&&d<140)continue;if(d>150||d>(fast?78:98)&&!eye.seen(a.pos.x,a.pos.z)||all.length>want+3&&d>45&&!eye.seen(a.pos.x,a.pos.z))drop(q)}}
    if((medT-=dt)<0){medT=2;for(let i=bodies.length-1;i>=0;i--)if(bodies[i].a.removed||G.time-bodies[i].t>65)bodies.splice(i,1);
      if(bodies.length&&G.traffic?.dispatch&&(G.police?.stars||0)<3)for(const b of bodies)if(!b.sent&&G.time-b.t>9&&dist2(b.a.pos.x,b.a.pos.z,p.x,p.z)<90){sendMedics(b);if(b.sent)b.a.keepCorpse=true;break}}};
  P.debug=()=>all.map(p=>({st:p.st,act:p.act,x:+p.a.pos.x.toFixed(1),z:+p.a.pos.z.toFixed(1),jam:p.jam,cross:p.cross}));
  return P}
