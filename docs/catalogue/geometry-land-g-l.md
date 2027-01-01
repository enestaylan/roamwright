---
title: geometry/land, g-l
---

# geometry/land, g-l

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/land/` whose name begins with g to l, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cliff with a town or a shore below it, seen from its lip

`raiseLipCliff` of `geometry/land/lip-cliff.js` ([Parts](part.md)). A cliff under a line of its own, with the high ground behind it: a weathered face from the lip down to the ground at its foot, and the plateau running back from the lip, over rows further and further apart, down to a shore of its own. It is for a scene seen from the cliff's top or from below it, whose lie is formulas; a land's own cliffs are `createLandCliffs`.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { raiseLipCliff } from 'roamwright/geometry/land/lip-cliff.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = new GeometryBuilder(), turf = new GeometryBuilder(); // its face, and the ground behind its lip
raiseLipCliff({ rock, turf }, { // two builders of vertex colours
  reach: 1100,
  lipAt: x => 5 + 12 * Math.sin(x / 90),
  topAt: () => 58,
  groundAt: () => 3,
  noise: createNoise(7),
});
```

## A crust, silt or a pond that keeps out of the ravines cut through its ground

`levelGround` of `geometry/land/level-ground.js` ([Parts](part.md)). Where the ground of a sheet lies level enough to hold what only dries or stands on the flat: a pan's crust, a flood's silt, a pond.

```js
import { levelGround } from 'roamwright/geometry/land/level-ground.js';

const sheet = { heights: new Float32Array(33 * 33), stride: 33, spacing: 6 },
  level = levelGround(sheet, { left: 8, top: 8, width: 10, height: 10 });
level[0]; // 1: nothing near that point stands over it
```

**Gives back:** How far each point of the window, row by row, is level ground, 0 to 1.

## A deep crack through a glacier, with bridges of ice over it

`buildIceCrevasse` of `geometry/land/ice-crevasse.js` ([Parts](part.md)). Glacial ice crevasse cut through an ice sheet (`buildIceCrevasse`): opposing sheer walls with horizontal compressed-ice strata bands, basal undercut and optional crystalline cavern pillars, wind-carved rim lips merging into the surrounding ice sheet, dark wet floor, and arched snow bridges spanning narrow reaches with walkable deck records. Emits 3-channel skin tuples `[frost, band, crack]` compatible with `rendering/land/ice-material.js` (or plain linear RGB when `plainColor` is set). Worker-safe.

```js
import { buildIceCrevasse } from 'roamwright/geometry/land/ice-crevasse.js';

buildIceCrevasse({ solid: into }, { pts: [[-35, -4], [-10, 3], [15, -3], [35, 4]] });
```

**Gives back:** `sheetRows`, when asked for: one strip a side, a row of `[x, y, z]` points from the rim outward at each sample.

## A hill of bare rock that stands alone out of a plain or a dry sea

`knollRings` of `geometry/land/knoll.js` ([Parts](part.md)). A knoll of weathered rock standing out of a plain, raised over its ground as a mesh of its own: an old reef, a butte worn by wind, a rock islet left high and dry. Round its foot drifted sand banks up out of the ground; its sides rise from the sand undercut at the foot, bulging into knobs and overhangs and pitted with dents, unevenly round it; its brow is rounded and its top rough, the roughness growing towards the rim. `gives it as rings of points from the outer edge of its sand inwards to its middle, and {@link layKnoll` turns them into smoothly lit, coloured triangles. Pure arithmetic, worker-safe.

```js
import { knollRings, layKnoll } from 'roamwright/geometry/land/knoll.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise: noise } = createNoise(3);
const rings = knollRings({ x: 0, z: 0, radius: angle => 20 + Math.sin(angle * 3) * 4, level: 9, ground: groundAt, noise });
layKnoll(into, rings, (x, y, z, part) => (part === 'sand' ? [0.5, 0.4, 0.26] : [0.3, 0.27, 0.23]));
```

**Gives back:** `points[ring][segment]` as `[x, y, z]` (each ring closed by its first point again), each ring's part and profile height, and each segment's bearing.

## A hill, a keep or a great block of obsidian, jet or ice, broken in curving planes

`glassMount` of `geometry/land/glass-mount.js` ([Parts](part.md)). A mass of black glass as large as a hall or a hill: obsidian as it breaks, in curving planes that meet in sharp edges, rippled where they were struck, some corners crushed white, and one broad face left dull by the weather. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { glassMount } from 'roamwright/geometry/land/glass-mount.js';

const glass = new GeometryBuilder();
glassMount(glass, { wide: 40, high: 18, deep: 42, seed: 3 }); // its weathered face to +z
```

**Gives back:** The middle of the face's foot, or of its front where it has none.

## A land's ground from two or three functions of your own

`createLand` of `geometry/land/land.js` ([Groups and places](place.md)). A land's baked ground from a world's shape functions: one main sheet that every builder, walker and map of the land reads (`land-sheet.js`), and any coarser sheets that carry the ground on past its edge, which are only drawn. The world says what a point of ground is (`point`: its height and whatever channels it names, a colour, a cover, a water depth), what must be worked out once before the first row (`prepare`), what a slope does to a point's channels once the heights are finished (`slope`), and how its horizon angles are traced (`horizon`); this module owns everything else of the sheets' life: laying them out, baking their rows (on a pool's workers, `runtime/workers/land-bake.js`, or on the page: the same arithmetic), finishing their normals and horizon angles, the fixed order their arrays are kept and handed over in, and letting go.

```js
import { createLand } from 'roamwright/geometry/land/land.js';

const land = createLand({ point: (sheet, k, x, z) => (sheet.heights[k] = 10 + 6 * Math.sin(x / 120) * Math.cos(z / 90)) });
```

## A large stretch of ground worked out in a worker, with land about it to the horizon

`groundSquareArrays` of `geometry/land/ground-square-arrays.js` ([Matter and motion](matter.md)). Three-free typed-array builder for a square of ground and its optional horizon skirt (`geometry/land/terrain-extension`): lets Web Workers compute large ground heightfields without loading Three.js, returning transferable typed arrays that match `groundSquareGeometry` and `groundSkirtGeometry` (`geometry/land/ground-square`).

```js
import { groundSquareArrays } from 'roamwright/geometry/land/ground-square-arrays.js';

const land = { centerX: 0, centerZ: 0, size: 200, segments: 40, reach: 900 };
const { square, skirt } = groundSquareArrays({ ...land, heightAt, tint: () => [120, 110, 80] });
```

**Gives back:** `square`, `skirt`.

## A light copy of a heavy model, for when it is far away

`gathered` of `geometry/land/grid-gather.js` ([Matter and motion](matter.md)). A light version of a geometry, with an index or without, for a beast seen from far off: each point moved to the middle of the points in its cell of a grid, and the triangles that close up on that dropped. The plan (which cell each point falls in, which triangles are kept) is made once from one shape and laid over any pose of the same skin, so that every pose of a light beast keeps the same triangles, and with them one set of colours. Arithmetic only, so a pool's workers can use it.

```js
import * as THREE from 'three';
import { gathered } from 'roamwright/geometry/land/grid-gather.js';

const far = gathered(new THREE.SphereGeometry(1, 48, 32), 0.3); // no detail smaller than 30 cm
```

## A mound of old settlements, a barrow, a banked road or a quarry on a land's ground

`createEarthworks` of `geometry/land/land-earthworks.js` ([Parts](part.md)). Ground that people raised or dug, laid over a land's own height: flat-topped mounds of old settlements (tels), which may have a cliff on one side; barrows, cones of heaped earth; the bank a road is carried on, with a ditch down each side and a flat-topped dyke beyond it; shallow hollows; and quarried pits cut in benches, with a ramp out and cuts driven into their walls. Plain arithmetic over seeded noise, the same on a page and in a worker.

```js
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  earthworks = createEarthworks({ fbm, vnoise });
earthworks.layOut({ tels: [{ x: 0, z: 0, r: 90, h: 14 }] }, () => 20);
earthworks.heightAt(0, 0, 20); // the ground of twenty metres with the mound on it
```

## A patch of trodden earth, a stain or litter that lies on uneven ground

`createGroundPatchData` of `geometry/land/ground-drape.js` ([Parts](part.md)). Ground-drape patch geometry and loose surface debris scatter: draped elliptical discs conforming to any height field with feathered ragged edges, trodden rim banking, per-vertex surface look attributes (`aLook`), scattered cobbles/pebbles and droppings, and faceted pebble geometry. Worker-safe.

```js
import { createGroundPatchData, drapeGroundPatch } from 'roamwright/geometry/land/ground-drape.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const patches = createGroundPatchData();
await drapeGroundPatch(patches, { x0: 0, z0: 0, Y: groundAt }, mulberry32(4), { x: 0, z: 0, rx: 4, rz: 3, color: [0.15, 0.11, 0.07] });
```

**Gives back:** `pos`, `colours`, `looks`, `index`, `bits`.

## A plain that rolls, and is level under its towns

`createLandSwells` of `geometry/land/land-swells.js` ([Matter and motion](matter.md)). Rolling swells of a land's open country: broad, low rises and hollows that grow from nothing at the shore to their full height toward the hills, as a prairie or a farmed plain lifts to a range's foothills. Held level where the caller asks (under towns, fords and farmsteads), and zero on average, so a land's sea level, shore and settlements stay where they are. Pure arithmetic over a noise function the land passes in: worker-safe, free of Three.js.

```js
import { createLandSwells } from 'roamwright/geometry/land/land-swells.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const swell = createLandSwells({ noise: createNoise(7).fbm, swells: true });
```

**Gives back:** `swellAt(x, z, inland, held)`: metres to add to the ground at (x, z), `inland` metres from the shore; `held` (0 to 1) is how far the place is kept level.

## A river or a bay full of drifting ice

`planIceFloes` of `geometry/land/ice-floes.js` ([Groups and places](place.md)). Floating ice: the floes of a river or a bay that has frozen and broken up. Each floe is a flat slab of ragged outline whose top stands a hand over the water, its rim worn round and grey where floes have ground against one another, its sides blue-grey and wet down to the water and on under it, so no gap shows at the waterline. `scatters them over the water a world names (along a river, over a bay), never one on another; {@link buildIceFloes` adds them to a geometry builder as flat-shaded triangles with their colours, ready to merge into one mesh. Worker-safe; deterministic for a seed.

```js
import { buildIceFloes, planIceFloes } from 'roamwright/geometry/land/ice-floes.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const floes = planIceFloes({ count: 200, place: random => [random() * 80 - 40, random() * 18 - 9], size: [1, 5], random: mulberry32(3) });
buildIceFloes(into, floes, { level: 0 });
```

## A river's banks kept fine from further off than the open country

`heldAlong` of `geometry/land/held-lines.js` ([Parts](part.md)). Keeps the ground along a line (a river's banks) in a fine mesh further from the eye than the open country round it.

```js
import { heldAlong } from 'roamwright/geometry/land/held-lines.js';

const held = heldAlong(
  [
    [0, 0],
    [400, 60],
    [900, 40],
  ],
  { reach: 40 },
); // `held` of `terrainChunks`
```

## A road's bank and ditches with sides that hold, where the land's mesh is too coarse

`createDitchedGround` of `geometry/land/land-ditches.js` ([Parts](part.md)). The ground of a banked road with ditches, laid finer than the land's mesh. A heightfield with a point every few metres cannot hold a ditch and the dyke beyond it, a few metres each: its triangles stand over the ditch's floor and cut its sides into a zigzag. So beside such a road the ground is laid again as its earthworks are shaped (`land-earthworks.js`), a row every few metres along it and a column every metre or less across, from the road's middle out over the plain, and the land's mesh is drawn lower wherever it lies under that ground (`which `terrainChunks` asks), so that none of it shows through. Over the plain at its edges the finer ground lies a little over the mesh, and tucks under it at the very edge. What stands or walks on the ground stands on the finer ground ({@link DitchedGround.relief`).

```js
import { createDitchedGround } from 'roamwright/geometry/land/land-ditches.js';
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  earthworks = createEarthworks({ fbm, vnoise }),
  ditched = createDitchedGround({ earthworks });
```

## A small piece of ground of my own, shaped and coloured by a rule

`groundSquareGeometry` of `geometry/land/ground-square.js` ([Groups and places](place.md)). A square of ground for a space of its own: a flat grid shaped by a height function, coloured by a tint function, with the ground's grain coordinates, and optionally a skirt that runs it on to a far reach (`geometry/land/terrain-extension`) so that from the air it ends in the haze rather than at a cliff of nothing. Each has an async form that breathes between slices of its vertices and triangles, so a large ground never holds a frame. The world gives the material.

```js
import { groundSquareGeometry } from 'roamwright/geometry/land/ground-square.js';

const ground = groundSquareGeometry({ centerX: 0, centerZ: 0, size: 60, segments: 30, heightAt: (x, z) => Math.sin(x / 9) + Math.cos(z / 7), tint: (x, z, y) => (y > 1 ? [150, 140, 110] : [90, 110, 60]) });
```

## A smooth face of rock before a land's own steep wall

`rolledWall` of `geometry/land/kept-wall.js` ([Parts](part.md)). The wall of a height field's own ground, as a rock face laid before it stands where that wall is kept: rolled smooth. The triangles of a sheer wall that runs aslant of its grid stand in teeth, each as wide as a cell; a face that followed them would be toothed too, and one laid clear of them would bury what is built on the wall. So it lies on the foremost of them and bows only a little into the gaps between, as a great wheel rolled along the wall would. Whatever is set on such a wall is seated by the same ground. Plain arithmetic, the same on a page and in a worker.

```js
import { rolledWall } from 'roamwright/geometry/land/kept-wall.js';

const wall = rolledWall((x, z) => (x + 0.3 * z < 0 ? 12 : 0), 1, 0); // a wall that faces +x, in teeth where it runs aslant of the grid
wall(0.5, 3); // the height there with the rolled face over it
```

**Gives back:** Its height with the wall's rolled face over it.

## A thing with a broad foot on a slope

`lieOnGround` of `geometry/land/ground-lie.js` ([Parts](part.md)). How a thing with a broad foot lies on uneven ground: a waggon, a siege engine or a beached boat rests on the slope under all of it, not on the height at its middle. Plain arithmetic, for a page, a worker or Node.

```js
import { lieOnGround } from 'roamwright/geometry/land/ground-lie.js';

const hillside = (x, z) => 0.2 * x;
const { y, tip, roll } = lieOnGround(hillside, 10, 0, 0, { wide: 2.4, deep: 4.6 });
// y 2, tip 0, roll 0.197: level along its length, tipped with the hill across it
```

**Gives back:** The ground's height under its middle, metres; its tip about its own x and its roll about its own z, radians, in the order `TRS` takes them.

## A wall of glacier ice, clear in places, with a hollow behind it

`createIceCliffField` of `geometry/land/ice-cliff.js` ([Parts](part.md)). Fractured glacial ice cliff and shard geometry: shard-faceted leaning ice wall with clear break windows, removable central ice plug with jagged rim teeth, hollow backing cavity with internal crack veils and socket, fallen and burst ice blocks, brittle puddle sheets, and entombed silhouette figures. Pure geometry assembly into `GB` builders; worker-safe.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildIceCliffSheetPaced, createIceCliffField } from 'roamwright/geometry/land/ice-cliff.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const field = createIceCliffField(),
  parts = { solid: new GB(), pane: new GB(), plug: new GB(), teeth: new GB() };
await buildIceCliffSheetPaced(field, { x: 0, z: 0 }, groundAt, { random: mulberry32(4), into: parts, breathe: async () => {} });
```

**Gives back:** `cfg`, `plan`, `rise`, `heightAt`, `clearAt`, `crevasse`, `inPlug`, `depthAt`, `shardAt`, `faceZ`, `skinAt`.

## A wall of obsidian or black glass in a cliff, with shapes that move inside it

`glassCut` of `geometry/land/glass-cut.js` ([Parts](part.md)). A cut through a vein of black glass in a mountainside: one upright polished face, thirty paces or so long, under a broken crest, with a smoky sheet behind it, steps of native rock that go back into the mountain, and blurred figures that seem to stand within the glass. Obsidian, jet, a wall of frozen magma. The rocks heaped at its ends and along its crest are the world's own: the function gives back where they belong. Worker-safe.

```js
import { GeometryBuilder, mulberry32 } from 'roamwright';
import { glassCut } from 'roamwright/geometry/land/glass-cut.js';

const [glass, smoke, shades, rock] = [1, 2, 3, 4].map(() => new GeometryBuilder());
const { point, crest } = glassCut({ glass, smoke, shades, rock }, { x: 0, z: 0, ground: 12, high: 9, random: mulberry32(3) });
console.log(point(0, 0, crest(0.5))); // the lip over its middle
```

**Gives back:** `point` is the place so far behind the face, along it and up in the world; `crest` the height of its lip at a share of its length, 0 to 1; `half` half that length.

## Bare rock, scree and old snow where a slope is too steep for grass

`SLOPE_PAINT` of `geometry/land/land-paint-slope.js` ([Parts](part.md)). What a slope makes of a land's ground once its heights are finished: bare rock on steep ground, broken rock under a mountain's faces, old snow in its gullies, ice that lies on over a slope, and the crumbled brick a mound is heaped of. A part of `land-painter.js`, given to `createLand` as its `slope`.

```js
import { SLOPE_PAINT } from 'roamwright/geometry/land/land-paint-slope.js';

const steep = SLOPE_PAINT.least; // the slope from which grass gives way
```

**In `SLOPE_PAINT`:** `least`, `sheer`, `bare`, `bedded`, `cliff`, `scree`, `drift`, `swept`, `seeds`.

## Country past a land's own sheet, so that no horizon is empty

`landEdgeGrid` of `geometry/land/land-edge.js` ([Parts](part.md)). Land past a land's edge, so that no horizon is empty. Two things, each plain arrays that the caller makes meshes of:

```js
import { landEdgeHeightAt } from 'roamwright/geometry/land/land-edge-height.js';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';

const sheet = { x0: -1000, z0: -1000, size: 2000 },
  grid = landEdgeGrid({ sheet, groundAt: (x, z) => 12 + 0.002 * x, sea: 0 });
landEdgeHeightAt(grid, 1600, 0); // the height of what is seen out there
```

## Dry stream beds and the trails of herds over a plain

`createLandTrails` of `geometry/land/land-trails.js` ([Parts](part.md)). The dry beds water has left across a plain and the trails its herds have worn.

```js
import { stampPath } from 'roamwright/geometry/ground/path-field.js';
import { createLandTrails } from 'roamwright/geometry/land/land-trails.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const trails = createLandTrails({ noise: createNoise(7).vnoise, stamp: stampPath });
```

**Gives back:** `plan({...})` lays the washes and trails out and allocates the grids; `washDistance()`, `trailDistance()` and `cover()` give them (null before `plan` and after `forget`); `siteDistance(x, z)` is the metres to the nearest scene ground; `clear(x, z)` whether a place lies far enough from one.

## Dunes laid by one wind, in a sand sea or thinly over a plain

`createDuneField` of `geometry/land/land-dunes.js` ([Parts](part.md)). Dunes, shaped by one wind. Two models, for two kinds of ground:

```js
import { createDuneField } from 'roamwright/geometry/land/land-dunes.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const dunes = createDuneField({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
```

## Dust and mud thrown up in the colour of the ground they come from

`createGroundAlbedo` of `geometry/land/ground-albedo.js` ([Parts](part.md)). The colour of the ground under a point wherever the visitor is, for what the ground throws up: a burst's dust, a hoof's, mud from a wheel. It is read off the baked colours of whichever land the visitor stands on, and in a space without one is a loose tone of its own.

```js
import { createGroundAlbedo } from 'roamwright/geometry/land/ground-albedo.js';

let place = 'valley';
const groundAlbedo = createGroundAlbedo({
  lands: [{ here: () => place === 'valley', colourAt: (x, z, out) => Object.assign(out, [120, 108, 80]) }],
  loose: () => [190, 170, 130],
});
groundAlbedo(10, 20, [0, 0, 0]); // the valley's ground as linear light
```

**Gives back:** Writes the ground's colour at (x, z), in metres of the space the visitor is in, into `out` as linear red, green and blue, 0 to 1, and returns it.

## Everything a land bakes once and then reads, in one square grid

`createLandSheet` of `geometry/land/land-sheet.js` ([Parts](part.md)). A land's sheet: one square grid of points holding everything a land bakes once and then reads (heights, normals, the horizon's angles for low-sun shadows, and whatever channels the land names: colours, covers, water depth). The meshes (`terrainChunks`), what walks on the land and its map all read the same sheet, on the page and in workers.

```js
import { LAND_CHANNELS, bakeSheetNormals, bakeSheetRows, createLandSheet } from 'roamwright/geometry/land/land-sheet.js';

const sheet = createLandSheet({ x0: -640, z0: -640, spacing: 10, stride: 129, cells: 32, channels: LAND_CHANNELS });
bakeSheetRows(sheet, 0, 129, (land, k, x, z) => (land.heights[k] = 8 + 4 * Math.sin(x / 90)));
bakeSheetNormals(sheet);
```

**In `LAND_CHANNELS`:** `colors`, `cover`, `mineral`, `tel`, `depth`, `worked`.

## Fallen blocks of ice, a ridge the ice has pushed up, or a figure frozen in it

`buildFallenIceBlocks` of `geometry/land/ice-shards.js` ([Parts](part.md)). Glacial ice shards, fallen and burst ice blocks, the pressure ridges of a broken ice field, brittle frost puddles, and entombed silhouette figures accompanying `geometry/land/ice-cliff`. Pure geometry assembly into `GB` builders; worker-safe.

```js
import { createIceCliffField } from 'roamwright/geometry/land/ice-cliff.js';
import { buildFallenIceBlocks } from 'roamwright/geometry/land/ice-shards.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildFallenIceBlocks(createIceCliffField(), into, { x: 0, z: 0 }, { ground: groundAt, random: mulberry32(4), count: 60 });
```

## Footprints, a great beast's clawed tracks or a horse's hoofprints in dust, ash or snow; grit and cinders over a plain; the broken edge of a hole

`strewGrit` of `geometry/land/ground-litter.js` ([Parts](part.md)). What lies loose on open ground, laid piece by piece on whatever shape the ground has: the prints of those who walked or rode over it, grit and cinders, and the broken slabs round the lip of a hole. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw thousands of them as one.

```js
import { createUnitShapes } from 'roamwright';
import { layFootprints, strewGrit } from 'roamwright/geometry/land/ground-litter.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';
import { gravelStone } from 'roamwright/geometry/stones/stones.js';

const ground = (x, z) => 0.2 * Math.sin(x) * Math.cos(z),
  pieces = createRemains();
strewGrit(pieces, { shape: gravelStone(), count: 400, area: [-10, -10, 10, 10], ground });
layFootprints(pieces, { shape: createUnitShapes().sph, line: [[0, 8], [1, 0], [0, -8]], ground, seed: 2 });
console.log(pieces.count);
```

## Frozen puddles between the stones of a floor, or ice that ran down a wall

`iceGlaze` of `geometry/land/ice-glaze.js` ([Parts](part.md)). Ice over rough stone. `iceGlaze` freezes what stood in the hollows of an uneven floor: one level sheet through which the knobs of the rock stand up, broken into plates that have settled a little against one another, their broken edges white. `iceRuns` freezes what ran down a wall: tongues of ice, narrow where the water came out and thick where it gathered, spreading at the foot. Both write into a geometry builder with the colours `createIceMaterial` reads (`[white skin, dirt, stain]`). Pure geometry, worker-safe.

```js
import { iceGlaze } from 'roamwright/geometry/land/ice-glaze.js';

iceGlaze(into, { minX: 0, maxX: 8, minZ: 0, maxZ: 8, ground: (x, z) => Math.sin(x) * Math.cos(z) * 0.2, level: 0, seed: 4 });
```

**Gives back:** How many plates were laid.

## Ground from a function that gives its height

`createHeightfieldMesh` of `geometry/land/heightfield.js` ([Groups and places](place.md)). Build, sample and refine regular terrain grids in local X/Z coordinates. Heights follow the triangles used to render the surface.

```js
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';

const land = createHeightfieldMesh({
  size: 400,
  heightAt: (x, z) => 6 * Math.sin(x / 40) * Math.cos(z / 50),
  colorAt: (x, y, z, up, out) => out.set(up > 0.9 ? 0x6b7f4b : 0x7c7970), // grass where it is level, rock where it is steep
});
scene.add(land);
```

**Gives back:** The ground, with vertex colours and `receiveShadow` set; sample it with `heightfieldSampler`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## Hills that throw their shadow over a wide land when the sun is low

`bakeHorizonAngles` of `geometry/land/horizon-angles.js` ([Matter and motion](matter.md)). Precomputes 8-azimuth terrain horizon elevation angles (by default out to 740 m) for km-scale low-sun mountain shadows. Pure math/geometry helper safe to run inside Web Workers with zero Three.js dependencies.

```js
import { bakeHorizonAngles } from 'roamwright/geometry/land/horizon-angles.js';

const stride = 65,
  angles = bakeHorizonAngles(new Float32Array(stride * stride), stride, stride, 8);
```

**Gives back:** Packed 8-byte-per-vertex horizon buffer.

## How far each place lies from what people built, for what wears or roughens the ground

`wildness` of `geometry/land/land-wildness.js` ([Parts](part.md)). How wild each point of a land's grid is: how far it lies from what people built and laid out (towns and landmarks, the grounds its scenes are played on, roads, the channels of streams, farmland, water, the land's own edge). What wears or roughens the ground reads it: erosion (`erosion.js`) and the relief near the eye (`land-near-relief.js`) each touch only what it leaves wild, each with its own reach.

```js
import { wildness } from 'roamwright/geometry/land/land-wildness.js';

const stride = 65,
  far = new Float32Array(stride * stride).fill(400),
  wild = wildness({
    grid: { x0: 0, z0: 0, spacing: 10, stride, rows: stride },
    ...{ heights: new Float32Array(stride * stride).fill(20), waterLevel: 0, roadDistance: far, riverDistance: far },
    ...{
      clear: { places: 40, sites: 20 },
      reach: { above: [1, 6], road: [8, 60], river: [6, 40], place: [20, 90], site: [10, 50], edge: [0, 40] },
    },
  });
```

**Gives back:** One number to a grid point, 0 (tame) to 1 (wild).

## How high the country beyond my map lies, to stand a far tree or a tower there

`landEdgeHeightAt` of `geometry/land/land-edge-height.js` ([Parts](part.md)). How high the country past a land's edge lies as it is drawn: in which triangle of its grid (`landEdgeGrid`) a place falls, and the height there. What walks, stands or looks out there asks this, and not the land's own hills. Worker-safe.

```js
import { landEdgeHeightAt } from 'roamwright/geometry/land/land-edge-height.js';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';

const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 };
const grid = landEdgeGrid({ sheet, groundAt: x => (x < 100 ? 10 : -6), sea: 0 }); // the country round the land
const height = landEdgeHeightAt(grid, -1500, 300);
```

**Gives back:** NaN off the grid, and within the sheet where the grid has no height.

## How high the ground stands between the points it was baked at

`gridTriangleHeight` of `geometry/land/grid-sample.js` ([Matter and motion](matter.md)). Read a regular grid of values between its points: on the two triangles a mesh draws of each cell, so that what stands on a heightfield stands on what is drawn, or blended from a cell's four corners. Plain arithmetic on arrays, safe in a worker; nothing here allocates.

```js
import { gridTriangleHeight } from 'roamwright/geometry/land/grid-sample.js';

const grid = { x0: 0, z0: 0, spacing: 10, stride: 3, rows: 3 },
  heights = new Float32Array([0, 0, 0, 0, 5, 0, 0, 0, 0]);
gridTriangleHeight(grid, heights, 12, 12); // as the mesh is drawn there
```

**Gives back:** The drawn height; past the grid's edge, the edge's.

## How wide a river's valley is and how steep its banks, to change them for my land

`LAND_WATERS_SHAPE` of `geometry/land/land-waters-shape.js` ([Matter and motion](matter.md)). What a land's rivers and lakes are cut to: how wide a valley, how steep a bank, how high a levee, how deep a gorge. A world changes any of it where it makes its waters (`createLandWaters`).

```js
import { LAND_WATERS_SHAPE } from 'roamwright/geometry/land/land-waters-shape.js';

const shape = { reach: 120, fordDepth: 0.3 }; // over LAND_WATERS_SHAPE's, as createLandWaters takes it
const ford = shape.fordDepth ?? LAND_WATERS_SHAPE.fordDepth;
```

## Lawns and gravel walks on a town's ground, as the shares of a map

`lawnAt` of `geometry/land/lawn-map.js` ([Matter and motion](matter.md)). What a map of lawns holds at a place: turf that stops a little short of what bounds the lawn, and the gravel walks across it, each with a soft edge about as wide as a texel of the map. For the bake of a town's ground. Worker-safe: no Three.js.

```js
import { lawnAt } from 'roamwright/geometry/land/lawn-map.js';

const lawn = { r: [0, 0, 8, 6], w: [[0, 6, 0, -2]] }; // 16 m by 12 m, a walk up its middle
lawnAt(lawn, 3, 1).turf; // 1: on the grass
lawnAt(lawn, 0.4, 1).walk; // 1: on the gravel
```

**Gives back:** Each 0 to 1.

## Mesas and benches of level rock over a plain, their rims worn and their walls clear of roads

`createLandBenches` of `geometry/land/land-benches.js` ([Parts](part.md)). A land's benches and mesas from its data: the tableland they raise over its sheet (`mountain-climate.js`), their rims worn in and out by the weather, and the walls beside its places and roads left as they were drawn. Their rock faces are `land-cliffs.js`'s.

```js
import { createLandBenches } from 'roamwright/geometry/land/land-benches.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const benches = createLandBenches({ noise: createNoise(7) }),
  mesa = { outline: [[-300, -200], [300, -200], [300, 200], [-300, 200]], height: 60, apron: 80, lip: 14 },
  sheet = { x0: -1024, z0: -1024, spacing: 8, stride: 257 };
const heightAt = benches.tableland({ benches: [mesa] }, sheet);
heightAt(0, 0); // 60 on its top
```

**Gives back:** `wornAt` makes what says how many metres weather has worn a land's rims in or out, in spurs and coves besides where it names a `benchWander` (`createHeldWander`). `tableland` makes the height of its benches over its sheet, outlined `benchFine` times finer than `LAND_BENCHES` says; `baked` over the sheet for a bake of all its rows, or asked of the outlines for a few places.

## Places a land keeps as they are, off which its fields and its rain stay

`createClearings` of `geometry/land/land-clearings.js` ([Parts](part.md)). Ground a land keeps as it is. `holds circles round the places a world's story uses (a scene's ground, a landmark), which whatever spreads over the land keeps off: fields, runoff. {@link createLineClearings` holds strips along lines the same way: roads, with their banks and ditches, which the rain's wear is taken off again (`layBack` in erosion.js). `createRainRule` says how far rain may wear each point of a land (the mask `erosion.js` takes): only its higher ground, back from the shore, clear of rivers, of the land's edge, of the clearings, and of everything a land has laid out there.

```js
import { createClearings } from 'roamwright/geometry/land/land-clearings.js';

const clearings = createClearings({ fade: 60 });
clearings.set([[0, 0, 40]]); // forty metres about the well
clearings.clearOf(70, 0); // half way back to what covers the land
```

## Rivers in valleys of their own and lakes in basins, cut into a land

`createLandWaters` of `geometry/land/land-waters.js` ([Parts](part.md)). A land's inland waters, cut into its ground: rivers in valleys of their own, and lakes in basins.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createLandWaters } from 'roamwright/geometry/land/land-waters.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const waters = createLandWaters({ vnoise: createNoise(7).vnoise, site: createLandSite() });
```

**Made of:**

- `geometry/land/river-channel.js`: A river laid out for its land's ground: the smooth line its channel is cut along, its water's level at every share of it, and how far beside it the land is shaped (`createLandWaters` cuts it).

## Rock faces on the steep walls of a land's mesas, with its roads and rivers left as they run

`createLandCliffs` of `geometry/land/land-cliffs.js` ([Groups and places](place.md)). The cliffs of a land's benches, and of the mesas in its dry basin, as rock: which walls are too steep for the points of its sheet, and where each of them is given a face (`cliff-faces.js`). What people cut or built keeps its ground: no rim is worked where a road climbs the wall or a river falls over it, a wall's foot is left where a road runs along it, and so is every wall the land names.

```js
import { createLandCliffs } from 'roamwright/geometry/land/land-cliffs.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const cliffs = createLandCliffs({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
cliffs.has({ benches: [{ lip: 4 }] }); // true: a wall 8 m through is steeper than a sheet can show
```

**Gives back:** `has` says whether a land (its `benches`, and a `desert`) has cliffs that are given faces. `layFaces` lays them over its baked sheet: `land` its data (`benches`, `roads`, `rivers`, and `keptWalls`, the places whose walls keep the land's own ground, each [x, z, metres round it, metres over the wall's foot, or none for the whole of it]), `worn` the metres weather has worn the rims (`land-benches.js`); the faces survive structured cloning. `laying` notes that a land's faces are being laid, `adopted` settling once they are, and `standOn` then stands copies of models (`matrices`, sixteen numbers each) on them.

## Sheep tracks, tussocks and half-sunk stones on wild ground underfoot

`createNearRelief` of `geometry/land/land-near-relief.js` ([Matter and motion](matter.md)). A land's shape finer than its baked heights: what the eye finds on wild ground underfoot. Sheep-track steps along the contours of a slope, shallow runnels down it, tussocky hummocks on the flat, and stones half sunk in the turf, more of them where the slope is steep. A land adds it to its baked heights wherever the ground is read, so whatever stands on the ground stands on it, and draws it with its finest mesh near the viewer. It is weighed by a mask of how wild each cell is (`land-wildness.js`), so what is built and laid out keeps its level.

```js
import { createNearRelief } from 'roamwright/geometry/land/land-near-relief.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const relief = createNearRelief({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
```

**Gives back:** The relief at a place over ground of baked height `height`, in metres. `mask` holds how much relief each grid point has (0 to 255) and `normals` three numbers to a point; nought where the ground is not wild or the mask is empty.

## The bed of a dried sea, its old shorelines, salt pans and dunes

`createDryBasin` of `geometry/land/land-dry-basin.js` ([Parts](part.md)). A dried sea's basin as a desert: inside a round arc the plain steps down over the sea's old shorelines (level terraces, each ending in a scarp) to the bed. On the bed lie salt pans and gravel round its edge, then streaks of sand, then dunes that grow towards its heart (`land-dunes.js`), with mesas standing out of them: each with sand banked against the side the wind strikes and the ground swept bare behind it. Dry wadis cut through the terraces to the bed.

```js
import { createDryBasin } from 'roamwright/geometry/land/land-dry-basin.js';
import { createDuneField } from 'roamwright/geometry/land/land-dunes.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { fbm, vnoise } = createNoise(7),
  dunes = createDuneField({ vnoise, hash2: createHash(7) }),
  basin = createDryBasin({ fbm, vnoise, dunes });
```

## The colours and covers of a land's ground from its data: meadow, desert, woods, scree, snow

`createLandPainter` of `geometry/land/land-painter.js` ([Groups and places](place.md)). The ground of a land painted from its data: what grows and lies on each point of its sheet and in which colour, worked out from what the land's height function noted of the place (`land-site.js`). A land says which climate it has and where its woods, meadows, wastes, storm sand, screes, glaciers and snow lie; two painters take it from there, one for a dry land and one for a green one, and a third lays bare rock, scree and old snow by the slope once the heights are finished. The covers are the ones `createSheetGround` (`rendering/land/sheet-ground.js`) draws. Plain arithmetic, the same on a page and in a worker.

```js
import { createLandPainter } from 'roamwright/geometry/land/land-painter.js';
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const site = createLandSite();
const painter = createLandPainter({ noise: createNoise(7), site });
painter.layOut({ climate: 'temperate', waterLevel: 0, forests: [{ x: 0, z: 0, rx: 300, rz: 200 }] });

const sheet = { colors: new Uint8Array(3), cover: new Uint8Array(4) };
site.shore = 900; // metres inland
painter.paint(sheet, 0, 40, 20, 12, 1); // point 0, at (40, 20), 12 m up, clear of the water: a wood's floor
```

**Gives back:** `layOut` takes a land; `paint(sheet, k, x, z, height, land)` writes the colour and cover of point k, `land` 0 at the water's edge to 1 clear of it; `slope` is `createLand`'s; `townCover` the cover's town channel of the place in the record. The others say how far a place lies in the land's waste, blown sand, town grass, woods, or in zones of one's own (`growthCover(zones, x, z)`).

## The colours of a desert, a salt pan or dry scrub on a land's ground

`DRY_LAND_TONES` of `geometry/land/land-paint-dry.js` ([Parts](part.md)). The ground of a dry land, by what its height function noted of each place: stony plain in gravel terraces and salt pans, scrub, sand, a dry basin's floor, desert waste, trodden towns, worked fields and beaches. A part of `land-painter.js`, which lays the land's zones out for it.

```js
import { DRY_LAND_TONES } from 'roamwright/geometry/land/land-paint-dry.js';

const [r, g, b] = DRY_LAND_TONES.sand; // 0 to 255; a land's `tones` change them
```

**In `DRY_LAND_TONES`:** `plain`, `ochre`, `scrub`, `sand`, `sandSea`, `pan`, `rock`, `redDust`, `green`, `wood`, `beach`, `town`, `bed`, `grass`, `turf`, `blown`, `debris`, `chalk`, `gravel`, `terrace`, `pavement`, `floodplain`, `silt`, `salt`, `redSand`, `rust`, `lime`, `ditch`, `scree`, `spoil`, `reedMud`, `oreSilt`, `lakeBed`, `canal`.

## The colours of crops, stubble, gardens and groves for the ground and for what grows on it

`createFieldPaint` of `geometry/land/land-paint-fields.js` ([Parts](part.md)). The colours of a land's worked ground, laid over the plain's: each parcel by its use with a cast of its own, and the canals between the parcels. A part of `land-painter.js`, for the ground of a dry land and of a green one alike; the ground's shader and the crops that stand on it take the same uses.

```js
import { createFieldPaint } from 'roamwright/geometry/land/land-paint-fields.js';

const { paint, crop } = createFieldPaint({ field: { use: 'ripe', tone: 0.5, canal: 0, net: 0 }, canalTone: [86, 96, 62] }),
  ground = [182, 154, 116];
paint(ground, 1); // now the gold of ripe grain; crop() says how thick it stands
```

**Gives back:** `paint` lays the parcel's colour over `rgb`, `share` of the way, and its canals; `crop` says how much of the ground's tussocks its crop stands as.

## The colours of meadows, heath, bog and the floor of woods on a land's ground

`GREEN_LAND_TONES` of `geometry/land/land-paint-green.js` ([Parts](part.md)). The ground of a green land, by what its height function noted of each place: meadow and heath, woods and the dark floor of conifers, bogs, snow and glaciers on its mountains, reed beds, worked fields and a gravel shore. It writes the same covers as a dry land's, so both are drawn by one ground. A part of `land-painter.js`.

```js
import { GREEN_LAND_TONES } from 'roamwright/geometry/land/land-paint-green.js';

const meadow = GREEN_LAND_TONES.meadow; // 0 to 255
```

**In `GREEN_LAND_TONES`:** `meadow`, `grass`, `heath`, `dryTurf`, `forest`, `needles`, `swale`, `reedBed`, `dirt`, `quarry`, `spoil`, `shoreMud`, `sand`, `shoreGravel`, `bed`, `seaBed`, `rock`, `scree`, `freshScree`.

## The country round a land running on to the horizon as the land's own ground does

`createLandPastEdge` of `geometry/land/land-past-edge.js` ([Groups and places](place.md)). The country past the edge of a land, kept while the land is (`land-edge.js`): the land's own height function goes on past its sheet, so its coasts, ranges and rivers run out as they ran within it. The grid is laid out before the land's heights are worn, by a worker or here, and joined to the finished sheet when it is first asked for. Where the land has a further sheet of its own (`sheetBeyond`), the grid lies just under its rim and well under the rest of it.

```js
import { createLandPastEdge } from 'roamwright/geometry/land/land-past-edge.js';

const groundAt = (x, z) => 20 + 15 * Math.sin(x / 700) * Math.cos(z / 900),
  sheet = { id: 'home', x0: 0, z0: 0, size: 2048, spacing: 8 },
  past = createLandPastEdge({
    sheet,
    sea: () => 0,
    groundAt,
    shoreAt: () => 900,
    sheetHeightAt: groundAt,
    toneAt: here => Object.assign(here, { colors: [120, 130, 80], cover: [0, 90, 0, 0] }),
  });
past.heightAt(-300, 500); // the ground 300 m past the western edge
```

**Gives back:** `layOut` makes the grid of the land laid out, plain data with its `tones` for the ground's shader (`aEdgeTone`, `aEdgeCover`), on a page or in a worker; `take` has one that a worker made taken for the land `id`. `grid` is the grid joined to the finished sheet, laid out here where none was taken, and `heightAt` its ground, NaN within the land's sheet and off the grid.

## The foot of a cliff, the way a slope falls, the first spot on a way that is as I want it

`fallOfGround` of `geometry/land/ground-march.js` ([Parts](part.md)). Finding a spot by walking over the ground from another: which way it falls, where a wall of the land begins, where one ends at its foot. For what is built against a cliff or cut into it, on a land whose heights only are known. Plain arithmetic, for a page, a worker or Node.

```js
import { fallOfGround, footOfWall, marchTo } from 'roamwright/geometry/land/ground-march.js';

const mesa = (x, z) => Math.max(0, Math.min(20, (60 - Math.hypot(x, z)) * 4));
fallOfGround(mesa, 57, 0); // [1, 0]: down, away from the mesa's middle
footOfWall(mesa, { x: 0, z: 0 }, [1, 0]); // { x: 63, z: 0, far: 63 }
marchTo({ x: 100, z: 0 }, [-1, 0], ({ x, z }) => mesa(x, z) > 2); // the first spot on the way in that is 2 m up
```

**Gives back:** A unit vector down it; none of any length where it is level.

## The ground a visitor stands on, its cover, colour and water, asked of a baked land

`createLandReaders` of `geometry/land/land-readers.js` ([Parts](part.md)). A land as the page reads it once it is baked: the height feet meet (the finest mesh's triangles, the finer ground beside a ditched road, a cliff's rock, the face of a mound), what covers the ground, its colour and the water over it, each read off the land's sheet.

```js
import { createLand } from 'roamwright/geometry/land/land.js';
import { createLandReaders } from 'roamwright/geometry/land/land-readers.js';
import { LAND_CHANNELS } from 'roamwright/geometry/land/land-sheet.js';

const land = createLand({ point: (sheet, k, x) => (sheet.heights[k] = x / 100) });
land.layOut({ frame: { cells: 32, stride: 65, spacing: 4, x0: 0, z0: 0, size: 256, channels: LAND_CHANNELS } });
land.bakeRows(land.sheet, 0, 65);

const readers = createLandReaders({ land });
readers.heightAt(100, 60); // 1
```

**Gives back:** `heightAt` is the ground feet meet, `meshHeightAt` the triangles of its finest mesh alone. `sunkAt` says how many metres that mesh is drawn lower at point k, under finer ground or a cliff's face, at a level of detail. `ditchStrips` is the finer ground in pieces, for its meshes. `cliffMounds` lists the mounds that have a cliff side, and `layMoundFaces` lays their faces, on the page or in a worker. `coverAt` writes what covers a place (sand, scrub, hardpan, town), 0 to 1 each, `moundAt` how far it is a dead city's heap, `waterDepthAt` the metres of water over it, down to -2 where it stands clear, and `colourAt` its colour in sRGB bytes.

## The ground cracked open round a blow, an impact or an earthquake

`groundCrackArrays` of `geometry/land/ground-cracks.js` ([Parts](part.md)). The ground rent by cracks running out from a point (`groundCrackArrays`): each crack a walk outward that wanders and now and then forks, laid on the ground as a dark gash between two pale, lifted lips. Along each vertex run its metres from the point and its place across the crack (0 in the gash, 1 at a lip), so the material can draw the crack only as far as it has split and glow in its gash. Worker-safe.

```js
import { groundCrackArrays } from 'roamwright/geometry/land/ground-cracks.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const cracks = groundCrackArrays({ centre: { x: 4, z: 2 }, ground: groundAt, random: mulberry32(3), reach: [4, 9] });
```

**Gives back:** Three vertices a triangle (`position` and `color` with three numbers each, `crack` with two), wound to face up.

## The ground of a real region out to the horizon: its woods, fields, quarters and roads where the map has them

`landCoverPicture` of `geometry/land/land-cover-picture.js` ([Groups and places](place.md)). The colours of a wide land as one picture, from what the map says lies on it: woods, fields, quarters, works, bare earth and water in their true outlines, roads in their breadth, and between them open grassland, greener in the hollows, bare on the steep and on the ribs. Drawn once, by the row, so that several workers may share it. Worker-safe.

```js
import { landCoverPicture } from 'roamwright/geometry/land/land-cover-picture.js';
import { midwardSheet } from 'roamwright/math/land/drawn-in-picture.js';

const sheet = midwardSheet({ size: 512, reach: 9000 }),
  picture = landCoverPicture({
    sheet,
    meets: { hole: { x0: -100, z0: -100, x1: 100, z1: 100 }, colour: 0x988962 },
    heightAt: (x, z) => Math.sin(x / 700) * 50,
    covers: { wood: [[[500, 0], [2500, 200], [900, 2400]]], homes: [[[-2000, 0], [-900, 0], [-900, 900]]] },
    roads: [{ width: 11, lines: [[[-9000, 300], [9000, -200]]] }],
  });
const rows = picture.paint(0, 512); // RGBA, sRGB; its alpha is how much light the ground has at night, and under `WET` water
```

**Gives back:** The rows from `from` up to `to`, and what lies at a place. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## The ragged outline of a reef, a tel or a butte, by its bearing

`lobedOutline` of `geometry/land/lobed-outline.js` ([Parts](part.md)). The outline of a rise that weather has eaten into: an oval, drawn out along a bearing and lobed by noise, with the heads and the bays of an old reef or a tel. For what asks for a radius by its bearing: `knollRings`, `buildMesaCliff`, `flatHillRows`.

```js
import { createNoise } from 'roamwright';
import { lobedOutline } from 'roamwright/geometry/land/lobed-outline.js';

const radius = lobedOutline({ x: 0, z: 0, wide: 30, stretch: 1.4, bearing: 0.3, noise: createNoise(7).vnoise });
console.log(radius(0), radius(Math.PI / 2));
```

**Gives back:** Its radius at an angle, radians from +x towards +z.

## The record a land of my own notes down each place in, for its colours, its rain and its fields to read

`createLandSite` of `geometry/land/land-site.js` ([Parts](part.md)). The record of the place a land is working out: what lies there and how much of it. A land's height function fills it as it goes (its waters, `land-waters.js`, its towns, `towns/land-town-ground.js`, its earthworks, and the land itself), and what comes after reads it: the colours and covers (`land-painter.js`), the rain's rule (`land-clearings.js`) and the worked fields (`land-farms.js`). There is one record, written over at every point, because a land asks a million of them.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';

const site = createLandSite();
site.sand = 0.6; // the place the land is working out is sixty hundredths loose sand
```

**Gives back:** The record, a bare level plain with no water near it.

## The ropes, plates and cooling cracks of a lava field

`layLavaFlow` of `geometry/land/lava-flow.js` ([Parts](part.md)). What makes cooled lava of a dark ground: pahoehoe ropes that lie bent over it, broken plates tilted out of the crust, and the open cracks it cooled along, all on the ground's own height, low enough to be walked over. The ground's shape and colour are the land's; this is what catches the light on it.

```js
import { createUnitShapes } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { layLavaFlow } from 'roamwright/geometry/land/lava-flow.js';

const flow = new GeometryBuilder();
layLavaFlow(flow, createUnitShapes(), { groundAt: (x, z) => 0.2 * Math.sin(x * 0.3), wide: 60, deep: 60, seed: 7 });
const geometry = flow.build();
```

## The runnelled cliff face of a mound, finer than the land's mesh can hold it

`createMoundFaces` of `geometry/land/land-mound-faces.js` ([Parts](part.md)). The faces of the cliffs of flat-topped mounds (tels, `land-earthworks.js`). A land's mesh, a point every few metres, rounds a mound's brow off over a cell or two and cannot hold the runnels rain cuts down its face, so each mound with a cliff side is given a finer mesh over that side: rows across the face from a little way in on its top to a little way out on the plain, a column every metre or so along it, standing as high as the mound's own shape where the land's mesh lies under it and a little over it elsewhere, and sinking under it at its edges, so that no seam shows. The face is ribbed between runnels; clods and fallen courses stand out from it, and here and there a stretch of it has slumped.

```js
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createMoundFaces } from 'roamwright/geometry/land/land-mound-faces.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { fbm, vnoise } = createNoise(7),
  faces = createMoundFaces({ vnoise, hash2: createHash(7), earthworks: createEarthworks({ fbm, vnoise }) });
```

## The shape of a patch of rock, rubble or ash that lies on the ground, whatever the ground is

`groundBed` of `geometry/land/ground-bed.js` ([Matter and motion](matter.md)). Beds that lie on the ground wherever they are put: a shelf of bare rock swept clear of snow, a slide of broken stone under a cliff, ash about a pyre. A bed is told by how high it lies over the ground at each point, not by a height of its own, so that `layOnGround` (rendering/land/laid-on-ground.js) can set it down on any slope.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { groundBed, strewShards } from 'roamwright/geometry/land/ground-bed.js';

const random = mulberry32(7),
  bed = groundBed({ rings: 6, sides: 24, reach: [4, 5], random, rise: d => 0.04 * (1 - d), tint: () => [0.3, 0.28, 0.25] }),
  shards = strewShards({ count: 200, reach: [4, 5], random, tint: () => [0.4, 0.38, 0.33] });
```

## The tracks of something dragged through the dust: a body, a boat, a log

`groundFurrowArrays` of `geometry/land/ground-furrows.js` ([Parts](part.md)). Furrows scraped through the dust on the ground by something dragged along it (`groundFurrowArrays`): the twin tracks of a body's heels, a keel hauled up a beach, the runners of a sledge. Each furrow is a groove cut through to the ground beneath, between two low lips of the dust it pushed aside, laid along a path on the ground and broken now and then where what was dragged lifted or rolled. Its lips and groove are shaped across it, so they catch the light as low relief. Worker-safe.

```js
import { groundFurrowArrays } from 'roamwright/geometry/land/ground-furrows.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const tracks = groundFurrowArrays({ path: [[0, 0], [3, 1], [7, 0]], ground: groundAt, random: mulberry32(6) });
```

**Gives back:** Three vertices a triangle, three numbers each, wound to face up.

## The two sides of a gully, a riverbank, a low ridge beside a road, a line that is not ruled

`besideLine` of `geometry/land/heaped-ridges.js` ([Parts](part.md)). Rises that earth or sand has been left in along a line, given as rows of points (geometry/land/earth-forms.js lays them): a line that wanders off the straight, a line drawn beside another, and a ridge that comes up out of the plain, rises and falls, and dies into it at both its ends.

```js
import { createNoise } from 'roamwright';
import { besideLine, heapedRidge } from 'roamwright/geometry/land/heaped-ridges.js';

const { vnoise } = createNoise(7), ground = () => 0, gully = [[0, 0], [60, 12], [140, 0]];
const sides = [-1, 1].map(side => heapedRidge({ line: besideLine(gully, side * 14), ground, height: 3, base: 9, noise: vnoise, seed: 20 + side }));
```

## Woods and meadows with ragged edges, that leave farms and hamlets free

`createLandGrowth` of `geometry/land/land-growth.js` ([Parts](part.md)). Where a land's woods and meadows lie: ellipses in its data, whose edges run in lobes and bays and thin out, and which are held back from where people live and farm. The colours of the ground and what is planted on it read the same cover, so trees stand on a wood's floor. Plain arithmetic over seeded noise, the same on a page and in a worker.

```js
import { createLandGrowth } from 'roamwright/geometry/land/land-growth.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const growth = createLandGrowth({ noise: createNoise(7).vnoise });
const wood = { x: 0, z: 0, rx: 400, rz: 260 };
growth.layOut({ hamlets: [{ x: 380, z: 0 }] });
growth.cover([wood], 120, 40); // 1 in the wood, 0 out of it
```

**Gives back:** `layOut` takes a land's data and holds growth back from what stands there; `cover` says how far a place lies in one of some zones, 0 to 1.
