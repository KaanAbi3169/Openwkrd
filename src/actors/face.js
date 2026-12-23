// Face of one person: blinking, glances, moods and speech as weights for the face targets (tools/head_export.py). No objects are created per frame.
//   model.face.say(text,seconds)  .mood(name,strength=1,seconds=0)  .pain(k)  .look(x,y)|.look(null)
const MOOD={neutral:{},smile:{smile:.75,squint:.35,browUp:.15},grin:{smile:1,squint:.5,stretch:.15,jaw:.06},angry:{browDown:1,squint:.55,press:.45,frown:.25},surprise:{browUp:1,wide:.9,jaw:.3,funnel:.2},pain:{browDown:.9,squint:1,blink:.35,stretch:.75,jaw:.14},focus:{browDown:.45,squint:.4,press:.25},sad:{browUp:.45,frown:.8,blink:.12},fear:{browUp:.8,wide:1,stretch:.5,jaw:.15}};
/** letters -> mouth shapes: a (open) e (wide) o (round) u (narrow) m (closed) f (teeth on lip) s (almost closed) */
const SHAPE={a:{jaw:.55,stretch:.12},e:{jaw:.26,stretch:.42,smile:.12},o:{jaw:.38,funnel:.7},u:{jaw:.16,pucker:.8},m:{press:.75},f:{jaw:.07,press:.3,stretch:.2},s:{jaw:.10,stretch:.3},l:{jaw:.22,stretch:.1}};
const LET={a:'a',ä:'e',e:'e',i:'e',y:'e',o:'o',ö:'u',u:'u',ü:'u',m:'m',b:'m',p:'m',f:'f',v:'f',w:'f',s:'s',z:'s',c:'s',t:'s',d:'l',n:'l',l:'l',r:'l',g:'l',k:'l',h:'a',j:'e',x:'s',q:'u',ß:'s'};
/** mood of a spoken line, unless the script names one */
export const moodOf=t=>/\b(tot|angst|bitte nicht|hilfe)\b/i.test(t)?'fear':/\b(leid|vermiss|gestorben|allein|verloren)/i.test(t)?'sad':/!.*!|\b(verdammt|raus|schnauze|sofort|halt|weg da)\b.*!/i.test(t)?'angry':/^(was|wie bitte|oh|endlich)\b.*[?!]|\?!/i.test(t)?'surprise':/\b(danke|schön|schöne|kuchen|kind|junge|gern|glückwunsch|na also)\b/i.test(t)?'smile':/\?/.test(t)?'focus':'neutral';
export class Face{
  constructor(names){this.names=names;this.n=names.length;this.at={};names.forEach((k,i)=>this.at[k]=i);this.w=new Float32Array(this.n);this.goal=new Float32Array(this.n);this.t=Math.random()*9;this.next=1+Math.random()*3;this.bl=0;this.gx=this.gy=this.tx=this.ty=0;this.gl=1;this.m='neutral';this.mk=0;this.mt=0;this.seq=null;this.st=0;this.sl=0;this.hurt=0;this.lk=null}
  say(text,sec){const s=[];for(const c of String(text||'').toLowerCase()){const k=LET[c];if(k){if(s[s.length-1]!==k)s.push(k)}else if(s.length&&s[s.length-1]!=='')s.push('')}this.seq=s.length?s:null;this.st=0;this.sl=sec||Math.max(.5,s.length*.075)}
  hush(){this.seq=null}
  get talking(){return!!this.seq}
  mood(n,k=1,sec=0){this.m=MOOD[n]?n:'neutral';this.mk=k;this.mt=sec||1e9}
  pain(k=1){this.hurt=Math.max(this.hurt,k)}
  look(x,y){this.lk=x===null||x===undefined?null:[Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y||0))]}
  put(o,k){for(const n in o){const i=this.at[n];if(i!==undefined)this.goal[i]+=o[n]*k}}
  write(M,o,dt,anim){const g=this.goal;g.fill(0);this.t+=dt;
    if((this.mt-=dt)<=0){this.m='neutral';this.mt=1e9}
    const dead=anim&&anim.down&&anim.dead;this.put(MOOD[this.m],this.mk);if(this.hurt>0){this.put(MOOD.pain,this.hurt);this.hurt=Math.max(0,this.hurt-dt*1.4)}
    // breathing life into a still face
    const t=this.t;g[this.at.browUp]+=.05+.05*Math.sin(t*.7)*Math.sin(t*.31);g[this.at.smile]+=.04*Math.max(0,Math.sin(t*.23));
    if(this.seq){this.st+=dt;const f=this.st/this.sl*this.seq.length,i=f|0;if(i>=this.seq.length)this.seq=null;else{const u=f-i,a=this.seq[i],b=this.seq[i+1]||'',e=u*u*(3-2*u);if(a)this.put(SHAPE[a],1-e);if(b)this.put(SHAPE[b],e);g[this.at.browUp]+=.14*Math.max(0,Math.sin(t*3.1))}}
    // eyes: quick jumps with rests between them
    if((this.gl-=dt)<=0){this.gl=.5+Math.random()*2.6;this.tx=(Math.random()-.5)*.7;this.ty=(Math.random()-.5)*.3;if(Math.abs(this.tx)>.3&&Math.random()<.5)this.next=Math.min(this.next,.02)}
    const lx=this.lk?this.lk[0]+this.tx*.12:this.tx,ly=this.lk?this.lk[1]+this.ty*.12:this.ty,q=1-Math.exp(-dt*38);this.gx+=(lx-this.gx)*q;this.gy+=(ly-this.gy)*q;
    if((this.next-=dt)<=0){this.next=2+Math.random()*4.2;this.bl=.0001}let bl=0;if(this.bl>0){this.bl+=dt;const u=this.bl;bl=u<.07?u/.07:u<.10?1:u<.22?1-(u-.10)/.12:0;if(u>.22)this.bl=0}
    const w=this.w,k=1-Math.exp(-dt*14),ks=1-Math.exp(-dt*26);for(let i=0;i<this.n;i++)w[i]+=(Math.min(1,g[i])-w[i])*(this.seq?ks:k);
    M.set(w,o);M[o+this.at.blink]=dead?.75:Math.min(1,Math.max(w[this.at.blink],bl));M[o+this.at.lookX]=dead?0:this.gx;M[o+this.at.lookY]=dead?0:this.gy}
}
