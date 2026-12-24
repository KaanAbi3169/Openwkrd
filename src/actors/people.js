// Realistic people: geometry + photo textures of real-looking sources, all on one skeleton and cut into H head, T top, L legs, F feet, so everything mixes.
// Built by tools/build-people.mjs. A person is "cast": 'eric' (one source) or 'work/gang2/justman/gang2' (H/T/L/F).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MAINOF} from './clothing.js';
const REG='HTLF',NOTEX=255,clamp=(x,a,b)=>x<a?a:x>b?b:x,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/** scanned real people: kept as they are (no new skin tone, no hair dye), unarmed civilians only */
const SCANS=new Set(['eric','nathan','manuel','carla','claudia','sophia']);
const OWNHAT=new Set(['gang1','gang2','swat']),OWNVEST=new Set(['cop','swat']);
/** player wardrobe: garment value -> source */
const TOP={casual:'joe',farmer:'work',worker:'work',hoodie:'gang2',beach:'gang1',punk:'justman',adventurer:'justman',suit:'biz',swat:'swat',soldier:'swat',dress:'leather'};
const LEG={casual:'nathan',farmer:'work',worker:'work',hoodie:'gang2',beach:'joe',punk:'nathan',adventurer:'swat',suit:'biz',swat:'swat',soldier:'swat',dress:'leather'};
const FOOT={casual:'joe',farmer:'work',worker:'work',hoodie:'gang2',beach:'gang1',punk:'cop',adventurer:'swat',suit:'biz',swat:'swat',soldier:'swat',dress:'leather'};
const FTOP={...TOP,casual:'joe',suit:'justman',punk:'leather',adventurer:'justman'},FLEG={...LEG,casual:'justman',suit:'biz',punk:'justman',adventurer:'joe'},FFOOT={...FOOT,casual:'gang2',suit:'leather',punk:'leather',adventurer:'justman'};
/** hair cut per head value for heads with a paintable scalp */
const CUT={casual:'crop',suit:'cards',hoodie:'buzz',beach:'long',punk:'mohawk',adventurer:'wild',worker:'bald',farmer:'bald'};

export function createPeople(G){
  const meta=G.assets.meta.people.people,ids=Object.keys(meta),pack=G.assets.packs.people,bits=new Map(),heads=new Map(),api={morph:{value:null}};let reload=null;
  for(const id of ids)meta[id].id=id;
  /* guests: story people with heads of their own. Files are read when one appears; SLOT texture layers are shared, the one not seen for longest gives way */
  const SLOT=4,gm=G.assets.meta.people.guests||{},gids=Object.keys(gm),guest={},layers=new Float32Array(16);let tex=null,TS=0;api.layers={value:layers};api.onGuest=null;
  for(const id of gids){meta[id]=gm[id];meta[id].id=id;guest[id]={id,i:gids.indexOf(id),state:0,slot:-1,img:null,used:0}}
  const image=src=>new Promise((ok,no)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>ok(im);im.onerror=()=>no(Error(src));im.src=src});
  function call(g){g.state=1;(async()=>{const f=G.assets.base+'head_'+g.id,[buf,im]=await Promise.all([G.assets._buf('head_'+g.id+'.glb'),image(f+'.webp')]);const gl=await new GLTFLoader().parseAsync(buf,'');gl.scene.traverse(o=>{if(o.isMesh)pack[o.name]=o.geometry});g.img=im;g.state=2;for(const lo of [true,false])bit(g.id,'H',lo);api.onGuest&&api.onGuest(g.id)})().catch(e=>{g.state=0;g.wait=performance.now()+8000;console.warn('[people] head '+g.id,e)})}
  /** a model with this head is drawn: make sure its texture has a layer */
  function seen(id){const g=guest[id];if(!g||g.state!==2)return;g.used=performance.now();if(g.slot>=0)return;const gl=G.render&&G.render.r;if(!gl||!tex)return;const p=gl.properties.get(tex);if(!p.__webglTexture)return;
    const busy=Object.values(guest).filter(q=>q.slot>=0);let s=0;while(busy.some(q=>q.slot===s))s++;if(s>=SLOT){const o=busy.sort((a,b)=>a.used-b.used)[0];if(o.used>g.used-250)return;s=o.slot;o.slot=-1}
    const c=document.createElement('canvas');c.width=c.height=TS;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(g.img,0,0,TS,TS);const d=x.getImageData(0,0,TS,TS).data,k=gl.getContext();
    gl.state.activeTexture(k.TEXTURE0);gl.state.bindTexture(k.TEXTURE_2D_ARRAY,p.__webglTexture);k.pixelStorei(k.UNPACK_FLIP_Y_WEBGL,false);k.pixelStorei(k.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);k.pixelStorei(k.UNPACK_ALIGNMENT,4);k.texSubImage3D(k.TEXTURE_2D_ARRAY,0,0,0,ids.length+s,TS,TS,1,k.RGBA,k.UNSIGNED_BYTE,new Uint8Array(d.buffer));k.generateMipmap(k.TEXTURE_2D_ARRAY);gl.state.unbindTexture();g.slot=s;layers[g.i]=ids.length+s}
  /** all textures in one array: a person stays one draw call however mixed the outfit is */
  function texture(size){TS=size;const n=ids.length+(gids.length?SLOT:0),c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';
    const fill=(d,i,img)=>{x.clearRect(0,0,size,size);x.drawImage(img,0,0,size,size);d.set(x.getImageData(0,0,size,size).data,i*size*size*4)};const d=new Uint8Array(size*size*4*n);ids.forEach((id,i)=>{const t=G.assets.textures['people_'+id];if(t)fill(d,i,t.image);delete G.assets.textures['people_'+id]});
    const t=tex=new THREE.DataArrayTexture(d,size,size,n);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    // the copy in main memory is dropped after the upload and read again from the files when the browser throws the graphics context away
    const free=()=>{t.onUpdate=null;setTimeout(()=>{t.image.data=null},0)};t.onUpdate=free;reload=async keep=>{const d=new Uint8Array(size*size*4*n).fill(150);t.image.data=d;await Promise.all(ids.map((id,i)=>new Promise(ok=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{fill(d,i,im);ok()};im.onerror=ok;im.src=G.assets.base+'people_'+id+'.webp'})));t.image.data=d;t.onUpdate=keep?null:free;for(const g of Object.values(guest))g.slot=-1;t.needsUpdate=true};
    if(G.canvas)G.canvas.addEventListener('webglcontextlost',()=>reload());return t}
  /** canonical typed arrays of one region: nor is 4 wide, the 4th byte is hair (+) or beard (-) paint */
  function bit(id,r,lo){const k=id+'_'+r+(lo?'_lo':'');let p=bits.get(k);if(p!==undefined)return p;const g=pack[k];if(!g){if(!guest[id])bits.set(k,null);return null}   // a guest's file may still be on its way
    const A=g.attributes,P=A.position,N=A._nm,U=A.uv,S=A._slot,I=A.skinIndex,W=A.skinWeight,n=P.count,skin=({H:0,T:2,L:3,F:4})[r];p={n,lay:guest[id]?100+guest[id].i:ids.indexOf(id),pos:new Float32Array(n*3),nor:new Int8Array(n*4),uv:new Uint16Array(n*2),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n),idx:Uint16Array.from(g.index.array)};
    for(let i=0;i<n;i++){p.pos[i*3]=P.getX(i)*2;p.pos[i*3+1]=P.getY(i)*2;p.pos[i*3+2]=P.getZ(i)*2;p.uv[i*2]=Math.round(U.getX(i)*65535);p.uv[i*2+1]=Math.round(U.getY(i)*65535);const s=S.getX(i);p.slot[i]=s===0?skin:s;for(let q=0;q<4;q++){p.nor[i*4+q]=Math.round(N.getComponent(i,q)*127);p.si[i*4+q]=I.getComponent(i,q);p.sw[i*4+q]=Math.round(W.getComponent(i,q)*255)}}
    if(A._m0)addMorph(p,A);
    if(id==='justman'&&r==='T')for(let i=0;i<n;i++){const y=p.pos[i*3+1],h=lo?1.12:1.04;if(y<h&&Math.abs(p.pos[i*3])<.3){p.pos[i*3+1]=y-(lo?.09:.05)*sst(h,h-.07,y)}} // the jacket reaches over every waistband
    if(r==='T'&&!lo)scraps(p);if(!lo&&r!=='H')patch(p);if(r==='H'&&A._m0)for(let i=0;i<n;i++){const u=p.uv[i*2]/65535,v=p.uv[i*2+1]/65535;if(p.slot[i]===0&&u>.75&&u<.92&&v>.8)p.uv[i*2+1]=(1.6-v)*65535} // the skin patch of the neck ends at .81, below it the picture is black
    if(id==='work'&&r==='T')for(let i=0;i<n;i++)if(p.slot[i]===9&&p.pos[i*3+1]>1.18)for(let q=0;q<3;q++)p.pos[i*3+q]+=p.nor[i*4+q]/127*.008; // the braces lie on the shirt, not in it
    g.dispose();delete pack[k];bits.set(k,p);return p}
  /** closes small holes: triangles that got lost when the garment was reduced */
  function patch(p){const P=p.pos,I=p.idx,E=new Map(),key=i=>Math.round(P[i*3]*2500)+','+Math.round(P[i*3+1]*2500)+','+Math.round(P[i*3+2]*2500);for(let t=0;t<I.length;t+=3)for(let e=0;e<3;e++){const a=I[t+e],b=I[t+(e+1)%3],x=key(a),y=key(b);if(x===y)continue;const back=E.get(y+'|'+x);if(back&&back.length)back.pop();else{const k=x+'|'+y;(E.get(k)||E.set(k,[]).get(k)).push([a,b,x,y])}}
    const from=new Map();for(const l of E.values())for(const e of l)(from.get(e[2])||from.set(e[2],[]).get(e[2])).push(e);const used=new Set(),add=[];
    for(const l of from.values())for(const e of l){if(used.has(e))continue;const loop=[e];let q=e;while(loop.length<7&&q[3]!==e[2]){const n=(from.get(q[3])||[]).filter(c=>!used.has(c)&&!loop.includes(c));if(n.length!==1)break;loop.push(q=n[0])}
      if(q[3]!==e[2]||loop.length<3||loop.length>6)continue;loop.forEach(c=>used.add(c));for(let i=1;i<loop.length-1;i++)add.push(loop[0][0],loop[i+1][0],loop[i][0])}
    p.holes=add.length/3;if(add.length)p.idx=Uint16Array.from([...I,...add])}
  /** drops loose crumbs of skin that float on a garment (left over from separating skin and cloth) */
  function scraps(p){const P=p.pos,I=p.idx,par=[],at=new Map(),nr=i=>{const k=Math.round(P[i*3]*2500)+','+Math.round(P[i*3+1]*2500)+','+Math.round(P[i*3+2]*2500);let v=at.get(k);if(v===undefined){at.set(k,v=par.length);par.push(v)}return v},root=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a};
    for(let t=0;t<I.length;t+=3){const a=root(nr(I[t]));par[root(nr(I[t+1]))]=a;par[root(nr(I[t+2]))]=a}const N=new Map(),R=[];for(let t=0;t<I.length;t+=3){const a=root(nr(I[t]));R.push(a);N.set(a,(N.get(a)||0)+1)}
    const out=[];R.forEach((a,k)=>{if(p.slot[I[k*3]]===2&&N.get(a)<8)return;out.push(I[k*3],I[k*3+1],I[k*3+2])});if(out.length<I.length)p.idx=Uint16Array.from(out)}
  /* face targets: one small texture for all heads, 11 texels per vertex; index 0 = no targets */
  const names=Object.keys(G.assets.meta.people.morph||{}),scale=names.map(n=>G.assets.meta.people.morph[n]);let mTex=null,mN=1;
  function addMorph(p,A){const w=2046,at=mN,old=mTex&&mTex.image.data;mN+=p.n;const h=Math.ceil(mN*11/w),d=new Int8Array(w*4*h);if(old)d.set(old);for(let k=0;k<11;k++){const q=A['_m'+k];for(let i=0;i<p.n;i++)for(let c=0;c<4;c++)d[((at+i)*11+k)*4+c]=Math.round(q.getComponent(i,c)*127)}
    if(mTex)mTex.dispose();mTex=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.ByteType);mTex.internalFormat='RGBA8_SNORM';mTex.needsUpdate=true;api.morph.value=mTex;p.mid=Float32Array.from({length:p.n},(_,i)=>at+i)}
  const has=id=>!!meta[id];
  /** {H,T,L,F} of a look */
  function cast(l){if(l._c)return l._c;const f=l.sex==='f';let c;if(l.who){const a=l.who.split('/'),g=guest[a[0]];if(g&&g.state!==2){if(!g.state&&!(g.wait>performance.now()))call(g);a[0]=f?'leather':'work'}c={H:a[0],T:a[1]||a[0],L:a[2]||a[1]||a[0],F:a[3]||a[2]||a[1]||a[0]}}
    else c={H:l.Head==='swat'?'swat':f?'leather':'mika',T:(f?FTOP:TOP)[l.Body]||'joe',L:(f?FLEG:LEG)[l.Legs]||'nathan',F:(f?FFOOT:FOOT)[l.Feet]||'joe'};
    for(const r of REG)if(!has(c[r]))c[r]='joe';Object.defineProperty(l,'_c',{value:c,configurable:true,writable:true});return c}
  const own=id=>id==='joe'||!!(meta[id]&&meta[id].own);
  const cutOf=(l,id)=>guest[id]?l.cut||'cards':own(id)?({worker:'buzz',farmer:'buzz',swat:'buzz'})[l.Head]||CUT[l.Head]||'cards':id==='work'?l.cut||CUT[l.Head]||'bald':'';
  const headKey=(l,lo)=>{const c=cast(l);return[c.H,c.T===c.H?1:0,c.T==='joe'?1:0,cutOf(l,c.H),l.sex==='m'&&(own(c.H)||c.H==='work')&&!l.Mask&&l.Beard||'',l.Hat&&l.Hat!=='headphones'?1:0,l.Mask||'',lo?1:0].join()};
  /** top under an own head: that head brings its neck, the neck of the garment's source goes */
  function top(id,lo,h){const q=bit(id,'T',lo);if(!q||!meta[h].own||id==='gang1')return q;const k='neck'+id+lo;let o=heads.get(k);if(o)return o;const I=q.idx,out=[];for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],P=q.pos;if(q.slot[a]===1||q.slot[a]===2&&Math.min(P[a*3+1],P[b*3+1],P[c*3+1])>(id==='joe'?1.455:1.44)&&Math.abs(P[a*3])<.135)continue;out.push(a,b,c)}o={...q,idx:Uint16Array.from(out)};heads.set(k,o);return o}
  /** how far from the neck axis the cloth of a garment starts: 32 directions, 1 cm steps from y=1.30; a head of its own stays inside it */
  const CN=32,CH=30,CZ=.018;function collar(id,lo,skin){const k='collar'+id+(lo?1:0)+(skin?'s':'');let c=heads.get(k);if(c)return c;c=new Float32Array(CN*CH).fill(9);heads.set(k,c);const q=bit(id,'T',lo);if(!q)return c;const I=q.idx,P=q.pos;
    for(let t=0;t<I.length;t+=3){const s=q.slot[I[t]];if(s<6&&s!==0&&!(skin&&s===2))continue;const [a,b,d]=[I[t]*3,I[t+1]*3,I[t+2]*3];if(Math.max(P[a+1],P[b+1],P[d+1])<1.3||Math.min(Math.abs(P[a]),Math.abs(P[b]),Math.abs(P[d]))>.2)continue;
      for(let i=0;i<=5;i++)for(let j=0;j<=5-i;j++){const u=i/5,v=j/5,w=1-u-v,x=P[a]*w+P[b]*u+P[d]*v,y=P[a+1]*w+P[b+1]*u+P[d+1]*v,z=P[a+2]*w+P[b+2]*u+P[d+2]*v-CZ,r=Math.hypot(x,z),h=Math.floor((y-1.3)*100);if(h<0||h>=CH||r<.045)continue;const n=(Math.floor((Math.atan2(x,z)/6.28319+1)*CN)%CN)*CH+h;if(r<c[n])c[n]=r}}
    for(let n=0;n<CN;n++)for(let h=1;h<CH;h++)c[n*CH+h]=Math.min(c[n*CH+h],c[n*CH+h-1]+.010);return c}
  /** head with hair cut, beard, room for a hat, ski mask or neckerchief */
  function head(l,lo){const k=headKey(l,lo);let h=heads.get(k);if(h)return h;const c=cast(l),id=c.H,q=bit(id,'H',lo);if(!q)return null;const m=meta[id].head,eye=m.eye,zc=(m.z0+m.z1)/2,cut=cutOf(l,id),beard=l.sex==='m'&&!l.Mask&&l.Beard,hat=l.Hat&&l.Hat!=='headphones'||l.Mask==='ski',o={...q,pos:q.pos.slice(),nor:q.nor.slice(),slot:q.slot.slice()},P=o.pos,N=o.nor;
    const cloth=meta[id].own&&c.T!=='gang1'?collar(c.T,lo):null,bust=c.T!==id&&c.T!=='gang1'?cloth?0:c.T==='biz'||c.T==='work'?.42:.26:0;
    for(let i=0;i<q.n;i++){const a=i*3,b=i*4,x=q.pos[a],y=q.pos[a+1],z=q.pos[a+2];let w=N[b+3],h=0;
      if(w>0){const ax=Math.abs(x);if(cut==='bald')w=0;else if(cut==='buzz'){w*=.72;h=.0015}else if(cut==='crop')h=meta[id].own?.001:.009;else if(cut==='wild'&&meta[id].own)h=.001;else if(cut==='wild')h=.017+.006*Math.sin(x*190+z*90)*Math.sin(z*150-x*60);else if(cut==='cards'||cut==='long')h=.001;else if(cut==='mohawk'){const e=Math.max(0,1-(ax/.03)**2);if(e<=0)w*=meta[id].own?.7:.45;h=(meta[id].own?.03*sst(eye+.05,eye+.085,y):.052)*e**.6}if(hat&&y>eye+.035)h=Math.min(h,.002);h*=w/127}
      else if(w<0){const ax=Math.abs(x);if(!beard)w=0;else if(beard==='stubble')w*=.5;else if(beard==='goatee'){w*=1-sst(.022,.045,ax);h=meta[id].own?.002:.004}else{h=meta[id].own?.004:.009}h*=-w/127}
      N[b+3]=w;if(h){P[a]+=N[b]/127*h;P[a+1]+=N[b+1]/127*h;P[a+2]+=N[b+2]/127*h}
      if(q.slot[i]===1&&meta[id].own&&(cut==='wild'||cut==='mohawk')){const u=Math.max(0,y-eye-.045);P[a]=x*(cut==='wild'?1.05:1);P[a+1]=y+u*(cut==='wild'?.22:.42)}
      if(q.slot[i]===1&&cut==='long'){P[a]=x*1.07;P[a+1]=eye+.03+(y-eye-.03)*(y<eye+.03?1.35:1.05);P[a+2]=zc+(z-zc)*1.06}
      if(bust&&y<1.545){const t=1-sst(1.42,1.545,y),f=1-bust*t;P[a]*=f;P[a+2]=.0+(P[a+2])*f-.012*t}
      if(cloth&&y<1.545&&y>1.2&&q.slot[i]!==1&&(y<1.5||P[a+2]<.075)){const dz=P[a+2]-CZ,r=Math.hypot(P[a],dz),e=(Math.atan2(P[a],dz)/6.28319+1)*CN,h=Math.max(0,Math.min(CH-1,Math.floor((y-1.3)*100)));let R=9;for(let n=-1;n<2;n++)R=Math.min(R,cloth[((Math.floor(e)+n)%CN)*CH+h],h?cloth[((Math.floor(e)+n)%CN)*CH+h-1]:9);R-=.006;if(r>R){const f=Math.max(.03,R)/r;P[a]*=f;P[a+2]=CZ+dz*f}}}
    const I=q.idx,out=[],cards=own(id)?cut==='cards'||cut==='long'||meta[id].own&&(cut==='crop'||cut==='wild'||cut==='mohawk'):true;for(let t=0;t<I.length;t+=3){if(q.slot[I[t]]===1){if(!cards)continue;if(hat&&meta[id].alpha&&(P[I[t]*3+1]+P[I[t+1]*3+1]+P[I[t+2]*3+1])/3>eye+.045)continue;if(l.Mask==='ski')continue;if(cut==='mohawk'&&meta[id].own&&Math.abs(q.pos[I[t]*3])>.026)continue}
      if(lo&&meta[id].own&&c.T!=='joe'&&Math.max(P[I[t]*3+1],P[I[t+1]*3+1],P[I[t+2]*3+1])<(P[I[t]*3+2]<zc?1.53:1.47))continue;out.push(I[t],I[t+1],I[t+2])}
    o.idx=Uint16Array.from(out);if(!lo&&meta[id].own&&c.T!=='gang1'&&c.T!==id)bib(o,collar(c.T,lo,true));h=l.Mask?masked(o,l.Mask,eye,zc,m):o;heads.set(k,h);return h}
  /** the skin goes on below the neck, just inside the garment: no look into an empty collar */
  function bib(o,cloth){const P=o.pos,I=o.idx,K=['pos','nor','uv','si','sw','slot','mid'].filter(k=>o[k]),W={pos:3,nor:4,uv:2,si:4,sw:4,slot:1,mid:1},key=i=>Math.round(P[i*3]*2500)+','+Math.round(P[i*3+1]*2500)+','+Math.round(P[i*3+2]*2500),E=new Map();
    for(let t=0;t<I.length;t+=3){if(o.slot[I[t]]!==0||Math.min(P[I[t]*3+1],P[I[t+1]*3+1],P[I[t+2]*3+1])>1.56)continue;for(let e=0;e<3;e++){const a=I[t+e],b=I[t+(e+1)%3],x=key(a),y=key(b),k=x<y?x+'|'+y:y+'|'+x,q=E.get(k);if(q)q.n++;else E.set(k,{n:1,a,b})}}
    const rim=[...E.values()].filter(e=>e.n===1&&Math.max(P[e.a*3+1],P[e.b*3+1])<1.56);if(rim.length<12)return;const RING=[[.03,.004],[.065,.014],[.11,.03]],n0=o.n,vs=new Map();for(const e of rim)for(const v of[e.a,e.b])if(!vs.has(v))vs.set(v,vs.size);const m=vs.size,n=n0+m*RING.length;
    for(const k of K){const A=new o[k].constructor(n*W[k]);A.set(o[k]);o[k]=A}const Q=o.pos;
    for(const [v,i] of vs){const x=Q[v*3],y=Q[v*3+1],z=Q[v*3+2]-CZ,r=Math.hypot(x,z)||.01,e=(Math.atan2(x,z)/6.28319+1)*CN;RING.forEach(([d,w],j)=>{const t=n0+j*m+i,yy=y-d,h=clamp(Math.floor((yy-1.3)*100),0,CH-1);let R=9;for(let q=-1;q<2;q++)R=Math.min(R,cloth[((Math.floor(e)+q)%CN)*CH+h]);const rr=R<9?clamp(R-.007,r*.8,r+w*2.4):r+w;
        for(const k of K)for(let q=0;q<W[k];q++)o[k][t*W[k]+q]=o[k][v*W[k]+q];Q[t*3]=x/r*rr;Q[t*3+1]=yy;Q[t*3+2]=CZ+z/r*rr;const l=Math.hypot(1,.45);o.nor[t*4]=x/r/l*127;o.nor[t*4+1]=.45/l*127;o.nor[t*4+2]=z/r/l*127;o.nor[t*4+3]=0;o.uv[t*2+1]=o.uv[v*2+1];if(o.mid)o.mid[t]=0})}
    const add=[];for(const {a,b} of rim){let p=a,q=b;for(let j=0;j<RING.length;j++){const c=n0+j*m+vs.get(a),d=n0+j*m+vs.get(b);add.push(q,p,c,q,c,d);p=c;q=d}}o.n=n;o.idx=Uint16Array.from([...I,...add])}
  /** cloth over the face: polygons are cut at the eye window so the edge is clean */
  function masked(q,type,eye,zc,m){const V=[],NV=11,at=i=>[q.pos[i*3],q.pos[i*3+1],q.pos[i*3+2],q.nor[i*4],q.nor[i*4+1],q.nor[i*4+2],q.nor[i*4+3],q.uv[i*2],q.uv[i*2+1],i,q.slot[i]],mixv=(a,b,t)=>{const o=a.map((x,k)=>x+(b[k]-x)*t);const s=t<.5?a:b;o[9]=s[9];o[10]=s[10];return o};
    const cut=(P,ax,h)=>{const A=[],B=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=a[ax]-h,db=b[ax]-h;(da<0?A:B).push(a);if(da<0!==db<0){const e=mixv(a,b,da/(da-db));A.push(e);B.push(e)}}return[A,B]};
    const emit=(P,cloth)=>{for(let i=1;i<P.length-1;i++)for(const v of [P[0],P[i],P[i+1]]){const w=v.slice();if(cloth){const g=type==='ski'?.004:.007;for(let k=0;k<3;k++)w[k]+=v[3+k]/127*g;w[6]=0;w[10]=29}V.push(w)}};
    const I=q.idx;for(let t=0;t<I.length;t+=3){const P=[at(I[t]),at(I[t+1]),at(I[t+2])];const s=P[0][10];if(s!==0){emit(P,false);continue}
      if(type==='ski'){if(P.every(v=>v[1]<1.5)){emit(P,true);continue}if(P.every(v=>v[1]>eye-.05&&v[1]<eye+.07))emit(P,false);const [low,r]=cut(P,1,eye-.021),[mid,high]=cut(r,1,eye+.03),[side,win]=cut(mid,2,m.ez-.062);emit(low,true);emit(high,true);emit(side,true);if(!P.every(v=>v[1]>eye-.05&&v[1]<eye+.07))emit(win,false)}
      else{const [low,up]=cut(P,1,eye-.02),[neck,face]=cut(low,1,eye-.17),[back,f]=cut(face,2,zc-.005);emit(up,false);emit(neck,false);emit(back,false);emit(f,true)}}
    const n=V.length,o={n,lay:q.lay,pos:new Float32Array(n*3),nor:new Int8Array(n*4),uv:new Uint16Array(n*2),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n),idx:Uint16Array.from({length:n},(_,i)=>i)};V.forEach((v,i)=>{o.pos.set(v.slice(0,3),i*3);const l=Math.hypot(v[3],v[4],v[5])||1;o.nor.set([v[3]/l*127,v[4]/l*127,v[5]/l*127,v[6]],i*4);o.uv.set([v[7],v[8]],i*2);if(q.mid)(o.mid||(o.mid=new Float32Array(n)))[i]=q.mid[v[9]];const j=v[9]*4;for(let k=0;k<4;k++){o.si[i*4+k]=q.si[j+k];o.sw[i*4+k]=q.sw[j+k]}o.slot[i]=v[10]});return o}
  /** the baseball cap of one source, cut loose so that everybody can wear it */
  function cap(id,back,lo){const k='cap'+id+back+lo;let o=heads.get(k);if(o)return o;const q=bit('gang2','H',lo);const map=new Map(),idx=[];for(let t=0;t<q.idx.length;t+=3)if(q.slot[q.idx[t]]===6)for(let e=0;e<3;e++){const v=q.idx[t+e];if(!map.has(v))map.set(v,map.size);idx.push(map.get(v))}
    const n=map.size,m=meta[id].head,zc=(m.z0+m.z1)/2,w=id==='leather'?.016:id==='joe'?.011:.006;o={n,lay:q.lay,pos:new Float32Array(n*3),nor:new Int8Array(n*4),uv:new Uint16Array(n*2),si:new Uint8Array(n*4),sw:new Uint8Array(n*4),slot:new Uint8Array(n).fill(6),idx:Uint16Array.from(idx)};
    let x0=9,x1=-9,z0=9,y0=9,y1=-9;for(const v of map.keys()){const x=q.pos[v*3],y=q.pos[v*3+1],z=q.pos[v*3+2];if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(y<y0)y0=y;if(y>y1)y1=y}const cx=(x0+x1)/2,sx=(m.rx+w+.004)/((x1-x0)/2),len=.186,sz=(m.z1-m.z0+2*w+.006)/len,sy=clamp((m.top+w+.006-(m.eye+.028))/(y1-y0),.8,1.3),b=back?-1:1;
    for(const [v,i] of map){const x=(q.pos[v*3]-cx)*sx,y=m.eye+.028+(q.pos[v*3+1]-y0)*sy,z=(q.pos[v*3+2]-z0-len/2)*sz;o.pos.set([x*b,y,zc+z*b],i*3);o.nor.set([q.nor[v*4]*b,q.nor[v*4+1],q.nor[v*4+2]*b,0],i*4);o.uv.set([q.uv[v*2],q.uv[v*2+1]],i*2);o.si[i*4]=7;o.sw[i*4]=255}
    heads.set(k,o);return o}
  /** move an accessory from the reference head to this one */
  function fit(p,kind,id){const k=kind+id+p.n+(p.key||(p.key=Math.random()));let o=heads.get(k);if(o)return o;const m=meta[id].head,zc=(m.z0+m.z1)/2,eye=m.eye,loose=id==='leather'?.016:id==='joe'?.012:.007;o={...p,pos:p.pos.slice()};const q=o.pos,brow=eye+.046;
    const sx=(m.rx+loose)/.122,sz=((m.z1-m.z0)/2+loose)/.142,sy=clamp((m.top+loose+.004-brow)/.112,.72,1.25),gx=(m.rx+.004)/.108;
    for(let i=0;i<p.n;i++){const a=i*3;if(kind==='hat'){q[a]*=sx;q[a+1]=brow+(q[a+1]-1.742)*sy;q[a+2]=zc+(q[a+2]-.036)*sz}else{q[a]*=gx;q[a+1]=eye+.002+(q[a+1]-1.694)*.86;q[a+2]=zc-.02+(q[a+2]-.015)/(.163-.015)*(m.ez+.004-zc+.02)}}
    heads.set(k,o);return o}
  /* ---- colours ---- */
  const lin=new THREE.Color(),REF=new THREE.Color('#d9a077'),E=.03,lum=c=>c[0]*.3+c[1]*.55+c[2]*.15;
  /** palette texel of slot s: alpha >= 10 means "recolour": colour * (brightness + E) */
  function palette(M,o,l,gloss){const C=l.colors||{},c=cast(l),A=meta;const mul=(s,r,g,b)=>{M[o+s*4]=r;M[o+s*4+1]=g;M[o+s*4+2]=b;M[o+s*4+3]=gloss[s]};
    const dye=(s,id,hex)=>{const m=A[id].mean[s];if(!m||!hex)return;lin.set(hex);const k=1/(lum(m)+E);M[o+s*4]=lin.r*k;M[o+s*4+1]=lin.g*k;M[o+s*4+2]=lin.b*k;M[o+s*4+3]=gloss[s]+10};
    for(const s of [0,1,2,3,4,5,6,8,9,10,13,17])mul(s,1,1,1);
    let t=[1,1,1];if(!SCANS.has(c.H)&&C[0]){lin.set(C[0]);t=[clamp(lin.r/REF.r,.08,1.6),clamp(lin.g/REF.g,.08,1.6),clamp(lin.b/REF.b,.08,1.6)];mul(0,...t)}
    const h=A[c.H].skin.H;for(const [r,s] of [['T',2],['L',3],['F',4]]){const p=A[c[r]].skin[r];if(c[r]===c.H||!p||!h)mul(s,...t);else{const e=c[r]==='carla'?.35:1,u=lum(h)/lum(p);mul(s,...[0,1,2].map(k=>clamp((h[k]/p[k])**e*u**(1-e),.25,2.4)*t[k]))}} // her decollete is paler than her hands: mostly brightness is matched
    if(!SCANS.has(c.H))dye(1,c.H,C[1]);if(C[1])lin.set(C[1]);else{const m=A[c.H].mean[1]||[.02,.013,.009];lin.setRGB(m[0]*1.4,m[1]*1.4,m[2]*1.4)}mul(37,lin.r*.8,lin.g*.8,lin.b*.8);
    const x=l.sex==='f'?'f':'m',col=(p,d)=>C[MAINOF[`${x}_${p}_${l[p]}`]??d];
    const legs=col('Legs',13);if(c.T==='work'){dye(9,'work',l.Body==='farmer'?C[9]:legs);dye(8,'work',l.Body==='worker'?C[10]:C[8])}else{dye(8,c.T,l.Body==='worker'?C[8]:col('Body',8));dye(9,c.T,C[9]);dye(10,c.T,C[10])}
    dye(13,c.L,legs);if(c.F!=='leather'&&c.F!=='cop')dye(17,c.F,col('Feet',17));if(c.H!=='gang2'&&(l.Hat==='cap'||l.Hat==='capback'))dye(6,'gang2',C[24])}
  /** scanned people never carry weapons: the same outfit idea on an artist-made person */
  const armed=l=>{const c=cast(l);if(!SCANS.has(c.H))return null;const {_c,...n}=l;n.who=l.sex==='f'?(l.Body==='suit'?'leather/justman/biz/biz':'leather'):c.H==='eric'?'biz':'work/justman/justman/joe';if(l.sex!=='f'&&c.H!=='eric')n.cut='crop';n.colors={...l.colors};return n};
  return Object.assign(api,{seen,guests:gids,armed,cap,meta,ids,texture,reload:k=>reload(k),bit,top,cast,head,headKey,fit,palette,SCANS,OWNHAT,OWNVEST,NOTEX,names,scale})}

/* ---- casting of random people ---- */
const R=Math.random,pick=a=>a[R()*a.length|0],ch=p=>R()<p;
/** sets look.who; armed roles never use the scanned people */
export function castRandom(l,role,faction){const m=l.sex==='m',C=l.colors,suit=l.Body==='suit',undye=(p,...s)=>{if(ch(p))for(const k of s)delete C[k]};let w;
  const H=m?pick(['work','work','work','biz','gang2']):'leather';
  if(role==='swat')w='swat';else if(role==='cop')w=(m?pick(['cop','cop','biz','work']):'leather')+'/cop/cop/cop',[8,13,17,18].forEach(k=>delete C[k]);
  else if(role==='gang')w=suit?(m?pick(['biz','work']):'leather')+'/'+(m?'biz/biz/biz':'justman/biz/biz'):m?pick(['gang1','gang2','work','work','biz'])+'/'+pick(l.Body==='punk'?['justman']:l.Body==='hoodie'?['gang2']:['gang1','joe','gang2'])+'/'+pick(['gang2','justman','justman','biz'])+'/'+pick(['gang2','gang1','justman']):pick(['leather','leather/gang2/justman/gang2','leather/justman/biz/leather','leather/gang2/biz/gang2']);
  else if(role==='worker')w=(m?'work':'leather')+'/work/work/work';
  else if(role==='medic')w=(m?pick(['work','biz']):'leather')+'/joe/biz/justman';
  else if(role==='guard')w=suit?(m?pick(['biz','work']):'leather')+(m?'/biz/biz/biz':'/justman/biz/biz'):(m?pick(['work','biz']):'leather')+'/joe/biz/cop';
  else if(m){if(suit)w=pick(['eric','eric','biz','work/biz/biz/biz']);else if(l.Body==='farmer'||l.Body==='worker')w='work';else if(l.Body==='beach')w=H+'/gang1/'+pick(['joe','gang2'])+'/'+pick(['gang1','joe']);else if(l.Body==='hoodie')w=H+'/gang2/'+pick(['justman','nathan','gang2'])+'/gang2';else if(l.Body==='punk'||l.Body==='adventurer')w=pick([H+'/justman/justman/justman',H+'/justman/nathan/joe',H+'/justman/biz/joe']);else w=pick(['nathan','nathan','manuel','manuel','eric',H+'/joe/justman/joe',H+'/joe/joe/joe']);if(w==='eric')undye(1,8,9,13,17,18);undye(.45,8,9,10,13,17,18)}
  else{if(suit)w=pick(['carla','carla','claudia']);else if(l.Body==='dress')w=pick(['claudia','sophia','leather','carla']);else if(l.Body==='punk')w=pick(['leather','leather','leather/justman/justman/leather']);else if(l.Body==='worker'||l.Body==='farmer')w='leather/work/work/work';else w=pick(['sophia','sophia','claudia','carla','leather/joe/justman/gang2','leather/gang2/justman/gang2','leather/joe/joe/joe']);undye(.45,8,9,13,17,18)}
  l.who=w;const h=w.split('/')[0];if(h==='work'&&!l.cut)l.cut=pick(['bald','buzz','buzz','crop','crop','crop']);if(OWNHAT.has(h))delete l.Hat;if(h==='gang1'){delete l.Mask;delete l.Glasses}if(h==='swat'){delete l.Mask;delete l.Glasses}
  if(SCANS.has(h)){delete C[0];delete C[1];delete l.Beard;if(l.Mask)delete l.Mask;if((h==='sophia'||h==='carla')&&l.Hat)delete l.Hat}
  if((l.Head==='worker'||l.Head==='farmer')&&role==='worker'){l.Hat='hard';C[24]=C[4]||'#f0c21c';C[25]=C[24]}const T=w.split('/')[1]||h;if(OWNVEST.has(T)){delete l.Vest;delete l.Badge}else if(l.Body==='worker'&&!l.Vest){l.Vest='hivis';C[35]=C[9]&&l.sex==='m'?C[9]:C[8]||'#e8762a';C[36]='#e6e8e2';if(l.sex==='f')delete C[8]}
  return l}
