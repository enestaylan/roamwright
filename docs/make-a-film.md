---
title: Make a film
---

# Make a film

A film is a small play in your world: people who come and go, speak, hand one another things, ride, fight and fall, and a camera that watches them. You write it as data: who is in it, what each of them does and at which second. The engine dresses the people, makes what they hold, walks them round what stands in their way, chooses the pictures and lets it be heard.

This page makes one film from nothing, and then lists everything that a film can have somebody do. The world is the valley of [Make a world](make-a-world.md). The [scenes example](https://enestaylan.github.io/roamwright/examples/scenes.html) shows duels, camera cuts and a staged rain at work.

## 1. A film of two people

```js
import { createWorld } from 'roamwright';
import * as place from './place.js';

const jug = {
  name: 'The jug',
  x: -27, // where in the world it plays: every place below is so many metres east and south of here
  z: 2,
  cast: {
    livia: { look: { garb: 'gown', c1: 0x7a3b2e, hairStyle: 'long' }, p: [-1, 0], face: [6, 0] },
    marcus: { look: { garb: 'tunic', c1: 0x3f5a4a, beard: 1 }, p: [6, 0], face: [-1, 0] },
  },
  steps: [
    [0, 'prop', 'jug', 'hand', 'livia'],
    [1, 'move', 'marcus', 0.4, 0, 4],
    [5.5, 'act', 'livia', 'give', 'marcus'],
    [6.2, 'prop', 'jug', 'hand', 'marcus'],
    [8, 'act', 'marcus', 'bow'],
    [9, 'mood', 'livia', 'smile'],
  ],
  lines: [
    [2, 5, 'Livia, is that the last of the oil?'],
    [5.5, 8, 'The last. Take it, before I think better of it.'],
  ],
};

const world = await createWorld({ ...place, films: [jug] });
```

That is the whole of it. Press `/` and look for the jug, or call `world.films.play('The jug')`: the page draws a curtain, raises the two of them, plays the film and gives the camera back to whoever was walking there. It ends three seconds after the last thing that is told of it, or at its `length`, and Escape leaves it sooner.

There is no camera in it: the engine finds one (part 4).

## 2. Who is in it

`cast` names each of them. `p` is where they stand as the film opens, and all else can be left out:

| Field           | What it says                                                                                                                                                                                                                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `look`          | What they are like, in the words of `createPerson`: `garb` (`tunic`, `leather`, `armor`, `robe`, `gown`, or [one of yours](garments.md)), `c1` and `c2` for its colours, `skin`, `hair`, `hairStyle`, `beard`, `age`, `build`, `size`, `fem`, `people` ([a people of yours](make-a-new-people.md)) and `item`, the tool or weapon they carry |
| `look.horse`    | The colour of the horse they sit on; `saddle` is that of its cloth, `bareback: true` leaves the saddle out                                                                                                                                                                                                                                   |
| `look.kind`     | A creature instead of a person: `{ kind: 'hound' }`, one of the engine's or [one of yours](make-a-new-creature.md)                                                                                                                                                                                                                           |
| `p`             | `[east, south]`, in metres from the film's place                                                                                                                                                                                                                                                                                             |
| `face`          | `[east, south]` of what they look towards; or `yaw`, in radians                                                                                                                                                                                                                                                                              |
| `y`             | How high they stand, if not on the ground there                                                                                                                                                                                                                                                                                              |
| `pose`, `seat`  | How they are as it opens (`'sit'`, `'kneel'`, `'lie'` ...), and what they sit on: how high it is, or `{ y: 0.45, table: 0.75 }` for a seat at a table                                                                                                                                                                                        |
| `mood`          | What is in their face                                                                                                                                                                                                                                                                                                                        |
| `walks`, `lame` | Their gait, and the leg it spares                                                                                                                                                                                                                                                                                                            |
| `hide`          | `true` for somebody who comes later: a `show` brings them in                                                                                                                                                                                                                                                                                 |
| `afoot`         | `true` for a rider who stands beside the horse                                                                                                                                                                                                                                                                                               |
| `couple`        | `['whom', how, seconds]`: carried, led or held from the start (see `couple` below)                                                                                                                                                                                                                                                           |

Somebody told once is the same person in every film of the world: another film gives them a `p` and no `look`.

## 3. What they do

`steps` are rows in the order of time: the second, the verb, who, and what else the verb takes. Heights are metres over the film's place, or `'ground'` for the ground there. Where a point is asked for, it is a name of the cast, or `[east, height, south]`. Each example below is the `steps` of a film with Livia, Marcus and Galla, who rides.

### They walk, stand and look

```js
const steps = [
  [0, 'gait', 'marcus', 'weary'], // how they walk from here on
  [0, 'move', 'marcus', 3, 1, 4], // to 3 east and 1 south, in 4 seconds; slow is a walk, fast is a run
  [4, 'face', 'marcus', 0, 0], // turns towards a place
  [5, 'back', 'marcus', 4, 1, 1.5], // the same as move, but they walk backwards
  [7, 'look', 'livia', 'marcus'], // the eyes follow somebody, or a point; with nothing they look about again
  [8, 'mood', 'livia', 'fear'],
  [9, 'pose', 'livia', 'kneel'], // and stays so until the next pose
  [10, 'pose', 'marcus', 'sit', 0.45], // on a seat so high
  [11, 'hide', 'marcus'], // is gone,
  [12, 'place', 'marcus', -4, 0, 'ground', 0, 0], // is set down elsewhere, facing the middle,
  [12, 'show', 'marcus'], // and is there again
];
```

The gaits are `plain`, `march`, `measured`, `stately`, `commanding`, `loping`, `weary`, `limping`, `stiffLegged`, `wounded` and `aged`; `null` gives them their own again. The moods are `calm`, `smile`, `joy`, `wry`, `wonder`, `focus`, `grim`, `anger`, `fear`, `sad`, `grief`, `pain`, `tired`, `slack`, `scream` and `dozing`. The poses:

| What for      | Poses                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| On their feet | `idle`, `talk`, `point`, `reach`, `carry`, `fold`, `read`, `write`, `warm`, `cast`, `embrace`, `restrain`, `search`, `stoop`, `lean`, `cower`, `prowl` |
| With a weapon | `guard`, `strike`, `aim`, `shoot`                                                                                                                      |
| Low           | `kneel`, `crouch`, `rest`, `crawl`, `slump`, `wounded`, `prone`, `lie`, `dead`                                                                         |
| On a seat     | `sit`, `sittalk`, `perch`                                                                                                                              |
| Elsewhere     | `climb`, `swim`, `fly`, `suspended`, `bound`, `crucified`                                                                                              |

`walk` they take by themselves.

Bursts that go on, by turns at many places (`burstSteps`) or all along a front that comes on (`frontSteps`), are written for you by
`runtime/films/burst-steps.js`. A film along a hall or a shore that lies aslant takes its marks from `runtime/films/turned-marks.js`, and
people who share a race, a faction or a book their entries of the cast from `personOf` of `runtime/films/cast-rows.js`.

Many steps of one walk are written for you by `runtime/films/script-ways.js`; spread them into the script.

```js
import { fileSteps, guardSteps, partySteps, walkEnds, walkSteps } from 'roamwright/runtime/films/script-ways.js';

const errand = walkSteps(2, 'marcus', [[0, 0], [4, 0], [4, 6]], { pace: 1.3, rests: [1, 0] }); // he stands a second at the corner
const script = [
  ...errand,
  [walkEnds(errand) + 0.5, 'say', 'marcus', 'Here it is.'],
  ...fileSteps(0, 'galla', [[0, 0], [20, 0], [20, 30]], [4, 38], { side: 1 }), // her stretch of a road that others share
  ...partySteps(12, [[0, 0], [0, 9]], 1.2, { marcus: [0, 0], galla: [1.4, 0.8] }), // metres behind the first, and to the right
  ...guardSteps(['anna', 'livia'], [[2, 2], [-2, 2]], 5, 40), // one after another shifts their feet
];
```

### They do something once

```js
const steps = [
  [1, 'act', 'livia', 'beckon'],
  [3, 'act', 'marcus', 'take', 'livia'], // done to somebody: they step up to her, and she answers it
];
```

| What for             | Acts                                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| To one another       | `bow`, `nod`, `shake`, `shrug`, `beckon`, `halt`, `behold`, `cheer`, `give`, `take`, `drink`, `raise`, `handsOnHips`, `coverEars`, `wipe` |
| With what lies there | `pickUp`, `putDown`, `letFall`, `lift`, `setDown`, `reachDown`, `pullCord`, `patBelly`, `castOffCloak`                                    |
| With a weapon        | `draw`, `drawHalf`, `drawBack`, `drawSlung`, `sheathe`, `sheatheBack`, `sheatheSlung`, `loose`, `looseBow`, `throw`                       |
| Blows                | `push`, `punch`, `backhand`, `leftPalm`, `kick`, `shieldDrive`, `seize`                                                                   |
| What is done to them | `recoil`, `flinch`, `struck`, `seized`, `stumble`                                                                                         |
| With the whole body  | `leap`, `vault`, `riseInStirrups`, `stay`                                                                                                 |

`halt` holds an open palm out to somebody: no nearer. `haltAct({ high, seconds, left, up })` (`motion/people/define-act.js`) makes another of it, held over the head to a column.

One who holds a knife and does `throw` to somebody throws the knife, and it lodges there.

### They handle things

A thing is any name of [Make a thing](make-a-thing.md): `jug`, `loaf`, `lantern`, `crate`. `things` changes it, or tells another by a name of your own; a function there makes whatever object you like. A hand goes round a thing where it is narrow enough, and a large one is carried in both arms.

```js
const steps = [
    [0, 'prop', 'board', 'show', 2, 0, 1, 0.4], // stands at 2 east, on the ground, 1 south, turned by 0.4
    [0, 'prop', 'cup', 'show', 2, 0.76, 1], // and the cup on it
    [1, 'prop', 'cup', 'hand', 'livia'], // is taken up in her right hand,
    [3, 'prop', 'cup', 'lay', 2.3, 0.76, 1, 0, 0.6], // and is laid down again, over 0.6 seconds
    [4, 'prop', 'ball', 'hand', 'marcus'],
    [5, 'prop', 'ball', 'throw', 'livia', 0.8], // is thrown, and she catches it; at a point, it falls there
    [6, 'prop', 'ball', 'roll', 3, 2, 1.5],
    [7, 'prop', 'crate', 'show', 0, 0, 3],
    [7, 'prop', 'crate', 'to', 4, 0, 3, 3], // goes somewhere, in 3 seconds
    [8, 'prop', 'basket', 'wear', 'marcus', 'head'], // goes with a joint of theirs
    [9, 'prop', 'cord', 'tie', 'livia', 'marcus'], // a rope from one to the other, or to a point
    [10, 'prop', 'ball', 'leave'], // lies where it is, whoever goes
    [11, 'prop', 'cup', 'hide'],
  ],
  things = {
    board: { thing: 'trestleTable', wide: 1.6 },
    ball: { thing: 'apple', rolls: true }, // its middle is then where you say it is
    basket: { worn: [0, 0.2, 0] }, // metres from that joint: it sits on the crown of his head
    cord: () => createTiedRope(),
  };
```

### They carry and hold one another

```js
const steps = [
  [1, 'couple', 'marcus', 'livia', 'cradle', 0.8], // she takes him up,
  [4, 'setdown', 'marcus', 2, 0, 1, 0, 1, 1], // and sets him down
  [5, 'uncouple', 'marcus'],
  [6, 'grip', 'livia', 0.4, 1, 0.6, 0.5], // both her hands close on a point: a rail, a sword in the ground
  [8, 'grip', 'livia'], // and let go
  [9, 'take', 'livia', 'marcus'], // what he carries is taken from him,
  [10, 'arm', 'marcus'], // and he has it again
];
```

How one goes with another: `carry`, `jaw`, `shoulderCarry`, `cradle`, `acrossBack`, `rideBack`, `pillion` (behind a rider), `drag`, `ankleDrag`, `armDrag`, `wristsDrag`, `travois`, `holdBack`, `holdWrists`, `hoist`, `climbArm`.

#### Jaw holds and release

Give the carrier’s built figure a `carrySocket` on its jaw and the subject a `carryPoint` where it is held. The `jaw` coupling keeps those points together after both figures pose. The subject stays awake and keeps its initial heading relative to the carrier. A limbed subject uses its hanging pose.

```js
const steps = [
  [12, 'couple', 'prey', 'carrier', 'jaw', 0.2],
  [16, 'uncouple', 'prey'],
  [16, 'move', 'prey', 5, 3, 0.6, ['ground', 0.02], 'ride'],
];
```

The last `couple` parameter is the time to close the hold in seconds. On release the subject keeps its last body transform. An immediate `ride` continues from the hold’s velocity and eases to the landing mark.

### They ride

Whoever has a `horse` in their `look` sits on it, and a `move` takes the two of them.

```js
const steps = [
  [0, 'move', 'galla', 4, 2, 3],
  [3.5, 'dismount', 'galla'],
  [6, 'horse', 'galla', 'lead', { leader: 'livia' }], // Livia has the rein
  [8, 'horse', 'galla', 'hold'],
  [9, 'mount', 'galla'],
  [12, 'horse', 'galla', 'rear'],
];
```

A horse can `rear`, `buck`, `toss`, `stamp`, `shy`, `bolt` (`{ to: [20, 0] }`), `founder`, `throw` its rider, and be led (`lead`, `hold`).

### They fight, and fall

```js
const steps = [
  [0, 'attack', 'marcus', 'livia', 'parry'], // one blow, and how it ends: parry, dodge, hit or kill
  [2, 'spring', 'marcus', 'livia', 'dodge'], // the same
  [4, 'duel', 'marcus', 'livia', 6, 'hit'], // blow after blow for 6 seconds
  [11, 'shoot', 'arrow', 'marcus', 'livia'], // or a quarrel, or a knife; it lodges in whom it meets, or in their shield
  [12, 'fall', 'livia', 'struck', { from: 'marcus' }], // a body falls by its own weight
];
```

A fall begins as a `push`, a `step`, a `faint`, a `slip` (they hang by the hands first), from the `saddle`, as they `crumble`, are `struck`, `thrown` or `dropped`, or as a `leap`; it goes `to` a place or some `way`, or away `from` somebody, down to `y` or into `water`, and `outcome` is the pose they are left in.

### Fire, dust and powers

```js
const steps = [
  [0, 'column', 'smoke', [8, 0, -6], 1.2, 5], // for the rest of the film; 'fire' or 'mist' too
  [1, 'burst', 'dust', [2, 0, 1], 30, 1], // thrown up at a point, so much of it, so large
  [2, 'beam', 'gold', 'livia', [6, 2, 0], 1.5], // from somebody to a point, for so long
  [3, 'blade', 'marcus', 'fire', 4], // the blade in his hand burns
  [4, 'flash', 'white', 0.3],
  [4, 'shake', 0.6, 1], // the ground shakes: how hard, how long
  [5, 'wash', 'marcus'], // and the rain has rinsed him
  [6, 'warp', 'livia', 0.5], // a power wrenches her out of her shape; 0 lets her go
];
```

Bursts are of `blood`, `dust`, `ash`, `stoneDust`, `mud`, `smoke`, `darkSmoke`, `spray`, `vapour`, `flies`, `fire`, `darkFire`, or of light: `white`, `gold`, `ice`, `green`, `violet`, `teal`, `earth`. Beams are `fire`, `ice`, `dark`, `violet`, `gold`, `shadow`, `earth` and `white`. A large burst leaves its mark on the ground and on those who stand by.

### The day, the weather and the crowd

A film says what it opens with: `hour`, `rain`, `overcast` and `dust` (each 0 to 1), and `calm: true`, when no leaf moves. Its steps change that:

```js
const steps = [
  [0, 'hour', 21], // it grows dark; with `true` after it, it is night at once
  [1, 'overcast', 0.8],
  [2, 'rain', 0.6, 4], // comes on in 4 seconds
  [3, 'air', 0.3], // dust in the air
  [4, 'alarm', [0, 0], 30], // the people of the place run from there,
  [5, 'part', [0, 0], [20, 0], { half: 2 }], // or make way along a line
];
```

The visitor's own hour and weather come back with the visitor.

### For a place that has more to it

`state` has the place raise another of its own states (`[3, 'state', 'burnt']`), `anchor` moves the film to another place, `cue` tells whatever you move yourself, and `deck` is a `move` on something that carries the film, a ship or a wagon. They reach what you give the film's stage (part 6).

## 4. The camera

**None.** The engine stands far enough back to have all of them in the picture, before the most of their faces, where no wall is in between, nobody hides another and nobody walks into it. It drifts a little round them. When somebody speaks, does something or comes to blows, it cuts in: to a face, over a shoulder, to the pair of them. Then it is back.

**Your own** is rows of `[second, x, y, z, lookX, lookY, lookZ]`, in metres from the film's place. Between two rows it glides.

```js
const camera = [
  [0, -9, 2.4, 7, 0, 1.3, 0], // from here, towards there
  [5, -4, 1.7, 5, 0, 1.4, 0],
  [5, 3, 1.6, -3, 0, 1.5, 0, 1], // a cut: the eighth number is 1
  [11, 2.2, 1.6, -2.4, 0, 1.5, 0, 0, 28], // and the ninth is the lens, in degrees: a closer one
];
```

The closer shots cut in to it as before. `coverage: false` leaves them out for a whole film, and a step keeps the picture on your camera for a while:

```js
const steps = [
  [2, 'master', 5], // no closer shot for 5 seconds
  [8, 'fade', 1, 2, 1], // to black in 1 second, 2 seconds of black, and back in 1
];
```

What walks into the picture, a wall, a post, somebody's back, is seen beforehand, and the camera steps aside.

## 5. Words and sound

`lines` say what is read below the picture: from which second to which, and the words. Whoever has the `talk` pose shapes them with the mouth meanwhile:

```js
const steps = [
    [1, 'pose', 'marcus', 'talk'],
    [4, 'pose', 'marcus', 'idle'],
  ],
  lines = [[1, 4, 'There is a storm behind the hill.']];
```

Nothing need be done for the sound. Each foot is heard on what it treads, a blade on a blade, an arrow, a body that falls, hooves, a burst and a beam. The world's own `sound` carries them, and they are silent with it.

## 6. More than the data can say

A film's stage takes what you give it as `films: { films, stage }`. With the film of part 1:

```js
const world = await createWorld({
  ...place,
  films: {
    films: [{ ...jug, steps: [...jug.steps, [10, 'ring', 'livia', 3], [11, 'cue', 'mill', 'stop']] }],
    stage: {
      underfoot: { isStone: (x, z) => Math.abs(z) < 3 }, // the street is heard as stone
      performer: {
        verbs: { ring: ([, , who, times]) => console.log(who, 'rings', times) }, // a verb of your own
        onCue: ([, , what, how]) => console.log(what, how),
      },
    },
  },
});
```

A row that is wrong is told as the world is made, in one line, with what is allowed there: `createFilmStage: the film "The jug", step 2 ([5.5,"act","livia","giv","marcus"]): there is no act "giv" (did you mean "give"?), only: ...`

## 7. Without a page

`createWorld` is not needed for it. {@link rendering/films/film-stage!createFilmStage | createFilmStage} plays films in any scene of Three.js, and each of its parts can be had alone: the verbs ({@link motion/films/scene-performer!createScenePerformer | createScenePerformer}), the camera ({@link rendering/camera/scene-shots!createSceneShots | createSceneShots}, {@link rendering/camera/scene-coverage!createSceneCoverage | createSceneCoverage}), the blows, the things, the sounds ({@link motion/films/scene-foley!createSceneFoley | createSceneFoley}).

```js
import { createFilmStage } from 'roamwright/rendering/films/film-stage.js';

const stage = createFilmStage({ films: [jug], parent: scene, camera, groundAt });
await stage.open(jug);
stage.update(1 / 60); // each frame, until it answers false
stage.close();
```
