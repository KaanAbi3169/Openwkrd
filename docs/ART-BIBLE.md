# Art bible: houses and streets of Port Varro

Own city, own brands. The reference is New York as a type of city (brick walk-ups, brownstones, cast iron, water tanks), no real building, logo or shop is copied.

## Rules
1. A house is recognised by its outline first, then by relief, then by colour. Colour alone is never the difference between two houses.
2. Everything that changes the outline belongs to the base mesh and is always drawn. Everything finer than about 10 cm belongs to the near mesh.
3. Openings are real: the wall is cut, the window stands in the reveal, a room is behind it.
4. Balconies stand in front of a door, never in front of a wall.
5. No part may float. `qa/test-houses.mjs` checks every vertex of every house.

## Building kit (`src/world/building-parts.js`)
| Part | Where | Mesh |
|---|---|---|
| Mansard with gabled dormers, slate or copper | brownstone, loft, tenement from 3 storeys | base |
| Corner tower with cone or dome | street corners | base |
| Bay windows: round-angled front bay from the ground, single or paired bays from the first floor | brownstone, tenement, loft | base |
| Parapets: arch with oculus, steps, gable, piers with balustrade | street houses without a mansard | base |
| Glass storey set back on the roof | brick warehouses | base |
| Stair house with sloping lid, water tank, air handling unit | flat roofs | base, small parts near |
| Balconies: bars, smoked glass, solid upstand, corrugated sheet; plants, chairs, laundry, awning, dish | residential towers, deco hotels | near |
| Roof terrace with planters, parasol and lamp strings, washing lines, skylights | low houses | near |
| Stone base with quoins and window heads | old apartment towers | base (stone), near (relief) |

## Landmarks
- Police station: brick on an ashlar base, arched barred windows, portal with gable, blue globe lamps, two flags, letters on a frame on the roof.
- Classic villa: two-storey middle with portico, dormers and chimneys, one-storey wings with their own hipped roofs.

## Districts
| District | Main types |
|---|---|
| Gosse | tenements with fire escapes, flaked plaster, washing lines |
| Altstadt | cast iron lofts, brick lofts, corner towers |
| Gartenstadt | brownstones with stoops, bays and mansards |
| Downtown, Neonmeile | setback towers, glass, stone bases; screens on the Neonmeile |
| Hafen, Südpier | brick warehouses, sheds, glass roof storeys |
| Strand | deco hotels with balconies |
| Sonnenberg | villas with gardens |

## Budget
Base mesh of all 832 houses: at most 260 000 triangles (now about 220 000, before this kit 112 000).

Roof parts, bays, cornices and dormers are written to the end of the index buffer (`Geo.near`). Cells farther than 180 / 240 / 700 m (tier 0 / 1 / 2) draw without them; tier 3 always draws everything. No extra draw call. Measured difference at tier 1: 0.00 to 0.01 % of the pixels on the street, up to 0.15 % from the air.

Triangles per frame in fixed street views, in thousands (844 x 390, noon, no traffic):

| View | tier 1 before | tier 1 now | tier 0 now |
|---|---|---|---|
| Gosse | 164 | 196 | 155 |
| Altstadt | 291 | 344 | 246 |
| Gartenstadt | 300 | 336 | 257 |
| Downtown | 346 | 373 | 310 |
| Neonmeile | 368 | 405 | 305 |
| Sonnenberg | 240 | 233 | 217 |
| Hafen | 230 | 220 | 198 |

Draw calls are the same as before. Downtown and Neonmeile are above the 350 000 of CONTRACT.md at tier 1.
