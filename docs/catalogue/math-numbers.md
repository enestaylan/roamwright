---
title: math/numbers
---

# math/numbers

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/numbers/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A value that follows keys in time, easing from one to the next

`easedKeys` of `math/numbers/eased-keys.js` ([Parts](part.md)). What a row of keys says at a moment: each key is a time and as many numbers as one likes, and between two keys every number goes over smoothly, at rest at both. The way of a thing through a film, a light that rises, a door that opens and shuts.

```js
import { easedKeys } from 'roamwright/math/numbers/eased-keys.js';

const WAY = [[0, 0, -20], [4, 0, 2], [9, 30, 2]]; // seconds, x, y
const at = [0, 0];
easedKeys(WAY, 2, at); // at is now [0, -9]
```

**Gives back:** `out`.

## Arrays that never stand twice in memory

`roomier` of `math/numbers/array-room.js` ([Matter and motion](matter.md)). Typed arrays that grow and end without waiting for the collector. An array that outgrew its room, or whose work is over, stays in memory until the browser next collects, and a browser counts such arrays late: a builder that doubles its room holds two and three times what it needs, and a phone ends a page for it. These hand the memory back at once.

```js
import { letGo, roomier } from 'roamwright/math/numbers/array-room.js';

let heights = new Float32Array(1024);
heights = roomier(heights, 4096); // the numbers carried over; the old array is empty now
letGo(heights);
```

## Chance that falls the same way on every visit

`mulberry32` of `math/numbers/random.js` ([Matter and motion](matter.md)). Repeatable random streams and coordinate hashes for procedural placement.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(7);
random(); // from 0 to 1; the next call gives the next number, and seed 7 always the same run
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [camps-and-villages.js](../../examples/camps-and-villages.js).

## Hills, stains and patterns that are the same on every visit

`createNoise` of `math/numbers/noise.js` ([Matter and motion](matter.md)). Seeded two-dimensional noise for terrain heights and seamless textures.

```js
import { createNoise } from 'roamwright';

const { fbm, tfbm } = createNoise(42);
const groundAt = (x, z) => 30 * fbm(x / 100, z / 100, 4, 7);
const grainAt = (u, v) => tfbm(u, v, 8, 3, 11);
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [galata-ground/ground.js](../../examples/galata-ground/ground.js).

## Something that is drawn only near the eye and does not come and go at the edge

`isInReach` of `math/numbers/kept-in-reach.js` ([Matter and motion](matter.md)). What is drawn only within some reach of the eye, without coming and going at the edge: once there it stays until the eye is a little farther off, so that an eye that sways about the very edge, as a walker's does, sees it stand still.

```js
import { isInReach } from 'roamwright/math/numbers/kept-in-reach.js';

mesh.visible = isInReach(mesh.visible, eye.distanceTo(mesh.position), 60);
```

## Public, without an example yet

- `math/numbers/between.js`: Values read between marks: a height along a road, a width along a hull, anything that is known at a few places on a line and wanted at every place between them.
- `math/numbers/color.js`: Colour sums shared by the workers and the page: screen colours to linear ones, dimming, and the tone curve of the renderer.
- `math/numbers/periodic.js`: Sums on a circle: phases that run from 0 to 1 and start again, and angles, always by the shorter way round.
- `math/numbers/scalar.js`: The small sums everything else is written with: limits, blends, soft steps, angles and masks.
- `math/numbers/turn.js`: Sine and cosine by a short series, for work done for thousands of things a frame: within 0.000005 of `Math.sin` and `Math.cos`, at a fraction of their time.
- `math/numbers/vectors.js`: Sums with points, ways and colours held as plain `[x, y, z]` arrays, for building shapes.
