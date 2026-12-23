// Lighting model of the shop sets (workshop, showroom, home garage): every fluorescent tube is an area light evaluated per pixel, scanned wall relief,
// scanned tools (assets/shop.*, read on first use), a mirror pass for the polished floor and a cube map of the room for the car paint.
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const NL=10;
const VS=/*glsl*/`
attribute vec3 aC;attribute vec4 aM;attribute float aO;varying vec3 vW,vN,vC;varying vec2 vU;flat varying vec4 vM;varying float vO;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=aC;vU=uv;vM=aM;vO=aO;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=/*glsl*/`
precision highp sampler2DArray;uniform sampler2DArray uWD;uniform sampler2D uPr,uPn,uMir;uniform samplerCube uEnv;uniform float uEnvOn,uMirOn,uPl;uniform mat4 uMirM;uniform vec3 uO,uR,uAmb;uniform vec4 uA[${NL}],uB[${NL}];uniform vec3 uC[${NL}];
varying vec3 vW,vN,vC;varying vec2 vU;flat varying vec4 vM;varying float vO;
void main(){
 if(vM.w>0.){gl_FragColor=vec4(vC*vM.w,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 return;}
 vec3 G=normalize(vN),N=G,p=vW-uO,A=vC;float gl=vM.y,me=vM.z;vec3 V=normalize(cameraPosition-vW),q=abs(G);
 if(vM.x>9.5){vec4 c=texture2D(uPr,vU);vec3 n=texture2D(uPn,vU).rgb;A*=c.rgb;gl=c.a;me=n.b;n.xy=n.xy*2.-1.;
  vec3 a=dFdx(vW),b=dFdy(vW);vec2 s=dFdx(vU),t=dFdy(vU);vec3 T=cross(b,G)*s.x+cross(G,a)*t.x,B=cross(b,G)*s.y+cross(G,a)*t.y;float m=max(dot(T,T),dot(B,B));if(m>0.)N=normalize(G+(T*n.x-B*n.y)*inversesqrt(m));}
 #ifdef WD
 else if(vM.x>-.5){vec3 T,B;vec2 u;if(q.y>.5){T=vec3(1,0,0);B=vec3(0,0,1);u=p.xz;}else if(q.x>.5){T=vec3(0,0,1);B=vec3(0,1,0);u=p.zy;}else{T=vec3(1,0,0);B=vec3(0,1,0);u=p.xy;}
  float rep=vM.x<2.5?2.2:2.6;vec4 d=texture(uWD,vec3(u/rep+.13,vM.x));float l=d.r*d.r*4.,g=texture(uWD,vec3(u/rep*.23+.37,vM.x)).r;g=g*g*4.;
  float k=q.y>.5?.55:.8;A*=mix(1.,l,k)*mix(1.,clamp(g,.45,1.5),.5);gl=clamp(gl*mix(1.12,.72,clamp(g*.75,0.,1.)),0.,1.);vec2 n=d.ba*2.-1.;N=normalize(G+(T*n.x+B*n.y)*(q.y>.5?.18:.7));}
 #endif
 float r=clamp(1.-gl,.06,1.),a2=r*r,nv=max(dot(N,V),.03);vec3 F0=mix(vec3(.04),A,me),R=reflect(-V,N),D=vec3(0.),S=vec3(0.);
 // what a corner cannot see of the room
 vec3 e=uR-abs(vec3(p.x,0.,p.z));float ao=vO;ao*=1.-.5*exp(-max(e.x,0.)*2.4)*(1.-q.x);ao*=1.-.5*exp(-max(e.z,0.)*2.4)*(1.-q.z);ao*=(1.-.5*exp(-max(p.y,0.)*3.)*(1.-q.y))*(1.-.35*exp(-max(uR.y-p.y,0.)*2.)*(1.-q.y));
 bool fl=uMirOn>.5&&G.y>.9&&abs(p.y-uPl)<.075;
 for(int i=0;i<${NL};i++){if(uA[i].w<=0.)break;vec3 L0=uA[i].xyz-vW,L1=uB[i].xyz-vW;float l0=length(L0),l1=length(L1),nl=.5*(dot(N,L0)/l0+dot(N,L1)/l1);float w=uB[i].w;
  nl=(nl+w)/(1.+w);if(nl>0.)D+=uC[i]*(2.*nl/(l0*l1+dot(L0,L1)+2.));
  if(!fl){vec3 Ld=L1-L0;float RL=dot(R,Ld),t=clamp((dot(R,L0)*RL-dot(L0,Ld))/max(dot(Ld,Ld)-RL*RL,1e-3),0.,1.);vec3 c=L0+Ld*t,cr=dot(c,R)*R-c;c+=cr*clamp(uA[i].w/max(length(cr),1e-3),0.,1.);float dl=length(c);vec3 L=c/dl,H=normalize(L+V);
   float a=clamp(a2+uA[i].w/(2.*dl),0.,1.),nh=max(dot(N,H),0.),n0=max(dot(N,L),0.),aa=a*a,dd=nh*nh*(aa-1.)+1.,vis=.25/mix(nv*n0,1.,.5+.5*r*.5);S+=uC[i]*(aa/(3.1416*dd*dd))*(a2*a2/max(aa,1e-5))*vis*n0*(F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.))/max(dl*.35,.4);}}
 S=min(S,vec3(5.));if(!fl&&G.y>.9&&p.y<uPl+.09)S*=.3;   // floor without mirror: nothing hides the lamps, so hold their glare back
 D+=uAmb*(.72+.28*N.y);vec3 F=F0+(max(vec3(gl),F0)-F0)*pow(1.-nv,5.),E=vec3(0.);
 if(fl){vec4 m=uMirM*vec4(vW,1.);E=textureLod(uMir,m.xy/m.w*.5+.5+N.xz*.06,r*5.5).rgb;}else if(uEnvOn>.5)E=textureLod(uEnv,R,r*6.).rgb*mix(.8,1.,gl)*(G.y>.9&&p.y<uPl+.09?.22:1.);
 vec3 c=A*(1.-me)*D*ao+S*mix(1.,ao,.6)+E*F*mix(ao,1.,.3);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
let shop=null;
/** scanned tools; resolves to {geo:{name}, col, nor} or null when the files cannot be read */
export function loadShop(G){return shop||(shop=(async()=>{const A=G.assets,img=(f,srgb)=>new THREE.TextureLoader().loadAsync(A.base+f).then(t=>{t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=4;return t});
  const [g,col,nor]=await Promise.all([new GLTFLoader().loadAsync(A.base+'shop.glb'),img('shop.webp',true),img('shop_n.webp',false)]),geo={};g.scene.traverse(o=>{if(o.isMesh)geo[o.name]=o.geometry});return loadShop.done={geo,col,nor}})().catch(e=>{console.warn('[studio] tools',e);shop=null;return null}))}
loadShop.done=null;
let grey=null;const dot=()=>grey||(grey=(()=>{const t=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);t.needsUpdate=true;return t})());
let cubeRT=null,cubeCam=null;
/** @param o {origin,W,H,D,amb,lights:[{a,b,c,r,w}],plane} */
export function createStudio(G,o){
  const r=G.render.r,tier=G.render.quality?.tier??1,wd=tier>0&&G.buildings?.material?.userData.U.uWDet.value||null,v4=()=>Array.from({length:NL},()=>new THREE.Vector4());
  const U={uWD:{value:wd},uPr:{value:dot()},uPn:{value:dot()},uMir:{value:dot()},uMirOn:{value:0},uPl:{value:o.plane||0},uMirM:{value:new THREE.Matrix4()},uEnv:{value:null},uEnvOn:{value:0},uO:{value:new THREE.Vector3(o.origin.x,o.origin.y,o.origin.z)},uR:{value:new THREE.Vector3(o.W/2,o.H,o.D/2)},uAmb:{value:new THREE.Vector3(...o.amb)},uA:{value:v4()},uB:{value:v4()},uC:{value:Array.from({length:NL},()=>new THREE.Vector3())}};
  o.lights.slice(0,NL).forEach((l,i)=>{U.uA.value[i].set(l.a[0]+o.origin.x,l.a[1],l.a[2]+o.origin.z,l.r||.05);U.uB.value[i].set(l.b[0]+o.origin.x,l.b[1],l.b[2]+o.origin.z,l.w??.12);U.uC.value[i].set(...l.c)});
  const mat=new THREE.ShaderMaterial({name:'studio',vertexShader:VS,fragmentShader:FS,uniforms:U,defines:wd?{WD:1}:{}});
  const V=G.vehicles.view.U,mc=new THREE.PerspectiveCamera(),mv=new THREE.Vector3(),mz=new THREE.Vector3(),sz=new THREE.Vector2(),X=new THREE.Vector3(),Y=new THREE.Vector3();let rt=null,age=99,dead=false;const hid=[];
  const hide=f=>{for(const c of G.scene.children)if(c.visible&&!c.isLight&&f(c)){c.visible=false;hid.push(c)}},show=()=>{for(const c of hid)c.visible=true;hid.length=0};
  const quiet=f=>{const tg=r.getRenderTarget(),n=r.shadowMap.needsUpdate;r.shadowMap.needsUpdate=false;try{f()}finally{r.setRenderTarget(tg);r.shadowMap.needsUpdate=n;show()}};
  const back=()=>{age=99};G.canvas.addEventListener('webglcontextrestored',back);
  function env(){if(!cubeRT){cubeRT=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});cubeCam=new THREE.CubeCamera(.05,60,cubeRT)}
    U.uEnvOn.value=0;U.uMirOn.value=0;U.uEnv.value=null;cubeCam.position.set(o.origin.x+(o.eye||0),o.origin.y+1,o.origin.z);cubeCam.updateMatrixWorld(true);quiet(()=>{hide(c=>c!==S.group);cubeCam.update(r,G.scene)});U.uEnv.value=cubeRT.texture;U.uEnvOn.value=1}
  const S={mat,U,group:null,dirty(){age=99},
    /** right before the main pass, camera final */
    before(cam){if(dead)return;const hdr=G.render.hdr;if(age>9){age=0;env()}
      V.uEnv.value=cubeRT.texture;V.uEnvOn.value=2;V.uLocOn.value=0;U.uMirOn.value=0;if(!hdr||tier<1)return;
      r.getDrawingBufferSize(sz);const k=tier>2?.6:.45,w=Math.max(64,sz.x*k|0),h=Math.max(64,sz.y*k|0);if(!rt||rt.width!==w||rt.height!==h){rt?.dispose();rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,samples:0})}
      const pl=o.origin.y+(o.plane||0);cam.updateMatrixWorld();mv.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(mz);Y.setFromMatrixColumn(cam.matrixWorld,1);mv.y=2*pl-mv.y;mz.y*=-1;Y.y*=-1;
      mc.position.copy(mv);mc.up.copy(Y);mc.lookAt(X.copy(mv).add(mz));mc.near=cam.near;mc.far=cam.far;mc.updateMatrixWorld();
      // same picture frame as the real camera, mirrored left/right by the handedness of the reflection
      mc.projectionMatrix.copy(cam.projectionMatrix);mc.projectionMatrix.elements[8]*=-1;mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();U.uMirM.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
      U.uMir.value=dot();quiet(()=>{hide(c=>c.position.x<5000);r.setRenderTarget(rt);r.clear();r.render(G.scene,mc)});U.uMir.value=rt.texture;U.uMirOn.value=1},
    dispose(){if(dead)return;dead=true;G.canvas.removeEventListener('webglcontextrestored',back);if(G.studio===S)G.studio=null;V.uEnvOn.value=0;V.uEnv.value=null;rt?.dispose();mat.dispose()}};
  const use=k=>{if(dead||!k)return false;U.uPr.value=k.col;U.uPn.value=k.nor;age=99;return true};use(loadShop.done);S.use=use;G.studio=S;return S}
