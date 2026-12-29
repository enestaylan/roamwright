---
title: geometry/bodies
---

# geometry/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A body of balls and rods melted into one smooth shape

`createCreatureField` of `geometry/bodies/creature-field.js` ([Matter and motion](matter.md)). A creature's body as one field of distances: its trunk, its muscles, its bones where they lie under the skin and the hollows between them are each a simple solid, and the field melts them together, so that the skin drawn over it (creature-net.js) is one piece from the nose to the hooves, with no part meeting another at an edge.

```js
import { createCreatureField } from 'roamwright/geometry/bodies/creature-field.js';

const field = createCreatureField([
  { ball: [0, 0.6, 0], r: [0.2, 0.25, 0.4], bone: 0 },
  { ball: [0, 0.8, 0.45], r: [0.12, 0.12, 0.15], bone: 1, k: 0.05 }, // melted into the first over 5 cm
]);
const inside = field.at(0, 0.6, 0.1) < 0; // metres to the skin, below 0 under it
```

**Gives back:** `at` is the distance to the skin at a point (less than 0 inside), exact at the skin; `near` lists the parts that can matter within `reach` of a point, for `at` to measure to those only (it needs none: it keeps lists of its own); `eachNear` visits the solid parts of the side x > 0 or of the middle about a point near the skin, with how far off each is and how far along its own points; `box` is [x0, x1, y0, y1, z0, z1], what the solid parts fill.

## A pupil that opens in the dark on an eye I built myself

`PUPIL_TAG` of `geometry/bodies/eye-tags.js` ([Matter and motion](matter.md)). The tags a deep eye (creature-iris.js) carries for the figure's material to read (rendering/materials/eye-dark.js).

```js
import { PUPIL_TAG } from 'roamwright/geometry/bodies/eye-tags.js';

const open = PUPIL_TAG.from + 0.5 * PUPIL_TAG.span; // the tag of a point it reaches at half dark
```

**In `PUPIL_TAG`:** `from`, `span`.

## A skeleton of my own proportions for a movement to turn: a child, a giant, a puppet, four arms

`skeletonOf` of `geometry/bodies/skeleton.js` ([Parts](part.md)). A skeleton told by the names of its bones and the lengths between them, and nothing else of the body: what every movement (motion/people/movement.js) and every pose of a crowd is told. A child, a giant, a puppet and somebody with four arms are each one such row.

```js
import { bindBody, jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';

const fourArmed = skeletonOf({ high: 2.4, arm: 1.1, shoulders: [1.43, 1.2] }), // 2.4 m, longer arms, and two pairs of them
  joints = jointsOf(fourArmed); // { name, on, at }: what to make bones or groups of, and where each stands on the one that carries it
const body = bindBody(fourArmed); // the bones a movement turns; hand it yours: bindBody(fourArmed, name => group.getObjectByName(name))
```

**Shown by:** [scenes-movement.js](../../examples/scenes-movement.js).

## How tall a grown person stands, and at what height the shoulders and hips are

`FIGURE_HEIGHT` of `geometry/bodies/figure-bones.js` ([Parts](part.md)). The bones every person's figure is skinned to, numbered, and the lengths and heights its builders and poses share.

```js
import { FIGURE_HEIGHT, SHOULDERS } from 'roamwright/geometry/bodies/figure-bones.js';

const size = 0.96; // of this person, against one of full size
const shoulder = SHOULDERS * size, // metres from the soles up
  lintel = FIGURE_HEIGHT * size + 0.25; // a door to walk through upright
```

## Skin that bends softly at a joint and does not fold

`skinWeights` of `geometry/bodies/skin-weights.js` ([Matter and motion](matter.md)). What a creature's skin follows: every point of it begins with the parts of the body it lies on, and its shares are then spread over the skin from point to neighbour, so that at a shoulder, a hip or the root of a neck the skin gives over a hand's breadth and nowhere folds at a line.

```js
import { skinWeights } from 'roamwright/geometry/bodies/skin-weights.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const field = { eachNear: (x, y, z, visit) => visit({ bone: [0, 1] }, 0, y) }; // the parts of the body near a point
const skin = { position: new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint32Array([0, 1, 2]) };
const { bones, shares } = atOnce(skinWeights({ field, bones: 2, supple: () => 0.1 }, skin));
```

## Triangles over a shape I only know as a distance, finer in some places than in others

`creatureNet` of `geometry/bodies/creature-net.js` ([Matter and motion](matter.md)). The skin drawn over a creature's field (creature-field.js): a net of squares with a point in every cell of a lattice that the skin passes through, each then moved onto the skin itself. Only the side x >= 0 is drawn; the points on the middle plane are shared with its mirror image (mirrored). The lattice is finer where its lines are given closer together, as over a head.

```js
import { creatureNet, latticeLines } from 'roamwright/geometry/bodies/creature-net.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const ball = { at: (x, y, z) => Math.hypot(x, y, z) - 1 };
const line = latticeLines(-1.2, 1.2, () => 0.2);
const { position, index } = atOnce(creatureNet(ball, { x: line, y: line, z: line }));
```

**Gives back:** `middle` marks the points on the middle plane.

## Wool, leather or mail told apart on one figure's clothes

`garmentTag` of `geometry/bodies/garment-tags.js` ([Matter and motion](matter.md)). What each point of a figure's clothes is made of, as one number its material reads.

```js
import { KIND, garmentTag } from 'roamwright/geometry/bodies/garment-tags.js';

const cloak = garmentTag(KIND.wool); // the number every point of the cloak carries
```
