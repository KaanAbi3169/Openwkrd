// Global shading model shared by EVERY material (three's ShaderChunks are patched once, before any program compiles):
//  - fog: radial distance fog + exponential haze whose colour glows towards the sun, identical to the sky's horizon
//  - tone curve: warm filmic curve, the same for tier 0 (in material) and the post pass
//  - shadows: smooth 4/9-tap PCF and a soft fade at the border of the shadow frustum
// Custom ShaderMaterials: use fog:true + UniformsLib.fog (merged via UniformsUtils) and the normal #include <fog_*> chunks.
import * as THREE from 'three';
// Shared vectors survive UniformsUtils.clone(): every material points at the same instance, so one write updates the world.
const shared=v=>{v.clone=function(){return this};return v};
export const FOG={sun:shared(new THREE.Vector4(0,1,0,0)),      // xyz direction to the sun/moon glow, w = haze density (1/m)
  lm:shared(new THREE.Texture()),lb:shared(new THREE.Vector4(0,0,0,0)),lk:shared(new THREE.Vector3()),   // street light map of the terrain (night): texture, world xz -> uv, x = strength
  sm:null,sb:shared(new THREE.Vector4(0,0,0,0)),sk:shared(new THREE.Vector3()),   // city sun map (citysun.js): texture, world xz -> uv, x = strength of the shadow, y = strength of the street canyon
  col:shared(new THREE.Vector3())};                            // glow colour added to the fog in the sun's direction
export const FOG_GLSL=/*glsl*/`
vec3 bdLamp(vec3 t){t*=t*4.;t=mix(vec3(dot(t,vec3(.35,.5,.15))),t,.92);return t/(1.+2.4*max(t.r,max(t.g,t.b)));}   // street light map -> light, with a soft shoulder where many lamps overlap
uniform vec4 bdFogSun;uniform vec3 bdFogCol;
vec3 bdFogColor(vec3 base,vec3 dir){float s=max(dot(dir,bdFogSun.xyz),0.);float s2=s*s;float s8=s2*s2;s8*=s8;return base+bdFogCol*(s2*.22+s8*.78);}`;
export const TONE_GLSL=/*glsl*/`
vec3 bdTone(vec3 c){c=max(c,vec3(0.));c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.84);c*=mix(vec3(.985,1.01,.985),vec3(1.03,1.,.94),smoothstep(0.,.7,l));return clamp(c,0.,1.);}`;
FOG.rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
FOG.sm=shared(FOG.rt.texture);FOG.sm.isRenderTargetTexture=false;   // otherwise cloneUniforms drops it
Object.defineProperty(FOG.sm,'version',{get:()=>0,set(){}});   // and it must never be uploaded like a picture: that makes the storage immutable and the sweep cannot draw into it
let done=false;
export function patchShading(){
  if(done)return;done=true;const C=THREE.ShaderChunk;
  const rep=(k,a,b)=>{if(!C[k].includes(a)){console.error('[shading] three chunk changed: '+k);return}C[k]=C[k].replace(a,b)};
  C.fog_pars_vertex=`#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogW;\n#endif\n`;
  C.fog_vertex=`#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogW=mvPosition.xyz*mat3(viewMatrix);\n#endif\n`;   // v*M = transpose(M)*v : view -> world rotation
  C.fog_pars_fragment=`#ifdef USE_FOG\nuniform vec3 fogColor;uniform sampler2D bdLm;uniform vec4 bdLb;uniform vec3 bdLk;uniform sampler2D bdSm;uniform vec4 bdSb;uniform vec3 bdSk;varying float vFogDepth;varying vec3 vFogW;${FOG_GLSL}\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif\n`;
  // shadow of the houses over the whole city + less sky light at the bottom of a street canyon
  C.lights_fragment_begin='\nfloat bdSun=1.,bdSky=1.;\n#ifdef USE_FOG\n{vec3 sw=vFogW+cameraPosition,sn=inverseTransformDirection(normal,viewMatrix);vec2 su=(sw.xz+sn.xz*1.7-bdSb.xy)*bdSb.zw;if(su.x>0.&&su.y>0.&&su.x<1.&&su.y<1.){vec2 sh=texture2D(bdSm,su).rg;bdSun=1.-bdSk.x*smoothstep(.7,2.6,sh.r-sw.y);bdSky=1.-bdSk.y*.52*clamp((sh.g-sw.y)/(sh.g+7.),0.,1.);}}\n#endif\n'+C.lights_fragment_begin;
  rep('lights_fragment_begin','getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=bdSun;');
  C.lights_fragment_begin+='\n#if defined(RE_IndirectDiffuse)\nirradiance*=bdSky;\n#endif\n';
  // street lamps, shop windows and neon also light people, cars, trees and facades, not only the ground
  C.lights_fragment_begin+=`
#if defined(USE_FOG) && defined(RE_IndirectDiffuse) && !defined(BD_NOLAMP)
if(bdLk.x>.01){vec3 lw=vFogW+cameraPosition,ln=inverseTransformDirection(geometryNormal,viewMatrix);vec3 ll=texture2D(bdLm,(lw.xz+ln.xz*1.6-bdLb.xy)*bdLb.zw).rgb;irradiance+=bdLamp(ll)*bdLk.x*(.62+.38*ln.y)*(1.-smoothstep(7.,17.,lw.y));}
#endif
`;
  C.fog_fragment=`#ifdef USE_FOG
{float fd=length(vFogW);
#ifdef FOG_EXP2
float fogFactor=1.-exp(-fogDensity*fogDensity*fd*fd);
#else
float fogFactor=1.-(1.-smoothstep(fogNear,fogFar,fd))*exp(-fd*bdFogSun.w);
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,bdFogColor(fogColor,vFogW/max(fd,1e-3)),fogFactor);}
#endif
`;
  const add=u=>{if(u&&!u.bdFogSun){u.bdFogSun={value:FOG.sun};u.bdFogCol={value:FOG.col};u.bdLm={value:FOG.lm};u.bdLb={value:FOG.lb};u.bdLk={value:FOG.lk};u.bdSm={value:FOG.sm};u.bdSb={value:FOG.sb};u.bdSk={value:FOG.sk}}};
  add(THREE.UniformsLib.fog);for(const k in THREE.ShaderLib)if(THREE.ShaderLib[k].uniforms&&THREE.ShaderLib[k].uniforms.fogColor)add(THREE.ShaderLib[k].uniforms);
  rep('tonemapping_pars_fragment','vec3 CustomToneMapping( vec3 color ) { return color; }',TONE_GLSL+'\nvec3 CustomToneMapping(vec3 color){vec3 c=bdTone(color*toneMappingExposure);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.74)*mix(vec3(.93,1.,.97),vec3(1.045,1.005,.9),smoothstep(.04,.62,l));return .18*pow(max(c,vec3(0.))/.18,vec3(1.1));}');
  const s=C.shadowmap_pars_fragment,a=s.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'),b=s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if(a>0&&b>a)C.shadowmap_pars_fragment=s.slice(0,a)+`
 vec2 sT=1./shadowMapSize,sU=shadowCoord.xy*shadowMapSize-.5,sF=fract(sU),sB=(floor(sU)+.5)*sT;float sZ=shadowCoord.z;
 #define SC(x,y) texture2DCompare(shadowMap,sB+vec2(x,y)*sT,sZ)
 if(shadowRadius<1.5){shadow=mix(mix(SC(0.,0.),SC(1.,0.),sF.x),mix(SC(0.,1.),SC(1.,1.),sF.x),sF.y);}
 else{vec2 g=1.-sF;shadow=(g.y*(g.x*SC(-1.,-1.)+SC(0.,-1.)+sF.x*SC(1.,-1.))+(g.x*SC(-1.,0.)+SC(0.,0.)+sF.x*SC(1.,0.))+sF.y*(g.x*SC(-1.,1.)+SC(0.,1.)+sF.x*SC(1.,1.)))*.25;}
 #undef SC
 vec2 sE=abs(shadowCoord.xy*2.-1.);shadow=mix(shadow,1.,smoothstep(.82,1.,max(sE.x,sE.y)));
`+s.slice(b);else console.error('[shading] shadow chunk changed');
}
