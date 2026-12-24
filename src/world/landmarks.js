// Big one-off structures of the regions (cooling towers, dam, lighthouse …).
import {key,tileOf} from './tile-ground.js';import {REGIONS} from './outland.js';
export function marksOf(G,index){const M=new Map();for(const r of REGIONS)for(const m of r.marks||[]){if(m.x===undefined)continue;const[i,j]=tileOf(m.x,m.z),k=key(i,j);(M.get(k)||M.set(k,[]).get(k)).push(m)}return M}
export const footprint=m=>[];
export function*buildMark(G,m,g,sg,boxes){}
