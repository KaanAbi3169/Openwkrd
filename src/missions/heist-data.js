// Balance + texts for bank jobs.
export const BANKS=[
 {key:'altstadt',name:'Sparkasse Altstadt',tier:0,unlock:1500,cool:3,stars:3,resp:{loud:75,stealth:60,con:70},guards:1,civ:4,wave:2,max:3,copW:['pistol','pistol'],hide:'garage',hideName:'Schrauber-Ede',
  loot:[['cash',14000,8],['cash',14000,8],['cash',14000,8],['cash',14000,8],['cash',14000,8],['coins',3500,10],['coins',3500,10],['box',[8000,22000],4],['box',[8000,22000],4]],flavor:'Opas Sparstrümpfe, ein Wachmann mit Rückenleiden, ein Tresor aus den Siebzigern.'},
 {key:'strand',name:'Goldstrand Privatbank',tier:1,unlock:60000,cool:4,stars:4,resp:{loud:85,stealth:70,con:80},guards:3,civ:4,wave:3,max:4,copW:['pistol','smg'],hide:'office',hideName:'Reederei Marlow',
  loot:[['cash',36000,8],['cash',36000,8],['cash',36000,8],['cash',36000,8],['gold',55000,14],['gold',55000,14],['gold',55000,14],['box',[15000,50000],4],['box',[15000,50000],4],['box',[15000,50000],4],['bonds',42000,3]],flavor:'Hier parken Leute ihr Geld, die offiziell keins haben. Anzeigen wird das niemand gern.'},
 {key:'zentral',name:'Varro Zentralbank',tier:2,unlock:350000,cool:6,stars:5,resp:{loud:110,stealth:90,con:95},guards:5,civ:6,wave:3,max:5,copW:['smg','rifle'],hide:'warehouse',hideName:'Depot 17',double:true,
  loot:[['cash',110000,8],['cash',110000,8],['cash',110000,8],['cash',110000,8],['cash',110000,8],['cash',110000,8],['gold',170000,14],['gold',170000,14],['gold',170000,14],['gold',170000,14],['gold',170000,14],['gold',170000,14],['box',[60000,160000],4],['box',[60000,160000],4],['box',[60000,160000],4],['bonds',130000,3],['bonds',130000,3]],flavor:'Zwei Türen, fünf Wachen, ein Goldkeller. Wer hier reingeht, geht als Legende raus. Oder gar nicht.'}];
export const LOOT={cash:{name:'Geldbündel',color:'#5d8a54'},coins:{name:'Münzrollen',color:'#a9793f'},gold:{name:'Goldbarren',color:'#ffc02e'},box:{name:'Schließfach',color:'#8d97a3'},bonds:{name:'Inhaberpapiere',color:'#ddd3b4'}};
export const APPROACH={loud:{name:'Mit Gewalt',icon:'gun',sub:'Masken auf, Waffen raus. Schnell, laut, viele Sterne.',need:null},stealth:{name:'Leise',icon:'moon',sub:'Nachts durch die Hintertür. Wachen umgehen, Alarm kappen.',need:null},con:{name:'Verkleidet',icon:'mask',sub:'Als Techniker rein, reicher raus. Braucht Uniformen.',need:'uniform'}};
export const CREW=[
 {id:'mara',role:'driver',name:'Mara Vollgas',skill:3,cut:14,sex:'f',look:{Head:'punk',Body:'punk',Legs:'casual',Feet:'casual'},bio:'Parkt nie. Bremst selten.'},
 {id:'otto',role:'driver',name:'Taxi-Otto',skill:1,cut:6,sex:'m',look:{Head:'casual',Body:'casual',Legs:'casual',Feet:'casual'},bio:'Kennt jede Straße und jeden Stau.'},
 {id:'nadel',role:'hacker',name:'Nadel',skill:3,cut:15,sex:'f',look:{Head:'casual',Body:'casual',Legs:'punk',Feet:'punk'},bio:'Redet mit Maschinen lieber als mit dir.'},
 {id:'kevin',role:'hacker',name:'Praktikant Kevin',skill:1,cut:5,sex:'m',look:{Head:'hoodie',Body:'hoodie',Legs:'hoodie',Feet:'hoodie'},bio:'Hat ein Video dazu gesehen.'},
 {id:'brecher',role:'gunner',name:'Der Brecher',skill:3,cut:14,sex:'m',look:{Head:'swat',Body:'swat',Legs:'swat',Feet:'swat'},bio:'Ex-Türsteher. Die Türen gibt es nicht mehr.'},
 {id:'ulla',role:'gunner',name:'Tante Ulla',skill:2,cut:9,sex:'f',look:{Head:'soldier',Body:'soldier',Legs:'soldier',Feet:'soldier'},bio:'Schützenkönigin 1998 bis heute.'}];
export const ROLE={driver:'Fahrer',hacker:'Hacker',gunner:'Schütze'};
export const PREP={drill:{name:'Bohrer besorgen',done:'Industriebohrer liegt bereit',sub:'Bohrt schneller und bleibt kühler.',icon:'wrench'},car:{name:'Fluchtwagen klauen',done:'Fluchtwagen getankt und getunt',sub:'Schneller Wagen, gepanzert.',icon:'car'},uniform:{name:'Uniformen organisieren',done:'Techniker-Uniformen gebügelt',sub:'Nötig für den verkleideten Weg.',icon:'shirt'},cams:{name:'Bank auskundschaften',done:'Kameras und Wachen notiert',sub:'Verrät zwei Ziffern des Tresorcodes.',icon:'camera'}};
export const MASKS=[{id:'black',name:'Sturmhaube',c:'#17191d'},{id:'bone',name:'Knochen',c:'#e9e4d6'},{id:'red',name:'Teufel',c:'#a81f1a'},{id:'gold',name:'Goldjunge',c:'#d79a1c'}];
export const CAP=30,CAP_CREW=15;
