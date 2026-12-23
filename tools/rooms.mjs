// Packs the rendered rooms (tools/rooms.blend.py) into assets/rooms.webp, 4 x 3 tiles of 768 px. usage: node tools/rooms.mjs <dir>...  (later dirs win)
import sharp from 'sharp';import fs from 'fs';const dirs=process.argv.slice(2);
const L=[];for(let k=0;k<12;k++){const f=dirs.map(d=>`${d}/room_${k}.png`).filter(p=>fs.existsSync(p)).pop();L.push({input:await sharp(f).resize(768,768,{kernel:'lanczos3'}).removeAlpha().toBuffer(),left:(k&3)*768,top:(k>>2)*768})}
const {data,info}=await sharp({create:{width:3072,height:2304,channels:3,background:'#000'}}).composite(L).raw().toBuffer({resolveWithObject:true});
// the brick cafe (second tile): fresh orange brick next to the facades looked like a wall behind the glass, so it is dark and old here
const n=info.channels;   // composite adds an alpha channel
for(let y=0;y<768;y++)for(let x=768;x<1536;x++){const o=(y*3072+x)*n,c=[data[o]/255,data[o+1]/255,data[o+2]/255],mx=Math.max(...c),k=c[0]===mx?Math.max(0,Math.min(1,((mx-Math.min(...c))/(mx+.01)-.35)/.3)):0,l=.3*c[0]+.59*c[1]+.11*c[2];c.forEach((v,i)=>data[o+i]=255*(v*(1-k)+(l+(v-l)*.5)*.62*k))}
await sharp(data,{raw:{width:3072,height:2304,channels:n}}).removeAlpha().webp({quality:84}).toFile('assets/rooms.webp');console.log(fs.statSync('assets/rooms.webp').size);
