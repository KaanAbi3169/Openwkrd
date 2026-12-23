# BORDSTEIN: das komplette Spiel als Prompt

Stand: 23.12.2026, Commit `2bd7440`. Zusammengestellt aus dem Quellcode und der Git-Historie.

**So benutzt du die Datei:** Teil 1 ist der Prompt, mit dem man das Spiel in dieser Form neu beauftragen kann. Teil 2 erklärt, wie es programmiert ist. Teil 3 listet alle Änderungen, Teil 4 die offenen Schwächen. Im Anhang stehen alle Code-Dateien, Beispielcode und die Quellen. Der vollständige Code hat rund 12.300 sehr lange Zeilen (2 MB) und passt nicht in einen Prompt. Er liegt im GitHub-Projekt `kaanabi3169/openwkrd`, Branch `claude/ecstatic-maxwell-g41vjy`.

---

# Teil 1: Der Prompt

Baue ein komplettes 3D-Open-World-Gangsterspiel, das auf dem Handy im Browser läuft.

**Name und Welt:** Das Spiel heißt BORDSTEIN. Es spielt in der erfundenen Stadt Port Varro, die wie New York aufgebaut ist. Verwende keine echten Marken, keine echten Personen und nichts aus bestehenden Spielen. Die Spieltexte sind deutsch, per Du und mit trockenem Humor. Code und Kommentare sind englisch.

**Ziel des Spiels:** Du bist Mika „Bordstein“ Brandt und startest mit 40 Dollar in der Gosse. Du arbeitest dich über neun Ränge hoch: Straßenkind, Kleinganove (2.500 $), Hehler (15.000 $), Vollstrecker (60.000 $), Drahtzieher (200.000 $), Unterboss (600.000 $), Millionär (1 Mio. $), Multimillionär (3 Mio. $), König von Port Varro (10 Mio. $). Es zählt das gesamte Vermögen.

**Stadt**
- Eine lange Insel mit breiten Avenues und engen Querstraßen, dazu ein zweiter Stadtteil hinter dem Fluss. Zwei Hängebrücken verbinden beide.
- Neun Bezirke: Gosse, Downtown, Neon, Südpier, Altstadt, Sonnenberg, Gartenstadt, Hafen, Strand.
- 832 Gebäude, alle mit Tür zum Betreten. Der höchste Turm hat 58 Stockwerke.
- Volkspark, Neonplatz mit Leuchtreklamen, Piers, Strand, Hafen und eine Statue im Wasser.
- Tag und Nacht (eine Spielstunde dauert 60 Sekunden), dazu klares Wetter, Wolken, Regen, Nebel und Sturm.

**Spielfigur:** Laufen, rennen, klettern, schwimmen, schlagen, zielen, abrollen, Autos knacken und Fahrer herausziehen. 92 Kleidungsstücke zum Kombinieren und Umfärben, dazu Friseur und Fitnessstudio.

**Fahrzeuge:** 26 Modelle: Ziko Pico (compact), Ziko Volta (hatchback), Meridan Senator (sedan), Meridan Kombi (wagon), Harbor Familia (minivan), Kodar Packmann (pickup), Kodar Fels (offroad), Kodar Massiv (suv), Vantor Stilo (coupe), Corvex Furia (sport), Hammerl V8 (muscle), Corvex Brisa (roadster), Meridan Kaiser (limo), Meridan Droschke (taxi), Meridan Streife (police), Kodar Streife (policesuv), Retter 112 (ambulance), Wache 3 Löschzug (firetruck), Harbor Packer (van), Goliat Siebeneinhalb (truck), Stadtbus Linie 9 (bus), Kodar Ungetüm (monster), Donnerbock 1200 (bike1), Viperon 900 RS (bike2), Seewolf 28 (boat), Libelle MH-5 (heli). Mit eigener Fahrphysik, Schäden, Türen, Innenraum, Tacho, Scheibenwischern und Licht.

**Tuning:** Lack in vier Arten, Felgen, Motor, Bremsen, Fahrwerk, Turbo, Lachgas, Panzerung, Spoiler, Unterbodenlicht, Tönung, Kennzeichen und Beklebung.

**Waffen:** Fäuste, Stichling, Kneipenargument, Marder 9, Marder 45 Chrom, Witwenmacher, Hummel M5, Hornisse K7, Karpat 74, Greif SG-9, Türöffner 12, Kurzer Prozess, Fernweh .338, Knallfrosch, Hausfriedensbruch.

**Polizei:** Fünf Fahndungssterne. Streifen zu Fuß und im Auto, Verfolgung, Rammen, Straßensperren, Nagelbänder und bei fünf Sternen ein Hubschrauber. Du kannst verhaftet werden oder untertauchen.

**Story mit 25 Missionen in sechs Kapiteln**
1. *Bordstein:* Rausgeflogen, Geliehen ist geliehen, Extra Zwiebeln, Ede braucht Teile, Kleider machen Beute, Eisenwaren, Feuerleiter
2. *Crew:* Viertelmeile, Die Erbin, Container 4711, Nachtfracht, Blaulicht
3. *Neon:* Bass und Blei, Die Donna fährt Limousine, Dachgeschoss
4. *Banken:* Sparstrumpf, Generalschlüssel, Zentralnervensystem
5. *Verrat:* Dreißig Silberlinge, Omas Geheimnis, Kassensturz
6. *Morgenröte:* Gartenparty, Projekt Abendrot, Brandls Akte, Varro Tower

**Personen:** Oma Hilde, Schrauber-Ede, Pfandleiher Kralle, Reederei-Erbin Jo Marlow, DJ Voltage, Kommissarin Brandl und Gegenspieler Viktor Falkenhorst.

**Überfälle**
- Drei Banken: Kiezkasse Altstadt, Goldstrand Privatbank, Varro Zentralbank.
- Drei Wege: mit Gewalt, leise oder verkleidet.
- Vorbereitung (Bohrer, Fluchtwagen, Uniformen), eigene Crew mit Anteil, Tresor, Beute mit Gewicht, Flucht und Aufteilung.
- Außerdem Ladenüberfälle, Juwelier und Geldtransporter.
- Minispiele auf dem Touchscreen: Kabel, Schloss, Tresor, Tastenfeld, Bohrer, Schaltkreis, Armdrücken.

**Nebenjobs:** Taxi, Essens- und Paketlieferung, Krankenwagen, Straßenrennen, Autos auf Bestellung klauen, Kopfgeldjagd, Stuntrampen, 50 versteckte Kronkorken, Bandenreviere, Geldautomaten hacken, Boxkampf, Zufallsereignisse.

**Besitz:** Acht Wohnungen von Omas Bude bis zum Penthouse für 5,5 Mio. $. Acht Geschäfte vom Imbiss für 12.000 $ bis zum Casino-Anteil für 4 Mio. $, mit Einnahmen, Lager, Ausbau und Zwischenfällen. Dazu Aktien und ein Bankkonto.

**Bedienung:** Touch, Tastatur mit Maus und Gamepad. Hoch- und Querformat. Minikarte mit Navigation, große Karte, Spielhandy, Speicherplätze und Fotomodus.

**Ton:** Fünf Radiosender mit eigenen Stücken. Alle Geräusche und die gesamte Musik entstehen per Code, ohne Tondateien.

**Grafik:** So realistisch wie auf dem Handy möglich: gescannte Materialien, echte Fensterrahmen, sichtbare Räume hinter Glas, echte Spiegelungen, Schatten, Regenreflexe und Lichtstrahlen.

**Arbeitsregeln**
1. Prüfe jede Änderung im laufenden Spiel und sieh dir Bildschirmfotos an.
2. Vergleiche Vorher und Nachher aus derselben Kameraposition.
3. Miss die Leistung und erfinde keine Ergebnisse.
4. Behebe Ursachen, nicht nur sichtbare Symptome.
5. Nutze nur eigene oder sauber lizenzierte Modelle und nenne ihre Urheber.
6. Gib kein Geld aus und stelle die Technik nicht grundlegend um, ohne zu fragen.
7. Sage offen, was noch nicht gut genug ist.

---

# Teil 2: So ist es programmiert

## Technik
- **Sprache:** JavaScript in 147 einzelnen Modulen, ohne Spiel-Baukasten.
- **3D:** Three.js r180 mit WebGL2, dazu eigene Shader in GLSL. Shader sind kleine Programme, die auf dem Grafikchip laufen.
- **Modelle und Texturen:** Blender mit Cycles, glTF Transform, Meshoptimizer, Sharp und eigene Skripte in `tools/`.
- **Bauen:** esbuild macht daraus eine Spieldatei. Alles zusammen ist 32 MB groß.
- **Testen:** Playwright startet das Spiel in einem Browser ohne Bildschirm, spielt Abläufe durch und macht Fotos.

## Aufbau
`main.js` lädt zuerst alle Dateien und startet dann 24 Module in fester Reihenfolge: Grafik, Himmel, Effekte, Ton, Boden, Straßenobjekte, Gebäude, Innenräume, Figuren, Akteure, Fahrzeuge, Spieler, Kampf, Verkehr, Fußgänger, Polizei, Läden, Garage, Besitz, Missionen, Überfälle, Nebenjobs, Oberfläche und Kamera.

Alle Module hängen an einem gemeinsamen Objekt `G`. Sie melden sich Ereignisse über einen Verteiler (`G.bus`), zum Beispiel „Spieler ist eingestiegen“. Fällt ein Modul beim Start aus, springt ein einfacher Ersatz ein und das Spiel läuft weiter.

Dieser Code läuft bei jedem Bild:

```js
/** Advance the world by dt seconds (no rendering). */
G.step=dt=>{G.dt=dt;G.time+=dt;G.frame++;G.input.begin();
  if(!G.paused){for(const m of G.order)if(m.o.update)try{m.o.update(dt)}catch(e){fail(m.id,e)}try{G.interact.update(dt)}catch(e){fail('interact',e)}for(const m of G.order)if(m.o.lateUpdate)try{m.o.lateUpdate(dt)}catch(e){fail(m.id,e)}}
  for(const m of G.order)if(m.o.always)try{m.o.always(dt)}catch(e){fail(m.id,e)}   // always(): runs even when paused (menus, title)
  G.input.end()};
```

## Die einzelnen Systeme
- **Stadt:** `city.js` berechnet Straßen, Blöcke und Gebäude aus festen Regeln. Dadurch ist die Stadt bei jedem Start gleich und braucht keine große Kartendatei.
- **Gebäude:** Jedes Haus entsteht aus Stilregeln. In der Nähe werden echte Fenster- und Ladenmodelle eingesetzt, in der Ferne übernimmt ein günstiger Shader. Hinter dem Glas liegen Räume, die in Blender berechnet wurden.
- **Boden:** Ein Material mischt Asphalt, Beton und Pflaster aus Scans mit Rissen, Teernähten und Markierungen. Bei Nässe spiegelt es.
- **Innenräume:** Baupläne für Banken, Läden, Wohnungen, Clubs, Büros, Polizei und Krankenhaus. Ein Innenraum wird erst beim Betreten gebaut.
- **Figuren:** 15 Personenmodelle, zerlegt in Kopf, Oberteil, Hose und Schuhe, auf einem gemeinsamen Skelett. Bewegungen werden gemischt, dazu kommen Waffenhaltung und Stürze per Physik.
- **Fahrzeuge:** Alle Fahrzeuge werden in etwa vier Zeichenaufrufen gezeichnet. Farbe, Schmutz, Schäden und Licht jedes Autos liegen in einer Datentextur.
- **Verkehr und Fußgänger:** Autos folgen Fahrspuren, halten Abstand und beachten Ampeln. Fußgänger gehen über Zebrastreifen, telefonieren, sitzen und fliehen bei Gefahr.
- **Missionen:** Jede Mission ist eine Folge von Schritten wie „fahre hin“, „verfolge“ oder „schalte aus“. Danach räumt das Spiel alles auf, was die Mission erzeugt hat.
- **Speichern:** Der Fortschritt liegt als Text im Speicher des Browsers auf dem Gerät.

## Grafikstufen
Das Spiel misst die Bildzeit. Wird es zu langsam, senkt es erst die Auflösung und dann die Stufe. Läuft es länger flüssig, geht es wieder hoch. Die erreichte Stufe merkt es sich.

```js
export const TIERS=[
 {tier:0,pixelRatio:1,   shadow:false,shadowSize:0,   shadowRadius:0, shadowEvery:0,pcf:1,drawDist:230,post:false,msaa:0,fxaa:false,bloom:0,rain:350, minScale:.7},
 {tier:1,pixelRatio:1.25,shadow:true, shadowSize:1024,shadowRadius:42,shadowEvery:2,pcf:1,drawDist:330,post:true, msaa:0,fxaa:true, bloom:3,rain:700, minScale:.65},
 {tier:2,pixelRatio:1.6, shadow:true, shadowSize:1536,shadowRadius:55,shadowEvery:1,pcf:2,drawDist:480,post:true, msaa:4,fxaa:false,bloom:4,fx:1,rain:1200,minScale:.65},
 {tier:3,pixelRatio:2,   shadow:true, shadowSize:2048,shadowRadius:75,shadowEvery:1,pcf:2,drawDist:720,post:true, msaa:4,fxaa:false,bloom:5,fx:2,rain:2000,minScale:.7}];
```

`drawDist` ist die Sichtweite in Metern, `shadowSize` die Schattenauflösung, `msaa` die Kantenglättung. `fx` schaltet Umgebungsschatten, Lichtstrahlen und Regenspiegelungen ein.

## Tests
Es gibt 43 Testskripte: `test-activities.mjs`, `test-audio.mjs`, `test-bldnan.mjs`, `test-brain.mjs`, `test-buildings.mjs`, `test-char-game.mjs`, `test-characters.mjs`, `test-clouds.mjs`, `test-combat.mjs`, `test-context.mjs`, `test-economy.mjs`, `test-fx.mjs`, `test-gangs.mjs`, `test-garage.mjs`, `test-heists.mjs`, `test-heists2.mjs`, `test-interiors.mjs`, `test-kits.mjs`, `test-living-fill.mjs`, `test-living-scen.mjs`, `test-living.mjs`, `test-mission-ai.mjs`, `test-mission-flow.mjs`, `test-missions.mjs`, `test-play.mjs`, `test-player-inside.mjs`, `test-player-lockpick.mjs`, `test-player.mjs`, `test-police.mjs`, `test-props.mjs`, `test-race.mjs`, `test-render.mjs`, `test-render2.mjs`, `test-shadow.mjs`, `test-shops-play.mjs`, `test-shops-ui.mjs`, `test-skyline.mjs`, `test-stripes.mjs`, `test-swim.mjs`, `test-terrain-walk.mjs`, `test-terrain.mjs`, `test-ui.mjs`, `test-vehicles.mjs`.

Zuletzt liefen nach dem Fahrzeugumbau zwölf davon ohne neue Fehler, darunter alle 25 Missionen im automatischen Durchlauf. Ein automatischer Durchlauf ersetzt kein echtes Spielen auf dem Handy.

---

# Teil 3: Was ich geändert habe

## Die wichtigsten Schritte
1. **Grundgerüst:** Startprogramm, Eingabe, Kollision, Speichern, Testumgebung.
2. **New York:** Die erste Karte habe ich verworfen und die Stadt neu aufgebaut.
3. **Spielinhalt:** Figuren, Verkehr, Polizei, Kampf, Läden, Tuning, Geschäfte, Missionen, Überfälle. Daran haben mehrere KI-Agenten parallel gearbeitet, nach gemeinsamen Regeln in `docs/CONTRACT.md`.
4. **Alle Missionen getestet und repariert:** unter anderem Turmdach, eingeklemmte Autos, Razzien, endlose Verfolgungen und die Schwierigkeit.
5. **Neue Autos und Lichter:** 20 neue Automodelle und richtige Scheinwerfer, nachdem die Lichter fehlerhaft aussahen.
6. **Neue Menschen:** 15 realistischere Modelle mit austauschbarer Kleidung.
7. **Schwarze Streifen auf dem Asphalt:** Die Effekte lasen die Tiefenwerte zwischen zwei Bildpunkten ab. Jetzt lesen sie genau in der Mitte. `test-stripes.mjs` überwacht das.
8. **Neuer Straßenboden:** gescannter Asphalt, Gehwegplatten und Pflaster.
9. **Gebäude:** modellierte Fenster und Schaufenster, Wandrelief aus Scans und Räume hinter Glas.
10. **WebGL2 gegen WebGPU:** Testseite gebaut und auf deinem iPhone gemessen. 3000 Objekte: 3,4 gegen 8,4 ms. Lack und Lampen: 1,1 gegen 0,5 ms. Das Spiel bleibt vorerst bei WebGL2.
11. **Autos, zweite Runde:** siehe nächster Abschnitt.

## Die letzte Änderung im Detail
- **`src/render/probe.js` (neu):** fotografiert die Straße um dich herum in sechs Richtungen, ein Bild pro Frame. Lack und Scheiben spiegeln dieses Bild. Zwei Bilder wechseln sich weich ab, damit man den Übergang kaum sieht.
- **`src/vehicles/material.js`:** Klarlack über Metallschicht, Reifenprofil und Bremsscheiben im Shader.
- **`src/vehicles/parts.js` und `view.js`:** neue Geometrie für Bremsscheiben und Bremssättel. Die Sättel drehen sich nicht mit dem Rad.
- **`src/vehicles/cabin.js`:** Autoscheiben spiegeln ebenfalls die echte Straße.
- **`src/render/renderer.js`:** bindet die Spiegelung ein und merkt sich die Grafikstufe.

## Alle gespeicherten Stände
- `8494aee` Foundation: asset pipeline, engine core, city data, module contract, headless QA harness
- `0c6c1f5` Ignore raw asset link
- `9d2afde` Rebuild the city as a New York style map
- `5652ef3` Add renderer, sky, weather and far skyline
- `a382bc0` Fix clouds stretching into streaks
- `680f2a3` Add terrain, roads, water, bridges, park and piers
- `caba23a` Work in progress: buildings, props, characters, vehicles, AI, combat, missions, shops, interiors, UI, audio
- `42e409c` Finish street props, trees, beach and harbour statue
- `7627e14` Finish New York building exteriors and rename the Altstadt bank
- `45d77f2` Finish vehicles, driving physics and fix black car paint
- `87085cf` Finish player, characters, traffic, pedestrians, police, combat and touch UI
- `f56f5a8` Finish audio, shops, garage tuning and business empire
- `649a346` Finish story missions, lockpick, police map data; fix endless car alarm lights and credit links
- `319c691` Finish interiors and heists; fix truck robbery, new-game intro, getting out of the water
- `5b61399` Fix missions found by real-input playthrough: tower roof, boxed-in cars, raids, difficulty
- `b1073f3` Fix mission contact prompts, endless foot chases, tailing difficulty and credit links
- `a9e9c8f` Realistic vehicles: 20 new car models with baked occlusion, real lamp units and road light; neutral night grading; fix invalid pixels in light beams
- `49f74fe` New realistic people: 15 artist-made and scanned models with exchangeable, recolourable clothes
- `534010d` City stage: contact shadows, sun shafts, wet reflections, scanned street props and trees, sidewalk sheds, street light on everything
- `9e3aed1` Fix dark bands on flat ground: snap depth lookups to texel centres in the screen-space passes; cockpit view, wipers, scratches
- `7dcbb91` Scanned PBR ground: asphalt with tar seams and cracks, concrete flags, cobbles; discreet district label
- `4044764` Modelled windows and shop fronts with baked AO, scanned wall relief, path traced rooms behind the glass; restore ground textures after a lost graphics context
- `19b81b3` Benchmark page: same scenes through WebGLRenderer and WebGPURenderer
- `b012e3f` Night glass: no floating window reflections over lit rooms, calmer shop light; array textures reload when the image is gone; renderer comparison
- `2bd7440` Vehicles: real street reflections, clear coat over flake layer, tyre tread, brake discs and calipers; remember the reached quality tier

---

# Teil 4: Was noch nicht gut genug ist
- **Hauptfigur:** Gesicht, Haut, Haare, Mimik und Fußkontakt sind noch zu einfach. Das ist der nächste Schritt.
- **Fahrzeuge:** Das Sportmotorrad ist kantig, Bus und Löschzug haben noch keine neuen Bremsen.
- **Gebäude:** Hochhausfassaden sind flach und Ladenfronten wiederholen sich.
- **Nacht:** Unbeleuchtete Stellen sind zu dunkel.
- **Natur und Straße:** mehr Baumarten, Gras, Laub, Baustellen und Cafés fehlen.
- **Licht:** Indirektes Licht in Echtzeit, weichere Schatten in der Ferne und Haut mit Lichtdurchlass fehlen.
- **Leistung:** Die Bildrate im echten Spiel auf deinem iPhone ist noch nicht gemessen.
- **Unreal Engine 5:** nur auf dem Papier verglichen, nicht getestet. Das Streaming bräuchte bezahlte Server.

---

# Anhang A: Beispielcode

## Spiegelungen (`src/render/probe.js`, vollständig)

```js
// Local reflection probe: the street around the player is drawn into a small cube map, one face per frame, so paint and glass mirror the real surroundings.
// Two cubes take turns and are cross-faded, which hides the change. People and vehicles are left out: they would smear, and vehicles read this very texture.
import * as THREE from 'three';
const KEEP=new Set(['sky','skyline','terrain','water','props','buildings','bridgeLights']);
/** GLSL: vec3 streetEnv(world direction, world position, lod). Needs samplerCube uLocA,uLocB; vec3 uLocPA,uLocPB; float uLocMix */
export const PROBE_GLSL=/*glsl*/`
uniform samplerCube uLocA;uniform samplerCube uLocB;uniform vec3 uLocPA;uniform vec3 uLocPB;uniform float uLocMix;uniform float uLocOn;
vec3 pDir(vec3 d,vec3 o){float l=length(o);o*=min(1.,5./max(l,.001));return normalize(d*13.+o);}
vec3 streetEnv(vec3 d,vec3 w,float lod){vec3 a=textureLod(uLocA,pDir(d,w-uLocPA),lod).rgb,b=textureLod(uLocB,pDir(d,w-uLocPB),lod).rgb;return min(mix(a,b,uLocMix),vec3(6.));}
`;
export const probeUniforms=()=>({uLocA:{value:null},uLocB:{value:null},uLocPA:{value:new THREE.Vector3()},uLocPB:{value:new THREE.Vector3()},uLocMix:{value:0},uLocOn:{value:0}});
export function createProbe(G,r){
  const mk=()=>{const rt=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});const c=new THREE.CubeCamera(.3,1500,rt);if(c.coordinateSystem!==r.coordinateSystem){c.coordinateSystem=r.coordinateSystem;c.updateCoordinateSystem()}return{rt,c,pos:new THREE.Vector3(1e6,0,0),hour:-99}};
  let P=null,to=0,face=-1,mix=0,ready=false,age=0;const at=new THREE.Vector3();
  const U=probeUniforms();
  const hidden=[];
  function shoot(p,i){const s=G.scene;for(const o of s.children)if(o.visible&&!o.isLight&&!KEEP.has(o.name)&&!(o.type==='Object3D'&&!o.children.length)){o.visible=false;hidden.push(o)}
    const t=p.rt.texture,tg=r.getRenderTarget(),need=r.shadowMap.needsUpdate;t.generateMipmaps=i===5;r.shadowMap.needsUpdate=false;
    try{r.setRenderTarget(p.rt,i);r.render(s,p.c.children[i])}finally{t.generateMipmaps=true;r.setRenderTarget(tg);r.shadowMap.needsUpdate=need;for(const o of hidden)o.visible=true;hidden.length=0}}
  const start=()=>{const p=P[to];p.pos.copy(at);p.hour=G.state.d.time;p.c.position.copy(at);p.c.updateMatrixWorld(true);face=0};
  return{U,reset(){ready=false;face=-1;U.uLocOn.value=0;age=0},
    /** once per frame before the main pass */
    update(dt,on){if(!on||G.interiors&&G.interiors.current||!G.player||!G.player.pos){U.uLocOn.value=0;if(!on&&P){for(const p of P)p.rt.dispose();P=null;ready=false;face=-1}return}
      if(!P){P=[mk(),mk()];to=0;ready=false;face=-1;U.uLocA.value=P[0].rt.texture;U.uLocB.value=P[1].rt.texture}
      const v=G.player.vehicle,q=v?v.pos:G.player.pos;at.set(q.x,q.y+1.25,q.z);age+=dt;
      const goal=to?0:1;   // the cube on show is the one that is not being drawn
      if(ready){mix+=Math.sign(goal-mix)*Math.min(Math.abs(goal-mix),dt*4)}
      if(face<0){const o=P[1-to],dh=Math.abs(G.state.d.time-o.hour),far=o.pos.distanceToSquared(at);if(ready&&(far>3600||Math.min(dh,24-dh)>.6))ready=false;   // teleport or a jump in time: redraw at once
        if(!ready||mix===goal&&age>.2&&(far>9||Math.min(dh,24-dh)>.12))start()}
      if(face>=0){const n=ready?1:6;for(let k=0;k<n&&face<6;k++)shoot(P[to],face++);if(face>5){face=-1;age=0;(to?U.uLocPB:U.uLocPA).value.copy(P[to].pos);if(!ready){ready=true;mix=to}to=1-to}}
      U.uLocMix.value=mix;U.uLocOn.value=ready?1:0}}}
```

## Räder, Bremsscheiben, Bremssättel (Auszug aus `src/vehicles/parts.js`)

```js
/** wheel geometry: green = distance from the axle / tyre radius (read by the tyre shader), plus a drilled brake disc behind the spokes */
export function wheelRig(g,R){const p=g.attributes.position.array,c=g.attributes.vcol.array;for(let i=0;i<p.length/3;i++)c[i*4+1]=Math.min(255,Math.hypot(p[i*3+1],p[i*3+2])/R*255);return g}
export function brakeDisc(R){const b=new Build(),r=R*.57,n=36,x=.016;const at=(k,q,X,nx,g)=>{const a=k/n*Math.PI*2;return b.v(X,Math.cos(a)*q,Math.sin(a)*q,nx,nx?0:Math.cos(a),nx?0:Math.sin(a),W[0],W[1],255,g,255,16)};
  for(let k=0;k<n;k++){const a=at(k,r*.3,x,1,77),q=at(k+1,r*.3,x,1,77),d=at(k,r,x,1,255),e=at(k+1,r,x,1,255);b.i.push(a,e,q,a,d,e);const f=at(k,r,x,0,255),h=at(k+1,r,x,0,255),i=at(k,r,x-.024,0,255),j=at(k+1,r,x-.024,0,255);b.i.push(f,j,h,f,i,j)}return b}
/** brake caliper: a rounded block that grips the disc behind the axle, does not turn with the wheel */
export function caliper(R,col){const b=new Build(),r0=R*.36,r1=R*.62,n=8,a0=Math.PI*.5+.45,a1=Math.PI*.5+1.25,X=.04,Y=-.045;const s=(a,q,x)=>[x,Math.cos(a)*q,Math.sin(a)*-q];
  const pf=[[r0,X*.45],[r0+.012,X],[r1-.02,X],[r1,X*.4],[r1,Y]];for(let k=0;k<n;k++){const a=a0+(a1-a0)*k/n,c=a0+(a1-a0)*(k+1)/n;for(let i=0;i+1<pf.length;i++){const [q,x]=pf[i],[t,y]=pf[i+1];b.quad([s(a,q,x),s(c,q,x),s(c,t,y),s(a,t,y)],col,12)}}
  for(const [a,f] of [[a0,1],[a1,0]])for(let i=0;i+1<pf.length;i++){const [q,x]=pf[i],[t,y]=pf[i+1];const Q=[s(a,q,x),s(a,t,y),s(a,t,Y),s(a,q,Y)];b.quad(f?Q:Q.reverse(),col,12)}return b.geo()}
/** two number plates placed on the body surface */
export function plates(geo,m){const B=new Build(),hy=.055,hx=.23;for(const [ax,sg] of [['z+',1],['z-',-1]]){let bz=null,by=0;const ys=sg>0?[.38,.44,.5,.33,.6]:[.62,.5,.7,.42,.8,.36];for(const f of ys){const y=m.min[1]+(m.max[1]-m.min[1])*f*.62,z=probe(geo,ax,0.01,y);if(z===null)continue;if(bz===null||z*sg>bz*sg+.05){bz=z;by=y}}if(bz===null)continue;
    let z=bz;for(const [x,y] of [[-hx,by-hy],[hx,by-hy],[hx,by+hy],[-hx,by+hy]]){const q=probe(geo,ax,x,y);if(q!==null&&q*sg>z*sg)z=q}z+=sg*.014;const x=hx*sg;B.quad([[-x,by-hy,z],[x,by-hy,z],[x,by+hy,z],[-x,by+hy,z]],[255,255,255],6,[[0,1],[1,1],[1,0],[0,0]])}return B}
/** clip the front door out of the body side. side +1 left (+x). Returns {door,hole,hinge:[x,z]} geometries in body space */
export function cutDoor(geo,m,side,z0,z1){const p=geo.attributes.position.array,n=geo.attributes.normal.array,t=geo.attributes.uv.array,c=geo.attributes.vcol.array,ix=geo.index.array,D=new Build(),H=new Build(),y0=m.min[1]+.1,y1=m.max[1]-.07,hw=m.max[0];
  const cut=(poly,k,lim,sg)=>{const o=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[k]-lim)*sg,db=(b[k]-lim)*sg;if(da>=0)o.push(a);if(da>=0!==db>=0){const u=da/(da-db);o.push(a.map((v,q)=>v+(b[q]-v)*u))}}return o};let mx=0;
  for(let i=0;i<ix.length;i+=3){const T=[0,1,2].map(k=>{const j=ix[i+k];return[p[j*3],p[j*3+1],p[j*3+2],n[j*4],n[j*4+1],n[j*4+2],t[j*2],t[j*2+1],c[j*4],c[j*4+1],c[j*4+2],c[j*4+3]]});if(T[0][11]!==T[1][11]||T[0][11]===2||T[0][11]===6)continue;
    if((T[0][3]+T[1][3]+T[2][3])*side<110)continue;if((T[0][0]+T[1][0]+T[2][0])/3*side<hw*.5)continue;let q=T;for(const [k,l,s] of [[2,z0,1],[2,z1,-1],[1,y0,1],[1,y1,-1]]){q=cut(q,k,l,s);if(q.length<3)break}if(q.length<3)continue;
    const ids=[[],[],[]];for(const v of q){const l=Math.hypot(v[3],v[4],v[5])||1;mx=Math.max(mx,v[0]*side);ids[0].push(D.v(v[0]+side*.012,v[1],v[2],v[3]/l,v[4]/l,v[5]/l,v[6],v[7],v[8],v[9],v[10],v[11]));ids[1].push(D.v(v[0]-side*.05,v[1],v[2],-v[3]/l,-v[4]/l,-v[5]/l,W[0],W[1],22,22,25,12));ids[2].push(H.v(v[0]+side*.008,v[1],v[2],v[3]/l,v[4]/l,v[5]/l,W[0],W[1],3,3,4,12))}
    for(let k=1;k+1<q.length;k++){D.i.push(ids[0][0],ids[0][k],ids[0][k+1],ids[1][0],ids[1][k+1],ids[1][k]);H.i.push(ids[2][0],ids[2][k],ids[2][k+1])}}
  return D.count?{door:D.geo(),hole:H.geo(),hinge:[mx*side*.93,z1]}:null}
/** add-ons. Local origin = mount point (roof centre / boot edge) */
export function addons(){const B=()=>new Build(),K=[10,10,11],G=[150,152,158];const o={};
  let b=B();b.box(-.56,.56,.02,.06,-.13,.13,K,12);for(const s of [-1,1])b.box(s>0?.17:-.55,s>0?.55:-.17,.06,.17,-.11,.11,[10,30,200],5,{tx:.93,tz:.7});b.box(-.17,.17,.06,.13,-.1,.1,[200,205,210],12,{tz:.8});o.lightbar=b.geo();
  b=B();b.box(-.27,.27,.01,.05,-.09,.09,K,12);b.box(-.25,.25,.05,.21,-.07,.07,[255,205,40],7,{tz:.55});for(const s of [1,-1])b.quad([[-.22*s,.065,.072*s],[.22*s,.065,.072*s],[.215*s,.2,.044*s],[-.215*s,.2,.044*s]],[255,255,255],9,[[0,1],[1,1],[1,0],[0,0]]);o.taxisign=b.geo();
  b=B();b.box(-.6,.6,-.01,.05,-.07,.06,[255,255,255],11,{tz:.4,sz:-.04});o.sp_lip=b.geo();
  b=B();b.box(-.62,.62,-.02,.12,-.1,.14,[255,255,255],11,{tz:.18,sz:-.11,tx:.95});o.sp_duck=b.geo();
  const wing=(w,h,ch,rake)=>{const q=B();for(const s of [-1,1]){q.box(s*w*.55-.018,s*w*.55+.018,-.03,h,-.07,.07,K,12,{sz:-.05});q.box(s*w-.012,s*w+.012,h-.07,h+.13,-ch*.7,ch*.6,[255,255,255],11)}
    q.quad([[-w,h,ch*.5],[w,h,ch*.5],[w,h+rake,-ch*.5],[-w,h+rake,-ch*.5]],[255,255,255],11);q.quad([[w,h-.03,ch*.5],[-w,h-.03,ch*.5],[-w,h+rake-.02,-ch*.5],[w,h+rake-.02,-ch*.5]],K,12);q.quad([[-w,h-.03,ch*.5],[w,h-.03,ch*.5],[w,h,ch*.5],[-w,h,ch*.5]],[255,255,255],11);q.quad([[w,h+rake-.02,-ch*.5],[-w,h+rake-.02,-ch*.5],[-w,h+rake,-ch*.5],[w,h+rake,-ch*.5]],K,12);return q.geo()};
  o.sp_gt=wing(.78,.3,.27,.05);o.sp_drag=wing(.7,.5,.42,.12);
  b=B();for(const s of [-1,1])b.box(s*.12-.035,s*.12+.035,-.04,.04,-.12,.08,G,12);o.exhaust=b.geo();return o}
```

# Anhang B: Alle Code-Dateien

Die Beschreibungen stammen aus den Dateien selbst und sind deshalb englisch.

### Figuren, Animation, Kamera, Spieler (`src/actors/`)

- `actors.js` (28 kB): Shared humanoid actor: movement, collision, gravity, water, knock-downs, vehicle impacts, seats, LOD.
- `anim-ctl.js` (19 kB): Animation controller: base locomotion/state -> full-body action -> upper overlay -> additive (lean, look, recoil) -> weapon IK -> legs.
- `anim-gear.js` (14 kB): Procedural accessories in bind space (canonical metres), returned as part arrays that merge into the body mesh. Slots 24+:
- `anim-guns.js` (4 kB): Grip data per weapon in gun space (barrel +Z, metres): g grip [y,z] = palm centre, fore = supporting hand, m muzzle, mag. long: two-handed shouldered (2 = shoulder tube).
- `anim-poses.js` (31 kB): Authored poses and clips. A spec describes a pose in male metres and degrees and is compiled for either rig:
- `anim-rag.js` (7 kB): Verlet ragdoll in model space (13 points). The pelvis is softly tethered to the actor origin, so the actor owner moves the body simply by moving the actor.
- `anim-rig.js` (15 kB): Skeleton maths for the character layer. No Object3D bones: a pose is a flat Float32Array frame and the skin matrices are written straight into the
- `camera.js` (15 kB): Third-person camera. Modes: foot | aim | scope | vehicle | death | cut. Positive pitch = camera above, looking down.
- `characters.js` (16 kB): Character models: one SkinnedMesh per person (one draw call), shared material, palette + skin matrices in one tiny texture per instance.
- `clothing.js` (19 kB): Wardrobe data: shop catalogue (ITEMS), fixed presets (LOOKS) and believable random people (randomLook).
- `people.js` (16 kB): Realistic people: geometry + photo textures of real-looking sources, all on one skeleton and cut into H head, T top, L legs, F feet, so everything mixes.
- `player.js` (29 kB): The player: camera-relative locomotion, traversal, aim assist, vehicle enter/exit/carjacking, death, arrest, save position.

### Verkehr, Fußgänger, Polizei (`src/ai/`)

- `barks.js` (8 kB): German one-liners. pick(key) avoids immediate repeats.
- `nav.js` (6 kB): Shared navigation helpers for ambient AI: visibility test, lane movements through junctions (Bézier + conflict table), sidewalk corner graph.
- `peds.js` (31 kB): Pedestrians: sidewalk routes, zebra crossings, street life (chats, phone, smoke, benches, dancing, busker, vendor, joggers, park, square, beach),
- `police-block.js` (7 kB): Roadblocks on the predicted route: two cars across the road, officers behind them, barriers that fly, a spike strip that eats tyres.
- `police-cars.js` (17 kB): Police vehicles: spawning, road-graph pursuit, tactics (follow, tyre shots, PIT, ram, box-in), patrol, search, unstuck.
- `police-cops.js` (13 kB): Officers on foot: foot patrol, arrest, firefights with cover, chasing, searching, returning to the car, storming interiors.
- `police-data.js` (4 kB): Tables and pure helpers for the wanted system.
- `police-heli.js` (8 kB): Police helicopter (5 stars): terrain- and tower-following flight, searchlight, sniper with a warning laser. Can be shot down.
- `police.js` (24 kB): Wanted system, dispatcher and public API (G.police).
- `traffic.js` (36 kB): Ambient traffic. Cars run "on rails" (lane + movement + lateral offset, IDM speed) and are written straight into the vehicle (v.kinematic=true);

### Klang und Musik (`src/audio/`)

- `ambience.js` (6 kB): Ambience: decides from city data (district, areas, bridges, water, streets), clock and weather what the place sounds like. No fixed coordinates.
- `audio.js` (6 kB): BORDSTEIN audio. Everything is synthesised at runtime (no sample files).
- `compose.js` (2 kB): Pattern language -> flat event list.
- `deck.js` (4 kB): Plays one composed song on any BaseAudioContext (live or offline): atlas preparation + look-ahead scheduler + small bus graph.
- `dsp.js` (6 kB): Pure-JS DSP toolbox for the sound effects (no WebAudio needed, so it also runs in Node for analysis).
- `engine.js` (11 kB): Low-level sound engine: context + buses, 24 pooled voices with stealing, virtualised loops, distance/occlusion, lazy sample building.
- `engines.js` (4 kB): Combustion-engine loops: firing pulses -> exhaust waveguide -> body resonances -> saturation. Rendered for two passes, second one kept => perfectly periodic.
- `instruments.js` (16 kB): Musical instruments. Every distinct (instrument, note, duration) used by a song is rendered ONCE into an atlas buffer
- `motors.js` (7 kB): Vehicle sound: gear/rpm driven 3-layer engine for the player's vehicle, single layer for the nearest others, sirens, skids, wind, turbo, bridge hum.
- `radio.js` (7 kB): Music director: title theme, car radio (6 stations), shop/club music, tension layer driven by wanted level, heists and missions.
- `sfx.js` (31 kB): All sound effects as recipes. RECIPES[name]={n variants, g gain, ref full-volume distance (m), max audible distance, pr priority 0-10, cd cooldown s, loop, st stereo, make(R,v)->Float32Array}
- `songs-a.js` (9 kB): Original compositions, part 1: boom bap, synthwave, title theme, tension layer.
- `songs-b.js` (11 kB): Original compositions, part 2: techno, drum'n'bass, house, bossa, polka, waltz.
- `songs.js` (2 kB): Station list and song registry. Gains are calibrated with qa/test-audio.mjs so all songs sit at the same loudness.

### Kampf (`src/combat/`)

- `brain.js` (23 kB): Reusable combat AI. const b=createCombatBrain({...}); actor.brain=b.  Works for gangs, guards, cops, bodyguards.
- `combat.js` (33 kB): Combat: weapons, hitscan, melee, damage, explosions, ammo, pickups, gangs. Public API (G.combat):
- `field.js` (3 kB): One shared flow field around the player so hunters find their way round blocks and into alleys. Built incrementally (a few cells per frame), no allocations.
- `gangs.js` (8 kB): Three gangs with turf, reputation and grudges. rep −100..100 per faction in G.state.d.flags.gangRep, lost turf in flags.turf.
- `pickups.js` (6 kB): Things to collect: weapon, ammo, health, armor, money. Pooled meshes, magnet + glow, static spots that refill.
- `projectiles.js` (6 kB): Grenades and rockets: pooled meshes, swept collision, bounce, fuse. Also burning ground (fireArea).
- `weapons.js` (5 kB): Weapon table (all names invented). dmg per pellet · rate shots/s · spread rad (standing, aimed) · hip = extra spread factor from the hip ·

### Grundsystem (`src/core/`)

- `assets.js` (2 kB): All binary content. A.packs[name][mesh] -> BufferGeometry (guns, furniture, street, cars, chars); A.meta[name] -> json; A.rigs.m/.f -> gltf (skeleton+clips); A.tex(file) -> Texture
- `bus.js` (1 kB): Tiny event bus. on() returns an unsubscribe function. A throwing listener never breaks the frame.
- `collision.js` (5 kB): Static world collision: oriented boxes in a uniform grid + analytic ground height.
- `input.js` (2 kB): Device-independent input. UI (touch), keyboard and gamepad all write here; gameplay only reads.
- `interact.js` (1 kB): World interaction points. add({x,y,z,r,label,fn,when,vehicle}) -> id. label may be a function. vehicle:true = usable while driving (default on foot only).
- `state.js` (3 kB): Persistent progress. Everything in S.d is plain JSON and saved to localStorage.
- `util.js` (1 kB): Shared maths. Angles: yaw 0 looks along +Z, forward = (sin yaw, 0, cos yaw), positive yaw turns towards +X.

### Innenräume (`src/interiors/`)

- `interiors.js` (18 kB): Interior runtime. KIT AUTHORS: the full ctx API is documented at the top of ./kit-api.js; kits live in ./kits/*.js.
- `kit-api.js` (23 kB): INTERIOR KIT API ---------------------------------------------------------------------------------------------
- `kit-build.js` (19 kB): Turns a recorded Ctx (kit-api.js) into meshes: wall/floor shells with openings, baked light + AO, doors, windows, text.
- `kit-furniture.js` (25 kB): Ready-made furniture for interior kits + poster/screen painters. Signature of FURN entries: (ctx,x,z,yaw,o). See kit-api.js.
- `kit-mats.js` (13 kB): Procedural tileable material array (one sampler2DArray for every interior) + the three interior shaders.

### Innenräume: Baupläne (`src/interiors/kits/`)

- `bank.js` (13 kB): Three bank tiers. 1 = Kiezkasse (small branch), 2 = Privatbank (beach, glass + teak), 3 = Zentralbank (marble hall). All share: lobby, teller line,
- `commerce.js` (39 kB): Shops: kiosk/deli, clothing (3 tiers), gunshop, pawnshop, barber, jewelry, burger diner, restaurant, cafe, car dealer, estate agency.
- `homes.js` (46 kB): Homes: tenement flats, brownstone houses, SoHo lofts, prewar luxury flats with lobby, villa, penthouse, hotel and Oma's flat (home_start).
- `night.js` (17 kB): Nightlife: clubs, bars, the casino and the small gaming hall.
- `parts.js` (49 kB): Shared building blocks for the residential / work / night / public kits: custom furniture, loot, beds, resident behaviour, casino games.
- `public.js` (12 kB): Public buildings: the police station, the hospital and the generic fallback for every kind without a kit of its own.
- `work.js` (29 kB): Work places: offices (incl. the shipping company Reederei Marlow), warehouses, workshops, the cartel depot (gang_hq) and the gym.

### Start (`src/`)

- `main.js` (5 kB): Creation AND update order. Each file default-exports create(G) -> module object (may be async). See docs/CONTRACT.md
- `manifest.js` (3 kB): Assets loaded at boot (sizes are refreshed by tools/build.mjs). Add your pack here when you add one.

### Nebenjobs und Überfälle (`src/missions/`)

- `act-atm.js` (2 kB): Cash machines: hack them with the circuit mini-game. Positions follow the props module's placement rule.
- `act-bounty.js` (5 kB): Bounty hunting on foot and vigilante chases in a stolen patrol car.
- `act-cartheft.js` (4 kB): Schrauber-Ede's wish list: four cars a day, delivered to the tuning garage in one piece.
- `act-collect.js` (4 kB): 50 golden crown caps hidden all over town, one instanced mesh.
- `act-events.js` (6 kB): Random street events: mugging, getaway car, breakdown, rich drunk. One at a time, never during jobs.
- `act-gym.js` (4 kB): Eisenkeller: arm-wrestling ladder and a real fist fight in the ring.
- `act-race.js` (10 kB): Street races and time trials. Routes are derived from the road graph (avenues, bridges, park ring), never from fixed coordinates.
- `act-stunt.js` (5 kB): Stunt ramps: placed at load wherever a clear run-up and landing exist, with slow motion in the air.
- `act-taxi.js` (10 kB): Driving jobs: taxi shift, food delivery, parcel tour, ambulance.
- `act-turf.js` (3 kB): Gang turf: provoke the owners at their corner, survive the waves, then collect protection money every day.
- `activities.js` (4 kB): Side jobs and world activities. API (G.activities):
- `heist-bank.js` (37 kB): Bank jobs: travel -> entry -> control -> alarm/vault -> loot -> escape -> drop-off -> split. Also the prep jobs.
- `heist-board.js` (10 kB): Planning board + result sheets (DOM). board(G,H) resolves with the player's decision.
- `heist-data.js` (4 kB): Balance + texts for bank jobs.
- `heist-kit.js` (19 kB): Shared toolbox for heists + activities: guarded calls into other modules, scopes (auto clean-up), start spots,
- `heist-mini.js` (31 kB): Touch mini-games (DOM/SVG panels): wires, lockpick, safe, keypad, drill, circuit, arm.
- `heist-small.js` (9 kB): Shop robberies: aim at a clerk -> fear meter -> bag fills. Jewellery: smash the display cases.
- `heist-truck.js` (5 kB): Armoured truck roaming the avenues: ram or shoot it until the doors give up, deal with the guards, grab the cash bags.
- `heists.js` (3 kB): Heists: shop robberies, three banks, armoured truck. API (G.heists):
- `missions.js` (12 kB): Story missions: host for mission runs, contact markers, phone calls, checkpoints/retry, rewards, saving.

### Story (`src/missions/story/`)

- `ai.js` (14 kB): Mission AI: road driver, fighter/guard, follower and runner brains. Used only for mission-owned entities.
- `cast.js` (3 kB): The people of BORDSTEIN. look = fixed outfit so characters are recognisable; home = where their contact marker stands.
- `ch1.js` (24 kB): Kapitel 1 – Bordstein. Teaches walking, running, fighting, stealing, driving, shopping, garage, shooting, sneaking.
- `ch2.js` (16 kB): Kapitel 2 – Crew: Ede, Jo, der Hafen und eine Kommissarin mit eigenem Kalender.
- `ch3.js` (16 kB): Kapitel 3 – Neon, Kapitel 4 – Banken.
- `ch5.js` (25 kB): Kapitel 5 – Verrat, Kapitel 6 – Morgenröte (Finale).
- `index.js` (1 kB)
- `run.js` (40 kB): One attempt at a mission. Offers awaitable steps (goto, eliminate, tail, race …). Everything spawned through it is removed again.

### Grafik (`src/render/`)

- `fx-atlas.js` (4 kB): 512² RGBA particle/decal atlas, 4×4 cells, painted with maths (no image file, no canvas readback).
- `fx.js` (22 kB): BORDSTEIN FX – every particle in ONE draw call, every decal in a second, mission markers in a third.
- `post.js` (13 kB): The post chain: HDR scene target -> tiny bloom pyramid -> ONE fullscreen composite (FXAA, bloom, tone curve, grade, vignette, hurt/flash, dither, sRGB).
- `probe.js` (3 kB): Local reflection probe: the street around the player is drawn into a small cube map, one face per frame, so paint and glass mirror the real surroundings.
- `quality.js` (3 kB): Quality tiers + automatic adaptation (dynamic resolution first, tier second) from measured frame times.
- `renderer.js` (13 kB): Renderer: tone mapping, sun shadow, quality tiers, post, thumbnails, context loss. Sky/light VALUES come from sky.js (G.sky.light).
- `shading.js` (4 kB): Global shading model shared by EVERY material (three's ShaderChunks are patched once, before any program compiles):
- `sky.js` (20 kB): Sky, clock, weather, light values, fog, rain, environment map.
- `skyline.js` (5 kB): Far skyline: every building of the city as a hazed low-cost box stack in ONE instanced draw call. Instances closer than the

### Läden, Tuning, Besitz (`src/shops/`)

- `clothes.js` (13 kB): Clothing store (3 tiers), wardrobe with outfit slots, barber. Live try-on on the real player model; nothing is kept unless paid for.
- `economy.js` (13 kB): Pure economy rules + tables (no three.js, no DOM). Used by shops, garage, empire and qa/test-economy.mjs.
- `empire.js` (33 kB): Property + business empire: homes with garages, companies with income, incidents, supply runs, stock market, net-worth dashboard.
- `garage.js` (15 kB): Tuning workshop. Drive to the blue marker in front of a garage POI -> the real car (paint, mods, plate) stands on a turntable in a studio set.
- `goods.js` (26 kB): Everything sold over a counter except clothes: weapons, food, pawnshop, jeweller, gym, bank, clinic, taxi, car dealer, estate agent.
- `panel.js` (19 kB): Shared shop screen: list + details beside a free drag area through which the live 3D preview stays visible.
- `set.js` (14 kB): Small light-baked studio rooms far away from the city: tuning workshop, dealer showroom, home garage.
- `shops.js` (6 kB): Shops front door. open(kind,building) → Promise (resolves when the screen closes).

### Start (`src/`)

- `stubs.js` (5 kB): Minimal stand-ins so the game always boots. Used when a module file is missing or throws in create().

### Oberfläche (`src/ui/`)

- `controls.js` (14 kB): Touch, mouse and gamepad -> G.input. Every touch pointer is tracked by id on window level, so nothing can get stuck.
- `dom.js` (1 kB): Tiny DOM helpers. el('div.cls#id',{props},children…); T/S/H/K write to the DOM only when a value changed.
- `hud.js` (12 kB): In-game HUD. Reads game state, writes to the DOM only on change (see dom.js).
- `icons.js` (11 kB): Icon set, 24x24. 'f' = filled (even-odd) path, 's' = stroked path. Used as inline SVG and (Path2D) on the map canvases.
- `map.js` (21 kB): Minimap + full-screen map + GPS. The base layer (coast, blocks, roads, bridges, buildings) comes from G.city only; blips and routes on top.
- `phone.js` (9 kB): The in-game phone: jobs, messages, bank, garage, empire, radio, photo, map, settings, save.
- `screens.js` (12 kB): Overlay stack (menus, dialogs, sheets) with input lock, pause handling, keyboard/gamepad focus navigation.
- `style.js` (32 kB): All UI styling. Motif: painted kerbstones (concrete / amber), German road signs (blue street plate, yellow town sign, red-white barrier).
- `title.js` (17 kB): Title screen with live fly-over, save slots, pause menu, settings, credits, photo mode, tutorial hints.
- `ui.js` (9 kB): UI module: HUD, touch/mouse/gamepad controls, map, phone, menus, dialogue, title. API: docs/CONTRACT.md "ui", plus

### Fahrzeuge (`src/vehicles/`)

- `cabin.js` (9 kB): Real cabins for the few vehicles close to the lens: interior, turning steering wheel, live gauges, see-through glass with rain and wiped sectors.
- `material.js` (18 kB): One Phong-based material for every vehicle part. Per-vehicle data lives in a float texture (W texels per row):
- `models.js` (7 kB): Vehicle catalogue + performance maths. kmh = top speed, t100 = 0-100 km/h seconds (0-60 for trucks is implied), grip in g, mass kg.
- `parts.js` (10 kB): Geometry side: unified vertex format for the batch (position f32x3, normal i8x4, uv f32x2, color u8x4 with a = slot) + procedural parts.
- `physics.js` (18 kB): Arcade-sim dynamics. One axle-pair tyre model for cars and bikes, plus boat and helicopter. Unit mass: forces are accelerations.
- `vehicles.js` (19 kB): Vehicles: catalogue, spawning, simulation scheduling, damage, mods, sound. Rendering in view.js, dynamics in physics.js.
- `view.js` (21 kB): Draws every vehicle in ~4 draw calls: one BatchedMesh (bodies, wheels, add-ons, doors), one shadow-only BatchedMesh of low-poly proxies, one instanced quad mesh for contact shadows and all light effects.

### Stadt (`src/world/`)

- `building-geo.js` (7 kB): Growable vertex writer for all building geometry. One vertex = position f32x3, normal i8x4, aUV f32x2 (window cell space),
- `building-mat.js` (19 kB): One material for every wall, window, roof, railing and door of the city: texture array + parallax reveals + interior mapping.
- `building-signs.js` (2 kB): All signs, house numbers, blade signs, billboards and roof markings: one mesh, one draw call, texture assets/facade_signs.webp
- `building-styles.js` (53 kB): Architecture: turns one city.js building into a spec (deterministic), then into base geometry (massing, always drawn)
- `buildings.js` (10 kB): Exteriors of every building. Base mesh (massing, windows, roofs, crowns) = a few big chunks, always visible, so the skyline has no
- `city.js` (15 kB): Port Varro – deterministic city DATA (no meshes), laid out like New York: a long island ("Manhattan" side) with wide avenues (N-S)
- `props-geo.js` (26 kB): Procedural low-poly prop geometry (vertex colours, no textures). Everything stands on y=0, "front" is +Z (towards the road).
- `props-inst.js` (5 kB): Instanced renderer for props: one InstancedMesh per target, instances grouped by 32 m cells. Cells are distance + view culled and copied
- `props-mat.js` (10 kB): Materials for props: solid vertex-colour props, wind-swept alpha-tested vegetation, atlas quads (signs/graffiti/boards), lamp glow, signal lenses, water jets.
- `props-names.js` (1 kB): Street names: one per grid line. V = avenues (city.XS), H = cross streets north to south (city.ZS). Order is baked into assets/signs.webp (tools/build-signs.mjs).
- `props-phys.js` (2 kB): Tiny rigid body pool for knocked-over props: box inertia, 8 corner ground contacts, friction, sleeping.
- `props-place.js` (23 kB): Deterministic placement of all props. Works purely on G.city data; `out(type,x,z,yaw,opts)` receives every accepted prop.
- `props-types.js` (4 kB): Prop catalogue. src: 'geo:<fn>' procedural (props-geo.js) or '<pack>:<mesh>'. dist = draw distance (m), box [hx,hz,h] = collision, m = mass kg,
- `props.js` (15 kB): Street furniture, vegetation, signs, lamps, traffic lights: everything small that dresses the city. Placement: props-place.js, geometry: props-geo.js.
- `terrain-bridge.js` (6 kB): Suspension bridges from city.bridges: arched deck, sidewalks, railings (collision), towers (0 masonry, 1 steel), main cables, hangers.
- `terrain-geo.js` (6 kB): Ground geometry builder: collects quads into ~164 m chunks with one shared vertex layout.
- `terrain-mat.js` (20 kB): Ground + water materials. One texture array (12 CC0 layers), one noise texture, one additive light map. All markings are analytic, so they stay crisp and never z-fight.
- `terrain-park.js` (2 kB): Park layouts. The same maths exists in GLSL (park / green in terrain-mat.js): keep both in sync.
- `terrain.js` (31 kB): All ground of Port Varro (New York layout): avenues, cross streets, kerbs, yards, Volkspark, squares, quays, piers, bridges, beach, rocks, ocean.
- `windows3d.js` (6 kB): Real window and shop front geometry (tools/windows.blend.py) for the facade cells near the camera. The wall shader cuts the opening out of the flat

# Anhang C: Quellen und Lizenzen

- People (assets/people*, tools/build-people.mjs), CC BY 4.0, modified (re-rigged, simplified, split into garments, clothes recoloured):
  - "Carla Rigged 001 - Rigged 3D Business Women" by **Renderpeople** (sketchfab.com/3d-models/acf520f450d14dd799f98a6fede3edf5)
  - "Eric Rigged 001 - Rigged 3D Business Man" by **Renderpeople** (sketchfab.com/3d-models/a46bc9f67aaa415bb4f3241eef900e7f)
  - "Claudia Rigged 002 - 3D Rigged Business Women" by **Renderpeople** (sketchfab.com/3d-models/c659bd0accab47c6bbe390cf822a2b92)
  - "Nathan Animated 003 - Walking 3D Man" by **Renderpeople** (sketchfab.com/3d-models/143a2b1ea5eb4385ae90a73657aca3bc)
  - "Sophia Animated 003 - Animated 3D Woman" by **Renderpeople** (sketchfab.com/3d-models/dc448c3be0e74f96a55fb475a13433cf)
  - "Manuel Animated 001 - 3D Dancing Man" by **Renderpeople** (sketchfab.com/3d-models/e65e0fef4e0743868c8d5bff36d61116)
  - "Joe | Realistic Human 3D Model" by **Arjun P Krishna** (sketchfab.com/3d-models/2a108401fe5547409a3ad666b9b7d6b3)
  - "Just man" by **vrimen** (sketchfab.com/3d-models/e77a26778dc14b3c8f4838fe6a827dc3)
  - "Business man" by **PropShop™** (sketchfab.com/3d-models/3cff4eb8fe204564aea0c1d1ebef92b6)
  - "Gangster Rigged" by **PropShop™** (sketchfab.com/3d-models/50c36a68a24f49b9bf5b85a4b4015fbf)
  - "Gangster Rigged" by **PropShop™** (sketchfab.com/3d-models/9c0d5d363ed54602b2b8138dc163bd95)
  - "Realistic Police Officer 3D Character Model" by **SKP_GAMES** (sketchfab.com/3d-models/ff8f117a58714977ad0b1df7f112b361)
  - "Realistic Swat police officer 3d model" by **Blender Studio™** (sketchfab.com/3d-models/1d942be40a0d431789387524e8d62272)
  - "male clothed in work suit" by **edu** (sketchfab.com/3d-models/626fa2746c4a40b1b3c48f8e7fc511b5)
  - "Rigged Female Character: Leather Jacket & Boots" by **Massimo Javer** (sketchfab.com/3d-models/05c240d89fb34089ad6491ba9499ad0c)
- Animation rigs, backpack, guns, furniture, street props: **Quaternius** (quaternius.com), CC0 1.0
- Cars, by **Daniel Zhabotinsky** (sketchfab.com/DanielZhabotinsky), CC BY 4.0, modified (own atlas, simplified, repainted, ambient occlusion baked):
  - "Compact '07 - Low poly model" (sketchfab.com/3d-models/25c6874d173a4f6ca63e150bbd505686)
  - "Ace '11 - Low poly model" (sketchfab.com/3d-models/055ff8a21b8d4d279debca089e2fafcd)
  - "Thunderbolt '96 - Low poly model" (sketchfab.com/3d-models/25a4ff2002834ec1b4441c57ecd7ca9f)
  - "Negotiator '80 Taxi - Low poly model" (sketchfab.com/3d-models/436ee962d7ff4397ba1c2d0c7ce998d5)
  - "Fairheaven SW '84 - Low poly model" (sketchfab.com/3d-models/aa0becb6e854422596cac6b21bf79787)
  - "Shvan 92 Traveller - Low poly model" (sketchfab.com/3d-models/c5134fcf8d2944b4b8800ec46fa02e17)
  - "Lightbody '90 MD Pickup - Low poly model" (sketchfab.com/3d-models/3b3ac59245c44872b06ad85673be9643)
  - "Bokaroo '67 - Low poly model" (sketchfab.com/3d-models/22015d1863d6455aa31cfd738b972c50)
  - "Urban '10 Cop Enforcer - Low poly model" (sketchfab.com/3d-models/745830362bb342128ef6509345606ffe)
  - "JDM Sport '99 - Low poly model" (sketchfab.com/3d-models/6dd4ae19c454414d9eed2bc524515d78)
  - "Cheetah '84 - Low poly model" (sketchfab.com/3d-models/c967ab4abbc54ae4b7933fd81a86c99c)
  - "Phoenix 455 '71 - Low poly model" (sketchfab.com/3d-models/955edc733c6d44fabc0ad7c246a15896)
  - "Roadster '00 - Low poly model" (sketchfab.com/3d-models/82fd2008ce304df688ec4dfcd42d41ce)
  - "Shvan '92 - Low poly model" (sketchfab.com/3d-models/09d718c9cf72401b8534d265a06a803f)
  - "Shvan '92 Ambulance - Low poly model" (sketchfab.com/3d-models/2856dd3c61f940909dced9a5c0379484)
  - "LCT 3000 '95 - Low poly model" (sketchfab.com/3d-models/663a0953c038434a918cb85725c88ffa)
  - "Murphy '97 Cruiser - Low poly model" (sketchfab.com/3d-models/31f0ac0f03ad42e3bbf236b3ecb2049e)
  - "Lightbody Lifted '85 - Low poly model" (sketchfab.com/3d-models/67beae18c3d24be68f9c8f0ec382d8e3)
- "Generic civil service vehicles pack" (bus, fire engine) by **comrade1280** (sketchfab.com/3d-models/8ff2a13f30914932a70c7950cfa58465), CC BY 4.0, modified
- three.js, MIT
- "LowPoly Gym Assets" by **matrixxy** (sketchfab.com/3d-models/3d5fe540cccc4610bce1d0b696a88bab), CC BY 4.0, modified
- "Health Clinic (Low Poly Style)" by **tikoavp** (sketchfab.com/3d-models/76bd0a2a4e324a2e91a71b4e5d721c15), CC BY 4.0, hospital bed only, modified
- Food and interior dressing (decor pack): **Quaternius**, CC0 1.0
- Ground detail scans (assets/ground_d0..4.webp): **Poly Haven** (polyhaven.com), CC0 1.0: asphalt_04, asphalt_02, granular_concrete, brushed_concrete, cobblestone_05
- Car interiors (assets/cabins.*): taken from the same Sketchfab car models listed above (CC BY 4.0), modified
- Ground textures (assets/ground.webp): **Poly Haven** (polyhaven.com), CC0 1.0: asphalt_04, asphalt_02, concrete_pavement, dirty_concrete, cobblestone_05, herringbone_pavement, granite_tile, grass_ground, sand_01, park_dirt, weathered_planks, rock_face_03
- "Low Poly Motorcycle 001" by **roh3d** (sketchfab.com/3d-models/38a3b1f8cdb24a049d2430520eb9882a), CC BY 4.0, modified
- "Moto Sport Low-poly" by **Matheus.Filipe** (sketchfab.com/3d-models/a213e1978deb440a98bd4d3207c6e299), CC BY 4.0, modified
- "MD-500 Defender Helicopter" by **duanesmind** (sketchfab.com/3d-models/da5daae0fe354269895b58c2ed72e2b8), CC BY 4.0, modified (civil repaint)
- "Speedboat / Racing Motor Boat - Low Poly" by **wallstreetgoat** (sketchfab.com/3d-models/b14f55c6133447b483a96730f3f61a24), CC BY 4.0, modified
- Facades and shop signs (assets/facade*.webp, tools/facades.mjs): photo textures from Poly Haven (CC0); lettering rasterised from Fontsource web fonts (SIL Open Font License).
- Scanned street props (assets/scan*.webp, scan.glb, tools/build-street.mjs): **Poly Haven**, CC0 1.0: barrel_03, cardboard_box_01, concrete_road_barrier, fire_hydrant, metal_trash_can, korean_public_payphone_01, old_tyre, utility_box_01, planter_box_01, trashbag, street_lamp_01, modular_street_seating, plastic_crate_01
- Trees (assets/trees.*, tools/build-trees.mjs): **Poly Haven**, CC0 1.0: tree_small_02, island_tree_01
- "Low Poly Palms Pack" by **Rusoski** (sketchfab.com/3d-models/low-poly-palms-pack-bf1cadd21a704739bc19d535ae741728), CC BY 4.0, modified
- Street and yard props (street and props packs): **Quaternius**, CC0 1.0, recoloured
- Wall detail scans (assets/wall_d0..5.webp, tools/wall-detail.mjs): **Poly Haven**, CC0 1.0: brick_wall_006, brick_wall_10, worn_brick_wall, plastered_wall, white_rough_plaster, concrete_wall_007
- Rooms behind the windows (assets/rooms.webp, tools/rooms.blend.py): own scenes rendered with Blender Cycles, furnished with **Poly Haven** models and textures (CC0 1.0)
- Windows and shop fronts (assets/windows.json, tools/windows.blend.py): own models, ambient occlusion baked with Blender Cycles
