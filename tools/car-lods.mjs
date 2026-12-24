// Middle detail level of every vehicle: opens the game, reads the finished meshes (doors and panels already cut out), reduces them with
// meshoptimizer and writes assets/car_mid.glb (see src/vehicles/lod.js). Run again whenever the vehicle meshes change: node tools/car-lods.mjs [ratio] [error]
import fs from 'node:fs';import {MeshoptSimplifier as S} from 'meshoptimizer';import {launch} from '../qa/lib.mjs';import {sum} from '../src/vehicles/lod.js';
const [ratio=.3,err=.006]=process.argv.slice(2).map(Number);await S.ready;
const g=await launch({q:'tier=1&nostory=1&off=police,missions,traffic,peds',touch:false,w:300,h:200,dpr:1,seed:3});
const keys=await g.ev(()=>[...__G.vehicles.view.geos.entries()].filter(([k,q])=>/^(hi|wheel|fork)_/.test(k)&&q.index.count>6000).map(([k])=>k));const out=[];
const b64=s=>new Uint8Array(Buffer.from(s,'base64'));
for(const k of keys){const r=await g.ev(k=>{const q=__G.vehicles.view.geos.get(k),e=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};const A=q.attributes;return{p:e(Float32Array.from(A.position.array)),n:e(Int8Array.from(A.normal.array)),c:e(Uint8Array.from(A.vcol.array)),u:e(Float32Array.from(A.uv.array)),i:e(Uint32Array.from(q.index.array)),ni:A.normal.itemSize,ci:A.vcol.itemSize}},k);
  const P=new Float32Array(b64(r.p).buffer),N=new Int8Array(b64(r.n).buffer),C=b64(r.c),U=new Float32Array(b64(r.u).buffer),I=new Uint32Array(b64(r.i).buffer),n=P.length/3;
  // normals keep the shading, the colour attribute carries material and part numbers: triangles must not reach across them
  const A=new Float32Array(n*7);for(let i=0;i<n;i++){for(let j=0;j<3;j++)A[i*7+j]=N[i*r.ni+j]/127;for(let j=0;j<2;j++)A[i*7+3+j]=U[i*2+j];A[i*7+5]=C[i*r.ci]/255;A[i*7+6]=C[i*r.ci+r.ci-1]/255}
  const[J,e]=S.simplifyWithAttributes(I,P,3,A,7,[.35,.35,.35,.4,.4,4,4],null,Math.floor(I.length*ratio/3)*3,/^(wheel|fork)|bike/.test(k)?.018:err,['Prune']);
  out.push({k,nv:n,cs:sum(I),J});console.log(k,I.length/3,'->',J.length/3,(J.length/I.length*100|0)+'%','error',e.toFixed(4))}
await g.close();
const enc=new TextEncoder(),head=4+out.length*32;let o=head;const K=out.map(e=>{const b=enc.encode(e.k),q=o;o+=b.length;return[b,q]});o=(o+3)&~3;const I=out.map(e=>{const q=o;o+=e.J.length*(e.nv<65536?2:4);o=(o+3)&~3;return q});
const buf=new ArrayBuffer(o),T=new Uint32Array(buf,0,1+out.length*8);T[0]=out.length;out.forEach((e,i)=>{T.set([K[i][0].length,K[i][1],e.nv,e.cs,I[i],e.J.length,0,0],1+i*8);new Uint8Array(buf).set(K[i][0],K[i][1]);(e.nv<65536?new Uint16Array(buf,I[i],e.J.length):new Uint32Array(buf,I[i],e.J.length)).set(e.J)});
// a valid glb without a scene: header, json chunk, binary chunk
let js=JSON.stringify({asset:{version:'2.0',generator:'tools/car-lods.mjs'},buffers:[{byteLength:o}]});js=js.padEnd((js.length+3)&~3,' ');const H=Buffer.alloc(20),B=Buffer.alloc(8);H.write('glTF');H.writeUInt32LE(2,4);H.writeUInt32LE(28+js.length+o,8);H.writeUInt32LE(js.length,12);H.write('JSON',16);B.writeUInt32LE(o,0);B.write('BIN\0',4,'latin1');
fs.writeFileSync(new URL('../assets/car_mid.glb',import.meta.url),Buffer.concat([H,Buffer.from(js),B,Buffer.from(buf)]));console.log('assets/car_mid.glb',28+js.length+o,'bytes');
