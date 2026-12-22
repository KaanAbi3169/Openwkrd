// All signs, house numbers, blade signs, billboards and roof markings: one mesh, one draw call, texture assets/facade_signs.webp
import * as THREE from 'three';import {Geo} from './building-geo.js';
export class Signs extends Geo{
  constructor(meta){super(8192);this.m=meta||{names:{},blades:{},ads:[],nums:[],icons:{},size:[1,1]};this.S=[];this.missing=new Set()}
  rect(r,x,y,z,w,h,mode){const[W,H]=this.m.size,e=.5,u0=(r[0]+e)/W,u1=(r[0]+r[2]-e)/W,v0=(r[1]+r[3]-e)/H,v1=(r[1]+e)/H;this.face(x-w/2,x+w/2,y-h/2,y+h/2,z,u0,v0,u1,v1);this.S.push([mode,this.nv%97])}
  /** named sign: h = height in metres of a standard 72 px board, reduced to fit maxW */
  name(key,x,y,z,h,maxW=99){const r=this.m.names[key];if(!r){this.missing.add(key);return}let H=h,w=H*r[2]/r[3];if(w>maxW){H*=maxW/w;w=maxW}this.rect(r,x,y,z,w,H,r[4])}
  num(i,x,y,z,w){const r=this.m.nums[i];if(r)this.rect(r,x,y,z,w,w*r[3]/r[2],0)}
  icon(k,x,y,z,w,h,mode){const r=this.m.icons[k];if(r)this.rect(r,x,y,z,w,h,mode)}
  ad(i,x,y,z,w,h){const r=this.m.ads[i];if(r)this.rect(r,x,y,z,w,h,4)}
  /** double sided vertical sign standing out from the facade */
  blade(k,x,y,z,w,h){const r=this.m.blades[k];if(!r)return;const o=this.sub(x,y+h/2,z+w/2,Math.PI/2);this.rect(r,0,0,.09,w,h,1);this.pop(o);const p=this.sub(x,y+h/2,z+w/2,-Math.PI/2);this.rect(r,0,0,.09,w,h,1);this.pop(p)}
  roof(k,x,y,z,w){const r=this.m.icons[k];if(!r)return;const[W,H]=this.m.size;this.quad(x-w/2,y,z+w/2,x+w/2,y,z+w/2,x+w/2,y,z-w/2,x-w/2,y,z-w/2,r[0]/W,(r[1]+r[3])/H,(r[0]+r[2])/W,r[1]/H);this.S.push([5,0])}
  mesh(mat){const g=new THREE.BufferGeometry(),n=this.nv;g.setAttribute('position',new THREE.BufferAttribute(this.P.slice(0,n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.N.slice(0,n*4),4,true));g.setAttribute('uv',new THREE.BufferAttribute(this.U.slice(0,n*2),2));const s=new Float32Array(n*2);for(let i=0;i<n;i++){const q=this.S[i>>2];s[i*2]=q[0];s[i*2+1]=q[1]}g.setAttribute('aS',new THREE.BufferAttribute(s,2));g.setIndex(new THREE.BufferAttribute(n<65536?new Uint16Array(this.I.subarray(0,this.ni)):this.I.slice(0,this.ni),1));const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.matrixAutoUpdate=false;return m}
}
