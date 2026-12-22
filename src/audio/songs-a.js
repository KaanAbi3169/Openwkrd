// Original compositions, part 1: boom bap, synthwave, title theme, tension layer.
import {nn,H,last} from './compose.js';
/* ---------- Radio Bordstein ---------- */
const BB1=[H('Eb3 G3 Bb3 D4'),H('Eb3 G3 Ab3 C4'),H('Eb3 Ab3 C4 G4'),H('F3 Ab3 B3 Eb4')],BB1b=[['C2','G1','Bb1','C2'],['Ab1','Eb2','Ab1','G1'],['F1','C2','Eb2','F1'],['G1','D2','F2','B1']];
export const betonblumen={id:'betonblumen',title:'Betonblumen',artist:'Kalle Kante',bpm:90,seed:11,swing:.34,human:.09,delay:[3,.32],duck:.72,
 sec:[['intro',4],['verse',16],['hook',8],['verse2',16],['hook',8],['break',4],['hook',8],['outro',4]],
 bar(S,i){const c=i%4,ch=BB1[c],hook=S.sec==='hook',br=S.sec==='break',intro=S.sec==='intro',out=S.sec==='outro';if(S.b%4===0)S.n('vinyl',0,0,64,.5);
  S.n('rhodes',0,ch,9,.62);if(c%2)S.n('rhodes',10,ch,5,.42);else S.n('rhodes',11,ch.slice(1),4,.36);
  if(!intro||i>1){const b=BB1b[c].map(nn);S.n('upright',0,b[0],2.6,.9);S.n('upright',i%8<4?3:5,b[0],1.4,.6);S.n('upright',7,b[1],2,.75);S.n('upright',10,b[2],2.6,.8);if(S.R()<.7)S.n('upright',14,b[3],1.6,.6)}
  if(!intro&&!br&&!out){S.d('kick_bb',['X..o..x...x.....','X.....x..ox.....','X..o..x...x..o..','X.....x..xx.....'][c]);S.d('snare_bb',last(S)?'....X.......X.oX':'....X.......X...',.85);S.d('ghost',S.R()<.6?'.......-.-......':'.......-......-.',.6);S.d('hat',i%2?'x.xox.x.xox.x.xo':'x.x.x.xox.x.x.x.',.4,.4);if(c===3)S.n('hato',14,0,1,.26,.4)}
  if(br){S.d('snare_bb','............X...',.5);S.d('hat','x...x...x...x...',.3)}
  if(hook){S.m('vibes',['G4:3 .:1 Bb4:2 C5:4 .:2 Eb5:2 D5:2','C5:6 .:2 G4:2 Bb4:2 C5:4','Ab4:3 .:1 C5:2 Eb5:4 .:2 D5:2 C5:2','B4:6 .:2 G4:2 B4:2 D5:4'][c],.62,{pan:-.3});if(c%2===0){const u=ch.map(x=>x+12).slice(0,3);S.n('horns',0,u,1.5,.5,.4);S.n('horns',3,u,2.5,.55,.4)}S.n('strings',0,[ch[1]+12,ch[3]+12],15,.3)}
  if(S.sec==='verse2'&&c===3)S.m('piano','.:8 Eb5:1 D5:1 B4:2 G4:4',.5,{pan:.3});if(S.sec==='verse'&&i>7&&c===1)S.m('piano','.:6 C5:2 Eb5:1 C5:1 Bb4:2 G4:4',.45,{pan:.3});
  if(S.sec.startsWith('verse')&&i===15||intro&&i===3)S.n('scratch',12,0,3,.42,.3);if(hook&&c===3)S.n('vox',12,nn('G4'),1.5,.3,-.3)}};
const NB=[H('A2 E3 C4 G4'),H('F2 C3 A3 E4'),H('D3 A3 C4 F4'),H('E2 D3 G#3 B3')];
export const nachtbus={id:'nachtbus',title:'Nachtbus 12',artist:'Molle & Der Schaffner',bpm:84,seed:12,swing:.3,human:.1,delay:[6,.35],duck:.7,
 sec:[['intro',4],['verse',16],['hook',8],['verse2',12],['hook',8],['outro',4]],
 bar(S,i){const c=i%4,ch=NB[c],hook=S.sec==='hook',v=S.sec.startsWith('verse');if(S.b%4===0)S.n('vinyl',0,0,64,.45);
  S.m('piano',['A4+C5+E5:2 .:4 A4+C5+E5:1 .:1 G4+C5+E5:3 .:5','F4+A4+C5:2 .:4 F4+A4+C5:1 .:1 E4+A4+C5:3 .:5','D4+F4+A4:2 .:4 D4+F4+A4:1 .:1 F4+A4+D5:3 .:5','E4+G#4+D5:2 .:4 E4+G#4+D5:1 .:1 E4+G#4+B4:3 .:5'][c],.55,{leg:1.2});
  if(S.sec!=='intro'){const r=[nn('A1'),nn('F1'),nn('D2'),nn('E1')][c];S.n('sub',0,r,5,.85);S.n('sub',6,r,1.5,.7);S.n('sub',10,r+(c===3?0:7),3,.75);if(i%2)S.n('sub',14,r,1.5,.6)}
  if(v||hook){S.d('kick_bb',i%2?'X.....x...x..o..':'X......xo.x.....');S.d('snare_bb',last(S)?'....X..-....X.x.':'....X..-....X...',.9);S.d('hat','x.o.x.o.x.o.x.oo',.38,-.4);if(c===2)S.n('hato',10,0,1,.24,-.4);if(hook)S.d('rim','..x..x....x..x..',.2,.4)}
  if(hook){S.n('strings',0,ch.map(x=>x+12).slice(1),15,.42);S.m('flute',['E5:4 C5:2 D5:2 E5:4 G5:2 E5:2','F5:3 E5:1 C5:6 .:2 A4:2 C5:2','D5:4 F5:2 E5:2 D5:4 C5:2 D5:2','E5:4 .:2 D5:2 B4:4 G#4:4'][c],.5,{pan:.25})}
  if(S.sec==='verse2'&&c>1)S.m('vibes',c===2?'.:8 A4:2 C5:2 D5:4':'E5:2 D5:2 B4:4 .:8',.42,{pan:.35});if(S.sec==='intro'&&i===3||v&&i===S.len-1)S.n('scratch',13,0,3,.38,-.3)}};
/* ---------- Neon FM ---------- */
const CH=[['F#1',H('F#3 A3 C#4 G#4')],['D1',H('F#3 A3 D4 E4')],['A1',H('E3 A3 C#4 E4')],['E1',H('E3 G#3 B3 F#4')]];
export const chromherz={id:'chromherz',title:'Chromherz',artist:'Vektor Nacht',bpm:104,seed:21,delay:[3,.42],duck:.42,
 sec:[['intro',8],['verse',16],['pre',4],['chorus',16],['verse2',8],['pre',4],['chorus',16],['outro',8]],
 bar(S,i){const c=i%4,[r,ch]=CH[c],R0=nn(r)+12,cho=S.sec==='chorus',pre=S.sec==='pre',v=S.sec.startsWith('verse');
  S.n(cho?'padbright':'pad',0,ch,15.5,cho?.6:.7);
  const A=[0,2,1,3,2,1,3,2],oct=i%8<4?12:24;if(S.sec!=='verse'||i>7)for(let k=0;k<16;k++)S.n('arp',k,ch[A[k%8]]+oct,.9,(k%4?.34:.5)*(S.sec==='intro'?Math.min(1,.3+i*.1):1),k%2?.45:-.45);
  if(S.sec!=='intro'||i>3)for(let k=0;k<16;k+=2)S.n('bass_syn',k,R0+(k%4===2&&!v?12:0)+(k===14&&c===3?2:0),1.6,k%4?.68:.85);
  if(v||cho||pre&&i<3){S.d('kick_syn',cho?'X...X...X...X...':'X.......X.x.....');S.d('snare_gate','....X.......X...',.8);S.d('hat','x.x.x.x.x.x.x.x.',.32,.3);if(cho)S.d('hato','..x...x...x...x.',.24,-.3)}
  if(pre&&i===3){S.d('tom','........x.x.xxxx',.8);S.d('snare_gate','X...X...X.X.XXXX',.5)}if(cho&&i%8===0)S.n('crash',0,0,8,.4,.3);if(v&&last(S))S.d('tom','............x.xx',.6);
  if(cho)S.m('lead',['C#5:6 A4:2 G#4:2 A4:2 C#5:4','D5:6 C#5:2 A4:4 F#4:4','E5:6 C#5:2 B4:2 C#5:2 E5:4',i>7?'F#5:4 E5:4 G#5:8':'G#4:4 B4:4 F#5:4 E5:4'][c],.62);
  if(S.sec==='verse2')S.m('vibes',['C#5:4 .:4 A4:4 .:4','F#5:4 .:4 E5:4 .:4','C#5:4 .:4 E5:4 .:4','B4:4 .:4 G#4:4 .:4'][c],.4,{pan:.3})}};
const KA=[['D1',H('F3 A3 C4 E4')],['Bb0',H('F3 Bb3 D4 A4')],['F1',H('F3 A3 C4 G4')],['C1',H('E3 G3 C4 D4')],['G1',H('G3 Bb3 D4 F4')],['Bb0',H('F3 Bb3 D4 F4')],['A0',H('E3 A3 D4 G4')],['A0',H('E3 A3 C#4 G4')]];
export const kuestenautobahn={id:'kuestenautobahn',title:'Küstenautobahn 84',artist:'Laser Lothar',bpm:116,seed:22,delay:[3,.4],duck:.42,
 sec:[['intro',8],['verse',16],['chorus',16],['break',8],['chorus',16],['outro',8]],
 bar(S,i){const [r,ch]=KA[i%8],R0=nn(r)+12,cho=S.sec==='chorus',br=S.sec==='break';S.n('padbright',0,ch,15.5,.55);
  if(!br&&(S.sec!=='intro'||i>3))for(let k=0;k<16;k++)S.n('bass_syn',k,R0+((k%4===2||k%8===7)?12:0),.85,k%4?.55:.82);
  if(!cho)for(const k of [0,3,6,8,11,14])S.n('arp',k,ch[(k*5+i)%4]+12+(k>8?12:0),1.6,.45,k%2?.45:-.45);
  if(!br&&S.sec!=='intro'){S.d('kick_syn','X...X...X...X...');S.d('snare_gate','....X.......X...',.8);S.d('hat','xoxoxoxoxoxoxoxo',.28,.3)}if((S.sec==='intro'||br)&&i>5)S.d('tom',i%2?'x.x.x.x.xxxxxxxx':'x...x...x.x.x.x.',.7);
  if(cho&&i%8===0||br&&i===0)S.n('crash',0,0,8,.4,-.3);if(br){S.d('kick_syn','X.......X.......',.8);S.n('strings',0,ch.map(x=>x+12),15.5,.4)}
  const M=['A4:3 D5:3 F5:4 E5:2 D5:4','D5:6 C5:2 Bb4:4 A4:4','C5:3 F5:3 A5:4 G5:2 F5:4','E5:6 G5:2 E5:4 C5:4','D5:3 G5:3 Bb5:4 A5:2 G5:4','F5:6 E5:2 D5:4 F5:4','E5:8 D5:4 E5:4','C#5:6 E5:2 A5:8'];if(cho)S.m('lead',M[i%8],.6);if(br)S.m('flute',M[i%8],.45)}};
/* ---------- title theme ---------- */
const TH=[H('D3 A3 C4 F4'),H('Bb2 F3 A3 D4'),H('G2 D3 Bb3 F4'),H('A2 G3 C#4 E4')];
export const thema={id:'thema',title:'Bordstein',artist:'Titelthema',bpm:78,seed:61,swing:.18,human:.05,delay:[3,.42],duck:.6,loop:true,
 sec:[['intro',4],['a',8],['b',16],['a',4]],
 bar(S,i){const c=i%4,ch=TH[c];S.n('pad',0,ch,15.5,.75);if(S.b%4===0)S.n('vinyl',0,0,64,.3);
  S.m('piano',['A4:2 D5:2 F5:2 E5:4 .:2 D5:2 A4:2','D5:2 F5:2 A5:2 G5:4 .:2 F5:2 D5:2','D5:2 G5:2 Bb5:2 A5:4 .:2 G5:2 F5:2','E5:6 C#5:2 A4:6 .:2'][c],.5,{pan:.2});
  if(S.sec!=='intro'){const r=[nn('D2'),nn('Bb1'),nn('G1'),nn('A1')][c];S.n('sub',0,r,6,.85);S.n('sub',7,r,2.5,.7);S.n('sub',11,r+(c===3?-2:7),4,.65);S.d('kick_bb',c%2?'X......x..x.....':'X......x........',.95);S.d('snare_bb','....X.......X...',.72);S.d('hat','x.xox.xox.x.x.xo',.3,-.35);if(i%8===7)S.d('tom','..........x.x.xx',.5)}
  if(S.sec==='b'){S.n('strings',0,ch.slice(1).map(x=>x+12),15.5,.45);S.m('horns',['D4+A4:6 .:2 F4+A4:4 E4+A4:4','F4+Bb4:8 D4+Bb4:8','G4+Bb4:6 .:2 F4+Bb4:4 D4+Bb4:4','E4+A4:8 C#4+A4:8'][c],.42);if(i%8===0){S.n('taiko',0,0,8,.7);S.n('crash',0,0,8,.25)}}}};
/* ---------- tension layer: lv = minimum level (1..3) at which the event sounds ---------- */
const TC=[H('E3 G3 B3'),H('E3 G3 C4'),H('F3 A3 C4'),H('D3 F#3 A3')],TR=['E2','C2','F2','D2'].map(nn),TO=[0,0,2,0,1,0,2,0,0,0,2,0,1,2,1,0];
export const spannung={id:'spannung',title:'',artist:'',bpm:128,seed:71,delay:[3,.4],duck:.6,loop:true,
 sec:[['a',8],['b',8],['a',8],['c',8]],
 bar(S,i){const c=(i>>1)%4,r=TR[c],ch=TC[c],hot=S.sec!=='a',up=ch.map(x=>x+12);
  for(let k=0;k<16;k+=2)S.n('bass_syn',k,r+(k===14&&i%2?12:0),1.3,k%4?.5:.72,0,1);S.d('tick','x.x.x.x.x.x.x.x.',.34,.4,1);if(i%2===0)S.n('pad',0,ch,31,.55,0,1);if(i%4===0)S.n('taiko',0,0,8,.7,0,1);if(i%4===3)S.d('conga','..........x..x..',.4,-.4,1);
  S.d('kick_909','X.....x.X...x...',.85,0,2);S.d('snare_bb','....x.......x...',.6,0,2);S.d('hat','xoxxxoxxxoxxxoxx',.3,-.4,2);for(let k=0;k<16;k++)S.n('stringst',k,ch[TO[k]]+12+(hot&&k%8===6?12:0),.8,k%4?.42:.62,k%2?.4:-.4,2);
  S.d('taiko',i%2?'x..x..x.x.x.x.xx':'X..x..x.X..x..x.',.6,0,3);if(i%4===0){S.n('horns',0,up,3,.8,0,3);S.n('crash',0,0,8,.35,0,3)}if(i%4===2){S.n('horns',0,up,1.4,.7,0,3);S.n('horns',3,up,1.4,.7,0,3);S.n('horns',6,up,6,.8,0,3)}
  if(hot&&i%2)S.m('lead',['E5:4 G5:4 F#5:4 E5:4','C5:4 E5:4 D5:8','F5:4 A5:4 G5:4 F5:4','D5:4 F#5:4 E5:4 D5:4'][c],.4,{lv:3})}};
