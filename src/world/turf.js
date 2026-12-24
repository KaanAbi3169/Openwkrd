// Grass around the camera on the open land outside the old city: one instanced mesh, cells of 4 m that wander with the camera (ring buffer, no allocations).
// Each tuft is three to five upright cards with pictures of real grass (free cells of the tree atlas, tools/trees.html). Colour comes from the same
// function as the ground below (cover.js), tufts shrink towards the edge, so nothing pops up.
import * as THREE from 'three';
import {CORE,waterLevel} from './land.js';
import {latticeHeight,clearance} from './ground.js';
import {cover,farColor,fieldAt} from './cover.js';
import {hash} from '../core/util.js';
const C=4,RAD=[0,19,30,40,52],PER=[0,24,30,32,36],CARDS=[0,3,4,4,5],TALL={farm:1,suburb:.55,waste:1.05,airfield:.75,marsh:1.5,dunes:1.1,forest:.9,coast:1.1};
function tuft(n,cell){const p=[],h=[],uv=[],ix=[];for(let i=0;i<n;i++){const a=(i+.35*hash(i,3,7))/n*Math.PI,r=.18+hash(i,2,7)*.6,o=(i+.6*hash(i,1,7))/n*6.283,x=Math.sin(o)*r,z=Math.cos(o)*r,w=.37+hash(i,4,7)*.13,t=w*(.8+hash(i,5,7)*.3),dx=Math.cos(a)*w,dz=Math.sin(a)*w,l=.08*(hash(i,6,7)-.5),c=cell[[0,1,3,0,1][i%5]].r,b=p.length/3,f=hash(i,7,7)<.5;
    p.push(x-dx,-.05,z-dz,x+dx,-.05,z+dz,x+dx+dz*l,t,z+dz-dx*l,x-dx+dz*l,t,z-dz-dx*l);h.push(0,0,1,1);const u0=c[0]+.002,u1=c[0]+c[2]-.002,v0=c[1]+.002,v1=c[1]+c[3]-.0015,a0=f?u1:u0,a1=f?u0:u1;uv.push(a0,v1,a1,v1,a1,v0,a0,v0);ix.push(b,b+1,b+2,b,b+2,b+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_,i)=>i%3===1?1:0),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aH',new THREE.Float32BufferAttribute(h,1));g.setIndex(ix);return g}
export function createTurf(G,group,blocked){const U=G.sky?.uniforms||{},cell=G.assets.meta.trees._grass,u={uC:{value:new THREE.Vector3()},uAv:{value:new THREE.Vector3(...[0,1,2].map(c=>cell.reduce((a,q)=>a+q.a[c],0)/cell.length))},pTime:U.uTime||{value:0}},tex=G.assets.tex('trees');
  const mat=new THREE.MeshLambertMaterial({map:tex,alphaTest:.36,side:THREE.DoubleSide});mat.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader='attribute float aH;uniform vec3 uC;uniform float pTime;varying float vH;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 ip=instanceMatrix[3].xyz;float gd=distance(ip.xz,uC.xy),gk=1.-smoothstep(uC.z*.6,uC.z*.97,gd),ph=ip.x*.31+ip.z*.23;
      vec3 transformed=position*vec3(1.,gk,1.);float gw=(sin(pTime*1.7+ph)+.5*sin(pTime*3.7+ph*2.3+position.x*3.))*aH*gk*.05;transformed.x+=gw;transformed.z+=gw*.6;vH=aH;if(gk<.02)transformed=vec3(0.,-3.,0.);`);
    s.fragmentShader='varying float vH;uniform vec3 uAv;\n'+s.fragmentShader.replace('#include <map_fragment>','vec4 tx=texture2D(map,vMapUv);tx.rgb/=max(tx.a,.05);vec3 gr=tx.rgb/uAv;gr=mix(vec3(dot(gr,vec3(.3,.6,.1))),gr,.55);diffuseColor.rgb*=mix(vec3(1.),clamp(gr,0.,2.2)*mix(.72,.88,vH),smoothstep(.02,.3,vH));{vec2 w=fwidth(vMapUv)*vec2(1024.,1536.);diffuseColor.a*=tx.a*(1.+.35*max(0.,log2(max(w.x,w.y))));}').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};mat.customProgramCacheKey=()=>'turf';
  let mesh=null,tier=-1,n=0,per=0,tag=null,off=[],ci=1e9,cj=1e9,at=0;const o={t:[1,1,1]},col=[0,0,0];
  function setup(){tier=Math.min(4,G.render?.quality?.drawDist>800?4:G.render?.quality?.tier??1);if(mesh){group.remove(mesh);mesh.geometry.dispose();mesh.dispose();mesh=null}const R=RAD[tier];ci=cj=1e9;if(!R)return;const k=Math.ceil(R/C);n=2*k+1;per=PER[tier];tag=new Float64Array(n*n).fill(NaN);off=[];for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++)if(Math.hypot(i,j)*C<R+C)off.push([i,j,i*i+j*j]);off.sort((a,b)=>a[2]-b[2]);
    mesh=new THREE.InstancedMesh(tuft(CARDS[tier],cell),mat,n*n*per);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*n*per*3),3);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.name='turf';mesh.visible=false;group.add(mesh);u.uC.value.z=R}
  const mod=v=>((v%n)+n)%n;
  /** returns false while the tile below is not ready */
  function fill(i,j,slot){const M=mesh.instanceMatrix.array,K=mesh.instanceColor.array,x0=i*C,z0=j*C,b0=blocked(x0+2,z0+2);if(b0===null)return false;let q=slot*per;const end=q+per;
    if(!(x0+C>CORE.x0&&x0<CORE.x1&&z0+C>CORE.z0&&z0<CORE.z1))for(let k=0;k<per;k++){const h=hash(i,j,k),x=x0+h*C,z=z0+hash(j,k,i)*C;if(blocked(x,z)===1)continue;const y=latticeHeight(x,z);if(y<waterLevel(x,z)+.7)continue;const cl=clearance(x,z);if(cl<.45)continue;const sl=Math.abs(latticeHeight(x+1.5,z)-y)+Math.abs(latticeHeight(x,z+1.5)-y);if(sl>1.5)continue;cover(x,z,y,sl/1.5,o);if(cl<1.9&&o.set!=='suburb'||fieldAt(x,z,-.5))continue;
        const w=Math.max(0,1-Math.max(0,o.r-.12,o.s*.9-.12,o.d*1.15-.2)*2.4);if(hash(k,i,j+9)>w*1.1)continue;o.f=0;farColor(o,y,col);/* f: canopy seen from afar, not here */const s=(TALL[o.set]||1)*(.75+hash(i+k,j,3)*.7)*(.55+.45*w),a=hash(i,j+k,5)*6.283,c=Math.cos(a)*s,d=Math.sin(a)*s,m=q*16,f=.85+hash(k,j,i+3)*.35;
        M[m]=c;M[m+1]=0;M[m+2]=-d;M[m+3]=0;M[m+4]=0;M[m+5]=s;M[m+6]=0;M[m+7]=0;M[m+8]=d;M[m+9]=0;M[m+10]=c;M[m+11]=0;M[m+12]=x;M[m+13]=y;M[m+14]=z;M[m+15]=1;K[q*3]=col[0]*f*1.04;K[q*3+1]=col[1]*f;K[q*3+2]=col[2]*f;q++}
    for(;q<end;q++)M.fill(0,q*16,q*16+16);mesh.instanceMatrix.addUpdateRange(slot*per*16,per*16);mesh.instanceColor.addUpdateRange(slot*per*3,per*3);return true}
  setup();G.bus.on('quality',setup);
  return{get mesh(){return mesh},
    update(p,ms=.7){if(!mesh)return;const x=p.x,z=p.z,R=u.uC.value.z;if(x>CORE.x0+R&&x<CORE.x1-R&&z>CORE.z0+R&&z<CORE.z1-R){mesh.visible=false;return}u.uC.value.x=x;u.uC.value.y=z;mesh.visible=true;const i=Math.floor(x/C),j=Math.floor(z/C);if(i!==ci||j!==cj){ci=i;cj=j;at=0}if(at>=off.length)return;
      const t=performance.now();let any=false,first=-1;for(;at<off.length;at++){const a=ci+off[at][0],b=cj+off[at][1],s=mod(a)*n+mod(b),k=a*65536+b;if(tag[s]===k)continue;if(fill(a,b,s)){tag[s]=k;any=true}else if(first<0)first=at;if(performance.now()-t>ms){at++;break}}if(first>=0&&at>=off.length)at=first;
      if(any){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}}}}
