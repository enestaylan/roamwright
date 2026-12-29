---
title: math/people
---

# math/people

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/people/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A knee or an elbow that bends so that the foot or hand reaches a point

`solveTwoBone` of `math/people/two-bone.js` ([Matter and motion](matter.md)). A limb of two bones in one plane: a leg from hip to ankle, an arm from shoulder to hand. For an end point (forward, up) from the root joint, it finds how far the first bone swings from hanging straight down and how far the middle joint bends.

```js
import { solveTwoBone } from 'roamwright/math/people/two-bone.js';

const bend = [0, 0];
solveTwoBone(bend, 0.42, 0.44, 0.1, -0.78, 0.2, 0.85); // of a leg: how far the thigh swings and the knee bends
```

**Gives back:** `out`.

## Pores and fine creases on the skin of a face seen close to

`skinPixels` of `math/people/skin-textures.js` ([Matter and motion](matter.md)). What the surface of human skin is like close to, as two images made by code: a tile of its fine grain (pores, and the net of creases between them), and a chart of the lines a face is given by its use and its years, laid out in the face's own coordinates (geometry/people/person-head.js). Plain bytes, so that a worker can make them.

```js
import { skinPixels } from 'roamwright/math/people/skin-textures.js';

const grain = skinPixels('grain'); // four numbers a pixel, on a worker or a page
```

## The lines of a palm and the nails of a hand seen close to

`handChart` of `math/people/hand-chart.js` ([Matter and motion](matter.md)). The chart of a hand's lines and nails, of its palm and of its back: the great creases of the palm, those a finger folds in, the wrinkles over its joints, the veins under the skin of the back, and the nails in their folds. It is laid out in millimetres: `a` across the hand toward the thumb, `b` down it from above the wrist; each finger lies in it straight, with room for its sides (geometry/people/hand-form.js says where each point of a hand lies in it).

```js
import { handChart } from 'roamwright/math/people/hand-chart.js';

const chart = handChart(1.2);
```

**Gives back:** Of twice `HAND_CHART.across` texels to a row.

## Inner parts that several share

- `math/people/skin-lines.js`: Lines drawn into a map of heights along curves: the creases a face and a hand are given by their use (skin-textures.js, hand-chart.js).
- `math/people/slope-map.js`: The slopes of a map of heights as bytes, as the skin's images hold them (skin-textures.js, hand-chart.js).
