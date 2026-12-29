---
title: rendering/shadows
---

# rendering/shadows

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/shadows/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A lamp's shadow drawn again only when something near it has moved

`createCasterMotion` of `rendering/shadows/caster-motion.js` ([Parts](part.md)). Tells whether anything that throws a shadow near a lamp has moved, so that the lamp's shadow is drawn again only when it has.

```js
import { createCasterMotion } from 'roamwright/rendering/shadows/caster-motion.js';

const motionNear = createCasterMotion({ scene, elapsed: () => performance.now() / 1000 });
```

**Gives back:** `stirsOf`, `forget`.

## A lamp's shadow of walls and furniture for the price of what moves

`createStaticPointShadow` of `rendering/shadows/static-point-shadow.js` ([Parts](part.md)). Draws a lamp's shadow of the walls and furniture once, and only what moves each time after.

```js
import * as THREE from 'three';
import { createStaticPointShadow } from 'roamwright/rendering/shadows/static-point-shadow.js';

const lamps = createStaticPointShadow(renderer);
lamps.keep(new THREE.PointLight(0xffc890, 40)); // the walls about it are marked still (`markStill`)
```

**Gives back:** `keep` marks what stands still; `stale` tells whether the kept shadow must be drawn again. **Ends:** `dispose()`.

## A sharp shadow under the people a film looks at

`createShadowMiddle` of `rendering/shadows/shadow-middle.js` ([Parts](part.md)). Where the sun's near shadow is laid: about the viewer, or about what a film looks at while it is near enough to be all in one map.

```js
import { createShadowMiddle } from 'roamwright/rendering/shadows/shadow-middle.js';

const middleOf = createShadowMiddle({ eye: camera.position, ground: () => 0 });
middleOf({ range: 90, focus: { x: 40, z: 0, r: 12, frame: 7 } }, 8); // about the forty metres off that a shot was set on
```

**Gives back:** Give it the shadow's `range` in metres, the `focus` with its radius `r` and the `frame` it was named in, and the frame now. It gives a point on the ground, always the same object.

## A sun's shadow drawn once for what stands, and each frame for what moves

`createStillSunShadow` of `rendering/shadows/still-sun-shadow.js` ([A world](world.md)). The sun's shadow of a town that stands still with people and vehicles moving in it: the shadow of what stands is drawn once and kept, and each frame only what moves is drawn over a copy of it.

```js
import * as THREE from 'three';
import { createStillSunShadow } from 'roamwright/rendering/shadows/still-sun-shadow.js';

const sun = new THREE.DirectionalLight(),
  shadows = createStillSunShadow(renderer, sun);
shadows.moves(barrier); // told once of each thing that moves
shadows.begin(); // each frame, before anything is drawn
```

**Gives back:** `moves` tells of a mesh that moves; `begin`, once a frame before anything is drawn, has the moving shadows drawn anew with the next picture; `cloud`, when the hour changes, tells whether the sun stands behind closed cloud: it then casts no shadow, and none is drawn or read. No program is built anew for it. **Ends:** `dispose()`.

## Broad or far things that cast a shadow at the high levels only

`createCastSwitch` of `rendering/shadows/cast-switch.js` ([Parts](part.md)). Casters that go into the sun's shadow map only while the quality level lets them: broad earth and a far camp, which a slow graphics card should draw once and not again for the sun. A mesh follows the level as it changes; under a watched root so does what is hung there later.

```js
import { Group, Mesh } from 'three';
import { createCastSwitch } from 'roamwright/rendering/shadows/cast-switch.js';

let high = true;
const switched = createCastSwitch({ casts: () => high }), hill = switched.mesh(new Mesh()), camp = switched.under(new Group());
high = false;
switched.changed(); // when the level has changed
console.log(hill.castShadow); // false
```

**Gives back:** `mesh(mesh)` and `under(root)` give back what they were given; one under a root casts again as it was made to, one given by itself always.

## Chairs and tables that stand on their floor and do not float over it

`footShades` of `rendering/shadows/foot-shades.js` ([Parts](part.md)). The soft dark on a floor under furniture that no sun and no baked light is fine enough to show: a field under each thing, as broad as the thing, that fades out round it, fainter the higher its underside is. One mesh for a whole room.

```js
import * as THREE from 'three';
import { footShadeMaterial, footShades, wornWays } from 'roamwright/rendering/shadows/foot-shades.js';

const room = new THREE.Group();
const shades = footShades([{ x: 2, y: 0.71, z: 3, hx: 0.6, hy: 0.03, hz: 0.4, floor: 0 }]); // the top of a table
if (shades) room.add(new THREE.Mesh(shades, footShadeMaterial()));
const worn = wornWays([{ points: [[0, 3], [0.5, 3], [1, 3], [1.5, 3]], share: 1, width: 1.2 }], { floor: 0 }); // a path many feet have dulled (`walkedLines`)
if (worn) room.add(new THREE.Mesh(worn, footShadeMaterial()));
```

**Gives back:** With four numbers to a colour, the last its strength; null where nothing casts any.

## Far shadows and the open sky's shade drawn by turns, never two in a frame

`createShadeTurns` of `rendering/shadows/shade-turns.js` ([A world](world.md)). The far shadow, the near one and the maps of the open sky by turns, so that no two of these heavy passes fall into one frame: not while the visitor walks, and not in the hidden frames of an arrival, where each has a frame of its own.

```js
import { createShadeTurns } from 'roamwright/rendering/shadows/shade-turns.js';

const page = { arrivalFrame: -1 },
  sun = { shadow: { autoUpdate: true, needsUpdate: false } };
const followShade = createShadeTurns({
  page,
  sun,
  far: (seconds, { defer }) => !defer, // createFarShadow's update: whether its map is drawn in this frame
  sky: (seconds, { defer }) => {}, // createSkyOcclusion's update
  isSkyPending: () => false,
});
followShade(1 / 60); // each frame, once the camera and the light stand
```

**Gives back:** Called once a frame.

## Feet, wheels and table legs that seem to float over the ground

`createFootShadows` of `rendering/shadows/contact-shadows.js` ([Parts](part.md)). The dark spot under whatever stands on the ground, in one draw for them all: without it a foot seems to float where the sun's shadow is too coarse to hold it down.

```js
import { createFootShadows } from 'roamwright/rendering/shadows/contact-shadows.js';

const shades = createFootShadows({ scene });
shades.begin(); // each frame
shades.add(1, 0, 2, 0.5, 0, 1); // x, y, z, how broad, how far off squared, how dark
shades.end();
```

**Gives back:** `add`, `begin`, `end`, `batch`, `mesh`, `dispose`. **Ends:** `dispose()`.

## Fewer things drawn into the sun's shadow

`createShadowCasterCulling` of `rendering/shadows/shadow-caster-bounds.js` ([A world](world.md)). Leaves out of the sun's shadow map what cannot throw a shadow into it.

```js
import * as THREE from 'three';
import { createShadowCasterCulling } from 'roamwright/rendering/shadows/shadow-caster-bounds.js';

const culling = createShadowCasterCulling(new THREE.DirectionalLight());
```

## Shadows of hills and woods a kilometre off

`createFarShadow` of `rendering/shadows/far-shadow.js` ([A world](world.md)). A second, wider shadow map for the sun: hills, towns and woods far off throw shadows too, and the near map can stay sharp round the visitor.

```js
import { createFarShadow } from 'roamwright/rendering/shadows/far-shadow.js';

const far = createFarShadow({ scene, camera, direction, ground: () => 0, config: { half: 900, depth: 3000 }, mapSize: 1024 });
```

## Soft shadows without grain

`steadyShadowFilter` of `rendering/shadows/shadow-filter.js` ([Matter and motion](matter.md)). Soft shadow edges without grain: every pixel reads the shadow map in the same pattern.

```js
import * as THREE from 'three';
import { steadyShadowFilter } from 'roamwright/rendering/shadows/shadow-filter.js';

const chunk = steadyShadowFilter(THREE.ShaderChunk.shadowmap_pars_fragment);
```

**Gives back:** The chunk with steady reads.

## The edges of shadows not to crawl while I walk or the sun turns

`createShadowSnap` of `rendering/shadows/shadow-alignment.js` ([A world](world.md)). Keeps the sun's shadow map still under a moving viewer and a turning sun, so that the edges of shadows do not crawl.

```js
import * as THREE from 'three';
import { createShadowSnap } from 'roamwright/rendering/shadows/shadow-alignment.js';

const snap = createShadowSnap();
const middle = snap(new THREE.Vector3(), eye.x, eye.y, eye.z, new THREE.Vector3(0.3, 0.8, 0.5).normalize(), 0.05, 0.05); // the map's middle, on whole texels
```

**Gives back:** `(out, x, y, z, direction, texelWidth, texelHeight, anchor) => out`: writes the snapped centre to `out`; all lengths in metres. **Shown by:** [from-map.js](../../examples/from-map.js).
