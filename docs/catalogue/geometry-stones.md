---
title: geometry/stones
---

# geometry/stones

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/stones/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A boulder, a cobble, a slab or gravel to lay by the thousand

`stoneShape` of `geometry/stones/stones.js` ([Matter and motion](matter.md)). The one maker of loose stone: whatever lays a boulder, a block, a cobble or gravel takes its shape here, by what made it, and with it the other stones of its family, so that no field of them is one stone over and over. Worker-safe.

```js
import * as THREE from 'three';
import { gravelStone, stoneShape } from 'roamwright/geometry/stones/stones.js';

const boulder = new THREE.Mesh(stoneShape('boulder', { seed: 4 }), material),
  pebble = gravelStone('river'); // about 30 triangles: for thousands at a time
```

**Gives back:** `position`, `normal` and `color`, three corners to a triangle.

## A broken block's bare corners, for stones drawn by the hundred or at rest on ground of your own

`brokenRock` of `geometry/stones/broken-rock.js` ([Matter and motion](matter.md)). Broken rock as it falls and lies: blocks parted along flat joints with their corners chipped, many small to few large, sunk in what they lie on and leaning on one another. Pure arithmetic, worker-safe.

```js
import { brokenRock } from 'roamwright/geometry/stones/broken-rock.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { position, normal, height } = brokenRock(mulberry32(7), { flat: 0.5 }); // the corners of one block, a metre across
```

**Gives back:** Three corners a triangle.

## A crag whose hard layers stand out over the soft ones

`beddedCrag` of `geometry/stones/bedded-crag.js` ([Matter and motion](matter.md)). The skin of a crag of bedded rock, as weather leaves it: beds of very uneven thickness, hard ones standing out over soft ones; joints that run up through several beds and part it into buttresses, some of them fallen back to a ledge; blocks between lesser joints, a few of them gone; every edge worn round, and the light lost in what stands open. One surface, so nothing is built that nobody sees. Pure arithmetic, worker-safe.

```js
import { beddedCrag } from 'roamwright/geometry/stones/bedded-crag.js';

const { corners, triangles, ledges } = beddedCrag({
  ...{ wide: 9, deep: 6, high: 5, sunk: 0.5, step: 0.02, dip: 0, undercut: 0.1, seed: 5 },
  ...{ beds: 7, uneven: 0.7, banded: 0.1 }, // how many, and how unlike one another
});
```

**Gives back:** Its corners `[x, y, z, nx, ny, nz, brightness]` and triangles, as `writeShared` takes them; `ledges` where a stone may lie, looking out along `out`.

## A cut block with its corners struck off, as old stones have

`chipEdges` of `geometry/stones/stone-edges.js` ([Matter and motion](matter.md)). How a stone comes by its corners: it has parted along a joint and lost what lay on one side of it, and pieces have been struck off its edges, most of them small and a few large, more where an edge is long and sharp. Pure arithmetic, worker-safe.

```js
import { boxBody } from 'roamwright/geometry/meshes/convex-cut.js';
import { chipEdges } from 'roamwright/geometry/stones/stone-edges.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { body } = chipEdges(boxBody(0.6, 0, 0.5, 0.4), mulberry32(3), { count: 6, size: 0.5 });
```

**Gives back:** What is left, and the unit normals of the planes that cut it.

## A heap of stones in which no two neighbours are the same

`enterStone` of `geometry/stones/stone-family.js` ([Matter and motion](matter.md)). Which shapes are stones, and which stones are of one family: a builder that is handed one stone of a family lays, at each place, the one that belongs there, so that no two neighbours are the same stone and no caller has to choose.

```js
import * as THREE from 'three';
import { enterStone } from 'roamwright/geometry/stones/stone-family.js';

const others = [1, 2, 3].map(size => new THREE.IcosahedronGeometry(size / 6));
const stone = enterStone(new THREE.IcosahedronGeometry(0.4), 'gravel', others); // a builder that is handed it takes one of them at each place
```

**Gives back:** The same geometry.

## A stone broken from a cliff, rolled by a river or lying in a field

`stoneBody` of `geometry/stones/stone-body.js` ([Matter and motion](matter.md)). One stone, by what made it: parted along joints, broken by a fall, rounded by a river, by wind or by its own decay. Each is a convex body cut by planes: a skin of small faces that touch a rounded block all round, and a few large ones where it broke. Its light follows the faces' sizes, so that a break stays flat and what is worn is round, and its sharp edges are chipped where they were struck. Pure arithmetic, worker-safe.

```js
import { STONE_KINDS, stoneBody } from 'roamwright/geometry/stones/stone-body.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { position, normal, color } = stoneBody(mulberry32(5), STONE_KINDS.broken);
```

**Gives back:** Three corners to a triangle.

**In `STONE_KINDS`:** `broken`, `block`, `slab`, `field`, `boulder`, `river`, `wind`.

## Blocks of ice fallen from a glacier, with snow blown up behind them

`iceBody` of `geometry/stones/ice-block.js` ([Parts](part.md)). One block of glacier ice, as it lies some time after it broke: parted along its layers and cracks, its edges lost and melted round, snow on what faces up; and what gathers at the foot of a large one, crumbs that fell from it and snow blown into its lee. Pure arithmetic, worker-safe.

```js
import { iceBody } from 'roamwright/geometry/stones/ice-block.js';

const { position } = iceBody(2, 0.3); // two metres large, one metre as it is told
```

**Gives back:** `position`, `normal`.

## Boulders in a wall's mesh drawn as rock, not cut into its courses

`drawStonesWith` of `geometry/stones/loose-stones.js` ([Matter and motion](matter.md)). Loose stones among what is built. A material made for walls lays its courses and joints over whatever is drawn with it, so that a boulder heaped into the same shape as a wall, or the stones round a hearth, stood there cut into blocks. Told which material natural rock has beside a wall's own, a builder's stones are drawn with that one.

```js
import * as THREE from 'three';
import { drawStonesWith } from 'roamwright/geometry/stones/loose-stones.js';

const masonry = new THREE.MeshStandardMaterial({ vertexColors: true }),
  rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
drawStonesWith(masonry, rock);
```

**Gives back:** `walls`.

## Boulders that lie in the slope they stand on, none tilted off the ground

`settleStonesUnder` of `geometry/stones/stone-rest.js` ([Parts](part.md)). Lets stones down into the ground they stand on: a stone laid level on a slope, or set down on its underside like a cup, is turned with the ground and sunk in it, so that none shows its underside or stands on an edge. Where it lies across the ground stays as it was.

```js
import { settleStonesUnder } from 'roamwright/geometry/stones/stone-rest.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const moved = settleStonesUnder(worldGroup, groundAt); // after they are placed, before the first picture
```

**Gives back:** How many were moved.

## Chips and tufts of grass at the foot of a boulder, so that it has always lain there

`gatherAtStones` of `geometry/stones/stone-feet.js` ([Parts](part.md)). What has come off the great stones of a place and lies about their feet: chips of the same rock, the most of them on the downhill side, so that no boulder stands on bare ground as if it had been set down there this morning.

```js
import { gatherAtStones } from 'roamwright/geometry/stones/stone-feet.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

gatherAtStones([[0, 0, 0, 2.4]], {
  random: mulberry32(3),
  ground: groundAt,
  chip: (x, z, size) => into.box(x, groundAt(x, z), z, size, size, size, [0.4, 0.38, 0.35]),
  tuft: (x, z) => console.log('grass at', x, z),
});
```

## Streaks of soot, damp or droppings running down a tower or a wall

`stainTowerFaces` of `geometry/stones/stone-skin.js` ([Matter and motion](matter.md)). Vertex-coloured stone stain skins: lays a subdivided skin slightly proud of a masonry face, shaded from a stain colour (soot, guano, damp or moss) at its core to the underlying stone colour at its faded edges so the stone's own texture runs through without decals or extra shader programs. Includes helpers for staining wall runs, tower faces and wall stretches near perched points. Worker-safe.

```js
import { stainTowerFaces } from 'roamwright/geometry/stones/stone-skin.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

stainTowerFaces(into, mulberry32(9), { u: 0, v: 0, topY: 24, width: 9, stoneColor: [0.4, 0.37, 0.32], stainColor: [0.1, 0.1, 0.09] });
```

## The six-sided pattern of basalt or dried mud on the ground

`columnCells` of `geometry/stones/column-cells.js` ([Matter and motion](matter.md)). The plan of a columnar rock: cooling columns seen from their ends, five- to seven-sided cells that leave no gap between them. Pure arithmetic, worker-safe.

```js
import { columnCells } from 'roamwright/geometry/stones/column-cells.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { cells } = columnCells({ area: { x0: -6, x1: 6, z0: -6, z1: 6 }, spacing: 1.2, random: mulberry32(3) });
```

**Gives back:** Each column's middle, the spacing there, its corners' numbers anticlockwise as seen with x to the right and z up, and the number of the column across the side from each corner to the next. A column on the area's edge is null. `corners` holds the place of each corner, two numbers each: columns that meet share it.

## Whether a loose stone can lie at a place on a slope, and how deep and how far tilted

`seatStone` of `geometry/stones/stone-seat.js` ([Parts](part.md)). Where a loose stone may lie on uneven ground, and how: on a slope it leans with the ground and is sunk until no side of its foot stands clear, and on a face too steep to hold it, or on the brow of a drop, it does not lie at all. Asked for while stones are being strewn, before anything is built; stones already built are let down by `settleStones` (geometry/stones/stone-rest.js).

```js
import { seatStone } from 'roamwright/geometry/stones/stone-seat.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const lie = { sink: 0, slopeX: 0, slopeZ: 0 };
if (seatStone(groundAt, { x: 4, z: 9, size: 0.6 }, lie)) into.box(4, groundAt(4, 9) - lie.sink, 9, 0.6, 0.4, 0.5, [0.4, 0.38, 0.35]);
```

**Gives back:** False where no stone can lie: `out` is not to be read then.
