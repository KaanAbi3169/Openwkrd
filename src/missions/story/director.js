// Camera and body language of a conversation. Every line gets a shot (two-shot, over the shoulder, close-up, low angle), long lines a look at
// the listener; the camera stays on one side of the line between the speakers and out of walls and people. The speaker gestures to fit the words.
import * as THREE from 'three';
import {clamp} from '../../core/util.js';import {moodOf} from '../../actors/face.js';
const V=()=>new THREE.Vector3(),UP=1.62,GAP=.24;
/** clips that fit a sentence, first match wins; the loops talk1/talk2 are the fallback */
const WORDS=[[/^(nein|nie|niemals|niemand|auf keinen|kein\b|nicht\b|vergiss)/i,'g_no'],[/^(ja\b|klar|gut\b|na also|einverstanden|abgemacht|stimmt|genau|deal|eben\b)/i,'g_nod'],
  [/keine ahnung|weiß (ich )?nicht|vielleicht|egal|irgendw|von mir aus|na ja|so ist|was soll/i,'g_shrug'],[/^…|gottes willen|ach,? kind|leider|vermiss|mein vater|gestorben/i,'g_sigh'],
  [/\b(erstens|zweitens|zwei|drei|vier|fünf|regel|prozent|hundert\w*|tausend\w*|millionen?)\b/i,'g_count'],[/\b(drüben|da oben|da hinten|dort|draußen|straßen? weiter|hinter|nördlich|oben auf|unten am|steht)\b/i,'g_there'],
  [/\b(hör zu|pass auf|komm|nimm|bring|geh|hol|mach|halt|sag|lass|fahr|merk)\b/i,'g_point'],[/\?$/,'g_ask'],[/\b(ich|mir|mich|mein\w*)\b/i,'g_chest'],[/\b(du|dir|dich|sie|ihnen)\b/i,'g_lean']];
export function gesture(text,mood,n=0){if(mood==='angry'||/!.*!|!$/.test(text)&&text.length<60)return'talk_angry';for(const [re,g] of WORDS)if(re.test(text))return g;return n&1?'talk2':'talk1'}
/** how someone stands while listening */
const STANCE={kralle:'idle_hips',brandl:'idle_cross',ede:'idle_hips',falkenhorst:'idle_cross',jo:'listen',voltage:'idle_cross',vip:'idle_cross'};

export class Director{
  constructor(run,partner){this.run=run;this.G=run.G;this.w=partner;this.side=0;this.n=0;this.last=null;this.shot='';this.t=0;this.end=0;this.todo=[];this.hold=0;this.log=[];this.held=[];this.a=V();this.b=V();this.stood=new Map()}
  /** the person behind a cast id, or null for a voice on the phone */
  who(id){const r=this.run,w=this.w;if(id==='mika')return this.G.player;if(w&&w._cast===id)return w;const a=r.named['npc_'+id];return a&&!a.dead&&!a.removed&&a.pos.distanceTo(this.G.player.pos)<14?a:null}
  head(a,o){if(a.model?.headPos&&a.visible!==false&&a.model.anim&&!a.model.anim.first){a.model.headPos(o);if(Math.abs(o.x-a.pos.x)+Math.abs(o.z-a.pos.z)<1.6)return o}return o.set(a.pos.x,a.pos.y+UP*(a.look?.scale||1),a.pos.z)}
  /** free share (0..1) of the way from a head to the camera; people other than `not` count as walls */
  free(h,p,not){const dx=p.x-h.x,dy=p.y-h.y,dz=p.z-h.z,l=Math.hypot(dx,dy,dz)||1,r=this.G.collision.raycast(h.x,h.y,h.z,dx/l,dy/l,dz/l,l+GAP);let q=r?Math.min(1,Math.max(0,r.t-GAP)/l):1;
    for(const a of this.G.actors.list){if(!a||a.removed||a.vehicle||not.includes(a)||Math.abs(a.pos.y+1-h.y)>1.6)continue;const ax=a.pos.x-h.x,az=a.pos.z-h.z,u=clamp((ax*dx+az*dz)/(l*l));if(u>.05&&Math.hypot(ax-dx*u,az-dz*u)<.42)q=Math.min(q,Math.max(0,u-.42/l))}
    return q}
  /** a shot of kind `k` on speaker S with listener L: position, aim, height of the picture at the subject (m), slow travel */
  frame(k,S,L,side){const s=this.head(S,this.a),l=this.head(L,this.b),dx=l.x-s.x,dz=l.z-s.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,nx=-uz*side,nz=ux*side,asp=this.G.camera3.aspect||1.7;const at=(u,n,y)=>new THREE.Vector3(s.x+ux*u+nx*n,s.y+y,s.z+uz*u+nz*n),not=[S];let p,look,ext,mv;
    if(k==='two'){not.push(L);const a=asp<1?.5:1.15,D=Math.max(2.3,d*.8+1.5);p=at(d/2+Math.cos(a)*D*(this.n&2?-1:1),Math.sin(a)*D,-.1);look=at(d/2,0,-.3);ext=asp<1?(d*.5+1)/.95:Math.max(1.55,(d+1)/asp);mv=at(d/2+Math.cos(a-.09)*D*.97*(this.n&2?-1:1),Math.sin(a-.09)*D*.97,-.12);mv.sub(p)}
    else if(k==='ots'){not.push(L);p=at(d+.62,.44,.07);look=at(.04,.1,-.2);ext=1.12;mv=at(d+.42,.4,.05).sub(p)}
    else if(k==='low'){const D=Math.min(1.7,Math.max(1.1,d*.9));p=at(D*.82,D*.57,-.62);look=at(0,0,-.13);ext=.98;mv=at(D*.74,D*.5,-.6).sub(p)}
    else if(k==='high'){p=at(1.5,1.1,.75);look=at(0,0,-.25);ext=1.3;mv=at(1.35,1,.7).sub(p)}
    else{const D=k==='react'?1.45:1.25,a=d<1.75?.62:.36;p=at(Math.cos(a)*D,Math.sin(a)*D,.0);look=at(0,.02,k==='react'?-.17:-.11);ext=k==='react'?.86:.66;mv=at(Math.cos(a)*D*.9,Math.sin(a)*D*.9,-.01).sub(p)}
    const base=k==='two'?at(d/2,0,0):s,q=this.free(base,p,not);return{k,p,look,ext,mv,q,from:base.clone()}}
  /** side of the line with more room; kept for the whole conversation */
  pick(S,L){let best=-1;for(const c of [1,-1]){let q=this.frame('two',S,L,c).q*1.2+this.frame('ots',S,L,c).q+this.frame('ots',L,S,-c).q+this.frame('close',S,L,c).q;if(q>best+.05){best=q;this.side=c}}}
  /** which side to film S from so that the camera stays where it is; a third person is filmed from the same side of the player-partner line */
  sideOf(S,L){const p=this.G.player,w=this.w;if(!w||!this.side)return this.side||1;if(S===p&&L===w)return this.side;if(S===w&&L===p)return-this.side;
    const sg=q=>Math.sign((q.x-p.pos.x)*(w.pos.z-p.pos.z)-(q.z-p.pos.z)*(w.pos.x-p.pos.x)),want=sg(this.frame('ots',p,w,this.side).p);let best=1,top=-1;for(const c of[1,-1]){const f=this.frame('close',S,L,c),v=f.q+(sg(f.p)===want?1:0)+(sg(this.frame('ots',S,L,c).p)===want?1:0);if(v>top){top=v;best=c}}return best}
  /** order of attempts; a blocked camera moves closer, but never nearer than `min` metres */
  shoot(list,S,L){const cam=this.G.camera;if(!cam?.cut||!S)return false;const sd=this.sideOf(S,L);let ok=null;
    for(const k of list){const f=this.frame(k,S,L,sd),D=f.p.distanceTo(f.from),min=k==='two'?1.9:.8;if(f.q<.999){if(D*f.q<min)continue;f.p.lerp(f.from,1-f.q);f.mv.set(0,0,0)}ok=f;break}
    if(!ok)return false;const D=ok.p.distanceTo(ok.look),fov=clamp(2*Math.atan(ok.ext/2/D)*180/Math.PI,16,58),T=clamp(this.end-this.t,2.5,12);
    cam.cut({pos:ok.p,look:ok.look,fov});cam.cut({pos:ok.p.clone().add(ok.mv),look:ok.look,fov:fov*.985,dur:T,ease:'linear'});this.shot=ok.k;this.log.push(ok.k);this.light(sd);return true}
  /** a new line starts */
  line(l){const id=l.id,text=l.text||'',S=this.who(id),p=this.G.player,w=this.w,mood=l.mood||moodOf(text);this.t=0;this.end=text.length/55+2.2+text.length*.045;this.todo.length=0;this.n++;
    const L=S?(this.last&&this.last!==S&&!this.last.removed?this.last:S===p?w:p):null;
    if(S){this.act(S,gesture(text,mood==='neutral'?null:mood,this.n),text);for(const a of new Set([p,w,L])){if(!a||a===S||a.vehicle)continue;this.listen(a,S)}}
    if(this.hold>0){this.hold--;if(S)this.last=S;return}
    if(!S){if(this.shot!=='react'&&w===null)this.shoot(['react','close'],p,{pos:new THREE.Vector3(p.pos.x+Math.sin(p.yaw)*2,p.pos.y,p.pos.z+Math.cos(p.yaw)*2)});return}
    if(!L||L===S){this.last=S;return}
    if(!this.side&&w)this.pick(p,w);
    const hot=mood==='angry'||mood==='fear'||mood==='sad',same=this.last===S,long=text.length>92;let k;
    if(this.n===1)k=['two','ots','close'];else if(hot)k=mood==='angry'?['low','close','ots']:['close','ots'];else if(same)k=this.shot==='close'?['ots','close']:['close','ots'];else if(this.n%6===0)k=['two','ots','close'];else if(text.length<26&&this.n>2)k=['close','ots'];else k=['ots','close'];
    if(!this.shoot([...k,'react','high'],S,L)&&this.run.ots)try{this.run.ots(S,L,1)}catch{}
    if(this.n===1&&text.length>40)this.todo.push([this.end*.46,()=>this.shoot(['ots','close'],S,L)]);
    if(long){this.todo.push([this.end*.58,()=>this.shoot(['react'],L,S)]);this.todo.push([this.end*.58+1.7,()=>this.shoot(['close','ots'],S,L)])}
    this.last=S}
  /** somebody with orders of their own (guard, follow) stands still while talking */
  quiet(a){if(a.brain&&a!==this.G.player){this.held.push([a,a.brain]);a.brain=null}}
  /** soft key light from the side the speaker looks to; weaker at night, stronger in the shade */
  light(on){const k=this.G.characters?.key;if(!k)return;if(on){const s=this.G.sky||{};k.set(-.52*on,.4,.755,.5-.33*(s.night||0))}else k.w=0}
  /** gesture of the speaker, then small beats until the line ends */
  act(a,g,text){if(a.vehicle||a.sitting||a.isDown||a.dead||a.pose&&/^(sit|bench|lie|cuffed|kneel)/.test(a.pose))return;if(this.stood.has(a))a.idleClip=this.stood.get(a);const d=a.play?.(g,{upper:true});
    if(g[1]==='_'&&text.length>60)this.todo.push([1.9,()=>a.play?.(this.n&1?'talk1':'talk2',{upper:true})]);this.todo.push([Math.min(this.end-.5,text.length/55+1.1+text.length*.02),()=>this.rest(a)]);return d}
  rest(a){a?.model?.stop?.('upper')}
  listen(a,S){this.rest(a);const h=this.head(S,this.a);a.glance?.(h.x,h.y,h.z,8);if(!this.stood.has(a))this.stood.set(a,a.idleClip??null);const c=a===this.G.player?this.n%7>3?'idle_cross':null:STANCE[a._cast]||null;if(c)a.idleClip=c}
  update(dt){this.t+=dt;for(let i=this.todo.length-1;i>=0;i--)if(this.t>=this.todo[i][0]){const f=this.todo.splice(i,1)[0][1];try{f()}catch(e){console.warn('[director]',e)}}}
  /** everyone back to normal */
  done(){this.todo.length=0;this.light(0);for(const [a,b] of this.held)if(!a.brain&&!a.dead)a.brain=b;this.held.length=0;for(const [a,c] of this.stood){a.idleClip=c;this.rest(a)}this.rest(this.G.player);this.stood.clear()}
}
