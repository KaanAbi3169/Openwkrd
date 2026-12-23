# Fehlerliste
Übernommen aus docs/KNOWN-ISSUES.md.

- Tier 3 exceeds the triangle budget of CONTRACT.md in most street views (see PERFORMANCE.md).
- `test-player-lockpick` failed once in a full parallel run ("own car spends nothing") and passed four times alone; cause unknown.
- Cockpit comparison view shows the player on foot (view script, not the game).
- Far model of the leather jacket shows a little skin inside the collar.
- Collar of the hoodie: a chain can be cut by the neck.
- Hair does not move. Stand-in head for a moment when a story person appears for the first time.
- Laptop crash in the first minute: countermeasures are in (see AAA-PROGRESS), not yet confirmed on the affected laptop.
- Lost graphics context: three.js reports INVALID_OPERATION while deleting old handles; harmless, the picture returns.
- Bus and fire engine have no brake details. Their cabins reuse dashboard and seats of the lorry; the fire engine has a mirror on one side only.
- Motorbikes: from far away the front end does not turn and the side stand is not drawn.
- Boat: passengers on the rear bench touch the bulkhead behind them. Wheel arches of bus and fire engine have visible corners from very close up.
- `test-police`: cause found in the test, not in the game. The autopilot sometimes shook the police off, or was boxed in early; both leave no route to block. The test now holds the wanted level and drives again.
- Workshop at the lowest quality tier: no brick relief and no mirror floor.
- Edges at the lower quality tiers: thin window frames, railings and leaves shimmer while the camera moves (0.19 to 1.87 % of all pixels per frame at tier 1, measured with `qa/flicker.mjs`). FXAA alone does not hide them; not fixed.
- Balconies in the Neonmeile look like pale boxes. Shop windows farther than 15 to 30 m away (by quality level) are still flat pictures.
- The map is small compared with large open-world games. Enlarging it is the next big stage and not started.
- Wagon: a few red slivers at the top front corner of the open door; its cabin is very dark.
- The camera can end up inside a dumpster or behind a parked car when the player stands next to one.
