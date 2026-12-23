// Packs the rendered rooms (tools/rooms.blend.py) into assets/rooms.webp, 4 x 3 tiles of 512 px. usage: node tools/rooms.mjs <dir>...  (later dirs win)
import sharp from 'sharp';import fs from 'fs';const dirs=process.argv.slice(2);
const L=[];for(let k=0;k<12;k++){const f=dirs.map(d=>`${d}/room_${k}.png`).filter(p=>fs.existsSync(p)).pop();L.push({input:await sharp(f).resize(512,512,{kernel:'lanczos3'}).removeAlpha().toBuffer(),left:(k&3)*512,top:(k>>2)*512})}
await sharp({create:{width:2048,height:1536,channels:3,background:'#000'}}).composite(L).webp({quality:84}).toFile('assets/rooms.webp');console.log(fs.statSync('assets/rooms.webp').size);
