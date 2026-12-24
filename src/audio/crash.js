// Collisions composed from layers by strength: tick, dent, crunch, heavy body, then plastic, glass and debris; plus the material that was hit.
// crash({pos,impulse,a,b,mass}): impulse = speed change in m/s; a,b = 'metal'|'concrete'|'wood'|'glass'|'plastic'|'body'|'foliage' or the vehicle / collision box itself.
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const TREE=/tree|palm|oak|pine|birch|fir|hedge|bush|shrub|plant/i,WOOD=/bench|fence|wood|crate|pallet|table|stall|booth|pier|pole_w|sign/i,PLAST=/cone|bin|barrel|bag|trash|barrier_p/i,METAL=/lamp|light|hydrant|post|mail|box|meter|rail|sign|bollard|container|car|barrier/i;
export function materialOf(o){if(!o)return'concrete';if(typeof o==='string')return o;if(o.occupants||o.M)return'metal';if(o.look||o.model&&o.health!==undefined)return'body';const t=o.tag||'',n=String(o.data?.prop||o.data?.id||o.data?.type||o.data?.t?.id||o.id||'');if(t==='glass')return'glass';if(t==='rail'||t==='bollard')return'metal';if(TREE.test(n))return'foliage';if(PLAST.test(n))return'plastic';if(METAL.test(n))return'metal';if(WOOD.test(n))return'wood';return'concrete'}
export function createCrash(G,E){
  const recent=[],todo=[],scr=new Map();const X={recent};
  /** collected during the frame, played once per frame, so event and direct call of the same hit become one sound */
  X.crash=(o={})=>{if(!o.pos)return;let s=Math.abs(+o.impulse||0);if(s>90)s/=o.mass||o.a?.mass||1400;if(s<.4)return;const b=o.b===undefined?undefined:materialOf(o.b);
    for(const q of todo)if((q.pos.x-o.pos.x)**2+(q.pos.z-o.pos.z)**2<30){q.s=Math.max(q.s,s);if(b&&(!q.b||q.b==='concrete'))q.b=b;if(o.mass)q.mass=Math.max(q.mass,o.mass);return}
    todo.push({pos:{x:o.pos.x,y:o.pos.y||0,z:o.pos.z},s,a:typeof o.a==='string'?o.a:'metal',b,mass:o.mass||o.a?.mass||1400,vol:o.vol??1})};
  const layers=(q,s0)=>{const {pos,s}=q,m=Math.pow(1400/clamp(q.mass,150,16000),.22),P=(n,vol,rate=1,delay=0)=>{if(vol>.04)E.play(n,{pos,vol:vol*q.vol,rate:clamp(rate*m,.6,1.5),delay})},R=Math.random,was=n=>s0>=n;
    const soft=q.b==='body'||q.b==='foliage'||q.a!=='metal';
    if(!soft){if(s<3){if(!was(.4))P('cr_tick',clamp(.35+s*.25))}else if(!was(3))P('cr_dent',clamp(.35+s*.09),1.05-.012*s);
      if(s>=4.5&&!was(4.5))P('cr_crunch',clamp((s-3)*.12,.25,1),1.06-.01*s,.004);
      if(s>=9.5&&!was(9.5))P('cr_heavy',clamp((s-7)*.11,.35,1),1.04-.012*(s-9));
      if(s>=2.2&&!was(2.2))P('cr_plastic',clamp(.2+s*.07),1,.008+.01*R());
      if(s>=5&&!was(5))P(s>9?'glass':'glass_s',clamp(.2+s*.05),.95+.12*R(),.02+.03*R());if(s>=12&&!was(12))P('glass_l',clamp((s-9)*.09),1,.05);
      if(s>=4&&!was(4))P('cr_debris',clamp(.2+s*.06),1,.09+.08*R());if(s>=13&&!was(13)){P('part_metal',.8,1,.3+.25*R());P('part_plastic',.7,1,.22+.3*R())}}
    if(q.b==='body')P('cr_body',clamp(.3+s*.09));else if(q.b==='foliage')P('cr_foliage',clamp(.3+s*.1));else if(q.b==='wood')P('cr_wood',clamp(.2+s*.09));else if(q.b==='concrete'&&s>2)P('cr_concrete',clamp(s*.075));else if(q.b==='plastic')P('cr_plastic',clamp(.4+s*.08),.9);else if(q.b==='glass')P(s>6?'glass_l':'glass',clamp(.4+s*.08));
    if(q.b==='foliage'&&s>4)P('cr_wood',clamp(s*.08));
    if(s>8&&G.player?.pos&&Math.hypot(G.player.pos.x-pos.x,G.player.pos.z-pos.z)<4)E.stun(clamp((s-8)/14,0,.55))};
  X.flush=()=>{if(!todo.length)return;const t=E.now();for(let i=recent.length-1;i>=0;i--)if(t-recent[i].t>.16)recent.splice(i,1);for(const q of todo){const r=recent.find(r=>(r.x-q.pos.x)**2+(r.z-q.pos.z)**2<36);if(r&&q.s<=r.s*1.2)continue;layers(q,r?r.s:0);if(r){r.s=q.s;r.t=t}else recent.push({x:q.pos.x,z:q.pos.z,s:q.s,t})}todo.length=0};
  /** contact that goes on: call every step while v rubs along something; it fades by itself 0.12 s after the last call. speed = sliding speed m/s */
  X.scrape=(v,{pos,speed=0,mat='concrete'}={})=>{if(!v||speed<.7)return;let q=scr.get(v);if(!q){q={l:E.loop('scrape',{pos:pos||v.pos,vol:0},'scr'),t:0,s:0};scr.set(v,q)}q.t=E.now();q.s=speed;const k=clamp(speed/16);q.l.set({pos:pos||v.pos,vol:(.18+.82*Math.sqrt(k))*(mat==='foliage'||mat==='body'?.25:1),rate:.72+.5*k,cut:2600+11000*k})};
  X.update=()=>{const t=E.now();for(const [v,q] of scr)if(t-q.t>.12){q.l.vol=0;if(t-q.t>.5){q.l.stop(.08);scr.delete(v)}}};
  /** something fell off: name of the part as in v.loose */
  X.part=(name,pos,vol=1)=>{const n=String(name);E.play(/wheel/i.test(n)?'part_wheel':/bump|mirror|lamp|grill/i.test(n)?'part_plastic':'part_metal',{pos,vol})};
  /** bullet or thrown object on a material */
  X.impact=(mat,pos,vol=1)=>E.play({concrete:'hit_concrete',metal:'hit_metal',vehicle:'hit_body',wood:'hit_wood',foliage:'hit_wood',dirt:'hit_dirt',grass:'hit_dirt',sand:'hit_dirt',glass:'hit_glass',water:'hit_water',plastic:'hit_plastic',body:'hit_flesh'}[mat]||'hit_concrete',{pos,vol,cd:.025});
  return X}
