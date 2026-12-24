import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// All binary content. A.packs[name][mesh] -> BufferGeometry (guns, furniture, street, cars, chars); A.meta[name] -> json; A.rigs.m/.f -> gltf (skeleton+clips); A.tex(file) -> Texture
export class Assets{
  constructor(base='assets/'){this.base=base;this.packs={};this.meta={};this.rigs={};this.textures={};this.bins={};this.loaded=0;this.total=1}
  async _buf(f,onp){const r=await fetch(this.base+f);if(!r.ok)throw Error(f+' '+r.status);if(!r.body||!r.body.getReader)return r.arrayBuffer();const rd=r.body.getReader(),ch=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;onp&&onp(value.length)}const o=new Uint8Array(n);let p=0;for(const c of ch){o.set(c,p);p+=c.length}return o.buffer}
  async load(manifest,onProgress){this.total=manifest.reduce((a,m)=>a+m.bytes,0);const L=new GLTFLoader();const tick=n=>{this.loaded+=n;onProgress&&onProgress(Math.min(1,this.loaded/this.total))};
    await Promise.all(manifest.map(async m=>{const n=m.file.replace(/\.\w+$/,'');
      if(m.file.endsWith('.json')){this.meta[n]=JSON.parse(new TextDecoder().decode(await this._buf(m.file,tick)));return}
      if(/\.(webp|png|jpg)$/.test(m.file)){this.textures[n]=await new Promise((ok,no)=>new THREE.TextureLoader().load(this.base+m.file,t=>{tick(m.bytes);ok(t)},undefined,()=>no(Error(m.file))));return}
      // plain numbers in a glb container (hosts serve .bin as a download only). The game also runs without them
      if(m.raw){try{const b=await this._buf(m.file,tick),v=new DataView(b),q=20+v.getUint32(12,true);this.bins[n]=b.slice(q+8,q+8+v.getUint32(q,true))}catch(e){console.warn('[assets]',m.file,e.message)}return}
      if(!m.file.endsWith('.glb'))return;
      const g=await L.parseAsync(await this._buf(m.file,tick),'');if(n.startsWith('rig_')){this.rigs[n.slice(4)]=g;return}
      const p=this.packs[n]={};g.scene.traverse(o=>{if(o.isMesh)p[o.name]=o.geometry})}))}
  geo(pack,name){const g=this.packs[pack]&&this.packs[pack][name];if(!g)console.warn('missing geo',pack,name);return g}
  tex(name,{srgb=true,repeat=false,flipY=false,aniso=4}={}){const t=this.textures[name];if(t){t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.flipY=flipY;t.anisotropy=aniso;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true}return t}
}
