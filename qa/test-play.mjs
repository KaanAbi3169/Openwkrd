// Plays story missions with player inputs only, optionally from a phase (see bot.js). node qa/test-play.mjs m02[,m03:2] [seconds per mission] [shot]
import {launch} from './lib.mjs';import {readFileSync} from 'fs';
const ids=(process.argv[2]||'m01').split(','),lim=+(process.argv[3]||48)*1000;const g=await launch({q:'autodialog=1',touch:true});
await g.ev(`import('/qa/bot.js').then(m=>m.default())`);let bad=0;
for(const id of ids){const r=await g.ev(([i,l])=>B.play(i,l),[id,lim]);const f=!r.ok||r.fails.length||r.log.length;if(!r.ok)bad++;console.log((r.ok?(f?'pass*':'pass '):'FAIL ')+' '+JSON.stringify({...r,log:undefined}));for(const l of r.log)console.log('     '+l);if(f)await g.shot(`qa/out/play-${id.replace(':','-')}.png`)}
const e=await g.errors();if(e.length)console.log('ERRORS',e.slice(0,5));await g.close();process.exit(bad?1:0);
