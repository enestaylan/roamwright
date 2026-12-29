---
title: math/land
---

# math/land

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/land/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A mesa, a butte or a block of rock with ledges down its face that is part of the ground

`createLedgedMass` of `math/land/ledged-mass.js` ([Parts](part.md)). How high a blunt block of bedded rock rises over a plain: a mesa, a butte, a scarp's end. Its outline wanders, its face is a stair of ledges, each a sheer riser and a narrow shelf, split by cracks, and its top is broken. A height by place: add it to the ground's.

```js
import { createLedgedMass } from 'roamwright/math/land/ledged-mass.js';

const riseAt = createLedgedMass({ z: -46, wide: 60, deep: 30, high: 17 });
console.log(riseAt(0, -46), riseAt(0, 0)); // some 17 on its top, 0 on the plain
```

**Gives back:** How far the rock stands over the plain there; 0 off it.

## A range of mountains

`createMountainRanges` of `math/land/mountain-ranges.js` ([Groups and places](place.md)). Add seeded hills, ridges and escarpments to a terrain height function. `createMountainRanges` samples relief and loose rock for the same location.

```js
import { createMountainRanges } from 'roamwright/math/land/mountain-ranges.js';

const mountains = createMountainRanges(42);
mountains.layout([{ crest: [[0, 0, 0.6], [120, 40, 1]], wide: 50, h: 90, rough: 0.8 }]);
const elevation = 12 + mountains.heightAt(80, 25);
const looseRock = mountains.surface.scree;
```

**Made of:**

- `math/land/mountain-ranges-crest.js`: A limb's crest line: how high it stands along its length, how far it strays from straight, how its two flanks differ in width, and the peaks and saddles along it.
- `math/land/mountain-ranges-field.js`: The height field of mountain relief: the metres each limb of the layout raises the ground at a place, as a range with its spurs, valleys, apron and beds, or as the smooth swell it is where it is not broken enough to be one, and the loose rock (scree and wash) of that place.
- `math/land/mountain-ranges-flank.js`: A flank of rock: its slope from the crest down to its foot (a range's, and an escarpment's cliff over its bank of talus), and the hard beds that step it into cliffs and benches.
- `math/land/mountain-ranges-limbs.js`: The layout of mountain relief: the landforms a world lays out, each made into limbs (straight stretches of crest with their spurs and what is worked out from them, `mountain-ranges-crest.js`), and the box that holds all each upland raises.
- `math/land/mountain-ranges-spurs.js`: The spurs of a limb's flank: the lines the crest sends down each side, laid out once and sorted into bins along the crest so that a place asks only the few that could lie near it, and the distance from a place to the nearest of them.

## One picture for a land many kilometres wide, sharp where one stands

`midwardSheet` of `math/land/drawn-in-picture.js` ([Matter and motion](matter.md)). The picture of a wide land laid so that its middle has the most of the dots: near the middle a dot is two metres, at the horizon twenty. What lies on the land is drawn into it by its outlines and lines in metres. Plain arrays, worker-safe.

```js
import { drawArea, drawLine, midwardSheet } from 'roamwright/math/land/drawn-in-picture.js';

const sheet = midwardSheet({ size: 256, reach: 9000, near: 900 }),
  kinds = new Uint8Array(256 * 256);
drawArea(sheet, kinds, [[-300, 0], [400, 0], [0, 900]], 3);
drawLine(sheet, kinds, [[-9000, 200], [9000, -500]], 24, 255);
```

**Gives back:** `dotAt` may lie outside the picture; `dotSize` is how many metres a dot there is.

## Public, without an example yet

- `math/land/bed-tone.js`: The tones of a pile of beds for a ground painted by its points: a wave of the height paints every slope with one even stripe.
- `math/land/ground-samples.js`: Points spread over a land's whole window, of three kinds a look check wants besides its towns: open country, coast and road.
- `math/land/mountain-ranges-shape.js`: The shape of mountain relief: the figures every range, escarpment and field of hills is given, and the landforms a world lays out for them.
- `math/land/row-height.js`: The height of a surface laid in rows of points, as a mesh is made of them, and of a deck: what a body on heaped earth, a ramp, a bank or a bridge stands on.
- `math/land/water-cut.js`: The gullies and spurs that water cuts into a slope: they run straight down it wherever it turns, and join as they go.
