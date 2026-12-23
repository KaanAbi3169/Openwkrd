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
