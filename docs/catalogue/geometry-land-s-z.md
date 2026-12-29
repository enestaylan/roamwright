---
title: geometry/land, s-z
---

# geometry/land, s-z

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/land/` whose name begins with s to z, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A beach of small stones, a river's gravel bar

`planShingle` of `geometry/land/shingle.js` ([Parts](part.md)). Shingle by the thousand: small dark stones lying flat on a shore in the band the water wets and the bank it heaps, thick where one comes ashore and thinner beyond, as the wash sorts them. One instanced draw for a whole beach. Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { planShingle } from 'roamwright/geometry/land/shingle.js';

const { count, matrices, colours } = planShingle({
  area: [-10, -10, 10, 10],
  ground: (x, z) => z * 0.1,
  level: 0,
  count: 2000,
  random: mulberry32(8),
});
```

**Gives back:** How many lie there, and each one's matrix and linear colour.

## A chunk of ground worked out on a worker

`buildChunkArrays` of `geometry/land/terrain-chunk-arrays.js` ([Matter and motion](matter.md)). Typed-array terrain chunk construction, safe for Web Workers and Node. Three.js binding stays on the page.

```js
import { bakeSheetNormals, createLandSheet, sheetNormal } from 'roamwright/geometry/land/land-sheet.js';
import { buildChunkArrays } from 'roamwright/geometry/land/terrain-chunk-arrays.js';

const stride = 33,
  sheet = createLandSheet({ x0: 0, z0: 0, spacing: 10, stride, cells: 32, channels: { colors: [Uint8Array, 3] } });
bakeSheetNormals(sheet);
const { position, index } = buildChunkArrays({ ...sheet, normalAt: (k, out) => sheetNormal(sheet, k, out) }, 0, 0, 1, 9);
```

**Gives back:** Terrain attributes, indices and `[start, count, materialIndex]` groups.

## A few boulders and outcrops to copy all over a land

`createRockShapes` of `geometry/land/strata-rocks.js` ([Parts](part.md)). Instanced weathered boulders and bedded rock outcrops: wind-worn stones shaped from superquadric noise lumps and dipping strata outcrops with jointed ledges, weathered caps and foot scree. Pure geometry builders, worker-safe.

```js
import * as THREE from 'three';
import { createRockShapes } from 'roamwright/geometry/land/strata-rocks.js';

const { stones, outcropShapes } = createRockShapes();
const boulders = new THREE.InstancedMesh(stones[0], new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
```

**Gives back:** `stones`, `farStones`, `screeStones`, `farScreeStones`, `outcrop`, `outcropShapes`, `farOutcropShapes`.

## A floating mountain of basalt columns that a visitor flies round and lands on

`createTornRock` of `geometry/land/torn-rock.js` ([Wholes](whole.md)). A mountain that hangs free, of basalt columns: the leaning blocks of columns that fill its outline (torn-rock-shape.js), its loose stone, its colours, and what keeps a flyer out of it. It draws nothing and may be built on workers, each block by one of its own; `columnRockMaterial` draws it, and its small stones are `createLooseStones`.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';

const profile = [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]],
  crown = { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] } };
const { whole } = createTornRock({
  shape: { low: -60, high: 40, profile, crown },
  blocks: [{ at: [0, 30, 0], lean: [0, 0], across: 2 }, { at: [0, -20, 0], lean: [0.1, 0.1], across: 3 }],
}, { noise: createNoise(7), seed: 7 });
const { position, normal, color, face, field } = whole(); // its corners, and the field a flyer is kept out by
```

**Gives back:** `block` lays the n'th block and asks nothing of the others; `whole` joins them (laid there, if none are given): `position`, `normal`, `color` and `face` of its corners, the keep-out's `field`, the `grit` and the kinds of `stones` it is made of, the `hollows`, the `perches` (x, y, z and the way out, four numbers each) and the `gate`.

## A floating mountain or island of rock, torn out of the ground, that is seen from every side

`createTornRockShape` of `geometry/land/torn-rock-shape.js` ([Parts](part.md)). The outline of a whole mountain that hangs free, torn out of the earth: how far its walls stand out on every bearing at every height, with its fangs, gullies, ledges and sheared cliffs, its crown of peaks round a flat bench, the hollows set into it and a gate cut level into its wall. It is told in the rock's own frame, y up, metres and radians, a bearing from +x towards +z. The rock itself is made within it (torn-rock.js).

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createTornRockShape } from 'roamwright/geometry/land/torn-rock-shape.js';

const shape = createTornRockShape({
  low: -60, high: 40,
  profile: [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]], // how far out it reaches at each height
  fangs: [[8, -6, -55, 12, -20]],
  crown: { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] }, peaks: [[-12, -10, 40, 8]] },
}, { noise: createNoise(7), seed: 7 });
shape.within(0, 0, 0); // true: rock
```

**Gives back:** `within(x, y, z)`, whether there is rock; `cover`, how many metres of it at least lie round a point; `axisAt(y, out)`; `bench(x, z)`; `gate` with where it is (`at`); the `hollows`; `sheared(x, y, z)`, how far a point is on a sheared face, and `under(x, y, z)`, how near under a hollow's mouth, both 0 to 1.

## A footpath that fades on rock, in a bog and at the water

`createTrailWear` of `geometry/land/trail-wear.js` ([Parts](part.md)). How far the ground holds a foot trail's tread: it shows on earth and fades out on bare rock, in a bog's peat and at the water's edge.

```js
import { createTrailWear } from 'roamwright/geometry/land/trail-wear.js';

const wear = createTrailWear({ groundAt: (x, z) => x * 0.1, depthAt: () => -20 });
wear(4, 9); // 1: a gentle dry slope holds it
```

**Gives back:** 0 to 1, as a road's ribbon takes it (`wear`).

## A footpath that is level across and climbs evenly

`gradeTrailCells` of `geometry/land/trail-grade.js` ([Matter and motion](matter.md)). Levels the ground under a footpath, as feet and the people who keep it do.

```js
import { gradeTrailCells } from 'roamwright/geometry/land/trail-grade.js';

const frame = { x0: 0, z0: 0, spacing: 4, stride: 65 },
  fine = Array.from({ length: 80 }, (_, i) => [20 + 2 * i, 20 + i]),
  treads = gradeTrailCells([{ fine, grade: 0.18, w: 1.4 }], frame, x => 10 + 0.1 * x);
```

**Gives back:** At each occupied cell, from the nearest tread: its level and how far the cell takes it; its cut or fill and how far the cell takes that; and how far the cell is a worn foot trail's (0 a graded shelf's).

## A footpath that wanders and narrows as feet have worn it

`wornTrailWidth` of `geometry/land/worn-trail.js` ([Matter and motion](matter.md)). A footpath as feet have worn it: where its tread wanders and how broad it is.

```js
import { trailTreads, wornTrailWidth } from 'roamwright/geometry/land/worn-trail.js';

const [tread] = trailTreads([{ pts: [[0, 0], [40, 6], [90, 0]], w: 3, foot: true }]);
const share = wornTrailWidth(12); // of `tread.w`, twelve metres along it
```

**Gives back:** Between `width[0]` and `width[1]`.

## A great cliff with buttresses, gullies and ledges in a land's ground

`createWallRelief` of `geometry/land/wall-relief.js` ([Parts](part.md)). The rock of a great wall that a land's own sheet can show: a step of a tableland (`geometry/land/mountain-climate.js`) hundreds of metres high and wide enough to stand on many of the sheet's points. Buttresses stand out between bays, gullies run from its rim to its foot, ledges wander across it, and its rim is worn round. All of it is read along the rim, so that a buttress stands from the foot to the top and the wall never folds over itself. A narrower wall stands on two or three points: it is given a mesh of its own (`geometry/land/cliff-faces.js`). Plain arithmetic over seeded noise, the same on a page and in a worker.

```js
import { createWallRelief } from 'roamwright/geometry/land/wall-relief.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wall = createWallRelief({ vnoise: createNoise(3).vnoise });
```

**Gives back:** The height of a step `relief` metres high at a place `within` metres inside its edge (negative outside), its foot `apron` metres out and its wall `lip` metres to either side of the edge; (x, z) is the place of the edge nearest to it. Nought past its foot, the whole height on its top.

## A house or a tower sunk and leaning, after it was built upright

`settleBuilder` of `geometry/land/subsidence.js` ([Parts](part.md)). Structural subsidence for sinking buildings and leaning towers: settles a built geometry part by depth, tilt axis and angle (in place on `GB` vertex and normal buffers), shears its masonry joint against an upright neighbour into a stepped crack line with spalled rubble, raises a squeezed-ground berm skirt pushed out around the footprint, and pools a ring of standing water returned as a still-water order (`{ mesh, mat: 'pool', shadow: false }`). Worker-safe.

```js
import { settleBuilder } from 'roamwright/geometry/land/subsidence.js';

const from = into.count; // what was built before stays as it is
into.box(10, 3, 0, 5, 6, 5, [0.3, 0.28, 0.25]);
settleBuilder(into, { pivot: [10, 0, 0], depth: 0.6, axis: [0, 1], angle: 0.08, from });
```

**Gives back:** `verticesMoved`, `rotation`.

## A lake's shore that changes from shingle to mud to bare bank along its length

`createShoreSediment` of `geometry/land/shore-sediment.js` ([Parts](part.md)). What the shore of a lake or a quiet sea is made of, place by place: shingle where the waves have a long way to come, mud in the sheltered bays, bare bank where the ground is steep.

```js
import { createShoreSediment } from 'roamwright/geometry/land/shore-sediment.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const sedimentAt = createShoreSediment({ noise: createNoise(7) }),
  [shingle, mud, bank] = sedimentAt(120, 40, 0.1, [0, 0, 0]);
```

**Gives back:** Writes [shingle, mud, bare bank], 0 to 1 each, into `out` for a place where the ground rises `slope` metres in a metre, and returns it.

## A loose stone, rounded by the weather, for a field or a stream

`wornStone` of `geometry/land/worn-stone.js` ([Matter and motion](matter.md)). Loose stones long in the weather, worn round between the flats where they broke: the common stones of a land's open ground, and the smaller ones about an outcrop's foot. Pure geometry builders, worker-safe.

```js
import { wornStone } from 'roamwright/geometry/land/worn-stone.js';

const stone = wornStone(1, 7, { long: 1, high: 0.7, deep: 0.8 }); // about a hundred triangles, a metre long
```

## A pilaster, a cornice or a beam seated in a cliff's face

`wallSeat` of `geometry/land/wall-seat.js` ([Parts](part.md)). Where a stone sits in a wall of the land: how far in the rock begins behind the length of a pilaster, a cornice or a beam's end, so that it goes into the wall all along and stands out of it evenly, however the wall leans and curves. `faceOpening` is for what is cut into it. Plain arithmetic.

```js
import { wallSeat } from 'roamwright/geometry/land/wall-seat.js';

const wall = (x, z) => Math.max(0, z * 5); // it climbs towards +z
const seat = wallSeat(wall, { x: 0, z: 0, nx: 0, nz: -1 }, { wide: 4, low: 5, high: 6 });
// seat.near and seat.far about 1.2, seat.bend 0: looked for every 0.4 m, the rock is 1.2 m in
```

**Gives back:** How many metres in from the foot the rock begins at the nearest and the farthest, measured at the stone's middle where it bends, and the radians it is turned by. None, where some of it has no wall behind it.

## A ploughed field or a kitchen garden close by, with its ridges

`tilledBed` of `geometry/land/tilled-bed.js` ([Parts](part.md)). A tilled bed: low ridges side by side over a piece of ground, planted rows between bare earth, for a field, a garden or what is left of one. It stays to be seen where the plants on it are too small to draw. One surface, laid on the ground. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { tilledBed } from 'roamwright/geometry/land/tilled-bed.js';

tilledBed(new GeometryBuilder(), { x: 0, z: 0, wide: 30, deep: 20, ground: () => 0 });
```

## A ramp of heaped earth down from a height, a landslide one can walk

`slumpedRampRows` of `geometry/land/slumped-ramp.js` ([Parts](part.md)). A ramp of earth as slides and feet leave it: heaped over the ground it runs down, coming to its height from under the brow it leans on, its edges and its toe ragged where they slump into the bed.

```js
import { createNoise } from 'roamwright';
import { slumpedRampRows } from 'roamwright/geometry/land/slumped-ramp.js';

const ground = x => Math.max(0, 12 - x * 0.2);
const rows = slumpedRampRows({ from: [0, 0], to: [70, 0], wide: [10, 24], level: [12, 0], ground, noise: createNoise(7).vnoise });
```

## A river along a line

`streamGeometry` of `geometry/land/stream.js` ([Parts](part.md)). Build river ribbons from a centreline, a water level and a sampled bed.

```js
import { streamGeometry } from 'roamwright/geometry/land/stream.js';

const channel = [[0, 0], [1, 8], [3, 16]];
const water = streamGeometry(channel, 4, t => 3 - t, [2.4, 1.8, 1.2]);
// Pass water to a mesh using the stream material, then dispose it on removal.
water.dispose();
```

**Gives back:** An owned BufferGeometry with position, flow, current and bank attributes for the stream material.

## A sea cliff all along a high coast, down into the water

`buildShoreCliff` of `geometry/land/shore-cliff.js` ([Parts](part.md)). A sea cliff along a shore: one creased rock sheet from under the water up to the land's edge, following a line along the cliff's foot, its face broken back and forth by noise, leaning a little inland as it rises, banded in beds and dark and weedy below the high-tide line. It stands over the steep slope a land's ground makes at a cliff (a terrain's cells are too coarse for a sheer face), reading the land's height just inland of each column for its top, and ending where the land falls low. Worker-safe; deterministic for a seed.

```js
import { buildShoreCliff } from 'roamwright/geometry/land/shore-cliff.js';

buildShoreCliff(into, [[0, 0], [60, 8], [120, 0]], { top: () => 18, water: 0 });
```

**Gives back:** How many columns of face were built.

## A spring where a stream comes out of the hill, with wet ground and stones about it

`planSprings` of `geometry/land/stream-springs.js` ([Parts](part.md)). Where a stream comes out of the ground and how the earth round it is soaked.

```js
import { planSprings } from 'roamwright/geometry/land/stream-springs.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const fine = Array.from({ length: 60 }, (_, i) => [i * 3, 0]), // it runs along x, from the hill down
  river = { fine, level: Float32Array.from(fine, ([x]) => 30 - x * 0.13), w: 3 };
const [{ rocks, frame }] = planSprings({ rivers: [river], ground: (x, z) => 29.6 - x * 0.13 + Math.abs(z) * 0.1, random: mulberry32(7) });
```

**Gives back:** `frame`, `wetGround`, `rocks`.

## A table mountain in layers of stone, with its flat top

`buildMesaCap` of `geometry/land/strata-mesa.js` ([Parts](part.md)). Stepped sedimentary cliff walls wrapping flat-topped mesas: stacked rock beds broken into vertical buttresses and clefts along geological joints, stepping back beneath dust-covered ledges; and, for a mesa that the ground does not hold (one raised as a mesh of its own over a plain), its flat cap. Pure geometry builder, worker-safe.

```js
import { buildMesaCap } from 'roamwright/geometry/land/strata-mesa.js';

const mesa = { x: 0, z: 0, r: 60 },
  cap = buildMesaCap(mesa, 40); // a builder of its own, 40 m up
```

**Gives back:** Populated geometry builder containing the cap.

## A wall of sand, snow or ash that comes over the plain

`stormWallArrays` of `geometry/land/storm-wall.js` ([Parts](part.md)). Pure typed-array geometry builder for a curved multi-layer storm curtain wall (sandstorm, blizzard, or ash wall): concentric vertical strips following a circular arc with ground-conforming footings, scrolling UVs, and per-vertex arc-end, layer-depth and ground-height attributes (so a material can thin the curtains where they meet the ground). Worker-safe and free of Three.js.

```js
import { stormWallArrays } from 'roamwright/geometry/land/storm-wall.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const wall = stormWallArrays({ x: 0, z: -2000, radius: 1200, height: 260, ground: groundAt });
```

**Gives back:** Typed mesh arrays; `aFoot` is the ground's height under each vertex's column, before the foot is sunk.

## A waterfall where my river goes over a cliff

`fallReaches` of `geometry/land/waterfall.js` ([Parts](part.md)). Falling water: where along a river it leaves its bed, and the shape it takes from the lip to the pool. The water is let go at the lip and followed down as a thrown thing is: free where the rock drops away faster than it falls, held to the rock where the wall leans, thrown out again by every ledge. Each part of it knows how long ago it left the lip, so a material can run its marks down at the speed the water has there, close together at the top and drawn out below. Plain arrays, worker-safe.

```js
import { fallReaches } from 'roamwright/geometry/land/waterfall.js';

const points = Array.from({ length: 30 }, (_, i) => [i * 2, 0]),
  levels = points.map((_, i) => (i < 15 ? 20 : 4));
const [reach] = fallReaches(points, levels);
```

**Gives back:** Its falls, from the source down.

**Made of:**

- `geometry/land/fall-threads.js`: The threads of falling water, moved apart so that they part and join and never cross.
- `geometry/land/waterfall-bed.js`: The rock a fall runs over, as `geometry/land/waterfall.js` follows the water down it: the ledges it is thrown off, how wide it lies between them, and the knobs of rock that part it.
- `geometry/land/waterfall-foot.js`: What gathers where water falls: the mist off the places it strikes, and the boulders beside it and in its pool.

## A wood, or stones and bushes strewn over the ground, planned on a worker

`planTreeGrove` of `geometry/land/scatter-instances.js` ([Matter and motion](matter.md)). Worker-safe instance placement planner: samples `(x, z)` points over a ground sampler and fills compact column-major 4×4 transform buffers per variant bucket with zero Three.js dependency or per-instance object allocation.

```js
import { planTreeGrove } from 'roamwright/geometry/land/scatter-instances.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { squares, total } = planTreeGrove({ ground: groundAt, random: mulberry32(7), rx: 40, rz: 30, count: 60 });
```

**Gives back:** `squares`, `solids`, `total`.

## Blood, paint or mud sprayed over the walls and the ceiling of a room or a cave

`createSprayStain` of `geometry/land/spray-stain.js` ([Parts](part.md)). What burst or was flung from one point over the walls, the roof and the floor round it: streaks that run out from there and thin with the distance, flecks between them, and heavy splashes high on a wall that have run down in drips. It is a share by place, for a vertex colour: blood, paint, pitch or mud. Worker-safe.

```js
import { createSprayStain } from 'roamwright/geometry/land/spray-stain.js';

const paint = createSprayStain({ from: [0, 1.4, 2], reach: 6.5 });
console.log(paint.on(1, 2.6, -1), paint.under(0.5, 2)); // 0 to 1, on a wall and on the floor
```

**Gives back:** The share of the place that is stained: `on` the walls and the roof, `y` over the floor; and spattered on the floor `under` it.

## Boulders in a mountain torrent and driftwood along a slow river

`planStreamBanks` of `geometry/land/stream-banks.js` ([Parts](part.md)). Where boulders, stones and driftwood lie along a stream.

```js
import { planStreamBanks } from 'roamwright/geometry/land/stream-banks.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const fine = Array.from({ length: 60 }, (_, i) => [i * 3, 0]), // it runs along x, 24 m down
  bed = Float32Array.from(fine, ([x]) => 30 - x * 0.13);
const river = { fine, bed, level: bed.map(y => y + 0.4), w: 6 };
const [{ stones, logs }] = planStreamBanks({ rivers: [river], waterLevel: 0, ground: (x, z) => 28 - x * 0.13 + Math.abs(z) * 0.6, random: mulberry32(3) });
```

**Gives back:** One entry for each river with a line, in their order. `stones`: rows of `[x, y, z, size, turn, tilt, wetness, shade, tall]` (its middle in metres, its size in metres, its turn and tilt in radians, how wet it is 0..1, its shade, and how tall it stands as a share of its size); `logs`: rows of `[x, y, z, length, turn, thick, shade]` (a bleached trunk lying along a bar). A river with no stones and no logs has empty rows.

## Broken stone at the foot of a cliff

`screeApron` of `geometry/land/scree-apron.js` ([Matter and motion](matter.md)). The skirt of broken stone at the foot of a land's cliffs.

```js
import { screeApron } from 'roamwright/geometry/land/scree-apron.js';

const stride = 65,
  heights = Float32Array.from({ length: stride * stride }, (_, k) => (k % stride < 30 ? 60 : 0)),
  scree = screeApron({ heights, stride, spacing: 4, steep: 1.1 }); // how thickly it lies on each cell
```

**Gives back:** For each point 1 at the face down to 0 where no stone reaches.

## Cliffs of layered rock cut into tiles, near and far

`createStrataTiles` of `geometry/land/strata-tiles.js` ([Groups and places](place.md)). Cuts cliffs of layered rock into square tiles at three levels of detail that pass into each other.

```js
import { createStrataField } from 'roamwright/geometry/land/strata-field.js';
import { createStrataTiles } from 'roamwright/geometry/land/strata-tiles.js';

const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // its cliffs are planned from the land's heights
  tiles = createStrataTiles({ size: 32, ...field });
tiles.planRegion(); // on a worker, whose `regionPlan()` a page takes
tiles.tilesIn(0, 0); // those of a box, for `createStrataCliffs`
```

**Gives back:** `boxNow` and `boxArrays` build a box; `planRegion` and `takeRegion` a whole region on a worker; `tilesIn` lists what is there.

## Country that runs on past my land, to the horizon

`createWildCountry` of `geometry/land/wild-country.js` ([Groups and places](place.md)). Country that goes on for ever: where woods stand and how lush the ground lies at any place, worked out from the place alone, with no grid laid out first. For the ground past a land's edge, which is seen for kilometres and never baked, and for a land whose every thread asks after its woods. The ground's shader draws the same country pixel by pixel from the same numbers (`rendering/land/wild-country-surface.js`), so the trees planted by this stand in the woods it paints. Woods gather in the hollows of the land's own swells and leave the crowns bare; a land with finished heights to read has `open-country.js`, which knows its slopes and streams too.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wild = createWildCountry({ noise: createNoise(7), look: { woods: 0.2 } }); // a fifth of it wooded
const { wood, lush } = wild.at(5200, -8100, {}); // anywhere, however far, with nothing laid out first
```

**Gives back:** `at` fills `out`: `wood`, 0 to 1, thinning at its ragged edge, and `lush`, -1 (parched) to 1; `bare` makes a place that much less a wood's (a steppe's edge). `least` and `look` are what the shader is made with.

## Fallen stones on the slopes of a land, thick under its cliffs

`planTalusStones` of `geometry/land/strata-talus.js` ([Parts](part.md)). Where the stones that fell from a cliff lie.

```js
import { planTalusStones } from 'roamwright/geometry/land/strata-talus.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const grid = { x0: -100, z0: -100, spacing: 10, stride: 21 }, // a point every 10 m
  cover = new Uint8Array(21 * 21).fill(200); // how much has fallen there, to 255
const stones = planTalusStones({ size: 200, grid, cover, ground: groundAt, random: mulberry32(5) }); // rows by square and kind
```

**Gives back:** By cell and kind (`'x:z:stone'`, `'x:z:block'`; x and z the cell's place in cells of the land), each a list of rows `[x, y, z, size, turn, tiltX, tiltZ, shade, cell]`: the stone's middle in metres, its size in metres, its turn and tilts in radians, its shade, and the ground's cell it lies in (for the caller's tint).

## Fields that keep to the ground a farmer could work

`createWorkedGround` of `geometry/land/worked-ground.js` ([Parts](part.md)). Where a land can be farmed, and what parcel lies there: fields only on the plain, clear of the shore, of rivers' banks, of higher ground, of sand and waste and of all that is built, dug or heaped. While a land is baked, `workAt` works a place out from the record of it (`land-site.js`) and leaves there how far it could be worked and how near a river is; those two numbers are kept in the sheet's `worked` channel, and `fieldAt` reads a place's parcel back from them between the sheet's points, as the ground's shader does, for whatever is planted in the fields.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createWorkedGround } from 'roamwright/geometry/land/worked-ground.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(7),
  fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) }),
  plots = createFarmPlots({ noise: vnoise, parcelMiddle: fields.parcelMiddle }),
  site = createLandSite(),
  worked = createWorkedGround({ fields, plots, site });
plots.layOut({ farms: [{ x: 0, z: 0, rx: 400, rz: 300 }] });
worked.layOut({ plotsOnly: true });
worked.workAt(60, 40, 900, 0); // how far (60, 40), 900 m inland on level ground, is a worked parcel
```

**Gives back:** `layOut` says whether only the land's farms are worked, or its whole plain. `workAt` says how far a place is a worked parcel and leaves its `worked` and `riverD` in the record, which `write` puts into point k of a sheet's `worked` channel. `fieldAt` is the parcel read back: the fields' `field`, its `k` how far the place is one. `riverBytes` is the channel's steps to a metre of `riverReach`.

## Grass, pebbles or flowers only round the viewer, wherever he goes

`createScatterTiles` of `geometry/land/scatter-tiles.js` ([Matter and motion](matter.md)). Which square tiles of ground about a moving eye hold small scenery, ring within ring: finer tiles close by, coarser ones beyond. A tile is filled once and stands until the eye has left it, so each can be culled by itself, and walking fills a tile or two at a time. Worker-safe; nothing is allocated by an update in which no tile comes or goes.

```js
import { createScatterTiles } from 'roamwright/geometry/land/scatter-tiles.js';

const cover = createScatterTiles({ rings: [{ cell: 2, side: 8, reach: 40 }], fill() {}, empty() {} });
cover.update(eye.x, eye.z); // each frame
```

**Gives back:** `update` fills every tile the eye already sees scenery in and one more of those it is coming to; `density` scales each ring's reach, `height` is the eye's over the ground. `invalidate` has the filled tiles overlapping a box of ground (or all) filled anew at the next update. `clear` empties every tile.

## Ground many kilometres wide, fine underfoot and coarse far off

`terrainChunks` of `geometry/land/terrain-chunks.js` ([Groups and places](place.md)). Render a heightfield in chunks and change each chunk’s mesh resolution as the camera moves.

```js
import * as THREE from 'three';
import { LAND_CHANNELS, createLandSheet } from 'roamwright/geometry/land/land-sheet.js';
import { terrainChunks } from 'roamwright/geometry/land/terrain-chunks.js';

const land = createLandSheet({ x0: -640, z0: -640, spacing: 10, stride: 129, cells: 32, channels: LAND_CHANNELS }); // baked before
const update = terrainChunks(scene, land, material, { camera, createBatch: with_ => new THREE.BatchedMesh(64, 1e6, 2e6, with_) });
// each frame
update();
```

## Mountain tops that are rounded, not needles

`wearTops` of `geometry/land/worn-tops.js` ([Matter and motion](matter.md)). Rounds the pointed tops of a square terrain heightfield, as weather does. Where the flanks of two hills add up, or a valley is cut beside a steep top, what is left between them stands up as a horn no single hill was given; `wearTops` finds those on the finished heights and lowers them until no top falls away faster than is allowed.

```js
import { wearTops } from 'roamwright/geometry/land/worn-tops.js';

const width = 33,
  heights = Float32Array.from({ length: width * width }, (_, i) => Math.max(0, 80 - 9 * Math.hypot((i % width) - 16, Math.floor(i / width) - 16)));
wearTops(heights, width, new Float32Array(width * width).fill(1), { spacing: 4 });
```

**Gives back:** How many turns were taken.

## Mountains and hills worn by rain and weather, with the roads and places on them left as built

`weatherLand` of `geometry/land/weathered-land.js` ([Groups and places](place.md)). What weather makes of a land's finished heights, all of it in one call: its mountains' flanks cut by their own water (`carved-flanks.js`), the rain's gullies and what it lays down at their feet (`erosion.js`), and the tops rounded (`worn-tops.js`). What people built is left: no mountain is cut near a kept place or a road, and the rain's wear is taken off the roads again.

```js
import { weatherLand } from 'roamwright/geometry/land/weathered-land.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const width = 65,
  heights = Float32Array.from({ length: width * width }, (_, k) => 120 * Math.sin((Math.PI * (k % width)) / 64)),
  wild = new Float32Array(width * width).fill(1); // how far each point may be worn, 0 to 1
weatherLand(heights, width, wild, { spacing: 8, noise: createNoise(7).vnoise, hash: createHash(7), random: mulberry32(7) });
```

**Gives back:** The same heights.

**Made of:**

- `geometry/land/erosion.js`: Shape a square terrain heightfield with seeded hydraulic erosion while protecting selected vertices.

## Outcrops and fallen rock along the uphill side of a mountain road

`trailCuttings` of `geometry/land/trail-cuttings.js` ([Parts](part.md)). Where rock stands out over a trail that is cut into a slope: along each length of it, on the side where the ground goes up steeply, the outcrops the frost has loosened, the largest highest up and the rest falling towards the foot. Plain numbers, for a world to stand its own rocks on. Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { trailCuttings } from 'roamwright/geometry/land/trail-cuttings.js';

const ground = x => Math.max(0, x) * 0.8; // it rises to the east
for (const { x, z, size } of trailCuttings([[0, 0], [0, -60]], { ground, random: mulberry32(2) })) console.log(x, z, size);
```

**Gives back:** Each outcrop's place, how large it is, the bearing of the trail there, the side it stands on, its course from the top, and the length of the trail it belongs to.

## The coast and country round a harbour or a beach, seen from the air

`createShoreOutland` of `geometry/land/shore-outland.js` ([Groups and places](place.md)). The country round a square of ground that lies at a shore: a place of its own, whose ground is a formula, seen from the air.

```js
import { createShoreOutland } from 'roamwright/geometry/land/shore-outland.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const country = createShoreOutland({
  ...{ centerX: 0, centerZ: 0, size: 400, segments: 20, reach: 2000, sea: 0, noise: createNoise(3), seed: 3 },
  ...{ heightAt: (x, z) => z * 0.05, tint: () => [120, 112, 80] },
});
```

**Gives back:** The mesh laid out flat, its first points on the square's edge; `boundary`, the square's vertex under each of those (row by row from the north-west); and the height and colour to shape it by, which on the square's edge are the square's own.

## The layers of a rock, thick and thin, hard and soft

`createBedProfile` of `geometry/land/strata-beds.js` ([Matter and motion](matter.md)). The layers of a rock: how thick each is, how hard and of what colour.

```js
import { createBedProfile } from 'roamwright/geometry/land/strata-beds.js';

const { bedAt, bedProfile } = createBedProfile({ seed: 7, bedRange: [-20, 180], bandThickness: [16, 40] });
bedProfile.hard[bedAt(40)]; // how hard the layer 40 m up is, 0 to 1
```

**Gives back:** `bedAt(height)` and `bandAt(height)` give the index of a layer in `bedProfile` and `bandProfile` (arrays `top`, `thick`, `hard` from 0 to 1 and `tint` from 0 to 1); `column(width)` samples the beds for a shader.

## Water spouting out of a cracked dam, a leaking wall, a spout or a burst pipe

`waterJetArrays` of `geometry/land/water-jet.js` ([Groups and places](place.md)). Water that spouts out of a wall: where a dam leaks, a dyke fails, a pipe or a gargoyle lets go. Each jet leaves its hole at a speed and falls in an arc as a thrown thing does, spreading and tearing as it goes, round as seen from every side. Plain arrays, worker-safe; its marks are those of a waterfall (`waterfall.js`), so one material draws both. `createWaterJets` (`rendering/water/water-jets.js`) makes the meshes.

```js
import { waterJetArrays } from 'roamwright/geometry/land/water-jet.js';

const { position, fall, index } = waterJetArrays([{ x: 0, y: 6, z: 0, speed: 4, thick: 0.4, foot: 0 }]);
```

**Gives back:** `fall` as `waterfallArrays` gives it: metres across, seconds since it left, how far it is broken, how whole; `strikes`, where each lands, how broad it is there and with what speed.

## Where cliffs of layered rock stand on a land, and their shape

`createStrataField` of `geometry/land/strata-field.js` ([Groups and places](place.md)). Cliffs of layered rock on a grid of land: where they stand and what shape they have.

```js
import { createStrataField } from 'roamwright/geometry/land/strata-field.js';

const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // a land of eight cells a side, each four metres
  points = 9 * 9,
  heights = Float32Array.from({ length: points }, (_, i) => (i % 9 < 5 ? 0 : 24)); // a step 24 m high
field.planCliffShape({ heights, colours: new Uint8Array(3 * points), normals: new Float32Array(3 * points), exposure: () => 2 });
field.cliffMask(0, 0); // how much bare rock shows there
```

**Gives back:** The field, for `createStrataTiles`.

## Inner parts that several share

- `geometry/land/terrain-extension.js`: Carries the ground of a map on past its edge, with ever larger squares.
