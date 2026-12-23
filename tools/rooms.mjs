// Packs the rendered rooms (tools/rooms.blend.py) into assets/rooms.webp, 4 x 3 tiles of 512 px. usage: node tools/rooms.mjs <dir>...  (later dirs win)
import sharp from 'sharp';import fs from 'fs';const dirs=process.argv.slice(2);
const L=[];for(let k=0;k<12;k++){const f=dirs.map(d=>`${d}/room_${k}.png`).filter(p=>fs.existsSync(p)).pop();L.push({input:await sharp(f).resize(512,512,{kernel:'lanczos3'}).removeAlpha().toBuffer(),left:(k&3)*512,top:(k>>2)*512})}
const {data}=await sharp({create:{width:2048,height:1536,channels:3,background:'#000'}}).composite(L).raw().toBuffer({resolveWithObject:true});
// the brick cafe (second tile): fresh orange brick next to the facades looked like a wall behind the glass, so it is dark and old here
for(let y=0;y<512;y++)for(let x=512;x<1024;x++){const o=(y*2048+x)*3,c=[data[o]/255,data[o+1]/255,data[o+2]/255],mx=Math.max(...c),k=c[0]===mx?Math.max(0,Math.min(1,((mx-Math.min(...c))/(mx+.01)-.35)/.3)):0,l=.3*c[0]+.59*c[1]+.11*c[2];c.forEach((v,i)=>data[o+i]=255*(v*(1-k)+(l+(v-l)*.5)*.62*k))}
await sharp(data,{raw:{width:2048,height:1536,channels:3}}).webp({quality:84}).toFile('assets/rooms.webp');console.log(fs.statSync('assets/rooms.webp').size);
