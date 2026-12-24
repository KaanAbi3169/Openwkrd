// Hinterland: farms, the small town Brackenau, quarry, trailer park and the prison in the north-west.
import {mesh} from './kit.js';
const MAIN={look:'altstadt',kinds:['bar','restaurant','pawnshop','apartment','clothing','cafe','barber','gunshop'],w:[9,15],d:[13,17],f:[2,3],gap:[0,2],set:.5,p:.96},SIDE={look:'gartenstadt',kinds:['house','house','apartment','house'],w:[11,15],d:[10,12],f:[2,2],gap:[7,13],set:6,p:.88};
const TX=[-1960,-1830,-1700,-1570],TZ=[-1460,-1345,-1230],bend=(x,z)=>[x+(z+1345)*.06,z+7*Math.sin(x/120)];
const T=mesh('h',TX,TZ,bend,{cls:'st',name:{x:['Schulgasse','Hauptstraße','Mühlgasse'],z:['Westgasse','Marktgasse','Kirchgasse','Ostgasse']},lots:(ax,i,j)=>ax==='x'&&j===1?MAIN:SIDE});
const FARM={look:'gartenstadt',kinds:['house'],w:[13,17],d:[11,13],f:[2,2],gap:[150,240],set:22,p:.7};
export default{id:'hinterland',name:'Hinterland',
  areas:[{id:'brackenau',name:'Brackenau',box:[-2040,-1490,-1540,-1160]},{id:'hinterland',name:'Hinterland',box:[-2698,-700,-2420,-640]},{id:'farmland',name:'Südfelder',box:[-2698,-560,560,1760]},{id:'farmland',name:'Südfelder',box:[-2698,-1860,-640,620]}],
  nodes:{...T.nodes,hP:[-2010,-1880],hQ:[-1395,-1740],hE:[-1120,-1290],hS:[-2215,-690],fA:[-2110,640],fB:[-1500,1135],hN:[-1830,-1700],hq:[-1424,-1916]},
  roads:[...T.roads,
    {name:'Landstraße 7',cls:'rd',path:['wE',[-2150,-180],[-2230,-430],'hS',[-2170,-960],[-2090,-1200],[-2030,-1310],'h0,1'],lots:{l:FARM,r:FARM}},
    {name:'Landstraße 7',cls:'rd',path:['h3,1',[-1440,-1330],[-1290,-1340],'hE',[-1040,-1130],[-960,-900],'rNW'],lots:{l:FARM,r:FARM}},
    {name:'Gefängnisweg',cls:'rd',path:['h1,0',[-1845,-1580],'hN',[-1870,-1800],'hP']},
    {name:'Steinbruchstraße',cls:'rd',path:['hN',[-1700,-1750],[-1540,-1720],'hQ',[-1260,-1700],[-1100,-1720],[-930,-1660],[-810,-1540],'kDw']},
    {name:'Dammstraße',cls:'rd',path:['hE',[-1010,-1330],[-880,-1430],'kDw']},
    {name:'Feldweg Süd',cls:'rd',path:['wE',[-2130,170],[-2170,420],'fA',[-2020,860],[-1820,1040],'fB',[-1200,1190],[-980,1130],'rSW'],lots:{l:FARM,r:FARM}},
    {name:'Am Feldrand',cls:'st',path:['w4,5',[-1790,560],[-1930,620],'fA'],o:{}},
    {name:'Bruchsohle',cls:'trk',path:['hQ',[-1295,-1812],[-1236,-1930],[-1262,-2040],[-1372,-2072],[-1468,-2030],[-1480,-1965],[-1462,-1930],'hq'],o:{dead:true}}],
  pads:[{x:-2030,z:-1985,hx:92,hz:78,y:32.5,kind:'yard',id:'gefaengnis',soft:26},{x:-1630,z:-1565,hx:46,hz:32,kind:'gravel',id:'wohnwagen',soft:18}],
  marks:[{t:'prison',x:-2030,z:-1985,hx:88,hz:74},{t:'church',x:-1765,z:-1404},{t:'watertower',x:-1500,z:-1420,h:34},{t:'trailers',x:-1630,z:-1565,hx:44,hz:30},{t:'quarry',x:-1390,z:-1960},{t:'windmill',x:-2350,z:-1250},{t:'windmill',x:-2400,z:-1010},{t:'windmill',x:-2330,z:-780},{t:'windmill',x:-2400,z:900},{t:'windmill',x:-2330,z:1140},{t:'barn',x:-2280,z:-560},{t:'barn',x:-1240,z:-1420},{t:'barn',x:-2020,z:480},{t:'barn',x:-1720,z:1130},{t:'barn',x:-1100,z:1250},{t:'silos',x:-2300,z:-520},{t:'silos',x:-1690,z:1155}],
  fields:[[-2480,-2260,-420,-60],[-2060,-1900,-560,-300],[-2020,-1880,120,380],[-2380,-2200,200,560],[-1980,-1700,700,960],[-1660,-1380,820,1060],[-1340,-1090,820,1080],[-1700,-1420,1240,1440],[-1300,-1050,1290,1500],[-1540,-1180,-1230,-1010],[-1500,-1300,-1540,-1410],[-2350,-2130,-1700,-1420]],
  spots:[['Gefängnis Brackenau',-2030,-1985,110],['Steinbruch',-1390,-1960,150],['Wohnwagenpark',-1630,-1565,50],['Dorfkirche',-1765,-1404,26]],
  scatter:[{box:[-2698,-700,-2420,-640],set:'farm',d:1},{box:[-2698,-1860,-640,620],set:'farm',d:.8}]};
