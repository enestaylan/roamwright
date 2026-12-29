---
title: geometry/stones
---

# geometry/stones

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/stones/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A broken block's bare corners, for stones drawn by the hundred or at rest on ground of your own

`brokenRock` of `geometry/stones/broken-rock.js` ([Matter and motion](matter.md)). Broken rock as it falls and lies: blocks parted along flat joints with their corners chipped, many small to few large, sunk in what they lie on and leaning on one another. Pure arithmetic, worker-safe.

```js
import { brokenRock } from 'roamwright/geometry/stones/broken-rock.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { position, normal, height } = brokenRock(mulberry32(7), { flat: 0.5 }); // the corners of one block, a metre across
```

**Gives back:** Three corners a triangle.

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

## Public, without an example yet

- `geometry/stones/bedded-crag.js`: The skin of a crag of bedded rock, as weather leaves it: beds of very uneven thickness, hard ones standing out over soft ones; joints that run up through several beds and part it into buttresses, some of them fallen back to a ledge; blocks between lesser joints, a few of them gone; every edge worn round, and the light lost in what stands open.
- `geometry/stones/column-cells.js`: The plan of a columnar rock: cooling columns seen from their ends, five- to seven-sided cells that leave no gap between them.
- `geometry/stones/ice-block.js`: One block of glacier ice, as it lies some time after it broke: parted along its layers and cracks, its edges lost and melted round, snow on what faces up; and what gathers at the foot of a large one, crumbs that fell from it and snow blown into its lee.
- `geometry/stones/stone-body.js`: One stone, by what made it: parted along joints, broken by a fall, rounded by a river, by wind or by its own decay.
- `geometry/stones/stone-edges.js`: How a stone comes by its corners: it has parted along a joint and lost what lay on one side of it, and pieces have been struck off its edges, most of them small and a few large, more where an edge is long and sharp.
- `geometry/stones/stone-family.js`: Which shapes are stones, and which stones are of one family: a builder that is handed one stone of a family lays, at each place, the one that belongs there, so that no two neighbours are the same stone and no caller has to choose.
- `geometry/stones/stone-feet.js`: What has come off the great stones of a place and lies about their feet: chips of the same rock, the most of them on the downhill side, so that no boulder stands on bare ground as if it had been set down there this morning.
- `geometry/stones/stone-rest.js`: Lets stones down into the ground they stand on: a stone laid level on a slope, or set down on its underside like a cup, is turned with the ground and sunk in it, so that none shows its underside or stands on an edge.
- `geometry/stones/stone-seat.js`: Where a loose stone may lie on uneven ground, and how: on a slope it leans with the ground and is sunk until no side of its foot stands clear, and on a face too steep to hold it, or on the brow of a drop, it does not lie at all.
- `geometry/stones/stone-skin.js`: Vertex-coloured stone stain skins: lays a subdivided skin slightly proud of a masonry face, shaded from a stain colour (soot, guano, damp or moss) at its core to the underlying stone colour at its faded edges so the stone's own texture runs through without decals or extra shader programs.
- `geometry/stones/stones.js`: The one maker of loose stone: whatever lays a boulder, a block, a cobble or gravel takes its shape here, by what made it, and with it the other stones of its family, so that no field of them is one stone over and over.
