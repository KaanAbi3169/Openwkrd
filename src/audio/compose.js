// Pattern language -> flat event list.
import {rng} from './dsp.js';
const NN={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const N=s=>{let v=NN[s[0]],i=1;while(s[i]==='#'||s[i]==='b'){v+=s[i]==='#'?1:-1;i++}return v+12*(+s.slice(i)+1)};
const Nx={};export const nn=s=>Nx[s]??(Nx[s]=N(s)),H=s=>s.split(' ').map(nn);
const VEL={x:.8,X:1,o:.5,'-':.28};
const flat=sec=>{const r=[];for(const [n,l] of sec)for(let i=0;i<l;i++)r.push([n,i,l]);return r};
// S (one bar): S.n(inst,step,note,dur,vel,pan,lv) S.d(inst,'x..o',vel) S.m(inst,'C4:2 .:2 …',vel,{at,tr,pan}) S.sec S.i (bar in section) S.len S.R (rng, per bar) S.b (absolute bar)
/** expand a song to a flat, time-sorted event list [{t (s), inst, n, d (s), v, p, lv}] */
export function compose(song){const spb=song.spb||16,st=60/song.bpm/4,ev=[],F=flat(song.sec);
  F.forEach(([sec,i,len],b)=>{const R=rng(song.seed*1000+b*37),J=rng(b*91+7);
    const n=(inst,step,note,dur=1,v=.8,p=0,lv=0)=>{const sw=step%2===1?(song.swing||0):0,h=(song.human||0)*(J()-.5);ev.push({t:Math.max(0,(b*spb+step+sw+h)*st),inst,n:note,d:+(dur*st).toFixed(3),v:v*(1-(song.human?J()*.12:0)),p,lv})};
    const S={sec,i,len,b,R,n,d(inst,pat,v=1,p=0,lv=0){for(let k=0;k<pat.length;k++){const q=VEL[pat[k]];if(q)n(inst,k,0,1,q*v,p,lv)}},
      m(inst,str,v=.8,{at=0,tr=0,pan=0,lv=0,leg=.92}={}){let s=at;for(const w of str.split(/\s+/)){if(!w)continue;const [a,d]=w.split(':'),L=+d;if(a!=='.')n(inst,s,a.includes('+')?a.split('+').map(x=>nn(x)+tr):nn(a)+tr,L*leg,v,pan,lv);s+=L}}};
    song.bar(S,i)});
  ev.sort((a,b)=>a.t-b.t);let q=0;return{ev,dur:F.length*spb*st,bars:F.length,barDur:spb*st,starts:song.sec.map(([n,l])=>{const r={n,b:q};q+=l;return r})}}
export const last=(S,k=8)=>S.i%k===k-1;
