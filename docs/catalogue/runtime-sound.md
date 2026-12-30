---
title: runtime/sound
---

# runtime/sound

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/sound/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A coffee house, a hall or a shop that is heard from within: talk by its hours, cups, a machine

`createHouseSounds` of `runtime/sound/house-sounds.js` ([Parts](part.md)). What is heard in a house one can walk into and at its tables outside: talk that grows with those who are in it, and rows of sounds that are heard only from within, or only from without. A thin layer over `createSoundPlaces`, for `also` of `createWorldSound`.

```js
import { shareAt } from 'roamwright/motion/towns/place-hours.js';
import { createHouseSounds } from 'roamwright/runtime/sound/house-sounds.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ listenerAt: () => camera.position });
const house = createHouseSounds({
  ...{ outline: [[0, 0], [0, 8], [10, 8], [10, 0]], floor: 0.4, ears: camera.position },
  talk: hour => shareAt([[7, 0], [12, 1], [22, 0.3]], hour),
  rows: [
    { voice: 'steam', at: [2, 1.4, 3], every: [14, 45], heard: 22 },
    { voice: 'glass', at: [[12, 1, 4], [14, 1, 6]], every: [5, 18], heard: 20, isOutside: true },
  ],
});
house.play(sound, 15); // a few times a second
```

**Gives back:** `isWithin`, whether a place lies within the walls, for what a foot falls on. **Shown by:** [bilkent/coffee-house/sounds.js](../../examples/bilkent/coffee-house/sounds.js).

## A cow heard from the herd that stands there

`createCallPlaces` of `runtime/sound/call-places.js` ([Parts](part.md)). Where the voices of a country come from: herds in their pens, a farm's dog and cock. Each place is put down once, as its beasts are, and calls now and then while the listener is near, so that a low is heard from the herd that stands there and not from an empty field.

```js
import { createCallPlaces } from 'roamwright/runtime/sound/call-places.js';

const places = createCallPlaces();
places.add('meadow', 40, 12, 'low');
places.pick('meadow', 0, 0, Math.random); // the place that calls now
```

**Gives back:** `add` puts a place down, once for one voice at one spot; `release` lets a space's places go; `pick` gives any one of those within reach, or null.

## A harbour's horns, a tram's bell, a lute, and singing from far off

`noteOver` of `runtime/sound/sound-town.js` ([Parts](part.md)). The sounds of a town and its harbour: a ship's horn, a tram's or a church's bell, a car's horn and a siren, a glass set down, a coffee machine's steam, a plucked string with whole phrases for it, and a voice that sings without words, heard from far. Each is made of oscillators and noise as it is asked for; no recording is played.

```js
import { noteOver } from 'roamwright/runtime/sound/sound-town.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position });
sound.placed(120, 9, 400, () => sound.shipHorn(1, { pitch: 118, blasts: [1.6, 0.5] }), 900);
sound.bell(1, { pitch: 1050, strokes: 2, every: 0.16 }); // a tram that asks for the way
sound.bell(1, { pitch: 262, strokes: 6, every: 1.9, rings: 5 }); // a church's
sound.bell(0.7, { pitch: noteOver(262, 7), strokes: 5, every: 2.3, rings: 5 }); // and one a fifth higher
sound.steam(1, { long: 4 }); // milk at a coffee machine
sound.lute(1, { root: 147, notes: [0, 1.5, 3, 5, 3, 1.5, 0], pace: 0.21 });
sound.farSong(1, { root: 196, line: [[0, 1.2], [5, 2.4], [7, 3], [5, 1]] });
```

**Gives back:** Hertz.

## A horn heard from the landing, a bell from the tram, music from who plays it

`createSoundPlaces` of `runtime/sound/sound-places.js` ([Parts](part.md)). What sounds where in a place, how often and at which hours: a ship's horn at its landing, a bell at its stop, a player on his stool, glasses at the café tables. Each is a row of data; one that moves gives its place anew each time.

```js
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
  tram = { position: [4, 2, 9], speed: 3 };
const places = createSoundPlaces([
  { voice: 'shipHorn', with: { pitch: 120 }, at: [104, 8, 452], every: [70, 140], heard: 900 }, // one place
  { voice: 'gull', at: [[-40, 6, 420], [60, 8, 440]], every: [3, 9], hours: [6, 20] }, // any one of several, by day
  { voice: 'bell', at: () => tram.position, every: [20, 40], when: () => tram.speed > 0 }, // where it is just now
]);
places.play(sound, sky.getHour()); // each frame, or as `also` of `createWorldSound`
```

**Gives back:** `play`, a few times a second while the soundscape sounds. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/sounds.js](../../examples/istanbul-today/sounds.js).

## A music school one hears from the street, somebody practising the piano or the violin behind a window

`practiceSounds` of `runtime/sound/practice-sounds.js` ([Parts](part.md)). Somebody who practises behind an open window: a piano, a violin or a clarinet that goes up and down a scale, breaks a chord, tries a phrase, slips in it and begins it again. What is played is made up anew each time out of the steps of a scale; no recording and no known piece is played.

```js
import { practiceSounds } from 'roamwright/runtime/sound/practice-sounds.js';
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: {}, listenerAt: () => ({ x: 0, y: 2, z: 0 }) }),
  places = createSoundPlaces(practiceSounds({ rooms: [{ at: [12, 5, -8], plays: 'piano' }, { at: [18, 5, -8], plays: 'violin' }], hours: [9, 18] }));
places.play(sound, 15); // as `also` of `createWorldSound`
```

**Gives back:** Rows for `createSoundPlaces`. **Shown by:** [bilkent/lojmans/school.js](../../examples/bilkent/lojmans/school.js).

## Footsteps that are heard and leave prints, on sand, stone or wood

`createStrideFoley` of `runtime/sound/foley-strides.js` ([Parts](part.md)). Footfalls of a scene's cast, seen and heard: each walker is followed by the distance it covers, and at every stride (a boot's, or a hoof's in a four-beat gait) the ground under that foot answers by its kind: a splash in shallow water, mud flecks and a wet print in mud, a puff of dust or ash and a print in sand, ash or earth, sparks off stone under a galloping hoof. The same footfall is heard through a soundscape (`createSoundscape`) when it can sound; the dust and prints come whether it can or not. Lunges and falls raise the same kinds of dust (`scuff`, `bodyFall`), and aboard a ship the timbers creak now and then.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createStrideFoley } from 'roamwright/runtime/sound/foley-strides.js';

const foley = createStrideFoley({
  ...{ sound: { ready: false }, groundAt, listenerAt: () => eye, burst() {}, print() {} },
  surfaceAt: () => ({ kind: 'sand', audioKind: 'sand', waterY: -Infinity }), // what lies under a foot
});
```

**Gives back:** `begin`, `follow`, `update`, `clear`, `scuff`, `bodyFall`.

## Footsteps that sound of wood, stone, sand or shallow water

`createSurfaceClassifier` of `runtime/sound/foley-surface.js` ([Parts](part.md)). Zero-allocation underfoot surface classifier for stride foley, scuffs, and body-fall effects. Distinguishes wood decks, shallow water, stone, ash, mud, sand, and earth from caller-provided world probes without allocating per call.

```js
import { createSurfaceClassifier } from 'roamwright/runtime/sound/foley-surface.js';

const surfaceAt = createSurfaceClassifier({ isStone: x => x > 0, isSand: () => true });
const { audioKind } = surfaceAt(4, 0, 2);
```

**Gives back:** Classifier writing into a single reused record.

## Sound: wind, sea, rain, birds, talk and steps

`createWorldSound` of `runtime/sound/world-sound.js` ([A world](world.md)). What a small world sounds like: wind that grows with height and with the speed one flies at, the sea at its shore, rain, talk among the houses by day, songbirds in the open, crickets and an owl at night, and the visitor's own steps. It is `createSoundscape` with those rules in it.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';

const sound = createWorldSound({ camera, groundAt, air: sky.env, player: visitor.player, homes });
sound.mute(false); // in the visitor's own click
sound.update(1 / 60); // each frame
```

**Gives back:** The soundscape, silent until `mute(false)`; `update(seconds)`, once a frame. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## Sound: wind, water, a crowd, footsteps, with no recordings

`createSoundscape` of `runtime/sound/soundscape.js` ([A world](world.md)). A world's sound, synthesised with the Web Audio API (nothing is loaded): an audio context made on the first unmute, a master gain whose mute fades, looping beds of filtered noise (wind, water, a crowd, talk, rain, a distant battle) whose levels the world sets, sounds placed in the world or somewhere round the listener, the listener carried with the camera, the walker's footfalls by stride, and the synthesised voices of `sound-voices.js`, `sound-impacts.js`, `sound-powers.js` and `sound-calls.js`.

```js
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ listenerAt: () => camera.position, listenerMatrix: () => camera.matrixWorld.elements });
sound.ready(); // false until the visitor first asks for sound
```

**Gives back:** The soundscape: `ctx`, `master`, `noise`, `beds`, `muted`, the methods below, and every voice.

**Made of:**

- `runtime/sound/sound-calls.js`: Synthesised calls of a place: gulls, songbirds, crows, a smith's hammer, a creaking hinge or mooring, crickets at night, a farm's cattle, sheep, dog and cock, an owl, frogs, an eagle and its wings, and a ship's timbers working.
- `runtime/sound/sound-impacts.js`: Synthesised voices of bodies and their gear: footfalls on each kind of ground, a hoof's strike, a splash, steel on steel or on a shield, a blade drawn and sheathed, a bow loosed alone or in a volley, and the rustle of clothes and harness.
- `runtime/sound/sound-powers.js`: Synthesised voices of what no smith made: the hum of a beam of fire, ice or darkness, the clap of one that bursts, and the two chords a film opens and closes with.
- `runtime/sound/sound-voices.js`: The building blocks of a soundscape's synthesised voices: a held tone, a sliding call, a snap of noise, a low thud and boom, and a drone with a band of noise under it.
- `runtime/sound/spatial-audio.js`: The pieces of sound in a world that do not depend on what is heard: a loop of noise to cut beds and voices from, a panner that places a sound in the world, and the listener carried with the camera.

## Talk where people meet, quiet rooms, the sound of a court, a bus line and fountains

`createLifeSounds` of `runtime/sound/life-sounds.js` ([Groups and places](place.md)). The voices of a place come from its people. A full hall sounds different from the same hall after supper. Out of doors one hears the jets of a basin and the buses passing.

```js
import { createLifeSounds } from 'roamwright/runtime/sound/life-sounds.js';
const life = createLifeSounds({ outdoors: [{ figures: [{ ax: 2, az: 1, ground: 0, out: 1, role: 'talk' }] }] });
life.mix({ listenerAt: () => ({ x: 0, y: 1.7, z: 1 }) }).talk; // gain for the bed of voices
```

**Gives back:** The mix for `createWorldSound`. Each tick plays passing sounds and returns the same record with new gains.

## The air rushing past somebody who falls

`rushOfAir` of `runtime/sound/sound-falls.js` ([Matter and motion](matter.md)). The sounds of a fall through the air, methods of a soundscape as those of sound-voices.js are: the air that rushes past a body, and the cry of somebody who falls awake. Both grow with the speed of the fall and stop short as it ends.

```js
import { rushOfAir } from 'roamwright/runtime/sound/sound-falls.js';

const gain = rushOfAir(22); // at twenty-two metres a second
```

## The noise of a city's streets: horns, a siren far off, cups at the tables

`streetSounds` of `runtime/sound/street-sounds.js` ([Groups and places](place.md)). What is heard in the streets of a large town of today, as rows for `createSoundPlaces`: horns out of the traffic, each from the car that sounds it, a siren that goes by behind the houses, cups at the tables outside.

```js
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
import { streetSounds } from 'roamwright/runtime/sound/street-sounds.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
  streets = { traffic: null }; // a `createStreetTraffic`, once it is there
const places = createSoundPlaces(streetSounds({ traffic: () => streets.traffic, heightAt: () => 0, sirens: [[90, 3, -30]], tables: [[4, 0.8, 9]] }));
places.play(sound, 18.5); // as `also` of `createWorldSound`
```

## The sound of a sword drawn, a bow loosed or a dress rustling in a film

`createScriptFoley` of `runtime/sound/foley-script.js` ([A world](world.md)). The sound of a scripted scene's steps as they fire: a blade drawn or sheathed, a bow loosed, the rustle of a sudden movement, a guard taken or a knee bent, a splash or a heavy fall where a burst is thrown. Each is played where it happens, through a soundscape (`createSoundscape`), and only while it can sound.

```js
import { createScriptFoley } from 'roamwright/runtime/sound/foley-script.js';

const play = createScriptFoley({ sound: { ready: false }, walkerOf: () => null, pointOf: () => null });
```

**Gives back:** Plays a step's sound as it fires.
