// Materials for props: solid vertex-colour props, wind-swept alpha-tested vegetation, atlas quads (signs/graffiti/boards), lamp glow, signal lenses, water jets.
import * as THREE from 'three';
export function materials(G){
  const U=(G.sky&&G.sky.uniforms)||{},own=(k,v)=>U[k]||(U===0?0:{value:v});
  const u={night:own('uNight',0),lamp:U.uLamp||own('uNight',0),wet:own('uWet',0),time:own('uTime',0),sig:{value:0},far:{value:300}};
  const A=G.assets,tex=n=>{const t=A.tex(n);if(t){t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping}return t};
  const hook=(m,key,f)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{pNight:u.night,pLamp:u.lamp,pWet:u.wet,pTime:u.time});f(s)};m.customProgramCacheKey=()=>'props-'+key;return m};
  // colour stored premultiplied (linear) -> divide by alpha so that mips have no dark fringe
  const MAP='vec4 tx=texture2D(map,vMapUv);tx.rgb/=max(tx.a,.05);diffuseColor*=tx;';
  const solid=hook(new THREE.MeshLambertMaterial({vertexColors:true}),'solid',s=>{
    s.vertexShader='attribute float aE;varying float vE;varying float vUp;varying vec4 vGr;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=aE;vUp=normal.y;vGr=vec4(position,0.);\n#ifdef USE_INSTANCING\nvGr.w=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.73)*37.;\n#endif');
    s.fragmentShader=`uniform float pLamp,pWet;varying float vE;varying float vUp;varying vec4 vGr;
float gh(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(gh(i),gh(i+e.yxx),f.x),mix(gh(i+e.xyx),gh(i+e.yyx),f.x),f.y),mix(mix(gh(i+e.xxy),gh(i+e.yxy),f.x),mix(gh(i+e.xyy),gh(i+e.yyy),f.x),f.y),f.z);}
`+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float ro=step(vE,-.5),ve=max(vE,0.);vec3 q=vGr.xyz+vGr.w;float bl=gn(q*4.3),fi=gn(q*31.),run=gn(q*mix(vec3(17.,1.7,17.),vec3(.9,5.2,.9),ro));if(ro>.5){float cr=abs(gn(q*vec3(1.7,.55,1.7)+run*.6)-.5);diffuseColor.rgb*=mix(.66,1.2,run*.5+bl*.2+gn(q*11.)*.3)*(1.-.45*smoothstep(.035,.0,cr));}   // rock: beds, grain, cracks (aE = -1)\ndiffuseColor.rgb*=mix(mix(.62,1.05,run*.45+bl*.4+fi*.15+.12),1.,max(ve,ro));float ru=smoothstep(.66,.8,bl*.7+fi*.3)*(1.-ve)*(1.-ro);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.062,.03)*(.6+.8*fi),ru*.55);}   // painted things in the street are dirty, streaked and chipped\ndiffuseColor.rgb*=1.-.3*pWet*smoothstep(-.2,.9,vUp);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*max(vE,0.)*pLamp*2.6;')});
  // scanned props: atlas with gloss in alpha + normal atlas; uv.x < 0 = plain vertex colour (hand-built parts merged in)
  const scan=hook(new THREE.MeshLambertMaterial({vertexColors:true,map:tex('scan'),normalMap:A.tex('scan_n',{srgb:false}),normalScale:new THREE.Vector2(1,1)}),'scan',s=>{Object.assign(s.uniforms,{pEnv:own('uEnv',null),pFog:own('uFogColor',new THREE.Color())});
    s.vertexShader='attribute float aE;varying float vE,vUp;varying vec3 vWq,vWm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=aE;vUp=normal.y;{mat4 im=modelMatrix;\n#ifdef USE_INSTANCING\nim=im*instanceMatrix;\n#endif\nvWq=(im*vec4(position,1.)).xyz;vWm=mat3(im)*normal;}');
    s.fragmentShader='uniform float pLamp,pWet,pNight;uniform samplerCube pEnv;varying float vE,vUp;varying vec3 vWq,vWm;float gGl;\n'+s.fragmentShader
     .replace('#include <map_fragment>','{vec4 t=texture2D(map,vMapUv);float pl=step(vMapUv.x,-.0001);diffuseColor.rgb*=mix(t.rgb,vec3(1.),pl);gGl=mix(t.a,.42,pl);}')
     .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.-.3*pWet*smoothstep(-.2,.9,vUp);gGl=mix(gGl,max(gGl,.8),pWet*smoothstep(-.2,.9,vUp));')
     .replace('#include <normal_fragment_maps>','if(vMapUv.x>0.){\n#include <normal_fragment_maps>\n}')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vE*pLamp*2.6;')
     .replace('#include <opaque_fragment>','{vec3 V=normalize(cameraPosition-vWq),N=inverseTransformDirection(normal,viewMatrix),R=reflect(-V,N);float f=.04+.5*pow(1.-max(dot(N,V),0.),5.);vec3 e=textureLod(pEnv,R,(1.-gGl)*6.).rgb;outgoingLight+=e*f*gGl*gGl*2.6*smoothstep(-.6,.3,R.y);\n#if NUM_DIR_LIGHTS>0\nvec3 H=normalize(directionalLights[0].direction+normalize(vViewPosition));float p=exp2(gGl*8.+1.);outgoingLight+=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.03))*pow(max(dot(normal,H),0.),p)*(p+2.)*.012*gGl;\n#endif\n}\n#include <opaque_fragment>')});
  const vegM=(name,key)=>hook(new THREE.MeshLambertMaterial({map:tex(name),alphaTest:.4,side:THREE.DoubleSide}),key,s=>{
    s.vertexShader='attribute vec4 _ao;varying vec3 vAo;uniform float pTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.31+ip.z*.23;float rn=fract(sin(ip.x*12.9+ip.z*78.2)*43758.5);
      float sw=(sin(pTime*1.35+ph)+.45*sin(pTime*3.1+ph*2.+position.x*1.7+position.y))*_ao.a;transformed.x+=sw*.11;transformed.z+=sw*.07;
      vAo=_ao.rgb*1.275*mix(vec3(.84,.86,.8),vec3(1.14,1.06,.92),rn);`);
    s.fragmentShader=(key==='veg2'?'#define VT 1.35':'#define VT 1.')+'\nvarying vec3 vAo;\n'+s.fragmentShader.replace('#include <map_fragment>',MAP+'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.8)*vAo*VT;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')});
  // far trees: upright camera-facing cards. aRect = atlas rect, aBias = (width, height, brightness, -)
  // the sample stays inside its atlas cell at every mip level, otherwise the neighbour shows as a thin line above the tree
  const CARD='vec2 cPx=min(fwidth(vMapUv)*1.1+.0004,vR.zw*.3);vec2 cUv=clamp(vMapUv,vR.xy+cPx,vR.xy+vR.zw-cPx);'+MAP.replaceAll('vMapUv','cUv');
  const impM=(name,key)=>hook(new THREE.MeshLambertMaterial({map:tex(name),alphaTest:.35}),key,s=>{
    s.vertexShader='attribute vec4 aRect;varying float vB;varying vec4 vR;\n'+s.vertexShader.replace('#include <uv_vertex>','vMapUv=aRect.xy+vec2(uv.x,1.-uv.y)*aRect.zw;vR=aRect;').replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>',`
      vec3 ip=instanceMatrix[3].xyz;vec2 dv=normalize(cameraPosition.xz-ip.xz);float iw=length(instanceMatrix[0].xyz),ih=instanceMatrix[1].y;vec3 wp=vec3(dv.y*position.x*iw,position.y*ih,-dv.x*position.x*iw);
      vec3 transformed=vec3(wp.x*instanceMatrix[0].x+wp.z*instanceMatrix[0].z,0.,wp.x*instanceMatrix[2].x+wp.z*instanceMatrix[2].z)/(iw*iw);transformed.y=position.y;
      float rn=fract(sin(ip.x*12.9+ip.z*78.2)*43758.5);vB=mix(.84,1.12,rn);`);
    s.fragmentShader=(key==='imp2'?'#define VT 1.35':'#define VT 1.')+'\nvarying float vB;varying vec4 vR;\n'+s.fragmentShader.replace('#include <map_fragment>',CARD+'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.8)*vB*VT;')});
  // atlas quads. aRect as above, aGlow: night glow (0 = none; <0 = LED flicker)
  const quad=(name,key)=>hook(new THREE.MeshLambertMaterial({map:tex(name),transparent:true,alphaTest:.06,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),key,s=>{
    s.vertexShader='attribute vec4 aRect;attribute float aGlow;varying float vG;varying vec2 vQ;\n'+s.vertexShader.replace('#include <uv_vertex>','vMapUv=aRect.xy+vec2(uv.x,1.-uv.y)*aRect.zw;vG=aGlow;vQ=uv;');
    s.fragmentShader='uniform float pLamp,pTime;varying float vG;varying vec2 vQ;\n'+s.fragmentShader.replace('#include <map_fragment>',MAP+'float bk=gl_FrontFacing?1.:0.;diffuseColor.rgb=mix(vec3(.17,.175,.18),diffuseColor.rgb,bk);')
     .replace('#include <emissivemap_fragment>','float led=vG<0.?(1.+.18*sin(vQ.y*420.))*(.9+.1*sin(pTime*9.)):1.;totalEmissiveRadiance+=diffuseColor.rgb*abs(vG)*bk*(vG<0.?max(pLamp,.45):pLamp)*led;')});
  const Fx={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false};
  const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  // aG = (height above ground, slope x, slope z, pool radius), aC = colour + flicker phase (0 = steady)
  const glow=new THREE.ShaderMaterial({...Fx,uniforms:{pLamp:u.lamp,pTime:u.time,pFar:u.far,pWet:u.wet},side:THREE.DoubleSide,
    vertexShader:`attribute vec3 aP;attribute vec4 aG,aC;uniform float pLamp,pTime,pFar;varying vec3 vP;varying vec4 vC;varying vec2 vW;
     void main(){vW=vec2(aP.y,1.);vec3 h=instanceMatrix[3].xyz;vec3 w=h;vec3 toC=cameraPosition-h;float d=length(toC);vec2 q=aP.yz;float fl=aC.w>0.?step(.32,fract(sin(floor(pTime*9.+aC.w*7.)*12.98)*4375.5))*step(.2,fract(pTime*.13+aC.w)):1.;
      float k=pLamp*fl;float fade=1.-smoothstep(pFar*.62,pFar*.98,d);
      if(aP.x<.5){vec3 f=toC/d,r=normalize(cross(vec3(0.,1.,0.),f)),v=cross(f,r);w+=(r*q.x+v*q.y)*(.75+d*.006)*(aG.x>20.?5.:1.)+f*.25;}
      else if(aP.x<1.5){float R=abs(aG.w);w=vec3(h.x+q.x*R,h.y-aG.x+.06+(aG.y*q.x+aG.z*q.y)*R+d*.0008,h.z+q.y*R);k*=step(0.,aG.w)*(1.-smoothstep(70.,130.,d));}
      else{vec2 n=normalize(vec2(toC.z,-toC.x)+1e-4);float t=q.y*.5+.5;float wd=mix(abs(aG.w)*.42,.12,t);vW=vec2(q.x*wd,wd);w=vec3(h.x+n.x*q.x*wd,h.y-aG.x*(1.-t),h.z+n.y*q.x*wd);k*=(1.-smoothstep(30.,75.,d))*smoothstep(3.,9.,d);}
      vP=aP;vC=vec4(aC.rgb,k*fade);gl_Position=k*fade<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 vP;varying vec4 vC;varying vec2 vW;uniform float pWet;
     void main(){float a;if(vP.x<.5){float r=length(vP.yz);a=pow(max(0.,1.-r),2.6)*1.5+smoothstep(.2,.05,r)*2.;}else if(vP.x<1.5){float r=length(vP.yz);a=pow(max(0.,1.-r),1.7)*(.42+.3*pWet);}else{float t=vP.z*.5+.5;a=pow(max(0.,1.-abs(vW.x/vW.y)),1.6)*t*t*.075;}
      gl_FragColor=vec4(vC.rgb*a*vC.a,1.);`+OUT});
  // aS = (node phase offset, axis 0 x / 1 z)
  const lens=new THREE.ShaderMaterial({...Fx,uniforms:{pSig:u.sig,pLamp:u.lamp,pFar:u.far},side:THREE.DoubleSide,
    vertexShader:`attribute vec4 aP;attribute vec2 aS;uniform float pSig,pLamp,pFar;varying vec3 vP;varying vec4 vC;
     void main(){float p=mod(pSig+aS.x+(aS.y>.5?12.:0.),24.);float on=p<9.?2.:p<11.?1.:0.;float k=abs(aP.x-on)<.5?1.:0.;vec4 w=instanceMatrix*vec4(position,1.);float d=distance(w.xyz,cameraPosition);
      float face=dot(normalize(cameraPosition-w.xyz),normalize(instanceMatrix[2].xyz));k*=step(0.,face);
      vP=aP.yzw;vC=vec4(aP.x<.5?vec3(1.,.07,.04):aP.x<1.5?vec3(1.,.62,.05):vec3(.08,1.,.35),k*(1.-smoothstep(pFar*.7,pFar,d)));if(aP.w>.5)vC.a*=.25+.55*pLamp;gl_Position=k<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 vP;varying vec4 vC;void main(){float r=length(vP.xy);float a=vP.z>.5?pow(max(0.,1.-r),2.4):(1.-smoothstep(.85,1.,r))*3.;gl_FragColor=vec4(vC.rgb*a*vC.a,1.);`+OUT});
  const jet=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{pTime:u.time,pNight:u.night},
    vertexShader:`varying vec2 vUv;varying float vD;void main(){vUv=uv;vec4 w=instanceMatrix*vec4(position,1.);vD=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec2 vUv;varying float vD;uniform float pTime,pNight;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
     void main(){float x=fract(vUv.x),l=floor(vUv.x);vec2 g=vec2(floor(x*5.)+l*9.,floor(vUv.y*22.-pTime*26.));float n=h(g)*.6+h(floor(g*.5))*.4;float e=smoothstep(0.,.3,x)*smoothstep(1.,.7,x);float a=e*(.25+.6*step(.38,n))*(1.-vUv.y*.55)*(1.-smoothstep(120.,170.,vD));gl_FragColor=vec4(vec3(.72,.86,.92)*mix(1.,.3,pNight),a*.62);`+OUT});
  return{u,solid,scan,veg:vegM('nature','veg'),veg2:vegM('trees','veg2'),imp:impM('nature','imp'),imp2:impM('trees','imp2'),signs:quad('signs','quad'),boards:quad('billboards','quad'),glow,lens,jet};
}
