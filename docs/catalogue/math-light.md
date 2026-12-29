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

## Pools of light on the ground under a town's lamps, without a light for each

`lampTexels` of `math/light/lamp-texels.js` ([Parts](part.md)). A town's lamps as a map of texels square to the world: each lamp's pool of light falling off with the square of the distance to its reach, added together and held to 1, as bytes. Worker-safe.

```js
import { lampTexels } from 'roamwright/math/light/lamp-texels.js';

const { data, width, height } = lampTexels([0, 0, 18, 4], { reach: 9 }); // the lamps' x and z, one after another
```

**Gives back:** The map's texels (one byte each, or four, row by row from its least x and z), its size in texels, its frame `[x0, z0, 1 / width, 1 / depth]` in metres, and with `heights` what a height's byte stands for, as a share of 1: `[lowest, metres from there to the highest]`.

## The hours of sunrise, noon, sunset and twilight for a place and a day

`dayOfYear` of `math/light/sun-hours.js` ([Parts](part.md)). The hours of the sun on a day at a place: when it rises and sets, when it is highest, when the first light comes and the last goes, and when a shadow has grown to a length. By these a lamp is lit, a gate is shut, a muezzin calls and a fast ends. Right to about a minute between the polar circles.

```js
import { dayOfYear, sunHours } from 'roamwright/math/light/sun-hours.js';

const ankara = { latitude: 39.87, longitude: 32.75, zone: 3 };
const sun = sunHours({ ...ankara, day: dayOfYear(6, 23) });
sun.rises; // 5.35 hours: twenty-one minutes past five
sun.shadowOf(1); // when a post's shadow is as much longer than at noon as the post is high
sun.below(18); // [3.3, 22.4]: the sun stands 18 degrees under the edge of the land
```

**Gives back:** 1 on the first of January. **Shown by:** [bilkent/life/mosque.js](../../examples/bilkent/life/mosque.js).

## The windows of a town to go dark one by one as people go to bed

`litShare` of `math/light/lit-share.js` ([Parts](part.md)). The share of a town's lit windows that are lit at an hour: more as dusk deepens, fewer once the town sleeps (from about half past ten to two in the morning, down to under half), a few more again before dawn, when the early risers light theirs.

```js
import { litShare } from 'roamwright/math/light/lit-share.js';

const share = litShare(1, 2 / 24); // by night, at two in the morning
```

**Gives back:** The share of windows lit. **Shown by:** [small-world.js](../../examples/small-world.js).

## To know quickly whether a heavy mesh stands between the eye and a thing

`buildSightBvh` of `math/light/sight-bvh.js` ([Matter and motion](matter.md)). A tree of boxes over a mesh's triangles, for asking what a line of sight meets: `buildSightBvh` makes it, once a mesh (`growSightBvh` a little at a time), `querySightBvh` asks it. Of a mesh as large as a city only the triangles near the lines to be asked are kept. Pure: no Three.js, no DOM.

```js
import { buildSightBvh, querySightBvh } from 'roamwright/math/light/sight-bvh.js';
import { createSightRay } from 'roamwright/math/light/sight-rays.js';

const tree = buildSightBvh([-1, 0, 5, 1, 0, 5, 0, 2, 5]);
const far = querySightBvh(tree, { ...createSightRay(), to: 20 }, 2); // metres, or -1
```

**Gives back:** The tree, or null when no triangle is left.

## To know where a line of sight meets a body, a box or a triangle

`createSightRay` of `math/light/sight-rays.js` ([Matter and motion](matter.md)). What a line of sight meets, in numbers: rays and narrow cones against segments, capsules, boxes and triangles. A ray is one record (`createSightRay`), written over for the next line, so that asking thousands of them makes nothing; what it meets is answered as the distance to it, or -1. Lengths are metres. Pure: no Three.js, no DOM.

```js
import { createSightRay, pointSegmentDistance } from 'roamwright/math/light/sight-rays.js';

const ray = createSightRay(); // from the origin along +z until it is told otherwise
const near = pointSegmentDistance([1, 1, 0], [0, 0, 0], [0, 2, 0]);
```

**Gives back:** One from the origin along +Z that reaches no distance yet.
