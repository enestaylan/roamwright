---
title: geometry/bodies
---

# geometry/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## Wool, leather or mail told apart on one figure's clothes

`garmentTag` of `geometry/bodies/garment-tags.js` ([Matter and motion](matter.md)). What each point of a figure's clothes is made of, as one number its material reads.

```js
import { KIND, garmentTag } from 'roamwright/geometry/bodies/garment-tags.js';

const cloak = garmentTag(KIND.wool); // the number every point of the cloak carries
```

## Public, without an example yet

- `geometry/bodies/creature-field.js`: A creature's body as one field of distances: its trunk, its muscles, its bones where they lie under the skin and the hollows between them are each a simple solid, and the field melts them together, so that the skin drawn over it (creature-net.js) is one piece from the nose to the hooves, with no part meeting another at an edge.
- `geometry/bodies/creature-net.js`: The skin drawn over a creature's field (creature-field.js): a net of squares with a point in every cell of a lattice that the skin passes through, each then moved onto the skin itself.
- `geometry/bodies/eye-tags.js`: The tags a deep eye (creature-iris.js) carries for the figure's material to read (rendering/materials/eye-dark.js).
- `geometry/bodies/skin-weights.js`: What a creature's skin follows: every point of it begins with the parts of the body it lies on, and its shares are then spread over the skin from point to neighbour, so that at a shoulder, a hip or the root of a neck the skin gives over a hand's breadth and nowhere folds at a line.
