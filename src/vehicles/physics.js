// Arcade-sim dynamics. One axle-pair tyre model for cars and bikes, plus boat and helicopter. Unit mass: forces are accelerations.
// Vehicle frame: f=(sin yaw, cos yaw), l=(cos yaw,-sin yaw) = LEFT, positive yaw rate turns left. pitch>0 nose up, roll>0 left side up.
import {clamp,damp,wrap} from '../core/util.js';
import {gearbox} from './models.js';
import {bridgeAt,baseHeight,height,BOUNDS,SEA} from '../world/city.js';
const g=9.81,GAIR=13.5;
const pac=a=>Math.sin(1.45*Math.atan(9*a));
const SURF={road:1,asphalt:1,concrete:1,sidewalk:.97,pavement:.97,bridge:1,wood:.88,boardwalk:.88,dirt:.74,gravel:.72,grass:.7,park:.7,mud:.55,sand:.56,beach:.56,rock:.8,water:.5};
export function createPhysics(G,hooks){
  const C=G.collision;let fb=0;
  /** Highest standable surface below maxY; the bridge deck only counts when we are on it, not under it. */
  const pick=b=>{if(b.y1<=fm&&b.y1>fb&&b.tag!=='ceiling'){const dx=fx-b.x,dz=fz-b.z;if(Math.abs(dx*b.c-dz*b.s)<=b.hx&&Math.abs(dx*b.s+dz*b.c)<=b.hz)fb=b.y1}};let fx=0,fz=0,fm=0;
  const floor=(x,z,maxY)=>{let y=C.ground(x,z);if(y>maxY+.6&&bridgeAt(x,z))y=baseHeight(x,z);fb=y;fx=x;fz=z;fm=maxY;C.query(x,z,.01,pick);return fb};
  const water=(x,z)=>{const t=G.terrain;const y=t&&t.waterHeight?t.waterHeight(x,z):SEA;return Number.isFinite(y)?y:SEA};
  const grip=(v)=>{let s=null;const t=G.terrain;if(t&&t.surface)s=t.surface(v.pos.x,v.pos.z);const n=typeof s==='string'?s:s&&(s.type||s.name||s.kind);let k=n?SURF[n]??1:typeof s==='number'?s:s&&s.grip||1;v.surf=n||'road';const off=v.M.off||0;if(k<.9)k=Math.min(.97,(k+(1-k)*off*.8)*(v.P.soft||1));v.drag=(1-Math.min(1,k))*2.2;return k*(1-(G.sky?.wet||0)*.17*(v.P.wet??1))};
  /** sample the four wheel heights -> ground plane (gy, gp pitch, gr roll) and per wheel residual */
  function ground(v,all=true){const m=v.m,s=Math.sin(v.yaw),c=Math.cos(v.yaw),x=v.pos.x,z=v.pos.z,Y=v.pos.y+(v.M.crush?1.1:.55),a=m.wz1,b=m.wz0,t=v.M.kind==='bike'?0:m.tw*.92;let h0,h1,h2,h3;
    if(t&&all){h0=floor(x+s*a+c*t,z+c*a-s*t,Y);h1=floor(x+s*a-c*t,z+c*a+s*t,Y);h2=floor(x+s*b+c*t,z+c*b-s*t,Y);h3=floor(x+s*b-c*t,z+c*b+s*t,Y);const mx=Math.max(h0,h1,h2,h3)-1.3;h0=Math.max(h0,mx);h1=Math.max(h1,mx);h2=Math.max(h2,mx);h3=Math.max(h3,mx)}else{h0=h1=floor(x+s*a,z+c*a,Y);h2=h3=floor(x+s*b,z+c*b,Y)}
    const f=(h0+h1)/2,r=(h2+h3)/2;v.gp=Math.atan((f-r)/(a-b));v.gr=t&&all?Math.atan(((h0+h2)-(h1+h3))/(4*t)):0;v.gy=(f*-b+r*a)/(a-b);const e=(h0-h1-h2+h3)/4;v.wt[0]=e;v.wt[1]=-e;v.wt[2]=-e;v.wt[3]=e}
  const clampWorld=v=>{const p=v.pos;if(p.x>2500)return;const B=BOUNDS,q=6;if(p.x<B.x0+q){p.x=B.x0+q;if(v.vel.x<0)v.vel.x=0}if(p.x>B.x1-q){p.x=B.x1-q;if(v.vel.x>0)v.vel.x=0}if(p.z<B.z0+q){p.z=B.z0+q;if(v.vel.z<0)v.vel.z=0}if(p.z>B.z1-q){p.z=B.z1-q;if(v.vel.z>0)v.vel.z=0}};
  /* ---- impulses ---- */
  function hit(v,nx,nz,px,pz,e,mu,relx=0,relz=0,inv=1){const rx=px-v.pos.x,rz=pz-v.pos.z,w=v.w0,vx=v.vel.x+rz*w-relx,vz=v.vel.z-rx*w-relz,vn=vx*nx+vz*nz;if(vn>=0)return 0;const arm=rz*nx-rx*nz,I=v.I,j=-(1+e)*vn/(1+arm*arm/I)*inv;v.vel.x+=nx*j;v.vel.z+=nz*j;v.w0+=arm*j/I*.8;const tx=-nz,tz=nx,vt=vx*tx+vz*tz,jt=-clamp(vt,-mu*j,mu*j),at=rz*tx-rx*tz;v.vel.x+=tx*jt;v.vel.z+=tz*jt;v.w0+=at*jt/I*.5;v.w0=clamp(v.w0,-7,7);return j}
  let cv=null;const near=b=>{if(!cn&&b.tag!=='sidewalk'&&b.tag!=='deck'&&b.y1>cv.pos.y+(cv.M.crush?.95:.5)&&b.y0<cv.pos.y+cv.height)cn=true};let cn=false;
  const touch=k=>{const v=cv,b=k.box;if(b.tag==='sidewalk'||b.tag==='deck'||b.tag==='ceiling'||b.y1<=v.pos.y+(v.M.crush?.95:.5))return;v.pos.x+=k.nx*Math.min(k.depth,1.5);v.pos.z+=k.nz*Math.min(k.depth,1.5);const sx=v.vel.x,sz=v.vel.z,rub=Math.abs(sx*k.nz-sz*k.nx);if(rub>1.5)hooks.rub(v,k.px,k.pz,rub,b);const j=hit(v,k.nx,k.nz,k.px,k.pz,.12,.28);if(j>.4){hooks.impact(v,j,k.px,k.pz,k.nx,k.nz,null,b,sx,sz)}};
  function world(v){cv=v;cn=false;C.query(v.pos.x,v.pos.z,v.rad,near);if(cn){const o=v.cz||0;C.overlapRect(v.pos.x+Math.sin(v.yaw)*o,v.pos.z+Math.cos(v.yaw)*o,v.hx,v.hz,v.yaw,v.pos.y+.3,v.pos.y+v.height*.9,touch)}}
  /** oriented box test between two vehicles -> normal from b to a */
  const K={nx:0,nz:0,d:0,px:0,pz:0};
  function sat(a,b){const as=Math.sin(a.yaw),ac=Math.cos(a.yaw),bs=Math.sin(b.yaw),bc=Math.cos(b.yaw),ax=a.pos.x+as*a.cz,az=a.pos.z+ac*a.cz,bx=b.pos.x+bs*b.cz,bz=b.pos.z+bc*b.cz,dx=ax-bx,dz=az-bz;let best=1e9;
    for(let i=0;i<4;i++){const x=i===0?ac:i===1?as:i===2?bc:bs,z=i===0?-as:i===1?ac:i===2?-bs:bc,d=dx*x+dz*z,ra=a.hx*Math.abs(x*ac-z*as)+a.hz*Math.abs(x*as+z*ac),rb=b.hx*Math.abs(x*bc-z*bs)+b.hz*Math.abs(x*bs+z*bc),o=ra+rb-Math.abs(d);if(o<=0)return false;if(o<best){best=o;const q=d<0?-1:1;K.nx=x*q;K.nz=z*q}}
    let px=0,pz=0,n=0;for(let i=0;i<4;i++){const u=i&1?1:-1,w=i&2?1:-1;let x=ax+u*a.hx*ac+w*a.hz*as,z=az-u*a.hx*as+w*a.hz*ac,ex=x-bx,ez=z-bz;if(Math.abs(ex*bc-ez*bs)<b.hx+.06&&Math.abs(ex*bs+ez*bc)<b.hz+.06){px+=x;pz+=z;n++}x=bx+u*b.hx*bc+w*b.hz*bs;z=bz-u*b.hx*bs+w*b.hz*bc;ex=x-ax;ez=z-az;if(Math.abs(ex*ac-ez*as)<a.hx+.06&&Math.abs(ex*as+ez*ac)<a.hz+.06){px+=x;pz+=z;n++}}
    if(n){K.px=px/n;K.pz=pz/n}else{K.px=(ax+bx)/2;K.pz=(az+bz)/2}K.d=best;return true}
  function pair(a,b){const dx=a.pos.x-b.pos.x,dz=a.pos.z-b.pos.z,R=a.rad+b.rad;if(dx*dx+dz*dz>R*R)return;if(a.pos.y>b.pos.y+b.height*.85||b.pos.y>a.pos.y+a.height*.85)return;if(!sat(a,b))return;const {nx,nz,px,pz,d}=K,ma=a.mass,mb=b.mass,T=ma+mb,sa=mb/T,sb=ma/T,pd=Math.max(0,d-.01);
    if(a.M.crush&&!b.M.crush&&mb<3500&&Math.abs(a.speed)>3){a.pos.y=Math.max(a.pos.y,b.pos.y+.35);a.vel.y=Math.max(a.vel.y,2.6);b.damage(260*G.dt*4,{type:'crash',by:a.driver,pos:{x:px,y:b.pos.y+b.height*.8,z:pz}});b.sleep=0;if(!(b.squashT>G.time)){b.squashT=G.time+.22;hooks.roof(b,3.2)}return}
    a.pos.x+=nx*pd*sa;a.pos.z+=nz*pd*sa;b.pos.x-=nx*pd*sb;b.pos.z-=nz*pd*sb;
    const ra=pz-a.pos.z,rb=pz-b.pos.z,qa=px-a.pos.x,qb=px-b.pos.x,wa=a.kinematic?0:a.w0,wb=b.kinematic?0:b.w0,vx=a.vel.x+ra*wa-b.vel.x-rb*wb,vz=a.vel.z-qa*wa-b.vel.z+qb*wb,vn=vx*nx+vz*nz,rub=Math.abs(vx*nz-vz*nx);if(rub>1.5)hooks.rub(a.camD<b.camD?a:b,px,pz,rub,a.camD<b.camD?b:a);if(vn>=0)return;
    const la=ra*nx-qa*nz,lb=rb*nx-qb*nz,j=-1.2*vn/(1/ma+1/mb+la*la/(a.I*ma)+lb*lb/(b.I*mb)),tx=-nz,tz=nx,vt=vx*tx+vz*tz,jt=-clamp(vt*ma*mb/T,-.3*j,.3*j);const ja=j/ma,jb=j/mb;
    a.vel.x+=nx*ja+tx*jt/ma;a.vel.z+=nz*ja+tz*jt/ma;b.vel.x-=nx*jb+tx*jt/mb;b.vel.z-=nz*jb+tz*jt/mb;a.w0=clamp(a.w0+la*ja/a.I,-7,7);b.w0=clamp(b.w0-lb*jb/b.I,-7,7);
    for(const [v,q,l,s] of [[a,ja,la,1],[b,jb,lb,-1]]){v.sleep=0;if(v.kinematic&&q>1.2){v.pos.x+=s*nx*Math.min(.45,q*.07);v.pos.z+=s*nz*Math.min(.45,q*.07);v.yaw+=clamp(s*l*q/v.I*.05,-.2,.2)}}
    const px0=px,pz0=pz,nx0=nx,nz0=nz;if(ja>.4)hooks.impact(a,ja,px0,pz0,nx0,nz0,b,null);if(jb>.4)hooks.impact(b,jb,px0,pz0,-nx0,-nz0,a,null)}
  /* ---- cars and bikes ---- */
  function car(v,dt){const M=v.M,P=v.P,H=v.hurt,c=v.controls,p=v.pos,bike=M.kind==='bike',s=Math.sin(v.yaw),k=Math.cos(v.yaw);let vf=v.vel.x*s+v.vel.z*k,vl=v.vel.x*k-v.vel.z*s;const L=v.m.wz1-v.m.wz0,a=v.m.wz1,b=-v.m.wz0,av=Math.abs(vf);
    const on=v.engineOn&&!v.wrecked&&!v.flipped;let thr=on?clamp(+c.throttle||0,-1,1):0,br=clamp(+c.brake||0),hb=c.handbrake?1:0;if(v.wrecked){br=.6;hb=1}else if(!v.driver&&!v.remote){thr=0;hb=1}
    let rev=0;if(thr<0){if(vf>.6){br=Math.max(br,-thr);thr=0}else{rev=-thr;thr=0}}else if(br>0&&vf<.6&&!hb&&thr<=0&&on&&!v.noReverse){rev=br;br=0}else if(thr>0&&vf<-.6){br=thr;thr=0}
    const sg=vf<0?-1:1,flat=(v.tyres[0]+v.tyres[1])*.25+(v.tyres[2]+v.tyres[3])*.25,mu=P.mu*H.mu*v.gripS*(.55+.45*flat),load=1+P.df*vf*vf*100;
    // steering: speed dependent lock, smoothed, with counter-steer help while sliding
    const lim=Math.min(M.steer*(P.lock||1)*H.lock,Math.atan(L*mu*g*1.18/Math.max(vf*vf,1))+.045),st=clamp(+c.steer||0,-1,1),rate=(Math.abs(st)<Math.abs(v.steerS)||st*v.steerS<0)?9:5.5;v.steerS+=clamp(st-v.steerS,-rate*dt,rate*dt);
    const beta=av>4?Math.atan2(vl,av):0;let de=-v.steerS*lim+(av>5&&vf>0?clamp(beta*.62-v.w0*.035,-.45,.45)*(Math.abs(beta)>.07?1:Math.abs(beta)/.07):0);de+=(v.tyres[0]-v.tyres[1])*.03+(av>2?H.pull:0);de=clamp(de,-.75,.75);v.steerA=de;
    let ax=0,ay=0;
    if(v.grounded){const cut=gearbox(v,P,dt,thr),nit=v.nitroActive?1:0,N0=1-clamp(v.ax/g*M.cg/L,-.35,.35),Wf=.5*N0,Wr=1-Wf,cap=mu*g*load;
      let drive=0;if(thr>0)drive=thr*Math.min(P.a0*(nit?1.35:1)*(.4+.6*H.p),P.p*H.p*(1+nit*.75)/Math.max(av,1))*(cut<1?cut:1)+nit*2.4;if(rev>0)drive=-rev*Math.min(P.a0*.62,vf<-11?0:9);if(vf>P.v*H.v*(nit?1.16:1.04)+1)drive=Math.min(drive,0);
      const dr=M.drive==='awd'?1:M.drive==='rwd'?Wr:Wf,tl=cap*dr*(bike?1.75:1.12);v.wheelspin=clamp((Math.abs(drive)-tl*.92)/tl,0,1);drive=clamp(drive,-tl,tl);
      const bk=br*Math.min(P.brake*H.br*g*v.gripS*load,cap*1.06),hbk=hb*cap*Wr*.85;let stop=(bk+hbk)*dt;
      // tyres
      const cf=Math.max(av,2.2),af=Math.atan2(vl+v.w0*a,cf)-de*sg,ar=Math.atan2(vl-v.w0*b,cf),rwdUse=M.drive==='fwd'?0:Math.abs(drive)/(cap*(M.drive==='awd'?1:Wr)+.01),fUse=M.drive==='rwd'?0:Math.abs(drive)/(cap*(M.drive==='awd'?1:Wf)+.01),bu=bk/(cap+.01);
      const fz=Math.sqrt(Math.max(.2,1-Math.min(1,fUse*fUse*.5+bu*bu*.55))),rz=Math.sqrt(Math.max(.22,1-Math.min(1,rwdUse*rwdUse*.62+bu*bu*.5)))*(hb&&av>3?.42:1);
      const Ff=-cap*Wf*2*.5*pac(af)*fz*1.0,Fr=-cap*Wr*pac(ar)*rz*(bike?1.25:1.07)*(P.rear||1);
      ax=drive-Math.sin(v.gp)*g-P.k*vf*av;ay=Ff*Math.cos(de)+Fr;v.w0+=(a*Ff*Math.cos(de)-b*Fr)/v.I*dt;if(Math.abs(beta)>.55&&beta*v.w0<0)v.w0*=1-Math.min(.9,(Math.abs(beta)-.55)*15*dt);v.w0*=1-Math.min(1,dt*(.35+(bike?2.2:0)));if(Math.abs(v.gr)>.3)ay-=Math.sin(v.gr)*g;
      ax-=Math.abs(Ff*Math.sin(de))*sg*.6;stop+=(.12+(thr===0&&!rev?.55+av*.012:0)+(v.drag||0)+(1-flat)*2.5+Math.max(0,v.wade)*4)*dt;
      vf+=ax*dt;vl+=ay*dt;const hold=br>0||hb||(!thr&&!rev&&av<.5);if(Math.abs(vf)<=stop&&hold&&Math.abs(Math.sin(v.gp)*g*dt)<=stop+dt*8)vf=0;else vf-=Math.sign(vf)*Math.min(Math.abs(vf),stop);
      // low speed: roll on rails, no tyre jitter
      const q=clamp((3.6-Math.abs(vf))/2.6)*clamp(2-Math.abs(vl))*clamp(2.2-Math.abs(v.w0));if(q>0){const kw=vf*Math.tan(de)/L,z=1-Math.pow(1-q,dt*60);v.w0+=(kw-v.w0)*z;vl+=(kw*b-vl)*z}
      v.slip=av>3?Math.max(Math.abs(ar),Math.abs(af)*.7):0;v.lock=bk>cap*.98&&av>6?1:0;v.skid=clamp((v.slip-.16)*3.2+(hb&&av>4?.45:0)+v.lock*.4+v.wheelspin*(av<18?1:.0),0,1);v.ax=damp(v.ax,ax-(stop>0?stop/dt*sg:0),12,dt);v.ay=damp(v.ay,ay,12,dt);
    }else{v.ax=damp(v.ax,0,5,dt);v.ay=damp(v.ay,0,5,dt);v.skid=0;v.slip=0;v.rpm+=((thr>0?.95:.3)-v.rpm)*Math.min(1,dt*3);v.w0*=1-dt*.4;if(Math.abs(c.steer)>.1)v.w0-=c.steer*dt*.9}
    v.yaw=wrap(v.yaw+v.w0*dt);const s2=Math.sin(v.yaw),k2=Math.cos(v.yaw);
    // vel is expressed in the old frame: rotate only through tyre forces
    v.vel.x=s*vf+k*vl;v.vel.z=k*vf-s*vl;p.x+=v.vel.x*dt;p.z+=v.vel.z*dt;v.speed=v.vel.x*s2+v.vel.z*k2;v.spin=(v.spin+(hb&&v.grounded&&av>2?vf*.15:v.lock?vf*.3:vf+v.wheelspin*9*(thr>0?1:-rev))/v.m.wheelR*dt)%(Math.PI*2);vertical(v,dt)}
  function vertical(v,dt){const p=v.pos;ground(v);const old=p.y;let y=p.y+v.vel.y*dt-.5*GAIR*dt*dt;v.vel.y-=GAIR*dt;const wy=water(p.x,p.z);v.wade=wy-p.y>0&&v.gy<wy?wy-p.y:0;
    if(v.wade>.7&&p.x<2500){v.vel.y=damp(v.vel.y,v.wade>1.6?-1.1:-.35,6,dt);y=p.y+v.vel.y*dt;const q=1-Math.min(1,dt*2.4);v.vel.x*=q;v.vel.z*=q;v.w0*=q}
    const s=Math.sin(v.yaw),k=Math.cos(v.yaw),vf=v.vel.x*s+v.vel.z*k,vl=v.vel.x*k-v.vel.z*s,vg=vf*Math.tan(v.gp)+vl*Math.tan(v.gr),stick=v.grounded&&v.vel.y-vg<2?.1:0;
    if(y<=v.gy+stick){const drop=vg-v.vel.y;y=v.gy;if(!v.grounded&&v.airT>.12){hooks.land(v,drop);v.heaveV-=Math.min(drop,9)*.12}v.vel.y=clamp(vg,-14,9);v.grounded=true;v.airT=0;v.pitchV=0;const jump=y-old-vg*dt;if(Math.abs(jump)>.012){v.yo-=clamp(jump,-.4,.4);v.heaveV+=clamp(jump,-.1,.1)*3}}
    else{if(v.grounded){v.grounded=false;v.pitchV=0}v.airT+=dt}p.y=y}
  /** sprung body, plane attitude, roll-over animation */
  function attitude(v,dt){const bike=v.M.kind==='bike',st=v.P.stiff;if(v.grounded){const r=1-Math.exp(-dt*16);v.pitch+=(v.gp-v.pitch)*r;v.roll+=(v.gr-v.roll)*r}else{v.pitch=damp(v.pitch,clamp(v.vel.y*.02,-.35,.12),.9,dt);v.roll=damp(v.roll,0,.5,dt)}
    v.yo=damp(v.yo,0,14,dt);v.heaveV+=(-v.heave*170*st-v.heaveV*13)*dt;v.heave=clamp(v.heave+v.heaveV*dt,-.12,.1);const soft=(v.M.cg/.5)/st;
    if(bike){const lean=clamp(-Math.atan2(v.ay,g)*1.05,-.85,.85),stand=!v.driver&&Math.abs(v.speed)<.5?-.095:0;v.standA=damp(v.standA||0,v.driver||Math.abs(v.speed)>.5?1:0,8,dt);v.br=damp(v.br,v.wreckT||v.fallen?1.35:Math.abs(v.speed)<1?stand:lean,7,dt);v.bp=damp(v.bp,clamp(v.ax*.012,-.07,.1),9,dt)}else{// heavy body on soft springs: it dives, squats, leans and swings back once
      const h=Math.min(dt,.033),W=74*st,Z=6.6*Math.sqrt(st);v.bpV=(v.bpV||0)+((clamp(v.ax*.0082*soft,-.1,.085)-v.bp)*W-(v.bpV||0)*Z)*h;v.brV=(v.brV||0)+((clamp(v.ay*.0095*soft,-.13,.13)-v.br)*W-(v.brV||0)*Z)*h;v.bp=clamp(v.bp+v.bpV*h,-.12,.1);v.br=clamp(v.br+v.brV*h,-.155,.155)}
    if(v.tipV||v.tip){const at=Math.abs(v.tip),lim=.95;if(at<lim)v.tipV-=Math.sign(v.tip)*8*(1-at/lim)*dt;else v.tipV+=Math.sign(v.tip)*7*Math.sin(Math.min(at,Math.PI-.05))*dt;v.tip+=v.tipV*dt;if(at<1.35&&Math.abs(v.tip)>=1.35)hooks.side(v,Math.sign(v.tip),Math.abs(v.tipV));if(Math.abs(v.tip)>=Math.PI-.06){if(Math.abs(v.tipV)>1)hooks.roof(v,Math.abs(v.tipV));v.tip=Math.sign(v.tip)*(Math.PI-.06);v.tipV*=-.2;if(Math.abs(v.tipV)<.3)v.tipV=0}if(at<.02&&Math.abs(v.tipV)<.25){v.tip=0;v.tipV=0}v.flipped=at>lim;
      if(v.flipped){v.flipT+=dt;const q=1-dt*1.6;if(v.grounded){v.vel.x*=q;v.vel.z*=q;v.w0*=1-dt}if(v.flipT>2.2&&!v.wrecked&&v.driver){v.tipV=-Math.sign(v.tip)*3.4;v.tip-=Math.sign(v.tip)*dt*3.4;if(Math.abs(v.tip)<1.05){v.tipV=0;v.tip*=.98;v.tip=Math.sign(v.tip)*.9;v.flipT=0}}}else v.flipT=0}}
  /* ---- boat ---- */
  function boat(v,dt){const c=v.controls,p=v.pos,P=v.P,s=Math.sin(v.yaw),k=Math.cos(v.yaw);let vf=v.vel.x*s+v.vel.z*k,vl=v.vel.x*k-v.vel.z*s;const wy=water(p.x,p.z),bed=baseHeight(p.x,p.z),afloat=bed<wy-.35||v.pos.x>2500;const on=v.engineOn&&!v.wrecked&&(v.driver||v.remote);let thr=on?clamp((+c.throttle||0)-(c.brake||0)*(vf>1?1.2:.45),-1,1):0;
    if(afloat){const ac=thr>0?Math.min(P.a0*1.15,P.p/Math.max(4,Math.abs(vf)))*thr:thr*3.2;vf+=(ac-P.k*vf*Math.abs(vf)-vf*.12)*dt;vl*=Math.exp(-dt*2.1);const tr=clamp(Math.abs(vf)/7)*1.05/(1+Math.abs(vf)*.018);v.steerS=damp(v.steerS,clamp(+c.steer||0,-1,1),5,dt);v.w0=damp(v.w0,-v.steerS*tr*Math.sign(vf||1),3.2,dt)}else{vf*=Math.exp(-dt*3.5);vl*=Math.exp(-dt*5);v.w0*=Math.exp(-dt*4);const e=2,gx=baseHeight(p.x+e,p.z)-baseHeight(p.x-e,p.z),gz=baseHeight(p.x,p.z+e)-baseHeight(p.x,p.z-e),l=Math.hypot(gx,gz)||1;v.vel.x-=gx/l*3*dt;v.vel.z-=gz/l*3*dt;vf-=(gx*s+gz*k)/l*4.5*dt}
    v.yaw=wrap(v.yaw+v.w0*dt);const s2=Math.sin(v.yaw),k2=Math.cos(v.yaw);v.vel.x=s2*vf+k2*vl;v.vel.z=k2*vf-s2*vl;const ox=p.x,oz=p.z;p.x+=v.vel.x*dt;p.z+=v.vel.z*dt;
    if(p.x<2500){const nb=baseHeight(p.x,p.z),br=bridgeAt(p.x,p.z),low=br&&height(p.x,p.z)<wy+3.1;if((nb>wy+.15&&nb>=baseHeight(ox,oz))||low&&!(bridgeAt(ox,oz)&&height(ox,oz)<wy+3.1)){const sp=Math.hypot(v.vel.x,v.vel.z);p.x=ox;p.z=oz;v.vel.x*=-.25;v.vel.z*=-.25;if(sp>4)hooks.impact(v,sp*.7,ox+s*v.hz,oz+k*v.hz,-s,-k,null,null)}}
    v.speed=v.vel.x*s2+v.vel.z*k2;v.afloat=afloat;const t=G.time,bob=Math.sin(t*1.3+v.id)*.05+Math.sin(t*2.1+p.x*.2)*.03;const fast=clamp(Math.abs(vf)/16);v.gy=afloat?wy:Math.max(wy,bed);if(v.wrecked)v.sinkY=Math.max(-6,(v.sinkY||0)-dt*.5);const ty=v.gy+(afloat?bob*(1+fast)+fast*.16:.3)+(v.sinkY||0);v.vel.y=0;p.y=damp(p.y,ty,6,dt);v.pitch=damp(v.pitch,(fast>.15?.1*(1-fast*.55):0)+Math.sin(t*1.7+v.id)*.02*(1+fast)+(v.wrecked?.5*clamp(-(v.sinkY||0)):0),3,dt);v.roll=damp(v.roll,v.steerS*.24*fast+Math.sin(t*1.1+v.id*2)*.025,3.5,dt);v.rpm=damp(v.rpm,on?.18+.8*Math.abs(thr)*(.4+.6*fast):0,4,dt);v.grounded=true;v.gear=1;v.bp=v.br=0;v.skid=0}
  /* ---- helicopter ---- */
  function heli(v,dt){const c=v.controls,p=v.pos,on=v.engineOn&&!v.wrecked&&(v.driver||v.remote);v.rpm=clamp(v.rpm+(on?dt/2.6:-dt/5));v.rotor=(v.rotor+(v.rpm*34)*dt)%(Math.PI*2);const lift=clamp(+c.lift||0,-1,1),pw=v.rpm>.85&&v.health>0?1:0,s=Math.sin(v.yaw),k=Math.cos(v.yaw);const fl=floor(p.x,p.z,p.y+.6);v.gy=fl;const air=p.y-fl>.12;v.agl=p.y-(p.x<2500?Math.max(fl,water(p.x,p.z)):fl);
    const fwd=pw&&air?clamp((+c.throttle||0)-(+c.brake||0),-1,1):0,st=pw?clamp(+c.steer||0,-1,1):0;v.steerS=damp(v.steerS,st,4,dt);v.w0=air||lift>0?damp(v.w0,-v.steerS*1.25,3.5,dt):v.w0*Math.exp(-dt*6);if(!on&&air&&!v.kinematic)v.w0=damp(v.w0,2.2*(1-v.rpm),.7,dt);v.yaw=wrap(v.yaw+v.w0*dt);
    const T=fwd*(fwd>0?.36:.24);v.pitch=damp(v.pitch,-T,2.6,dt);let vf=v.vel.x*s+v.vel.z*k,vl=v.vel.x*k-v.vel.z*s;v.roll=damp(v.roll,air?-v.steerS*-.24*clamp(Math.abs(vf)/16):0,2.6,dt);
    if(air){vf+=(Math.tan(-v.pitch)*17-vf*(6.1/67))*dt;if(!fwd)vf*=Math.exp(-dt*.55);vl+=(Math.tan(-v.roll)*6)*dt;vl*=Math.exp(-dt*.9)}else{vf*=Math.exp(-dt*4);vl*=Math.exp(-dt*4)}
    const ceil=CEIL,top=clamp((ceil-p.y)/14),want=pw?(lift>0?lift*11*top:lift*9.5+(p.y>ceil?-3:0)):-24;if(pw){if(air||lift>.05)v.vel.y=damp(v.vel.y,Math.max(want,air&&v.agl<5&&lift<0?-1.4-v.agl*1.5:-99),2.3,dt)}else v.vel.y=Math.max(v.vel.y-GAIR*(1-v.rpm*.62)*dt,-24);
    v.vel.x=s*vf+k*vl;v.vel.z=k*vf-s*vl;p.x+=v.vel.x*dt;p.z+=v.vel.z*dt;p.y+=v.vel.y*dt;v.speed=vf;
    const deck=bridgeAt(p.x,p.z);if(deck&&fl<height(p.x,p.z)-1&&p.y+v.height>height(p.x,p.z)-1.2){p.y=height(p.x,p.z)-1.2-v.height;if(v.vel.y>0)v.vel.y=-1}
    const f2=floor(p.x,p.z,p.y+.9);if(p.y<=f2){const imp=-v.vel.y;p.y=f2;if(imp>6.5)hooks.impact(v,imp*1.4,p.x,p.z,0,1,null,null);v.vel.y=0;if(Math.hypot(vf,vl)>14)hooks.impact(v,8,p.x,p.z,0,1,null,null)}const wy=water(p.x,p.z);if(p.y<wy-.4&&p.x<2500){v.wade=wy-p.y;v.rpm*=1-dt*2}else v.wade=0;v.grounded=p.y-f2<.1;v.gear=1;v.bp=v.br=0;v.skid=0}
  const CEIL=G.city.buildings.reduce((m,b)=>Math.max(m,b.y+b.h),0)+75;
  /** full step of one dynamic vehicle; n substeps */
  function step(v,dt){const kind=v.M.kind;v.gripS=kind==='car'||kind==='bike'?grip(v):1;const h=v.isPlayer?.0095:.0135,n=Math.max(1,Math.ceil(dt/h-1e-6)),q=dt/n,ox=v.pos.x,oy=v.pos.y,oz=v.pos.z,oyaw=v.yaw;
    for(let i=0;i<n;i++){if(kind==='boat')boat(v,q);else if(kind==='heli')heli(v,q);else car(v,q);world(v)}
    clampWorld(v);if(kind==='car'||kind==='bike')attitude(v,dt);if(!Number.isFinite(v.pos.x+v.pos.y+v.pos.z+v.yaw+v.vel.x+v.vel.y+v.vel.z+v.w0)){console.warn('[vehicles] state reset',v.model);v.pos.set(ox,oy,oz);v.yaw=Number.isFinite(oyaw)?oyaw:0;v.vel.set(0,0,0);v.w0=0;v.ax=v.ay=0}
    if(v.pos.y<-40){v.pos.y=height(v.pos.x,v.pos.z)+1;v.vel.set(0,0,0)}}
  /** rail-driven car: only visuals (ground plane, springs, wheels) */
  function rail(v,dt,full){const s=Math.sin(v.yaw),k=Math.cos(v.yaw),sp=v.vel.x*s+v.vel.z*k;v.speed=Number.isFinite(v.speed)?v.speed:sp;const kind=v.M.kind;v.spin=(v.spin+v.speed/(v.m.wheelR||.3)*dt)%(Math.PI*2);if(kind==='heli'){v.rpm=clamp(v.rpm+dt);v.rotor=(v.rotor+v.rpm*34*dt)%(Math.PI*2);v.pitch=damp(v.pitch,-clamp(v.speed*.012,-.2,.25),2,dt);v.gy=floor(v.pos.x,v.pos.z,v.pos.y+.5);return}if(kind==='boat')return;
    if(full){ground(v);v.gy=v.pos.y}const ya=wrap(v.yaw-v.lastYaw)/Math.max(dt,.001);v.lastYaw=v.yaw;v.w0=ya;const acc=clamp((v.speed-v.lastSp)/Math.max(dt,.001),-9,6);v.lastSp=v.speed;v.ax=damp(v.ax,acc,6,dt);v.ay=damp(v.ay,clamp(ya*v.speed,-6,6),6,dt);v.steerA=damp(v.steerA,Math.abs(v.speed)>.6?clamp(Math.atan(ya*(v.m.wz1-v.m.wz0)/v.speed),-.6,.6):-(v.controls.steer||0)*.4,8,dt);v.grounded=true;v.airT=0;v.rpm=damp(v.rpm,.16+.55*((Math.abs(v.speed)%9)/9),5,dt);v.skid=0;attitude(v,dt)}
  return{step,rail,pair,ground,floor,water,CEIL,attitude}}
