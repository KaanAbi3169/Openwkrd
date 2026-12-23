# WebGL2, WebGPU, UE5 Pixel Streaming

Measured with `tools/bench` in headless Chromium on a software GPU (SwiftShader), 1280 x 720. Phone figures are still missing, so no architecture decision yet.

| Scene | WebGLRenderer | WebGPURenderer (WebGPU) | WebGPURenderer (WebGL2 fallback) |
|---|---|---|---|
| 3000 separate objects | 161 ms, CPU 12 ms | 275 ms, CPU 38 ms | 127 ms, CPU 61 ms |
| Clearcoat, 4 lamps, shadows | 259 ms | 542 ms | 249 ms |

The fallback column comes from a separate run (WebGLRenderer there: 173 / 302 ms). A switch means rewriting about 27 GLSL shaders in TSL.
Pixel Streaming was not tested. By default one application instance serves one player; secondary sources give about 1 USD per hour for a g5.xlarge.
