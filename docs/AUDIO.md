# Audio

Everything audible is computed at runtime from code. There are no sample files, no recordings and no external services.
Radio stations and music (`songs.js`, `instruments.js`, `compose.js`, `radio.js`) are separate and only share the mixer.

## Files (`src/audio/`)

| File | Job |
|---|---|
| `dsp.js` | toolbox: noise, filters, modal bodies, reverb, loudness. Self-contained factory |
| `kit-*.js` | recipes: `horns` `engines` `crash` `guns` `foley` `rooms` `ambience` (+ interface). Each kit is a self-contained factory |
| `sfx.js` | collects the kits, old names (`ALIAS`), `resolve(name)` |
| `voice.js`, `speakers.js` | speech and cries, German spelling to sounds; who sounds like what |
| `forge.js` | builds recipes in a Blob worker; if workers are blocked, in small slices on the main thread |
| `engine.js` | mixer: voices, loops, cache, reverb, Doppler, ducking, limiter |
| `horns.js` `crash.js` `motors.js` `ambience.js` `people.js` | behaviour: what plays when |
| `audio.js` | module entry, public functions, events |

**A kit factory must not use anything from outside its own body.** Its source text is sent to the worker, also from the minified build
(`qa/test-sound.mjs kit` checks this).

## Functions (`G.audio`)

```js
play(name,{pos,vol,rate,delay,dur,cd})     loop(name,{pos,vol,rate}) -> {set(),stop()}
horn(vehicle,secs)                         // keeps sounding while called again; released after secs
honk(vehicle,mood)                         // tap double greet annoyed angry furious panic
crash({pos,impulse,a,b,mass})              // a,b: metal concrete wood glass plastic body foliage, or a vehicle/box object. impulse = m/s
scrape(vehicle,{pos,speed,mat})            // every frame while two things slide along each other
part(name,pos)                             // a part falls off: hood boot bumperF doorL mirrorL ...
impact(material,pos)                       // bullet
weapon(id,'fire'|'reload'|'empty',actor)
say(actor,text,secs)  speak(text,{pos,role,mood,phone})  line({id,who,text,mood},{phone})  vocal(actor,kind)
step(actor,{speed})                        // ground, shoe, wetness, left/right are found out here
voice.mode = 'synth' | 'browser' | 'off'   setVolume({sfx,music,voice,mute})   debug()
```

Events used: `actorHurt` `actorDied` `actorBump` `actorLand` `wanted` `policeSearch` `dialogLine` `dialogEnd` and others.
Do not play a sound yourself where an event already does it.

A new sound: `def('name',{n:variants,loop,ref:metres,lufs:loudness,max:voices,pr:priority},(D,R,v)=>samples)`. If it takes more than about
10 ms, write it as a generator and `yield` between the steps, otherwise it causes a hitch where workers are blocked.

## How it works

- **Vehicles**: 15 combustion classes and electric. Four load layers and two overrun layers per class, built from the firing order, the exhaust length
  and the silencer; blended by revs and throttle. On top: gear change, limiter, crackle, tyres by surface and speed, wind, brakes, knocks.
  `v.dmg` and `v.loose` add misfiring, knocking, rattling, scraping.
- **Horns**: 24 horns for 26 models: attack + one second of seamless sustain, so the length is the length of the press.
- **Collisions**: strength picks and stacks layers (tick, dent, crunch, heavy with low end, debris, glass) for both materials.
- **People**: a formant synthesiser with a glottal source. The displayed text is turned into sounds, so length, rhythm and vowels follow it.
  18 base voices, varied per person by id; 19 fixed voices for story characters. Mood changes pitch, speed and effort.
- **Places**: a table per district or region in `ambience.js` (`PLACES`), mixed by hour, weather and distance to water, squares, clubs.
  Unknown regions are matched by words in their id. `city.biomeAt(x,z)` is used if it exists.
- **Reverb**: street, open, forest, tunnel, room, hall. Two convolvers fade into each other.

## Budgets

| | Limit |
|---|---|
| voices at once | 36 (20 for loops); quieter and less important ones give way |
| sample cache | 26 MB, less when the music needs more than 12 MB (then the difference is taken off) |
| main thread | about 0.2 ms per frame (median, full game, driving); without a worker up to 2 ms per frame while sounds are being built, single steps longer |

## Tests

```
node qa/test-sound.mjs kit      every recipe: level, clicks, loop seams, DC, build time; names used by the game; distinctness (Node only, ~10 s)
node qa/test-sound.mjs voice    speakers, all barks, cries (Node only, ~4 s)
node qa/test-sound.mjs mix      the real mixer: voice limit, clipping, horn length, mute, pause, Doppler, reverb, fallback (browser, ~20 s)
node qa/test-audio.mjs live|places|songs
```

`qa/lib-mix.mjs` renders the running game to samples in step with the game clock, so results do not depend on the speed of the machine.

## Limits, honestly

Nobody has listened to this during development. It was checked by measurement, by spectrogram and with open recognition models
(sound tagging, speech detection, speech recognition). Those say whether a sound is *taken for* the right thing, not whether it is beautiful.

- **Speech** is synthetic. It is recognised as speech, and in a quiet setting a recogniser gets most words, but it sounds like an older
  text-to-speech voice, not like an actor. In traffic only parts are intelligible, which is why the text always stays on screen.
- **Cries**: screams, falls, pain and effort (male) are recognised. Female pain, coughing, crying, humming and breathing are weak.
- **Dog** is recognised only weakly, **helicopter** as an engine with a propeller rather than clearly as a helicopter, **crickets** and **gull** weakly.
- **Single shots** are taken for a bang or an explosion rather than specifically for a gun; automatic fire is recognised clearly.
- **Footsteps** are too short and quiet for the tagger to judge.
- Two different surfaces or two horns differ measurably; whether a player notices was not tested.
- iOS unlocking and the ringer switch were not tested on a device.
