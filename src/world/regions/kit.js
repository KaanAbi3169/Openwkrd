// Helpers for region data.
/** street mesh: columns gx, rows gz, bent by warp(x,z). Nodes are called `${id}${i},${j}`. o.lots(axis,i,j), o.skip(axis,i,j), o.name.{x,z}[] */
export function mesh(id,gx,gz,warp,o){const nodes={},roads=[],k=(i,j)=>id+i+','+j,W=(x,z)=>warp?warp(x,z):[x,z];
  gx.forEach((x,i)=>gz.forEach((z,j)=>nodes[k(i,j)]=W(x,z)));
  gz.forEach((z,j)=>{for(let i=0;i<gx.length-1;i++)if(!o.skip?.('x',i,j)){const L=o.lots?.('x',i,j);roads.push({name:o.name.x[j%o.name.x.length],cls:o.cls,path:[k(i,j),W(gx[i]*.66+gx[i+1]*.34,z),W(gx[i]*.34+gx[i+1]*.66,z),k(i+1,j)],lots:L&&{l:L,r:L}})}});
  gx.forEach((x,i)=>{for(let j=0;j<gz.length-1;j++)if(!o.skip?.('z',i,j)){const L=o.lots?.('z',i,j);roads.push({name:o.name.z[i%o.name.z.length],cls:o.cls,path:[k(i,j),W(x,gz[j]*.66+gz[j+1]*.34),W(x,gz[j]*.34+gz[j+1]*.66),k(i,j+1)],lots:L&&{l:L,r:L}})}});
  return{nodes,roads}}
