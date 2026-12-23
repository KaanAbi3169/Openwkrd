# Progress
## Phase 4 - cabins, forks, passengers
- Files: `tools/build-cars.mjs`, `tools/build-vehicles.mjs`, `src/vehicles/view.js`, `models.js`, `src/actors/actors.js`, `src/ai/traffic.js`, `qa/test-bus.mjs`, `qa/cabin-heavy.mjs`, `qa/bike-steer.mjs`.
- Bus (4,049 triangles) and fire engine (2,589) have an interior behind clear glass and a cockpit view; shown for the 1 to 3 nearest vehicles like all cabins.
- Fixed: both bodies stood 1.2 degrees askew on their axles since the first import (the narrowest bounding box was taken as straight ahead). The sport bike was modelled on 12 degrees of lock.
- Motorbikes: fork, bars and front wheel turn about the raked steering axis, the hands of the rider follow.
- City buses carry up to 3 passengers depending on quality; they get off and run when the bus is stolen.
- Assets: no new sources; `vehicles.glb` grew by 0.28 MB.
- Limits: frame rate on phones not measured.
## Phase 2 - faces
- Files: `tools/heads.py` (who looks how), `tools/head.blend.py`, `tools/head_export.py`, `tools/build-people.mjs`, `src/actors/people.js`, `characters.js`, `face.js`, `src/missions/story/*`.
- Installed and really used: Blender 5.3 (bpy) and MPFB/MakeHuman as offline tools. Nothing of them ships with the game.
- Assets: `people_mika.webp`; `head_<id>.glb/.webp` for Hilde, Ede, Kralle, Jo, Voltage, Brandl, Falkenhorst, about 1.2 MB each, loaded only when the person appears; four shared texture layers.
- Fixed: face targets had no effect (missing internal format), skin through collars, see-through windows after camera cuts.
- Tests: `qa/test-heads.mjs`, `qa/test-windows.mjs`, `qa/faces.mjs` (close-ups).
- Limits: hair is made of cards without movement; the reading glasses have no lenses; a stand-in head is visible until the file has arrived.
## Phase 1 - light
- `src/render/sky.js`: dawn and dusk ambient light neutral instead of purple, more of it in shaded streets.
- `src/world/building-mat.js`: brick less saturated. `terrain-mat.js`: wet asphalt reflects more, larger puddles. `rooms.webp`: dark old brick in the cafe room.
- The old "rain" comparison picture showed no rain: the view script asked for a hold time the weather system rejects. Script fixed; the old rain picture is therefore not a fair comparison.
## Phase 4 - vehicles (started)
- Both motorbikes replaced: Viperon 900 RS (1,622 -> 23,976 triangles near, 1,470 far), Donnerbock 1200 (3,704 -> 19,997 near, 1,593 far), wheels about 2,600 to 3,400 each.
- Helicopter replaced (1,428 -> 20,973 triangles near, 1,499 far): hollow cabin with clear glass, four seats, instrument panel with live dials, sticks, enclosed tail rotor. Cockpit camera works.
- Boat replaced by a varnished wooden runabout (3,700 -> 26,366 near, 1,795 far): painted hull, wooden deck, leather seats, turning steering wheel, clear windscreen.
- Night streets: larger and stronger lamp pools, lit shop fronts spill onto the pavement (`qa/night.mjs`).
- Shoulder camera: closer and off-centre; options for distance, side, field of view and a 30 / 60 fps cap that lets the automatic quality use the longer frame (`qa/test-camera.mjs`).
- Feet stand on the real ground (kerbs, steps, slopes) for the player and people within 14 m; four waiting poses with soft transitions. Comparison: `node qa/feet.mjs`.
- Shop windows: neighbouring panes differ in depth, crop and goods colour (building-mat.js); the brick cafe no longer reads as a wall behind the glass.
- Shaded asphalt: neutral instead of blue-black, bounced light from sunlit walls (terrain-mat.js).
- Bus, fire engine and lorry: procedural steel wheels (`heavyWheel`) with open hand holes, nuts and a brake drum behind.
- Drivers are visible behind clear glass of near vehicles; the driver's seat is derived from the steering wheel of each cabin.
- `tools/build-vehicles.mjs`: drops triangles nobody can see from outside, simplifies with normals and UVs kept, bakes ambient occlusion into vertex colours, cuts lamps out by colour. Atlas now 2048 x 1280.
- Riders hold the real handlebar (`grips` in `models.js`, inverse kinematics in `anim-ctl.js`); the chopper rider sits upright. Light sprites sit on the lamps.
## Phase 4 - garage and tuning
- Files: `src/shops/studio.js` (room light, mirror floor, room reflections), `set.js`, `garage.js`, `src/vehicles/kits.js` (body kits, exhausts), `models.js`, `physics.js`, `view.js`, `cabin.js`, `material.js`, `src/shops/economy.js`, `tools/build-shop.mjs`.
- Workshop, showroom and home garage rebuilt: per-pixel tube lights, brick relief, 19 scanned props, lift that follows the car. From quality tier 1 the floor mirrors the car; the paint reflects the room, no longer the street.
- New options, all stored with the car: tyres (5), ride height (4), track (3), body kits (3), exhausts (4), upholstery (7), engine maps (3). Stock cars and old saves keep their values.
- Shop preview shows the real cabin through clear glass. Fixed: front side windows of the coupe were opaque because the source names them "Body_Driver".
- Tests: `qa/test-tuning.mjs`; pictures: `qa/garage-room.mjs`, `qa/set-rooms.mjs`, `qa/tuning-parts.mjs`.
- Measured (simulation): coupe from 20 m/s stops wet after 14.5 m on rain tyres, 16.2 m on street tyres, 20.7 m on slicks.
- Limits: kits are not offered for lorry, bus, fire engine, monster truck; far models show no kit. Frame rate on phones not measured.
## Phase 4 - motorbikes, phase 7 - profiles, phase 3 - street fronts (started)
- Files: `src/vehicles/bike-parts.js` (new), `view.js`, `physics.js`; `src/render/quality.js`, `renderer.js`, `src/ui/title.js`, `style.js`; `src/world/building-styles.js`, `props-place.js`, `props.js`.
- Both motorbikes: rubber with tread on both wheels, own metal side stand that folds as soon as somebody rides, parked bikes lean onto it. Pictures: `node qa/bike-park.mjs bike1|bike2`.
- Seven named graphics profiles (Leistung, Ausgewogen, Hoch, Ultra, Desktop Hoch, Desktop Ultra, Kino) plus Auto; the desktop ones are offered only with a mouse, a save from a desktop falls back to Ultra on a phone. Kino never lowers the resolution. Test: `qa/test-profiles.mjs`.
- Graffiti was placed at random and could cover shop windows. Houses now report their bare wall (`frontWall`), paintings use only that. Test: `qa/test-graffiti.mjs`.
- Limits: frame rate of the profiles not measured on any real device; the side stand and turning fork are near-model parts only.
## PC play, phase 3 - shop fronts
- Files: `src/ui/controls.js`, `ui.js`, `style.js`, `hud.js`, `map.js`, `title.js`, `screens.js`, `src/core/input.js`, `state.js`, `src/actors/player.js`, `actors.js`, `camera.js`, `src/ai/police.js`; `src/world/building-mat.js`, `building-styles.js`, `buildings.js`, `windows3d.js`; `tools/room-packs.mjs` (new), `rooms.blend.py`, `rooms.mjs`.
- PC: interface grows with the window (`ui.scale`, 1.5 at 1080p, option "Größe der Anzeige"), key labels on screen, key list in the pause menu, Shift = nitro in the car, right Shift works too.
- Fixed: capturing the mouse passed one jump of up to 950 px to the camera (view tilted into the sky). If the browser refuses to capture the mouse, the window border keeps turning the view.
- Kiosk window: new path-traced room with fridges, shelves and printed packs of invented brands; room pictures are used at 768 px from quality tier 2. Glass shop doors look into the same shop instead of an empty box.
- Test: `qa/test-desktop.mjs [w h]` (real keys and clicks; mouse turning uses synthetic events). Limits: tested in headless Chromium only, not on a real PC, not in Firefox or Safari; no frame rate measured.
## Laptop crash (white screen after "Neues Spiel")
- Report: laptop, 1920 x 1200, graphics process of the browser died in the first minute (canvas and the 2D minimap were both empty). The exact trigger on that machine is not known; it could not be reproduced here.
- Fixed weaknesses that fit it: every PC without an Intel chip started at the highest level; frames above 0.25 s were ignored by the automatic mode, so a swamped chip was never relieved; after a crash the same level started again; graphics programs were built in one burst while playing.
- Now: PCs start at level 1 (named graphics cards 2) and climb by measured time; pixel limit per level; at most one frame in flight (`fenceSync`); three very long frames drop two levels; programs are built behind the loading screen; a level that lost the graphics is avoided for two weeks (`bordstein.gpucrash`), a visit that died in its first minute starts one level lower. Clear message if the browser blocks 3D graphics.
- Test: `qa/test-gpu-guard.mjs`; memory: `node qa/gpu-mem.mjs <tier>` (levels 0-3 at 1920 x 1080: about 220, 330, 510, 570 MB).

## Phone feedback: doors, sneaking, buildings
- Getting out: the door opens first (0.24 s seated), then the person slides out, then it shuts. Getting in: step behind the door edge, hand to the handle, door opens, slide in, door shuts. The body of the car has a real opening while a door is open.
- Sneaking uses its own authored walk instead of a lowered normal walk.
- Buildings: side walls were left out whenever a neighbour stood closer than 1.2 m, so 939 walls were open and 208 slots between houses could be seen through. Walls are always built now and slots are closed and solid.
- Removed: dark stains on the road that looked like shadows without an object, palms leaning six metres into the street. Speech bubbles stay inside the screen.
- NEXUS, the studio platform, lives in `nexus/` and is separate from the game.
