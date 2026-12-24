// Kliffhöhe: wooded hills over the north shore, serpentine road to the observatory, villas, reservoir and dam.
const VILLA={look:'sonnenberg',kinds:['villa'],w:[17,24],d:[12,16],f:[2,2],gap:[16,30],set:8,p:.8};
export default{id:'kliff',name:'Kliffhöhe',areas:[{id:'kliff',name:'Kliffhöhe',box:[-720,1620,-2420,-830]}],
  nodes:{kA:[215,-1375],kB:[345,-1520],kO:[455,-1800,{y:157}],kD:[-508,-1446,{y:62}],kDw:[-712,-1476,{y:62}],kE:[1140,-1560],kV:[-215,-1385]},
  roads:[
    {name:'Serpentine',cls:'rd',path:['rN',[62,-1150],[150,-1205],[285,-1225],[335,-1285],[300,-1350],'kA',[120,-1380],[60,-1430],[90,-1490],[200,-1500],'kB',[470,-1535],[525,-1590],[480,-1645],[350,-1645],[290,-1695],[340,-1745],'kO']},
    {name:'Panoramaweg',cls:'rd',path:['kA',[160,-1310],[60,-1300],[-70,-1330],'kV',[-330,-1375],[-420,-1405],'kD'],lots:{l:VILLA,r:{...VILLA,p:.55}}},
    {name:'Staudamm',cls:'main',w:9,lanes:1,path:['kD','kDw'],o:{rise:0,plain:true}},
    {name:'Klippenstraße',cls:'rd',path:['kB',[440,-1470],[600,-1440],[780,-1480],[960,-1560],'kE',[1260,-1490],[1290,-1370],[1190,-1240],[1040,-1160],[930,-1130],'rNE'],lots:{l:{...VILLA,p:.3},r:0}}],
  pads:[{x:440,z:-1856,hx:34,hz:30,yaw:.2,y:159,kind:'plaza',id:'sternwarte'},{x:-475,z:-1412.8,hx:14,hz:9,yaw:-.44,y:65.9,kind:'lot',id:'dammblick'},{x:1304.8,z:-1427.4,hx:15,hz:10,yaw:-1.36,y:91,kind:'lot',id:'klippenblick'},{x:350.3,z:-1295.2,hx:14,hz:9.4,yaw:1.7,y:61,kind:'lot',id:'stadtblick'}],
  marks:[{t:'observatory',x:440,z:-1864},{t:'dam'},{t:'mast',x:760,z:-1760,h:74},{t:'mast',x:-60,z:-1700,h:60}],
  spots:[['Staudamm',-610,-1461,110],['Varro-Stausee',-420,-1800,260],['Sternwarte',440,-1856,60],['Dammblick',-475,-1412.8,24],['Klippenblick',1304.8,-1427.4,26],['Stadtblick',350.3,-1295.2,26],['Funkmast Kliff',760,-1760,40]],
  scatter:[{box:[-720,1620,-2420,-830],set:'forest',d:1}]};
