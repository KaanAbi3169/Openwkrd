# QA report
45 scripts in `qa/test-*.mjs`, software rendering, Chromium.
- After foot IK, waiting poses and shop windows, repeated and passed: stripes, windows, buildings, bldnan, player, characters, char-game, terrain-walk, combat, swim, living, player-inside, mission-flow, context, player-lockpick, gangs, missions (all 25). The other scripts were not repeated.
- Latest full run (motorbikes, helicopter, boat, wheels, visible drivers): 45 of 45 exit 0. `test-shops-play` logged a warning caused by its own read-only mock of `police.hidden`; mock fixed. Build 44.30 MB, dist check without findings.
- Full run with the new heads: 43 passed. `test-heads` failed because the test asked for a head before it was loaded; cache rule fixed, passes now. `test-player-lockpick` failed once, passed in four repeats (see KNOWN-ISSUES).
- After the light changes these were repeated and passed: stripes, missions (all 25), mission-flow, characters, char-game, clouds, buildings, windows, ui, terrain, heads, interiors. The other scripts were not repeated after the light changes.
- Not tested: real phones, Safari, frame rate, long sessions on a device.
