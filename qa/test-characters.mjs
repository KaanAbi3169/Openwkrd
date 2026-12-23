// Pose/looks sheets. usage: node qa/test-characters.mjs <mode> [out.png] [arg]   modes: looks clips poses aim move rag perf cat
import {launch} from './lib.mjs';import fs from 'fs';
const mode=process.argv[2]||'poses',out=process.argv[3]||`qa/out/char-${mode}.png`,arg=process.argv[4]||'';
const g=await launch({w:1500,h:1000,auto:false,q:'off=render,sky,fx,audio,terrain,props,buildings,interiors,actors,vehicles,player,combat,traffic,peds,police,shops,garage,empire,missions,heists,activities,ui,camera'});
const lib=fs.readFileSync(new URL('./char-sheet.js',import.meta.url),'utf8');await g.page.addScriptTag({content:lib});
await g.ev(()=>__G.characters.people.reload(true));const r=await g.ev(([m,a])=>window.SHEET(m,a),[mode,arg]);if(r&&r.png)fs.writeFileSync(out,Buffer.from(r.png.split(',')[1],'base64'));console.log(r&&r.info||'');const e=await g.errors();e.forEach(x=>console.log(x.slice(0,600)));g.logs.slice(0,8).forEach(l=>console.log(l.slice(0,500)));await g.close();
