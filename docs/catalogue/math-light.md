---
title: math/light
---

# math/light

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/light/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A room's light worked out on a worker: its windows, its lamps, its dark corners

`bakeInteriorLightBuffers` of `math/light/interior-bake.js` ([Matter and motion](matter.md)). Pure CPU interior light baker for enclosed architectural spaces (worker-safe, no Three.js dependency). Computes per-vertex corner ambient occlusion, directional per-side window sky light with single-bounce room fill, and box-occluded lamp/hearth irradiance using slab ray-casting.

```js
import { bakeInteriorLightBuffers } from 'roamwright/math/light/interior-bake.js';

const { sky, lamp } = bakeInteriorLightBuffers({
  ...{ position: new Float32Array([-1, 0, -1, 1, 0, -1, 0, 0, 1]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]) }, // a floor's three corners
  ...{ bounds: { x0: -2, x1: 2, y0: 0, y1: 3, z0: -2, z1: 2 }, lamps: [{ x: 0, y: 2, z: 0 }] },
  windows: [{ x: 0, y: 1.5, z: -2, w: 1, h: 1.2, nx: 0, nz: 1 }],
});
```

**Gives back:** `sky`, `lamp`.

**Made of:**

- `math/light/room-bake-boxes.js`: Oriented-box occluder packing and slab ray-casting for CPU interior light baking (worker-safe).
- `math/light/room-bake-bvh.js`: Flat binary AABB BVH over packed oriented-box occluders for CPU interior light baking (worker-safe).

## The windows of a town to go dark one by one as people go to bed

`litShare` of `math/light/lit-share.js` ([Parts](part.md)). The share of a town's lit windows that are lit at an hour: more as dusk deepens, fewer once the town sleeps (from about half past ten to two in the morning, down to under half), a few more again before dawn, when the early risers light theirs.

```js
import { litShare } from 'roamwright/math/light/lit-share.js';

const share = litShare(1, 2 / 24); // by night, at two in the morning
```

**Gives back:** The share of windows lit. **Shown by:** [small-world.js](../../examples/small-world.js).

## Public, without an example yet

- `math/light/lamp-texels.js`: A town's lamps as a map of texels square to the world: each lamp's pool of light falling off with the square of the distance to its reach, added together and held to 1, as bytes.
- `math/light/sight-bvh.js`: A tree of boxes over a mesh's triangles, for asking what a line of sight meets: `buildSightBvh` makes it, once a mesh (`growSightBvh` a little at a time), `querySightBvh` asks it.
- `math/light/sight-rays.js`: What a line of sight meets, in numbers: rays and narrow cones against segments, capsules, boxes and triangles.
