// Body kits and exhausts fitted to every car: the outline is probed on the car's own surface, so one builder serves all bodies. Built on first use (view.js adds the result to the batch).
import {Build,probe} from './parts.js';
export const KITS={street:'Straßen-Kit',wide:'Breitbau',race:'Renn-Kit'},EXHAUSTS={twin:'Doppelrohr',big:'Ofenrohr',quad:'Vierrohr',side:'Sidepipes'};
const DARK=[22,23,25],MID=[38,40,43],STEEL=[176,179,184],SOOT=[12,11,11],WHITE=[255,255,255];
/** open pipe along z (dir -1 = to the rear); own wall thickness, sooty inside */
function pipe(b,x,y,z0,z1,r,col=STEEL,n=16){const P=(a,q,z)=>[x+Math.sin(a)*q,y+Math.cos(a)*q,z],ring=(q0,za,q1,zb,c,f)=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2,e=(i+1)/n*Math.PI*2,Q=[P(a,q0,za),P(e,q0,za),P(e,q1,zb),P(a,q1,zb)];b.quad(f?Q:Q.reverse(),c,12)}};
  ring(r*.92,z0,r,z1+.02,col,false);ring(r,z1+.02,r*.97,z1,col,false);ring(r*.97,z1,r*.84,z1,col,false);ring(r*.84,z1,r*.8,z1+.1,SOOT,false);ring(r*.8,z1+.1,.001,z1+.1,SOOT,false)}
/** front ('z+') or rear outline at height y: x -> z, clipped where the body ends */
function outline(g,ax,m,y,n=14,w=.93){const L=[];for(let i=0;i<=n;i++){const x=-m.max[0]*w+2*m.max[0]*w*i/n;let z=null;for(const d of [0,.05,.1,.16,-.04]){const q=probe(g,ax,x,y+d);if(q!==null&&(z===null||(ax==='z+'?q>z:q<z)))z=q}if(z!==null&&(ax==='z+'?z>m.wz1:z<m.wz0))L.push([x,z])}return L}
/** flat blade following an outline: reach = how far it stands out */
function blade(b,L,sg,y,th,reach,back,col){const n=L.length;if(n<4)return;const o=L.map(([x,z],i)=>{const t=i/(n-1)*2-1,k=reach*(1-.55*t*t*t*t);return[x*1.012,z+sg*k]}),i0=L.map(([x,z])=>[x*.96,z-sg*back]);
  for(let i=0;i+1<n;i++){const a=o[i],c=o[i+1],d=i0[i+1],e=i0[i],T=[[a[0],y+th,a[1]],[c[0],y+th,c[1]],[d[0],y+th,d[1]],[e[0],y+th,e[1]]],B=T.map(p=>[p[0],y,p[2]]);const f=sg>0;b.quad(f?T:[...T].reverse(),col,12);b.quad(f?[...B].reverse():B,col,12);const E=[[a[0],y,a[1]],[c[0],y,c[1]],[c[0],y+th,c[1]],[a[0],y+th,a[1]]];b.quad(f?E:E.reverse(),MID,12)}
  for(const [i,s] of [[0,-1],[n-1,1]]){const a=o[i],e=i0[i],Q=[[a[0],y,a[1]],[a[0],y+th,a[1]],[e[0],y+th,e[1]],[e[0],y,e[1]]];b.quad(s*sg>0?Q.reverse():Q,MID,12)}}
/** lowest body point where f(x,z) holds: bumpers and sills sit at different heights */
function floor(g,f,d){const p=g.attributes.position.array;let q=9;for(let i=0;i<p.length;i+=3)if(p[i+1]<q&&f(p[i],p[i+2]))q=p[i+1];return q<9?q:d}
export function kitGeo(g,m,kind){const b=new Build(),race=kind==='race',wide=kind==='wide',R=m.wheelR,yF=floor(g,(x,z)=>z>m.max[2]-.35,m.min[1]),yR=floor(g,(x,z)=>z<m.min[2]+.35,m.min[1]),yS=floor(g,(x,z)=>Math.abs(x)>m.max[0]*.8&&z<m.wz1-R*1.3&&z>m.wz0+R*1.3,m.min[1]);let y0=yF;
  blade(b,outline(g,'z+',m,y0+.05),1,y0-.012,.022,race?.085:.05,.16,DARK);
  if(race)for(const s of [-1,1]){const x=s*m.max[0]*.62,z=probe(g,'z+',x,y0+.12);if(z!==null)b.box(x-.006,x+.006,y0+.01,y0+.13,z-.06,z+.055,MID,12,{tz:.6})}
  // side skirts between the arches
  y0=yS;
  const za=m.wz1-R*1.32,zb=m.wz0+R*1.32,N=10;for(const s of [-1,1]){const S=[];for(let i=0;i<=N;i++){const z=zb+(za-zb)*i/N;let x=0;for(const d of [.05,.1,.16]){const q=probe(g,s>0?'x+':'x-',z,y0+d);if(q!==null)x=Math.max(x,q*s)}S.push([z,x||m.max[0]*.92])}
    const out=race?.05:wide?.06:.034;for(let i=0;i<N;i++){const f=k=>{const t=k/N*2-1;return out*(1-.5*t*t*t*t)},A=[S[i][0],S[i][1]+f(i)],C=[S[i+1][0],S[i+1][1]+f(i+1)],h=y0+.075,l=y0-.005,q=(P)=>b.quad(s>0?P:P.reverse(),DARK,12);
      q([[s*A[1],l,A[0]],[s*A[1],l+.03,A[0]],[s*C[1],l+.03,C[0]],[s*C[1],l,C[0]]].reverse());q([[s*A[1],l+.03,A[0]],[s*(S[i][1]-.012),h,A[0]],[s*(S[i+1][1]-.012),h,C[0]],[s*C[1],l+.03,C[0]]].reverse());q([[s*A[1],l,A[0]],[s*C[1],l,C[0]],[s*(S[i+1][1]-.1),l,C[0]],[s*(S[i][1]-.1),l,A[0]]].reverse())}
    for(const i of [0,N]){const [z,x]=S[i],P=[[s*(x+out*.5),y0-.005,z],[s*(x+out*.5),y0+.025,z],[s*(x-.012),y0+.075,z],[s*(x-.1),y0-.005,z]];b.quad((i===0)===(s>0)?P:P.reverse(),DARK,12)}}
  // diffuser with fins, tucked under the bumper
  y0=yR;
  if(race||wide){const L=outline(g,'z-',m,y0+.06,12,.72);blade(b,L,-1,y0+.012,.018,race?.03:.012,.3,DARK);if(L.length>3)for(let i=0;i<5;i++){const x=(i-2)*m.max[0]*.27,p=L.reduce((a,c)=>Math.abs(c[0]-x)<Math.abs(a[0]-x)?c:a);b.box(x-.006,x+.006,y0-.028,y0+.014,p[1]-(race?.02:.004),p[1]+.28,MID,12)}}
  // flared arches in body colour
  if(wide)for(const wz of [m.wz1,m.wz0])for(const s of [-1,1]){const K=18,row=[];for(let i=0;i<=K;i++){const a=-.18+(Math.PI+.36)*i/K,c=Math.cos(a),q=Math.sin(a);let hit=null;for(let r=R*1.04;r<R*1.6;r+=R*.03){const x=probe(g,s>0?'x+':'x-',wz+c*r,R+q*r);if(x!==null&&x*s>m.max[0]*.8&&R+q*r>y0+.03){hit=[r,x*s];break}}if(hit)row.push([c,q,...hit])}
    if(row.length<6)continue;const P=(e,dr,dx)=>[s*(e[3]+dx),R+e[1]*(e[2]+dr),wz+e[0]*(e[2]+dr)],pf=[[-.004,-.05],[-.006,.05],[.012,.056],[.055,.03],[.085,-.008]];for(let i=0;i+1<row.length;i++){const u=row[i],v=row[i+1];if(Math.abs(u[3]-v[3])>.12)continue;for(let k=0;k+1<pf.length;k++){const Q=[P(u,...pf[k]),P(v,...pf[k]),P(v,...pf[k+1]),P(u,...pf[k+1])];b.quad(s>0?Q.reverse():Q,WHITE,0)}}}
  // bonnet scoop, tilted with the bonnet
  if(race&&m.ws){const y1=probe(g,'y',0,m.wz1)??m.max[1]*.6,wz=(m.ws.d-m.ws.n[0]*y1)/m.ws.n[1],room=m.max[2]-.3-wz,z=Math.max(wz+.4,wz+room*.5);if(room<.75)return b.geo();const y=probe(g,'y',0,z),ya=probe(g,'y',0,z+.22),yb=probe(g,'y',0,z-.3);if(y&&ya&&yb&&Math.abs(ya-yb)<.2){const w=.2,h=.075,F=ya-.012,K=yb-.012,zf=z+.2,zr=z-.32;b.quad([[-w,F+h,zf],[w,F+h,zf],[w*.8,K+.01,zr],[-w*.8,K+.01,zr]],WHITE,0);for(const s of [-1,1]){const Q=[[s*w,F-.02,zf],[s*w*.8,K-.02,zr],[s*w*.8,K+.01,zr],[s*w,F+h,zf]];b.quad(s>0?Q:Q.reverse(),WHITE,0)}
      b.quad([[-w,F,zf-.015],[w,F,zf-.015],[w,F+h-.012,zf-.015],[-w,F+h-.012,zf-.015]],SOOT,12);b.quad([[-w,F+h-.014,zf],[w,F+h-.014,zf],[w,F+h,zf],[-w,F+h,zf]],WHITE,0)}}
  return b.geo()}
export function exhaustGeo(g,m,kind){const b=new Build(),y=floor(g,(x,z)=>z<m.min[2]+.35,m.min[1])+(kind==='big'?.06:.04),yS=floor(g,(x,z)=>Math.abs(x)>m.max[0]*.8&&z<m.wz1-m.wheelR*1.3&&z>m.wz0+m.wheelR*1.3,m.min[1]),rear=x=>probe(g,'z-',x,y+.09)??m.min[2]+.05,W=m.max[0];
  if(kind==='side')for(const s of [-1,1]){const za=m.wz0+m.wheelR*1.5,x0=s*(W-.02),r=.04;for(const d of [0,.1]){const L=.55+d*2;pipe(b,x0,yS-.012,za+L,za+d,r)}b.box(Math.min(x0-.05,x0+.05),Math.max(x0-.05,x0+.05),yS-.03,yS+.03,za+.3,za+.36,DARK,12)}
  else for(const [x,r] of kind==='big'?[[W*.52,.075]]:kind==='quad'?[[-W*.62,.043],[-W*.62+.11,.043],[W*.62-.11,.043],[W*.62,.043]]:[[W*.5,.048],[W*.5-.12,.048]]){const z=rear(x);pipe(b,x,y,z+.18,z-.075,r)}
  return b.geo()}
