// What lies and grows on the open land of the regions: soil, fields, woods. One function for the tile meshes, the plants and the overview picture.
import {SEA,LAKE,QUARRY,vn,fbm,ss,lakeIn} from './land.js';
import {REGIONS} from './outland.js';
/** crops: weight of sand and earth layers, rows (sign = direction), tint */
export const CROP={wheat:{s:.66,d:0,c:.8,t:[.86,.8,.52]},rape:{s:.72,d:0,c:.5,t:[1.04,.98,.2]},maize:{s:0,d:.12,c:1,t:[.62,.92,.7]},plough:{s:0,d:.95,c:1,t:[.74,.68,.62]},meadow:{s:0,d:0,c:0,t:[1.08,1.12,.92]},beet:{s:0,d:.3,c:.9,t:[.8,1.05,.8]}};
const ORDER=['wheat','maize','meadow','rape','plough','meadow','wheat','beet','maize','plough','rape','meadow'];
export const FIELDS=REGIONS.flatMap(r=>r.fields||[]).map(([x0,x1,z0,z1],i)=>({x0,x1,z0,z1,crop:ORDER[i%ORDER.length],row:x1-x0>z1-z0?-1:1}));
export const fieldAt=(x,z,p=0)=>{for(const f of FIELDS)if(x>f.x0-p&&x<f.x1+p&&z>f.z0-p&&z<f.z1+p)return f;return null};
const ZONES=REGIONS.flatMap(r=>r.scatter||[]);
/** planting zone at (x,z); the borders wander, so no straight line shows on the ground */
export const zoneAt=(x,z)=>{const a=x+(vn(x/55,z/55)-.5)*70,b=z+(vn(x/55+9,z/55+4)-.5)*70;for(const s of ZONES){const q=s.box;if(a>=q[0]&&a<q[1]&&b>=q[2]&&b<q[3])return s.set}return'coast'};
const SET={waste:[1.02,.9,.95,.36,.5],suburb:[.88,.95,.84,.04,.16],farm:[.98,1,.84,.06,.2],forest:[.74,.8,.72,.16,.4],airfield:[1.12,1.02,.84,.1,.2],marsh:[.96,.86,.8,.24,.4],dunes:[1.12,1.04,.88,.05,.2],coast:[.95,.9,.9,.2,.3]};
/** density of the woods 0..1 */
export function woods(x,z,set=zoneAt(x,z)){if(set==='forest')return ss(.36,.5,fbm(x/150,z/150));if(set==='farm')return ss(.6,.68,fbm(x/210+7,z/210+3));if(set==='dunes')return ss(.6,.72,fbm(x/120+2,z/120))*.7;if(set==='waste')return ss(.66,.76,fbm(x/80+5,z/80))*.5;return 0}
/** out={r,s,d,c, t:[r,g,b], f}: weights of rock, sand, earth, crop rows, tint of the grass, density of the woods */
export function cover(x,z,h,slope,out){const set=zoneAt(x,z),S=SET[set],n=vn(x/23,z/23),m=vn(x/71+3,z/71),t=out.t;
  let r=ss(.5,.95,slope)*.95,s=0,d=S[3]+S[4]*Math.max(0,n*.6+m*.6-.45),c=0,f=woods(x,z,set);const k=.9+.2*vn(x/11,z/11);t[0]=S[0]*k;t[1]=S[1]*k;t[2]=S[2]*k;
  const fd=fieldAt(x,z);if(fd&&slope<.5){const C=CROP[fd.crop];s=C.s;d=C.d+(n-.5)*.1;c=C.c*fd.row;t[0]=C.t[0];t[1]=C.t[1];t[2]=C.t[2];f=0}
  if(f>0){d=Math.max(d,.2+.42*f*n+.1*m);const q=1-.3*f;t[0]*=q;t[1]*=q;t[2]*=q}
  const lake=h>SEA+20&&h<LAKE+3&&x<-100&&x>-840&&z<-1360&&lakeIn(x,z)>-40,sea=lake?LAKE:SEA,hs=h-sea;
  if(set==='dunes'){s=Math.max(s,.95*(1-ss(2.6,5.4,hs+(n-.5)*2)));if(s>.3){t[0]=1.02;t[1]=1;t[2]=.96}}
  else if(lake||hs<4&&slope<.45){const q=ss(3.1,1.3,hs+(m-.5));if(q>0){if(set==='marsh'){d=Math.max(d,.75*q);t[0]*=.8;t[1]*=.8;t[2]*=.8}else{s=Math.max(s,.8*q);if(q>.5){t[0]=.8;t[1]=.78;t[2]=.76}}}}
  if(hs<.5){const w=ss(.5,-.6,hs);t[0]*=1-.42*w;t[1]*=1-.36*w;t[2]*=1-.3*w;s=Math.max(s,.75*ss(-.5,-2.5,hs))}
  const q=Math.hypot(x-QUARRY.x,z-QUARRY.z);if(q<QUARRY.r+26){const w=ss(QUARRY.r+26,QUARRY.r-6,q+(n-.5)*22);d=Math.max(d,.72*w);r=Math.max(r,w*ss(.3,.6,slope));if(w>.4){t[0]=1.12;t[1]=1.08;t[2]=1}f*=1-w}
  if(r>.45){t[0]=t[0]*.4+.58;t[1]=t[1]*.4+.56;t[2]=t[2]*.4+.55}
  out.r=r;out.s=s;out.d=d;out.c=c;out.f=f;out.set=set;return out}
/** average colour (linear) of the ground for pictures from far away */
const G=[.108,.162,.034],R=[.22,.186,.147],S=[.61,.487,.276],D=[.207,.144,.08];
export function farColor(o,h,out){let a=.42,r=o.r,s=o.s,d=o.d;const m=Math.max(a,r,s,d),w=v=>Math.max(0,1-(m-v)*5.2);a=w(a);r=w(r);s=w(s);d=w(d);const q=1.275/(a+r+s+d);for(let i=0;i<3;i++)out[i]=(G[i]*a+R[i]*r+S[i]*s+D[i]*d)*q*o.t[i];
  if(o.f>0){const k=o.f*.92,T=[.03,.052,.016];for(let i=0;i<3;i++)out[i]=out[i]*(1-k)+T[i]*k}return out}
