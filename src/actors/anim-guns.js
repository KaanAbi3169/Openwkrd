// Grip data per weapon in gun space (barrel +Z, metres): g grip [y,z] = palm centre, fore = supporting hand, m muzzle, mag. long: two-handed shouldered (2 = shoulder tube).
import * as THREE from 'three';
export const GUNS={
 pistol:{g:[-.018,-.066],m:[.05,.11],kick:1,s:1.12},pistol2:{g:[-.02,-.066],m:[.058,.12],kick:1.1,s:1.12},revolver:{g:[-.022,-.108],m:[.045,.14],kick:1.5,s:1.12},
 smg:{g:[-.02,-.158],m:[.095,.25],fore:[.045,.09],mag:[-.06,.015],long:1,stock:.27,dy:-.05,kick:.55,s:1},smg2:{g:[-.012,-.045],m:[.062,.275],fore:[.02,.16],mag:[-.05,.075],long:1,stock:.25,dy:-.05,kick:.5,s:1.05},
 rifle:{g:[-.055,-.37],m:[.1,.44],fore:[.06,.06],mag:[-.08,-.1],long:1,stock:.24,dy:-.1,kick:.7,s:1},rifle2:{g:[-.03,-.165],m:[.08,.45],fore:[.055,.15],mag:[-.08,-.0],long:1,stock:.27,dy:-.075,kick:.6,s:1},
 shotgun:{g:[-.0,-.245],m:[.06,.49],fore:[.005,.12],mag:[.0,-.05],long:1,stock:.25,dy:-.05,kick:1.7,s:1},sawed:{g:[-.035,-.235],m:[.06,.3],fore:[.025,.06],mag:[.03,-.1],long:1,stock:.3,dy:-.09,kick:1.9,s:1},
 sniper:{g:[-.04,-.27],m:[.05,.6],fore:[.02,.06],mag:[-.0,-.05],long:1,stock:.28,dy:-.06,kick:1.9,s:1},
 knife:{g:[-.1,0],m:[.16,0],melee:true,kick:0,s:1,grip:.95,tilt:.45},grenade:{g:[-.005,0],m:[0,.05],melee:true,kick:0,s:1,grip:.35},bat:{g:[-.32,0],m:[.42,0],melee:true,kick:0,s:1,grip:.95,tilt:.8},
 rocket:{g:[-.23,.14],m:[.1,.6],fore:[-.1,.36],mag:[.1,-.5],long:2,stock:.2,dy:-.06,kick:2,s:.62},
};
/** hand bind frame -> gun frame: X=-y, Y=+z, Z=-x */
const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(-1,0,0)));
export const GUNQ=new Float32Array([q.x,q.y,q.z,q.w]);
/* props held in the right hand, in the same frame (Y = thumb side, Z = finger direction) */
export const PROPS={phone:{g:[0,0],s:1},radio:{g:[-.03,0],s:1},cig:{g:[0,-.075],s:1},bottle:{g:[-.02,0],s:1},food:{g:[0,-.02],s:1},bag:{g:[.21,0],s:1}};
const paint=(g,hex)=>{g=g.index?g.toNonIndexed():g;const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');g.computeVertexNormals();return g};
export const merge=l=>{const n=l.reduce((a,g)=>a+g.attributes.position.count,0),o=new THREE.BufferGeometry();for(const k of ['position','normal','color']){const a=new Float32Array(n*3);let p=0;for(const g of l){a.set(g.attributes[k].array,p);p+=g.attributes[k].array.length}o.setAttribute(k,new THREE.BufferAttribute(a,3))}return o};
const box=(w,h,d,x,y,z,c)=>paint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c),cyl=(r0,r1,h,s,x,y,z,c)=>paint(new THREE.CylinderGeometry(r0,r1,h,s).translate(x,y,z),c);
const cache={};
export function propGeo(n){if(cache[n])return cache[n];let g;
  if(n==='bat')g=merge([cyl(.034,.024,.42,9,0,.21,0,'#b98a52'),cyl(.024,.014,.2,9,0,-.1,0,'#b98a52'),cyl(.015,.015,.2,8,0,-.3,0,'#2b2b2e'),cyl(.024,.02,.02,9,0,-.41,0,'#8a6238'),cyl(.02,.034,.02,9,0,.43,0,'#b98a52')]);
  else if(n==='phone')g=merge([box(.012,.16,.078,.02,0,.0,'#17181c'),box(.004,.144,.068,.027,0,0,'#4aa3ff')]);
  else if(n==='radio')g=merge([box(.035,.12,.06,.02,0,0,'#1a1c1f'),cyl(.006,.006,.09,5,.02,.1,-.02,'#111')]);
  else if(n==='cig')g=merge([paint(new THREE.CylinderGeometry(.005,.005,.055,5).rotateZ(1.2).translate(.02,.01,0),'#f1efe6'),paint(new THREE.CylinderGeometry(.0055,.0055,.012,5).rotateZ(1.2).translate(-.011,-.002,0),'#ff6a1a')]);
  else if(n==='bottle')g=merge([cyl(.03,.03,.14,8,.02,-.01,0,'#3b6b34'),cyl(.012,.028,.05,8,.02,.085,0,'#3b6b34'),cyl(.012,.012,.03,8,.02,.12,0,'#c9a23a')]);
  else if(n==='food')g=merge([cyl(.045,.05,.03,8,.03,.03,0,'#c98a3e'),cyl(.054,.054,.015,8,.03,.008,0,'#5a2f1a'),cyl(.056,.056,.008,8,.03,-.003,0,'#5fae3a'),cyl(.05,.045,.022,8,.03,-.018,0,'#c98a3e')]);
  else g=merge([paint(new THREE.CylinderGeometry(.15,.15,.58,8).rotateX(Math.PI/2).scale(.85,.9,1).translate(0,0,0),'#23262b'),box(.27,.02,.05,0,.0,.17,'#3c4048'),box(.27,.02,.05,0,.0,-.17,'#3c4048'),box(.02,.09,.02,0,.165,.1,'#3c4048'),box(.02,.09,.02,0,.165,-.1,'#3c4048'),box(.025,.02,.22,0,.21,0,'#3c4048')]);
  return cache[n]=g}
