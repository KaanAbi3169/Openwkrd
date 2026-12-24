// Westufer: refinery, power station, rail yard and container harbour along the bay, the suburb Birkenfeld and the diner strip behind it.
import {mesh} from './kit.js';
const wx=(x,z)=>[x+22*Math.sin(z/165+x/900),z+17*Math.sin(x/205)];
const GX=[-1085,-1235,-1395,-1555,-1715],GZ=[-440,-255,-62,125,305,480];
const SUB={look:'gartenstadt',kinds:['house'],w:[12,16],d:[10,12.5],f:[2,2],gap:[7,13],set:7,p:.93},ROW={look:'gartenstadt',kinds:['house','house','apartment','house','kiosk'],w:[9,12],d:[11,13],f:[2,3],gap:[3,6],set:4.5,p:.92};
const STRIP={look:'strand',kinds:['bar','restaurant','workshop','kiosk','cafe','pawnshop','barber','restaurant'],w:[15,24],d:[13,17],f:[1,2],gap:[9,16],set:11,p:.85};
const grid=mesh('w',GX,GZ,wx,{cls:'st',name:{x:['Lerchenweg','Finkenweg','','Amselweg','Drosselweg','Meisenweg'],z:['Birkenallee','Ahornweg','Kastanienweg','Lindenweg','Am Feldrand']},lots:(ax,i,j)=>ax==='x'?SUB:i===0?ROW:SUB,skip:(ax,i,j)=>ax==='x'&&j===2});
const WARE={look:'hafen',kinds:['warehouse','workshop','warehouse','office_small'],w:[24,40],d:[20,28],f:[1,2],gap:[10,18],set:9,p:.8};
export default{id:'westufer',name:'Westufer',
  areas:[{id:'industrie',name:'Westhafen',box:[-985,-480,-660,1000]},{id:'birkenfeld',name:'Birkenfeld',box:[-1860,-985,-640,620]}],
  nodes:{...grid.nodes,iN:[-745,-640],iR:[-690,-330],iS:[-690,330],iP:[-705,620],wE:[-2060,5]},
  roads:[...grid.roads,
    {name:'Westallee',cls:'ave',path:['rW',[-990,-62],'w0,2','w1,2','w2,2','w3,2','w4,2',[-1880,-10],'wE'],lots:{l:STRIP,r:STRIP}},
    {name:'Raffineriestraße',cls:'rd',path:['wL',[-686,-200],'iR',[-700,-480],'iN',[-800,-745],'rNW']},
    {name:'Hafenstraße West',cls:'rd',path:['wL',[-688,120],'iS'],lots:{l:0,r:0}},{name:'Kaistraße',cls:'rd',path:['iS',[-800,332],'rWS']},
    {name:'Hafenstraße West',cls:'rd',path:['iS',[-692,470],'iP',[-715,760],[-760,960],'rSW'],lots:{l:{...WARE,p:.75},r:0}},
    {name:'Lindenweg',cls:'st',path:['w0,4',[-1000,322],'rWS']}],
  pads:[{x:-633,z:135,hx:42,hz:172,y:2.2,wall:true,kind:'quay',id:'containerkai'},{x:-800,z:-330,hx:78,hz:205,kind:'works',id:'raffinerie',soft:22},{x:-797,z:135,hx:70,hz:165,kind:'gravel',id:'bahnhof',soft:18},{x:-800,z:548,hx:62,hz:150,kind:'works',id:'kraftwerk',soft:20}],
  places:[{x:-1010,z:-92,yaw:0,w:18,d:13,f:1,fh:3.6,set:14.2,kind:'burger',name:'Fettes Brötchen'},{x:-1012,z:-22,yaw:Math.PI,w:20,d:12,f:1,fh:3.6,set:24.6,kind:'kiosk',name:'Tanke Ost'}],
  marks:[{t:'refinery',x:-800,z:-330},{t:'cooling',x:-826,z:500,r:27,h:92},{t:'cooling',x:-826,z:600,r:27,h:92},{t:'powerhouse',x:-775,z:640},{t:'chimney',x:-775,z:682,h:118},{t:'railyard',x:-797,z:135,hx:66,hz:158},{t:'gantry',x:-608,z:40},{t:'gantry',x:-608,z:150},{t:'gantry',x:-608,z:250},{t:'stacks',x:-644,z:135,hx:20,hz:150},{t:'watertower',x:-1310,z:210,h:30}],
  spots:[['Raffinerie Varro',-800,-330,190,'warehouse'],['Kraftwerk Westufer',-800,570,150,'warehouse'],['Rangierbahnhof',-797,80,130],['Containerkai',-633,215,120]],
  scatter:[{box:[-985,-480,-660,1000],set:'waste',d:.35},{box:[-1860,-985,-640,620],set:'suburb',d:1},{box:[-2560,-985,560,1700],set:'farm',d:.7}]};
