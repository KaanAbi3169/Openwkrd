// The credits in the game name every author of docs/CREDITS.md and nobody whose work has been replaced. node qa/test-credits.mjs
import {readFileSync as R} from 'node:fs';import {CREDITS} from '../src/ui/credits.js';let bad=0;const ok=(c,m,x)=>{console.log((c?'ok   ':'FAIL ')+m,x.length?x:'');if(!c)bad++};
const game=CREDITS.flatMap(([,l])=>l).join('\n'),md=R('docs/CREDITS.md','utf8');
const need=[...md.matchAll(/\*\*(.+?)\*\*|"(.+?)"|\((sketchfab\.com\/[^)]+)\)/g)].map(a=>a[1]||a[2]||a[3]).filter(x=>!game.includes(x));ok(!need.length,'every author and title of CREDITS.md is named in the game',need);
const old=[...game.matchAll(/sketchfab\.com\/3d-models\/[\w-]+/g)].map(a=>a[0]).filter(x=>!md.includes(x));ok(!old.length,'the game names no model that is no longer used',old);process.exit(bad?1:0);
