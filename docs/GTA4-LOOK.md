# Zielbild: GTA 4

Beobachtete Merkmale des Vorbilds und ihr Stand im Spiel. Es werden keine Dateien, Modelle oder Texturen aus GTA 4 verwendet.
Die Merkmale stammen aus eigener Kenntnis des Spiels. Berichte bestätigen den braun-grauen Farbfilter
([bit-tech](https://bit-tech.net/reviews/gaming/xbox/grand-theft-auto-iv/5/), [GameGPU](https://en.gamegpu.com/news/igry/gta-iv-bez-serogo-filtra-vyglyadit-yarche-originalnoj-versii)).

| Merkmal | Stand | Ort |
|---|---|---|
| Harte Sonne, dunkle kühle Schatten | umgesetzt | `sky.js` Tabelle `K` |
| Häuserschatten über die ganze Stadt | umgesetzt, auf allen Stufen | `citysun.js`, `shading.js` |
| Straßenschluchten unten dunkler als oben | umgesetzt | `citysun.js` Kanal G |
| Gedämpfte Farben, oliv in den Schatten, strohgelb im Licht | umgesetzt ab Stufe 1 | `post.js` |
| Gelbgrauer Dunst, Hochhäuser verblassen | umgesetzt | `sky.js` `WX` |
| Runder Radar, Leben und Weste als Ring | umgesetzt | `map.js` `ring` |
| Weiße Schrift ohne Kästen, Hinweise auf dunklem Grund | umgesetzt | `style.js` |
| Längere Brennweite, Figur seitlich versetzt | umgesetzt | `camera.js` |
| Dunkle, matte Autofarben, mehr parkende Autos | umgesetzt | `traffic.js` |
| Figur mit Jacke statt weißem T-Shirt | umgesetzt | `state.js` |
| Weiche Federung: Wagen taucht ein, neigt sich, schwingt nach | umgesetzt | `physics.js` `attitude` |
| Kamera im Auto tiefer, längere Brennweite | umgesetzt | `camera.js` |
| Nachts warmes Laternenlicht auf der ganzen Straße | umgesetzt | `terrain.js`, `terrain-mat.js`, `props-place.js` |
| Werbewände in zwei Farben, langsame Bewegung | umgesetzt | `building-mat.js` |
| Nasse Straßen spiegeln Lichter deutlich | offen | `terrain-mat.js` |
| Gewicht beim Gehen und Anlaufen | offen | `actors/` |
| Titelbild, Handy, Läden im selben Stil | teilweise: Farben und Kanten, Aufbau unverändert | `ui/` |
| Balkone, ferne Schaufenster | offen | `building-styles.js` |

Vergleichsbilder: `node raw/cmp.mjs <name> <stufe>` (lokales Hilfsskript, gleiche Orte und Uhrzeiten).
