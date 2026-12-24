# Master requirements, Project Rebirth

Source: directive "BORDSTEIN - PROJECT REBIRTH" (52 sections). Status words: OPEN, IN PROGRESS, IMPLEMENTED (built, not fully tested), TESTED (automatic test passes), VERIFIED (test and picture check), BLOCKED.
A status only counts with the evidence in the last column. Nothing here was measured on a real phone.

| ID | Section | Requirement | Status | Evidence / what is missing |
|---|---|---|---|---|
| R-01 | 1 | Keep every district, mission, vehicle, save game, German text | IN PROGRESS | full regression after every phase |
| R-02 | 3 | Engine comparison, no change of platform without approval | IMPLEMENTED | `RENDERER-COMPARISON.md` |
| R-04 | 4 | Only original or correctly licensed assets | TESTED | `ASSET-LICENSES.md`, `CREDITS.md`; names in the game checked by `qa/test-credits.mjs` |
| R-05 | 5 | Asset register with grades A to D, replace C and D | OPEN | register missing |
| R-07 | 7 | Reference district of 200 x 200 m | OPEN | |
| R-08 | 8 | Facades with real depth, balconies, cornices, roofs | IN PROGRESS | silhouettes, balconies, roofs, bays, corner towers: `building-parts.js`, `qa/test-houses.mjs`, rules in `ART-BIBLE.md`; entrances and distant shop windows still open |
| R-09 | 9 | Identity per district | IN PROGRESS | house types per district in `ART-BIBLE.md`; street furniture and ground per district open |
| R-10 | 10 | Huge world, streets and infrastructure | IN PROGRESS | `MAP-PLAN.md`, 5.0 x 4.6 km |
| R-11 | 11 | Local, lasting, geometric deformation | VERIFIED | `DAMAGE-SYSTEM.md`, `qa/test-crash.mjs`, pictures from `qa/crash-shots.mjs` |
| R-12 | 12 | Separate parts that loosen and come off | VERIFIED | same; rear doors, bike and boat parts missing |
| R-13 | 13 | Damage depends on point, direction, speed, mass, earlier damage | TESTED | `qa/test-crash.mjs` |
| R-14 | 14 | Damage changes engine, steering, suspension, brakes, lamps | TESTED | same; engine sound follows with the audio work |
| R-15 | 15 | Reproducible crash tests, before and after pictures | TESTED | same |
| R-16 | 16 | Hero vehicle models | IN PROGRESS | grading missing |
| R-18 | 18 | Weighty vehicle physics per class | TESTED | `qa/test-vehicles.mjs` |
| R-19 | 19 to 21 | Hero character, full-body animation, planted feet | IN PROGRESS | |
| R-22 | 22 | Varied citizens, daily routines, physical reactions | IN PROGRESS | |
| R-23 | 23 to 25 | Dialogue system, cutscenes, robust missions | TESTED | `DIALOGUE-SYSTEM.md`, `CHARACTER-BIBLE.md`, `qa/test-scenes.mjs` (24 conversations, about 180 shots, both orientations), `qa/test-missions.mjs`; talks in cars and references to earlier answers are open |
| R-26 | 26, 27 | Weapon models, destructible surroundings | IN PROGRESS | street furniture breaks, shop windows and fences partly |
| R-28 | 28, 29 | Traffic and police behaviour | IN PROGRESS | |
| R-30 | 30 | Interiors | IN PROGRESS | |
| R-31 | 31 to 34 | Light, weather, vegetation, water without filters as a substitute | IN PROGRESS | stripe fix kept, `qa/test-stripes.mjs` |
| R-35 | 35 | Own sound per vehicle, weapon, horn, collision | TESTED | `AUDIO.md`, `qa/test-sound.mjs`; measured, not yet judged by ear, not tested on a phone |
| R-36 | 36 | HUD and touch controls adjustable | TESTED | position and size of every button per mode and orientation, overall size, opacity, look speed, hands, text size; `qa/test-pads.mjs`, `qa/test-textsize.mjs` |
| R-37 | 37 | Camera | TESTED | `qa/test-camera.mjs` |
| R-38 | 38 to 42 | Budgets, streaming, quality tiers | IN PROGRESS | real phone frame rate: BLOCKED, no device |
| R-43 | 43 | Economy | TESTED | `qa/test-economy.mjs` |
| R-44 | 44 | Save slots, versions, backup, export and import | TESTED | `qa/test-pads.mjs`; no upgrade step was needed yet, data is still version 1 |
| R-45 | 45, 46 | Fixed before/after views, ratings with evidence | IN PROGRESS | crash cameras done, city cameras in `raw` only |
| R-47 | 47 | Playthrough with real input | IN PROGRESS | |
| R-49 | 49 | Documents | IN PROGRESS | |
| R-52 | end | Review of the whole code: duplicates, dead code, bugs | IN PROGRESS | phone delivery merged with the garage |
