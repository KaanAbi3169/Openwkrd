# Architektur
## Spiel (`src/`)
- `core/` Eingabe, Kollision, Spielstand, Ereignisse
- `render/` Bildkette, Himmel, Effekte, Qualitätsstufen
- `world/` Stadt, Gelände, Gebäude, Requisiten
- `actors/` Figuren und Animation
- `vehicles/` Fahrzeuge, Physik, Innenräume, Tuning
- `ai/` Passanten, Verkehr, Polizei
- `combat/`, `missions/`, `shops/`, `audio/`, `ui/`
Der Modulvertrag steht in `docs/CONTRACT.md`.

## NEXUS (`nexus/`)
- `index.html`, `css/nexus.css` Oberfläche
- `js/data.js` Abteilungen, Rollen, Ticketkette
- `js/store.js` Datenbank, Status, Dateikonflikte
- `js/ai.js` Warteschlange, Grenzen, Aufträge zerlegen, Chat, Besprechung
- `js/studio.js` 3D-Studio
- `js/app.js` Ansichten
Daten liegen in der Datenbank des Artefakts: tickets, roles, messages, events, runs, memory, project, settings, shots.

## Brücke
NEXUS schreibt Tickets in die Datenbank. Die Claude-Code-Sitzung liest sie, arbeitet im Repository und trägt Status und Nachweise ein. NEXUS kann keine Sitzung starten.
