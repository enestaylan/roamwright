---
title: Matter and motion
---

# Matter and motion

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What everything is made of and moved by: skin, stone, cloth, wood, water, light; chance, a curve, a spring.

Level 1 of 6; goes into: [Parts](part.md). [All needs](README.md).

## A bone of a beast by its name, to hang something on or to move

`rememberBoneRest` of `motion/animals/quadruped-rig.js`. The skeleton a hound and a horse share: its bones by number, a rig made of them, bound to a skin, and where each bone rests.

```js
import * as THREE from 'three';
import { BONE, QUADRUPED_BONES, rememberBoneRest, restoreBoneRest } from 'roamwright/motion/animals/quadruped-rig.js';

const bones = Array.from({ length: QUADRUPED_BONES }, () => new THREE.Bone()), // a beast's own are its rig's `bones`
  jaw = bones[BONE.jaw];
rememberBoneRest(jaw);
jaw.position.y -= 0.02; // metres
restoreBoneRest(jaw); // back to where it was
```

**Gives back:** The remembered rest position.

## A broken block's bare corners, for stones drawn by the hundred or at rest on ground of your own

`brokenRock` of `geometry/stones/broken-rock.js`. Broken rock as it falls and lies: blocks parted along flat joints with their corners chipped, many small to few large, sunk in what they lie on and leaning on one another. Pure arithmetic, worker-safe.

```js
import { brokenRock } from 'roamwright/geometry/stones/broken-rock.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { position, normal, height } = brokenRock(mulberry32(7), { flat: 0.5 }); // the corners of one block, a metre across
```

**Gives back:** Three corners a triangle.

## A cheap material for the people of a crowd who are far off

`createFarCrowdMaterial` of `rendering/people/crowd-far-material.js`. What a crowd's people are drawn with from so far off that neither the weave of their clothes nor a gloss on them can be told: the plain light of day on the colours of their clothes, which costs a part of what cloth and skin do. They cast and take shadows and stand in the fog as the near ones do, and darken in the rain with them.

```js
import { createFarCrowdMaterial } from 'roamwright/rendering/people/crowd-far-material.js';

const damp = { value: 0 }; // 0 dry to 1 soaked, the world's own weather
const createFarMaterial = () => createFarCrowdMaterial({ damp }); // for `createCrowdSystem`
createFarMaterial().isMeshLambertMaterial; // true
```

## A color for a part, or a stuff with its wear

`paint` of `geometry/builder/stuff.js`. The colour of a part, and what it is made of where that is said.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';

const into = new GeometryBuilder();
const leather = paint(into, { color: 0x69493d, of: 'leather', worn: 0.4 }); // the color a shape of this builder takes
```

**Gives back:** The linear colour. **Shown by:** [scenes.js](../../examples/scenes.js).

## A cut stone whose every face catches the light on its own

`flatNormals` of `geometry/meshes/part-ops.js`. Typed-array part operations shared with GeometryBuilder: four-byte GPU padding and per-triangle flat face normals.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { flatNormals } from 'roamwright/geometry/meshes/part-ops.js';

const builder = new GeometryBuilder();
builder.box(0, 0.5, 0, 1, 1, 1, [0.2, 0.2, 0.22]);
const stone = geometryOf(flatNormals(builder.parts()));
```

## A hand that takes a thing where a hand would

`holdOf` of `geometry/props/hold-of.js`. How a thing is taken in the hand, read off its shape, for one that nobody told it of: by its middle where a hand goes round it there, by its neck, its stem or its ring where that is the narrower, and in both arms where no hand goes round it at all.

```js
import { holdOf } from 'roamwright/geometry/props/hold-of.js';

const staff = holdOf([0, 0, 0.02, 0.02, 0, -0.02, 0, 1.6, 0, -0.02, 0, -0.02, 0, 0, 0.02, 0, 1.6, 0]); // its corners, three to a triangle
staff.cup.held; // 0.83 metres up it. On a mesh's `userData`, `createSceneProps` has the mesh held so
```

**Gives back:** What `createSceneProps` reads from an object's `userData`.

## A low outcrop of bedded rock

`beddedOutcrop` of `geometry/land/bedded-outcrop.js`. Low outcrops of bedded rock: beds of uneven height parted by joints into blocks, a soft bed worn back under a hard one, and what broke off them lying on their ledges and about their feet. Pure geometry builders, worker-safe.

```js
import { beddedOutcrop } from 'roamwright/geometry/land/bedded-outcrop.js';

const near = beddedOutcrop(11),
  far = beddedOutcrop(11, true); // the same one, coarser
```

## A map baked over a stretch of ground, for its shader to read

`bakeGroundMask` of `rendering/land/ground-maps.js`. Maps a land's ground is drawn from, baked over a stretch of it: a mask of what is paved, the distance to the nearest of many lanes, any number a shader asks for at a place. A map is given with its rectangle, the vector (x, z, 1 / width, 1 / depth) by which a shader finds its place on it: `(vWP.xz - rect.xy) * rect.zw`, 0 to 1 within.

```js
import { bakeGroundMask } from 'roamwright/rendering/land/ground-maps.js';

// a round court of paving, forty metres across, fading over its last two metres
const paved = bakeGroundMask({ x: -25, z: -25, width: 50, depth: 50, step: 0.5 }, (x, z) => (20 - Math.hypot(x, z)) / 2);
```

**Gives back:** The map and its rectangle.

## A painting on a wall, flat or bent to a round one

`paintedPanels` of `rendering/rooms/painted-panels.js`. Paintings laid on the walls of a room or a court, as one mesh: frescoes, painted tiles, hangings drawn flat. Each is a flat panel, or one that follows a round wall, and shows the whole of one picture or a part of a sheet of several.

```js
import { paintedPanels } from 'roamwright/rendering/rooms/painted-panels.js';

const frescoes = paintedPanels([{ at: [0, 1, -3.96], yaw: 0, wide: 3, high: 2 }], { map: texture });
scene.add(frescoes);
```

**Gives back:** One mesh, that takes shadows and casts none.

## A rock with a level top, to sit on or to lay something on

`levelStone` of `geometry/stones/level-stone.js`. A rock with a level top to sit, stand or lay something on, cut from any stone's shape.

```js
import { levelStone } from 'roamwright/geometry/stones/level-stone.js';

const seat = levelStone(geometry, { size: [2, 2.6, 1.8], over: -0.4, top: 0.6 });
```

**Gives back:** The rock, its feet about the origin.

## A sheet of water, clear at its edge and dark where it is deep

`createSimpleWater` of `rendering/water/water-simple.js`. Lightweight single-plane procedural water without planar reflections: vertex-coloured depth tinting from a caller-supplied bed depth function plus animated gentle surface wave shimmer.

```js
import { createSimpleWater } from 'roamwright/rendering/water/water-simple.js';

const water = createSimpleWater({ width: 400, depth: 400, level: 0, depthAt: (x, z) => Math.max(0, z * 0.1) });
scene.add(water.mesh);
water.timeUniform.value = seconds; // once a frame
```

**Gives back:** `mesh`, `material`, `timeUniform`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [small-world-land.js](../../examples/small-world-land.js).

## Chance that falls the same way on every visit

`mulberry32` of `math/numbers/random.js`. Repeatable random streams and coordinate hashes for procedural placement.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(7);
random(); // from 0 to 1; the next call gives the next number, and seed 7 always the same run
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [camps-longhouse.js](../../examples/camps-longhouse.js).

## Fallen or stacked drums of columnar basalt

`columnBlock` of `geometry/land/column-drums.js`. Columns of basalt broken off and thrown down: one drum of a column, and a block split off a cliff along its columns, its drums stacked, its top a fracture. For what has fallen; a cliff or a mountain of standing columns is column-rock.js. Worker-safe: no page.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { columnBlock } from 'roamwright/geometry/land/column-drums.js';
import { TRS } from 'roamwright/geometry/builder/primitives.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const rock = new GeometryBuilder();
columnBlock(rock, { at: TRS(0, -1, 0, 1, 1, 1, 0, 0.2, 0), wide: 4, deep: 3, high: 14, random: mulberry32(7) }); // a shard on end, leaning
```

## Hills, stains and patterns that are the same on every visit

`createNoise` of `math/numbers/noise.js`. Seeded two-dimensional noise for terrain heights and seamless textures.

```js
import { createNoise } from 'roamwright';

const { fbm, tfbm } = createNoise(42);
const groundAt = (x, z) => 30 * fbm(x / 100, z / 100, 4, 7);
const grainAt = (u, v) => tfbm(u, v, 8, 3, 11);
```

**Shown by:** [stage.js](../../examples/stage.js).

## How a vehicle lies on its way, on slopes and round bends

`layOnWay` of `motion/vehicles/vehicle-rolling.js`. How a vehicle that is drawn or driven lies on its way: its body along the line between its axles, on the slope there, its foremost axle turned to where it is drawn, and a little rocking on a rough road. All of it follows from the way and the metres gone, so that a scene can be wound back. Worker-safe.

```js
import { layOnWay, pointOnVehicle, straightWay, vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const road = straightWay((x, z) => Math.sin(z / 9) * 0.5);
const lie = layOnWay(ahead => road(20 + ahead), { fore: 1.2, aft: -1.2, drawn: 3.4 }, 20, vehicleLie());
const lantern = pointOnVehicle(lie, { side: 0.9, up: 1.8, ahead: 1 });
```

**Gives back:** `lie`.

## How finely somebody is drawn at a distance, as a crowd does it

`crowdLevel` of `rendering/people/crowd-levels.js`. The levels a crowd draws its people at: the handover distances between the near, medium and light rigged forms and the shared walker beyond, widened by a zoomed camera's magnification (capped for the nearer forms).

```js
import * as THREE from 'three';
import { crowdLens, crowdLevel } from 'roamwright/rendering/people/crowd-levels.js';

const lens = crowdLens(new THREE.PerspectiveCamera(50)),
  level = crowdLevel(12 ** 2, 0, lens); // 12 m away: 3 is the finest, 0 the far form
```

## Lawns and gravel walks on a town's ground, as the shares of a map

`lawnAt` of `geometry/land/lawn-map.js`. What a map of lawns holds at a place: turf that stops a little short of what bounds the lawn, and the gravel walks across it, each with a soft edge about as wide as a texel of the map. For the bake of a town's ground. Worker-safe: no Three.js.

```js
import { lawnAt } from 'roamwright/geometry/land/lawn-map.js';

const lawn = { r: [0, 0, 8, 6], w: [[0, 6, 0, -2]] }; // 16 m by 12 m, a walk up its middle
lawnAt(lawn, 3, 1).turf; // 1: on the grass
lawnAt(lawn, 0.4, 1).walk; // 1: on the gravel
```

**Gives back:** Each 0 to 1.

## One skinned body from two, or what of it goes with a bone

`shareOn` of `geometry/people/skinned-arrays.js`. Work on a skinned body's arrays (geometry/builder/builder.js, `parts`) once it is built: how much of a point follows some bones, and one body's points put after another's. Plain arithmetic, for the workers.

```js
import { HEAD } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { appended, shareOn } from 'roamwright/geometry/people/skinned-arrays.js';

const { buildBody } = createFigureBuilder(),
  [rider, child] = [buildBody({ garb: 'tunic' }, 7, 2).parts, buildBody({ garb: 'tunic', child: true }, 8, 2).parts];
const both = appended(rider, child); // one mesh, whose last points are the child's
const onHead = shareOn(both, 0, new Set([HEAD])); // 0 to 1: how much of its first point goes with the head
```

## Open country in one mesh: turf, bare ground and rock, near by and from the air

`createCountryGroundMaterial` of `rendering/land/country-ground-material.js`. The ground of a stretch of open country, one mesh in its vertices' colours: grain and grit underfoot, plants where it is green, bare rock where it is too steep for earth to lie, and the clouds' shadows over all of it.

```js
import { DataTexture } from 'three';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createCountryGroundMaterial } from 'roamwright/rendering/land/country-ground-material.js';

const { uniforms, packedShadowGLSL } = createCloudField(),
  grain = new DataTexture(new Uint8Array(4), 1, 1),
  ground = createCountryGroundMaterial({ grain, clouds: { uniforms, shadeGLSL: packedShadowGLSL } });
```

## The inside of a building of an open place, lit by its own lamps and windows

`createIndoorKit` of `rendering/rooms/indoor-kit.js`. What a world's own building kit needs to build indoors, in a house that stands in the open: copies of its materials that read a room's baked light (`createIndoorKit`), and a sheet of darkness that hides what sits behind it (`darkVeil`). A room that is a space of its own is finished by `finishRoom` (rendering/rooms/room-space.js) instead.

```js
import { createIndoorKit } from 'roamwright/rendering/rooms/indoor-kit.js';
import { bakeRoomMeshesAsync } from 'roamwright/rendering/rooms/room-light.js';

const bounds = { x0: -4, x1: 4, y0: 0, y1: 3, z0: -6, z1: 6 }; // the room's, in the frame its walls are built in
const indoors = createIndoorKit({ stone: material, wood: material });
// its light by the hour: createRoomLightRuntime({ id: 'keep', bounds, uniforms: indoors.uniforms }), of room-light.js
// and once its walls and furniture are built into `kit`:
await bakeRoomMeshesAsync(indoors.entries(kit), worldGroup, { bounds, lamps: [{ x: 0, y: 2, z: 0 }] });
```

**Gives back:** `entries` turns the kit's filled builders into what `bakeRoomMeshesAsync` takes, a mesh to a material.

## The kinds of stuff a house is made of, to give each a material

`tagGround` of `geometry/builder/house-kit-palette.js`. The colours a house kit dresses its houses in, as a world gives them (each has a default): window light, curtains, timber, shutters, awnings and washing; the courtyard house's colours, and the kinds of stuff a house is made of. Colours are linear [r, g, b] or sRGB hex numbers, as noted.

```js
import { KIT_KEYS, tagGround } from 'roamwright/geometry/builder/house-kit-palette.js';

tagGround(kit, 2.5); // its walls stand on ground 2.5 m high
const colors = Object.fromEntries(KIT_KEYS.map(key => [key, key === 'roof' ? 0x8a4a34 : 0xcdbfa4])); // for a material each, sRGB hex
```

## The light of a low sun and the weather on a ground of my own

`createGroundLight` of `rendering/land/ground-light.js`. How a land's ground is lit, and what the weather makes of it: the sun low over it, the horizon's shadow, the sky it sees, the clouds' shadows, and the dark sheen after rain. Every ground of a world takes the same, or two of them that meet show a seam in the light.

```js
import { createGroundLight, groundWeatherGLSL } from 'roamwright/rendering/land/ground-light.js';

const lightGround = createGroundLight({
  uniforms: { uGroundLift: { value: 0.2 }, uEnvSky: { value: [0.4, 0.5, 0.6] }, uEnvGround: { value: [0.2, 0.18, 0.15] } },
});
// an `after` step of createLandMaterial, whose emissivemap_fragment layer ends with groundWeatherGLSL()
```

**Gives back:** The step.

## The place a part or a thing stands at, and which way it is turned

`standing` of `geometry/props/craft.js`. What the parts of a thing share as they are made: the builder of each stuff, the frame they stand in, and how use has left their wood.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

buildThing(into, 'chair', { at: standing(2, 0, -1, Math.PI / 2) }); // two metres to the right, turned a quarter
```

**Gives back:** A frame of its own. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## The shape of a patch of rock, rubble or ash that lies on the ground, whatever the ground is

`groundBed` of `geometry/land/ground-bed.js`. Beds that lie on the ground wherever they are put: a shelf of bare rock swept clear of snow, a slide of broken stone under a cliff, ash about a pyre. A bed is told by how high it lies over the ground at each point, not by a height of its own, so that `layOnGround` (rendering/land/laid-on-ground.js) can set it down on any slope.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { groundBed, strewShards } from 'roamwright/geometry/land/ground-bed.js';

const random = mulberry32(7),
  bed = groundBed({ rings: 6, sides: 24, reach: [4, 5], random, rise: d => 0.04 * (1 - d), tint: () => [0.3, 0.28, 0.25] }),
  shards = strewShards({ count: 200, reach: [4, 5], random, tint: () => [0.4, 0.38, 0.33] });
```

## To lay a thing along a line, one side of it turned as you want

`aimedFrame` of `geometry/builder/aimed-frame.js`. A frame that points along something: a blade by the way it hangs, a crest by the way it stands.

```js
import { aimedFrame } from 'roamwright/geometry/builder/aimed-frame.js';

const hanging = aimedFrame([0.2, 1, 0], [0, -1, 0.1], [1, 0, 0]); // from the hip down and a little forward
```

**Gives back:** The frame.

## Wood that takes the light and shows its grain

`createTimberMaterial` of `rendering/materials/timber-material.js`. A ship's timber as one ready material: the look of timber-surface.js on its own grain sheet, for a world that builds its ships with the ship kit and has no materials of its own to fit it into.

```js
import * as THREE from 'three';
import { SHIP_PRESETS, createShipKit, createShipMeshes, createTimberMaterial } from 'roamwright';

const scene = new THREE.Scene();
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
const glass = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 });
const ships = createShipMeshes({ kit: createShipKit(), materials: { wood: createTimberMaterial(), cloth, glass } });
scene.add(ships.buildShip(SHIP_PRESETS.cog).group);
```

**Gives back:** The material; its `uTex` texture is its own. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).
