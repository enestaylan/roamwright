---
title: rendering/camera
---

# rendering/camera

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/camera/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A camera for a film that says none

`openMaster` of `rendering/camera/open-master.js` ([Parts](part.md)). The camera of a film that tells none: it stands back far enough to have the whole cast in the picture, before the most of their faces, and drifts a little. The closer shots (`createSceneCoverage`) then cut in to whoever does something.

```js
import { openMaster } from 'roamwright/rendering/camera/open-master.js';

openMaster({ ann: { p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } }, 12);
// two rows of a film's camera: [second, x, y, z, lookX, lookY, lookZ]
```

**Gives back:** Two rows of a camera, metres from the film's place.

## A camera that finds its own clear close-ups of the people who speak

`createSceneCoverage` of `rendering/camera/scene-coverage.js` ([A world](world.md)). Automatic scene camera coverage: live head-crown height, clear lens bounds and sightlines, and clean close, over-the-shoulder, two-shot or full-body cuts on the 180-degree axis, with headroom, bystander, glare and reveal-hold rules.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSceneCoverage } from 'roamwright/rendering/camera/scene-coverage.js';

const coverage = createSceneCoverage({ camera, actorList: [], getSpace: () => ({ id: 'world', ground: groundAt }) });
const isBlocked = coverage.lensBlocked(0, 1.7, 4); // by the ground, a wall or somebody
```

**Gives back:** Coverage controller exposing `actorHeadTop`, `lensBlocked`, `clearSight`, `crowded`, `clearCoverage`, `coverCue`, `coverPose`, `coverQuiet`, `coverArrival`, and `coverShot`. **Shown by:** [scenes.js](../../examples/scenes.js).

## A camera that flies along points I wrote down, and shakes at a blow

`createCameraImpulse` of `rendering/camera/camera-track.js` ([A world](world.md)). A film's camera: where it is and what it looks at at each moment of a scene, from keys written by hand, and the shake a blow or a gallop gives it.

```js
import { createCameraImpulse } from 'roamwright/rendering/camera/camera-track.js';

const shake = createCameraImpulse();
shake.trigger(0.8, 6); // a blow six metres off
```

**Gives back:** `trigger(strength, distanceMeters)` for a blow, `setTremor(level)` for a steady shake from 0 to 1, `apply(dt, position, aim)` each frame, which moves both in place, and `clear()`.

## A camera turned round one thing with the mouse, a finger or the arrow keys

`bindKeyboardOrbit` of `rendering/camera/orbit-camera.js` ([A world](world.md)). Reusable orbit and showcase camera controller with ground clearance clamping, adaptive portrait field of view, keyboard orbit/zoom bindings, and named viewpoint switching.

```js
import * as THREE from 'three';
import { bindKeyboardOrbit } from 'roamwright/rendering/camera/orbit-camera.js';

const release = bindKeyboardOrbit({ canvas, camera, controls: { target: new THREE.Vector3(), update() {} } });
```

**Gives back:** Cleanup function removing the `keydown` listener.

## A film's camera that follows the shots I wrote for a scene

`createSceneShots` of `rendering/camera/scene-shots.js` ([A world](world.md)). Scene camera driver and shot helpers: samples scripted tracks (including actor-carried `camOn` origins), protects headroom on tight master lenses, computes continuous gallop ground tremor, applies narrow-screen pullback, drives stage lights, depth-of-field, shadow focus, and cut events.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSceneShots } from 'roamwright/rendering/camera/scene-shots.js';

const shots = createSceneShots({ camera, getSpace: () => ({ id: 'world', ground: groundAt }) });
const film = { A: { x: 0, y: 0, z: 0 }, t: 0, p: new THREE.Vector3(), l: new THREE.Vector3(), rig: camera.clone(), blend: 1 };
shots.shoot(film, { cam: [[0, 0, 4, 1.7, 0, 0, 1.5]] }, 0); // from second 0: where it stands from the scene's middle, and what it looks at
```

**Gives back:** `overcast(share)` greys the stage's moonlight as cloud covers it, from 0 to 1. **Shown by:** [scenes.js](../../examples/scenes.js).

## A film's camera that moves aside before somebody is hidden from it

`createShotSight` of `rendering/camera/shot-sight.js` ([A world](world.md)). The film camera that steps aside: when something stands between the camera of a scripted shot and those it is about, the shot is moved a little before it begins, and keeps to that all through it. What would be in the way is foretold from the script (shot-sight-moments.js) and the set as it stands when the film opens (shot-sight-set.js), so the move is the same each time the film is played or sought; the work is done behind the curtain and, a little a frame, during the shots before. A shot that is clear stays exactly as it is written, and so does one the script marks as meant (camera-track.js's `isFramedCameraRow`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createShotSight } from 'roamwright/rendering/camera/shot-sight.js';

const sight = createShotSight({ scene, camera, getSpace: () => ({ id: 'world', ground: groundAt }), collide: () => false });
```

**Gives back:** `adjust` moves the lens of the shot now playing and says whether it did; `lookAhead` only works on the shots to come; `settled` says whether every shot that begins before a second of the film has its plan, which a curtain can wait for; `settle` makes all that are still to be made at once, for a tool that does not play the film in its own time; `summary` tells what became of each shot of the film; `foretold` what its forecast has at a second, the camera moved as planned, and whom it counts as what the shot is about (`counted`) and who hides whom then (`hides`), for a tool that holds it against what is really there.

**Made of:**

- `rendering/camera/shot-sight-moments.js`: A scripted film's shots as they will be, moment by moment, for shot-sight-solver.js: where the camera of each shot stands and looks, who stands where and in what pose (motion/films/scene-forecast.js), and what of the set is near.
- `rendering/camera/shot-sight-props.js`: Where a scripted film's props will be, hand, back and flight included, for shot-sight-moments.js: a prop's legs (motion/films/prop-forecast.js) read against the bodies foretold for the same second, by the same rules as scene-props.js puts the real ones where they are.
- `rendering/camera/shot-sight-set.js`: The set as a line of sight meets it: the meshes that stand near a film's shots, as shot-sight-lines.js asks them.

## A film's camera that sways a little and never dips into the ground

`swayMaster` of `rendering/camera/master-framing.js` ([A world](world.md)). How a scripted shot is framed beyond its keys: the slow sway of the one who holds the camera, the lens a key does not name, the heights lens and aim keep over the ground, and room over a head seen close. The live shots (scene-shots.js) and their forecast (shot-sight-moments.js) both go by these, so what is foretold is what is seen. Metres, degrees and seconds.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { keepOverGround, swayMaster } from 'roamwright/rendering/camera/master-framing.js';

const lens = { x: 0, y: 0.2, z: 6 },
  aim = { x: 0, y: 1.4, z: 0 };
swayMaster(lens, seconds);
keepOverGround(lens, aim, { lens: 1.45, aim: 0.9 }, groundAt);
```

## A shot of a film that finds a clear view by itself when a wall stands in it

`solveShotSight` of `rendering/camera/shot-sight-solver.js` ([A world](world.md)). How a film's shot steps aside when something stands between its camera and those it is about: the shot is judged as it is written over all its length; if somebody it is about is hidden, the smallest move that frees them is sought (round the one it looks at, up or down, nearer) and held for the whole shot. A clear shot is left exactly as it is.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { solveShotSight } from 'roamwright/rendering/camera/shot-sight-solver.js';

const moment = { fov: 40, aspect: 16 / 9, eye: [0, 1.6, 5], aim: [0, 1.5, 0], heads: [], obstacles: [], lines: [] };
const plan = solveShotSight({ moments: [0, 0.25, 0.5].map(t => ({ t, ...moment })), step: 0.25, groundAt, lensFloor: 0.4 });
const isFree = plan.status === 'clear'; // else `dYaw`, `dY` and `distScale` say how to step aside
```

**Gives back:** The move, and what was in the way.

**Made of:**

- `rendering/camera/shot-sight-near.js`: What stands near a camera's lines of sight, for shot-sight-solver.js: found once for a moment and a target, wherever the camera may step to; and whether it would stand too near to somebody.
- `rendering/camera/shot-sight-tally.js`: What stands in the way of whom through a shot, for shot-sight-solver.js: marked moment by moment, and answered as a film's judge counts it, by how long each stretch lasts.

## A still that is not taken from inside a wall or a tree

`createClearView` of `rendering/camera/clear-view.js` ([A world](world.md)). A camera placed by hand, stepped clear of what it stands in: a still taken inside a house, a rock or a tree's crown shows its inside or a picture full of leaves. It moves to the nearest free place and keeps what it looked at in the middle.

```js
import * as THREE from 'three';
import { createClearView } from 'roamwright/rendering/camera/clear-view.js';

const camera = new THREE.PerspectiveCamera();
camera.position.set(0, 1.7, 0);
const inTheOak = (x, z, room) => Math.hypot(x, z) < 1 + room,
  clearView = createClearView({ camera, space: () => ({ id: 'wood', ground: () => 0 }), collide: inTheOak });
clearView(); // true: it stood in the oak, and stands beside it now
```

**Gives back:** Steps the camera clear; answers whether it had to move.

## Faces that can be seen when a film's scene plays at night

`createStageLights` of `rendering/camera/stage-lights.js` ([A world](world.md)). The lights and the framing of a played scene: faces that can be read by night, edges that stand out, and the same shot on a narrow screen.

```js
import * as THREE from 'three';
import { createStageLights } from 'roamwright/rendering/camera/stage-lights.js';

const lights = createStageLights({ fill: new THREE.SpotLight(), rim: new THREE.SpotLight(), bounce: new THREE.PointLight() });
lights.update(new THREE.Vector3(0, 1.7, 4), new THREE.Vector3(0, 1.5, 0), false, 0, dt); // the camera, what it looks at, indoors, the share of day
```

## How far a film's camera may step aside to see past a post

`SHOT_SIGHT_BOUNDS` of `rendering/camera/shot-sight-bounds.js` ([Matter and motion](matter.md)). How far a shot may step aside to see whom it is about (shot-sight-solver.js), and in what words it says that it cannot.

```js
import { SHOT_SIGHT_BOUNDS } from 'roamwright/rendering/camera/shot-sight-bounds.js';

const { turn, lift } = SHOT_SIGHT_BOUNDS;
```

**In `SHOT_SIGHT_BOUNDS`:** `turn`, `lift`, `nearest`, `shrink`, `pivot`, `roomyFaces`, `spareFace`, `grazes`, `grazesFor`, `cutFor`, `grazeWorth`, `bodyRoom`, `mountRoom`, `wallRoom`, `roofRoom`, `groundRoom`, `edge`, `turnsFrom`, `others`, `movesRoom`, `worth`.

## How near a camera goes to one who sits, kneels or lies

`DEFAULT_POSE_SHOTS` of `rendering/camera/coverage-poses.js` ([Matter and motion](matter.md)). Which close shot suits a pose: how near, how high and from which side one who sits, kneels, sleeps or fights is shown.

```js
import { DEFAULT_POSE_SHOTS } from 'roamwright/rendering/camera/coverage-poses.js';

const poses = Object.keys(DEFAULT_POSE_SHOTS);
```

**In `DEFAULT_POSE_SHOTS`:** `talk`, `sittalk`, `point`, `reach`, `cast`, `carry`, `sit`, `cower`, `kneel`, `guard`, `strike`, `dead`, `aim`, `shoot`, `read`, `write`, `warm`, `embrace`, `rest`, `crouch`, `crawl`, `climb`, `lie`, `prone`, `slump`, `wounded`, `suspended`, `bound`, `crucified`, `search`, `restrain`, `lean`.

## People of a film who do not reach through the table beside them

`createStageTops` of `rendering/camera/stage-tops.js` ([Groups and places](place.md)). What stands about the people of a film: before it plays, the tables, walls, trunks and stones near the places its script takes them to are found in the drawn set and told to them, so that nobody's hand, arm or trunk goes into one and no builder has to say what they set where (motion/people/figure-at-furniture.js keeps people clear of it). When the film ends it is taken back.

```js
import { createStageTops } from 'roamwright/rendering/camera/stage-tops.js';

const stage = createStageTops();
```

**Gives back:** `tell(tops, set, boxes, soon)` finds what stands in the boxes (`stageBoxes`) of a set that has looked at them (`createSightSet`) and adds it to the place's `tops`, a step at a time and in the boxes' order; its value is how many there were. With `soon`, some of the boxes, only what reaches into those is told of yet. Told again of a set that has looked again, it sees to what has come and gone since. `follow()`, once a frame, keeps them on what rocks; `letGo()` takes it out of them again.

## The small steps aside a camera may try, the least first

`applyShotAdjustment` of `rendering/camera/shot-sight-moves.js` ([A world](world.md)). The moves a film's shot may make when it steps aside (shot-sight-solver.js): which there are, what they turn about, and how one is laid on a camera. Lengths are metres, angles radians. Pure: no Three.js objects.

```js
import { SHOT_SIGHT_BOUNDS } from 'roamwright/rendering/camera/shot-sight-bounds.js';
import { applyShotAdjustment, movesOf } from 'roamwright/rendering/camera/shot-sight-moves.js';

const [least] = movesOf(SHOT_SIGHT_BOUNDS, 1);
applyShotAdjustment({ x: 0, y: 1.6, z: 5 }, { x: 0, y: 1.5, z: 0 }, least);
```

## Whether a pole or a jug somebody holds hides the face in the picture

`createPropSightline` of `rendering/camera/prop-sightline.js` ([A world](world.md)). Tells a camera whether something somebody carries or sits at hides what it looks at.

```js
import * as THREE from 'three';
import { createPropSightline } from 'roamwright/rendering/camera/prop-sightline.js';

const hides = createPropSightline({ jug: { obj: new THREE.Object3D(), s: 1 } }, { jug: 0.2 });
```

**Gives back:** True when one of them, shown and in nobody's hand, blocks the line from `eye` to `at`.

## Inner parts that several share

- `rendering/camera/shot-sight-lines.js`: What stands between a camera and those a shot is about, at one moment: `blockersOf` asks it for each of them, by the measures tools/lens-clear.cjs judges a finished film by, so a shot is changed only where that tool would find a fault.
- `rendering/camera/shot-sight-picture.js`: Whom a film's shot has in its picture and what a move of its camera takes from it, for shot-sight-solver.js: those the shot is about, everybody else whose face is large enough, and how much of each face is turned to the lens.
- `rendering/camera/stage-framing.js`: Reusable camera-direction and stage-framing helpers: headroom protection, bystander border-bisection scoring, direct-sun glare avoidance, 180-degree conversation axis angles, and master-reveal guards.
