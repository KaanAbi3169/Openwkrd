// The post chain: HDR scene target -> tiny bloom pyramid -> ONE fullscreen composite (FXAA, bloom, tone curve, grade, vignette, hurt/flash, dither, sRGB).
import * as THREE from 'three';
import {TONE_GLSL} from './shading.js';
const VS=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const GRADES={ // sat, contrast, vignette, tint rgb, gain
  normal:{sat:.96,con:1.05,vig:.28,tint:[1,1,1]},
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
  const U={t:{value:null},b:{value:null},px:px(),exposure:{value:1},bloom:{value:.5},sat:{value:1},con:{value:1},vig:{value:.26},tint:{value:new THREE.Vector3(1,1,1)},flash:{value:new THREE.Vector4()},hurt:{value:0},asp:{value:1},seed:{value:0}};
  const FS=`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float exposure,bloom,sat,con,vig,hurt,asp,seed;uniform vec3 tint;uniform vec4 flash;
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
 c+=texture2D(b,vUv).rgb*bloom;vec2 q=(vUv-.5)*vec2(mix(1.,asp,.35),1.);float r2=dot(q,q);
 float su=c.r+c.g+c.b;if(!(su>=0.&&su<1e5))c=vec3(.02); /* one invalid pixel must never reach the screen */
 c*=exposure*(1.-vig*smoothstep(.12,.75,r2)*1.25);c=bdTone(c);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat)*tint;c=mix(vec3(.18),c,con);
 float e=smoothstep(.1,.6,r2)*hurt;c=mix(c,vec3(.42,.012,.006),e);c=mix(c,flash.rgb,flash.a);
 c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c));
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+seed))-.5)/255.;gl_FragColor=vec4(c,1.);}`;
  const comp=mat(FS,U),compAA=mat(FS,U,{defines:{FXAA:1}});
  let rt=null,lv=[],W=0,H=0,S=0;
  const half=r.capabilities.isWebGL2&&(r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float'))?THREE.HalfFloatType:THREE.UnsignedByteType;
  const mk=(w,h,o)=>{const x=new THREE.WebGLRenderTarget(w,h,{type:half,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});return x};
  const free=()=>{rt&&rt.dispose();lv.forEach(x=>x.dispose());rt=null;lv=[]};
  const pass=(m,to)=>{mesh.material=m;r.setRenderTarget(to);r.render(sc,cam)};
  return{U,hdr:half===THREE.HalfFloatType,get target(){return rt},free,
    size(w,h,msaa,bl){w=Math.max(16,w|0);h=Math.max(16,h|0);if(rt&&w===W&&h===H&&S===msaa&&lv.length===bl)return;W=w;H=h;S=msaa;free();rt=mk(w,h,{depthBuffer:true,samples:msaa});let a=w/4,b=h/4;for(let i=0;i<bl;i++){lv.push(mk(Math.max(4,a|0),Math.max(4,b|0)));a/=2;b/=2}U.asp.value=w/h},
    render(fxaa,threshold){const ac=r.autoClear;r.autoClear=false;
      bright.uniforms.t.value=rt.texture;bright.uniforms.px.value.set(1/W,1/H);bright.uniforms.th.value=threshold;pass(bright,lv[0]);
      for(let i=1;i<lv.length;i++){down.uniforms.t.value=lv[i-1].texture;down.uniforms.px.value.set(1/lv[i-1].width,1/lv[i-1].height);pass(down,lv[i])}
      for(let i=lv.length-1;i>0;i--){up.uniforms.t.value=lv[i].texture;up.uniforms.px.value.set(1/lv[i].width,1/lv[i].height);pass(up,lv[i-1])}
      U.t.value=rt.texture;U.b.value=lv[0].texture;U.px.value.set(1/W,1/H);U.seed.value=(U.seed.value+.61803)%1;pass(fxaa?compAA:comp,null);r.autoClear=ac}}}
