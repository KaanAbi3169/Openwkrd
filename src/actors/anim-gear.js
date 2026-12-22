// Procedural accessories in bind space (canonical metres), returned as part arrays that merge into the body mesh. Slots 24+:
// 24 hat 25 hat accent 26 lens/visor 27 frame 28 chain 29 mask 30 watch strap 31 watch face 32 gloves 34 badge 35 vest 36 vest accent
class Soup{constructor(){this.p=[];this.n=[];this.s=[];this.b=[]}
  tri(a,b,c,s,bn){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);if(l<1e-9)return;n=n.map(x=>x/l*127);for(const q of [a,b,c]){this.p.push(...q);this.n.push(n[0],n[1],n[2],0);this.s.push(s);this.b.push(bn)}}
  quad(a,b,c,d,s,bn){this.tri(a,b,c,s,bn);this.tri(a,c,d,s,bn)}
  grid(nu,nv,f,s,bn,flip){for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=f(i/nu,j/nv),b=f((i+1)/nu,j/nv),c=f((i+1)/nu,(j+1)/nv),d=f(i/nu,(j+1)/nv);const sl=typeof s==='function'?s((i+.5)/nu,(j+.5)/nv):s;flip?this.quad(a,d,c,b,sl,bn):this.quad(a,b,c,d,sl,bn)}}
  box(x,y,z,w,h,d,s,bn,ry=0,rx=0){const c=Math.cos(ry),q=Math.sin(ry),e=Math.cos(rx),g=Math.sin(rx),V=(i,j,k)=>{let X=i*w/2,Y=j*h/2,Z=k*d/2;const y1=Y*e-Z*g,z1=Y*g+Z*e;return[x+X*c+z1*q,y+y1,z-X*q+z1*c]};
    const f=[[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];for(const F of f)this.quad(...F.map(v=>V(...v)),s,bn)}
  part(){const n=this.s.length,o={n,pos:Float32Array.from(this.p),nor:Int8Array.from(this.n),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:Uint8Array.from(this.s),idx:Uint16Array.from({length:n},(_,i)=>i)};for(let i=0;i<n;i++){o.si[i*4]=this.b[i];o.sw[i*4]=255}return o}}
const HEAD=7,CHEST=5,WRL=11,CX=0,CZ=.036;
const PI=Math.PI,sin=Math.sin,cos=Math.cos;
/** angle 0 = front (+z), positive to the left */
const ring=(a,rx,rz,y)=>[CX+sin(a)*rx,y,CZ+cos(a)*rz];
const HATS={
 cap(S,back){dome(S,1.742,.126,.148,.118,24);const o=back?PI:0;S.grid(8,2,(u,v)=>{const a=(u-.5)*1.75+o,w=Math.pow(cos((u-.5)*PI),.6);const p=ring(a,.127,.149,1.748);const k=v*.088*w;return[p[0]*(1+v*.04),p[1]-v*.018-.012*Math.pow((u-.5)*2,2)*v,p[2]+k*(back?-1:1)]},25,HEAD);S.grid(8,2,(u,v)=>{const a=(u-.5)*1.75+o,w=Math.pow(cos((u-.5)*PI),.6);const p=ring(a,.127,.149,1.742);const k=v*.088*w;return[p[0]*(1+v*.04),p[1]-v*.018-.012*Math.pow((u-.5)*2,2)*v,p[2]+k*(back?-1:1)]},25,HEAD,true);S.box(0,1.86,CZ,.02,.008,.02,25,HEAD)},
 capback(S){HATS.cap(S,true)},
 beanie(S){dome(S,1.735,.127,.149,.142,24);S.grid(14,1,(u,v)=>ring(u*2*PI,.134,.157,1.726+v*.05),25,HEAD);S.grid(14,1,(u,v)=>ring(u*2*PI,.134-v*.012,.157-v*.012,1.776),25,HEAD)},
 bandana(S){dome(S,1.742,.122,.146,.112,24);S.box(0,1.735,CZ-.155,.035,.03,.02,24,HEAD);S.box(.02,1.70,CZ-.16,.025,.07,.008,24,HEAD,.3);S.box(-.02,1.70,CZ-.16,.025,.07,.008,24,HEAD,-.3)},
 police(S){S.grid(16,1,(u,v)=>ring(u*2*PI,.124,.147,1.738+v*.042),25,HEAD);S.grid(16,1,(u,v)=>{const a=u*2*PI;return ring(a,.124+v*.042,.147+v*.034,1.78+v*(.052+.016*cos(a)))},24,HEAD);S.grid(16,2,(u,v)=>{const a=u*2*PI,k=1-v;return ring(a,.166*k,.181*k,1.832+.016*cos(a)*k+.012*v)},24,HEAD);
   for(const f of [false,true])S.grid(8,1,(u,v)=>{const a=(u-.5)*1.8,p=ring(a,.125,.148,1.744);return[p[0],p[1]-v*.03-(f?.004:0),p[2]+v*.062*Math.pow(cos((u-.5)*PI),.6)]},26,HEAD,f);S.box(0,1.806,CZ+.168,.036,.04,.008,34,HEAD,0,-.5)},
 fedora(S){S.grid(16,1,(u,v)=>ring(u*2*PI,.126-v*.002,.148-v*.002,1.744+v*.03),25,HEAD);S.grid(16,1,(u,v)=>ring(u*2*PI,.124-v*.018,.146-v*.02,1.774+v*.08),24,HEAD);S.grid(16,2,(u,v)=>{const a=u*2*PI,k=1-v;return[sin(a)*.106*k,1.854-.028*(v>.4?1:0),CZ+cos(a)*.126*k]},24,HEAD);
   for(const f of [false,true])S.grid(18,1,(u,v)=>{const a=u*2*PI;return ring(a,.125+v*.072,.147+v*.072,1.745-(f?.006:0)+v*(.018*Math.abs(sin(a))-.012*Math.max(0,cos(a))))},24,HEAD,f)},
 bucket(S){dome(S,1.75,.126,.148,.105,24);for(const f of [false,true])S.grid(16,1,(u,v)=>ring(u*2*PI,.127+v*.05,.149+v*.05,1.755-v*.036-(f?.004:0)),f?25:24,HEAD,!f?true:false)},
 headphones(S){for(const f of [false,true])S.grid(10,1,(u,v)=>{const a=(u-.5)*PI,r=f?0:.006;return[sin(a)*(.129+r),1.70+cos(a)*(.166+r),CZ-.02+(v-.5)*.034]},25,HEAD,!f);for(const s of [1,-1])S.box(s*.122,1.69,CZ-.018,.035,.08,.07,24,HEAD)},
};
export const HAT_IDS=Object.keys(HATS);
function dome(S,y,rx,rz,ry,s){S.grid(14,4,(u,v)=>{const a=u*2*PI,b=v*PI/2;return ring(a,rx*cos(b),rz*cos(b),y+sin(b)*ry)},s,HEAD)}
const fix=S=>{ // make every hat triangle face away from the head centre axis where ambiguous
  const p=S.p,n=S.n;for(let i=0;i<p.length;i+=9){const cx=(p[i]+p[i+3]+p[i+6])/3,cy=(p[i+1]+p[i+4]+p[i+7])/3-1.72,cz=(p[i+2]+p[i+5]+p[i+8])/3-CZ,k=i/3*4;if(S.keep&&S.keep(i/9))continue;if(n[k]*cx+n[k+1]*cy+n[k+2]*cz<0){for(let q=0;q<3;q++){const t=p[i+3+q];p[i+3+q]=p[i+6+q];p[i+6+q]=t}for(let q=0;q<12;q+=4){n[k+q]*=-1;n[k+q+1]*=-1;n[k+q+2]*=-1}}}return S};
const GL={
 aviator(S){for(const s of [1,-1]){S.box(s*.039,1.692,.163,.058,.046,.006,27,HEAD,s*.22);S.box(s*.04,1.692,.168,.05,.038,.006,26,HEAD,s*.22);S.box(s*.108,1.7,.085,.004,.007,.14,27,HEAD)}S.box(0,1.705,.172,.024,.005,.006,27,HEAD)},
 square(S){for(const s of [1,-1]){S.box(s*.039,1.694,.163,.062,.04,.007,27,HEAD,s*.2);S.box(s*.039,1.694,.168,.05,.029,.006,26,HEAD,s*.2);S.box(s*.108,1.7,.085,.005,.012,.14,27,HEAD)}S.box(0,1.7,.172,.02,.007,.006,27,HEAD)},
 sport(S){S.grid(8,1,(u,v)=>{const a=(u-.5)*2.1;return[sin(a)*.116,1.675+v*.04,.036+cos(a)*.14]},26,HEAD);S.grid(8,1,(u,v)=>{const a=(u-.5)*2.1;return[sin(a)*.117,1.714+v*.006,.036+cos(a)*.142]},27,HEAD);for(const s of [1,-1])S.box(s*.108,1.7,.05,.005,.012,.1,27,HEAD)},
};
export const GLASS_IDS=Object.keys(GL);
/** highest front surface of the body near (x,y) */
const surf=(b,x,y,r=.04)=>{let z=.06;const p=b.pos;for(let i=0;i<b.n;i++){const k=i*3;if(Math.abs(p[k]-x)<r&&Math.abs(p[k+1]-y)<r&&p[k+2]>z)z=p[k+2]}return z};
const done=new Map();
export function accessory(kind,id,sex,body){const key=kind+id+sex;if(!body&&done.has(key))return done.get(key);const S=new Soup();
  if(kind==='hat'){(HATS[id]||HATS.cap)(S);const o=HATS[id]?id:'cap';if(o==='beanie'||o==='bandana')fix(S);else if(o!=='headphones')orient(S)}
  else if(kind==='ski'){dome(S,1.728,.113,.139,.108,29);const n=10,ring=[[1.732,1],[1.67,.99],[1.615,.86],[1.56,.66]],at=(j,i)=>{const a=PI*(.36+1.28*i/n),[y,f]=ring[j];return[Math.sin(a)*(.099+.012*(j<1))*f,y,CZ+Math.cos(a)*.137*f]};for(let j=0;j<3;j++)for(let i=0;i<n;i++)S.quad(at(j+1,i),at(j+1,i+1),at(j,i+1),at(j,i),29,HEAD);fix(S)}
  else if(kind==='glasses')(GL[id]||GL.aviator)(S);
  else if(kind==='chain'){const N=20,big=id==='big',r=big?.0085:.005,L=big?.2:.165;const pt=u=>{const a=u*2*PI,f=(1-cos(a))/2;const x=sin(a)*(.088+.02*f*(1-f)*4),y=1.522-L*Math.pow(f,1.25);const z=f>.35?surf(body,x,y,.03)+.006:-.02+f*.24;return[x,y,z]};
    const P=[];for(let i=0;i<N;i++)P.push(pt(i/N));for(let i=0;i<N;i++){const p=P[i],q=[0,1,2].map(k=>(P[(i+N-1)%N][k]+p[k]*2+P[(i+1)%N][k])/4);q[2]=Math.max(q[2],p[2]-.004);P[i]=q}
    for(let i=0;i<N;i++){const a=P[i],b=P[(i+1)%N];const m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];S.quad([a[0],a[1]+r,a[2]],[a[0],a[1]-r,a[2]+.003],[b[0],b[1]-r,b[2]+.003],[b[0],b[1]+r,b[2]],28,CHEST);S.quad([a[0],a[1]+r,a[2]],[b[0],b[1]+r,b[2]],[b[0],b[1]-r,b[2]+.003],[a[0],a[1]-r,a[2]+.003],28,CHEST)}
    const f=P[N/2];S.box(0,f[1]-(big?.022:.014),f[2]+.004,big?.036:.018,big?.042:.026,.008,28,CHEST)}
  else if(kind==='watch'){let y0=9,y1=-9,z0=9,z1=-9;const p=body.pos;for(let i=0;i<body.n;i++){const x=p[i*3];if(x>.585&&x<.625){y0=Math.min(y0,p[i*3+1]);y1=Math.max(y1,p[i*3+1]);z0=Math.min(z0,p[i*3+2]);z1=Math.max(z1,p[i*3+2])}}
    if(y0>y1){y0=1.41;y1=1.46;z0=.05;z1=.12}const cy=(y0+y1)/2,cz=(z0+z1)/2,ry=(y1-y0)/2+.005,rz=(z1-z0)/2+.005;S.grid(10,1,(u,v)=>{const a=u*2*PI;return[.594+v*.022,cy+cos(a)*ry,cz+sin(a)*rz]},30,WRL);S.grid(10,1,(u,v)=>{const a=u*2*PI;return[.594+v*.022,cy+cos(a)*ry,cz+sin(a)*rz]},30,WRL,true);S.box(.605,cy+ry+.004,cz,.034,.01,.034,31,WRL)}
  else if(kind==='badge'){const z=surf(body,.09,1.33,.03);S.box(.09,1.33,z+.004,.04,.048,.008,34,CHEST,.25,-.15)}
  const P=S.part();if(!body)done.set(key,P);return P}
/** outward orientation for hats made of open surfaces: domes/bands out, brims are double sided */
function orient(S){const p=S.p,n=S.n;for(let i=0;i<p.length;i+=9){const cx=(p[i]+p[i+3]+p[i+6])/3,cy=(p[i+1]+p[i+4]+p[i+7])/3,cz=(p[i+2]+p[i+5]+p[i+8])/3-CZ,k=i/3*4,r=Math.hypot(cx/.127,cz/.149);const brim=Math.abs(n[k+1])>85&&r>1.0&&cy<1.79;let bad;if(brim){const m=S.br=(S.br||new Map()),q=[cx,cz].map(v=>v.toFixed(3)).join();const up=!m.has(q);m.set(q,1);bad=up?n[k+1]<0:n[k+1]>0}else bad=n[k]*cx+n[k+1]*(cy-1.72)+n[k+2]*cz<0;
  if(bad){for(let q=0;q<3;q++){const t=p[i+3+q];p[i+3+q]=p[i+6+q];p[i+6+q]=t}for(let q=0;q<12;q+=4){n[k+q]*=-1;n[k+q+1]*=-1;n[k+q+2]*=-1}}}}
const clone=q=>({...q,pos:q.pos.slice(),nor:q.nor,slot:q.slot.slice()});
/** head variant: hair tucked under a hat, ski mask, bandana over the mouth */
export function mask(q,l){const o=clone(q),p=o.pos;const ski=l.Mask==='ski';
  if(l.Hat&&l.Hat!=='headphones')for(let i=0;i<o.n;i++){const k=i*3;if(p[k+1]<1.735||o.slot[i]===0||o.slot[i]===2)continue;const x=p[k]/.119,y=(p[k+1]-1.735)/.112,z=(p[k+2]-CZ)/.139,d=Math.hypot(x,y,z);if(d>.97){const f=.97/d;p[k]*=f;p[k+1]=1.735+(p[k+1]-1.735)*f;p[k+2]=CZ+(p[k+2]-CZ)*f}}
  const helm=(l.Hat||ski)&&(l.Head==='swat'||l.Head==='worker'||l.Head==='farmer'),beard=l.Beard&&!l.Mask&&l.sex!=='f'&&l.Beard;if(l.Mask||beard||helm){const O={pos:[],nor:[],si:[],sw:[],slot:[]};const lerpV=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    const cut=(P,ax,h)=>{const A=[],B=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=a[ax]-h,db=b[ax]-h;(da<0?A:B).push(a);if(da<0!==db<0){const m=lerpV(a,b,da/(da-db));A.push(m);B.push(m)}}return[A,B]};
    const area=P=>{let x=0,y=0,z=0;for(let i=1;i<P.length-1;i++){const a=P[0],b=P[i],c=P[i+1],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];x+=u[1]*w[2]-u[2]*w[1];y+=u[2]*w[0]-u[0]*w[2];z+=u[0]*w[1]-u[1]*w[0]}return Math.hypot(x,y,z)};
    const emit=(P,v,s,k)=>{if(k!==1&&area(P)<3e-7)return;for(let i=1;i<P.length-1;i++)for(const c of [P[0],P[i],P[i+1]]){O.pos.push(c[0]*k,c[1],CZ+(c[2]-CZ)*k);for(let j=0;j<4;j++){O.nor.push(q.nor[v*4+j]);O.si.push(q.si[v*4+j]);O.sw.push(q.sw[v*4+j])}O.slot.push(s)}};
    const I=q.idx;for(let t=0;t<I.length;t+=3){const v=I[t],s=q.slot[v],P=[0,1,2].map(k=>{const w=I[t+k]*3;return[p[w],p[w+1],p[w+2]]}),cy=(P[0][1]+P[1][1]+P[2][1])/3;if(helm&&s>=4&&s<=6)continue;
      if(ski){if(s===1||s===3&&cy>1.735)continue;if(s!==0){emit(P,v,s,1);continue}if(!P.some(c=>c[1]>1.66&&c[1]<1.74&&c[2]>.06))emit(P,v,29,1);const [low,r]=cut(P,1,1.674),[mid,high]=cut(r,1,1.728),[side,eye]=cut(mid,2,.075);emit(low,v,29,1.025);emit(high,v,29,1.025);emit(side,v,29,1.025);emit(eye,v,0,1)}
      else{emit(P,v,l.Mask&&(s===0||s===1&&cy<1.69)&&P.every(c=>c[1]<1.684&&c[1]>1.552&&c[2]>.022)?29:s,1);if(beard&&s===0){const bs=beard==='stubble'?37:1,k=beard==='stubble'?1.012:beard==='full'?1.075:1.05,box=(x0,x1,y0,y1,z0)=>{let [,a]=cut(P,0,x0);[a]=cut(a,0,x1);[,a]=cut(a,1,y0);[a]=cut(a,1,y1);[,a]=cut(a,2,z0);emit(a,v,bs,k)};if(beard==='goatee'){box(-.03,.03,1.579,1.602,.085);box(-.034,.034,1.626,1.64,.06)}else{box(-.036,.036,1.579,1.602,.085);box(-.2,-.036,1.588,1.655,.0);box(.036,.2,1.588,1.655,.0);box(-.036,.036,1.626,1.64,.06)}}if(l.Mask&&(s===0||s===1&&cy<1.69)){const [low]=cut(P,1,1.686),[,m]=cut(low,1,1.55),[,f]=cut(m,2,.02);emit(f,v,29,1.06)}}}
    const n=O.slot.length;return{n,pos:Float32Array.from(O.pos),nor:Int8Array.from(O.nor),si:Uint8Array.from(O.si),sw:Uint8Array.from(O.sw),slot:Uint8Array.from(O.slot),idx:Uint16Array.from({length:n},(_,i)=>i)}}
  return o}
export function gloves(q,x=.575){const o=clone(q);for(let i=0;i<o.n;i++)if(o.slot[i]===0&&Math.abs(o.pos[i*3])>x)o.slot[i]=32;return o}
/** vest wrapped around the torso by ray casting the garment: 'tactical' (pouches), 'hivis' (reflective bands), 'armor' (plain) */
export function shell(q,type,sex){const I=q.idx,p=q.pos,T=[];const lo=sex==='f'?1.12:1.06,CZt=-.0;
  for(let t=0;t<I.length;t+=3){let w=0;for(let k=0;k<3;k++){const v=I[t+k];for(let j=0;j<4;j++){const b=q.si[v*4+j];if(b>=2&&b<=5||b===8||b===31)w+=q.sw[v*4+j]}if(Math.abs(p[v*3])>.24)w-=9999}if(w>300)T.push(I[t]*3,I[t+1]*3,I[t+2]*3)}
  const ray=(o,d,m)=>{let best=0;for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],c=T[t+2];const e1=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],e2=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];const h=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],D=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];if(Math.abs(D)<1e-9)continue;const f=1/D,s=[o[0]-p[a],o[1]-p[a+1],o[2]-p[a+2]],u=f*(s[0]*h[0]+s[1]*h[1]+s[2]*h[2]);if(u<-.02||u>1.02)continue;const g=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=f*(d[0]*g[0]+d[1]*g[1]+d[2]*g[2]);if(v<-.02||u+v>1.02)continue;const k=f*(e2[0]*g[0]+e2[1]*g[1]+e2[2]*g[2]);if(k>best&&k<m)best=k}return best};
  const NA=20,Y=[lo,lo+.075,lo+.15,1.27,1.33,1.375,1.42,1.455],cz=.045,R=[];const rad=(a,y,m)=>ray([0,y,cz],[Math.sin(a),0,Math.cos(a)],m);
  for(const y of Y){const row=[];for(let i=0;i<NA;i++)row.push(rad(i/NA*2*PI,y,.23)||(y>1.4?.1:.14));R.push(row)}
  const S=new Soup(),wt=y=>y<1.17?3:y<1.35?4:CHEST,at=(j,i)=>{i=(i+NA)%NA;const row=R[j],r=Math.max((row[(i+1)%NA]+row[i]*2+row[(i+NA-1)%NA])/4,row[i])+.016+(j>3?.007:0),a=i/NA*2*PI;return[Math.sin(a)*r,Y[j],cz+Math.cos(a)*r]};
  const front=i=>{const c=Math.abs(Math.sin((i+.5)/NA*2*PI));return c};const quad=(a,b,c,d,s,rows)=>{const n=S.b.length;S.quad(a,b,c,d,s,0);const m=S.b.length;for(let k=n;k<m;k++)S.b[k]=wt(S.p[k*3+1])};
  for(let j=0;j<Y.length-1;j++)for(let i=0;i<NA;i++){const c=front(i);if(type==='straps'){if(j>1&&(i===1||i===18)||j===2&&(i===2||i===17))quad(at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i),35);continue}if(j>=4&&c>.8||j>=6&&(c>.62||c<.14))continue;let s=35;if(type==='hivis'&&(j===1||j===3))s=36;quad(at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i),s)}
  for(const sd of [1,-1]){const L=[],n=6,k=Y.length-1;const f=at(k,2),b=at(k,8);for(let i=0;i<=n;i++){const z=f[2]+.006+(b[2]-.006-f[2])*i/n,row=[];for(const x of [.052,.085,.118]){const h=ray([sd*x,1.3,z],[0,1,0],.3);row.push([sd*x,Math.max(1.3+h+.022,i&&i<n?1.47:1.45),z])}L.push(row)}for(let i=0;i<n;i++)for(const fl of [0,1]){for(const w of [0,1]){const a=L[i],c=L[i+1];const g=[a[w],a[w+1],c[w+1],c[w]];if((sd>0)===!fl)g.reverse();S.quad(...g,35,CHEST)}}}
  const zAt=(x,y)=>cz+ray([x,y,cz],[0,0,1],.3)+.016;
  if(type==='tactical'){for(const x of [-.075,0,.075])S.box(x,lo+.1,zAt(x,lo+.1)+.013,.062,.085,.032,36,4,x*3);S.box(-.09,1.335,zAt(-.09,1.335)+.012,.042,.075,.026,36,CHEST,-.4);S.box(.0,lo+.012,zAt(0,lo+.012)+.004,.05,.03,.012,34,3)}
  if(type==='armor')S.box(0,1.33,zAt(0,1.33)+.004,.12,.03,.01,36,CHEST);
  // outward winding for the wrapped part
  const P=S.p,N=S.n;for(let i=0;i<P.length;i+=9){const k=i/3*4;const c=[0,1,2].map(v=>(P[i+v]+P[i+3+v]+P[i+6+v])/3);if(c[1]<1.455&&N[k]*c[0]+N[k+2]*(c[2]-cz)<0&&S.s[i/3]===35){for(let v=0;v<3;v++){const t=P[i+3+v];P[i+3+v]=P[i+6+v];P[i+6+v]=t}for(let v=0;v<12;v++)N[k+v]*=-1}}
  return S.part()}
/** scale the oversized pack mesh down and strap it to the back */
export function pack(q){const o=clone(q);for(let i=0;i<o.n;i++){const k=i*3,x=o.pos[k],y=o.pos[k+1],z=o.pos[k+2];o.pos[k]=-x*.27;o.pos[k+1]=1.285+(y-.05)*.3;o.pos[k+2]=-.205-(z-.12)*.28;o.nor[i*4]*=-1;o.nor[i*4+2]*=-1;for(let j=0;j<4;j++){o.si[i*4+j]=CHEST;o.sw[i*4+j]=j?0:255}}return o}
/** lower legs from another trouser mesh, for short legs worn with low shoes */
export function calves(q,top,slot){const K=[],I=q.idx,map=new Map();for(let t=0;t<I.length;t+=3)if((q.pos[I[t]*3+1]+q.pos[I[t+1]*3+1]+q.pos[I[t+2]*3+1])/3<top)for(let j=0;j<3;j++){const v=I[t+j];if(!map.has(v))map.set(v,map.size);K.push(map.get(v))}
  const n=map.size,o={n,pos:new Float32Array(n*3),nor:new Int8Array(n*4),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n).fill(slot),idx:Uint16Array.from(K)};for(const [v,i] of map){for(let j=0;j<3;j++)o.pos[i*3+j]=q.pos[v*3+j];for(let j=0;j<4;j++){o.nor[i*4+j]=q.nor[v*4+j];o.si[i*4+j]=q.si[v*4+j];o.sw[i*4+j]=q.sw[v*4+j]}}return o}
