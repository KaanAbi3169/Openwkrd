// Local reflection probe: the street around the player is drawn into a small cube map, one face per frame, so paint and glass mirror the real surroundings.
// Two cubes take turns and are cross-faded, which hides the change. People and vehicles are left out: they would smear, and vehicles read this very texture.
import * as THREE from 'three';
const KEEP=new Set(['sky','skyline','terrain','water','props','buildings','bridgeLights','world']);
/** GLSL: vec3 streetEnv(world direction, world position, lod). Needs samplerCube uLocA,uLocB; vec3 uLocPA,uLocPB; float uLocMix */
export const PROBE_GLSL=/*glsl*/`
uniform samplerCube uLocA;uniform samplerCube uLocB;uniform vec3 uLocPA;uniform vec3 uLocPB;uniform float uLocMix;uniform float uLocOn;
vec3 pDir(vec3 d,vec3 o){float l=length(o);o*=min(1.,5./max(l,.001));return normalize(d*13.+o);}
vec3 streetEnv(vec3 d,vec3 w,float lod){vec3 a=textureLod(uLocA,pDir(d,w-uLocPA),lod).rgb,b=textureLod(uLocB,pDir(d,w-uLocPB),lod).rgb;return min(mix(a,b,uLocMix),vec3(6.));}
`;
export const probeUniforms=()=>({uLocA:{value:null},uLocB:{value:null},uLocPA:{value:new THREE.Vector3()},uLocPB:{value:new THREE.Vector3()},uLocMix:{value:0},uLocOn:{value:0}});
export function createProbe(G,r){
  const mk=()=>{const rt=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});const c=new THREE.CubeCamera(.3,1500,rt);if(c.coordinateSystem!==r.coordinateSystem){c.coordinateSystem=r.coordinateSystem;c.updateCoordinateSystem()}return{rt,c,pos:new THREE.Vector3(1e6,0,0),hour:-99}};
  let P=null,to=0,face=-1,mix=0,ready=false,age=0;const at=new THREE.Vector3();
  const U=probeUniforms();
  const hidden=[];
  function shoot(p,i){const s=G.scene;for(const o of s.children)if(o.visible&&!o.isLight&&!KEEP.has(o.name)&&!(o.type==='Object3D'&&!o.children.length)){o.visible=false;hidden.push(o)}
    const W=G.buildings&&G.buildings.windows,un=W&&W.suspend();   // the window models only exist where the main camera looks
    const t=p.rt.texture,tg=r.getRenderTarget(),need=r.shadowMap.needsUpdate;t.generateMipmaps=i===5;r.shadowMap.needsUpdate=false;
    try{r.setRenderTarget(p.rt,i);r.render(s,p.c.children[i])}finally{t.generateMipmaps=true;r.setRenderTarget(tg);r.shadowMap.needsUpdate=need;for(const o of hidden)o.visible=true;hidden.length=0;if(un)un()}}
  const start=()=>{const p=P[to];p.pos.copy(at);p.hour=G.state.d.time;p.c.position.copy(at);p.c.updateMatrixWorld(true);face=0};
  return{U,reset(){ready=false;face=-1;U.uLocOn.value=0;age=0},
    /** once per frame before the main pass */
    update(dt,on){if(!on||G.studio||G.interiors&&G.interiors.current||!G.player||!G.player.pos){U.uLocOn.value=0;if(!on&&P){for(const p of P)p.rt.dispose();P=null;ready=false;face=-1}return}
      if(!P){P=[mk(),mk()];to=0;ready=false;face=-1;U.uLocA.value=P[0].rt.texture;U.uLocB.value=P[1].rt.texture}
      const v=G.player.vehicle,q=v?v.pos:G.player.pos;at.set(q.x,q.y+1.25,q.z);age+=dt;
      const goal=to?0:1;   // the cube on show is the one that is not being drawn
      if(ready){mix+=Math.sign(goal-mix)*Math.min(Math.abs(goal-mix),dt*4)}
      if(face<0){const o=P[1-to],dh=Math.abs(G.state.d.time-o.hour),far=o.pos.distanceToSquared(at);if(ready&&(far>3600||Math.min(dh,24-dh)>.6))ready=false;   // teleport or a jump in time: redraw at once
        if(!ready||mix===goal&&age>.2&&(far>9||Math.min(dh,24-dh)>.12))start()}
      if(face>=0){const n=ready?1:6;for(let k=0;k<n&&face<6;k++)shoot(P[to],face++);if(face>5){face=-1;age=0;(to?U.uLocPB:U.uLocPA).value.copy(P[to].pos);if(!ready){ready=true;mix=to}to=1-to}}
      U.uLocMix.value=mix;U.uLocOn.value=ready?1:0}}}
