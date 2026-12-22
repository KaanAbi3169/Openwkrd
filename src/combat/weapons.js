// Weapon table (all names invented). dmg per pellet · rate shots/s · spread rad (standing, aimed) · hip = extra spread factor from the hip ·
// kick rad camera pitch per shot · bloom spread added per shot · reload s · ammoPack/ammoPrice for shops · snd audio name · one = usable from a car.
import * as THREE from 'three';
const gun=o=>({type:'gun',pellets:1,auto:false,hip:2.2,snd:'pistol',stats:null,...o});
export const WEAPONS={
  fists:{name:'Fäuste',geo:null,type:'melee',dmg:9,rate:2.4,range:1.35,mag:-1,reserve:-1,price:0,tier:0,snd:'punch',desc:'Immer dabei. Kostet nichts.'},
  knife:{name:'Stichling',geo:'knife',type:'melee',dmg:34,rate:2.1,range:1.4,mag:-1,reserve:-1,price:60,tier:0,snd:'swing',desc:'Leise. Von hinten sofort tödlich.'},
  bat:{name:'Kneipenargument',geo:'bat',type:'melee',dmg:30,rate:1.45,range:1.85,mag:-1,reserve:-1,price:90,tier:0,snd:'swing',desc:'Holzschläger mit Überzeugungskraft.'},
  pistol:gun({name:'Marder 9',geo:'pistol',dmg:26,rate:4.6,range:60,spread:.011,kick:.013,bloom:.011,mag:15,reserve:180,reload:1.25,price:450,tier:0,one:true,ammoPack:30,ammoPrice:45,desc:'Zuverlässig, billig, überall zu kriegen.'}),
  pistol2:gun({name:'Marder 45 Chrom',geo:'pistol2',dmg:38,rate:3.7,range:65,spread:.009,kick:.02,bloom:.016,mag:11,reserve:140,reload:1.35,price:1400,tier:1,one:true,ammoPack:22,ammoPrice:60,desc:'Mehr Bums, mehr Glanz.'}),
  revolver:gun({name:'Witwenmacher',geo:'revolver',dmg:72,rate:1.75,range:80,spread:.006,kick:.05,bloom:.03,mag:6,reserve:72,reload:2.1,price:2600,tier:1,one:true,ammoPack:12,ammoPrice:70,snd:'pistol',pitch:.72,desc:'Sechs gute Gründe zu gehen.'}),
  smg:gun({name:'Hummel M5',geo:'smg',dmg:18,rate:13.5,range:45,spread:.021,kick:.0085,bloom:.0065,auto:true,mag:30,reserve:360,reload:1.7,price:3200,tier:1,one:true,snd:'smg',ammoPack:60,ammoPrice:90,desc:'Klein, laut, hektisch.'}),
  smg2:gun({name:'Hornisse K7',geo:'smg2',dmg:22,rate:11.5,range:55,spread:.016,kick:.0085,bloom:.0055,auto:true,mag:32,reserve:360,reload:1.75,price:6800,tier:2,one:true,snd:'smg',ammoPack:64,ammoPrice:120,desc:'Mit Schulterstütze für ruhige Hände.'}),
  rifle:gun({name:'Karpat 74',geo:'rifle',dmg:33,rate:9,range:110,spread:.013,kick:.016,bloom:.0085,auto:true,mag:30,reserve:330,reload:2.1,price:9500,tier:2,snd:'rifle',ammoPack:60,ammoPrice:180,desc:'Holz, Stahl, Weltgeschichte.'}),
  rifle2:gun({name:'Greif SG-9',geo:'rifle2',dmg:29,rate:11.5,range:130,spread:.008,kick:.011,bloom:.0055,auto:true,mag:36,reserve:360,reload:1.95,price:18500,tier:3,snd:'rifle',pitch:1.12,ammoPack:72,ammoPrice:240,desc:'Präzision für Fortgeschrittene.'}),
  shotgun:gun({name:'Türöffner 12',geo:'shotgun',dmg:14,pellets:9,rate:1.25,range:28,spread:.052,hip:1.25,kick:.05,bloom:.02,mag:7,reserve:70,reload:2.6,price:4200,tier:1,snd:'shotgun',ammoPack:14,ammoPrice:80,desc:'Klopft nicht an.'}),
  sawed:gun({name:'Kurzer Prozess',geo:'sawed',dmg:15,pellets:11,rate:2.4,range:16,spread:.092,hip:1.1,kick:.065,bloom:.03,mag:2,reserve:50,reload:1.55,price:1900,tier:1,one:true,snd:'shotgun',pitch:1.1,ammoPack:10,ammoPrice:55,desc:'Zwei Läufe, keine Diskussion.'}),
  sniper:gun({name:'Fernweh .338',geo:'sniper',dmg:135,rate:.85,range:320,spread:.0008,hip:30,kick:.07,bloom:.02,mag:5,reserve:40,reload:2.7,price:26000,tier:3,scope:true,snd:'sniper',ammoPack:10,ammoPrice:220,desc:'Grüße aus der Ferne.'}),
  grenade:{name:'Knallfrosch',geo:'grenade',type:'throw',dmg:150,radius:7,rate:.9,range:34,fuse:2.6,mag:1,reserve:12,reload:.5,price:350,tier:1,one:true,snd:'swing',ammoPack:1,ammoPrice:350,desc:'Ziehen, werfen, wegsehen.'},
  rocket:{name:'Hausfriedensbruch',geo:'rocket',type:'launcher',dmg:300,radius:8.5,rate:.6,range:200,spread:.004,kick:.08,bloom:0,mag:1,reserve:10,reload:2.6,price:48000,tier:3,snd:'rocket',ammoPack:1,ammoPrice:1200,desc:'Panzerfaust. Löst Parkplatzprobleme.'},
};
export const ORDER=Object.keys(WEAPONS);
for(const id of ORDER){const w=WEAPONS[id];w.id=id;const m=v=>Math.max(4,Math.min(100,Math.round(v)));
  w.stats=w.type==='melee'?{Schaden:m(w.dmg*2),Tempo:m(w.rate*32),Reichweite:m(w.range*12),Präzision:80}
    :{Schaden:m(w.type==='gun'?w.dmg*w.pellets*.72:100),Tempo:m(w.rate*7.4),Reichweite:m(w.range*.45),Präzision:m(100-(w.spread||.03)*950)}}
/** Baseball bat – not in the CC0 pack, so it is turned here. Grip at the origin side, business end up (+Y) like the knife. */
export function ensureBat(G){const P=G.assets?.packs?.guns;if(!P||P.bat)return;const pts=[[0,-.42],[.026,-.415],[.028,-.395],[.016,-.38],[.0155,-.12],[.022,.06],[.032,.26],[.034,.4],[.028,.435],[0,.44]].map(p=>new THREE.Vector2(p[0],p[1]));
  let g=new THREE.LatheGeometry(pts,9);g.deleteAttribute('uv');g=g.toNonIndexed();g.computeVertexNormals();const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const y=p.getY(i),t=y<-.13?[.035,.03,.03]:Math.abs(y-.3)<.02?[.3,.04,.03]:[.42,.23,.1],v=.92+.16*((i/3|0)%2);c[i*3]=t[0]*v;c[i*3+1]=t[1]*v;c[i*3+2]=t[2]*v}
  g.setAttribute('color',new THREE.BufferAttribute(c,3));g.name='bat';P.bat=g;if(G.assets.meta.guns)G.assets.meta.guns.bat={size:[.068,.86,.068],tris:p.count/3}}
