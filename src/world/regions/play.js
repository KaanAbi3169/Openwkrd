// Things to do outside the old city. Only positions and names; the modules in src/missions turn them into activities.
const PI=Math.PI;
/** stunt ramps [x,z,yaw]: 34 m run-up and 48 m landing are kept free of plants (tile-props.js) */
export const RAMPS=[[1735,-250,0],[1985,250,PI],[-1390,889,PI],[-2264,-1549,PI],[401,1253,PI/4],[1067,1317,0],[-2414,-176,PI],[-1629,1394,-PI/2]];
/** viewpoints: place to stand, point to look at {x,z,y}, camera height above the ground */
export const VIEWS=[
  {id:'damm',name:'Dammblick',x:-478,z:-1406,at:[-620,-1470,48],h:5,clear:150},{id:'krone',name:'Staudammkrone',x:-606,z:-1463,at:[-430,-1850,58],h:4},
  {id:'klippe',name:'Klippenblick',x:1312,z:-1420,at:[1720,-700,0],h:5,clear:120},{id:'stadt',name:'Stadtblick',x:349,z:-1288,at:[140,-300,20],h:6,clear:130},
  {id:'stern',name:'Sternwarte',x:436,z:-1822,at:[230,-600,60],h:7,clear:140},{id:'kai',name:'Containerkai',x:-600,z:282,at:[-120,-60,60],h:3},
  {id:'pier',name:'Ende des Rummelpiers',x:-330,z:861,at:[60,-100,70],h:2.6},{id:'hafen',name:'Fischerhafen',x:105,z:1784,at:[180,1640,8],h:3},
  {id:'turm',name:'Leuchtturm',x:648,z:1932,at:[668,1898,26],h:2.6},{id:'bahn',name:'Rollfeld',x:1640,z:-330,at:[1500,-150,8],h:3.2},
  {id:'wind',name:'Windräder',x:-2380,z:-930,at:[-2400,-1010,78],h:2.4},{id:'bruch',name:'Steinbruch',x:-1340,z:-1905,at:[-1390,-1965,20],h:5},
  {id:'kirche',name:'Dorfkirche',x:-1793,z:-1387,at:[-1765,-1404,62],h:2.4},{id:'marsch',name:'Salzmarsch',x:1462,z:1398,at:[1500,1540,0],h:4}];
/** races over the new roads: nodes of the road graph in order, or free points (raw) */
export const RACES=[
  {id:'ring',name:'Küstenring',desc:'Einmal um die ganze Bucht, alles offen',nodes:['rW','rWS','rSW','rS3','rS2','rS1','rM','rA3','rA2','rA1','rNE','rN','rNW'],loop:true,laps:1,prize:9000,unlock:40000,cls:2,gap:330},
  {id:'berg',name:'Bergrennen Kliffhöhe',desc:'Die Serpentine hinauf bis zur Sternwarte',nodes:['rN','kA','kB','kO'],prize:4200,unlock:20000,cls:1,gap:110},
  {id:'rollfeld',name:'Rollfeld-Sprint',desc:'1.100 Meter Landebahn, nur Vollgas',raw:[[1735,-560],[1735,-200],[1735,200],[1735,560]],prize:2400,unlock:12000,cls:2,gap:300},
  {id:'land',name:'Landstraße 7',desc:'Durch Brackenau und die Felder bis nach Birkenfeld',nodes:['rNW','hE','h3,1','h0,1','hS','wE'],prize:3600,unlock:10000,cls:1,gap:170},
  {id:'strand',name:'Dünenlauf',desc:'Vom Rummel durch das Fischerdorf zum Leuchtturm',nodes:['rS3','sVw','sV','sVe','sL1'],prize:2600,unlock:8000,cls:0,gap:150}];
/** golden crown caps, 30 more */
export const CAPS=[[-612,-1458],[-20,-1716],[440,-1902],[776,-1748],[1312,-1436],[340,-1303],[150,-1262],[-466,-1420],
  [-1390,-1935],[-2110,-2075],[-1790,-1420],[-1512,-1408],[-1662,-1540],[-2360,-1236],[-2292,-505],[-2036,500],[-1735,1150],[-2386,914],
  [-700,-140],[-700,250],[-598,-20],[-740,690],[-1290,250],[-330,1140],[62,1776],[700,1880],[1318,1610],
  [1890,-372],[1452,166],[1540,560]];
