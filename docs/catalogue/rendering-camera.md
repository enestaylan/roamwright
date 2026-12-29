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

## Public, without an example yet

- `rendering/camera/camera-track.js`: A film's camera: where it is and what it looks at at each moment of a scene, from keys written by hand, and the shake a blow or a gallop gives it.
- `rendering/camera/coverage-poses.js`: Which close shot suits a pose: how near, how high and from which side one who sits, kneels, sleeps or fights is shown.
- `rendering/camera/master-framing.js`: How a scripted shot is framed beyond its keys: the slow sway of the one who holds the camera, the lens a key does not name, the heights lens and aim keep over the ground, and room over a head seen close.
- `rendering/camera/orbit-camera.js`: Reusable orbit and showcase camera controller with ground clearance clamping, adaptive portrait field of view, keyboard orbit/zoom bindings, and named viewpoint switching.
- `rendering/camera/prop-sightline.js`: Tells a camera whether something somebody carries or sits at hides what it looks at.
- `rendering/camera/shot-sight-bounds.js`: How far a shot may step aside to see whom it is about (shot-sight-solver.js), and in what words it says that it cannot.
- `rendering/camera/shot-sight-moves.js`: The moves a film's shot may make when it steps aside (shot-sight-solver.js): which there are, what they turn about, and how one is laid on a camera.
- `rendering/camera/shot-sight-solver.js`: How a film's shot steps aside when something stands between its camera and those it is about: the shot is judged as it is written over all its length; if somebody it is about is hidden, the smallest move that frees them is sought (round the one it looks at, up or down, nearer) and held for the whole shot.
  - `rendering/camera/shot-sight-near.js`: What stands near a camera's lines of sight, for shot-sight-solver.js: found once for a moment and a target, wherever the camera may step to; and whether it would stand too near to somebody.
  - `rendering/camera/shot-sight-tally.js`: What stands in the way of whom through a shot, for shot-sight-solver.js: marked moment by moment, and answered as a film's judge counts it, by how long each stretch lasts.
- `rendering/camera/shot-sight.js`: The film camera that steps aside: when something stands between the camera of a scripted shot and those it is about, the shot is moved a little before it begins, and keeps to that all through it.
  - `rendering/camera/shot-sight-moments.js`: A scripted film's shots as they will be, moment by moment, for shot-sight-solver.js: where the camera of each shot stands and looks, who stands where and in what pose (motion/films/scene-forecast.js), and what of the set is near.
  - `rendering/camera/shot-sight-props.js`: Where a scripted film's props will be, hand, back and flight included, for shot-sight-moments.js: a prop's legs (motion/films/prop-forecast.js) read against the bodies foretold for the same second, by the same rules as scene-props.js puts the real ones where they are.
  - `rendering/camera/shot-sight-set.js`: The set as a line of sight meets it: the meshes that stand near a film's shots, as shot-sight-lines.js asks them.
- `rendering/camera/stage-tops.js`: What stands about the people of a film: before it plays, the tables, walls, trunks and stones near the places its script takes them to are found in the drawn set and told to them, so that nobody's hand, arm or trunk goes into one and no builder has to say what they set where (motion/people/figure-at-furniture.js keeps people clear of it).

## Inner parts that several share

- `rendering/camera/shot-sight-lines.js`: What stands between a camera and those a shot is about, at one moment: `blockersOf` asks it for each of them, by the measures tools/lens-clear.cjs judges a finished film by, so a shot is changed only where that tool would find a fault.
- `rendering/camera/shot-sight-picture.js`: Whom a film's shot has in its picture and what a move of its camera takes from it, for shot-sight-solver.js: those the shot is about, everybody else whose face is large enough, and how much of each face is turned to the lens.
- `rendering/camera/stage-framing.js`: Reusable camera-direction and stage-framing helpers: headroom protection, bystander border-bisection scoring, direct-sun glare avoidance, 180-degree conversation axis angles, and master-reveal guards.
