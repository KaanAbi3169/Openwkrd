# Dialogue system

Files: `src/missions/story/run.js` (scene list, answers), `director.js` (camera, gestures, light), `cast.js` (people), `src/ui/screens.js` (`ui.dialog`, `ui.choose`), `src/actors/face.js` (mouth, moods), `src/audio` (voices). Test: `qa/test-scenes.mjs`.

## Writing a conversation

```js
await m.talk([
  ['kralle','Zweihundertfünfzig, wenn kein Kratzer dran ist.'],        // who (id in CAST), text, optional mood
  {ask:'m02_lohn',of:[                                                 // the player answers
    {id:'mehr',label:'„Dreihundertfünfzig.“',say:'what Mika says in full',re:[['kralle','reply']],fn:m=>m.extra(50)},
    {id:'ok',label:'„Einverstanden.“',say:'…',re:[]}]},
  {cam:[from,to,opts]},                                                // a scripted shot; it survives the next line
  {do:async m=>{}},{wait:1.2},
],{with:npc});
```

- `with` is the partner. The director then picks the shots. Without a partner, or with `fixed:true`, only the scripted cameras are used.
- `say:null` is an answer without words.
- The choice is saved in `flags.said[key]`; `m.said(key)` reads it in later missions. `m.extra(cash,rep)` changes the pay of the running mission.
- Skipping a scene does not skip a question. The player always answers for himself.
- The first answer is the one automatic tests take. `node qa/test-missions.mjs pick=1` plays the second ones.

## What the director does

| Rule | Detail |
|---|---|
| Opening | two-shot, then over the shoulder |
| Normal line | over the shoulder; short lines and repeated speaker: close-up |
| Anger | from below; sadness and fear: close-up |
| Long line (over 92 characters) | cut to the listener and back |
| Line between the two people | the camera stays on one side for the whole conversation. A third person has a line of their own |
| Walls and passers-by | a blocked camera moves closer; if it gets too close the next kind of shot is tried |
| Distance | people talk at 1.1 to 2.7 m; whoever stands further away is moved behind the cut |
| Light | a soft key light on people only (`G.characters.key`), weaker at night |
| Portrait phones | same shots with more room below for the text |

Gestures follow the words (`WORDS` in `director.js`): numbers are counted on the fingers, questions open the hands, directions point. Everyone has a listening stance (`STANCE`). Orders (guard, follow) are paused while talking and given back.

## Answers so far

| Key | Mission | Consequence |
|---|---|---|
| `m02_lohn` | m02 | 50 more, or respect, or nothing |
| `m03_tipp` | m03 | 40 or respect |
| `m05_uhr` | m05 | respect for leaving the watch, 90 for taking it |
| `knut` | chapter 2 | respect or 600 |
| `brandl` | m12 | respect for thanks; otherwise only words |
| `donna` | m14 | respect for the joke, 500 for silence |
| `gnade` / `strafe`, ending | m21 and m25 | older big choices (`m.choice`) |

## Open

- Kralle (m21) and Brandl (m24) remember the first answers; the other answers are not mentioned again yet.
- Portraits are still pictures (`tools/portraits.mjs`), the caller's face does not move.
- Conversations in cars have no shots of their own.
