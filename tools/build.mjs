// Production bundle -> dist/ (index.html, game.js, assets/*)
import {build} from 'esbuild';import fs from 'fs';
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/assets',{recursive:true});
let m=fs.readFileSync('src/manifest.js','utf8');m=m.replace(/\{file:'([^']+)',bytes:\d+\}/g,(_,f)=>`{file:'${f}',bytes:${fs.statSync('assets/'+f).size}}`);fs.writeFileSync('src/manifest.js',m);
for(const [,f] of m.matchAll(/file:'([^']+)'/g))fs.copyFileSync('assets/'+f,'dist/assets/'+f);
for(const f of fs.readdirSync('assets'))if(/^(head_\w+|face_\w+|shop(_n)?)\.(glb|webp)$/.test(f))fs.copyFileSync('assets/'+f,'dist/assets/'+f); // read when the person / the workshop appears
await build({entryPoints:['src/main.js'],bundle:true,format:'esm',minify:true,target:'es2021',outfile:'dist/game.js',legalComments:'none'});
fs.writeFileSync('dist/index.html',fs.readFileSync('index.html','utf8').replace(/<script type="importmap">.*?<\/script>/s,'').replace('./src/main.js','./game.js'));
const size=d=>fs.readdirSync(d,{withFileTypes:true}).reduce((a,e)=>a+(e.isDirectory()?size(d+'/'+e.name):fs.statSync(d+'/'+e.name).size),0);console.log('dist',(size('dist')/1048576).toFixed(2)+' MB, game.js',(fs.statSync('dist/game.js').size/1024|0)+' kB');
