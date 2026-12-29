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

## A case of sheet metal, a pipe bent to a line, for a kitchen, a laboratory, a rack or a chair of my own

`metalBench` of `geometry/props/sheet-metal.js`. Sheet metal and tube: plates folded into cases, and pipes bent to a line with their corners rounded. What a kitchen, a laboratory, a locker, a rack or a steel chair is made from. All of one piece is of one tone, as rolled metal is, and not board by board as wood.

```js
import { GeometryBuilder } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { metalBench } from 'roamwright/geometry/props/sheet-metal.js';

const { casing, tube } = metalBench(new GeometryBuilder(), { seed: 1, detail: 0 }, 0xb4b8ba);
casing([-0.3, 0, -0.3], [0.3, 0.85, 0.3]); // a case of sheet steel
tube([[-0.3, 0.9, 0.3], [-0.3, 1, 0.4], [0.3, 1, 0.4], [0.3, 0.9, 0.3]], { thick: 0.025, bend: 0.04 }); // a rail before it
```

**Gives back:** `plate(from, to, wide, thick, more)` lays a plate as `timber` takes it; `casing(low, high, more)` a case between two corners, `more.against` the sides that nobody sees; `tube(points, { thick, bend, closed, sunk })` a pipe. `more.tone` is how bright a piece is beside the rest, `chance` the part's own stream.

## A cheap material for the people of a crowd who are far off

`createFarCrowdMaterial` of `rendering/people/crowd-far-material.js`. What a crowd's people are drawn with from so far off that neither the weave of their clothes nor a gloss on them can be told: the plain light of day on the colours of their clothes, which costs a part of what cloth and skin do. They cast and take shadows and stand in the fog as the near ones do, and darken in the rain with them.

```js
import { createFarCrowdMaterial } from 'roamwright/rendering/people/crowd-far-material.js';

const damp = { value: 0 }; // 0 dry to 1 soaked, the world's own weather
const createFarMaterial = () => createFarCrowdMaterial({ damp }); // for `createCrowdSystem`
createFarMaterial().isMeshLambertMaterial; // true
```

## A chunk of ground worked out on a worker

`buildChunkArrays` of `geometry/land/terrain-chunk-arrays.js`. Typed-array terrain chunk construction, safe for Web Workers and Node. Three.js binding stays on the page.

```js
import { bakeSheetNormals, createLandSheet, sheetNormal } from 'roamwright/geometry/land/land-sheet.js';
import { buildChunkArrays } from 'roamwright/geometry/land/terrain-chunk-arrays.js';

const stride = 33,
  sheet = createLandSheet({ x0: 0, z0: 0, spacing: 10, stride, cells: 32, channels: { colors: [Uint8Array, 3] } });
bakeSheetNormals(sheet);
const { position, index } = buildChunkArrays({ ...sheet, normalAt: (k, out) => sheetNormal(sheet, k, out) }, 0, 0, 1, 9);
```

**Gives back:** Terrain attributes, indices and `[start, count, materialIndex]` groups.

## A cliff of bedded rock, with dust, lichen and snow on it

`createStrataMaterial` of `rendering/land/strata-material.js`. The look of bedded rock: beds of different stone, dust, crust, lichen and snow.

```js
import { createStrataMaterial } from 'roamwright/rendering/land/strata-material.js';

const palette = {
    ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
    ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
  },
  { material, depth } = createStrataMaterial({ texture: rock, palette });
```

**Gives back:** `material`, `depth`.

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

## A footpath that is level across and climbs evenly

`gradeTrailCells` of `geometry/land/trail-grade.js`. Levels the ground under a footpath, as feet and the people who keep it do.

```js
import { gradeTrailCells } from 'roamwright/geometry/land/trail-grade.js';

const frame = { x0: 0, z0: 0, spacing: 4, stride: 65 },
  fine = Array.from({ length: 80 }, (_, i) => [20 + 2 * i, 20 + i]),
  treads = gradeTrailCells([{ fine, grade: 0.18, w: 1.4 }], frame, x => 10 + 0.1 * x);
```

**Gives back:** At each occupied cell, from the nearest tread: its level and how far the cell takes it; its cut or fill and how far the cell takes that; and how far the cell is a worn foot trail's (0 a graded shelf's).

## A ground's material built up in layers of your own GLSL

`createLandMaterial` of `rendering/land/land-material.js`. A land's ground material: one standard material whose program a world builds up in layers, each laid in at a named hook of Three's shaders, so the ground reads the maps its sheets were baked into (`geometry/land/land.js`) and draws a world's own covers, rock, towns and weather. The engine assembles the program; every layer's GLSL and every uniform is the world's.

```js
import { createLandMaterial } from 'roamwright/rendering/land/land-material.js';

const ground = createLandMaterial({
  parameters: { roughness: 1 },
  fragment: { '#include <color_fragment>': 'diffuseColor.rgb *= 0.9;' },
  cacheKey: 'meadow',
});
```

## A hand that takes a thing where a hand would

`holdOf` of `geometry/props/hold-of.js`. How a thing is taken in the hand, read off its shape, for one that nobody told it of: by its middle where a hand goes round it there, by its neck, its stem or its ring where that is the narrower, and in both arms where no hand goes round it at all.

```js
import { holdOf } from 'roamwright/geometry/props/hold-of.js';

const staff = holdOf([0, 0, 0.02, 0.02, 0, -0.02, 0, 1.6, 0, -0.02, 0, -0.02, 0, 0, 0.02, 0, 1.6, 0]); // its corners, three to a triangle
staff.cup.held; // 0.83 metres up it. On a mesh's `userData`, `createSceneProps` has the mesh held so
```

**Gives back:** What `createSceneProps` reads from an object's `userData`.

## A kerb, a bed's edge or a path's border that runs round its corners as stones are laid

`easedKerb` of `geometry/ground/eased-kerb.js`. A closed edge as a mason lays a kerb along it: every corner eased, a tip too sharp for a stone drawn back until it is round, a narrow island left its nose, and then in pieces long on a straight and short in a bend. Worker-safe.

```js
import { easedKerb } from 'roamwright/geometry/ground/eased-kerb.js';

const corner = [[0, 0], [30, 0], [30, 20], [0, 20]];
const kerb = easedKerb(corner); // `[x, z]` points, its four corners round
```

**Gives back:** The kerb's own points, or null where too little of an island is left to stand.

## A lake, a snowfield or a patch of ice whose edge is not drawn with compasses

`lakeReach` of `geometry/land/ragged-outline.js`. Ragged outlines for the soft shapes a world lays on its ground as ellipses: a lake's shore, a patch of snow, a field of ice. `warps an ellipse's edge into lobes and inlets at several scales, partly in and out and partly sideways, so lobes lean and inlets hook and no shape reads as drawn with compasses. {@link createRaggedPatches` lays snow or ice on a set of such shapes: a whole body inside, a band at its edge where the snow thins, dirties and breaks into patches over the ground, and broken bits lying off the body beyond it. Pure arithmetic over a value noise the world passes in: worker-safe, deterministic for a seed.

```js
import { lakeReach } from 'roamwright/geometry/land/ragged-outline.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const lake = { x: 0, z: 0, rx: 120, rz: 80 },
  within = lakeReach(lake, 100, 20, { noise: createNoise(7).vnoise, ragged: 0.3 }) < 1;
```

**Gives back:** The distance in radii.

## A lamp's shadow of what never moves, drawn once

`stillCastersFor` of `rendering/materials/still-casters.js`. Static shadow-caster layer markers and per-renderer point-shadow cache revision tracking.

```js
import * as THREE from 'three';
import { stillCastersFor } from 'roamwright/rendering/materials/still-casters.js';

const table = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
stillCastersFor(renderer).markStill(table); // a cached lamp's shadow keeps it
```

## A line or an outline with fewer points

`leanLine` of `math/plane/lean-line.js`. A line with the points it can do without: what is drawn along a finely cut curve seldom needs every point of it.

```js
import { leanLine } from 'roamwright/math/plane/lean-line.js';

leanLine([[0, 0], [5, 0.01], [10, 0]], 0.02); // [[0, 0], [10, 0]]
```

**Gives back:** Points of the line, its two ends among them.

## A lit window or a lamp's glass, for next to nothing

`glowMesh` of `rendering/light/glow-mesh.js`. Things that glow without lighting anything: window panes, lamp glass, pools of light on the ground. Equal ones share a material, so many cost little.

```js
import * as THREE from 'three';
import { glowMesh } from 'roamwright/rendering/light/glow-mesh.js';

const pane = glowMesh(new THREE.PlaneGeometry(0.6, 0.9), 0xffb45e, 1.4, scene);
```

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

## A material of one's own under the light of screens

`screenLightUniforms` of `rendering/light/screen-light-read.js`. How a surface reads the light that screens throw (`screen-light.js` reckons it): the uniforms it needs, dark until there are screens, and the shader's function that looks the light up by place and by the way a surface looks.

```js
import { screenLightRead, screenLightUniforms } from 'roamwright/rendering/light/screen-light-read.js';

const uniforms = screenLightUniforms(); // shared with `createScreenLight`
const fragment = `${screenLightRead}
  vec3 lit(vec3 colour, vec3 at, vec3 way) { return colour * screenLightAt(at, way); }`;
```

## A meadow, a steppe, a lawn or waste ground with paths trodden over it, near by and from the air

`createNaturalGround` of `rendering/land/natural-ground.js`. Natural ground, drawn: turf, dry grass, bare earth, stones and trodden paths that meet softly, rock where it is too steep for earth to lie, sand by a sea, and all of it dark in the rain. What lies where is data (`createNaturalCover`); it is laid by the place in the world, so any mesh takes the material, and one that carries colours is tinted by them.

```js
import { createNaturalGround } from 'roamwright/rendering/land/natural-ground.js';

const { material, paint } = createNaturalGround({
  country: 'meadow',
  span: 300, // metres of it that are painted finely
  ways: [{ line: [[-60, 0], [0, 8], [60, 2]] }],
});
await paint(); // in a worker, if it is given some
```

**Gives back:** `paint` lays the map, with more `areas` over the others where a world has since built or trodden; `cover()` is what now lies there (`createNaturalCover`). **Ends:** `dispose()`.

## A mirror over a washbasin, on a wardrobe, behind a bar

`createRoomMirror` of `rendering/materials/room-mirror.js`. A looking-glass on the wall of a room. Nothing is drawn twice for it: it shows a blurred room of its own across from it, with windows, a door, what stands along its wall and lamps on its ceiling, in the light that falls on the glass, so that what is seen moves as one walks by, and goes dark with the room.

```js
import { createRoomMirror } from 'roamwright/rendering/materials/room-mirror.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const mirror = createRoomMirror({ wall: 0xd8d2c4, low: 0x5a4632, deep: 3 });
const kit = createWalkInKit({ mirrored: skyTexture, stuffs: { mirror } }); // a world's own; the kit has one already
```

## A model put together from coloured parts, as one mesh

`GeometryBuilder` of `geometry/builder/builder.js`. Build static or skinned triangle geometry from coloured parts. Workers can produce attribute arrays for a renderer on the main thread.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';

const b = new GeometryBuilder();
b.box(0, 0, 0, 4, 2.4, 3, [0.3, 0.24, 0.16]); // four metres by three, on the ground
b.box(0, 2.4, 0, 4.4, 0.2, 3.4, [0.16, 0.1, 0.07]);
const hut = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true }), scene);
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [camps-longhouse.js](../../examples/camps-longhouse.js).

## A name that is read near by and fades far off

`createLabelRange` of `rendering/marks/label-range.js`. From how far a name over somebody or something can be read, and which of several is the nearest.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';

const names = createLabelRange(30, 60);
```

**Gives back:** `opacity(distance, limit)`, 0 to 1; and `selection()`, which finds the nearest member of a group in view each frame. **Shown by:** [scenes.js](../../examples/scenes.js).

## A near form that gives way to a far one without a jump

`reachOf` of `rendering/materials/material-lod.js`. Ways to draw the same material when a thing's near version gives way to its far one: dissolving, or handed over at a distance pixel by pixel. Each is a copy that keeps what was patched into the first.

```js
import * as THREE from 'three';
import { reachOf } from 'roamwright/rendering/materials/material-lod.js';

const oak = new THREE.MeshStandardMaterial({ vertexColors: true }),
  near = reachOf(oak, { value: 60 }),
  far = reachOf(oak, { value: 60 }, true); // the two meet at sixty metres, pixel by pixel
```

**Gives back:** The copy; the same one for the same material, distance, side and band.

## A neck of my own on a person, slight or a wrestler's, smooth or corded, young or old

`neckNumbers` of `geometry/people/neck-form.js`. The neck of every person, near or far, by numbers: the column that leans from the shoulders to the skull, the two bands from behind the ears to the pit of the throat, the cords of the nape with the furrow between them, the slopes to the shoulders, the voice box, the hollows over the collarbones and the last vertebra. The sculpted head (head-form.js) and the sculpted body (body-form.js) are both made with a middling one, so that they are one there; what a person's own differs by is neck-shape.js's to put on their body, their clothes and the skin of their head.

```js
import { neckNumbers, neckParts } from 'roamwright/geometry/people/neck-form.js';

const wrestler = neckParts(neckNumbers({ w: 1.15, proportions: { neck: 1.2, muscle: 1.2 } }, 0)); // parts for createCreatureField
```

## A painting on a wall, flat or bent to a round one

`paintedPanels` of `rendering/rooms/painted-panels.js`. Paintings laid on the walls of a room or a court, as one mesh: frescoes, painted tiles, hangings drawn flat. Each is a flat panel, or one that follows a round wall, and shows the whole of one picture or a part of a sheet of several.

```js
import { paintedPanels } from 'roamwright/rendering/rooms/painted-panels.js';

const frescoes = paintedPanels([{ at: [0, 1, -3.96], yaw: 0, wide: 3, high: 2 }], { map: texture });
scene.add(frescoes);
```

**Gives back:** One mesh, that takes shadows and casts none.

## A plain that rolls, and is level under its towns

`createLandSwells` of `geometry/land/land-swells.js`. Rolling swells of a land's open country: broad, low rises and hollows that grow from nothing at the shore to their full height toward the hills, as a prairie or a farmed plain lifts to a range's foothills. Held level where the caller asks (under towns, fords and farmsteads), and zero on average, so a land's sea level, shore and settlements stay where they are. Pure arithmetic over a noise function the land passes in: worker-safe, free of Three.js.

```js
import { createLandSwells } from 'roamwright/geometry/land/land-swells.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const swell = createLandSwells({ noise: createNoise(7).fbm, swells: true });
```

**Gives back:** `swellAt(x, z, inland, held)`: metres to add to the ground at (x, z), `inland` metres from the shore; `held` (0 to 1) is how far the place is kept level.

## A pool or a bowl that mirrors stars that are not there

`createStarWater` of `rendering/water/star-water.js`. Water that holds a night sky whatever sky is over it: stars and a faint cloud of light in an inky black, for the pool of a dream, a seer's bowl or a well into another world. It is painted once and lit by nothing.

```js
import { Object3D } from 'three';
import { addStillPool } from 'roamwright/rendering/water/still-pool.js';
import { createStarWater } from 'roamwright/rendering/water/star-water.js';

const court = new Object3D();
addStillPool(court, { y: 0.4, radius: 4.2, segments: 48, material: createStarWater() });
```

**Gives back:** Unlit, and no fog lies on it.

## A rim, a band or a wire that follows any line, with rounded edges

`drawSection` of `geometry/shapes/drawn-section.js`. A section drawn along a path: a rim, a band, a wire, a strap, a moulding. The section may change from place to place, and has rounded edges that keep their own facing, so that a glossy thing has a clear line of light along each.

```js
import { drawSection } from 'roamwright/geometry/shapes/drawn-section.js';

const ring = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2);
drawSection(into, ring.map(a => ({ at: [Math.cos(a), Math.sin(a), 0], u: [Math.cos(a), Math.sin(a), 0], v: [0, 0, 1], wide: 0.1, high: 0.2 })), { colour: [0.4, 0.3, 0.1], closed: true });
```

## A rod, a rail or a tube bent round its corners

`bentPath` of `geometry/shapes/bent-path.js`. The line of a rod or a tube that is bent, not mitred: straight runs with a round bend of one radius at each corner, as a bending machine or a smith's horn leaves them.

```js
import { bentPath } from 'roamwright/geometry/shapes/bent-path.js';

const hoop = bentPath([[0, 0, 0], [0, 0.9, 0], [0.6, 0.9, 0], [0.6, 0, 0]], { radius: 0.12 }); // a handrail's end, for `bentRod`
```

**Gives back:** The points of the bent line, in the same order.

## A round bar that bends without a kink: a handrail round a turn, a pipe, a bent frame

`roundLine` of `geometry/builder/city-tube.js`. Round bars that bend: a handrail that runs on round the turn of a stair, a pipe, the frame of a chair; boards with rounded edges, straight or along a bend; and the line one follows, its corners rounded. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layTube, roundLine } from 'roamwright/geometry/builder/city-tube.js';

const faces = new CityFaces().use(SURFACE.wood, [0.4, 0.2, 0.1]);
layTube(faces, roundLine([[0, 0.9, 0], [3, 2.4, 0], [3, 2.4, 0.4], [6, 3.9, 0.4]], 0.15), 0.024);
```

## A rutted cart track or a foot trail over the ground

`createCartTrackMaterial` of `rendering/land/cart-track.js`. A rutted cart track: packed earth with a wandering edge, two wheel ruts that drift across the way as a pair, grass on the crown between them, and puddles lying in the ruts after rain. And a foot trail worn by feet and hooves: no ruts, a packed line where the feet fall, edges broken by tufts of grass.

```js
import { createCartTrackMaterial, createFootTrailMaterial } from 'roamwright/rendering/land/cart-track.js';

const track = createCartTrackMaterial({ grit: texture }), // for a ribbon with `road` and `verge` to each point
  trail = createFootTrailMaterial({ grit: texture });
```

## A sheet of water, clear at its edge and dark where it is deep

`createSimpleWater` of `rendering/water/water-simple.js`. Lightweight single-plane procedural water without planar reflections: vertex-coloured depth tinting from a caller-supplied bed depth function plus animated gentle surface wave shimmer.

```js
import { createSimpleWater } from 'roamwright/rendering/water/water-simple.js';

const water = createSimpleWater({ width: 400, depth: 400, level: 0, depthAt: (x, z) => Math.max(0, z * 0.1) });
scene.add(water.mesh);
water.timeUniform.value = seconds; // once a frame
```

**Gives back:** `mesh`, `material`, `timeUniform`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [small-world-land.js](../../examples/small-world-land.js).

## A small raised picture on a pendant, a brooch, a seal or a plaque

`drawRelief` of `geometry/shapes/drawn-relief.js`. A relief drawn in strokes: a small raised picture with an outline of its own, as on a pendant, a brooch, a seal, a coin or a plaque over a door. Each stroke is a line that swells and thins and stands up round over the others; one that is `cut` goes down into them. Where strokes meet the ground between them is darker, as old silver is.

```js
import { drawRelief } from 'roamwright/geometry/shapes/drawn-relief.js';

// a sprig: its stalk, two leaves beside it and a line cut into each
const leaf = side => ({ line: [[0, 0.1], [side * 0.3, 0.5], [side * 0.34, 0.8]], wide: [0.03, 0.13, 0.01], high: 0.1 });
const vein = side => ({ line: [[side * 0.08, 0.2], [side * 0.3, 0.6]], wide: [0.012, 0.004], high: 0.03, cut: true });
drawRelief(into, [{ line: [[0, 0], [0, 1]], wide: [0.03, 0.02], high: 0.12 }, leaf(-1), leaf(1), vein(-1), vein(1)], { size: 0.2, colour: [0.5, 0.36, 0.1] });
```

## A texture from a few lines of arithmetic

`pixelTexture` of `rendering/gpu/textures.js`. Textures from pixels a function works out or a canvas draws, and how they reach the graphics card without holding a frame.

```js
import { pixelTexture } from 'roamwright/rendering/gpu/textures.js';

const checks = pixelTexture(64, (u, v, out) => out.fill((Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 230 : 60));
```

**Gives back:** The texture.

## A thing drawn finely near by, with no flicker at the edge

`detailLens` of `runtime/frames/detail-range.js`. Decides how finely a thing is drawn by how far it is, with a little room at each edge so that nothing flickers between two levels as the visitor sways.

```js
import { detailLens, withinDetailRange } from 'roamwright/runtime/frames/detail-range.js';

let near = false;
near = withinDetailRange(38 ** 2, near, detailLens(camera), [40, 46]); // comes at forty metres, goes at forty-six
```

## A tower, a city wall or a monument lit by floodlights from below at night

`ringOfFloods` of `rendering/light/flood-light.js`. Floodlights: lamps at the foot of a tower, a wall or a monument that wash it from below by night, brightest low down and fading up its height. They light only what is made for them (`createCityMaterial(uniforms, { floods })`), throw no shadow and cost nothing by day. `sets them round a thing, {@link rowOfFloods` along one.

```js
import { floodsRound, ringOfFloods, rowOfFloods } from 'roamwright/rendering/light/flood-light.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

const round = ringOfFloods({ x: 0, y: 0, z: 0, away: 13, count: 6, up: 30 }); // a tower's, in warm white
const wall = rowOfFloods({ from: [0, 0, 6], to: [40, 0, 6], count: 5, aim: [0, 9, -6], colour: 0xffb066 }); // along a city wall
const skyline = floodsRound([{ x: 900, z: 400, size: 50, height: 40 }]); // each great thing of a far shore
const bridge = rowOfFloods({ from: [0, 1, 0], to: [0, 1, 90], count: 4, aim: [8, 14, 0], colour: 0x6f8cff, strength: 3, spread: 0.9 }); // blue, on a pier
const material = createCityMaterial(cityUniforms(), { floods: round });
```

**Shown by:** [istanbul-today/tower.js](../../examples/istanbul-today/tower.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A town of today on a hill lit by its street lamps

`laySlopingStreets` of `rendering/towns/street-heights.js`. How high the streets of a town lie, for all its materials: over a street the lamps hang, dirt splashes and houses are mirrored, and in a town on a hill each street has a height of its own. The vertex shaders read it from a map of the ground; a level town needs none, its one height stands in `uStreet`.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';

const uniforms = cityUniforms();
laySlopingStreets(uniforms, { heightAt: (x, z) => 12 + x * 0.05, x: -200, z: -200, width: 400, depth: 400 });
```

**Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A town seen from far off, from a handful of numbers

`createRoofCells` of `geometry/towns/roof-cells.js`. A town's outline for an onlooker far off: its roofs and walls reduced to the tallest thing in each square of a coarse grid, each in the nearest of a few colours, and its lit windows moved out onto the face of the block they would be buried in. What comes out is plain numbers, small enough to be packed with a world's data. Worker-safe.

```js
import { createRoofCells } from 'roamwright/geometry/towns/roof-cells.js';

const { sample, roofs } = createRoofCells({ origin: { x: 100, z: 200 }, colours: [[0.6, 0.55, 0.45], [0.3, 0.2, 0.12]] });
sample(103, 204, 14, 0.6, 0.55, 0.45); // each point of the town: its place, its height and its colour
roofs(); // the tallest in each square
```

**Gives back:** - `sample(x, z, y, red, green, blue)` tells of a point of the town at the height `y`, all in metres, and its linear colour. - `windowOut(x, z, height, random)` is where a window at that place, `height` metres over the town's level, is seen from outside: [x, z, height] from the town's middle on a face of its square that no neighbour covers, the first tried by a number of `random`; or null where all four are covered. Ask it once all is sampled. - `roofs()` gives the blocks, each [column, row, height in whole metres, colour's index].

## A town's houses cut into squares of the ground, for each to be drawn by itself

`cutKit` of `geometry/towns/house-kit-cut.js`. A filled house kit cut into cells of the ground, so a renderer can cull and batch each cell: a cell's arrays per kind, its bounding sphere, and whether it holds only small parts. Worker-safe.

```js
import { KIT_KEYS } from 'roamwright/geometry/builder/house-kit-palette.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { cutKit } from 'roamwright/geometry/towns/house-kit-cut.js';
import { kitWear } from 'roamwright/geometry/towns/house-kit-marks.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew();
for (const kind of KIT_KEYS) kit[kind].pb = []; // each part's start is noted, so that the kit can be cut
kitWear(kit, 3, 2);
const cells = cutKit(kit, 16); // squares of sixteen metres: a list to each kind
```

**Gives back:** A list of cells to each of `KIT_KEYS`.

## A visitor's choice of quality, kept for the next visit

`createQualityStore` of `runtime/device/quality-store.js`. Remembers which preset a visitor chose, or was found to suit the device, from one visit to the next.

```js
import { createQualityStore } from 'roamwright/runtime/device/quality-store.js';

const store = createQualityStore('meadow');
```

**Gives back:** `keepTrial(name)` marks a preset as being tried while its page is shown, null when it is hidden or left: a page lost meanwhile leaves the mark, and the next store in the tab reads the preset as too much for the device. `keptTooMuch()` gives that preset for a week: another version of the world, or fewer other pages open, may fit. `keepOffer(name)` keeps that a preset of `byHand` may be suggested here, null that it may not: a word for the settings, which opens no page. One a page was lost with is not offered for that week either. `opensAt` is the preset no page opens below by itself, if there is one.

## A wall, a road or a row of boats that follows a shore

`shoreLine` of `geometry/ground/shore-line.js`. The line that runs beside a shore, so many metres in from the water's edge or out on it: a harbour's wall, the outline of the quarter behind it, boats beside one another with their bows to the land. It asks only how far a point is from the water, so the shore may come from a map, an outline (`outlineDistance`) or a rule. Worker-safe.

```js
import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';

const shoreAt = (x, z) => z - 40 * Math.sin(x / 200); // land to the south
const wall = shoreLine({ shoreAt, span: [-300, 300], away: 20, out: () => -200 });
```

**Gives back:** `[x, z]`, from the west to the east. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## A way round what lies between two places

`openWay` of `math/plane/open-way.js`. The shortest way from place to place over ground that is open only here and there: round an island of a junction, about a pond, between beds. It keeps off the edge where there is room and bends softly.

```js
import { openWay } from 'roamwright/math/plane/open-way.js';

const isOpen = ([x, z]) => Math.hypot(x, z) > 3 && Math.hypot(x, z) < 12; // a ring of road
openWay({ from: [-8, 0], to: [8, 0.5], isOpen }); // points round it, from the one to the other; null where there is no way
```

**Gives back:** Its points about a metre apart, `from` and `to` with them.

## A wheel, a pipe, a can, a hoop or a loaf among the faces of a town

`layRound` of `geometry/builder/city-round.js`. Round bodies among the faces of a town of today, lying, leaning or standing: a wheel, a can, a pipe on its side, a ring. (What stands upright and is large, a dome or a baluster, is `CityFaces.turned`.) Worker-safe.

```js
import { layRing, layRound } from 'roamwright/geometry/builder/city-round.js';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';

const faces = new CityFaces().use(SURFACE.steel, [0.7, 0.7, 0.7]);
layRound(faces, [0, 1, 0], [1, 0, 0], [[0.05, 0], [0.05, 2]]); // a pipe two metres long, lying a metre up
layRing(faces, [0, 0.3, 0.5], [0, 0, 1], { radius: 0.3, thick: 0.03 }); // a hoop that looks at who stands before it
faces.faces; // 92
```

## A worker that does named jobs for the page

`attachWorker` of `runtime/workers/worker.js`. Handle named jobs on the worker side of the Roamwright pool protocol.

```js
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: { double: ({ value }) => value * 2 } });
```

**Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## An arm that never jumps nor stops short when it is told to do something else

`createArmTravel` of `motion/people/arm-travels.js`. An arm that goes from one thing it does to the next: the angles of its joints leave with the speed they have, whatever they were at, and come to rest at the new ones, the elbow a little after the shoulder and the wrist after the elbow. What it goes to may itself move, as an arm does that hangs.

```js
import { createArmTravel } from 'roamwright/motion/people/arm-travels.js';

const arm = createArmTravel([0, 0, 0.1, -0.2, 0, 0, 0]); // the row it hangs by
arm.goTo([-0.3, -0.2, 0.2, -1.5, 0, 0, 0], 0.7);
arm.step(1 / 60); // arm.row: its angles now
```

**Gives back:** `goTo` sets it on its way, `step` moves it on and gives its row, `put` has it there at once; `left` are the seconds until it is there.

## An outline cut into convex pieces, or by another outline

`convexParts` of `math/plane/polygon-cut.js`. Polygons cut by one another into convex pieces: a floor round a stair's hole, a square of ground along the edge of a path. Points are `[x, z]`, metres, and every outline given back runs counter-clockwise seen from above, as `polygon.js` has it. Pure arithmetic, worker-safe.

```js
import { convexParts, cutBy } from 'roamwright/math/plane/polygon-cut.js';

const parts = convexParts([[0, 0], [8, 0], [8, 6], [4, 3], [0, 6]]); // a hollow outline as convex ones
const { inside, outside } = cutBy([[0, 0], [2, 0], [2, 2], [0, 2]], parts[0]);
```

**Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## Arrays that never stand twice in memory

`roomier` of `math/numbers/array-room.js`. Typed arrays that grow and end without waiting for the collector. An array that outgrew its room, or whose work is over, stays in memory until the browser next collects, and a browser counts such arrays late: a builder that doubles its room holds two and three times what it needs, and a phone ends a page for it. These hand the memory back at once.

```js
import { letGo, roomier } from 'roamwright/math/numbers/array-room.js';

let heights = new Float32Array(1024);
heights = roomier(heights, 4096); // the numbers carried over; the old array is empty now
letGo(heights);
```

## Awnings, tents and sails that show their weave and let the sun through

`createClothMaterial` of `rendering/materials/cloth-material.js`. Woven architectural cloth material (awnings, tents, sails, banners) with triplanar weave and crumple relief, distance-faded normal perturbation, backlit translucency, and optional street-lamp bounce at night.

```js
import { createClothMaterial } from 'roamwright/rendering/materials/cloth-material.js';

const canvas = createClothMaterial({ weaveTexture: weave, crumpleTexture: crumple });
```

## Boulders in a wall's mesh drawn as rock, not cut into its courses

`drawStonesWith` of `geometry/stones/loose-stones.js`. Loose stones among what is built. A material made for walls lays its courses and joints over whatever is drawn with it, so that a boulder heaped into the same shape as a wall, or the stones round a hearth, stood there cut into blocks. Told which material natural rock has beside a wall's own, a builder's stones are drawn with that one.

```js
import * as THREE from 'three';
import { drawStonesWith } from 'roamwright/geometry/stones/loose-stones.js';

const masonry = new THREE.MeshStandardMaterial({ vertexColors: true }),
  rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
drawStonesWith(masonry, rock);
```

**Gives back:** `walls`.

## Brick, stone, paint and asphalt for a town of today, wet or dry

`cityUniforms` of `rendering/towns/city-material.js`. The materials of a town of today: one for everything of its houses and streets that is not glass, and one for what is painted on the road, which lies over it. Bricks, joints, patches, stains and puddles are worked out by the pixel in metres, so nothing repeats and nothing is loaded. The faces come from `CityFaces` (`geometry/builder/city-surface.js`).

```js
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

// Seeds 4, 5 and 6 of setts: a fan court, a cobbled lane and a circular mosaic in each panel.
const uniforms = cityUniforms({ fans: [{ pattern: 'quarters', panel: 2 }, { pattern: 'rows', sett: 0.12 }, { pattern: 'rings', panel: 3, sett: 0.04 }] }),
  walls = createCityMaterial(uniforms),
  markings = createCityMaterial(uniforms, { over: true }); // paint, which lies over the road
uniforms.uWet.value = 1; // it has rained
```

**Gives back:** `uWet`: 0 dry to 1 in the rain; `uNight`: 0 by day to 1; `uSpill`: the share of its lamps' light that a street throws back (`lampSpillRead`, lamp-light.js), none unless set; `uGleam`: how many times as strongly a wet street mirrors by night, for a lamp is brighter by far than a picture holds, 1 unless set; `uLampMap` and `uLampRect`: the lamps' light over the ground (`lampTexels`, `lampMapTexture`), its red the street lamps' in the colour `uLampColour`, linear, its green, blue and alpha that of shop windows and of signs in the columns of `uGlowColours` (`glowTexels`); `uBeamMap` and `uBeamRect`: the lamps of what drives by (`street-beams.js`); `uStreet`: the height of the streets, metres, over which the lamps hang, and `uStreetMap` and `uStreetRect` how it changes on a hill (`street-heights.js`); `uMirror`, `uMirrorAt` and `uMirrorOn`: the street as wet ground mirrors it, the matrix from the world to that picture, and 1 while there is one (`city-wet-mirror.js`); `uPolish`: how smooth many feet and wheels have worn the ground, 0 to 1: so much of that picture it shows when it is dry, blurred; `uPlain`: 1 while the town is drawn for that picture, where nobody sees the grain of a wall or what stands in a room, and 0 else; `uDamp`: how much its ground shows of a day's use when it has not rained, 0 to 1: patches hosed or spilt that have not dried, gum and stains; none unless set; `uIndoors`: 1 for what stands under a roof, where walls are rubbed by chairs and shoes and no rain runs down them; `uUnglow`: what the sky's light on a wall turned away from a low sun is multiplied by besides, which takes the glow of the dusk out of it (`clears` of `CITY_AIR`); `uSkylight`: what the sky's light on walls and streets is multiplied by, by day: warm in narrow streets, where most of it comes off other fronts; the light of screens on the town's fronts, dark until there is some (`screenLightUniforms`), and the wide shadow of its houses (`sunShadeUniforms`). **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Broken stone at the foot of a cliff

`screeApron` of `geometry/land/scree-apron.js`. The skirt of broken stone at the foot of a land's cliffs.

```js
import { screeApron } from 'roamwright/geometry/land/scree-apron.js';

const stride = 65,
  heights = Float32Array.from({ length: stride * stride }, (_, k) => (k % stride < 30 ? 60 : 0)),
  scree = screeApron({ heights, stride, spacing: 4, steep: 1.1 }); // how thickly it lies on each cell
```

**Gives back:** For each point 1 at the face down to 0 where no stone reaches.

## Bronze, marble or granite of a statue that has stood in the rain for years

`createMonumentMaterial` of `rendering/materials/monument-material.js`. What monuments are made of, as years in the open leave it: bronze that has gone green where rain runs down it and shines where hands touch it, copper that is green all over, marble and limestone with grey under every fold, polished or rough granite, gilding. The weather finds its own places: it lies on what faces the sky, runs down what is upright, keeps in hollows and leaves edges bright. For anything that stands still.

```js
import * as THREE from 'three';
import { createMonumentMaterial } from 'roamwright/rendering/materials/monument-material.js';

const geometry = new THREE.CapsuleGeometry(0.4, 1.2);
const lion = new THREE.Mesh(geometry, createMonumentMaterial('marble', { age: 0.8 }));
const bull = new THREE.Mesh(geometry, createMonumentMaterial('bronze', { touched: [{ x: 0, y: 1.1, z: 2.2, r: 0.3 }] })); // its nose, in the world
```

## Brown water where a river runs into the sea

`setSeaPlume` of `rendering/water/sea-plume.js`. Suspended sediment in the open sea off a river's mouth.

```js
import { setSeaPlume } from 'roamwright/rendering/water/sea-plume.js';

setSeaPlume(sea, { mouth: { x: 0, z: 0 }, direction: [1, 0], length: 900, halfWidths: [40, 260], color: [0.2, 0.16, 0.1] });
```

## Chance that falls the same way on every visit

`mulberry32` of `math/numbers/random.js`. Repeatable random streams and coordinate hashes for procedural placement.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(7);
random(); // from 0 to 1; the next call gives the next number, and seed 7 always the same run
```

**Shown by:** [bilkent/estates/club.js](../../examples/bilkent/estates/club.js), [bilkent/estates/gardens.js](../../examples/bilkent/estates/gardens.js).

## Copies with no tint drawn by the program of tinted ones

`whiteInstanceColor` of `geometry/builder/instance-color.js`. The colours of instances: a white one for a batch that has none of its own.

```js
import * as THREE from 'three';
import { whiteInstanceColor } from 'roamwright/geometry/builder/instance-color.js';

const posts = whiteInstanceColor(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 12));
```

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

## Furrows, young rows and ripe corn on the ground without a blade of geometry

`fieldSurfaceGLSL` of `rendering/land/field-surface.js`. The surface of worked land in the ground's shader: furrows, young rows, ripe corn, mown and grazed grass, drawn on the ground as colour and relief without a blade of geometry.

```js
import { fieldSurfaceGLSL } from 'roamwright/rendering/land/field-surface.js';

const glsl = fieldSurfaceGLSL({
  read: 'vec2 plan = vWP.xz; vec4 lot = texture2D(uLots, plan / 512.0);',
  ...{ dirt: ['vec3(.05,.03,.02)', 'vec3(.12,.08,.05)'], straw: ['vec3(.3,.22,.08)', 'vec3(.5,.38,.16)'] },
  ...{ pasture: ['vec3(.05,.08,.02)', 'vec3(.1,.15,.05)'], standing: ['vec3(.35,.25,.08)', 'vec3(.6,.45,.18)'] },
  baked: 'vec3(1.0)',
}); // a step of a ground's fragment shader
```

**Gives back:** Fragment statements for use within their own scope.

## Glowing lines round a house or a thing

`createOutlineRecorder` of `geometry/meshes/outline-segments.js`. Collects the edges of buildings and props that may be drawn as glowing lines round them.

```js
import { createOutlineRecorder } from 'roamwright/geometry/meshes/outline-segments.js';

const lines = createOutlineRecorder(); // while a world is built
lines.path('gate', [[0, 0, 0], [0, 3, 0], [2, 3, 0], [2, 0, 0]]);
lines.outlines.get('gate'); // the two ends of each line, six numbers
```

**Gives back:** `path`, `ring` and `rectangle` add lines; `drain` and `merge` hand them over; `outlines` and `shines` hold them.

## Ground made level under a square and graded under paths, running out into the land

`workedHeights` of `geometry/ground/ground-heights.js`. The height of a land that people have worked: the bare land, and over it level places and graded paths, each running out into the land beside it. Worker-safe.

```js
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';

const heightAt = workedHeights({
  heightAt: (x, z) => x * 0.04,
  grades: [
    { points: [[-20, -10], [20, -10], [20, 10], [-20, 10]], y: 0, blend: 8 }, // a square, level
    { line: [[20, 0, 0], [60, 2, 5]], width: 4, blend: 5 }, // a path that climbs from it
  ],
});
```

**Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [istanbul-today/land.js](../../examples/istanbul-today/land.js).

## Hills that throw their shadow over a wide land when the sun is low

`bakeHorizonAngles` of `geometry/land/horizon-angles.js`. Precomputes 8-azimuth terrain horizon elevation angles (by default out to 740 m) for km-scale low-sun mountain shadows. Pure math/geometry helper safe to run inside Web Workers with zero Three.js dependencies.

```js
import { bakeHorizonAngles } from 'roamwright/geometry/land/horizon-angles.js';

const stride = 65,
  angles = bakeHorizonAngles(new Float32Array(stride * stride), stride, stride, 8);
```

**Gives back:** Packed 8-byte-per-vertex horizon buffer.

## Hills, stains and patterns that are the same on every visit

`createNoise` of `math/numbers/noise.js`. Seeded two-dimensional noise for terrain heights and seamless textures.

```js
import { createNoise } from 'roamwright';

const { fbm, tfbm } = createNoise(42);
const groundAt = (x, z) => 30 * fbm(x / 100, z / 100, 4, 7);
const grainAt = (u, v) => tfbm(u, v, 8, 3, 11);
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [galata-ground/ground.js](../../examples/galata-ground/ground.js).

## How a vehicle lies on its way, on slopes and round bends

`layOnWay` of `motion/vehicles/vehicle-rolling.js`. How a vehicle that is drawn or driven lies on its way: its body along the line between its axles, on the slope there, its foremost axle turned to where it is drawn, and a little rocking on a rough road. All of it follows from the way and the metres gone, so that a scene can be wound back. Worker-safe.

```js
import { layOnWay, pointOnVehicle, straightWay, vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const road = straightWay((x, z) => Math.sin(z / 9) * 0.5);
const lie = layOnWay(ahead => road(20 + ahead), { fore: 1.2, aft: -1.2, drawn: 3.4 }, 20, vehicleLie());
const lantern = pointOnVehicle(lie, { side: 0.9, up: 1.8, ahead: 1 });
```

**Gives back:** `lie`.

## How far a place lies from a road, or a road laid into a grid of the ground

`nearestPathPoint` of `geometry/ground/path-field.js`. Measure the distance to a path or bake a sampled route into row-major terrain grids.

```js
import { nearestPathPoint, pathBox } from 'roamwright/geometry/ground/path-field.js';

const line = [
    [0, 0],
    [200, 30],
    [420, 10],
  ],
  road = { line, box: pathBox(line) },
  near = {};
if (nearestPathPoint(road, 100, 60, 80, near)) near.d; // metres from the road
```

**Gives back:** True on a hit. A miss leaves the result intact. **Shown by:** [bilkent/roads.js](../../examples/bilkent/roads.js), [istanbul-1580/ground.js](../../examples/istanbul-1580/ground.js).

## How far a point is from a crag, a tower or a wall, for whatever must not fly into it

`solidRound` of `motion/solids/solid-field.js`. How far a point lies from a solid, inside or out: a signed distance baked from the solid's own closed mesh onto a grid, and plain shapes for towers and walls. What moves among solids is kept out of them by it (`motion/solids/keep-out.js`). Pure arithmetic, worker-safe.

```js
import { solidRound } from 'roamwright/motion/solids/solid-field.js';

const tower = solidRound({ x: 0, z: 0, r: 6, y0: 0, y1: 30 });
tower.distance(10, 5, 0); // four metres off
```

**Gives back:** The solid, for `createSolidField`.

## How far any point lies from the shore

`createShoreGrid` of `geometry/ground/shore-grid.js`. Measure signed distance to a land outline directly or bake distances for repeated shoreline queries.

```js
import { createShoreGrid } from 'roamwright/geometry/ground/shore-grid.js';

const shore = createShoreGrid();
shore.layOutShore(-8, -8, 1, 17);
shore.bakeShore([[[-4, -4], [4, -4], [4, 4], [-4, 4]]]);
const inland = shore.shoreDistance(0, 0); // 4 metres
const offshore = shore.shoreDistance(6, 0); // -2 metres
```

## How finely somebody is drawn at a distance, as a crowd does it

`crowdLevel` of `rendering/people/crowd-levels.js`. The levels a crowd draws its people at: the handover distances between the near, medium and light rigged forms and the shared walker beyond, widened by a zoomed camera's magnification (capped for the nearer forms).

```js
import * as THREE from 'three';
import { crowdLens, crowdLevel } from 'roamwright/rendering/people/crowd-levels.js';

const lens = crowdLens(new THREE.PerspectiveCamera(50)),
  level = crowdLevel(12 ** 2, 0, lens); // 12 m away: 3 is the finest, 0 the far form
```

## How high the ground stands between the points it was baked at

`gridTriangleHeight` of `geometry/land/grid-sample.js`. Read a regular grid of values between its points: on the two triangles a mesh draws of each cell, so that what stands on a heightfield stands on what is drawn, or blended from a cell's four corners. Plain arithmetic on arrays, safe in a worker; nothing here allocates.

```js
import { gridTriangleHeight } from 'roamwright/geometry/land/grid-sample.js';

const grid = { x0: 0, z0: 0, spacing: 10, stride: 3, rows: 3 },
  heights = new Float32Array([0, 0, 0, 0, 5, 0, 0, 0, 0]);
gridTriangleHeight(grid, heights, 12, 12); // as the mesh is drawn there
```

**Gives back:** The drawn height; past the grid's edge, the edge's.

## How long the graphics card works on a frame

`createGpuTiming` of `runtime/frames/gpu-timing.js`. Per-renderer WebGL2 fence and timer queries for measuring frame cost.

```js
import { createGpuTiming } from 'roamwright/runtime/frames/gpu-timing.js';

const { cardDone } = createGpuTiming(renderer);
await cardDone();
```

**Gives back:** `cardBlocks`, `cardDone`, `cardWork`, `timeCard`.

## Labels for goods, tins, jars and boxes, without a picture file

`createLabelSheet` of `rendering/props/label-sheet.js`. The labels of a shop's goods, drawn by code from words and colours on one sheet: made-up brands, prices on a shelf's edge, the skin of a fruit.

```js
import { createLabelSheet } from 'roamwright/rendering/props/label-sheet.js';

const sheet = createLabelSheet({
  honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e, ink: 0x3b2412, picture: 'drop' },
  apple: { skin: [0xb3261e, 0xe0a83a] },
  price: { price: '24,90' },
});
sheet.indexOf('honey'); // 1: the first of a sheet is plain
```

**Gives back:** The sheet is `across` cells wide and high; cell 0 is plain. **Ends:** `dispose()`.

## Lamp light on walls as geometry

`lampWashArrays` of `geometry/towns/lamp-wash.js`. Lamp light on walls, as geometry: each spot a fan of triangles on a wall's face, brightest at the lamp and none at its edge, in rings that fall off fast and then slowly. Drawn added to what is there (`createLampWashMaterial`). Worker-safe.

```js
import { lampWashArrays } from 'roamwright/geometry/towns/lamp-wash.js';

const spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x, its light three metres wide
lampWashArrays(spots, [1, 0.5, 0.25]);
```

**Gives back:** Unindexed triangles, three numbers to a vertex each.

## Lawns and gravel walks on a town's ground, as the shares of a map

`lawnAt` of `geometry/land/lawn-map.js`. What a map of lawns holds at a place: turf that stops a little short of what bounds the lawn, and the gravel walks across it, each with a soft edge about as wide as a texel of the map. For the bake of a town's ground. Worker-safe: no Three.js.

```js
import { lawnAt } from 'roamwright/geometry/land/lawn-map.js';

const lawn = { r: [0, 0, 8, 6], w: [[0, 6, 0, -2]] }; // 16 m by 12 m, a walk up its middle
lawnAt(lawn, 3, 1).turf; // 1: on the grass
lawnAt(lawn, 0.4, 1).walk; // 1: on the gravel
```

**Gives back:** Each 0 to 1.

## Leaves and bark for every plant of a page

`askForPlantTextures` of `rendering/materials/plant-textures.js`. The two textures every plant is drawn with, one of each to a page: the leaf atlas its leaf cards are cut out of (geometry/plants/leaf-atlas.js) and the barks its wood wears (geometry/plants/bark-atlas.js). Their pixels are drawn in code: by an application's workers where it offers them (`paintPlantTexturesBy`), else here on first use.

```js
import { askForPlantTextures, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';

askForPlantTextures(what => pool.run('plant texture', what), { fine: true });
await plantTexturesPainted();
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Leaves and bark painted on a worker

`plantPixels` of `geometry/plants/plant-pixels.js`. The pixels of the plant textures (rendering/materials/plant-textures.js) as work for a worker. Worker-safe: plain arithmetic.

```js
import { plantPixels } from 'roamwright/geometry/plants/plant-pixels.js';

const jobs = { 'plant texture': plantPixels }; // for `attachWorker`, asked for by `paintPlantTexturesBy`
plantPixels(0); // the pixels of the first bark
```

## Lines worked out beforehand kept in a data file

`packLines` of `math/plane/packed-lines.js`. Lines written as short text, for what a place has worked out once and never changes: the way from each point to the next in whole steps, a figure or two for each number. A tenth of the same lines as numbers of a script, and read in no time. Pure arithmetic, worker-safe.

```js
import { packLines, readPackedLines } from 'roamwright/math/plane/packed-lines.js';

const text = packLines([[[0, 0], [1.25, 0.5]]]); // two points, to the millimetre
const [line] = readPackedLines(text); // [[0, 0], [1.25, 0.5]]
```

**Gives back:** The lines one after another, a space between them. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js), [bilkent/outskirts.js](../../examples/bilkent/outskirts.js).

## Long work that lets the page draw between its steps

`nextFrame` of `runtime/frames/frame-yield.js`. Waits that give the page back its frame: for the next frame, or until that frame can be seen. For long jobs on the page's own thread.

```js
import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';

for (const house of ['mill', 'inn']) {
  console.log('raising the ' + house);
  await nextFrame(); // the page draws, and the visitor sees how far it has come
}
```

**Gives back:** Kept when the next frame begins. **Shown by:** [from-map.js](../../examples/from-map.js).

## Many lamps in a street, of which each wall is lit only by those that reach it

`installLocalLightCulling` of `rendering/light/local-lights.js`. Makes lamps and fires cheaper to draw by passing over those that are dark, too far or behind the surface.

```js
import { installLocalLightCulling } from 'roamwright/rendering/light/local-lights.js';

installLocalLightCulling(); // once, before the first material is compiled
```

## Many long jobs at once that together may not hold a frame

`createSharedTurns` of `runtime/frames/shared-turns.js`. One budget of a frame's time for many long jobs at once: rooms that are furnished, houses that go up. Each job by itself holds a frame for a few milliseconds and waits for the next; thirty of them side by side would hold it for thirty times as long. Here they take turns, and the one that began first goes on first, so that things come whole one after another rather than all of them at the very end.

```js
import { createSharedTurns } from 'roamwright/runtime/frames/shared-turns.js';

const turns = createSharedTurns();
async function furnish(room) {
  const nextTurn = turns.join(); // this job's own place in the row
  for (const thing of room.things) {
    await nextTurn();
    thing.stands = true;
  }
}
await Promise.all([{ things: [{}, {}] }, { things: [{}] }].map(furnish));
```

**Gives back:** `join` gives a job its place: a function that waits for its next turn, to be called between two of its pieces.

## No more than sixty frames a second on a screen that shows more

`createFrameCap` of `runtime/frames/frame-cap.js`. At most sixty frames a second, on every level of quality: a screen of 120 or 144 Hz costs no more than one of 60.

```js
import assert from 'node:assert/strict';
import { createFrameCap } from 'roamwright/runtime/frames/frame-cap.js';

const isDue = createFrameCap();
assert.deepEqual([0, 8.3, 16.7, 25, 33.3].map(isDue), [true, false, true, false, true]); // a screen of 120 Hz
```

**Gives back:** Asked at each refresh with its time in milliseconds: whether a frame is drawn at this one.

## One geometry's buffers shared by several meshes, or arrays made on a worker turned into a geometry

`geometryView` of `geometry/meshes/geometry-view.js`. Turn builder arrays into BufferGeometry, and share a source geometry's buffers under a view's own identity. Kept apart from the larger coloured-part builder so disposal can also find a view's source.

```js
import * as THREE from 'three';
import { geometryView } from 'roamwright/geometry/meshes/geometry-view.js';

const crate = new THREE.BoxGeometry(1, 1, 1),
  shared = geometryView(crate); // its own identity, the same buffers on the card
```

## One long piece of work spread over frames, or done at once where nobody waits

`atOnce` of `runtime/frames/in-steps.js`. Long work written as a generator that yields every fraction of a millisecond, so that the same code runs at once where nothing waits for it (a worker) and a few milliseconds a frame where a page is drawing (a browser with no workers to give).

```js
import { atOnce, overFrames } from 'roamwright/runtime/frames/in-steps.js';

function* paintHouses(houses) {
  for (const house of houses) {
    house.isPainted = true;
    yield; // here a frame may be drawn
  }
}
const houses = [{}, {}, {}];
await overFrames(paintHouses(houses));
atOnce(paintHouses(houses)); // the same work, for a test or a build
```

**Gives back:** What it returns. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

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

## One wind for the trees, the sails and the smoke

`createWind` of `motion/weather/wind.js`. Share the same horizontal wind between simulation code and shader effects.

```js
import { createWind } from 'roamwright/motion/weather/wind.js';

const { wind, uniforms, update } = createWind({ speed: 1.5, direction: 0.4 });
update(seconds, 0); // once a frame; `uniforms` go into any material that sways
```

**Gives back:** `wind` holds a unit direction (x, z), speed and gust. In the shader, `uWind.xy` is X/Z velocity, `uWind.z` is gust, `uWindAxis` is the fixed prevailing direction, and `uWindDrift` is accumulated displacement in metres. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map-meadow.js](../../examples/from-map-meadow.js).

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

## People and a visitor who walk out on a jetty or a deck

`floorsOver` of `geometry/ground/floors-over.js`. Level floors over a ground: a landing stage, a deck on posts, the planks of a bridge. Whoever asks how high the ground is gets the floor where there is one, so that people, beasts and the visitor walk out on it. `createWorldLand` takes them as its `floors`.

```js
import { floorsOver } from 'roamwright/geometry/ground/floors-over.js';

const groundAt = floorsOver((x, z) => -0.1 * z, [{ x: 0, z: 4, y: 1.2, turn: 0, wide: 3, long: 16 }]);
groundAt(1, 12); // 1.2, on the planks
```

**Gives back:** The higher of the ground and what floor lies there. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## Put a printed map's coast, roads and mountains into a land's metres

`createMapWindow` of `math/plane/map-window.js`. A window of a map, laid out as a square of ground: what turns the map's own units into that land's metres, so that a coast, a road or a mountain is written down as it is read off the map. North is -z, and up on the map.

```js
import { createMapWindow } from 'roamwright/math/plane/map-window.js';

const { at, anchor, path, metres } = createMapWindow({ x: 100, y: 40, span: 200 }, { size: 4000, centre: { x: 0, z: 0 } });
at(200, 140); // [0, 0], the middle
metres(5); // 100
```

## Roads of a map laid evenly over a slope, with both carriageways at one height

`gradeRoads` of `geometry/ground/graded-roads.js`. The heights of a net of roads: even along their length, smooth over what the land does in short waves, and the two carriageways of one road side by side at one height. A road goes before all that joins it: the paths that come up to it are graded after it, with its heights as their pins (`gradeWays`).

```js
import { gradeRoads, roadHeights } from 'roamwright/geometry/ground/graded-roads.js';

const roads = gradeRoads({
  heightAt: (x, z) => x * 0.05 + Math.sin(z * 0.2),
  roads: [{ line: [[0, 0], [0, 90]], isOneWay: true }, { line: [[10, 90], [10, 0]], isOneWay: true }],
});
roads[0].line; // [[0, y, 0], [0, y, 6], ...]
roadHeights(roads)(1, 30); // the first one's there
```

**Gives back:** For each road its points as `[x, y, z]`, more of them than were given. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js).

## Roads that bend in curves, though the map tells them by a few points

`smoothRoads` of `geometry/ground/smooth-roads.js`. Roads as they are built, from lines as a map has them: a line's corners become arcs, wide ones on a wide road and tight ones in a yard, and go on so from one row to the next where a road is told in several. Worker-safe.

```js
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';

const [road] = smoothRoads([{ line: [[0, 0], [40, 0], [70, 25]], width: 7 }]);
console.log(road.line.length); // the corner is an arc now
```

**Gives back:** The same rows, each line with more points; two that go on in one another meet on one curve. **Shown by:** [bilkent/estates/paths.js](../../examples/bilkent/estates/paths.js), [bilkent/estates/pond.js](../../examples/bilkent/estates/pond.js).

## Roads that meet with round corners, and one unbroken kerb along them all

`roadSurface` of `geometry/ground/road-surface.js`. What a net of roads covers, as it is built: strips along their lines, and wherever two of them, or a road and a yard, come together the corner between them rounded as a car turns, the nose of an island round, a strip too narrow to stand between two roads gone. Its edge comes as closed lines for one kerb that runs on without a gap. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';

const roads = smoothRoads([
    { line: [[-60, 0], [60, 0]], width: 7 },
    { line: [[0, 0], [0, 50]], width: 6 },
  ]),
  { areas, kerbs } = roadSurface({ roads });
layGround({
  heightAt: () => 0,
  rect: { x0: -40, z0: -20, x1: 40, z1: 40 },
  areas: areas.map(({ road, ...area }) => ({ ...area, surface: 'asphalt', colour: 0x515255, rise: -0.13, group: 'road', edge: false })),
  kerbs: kerbs.map(line => ({ line, group: 'road', width: 0.18 })),
});
```

**Gives back:** `areas`: `{ points, lot }` of a yard and `{ line, width, road }` of a road, the number of its row; they reach out under the kerb, to be held within `kerbs` (`layGround` does so), which are closed lines with what is covered to their left, and give what fills the corners. **Shown by:** [bilkent/outskirts.js](../../examples/bilkent/outskirts.js).

## Roofs, chimneys and wedges that nobody flies through, cheaper than their faces

`solidUnder` of `motion/solids/sloped-solid.js`. Solids whose head slopes: a pitched roof, a wedge, a chimney, a ramp of earth. Each is what lies under some planes within a convex outline, so that a hipped roof is one shape and a distance to it a few multiplications; and many of them told as one, as a house is with all that stands on it.

```js
import { solidUnder, solidsTogether } from 'roamwright/motion/solids/sloped-solid.js';

const outline = [[0, 0], [8, 0], [8, 6], [0, 6]], // a gable: up from one long side and from the other, a metre to two
  gable = solidUnder({ points: outline, y0: 5, slopes: [[0, 0.5, 5], [0, -0.5, 8]] }),
  flue = solidUnder({ points: [[1, 1], [2, 1], [2, 2], [1, 2]], y0: 5, y1: 8 }),
  roof = solidsTogether([gable, flue]);
console.log(roof.topAt(4, 3), roof.topAt(1.5, 1.5)); // 6.5 on the ridge, 8 on the chimney
console.log(roof.distance(4, 8.5, 3) < 2); // true
```

**Gives back:** The solid, for `createKeepOut`, with `topAt(x, z)`: the height of its head there, -Infinity beside it. Its `distance` is exact over a face and a little short off a corner.

## Rows of a grid baked on a worker and put back in their place

`cutRows` of `runtime/workers/grid-rows.js`. Rows of baked grids, cut out to be sent from a worker and put back in their place on the page. A grid is a typed array of `rows` rows, with any number of values to a row (a height, three of a normal, four of a cover).

```js
import { cutRows, pasteRows } from 'roamwright/runtime/workers/grid-rows.js';

const heights = new Float32Array(65 * 65),
  band = cutRows([heights], 65, 0, 8); // on the worker
pasteRows([heights], 65, 0, band); // on the page
```

## Shadows of leaves, cloth and crowds that have the shape they are drawn in

`installShadowDepth` of `rendering/materials/shadow-depth.js`. Shadows of materials that cut or move their own shape, all through one shared shadow material to a kind.

```js
import { installShadowDepth } from 'roamwright/rendering/materials/shadow-depth.js';

installShadowDepth(renderer); // once, before the first shadow is drawn
```

**Gives back:** Cleanup handle that uninstalls this renderer's hooks and frees shared materials. **Ends:** `dispose()`.

## Sheep tracks, tussocks and half-sunk stones on wild ground underfoot

`createNearRelief` of `geometry/land/land-near-relief.js`. A land's shape finer than its baked heights: what the eye finds on wild ground underfoot. Sheep-track steps along the contours of a slope, shallow runnels down it, tussocky hummocks on the flat, and stones half sunk in the turf, more of them where the slope is steep. A land adds it to its baked heights wherever the ground is read, so whatever stands on the ground stands on it, and draws it with its finest mesh near the viewer. It is weighed by a mask of how wild each cell is (`land-wildness.js`), so what is built and laid out keeps its level.

```js
import { createNearRelief } from 'roamwright/geometry/land/land-near-relief.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const relief = createNearRelief({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
```

**Gives back:** The relief at a place over ground of baked height `height`, in metres. `mask` holds how much relief each grid point has (0 to 255) and `normals` three numbers to a point; nought where the ground is not wild or the mask is empty.

## Shelves full of goods in a supermarket or a shop at sixty frames a second

`createGoodsStock` of `rendering/props/goods-stock.js`. The goods of a shop, thousands of them, for a handful of draws. The rows a room's shelves tell (`geometry/props/stock-rows.js`) are blocks whose fronts are painted with goods, all of one room in one draw; within an arm's few lengths of the eye the first of each row stand there as shapes, with a block of the others behind them. Both come from one outline and one sheet of labels, so that nothing changes as one comes near.

```js
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';

const stock = createGoodsStock({ labels: { honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e } } }),
  kit = createWalkInKit({ mirrored: skyTexture, stock }); // the rooms of its buildings are now filled by it
```

**Gives back:** `dress` is told those materials once a kit has made them read a room's light. `stand` gives a set of rows: its `mesh`, drawn in the frame `matrix` leaves them in; `corners`, where and how their light is asked; `light(sky, lamp)`, told what came of it; `dispose`. `near` is the group of the shapes, in the world's frame, and `world` leads there from the frame of the mesh. **Ends:** `dispose()`.

## Small jobs done in what a frame has to spare

`createFrameBudget` of `runtime/frames/frame-budget.js`. Shares what a frame has to spare among jobs that would rather be done now than later: uploads, small builds, detail near the eye. Each asks before it runs, and is refused when the frame is full.

```js
import { createFrameBudget } from 'roamwright/runtime/frames/frame-budget.js';

const budget = createFrameBudget();
```

**Gives back:** `begin()` at the start of each frame; `task(step)` registers a job and gives the function that tries it, which tells whether it ran. **Shown by:** [from-map.js](../../examples/from-map.js).

## Soot, rain runs and trodden earth over a wall or a yard

`createStainMaterial` of `rendering/materials/stain-material.js`. Procedural weathering stain decal material: sill rain runoff streaks, chimney soot washes, tilled garden furrows/clods, and ragged ground wear blotches, all encoded in vertex RGB.

```js
import { createStainMaterial } from 'roamwright/rendering/materials/stain-material.js';

const stain = createStainMaterial();
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Stains, soot and wear on walls and before doors

`kitWear` of `geometry/towns/house-kit-marks.js`. Weathering on a house kit's walls: stains run down from sills and eaves, soot above openings, wear and tilled earth on the ground, all as see-through decals in the kit's `stain` builder. Each decal's vertex colour is not a colour: it carries (across, down, pattern) for the material that draws the kit's stains. Worker-safe and stateless.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { kitTilled, kitWear } from 'roamwright/geometry/towns/house-kit-marks.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
kitWear(kit, 3, 2); // where boots have passed: three metres by two
kitTilled(kit, 1, 0.05, 6, 5, 1.2); // a bed of dug earth
```

## Stones and wet earth at the edge of a lake

`lakeShore` of `rendering/water/shore-shaders.js`. The ground at the edge of the water: loose stones, and the shore of a lake or any still water. The sea's beach, with its swell and swash, is in sea-shaders.js.

```js
import { lakeShore } from 'roamwright/rendering/water/shore-shaders.js';

const glsl = lakeShore({ level: '4.0' }); // a step of the ground's fragment shader
```

## Swell, surf and wet sand on a coast

`seaBody` of `rendering/water/sea-shaders.js`. The shader parts of a sea: its waves, the foam of its surf and the wet sand it leaves.

```js
import { seaBody } from 'roamwright/rendering/water/sea-shaders.js';

const glsl = seaBody({ surf: [0.1, 0.14, 0.13] }); // a step of the water's fragment shader
```

## Textures painted on workers while the page starts

`createTextureFills` of `rendering/gpu/texture-fills.js`. Makes textures on workers while the page starts: each is empty until its pixels come, and the first frame waits for those asked for by then.

```js
import { createTextureFills } from 'roamwright/rendering/gpu/texture-fills.js';

const fills = createTextureFills({
    definitions: { stone: { size: 256 } },
    fillPixels: () => new Uint8Array(256 * 256 * 4).fill(128),
  }),
  stone = fills.filledTexture('stone');
```

**Gives back:** `filledTexture(name, options)`; `fillTextures()`, which sends the requests off; `texturesFilled()`, a promise for the first frame to wait for; and `filledLater(name, options)` for one that is needed only later.

## The air rushing past somebody who falls

`rushOfAir` of `runtime/sound/sound-falls.js`. The sounds of a fall through the air, methods of a soundscape as those of sound-voices.js are: the air that rushes past a body, and the cry of somebody who falls awake. Both grow with the speed of the fall and stop short as it ends.

```js
import { rushOfAir } from 'roamwright/runtime/sound/sound-falls.js';

const gain = rushOfAir(22); // at twenty-two metres a second
```

## The box, cylinder, cone and stone that everything is put together from

`createUnitShapes` of `geometry/builder/primitives.js`. Unit meshes, transforms and colour helpers for assembling models with a geometry builder.

```js
import { box, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';

const { box, cyl } = createUnitShapes(); // each one metre across, to be stretched
```

**Gives back:** The shapes by name. `rock` is one stone of a family: a builder and the instanced placers lay, at each place, the one that belongs there. **Shown by:** [bilkent/estates/club-halls.js](../../examples/bilkent/estates/club-halls.js), [bilkent/estates/pond-deck.js](../../examples/bilkent/estates/pond-deck.js).

## The faces of a town of today as a mesh of their own

`cityMesh` of `rendering/towns/city-mesh.js`. The faces of a town of today (`CityFaces`, geometry/builder/city-surface.js) as three.js takes them: a geometry for a batch, or a mesh.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'bench', x: 0, y: 0, z: 0, yaw: 0, pick: 0.4 });
scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
```

**Gives back:** The mesh. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The faces of one building out of a kit that holds a whole street

`facesSince` of `geometry/builder/faces-since.js`. The faces that a building adds to a kit which many things share, for whoever wants that one alone: to stop a flyer by what is drawn, to weigh it, to draw it again apart.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { facesSince } from 'roamwright/geometry/builder/faces-since.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew(),
  since = facesSince(kit);
domedHall(houses.site(kit), { wide: 9 });
since().length; // a list of corners for each stuff the hall is made of
```

**Gives back:** Asked later, a copy of the corners put in since, three numbers each and three to a face, for each stuff that has any: what `bakeSolidShell` (motion/solids/solid-shell.js) takes. Faces that share their corners (`triangles` of a builder) are left out.

## The grain and the marks of skin, one image for everybody

`paintPersonTexturesBy` of `rendering/materials/person-textures.js`. The images every person's skin is drawn with (math/people/skin-textures.js), made once for the page and shared: by an application's workers where it offers them (`paintPersonTexturesBy`), else here on first use.

```js
import { paintPersonTexturesBy, personTexturesPainted } from 'roamwright/rendering/materials/person-textures.js';

paintPersonTexturesBy(what => pool.run('skin texture', what)); // or leave it out, and the page paints them
await personTexturesPainted();
```

## The height one stands at on bridges, quays and stairs over the ground

`createDeckSurface` of `motion/solids/deck-surface.js`. How high one stands where there may be floors over the ground: bridges, quays, stairs, platforms.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createDeckSurface } from 'roamwright/motion/solids/deck-surface.js';

const decks = [{ x: 0, z: 0, hx: 3, hz: 7, y: 3, k: 0, c: 1, s: 0 }]; // a bridge three metres up
const heightAt = createDeckSurface(decks, groundAt, { x0: -20, z0: -20, size: 40, cellSize: 4 });
heightAt(1, -2); // 3
```

## The heights of paths between counted flights of steps

`gradeWays` of `geometry/ground/graded-ways.js`. The heights of a net of paths whose stairs are counted. A map of heights is smooth and knows no step; the steps on the ground do. So every flight takes exactly its steps, what is known to be level stays level, and the slopes between share out what is left of the fall.

```js
import { gradeWays } from 'roamwright/geometry/ground/graded-ways.js';

const graded = gradeWays({
  heightAt: (x, z) => -z * 0.05,
  ways: [{ line: [[0, 0], [0, 40]] }, { line: [[0, 40], [0, 44]], rise: -1.5 }, { line: [[0, 44], [0, 90]] }],
  pins: [{ x: 0, z: 0, y: 0 }],
});
graded[1].line; // [[0, y, 40], [0, y - 1.5, 44]]
```

**Gives back:** For each way its points as `[x, y, z]`. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js).

## The hole a great blow has left in the ground

`craterDip` of `geometry/land/crater-profile.js`. Pure impact-crater height-profile function: ragged bowl depression with a thrown-subsoil lip. Zero Three.js dependencies so terrain-height workers can import it without pulling Three.js.

```js
import { craterDip } from 'roamwright/geometry/land/crater-profile.js';

const dug = craterDip({ x: 0, z: 0, r: 14, depth: 5 }, 3, 0); // metres under the ground as it was
```

**Gives back:** Vertical height displacement in metres.

## The houses of a street from where its fronts begin and end

`frontageBays` of `math/plane/frontage.js`. Street fronts cut into bays: a plan says where each unbroken front begins and ends, and this shares it out among houses as near to a wished breadth as fills it. What each bay is, a house, a store or a yard, is the plan's own.

```js
import { frontageBays } from 'roamwright/math/plane/frontage.js';

frontageBays([-40, -15, -11, 9], 8.5); // three houses, a lane of four metres, two houses
```

**Gives back:** The bays: the middle and breadth of each, where its front begins and ends, and whether it is the first or the last of that.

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

## The largest picture a world draws, on a desk and on a phone

`pictureLimit` of `runtime/device/picture-limits.js`. The largest picture that is ever drawn, on every level of quality: on a desk 3840 x 2160, on a phone 1920 x 1080. They are ceilings: a screen of fewer dots is drawn at its own. The most frames a second are in `frame-cap`.

```js
import assert from 'node:assert/strict';
import { drawnRatio, pictureLimit } from 'roamwright/runtime/device/picture-limits.js';

const limit = pictureLimit({ kind: 'desktop' });
assert.equal(drawnRatio(3008, 1692, 2, limit) * 3008, 3840); // a screen of 6016 x 3384
assert.equal(drawnRatio(1366, 768, 1, limit), 1);
```

**Gives back:** `width`, `height`.

## The layers of a rock, thick and thin, hard and soft

`createBedProfile` of `geometry/land/strata-beds.js`. The layers of a rock: how thick each is, how hard and of what colour.

```js
import { createBedProfile } from 'roamwright/geometry/land/strata-beds.js';

const { bedAt, bedProfile } = createBedProfile({ seed: 7, bedRange: [-20, 180], bandThickness: [16, 40] });
bedProfile.hard[bedAt(40)]; // how hard the layer 40 m up is, 0 to 1
```

**Gives back:** `bedAt(height)` and `bandAt(height)` give the index of a layer in `bedProfile` and `bandProfile` (arrays `top`, `thick`, `hard` from 0 to 1 and `tint` from 0 to 1); `column(width)` samples the beds for a shader.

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

## The mottled colour of a bare hide

`blend` of `geometry/animals/hide-colours.js`. What colours a bare hide: noise in three dimensions, a blend of two linear colours, and marks laid over it.

```js
import { blend, mottle } from 'roamwright/geometry/animals/hide-colours.js';

const [dark, pale] = [[0.05, 0.04, 0.03], [0.2, 0.16, 0.12]];
blend(dark, pale, mottle(0.1 * 9, 0.4 * 9, 0.2 * 9)); // the colour at a place of the hide: marks a ninth of a metre across
```

**Gives back:** A new colour.

## The place a part or a thing stands at, and which way it is turned

`standing` of `geometry/props/craft.js`. What the parts of a thing share as they are made: the builder of each stuff, the frame they stand in, and how use has left their wood.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

buildThing(into, 'chair', { at: standing(2, 0, -1, Math.PI / 2) }); // two metres to the right, turned a quarter
```

**Gives back:** A frame of its own. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## The plan of a maze, whole or in ruins, for hedges or walls

`mazeWalls` of `math/plane/maze.js`. The plan of a maze: the walls left standing between the cells of a grid, every cell reached by one way and as many blind ends as the carving leaves; or of its ruin, where time has breached some of them. What the walls are, hedges, courses of stone or ditches, is for whoever builds it.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { mazeWalls } from 'roamwright/math/plane/maze.js';

const hedges = mazeWalls({ cols: 14, rows: 9, cell: 3, random: mulberry32(8) }); // [[x0, z0, x1, z1], ...]
const ruin = mazeWalls({ x0: -20, z0: 5, cols: 12, rows: 6, cell: 5, breach: 0.15, mouth: 0.3, random: mulberry32(8) });
```

**Gives back:** Each wall that stands, one cell long: `[x0, z0, x1, z1]`. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## The same picture lit the short way on a phone

`createLeanLit` of `rendering/light/lean-lit.js`. A lean lit program for the near surfaces of a performance-aimed preset (a phone's): the sun with a cheap shadow, the sky's hemisphere and ambient light, an optional analytic sky and ground environment, dimmable point and spot lights, and the material's own colour and emissive stages, drawn without the physical material's specular, image-based light, normal perturbation and multi-tap shadow filtering.

```js
import * as THREE from 'three';
import { createLeanLit } from 'roamwright/rendering/light/lean-lit.js';

const lean = createLeanLit(),
  wall = lean.adopt(new THREE.MeshStandardMaterial());
lean.set(true, [scene]);
```

**Gives back:** `adopt` wraps a material's patch and program key (once; a material with no physical lighting is drawn as before), with the material's own sky light (`irradiance`, see `leanLightBlock`), which its program key must already part, and what it is (`role`: a name of the world's choice; `surface-material.js` gives `figure`, `leaf` and `built`); `set` turns the switch and marks every adopted material and every material drawn under `roots` for a new program. With it come the parts the lean program is to have (those not named are as the switch was made) and the roles that keep their own program all the same (`own`: people and cloth, say). It says whether anything changed; `enabled` reads the switch; `key` is the suffix the lean programs' keys carry now.

## The shape of a patch of rock, rubble or ash that lies on the ground, whatever the ground is

`groundBed` of `geometry/land/ground-bed.js`. Beds that lie on the ground wherever they are put: a shelf of bare rock swept clear of snow, a slide of broken stone under a cliff, ash about a pyre. A bed is told by how high it lies over the ground at each point, not by a height of its own, so that `layOnGround` (rendering/land/laid-on-ground.js) can set it down on any slope.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { groundBed, strewShards } from 'roamwright/geometry/land/ground-bed.js';

const random = mulberry32(7),
  bed = groundBed({ rings: 6, sides: 24, reach: [4, 5], random, rise: d => 0.04 * (1 - d), tint: () => [0.3, 0.28, 0.25] }),
  shards = strewShards({ count: 200, reach: [4, 5], random, tint: () => [0.4, 0.38, 0.33] });
```

## The shape of a tin, a jar, a bottle, a bag or a fruit as goods on a shelf have it, or one of my own

`formShape` of `geometry/props/stock-forms.js`. The shapes goods come in, each told once as an outline from foot to lid. From one outline are made the goods one could take in the hand, and the painted front that stands for a whole row of them farther off (`rendering/props/goods-stock.js`), so that nothing changes its shape as one comes near.

```js
import { formShape, STOCK_FORMS } from 'roamwright/geometry/props/stock-forms.js';

const { position, normal, paint, index } = formShape(STOCK_FORMS.bottle); // one metre wide, high and deep, its foot at the origin
```

**Gives back:** `paint` is, for each corner, where on the label it lies (across, up) and what covers it.

## The slopes, hips, valleys and ridges of a roof over any outline

`roofOver` of `math/plane/roof-over.js`. A hipped roof as a plan: which side of an outline each piece of it drains to, and how far that lies from its eaves. Any outline that does not cross itself, hollow corners, wings and crosses too: at a corner that juts out two slopes meet in a hip, in a hollow one in a valley, over the middle in a ridge. Pure arithmetic, worker-safe.

```js
import { roofOver } from 'roamwright/math/plane/roof-over.js';

const { slopes, ridges } = roofOver([[0, 0], [0, 20], [8, 20], [8, 8], [20, 8], [20, 0]]); // an L
slopes[0]; // { side, points: [[x, z, metres in from the eaves], ...] }; times the slope, how high
```

**Gives back:** Convex pieces, counter-clockwise, which together cover the outline once: a side may have several, all in one plane. A point is `[x, z, in]`, `in` its metres in from the eaves of its side. `flat` is what lies deeper than `deepest`; `ridges` the lines, two such points each, from which it falls to both hands: hips and ridges, and no valley.

## The texture of a soft round light

`createLightPoolTexture` of `rendering/light/light-pool-texture.js`. The picture of a soft round light: white, and clearer from its middle out to its edge. For a pool of lamplight on the ground, a glow in the air, or whatever else is brightest in the middle.

```js
import { createLightPoolTexture } from 'roamwright/rendering/light/light-pool-texture.js';

const map = createLightPoolTexture({ size: 128, falloff: [[0, 1], [0.3, 0.2], [1, 0]] });
```

## The walk of a film's people along a road, in a file or as a group, without working out each leg's seconds

`walkSteps` of `runtime/films/script-ways.js`. The steps of a film for people who are on their way: along marks at one pace, each leg begun as the last one ends; a part of a long road that many share, each at a place in the file; a group that keeps its order; and guards who do not wait like posts. Each gives rows of a scene's script (`scene-script.js`), to be put among the others in the order of their times. Metres and seconds are written to the hundredth.

```js
import { fileSteps, walkSteps } from 'roamwright/runtime/films/script-ways.js';

walkSteps(2, 'ann', [[0, 0], [4, 0], [4, 6]], { pace: 1.3 });
// [[2, 'move', 'ann', 4, 0, 3.08], [5.08, 'move', 'ann', 4, 6, 4.62]]
const road = [[0, 0], [0, -40], [30, -70]];
[...fileSteps(0, 'ox', road, [6, 60], { pace: 1 }), ...fileSteps(0, 'carter', road, [4, 58], { pace: 1, side: 1.2 })];
```

**Gives back:** The steps.

## The wall between two rooms of a plan, or the outline of several pieces together

`overlapsOf` of `math/plane/shared-edges.js`. Where outlines that lie side by side touch: the wall two rooms share, what is left of an edge once its neighbours are known, the outline round several pieces. Outlines run counter-clockwise seen from above, as `polygon.js` has it, so that two neighbours go along a shared edge opposite ways. Pure arithmetic, worker-safe.

```js
import { outlineRound, overlapsOf } from 'roamwright/math/plane/shared-edges.js';

const left = [[0, 0], [0, 4], [5, 4], [5, 0]],
  right = [[5, 1], [5, 6], [9, 6], [9, 1]];
overlapsOf([left[2], left[3]], right); // [{ from: 0, to: 3, side: 0 }]: metres along the edge
outlineRound([left, right]); // the one or more lines round both
```

**Gives back:** Metres along the edge, in order, and which of the outline's sides it is.

## The walls round a house or a yard from its corners, with a gap for its door

`outlineWalls` of `math/plane/outline-walls.js`. The plan of the walls round a house, a yard or a precinct: one stretch from each corner of its outline to the next, and two where a door stands in the middle of a side. What the walls are, courses of stone, planks or thorn, is for whoever builds them.

```js
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { outlineWalls } from 'roamwright/math/plane/outline-walls.js';

const shed = outlineWalls(rectangleCorners(0, 0, 6, 4, 0.2), { door: 1, gap: 1.4 }); // [{ from: [x, z], to: [x, z], side: 0 }, ...]
const jambs = shed.filter(({ jamb }) => jamb !== undefined); // the two pieces beside its door
```

**Gives back:** Each stretch: the side it stands in and, beside the door, whether it comes before it (0) or after it (1).

## The wings of an outline with many corners, for a roof over each

`wingsOf` of `math/plane/wings.js`. The wings of a house: the rectangles its outline is made of, each as long and as broad as goes into it, lying into each other as wings do. A roof hipped over each of them meets the others in valleys. Worker-safe.

```js
import { wingsOf } from 'roamwright/math/plane/wings.js';

export const wings = wingsOf([[0, 0], [0, 20], [8, 20], [8, 8], [24, 8], [24, 0]]); // two: 8 x 20 and 24 x 8, both over the corner
```

**Gives back:** An outline of four corners for each, those that cover most first, turned the way `outline` is after `cleanOutline`.

## Thousands of still things whose places are worked out once

`trackWorldMatrices` of `motion/bodies/world-matrices.js`. Where everything stands in the world, worked out once a frame and only for what moved Update world transforms once before rendering multiple passes. Compose a local matrix when its transform changes, then propagate changes through descendants. Reparenting also invalidates the world transform. For manually managed matrices, set matrixWorldNeedsUpdate after editing the matrix directly.

```js
import { trackWorldMatrices } from 'roamwright/motion/bodies/world-matrices.js';

trackWorldMatrices(scene);
```

**Gives back:** Call it once a frame before drawing.

## To know who speaks, who is spoken to and who laughs in a group of people at any moment

`createTurns` of `motion/people/talk-turns.js`. How the word goes round among two to five who stand together: who speaks, for how long, to whom, what is asked of somebody and then answered by them, and what is laughed at. No turn is as long as the last, whoever speaks may go on, and nothing comes round again. It is worked out from the clock and a seed alone, so it can be asked for any moment and be wound back.

```js
import { createTurns } from 'roamwright/motion/people/talk-turns.js';

const turns = createTurns(3, { seed: 0.4, shares: [2, 1, 1] }), // the first of them talks as much as the other two
  now = turns.at(12.5); // { speaker: 1, to: 0, voice: 1, since: 2.1, … }
turns.laughs(2, 12.5); // how far the third is into a laugh, 0 to 1
```

**Gives back:** `at`, `laughs`.

## To lay a thing along a line, one side of it turned as you want

`aimedFrame` of `geometry/builder/aimed-frame.js`. A frame that points along something: a blade by the way it hangs, a crest by the way it stands.

```js
import { aimedFrame } from 'roamwright/geometry/builder/aimed-frame.js';

const hanging = aimedFrame([0.2, 1, 0], [0, -1, 0.1], [1, 0, 0]); // from the hip down and a little forward
```

**Gives back:** The frame.

## Trees blown down, with the boughs of those that stand

`laidCrown` of `geometry/plants/laid-crown.js`. Where the crown of a standing tree lies once the tree has fallen: the same boughs, laid along the slope from its foot, crushed flat under their own weight and rolled any way. So a wood blown down is made of the wood that stands (`plant-trees.js`), with a trunk and a torn-up plate of its own.

```js
import { laidCrown } from 'roamwright/geometry/plants/laid-crown.js';

const at = laidCrown({ x: 4, z: 0, away: Math.PI, high: 11, thick: 0.9, tall: 10.4, groundAt, random: Math.random });
const firs = [at]; // among the matrices of the standing ones
```

**Gives back:** Where the model goes.

## What stands near a place, among thousands of things

`PointBuckets` of `geometry/ground/point-buckets.js`. Finds what stands near a place among thousands of things, without looking at them all.

```js
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';

const trees = [{ x: 3, z: 1, r: 0.4 }, { x: 40, z: 9, r: 0.6 }],
  near = new PointBuckets(trees, 4, tree => tree.r); // cells of four metres
near.some(2, 1, 1, () => true); // whether one stands within a metre
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Whether a place lies in any of a town's houses, blocks or squares, asked thousands of times

`createOutlineField` of `math/plane/outline-field.js`. Which of many outlines a place lies in: the houses of a town, the blocks and squares of a map. Asked of each outline in turn, a town of two hundred houses takes a crowd's planning most of a second; here only those near by are asked.

```js
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';

const over = createOutlineField([[[0, 0], [10, 0], [10, 10], [0, 10]]]);
over(5, 5); // 0: the first of them
over(20, 5); // -1: none
```

**Gives back:** The number of the first outline that the place lies in, -1 for none. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/planting.js](../../examples/bilkent/planting.js).

## Whether anything built flickers because two faces lie in one plane

`createPlaneFinder` of `geometry/meshes/one-plane.js`. Faces that lie over each other in one plane, or nearer to each other than the card's depth can tell from where they are seen: there each pixel is now of the one and now of the other, and the place flickers as one moves. Bodies go in as triangles, pairs of faces come out with their place and size. Worker-safe.

```js
import { createPlaneFinder } from 'roamwright/geometry/meshes/one-plane.js';

const finder = createPlaneFinder({ reach: 60 }),
  squareAt = (y, side) => [0, y, 0, 0, y, side, side, y, side, 0, y, 0, side, y, side, side, y, 0]; // two triangles, seen from above
finder.add({ name: 'table', position: squareAt(0.75, 1), look: 0x8a5a33 });
finder.add({ name: 'cloth', position: squareAt(0.75, 0.6), look: 0xffffff });
for (const { bodies, at, area, gap } of finder.find()) console.log(bodies.join(' and '), at, area, gap);
```

**Gives back:** `add` takes a body: its `name`; its `position`, three numbers a corner, and its `index`, if it has one; `matrix`, sixteen numbers that lay it, if any; `look`, the colour of its faces as one number, or `lookAt(corner)` that gives the colour at one; `stuff`, what it is of, and `light`, by what it is lit: two faces of one stuff, colour and light may lie over each other unseen; `isDouble`, seen from both sides; `lift`, how many steps of the depth buffer it is drawn nearer than it lies (a material's `polygonOffset`); `group`, bodies of one group are not held against each other. `find` gives the pairs, the largest first: `{ bodies, stuffs, lights, colours, at, from, to, wide, area, gap, normal, places }`, `at` a point of the largest shared piece, `from` and `to` the corners of the box round all of them, `gap` the least distance in metres, `area` all they share in square metres, `places` how many pieces it is in.

## Whether the page is on a phone, asked once

`readDevice` of `runtime/device/device.js`. Tells a page what kind of device it is on, once and in one shape. Everything that behaves differently on a phone takes this description as an option in place of testing the screen for itself.

```js
import { readDevice } from 'roamwright/runtime/device/device.js';

const { handheld } = readDevice();
```

## Which of thousands of convex parts, small and wide, lies uppermost at a place

`createFiledParts` of `geometry/ground/filed-parts.js`. Convex parts laid one over another, found by place: which lies on top here, and which reach into a square. A small part is filed in small squares and a wide one in wide ones: a wood of a square kilometre, filed as finely as a bed of roses, would lie in sixteen thousand lists of its own, in every worker that lays the ground.

```js
import { createFiledParts } from 'roamwright/geometry/ground/filed-parts.js';

const laid = createFiledParts();
laid.file([[0, 0], [0, 90], [90, 90], [90, 0]], { name: 'lawn' });
laid.file([[4, 4], [4, 8], [8, 8], [8, 4]], { name: 'bed' });
laid.at(6, 6).name; // 'bed': the last one filed lies on top
laid.over(0, 0, 16).length; // 2
```

**Gives back:** `file` takes a convex part, `[x, z]` corners in the turn in which `convexParts` gives them (x, then z), and what is to be known of it; `at` gives the uppermost at a place, of those that are meant; `over` all whose boxes reach into the square that begins there, in their order.

## White water on a reef or a bar seen from the shore

`surfSpray` of `rendering/effects/surf-spray.js`. Spray thrown up along a line of breakers far off: a reef, a bar, the mouth of a bay, where the waves themselves are too small to see. What throws the spray is the world's own (`particle-bursts.js`).

```js
import { surfSpray } from 'roamwright/rendering/effects/surf-spray.js';

const spray = (x, y, z, count, size, up) => {}; // the world's own: throws `count` drops from there
const surf = surfSpray(spray, { x: 0, z: -110, level: 0.5 });
surf(0.016); // in every frame, the seconds since the last
```

**Gives back:** What moves them on by some seconds.

## Windows with rooms behind them at night

`createFacadeGlassMaterial` of `rendering/materials/facade-glass-material.js`. Exterior building glass, doorway lamp, and live-flame material with Fresnel sky reflection and procedural interior-mapped rooms visible behind lit panes at night.

```js
import { createFacadeGlassMaterial } from 'roamwright/rendering/materials/facade-glass-material.js';

const glass = createFacadeGlassMaterial();
```

## Woods, heath and farms on ground too far off for anything to stand on it

`wildCountryGLSL` of `rendering/land/wild-country-surface.js`. The country of `geometry/land/wild-country.js` as a ground shader draws it, pixel by pixel from the same numbers: the lush and the parched reaches of its ground, its woods with their crowns, and, where a land is farmed, its farms: bent fields in strips between hedges, gathered in some reaches and missing in others. For ground that has no map of its own, as past the edge of a land. Every part fades into its own mean before a pixel grows too wide for it, so nothing shimmers and nothing changes as the eye climbs. Where a pixel is as wide as a point of the country's map, the whole of it is read there, drawn already.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { wildCountryGLSL } from 'roamwright/rendering/land/wild-country-surface.js';

const country = createWildCountry({ noise: createNoise(7) }),
  tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
  glsl = wildCountryGLSL({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
```

**Gives back:** GLSL that declares `uniform sampler2DArray uWildMap`, `uniform sampler2D uWildGrain` and `vec3 wildCountry(vec2 at, vec3 ground, float px, float farmed)`: the ground's colour at world X and Z `at`, in linear light, `ground` its own, `px` the metres a pixel spans and `farmed` how much of its farms lies there, 0 to 1.

## Wool, leather or mail told apart on one figure's clothes

`garmentTag` of `geometry/bodies/garment-tags.js`. What each point of a figure's clothes is made of, as one number its material reads.

```js
import { KIND, garmentTag } from 'roamwright/geometry/bodies/garment-tags.js';

const cloak = garmentTag(KIND.wool); // the number every point of the cloak carries
```

## Work that waits until the page has a moment to spare

`whenIdle` of `runtime/frames/when-idle.js`. Runs a piece of work when the page has nothing better to do, and no later than it is told.

```js
import { whenIdle } from 'roamwright/runtime/frames/when-idle.js';

whenIdle(() => console.log('the map is made ready, though nobody asked for it yet'), { timeout: 2000 });
```
