// Station list and song registry. Gains are calibrated with qa/test-audio.mjs so all songs sit at the same loudness.
import * as A from './songs-a.js';import * as B from './songs-b.js';
export {compose} from './compose.js';
export const SONGS={...A,...B};
const GAIN={};
for(const k in SONGS)SONGS[k].gain=GAIN[k]??1;
export const STATIONS=[
 {id:'bordstein',name:'Radio Bordstein',freq:'89,7',icon:'🎤',songs:['betonblumen','nachtbus'],idents:['Radio Bordstein – Beats vom Betonboden.','Radio Bordstein. Wer uns hört, zahlt keine Gebühren.','Verkehr: Stau auf der Kronenbrücke. Schuld ist wieder keiner.']},
 {id:'neon',name:'Neon FM',freq:'98,4',icon:'🌆',songs:['chromherz','kuestenautobahn'],idents:['Neon FM – für immer 1984.','Neon FM. Sonnenbrille auf, Fernlicht an.','Neon FM: Schulterpolster sind Pflicht.']},
 {id:'hafen',name:'Hafen Bass',freq:'103,3',icon:'🏗️',songs:['kranballett','container'],idents:['Hafen Bass – der Kran tanzt.','Hafen Bass. Nachbarn hassen diesen Sender.','Hafen Bass: 40 Fuß, ein Subwoofer.']},
 {id:'lounge',name:'Goldstrand Lounge',freq:'106,9',icon:'🍹',songs:['salz','sundowner'],idents:['Goldstrand Lounge – reich klingt so.','Goldstrand Lounge. Schirmchen im Glas, Leiche im Pool.','Goldstrand Lounge: für Leute mit Steuerberater.']},
 {id:'volksfunk',name:'Volksfunk 98',freq:'98,0',icon:'🎺',songs:['blaskapelle','prosit'],idents:['Volksfunk 98 – Heimat, laut und unverzollt.','Volksfunk 98. Humptata seit 1898.','Volksfunk 98 grüßt den Kegelclub „Alle Neune, keine Zeugen“.']},
 {id:'off',name:'Funkstille',freq:'',icon:'🔇',songs:[],idents:[]},
];
