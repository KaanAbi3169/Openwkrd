# Performance
No frame rate of the current version has been measured on a phone. The test machine has no GPU, so only counts and CPU times are meaningful.

Counts at tier 3 (highest), 844 x 390, fixed views (`qa/views.mjs`):

| View | Draw calls | Triangles |
|---|---|---|
| sunrise | 101 | 487 k |
| rain | 130 | 656 k |
| day | 105 | 631 k |
| park | 99 | 618 k |
| crossing | 74 | 266 k |
| night | 119 | 397 k |

CONTRACT.md allows 350 k triangles: tier 3 is above it in most street views. Open for phase 7.

## Large map, before and after
Tier 1, 844 x 390, same machine without a GPU (shared with other jobs, so times scatter). Before = commit 94ff1a5.

| | Before | After |
|---|---|---|
| Start until ready, average of 8 pairs | 23.4 s | 26.4 s |
| Best single run | 17.2 s | 17.3 s |
| CPU time of the main thread until ready | 8.85 s | 9.5 s |
| Download at start | 43.36 MB | 43.38 MB |
| Shader programs at start | 50 | 54 |

| View | Draw calls before | after | Triangles before | after |
|---|---|---|---|---|
| sunrise | 80 | 98 | 350 k | 464 k |
| day | 86 | 101 | 569 k | 626 k |
| night | 85 | 105 | 359 k | 440 k |
| park | 82 | 97 | 450 k | 477 k |
| crossing | 66 | 85 | 203 k | 271 k |
| harbour | 68 | 79 | 150 k | 172 k |
| water | 26 | 46 | 29 k | 62 k |
| panorama | 50 | 66 | 189 k | 247 k |
| tower | 71 | 89 | 274 k | 331 k |

The far land, bridges and landmarks account for about 17 calls and 30 to 50 k triangles; the rest is random traffic and people, which differs from run to run (sunrise once 464 k, once 375 k).

Streaming on one lap of the ring (8.2 km): build slices 2.6 ms in the median, 3.1 ms at 95 %, 6.2 ms at 99 %, longest 10.4 ms, 2.3 % above 4 ms with other jobs running. No single build step needs more than 2.8 ms (best of three). World geometries 72 before and 74 after the lap, textures 54 and 54.

## Profiles
| Profile | Pixel ratio up to | Shadow map | Detail range | Antialiasing |
|---|---|---|---|---|
| Leistung | 1 | off | 230 m | none |
| Ausgewogen | 1.25 | 1024 | 330 m | FXAA |
| Hoch | 1.6 | 1536 | 480 m | 4x MSAA |
| Ultra | 2 | 2048 | 720 m | 4x MSAA |
| Desktop Hoch | 2 | 3072 | 900 m | 4x MSAA |
| Desktop Ultra | 2.5 | 4096 | 1200 m | 4x MSAA |
| Kino | 3 | 4096 | 1400 m | 8x MSAA |

The desktop profiles and Kino exceed the phone budget on purpose. None has been measured on a real graphics card.
