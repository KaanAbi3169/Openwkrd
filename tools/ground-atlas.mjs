// Builds assets/ground.webp: 4x3 grid of 512px tileable CC0 ground layers (Poly Haven). usage: node tools/ground-atlas.mjs [cacheDir]
// Layers are flattened (low frequencies removed) and colour-normalised so world/terrain-mat.js can tint and tile them invisibly.
import sharp from 'sharp';import fs from 'fs';
const S=512,DIR=process.argv[2]||'raw/tex';fs.mkdirSync(DIR,{recursive:true});
// [asset, target mean sRGB, contrast, saturation kept, flatten strength]
const L=[['asphalt_04',[112,111,112],1.5,.15,.9],['asphalt_02',[104,103,103],1.15,.2,.6],['concrete_pavement',[158,152,143],1.7,.5,.7],['dirty_concrete',[146,142,134],.95,.8,.35],
 ['cobblestone_05',[128,121,110],1.15,.7,.7],['herringbone_pavement',[150,124,102],.85,.9,.8],['granite_tile',[126,127,130],1.5,.5,.8],['grass_ground',[92,112,52],1.7,.8,.75],
 ['sand_01',[206,186,144],.9,.7,.85],['park_dirt',[126,106,80],1.05,.6,.7],['weathered_planks',[140,116,92],1.1,.7,.5],['rock_face_03',[128,118,106],1.35,.45,.3]];
const file=async n=>{const p=`${DIR}/${n}.jpg`;if(!fs.existsSync(p)){const h={headers:{'User-Agent':'texture-fetch'}};const j=await(await fetch('https://api.polyhaven.com/files/'+n,h)).json();const d=j.Diffuse||j.diff||j.Color;const r=await fetch(d['1k'].jpg.url,h);if(!r.ok)throw Error(n+' '+r.status);fs.writeFileSync(p,Buffer.from(await r.arrayBuffer()))}return p};
const comp=[];
for(let k=0;k<L.length;k++){const [n,T,con,sat,flat]=L[k];const src=await sharp(await file(n)).resize(S,S,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer();
  const big=await sharp(src,{raw:{width:S,height:S,channels:3}}).extend({top:S/2,bottom:S/2,left:S/2,right:S/2,extendWith:'repeat'}).raw().toBuffer();
  const bl=await sharp(big,{raw:{width:S*2,height:S*2,channels:3}}).blur(60).raw().toBuffer();const ext=await sharp(bl,{raw:{width:S*2,height:S*2,channels:3}}).extract({left:S/2,top:S/2,width:S,height:S}).raw().toBuffer();
  const m=[0,0,0];for(let i=0;i<src.length;i++)m[i%3]+=src[i]/(S*S);const out=Buffer.alloc(src.length);
  for(let i=0;i<src.length;i+=3){const r=[0,1,2].map(c=>src[i+c]/(m[c]*(1-flat)+ext[i+c]*flat));const g=r[0]*.35+r[1]*.5+r[2]*.15;for(let c=0;c<3;c++){const v=g+(r[c]-g)*sat;out[i+c]=Math.max(0,Math.min(255,T[c]*Math.pow(Math.max(v,.02),con)))}}
  comp.push({input:await sharp(out,{raw:{width:S,height:S,channels:3}}).sharpen({sigma:.7}).png().toBuffer(),left:(k%4)*S,top:(k/4|0)*S})}
await sharp({create:{width:S*4,height:S*3,channels:3,background:'#000'}}).composite(comp).webp({quality:80,effort:6}).toFile('assets/ground.webp');console.log('ground.webp',fs.statSync('assets/ground.webp').size);
