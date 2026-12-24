// Tables and pure helpers for the wanted system.
// heat: added when the crime is known. loud: metres at which any cop reacts without seeing it. min: at least this many stars.
// seen: witnesses must see it (peds), quiet: never reported by ear. cool: same crime counts again only after this many seconds.
export const CRIMES={
  shoot:{heat:7,loud:75,label:'Schüsse gemeldet',cool:1.2,ped:45,lethal:true},
  hit_ped:{heat:10,loud:25,label:'Passant angefahren',cool:.5,ped:35},
  kill:{heat:24,loud:30,label:'Mord',cool:.15,ped:40,min:1,lethal:true},
  kill_cop:{heat:46,loud:160,label:'Polizist getötet',cool:.15,min:3,ped:50,lethal:true},
  steal_car:{heat:11,loud:0,label:'Autodiebstahl',cool:3,ped:24},
  robbery:{heat:30,loud:0,label:'Raubüberfall',cool:6,ped:25,min:2},
  bank_robbery:{heat:70,loud:0,label:'Banküberfall',cool:20,ped:30,min:3},
  explosion:{heat:36,loud:200,label:'Explosion',cool:.8,ped:90,min:2,lethal:true},
  speeding:{heat:4,loud:0,label:'Raserei',cool:6,ped:0},
  assault:{heat:9,loud:0,label:'Körperverletzung',cool:1.5,ped:24},
  trespass:{heat:11,loud:0,label:'Hausfriedensbruch',cool:8,ped:18},
  ram_cop:{heat:9,loud:60,label:'Streifenwagen gerammt',cool:2.5,ped:0},
  resist:{heat:10,loud:0,label:'Widerstand',cool:3,ped:0},
};
export const HEAT=[0,10,30,68,125,205];               // heat needed for each star
export const starsFor=h=>{let s=0;for(let i=1;i<6;i++)if(h>=HEAT[i])s=i;return s};
// Response per star. cars/cops are upper bounds, further limited by CAPS (quality tier).
export const RESPONSE=[
  {cars:0,cops:0},
  {cars:1,cops:3,model:'police',weapons:['pistol'],every:5},
  {cars:3,cops:6,model:'police',weapons:['pistol'],every:4},
  {cars:4,cops:8,model:'police',weapons:['pistol','smg','shotgun'],every:3.5,block:26},
  {cars:5,cops:10,model:'policesuv',swat:true,weapons:['smg2','rifle','shotgun'],every:3,block:22},
  {cars:6,cops:12,model:'policesuv',swat:true,weapons:['rifle','rifle2','smg2'],every:2.5,block:20,heli:true},
];
export const CAPS=[{cars:3,cops:6},{cars:4,cops:8},{cars:5,cops:10},{cars:6,cops:12}];
export const STAR_FADE=[0,13,15,16,17,18];            // seconds unseen (inside the circle) per star lost
export const LINES={
  arrest:['Stehen bleiben! Polizei!','Hände hoch! Sofort!','Auf den Boden!','Keine Bewegung!','Du bist festgenommen!'],
  car:['Aussteigen! Hände auf den Kopf!','Motor aus! Raus da!','Raus aus dem Wagen!'],
  combat:['Feuer frei!','Er schießt! Deckung!','Waffe fallen lassen!','Ich decke dich!','Bleib unten!'],
  chase:['Er haut ab!','Hinterher!','Schneid ihm den Weg ab!','Zu Fuß unterwegs, verfolge!'],
  lost:['Wo ist er hin?','Sichtkontakt verloren!','Sucht die Gasse ab!','Der ist hier irgendwo …'],
  found:['Da ist er!','Sichtkontakt! Los, los!','Ich seh ihn!'],
  back:['Zurück zum Wagen!','Einsteigen, schnell!'],
  down:['Kollege am Boden!','Brauche Verstärkung!','Sanitäter! Schnell!'],
  swat:['SEK! Waffe weg!','Zugriff!','Linke Seite sichern!','Vorrücken!'],
  inside:['Polizei! Alle runter!','Er ist hier drin!'],
  npc:['Waffe weg! Du da!','Polizei! Aufhören!'],
  idle:['Alles ruhig heute …','Noch vier Stunden bis Feierabend.','Zentrale, hier Streife zwölf.','Weitergehen, bitte.'],
};
import {pick} from '../core/util.js';export {pick};
/** Clothing fingerprint: a new outfit makes officers unsure. */
export const lookSig=l=>l?[l.sex,l.Head,l.Body,l.Legs,l.Feet,l.colors?JSON.stringify(l.colors):''].join('|'):'';
export const carSig=v=>v?v.id+'|'+(v.paint??'')+'|'+(v.mods?.paint??'')+'|'+(v.mods?.livery??''):'';
/** Does the current view show this point? Used so that nothing pops in or out in front of the player. */
export function inView(G,x,y,z,near=0){const c=G.camera3,e=c.matrixWorld.elements,dx=x-c.position.x,dy=y-c.position.y,dz=z-c.position.z,d=Math.hypot(dx,dy,dz);if(d<near)return true;
  const far=Math.min(240,G.render?.quality?.drawDist||240);if(d>far)return false;
  const f=-(dx*e[8]+dy*e[9]+dz*e[10]);if(f<=0)return false;const r=Math.abs(dx*e[0]+dy*e[1]+dz*e[2]),t=Math.tan(c.fov*Math.PI/360)*c.aspect;if(r>f*t+4)return false;
  A.x=c.position.x;A.y=c.position.y;A.z=c.position.z;B.x=x;B.y=y+1.2;B.z=z;return G.collision.clear(A,B,0)}
const A={x:0,y:0,z:0},B={x:0,y:0,z:0};
