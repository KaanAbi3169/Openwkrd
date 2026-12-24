// Südbucht: fishing village, funfair pier, lighthouse, dunes and the salt marsh.
const VILL={look:'gartenstadt',kinds:['house','house','bar','house','restaurant','house','kiosk'],w:[9,13],d:[9,12],f:[1,2],gap:[4,9],set:3.2,p:.95},HOL={look:'strand',kinds:['hotel','apartment_lux','restaurant','cafe','apartment'],w:[18,28],d:[14,18],f:[2,5],gap:[6,14],set:5,p:.9};
export default{id:'suedbucht',name:'Südbucht',areas:[{id:'marsch',name:'Salzmarsch',box:[860,1860,820,1900]},{id:'suedbucht',name:'Südbucht',box:[-700,860,860,2140]}],
  nodes:{sM:[128,1400],sV:[118,1640],sVw:[-40,1640],sVe:[270,1640],sVn:[128,1535],sW:[-395,1430],sE:[560,1450],sL1:[640,1885,{y:4.5}],mE:[1470,1380],mB:[1330,1610]},
  roads:[
    {name:'Strandstraße',cls:'ave',path:['rS2',[136,1260],'sM',[128,1470],'sVn'],lots:{l:HOL,r:HOL}},{name:'Fischergasse',cls:'st',path:['sVn','sV'],lots:{l:VILL,r:VILL}},
    {name:'Am Hafen',cls:'st',path:['sVw',[40,1648],'sV',[200,1648],'sVe'],lots:{l:VILL,r:0}},{name:'Netzgasse',cls:'st',path:['sVw',[-40,1580],[20,1530],'sVn'],lots:{l:VILL,r:VILL}},{name:'Möwenstieg',cls:'st',path:['sVn',[220,1530],[275,1575],'sVe'],lots:{l:VILL,r:VILL}},
    {name:'Dünenweg',cls:'rd',path:['rS3',[-360,1300],'sW',[-440,1560],[-360,1700],[-210,1735],[-110,1685],'sVw'],lots:{l:{...VILL,p:.35,gap:[20,40]},r:{...VILL,p:.3,gap:[20,40]}}},
    {name:'Ostkap',cls:'rd',path:['rS1',[540,1310],'sE',[540,1580],[420,1665],'sVe'],lots:{l:{...HOL,p:.5,gap:[16,30]},r:{...VILL,p:.4,gap:[16,30]}}},
    {name:'Leuchtturmdamm',cls:'trk',path:['sE',[570,1600],[530,1720],[570,1810],'sL1'],o:{causeway:true,dead:true}},
    {name:'Marschweg',cls:'rd',path:['rM',[1230,1180],[1370,1240],'mE'],o:{causeway:true}},{name:'Marschweg',cls:'trk',path:['mE',[1440,1500],'mB'],o:{causeway:true,dead:true}}],
  pads:[{x:-330,z:960,hx:17,hz:105,y:2.6,deck:true,wood:true,surf:'wood',kind:'pier',id:'rummel'},{x:115,z:1700,hx:62,hz:16,y:1.3,wall:true,kind:'quay',id:'fischerhafen'},{x:60,z:1748,hx:2.2,hz:34,y:.5,deck:true,wood:true,surf:'wood',kind:'pier'},{x:105,z:1752,hx:2.2,hz:38,y:.5,deck:true,wood:true,surf:'wood',kind:'pier'},{x:150,z:1748,hx:2.2,hz:34,y:.5,deck:true,wood:true,surf:'wood',kind:'pier'},{x:-330,z:1095,hx:24,hz:28,kind:'plaza',id:'rummelplatz'},{x:1300,z:1625,hx:20,hz:14,kind:'gravel',id:'campingplatz'}],
  marks:[{t:'wheel',x:-330,z:905,r:21},{t:'booths',x:-330,z:985},{t:'coaster',x:-330,z:940},{t:'lighthouse',x:668,z:1898,h:34},{t:'boats',x:105,z:1750},{t:'boardwalk',path:[[1470,1400],[1530,1470],[1500,1560],[1420,1590],[1345,1612]]},{t:'boardwalk',path:[[1230,1200],[1180,1300],[1200,1420],[1130,1500]]}],
  spots:[['Rummelpier',-330,970,125],['Fischerhafen',110,1720,70],['Leuchtturm',668,1890,70],['Campingplatz',1300,1625,40]],
  scatter:[{box:[860,1860,820,1900],set:'marsh',d:1},{box:[-700,860,860,2140],set:'dunes',d:.9}]};
