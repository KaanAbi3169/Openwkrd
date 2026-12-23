// Departments, roles and the ticket chain. Custom roles and changes made by the CEO live in the database (collection "roles").
export const DEPTS=[
 {id:'engine',name:'Engine & Core Systems',short:'Engine',color:'#6fa8dc'},
 {id:'world',name:'Open World Development',short:'Open World',color:'#7fbf8e'},
 {id:'grafik',name:'Graphics & Visual Quality',short:'Grafik',color:'#c9a0dc'},
 {id:'gameplay',name:'Gameplay Development',short:'Gameplay',color:'#e0a36a'},
 {id:'ki',name:'AI & Simulation',short:'KI & Simulation',color:'#6cc5c1'},
 {id:'audio',name:'Audio & Immersion',short:'Audio',color:'#d98a9b'},
 {id:'perf',name:'Performance & Infrastructure',short:'Performance',color:'#a8b56a'},
 {id:'qa',name:'QA & Security',short:'QA',color:'#e07a6a'},
 {id:'leitung',name:'Zentrale Leitung',short:'Leitung',color:'#cfd8e6'}];
const R=(id,name,dept,title,field,duties,files,tests)=>({id,name,dept,title,field,duties,files,tests});
export const ROLES=[
 R('direktor','Helena Brandt','leitung','Studio Director','Gesamtleitung',['Aufträge des CEO verstehen und zerlegen','Prioritäten und Zielkonflikte klären','Freigaben vorbereiten'],['docs/'],[]),
 R('techdir','Anton Reuter','leitung','Technical Director','Technische Leitung',['Architekturentscheidungen prüfen','Technische Risiken benennen','Qualitätsmaßstäbe festlegen'],['src/','tools/'],['test-context']),
 R('pm','Miriam Kaya','leitung','Projektmanager','Planung',['Sprints und Meilensteine planen','Abhängigkeiten verfolgen','Fortschritt nur aus geprüften Paketen melden'],['nexus/memory/'],[]),
 R('koord','Jonas Feld','leitung','Aufgabenkoordinator','Zuweisung',['Pakete Rollen zuweisen','Dateikonflikte erkennen','Reihenfolge festlegen'],['nexus/'],[]),
 R('engine','Viktor Lindqvist','engine','Lead Engine Developer','Spielkern und Laufzeit',['Ladeablauf und Spielschleife','Speicherstände','Modulvertrag'],['src/main.js','src/core/'],['test-context','test-saves']),
 R('physik','Nadia Osei','engine','Physics Engineer','Physik und Kollision',['Fahrphysik','Kollision der Spielwelt','Stürze und Ragdolls'],['src/core/collision.js','src/vehicles/physics.js'],['test-terrain-walk','test-swim']),
 R('architekt','Tomasz Wolny','engine','Technical Architect','Architektur',['Schnittstellen zwischen Modulen','Asset-Aufbereitung','Technische Dokumentation'],['src/manifest.js','docs/CONTRACT.md','tools/'],['test-context']),
 R('welt','Ines Moreau','world','World Architect','Kartenaufbau',['Stadtteile und Straßennetz','Brücken und Küsten','Erweiterung der Karte'],['src/world/city.js','src/world/terrain.js'],['test-terrain']),
 R('umgebung','Bao Tran','world','Environment Developer','Umgebung und Requisiten',['Straßenmöbel und Pflanzen','Parks, Strand, Hafen','Bodenmaterial im Einsatz'],['src/world/props-place.js','src/world/props.js'],['test-terrain']),
 R('urban','Clara Neumann','world','Urban Design Specialist','Gebäude und Fassaden',['Baukörper und Fassadenstile','Ladenfronten','Geschlossene Häuserzeilen'],['src/world/buildings.js','src/world/building-styles.js'],['test-facades','test-buildings']),
 R('grafik','Emil Sørensen','grafik','Graphics Engineer','Rendering',['Bildkette und Shader','Artefakte beseitigen','Qualitätsstufen'],['src/render/'],['test-stripes','test-bldnan']),
 R('licht','Yara Haddad','grafik','Lighting Artist','Licht und Himmel',['Tageszeiten und Wetter','Nachtlicht','Farbstimmung'],['src/render/sky.js','src/render/post.js'],['test-clouds']),
 R('material','Piotr Nowak','grafik','Materials & 3D Asset Specialist','Materialien und Modelle',['PBR-Materialien','Modelle mit Blender aufbereiten','Lizenzen dokumentieren'],['assets/','docs/CREDITS.md'],['test-windows']),
 R('gameplay','Lea Fontaine','gameplay','Gameplay Programmer','Spielmechanik',['Missionen und Aktivitäten','Wirtschaft und Besitz','Bedienung'],['src/missions/','src/shops/'],['test-missions','test-economy']),
 R('fahrzeug','Marco Silva','gameplay','Vehicle Systems Developer','Fahrzeuge',['Fahrzeugmodelle und Türen','Tuning und Werkstatt','Innenräume'],['src/vehicles/'],['test-car-door','test-vehicles']),
 R('figur','Sana Iqbal','gameplay','Character Systems Developer','Figuren und Animation',['Bewegungsabläufe','Kleidung und Gesichter','Ein- und Aussteigen, Schleichen'],['src/actors/'],['test-car-door','test-characters']),
 R('npc','Oskar Lang','ki','NPC Intelligence Developer','NPC-Verhalten',['Passanten und Gangs','Kampfverhalten','Polizei'],['src/ai/','src/combat/'],['test-living','test-police']),
 R('verkehr','Mei Watanabe','ki','Traffic Simulation Engineer','Verkehr',['Verkehrsfluss und Ampeln','Ausweichen','Parkende Autos'],['src/ai/traffic.js'],['test-traffic']),
 R('verhalten','Daniel Okafor','ki','World Behavior Specialist','Weltreaktionen',['Reaktion auf Straftaten','Tagesabläufe','Zufallsereignisse'],['src/ai/'],['test-living']),
 R('sound','Freya Holm','audio','Sound Designer','Klanggestaltung',['Fahrzeug- und Waffenklänge','Schritte und Oberflächen','Stimmen'],['src/audio/sfx.js'],['test-audio']),
 R('audio','Ruben Castro','audio','Audio Systems Engineer','Audiotechnik',['Mischung und Raumklang','Radio','Leistung der Audiokette'],['src/audio/engine.js'],['test-audio']),
 R('immersion','Aylin Demir','audio','Immersion Specialist','Atmosphäre',['Umgebungsgeräusche','Zusammenspiel von Bild und Ton','Oberfläche im Spiel'],['src/audio/ambience.js','src/ui/'],['test-ui']),
 R('leistung','Henrik Vogel','perf','Performance Engineer','Bildrate',['Zeichenaufrufe und Dreiecke messen','Engpässe finden','Handy zuerst'],['src/render/quality.js'],['test-gpu-guard','test-profiles']),
 R('optimierung','Chiara Rossi','perf','Optimization Specialist','Speicher und Ladezeit',['Texturen und Pakete verkleinern','Detailstufen','Speicherverbrauch'],['tools/packs.mjs'],['test-profiles']),
 R('build','Lukas Berger','perf','Build & Infrastructure Engineer','Build und Auslieferung',['Build und Bündelprüfung','Versionen und Rückkehr zu alten Ständen','Artefakt aktualisieren'],['tools/build.mjs'],['raw/distcheck']),
 R('qa','Zofia Kowalczyk','qa','Senior QA Engineer','Testleitung',['Regression planen und auswerten','Abnahmekriterien prüfen','Testlücken schließen'],['qa/'],['alle']),
 R('bug','Samir Naderi','qa','Bug Detection Specialist','Fehlersuche',['Fehler nachstellen','Bildvergleiche','Ursachen eingrenzen'],['qa/'],['test-facades','test-stripes']),
 R('sicher','Greta Lund','qa','Security & Code Reviewer','Sicherheit und Codeprüfung',['Änderungen gegenlesen','Schlüssel und Rechte prüfen','Lizenzen prüfen'],['src/','nexus/'],['raw/distcheck'])];
/** ticket states in the order of the chain; code = only the Claude Code session may set it, with evidence */
export const STATES=[
 {id:'backlog',name:'Backlog',color:'#8a94a3'},
 {id:'planung',name:'Planung',color:'#8fb3dc'},
 {id:'zugewiesen',name:'Zugewiesen',color:'#7fa2e8'},
 {id:'umsetzung',name:'Umsetzung',color:'#e0a36a',code:true},
 {id:'test',name:'Test',color:'#d8c265',code:true},
 {id:'qualitaet',name:'Qualitätskontrolle',color:'#6cc5c1',code:true},
 {id:'freigabe',name:'Wartet auf Freigabe',color:'#c9a0dc',code:true},
 {id:'fertig',name:'Integriert',color:'#7fbf8e',code:true},
 {id:'fehler',name:'Fehler',color:'#e07a6a',code:true},
 {id:'blockiert',name:'Blockiert',color:'#d9756b'},
 {id:'gestoppt',name:'Gestoppt',color:'#6b7480'}];
export const PRIO=['Kritisch','Hoch','Normal','Niedrig'];
export const STATUS={verfuegbar:['Verfügbar','#7fbf8e'],analysiert:['Analysiert','#8fb3dc'],arbeitet:['Arbeitet','#e0a36a'],testet:['Testet','#d8c265'],freigabe:['Wartet auf Freigabe','#c9a0dc'],blockiert:['Blockiert','#d9756b'],fehler:['Fehler festgestellt','#ff6b5c'],fertig:['Aufgabe abgeschlossen','#5fd08a'],offline:['Offline','#59616c']};
export const GAME={slug:'1e7a9944-0a52-4516-bb68-b3c7a75715a4',url:'https://claude.ai/artifact/4mHy8zC8oFdNfyqkP37XuM'};
