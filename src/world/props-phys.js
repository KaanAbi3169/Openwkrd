// Tiny rigid body pool for knocked-over props: box inertia, 8 corner ground contacts, friction, sleeping.
import * as THREE from 'three';
const V=THREE.Vector3,r=new V(),n=new V(0,1,0),t=new V(),u=new V(),w=new V(),q=new THREE.Quaternion(),O=new V(),ONE=new V();
export class Bodies{
  constructor(max,ground){this.max=max;this.ground=ground;this.list=[]}
  // o: {pos: centre, quat, half:[x,y,z], ref: user data, scale}
  spawn(o){const [a,b,c]=o.half,k=1/3;const B={p:o.pos.clone(),q:o.quat.clone(),v:new V(),w:new V(),h:o.half,i:[1/(k*(b*b+c*c)+.02),1/(k*(a*a+c*c)+.02),1/(k*(a*a+b*b)+.02)],ref:o.ref,s:o.scale||1,still:0,sleep:false,m:new THREE.Matrix4(),floor:0};this.list.push(B);return B}
  remove(B){const i=this.list.indexOf(B);if(i>=0)this.list.splice(i,1)}
  // world inverse inertia * vector
  inv(B,x,out){q.copy(B.q).conjugate();out.copy(x).applyQuaternion(q);out.x*=B.i[0];out.y*=B.i[1];out.z*=B.i[2];return out.applyQuaternion(B.q)}
  push(B,at,j){B.v.add(j);r.copy(at).sub(B.p);B.w.add(this.inv(B,r.cross(j),u));if(B.w.length()>14)B.w.setLength(14);B.sleep=false;B.still=0}
  step(dt){const n0=Math.min(4,Math.ceil(dt*75)),h=dt/n0;for(const B of this.list){if(B.sleep)continue;B.floor=this.ground(B.p.x,B.p.z,B.p.y);for(let s=0;s<n0;s++)this.sub(B,h);if(B.v.lengthSq()<.03&&B.w.lengthSq()<.05){B.still+=dt;if(B.still>.5)B.sleep=true}else B.still=0}}
  sub(B,h){B.v.y-=9.81*h;B.v.multiplyScalar(1-.08*h);B.w.multiplyScalar(1-.5*h);let deep=0,hits=0;
    for(let k=0;k<8;k++){r.set(k&1?B.h[0]:-B.h[0],k&2?B.h[1]:-B.h[1],k&4?B.h[2]:-B.h[2]).applyQuaternion(B.q);const pen=B.floor-(B.p.y+r.y);if(pen<=0)continue;deep=Math.max(deep,pen);hits++;
      t.copy(B.w).cross(r).add(B.v);const vn=t.y;if(vn<0){w.copy(r).cross(n);const e=vn<-1.5?.22:0,jn=-(1+e)*vn/(1+w.dot(this.inv(B,w,u)));t.y=0;const vt=t.length();let jt=0;if(vt>1e-3){t.multiplyScalar(1/vt);w.copy(r).cross(t);jt=Math.min(.55*jn,vt/(1+w.dot(this.inv(B,w,u))))}
        O.set(-t.x*jt,jn,-t.z*jt);if(vt<=1e-3)O.set(0,jn,0);B.v.add(O);w.copy(r).cross(O);B.w.add(this.inv(B,w,u))}}
    if(deep>.004)B.p.y+=(deep-.004)*.35;if(hits)B.w.multiplyScalar(1-1.6*h);B.p.addScaledVector(B.v,h);const l=B.w.length();if(l>1e-4){q.setFromAxisAngle(u.copy(B.w).multiplyScalar(1/l),l*h);B.q.premultiply(q).normalize()}}
  /** matrix of the original model (origin at its base) */
  matrix(B){O.set(0,-B.h[1],0).applyQuaternion(B.q).add(B.p);return B.m.compose(O,B.q,ONE.setScalar(B.s))}
}
