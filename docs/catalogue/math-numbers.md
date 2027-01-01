---
title: math/numbers
---

# math/numbers

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/numbers/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A colour as I see it on the screen in the numbers a shader or a vertex takes

`dim` of `math/numbers/color.js` ([Matter and motion](matter.md)). Colour sums shared by the workers and the page: screen colours to linear ones, dimming, and the tone curve of the renderer.

```js
import { dim, linearOfScreen } from 'roamwright/math/numbers/color.js';

const red = linearOfScreen(0.69); // a part of a screen's colour as light
const shade = dim([red, 0.36, 0.25], 0.7);
```

**Gives back:** A new colour; make none of these in a frame.

## A height, a width or a colour that is set at a few places and read at any between

`betweenMarks` of `math/numbers/between.js` ([Matter and motion](matter.md)). Values read between marks: a height along a road, a width along a hull, anything that is known at a few places on a line and wanted at every place between them. For a whole grid of them there is `geometry/land/grid-sample.js`.

```js
import { betweenMarks } from 'roamwright/math/numbers/between.js';

const road = betweenMarks([[0, 0], [40, 2.5], [90, 2.5], [120, 9]]); // metres along it, and the height there
road(65); // 2.5
road(200); // 9, as at the last mark
```

**Gives back:** The value there; a list where the marks have several.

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

**Shown by:** [bilkent/center/roadside.js](../../examples/bilkent/center/roadside.js), [bilkent/lojmans/houses.js](../../examples/bilkent/lojmans/houses.js).

## Hills, stains and patterns that are the same on every visit

`createNoise` of `math/numbers/noise.js` ([Matter and motion](matter.md)). Seeded two-dimensional noise for terrain heights and seamless textures.

```js
import { createNoise } from 'roamwright';

const { fbm, tfbm } = createNoise(42);
const groundAt = (x, z) => 30 * fbm(x / 100, z / 100, 4, 7);
const grainAt = (u, v) => tfbm(u, v, 8, 3, 11);
```

**Shown by:** [bilkent/planting-places.js](../../examples/bilkent/planting-places.js), [galata-ground/ground.js](../../examples/galata-ground/ground.js).

## Sine and cosine for thousands of beasts or leaves each frame

`sinTurn` of `math/numbers/turn.js` ([Matter and motion](matter.md)). Sine and cosine by a short series, for work done for thousands of things a frame: within 0.000005 of `Math.sin` and `Math.cos`, at a fraction of their time. Angles are in whole turns (1 is once round), which is what a wave's phase mostly is already.

```js
import { sinTurn } from 'roamwright/math/numbers/turn.js';

const lift = sinTurn(seconds * 0.5); // half a turn a second
```

**Gives back:** Between -1 and 1.

## Something that is drawn only near the eye and does not come and go at the edge

`isInReach` of `math/numbers/kept-in-reach.js` ([Matter and motion](matter.md)). What is drawn only within some reach of the eye, without coming and going at the edge: once there it stays until the eye is a little farther off, so that an eye that sways about the very edge, as a walker's does, sees it stand still.

```js
import { isInReach } from 'roamwright/math/numbers/kept-in-reach.js';

barrier.visible = isInReach(barrier.visible, camera.position.distanceTo(barrier.position), 60);
```

**Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## The answers a place worked out beforehand kept in a data file

`createNotedAnswers` of `math/numbers/noted-answers.js` ([Matter and motion](matter.md)). The answers to thousands of questions of yes or no that are always asked in the same order, noted down once: whether another road comes near, half metre by half metre; whether a pavement may lie there. What asks goes on asking, and is told without anybody working it out. Pure arithmetic, worker-safe.

```js
import { createNotedAnswers } from 'roamwright/math/numbers/noted-answers.js';

const first = createNotedAnswers(),
  isOpen = x => x < 40 || x > 43; // (something that takes long)
for (let x = 0; x < 100; x++) first.ask(() => isOpen(x));
const text = first.text(); // '14 4 1k', for a data file

const later = createNotedAnswers(text);
later.ask(() => isOpen(0)); // true, read and not worked out
```

**Gives back:** `ask` gives the answer to the next question; `text` writes down all that were given so far: how many alike, one run after another, the first of them yes. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## The short way round from one angle, hour or phase to another

`wrapRadians` of `math/numbers/periodic.js` ([Matter and motion](matter.md)). Sums on a circle: phases that run from 0 to 1 and start again, and angles, always by the shorter way round.

```js
import { wrapRadians } from 'roamwright/math/numbers/periodic.js';

const turn = wrapRadians(3.1 - -3.1); // a little to the left, not nearly all the way round
```

**Gives back:** The same direction, from -π to π.

## To add, turn and cross points held as three numbers in a row, without Three.js

`cross` of `math/numbers/vectors.js` ([Matter and motion](matter.md)). Sums with points, ways and colours held as plain `[x, y, z]` arrays, for building shapes. Each gives a new array, but for those named `…Into` and `…InPlace`, which write into one they are given: work done in every frame takes only these.

```js
import { cross, moved, unit } from 'roamwright/math/numbers/vectors.js';

const up = unit(cross([0, 0, 2], [1, 0, 0]));
const top = moved([0, 1, 0], up, 2.5);
```

**Gives back:** `[x, y, z]`.

## To hold a number between two others, blend two, or ease from one to the other

`clamp` of `math/numbers/scalar.js` ([Matter and motion](matter.md)). The small sums everything else is written with: limits, blends, soft steps, angles and masks.

```js
import { clamp, lerp, sstep } from 'roamwright/math/numbers/scalar.js';

const share = sstep(10, 30, 18); // 0 up to 10, 1 from 30 on, smooth between
const height = lerp(2, 8, clamp(share, 0, 1));
```

**Gives back:** The value, or the limit it passed. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/levels.js](../../examples/bilkent/levels.js).
