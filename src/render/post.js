// The post chain: HDR scene target -> tiny bloom pyramid -> ONE fullscreen composite (FXAA, bloom, tone curve, grade, vignette, hurt/flash, dither, sRGB).
import * as THREE from 'three';
import {TONE_GLSL} from './shading.js';
const VS=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const GRADES={ // sat, contrast, vignette, tint rgb, gain
  normal:{sat:.93,con:1.08,vig:.24,tint:[1,1,1]},
  wasted:{sat:.06,con:1.07,vig:.5,tint:[1.02,.93,.9]},
  busted:{sat:.25,con:1.05,vig:.45,tint:[.86,.95,1.14]},
  title:{sat:1.12,con:1.06,vig:.55,tint:[1.05,.97,.95]},
  menu:{sat:.7,con:.95,vig:.6,tint:[.72,.72,.76]},
  flashback:{sat:.35,con:.95,vig:.6,tint:[1.12,1,.8]},
  scope:{sat:.9,con:1.08,vig:.9,tint:[.95,1.03,.97]},
  photo:{sat:1.2,con:1.05,vig:.35,tint:[1.03,1,.97]}};
export function createPost(r){
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const mesh=new THREE.Mesh(geo);mesh.frustumCulled=false;const sc=new THREE.Scene();sc.add(mesh);sc.matrixAutoUpdate=false;
  const mat=(fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o});
  const px=()=>({value:new THREE.Vector2()});
  const bright=mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
vec4 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;float su=c.r+c.g+c.b;if(!(su>=0.&&su<1e5))c=vec3(0.);c=min(c,vec3(14.));float m=max(c.r,max(c.g,c.b));float k=clamp(m-th+.35,0.,.7);k=max(k*k*.72,m-th)/max(m,1e-3);c*=k;return vec4(c,1.)/(1.+max(c.r,max(c.g,c.b))*.35);}
void main(){vec4 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));gl_FragColor=vec4(a.rgb/a.a,1.);}`,{t:{value:null},px:px(),th:{value:1}});
  const down=mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px).rgb;gl_FragColor=vec4(c*.125,1.);}`,{t:{value:null},px:px()});
  const up=mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb;c=c*.5+texture2D(t,vUv+px*vec2(-.7,-.7)).rgb+texture2D(t,vUv+px*vec2(.7,-.7)).rgb+texture2D(t,vUv+px*vec2(-.7,.7)).rgb+texture2D(t,vUv+px*vec2(.7,.7)).rgb;gl_FragColor=vec4(c/6.*k,1.);}`,{t:{value:null},px:px(),k:{value:.85}},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,transparent:true});

  /* ---- screen space: ambient occlusion + contact shadows, light shafts, reflections on wet ground (half / quarter resolution, from the depth buffer) ---- */
  // ign = 4x4 Bayer cell: the 4x4 blur cancels it exactly
  const DP=`varying vec2 vUv;uniform sampler2D d;uniform vec4 pj;uniform vec2 px;
float lz(float z){return pj.x/(pj.y-z);}                     // distance along the view axis from a depth value
vec3 vp(vec2 uv,float z){return vec3((uv*2.-1.)*pj.zw*z,-z);}
// Depth is point sampled: always look at a texel centre and rebuild the position there. A half resolution pixel centre lies exactly on the edge
// between two depth rows; without the snap, rounding picks either one and flat ground gets dark bands.
vec2 sn(vec2 uv){return(floor(uv/px+.25)+.5)*px;}
float ign(vec2 p){vec2 q=mod(floor(p),4.);vec2 a=mod(q,2.),b=floor(q*.5);return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;}`;
  const pj=new THREE.Vector4(),dU={value:null},pU={value:pj};
  const ao=mat(DP+`uniform vec3 sunV;uniform float cs;
void main(){vec2 u0=sn(vUv);float z=lz(texture2D(d,u0).r);if(z>90.){gl_FragColor=vec4(1.,z,1.,1.);return;}vec3 P=vp(u0,z);
 vec2 ex=vec2(px.x,0.),ey=vec2(0.,px.y);float l=lz(texture2D(d,u0-ex).r),r=lz(texture2D(d,u0+ex).r),b=lz(texture2D(d,u0-ey).r),t=lz(texture2D(d,u0+ey).r);
 vec3 dx=abs(l-z)<abs(r-z)?P-vp(u0-ex,l):vp(u0+ex,r)-P,dy=abs(b-z)<abs(t-z)?P-vp(u0-ey,b):vp(u0+ey,t)-P;vec3 N=normalize(cross(dx,dy));
 float n=ign(gl_FragCoord.xy),R=.9,sr=min(R/(z*pj.w)*.5,.16),o=0.;vec2 as=vec2(pj.w/pj.z,1.);
 for(int i=0;i<TAPS;i++){float k=(float(i)+n)/float(TAPS),a=6.2831853*(k*3.+n);vec2 uv=sn(u0+vec2(cos(a),sin(a))*as*sr*(.06+k*k*.94));vec3 v=vp(uv,lz(texture2D(d,uv).r))-P;float q=dot(v,v);o+=max(0.,dot(v,N)-.012-z*.0016)/(q+.02)*max(0.,1.-q/(R*R));}
 float A=clamp(1.-o*.95/float(TAPS)*1.7,.22,1.);A=mix(A,1.,smoothstep(45.,90.,z));
 // contact shadow: only something that rises above the receiver's own plane may block the sun
 float S=1.;if(cs>.01&&z<28.){float len=.05+z*.022;vec3 st=sunV*len/7.;vec3 q=P+N*(.012+z*.002)+st*n;for(int i=0;i<7;i++){q+=st;vec2 uv=sn(q.xy/(-q.z*pj.zw)*.5+.5);float zz=lz(texture2D(d,uv).r),df=-q.z-zz;if(df>.008+z*.0012&&df<.12+z*.02&&dot(vp(uv,zz)-P,N)>.01+z*.0015){S=0.;break;}}S=mix(1.,S,cs*step(.05,dot(N,sunV))*(1.-smoothstep(18.,28.,z)));}
 gl_FragColor=vec4(A,z,S,1.);}`,{d:dU,pj:pU,px:px(),sunV:{value:new THREE.Vector3()},cs:{value:1}},{defines:{TAPS:10}});
  const blur=mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec4 c=texture2D(t,vUv);vec2 s=c.rb;float w=1.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec4 q=texture2D(t,vUv+vec2(float(x),float(y))*px);float k=max(0.,1.-abs(q.g-c.g)/(.06+c.g*.035));s+=q.rb*k;w+=k;}s/=w;gl_FragColor=vec4(s.x,c.g,s.y,1.);}`,{t:{value:null},px:px()});
  const rays=mat(DP+`uniform vec3 sun;
void main(){vec2 st=(sun.xy-vUv);float n=ign(gl_FragCoord.xy);st*=min(1.,.75/max(length(st),1e-3))/14.;vec2 u=vUv+st*n;float s=0.,w=1.,W=0.;for(int i=0;i<14;i++){float sky=step(.99995,texture2D(d,clamp(u,.001,.999)).r);s+=sky*w;W+=w;w*=.95;u+=st;}
 float a=length((vUv-sun.xy)*vec2(pj.z/pj.w,1.));gl_FragColor=vec4(vec3(s/W)*exp(-a*a*2.6)*sun.z,1.);}`,{d:dU,pj:pU,px:px(),sun:{value:new THREE.Vector3()}});
  // four bilinear taps = the mean of 4x4 texels, one whole Bayer cell: the pattern of the shafts cancels out. Left alone it shows as blotches on dark clothes
  const cell=mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=(texture2D(t,vUv+px*vec2(-.5,-.5))+texture2D(t,vUv+px*vec2(1.5,-.5))+texture2D(t,vUv+px*vec2(-.5,1.5))+texture2D(t,vUv+px*vec2(1.5,1.5)))*.25;}`,{t:{value:null},px:px()});
  // reflection of what is on screen in wet ground: the ground writes its reflectivity as 1-alpha
  const ssr=mat(DP+`uniform sampler2D t;uniform vec3 upV;uniform float tm;
void main(){vec4 c0=texture2D(t,vUv);float k=1.-c0.a;gl_FragColor=vec4(0.);if(k<.02)return;vec2 u0=sn(vUv);float z=lz(texture2D(d,u0).r);if(z>120.)return;vec3 P=vp(u0,z),V=normalize(P);float n=ign(gl_FragCoord.xy);
 vec3 N=normalize(upV+vec3(n-.5,0.,ign(gl_FragCoord.yx+7.)-.5)*mix(.05,.012,k));vec3 R=reflect(V,N);float len=.25+z*.03;vec3 q=P+N*.03;vec2 hit=vec2(-1.);float f=0.;
 for(int i=0;i<18;i++){q+=R*len*(i==0?.4+n*.6:1.);len*=1.24;if(q.z>-.2)break;vec2 uv=q.xy/(-q.z*pj.zw)*.5+.5;if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.)break;float zz=lz(texture2D(d,uv).r),df=-q.z-zz;
  if(df>0.){if(df<len*1.6+.3){vec3 a=q-R*len/1.24,b=q;for(int j=0;j<4;j++){vec3 m=(a+b)*.5;vec2 mu=m.xy/(-m.z*pj.zw)*.5+.5;if(-m.z>lz(texture2D(d,mu).r))b=m;else a=m;}hit=b.xy/(-b.z*pj.zw)*.5+.5;vec2 e=min(hit,1.-hit);f=smoothstep(0.,.08,e.x)*smoothstep(0.,.1,e.y);}break;}}
 if(f>0.){vec3 c=min(texture2D(t,hit).rgb,vec3(6.));gl_FragColor=vec4(c*f*k,f*k);}}`,{d:dU,pj:pU,px:px(),t:{value:null},upV:{value:new THREE.Vector3(0,1,0)},tm:{value:0}});
  const U={aoT:{value:null},ray:{value:null},rf:{value:null},rayC:{value:new THREE.Vector3()},aoK:{value:1},b:{value:null},t:{value:null},px:px(),exposure:{value:1},bloom:{value:.5},sat:{value:1},con:{value:1},vig:{value:.26},tint:{value:new THREE.Vector3(1,1,1)},flash:{value:new THREE.Vector4()},hurt:{value:0},asp:{value:1},seed:{value:0}};
  const FS=`varying vec2 vUv;uniform sampler2D t,b;
#ifdef SS
uniform sampler2D aoT,ray,rf;uniform vec3 rayC;uniform float aoK;
#endif
uniform vec2 px;uniform float exposure,bloom,sat,con,vig,hurt,asp,seed;uniform vec3 tint;uniform vec4 flash;
${TONE_GLSL}
float lu(vec3 c){float l=dot(c,vec3(.299,.587,.114))*exposure;return sqrt(l/(1.+l));}
#ifdef FXAA
vec3 aa(vec2 uv){vec3 m=texture2D(t,uv).rgb;float nw=lu(texture2D(t,uv+vec2(-.75,-.75)*px).rgb),ne=lu(texture2D(t,uv+vec2(.75,-.75)*px).rgb),sw=lu(texture2D(t,uv+vec2(-.75,.75)*px).rgb),se=lu(texture2D(t,uv+vec2(.75,.75)*px).rgb),c=lu(m);
 float lo=min(c,min(min(nw,ne),min(sw,se))),hi=max(c,max(max(nw,ne),max(sw,se)));if(hi-lo<max(.035,hi*.11))return m;
 vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float q=max((nw+ne+sw+se)*.03,.0078),k=1./(min(abs(d.x),abs(d.y))+q);d=clamp(d*k,-6.,6.)*px;
 vec3 A=.5*(texture2D(t,uv-d*.1667).rgb+texture2D(t,uv+d*.1667).rgb),B=A*.5+.25*(texture2D(t,uv-d*.5).rgb+texture2D(t,uv+d*.5).rgb);float l=lu(B);return l<lo||l>hi?A:B;}
#endif
void main(){
#ifdef FXAA
 vec3 c=aa(vUv);
#else
 vec3 c=texture2D(t,vUv).rgb;
#endif

#ifdef SS
 {vec4 a=texture2D(aoT,vUv);float l=dot(c,vec3(.3,.59,.11))*exposure;float o=mix(1.,a.r,aoK*(1.-.55*smoothstep(.5,2.5,l)));c*=mix(vec3(o),vec3(1.),.18*c/(c+.3))*mix(1.,a.b,.42);
 #ifdef SSR
 vec4 q=texture2D(rf,vUv);q+=texture2D(rf,vUv+px*vec2(2.,1.))+texture2D(rf,vUv-px*vec2(2.,1.))+texture2D(rf,vUv+px*vec2(-1.,2.))+texture2D(rf,vUv+px*vec2(1.,-2.));q*=.2;c=c*(1.-q.a)+q.rgb;
 #endif
 c+=texture2D(ray,vUv).rgb*rayC;}
#endif
 c+=texture2D(b,vUv).rgb*bloom;vec2 q=(vUv-.5)*vec2(mix(1.,asp,.35),1.);float r2=dot(q,q);
 float su=c.r+c.g+c.b;if(!(su>=0.&&su<1e5))c=vec3(.02); /* one invalid pixel must never reach the screen */
 c*=exposure*(1.-vig*smoothstep(.12,.75,r2)*1.25);c=bdTone(c);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat)*tint*mix(vec3(.93,1.,.97),vec3(1.045,1.005,.9),smoothstep(.04,.62,l));c=.18*pow(max(c,vec3(0.))/.18,vec3(con));
 float e=smoothstep(.1,.6,r2)*hurt;c=mix(c,vec3(.42,.012,.006),e);c=mix(c,flash.rgb,flash.a);
 c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c));
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+seed))-.5)/255.;gl_FragColor=vec4(c,1.);}`;
  const comps={},compM=k=>comps[k]||(comps[k]=mat(FS,U,{defines:{...(k&1&&{FXAA:1}),...(k&2&&{SS:1}),...(k&4&&{SSR:1})}}));
  let ss=0,okd=false,aA=null,aB=null,rR=null,rS=null,sR=null;const pr=new THREE.Vector3(),vr=new THREE.Vector3();
  let rt=null,lv=[],W=0,H=0,S=0;
  const half=r.capabilities.isWebGL2&&(r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float'))?THREE.HalfFloatType:THREE.UnsignedByteType;
  const mk=(w,h,o)=>{const x=new THREE.WebGLRenderTarget(w,h,{type:half,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});return x};
  const free=()=>{if(rt&&rt.depthTexture)rt.depthTexture.dispose();for(const x of [aA,aB,rR,rS,sR])x&&x.dispose();aA=aB=rR=rS=sR=null;rt&&rt.dispose();lv.forEach(x=>x.dispose());rt=null;lv=[]};
  const pass=(m,to)=>{mesh.material=m;r.setRenderTarget(to);r.render(sc,cam)};
  const dbg={cs:1,ss:1,ry:1};   // qa/road-shot.mjs switches single effects off
  return{U,dbg,hdr:half===THREE.HalfFloatType,get target(){return rt},free,
    size(w,h,msaa,bl,fx=0){w=Math.max(16,w|0);h=Math.max(16,h|0);if(rt&&w===W&&h===H&&S===msaa&&lv.length===bl&&ss===fx)return;ss=fx;W=w;H=h;S=msaa;free();rt=mk(w,h,{depthBuffer:true,samples:msaa});if(fx){const dt=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);dt.minFilter=dt.magFilter=THREE.NearestFilter;rt.depthTexture=dt;const A=w>>1,B=h>>1;aA=mk(A,B);aB=mk(A,B);rR=mk(w>>2,h>>2);rS=mk(w>>2,h>>2);sR=mk(A,B);ao.defines.TAPS=fx>1?16:9;ao.needsUpdate=true}let a=w/4,b=h/4;for(let i=0;i<bl;i++){lv.push(mk(Math.max(4,a|0),Math.max(4,b|0)));a/=2;b/=2}U.asp.value=w/h},
    render(fxaa,threshold,env){const ac=r.autoClear;r.autoClear=false;let k=fxaa?1:0;
      if(ss&&env&&dbg.ss){const c=env.cam,n=c.near,f=c.far;pj.set(n*f/(f-n),f/(f-n),Math.tan(c.fov*Math.PI/360)*c.aspect,Math.tan(c.fov*Math.PI/360));dU.value=rt.depthTexture;k|=2;
        vr.copy(env.dir).transformDirection(c.matrixWorldInverse);ao.uniforms.px.value.set(1/W,1/H);ao.uniforms.sunV.value.copy(vr);ao.uniforms.cs.value=env.sun*dbg.cs;pass(ao,aA);blur.uniforms.t.value=aA.texture;blur.uniforms.px.value.set(1/aA.width,1/aA.height);pass(blur,aB);U.aoT.value=aB.texture;
        const ahead=-vr.z;pr.set(-vr.x/vr.z/pj.z*.5+.5,-vr.y/vr.z/pj.w*.5+.5,ahead>0?Math.min(1,ahead*2.2)*env.rays*dbg.ry:0);if(ahead<=.02)pr.z=0;U.rayC.value.set(env.col.r,env.col.g,env.col.b).multiplyScalar(pr.z>0?.42:0);if(pr.z>0){rays.uniforms.sun.value.copy(pr).setZ(1);U.rayC.value.multiplyScalar(pr.z)}else rays.uniforms.sun.value.set(.5,.5,0);pass(rays,rR);cell.uniforms.t.value=rR.texture;cell.uniforms.px.value.set(1/rR.width,1/rR.height);pass(cell,rS);U.ray.value=rS.texture;
        if(env.wet>.02){k|=4;ssr.uniforms.t.value=rt.texture;ssr.uniforms.upV.value.set(0,1,0).transformDirection(c.matrixWorldInverse);pass(ssr,sR);U.rf.value=sR.texture}}
      if(ss&&env&&!okd){okd=true;const gl=r.getContext(),bad=m=>{const q=r.properties.get(m).currentProgram;return q&&!gl.getProgramParameter(q.program,gl.LINK_STATUS)};if([ao,blur,rays,cell].some(bad)){console.warn('[post] screen-space effects off');ss=0;k&=1}}   // a driver that rejects a shader must not leave a black screen
      bright.uniforms.t.value=rt.texture;bright.uniforms.px.value.set(1/W,1/H);bright.uniforms.th.value=threshold;pass(bright,lv[0]);
      for(let i=1;i<lv.length;i++){down.uniforms.t.value=lv[i-1].texture;down.uniforms.px.value.set(1/lv[i-1].width,1/lv[i-1].height);pass(down,lv[i])}
      for(let i=lv.length-1;i>0;i--){up.uniforms.t.value=lv[i].texture;up.uniforms.px.value.set(1/lv[i].width,1/lv[i].height);pass(up,lv[i-1])}
      U.t.value=rt.texture;U.b.value=lv[0].texture;U.px.value.set(1/W,1/H);U.seed.value=(U.seed.value+.61803)%1;pass(compM(k),null);r.autoClear=ac}}}
