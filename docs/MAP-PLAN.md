# Map plan
Today: 1.26 x 1.44 km including water (`BOUNDS` in `src/world/city.js`), 832 buildings, everything built at start.
Target: 5.0 x 4.6 km, about twelve times the area. The present city stays where it is, so missions, saves and tests keep their coordinates.

## New regions
| Region | Where | Character | Reached by |
|---|---|---|---|
| Westufer | x -2100 to -520 | refineries, rail yard, freight harbour, worn suburbs, a diner strip along the motorway | tunnel and a long steel bridge from the island |
| Kliffhöhe | north, z -2300 to -800 | wooded hills, serpentine road, reservoir with dam, villas, observatory | motorway and coast road |
| Varro Airport | east, x 900 to 1900 | two runways, terminal, hangars, car rental, motels | motorway from the east side |
| Südbucht | south, z 760 to 1500 | islands, marsh boardwalks, lighthouse, fishing village, funfair on a pier | causeway and boat |
| Hinterland | north-west | farms, quarry, trailer park, small town with its own main street, prison | country road |

A motorway ring joins all regions. Each region has its own ground, trees, buildings, traffic mix, sounds and at least three activities.

## Technical steps
1. Data first: regions as separate modules next to `city.js`, one height function and one road graph over all of them.
2. Tiles of 240 m. Near tiles are full, the next ring is simple, the rest is a silhouette. Building happens in slices of at most 4 ms per frame.
3. Collision, traffic, people and props only for near tiles.
4. Map screen and navigation over the larger area.
5. One region at a time to final quality. The next one starts when the last has passed.

## Budgets (targets, not measured yet)
- No frame above 50 ms on the test machine while crossing a tile border.
- Added graphics memory at most 60 MB on phones; download per region at most 6 MB, fetched on approach.
- Triangles per picture stay within the present values in `docs/PERFORMANCE.md`.

## Risks
- Tests assume a complete world at start; they need a call that loads a place first.
- Water, sky and skyline use the present bounds.
- Old saves outside a region cannot occur, because the old area does not move.
