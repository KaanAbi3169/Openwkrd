# WebGL2, WebGPU, UE5 Pixel Streaming

Measured with `tools/bench` in headless Chromium on a software GPU (SwiftShader), 1280 x 720. The user's iPhone figures are below.

| Scene | WebGLRenderer | WebGPURenderer (WebGPU) | WebGPURenderer (WebGL2 fallback) |
|---|---|---|---|
| 3000 separate objects | 161 ms, CPU 12 ms | 275 ms, CPU 38 ms | 127 ms, CPU 61 ms |
| Clearcoat, 4 lamps, shadows | 259 ms | 542 ms | 249 ms |

The fallback column comes from a separate run (WebGLRenderer there: 173 / 302 ms). A switch means rewriting about 27 GLSL shaders in TSL.
Pixel Streaming was not tested. By default one application instance serves one player; secondary sources give about 1 USD per hour for a g5.xlarge.

## iPhone of the user (2026-12-23, iOS browser view, 1280 x 720)

| Scene | WebGL2 | WebGPU |
|---|---|---|
| 3000 separate objects | 3.4 ms, CPU 3.3 ms, start 57 ms | 8.4 ms, CPU 7.8 ms, start 236 ms |
| Clearcoat, 4 lamps, shadows | 1.1 ms, CPU 0.3 ms, start 64 ms | 0.5 ms, CPU 0.1 ms, start 70 ms |

Decision: stay on WebGL2 for now. Shading is twice as fast on WebGPU, many separate objects are 2.5 times slower, and WebGL2 leaves most of the 16.7 ms frame unused in these scenes. One run, one device.
