---
title: rendering/bodies
---

# rendering/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## Public, without an example yet

- `rendering/bodies/bone-atlas.js`: Draws a whole cast's skins from one texture of bones, so that a crowded scene sends its bones once a frame and not once a figure.
- `rendering/bodies/crowd-motion.js`: Animals of a crowd that move their own bodies in the vertex shader, one draw for all of them: legs that hold the ground (`legsMotion`), a snake that slides along its own path (`serpentMotion`), a fish that swims (`swimMotion`), wings that beat (`wingsMotion`, `companyMotion`), one that lies and breathes (`restMotion`).
- `rendering/bodies/jointed-figure.js`: Puts a skinned mesh on a skeleton from a table of joints: the common half of every creature that is not a person.
- `rendering/bodies/pose-table.js`: Draws bodies from a table of poses (motion/bodies/pose-table.js), each instance from its own mix of them (motion/bodies/pose-mix.js), in the picture and in every shadow alike: a herd of any size in one draw, and no two of it at one moment of a stride.
  - `rendering/bodies/pose-legs.js`: What a drawn beast has beside the poses of its body (rendering/bodies/pose-table.js): each of its legs goes by itself, at its own place in the cast stride and with its foot where that stands (motion/animals/herd-feet.js), and the whole beast is bent along its way.
- `rendering/bodies/posed-bounds.js`: A skinned mesh's bounds fitted to its pose, once a frame The frustum test of a skinned mesh reads its bounding sphere.
