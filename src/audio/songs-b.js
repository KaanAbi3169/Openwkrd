// Original compositions, part 2: techno, drum'n'bass, house, bossa, polka, waltz.
import {nn,H,last} from './compose.js';
/* ---------- Hafen Bass ---------- */
const AC=['F2 . F2 G#2 . F2 F3 . C3 F2 . D#2 F2 . G#2 C3','F2 F2 . F3 . F2 G#2 . F2 . D#3 C3 . F2 F2 G#2'].map(p=>p.split(' '));
export const kranballett={id:'kranballett',title:'Kranballett',artist:'DJ Poller',bpm:134,seed:31,delay:[3,.5],duck:.2,
 sec:[['intro',8],['build',16],['drop',24],['down',12],['drop2',24],['outro',8]],
 bar(S,i){const s=S.sec,drop=s.startsWith('drop'),dn=s==='down',F=nn('F1'),e=last(S);
  if(!dn){S.d('kick_909',e?'X...X...X.....x.':'X...X...X...X...');for(const k of [2,6,10,14])S.n('rumble',k,F+(k===14&&i%4===3?3:0),1.8,.75)}
  if(!dn&&(s!=='intro'||i>3)){S.d('hato','..x...x...x...x.',.42,.15);S.d('hat','x-o-x-o-x-o-x-o-',.26,-.4)}if(drop||s==='build'&&i>7)S.d('clap','....X.......X...',.62);if(drop&&i>7)S.d('ride','x.x.x.x.x.x.x.x.',.2,.4);
  if(drop||s==='build'){S.d('tick','...x..x....x..x.',.3,.45);S.d('conga','.......o..x....o',.28,-.45)}
  const lv=s==='build'?(i>11?2:i>5?1:0):s==='drop'?(i>15?3:2):s==='drop2'?(i%8>3?3:2):s==='outro'?0:-1;
  if(lv>=0)AC[S.b%8>3?1:0].forEach((x,k)=>{if(x!=='.')S.n('acid',k,lv*100+nn(x),k%4===2?1.7:.9,.42,.15)});
  if(drop||dn){const C=i%8<4?H('F3 G#3 C4 D#4'):H('F3 G#3 C#4 F4');if(i%2===0)S.n('stab',3,C,1.2,.55,-.2);if(i%4===2)S.n('stab',11,C,1.2,.42,.4)}
  if(dn){S.n('pad',0,[H('F3 G#3 C4 G4'),H('C#3 F3 G#3 C4'),H('D#3 G3 A#3 F4'),H('C3 F3 G3 A#3')][(i>>1)%4],15.8,.9);if(i>7)S.d('clap',i===11?'X.X.X.X.XXXXXXXX':'X...X...X...X...',.35);if(i===10)S.n('riser',0,0,32,.42)}
  if((drop||dn)&&i===0){S.n('crash',0,0,8,.42);S.n('boom',0,0,8,.7)}}};
const DN=[['D2',H('D3 A3 C4 F4')],['Bb1',H('D3 A3 Bb3 F4')],['G1',H('D3 G3 Bb3 F4')],['A1',H('C#3 G3 A3 E4')]];
export const container={id:'container',title:'Container 404',artist:'Die Löscher',bpm:172,seed:32,human:.03,delay:[6,.45],duck:.5,
 sec:[['intro',16],['drop',32],['down',16],['drop2',32],['outro',8]],
 bar(S,i){const s=S.sec,drop=s.startsWith('drop'),c=(i>>1)%4,D=DN[c],r=nn(D[0]);if(!(i%2))S.n('pad',0,D[1],31.5,drop?.5:.85);
  if(drop){S.d('kick_dnb',i%2?'X.........X..o..':'X.........X.....');S.d('snare_dnb','....X.......X...',.85);S.d('ghost',i%2?'..-....-.-....-.':'.......-.-.....-',.75);if(last(S))S.d('snare_dnb','..........x..xx.',.55);S.d('hat','x.xox.xox.xox.xo',.32,.3);S.d('ride','x...x...x...x...',.2,-.3);
   if(i%2){S.n('reese',0,r,5.5,.72);S.n('reese',6,r+12,1.6,.55);S.n('reese',10,r+(c===3?1:3),5.5,.66)}else{S.n('reese',0,r,9.5,.78);S.n('reese',11,r,4,.62)}}
  else{S.d('hat','x.o.x.o.x.o.x.o.',.24,.3);if(s!=='outro'&&i>7)S.d('ghost','....x..-.-..x..-',.9);if(s!=='outro'&&i===14)S.n('riser',4,0,28,.4);if(!(i%4))S.n('sub',0,r,12,.8)}
  if(drop&&i%8===0)S.n('crash',0,0,8,.36);if(drop&&i===0)S.n('boom',0,0,8,.7);
  if(s!=='drop'&&s!=='outro')S.m('arp',['A4:3 D5:3 F5:3 E5:3 C5:4','D5:3 A4:3 F4:3 A4:3 C5:4','Bb4:3 D5:3 F5:3 D5:3 Bb4:4','A4:3 Bb4:3 D5:3 F5:3 D5:4','D5:3 G5:3 F5:3 D5:3 Bb4:4','G4:3 D5:3 Bb4:3 G4:3 D4:4','C#5:3 E5:3 G5:3 E5:3 C#5:4','A4:3 C#5:3 E5:3 G5:3 A5:4'][i%8],.42,{pan:i%2?.45:-.45});
  if(s==='drop'&&i>15&&i%4===0)S.n('stab',2,D[1].map(x=>x+12),1.5,.4,.3);if(drop&&i%8===4)S.n('vox',4,nn('D4')+(s==='drop2'?100:0),5,.32)}};
/* ---------- Goldstrand Lounge ---------- */
const SA=[['D2',H('F3 A3 C4 E4')],['G1',H('F3 A3 B3 E4')],['C2',H('E3 G3 B3 D4')],['A1',H('G3 B3 C4 E4')],['D2',H('F3 A3 C4 E4')],['G1',H('F3 A3 B3 E4')],['E2',H('G3 B3 D4 F#4')],['A1',H('G3 A#3 C#4 F4')]];
export const salz={id:'salz',title:'Salz auf der Haut',artist:'Lido Komitee',bpm:121,seed:41,swing:.1,delay:[3,.38],duck:.5,
 sec:[['intro',8],['verse',16],['chorus',16],['break',8],['chorus',16],['outro',8]],
 bar(S,i){const [r,ch]=SA[i%8],b=nn(r),cho=S.sec==='chorus',br=S.sec==='break';
  if(!br||i>3)S.d('kick_909','X...X...X...X...',.9);if(!br){S.d('hato','..x...x...x...x.',.34,.2);S.d('shaker','xoxoxoxoxoxoxoxo',.3,-.45);if(S.sec!=='intro')S.d('clap','....X.......X...',.5)}S.d('conga','...o..x....o..x.',.3,.45);S.d('congah',i%2?'..........o.o...':'..........o.....',.28,.45);
  if(!br&&(S.sec!=='intro'||i>3))for(const [k,o,d] of [[0,0,1.7],[3,0,1],[6,12,1],[8,7,1.6],[11,0,1],[14,i%2?10:12,1.6]])S.n('bass_house',k,b+o,d,k?.68:.85);
  if(cho||S.sec==='intro')for(const k of [2,5,10,13])S.n('organ',k,ch,k===5||k===13?.8:1.3,.5,-.2);else{S.n('rhodes',0,ch,6,.55);S.n('rhodes',7,ch,2,.42);S.n('rhodes',10,ch,5,.48)}
  if(cho){S.n('strings',0,[ch[1]+12,ch[3]+12],15.5,.4);S.m('vibes',['A4:2 C5:2 E5:4 .:2 D5:2 C5:4','B4:3 A4:3 G4:2 .:2 E4:2 G4:4','E5:4 D5:2 B4:2 .:2 G4:2 B4:4','C5:3 B4:3 A4:6 .:4','A4:2 C5:2 F5:4 .:2 E5:2 C5:4','D5:3 B4:3 G4:2 .:2 A4:2 B4:4','D5:4 F#5:2 D5:2 .:2 B4:2 G4:4','A4:3 C#5:3 F5:4 E5:6'][i%8],.5,{pan:.2});if(i===0)S.n('crash',0,0,8,.32)}
  if(br){S.n('pad',0,ch,15.5,.8);S.m('flute',['E5:6 C5:2 A4:8','B4:6 D5:2 E5:8','D5:6 B4:2 G4:8','G4:4 B4:4 C5:8','F5:6 E5:2 C5:8','B4:6 A4:2 G4:8','F#5:6 D5:2 B4:8','C#5:4 E5:4 A5:8'][i%8],.48);if(i>5)S.d('snare_bb',i===7?'x.x.x.x.xxxxxxxx':'x...x...x.x.x.x.',.3)}
  if(S.sec==='verse'&&i>7&&i%4===3)S.m('guitar','.:4 E5:1 D5:1 B4:2 A4:2 G4:2 E4:4',.5,{pan:.4})}};
const SU=[['D2',H('F3 C4 E4 A4')],['G1',H('F3 B3 E4 A4')],['C2',H('E3 B3 D4 G4')],['A1',H('G3 C#4 F4 A4')],['Bb1',H('D3 A3 C4 F4')],['Eb2',H('Db3 G3 C4 F4')],['A1',H('E3 G3 C4 D4')],['D2',H('F#3 C4 E4 A4')]];
const SO=[H('D4 E4 F4 A4 C5 D5 E5 A5'),H('D4 E4 G4 A4 B4 D5 E5 G5'),H('E4 G4 A4 B4 D5 E5 G5 B5'),H('E4 G4 A4 C#5 E5 F5 G5 A5')];
export const sundowner={id:'sundowner',title:'Sundowner um vier',artist:'Orchester Ramba Zamba',bpm:118,seed:42,human:.06,delay:[6,.25],duck:1,
 sec:[['intro',4],['theme',16],['bridge',8],['solo',16],['theme',8],['outro',4]],
 bar(S,i){const s=S.sec,g=s==='bridge'?4+i%4:s==='intro'||s==='outro'?i%2:i%4,[r,ch]=SU[g],b=nn(r);
  for(const [k,d] of (i%2?[[0,2.5],[3,2.5],[6,3],[10,2.5],[13,2.5]]:[[0,2.5],[4,2.5],[7,4],[12,3]]))S.n('guitar',k,ch,d,k?.5:.62,-.25);S.n('upright',0,b,5,.8);S.n('upright',6,b+7,1.6,.6);S.n('upright',8,b+7,5,.72);S.n('upright',14,b,1.6,.5);
  S.d('shaker','xoxoxoxoxoxoxoxo',.26,.4);S.d('rim',i%2?'..x...x...x.....':'x..x..x...x..x..',.34,-.35);S.d('kick_bb','x.....o.x.....o.',.4);if(s!=='intro')S.d('brush','....x.......x...',.4,.2);
  if(s==='theme')S.m('flute',['A4:3 C5:3 E5:6 D5:2 C5:2','B4:6 A4:2 E4:8','G4:3 B4:3 D5:6 B4:2 G4:2','F5:4 E5:4 C#5:8'][g],.55,{pan:.15});
  if(s==='bridge')S.m('vibes',['F5:6 D5:2 C5:4 A4:4','G4:4 Bb4:4 C5:8','E5:6 C5:2 A4:4 G4:4','F#4:4 A4:4 C5:4 E5:4'][i%4],.55,{pan:.25});
  if(s==='solo'){let p=2+Math.floor(S.R()*4),k=S.R()<.4?2:0;while(k<14){const d=S.R()<.3?3:S.R()<.55?2:1;S.n('piano',k,SO[g][p],d*1.1,.5+S.R()*.2,.25);p=Math.max(0,Math.min(7,p+[-2,-1,-1,1,1,2][Math.floor(S.R()*6)]));k+=d;if(S.R()<.16)k+=2}}if(last(S)&&s!=='outro')S.n('ride',0,0,8,.2)}};
/* ---------- Volksfunk 98 ---------- */
const PK={Bb:['Bb1','F1',H('Bb3 D4 F4')],F7:['F1','C2',H('A3 C4 Eb4')],Eb:['Eb2','Bb1',H('Bb3 Eb4 G4')],C7:['C2','G1',H('Bb3 C4 E4')],Bb7:['Bb1','F1',H('Ab3 Bb3 D4')],Ab:['Ab1','Eb2',H('Ab3 C4 Eb4')],Gm:['G1','D2',H('Bb3 D4 G4')]};
const PA='Bb F7 F7 Bb Bb Eb F7 Bb'.split(' '),PB='F7 Bb F7 Bb Gm C7 F7 F7'.split(' '),PT='Eb Bb7 Bb7 Ab Bb7 Bb7 Eb Eb Eb Ab Ab Eb Eb Bb7 Eb Eb'.split(' ');
const MA=['F5:2 D5:1 Bb4:1 D5:2 F5:2 Bb5:3 A5:1 G5:2 F5:2','Eb5:2 C5:1 A4:1 C5:2 Eb5:2 G5:3 F5:1 Eb5:2 C5:2','A4:2 C5:1 Eb5:1 G5:2 F5:2 Eb5:2 C5:2 A4:2 C5:2','D5:1 Eb5:1 D5:1 C5:1 Bb4:2 D5:2 F5:4 .:4','F5:2 D5:1 Bb4:1 D5:2 F5:2 Bb5:3 C6:1 D6:2 Bb5:2','G5:2 Eb5:1 G5:1 Bb5:2 G5:2 Eb5:4 G5:4','F5:1 G5:1 F5:1 Eb5:1 C5:2 Eb5:2 A4:2 C5:2 Eb5:2 C5:2','Bb4:2 F5:2 D5:2 F5:2 Bb5:4 .:4'];
const MB=['C5:3 Eb5:1 F5:2 A5:2 G5:2 F5:2 Eb5:2 C5:2','D5:3 F5:1 Bb5:4 F5:2 D5:2 Bb4:4','C5:3 Eb5:1 F5:2 A5:2 C6:2 A5:2 G5:2 F5:2','Bb5:2 F5:2 D5:2 F5:2 Bb5:4 .:4','G5:2 Bb5:2 G5:2 D5:2 G5:2 Bb5:2 D6:4','E5:2 G5:2 Bb5:2 G5:2 C6:4 Bb5:4','A5:2 F5:2 C5:2 F5:2 Eb5:2 C5:2 A4:2 C5:2','F5:1 F5:1 F5:2 G5:2 F5:2 Eb5:2 D5:2 C5:2 A4:2'];
const MT=['G4:6 Bb4:2 Eb5:8','D5:6 Eb5:2 F5:8','F5:6 D5:2 Bb4:8','C5:4 Eb5:4 Ab4:8','D5:6 F5:2 Ab5:8','Ab5:4 F5:4 D5:8','Eb5:6 D5:2 Eb5:4 F5:4','G5:12 .:4','G5:6 F5:2 Eb5:8','C5:4 Eb5:4 Ab5:8','Ab5:6 G5:2 F5:4 Eb5:4','G5:8 Eb5:8','Bb5:6 G5:2 Eb5:4 G5:4','F5:6 D5:2 Bb4:4 D5:4','Eb5:8 Bb4:4 G4:4','Eb5:4 .:4 Eb5:4 .:4'];
const CT={Eb:['Bb5','G5','Eb5'],Bb7:['Ab5','F5','D5'],Ab:['C6','Ab5','Eb5']};
export const blaskapelle={id:'blaskapelle',title:'Die Blaskapelle brennt',artist:'Original Port Varroer Schwermetall-Bläser',bpm:132,seed:51,human:.04,delay:[6,.1],duck:1,
 sec:[['intro',2],['A',16],['B',16],['A2',8],['trio',32],['A2',16],['ende',2]],
 bar(S,i){const s=S.sec;if(s==='intro'||s==='ende'){S.m('trumpet',i===0?'F4+Bb4+D5:2 .:2 F4+Bb4+D5:1 F4+Bb4+D5:1 F4+A4+Eb5:2 .:2 F4+A4+Eb5:2 F4+A4+C5:4':'F4+Bb4+D5:3 .:1 F4+A4+Eb5:3 .:1 F4+Bb4+D5:4 .:4',.62,{leg:.7});S.m('tuba',i===0?'Bb1:2 .:2 Bb1:2 F1:2 .:2 F1:2 F1:4':'Bb1:2 .:2 F1:2 .:2 Bb1:4 .:4',.9);S.d('bigdrum','x...x...x...x...',.7);S.d('cym',i?'x...x...X.......':'x...x...x.......',.4);return}
  const pr=s==='trio'?PT[i%16]:s==='B'?PB[i%8]:PA[i%8],[a,b,ch]=PK[pr];
  S.m('tuba',`${a}:2 .:2 ${b}:2 .:2 ${a}:2 .:2 ${b}:2 .:2`,.9);for(const k of [2,6,10,14])S.n('accordion',k,ch,1.1,.5,-.3);S.d('bigdrum','x...x...x...x...',.62);S.d('snare_bb',last(S)?'..x...x...x.xxxx':'..x...x...x...x.',.26);S.d('cym','..o...o...o...o.',.3,.3);
  if(s==='A'||s==='A2'){S.m('clarinet',MA[i%8],.6,{leg:.8,pan:.15});if(s==='A2'||i>7)S.m('trumpet',MA[i%8],.34,{leg:.7,tr:-12,pan:-.2})}else if(s==='B')S.m('trumpet',MB[i%8],.55,{leg:.75,pan:-.1});
  else{S.m(i<16?'horns':'vox',MT[i%16],i<16?.75:.5);if(i>=16){const t=CT[pr];S.m('clarinet',`.:2 ${t[0]}:1 .:1 ${t[1]}:1 .:3 ${t[0]}:1 .:1 ${t[2]}:1 .:5`,.36,{pan:.4})}}}};
const WZ={F:['F1',H('A3 C4 F4')],C7:['C2',H('Bb3 C4 E4')],Bb:['Bb1',H('Bb3 D4 F4')],Gm:['G1',H('Bb3 D4 G4')],D7:['D2',H('A3 C4 F#4')]};
const WA='F F F C7 C7 C7 C7 F F F D7 Gm Gm F C7 F'.split(' '),WB='Bb Bb F F C7 C7 F F Bb Bb F D7 Gm C7 F F'.split(' ');
const VA=['C5:12','A5:8 F5:4','F5:8 A5:4','G5:12','E5:12','G5:8 E5:4','E5:8 G5:4','F5:12','C5:12','A5:8 C6:4','C6:8 A5:4','Bb5:12','D5:4 G5:4 Bb5:4','A5:8 F5:4','G5:4 E5:4 G5:4','F5:8 .:4'],VB=['D5:4 F5:4 Bb5:4','D6:8 Bb5:4','A5:4 C6:4 A5:4','F5:12','E5:4 G5:4 Bb5:4','C6:8 Bb5:4','A5:4 F5:4 A5:4','C6:12','D6:4 Bb5:4 F5:4','D5:8 F5:4','C5:4 F5:4 A5:4','F#5:12','G5:4 Bb5:4 D6:4','C6:4 G5:4 E5:4','F5:12','F5:4 .:8'];
export const prosit={id:'prosit',title:'Prosit, Herr Kommissar',artist:'Hubsi Hopfenstroh',bpm:174,spb:12,seed:52,human:.05,delay:[6,.1],duck:1,
 sec:[['intro',4],['A',32],['B',16],['A',32],['ende',4]],
 bar(S,i){const s=S.sec,k=s==='A'?WA[i%16]:s==='B'?WB[i%16]:s==='intro'?'C7':['F','C7','F','F'][i],[r,ch]=WZ[k],b=nn(r)+(i%2&&k==='F'?7:0);
  S.n('tuba',0,b,3,.9);if(!(s==='ende'&&i>2)){for(const q of [4,8])S.n('accordion',q,ch,2.2,.5,-.3);S.d('snare_bb','....x...x...',.2)}S.d('bigdrum','x...........',.65);S.d('cym','....o...o...',.24,.3);
  if(s==='A'){S.m(i<16?'clarinet':'vox',VA[i%16],i<16?.6:.52);if(i>=16)S.m('trumpet',VA[i%16],.3,{tr:-12,pan:-.25})}else if(s==='B'){S.m('trumpet',VB[i],.5,{leg:.85});S.m('clarinet',VB[i],.3,{pan:.35,leg:.6})}
  else if(s==='intro')S.m('trumpet',['C5:4 C5:4 C5:4','E5:8 C5:4','G5:4 E5:4 G5:4','Bb5:12'][i],.5);else S.m('trumpet',['F5:4 A5:4 C6:4','G5:4 Bb5:4 E5:4','F4+A4+F5:2 .:10','.:12'][i],.55)}};
