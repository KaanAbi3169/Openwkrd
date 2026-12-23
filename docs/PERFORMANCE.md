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
