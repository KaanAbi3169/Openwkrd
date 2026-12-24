// Minimap + full-screen map + GPS. The base layer (coast, blocks, roads, bridges, buildings) comes from G.city only; blips and routes on top.
import {el,K,H,T} from './dom.js';import {icon,drawIcon} from './icons.js';import {money,clamp} from '../core/util.js';import {DISTRICTS,EAST} from '../world/city.js';
const VS=['Westkai','Achte Allee','Siebte Allee','Fünfte Allee','Dritte Allee','Ostkai','Dockstraße','Ziegelweg','Fliederweg','Hügelstraße'],HN={0:'Nordring',4:'Parkstraße',9:'Neonmeile',12:'Kontorstraße',15:'Börsenstraße',19:'Batteriestraße'};
const POI={gunshop:['gun','Waffen','shop'],clothing:['shirt','Kleidung','shop'],garage:['wrench','Tuning','shop'],pawnshop:['cash','Pfandhaus','shop'],jewelry:['gem','Juwelier','shop'],cardealer:['car','Autohaus','shop'],burger:['burger','Essen','shop'],kiosk:['burger','Kiosk','shop'],barber:['scissors','Friseur','shop'],gym:['dumbbell','Fitness','shop'],
 bank:['bank','Bank','service'],hospital:['cross','Klinik','service'],police:['badge','Polizei','service'],estate:['key','Immobilien','service'],club:['note','Club','fun'],casino:['dice','Casino','fun'],home_start:['home','Zuhause','home'],penthouse:['crown','Penthouse','home'],villa:['crown','Villa','home'],warehouse:['warehouse','Lager','home'],gang_hq:['skull','Kartell','service'],office:['person','Büro','service']};
const COL={shop:'#ffb21a',service:'#4b86e8',fun:'#d65db1',home:'#3fbf6b',mission:'#ffd23f'};
const GROUPS=[['mission','Aufträge','flag'],['shop','Läden','shirt'],['service','Dienste','bank'],['fun','Nachtleben','note'],['home','Besitz','home']];
const HOUSE={gosse:'#6a4f42',altstadt:'#705a48',sonnenberg:'#5c6b50',hafen:'#525c66',downtown:'#4d5d75',gartenstadt:'#6b4f47',suedpier:'#4a5b69',strand:'#6d624e',neon:'#65497c'};
export function createMap(G,ui){
  const c=G.city,Bd=c.bounds,X0=Bd.x0,Z0=Bd.z0,SX=Bd.x1-X0,SZ=Bd.z1-Z0,P=1.35;const M={},nodes=c.nodes;
  const rowName=(j,x)=>HN[j]&&x<315?HN[j]:x>315&&j===17?'Strandpromenade':`${20-j}. Straße`+(x>315?' Ost':'');
  const edgeName=e=>e.bridge?e.bridge.name:e.axis==='x'?rowName(nodes[e.a].j,nodes[e.a].x):VS[nodes[e.a].i]||'';
  M.street=(x,z)=>{const q=c.nearestEdge(x,z);return !q.edge||q.dist>26?'':edgeName(q.edge)};
  const DN=k=>DISTRICTS[k]?.name||'';M.district=(x,z)=>{const s=c.statue;if(s&&Math.hypot(x-s.x,z-s.z)<s.r+8)return'Statueninsel';return DN(c.districtAt(x,z))};
  const place=()=>{const p=G.player,cur=G.interiors?.current;if(p&&p.pos.x>1500){const b=cur&&(cur.building||cur);const d=b&&b.door;return d?{x:d.x,z:d.z,yaw:d.yaw,inside:true}:{x:M.lx||0,z:M.lz||0,yaw:0,inside:true}}const v=p.vehicle;M.lx=p.pos.x;M.lz=p.pos.z;return{x:p.pos.x,z:p.pos.z,yaw:v?v.yaw:p.yaw,inside:false}};M.place=place;
  /* land and water from baseHeight */
  const Q=3,NX=Math.round(SX/Q),NZ=Math.round(SZ/Q),coast=document.createElement('canvas');coast.width=NX;coast.height=NZ;{const g=coast.getContext('2d'),im=g.createImageData(NX,NZ),d=im.data;for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k+=4){const x=X0+(i+.5)*Q,z=Z0+(j+.5)*Q,h=c.baseHeight(x,z);let C;if(h<c.SEA)C=h<c.SEA-3?[20,48,61]:[29,66,82];else if(x>315&&z>EAST.z1&&h<-.05)C=[150,130,92];else if(h>1.2)C=[44+h*.9,56+h*1.1,42+h*.7];else C=[42,44,47];d[k]=C[0];d[k+1]=C[1];d[k+2]=C[2];d[k+3]=255}g.putImageData(im,0,0)}
  const widths=[...new Set(c.edges.filter(e=>!e.bridge).map(e=>e.w))].sort((a,b)=>a-b),br=c.edges.filter(e=>e.bridge);
  // vector base in world units; g already transformed. px = size of one screen pixel in metres
  const base=(g,px,detail)=>{g.imageSmoothingEnabled=true;g.drawImage(coast,X0,Z0,SX,SZ);for(const b of c.blocks){if(!b.open)continue;const gr=b.open==='park'||b.open==='green';g.fillStyle=gr?'#35603f':b.open==='square'?'#7d6b91':b.open==='pier'?'#6b5b48':'#4a4b4c';g.fillRect(b.x0+3,b.z0+3,b.x1-b.x0-6,b.z1-b.z0-6)}
    const seg=e=>{g.moveTo(nodes[e.a].x,nodes[e.a].z);g.lineTo(nodes[e.b].x,nodes[e.b].z)};
    for(const e of br){const b=e.bridge;g.fillStyle='#0c0d10';g.fillRect(b.x0-2,b.z-b.w/2-3,b.x1-b.x0+4,b.w+6);g.fillStyle='#c9c4b7';g.fillRect(b.x0,b.z-b.w/2,b.x1-b.x0,b.w);for(const t of [.22,.78]){g.fillStyle='#0c0d10';g.fillRect(b.x0+(b.x1-b.x0)*t-2.5,b.z-b.w/2-6,5,b.w+12)}}
    for(let pass=0;pass<2;pass++){g.lineCap='square';for(const w of widths){g.beginPath();for(const e of c.edges)if(e.w===w&&!e.bridge)seg(e);g.lineWidth=pass?w-2:w+2;g.strokeStyle=pass?(w>=16?'#a5a39c':'#84878a'):'#17191c';g.stroke()}}
    g.lineCap='butt';g.beginPath();br.forEach(seg);g.lineWidth=12;g.strokeStyle='#a5a39c';g.stroke();
    for(const d in HOUSE){g.beginPath();for(const b of c.buildings)if(b.district===d)g.rect(b.x-b.hx,b.z-b.hz,b.hx*2,b.hz*2);g.fillStyle=HOUSE[d];g.fill();if(detail){g.lineWidth=px;g.strokeStyle='rgba(0,0,0,.45)';g.stroke()}}
    const s=c.statue;if(s){g.beginPath();for(let i=0;i<11;i++){const a=i*Math.PI/5.5+.28,r=i%2?s.r*.32:s.r*.55;g[i?'lineTo':'moveTo'](s.x+Math.sin(a)*r,s.z-Math.cos(a)*r)}g.closePath();g.fillStyle='#8fc7ae';g.fill()}};
  // paper map: nearly without colour, so that only routes and symbols catch the eye
  const grey=(g,a)=>{g.save();g.globalCompositeOperation='saturation';g.globalAlpha=a;g.fillStyle='#777';g.fillRect(X0,Z0,SX,SZ);g.globalCompositeOperation='screen';g.globalAlpha=1;g.fillStyle='#30312e';g.fillRect(X0,Z0,SX,SZ);g.restore()};
  const pre=document.createElement('canvas');pre.width=SX*P|0;pre.height=SZ*P|0;const paintPre=()=>{const g=pre.getContext('2d');g.setTransform(P,0,0,P,0,0);g.translate(-X0,-Z0);base(g,1/P,false);grey(g,.86)};paintPre();G.bus.on('gpuRestored',paintPre);pre.addEventListener('contextrestored',paintPre);
  // district captions: one per connected group of blocks, so split districts (midtown / financial) are named twice
  const caps=[];{const seen=new Set(),near=(a,b)=>a.x0<b.x1+24&&b.x0<a.x1+24&&a.z0<b.z1+24&&b.z0<a.z1+24;for(const b of c.blocks){if(seen.has(b)||b.open==='park')continue;const grp=[],st=[b];seen.add(b);while(st.length){const q=st.pop();grp.push(q);for(const o of c.blocks)if(!seen.has(o)&&o.open!=='park'&&o.district===b.district&&near(q,o)){seen.add(o);st.push(o)}}if(grp.length<2)continue;let x=0,z=0,n=0;for(const q of grp){const a=(q.x1-q.x0)*(q.z1-q.z0);x+=(q.x0+q.x1)/2*a;z+=(q.z0+q.z1)/2*a;n+=a}caps.push([DN(b.district),x/n,z/n,0])}
    for(const b of c.blocks)if(b.open&&b.name)caps.push([b.name,(b.x0+b.x1)/2,(b.z0+b.z1)/2,b.open==='park'?1:2]);if(c.statue)caps.push(['Statueninsel',c.statue.x,c.statue.z+c.statue.r+16,1])}

  /* ---- markers: marker({x,y,z,color,label,blip,world,r,group,edge}) ---- */
  let nid=1;const marks=M.marks=new Map();
  const fxOn=m=>{if(m.world===false||!m.r||m.fx||!G.fx?.marker)return;try{m.fx=G.fx.marker({x:m.x,y:m.y??G.collision.groundAt(m.x,m.z),z:m.z},{color:m.color||'#ffb21a',r:m.r})}catch(e){console.warn('[ui.marker]',e)}},fxOff=m=>{try{m.fx?.remove?.()}catch{}m.fx=null};
  M.add=o=>{const m={color:'#ffb21a',...o,id:nid++};if(m.blip===true)m.blip='flag';else if(m.blip===null)m.blip=false;if(!m.group&&/^(sale|business|home)$/.test(m.blip))m.group='home';marks.set(m.id,m);fxOn(m);full.dirty=true;return m.id};
  M.update=(id,o)=>{const m=marks.get(id);if(!m)return;const mv=('x'in o&&o.x!==m.x)||('z'in o&&o.z!==m.z)||('r'in o&&o.r!==m.r)||('color'in o&&o.color!==m.color);Object.assign(m,o);if(mv){fxOff(m);fxOn(m)}};
  M.remove=id=>{const m=marks.get(id);if(!m)return;fxOff(m);m.tag?.remove();marks.delete(id);full.dirty=true};
  const pois=[];for(const k in c.pois)if(POI[k])for(const id of c.pois[k]){const b=c.buildings[id];pois.push({x:b.door.x,z:b.door.z,label:b.name||POI[k][1],sub:POI[k][1],blip:POI[k][0],group:POI[k][2],color:COL[POI[k][2]],b,kind:k})}M.pois=pois;
  const sprites=new Map(),sprite=(name,col,s)=>{const k=name+col+s;let q=sprites.get(k);if(!q){q=document.createElement('canvas');q.width=q.height=s;const g=q.getContext('2d');const m=/^#(4b86e8|d65db1|2f8cff|ff3b30|d8453a|6fb1ff)/i.test(col)?col:'#f1eee4';g.shadowColor='#000';g.shadowBlur=s*.12;for(let i=0;i<3;i++)drawIcon(g,name,s/2,s/2,s*.8,'#0b0c0d');g.shadowBlur=0;drawIcon(g,name,s/2,s/2,s*.76,name==='star'||name==='flag'||name==='dot'?col:m);sprites.set(k,q)}return q};
  const arrow=(g,x,y,a,s)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,-s);g.lineTo(s*.72,s*.8);g.lineTo(0,s*.4);g.lineTo(-s*.72,s*.8);g.closePath();g.fillStyle='#fff';g.strokeStyle='#0c0d10';g.lineWidth=s*.28;g.lineJoin='round';g.stroke();g.fill();g.restore()};

  /* ---- GPS ---- */
  const full=M.full={dirty:true,open:false},routes={mission:null,way:null};M.routes=routes;
  const plan=(r,pl)=>{r.px=pl.x;r.pz=pl.z;try{r.pts=c.path(pl.x,pl.z,r.x,r.z);const e=r.pts[r.pts.length-1];if(Math.hypot(e.x-r.x,e.z-r.z)<130)r.pts.push({x:r.x,z:r.z});let l=0;for(let i=1;i<r.pts.length;i++)l+=Math.hypot(r.pts[i].x-r.pts[i-1].x,r.pts[i].z-r.pts[i-1].z);r.len=l}catch{r.pts=null}};
  M.setRoute=t=>{if(t&&!(t.x<1500))t=null;const o=routes.mission;if(t&&o&&o.x===t.x&&o.z===t.z)return;routes.mission=t?{x:t.x,z:t.z,color:t.color||'#ffd23f'}:null;if(t)plan(routes.mission,place());full.dirty=true};
  M.setWaypoint=t=>{routes.way=t?{x:t.x,z:t.z,color:'#6fb1ff',label:t.label}:null;if(t)plan(routes.way,place());full.dirty=true;G.bus.emit('waypoint',t)};
  const drawRoute=(g,r,w)=>{if(!r||!r.pts)return;g.beginPath();r.pts.forEach((p,i)=>i?g.lineTo(p.x,p.z):g.moveTo(p.x,p.z));g.lineJoin=g.lineCap='round';g.strokeStyle='#0c0d10';g.lineWidth=w*1.6;g.stroke();g.strokeStyle=r.color;g.lineWidth=w;g.stroke()};
  let gt=0;M.gps=dt=>{gt-=dt;if(gt>0)return;gt=.7;const pl=place();for(const k of ['mission','way']){const r=routes[k];if(!r)continue;const d=Math.hypot(r.x-pl.x,r.z-pl.z);if(k==='way'&&d<16&&!pl.inside){M.setWaypoint(null);ui.toast('Ziel erreicht',{icon:'pin',kind:'ok'});continue}if(Math.hypot(pl.x-r.px,pl.z-r.pz)>9)plan(r,pl)}};

  /* ---- minimap ---- */
  const cv=el('canvas'),g=cv.getContext('2d',{alpha:false});let W=0,Hh=0,D=1;
  M.canvas=cv;M.resize=()=>{D=Math.min(3,(window.devicePixelRatio||1)*(ui.scale||1));if(ui.dev==='touch')D=Math.min(2,D);W=Hh=116;cv.width=Math.round(W*D);cv.height=Math.round(Hh*D)};M.resize();
  let zoom=1.1,mt=0;const cops=[];let copT=0;const copOf=()=>{const n=performance.now();if(n-copT>90){copT=n;cops.length=0;try{G.police.blips?.(cops)}catch(e){if(!M.pe){M.pe=1;console.warn('[ui.map]',e)}}}return cops};
  M.search=()=>{const p=G.police,s=p?.stars>0?p.search:null;return s&&s.r?s:null};
  // police layer, shared by both maps: pulsing search area and units. World (x,z) -> pixel (A*x+C*z+ex, B*x+E*z+ey); real clock, so it also pulses while paused.
  const drawPolice=(g,A,B,C,E,ex,ey,k,D)=>{if(!(G.police?.stars>0))return;const t=performance.now()/1000,sr=M.search();
    if(sr){const x=A*sr.x+C*sr.z+ex,y=B*sr.x+E*sr.z+ey,r=sr.r*k,w=t*.75%1;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=`rgba(255,59,48,${(.2+.09*Math.sin(t*4.7)).toFixed(3)})`;g.fill();g.lineWidth=2*D;g.strokeStyle='#ff3b30';g.stroke();g.beginPath();g.arc(x,y,r*w,0,7);g.strokeStyle=`rgba(255,120,110,${((1-w)*.8).toFixed(3)})`;g.stroke()}
    const f=(t*4|0)%2;for(const q of copOf()){const x=A*q.x+C*q.z+ex,y=B*q.x+E*q.z+ey;if(x<-20||y<-20||x>g.canvas.width+20||y>g.canvas.height+20)continue;const col=q.alert&&f?'#ff3b30':'#2f8cff';if(q.type==='heli'){const z=Math.round(17*D);g.drawImage(sprite('heli',col,z),x-z/2,y-z/2);continue}
      g.lineWidth=1.2*D;g.strokeStyle='#0c0d10';g.fillStyle=col;if(q.type==='car'){const a=Math.sin(q.yaw),b=Math.cos(q.yaw);g.save();g.translate(x,y);g.rotate(Math.atan2(A*a+C*b,-(B*a+E*b)));g.beginPath();g.roundRect(-3.4*D,-5.6*D,6.8*D,11.2*D,2*D);g.fill();g.stroke();g.fillStyle='#fff';g.fillRect(-2.2*D,-2.6*D,4.4*D,2.2*D);g.restore()}else{g.beginPath();g.arc(x,y,3.4*D,0,7);g.fill();g.stroke()}}};
  // health (left half) and armour (right half) run around the radar
  const ring=(g,cx,cy,hw)=>{const p=G.player,h=clamp(p.health/(p.maxHealth||100)),a=clamp((p.armor||0)/100),r=hw-2.5*D,low=h<.25&&performance.now()%600<300;g.lineCap='butt';g.lineWidth=5*D;g.strokeStyle='#0b0c0d';g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();
    const S=Math.PI/2+.07,L=Math.PI-.14,arc=(f,dir,col,bg)=>{g.lineWidth=3.4*D;g.strokeStyle=bg;g.beginPath();dir>0?g.arc(cx,cy,r,S,S+L):g.arc(cx,cy,r,S-.14-L,S-.14);g.stroke();if(f<=0)return;g.strokeStyle=col;g.beginPath();dir>0?g.arc(cx,cy,r,S,S+L*f):g.arc(cx,cy,r,S-.14-L*f,S-.14);g.stroke()};
    arc(h,1,low?'#e9e4d8':h<.25?'#c23b2e':'#6f9a62','#26332a');arc(a,-1,'#5f8fb0','#222b32')};
  M.draw=dt=>{mt-=dt;const v=G.player.vehicle;const tz=v?clamp(1.05-Math.abs(v.speed||0)*.012,.55,1.05):1.35;zoom+=(tz-zoom)*Math.min(1,dt*1.5);if(mt>0)return;mt=.05;
    const pl=place(),rot=G.state.d.settings.mapRotate!==false?(pl.inside?Math.PI:G.camera?.yaw??pl.yaw):Math.PI,s=zoom*D,cs=Math.cos(rot),sn=Math.sin(rot),cx=W*D/2,cy=Hh*D*.5;
    const A=-cs*s,B=-sn*s,C=sn*s,E=-cs*s,ex=cx-(A*pl.x+C*pl.z),ey=cy-(B*pl.x+E*pl.z);
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#23282a';g.fillRect(0,0,cv.width,cv.height);g.setTransform(A,B,C,E,ex,ey);
    const R=105/zoom,qx=clamp(pl.x-R,X0,Bd.x1-1),qz=clamp(pl.z-R,Z0,Bd.z1-1),qw=Math.min(pl.x+R,Bd.x1)-qx,qh=Math.min(pl.z+R,Bd.z1)-qz;if(qw>1&&qh>1)g.drawImage(pre,(qx-X0)*P,(qz-Z0)*P,qw*P,qh*P,qx,qz,qw,qh);
    drawRoute(g,routes.mission,4.2/zoom);drawRoute(g,routes.way,4.2/zoom);g.setTransform(1,0,0,1,0,0);
    const bs=Math.round(17*D),hw=cv.width/2,put=(m,edge,size=bs)=>{let x=A*m.x+C*m.z+ex,y=B*m.x+E*m.z+ey;const dx=x-cx,dy=y-cy,l=Math.hypot(dx,dy),lim=hw-7*D-size/2;if(l>lim){if(!edge)return;x=cx+dx/l*lim;y=cy+dy/l*lim}g.drawImage(sprite(m.blip||'dot',m.color,size),x-size/2,y-size/2)};
    for(const p of pois)if(Math.abs(p.x-pl.x)<150&&Math.abs(p.z-pl.z)<150)put(p,false,Math.round(14*D));
    for(const m of marks.values())if(m.blip!==false&&m.x<1500&&(m.edge||Math.abs(m.x-pl.x)<260&&Math.abs(m.z-pl.z)<260))put(m,m.edge);
    if(routes.way)put({x:routes.way.x,z:routes.way.z,color:'#6fb1ff',blip:'pin'},true);
    drawPolice(g,A,B,C,E,ex,ey,s,D);
    const fx=Math.sin(pl.yaw),fz=Math.cos(pl.yaw);arrow(g,cx,cy,Math.atan2(A*fx+C*fz,-(B*fx+E*fz)),8*D);
    const nx=-C/s,ny=-E/s,k=hw-13*D,X=cx+nx*k,Y=cy+ny*k;g.fillStyle='#0c0d10';g.beginPath();g.arc(X,Y,7*D,0,7);g.fill();g.fillStyle='#f3efe6';g.font=`900 ${12*D}px "Sofia Sans Extra Condensed",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('N',X,Y+D*.5);ring(g,cx,cy,hw)};

  /* ---- full map ---- */
  const hide=new Set();let F=null;
  M.taxiFare=(x,z)=>{const p=place();return Math.round((15+Math.hypot(x-p.x,z-p.z)*.09)/5)*5};
  M.taxi=async(x,z,label)=>{const ne=c.nearestEdge(x,z);const why=G.police?.stars>0?'Mit Fahndung am Hals hält kein Taxi.':G.player.vehicle?'Steig erst aus.':place().inside?'Geh erst vor die Tür.':G.heists?.active||G.missions?.active?'Während eines Auftrags fährt kein Taxi.':ne.dist>140?'Da führt keine Straße hin.':null;if(why){ui.snd('ui_error');ui.toast(why,{icon:'taxi',kind:'bad'});return false}
    const f=M.taxiFare(x,z);if(!G.state.spend(f,'Taxi')){ui.snd('ui_error');ui.toast('Der Fahrer will '+money(f)+' sehen.',{icon:'taxi',kind:'bad'});return false}
    const d=Math.hypot(x-G.player.pos.x,z-G.player.pos.z);full.close?.();G.input.lock();try{await ui.fade(true,.4);let t=null;const b=pois.find(p=>Math.hypot(p.x-x,p.z-z)<4);if(b){const q=b.b.door;t={x:q.x+Math.sin(q.yaw)*3,z:q.z+Math.cos(q.yaw)*3,yaw:q.yaw+Math.PI}}else{const e=ne.edge,A=nodes[e.a],u=clamp(ne.t,8,e.len-8),o=e.w/2+1.8;t=e.axis==='x'?{x:A.x+u,z:A.z+(z>=A.z?o:-o)}:{x:A.x+(x>=A.x?o:-o),z:A.z+u}}
      G.player.teleport(t.x,t.z,t.yaw||0);G.traffic?.clear?.(t.x,t.z,12);G.state.d.time=(G.state.d.time+d/900)%24;G.bus.emit('taxi',{x:t.x,z:t.z});await ui.wait(.35);await ui.fade(false,.5)}finally{G.input.unlock()}ui.toast((label?label+' – ':'')+'Angekommen',{icon:'taxi',kind:'ok'});return true};
  M.openFull=()=>{if(full.open||!G.started)return;const pl=place();const can=el('canvas'),ctx=can.getContext('2d',{alpha:false}),ov=el('canvas.ov'),oc=ov.getContext('2d');let ovOn=false;const v=M.view={x:pl.x,z:pl.z,s:innerWidth<innerHeight?.75:.95};let sel=null,card=null;
    const chips=GROUPS.map(([k,n,ic])=>el('button.chip'+(hide.has(k)?'':'.on'),{html:icon(ic)+n,style:'--cc:'+COL[k],'aria-pressed':String(!hide.has(k)),onclick:e=>{const b=e.currentTarget;hide.has(k)?hide.delete(k):hide.add(k);b.classList.toggle('on',!hide.has(k));b.setAttribute('aria-pressed',String(!hide.has(k)));full.dirty=true}}));
    const lim=()=>{const hx=innerWidth/2/v.s,hz=innerHeight/2/v.s,m=60,mx=(X0+Bd.x1)/2,mz=(Z0+Bd.z1)/2;v.x=SX+2*m<2*hx?mx:clamp(v.x,X0-m+hx,Bd.x1+m-hx);v.z=SZ+2*m<2*hz?mz:clamp(v.z,Z0-m+hz,Bd.z1+m-hz);full.dirty=true};
    const zoomBy=(k,x=innerWidth/2,y=innerHeight/2)=>{const s=clamp(v.s*k,Math.min(innerWidth/(SX+120),innerHeight/(SZ+120)),6);v.x+=(x-innerWidth/2)*(1/v.s-1/s);v.z+=(y-innerHeight/2)*(1/v.s-1/s);v.s=s;lim()};lim();
    const node=el('div.fmap',null,can,ov,el('div.bar',null,el('button.sq',{html:icon('back'),'aria-label':'Zurück','data-snd':'ui_back',onclick:()=>F.close()}),el('div.chips',null,chips)),el('div.zm',null,el('button.sq',{html:icon('target'),'aria-label':'Zu mir',onclick:()=>{const p=place();v.x=p.x;v.z=p.z;lim()}}),el('button.sq',{html:icon('plus'),'aria-label':'Näher',onclick:()=>zoomBy(1.5)}),el('button.sq',{html:icon('minus'),'aria-label':'Weiter weg',onclick:()=>zoomBy(1/1.5)})));
    full.open=true;full.dirty=true;F=ui.scr.open(node,{pause:true,kind:'map'});F.onClose=()=>{full.open=false;full.draw=null;removeEventListener('resize',size)};full.close=()=>F.close();
    const size=()=>{const d=Math.min(2,window.devicePixelRatio||1);can.width=ov.width=innerWidth*d;can.height=ov.height=innerHeight*d;lim()};size();addEventListener('resize',size);
    const vis=()=>{const o=[];for(const p of pois)if(!hide.has(p.group))o.push(p);for(const m of marks.values())if(m.blip!==false&&m.x<1500&&!hide.has(m.group||'mission'))o.push(m);return o};
    const sx=x=>(x-v.x)*v.s+innerWidth/2,sy=z=>(z-v.z)*v.s+innerHeight/2;
    const select=(t)=>{sel=t;card?.remove();card=null;full.dirty=true;if(!t)return;const dist=Math.hypot(t.x-pl.x,t.z-pl.z),isWay=routes.way&&Math.hypot(routes.way.x-t.x,routes.way.z-t.z)<2;const dd=M.district(t.x,t.z),nm=t.label||M.street(t.x,t.z)||dd;
      card=el('div.card',null,el('div.kerb'),el('b',{textContent:nm}),el('span',{textContent:[t.sub,dd!==nm&&dd,dist<1000?Math.round(dist/10)*10+' m':(dist/1000).toFixed(1).replace('.',',')+' km'].filter(Boolean).join(' · ')}),el('div.rw',null,ui.btn(isWay?'Route löschen':'Route setzen',()=>{M.setWaypoint(isWay?null:t);if(isWay)select(null);else F.close()},{cls:'pri',icon:'pin'}),ui.btn('Taxi '+money(M.taxiFare(t.x,t.z)),()=>M.taxi(t.x,t.z,t.label),{icon:'taxi'})));node.append(card)};
    const PT=new Map();let moved=0,pinch=0;can.addEventListener('pointerdown',e=>{try{can.setPointerCapture(e.pointerId)}catch{}PT.set(e.pointerId,{x:e.clientX,y:e.clientY});if(PT.size===1)moved=0;pinch=0});
    can.addEventListener('pointermove',e=>{const p=PT.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(PT.size===1){moved+=Math.abs(dx)+Math.abs(dy);if(moved>8){v.x-=dx/v.s;v.z-=dy/v.s;lim()}}else{moved=99;const [a,b]=[...PT.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoomBy(d/pinch,(a.x+b.x)/2,(a.y+b.y)/2);v.x-=dx/2/v.s;v.z-=dy/2/v.s;lim();pinch=d}});
    const upf=e=>{if(!PT.delete(e.pointerId))return;pinch=0;if(e.type==='pointerup'&&!PT.size&&moved<=8){let b=null,m=26*Math.min(1.5,ui.scale||1);for(const p of vis()){const d=Math.hypot(sx(p.x)-e.clientX,sy(p.z)-e.clientY);if(d<m){m=d;b=p}}if(b){ui.snd('ui_tap');select(b);return}const x=v.x+(e.clientX-innerWidth/2)/v.s,z=v.z+(e.clientY-innerHeight/2)/v.s;if(x<X0||x>Bd.x1||z<Z0||z>Bd.z1||c.height(x,z)<c.SEA){select(null);return}ui.snd('ui_tap');select({x,z,label:M.street(x,z)})}};can.addEventListener('pointerup',upf);can.addEventListener('pointercancel',upf);
    can.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)},{passive:false});
    F.onNav=(dx,dy)=>{if(card)return false;v.x+=dx*70/v.s;v.z+=dy*70/v.s;lim();return true};F.onAccept=()=>{if(card)return false;const x=v.x,z=v.z;if(c.height(x,z)>=c.SEA)select({x,z,label:M.street(x,z)});return true};
    const police=()=>{const on=G.police?.stars>0;if(!on&&!ovOn)return;ovOn=on;oc.clearRect(0,0,ov.width,ov.height);const d=ov.width/innerWidth,k=v.s*d;drawPolice(oc,k,0,0,k,ov.width/2-v.x*k,ov.height/2-v.z*k,k,d*1.25)};
    full.draw=()=>{police();if(!full.dirty)return;full.dirty=false;const d=can.width/innerWidth,k=v.s*d;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#1c2224';ctx.fillRect(0,0,can.width,can.height);ctx.setTransform(k,0,0,k,can.width/2-v.x*k,can.height/2-v.z*k);base(ctx,1/k,v.s>1.2);grey(ctx,.7);
      drawRoute(ctx,routes.mission,5/v.s);drawRoute(ctx,routes.way,5/v.s);ctx.setTransform(d,0,0,d,0,0);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
      const label=(t,x,y,f,col,rot)=>{if(x<-150||y<-150||x>innerWidth+150||y>innerHeight+150)return;ctx.save();ctx.translate(x,y);if(rot)ctx.rotate(-Math.PI/2);ctx.font=f;ctx.lineWidth=3.5;ctx.strokeStyle='rgba(12,13,16,.8)';ctx.strokeText(t,0,0);ctx.fillStyle=col;ctx.fillText(t,0,0);ctx.restore()};
      if(v.s>1.3){const f='700 13px "Sofia Sans Semi Condensed",sans-serif';for(const e of c.edges){const A=nodes[e.a],B=nodes[e.b];if(e.bridge||(e.axis==='x'?A.i%2===0:A.j%3===(A.i%2)*2))label(edgeName(e),sx((A.x+B.x)/2),sy((A.z+B.z)/2),f,'#f3efe6',e.axis==='z')}}
      const bs=Math.round((v.s<.7?20:27)*d*Math.min(1.5,ui.scale||1));
      ctx.setTransform(1,0,0,1,0,0);for(const p of vis().sort((a,b)=>(b.minor?1:0)-(a.minor?1:0)))ctx.drawImage(sprite(p.blip||'dot',p.color,bs),sx(p.x)*d-bs/2,sy(p.z)*d-bs/2);if(routes.way)ctx.drawImage(sprite('pin','#6fb1ff',bs),sx(routes.way.x)*d-bs/2,sy(routes.way.z)*d-bs/2);
      ctx.setTransform(d,0,0,d,0,0);if(v.s<=2.4)for(const [t,x,z,lv] of caps)if(!lv||v.s>(lv===1?.5:1.1))label(lv?t:t.toUpperCase(),sx(x),sy(z),`900 ${lv?17:v.s<.7?19:26}px "Sofia Sans Extra Condensed",sans-serif`,lv?'#bfe3c4':'#f3efe6');
      if(sel){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(sx(sel.x),sy(sel.z),21,0,7);ctx.stroke()}arrow(ctx,sx(pl.x),sy(pl.z),Math.PI-pl.yaw,13)};full.draw()};
  return M}
