// World interaction points. add({x,y,z,r,label,fn,when,vehicle}) -> id. label may be a function. vehicle:true = usable while driving (default on foot only).
// Mission prompts (run:true) win over doors and counters at the same spot, otherwise the nearest valid point is G.interact.current; UI shows its label on the interact button.
export default function create(G){let id=1;const M=new Map();const I={list:M,current:null,
  add(o){o.id=id++;o.r=o.r||1.8;M.set(o.id,o);return o.id},remove(i){M.delete(i);if(I.current&&I.current.id===i)I.current=null},
  label(){const c=I.current;return c?(typeof c.label==='function'?c.label():c.label):''},
  use(){const c=I.current;if(c){G.bus.emit('interact',c);try{c.fn(c)}catch(e){console.error('[interact]',e)}}},
  update(){const p=G.player&&G.player.pos;I.current=null;if(!p||G.input.locked||G.player.dead)return;const car=!!G.player.vehicle;let b=1e9;for(const o of M.values()){if(!!o.vehicle!==car)continue;const dist=Math.hypot(o.x-p.x,o.z-p.z),d=o.run||o.prio?dist*.3-1:dist;if(dist>o.r||d>=b||Math.abs((o.y??p.y)-p.y)>3)continue;if(o.when&&!o.when())continue;b=d;I.current=o}if(I.current&&G.input.pressed('interact'))I.use()}};return I}
