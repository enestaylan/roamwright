---
title: rendering/mirrors
---

# rendering/mirrors

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/mirrors/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A looking-glass on a wall

`createMirrorGlass` of `rendering/mirrors/mirror-glass.js` ([Parts](part.md)). A looking-glass on a room's wall (`createMirrorGlass`) that shows the room in it without drawing the scene again: each pixel follows the view reflected off the glass across the room's box to the floor, a wall or the ceiling it meets, and takes that surface's colour there (boards on the floor, a dado low on the walls, the walls darkening towards a shadowed ceiling), so the room in the glass moves as the eye does. The glass is old silvered glass: a cool cast, its silvering gone dull towards its edges and in a few spots. The room's furniture and people are not in it. One draw, no texture.

```js
import { createMirrorGlass } from 'roamwright/rendering/mirrors/mirror-glass.js';

const glass = createMirrorGlass({ width: 0.8, height: 1.4, min: [-3, 0, -2], max: [3, 2.8, 2] }); // the room's two corners
scene.add(glass.mesh);
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A magic mirror: a door of quicksilver that ripples when it is touched

`createLiquidMirror` of `rendering/mirrors/liquid-mirror.js` ([Parts](part.md)). A door of standing liquid metal (`createLiquidMirror`): a round-headed opening filled from its threshold to its crown with a mirror that is never quite still. What touches it sends a ring out over its face, past the frame, and the ring comes back in and closes where it began. The face gives back the room before it without a second draw of the scene: each pixel follows the view reflected off the moving surface to the floor, wall or vault it meets, past the room's lights and past the people standing there, who show as the dim, wavering shapes a bad mirror makes of them. It hides whatever is put through it, from both sides.

```js
import { createLiquidMirror } from 'roamwright/rendering/mirrors/liquid-mirror.js';

const door = createLiquidMirror({ width: 3, height: 4, front: { min: [-5, 0, 0], max: [5, 6, 12] } });
scene.add(door.mesh);
door.update(seconds);
door.touch(0.5, 1.2);
```

**Gives back:** `touch` starts a ring at a point of the face (metres across from its middle and up from the threshold); `show` stands a person of `tall` metres at a world point in the reflection (0 takes them out of it); `inside` tells whether a point of its plane lies in the opening; `update` sets its clock and the room's light; `still` quiets it. **Ends:** `dispose()`.

## A reflection on misty water that stays sharp, and does not jump between two waters in a held shot

`withoutMist` of `rendering/mirrors/mirror-pass.js` ([A world](world.md)). What goes on round a mirror's own pass, and when it may change hands. The mist over water is lowered to where the light's folded path sees it and the picture's depth softening is let go, so the reflection is as sharp as the thing reflected; and in a scene the mirror stays with the water it was given to until a cut, so that a held shot never shows its reflection changing hands.

```js
import { mirrorTurns, withoutMist } from 'roamwright/rendering/mirrors/mirror-pass.js';

const aroundRender = withoutMist({ mistNow: () => ({ level: 0, depth: 12, thick: 0.4 }), setMist, softness: sceneDepth.uSoft });
// the reflection is made with { aroundRender }, and drawn once a frame:
const render = mirrorTurns({ render: renderMirror, cuts, now: () => ({ space: 'harbour', enabled: true, frame }) });
```

**Gives back:** The reflection's `aroundRender`.

## A sea, a lake or a river as a mirror is told of it

`sampleLake` of `rendering/mirrors/planar-water-bodies.js` ([Parts](part.md)). The shapes of water a planar reflection is offered (`createPlanarReflection`'s `registerWater`): where a body of water lies, sampled as the points weighed for its share of the view and the cells the mirror is drawn over. A world gives each body's outline (a height grid, a sea's test, a lake's ellipse, a river's line, a rectangle, or the water sheets of a space) and adds its own tuning (id, uniforms, materials, fades and priorities) to what these return.

```js
import { sampleLake } from 'roamwright/rendering/mirrors/planar-water-bodies.js';

const pond = sampleLake({ x: 0, z: 0, rx: 60, rz: 40, level: 4 }, (x, z) => 4 - 3 * (1 - Math.hypot(x / 60, z / 40)));
```

**Gives back:** `{ bounds, samplePoints, patchArea, waterCells, cellSize, cameraInside }`, or null where it is dry.

## A water mirror that draws only the part of the picture where water is

`waterClipY` of `rendering/mirrors/planar-water-fit.js` ([Matter and motion](matter.md)). Projection and scissor fitting for planar water reflection: visible-cell rectangles, sphere culling and target sizing.

```js
import * as THREE from 'three';
import { waterClipY } from 'roamwright/rendering/mirrors/planar-water-fit.js';

const lowest = waterClipY(new THREE.Matrix4().setPosition(0, 3, 0).elements, 1); // what lies under it is not drawn
```

**Gives back:** The height in the mesh's own measure, metres.

## How far off a lake is, to spare its mirror

`distanceToBounds` of `rendering/mirrors/planar-reflection-options.js` ([A world](world.md)). Default configuration, water-body option normalization, and pure math helpers for `createPlanarReflection` (`rendering/mirrors/planar-reflection.js`).

```js
import { distanceToBounds } from 'roamwright/rendering/mirrors/planar-reflection-options.js';

const metres = distanceToBounds({ minX: 0, maxX: 40, minZ: 0, maxZ: 60 }, { x: 50, y: 0, z: 30 }, 0);
```

**Gives back:** Distance to the bounds in metres (`0` when inside or when `bounds` is null).

## People or boats that are drawn in the water's mirror only where they stand

`initMirrorBounds` of `rendering/mirrors/mirror-bounds.js` ([Matter and motion](matter.md)). Zero-allocation world-space bounding-sphere helpers (`userData.mirrorBounds`) for dynamic unculled `InstancedMesh` batches so planar reflection passes can cull them outside the water mask.

```js
import * as THREE from 'three';
import { growMirrorBounds, initMirrorBounds, resetMirrorBounds } from 'roamwright/rendering/mirrors/mirror-bounds.js';

const boats = new THREE.InstancedMesh(geometry, material, 40);
initMirrorBounds(boats);
resetMirrorBounds(boats); // each frame, and then for each that is placed:
growMirrorBounds(boats, 12, 0, -30, 4, 6);
```

## Seas, lakes, rivers and harbours that mirror what stands over them

`createMirroredWaters` of `rendering/mirrors/mirrored-waters.js` ([Groups and places](place.md)). The waters a planar reflection is offered, of a whole land or of a single coast: how each is sampled (`planar-water-bodies.js`), from how far and how high its reflection still counts, and what it is weighed by against the others in view. Hand it the reflection's own `registerWater`; from then on the mirror belongs, frame by frame, to the water that fills most of the view.

```js
import { createMirroredWaters } from 'roamwright/rendering/mirrors/mirrored-waters.js';
import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';

const { registerWater } = createPlanarReflection({ camera, renderer, scene, drawnSize }),
  mirrored = createMirroredWaters({ registerWater, materials: () => [water.material] });
mirrored.openWater({ id: 'bay', space: 'coast', level: 0, uniforms: water.material.uniforms, minX: -900, maxX: 900, minZ: 0, maxZ: 1400, groundAt });
```

**Gives back:** `landWaters` offers all of the land's, once it is baked: its `sea` level, and the uniforms of its `open` water and of its `streams`. `openWater` offers one water by itself, a coast, a harbour or a flood: `id`, the `space` it lies in, `level` in metres where it is sampled, `levelNow` its level now for one that rises, `stands` whether it stands at all now, its `uniforms`, more `materials` of its own, `minX`, `maxX`, `minZ` and `maxZ` where it is looked for, a point every `step` metres, where `groundAt` lies under it, and none further than `maxCellDistance` metres from the eye (0 for no limit).

## Water that mirrors what stands about it

`createPlanarReflection` of `rendering/mirrors/planar-reflection.js` ([A world](world.md)). Screen-budgeted planar water reflection pass with multi-body ownership, terrain line-of-sight checks, hysteresis, scene cut locking and mist-floor hooks.

```js
import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';

const mirror = createPlanarReflection({ renderer, scene, camera, now: () => ({ space: 'world', enabled: true, frame: 0 }) });
```

**Made of:**

- `rendering/mirrors/hidden-materials.js`: The materials a mirror must not see while its picture is drawn: hidden for the one drawing, and shown again as they were.
- `rendering/mirrors/planar-water-registry.js`: Water-body registration and reflection-owner selection for planar reflection.
- `rendering/mirrors/water-cell-clip.js`: Which part of a mirror one square of water shows, so that no more than that is drawn.
