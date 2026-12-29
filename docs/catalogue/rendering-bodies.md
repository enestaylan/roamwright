---
title: rendering/bodies
---

# rendering/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A creature or a machine of my own on bones, from a table of its joints

`createJointedFigure` of `rendering/bodies/jointed-figure.js` ([Parts](part.md)). Puts a skinned mesh on a skeleton from a table of joints: the common half of every creature that is not a person.

```js
import { createJointedFigure } from 'roamwright/rendering/bodies/jointed-figure.js';

const { group, bones } = createJointedFigure({ joints: { body: [[0, 1, 0], null], arm: [[0.4, 1.2, 0], 'body'] }, geometry, material });
bones.arm.rotation.z = 0.5;
```

**Gives back:** `group`, `mesh`, `bones`, `height`, `kind`.

## A crowd drawn from poses that are stored on the card, each body in its own

`bindPoseTable` of `rendering/bodies/pose-table.js` ([Matter and motion](matter.md)). Draws bodies from a table of poses (motion/bodies/pose-table.js), each instance from its own mix of them (motion/bodies/pose-mix.js), in the picture and in every shadow alike: a herd of any size in one draw, and no two of it at one moment of a stride.

```js
import { packPoseTable } from 'roamwright/motion/bodies/pose-table.js';
import { PosedInstances, bindPoseTable, poseTableMaterials } from 'roamwright/rendering/bodies/pose-table.js';

const pose = lift => ({ position: new Float32Array([0, lift, 0, 1, lift, 0, 0, lift, 1]), normal: new Int8Array(12) });
const table = bindPoseTable(packPoseTable([pose(0), pose(0.2)]));
const beasts = new PosedInstances(geometry, poseTableMaterials(material, table), 40); // room for forty
```

**Gives back:** `texture`, `vertices`, `low`, `span`.

**Made of:**

- `rendering/bodies/pose-legs.js`: What a drawn beast has beside the poses of its body (rendering/bodies/pose-table.js): each of its legs goes by itself, at its own place in the cast stride and with its foot where that stands (motion/animals/herd-feet.js), and the whole beast is bent along its way.

## A doll or a thing that is one of the cast

`createPlainFigure` of `rendering/bodies/plain-figure.js` ([Parts](part.md)). A figure of one piece for a film's cast, without a joint: a doll, an idol, a thing that acts.

```js
import { createPlainFigure } from 'roamwright/rendering/bodies/plain-figure.js';

const doll = createPlainFigure(geometry, { material, height: 0.24, kind: 'doll' });
```

**Gives back:** The figure.

## A figure on bones frozen in its pose as plain geometry

`posedSkinGeometry` of `rendering/bodies/posed-skin.js` ([Parts](part.md)). A skinned mesh fixed where its bones now leave it, as plain geometry: a creature's stance and the moments of its walk baked once, so a host of hundreds can be drawn as instances of a few frames with no bones to move. Works for any skinned mesh, whatever made its skeleton (a jointed creature, an assembled figure).

```js
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';
import { posedSkinGeometry } from 'roamwright/rendering/bodies/posed-skin.js';

const dog = buildCanineAtOnce({ breed: 'wolf' }, material);
const statue = posedSkinGeometry(dog.hi);
```

**Gives back:** Plain geometry of position, normal and the mesh's other attributes, without skin weights.

## A figure that does not vanish at the picture's edge as it stretches out

`fitPosedBounds` of `rendering/bodies/posed-bounds.js` ([Parts](part.md)). A skinned mesh's bounds fitted to its pose, once a frame The frustum test of a skinned mesh reads its bounding sphere. Three.js either works one out from every skinned vertex (far too slow to do each frame) or keeps whatever sphere it is given, which must then hold the body in any pose: a figure's reaches 2.4 m round its middle, so a camera a step from a crowd draws every body beside and behind it. Here each bone's reach (how far from it the vertices it moves lie, as bound) is measured once; each frame the sphere is fitted round every bone where it stands now, padded by its reach. A skinned vertex is a weighted mean of where its bones would put it, and each of those lies within its bone's reach of the bone, so the sphere holds every vertex of the pose.

```js
import { fitPosedBounds } from 'roamwright/rendering/bodies/posed-bounds.js';

fitPosedBounds(actor.hi); // each frame, after its pose
```

**Gives back:** The same mesh.

## A place on a beast's body where it holds a thing or carries a rider

`addSocket` of `rendering/bodies/sockets.js` ([Parts](part.md)). Places on a body where something is held or somebody sits: an object of its own on a bone, turned as what goes there wants it, so that a fist, a claw or a back carries what a scene puts in it wherever the bone goes.

```js
import * as THREE from 'three';
import { addSocket } from 'roamwright/rendering/bodies/sockets.js';

const hand = new THREE.Bone(),
  fist = addSocket(hand, { at: [0, -0.11, 0.035], turn: [0, -Math.PI / 2, 0], size: 0.5 });
fist.add(new THREE.Mesh(geometry)); // held, and turned with the hand
```

**Gives back:** The place, empty.

## A scene with a large cast that sends all its bones to the card at once

`createBoneAtlas` of `rendering/bodies/bone-atlas.js` ([Matter and motion](matter.md)). Draws a whole cast's skins from one texture of bones, so that a crowded scene sends its bones once a frame and not once a figure.

```js
import { createBoneAtlas } from 'roamwright/rendering/bodies/bone-atlas.js';
import { createJointedFigure } from 'roamwright/rendering/bodies/jointed-figure.js';

const cast = [0, 1].map(() => createJointedFigure({ joints: { body: [[0, 1, 0], null] }, geometry, material }).group);
const atlas = createBoneAtlas(cast, () => Math.floor(seconds * 60)); // null for a single one, which needs none
```

**Gives back:** Release before dropping or rebinding the cast. Returns null when fewer than two independent skeletons can share the texture.

## Legs that step, wings that beat or a snake that winds, moved by the shader alone

`legsMotion` of `rendering/bodies/crowd-motion.js` ([Matter and motion](matter.md)). Animals of a crowd that move their own bodies in the vertex shader, one draw for all of them: legs that hold the ground (`legsMotion`), a snake that slides along its own path (`serpentMotion`), a fish that swims (`swimMotion`), wings that beat (`wingsMotion`, `companyMotion`), one that lies and breathes (`restMotion`). A motion is handed to the surface material (`surfaceMaterial({ skin: true, hide: true, motion })`), and `shadow()` gives the depth material that moves its shadow alike (`mesh.customDepthMaterial`). Its meshes are InstancedMeshes that carry the attributes each motion names.

```js
import { CRAB_LEGS } from 'roamwright/geometry/animals/crab-body.js';
import { legsMotion, wingsMotion } from 'roamwright/rendering/bodies/crowd-motion.js';

const crab = legsMotion({ legs: CRAB_LEGS, stride: 0.52 }); // for `createMovingCrowd` and its material
const wings = wingsMotion;
```

**Gives back:** The motion, for `createMovingCrowd` and the material that draws its crowd.
