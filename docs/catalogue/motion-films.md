---
title: motion/films
---

# motion/films

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/films/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cast whose people have homes: on the ground, in a room, or aboard what moves

`actorNameSeed` of `motion/films/cast-actors.js` ([Wholes](whole.md)). Pure cast actor records, deterministic name seeding, home placement (ground anchors, interior spaces, moving reference frames and orbits), and scene-state transitions. Free of Three.js so workers and Node tests can evaluate actor placement directly.

```js
import { actorNameSeed, homesOf, placeCastActor } from 'roamwright/motion/films/cast-actors.js';

const homes = homesOf({ home: [{ at: 'mill' }, { in: 'cellar', d: [1, 0] }] }); // two: whoever has more than one is met at each
const mira = { home: homes[0], x: 0, z: 0, yaw: 0 };
placeCastActor(mira, 4, 9, Math.PI);
console.log(mira.x, mira.z, actorNameSeed('mira')); // 4 9, and the number her looks are drawn from, the same each time
```

**Gives back:** Unsigned 32-bit integer seed.

## A script's steps carried out: walk there, take the cup, turn round, say this

`createScenePerformer` of `motion/films/scene-performer.js` ([A world](world.md)). Performs a scene's script: each step `[seconds, verb, ...]` told to the figures, their hands and horses, the props, the air and the effects that carry it out. A world passes what it has of each, and adds verbs of its own.

```js
import { createScenePerformer } from 'roamwright/motion/films/scene-performer.js';

const shown = [],
  coverage = { coverArrival() {}, coverCue() {}, coverPose() {}, coverQuiet() {} };
const performer = createScenePerformer({
  ...{ playback: { t: 0, A: { x: 0, y: 0, z: 0 } }, actors: {}, figures: {}, coverage, combat: {}, effects: {}, air: {}, crowds: {} },
  ...{ points: { height: y => y }, props: { show: name => shown.push(name) }, getSpace: () => ({ id: 'world' }) },
});
```

**Gives back:** `runStep` performs one step; `clearColumns` puts out the columns of smoke and fire the scene raised; `verbs` and `propVerbs` name every verb it knows, the world's own among them, and all that can be done with a prop.

## A visitor who is handed to a film and set down again after it

`createFilmVisitor` of `motion/films/film-visitor.js` ([A world](world.md)). The visitor of a world that shows films: what the director asks of them (`runtime/films/scene-director.js`, its `visitor`). They let go of what they hold down as a film begins, are remembered where they stood, set down there again or beside the film's place after it, and have their own view back.

```js
import { createFilmVisitor } from 'roamwright/motion/films/film-visitor.js';

const player = { x: 4, y: 1.7, z: 9, yaw: 0, pitch: 0 },
  guest = createFilmVisitor({ camera, player, space: () => ({ id: 'yard' }) });
const before = guest.whereabouts();
player.x = 90;
guest.goBack(before);
player.x; // 4
```

**Gives back:** `eye`, `view`, `halt`, `whereabouts`, `goBack`, `standBy`, `gaze`, `takeOver`.

## Everything back in its place after a film

`rememberPlace` of `motion/films/scene-stage.js` ([A world](world.md)). A scene's stage: what its first second sets (its cast where the script puts them, its air, its clock and first steps) and what its end clears (everything its steps changed in the world). The director begins and ends scenes with them; the scene player's seek rewinds with both, so a scene taken back to its start stands as it stood when it began.

```js
import * as THREE from 'three';
import { rememberPlace } from 'roamwright/motion/films/scene-stage.js';

const lamp = new THREE.Mesh(geometry, material);
const putBack = rememberPlace(lamp);
lamp.position.set(4, 0, 0); // a scene moves it
putBack();
```

**Gives back:** Puts it back, turned as it was.

## Named people, each with a home, who are at hand in every scene

`createCastManager` of `motion/films/cast-manager.js` ([A world](world.md)). Cast manager for a procedural world: enlists actors and multi-home echoes, manages home placement across ground anchors, interior spaces and moving frames, coordinates worker prefetching and LOD switching, emits contact shadows, and drives the per-frame actor loop.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createCastManager } from 'roamwright/motion/films/cast-manager.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const cast = createCastManager({ camera, getElapsed: () => seconds, resolvePlace: () => ({ x: 0, z: 0 }), hash: createHash(3), motion: createFigurePose({ ground: groundAt }) });
cast.buildActors({ keeper: { look: { h: 1 }, home: { at: 'fountain', d: [2, 0] } } });
const { keeper } = cast.actors;
```

**Made of:**

- `motion/films/cast-shade.js`: The soft shade on the ground under one of a film's cast: beneath the feet, along a body that lies, under a horse and its rider.

## The sound and the dust of a film's people without placing any

`createSceneFoley` of `motion/films/scene-foley.js` ([A world](world.md)). All that is heard and thrown up under the people of a film: their footfalls and hooves, the scuff of a lunge, the air past one who falls and the ground that meets them, the sound of each step of the script, and a battle a long way off. Made of `createStrideFoley`, `createScriptFoley` and `createSurfaceClassifier` (`runtime/sound/`), which can each be had alone.

```js
import { createSceneFoley } from 'roamwright/motion/films/scene-foley.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: globalThis }),
  foley = createSceneFoley({ sound, actors: { smith: actor }, groundAt, listenerAt: () => camera.position, underfoot: { isSand: () => true } });
foley.step([0, 'act', 'smith', 'draw'], { x: 0, y: 0, z: 0 }); // the blade is heard
foley.update(1 / 60, { cast: { smith: {} } }); // each frame: the steps of a film's cast
```

**Gives back:** `step`: a step of the script, as it fires. `scuff(x, y, z, hard?)`: a foot planted hard. `bodyFalls(x, y, z)`: what the ground throws up under a body. `leaves(actor, fall)` and `lands(actor, landing)` as the performer's `onLeft` and `onLanded` tell them. `update` follows the cast of the film that plays, a new one's from its first frame. `hostClash(x, y, z, 0..1)` and `hostVolley(x, y, z)`: two hosts far off. `clear` as it ends.

## Public, without an example yet

- `motion/films/cast-pose-spare.js`: Spares the posing of a cast's actors that the camera does not see: one wholly outside the view is posed one frame in several, and given at once the time of the frames it was not posed, so it moves as far as if it had been posed each frame.
- `motion/films/cast-rewind.js`: Puts the players of a scene back as they were when it began, for a scene that is started again or wound back.
- `motion/films/cast-stage-headless.js`: The stage a cast manager plays on when none is given: actors are enlisted, placed and posed with no scene objects and no bodies built (a Node test, a tool that walks a cast without drawing it).
- `motion/films/gaze-forecast.js`: Whom each of a scripted scene's cast will look at, for scene-forecast.js: the script's own word, or whoever did something last, as the cast's gaze has it (figure-gaze.js).
- `motion/films/ground-forecast.js`: Where the trunk of somebody is who gets up from the ground or lies down on it, for what has to know it without posing them: a scene's forecast.
- `motion/films/scene-forecast.js`: Where a scripted scene's cast will be: the script is walked through once, ahead of the picture, by stand-ins that hold no bodies.
  - `motion/films/prop-forecast.js`: Where a scripted scene's props will be: `tell` is told each `prop` step as it falls due and keeps what becomes of the prop as legs in time order: it stands or is sent somewhere, somebody holds or wears it, it flies, it is gone.
  - `motion/films/saddle-forecast.js`: What a scene's script has a horse do, as far as it moves the rider, for scene-forecast.js: a horse that bolts takes them along, one that founders or throws them leaves them on the ground beside it, whoever gets down stands to its left, and whoever mounts walks up to it first.
  - `motion/films/scene-stand-in.js`: The stand-ins scene-forecast.js walks a scene through with, in place of its cast: numbers with the fields the locomotion, the fights and the spacing read of an actor, and a log of what each is doing.
  - `motion/films/sway-forecast.js`: How far what somebody does moves their trunk and arms off the pose they are in: an act (a bow, a reach down, a start back) or a blow, for scene-forecast.js and whoever lays it over a body's shape (pose-shapes.js).
