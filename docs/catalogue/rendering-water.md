---
title: rendering/water
---

# rendering/water

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/water/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bay, a lake or a flood chopped up by a storm, until it calms

`createWaterChop` of `rendering/water/water-chop.js` ([Parts](part.md)). Water chopped up by a wind: short, silty crests in ranks that run in at a shore, rise as they come and are spent at the waterline. Each is a low ridge, steeper on the side it runs to, its crest torn into foam. All of them are one draw. The sheet they lie on is the world's own; let the group sink under it, and the water is still.

```js
import { Scene } from 'three';
import { createWaterChop } from 'roamwright/rendering/water/water-chop.js';

const scene = new Scene();
const chop = createWaterChop({ count: 200, near: 4, far: 60, half: 40, shore: x => 9 + (x * x) / 56, parent: scene });
chop.update(2.5); // each frame, the seconds
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A flood that comes over a plain, a burst dam, a great wave running up a shore

`createSurgeFront` of `rendering/water/surge-front.js` ([Parts](part.md)). The front of a flood running over a land: a wall of churned water with a ragged lip and a crest that breaks white, falling back to deep water behind it, which thins out over the last of the way to its sides and to where it came from. Laid anew for each moment, in place.

```js
import { Scene } from 'three';
import { createSurgeFront } from 'roamwright/rendering/water/surge-front.js';

const scene = new Scene(), front = createSurgeFront({ from: -120, to: 120, back: -200, ground: (x, z) => 0.02 * z });
scene.add(front.mesh);
front.at(-40, { clock: 1.5, high: 9 }); // its lip has come to z = -40
```

**Gives back:** `at` lays it with its lip at that z, `high` metres over the land, wavering with `clock`, seconds; the water behind the lip lies no higher than `top`, level, as it fills a basin. `fade` is how much of it one sees.

## A green lake, a brook and another land's sea from the one water I have

`tintedWater` of `rendering/water/water-variants.js` ([Parts](part.md)). One water made into another without a program of its own where that can be: a sea of another tint, a stream with its ripples, and the water of a second land, which shares with the first all that is the page's and has a level, a depth and a shore of its own.

```js
import * as THREE from 'three';
import { seaParameters } from 'roamwright/rendering/water/sea-shaders.js';
import { createWakes } from 'roamwright/rendering/water/wakes.js';
import { createWaterMaterials } from 'roamwright/rendering/water/water-material.js';
import { rippledStream, tintedWater } from 'roamwright/rendering/water/water-variants.js';

const { waterMat, streamMat } = createWaterMaterials({ depthRect: new THREE.Vector4(0, 0, 0.01, 0.01), level: 3, seaParameters: seaParameters({ moleCount: 0, quayCount: 0, moleReach: 1, moleWidth: 6 }), wakes: createWakes() });
const lake = tintedWater(waterMat, [0.8, 1.3, 0.9]); // greener
const brook = rippledStream(streamMat, { speed: 1.5, rapidSpeed: 3 });
```

**Made of:**

- `rendering/water/water-turbidity.js`: Optional inland water turbidity specialization for open-water shader variants.

## A lake or a pool in a cavern with a light under it

`createLitLake` of `rendering/water/lit-lake.js` ([Parts](part.md)). A lake lit from below: still as glass, in a cavern or under a keep, a light welling up through it unevenly and as slowly as breath. Seen aslant it is dark, from above one looks into it.

```js
import { Scene } from 'three';
import { createLitLake } from 'roamwright/rendering/water/lit-lake.js';

const scene = new Scene();
const lake = createLitLake({ wide: 40, long: 26, deep: [0.01, 0.11, 0.11], bright: [0.05, 0.5, 0.42], parent: scene });
lake.mesh.position.set(0, -12, 0);
lake.update(3); // each frame, the seconds
```

**Gives back:** `mesh`, `update`.

## A lake, a sea or a stream to be drawn where it stands

`waterMesh` of `rendering/water/water-meshes.js` ([Parts](part.md)). Sheets and ribbons of water as meshes: on the layer of the waters, which mirrors leave out, drawn after the land and never moving.

```js
import { waterMesh } from 'roamwright/rendering/water/water-meshes.js';
import { waterPlane } from 'roamwright/rendering/water/water-material.js';

const lake = waterMesh(waterPlane(200, 120), material, { y: 4.5 });
```

**Gives back:** The mesh.

## A lake's sheet, and a river that runs into it without a seam

`lakeSheet` of `rendering/water/still-water.js` ([Parts](part.md)). A land's still water where it meets its shore and the rivers that run into it: a lake's sheet of water for the open-water material (`water-material.js`), fading under its shore; and a river's ribbon where it runs into a lake, or into the sea, carried on past the river's end over the still water until it has faded out, or let go where its river comes to nothing on dry land. The ribbon's line and levels are made here; its geometry by `streamGeometry` (`geometry/land/stream.js`), which takes them.

```js
import { lakeSheet } from 'roamwright/rendering/water/still-water.js';

const lake = { x: 0, z: 0, rx: 120, rz: 80, level: 4 },
  { position } = lakeSheet(lake).attributes;
```

## A leaking dam, a failing dyke or spouts, moving and with their spray

`createWaterJets` of `rendering/water/water-jets.js` ([Groups and places](place.md)). Jets of water out of a wall (`geometry/land/water-jet.js` says how each is thrown), with the mist where they strike, drawn in the materials of falling water, all of them in two draws.

```js
import * as THREE from 'three';
import { createWaterJets } from 'roamwright/rendering/water/water-jets.js';

const time = { value: 0 },
  { strikes } = createWaterJets({ parent: new THREE.Group(), jets: [{ x: 0, y: 7, z: 2, speed: 3, thick: 0.5, foot: 0 }], time });
time.value += 1 / 60; // each frame
```

**Gives back:** `strikes`: where each lands, how broad and with what speed. **Ends:** `dispose()`.

## A pool of still, dark water in a basin or a hollow

`addStillPool` of `rendering/water/still-pool.js` ([Parts](part.md)). Still water or another liquid lying flat in a basin, a spring or a hollow: dark and glossy, one mesh, without waves or a mirror.

```js
import { addStillPool } from 'roamwright/rendering/water/still-pool.js';

addStillPool(scene, { x: 4, y: 0.3, z: -2, width: 3.2, depth: 2.4 }); // a round one
addStillPool(scene, { x: 9, y: 0.3, z: -2, width: 3, depth: 5, square: true, material }); // within a kerb, in the page's own water
```

## A pool or a basin that mirrors the trees, houses and people about it

`createBasinMirror` of `rendering/water/basin-mirror.js` ([A world](world.md)). What stands about a pool, mirrored in it: the engine's flat mirror (`planar-reflection.js`) laid on the water of basins (`basin-water.js`). One sheet at a time, the one the viewer is nearest to and has in view; the others, and all of them from afar, mirror the sky alone as they do without it.

```js
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createBasinMirror } from 'roamwright/rendering/water/basin-mirror.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';

const basins = [basinArea({ points: roundOutline(0, 0, 5), y: 0 })],
  water = createBasinWater({ parent: scene, basins }),
  mirror = createBasinMirror({ renderer, scene, camera, basins, material: water.mesh.material });
let frame = 0;
mirror.draw(frame++); // before each frame, when the camera stands where the frame is seen from
```

**Gives back:** `size`, when the screen's size has changed. **Ends:** `dispose()`. **Costs:** what the pool can show is drawn a second time, at `scale` of the screen, while the viewer is within `reach` of it; else nothing **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A pool or a bowl that mirrors stars that are not there

`createStarWater` of `rendering/water/star-water.js` ([Matter and motion](matter.md)). Water that holds a night sky whatever sky is over it: stars and a faint cloud of light in an inky black, for the pool of a dream, a seer's bowl or a well into another world. It is painted once and lit by nothing.

```js
import { Object3D } from 'three';
import { addStillPool } from 'roamwright/rendering/water/still-pool.js';
import { createStarWater } from 'roamwright/rendering/water/star-water.js';

const court = new Object3D();
addStillPool(court, { y: 0.4, radius: 4.2, segments: 48, material: createStarWater() });
```

**Gives back:** Unlit, and no fog lies on it.

## A ring that spreads on the water where something fell in

`createRippleRingMaterial` of `rendering/water/ripple-ring.js` ([Matter and motion](matter.md)). The stuff of one ring that spreads on water: a dark trough behind a bright crest, growing and fading by itself from the moment written with it.

```js
import { createRippleRingMaterial } from 'roamwright/rendering/water/ripple-ring.js';

const ring = createRippleRingMaterial({ time: { value: 0 } });
```

## A sea, a lake or a stream one can see into

`createWaterMaterials` of `rendering/water/water-material.js` ([Parts](part.md)). Shader materials and vertex attributes for open water and flowing streams.

```js
import * as THREE from 'three';
import { seaParameters } from 'roamwright/rendering/water/sea-shaders.js';
import { createWakes } from 'roamwright/rendering/water/wakes.js';
import { createWaterMaterials } from 'roamwright/rendering/water/water-material.js';

const walls = seaParameters({ moleCount: 0, quayCount: 0, moleReach: 0, moleWidth: 0 }),
  { waterMat, streamMat } = createWaterMaterials({
    depthRect: new THREE.Vector4(-500, -500, 1000, 1000),
    level: 0,
    seaParameters: walls,
    wakes: createWakes(),
  });
```

**Made of:**

- `rendering/water/rain-rings.js`: The rings that raindrops make on open water, as text for the water's shader: more of them the harder it rains, and none beyond forty metres, where nobody could see them.
- `rendering/water/stream-flow.js`: Running water: ripples that travel downstream, and the white water of a steep reach.
- `rendering/water/water-reflection-taps.js`: How the water's shader reads its mirror: one look for smooth water, a few spread up and down for rough.

## A sheet of water that fills a shore I drew

`waterShape` of `rendering/water/water-shape.js` ([Groups and places](place.md)). Open water filling a closed shoreline.

```js
import * as THREE from 'three';
import { waterShape } from 'roamwright/rendering/water/water-shape.js';

const lake = new THREE.Mesh(waterShape([[0, 0], [30, 4], [24, 28], [-6, 20]]), material);
```

**Gives back:** One flat sheet at y = 0, every face looking up.

## A sheet of water, clear at its edge and dark where it is deep

`createSimpleWater` of `rendering/water/water-simple.js` ([Matter and motion](matter.md)). Lightweight single-plane procedural water without planar reflections: vertex-coloured depth tinting from a caller-supplied bed depth function plus animated gentle surface wave shimmer.

```js
import { createSimpleWater } from 'roamwright/rendering/water/water-simple.js';

const water = createSimpleWater({ width: 400, depth: 400, level: 0, depthAt: (x, z) => Math.max(0, z * 0.1) });
scene.add(water.mesh);
water.timeUniform.value = seconds; // once a frame
```

**Gives back:** `mesh`, `material`, `timeUniform`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [small-world-land.js](../../examples/small-world-land.js).

## A ship that lies in the water, not on the picture of it

`createHullWater` of `rendering/water/hull-water.js` ([Parts](part.md)). The water as it meets the hulls near the eye. A sheet of water is drawn flat, its waves only in its light, so a hull's waterline was ruled along her side and she seemed to stand on the picture of a sea. Each of the nearest hulls is given a collar of water (geometry/people/hull-collar.js) in the very material of the sheet she floats on: there the waves rise and wash along her planking, with foam where they slap it, her shade on the water, and her side seen in it where no mirror is drawn (`HULL_WATER_GLSL`, read by water-material.js).

```js
import { createHullWater } from 'roamwright/rendering/water/hull-water.js';

const collars = createHullWater({ scene, camera, elapsed: () => performance.now() / 1000 });
```

**Gives back:** `update` each frame, once the world matrices are worked out; `forget` lets go of what was listed (a place was left).

## A spring at the head of a stream, with wet earth and stones about it

`meshSprings` of `rendering/water/stream-springs.js` ([Groups and places](place.md)). Where a stream comes out of the ground: the water and the wet earth round it.

```js
import { planSprings } from 'roamwright/geometry/land/stream-springs.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { meshSprings } from 'roamwright/rendering/water/stream-springs.js';

const stream = { fine: Array.from({ length: 16 }, (_, i) => [0, i * 4]), level: new Float32Array(16).fill(0.2), w: 5 };
const plans = planSprings({ rivers: [stream], ground: groundAt, noise: createNoise(3).vnoise, random: mulberry32(11) });
meshSprings({ plans, parent: scene });
```

**Gives back:** Added meshes, in spring order.

## A waterfall

`createRiverFalls` of `rendering/water/river-falls.js` ([Groups and places](place.md)). The falls of a world's rivers, from their lines: the falling water, its wet rock and mist (`rendering/water/falling-water`), and the boulders beside it, all the falls that run by one clock in one set of materials.

```js
import * as THREE from 'three';

const ground = (x, z) => 30 - Math.min(30, Math.max(0, x) * 2);
const points = Array.from({ length: 40 }, (_, i) => [-60 + i * 4, 0]);
const levels = points.map(([x, z]) => ground(x, z) + 0.3);
const addFalls = createRiverFalls({
  stone: { geometry: new THREE.DodecahedronGeometry(), material: () => new THREE.MeshStandardMaterial() },
  colours: { wet: [0.2, 0.18, 0.15], dry: [0.4, 0.36, 0.3], driftwood: [0.4, 0.4, 0.36] },
});
const [falls] = addFalls(new THREE.Group(), { rivers: [{ points, levels, width: 8 }], ground, clock: { value: 0 } });
console.log(falls.length); // 1
```

**Gives back:** Puts the falls of rivers that are seen together into `parent`, one mesh of each kind for them all, and returns the reaches where each river falls, for its ribbon to give way there: `rivers` as `createWaterfalls` takes them (a river may give its water's `surface` at a share of its line, 0 to 1, in place of `levels`, and need give no `seed`), `ground` the rock's height at a place, `clock` the uniform with the water's time, and `shape` changes to the shape of the falls.

## A waterfall in a river, with its white water, wet rock and mist

`createWaterfalls` of `rendering/water/falling-water.js` ([Parts](part.md)). Falling water: rivers' falls over their rock (`and the sheets a fountain's bowls let down ({@link createFallingWaterSheets`), in one material. Its marks are carried down by the water itself: each place knows how many seconds ago its water left the lip, so they start close together, are drawn out as it gains speed, and never repeat.

```js
import { createWaterfalls } from 'roamwright/rendering/water/falling-water.js';

const falls = createWaterfalls({
  ...{ parent: scene, ground: (x, z) => (x < 0 ? 4 : 0) },
  rivers: [{ points: Array.from({ length: 20 }, (_, i) => [i - 10, 0]), levels: Array.from({ length: 20 }, (_, i) => (i < 10 ? 5 : 0.6)), width: 3 }],
});
```

**Gives back:** `reaches`: the falls of each river; `stones`: the boulders of all, as rows for `meshStreamBanks`. **Ends:** `dispose()`.

## Boulders and driftwood along a stream

`meshStreamBanks` of `rendering/water/stream-banks.js` ([Groups and places](place.md)). Stones and driftwood along a stream's edge.

```js
import * as THREE from 'three';
import { planStreamBanks } from 'roamwright/geometry/land/stream-banks.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { meshStreamBanks } from 'roamwright/rendering/water/stream-banks.js';

const level = Float32Array.from({ length: 40 }, (_, i) => 30 - i * 0.6);
const river = { fine: Array.from({ length: 40 }, (_, i) => [0, i * 3]), bed: level.map(y => y - 0.4), level, w: 6 };
const plans = planStreamBanks({ rivers: [river], waterLevel: 0, ground: (x, z) => 28 - z * 0.2 + Math.abs(x) * 0.25, random: mulberry32(3) });
meshStreamBanks({ plans, stone: { geometry: new THREE.DodecahedronGeometry(1), material }, log: { geometry: new THREE.CylinderGeometry(1, 1, 1, 7), material }, parent: scene });
```

## Breakers over a reef or a bar at a river's mouth

`createReefSurf` of `rendering/water/reef-surf.js` ([Parts](part.md)). The surf on a reef in hard weather: short, steep combs with torn white lips, in ranks that rise, run in and break one after another. A lane through the middle may be left open, for a boat. (A sea's own swell at its shore is the water's; one great wave alone is `comber` of geometry/land/comber.js.)

```js
import { MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { createReefSurf } from 'roamwright/rendering/water/reef-surf.js';

const surf = createReefSurf({ material: new MeshLambertMaterial({ vertexColors: true }), lane: 6, random: mulberry32(9) });
scene.add(surf.group); // the reef lies along x, the sand towards -z
onFrame(seconds => surf.tick(seconds));
```

**Gives back:** `tick` moves it on by so many seconds.

## Brown water where a river runs into the sea

`setSeaPlume` of `rendering/water/sea-plume.js` ([Matter and motion](matter.md)). Suspended sediment in the open sea off a river's mouth.

```js
import { setSeaPlume } from 'roamwright/rendering/water/sea-plume.js';

setSeaPlume(sea, { mouth: { x: 0, z: 0 }, direction: [1, 0], length: 900, halfWidths: [40, 260], color: [0.2, 0.16, 0.1] });
```

## Rings on a pool or a pond where a hand, a stone or a foot touches it, at a moment of a film's own

`createWaterRings` of `rendering/water/water-rings.js` ([Parts](part.md)). Rings that spread on water from where something went in, came out or stirs: a hand, a stone, an oar's blade, the first drops of rain. Each grows and fades by itself; the oldest gives way to the next.

```js
import { Object3D } from 'three';
import { createWaterRings } from 'roamwright/rendering/water/water-rings.js';

const pond = new Object3D(), rings = createWaterRings({ parent: pond, seconds: 2.6, reach: 0.8 });
rings.spread(0.4, 0.2, -1); // now, there, at the height of the water
rings.update(1 / 60); // every frame
```

**Gives back:** `spread` begins one, metres in the parent's frame; `clear` stills the water at once.

## Splashes: drops that an oar, a wave or a leap throws up

`createThrownWater` of `rendering/water/thrown-water.js` ([Parts](part.md)). Drops thrown up by a breaking wave, an oar or a leap, each on its own arc.

```js
import { createThrownWater } from 'roamwright/rendering/water/thrown-water.js';

const drops = createThrownWater({ count: 40 });
scene.add(drops.mesh);
drops.throwUp({ x: 1, y: 0, z: 3, count: 12, up: 2, out: 0.5, time: seconds });
drops.update(seconds + 0.1); // each frame
```

**Gives back:** `mesh`, `throwUp`, `update`.

## Still pools lying about on ice, rock or mud

`createOpenPools` of `rendering/water/open-pools.js` ([Groups and places](place.md)). Pools that lie in the open and only mirror the sky: melt on an ice field, rain on a flat rock, brine on a salt pan. Each has a ragged outline of its own and thins out to nothing at its edge, so that it lies in the ground and not on it. All of them are one draw.

```js
import * as THREE from 'three';
import { createOpenPools } from 'roamwright/rendering/water/open-pools.js';

createOpenPools({ parent: new THREE.Group(), pools: [{ x: 0, y: 0.05, z: -12, wide: 14, deep: 9 }], sky: 0x8a96a0, depth: 0x4a5a64 });
```

## Stones and wet earth at the edge of a lake

`lakeShore` of `rendering/water/shore-shaders.js` ([Matter and motion](matter.md)). The ground at the edge of the water: loose stones, and the shore of a lake or any still water. The sea's beach, with its swell and swash, is in sea-shaders.js.

```js
import { lakeShore } from 'roamwright/rendering/water/shore-shaders.js';

const glsl = lakeShore({ level: '4.0' }); // a step of the ground's fragment shader
```

## Swell, surf and wet sand on a coast

`seaBody` of `rendering/water/sea-shaders.js` ([Matter and motion](matter.md)). The shader parts of a sea: its waves, the foam of its surf and the wet sand it leaves.

```js
import { seaBody } from 'roamwright/rendering/water/sea-shaders.js';

const glsl = seaBody({ surf: [0.1, 0.14, 0.13] }); // a step of the water's fragment shader
```

## The depth of a sea or a flood before a coast of my own, for the water's material

`waterDepthMap` of `rendering/water/depth-map.js` ([Parts](part.md)). The map a water's material reads its bed from, out of the depth channel of a sheet (`raisedWaterDepth`, or a baked land's own), and where that map lies: for a sea before a coast of its own, a flood, a lake raised by a dam.

```js
import { raisedWaterDepth } from 'roamwright/geometry/land/land-sheet.js';
import { waterDepthMap } from 'roamwright/rendering/water/depth-map.js';

const grid = { x0: -60, z0: 0, cols: 61, rows: 41, step: 2 };
const bytes = raisedWaterDepth({ ...grid, level: 0.5, ground: (x, z) => 2 - z / 10, sea: true });
const { depth, rect } = waterDepthMap(bytes, grid); // the uniforms uDepth and uDepthR of a water's material
```

**Gives back:** The texture, the offset and scale that take a place of the world into it, and the corner its first texel begins at.

## The sea or a lake running out through a gap in a wall or a dyke, a weir's head, a sluice that has given way

`createRaceSheet` of `rendering/water/race-sheet.js` ([Parts](part.md)). A sheet of open water that runs together to a gap and over its lip: calm out to the horizon, then racing down a narrow way in standing waves that break white towards the drop. A breach in a dyke or a sea wall, the head of a weir, a sluice. The sheet carries what a stream's water reads (`rippledStream`, water-variants.js), so its foam and its ripples go with the current.

```js
import { createRaceSheet } from 'roamwright/rendering/water/race-sheet.js';

const sheet = createRaceSheet({ x: 308, lip: 1496, from: 1314, to: 1336, open: 9000 });
console.log(sheet.attributes.aFlow.itemSize); // 3
```

**Gives back:** With `aCurrent`, `aFlow` and `aBank`.

## The water and the jets of a fountain, a basin or a pool of any outline

`createBasinWater` of `rendering/water/basin-water.js` ([Groups and places](place.md)). The water of basins and pools of any outline (`basinArea`, geometry/ground/basin.js): clear when one looks down into it, a mirror of the sky from the side, stirred by a light wind, with rings that run out from where its jets fall back; and those jets. All sheets are one draw, the jets two more.

```js
import * as THREE from 'three';
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';

const pool = basinArea({ points: roundOutline(0, 0, 5), y: 0, jets: [{ x: 0, z: 0, high: 2 }] }),
  water = createBasinWater({ parent: new THREE.Group(), basins: [pool] });
water.update(1 / 60); // each frame, the seconds since the last
```

**Gives back:** `strikes`: where the jets fall in, for a sound there; `setJets` turns the fountain off and on. **Ends:** `dispose()`. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## The wave and the foam behind a boat under way

`createWakes` of `rendering/water/wakes.js` ([Parts](part.md)). The wakes of moving hulls on the water: the wedge of waves behind each and its foam, for the nearest few.

```js
import { createWakes } from 'roamwright/rendering/water/wakes.js';

const wakes = createWakes();
```

**Gives back:** `followWake(object, length, beam, velocity, beaten)` for each hull, `updateWakes(dt, eye)` once a frame, and the shader text and uniforms for the water's material.

## The white water of a fountain, a hydrant or a burst main, as drops that fly and fall back

`createThrownDrops` of `rendering/water/thrown-drops.js` ([Groups and places](place.md)). Water thrown up as a fountain throws it: no smooth rod but a crowd of drops, close and white where they leave the nozzle, torn apart as they rise, slow at the top and falling back as beads, each splashing up small ones where it strikes. Every drop flies as a thrown thing does; the card works out where each is, so a hundred jets are one draw.

```js
import * as THREE from 'three';
import { createThrownDrops } from 'roamwright/rendering/water/thrown-drops.js';

const time = { value: 0 },
  drops = createThrownDrops({ parent: new THREE.Group(), jets: [{ x: 0, y: 0.4, z: 0, speed: 6, rises: Math.PI / 2, foot: 0.4, thick: 0.08 }], time });
time.value += 1 / 60; // each frame
```

**Gives back:** `mesh`, `count`, `dispose`. **Ends:** `dispose()`. **Costs:** One draw; four corners a drop.

## To stand or swim under the water of a shallow and see it close overhead

`createWaterVeil` of `rendering/water/water-veil.js` ([Parts](part.md)). Water seen from within, near a shore: thin sheets one over another between the bed and the surface, each fainter and darker than the one above, that follow the bed and close to nothing where it rises out of the water. One draw. For a scene under the surface of a shallow, where the sea's own sheet is seen only from above.

```js
import { createWaterVeil } from 'roamwright/rendering/water/water-veil.js';

const veil = createWaterVeil({ parent: scene, ground: (x, z) => 0.1 * z - 2, level: 0, area: [-30, -48, 30, -14] });
veil.visible = false; // once the lens is out of the water
```

## Water in turmoil over one spot of a pond or a mere: something sinks, drowns or rises there

`stirredWater` of `rendering/water/stirred-water.js` ([Parts](part.md)). A sheet of still water that something stirs from below: a few steps of it whirl, heap up and foam about one place, and the rest lies calm to the horizon. The outer squares of the same sheet are stretched, so that it is one draw and has no seam. It is drawn with a material of water that reads a stream's current (`aCurrent`, `aFlow`, `aBank`; `streamWater` of terrain and rendering/water).

```js
import { stirredWater } from 'roamwright/rendering/water/stirred-water.js';

const sheet = stirredWater({ wide: 4, span: 400, reach: 1.6 }); // a geometry, about the place that is stirred
console.log(sheet.attributes.aCurrent.count);
```

## Water that takes the light of the hour, the rain and the wind

`lightInWater` of `rendering/water/water-light.js` ([Wholes](whole.md)). The day on a land's waters, once a frame: the sun and the sky they mirror, the rain and the gusts on them, and the light within them.

```js
import { lightInWater, lightWaters } from 'roamwright/rendering/water/water-light.js';

const within = lightInWater(0, 0.3); // by night, under a moon that gives open ground 0.3 of a clear noon's light
const eachFrame = (waters, light) => lightWaters(waters, { ...light, within });
```

## Waves that break on the beach of a small bay, and run up its sand

`createBeachSurf` of `rendering/water/beach-surf.js` ([Parts](part.md)). The beaches of a bay whose shore is a formula: the swash runs up the sand and drains back over wet, glossy sand with a lace of foam at its front and a tide line at its highest reach, and the swell breaks into white water over the last metres of the shoals, in time with the swash. For a place of its own whose ground is one mesh; a whole land's sea has its surf in its water (`sea-shaders.js`).

```js
import * as THREE from 'three';
import { createBeachSurf } from 'roamwright/rendering/water/beach-surf.js';

const surf = createBeachSurf({
  coast: x => 40 + 6 * Math.sin(x / 30), // the shore's z at x: the sea lies beyond it
  groundAt: (x, z) => (40 - z) * 0.08,
  uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
});
const sand = surf.sand(); // its mesh carries `aBeach`, from surf.beachAt
const bay = new THREE.Group();
surf.breakers(bay, [[-200, -20], [20, 200]]); // none before the quay between them
```

**Gives back:** `beachAt` is how much of the shore a point so many metres inland is, for the ground's `aBeach`; `sand` lays the swash into the ground's standard material (a plain one of vertex colours, if none is given), before anything else patches it; `breakers(parent, [[from, to], ...], dress)` lays the white water along those stretches of the shore, its material handed to `dress` first.

## Inner parts that several share

- `rendering/water/water-waves.js`: The wind waves of open water and streams (motion/weather/wind-waves.js) as the shaders work them out: the slopes a pixel can resolve, the rest of them as roughness, and how high the long ones lift the water.
