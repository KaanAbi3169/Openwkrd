// Middle detail level of the vehicles: fewer triangles on the SAME vertices, so it costs only an index range per model.
// The index lists come from tools/car-lods.mjs (assets/car_mid.glb, binary chunk). Layout: u32 count, then per entry 8 x u32
// [key length, key offset, vertex count, checksum of the full index, index offset, index count, 0, 0], then keys and u16/u32 indices.
/** checksum of an index list; the middle level is only valid for exactly the mesh it was made from */
export function sum(ix){let h=2166136261;for(let i=0;i<ix.length;i++){h^=ix[i];h=Math.imul(h,16777619)}return h>>>0}
/** key -> Uint32Array, only for meshes that still match */
export function readMid(buf,geos){const out=new Map();if(!buf)return out;const H=new Uint32Array(buf,0,1)[0],T=new Uint32Array(buf,4,H*8),dec=new TextDecoder();
  for(let i=0;i<H;i++){const[kl,ko,nv,cs,io,ic]=T.subarray(i*8,i*8+6),key=dec.decode(new Uint8Array(buf,ko,kl)),g=geos.get(key);if(!g||g.attributes.position.count!==nv||sum(g.index.array)!==cs){console.warn('[vehicles] middle detail level does not fit',key);continue}
    out.set(key,Uint32Array.from(nv<65536?new Uint16Array(buf,io,ic):new Uint32Array(buf,io,ic)))}
  return out}
/** a second index range on the vertices of geometry `id` of a BatchedMesh (three r180); returns the new geometry id */
export function addShared(bm,id,ix){const b=bm._geometryInfo[id],s=bm._nextIndexStart,n=ix.length;if(s+n>bm._maxIndexCount)throw Error('vehicles: index buffer too small');
  const dst=bm.geometry.index.array;for(let i=0;i<n;i++)dst[s+i]=b.vertexStart+ix[i];bm.geometry.index.needsUpdate=true;
  bm._geometryInfo.push({...b,indexStart:s,indexCount:n,reservedIndexCount:n,start:s,count:n});bm._nextIndexStart=s+n;return bm._geometryCount++}
