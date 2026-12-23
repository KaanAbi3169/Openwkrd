# QA report
45 scripts in `qa/test-*.mjs`, software rendering, Chromium.
- Full run with the new heads: 43 passed. `test-heads` failed because the test asked for a head before it was loaded; cache rule fixed, passes now. `test-player-lockpick` failed once, passed in four repeats (see KNOWN-ISSUES).
- After the light changes these were repeated and passed: stripes, missions (all 25), mission-flow, characters, char-game, clouds, buildings, windows, ui, terrain, heads, interiors. The other scripts were not repeated after the light changes.
- Not tested: real phones, Safari, frame rate, long sessions on a device.
