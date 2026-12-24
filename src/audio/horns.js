// Horns: one voice per vehicle, held as long as somebody presses. Attack, seamless sustain and release are part of the recipe (kit-horns.js).
// H.press(v,secs) keeps the horn of vehicle v sounding for secs more seconds; repeated calls join without a gap. H.honk(v,mood) plays a driver's pattern.
const MODEL={compact:'compact',hatchback:'hatch',sedan:'sedan',wagon:'wagon',minivan:'minivan',taxi:'taxi',coupe:'coupe',limo:'limo',suv:'suv',pickup:'pickup',offroad:'offroad',sport:'sport',roadster:'roadster',muscle:'muscle',police:'police',policesuv:'police',van:'van',bike1:'chopper',bike2:'bike',bus:'bus',truck:'truck',firetruck:'fire',ambulance:'ambulance',monster:'monster',boat:'boat'};
const FAMILY={compact:'compact',sedan:'sedan',v8:'pickup',sport:'sport',diesel:'van',chopper:'chopper',bike:'bike',boat:'boat'};
/** pressed, released, pressed ... in seconds, chosen by mood */
const MOOD={tap:()=>[.1+.08*Math.random()],double:()=>[.11,.1,.16+.08*Math.random()],greet:()=>[.09,.09,.09,.16,.2],annoyed:()=>[.45+.35*Math.random()],angry:()=>[.35,.12,1.1+.9*Math.random()],furious:()=>[.3,.1,.3,.1,1.9+1.2*Math.random()],panic:()=>[1.6+1.4*Math.random()]};
export const hornOf=v=>{const M=v&&v.M||v||{},id=v&&v.model||M.id;if(M.horn)return'horn_'+M.horn;if(M.kind==='heli')return null;return'horn_'+(MODEL[id]||(M.mass>7000?'truck':M.mass>3500?'bus':FAMILY[M.engine]||'sedan'))};
export function createHorns(G,E){
  const on=new Map(),seq=[],far=[];const H={on};
  const tune=v=>v._hornT??(v._hornT=1+(((v.id||0)*37%17)/8-1)*.013);
  H.press=(v,secs=.3,vol=1)=>{if(!v||!v.pos||v.wrecked)return;const t=E.now();let q=on.get(v);if(!q){const n=hornOf(v);if(!n||E.gainAt(v.pos,9)<=0&&!v.isPlayer)return;q={l:E.loop(n,{pos:v.pos,vol:0},'horn'),until:0,vol};on.set(v,q)}q.vol=vol;q.until=Math.max(q.until,t+Math.max(.09,secs));place(v,q)};
  const place=(v,q)=>{const d=v.dmg?.front||0,mine=v===G.player?.vehicle;q.l.set({pos:v.pos,vol:q.vol*(mine?.62:1)*(1-.45*d),rate:tune(v)*(1-.07*Math.max(0,d-.3))*(d>.6?1+.02*Math.sin(E.now()*31):1)})};
  /** a driver's pattern; returns its length in seconds */
  H.honk=(v,mood='tap')=>{const p=(MOOD[mood]||MOOD.tap)();if(seq.some(s=>s.v===v))return 0;seq.push({v,p,i:0,t:E.now()});return p.reduce((a,b)=>a+b,0)};
  /** old call play('horn',{pos}): the vehicle standing there honks */
  H.at=(pos,secs=.5,vol=1)=>{let b=null,m=16;for(const v of G.vehicles?.list||[]){const d=(v.pos.x-pos.x)**2+(v.pos.z-pos.z)**2;if(d<m){m=d;b=v}}if(b){H.press(b,secs,vol);return true}return false};
  /** traffic somewhere behind the next corner: a random type of car, one or two short presses */
  const TYPES=['compact','hatch','sedan','taxi','taxi','wagon','van','coupe','bus','suv'];
H.far=(pos,vol=1)=>{const n='horn_'+TYPES[Math.random()*TYPES.length|0],p={x:pos.x,y:pos.y,z:pos.z},t=E.now(),d=.12+.3*Math.random(),rate=.96+.08*Math.random();far.push({n,p,vol,rate,t0:t,t1:t+d,l:null});if(Math.random()<.4)far.push({n,p,vol,rate,t0:t+d+.11,t1:t+d+.25+.2*Math.random(),l:null})};
  H.stop=v=>{const q=on.get(v);if(q){q.l.stop(.06);on.delete(v)}};
  H.update=()=>{const t=E.now();
    for(let i=seq.length-1;i>=0;i--){const s=seq[i];while(s.i<s.p.length&&t>=s.t){if(s.i%2===0&&!s.v.wrecked&&!s.v.removed)H.press(s.v,s.p[s.i]);s.t+=s.p[s.i++]}if(s.i>=s.p.length)seq.splice(i,1)}
    for(let i=far.length-1;i>=0;i--){const q=far[i];if(!q.l&&t>=q.t0)q.l=E.loop(q.n,{pos:q.p,vol:q.vol,rate:q.rate},'horn');if(t>=q.t1){q.l?.stop(.06);far.splice(i,1)}}
    const me=G.player?.vehicle;if(me&&me.controls?.horn)H.press(me,.12);
    for(const [v,q] of on)if(t>=q.until||v.wrecked||v.removed)H.stop(v);else place(v,q)};
  return H}
