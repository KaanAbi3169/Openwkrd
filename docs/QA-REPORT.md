# QA report
48 scripts in `qa/test-*.mjs`, software rendering, Chromium.
- Latest full run (garage, tuning, coupe glass): 47 of 48 clean; `test-police` missed one road block, passed in three repeats (see KNOWN-ISSUES). Afterwards the floor glare of the workshop was reduced (`studio.js`); only garage, tuning, shops-play and economy were repeated after that. Build 46.50 MB, bundle check without findings.
- Full run (cabins, forks, bus passengers): 47 of 47 clean, with FAIL lines now counted by the exit code. Build 44.57 MB, bundle check without findings.
- Before that (shoulder camera, night light, foot IK): 45 of 46 clean. `test-heists2` failed once: the game had already sent its own money truck, so the test got no second one; test fixed and repeated. Until now 31 scripts ended with exit 0 even after a FAIL line; `qa/lib.mjs` now turns every FAIL line into a failing exit code. Earlier results were read from the log lines too, not from the exit code alone in every case.
- After foot IK, waiting poses and shop windows, repeated and passed: stripes, windows, buildings, bldnan, player, characters, char-game, terrain-walk, combat, swim, living, player-inside, mission-flow, context, player-lockpick, gangs, missions (all 25). The other scripts were not repeated.
- Latest full run (motorbikes, helicopter, boat, wheels, visible drivers): 45 of 45 exit 0. `test-shops-play` logged a warning caused by its own read-only mock of `police.hidden`; mock fixed. Build 44.30 MB, dist check without findings.
- Full run with the new heads: 43 passed. `test-heads` failed because the test asked for a head before it was loaded; cache rule fixed, passes now. `test-player-lockpick` failed once, passed in four repeats (see KNOWN-ISSUES).
- After the light changes these were repeated and passed: stripes, missions (all 25), mission-flow, characters, char-game, clouds, buildings, windows, ui, terrain, heads, interiors. The other scripts were not repeated after the light changes.
- Not tested: real phones, Safari, frame rate, long sessions on a device.

- After foot IK, waiting poses and shop windows, repeated and passed: stripes, windows, buildings, bldnan, player, characters, char-game, terrain-walk, combat, swim, living, player-inside, mission-flow, context, player-lockpick, gangs, missions (all 25). The other scripts were not repeated.
- Latest full run (motorbikes, helicopter, boat, wheels, visible drivers): 45 of 45 exit 0. `test-shops-play` logged a warning caused by its own read-only mock of `police.hidden`; mock fixed. Build 44.30 MB, dist check without findings.
- Full run with the new heads: 43 passed. `test-heads` failed because the test asked for a head before it was loaded; cache rule fixed, passes now. `test-player-lockpick` failed once, passed in four repeats (see KNOWN-ISSUES).
- After the light changes these were repeated and passed: stripes, missions (all 25), mission-flow, characters, char-game, clouds, buildings, windows, ui, terrain, heads, interiors. The other scripts were not repeated after the light changes.
- Not tested: real phones, Safari, frame rate, long sessions on a device.
