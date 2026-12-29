---
title: rendering/films
---

# rendering/films

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/films/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A film with people in it, told as data

`createFilmStage` of `rendering/films/film-stage.js` ([A world](world.md)). Films with people who act, from data alone: who is in one, where each stands, what they do and when. It dresses and raises the cast, makes the things they handle, performs every step of the script, films it (by the film's own camera, or by itself where it has none), and lets them be heard. Every part of it is an engine's own that can be had alone; this is all of them bound to one another.

```js
import { createFilmStage } from 'roamwright/rendering/films/film-stage.js';

const bread = {
  name: 'Bread',
  cast: { ann: { look: { garb: 'gown' }, p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } },
  steps: [[1, 'prop', 'loaf', 'hand', 'ann'], [2, 'act', 'ann', 'give', 'bob'], [3, 'prop', 'loaf', 'hand', 'bob']],
};
const stage = createFilmStage({ films: [bread], parent: worldGroup, camera, groundAt });
await stage.open(bread);
stage.update(1 / 60); // each frame: the film goes on, and its camera moves
```

**Gives back:** `playback.line` is what is said now, whose words shape the mouth of whoever speaks. `open` raises a film's cast and its things and sets its first second; `update` plays it on and answers whether it goes on; `close` puts everybody away and gives the hour back. **Ends:** `dispose()`.

## Dust, sparks, blood and smoke in a film, with nothing else set up

`createFilmEffects` of `rendering/films/film-effects.js` ([Wholes](whole.md)). All that a film throws into the air and leaves on the ground: bursts of dust, sparks, blood and fire, columns of smoke, the stains and prints they leave, and the shake of the camera, in one call over the engine's particles.

```js
import { createFilmEffects } from 'roamwright/rendering/films/film-effects.js';

const effects = createFilmEffects({ parent: scene, camera, groundAt });
effects.burst('sparks', 2, 1, 0, 20, 0.08, 4);
effects.sites.push({ type: 'smoke', x: 4, y: 0, z: 0, size: 1, rate: 6 }); // a column, for as long as it is there
effects.update(1 / 60); // each frame, after the camera stands
```

**Gives back:** `burst(kind, x, y, z, count, size, speed)`; `scar`, what a burst of a kind leaves on the ground there; `marks` (`createGroundMarks`); `sites`, the smokes and fires that go on; `shaken`, the record a shake of the camera is written into; `motes`, for `createFightEffects`.

## Sparks, blood and sound for the fights of a film

`createFightEffects` of `rendering/films/fight-effects.js` ([Parts](part.md)). What a fight throws up, shakes and sounds like: sparks off steel, blood and its stain, the swish of a miss, dust where a foot digs in, a shaft that lodges, and a beam of light that lands. It answers what the engine's fights, projectiles and beams ask of a world, so that one spread of each is the whole of the binding.

```js
import { createFightEffects } from 'roamwright/rendering/films/fight-effects.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: globalThis }),
  { blows, shafts, beams } = createFightEffects({ sound, burst: (kind, x, y, z, count) => console.log(count, kind) });
blows.onParry(0, 1.2, 0, { x: 0, y: 0, z: 0.5 }, 0, 1, false, false); // 18 white, 12 gold, and steel is heard
// a world's fights ask by themselves: createSceneCombat({ ...blows, ... }), createProjectilePool({ ...shafts, ... }), createEnergyBeams({ ...beams, ... })
```

**Gives back:** Options for `createSceneCombat`, `createProjectilePool` and `createEnergyBeams`.

## The state one film plays by, shared by all that play it

`createScenePlayback` of `rendering/films/scene-playback.js` ([A world](world.md)). What one film keeps while it plays: which one it is, where it is set, how far it has come, where its lens is and what the visitor goes back to. The director (`runtime/films/scene-director.js`), the performer, the stage and the shots all read and write this one record, so none of them needs another to know where the film stands.

```js
import { createScenePlayback } from 'roamwright/rendering/films/scene-playback.js';

const { playback, cues } = createScenePlayback();
playback.ev; // null: nothing plays
cues.nextIndex; // 0, the first step
```

**Gives back:** `cues`: the cursor over the film's steps. `playback`: `ev` (the film's record, null when none plays), `preparing`, `ready`, `paused`, `held` (its player holds the world still: paused, or seeking behind its curtain), `ending`, `replay`; `A` (where it is set, metres), `t` (seconds into it), `si` (its next step), `cap` (the caption showing, -1 for none), `spaceState` (the space's own state before a step raised another); `rig`, `p` and `l` (its camera, that one's place and what it looks at), `drawn` (metres it stands back on a narrow window, -1 before the first shot), `cut`, `blend`, `fromPos` and `fromQuat` (the visitor's own view, blended from), `back` (where they go back to) and `away` (who was sent off for it).

## Public, without an example yet

- `rendering/films/beam-styles.js`: How beams of power look: a few manners of writhing and burning, and the colours they come in.
- `rendering/films/cast-stage.js`: Three.js and GPU staging layer for a world's cast: placeholder groups, smooth-shaded shader warm-up, worker body ordering, lazy figure and near-body raising/dropping, and paced zero-drawRange GPU buffer uploads ahead of scene playback.
- `rendering/films/scene-beams.js`: Energy beam controller: manages cast-point gathering, arcing/writhing energy ribbons, rival counter-beams meeting mid-air between casters, impact splashes, defensive wards, bloom boost, and optional short-shot delegation to physical projectiles.
- `rendering/films/scene-flash.js`: Scene flash controller: short-lived exposure pulse, glare/bloom boost, and optional world-space point-light spill for scripted impacts, lightning, or sudden shadow dips.
- `rendering/films/scene-lights.js`: Scene stage-light rig creation (cool night fill/key spot, rim spot, warm fire bounce point light — created once before shader compilation and dimmed to zero when unused) and nearest practical flame selection for filmed scenes.
- `rendering/films/scene-projectiles.js`: Pre-allocated instanced ballistic projectile pool for arrows, crossbow quarrels, and thrown knives: arcs under gravity and wind, emits flight glints, shudders on impact, and remains lodged in moving actors, shields, or ground with zero playback allocations.
- `rendering/films/scene-props.js`: Scene prop registry and kinematics: lazy construction and pre-warming by name, show/hide/move/spin, single- and two-handed actor grips, vessel palm orientation, timed contact handoffs, catch and tumbling ballistic throws, tied multi-actor props, and camera sightline occlusion checks.
  - `rendering/films/drink-in-hand.js`: How something to drink from is held (scene-props.js): a cup level in the hand that carries it, a vessel turned to the mouth.
  - `rendering/films/prop-carriers.js`: Props that carry others (a deck, a cart bed): each is advanced along its timed move ahead of its passengers, before the actors' hands are posed and the ordinary props follow them.
  - `rendering/films/prop-record.js`: What a scene keeps of one of its props (scene-props.js): where it is held, how it moves, and what its maker said of it.
  - `rendering/films/prop-tops.js`: The tops of a scene's own furniture: a table, a crate, a boat or a cart shown as a prop tells its place of its boards and of its sides while it stands there or carries people, wherever it goes, so that they keep clear of it as they do of what is built there (geometry/props/furniture-tops.js).
  - `rendering/films/scene-prop-removal.js`: Takes away what people hold, wear or sit at when a scene or a place ends.
