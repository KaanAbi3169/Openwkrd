// Builds assets/wall_d0..5.webp from Poly Haven scans (CC0), same packing as tools/ground-detail.mjs; for the bricks the second panel is a brick/mortar mask instead of roughness.
// usage: node tools/wall-detail.mjs <dir with <id>/{diff,rough,nor}.jpg>
import sharp from 'sharp';import fs from 'fs';
const DIR=process.argv[2]||'raw/pbr',S=1024;
const LAY=[['brick_wall_006',.6,1],['brick_wall_10',.6,1],['worn_brick_wall',.6,1],['plastered_wall',.5,0],['white_rough_plaster',.4,0],['concrete_wall_007',.5,0]];
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
await Promise.all(LAY.map(async([id,flat,brick],k)=>{const rd=n=>sharp(`${DIR}/${id}/${n}.jpg`).resize(S,S,{kernel:'lanczos3'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
  const [d,r,n]=await Promise.all(['diff','rough','nor'].map(rd)),N=S*S,L=new Float32Array(N),C=new Float32Array(N);let m=0;for(let i=0;i<N;i++){const a=d[i*3],b=d[i*3+1],c=d[i*3+2],mx=Math.max(a,b,c);L[i]=lin(a)*.3+lin(b)*.55+lin(c)*.15;m+=L[i]/N;C[i]=mx?(mx-Math.min(a,b,c))/mx:0}
  const q=C.slice().sort(),lo=q[N*.08|0],hi=q[N*.6|0];
  const f=16,Q=S/f;let bl=new Float32Array(Q*Q);for(let y=0;y<S;y++)for(let x=0;x<S;x++)bl[(y/f|0)*Q+(x/f|0)]+=L[y*S+x]/(f*f);
  for(let p=0;p<6;p++){const o=new Float32Array(Q*Q);for(let y=0;y<Q;y++)for(let x=0;x<Q;x++){let s=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)s+=bl[((y+j+Q)%Q)*Q+(x+i+Q)%Q];o[y*Q+x]=s/25}bl=o}
  const lp=(x,y)=>{const u=x/f-.5+Q,v=y/f-.5+Q,i=u|0,j=v|0,a=u-i,c=v-j,g=(I,J)=>bl[(J%Q)*Q+I%Q];return(g(i,j)*(1-a)+g(i+1,j)*a)*(1-c)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*c};
  const out=Buffer.alloc(N*4),put=(px,py,i,v)=>{out[(py*S+(i/S|0))*S*2+px*S+i%S]=Math.max(0,Math.min(255,Math.round(v)))};
  for(let i=0;i<N;i++){const v=L[i]/(m*(1-flat)+lp(i%S,i/S|0)*flat);put(0,0,i,Math.sqrt(Math.min(4,v)/4)*255);put(1,0,i,brick?(C[i]-lo)/(hi-lo)*255:r[i*3]);put(0,1,i,n[i*3]);put(1,1,i,n[i*3+1])}
  await sharp(out,{raw:{width:S*2,height:S*2,channels:1}}).webp({quality:70,effort:5}).toFile(`assets/wall_d${k}.webp`);console.log(id,fs.statSync(`assets/wall_d${k}.webp`).size)}));
