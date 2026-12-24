# Vehicle damage

Status: IMPLEMENTED and TESTED (`qa/test-crash.mjs`). What is not covered is listed at the end.

## What it is

Every vehicle that has been hit owns a deformation cage of 7 x 4 x 13 control points (`src/vehicles/deform.js`). Each point stores a displacement in metres and a scuff value. The vertex shader bends skin, doors, cabin, glass and shadow with the same cage, so all vehicles of a type share one mesh and still keep their own shape.

This is **not** a soft-body simulation. There are no springs between the points and the frame does not oscillate. A hit is worked out once, at the moment of contact, and is permanent until a workshop repairs it.

## From contact to dent (`src/vehicles/damage.js`)

1. The collision solver reports contact point, normal and change of speed (`hooks.impact` in `vehicles.js`).
2. `strip()` finds the width over which the two bodies overlap. A pole gives 28 cm, a wall the full width.
3. `crush()` moves the points in front of that strip along the normal. Depth depends on change of speed, mass class, width of contact and how far the metal has already been pushed in. Height is limited by what was hit.
4. Limits per zone (`limit()`): front and rear up to the wheel arch, side 42 cm, roof 28 cm. Repeated hits add up and get harder towards the limit.
5. `after()` measures the depth **at the parts** and decides what gives way.

| km/h into a wall, sedan | depth | what happens |
|---|---|---|
| 10 | 0 cm | nothing visible |
| 30 | 22 cm | bumper hangs, bonnet springs open, lamps broken, crack in the windscreen |
| 60 | 48 cm | bumper off, bonnet folded, windscreen gone, engine at about half power |

## Parts

Bonnet, both bumpers, boot lid and front doors are cut out of the body mesh at load time (`panels.js`, `parts.js`) and have three states: fixed, loose (own hinge physics: wind lifts the bonnet, a bumper drags and sparks, a door swings in bends) and lost. A lost part becomes a rigid body with its own copy of paint and dents, at most 12 at a time. Behind each opening there is something to see: engine bay, crash beam, boot, sill. Mirrors, four window groups, four lamps, tyres and wheel suspension have states of their own. Up to eight bullet holes sit on the exact surface that was hit.

## Consequences for driving (`v.hurt`)

| cause | effect |
|---|---|
| engine side crushed or health below 620 | power down to 45 %, top speed down to 62 %, steam |
| bent suspension | grip, brakes, car pulls to one side, wheel visibly out of line |
| front crushed | less steering lock |
| broken lamp | no light on that side, neither beam nor glow |

The collision box shrinks with the body, so a crushed car stands where it looks like it stands.

## Persistence

`damageState(v)` packs the cage as base64 (about 2 kB) together with parts, glass, lamps, suspension, holes and tyres. Owned cars carry it in the save file (`c.dmg`). Broken or older save data is ignored. Workshop prices use `condition(v)`, which counts bodywork as well as mechanical health.

## Files

`deform.js` cage and shader code | `panels.js` cutting parts, tessellation, welding | `damage.js` rules, loose parts, save form | `material.js` paint, cracks, holes | `view.js` instances, hinges | `cabin.js` interior bends along | `physics.js` handling

## Tests

`node qa/test-crash.mjs`: 10/30/60 km/h, front, rear, side, offset, pole, oblique, all car types, six hits in one place, car against car, truck against compact, two cars of one model, save and load, broken save data, repair, roll-over, parts, bullets, explosion, 600 random hits.
`node qa/crash-shots.mjs <prefix> sedan,suv 30 front,side 3`: pictures from fixed cameras.

## Known limits

- Bikes, boats and the helicopter: bikes and boats dent, but no parts come off. The helicopter does not deform.
- Compact and sport car have no separate bonnet of full size, because their mesh has no clean edge there.
- Rear doors do not open or come off.
- Trailers and cargo do not exist.
- Frame rate on a real phone has not been measured.
