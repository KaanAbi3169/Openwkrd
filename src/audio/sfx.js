// Catalogue of all synthesised sounds. The kits are self-contained recipe factories; forge.js builds them in a worker or in time slices.
import {dspKit} from './dsp.js';
import {forgeCore} from './forge.js';
import {hornKit} from './kit-horns.js';
import {engineKit} from './kit-engines.js';
import {crashKit} from './kit-crash.js';
import {gunKit} from './kit-guns.js';
import {foleyKit} from './kit-foley.js';
import {roomKit} from './kit-rooms.js';
import {ambienceKit,uiKit} from './kit-ambience.js';
import {CLASSES} from './engines.js';
import {PROFILES} from './speakers.js';
/** a kit that needs data gets it as a second argument: the pair [factory,data] is written into the worker source */
const withData=(kit,data)=>{const f=def=>kit(def,data);f.toString=()=>`def=>(${kit})(def,${JSON.stringify(data)})`;return f};
export const KITS=[hornKit,withData(engineKit,CLASSES),crashKit,gunKit,foleyKit,roomKit,ambienceKit,uiKit];
const core=forgeCore(dspKit,KITS,null);
export const RECIPES=core.RECIPES;
/** crowds are real sentences of many speakers on top of each other: built by the voice kit */
const TALK=['Hast du das gesehen? Das glaubt mir doch keiner.','Nein, ich komme später nach.','Und dann hat er einfach aufgelegt.','Wir nehmen noch zwei Bier und die Rechnung.','Das war früher viel billiger.','Ja genau, da vorne um die Ecke.','Meine Schwester wohnt jetzt am Hafen.','Warte mal kurz, ich muss telefonieren.','Morgen soll es wieder regnen.','Der Laden macht doch erst um zehn auf.'];
const mob=(seed,o)=>({k:'say',spec:{crowd:1,seed,lines:TALK,profs:PROFILES,len:9,voices:9,lufs:-33,...o}});
export const VOICED={crowd:[mob(5,{}),mob(23,{})],crowd_bar:[mob(41,{voices:12,laughs:3}),mob(67,{voices:12,laughs:2})]};
for(const n in VOICED)RECIPES[n]={n:2,loop:1,amb:1,max:2,pr:2,lufs:-33,sr:24000,voiced:1};
/** names used by older code -> recipe */
export const ALIAS={step:'st_asphalt',step_grass:'st_grass',step_sand:'st_sand',step_wood:'st_wood',step_metal:'st_metal',step_wet:'st_wet',starter:'start_petrol',tire:'tire_pop',tyre:'tire_pop',ui_ok:'ui_tap',ui_close:'ui_back',
  engine:'eng_i4_l1',engine_bike:'eng_twin_l1',engine_truck:'eng_hd_l1',engine_boat:'eng_boat_l1',horn_loop:'horn_sedan',horn_truck:'horn_truck',taxi_horn:'horn_taxi',crash_s:'cr_dent',crash_m:'cr_crunch',crash_l:'cr_heavy',brake:'brake_squeal',bell:'register',camera_shot:'camera',splash_s:'swim',punch_heavy:'punch_ko',horn:'horn_sedan',hurt_m:'punch_body',hurt_f:'punch_body',club:'club_thump',lounge:'room',music:'room'};
export const resolve=n=>RECIPES[n]?n:RECIPES[ALIAS[n]]?ALIAS[n]:null;
