// The camera as the player sees it: walking, aiming, and both hands close up: node qa/shoulder.mjs prefix -> qa/out/<prefix>_*.png
import {launch} from './lib.mjs';
const pre=process.argv[2]||'sh',g=await launch({q:'tier=3',w:844,h:390,dpr:1,seed:7});
await g.ev(()=>{const u=document.getElementById('ui');if(u)u.style.visibility='hidden';__G.state.d.time=14;__G.sim(1.5)});await g.shot(`qa/out/${pre}_stand.png`);
await g.ev(()=>{const G=__G,a=G.player;for(const s of [1,-1]){}const y=a.yaw,s=Math.sin(y),c=Math.cos(y);G.camera.cut({pos:[a.pos.x+c*.75+s*.55,a.pos.y+1,a.pos.z-s*.75+c*.55],look:[a.pos.x+c*.24,a.pos.y+.84,a.pos.z-s*.24],fov:30});G.step(1/60)});await g.shot(`qa/out/${pre}_hand.png`);
await g.ev(()=>{const G=__G,a=G.player;G.camera.release(0);G.combat.give?.(a,'pistol',30);a.weapon='pistol';a.showWeapon?.();const is=G.input.is.bind(G.input);G.input.is=k=>k==='aim'||is(k);G.sim(1.5)});await g.shot(`qa/out/${pre}_aim.png`);
console.log(await g.ev(()=>[__G.camera.mode,__G.player.aiming,__G.player.weapon]),await g.errors());await g.close();
