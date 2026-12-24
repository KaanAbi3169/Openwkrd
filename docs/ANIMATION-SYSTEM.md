# Character movement and body physics

Status: IMPLEMENTED and TESTED (`qa/test-motion.mjs`, `qa/test-npc-motion.mjs`, `qa/test-camera-walls.mjs`). Limits are listed at the end.

## Overview

| Part | File |
|---|---|
| Skeleton, blending, two-bone limb solver | `src/actors/anim-rig.js` |
| Poses and clips | `src/actors/anim-poses.js` |
| Footwork: step cycle, planted feet, ground | `src/actors/anim-gait.js` |
| Layers: gait, upper body, springs, actions | `src/actors/anim-ctl.js` |
| Falling body | `src/actors/anim-rag.js` |
| Movement, pushes, balance, contact with people and cars | `src/actors/actors.js` |
| Player input, getting in and out | `src/actors/player.js` |
| Camera on foot | `src/actors/camera.js` |

The game uses the CC0 clips it already had plus calculated movement. No motion capture was added.

## Walking and running

- Cadence and contact length come from the real speed. Stride length is never set by hand.
- For the player always, for passers-by within 13 m of the camera, each foot has a place in the world. It is set down once and stays there until it is lifted. Starting, stopping, turning on the spot, side steps and recovery steps use the same machinery.
- The floor is read under the landing place before the foot arrives. The pelvis sinks so that the lower foot can reach the ground.
- Hips and shoulders turn against each other, the head stays level, the trunk leans with acceleration and into bends. Spine, neck and arms follow with a delay (springs).
- Farther away the same step cycle runs without memory and without floor queries. Beyond that the old distance steps apply.
- Every NPC has an own cadence, track width, arm swing, sway and posture.

## Pushes and balance

A push is a change of speed (`actor.shove`). The body is treated as an inverted pendulum: the point where it would come to rest decides whether a sway is enough, whether a foot has to be put there (up to three steps after casual contact, up to five after a hard push) or whether the person falls. Casual contact between pedestrians never knocks anybody over.

## Falling

14 points with fixed bone lengths and joint limits, solved 7 times per step. Muscle tone falls with the force of the hit; arms reach for the ground on the side of the fall. The body collides with floor, walls and moving vehicles, so being thrown over a bonnet is a result and not a clip. Direction and spin of each hit vary a little at random. At the start of a fall the knees give way, one more than the other, so nobody tips over like a plank. Hands, feet, elbows and knees may not move faster than 6.5 m/s relative to the trunk (11 m/s while a car pushes): only the speed is limited, positions are not touched.

Getting up blends from the position in which the body actually lies. The feet go round the hips on the way, never through them, and no joint turns faster than an arm can. A body at rest counts as standing on the ground even if it is propped up on knees or arms; without that rule it stayed down for ever. Passers-by wait until they lie still. The player starts as soon as the body is nearly calm.

## Measured

Flat ground, 60 steps per second. "Before" is the code at `e31dc01`, measured with the same script.

| | before | now |
|---|---|---|
| Foot slide per step, walk / run / sprint, mean cm | 10.8 / 13.2 / 10.9 | 0.65 / 0.29 / 0.23 |
| Foot slide per step, sneaking, mean cm | 3.8 | 0.4 |
| First visible movement (2 cm) after input | 33 ms | 17 ms |
| Stopping distance walk / run / sprint, m | 0.03 / 0.23 / 0.64 | 0.13 / 0.63 / 1.62 |
| 180° turn at a run, time until facing the new way | 250 ms | 367 ms |
| Deepest foot in a stair, walking up | 28 cm | 0 |
| Falls that never came to rest (14 cases) | 5 | 0 |
| Fastest joint while getting up, per frame | 7 to 83 cm | mostly 7 to 13 cm, up to 17 cm |
| Player on their feet again after a 9 m fall, from the drop | 3.55 s | 4.0 s, slowest 5 % 4.2 s or more, longest 5.6 s |
| Camera beside a dumpster, 960 views: inside / blocked / too close | 0 / 16 / 206 | 0 / 0 / 12 |

The longer stopping distances and turns are intended: that is the weight. The input still shows within one or two frames.

CPU cost per person: see `qa/actor-cost.mjs` (thread time, so other programs do not disturb it).

Median of three runs, µs per person and frame near the camera, everything included (before / now): walking 5.5 / 6.8, running 5.9 / 7.1, standing 4.4 / 4.6. So about a quarter more while moving; for 20 people that is 0.03 ms per frame on the test machine. Not measured on a phone.

## Tests

- `qa/test-motion.mjs`: every kind of fall runs three times and the worst value counts, except the time a knee is past its limit, where the middle one counts (see Limits). Kerbs and stairs run from six different phases of the stride. Part `high` drops the player 40 times from 9 m.
- `qa/motion-sheet.mjs` draws contact sheets. Numbers alone do not show whether a movement looks right.

## Limits

- This is not a full simulation of muscles. While somebody stands or walks, the movement is calculated and pushes are added to it. Only a falling body is simulated.
- A person who falls does not hold on to anything, does not roll on purpose and does not grab a car.
- The falling body has no collision between its own limbs apart from minimum distances. An arm can lie partly inside the trunk.
- Hair and jackets do not move on their own.
- A knee can be bent the wrong way for one or two frames (56 falls measured: mean 0 to 2 ms, longest 33 ms; before the direction of the knee was kept in the frame of the pelvis: up to 950 ms). In return a joint may dip into the ground for up to two frames in a tumble.
- After hard falls a body can come to rest in a contorted pose, for example with a foot beside the head.
- After being thrown far by a car, passers-by can take 6 s to lie still and 8 s to stand.
- Hands reach the area of the door handle (14 to 22 cm away), not the exact handle: vehicles do not provide its position.
- Fingers do not close around objects individually; there are blended hand shapes.
- Passers-by climb stairs with planted feet only within 13 m of the camera.
- Stairs are taken at normal walking speed, several treads per stride. Nobody slows down for them.
- Touch latency was measured in the game loop, not on a phone.
