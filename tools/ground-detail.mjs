// Builds assets/ground_d0..4.webp: scanned PBR detail for the hard ground layers (Poly Haven, CC0). usage: node tools/ground-detail.mjs <dir with <id>/{diff,rough,nor}.jpg>
// One 2048px file per layer with four grey 1024px panels: relative albedo (sqrt(x/4), 1.0 = layer mean) | roughness / normal x | normal y (GL). Colour comes from world/terrain-mat.js.
import sharp from 'sharp';import fs from 'fs';
const DIR=process.argv[2]||'raw/pbr',S=1024;
export const LAY=[['asphalt_04',.85,1],['asphalt_02',.7,1],['granular_concrete',.7,1],['brushed_concrete',.6,.9],['cobblestone_05',.7,1]]; // id, flatten low frequencies, contrast
const lin=new Float32Array(256).map((_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
for(let k=0;k<LAY.length;k++){const [id,flat,con]=LAY[k],rd=(n,ch)=>sharp(`${DIR}/${id}/${n}.jpg`).resize(S,S,{kernel:'lanczos3'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
  const d=await rd('diff'),r=await rd('rough'),n=await rd('nor'),N=S*S,L=new Float32Array(N);let m=0;for(let i=0;i<N;i++){L[i]=lin[d[i*3]]*.3+lin[d[i*3+1]]*.55+lin[d[i*3+2]]*.15;m+=L[i]/N}
  // wrap-around low pass on a 64 px version
  const q=64,b=new Float32Array(q*q),f=S/q;for(let y=0;y<S;y++)for(let x=0;x<S;x++)b[(y/f|0)*q+(x/f|0)]+=L[y*S+x]/(f*f);
  let bl=b;for(let p=0;p<6;p++){const o=new Float32Array(q*q);for(let y=0;y<q;y++)for(let x=0;x<q;x++){let s=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)s+=bl[((y+j+q)%q)*q+(x+i+q)%q];o[y*q+x]=s/25}bl=o}
  const lp=(x,y)=>{const u=x/f-.5+q,v=y/f-.5+q,i=u|0,j=v|0,a=u-i,c=v-j,g=(I,J)=>bl[(J%q)*q+I%q];return(g(i,j)*(1-a)+g(i+1,j)*a)*(1-c)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*c};
  const out=Buffer.alloc(S*S*4),put=(px,py,i,v)=>{out[(py*S+(i/S|0))*S*2+px*S+i%S]=Math.max(0,Math.min(255,Math.round(v)))};
  for(let i=0;i<N;i++){const x=i%S,y=i/S|0,v=Math.pow(L[i]/(m*(1-flat)+lp(x,y)*flat),con);put(0,0,i,Math.sqrt(Math.min(4,v)/4)*255);put(1,0,i,r[i*3]);put(0,1,i,n[i*3]);put(1,1,i,n[i*3+1])}
  await sharp(out,{raw:{width:S*2,height:S*2,channels:1}}).webp({quality:72,effort:5}).toFile(`assets/ground_d${k}.webp`);console.log(id,fs.statSync(`assets/ground_d${k}.webp`).size,'mean',m.toFixed(3))}
