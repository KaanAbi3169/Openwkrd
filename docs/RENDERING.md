# Rendering
WebGL2 (three.js r180). The WebGPU comparison is in RENDERER-COMPARISON.md: on the user's iPhone WebGL2 was the better choice.
- Order per frame: shadow map, environment probe, scene (HDR), ambient occlusion and reflections, bloom, one composite (FXAA, tone curve, grade).
- `shading.js` patches fog, tone curve and lamp light into every material once.
- People: one draw call each; `characters.js` holds bones, palette and face weights in one texture per person; face targets are in one RGBA8_SNORM texture; textures in one array, the last four layers are for story heads.
- Buildings: facade shader with room pictures; `windows3d.js` adds modelled windows near the final camera. It must run after the camera is final and be suspended for the probe.
- Ground stripes: sampling at texel centres, guarded by `qa/test-stripes.mjs`.
