// Story people with heads of their own: files load on demand, only a few texture layers, eviction, context loss, missing file
import {launch} from './lib.mjs';
const bad=[],ok=(c,t)=>{console.log(c?'ok  ':'FAIL',t);if(!c)bad.push(t)};
for(const tier of [0,3]){const g=await launch({q:'tier='+tier,w:360,h:300,touch:false});
  const r=await g.ev(async()=>{const G=__G,P=G.characters.people,{CAST}=await import('/src/missions/story/cast.js'),wait=ms=>new Promise(r=>setTimeout(r,ms)),ids=P.guests,L=P.layers.value,o={want:13,ids:ids.length,boot:ids.filter(i=>P.bit(i,'H',false)).length};
    const M=ids.map((id,i)=>{const m=G.characters.create(CAST[id].look);m.object.position.set(G.player.pos.x+i*.6-2,G.player.pos.y,G.player.pos.z+3);G.scene.add(m.object);return m});o.fallback=M.every(m=>P.ids.includes(m.headId));
    for(let i=0;i<120&&M.some((m,i)=>m.headId!==ids[i]);i++)await wait(50);o.loaded=M.filter((m,i)=>m.headId===ids[i]).length;
    const show=async m=>{for(let k=0;k<3;k++){m.force=true;m.update(.05);G.render.draw(1/30);await wait(120)}};o.each=[];for(let i=0;i<M.length;i++){await show(M[i]);o.each.push(L[i])}
    o.faces=M.filter(m=>m.face).length;const gl=G.render.r.getContext();o.gl=gl.getError();
    const ext=gl.getExtension('WEBGL_lose_context');if(ext){ext.loseContext();await wait(400);ext.restoreContext();await wait(2500);while(gl.getError()); // three deletes handles of the lost context, that is harmless
      L[2]=0;await show(M[2]);o.after=L[2];o.gl2=gl.getError()}
    P.meta.nobody={id:'nobody'};delete P.meta.nobody;const m=G.characters.create({sex:'m',who:'nobody/joe'});o.unknown=!!m.object;return o});
  console.log('tier',tier,JSON.stringify(r));ok(r.ids===r.want&&r.boot===0,'nothing loaded at boot');ok(r.fallback,'stand-in head until the file is there');ok(r.loaded===r.want&&r.faces===r.want,'all '+r.want+' heads with face targets');ok(r.each.every(x=>x>0)&&new Set(r.each).size<=4,'every head gets a layer, four are enough');ok(!r.gl&&!r.gl2,'no GL error');ok(r.after>0,'texture is back after a lost context');ok(r.unknown,'unknown head falls back');const e=(await g.errors()).filter(x=>!/context/i.test(x));ok(!e.length,'no errors '+e.slice(0,2));await g.close()}
console.log(bad.length?'FAILED '+bad.length:'ALL PASSED');process.exit(bad.length?1:0);
