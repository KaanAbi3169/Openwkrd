// The people of BORDSTEIN. look = fixed outfit so characters are recognisable; home = where their contact marker stands.
export const CAST={
  mika:{name:'Mika',full:'Mika „Bordstein“ Brandt',color:'#f3efe6'},
  hilde:{blip:'heart',name:'Oma Hilde',full:'Hildegard Brandt',color:'#ff9ec4',icon:'👵',look:{sex:'f',who:'hilde/carla/carla/carla',Head:'worker',Body:'casual',Legs:'suit',Feet:'suit',Glasses:'reading',colors:{27:'#3b2a1c',1:'#a3a19f',8:'#a5486a',13:'#4b4658'},scale:.93},home:{poi:'home_start',side:1.8},
    bio:'78. Backt schlecht, rechnet gut. Hat 31 Jahre lang „irgendwo im Büro“ gearbeitet.'},
  ede:{blip:'wrench',name:'Schrauber-Ede',full:'Edgar Pohl',color:'#ffb21a',icon:'🔧',look:{sex:'m',who:'ede/work/work/work',cut:'bald',Beard:'full',Head:'worker',Body:'worker',Legs:'worker',Feet:'worker',Hat:'cap',colors:{1:'#6d6a66',8:'#d07a1c',13:'#2c3e5a',24:'#2c3e5a'}},home:{poi:'garage',side:3.4},
    bio:'Tuner. Hat seinen Führerschein so oft verloren, dass das Amt eine Schublade nach ihm benannt hat.'},
  kralle:{blip:'hand',name:'Kralle',full:'Konrad Kralik',color:'#c98bff',icon:'🪝',look:{sex:'m',who:'kralle/gang2/justman/gang2',cut:'mohawk',Beard:'goatee',Head:'punk',Body:'hoodie',Legs:'punk',Feet:'punk',Chain:'big',colors:{8:'#4a2a66',13:'#26262c'}},home:{poi:'pawnshop',side:2.6},
    bio:'Pfandleiher und kleiner König der Gosse. Nimmt alles in Zahlung. Auch Freunde.'},
  jo:{blip:'anchor',name:'Jo Marlow',full:'Jolanda Marlow',color:'#4fd1c5',icon:'⚓',look:{sex:'f',who:'jo/justman/justman/leather',Head:'suit',Body:'adventurer',Legs:'adventurer',Feet:'adventurer',colors:{1:'#4e2a1f',8:'#1c4a54',13:'#20242b'}},home:{poi:'office',side:3},
    bio:'Erbin einer Reederei ohne Geld und mit sehr vielen Containern, über die niemand spricht.'},
  voltage:{blip:'note',name:'DJ Voltage',full:'Valentina Voss',color:'#39e6ff',icon:'🎧',look:{sex:'f',who:'voltage/leather/leather/leather',Head:'punk',Body:'punk',Legs:'punk',Feet:'punk',Hat:'headphones',colors:{1:'#1897b0',8:'#e01e79',13:'#15151a',24:'#e8e8ee'}},home:{poi:'club',side:3.2},
    bio:'Legt auf und hört zu. Beides gegen Bezahlung.'},
  brandl:{blip:'badge',name:'Kommissarin Brandl',full:'Katharina Brandl',color:'#6ea8ff',icon:'🛡️',look:{sex:'f',who:'brandl/justman/biz/biz',Head:'soldier',Body:'suit',Legs:'suit',Feet:'suit',Badge:'gold',colors:{1:'#3a2a1c',8:'#2b3a55',13:'#1b2130'}},home:{area:'Volkspark'},
    bio:'Dezernat Organisierte Kriminalität. Entweder die letzte Ehrliche oder die Teuerste.'},
  falkenhorst:{blip:'crown',name:'Viktor Falkenhorst',full:'Viktor Falkenhorst',color:'#ff5a4f',icon:'🦅',look:{sex:'m',who:'falkenhorst/biz/biz/biz',Head:'suit',Body:'suit',Legs:'suit',Feet:'suit',colors:{1:'#aaa9a8',8:'#20222b',13:'#20222b'}},
    bio:'Patriarch. Ihm gehört die halbe Stadt. Die andere Hälfte schuldet ihm Miete.'},
  bronko:{name:'Bronko',full:'Bronko',color:'#c9b79c',icon:'🔩'},
  radio:{name:'Radio Varro',color:'#ffffff',icon:'📻'},
  thug:{name:'Geldeintreiber',color:'#d9d9d9',icon:'👊'},guard:{name:'Wachmann',color:'#d9d9d9',icon:'🔦'},cop:{name:'Polizei',color:'#6ea8ff',icon:'🚓'},
  guest:{name:'Kundin',color:'#d9d9d9',icon:'🍔'},debtor:{name:'Schuldner',color:'#d9d9d9',icon:'💸'},vip:{name:'Donna Benedetta',color:'#ffd86b',icon:'💎'},
  foreman:{name:'Vorarbeiter Knut',color:'#d9d9d9',icon:'👷'},crew:{name:'Abrisstrupp',color:'#d9d9d9',icon:'🚧'},boss:{name:'Sicherheitschef Reuter',color:'#d9d9d9',icon:'🕶️'},
};
for(const id of ['mika','hilde','ede','kralle','jo','voltage','brandl','falkenhorst'])CAST[id].portrait='assets/face_'+id+'.webp';   // made in the game by tools/portraits.mjs
export const line=l=>{const c=CAST[l[0]]||{name:l[0]};return{who:c.name,text:l[1],color:c.color,portrait:c.portrait||null,icon:c.icon,id:l[0],mood:l[2]||null}};
