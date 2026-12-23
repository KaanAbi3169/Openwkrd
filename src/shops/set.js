// Studio rooms far away from the city: tuning workshop, dealer showroom, home garage. One mesh with the area-light material of studio.js,
// one for contact shadows, sign planes and (workshop) the scissor lift.
import * as THREE from 'three';
import {makeRng,clamp} from '../core/util.js';import {createStudio,loadShop} from './studio.js';
const C=new THREE.Color(),lin=c=>{C.set(c);return[C.r,C.g,C.b]},v1=new THREE.Vector3(),m4=new THREE.Matrix4(),n3=new THREE.Matrix3(),q4=new THREE.Quaternion(),e3=new THREE.Euler(),s1=new THREE.Vector3();
/** transform: position, turn (x,y,z), scale */
const at=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(v1.set(x,y,z),q4.setFromEuler(e3.set(rx,ry,rz,'YXZ')),s1.set(s,s,s));
// wall relief layers (assets/wall_d*): 0 1 2 brick, 3 render, 4 rough render, 5 concrete; -1 plain
class Mesher{constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.m=[];this.o=[];this.i=[];this.sh=[]}
  v(x,y,z,nx,ny,nz,c,M,ao=1,u=0,w=0){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(c[0],c[1],c[2]);this.m.push(M[0],M[1],M[2],M[3]);this.o.push(ao);this.u.push(u,w)}
  // o = {t texture layer, g gloss, m metal, em emission}
  quad(o,u,v,n,col,{t=-1,g=.35,m=0,em=0,ao=[1,1]}={}){const b=this.p.length/3,c=lin(col),M=[t,g,m,em];for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]])this.v(o[0]+u[0]*i+v[0]*j,o[1]+u[1]*i+v[1]*j,o[2]+u[2]*i+v[2]*j,...n,c,M,ao[j]);
    const X=(u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2];X>0?this.i.push(b,b+1,b+2,b,b+2,b+3):this.i.push(b,b+2,b+1,b,b+3,b+2)}
  // centre x,z; y = bottom
  box(x,y,z,w,h,d,col,o={}){const {yaw=0}=o,c=Math.cos(yaw),s=Math.sin(yaw),R=(a,b,e)=>[x+a*c+e*s,y+b,z-a*s+e*c],D=(a,b,e)=>[a*c+e*s,b,-a*s+e*c],W=w/2,E=d/2,k={...o,ao:[y<.06&&h>.1?.55:1,1]};
    this.quad(R(-W,0,E),D(w,0,0),D(0,h,0),D(0,0,1),col,k);this.quad(R(W,0,-E),D(-w,0,0),D(0,h,0),D(0,0,-1),col,k);this.quad(R(W,0,E),D(0,0,-d),D(0,h,0),D(1,0,0),col,k);this.quad(R(-W,0,-E),D(0,0,d),D(0,h,0),D(-1,0,0),col,k);
    this.quad(R(-W,h,E),D(w,0,0),D(0,0,-d),[0,1,0],col,o);if(y>.05)this.quad(R(-W,0,-E),D(w,0,0),D(0,0,d),[0,-1,0],col,o)}
  // ax = direction of the axis; closed ends
  cyl(x,y,z,r,h,col,{seg=24,em=0,r2=r,ax='y',t=-1,g=.35,m=0}={}){const c=lin(col),M=[t,g,m,em],T=ax==='y'?(a,b,e)=>[a,b,e]:ax==='x'?(a,b,e)=>[b,-a,e]:(a,b,e)=>[a,-e,b],P=(a,b,e,na,nb,ne)=>{const q=T(a,b,e),n=T(na,nb,ne);this.v(x+q[0],y+q[1],z+q[2],...n,c,M)};
    let b=this.p.length/3;const k=(r-r2)/h,l=Math.hypot(1,k);for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),e=Math.cos(a);P(s*r,0,e*r,s/l,k/l,e/l);P(s*r2,h,e*r2,s/l,k/l,e/l);if(i<seg){const o=b+i*2;this.i.push(o,o+2,o+1,o+1,o+2,o+3)}}
    for(const [Y,q,d] of [[h,r2,1],[0,r,-1]]){if(d<0&&ax==='y'&&y<.05)continue;b=this.p.length/3;P(0,Y,0,0,d,0);for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;P(Math.sin(a)*q,Y,Math.cos(a)*q,0,d,0);if(i<seg)d>0?this.i.push(b,b+1+i,b+2+i):this.i.push(b,b+2+i,b+1+i)}}}
  /** pack geometry; vertex colours or (atlas) the scanned tools */
  geo(g,M,{atlas=false,ao=true,tint='#ffffff',gloss=.4}={}){if(!g)return;const P=g.attributes.position,N=g.attributes.normal,K=g.attributes.color,V=g.attributes.uv,b=this.p.length/3,c=lin(tint),mt=[atlas?10:-1,gloss,0,0];n3.getNormalMatrix(M);
    for(let i=0;i<P.count;i++){v1.fromBufferAttribute(P,i).applyMatrix4(M);const {x,y,z}=v1;v1.fromBufferAttribute(N,i).applyMatrix3(n3).normalize();this.v(x,y,z,v1.x,v1.y,v1.z,K&&!atlas?[K.getX(i),K.getY(i),K.getZ(i)]:c,mt,ao?.5+.5*clamp(y/.3):1,atlas?V.getX(i):0,atlas?V.getY(i):0)}
    const I=g.index;if(I)for(let i=0;i<I.count;i++)this.i.push(b+I.getX(i));else for(let i=0;i<P.count;i++)this.i.push(b+i)}
  shade(x,z,w,d,yaw=0,y=.006){this.sh.push([x,y,z,w,d,yaw])}
  build(){const g=new THREE.BufferGeometry(),f=(n,a,s,T=Float32Array)=>g.setAttribute(n,new THREE.BufferAttribute(new T(a),s));f('position',this.p,3);f('normal',this.n,3);f('aC',this.c,3);f('aM',this.m,4);f('aO',this.o,1);f('uv',this.u,2);g.setIndex(this.i);g.computeBoundingSphere();return g}
  shadows(){const g=new THREE.BufferGeometry(),p=[],u=[],ix=[];this.sh.forEach(([x,y,z,w,d,a],k)=>{const c=Math.cos(a),s=Math.sin(a);for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const e=i*w/2,f=j*d/2;p.push(x+e*c+f*s,y,z-e*s+f*c);u.push(i*.5+.5,j*.5+.5)}const b=k*4;ix.push(b,b+2,b+1,b,b+3,b+2)});g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);return g}}
let shadowTex=null;
export function blob(){if(shadowTex)return shadowTex;const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d'),im=g.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const u=Math.max(0,Math.abs(x-31.5)/31.5-.5)*2,v=Math.max(0,Math.abs(y-63.5)/63.5-.62)/.38,d=Math.hypot(u,v);im.data[(y*64+x)*4+3]=255*.82*Math.pow(clamp(1-d),1.4)}g.putImageData(im,0,0);return shadowTex=new THREE.CanvasTexture(c)}
export function carShadow(hx,hz){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blob(),transparent:true,depthWrite:false,fog:false}));m.scale.set(hx*2+1.1,1,hz*2+1.1);m.renderOrder=1;return m}
function sign(txt,w,h,fg,bg,font){const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,c.height)}g.fillStyle=fg;let s=c.height*.74;g.textAlign='center';g.textBaseline='middle';do g.font=`900 ${s*=.96}px ${font||'Impact,"Arial Narrow",sans-serif'}`;while(g.measureText(txt).width>480);g.fillText(txt,256,c.height*.54);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const PAL={tuning:{floor:'#7d7f80',wall:'#8f8c84',low:'#1b2c3a',ceil:'#2b2e32',trim:'#e0a512',steel:'#30353b',amb:[.085,.086,.094],tube:[4.6,4.4,4.05]},
  show:{floor:'#c9c6bf',wall:'#e4e0d6',low:'#d8d3c6',ceil:'#efece5',trim:'#22252a',steel:'#2a2d31',amb:[.2,.2,.21],tube:[4.3,4.2,4.05]},
  home:{floor:'#83868a',wall:'#c3c7ca',low:'#27455f',ceil:'#6f7478',trim:'#e9e5da',steel:'#3a4047',amb:[.12,.125,.135],tube:[3.7,3.95,4.3]}};
const HZ=1.15;
/** kind tuning|show|home ; slots = number of bays (home). Returns {group,origin,W,D,H,bays:[{x,z,yaw}],limit,lift?,studio,dispose} */
export function buildSet(G,kind,{slots=1,title='TUNING'}={}){
  const P=PAL[kind],home=kind==='home',work=kind==='tuning',O={x:6000,y:0,z:home?120:kind==='show'?60:0};
  const W=home?Math.max(12,slots*3.7+3):16,D=home?13:15,H=home?3.7:4.6,x0=-W/2,z0=-D/2,F=n=>G.assets.packs.furniture?.[n],S=n=>G.assets.packs.street?.[n];
  const lights=[],bays=[],tex=[],TB=v=>P.tube.map(c=>c*v);
  const addSign=(txt,x,y,z,yaw,w,h,fg,bg,em=1)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:sign(txt,w,h,fg,bg),transparent:!bg,fog:false,color:new THREE.Color(em,em,em)}));m.position.set(x,y,z);m.rotation.y=yaw;tex.push(m)};
  /** batten light: housing, reflector and tube; l = length along ax */
  const tube=(M,x,y,z,l,ax,k=1)=>{const a=ax==='x';M.box(x,y+.05,z,a?l+.12:.2,.06,a?.2:l+.12,'#d9dbdc',{g:.5});M.box(x,y,z,a?l:.075,.05,a?.075:l,'#fff6e6',{em:7*k});for(const s of [-1,1])M.box(x+(a?s*l*.36:0),y+.11,z+(a?0:s*l*.36),.02,H-y-.11,.02,'#8b9094',{m:1,g:.6});const h=l/2;lights.push({a:a?[x-h,y,z]:[x,y,z-h],b:a?[x+h,y,z]:[x,y,z+h],c:TB(k*l*.5),r:.045,w:.12})};
  if(home)for(let i=0;i<slots;i++)bays.push({x:(i-(slots-1)/2)*3.7,z:-1.6,yaw:0});else bays.push({x:0,z:0,yaw:0});
  function room(M){lights.length=0;const K=loadShop.done?.geo,T=(n,x,y,z,ry=0,o={})=>{if(!K?.[n])return;M.geo(K[n],at(x,y,z,o.rx||0,ry,o.rz||0,o.s||1),{atlas:true,ao:y<.05,tint:o.tint});if(o.sh)M.shade(x,z,o.sh[0],o.sh[1],ry)};
    M.quad([x0,0,z0],[W,0,0],[0,0,D],[0,1,0],P.floor,{t:5,g:kind==='show'?.86:work?.72:.6});M.quad([x0,H,z0],[W,0,0],[0,0,D],[0,-1,0],P.ceil,{t:5,g:.2});
    const wl=work?2:3;for(const [o,u,n] of [[[x0,0,z0],[W,0,0],[0,0,1]],[[x0,0,-z0],[W,0,0],[0,0,-1]],[[x0,0,z0],[0,0,D],[1,0,0]],[[-x0,0,z0],[0,0,D],[-1,0,0]]]){const L=Math.hypot(...u),cx=o[0]+u[0]/2+n[0]*.02,cz=o[2]+u[2]/2+n[2]*.02,X=Math.abs(n[0])>.5;
      M.quad(o,u,[0,HZ,0],n,P.low,{t:wl,g:.62});M.quad([o[0],HZ,o[2]],u,[0,H-HZ,0],n,P.wall,{t:wl,g:.3});M.box(cx,HZ,cz,X?.04:L,.07,X?L:.04,P.trim,{g:.5});M.box(cx,0,cz,X?.05:L,.12,X?L:.05,'#26282b',{g:.4})}
    // roller door on the +z wall, curved slats
    {const w=home?5:4.6,h=home?2.9:3.4,n=Math.round(h/.095),z=-z0-.05;for(let i=0;i<n;i++){const y=i*h/n,q=h/n,c='#9aa1a6',o={m:.75,g:.55,t:5};M.quad([-w/2,y,z],[w,0,0],[0,q*.5,-.035],[0,-.55,-.83],c,o);M.quad([-w/2,y+q*.5,z-.035],[w,0,0],[0,q*.42,.035],[0,.6,-.8],c,o);M.quad([-w/2,y+q*.92,z],[w,0,0],[0,q*.08,0],[0,0,-1],'#33373b',{g:.2})}
      for(const s of [-1,1])M.box(s*(w/2+.09),0,z-.03,.18,h+.1,.12,P.steel,{g:.5,m:.4});M.box(0,h+.02,z-.13,w+.36,.42,.4,P.steel,{g:.45,m:.3});M.box(0,.02,z-.05,w,.1,.06,'#22252a',{g:.3});
      for(let i=0;i<14;i++)M.box(-w/2+w/14*(i+.5),.14,z-.06,w/14*.98,.1,.012,i%2?'#1a1b1d':'#e0a512',{g:.45})}
    // steel frame under the ceiling
    if(kind!=='show')for(const z of home?[-3.6,1.2,5]:[-5.2,-1.75,1.75,5.2]){M.box(0,H-.34,z,W,.035,.24,P.steel,{g:.5,m:.3});M.box(0,H-.305,z,W,.27,.03,P.steel,{g:.45,m:.3});M.box(0,H-.035,z,W,.035,.24,P.steel,{g:.5,m:.3});for(const s of [-1,1]){M.box(s*(W/2-.1),0,z,.2,H-.34,.035,P.steel,{g:.5,m:.3});M.box(s*(W/2-.19),0,z,.02,H-.34,.22,P.steel,{g:.5,m:.3})}}
    /** steel shelf with parts, cans and cartons; same seed = same contents */
    const stock=(x,z,yaw,seed)=>{T('shelf',x,0,z,yaw,{sh:[1.5,.9]});if(!K?.shelf)return;const Q=makeRng(seed*97+5),c=Math.cos(yaw),sn=Math.sin(yaw);for(const y of [.135,.645,1.15,1.655]){let u=-.5;while(u<.42){const k=Q.pick(y<.3?['jerrycan','box','toolbox']:['box','oiltin','cans','box','toolbox','oiltin']),w=k==='box'?Q.range(.2,.36):{jerrycan:.24,toolbox:.42,oiltin:.15,cans:.24}[k];if(u+w>.53){u+=.12;continue}const a=u+w/2,e=Q.range(-.05,.07),X=x+a*c+e*sn,Z=z-a*sn+e*c;
      if(k==='box'){const h=Q.range(.13,.34),d=Q.range(.24,.36);M.box(X,y,Z,w-.02,h,d,Q.pick(['#a47b4e','#94693f','#b08a5c','#5d6b75']),{yaw:yaw+Q.range(-.08,.08),g:.2});M.box(X,y+h,Z,.05,.002,d*.98,'#c9b184',{yaw,g:.5})}else T(k,X,y,Z,yaw+(k==='jerrycan'?1.4:k==='toolbox'?Q.range(-.1,.1):Q.range(0,6)));u+=w+Q.range(.01,.06)}}};
    if(!home){M.cyl(0,0,0,3.35,.05,work?'#caa01f':P.trim,{seg:72,g:.5,m:work?0:.4});M.cyl(0,0,0,3.25,.07,work?'#4b4f54':'#3a3d42',{seg:72,g:work?.55:.8,m:.35,t:5})}
    if(work){
      for(const z of [-3.4,3.4])tube(M,-2.7,3.75,z,2.6,'z'),tube(M,2.7,3.75,z,2.6,'z');tube(M,-6.4,3.6,-.6,3,'z',.8);tube(M,6.4,3.6,-.6,3,'z',.8);tube(M,-1.1,2.95,z0+.8,2.6,'x',.42);tube(M,4.6,2.95,z0+.8,1.8,'x',.42);
      // ventilation duct with flanges and outlets
      M.cyl(-7.1,3.72,-4.6,.26,9.6,'#aab0b4',{ax:'z',seg:20,m:1,g:.62});for(let k=0;k<6;k++)M.cyl(-7.1,3.72,-4.6+k*1.9,.285,.05,'#8f969b',{ax:'z',seg:20,m:1,g:.5});for(const z of [-2.6,1.4,4.2])M.box(-6.98,3.36,z,.3,.14,.42,'#8f969b',{m:1,g:.5});M.cyl(-7.62,4.05,-6.8,.035,13.4,'#a03a1c',{ax:'z',seg:8,g:.5});M.cyl(-7.62,3.9,-6.8,.025,13.4,'#2c5a86',{ax:'z',seg:8,g:.5});
      // work bench: steel frame, drawers, thick wooden top
      const bx=-1.1,bw=5.2,bz=z0+.45;M.box(bx,.86,bz,bw,.07,.82,'#a5794a',{t:4,g:.45});M.box(bx,.1,bz-.05,bw-.1,.74,.62,'#8e1f18',{g:.6});M.box(bx,0,bz-.05,bw-.2,.1,.55,'#17181a');for(let i=0;i<6;i++)for(let k=0;k<4;k++){const h=[.24,.17,.14,.12][k],y=.115+[0,.25,.43,.58][k],x=bx-bw/2+.45+i*(bw-.1)/6-.02;M.box(x,y,bz+.265,(bw-.1)/6-.03,h,.015,'#a3261d',{g:.68});M.box(x,y+h-.045,bz+.285,(bw-.1)/6-.2,.018,.02,'#c9ced2',{m:1,g:.75})}M.shade(bx,bz+.1,bw+.5,1.4);
      // perforated board with hand tools
      M.box(bx,1.42,z0+.05,bw,1.25,.04,'#3f464d',{g:.45,m:.3});for(const s of [-1,1])M.box(bx+s*bw/2,1.4,z0+.06,.04,1.29,.06,'#7b8186',{m:.6,g:.4});{const n=['wrench','hammer','pipewrench','adjustable'];for(let i=0;i<22;i++){const x=bx-bw/2+.3+i%11*.46,y=1.78+(i>10?.55:0),k=(i*7+(i>10?1:0))%4;T(n[k],x,k===3?y-.24:y,z0+.1,k===3?Math.PI/2:0,{rx:k===0?Math.PI/2:0,ry:0,rz:0,s:k===0?.7+(i%5)*.12:1.15});M.box(x,y+.2,z0+.09,.012,.012,.05,'#d5d9dc',{m:1,g:.7})}}
      T('vice',bx-1.9,1.02,bz+.12,0);T('toolbox',bx-.9,.93,bz,.25);T('cans',bx-.35,.93,bz+.05,.5);T('cans',bx-.1,.93,bz-.12,1.9);T('oiltin',bx+.25,.93,bz,.7);T('oiltin',bx+.42,.93,bz-.1,2.2);T('drill',bx+1.75,.93,bz+.05,Math.PI);T('wrench',bx+.9,.945,bz+.12,.9,{s:.8});T('hammer',bx+1.1,.945,bz+.18,.3,{rx:Math.PI/2});
      // right of the bench: chests on a dolly, shelves
      for(const [x,z,r] of [[2.35,z0+.42,0],[3.1,z0+.42,0]]){M.box(x,0,z,.7,.12,.42,'#1d1f22');T('chest',x,.12,z,r);T('chest',x,.77,z,r);M.shade(x,z,1.1,.85)}T('toolbox',2.6,1.42,z0+.4,-.2);
      stock(4.55,z0+.36,0,1);stock(5.75,z0+.36,0,2);
      // tyres on a two-storey rail along the left wall
      for(const y of [.32,1.32]){for(const s of [.1,.42])M.box(-7.72+s,y,2.6,.035,.035,4.6,'#c5871a',{g:.5});for(let k=0;k<15;k++)T('tyre',-7.46,y+.31,.52+k*.29,0,{rz:0,ry:0,rx:0,s:.98,tint:k%4?'#ffffff':'#dddddd'})}for(const z of [.3,2.6,4.9])for(const s of [.1,.42])M.box(-7.72+s,0,z,.05,1.95,.05,'#c5871a',{g:.5});M.shade(-7.45,2.6,.9,5);
      // floor pieces
      T('welder',6.9,0,-3.6,-1.2,{sh:[1.3,1.1]});T('cart',6.75,0,-1.2,Math.PI/2,{sh:[1.6,1.1]});T('toolbox',6.75,.905,-1.5,1.2);T('cans',6.6,.905,-.9,.4);T('wrench',6.8,.92,-1.0,.6,{s:.8});
      for(const [x,z,r] of [[7.35,2.1,0],[6.75,2.4,1],[7.3,2.75,2]])T('barrel',x,.01,z,r,{sh:[.95,.95]});T('barrel',7.05,.89,2.4,.6);T('stool',-3.6,0,-5.75,.4,{sh:[.6,.6]});T('extinguisher',7.55,.75,.6,-Math.PI/2);M.box(7.96,1.52,.6,.02,.3,.3,'#8f0d13',{g:.15});T('handtruck',7.3,0,4.3,-1.9,{sh:[.7,.7]});
      // compressor
      M.cyl(-7.15,.62,-4.9,.3,1.5,'#b3201a',{ax:'z',seg:28,g:.75});for(const z of [-4.6,-3.7])M.box(-7.15,0,z,.42,.36,.06,'#1d1f22');M.box(-7.15,.9,-4.35,.36,.34,.46,'#2b2e32',{g:.5,m:.4});M.cyl(-7.15,1.08,-3.85,.2,.09,'#c9ced2',{ax:'z',seg:20,m:1,g:.6});M.cyl(-7.0,1.24,-4.4,.07,.2,'#8b9094',{m:1,g:.5});M.shade(-7.1,-4.15,1.2,2);
      // danger stripes round the platform, painted parking corners
      for(let i=0;i<36;i++){const a=i/36*Math.PI*2;M.box(Math.sin(a)*3.56,.003,Math.cos(a)*3.56,.32,.002,.18,i%2?'#d9a414':'#1b1c1e',{yaw:a,t:5,g:.6})}
      // sign: dark steel panel, neon lines
      M.box(0,3.3,z0+.05,7.3,.98,.06,'#14161a',{g:.55,m:.3});      for(const y of [3.33,4.22])M.cyl(-3.5,y,z0+.12,.022,7,'#ff4a16',{ax:'x',seg:8,em:5});lights.push({a:[-3.4,3.78,z0+.2],b:[3.4,3.78,z0+.2],c:[2.6,.72,.2],r:.03,w:.2})}
    if(kind==='show'){for(const z of [-4.5,0,4.5])for(const x of [-3.6,3.6])tube(M,x,H-.35,z,3.6,'x',.75);
      // slatted wood behind the lettering, plinths with plants, reception, lounge
      for(let i=0;i<46;i++)M.box(-4.6+i*.204,.12,z0+.05,.11,H-.3,.07,'#9a6b3d',{t:4,g:.45});for(const x of [-6.6,6.6]){M.box(x,0,-6.1,.8,.5,.8,'#2c2e33',{g:.7});M.geo(F('plant2'),at(x,.5,-6.1,0,0,0,1.3),{ao:false});M.shade(x,-6.1,1.4,1.4)}
      M.box(-6.4,0,3.4,.95,1.02,3,'#9a6b3d',{t:4,g:.5});M.box(-6.4,1.02,3.4,1.15,.05,3.2,'#f1ede4',{g:.85});M.shade(-6.4,3.4,1.7,3.9);M.geo(F('sofa'),at(6.9,0,2,0,-Math.PI/2));M.shade(6.9,2,1.5,2.8);M.geo(F('coffeetable'),at(5.4,0,2));M.shade(5.4,2,1.3,1.5);
      M.box(0,3.08,z0+.14,8,.03,.03,'#fff3dc',{em:3.4});
      // shop windows with mullions on both sides
      for(const s of [-1,1])for(const z of [-4,0,4]){M.box(s*7.97,.5,z,.03,2.9,3.4,'#b9d4e6',{em:1.15});for(const q of [-1.7,-.57,.57,1.7])M.box(s*7.93,.5,z+q,.09,2.9,.06,P.steel,{g:.6,m:.4});for(const y of [.46,2.6,3.38])M.box(s*7.93,y,z,.09,.06,3.46,P.steel,{g:.6,m:.4});if(z)lights.push({a:[s*7.6,1.8,z-1.4],b:[s*7.6,1.8,z+1.4],c:[2.1,2.4,2.7],r:.5,w:.3})}}
    if(home){for(let i=0;i<slots;i++){const x=bays[i].x;for(const q of [-1.85,1.85])M.box(x+q,.002,-1.6,.09,.002,5.6,P.trim,{t:5,g:.6});M.box(x,.002,-4.42,3.7,.002,.09,P.trim,{t:5,g:.6})}
      const n=Math.min(6,Math.max(2,slots)),sp=W/n;for(let i=0;i<n;i++)tube(M,x0+sp*(i+.5),3.12,-1.5,3.4,'z',1);for(let i=0;i<3;i++)tube(M,(i-1)*W/3.2,3.12,4.6,2.2,'x',.75);
      stock(x0+.4,3.1,Math.PI/2,3);stock(x0+.4,4.3,Math.PI/2,4);
      for(const [x,z,r] of [[-x0-.55,4.6,-1.57]]){M.box(x,0,z,.42,.12,.7,'#1d1f22');T('chest',x,.12,z,r);T('chest',x,.77,z,r);M.shade(x,z,.9,1.1)}for(let k=0;k<4;k++)T('tyre',-x0-.65,.09+k*.17,3.3,0,{rx:Math.PI/2,s:.98});M.shade(-x0-.65,3.3,1,1);T('extinguisher',-x0-.4,.75,2.3,-Math.PI/2);T('barrel',-x0-.6,.01,5.5,.3,{sh:[.95,.95]});M.geo(F('bicycle')||S('bicycle'),at(x0+1.5,0,5.6,0,1.4))}}
  if(work){addSign(title.toUpperCase(),0,3.78,z0+.13,0,6.4,.76,'#ffd9a0',null,2.6);addSign('KEINE FRAGEN. NUR DREHMOMENT.',7.94,2.55,-3.475,-Math.PI/2,3,.4,'#f3e6cc','#2a1d18',.8);addSign('ÖL AUF DEM BODEN = DEIN ÖL',-7.94,2.62,3.475,Math.PI/2,3.1,.4,'#14151a','#ffb21a',.75)}
  if(kind==='show')addSign(title.toUpperCase(),0,3.68,z0+.15,0,7,.8,'#1b1512',null,1);if(home)bays.forEach((b,i)=>addSign(String(i+1),b.x,2.75,z0+.04,0,.9,.8,'#2a3a48',null,.8));
  let M=new Mesher();room(M);const studio=createStudio(G,{origin:O,W,H,D,amb:P.amb,lights,plane:home?0:.07,eye:0}),mesh=new THREE.Mesh(M.build(),studio.mat);mesh.name='set';
  const sm=new THREE.Mesh(M.shadows(),new THREE.MeshBasicMaterial({map:blob(),transparent:true,depthWrite:false,fog:false,opacity:.75}));sm.renderOrder=1;const g=new THREE.Group();g.name='studio_set';g.add(mesh,sm,...tex);
  // scissor lift under the car: two runways and crossed arms, follows the car's turn
  let lift=null;if(work){const L=new Mesher();L.box(0,-.05,0,1,.05,1,'#3a3f45',{t:5,g:.5,m:.5});for(const s of [-1,1])L.box(s*.49,-.052,0,.02,.054,1,'#d9a414',{g:.5});const rg=L.build(),A=new Mesher();A.box(0,-.05,0,.07,.1,1,'#d08a12',{g:.55,m:.2});const ag=A.build(),q=new THREE.Group(),run=[0,1].map(()=>new THREE.Mesh(rg,studio.mat)),arm=[0,1,2,3].map(()=>new THREE.Mesh(ag,studio.mat));q.add(...run,...arm);g.add(q);
    lift={h:-1,set(h,yaw,tw,len){q.rotation.y=yaw;const one=tw<.2,up=h>.012,l=len*.72,a=Math.asin(Math.min(.9,h/l));run.forEach((m,i)=>{m.position.set(one?0:(i?-tw:tw),.074+h,0);m.scale.set(one?.34:.46,1,len);m.visible=!(one&&i)});arm.forEach((m,i)=>{const s=i&1?-1:1;m.visible=up&&!(one&&i>1);m.position.set((one?0:(i>1?-tw:tw))+s*.09,.05+h/2,0);m.rotation.x=s*a;m.scale.set(1,Math.min(1,h*4),l)})},dispose(){rg.dispose();ag.dispose()}}}
  g.position.set(O.x,O.y,O.z);g.updateMatrixWorld(true);studio.group=g;for(const m of [mesh,sm,...tex])m.matrixAutoUpdate=false,m.updateMatrix();
  let gone=false;if(!loadShop.done)loadShop(G).then(k=>{if(gone||!studio.use(k))return;const o=mesh.geometry,q=sm.geometry;M=new Mesher();room(M);mesh.geometry=M.build();sm.geometry=M.shadows();o.dispose();q.dispose()});
  const lim=.45;return{group:g,origin:O,W,D,H,bays,studio,lift,limit(c,d){ // keep the orbit camera inside the room
      const s=Math.sin(c.yaw)*Math.cos(c.pitch),k=Math.cos(c.yaw)*Math.cos(c.pitch),v=Math.sin(c.pitch);const ax=(q,p,h)=>q>1e-4?(h-p)/q:q<-1e-4?(-h-p)/q:1e9;return Math.max(1,Math.min(d,ax(s,c.x-O.x,W/2-lim),ax(k,c.z-O.z,D/2-lim),v>1e-4?(H-.35-(c.y-O.y))/v:1e9))},
    dispose(){if(gone)return;gone=true;g.removeFromParent();mesh.geometry.dispose();sm.geometry.dispose();sm.material.dispose();lift?.dispose();studio.dispose();for(const m of tex){m.geometry.dispose();m.material.map.dispose();m.material.dispose()}}}
}

/** Neutral studio light while a set is on screen. Call every frame from always(): sky.always() ran before and is overridden, and takes over again as soon as we stop. */
let dome=null,rain=null,fogMod=null;import('../render/shading.js').then(m=>fogMod=m.FOG,()=>{});
export function studioLight(G,kind='tuning'){const L=G.sky?.light,F=G.scene.fog;dome??=G.scene.getObjectByName('sky');rain??=G.scene.getObjectByName('rain');if(dome)dome.visible=false;if(rain)rain.visible=false;if(F){F.color.setRGB(.012,.013,.016);F.near=4000;F.far=9000}if(fogMod){fogMod.col.set(0,0,0);fogMod.sun.w=0}
  if(!L||!L.dir)return;const show=kind==='show';L.dir.set(.45,.8,.55).normalize();L.color.setRGB(1,show?.97:.92,show?.93:.8);L.intensity=show?1.9:2.1;L.shadow=0;L.hemiSky.setRGB(.95,.95,1);L.hemiGnd.setRGB(.5,.45,.42);L.hemiI=show?2.3:1.7;L.exposure=1;L.bloom=.4;L.threshold=1.05;if(G.sky.uniforms){G.sky.uniforms.uWet.value=0;G.sky.uniforms.uNight.value=0;G.sky.uniforms.uRain.value=0}G.scene.environmentIntensity=show?.6:.5}

/** Particle burst inside a set (sparks fall, mist drifts). One THREE.Points, self-stepping. */
export class Burst{constructor(G,n=70){this.G=G;this.n=n;this.p=new Float32Array(n*3);this.v=new Float32Array(n*3);this.l=new Float32Array(n);const g=this.g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.p,3));
    const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),q=x.createRadialGradient(16,16,0,16,16,16);q.addColorStop(0,'#fff');q.addColorStop(.35,'rgba(255,255,255,.55)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,32,32);
    this.o=new THREE.Points(g,new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:.09,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));this.o.frustumCulled=false;this.o.visible=false;this.k=0;this.mist=false}
  fire(x,y,z,{color='#ffc46b',mist=false,spread=.3,n=this.n}={}){const m=this.o.material;this.mist=mist;m.color.set(color);if(!mist)m.color.multiplyScalar(3);m.size=mist?1.5:.085;m.opacity=mist?.34:1;m.blending=mist?THREE.NormalBlending:THREE.AdditiveBlending;this.o.visible=true;if(!this.o.parent)this.G.scene.add(this.o);
    for(let j=0;j<n;j++){const i=this.k=(this.k+1)%this.n,a=Math.random()*6.283,s=mist?.7:1+Math.random()*3.2,u=Math.random();this.p[i*3]=x+(Math.random()-.5)*spread;this.p[i*3+1]=y+(Math.random()-.5)*spread*.6;this.p[i*3+2]=z+(Math.random()-.5)*spread;this.v[i*3]=Math.sin(a)*s;this.v[i*3+1]=mist?.3*u:1+u*3;this.v[i*3+2]=Math.cos(a)*s;this.l[i]=mist?.9+u*.5:.3+u*.6}}
  step(dt){if(!this.o.visible)return;let any=false;for(let i=0;i<this.n;i++){const b=i*3;if(this.l[i]<=0){this.p[b+1]=-99;continue}any=true;this.l[i]-=dt;if(!this.mist)this.v[b+1]-=9.8*dt;for(let k=0;k<3;k++)this.p[b+k]+=this.v[b+k]*dt;if(!this.mist&&this.p[b+1]<.03){this.p[b+1]=.03;this.v[b+1]*=-.35}}this.g.attributes.position.needsUpdate=true;if(this.mist)this.o.material.opacity=Math.max(0,this.o.material.opacity-dt*.3);if(!any)this.o.visible=false}
  dispose(){this.o.removeFromParent();this.g.dispose();this.o.material.map.dispose();this.o.material.dispose()}}
