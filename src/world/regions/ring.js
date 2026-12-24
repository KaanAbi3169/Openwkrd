// The Küstenring (four lanes around the whole bay) and the four roads that tie the old city to it.
// Node: key:[x,z,{y}] · '@i,j' = existing crossing of the old city (column i, row j) · a road path runs through nodes and free points.
export default{id:'ring',name:'Küstenring',areas:[],
  nodes:{rW:[-900,-62],rWS:[-905,330],rSW:[-815,1085],rNW:[-890,-770],rN:[46,-1070,{y:23}],rNE:[830,-1060],rA1:[1085,-430,{y:3.6}],rA2:[1080,-62,{y:3.6}],rA3:[1085,480,{y:3.6}],rM:[1120,1160],rS1:[490,1185],rS2:[138,1130],rS3:[-320,1190],
    wL:[-690,-62],nL:[46,-905,{y:13.5}],sL:[138,985],eL:[985,-62,{y:3.6}]},
  roads:[
    {name:'Küstenring',cls:'mw',closed:true,path:['rW',[-905,150],'rWS',[-900,560],[-845,850],'rSW',[-700,1215],[-560,1240],'rS3',[-110,1130],'rS2',[320,1140],'rS1',[640,1210],[800,1215],[960,1190],'rM',[1165,1010],[1130,840],[1080,690],'rA3',[1080,200],'rA2',[1080,-250],'rA1',[1100,-600],[1085,-800],[1000,-985],'rNE',[620,-1105],[330,-1050],'rN',[-250,-1075],[-480,-1120],[-660,-1130],[-790,-990],'rNW',[-905,-520],[-905,-280]]},
    // the links leave the outer avenues of the old city: Kronenbrücke axis west and east, two more north and south
    {name:'Westbrücke',cls:'main',path:['@0,9',[-330,-62],[-600,-62],'wL'],o:{rise:11,steel:true}},{name:'Westbrücke',cls:'main',path:['wL','rW']},
    {name:'Nordbrücke',cls:'main',path:['@3,0',[46,-760],'nL'],o:{rise:3,steel:true}},{name:'Klippenauffahrt',cls:'main',path:['nL','rN']},
    {name:'Flughafendamm',cls:'main',path:['@9,9',[760,-62],[900,-62],'eL'],o:{rise:5}},{name:'Flughafendamm',cls:'main',path:['eL','rA2']},
    {name:'Südbrücke',cls:'main',path:['@4,19',[138,700],[138,880],'sL'],o:{rise:9,steel:true}},{name:'Südbrücke',cls:'main',path:['sL','rS2']}]};
