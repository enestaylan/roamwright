---
title: math/light
---

# math/light

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/light/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## Public, without an example yet

- `math/light/interior-bake.js`: Pure CPU interior light baker for enclosed architectural spaces (worker-safe, no Three.js dependency).
  - `math/light/room-bake-boxes.js`: Oriented-box occluder packing and slab ray-casting for CPU interior light baking (worker-safe).
  - `math/light/room-bake-bvh.js`: Flat binary AABB BVH over packed oriented-box occluders for CPU interior light baking (worker-safe).
- `math/light/lamp-texels.js`: A town's lamps as a map of texels square to the world: each lamp's pool of light falling off with the square of the distance to its reach, added together and held to 1, as bytes.
- `math/light/lit-share.js`: The share of a town's lit windows that are lit at an hour: more as dusk deepens, fewer once the town sleeps (from about half past ten to two in the morning, down to under half), a few more again before dawn, when the early risers light theirs.
- `math/light/sight-bvh.js`: A tree of boxes over a mesh's triangles, for asking what a line of sight meets: `buildSightBvh` makes it, once a mesh (`growSightBvh` a little at a time), `querySightBvh` asks it.
- `math/light/sight-rays.js`: What a line of sight meets, in numbers: rays and narrow cones against segments, capsules, boxes and triangles.
