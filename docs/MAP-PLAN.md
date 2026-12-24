# Map
The outside world measures 4.90 x 4.56 km (`WORLD` in `src/world/land.js`: x -2698..2200, z -2420..2140), before that 1.26 x 1.44 km.
13.0 km² of it are new land, the rest is water and the old city. The old city (832 buildings, 9 districts, 2 bridges) is unchanged: same ids, coordinates, road graph and random sequence, checked by hash in `qa/test-world.mjs`. Interiors stay at x > 2500.

## What is built
| Region | Where | Built | Reached by |
|---|---|---|---|
| Küstenring | round the bay | 8.2 km closed four-lane ring road, on bridges where it crosses water, with signs and guard rails | Westbrücke, Nordbrücke, Südbrücke, Flughafendamm |
| Westufer | x -2100..-520 | refinery, power station with two cooling towers, rail yard, container quay with three gantries; suburb Birkenfeld; 545 houses | Westbrücke, ring |
| Kliffhöhe | north, z < -700 | wooded hills up to 224 m, serpentine, reservoir with dam that can be driven, observatory, cliffs, 25 villas | ring, Klippenauffahrt |
| Varro Airport | x 900..2100 | runways, terminal with forecourt and car parks, tower, three hangars, six parked aircraft (scenery), motels | Flughafendamm |
| Südbucht | south, z > 760 | funfair pier with a Ferris wheel to ride and a running roller coaster (only to look at), fishing village with harbour, dunes, salt marsh with boardwalks, lighthouse island; about 100 houses | ring, dam road |
| Hinterland | north-west and west | small town Brackenau, farms with barns, silos and fields, wind turbines, quarry, trailer park, prison (outside only); about 130 houses | Landstraße 7 |

Together: 41.8 km of new roads (all curved, none on the old grid), 831 new houses (all can be entered with the existing interiors), 239 junctions in one connected graph.

Things to do outside the city: 14 viewpoints, 30 more crown caps, 8 stunt ramps, 5 races, shops of the known kinds. Positions are in `src/world/regions/play.js`.

## How it works
- `land.js` natural ground as a pure function (coasts, hills, river, reservoir, dredged harbour basins). `ground.js` lays roads and pads over it; drawing, collision, `city.height` and the map all read this one function.
- `regions/*.js` hold data only. `outland.js` turns them into roads, houses and pads appended to `city`.
- `stream.js` keeps 252 x 240 m tiles near the camera (`tile-ground.js`, `tile-houses.js`, `tile-props.js`), one build job at a time in slices with a budget of 2.6 ms. Everything within 150 m comes first. Far tiles are disposed; `far.js` shows a height field with cheap houses and trees instead.
- Landmarks are single meshes with their own collision (`landmarks.js`, moving parts in `landmarks-fx.js`).
- Route search uses a binary heap (`src/ai/nav.js`), 0.2 ms on average over the whole graph.

## Adding something
Add data to a file in `regions/`, then run `node qa/test-world.mjs data` (a few seconds, no browser). It checks connection, gradients, houses on roads, floating doors and the hashes of the old city. The full run without `data` drives the ring and visits 16 places in the browser.

## Not built or weak
- Story: chapter 7 "Der Mautring" (eight missions) plays in the new regions beside the main story. There are still no gangs and no shops of their own out there.
- No own sounds per region and no own vehicle types (tractors, trains, aircraft you can fly). The trains and aircraft are scenery.
- Terminal, prison, observatory, lighthouse, refinery and power station have no interiors.
- No tunnel to the Westufer, as once planned; a bridge replaces it.
- Outer houses use the house styles of the old city. Birkenfeld (over 500 houses) therefore repeats itself visibly.
- Quarry and refinery grounds are sparse.
- Residents do not use the benches of the streamed tiles.
- Nothing has been measured on a phone or on a real graphics card.
