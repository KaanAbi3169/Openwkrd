// Small light-baked studio rooms far away from the city: tuning workshop, dealer showroom, home garage.
// Everything static is merged into one vertex-coloured mesh (1 draw call) + 1 texture mesh for signs + 1 mesh for car shadows.
import * as THREE from 'three';
import {makeRng,clamp} from '../core/util.js';
const C=new THREE.Color(),lin=c=>{C.set(c);return[C.r,C.g,C.b]};
class Mesher{constructor(){this.p=[];this.n=[];this.c=[];this.i=[];this.e=[]}
  quad(o,u,v,n,col,nu,nv,em=0){const b=this.p.length/3,c=lin(col);for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu,d=j/nv;this.p.push(o[0]+u[0]*a+v[0]*d,o[1]+u[1]*a+v[1]*d,o[2]+u[2]*a+v[2]*d);this.n.push(...n);this.c.push(...c);this.e.push(em)}
    const w=nu+1,X=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],f=X[0]*n[0]+X[1]*n[1]+X[2]*n[2]>0;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*w+i;if(f)this.i.push(q,q+1,q+w,q+1,q+w+1,q+w);else this.i.push(q,q+w,q+1,q+1,q+w,q+w+1)}}
  // centre x,z; y = bottom
  box(x,y,z,w,h,d,col,{yaw=0,em=0}={}){const c=Math.cos(yaw),s=Math.sin(yaw),R=(a,b,e)=>[x+a*c+e*s,y+b,z-a*s+e*c],D=(a,b,e)=>[a*c+e*s,b,-a*s+e*c],W=w/2,E=d/2,k=v=>Math.max(1,Math.min(5,Math.round(v/1.2)));
    this.quad(R(-W,0,E),D(w,0,0),D(0,h,0),D(0,0,1),col,k(w),k(h),em);this.quad(R(W,0,-E),D(-w,0,0),D(0,h,0),D(0,0,-1),col,k(w),k(h),em);this.quad(R(W,0,E),D(0,0,-d),D(0,h,0),D(1,0,0),col,k(d),k(h),em);this.quad(R(-W,0,-E),D(0,0,d),D(0,h,0),D(-1,0,0),col,k(d),k(h),em);
    this.quad(R(-W,h,E),D(w,0,0),D(0,0,-d),[0,1,0],col,k(w),k(d),em);if(y>.05)this.quad(R(-W,0,-E),D(w,0,0),D(0,0,d),[0,-1,0],col,1,1,em)}
  cyl(x,y,z,r,h,col,{seg=24,em=0,r2=r}={}){const c=lin(col);let b=this.p.length/3;for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),k=Math.cos(a);for(const [Y,q] of [[0,r],[h,r2]]){this.p.push(x+s*q,y+Y,z+k*q);this.n.push(s,0,k);this.c.push(...c);this.e.push(em)}if(i<seg){const o=b+i*2;this.i.push(o,o+2,o+1,o+1,o+2,o+3)}}
    b=this.p.length/3;this.p.push(x,y+h,z);this.n.push(0,1,0);this.c.push(...c);this.e.push(em);for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;this.p.push(x+Math.sin(a)*r2,y+h,z+Math.cos(a)*r2);this.n.push(0,1,0);this.c.push(...c);this.e.push(em);if(i<seg)this.i.push(b,b+1+i,b+2+i)}}
  geo(g,x,y,z,yaw=0,sc=1){if(!g)return;const P=g.attributes.position,N=g.attributes.normal,K=g.attributes.color,b=this.p.length/3,c=Math.cos(yaw),s=Math.sin(yaw);for(let i=0;i<P.count;i++){const a=P.getX(i)*sc,e=P.getZ(i)*sc,u=N.getX(i),w=N.getZ(i);this.p.push(x+a*c+e*s,y+P.getY(i)*sc,z-a*s+e*c);this.n.push(u*c+w*s,N.getY(i),-u*s+w*c);K?this.c.push(K.getX(i),K.getY(i),K.getZ(i)):this.c.push(.5,.5,.5);this.e.push(0)}
    const I=g.index;if(I)for(let i=0;i<I.count;i++)this.i.push(b+I.getX(i));else for(let i=0;i<P.count;i++)this.i.push(b+i)}
  // lights: [x,y,z,r,g,b,range]
  bake(lights,amb){const n=this.p.length/3,out=new Float32Array(n*3);for(let i=0;i<n;i++){const a=i*3,e=this.e[i];if(e){for(let k=0;k<3;k++)out[a+k]=this.c[a+k]*e;continue}let r=amb[0]*(.75+.25*this.n[a+1]),g=amb[1]*(.75+.25*this.n[a+1]),b=amb[2]*(.75+.25*this.n[a+1]);
      for(const L of lights){const x=L[0]-this.p[a],y=L[1]-this.p[a+1],z=L[2]-this.p[a+2],d=Math.hypot(x,y,z)||1e-3,q=Math.max(0,((x*this.n[a]+y*this.n[a+1]+z*this.n[a+2])/d)*.85+.15)/(1+d*d/(L[6]*L[6]));r+=L[3]*q;g+=L[4]*q;b+=L[5]*q}
      out[a]=this.c[a]*r;out[a+1]=this.c[a+1]*g;out[a+2]=this.c[a+2]*b}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.BufferAttribute(out,3));g.setIndex(this.i);g.computeBoundingSphere();return g}}
let shadowTex=null;
function blob(){if(shadowTex)return shadowTex;const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d'),im=g.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const u=Math.max(0,Math.abs(x-31.5)/31.5-.5)*2,v=Math.max(0,Math.abs(y-63.5)/63.5-.62)/.38,d=Math.hypot(u,v);im.data[(y*64+x)*4+3]=255*.82*Math.pow(clamp(1-d),1.4)}g.putImageData(im,0,0);return shadowTex=new THREE.CanvasTexture(c)}
export function carShadow(hx,hz){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blob(),transparent:true,depthWrite:false,fog:false}));m.scale.set(hx*2+1.1,1,hz*2+1.1);m.renderOrder=1;return m}
function sign(txt,w,h,fg,bg,font){const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,c.height)}g.fillStyle=fg;let s=c.height*.74;g.textAlign='center';g.textBaseline='middle';do g.font=`900 ${s*=.96}px ${font||'Impact,"Arial Narrow",sans-serif'}`;while(g.measureText(txt).width>480);g.fillText(txt,256,c.height*.54);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const PAL={tuning:{floor:'#55565a',wall:'#4a3b36',low:'#23262c',ceil:'#24252a',trim:'#ffb21a',tube:'#fff1d6',amb:[.2,.19,.2],key:[1.5,1.38,1.16]},
  show:{floor:'#b9b5ad',wall:'#d9d4c8',low:'#8d2f22',ceil:'#e6e2da',trim:'#1d1f24',tube:'#ffffff',amb:[.36,.36,.38],key:[1.25,1.22,1.16]},
  home:{floor:'#6b6d70',wall:'#7b8288',low:'#20415e',ceil:'#3a3d42',trim:'#f2efe8',tube:'#eaf4ff',amb:[.22,.24,.27],key:[1.1,1.16,1.24]}};
/** kind tuning|show|home ; slots = number of bays (home). Returns {group,origin,W,D,H,bay(i)->{x,z,yaw},table} */
export function buildSet(G,kind,{slots=1,title='TUNING'}={}){
  const P=PAL[kind],M=new Mesher(),R=makeRng(kind.length*77+slots),home=kind==='home';const O={x:6000,y:0,z:home?120:kind==='show'?60:0};
  const W=home?Math.max(12,slots*3.7+3):16,D=home?13:15,H=home?3.7:4.6,x0=-W/2,z0=-D/2,S=(n)=>G.assets.packs.street?.[n],F=n=>G.assets.packs.furniture?.[n],t=v=>Math.max(2,Math.round(v/.8));
  M.quad([x0,0,z0],[W,0,0],[0,0,D],[0,1,0],P.floor,t(W),t(D));M.quad([x0,H,z0],[W,0,0],[0,0,D],[0,-1,0],P.ceil,t(W),t(D));
  const wall=(o,u,n)=>{const L=Math.hypot(...u);M.quad(o,u,[0,1.15,0],n,P.low,t(L),2);M.quad([o[0],1.15,o[2]],u,[0,.09,0],n,P.trim,t(L),1);M.quad([o[0],1.24,o[2]],u,[0,H-1.24,0],n,P.wall,t(L),4)};
  wall([x0,0,z0],[W,0,0],[0,0,1]);wall([x0,0,-z0],[W,0,0],[0,0,-1]);wall([x0,0,z0],[0,0,D],[1,0,0]);wall([-x0,0,z0],[0,0,D],[-1,0,0]);
  const lights=[],tube=(x,z,l,ax)=>{M.box(x,H-.16,z,ax?l:.16,.07,ax?.16:l,P.tube,{em:2.6});M.box(x,H-.09,z,ax?l+.1:.3,.06,ax?.3:l+.1,'#15161a');lights.push([x,H-.4,z,...P.key.map(v=>v*.75),3.4])};
  // roller door
  const rd=(x)=>{const w=home?5:4.6,h=home?2.9:3.5;for(let i=0;i<12;i++)M.box(x,h/12*i+.01,-z0-.06,w,h/12-.03,.08,i%2?'#7f858c':'#8c939a');M.box(x-w/2-.12,0,-z0-.1,.2,h+.2,.2,P.trim);M.box(x+w/2+.12,0,-z0-.1,.2,h+.2,.2,P.trim)};rd(0);
  const bays=[];const tex=[];const addSign=(txt,x,y,z,yaw,w,h,fg,bg,em=1)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:sign(txt,w,h,fg,bg),transparent:!bg,fog:false,color:new THREE.Color(em,em,em)}));m.position.set(x,y,z);m.rotation.y=yaw;tex.push(m)};
  if(!home){bays.push({x:0,z:0,yaw:0});M.cyl(0,0,0,3.35,.05,P.trim,{seg:48});M.cyl(0,0,0,3.22,.07,kind==='show'?'#33363c':'#2c2e33',{seg:48});
    for(const z of [-3.2,0,3.2])tube(-2.6,z,2.6),tube(2.6,z,2.6);tube(-6.3,0,5);tube(6.3,0,5)}
  if(kind==='tuning'){
    for(let i=0;i<14;i++){const a=i/14*Math.PI*2;M.box(Math.sin(a)*3.75,.005,Math.cos(a)*3.75,.7,.006,.28,i%2?'#e0a512':'#17181b',{yaw:a})}
    // tool wall + bench at the back, cabinets, tyres
    M.box(0,0,z0+.45,6.4,.86,.75,'#7c1f1a');M.box(0,.86,z0+.45,6.6,.07,.85,'#a08a68');for(let i=0;i<8;i++){M.box(-2.8+i*.8,.12,z0+.84,.72,.2,.02,'#a02a22');M.box(-2.8+i*.8,.38,z0+.84,.72,.2,.02,'#a02a22');M.box(-2.8+i*.8,.64,z0+.84,.72,.16,.02,'#a02a22')}
    M.box(0,1.45,z0+.05,6.2,1.5,.06,'#8a6f4c');for(let i=0;i<26;i++){const x=-2.9+(i%13)*.48,y=1.65+(i>12?.7:0),h=R.range(.25,.5);M.box(x,y,z0+.11,.05,h,.03,R.pick(['#c9ced4','#c9ced4','#d8391f','#1c63b8']));M.box(x,y+h,z0+.11,R.range(.08,.16),.06,.04,'#aab0b6')}
    M.box(-1.6,.93,z0+.5,.5,.32,.4,'#2b5c99');M.box(1.3,.93,z0+.45,.35,.22,.3,'#d9a614');M.box(2.3,.93,z0+.5,.7,.12,.4,'#33363c');
    for(const [x,z,n] of [[-7,-5.9,3],[-7,-4.6,2],[-5.9,-6.3,3],[7,-6,3],[6.9,-4.8,2]])for(let k=0;k<n;k++)M.geo(S('tires'),x,k*.7,z,R.range(0,6));
    for(const [x,z] of [[7,5.6],[6.1,6.3],[7.1,4.7]])M.geo(S('barrel'),x,0,z,R.range(0,6));M.geo(S('gascan'),5.4,0,6.4,.4);M.geo(S('boxes'),-6.9,0,5.9,1.2);M.geo(S('crate'),-7,0,4.4,.2);M.geo(S('cone'),4.6,0,-6.4,.2);M.geo(F('stool'),-3.4,0,-5.6,0);
    // engine hoist + red tool trolley
    M.box(6.9,0,1,.7,.95,1.3,'#b3201a');for(let k=0;k<4;k++)M.box(6.54,.12+k*.2,1,.02,.15,1.16,'#d8d3c8');M.box(6.9,.95,1,.74,.05,1.34,'#23262c');M.box(-7,0,.5,.16,2.6,.16,'#e0a512');M.box(-6.2,2.5,.5,1.8,.16,.14,'#e0a512');M.box(-5.35,1.9,.5,.03,.6,.03,'#999999');M.box(-5.35,1.35,.5,.7,.55,.55,'#4c5157');M.box(-6.6,0,.5,1.4,.12,.9,'#b08410');
    // neon line
    M.box(0,3.45,z0+.06,7.2,.05,.05,'#ff5a1f',{em:3});M.box(0,4.3,z0+.06,7.2,.05,.05,'#ff5a1f',{em:3});lights.push([0,3.8,z0+.7,1.1,.36,.12,2.4]);addSign(title.toUpperCase(),0,3.88,z0+.09,0,6.6,.78,'#ffd9a0',null,1.7);
    addSign('KEINE FRAGEN. NUR DREHMOMENT.',7.94,2.5,-2,-Math.PI/2,4,.5,'#f3e6cc','#2a1d18');addSign('ÖL AUF DEM BODEN = DEIN ÖL',-7.94,2.5,-3,Math.PI/2,3.6,.45,'#14151a','#ffb21a')}
  if(kind==='show'){for(const x of [-6.6,6.6]){M.cyl(x,0,-6,.35,.5,'#2c2e33');M.geo(F('plant2'),x,.5,-6,0,1.3)}M.box(-6.4,0,3.4,1.1,1.02,3,'#8d2f22');M.box(-6.4,1.02,3.4,1.2,.05,3.1,'#efe9dd');M.geo(F('sofa'),6.8,0,2,-Math.PI/2);M.geo(F('coffeetable'),5.4,0,2,0);
    M.box(0,3.1,z0+.06,8,.06,.06,'#ffffff',{em:2.4});addSign(title.toUpperCase(),0,3.7,z0+.05,0,7,.8,'#8d2f22',null,1);for(const x of [-7.9,7.9])for(const z of [-3.5,0,3.5])M.box(x,1.6,z,.06,1.4,2,'#c5dcea',{em:1.1})}
  if(home){for(let i=0;i<slots;i++){const x=(i-(slots-1)/2)*3.7;bays.push({x,z:-1.6,yaw:.0});for(const q of [-1.85,1.85])M.box(x+q,.004,-1.6,.09,.006,5.6,P.trim);if(i%2===0||slots<3){tube(x,-1.4,4.2)}else lights.push([x,H-.5,-1.4,.3,.32,.35,3]);addSign(String(i+1),x,2.75,z0+.04,0,.9,.8,'#f2efe8',null,.8)}
    for(let i=0;i<3;i++)tube((i-1)*W/3.2,4.4,2.6,true);M.box(x0+.4,0,3.5,.6,1.9,2.2,'#5a6068');for(let k=0;k<4;k++)M.box(x0+.42,.3+k*.45,3.5,.62,.3,1.9,R.pick(['#7a2f22','#20415e','#8b7a4e']));for(let k=0;k<3;k++)M.geo(S('tires'),-x0-.8,k*.7,4.6,k);M.geo(S('gascan'),-x0-.7,0,3.3,.3);M.geo(F('bicycle')||S('bicycle'),x0+1.2,0,5.4,1.4)}
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.FrontSide});const mesh=new THREE.Mesh(M.bake(lights,P.amb),mat);const g=new THREE.Group();g.add(mesh,...tex);
  g.position.set(O.x,O.y,O.z);g.traverse(m=>{m.matrixAutoUpdate=false;m.updateMatrix()});g.updateMatrixWorld(true);
  const lim=.45;return{group:g,origin:O,W,D,H,bays,limit(c,d){ // keep the orbit camera inside the room
      const s=Math.sin(c.yaw)*Math.cos(c.pitch),k=Math.cos(c.yaw)*Math.cos(c.pitch),v=Math.sin(c.pitch);const ax=(q,p,h)=>q>1e-4?(h-p)/q:q<-1e-4?(-h-p)/q:1e9;return Math.max(1,Math.min(d,ax(s,c.x-O.x,W/2-lim),ax(k,c.z-O.z,D/2-lim),v>1e-4?(H-.35-(c.y-O.y))/v:1e9))},
    dispose(){g.removeFromParent();mesh.geometry.dispose();mat.dispose();for(const m of tex){m.geometry.dispose();m.material.map.dispose();m.material.dispose()}}}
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
