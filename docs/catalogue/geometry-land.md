---
title: geometry/land
---

# geometry/land

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/land/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A barrow, the crater of a blast, a pit that burned, a low hill with a flat top

`domeRows` of `geometry/land/round-earth.js` ([Parts](part.md)). Earth heaped or dug round a middle, as rows of points (geometry/land/earth-forms.js lays them): a barrow, a hill with a level top, a bowl a blast has left, a patch of ground a little higher than the land's. Each follows the ground it lies on and goes under it at its edge.

```js
import { bowlRows, domeRows } from 'roamwright/geometry/land/round-earth.js';

const ground = (x, z) => 0.05 * x;
const barrow = domeRows({ x: 0, z: 0, wide: 9, height: 2.2, ground });
const crater = bowlRows({ x: 20, z: 0, wide: 7, ground, rings: [[0.5, 0.1], [0.8, 0.5], [1, -0.2]] });
```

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

## A box canyon, a dead-end ravine, the walls of a quarry on a land with a hollow in it

`gorgeWalls` of `geometry/land/blind-gorge.js` ([Parts](part.md)). The walls of a ravine that ends blind: one face of bedded rock up one side, round its closed end and down the other, its top at the edge of the land it was cut in, and what has fallen from it banked along its foot. The land's own ground is its floor.

```js
import { createNoise, GeometryBuilder } from 'roamwright';
import { gorgeWalls } from 'roamwright/geometry/land/blind-gorge.js';

const rock = new GeometryBuilder(), ground = (x, z) => (Math.abs(x) < 10 && z > -60 ? 0 : 9);
const { line, scree } = await gorgeWalls(rock, { line: [[0, 0], [2, -30], [0, -60]], apart: 8, ground, noise: createNoise(7).vnoise });
```

**Gives back:** Its floor's middle as laid, for what stands on it; and the rows of what has fallen, for the land's own earth.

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

## A cliff or a mine that has come down, and the way dug into it

`rockSlide` of `geometry/land/rock-slide.js` ([Parts](part.md)). A slide of rock come down against a cliff or a wall, a low hill of blocks highest at its back; with a mouth cleared into its front, where one is wanted, and the blocks that were thrown out of it lying where they rolled.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { rockSlide } from 'roamwright/geometry/land/rock-slide.js';

rockSlide(into, {
  z: 9,
  half: 7.5,
  deep: 5.5,
  high: 4.2,
  mouth: { wide: 1.7, high: 2.3, deep: 3.2 },
  color: 0xa88a64,
  random: mulberry32(1407),
  shapes: createUnitShapes(),
});
```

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

## A drawn shore that strays into headlands, bays and coves

`createCoastWander` of `geometry/land/coast-wander.js` ([Parts](part.md)). How far nature moves a shore from the line it was drawn as: headlands where the rock is hard and wide bays between them, smaller bays and points on those, the long arcs no straight reach outlasts, and the coves of a rocky coast.

```js
import { createCoastWander } from 'roamwright/geometry/land/coast-wander.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wander = createCoastWander({ noise: createNoise(7), hard: 0.6 });
```

**Gives back:** `swingAt`: the headlands and wide bays, about -1 to 1 and to be multiplied by `headland[1]`; `rockAt`: how rocky the shore is, 0 to 1, on a headland (its `swing`) more than in a bay; `detailAt`: metres the shore's finer shape moves it, for that rock.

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

## A great wave that rises out of a sea or a lake: a flood, a tidal bore, a spirit of the water

`comber` of `geometry/land/comber.js` ([Parts](part.md)). A comber: one great wave that stands up over its trough, the lip curled over and broken into veins of foam. Its height, its place and its lean are the mesh's own, so that it runs in, rises and falls as one draw: a sea's wall before a coast, a lake lifted out of its bed. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { comber, COMBER_RIBS } from 'roamwright/geometry/land/comber.js';

const water = new GeometryBuilder();
comber(water, { ribs: COMBER_RIBS, long: 224, taper: 43, seed: 6 }); // one metre high: the mesh's scale says how high it stands
console.log(water.count / 3); // corners
```

## A heap of fallen rock, a wrecked tower's stones, a wall of crags round a hollow, the stone lip of a trench

`heapRocks` of `geometry/land/rock-heaps.js` ([Parts](part.md)). Rocks by the dozen where they stand together: tumbled about a middle and highest there, as a fallen tower, a wreck or a crag's foot leaves them; or shoulder to shoulder along a line, as the wall of a canyon, the seam of a cliff or the lip of a trench. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`). What lies singly over open ground is `strewGrit` of `geometry/land/ground-litter.js`.

```js
import { createUnitShapes, GeometryBuilder } from 'roamwright';
import { heapRocks, lineRocks } from 'roamwright/geometry/land/rock-heaps.js';

const { rock } = createUnitShapes(),
  ground = () => 0,
  stones = new GeometryBuilder();
heapRocks(stones, { shape: rock, ground, count: 26, reach: 12, wide: [2, 5], high: 9 });
lineRocks(stones, { shape: rock, ground, line: [[-30, -20], [0, -24], [30, -20]], every: 3, wide: [3, 5], deep: 4, high: [6, 10] });
```

**Gives back:** Those that were laid, for what must not go through them.

## A hill, a keep or a great block of obsidian, jet or ice, broken in curving planes

`glassMount` of `geometry/land/glass-mount.js` ([Parts](part.md)). A mass of black glass as large as a hall or a hill: obsidian as it breaks, in curving planes that meet in sharp edges, rippled where they were struck, some corners crushed white, and one broad face left dull by the weather. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { glassMount } from 'roamwright/geometry/land/glass-mount.js';

const glass = new GeometryBuilder();
glassMount(glass, { wide: 40, high: 18, deep: 42, seed: 3 }); // its weathered face to +z
```

**Gives back:** The middle of the face's foot, or of its front where it has none.

## A hollow with a ridge at its back, to camp or to build in

`createRidgedHollow` of `geometry/land/ridged-hollow.js` ([Parts](part.md)). A sheltered hollow in open country with a broken ridge along one side: ground for a ruin, a camp or a shrine that the wind passes over. It eases the land's own height into a rough floor, and lets the ridge rise and its crags break out on the way to the rim.

```js
import { createRidgedHollow } from 'roamwright/geometry/land/ridged-hollow.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const groundAt = createRidgedHollow({ noise: createNoise(7) });
groundAt({ x: 100, z: 40 }, 130, 60, 34); // the ground at (130, 60) in the hollow about (100, 40), 34 m without it
```

**Gives back:** The ground at (x, z) eased into the hollow about `middle`, `height` its own without it, in metres.

## A lake, a snowfield or a patch of ice whose edge is not drawn with compasses

`lakeReach` of `geometry/land/ragged-outline.js` ([Matter and motion](matter.md)). Ragged outlines for the soft shapes a world lays on its ground as ellipses: a lake's shore, a patch of snow, a field of ice. `warps an ellipse's edge into lobes and inlets at several scales, partly in and out and partly sideways, so lobes lean and inlets hook and no shape reads as drawn with compasses. {@link createRaggedPatches` lays snow or ice on a set of such shapes: a whole body inside, a band at its edge where the snow thins, dirties and breaks into patches over the ground, and broken bits lying off the body beyond it. Pure arithmetic over a value noise the world passes in: worker-safe, deterministic for a seed.

```js
import { lakeReach } from 'roamwright/geometry/land/ragged-outline.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const lake = { x: 0, z: 0, rx: 120, rz: 80 },
  within = lakeReach(lake, 100, 20, { noise: createNoise(7).vnoise, ragged: 0.3 }) < 1;
```

**Gives back:** The distance in radii.

## A lake's shore that changes from shingle to mud to bare bank along its length

`createShoreSediment` of `geometry/land/shore-sediment.js` ([Parts](part.md)). What the shore of a lake or a quiet sea is made of, place by place: shingle where the waves have a long way to come, mud in the sheltered bays, bare bank where the ground is steep.

```js
import { createShoreSediment } from 'roamwright/geometry/land/shore-sediment.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const sedimentAt = createShoreSediment({ noise: createNoise(7) }),
  [shingle, mud, bank] = sedimentAt(120, 40, 0.1, [0, 0, 0]);
```

**Gives back:** Writes [shingle, mud, bare bank], 0 to 1 each, into `out` for a place where the ground rises `slope` metres in a metre, and returns it.

## A land's ground from two or three functions of your own

`createLand` of `geometry/land/land.js` ([Groups and places](place.md)). A land's baked ground from a world's shape functions: one main sheet that every builder, walker and map of the land reads (`land-sheet.js`), and any coarser sheets that carry the ground on past its edge, which are only drawn. The world says what a point of ground is (`point`: its height and whatever channels it names, a colour, a cover, a water depth), what must be worked out once before the first row (`prepare`), what a slope does to a point's channels once the heights are finished (`slope`), and how its horizon angles are traced (`horizon`); this module owns everything else of the sheets' life: laying them out, baking their rows (on a pool's workers, `runtime/workers/land-bake.js`, or on the page: the same arithmetic), finishing their normals and horizon angles, the fixed order their arrays are kept and handed over in, and letting go.

```js
import { createLand } from 'roamwright/geometry/land/land.js';

const land = createLand({ point: (sheet, k, x, z) => (sheet.heights[k] = 10 + 6 * Math.sin(x / 120) * Math.cos(z / 90)) });
```

## A low outcrop of bedded rock

`beddedOutcrop` of `geometry/land/bedded-outcrop.js` ([Matter and motion](matter.md)). Low outcrops of bedded rock: beds of uneven height parted by joints into blocks, a soft bed worn back under a hard one, and what broke off them lying on their ledges and about their feet. Pure geometry builders, worker-safe.

```js
import { beddedOutcrop } from 'roamwright/geometry/land/bedded-outcrop.js';

const near = beddedOutcrop(11),
  far = beddedOutcrop(11, true); // the same one, coarser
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

## A narrow way split through rock, partly roofed, and a hewn wall across it

`rockCleft` of `geometry/land/rock-cleft.js` ([Parts](part.md)). A cleft split through rock: broken slabs shoulder to shoulder on both its sides, ledges along their foot, higher ones behind, and a stretch where slabs that lean together close over it; and a wall across it, faced with such slabs.

```js
import { stoneShape } from 'roamwright/geometry/stones/stones.js';
import { rockCleft } from 'roamwright/geometry/land/rock-cleft.js';

const slab = stoneShape('broken', { seed: 4 });
rockCleft(into, slab, { halfWidth: z => 3 + Math.sin(z * 0.2), from: -40, to: 20, roofed: z => z < -10, tones: [0x6a6867, 0x81776b] });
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

## A plain that rolls, and is level under its towns

`createLandSwells` of `geometry/land/land-swells.js` ([Matter and motion](matter.md)). Rolling swells of a land's open country: broad, low rises and hollows that grow from nothing at the shore to their full height toward the hills, as a prairie or a farmed plain lifts to a range's foothills. Held level where the caller asks (under towns, fords and farmsteads), and zero on average, so a land's sea level, shore and settlements stay where they are. Pure arithmetic over a noise function the land passes in: worker-safe, free of Three.js.

```js
import { createLandSwells } from 'roamwright/geometry/land/land-swells.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const swell = createLandSwells({ noise: createNoise(7).fbm, swells: true });
```

**Gives back:** `swellAt(x, z, inland, held)`: metres to add to the ground at (x, z), `inland` metres from the shore; `held` (0 to 1) is how far the place is kept level.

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

## A river that goes on past the edge of the ground it was drawn for

`runRiverOn` of `geometry/land/river-run.js` ([Parts](part.md)). A river's line carried on past the ground it was drawn for. A land draws a river to its edge; the country past that edge goes on (`land-edge.js`), and so does the river: upstream to a source in rising ground, downstream to the sea or out of sight, in bends as wide as its water makes them, its level following the ground.

```js
import { runRiverOn } from 'roamwright/geometry/land/river-run.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const river = {
    id: 'beck',
    width: 12,
    pts: [
      [0, 0],
      [300, 40],
    ],
    level: [40, 30],
  },
  mouth = { metres: 900, toward: [1, 0] },
  long = runRiverOn(river, { mouth, ground: () => 20, sea: 0, vnoise: createNoise(7).vnoise });
```

**Gives back:** The longer river: its levels are marks along its `line`, `own` is the stretch of it (fractions of its length) that was drawn, whose water, width and `dryBank` stay as they were, and with a run from its mouth that does not come to the sea it `dies` on dry land.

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

## A room or a cavern in living rock, with ways out of it, and what of it stops a visitor

`rockChamber` of `geometry/land/rock-chamber.js` ([Parts](part.md)). A chamber in living rock: four walls with the ways out of them, a floor worn by feet and a roof that hangs, each as rough as rock breaks. Several that share a side make a hold under the ground, and `hewnPassage` (room-hewn.js) runs from one's way out to the next one's. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { rockChamber } from 'roamwright/geometry/land/rock-chamber.js';

const rock = new GeometryBuilder();
// a hall 20 m long with an arched way to the east, and the water-worn cave it opens on
const { solids } = rockChamber(rock, {
  ...{ x0: -20, x1: 0, z0: -4, z1: 4, floor: 3, high: 5 },
  ways: [{ side: 'east', from: -2, to: 2, high: 3 }],
});
rockChamber(rock, {
  ...{ x0: 0, x1: 40, z0: -20, z1: 20, floor: 3, high: 14, damp: { to: 6, color: 0x2a3026 } },
  ways: [{ side: 'west', from: -2, to: 2, high: 3 }],
});
```

**Gives back:** What stops a visitor: its walls, not its ways.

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

## Beasts or soldiers lying where they fell at the foot of a cliff

`fallenDrift` of `geometry/land/fallen-drift.js` ([Parts](part.md)). Where bodies come to lie that fell or were driven down a cliff: in a long drift along its foot, heaped against the rock and thinning out over the flat. None stays on ground too steep for it: it comes down to where a body will lie, and lies along the slope there.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { fallenDrift } from 'roamwright/geometry/land/fallen-drift.js';

const lying = [...fallenDrift({ count: 40, x: [-12, -4], z: [-24, 24], groundAt, random: mulberry32(9) })];
```

**Gives back:** Where each lies, for a shape that lies on its side with its lowest point at the origin. One at a time, so that whoever lays them may draw what else each is like from the same numbers.

## Blood, paint or mud sprayed over the walls and the ceiling of a room or a cave

`createSprayStain` of `geometry/land/spray-stain.js` ([Parts](part.md)). What burst or was flung from one point over the walls, the roof and the floor round it: streaks that run out from there and thin with the distance, flecks between them, and heavy splashes high on a wall that have run down in drips. It is a share by place, for a vertex colour: blood, paint, pitch or mud. Worker-safe.

```js
import { createSprayStain } from 'roamwright/geometry/land/spray-stain.js';

const paint = createSprayStain({ from: [0, 1.4, 2], reach: 6.5 });
console.log(paint.on(1, 2.6, -1), paint.under(0.5, 2)); // 0 to 1, on a wall and on the floor
```

**Gives back:** The share of the place that is stained: `on` the walls and the roof, `y` over the floor; and spattered on the floor `under` it.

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

## Cliffs that are rock and not a stretched slope

`createCliffFaces` of `geometry/land/cliff-faces.js` ([Groups and places](place.md)). The cliffs of a tableland (`geometry/land/mountain-climate.js` `createTableland`) as rock. A land's mesh has a point every few metres, so a wall of a hundred metres stands on two or three of them: its rim is cut into teeth by the grid and its face is as smooth as a drum. Each cliff is given a mesh of its own here, laid along its rim: rows of points at the partings of its beds, a column every few metres. Hard beds stand out and soft ones step back under them, joints open into clefts that notch the rim, stretches have fallen out and lie as scree at the foot (`geometry/land/cliff-rock.js`), and the rim is worn round, each stretch by its own amount.

```js
import { createCliffFaces } from 'roamwright/geometry/land/cliff-faces.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

// a round mesa 120 m high and 400 m wide on a plain
const cliffs = createCliffFaces({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
const outline = Array.from({ length: 48 }, (_, i) => [200 * Math.cos((i * Math.PI) / 24), 200 * Math.sin((i * Math.PI) / 24)]);
const distance = (x, z) => 200 - Math.hypot(x, z);
const heights = Float32Array.from({ length: 101 * 101 }, (_, k) =>
  120 * Math.min(1, Math.max(0, 0.5 + distance((k % 101) * 6 - 300, Math.floor(k / 101) * 6 - 300) / 16)),
);
const sheet = { x0: -300, z0: -300, spacing: 6, stride: 101, heights };
const faces = cliffs.layFaces([{ outline, distance }], sheet);
cliffs.adopt(faces, sheet); // from now on cliffs.heightAt(x, z) is the rock's height
```

**Made of:**

- `geometry/land/cliff-columns.js`: One column of a cliff's face: the points from the land's top, over the worn brow, down the rock and out over the scree at its foot.
- `geometry/land/cliff-ground.js`: The ground about the faces of cliffs: which columns lie over a place, the height of the face there, and how far the land's own points are drawn lower so that none of the old wall stands out through the rock.
- `geometry/land/cliff-rim.js`: The rim of a cliff, traced and surveyed on a land's sheet: a column every few metres along it, each with the way out of the rock, where the land's own wall begins and ends there, and how far a face may be laid.
- `geometry/land/cliff-rock.js`: How weather leaves the rock of a cliff.

## Country past a land's own sheet, so that no horizon is empty

`landEdgeGrid` of `geometry/land/land-edge.js` ([Parts](part.md)). Land past a land's edge, so that no horizon is empty. Two things, each plain arrays that the caller makes meshes of:

```js
import { landEdgeHeightAt } from 'roamwright/geometry/land/land-edge-height.js';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';

const sheet = { x0: -1000, z0: -1000, size: 2000 },
  grid = landEdgeGrid({ sheet, groundAt: (x, z) => 12 + 0.002 * x, sea: 0 });
landEdgeHeightAt(grid, 1600, 0); // the height of what is seen out there
```

## Country that runs on past my land, to the horizon

`createWildCountry` of `geometry/land/wild-country.js` ([Groups and places](place.md)). Country that goes on for ever: where woods stand and how lush the ground lies at any place, worked out from the place alone, with no grid laid out first. For the ground past a land's edge, which is seen for kilometres and never baked, and for a land whose every thread asks after its woods. The ground's shader draws the same country pixel by pixel from the same numbers (`rendering/land/wild-country-surface.js`), so the trees planted by this stand in the woods it paints. Woods gather in the hollows of the land's own swells and leave the crowns bare; a land with finished heights to read has `open-country.js`, which knows its slopes and streams too.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wild = createWildCountry({ noise: createNoise(7), look: { woods: 0.2 } }); // a fifth of it wooded
const { wood, lush } = wild.at(5200, -8100, {}); // anywhere, however far, with nothing laid out first
```

**Gives back:** `at` fills `out`: `wood`, 0 to 1, thinning at its ragged edge, and `lush`, -1 (parched) to 1; `bare` makes a place that much less a wood's (a steppe's edge). `least` and `look` are what the shader is made with.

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

## Fallen or stacked drums of columnar basalt

`columnBlock` of `geometry/land/column-drums.js` ([Matter and motion](matter.md)). Columns of basalt broken off and thrown down: one drum of a column, and a block split off a cliff along its columns, its drums stacked, its top a fracture. For what has fallen; a cliff or a mountain of standing columns is column-rock.js. Worker-safe: no page.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { columnBlock } from 'roamwright/geometry/land/column-drums.js';
import { TRS } from 'roamwright/geometry/builder/primitives.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const rock = new GeometryBuilder();
columnBlock(rock, { at: TRS(0, -1, 0, 1, 1, 1, 0, 0.2, 0), wide: 4, deep: 3, high: 14, random: mulberry32(7) }); // a shard on end, leaning
```

## Far fields, some green and some ripe, as the colours of a plain

`fieldPatchwork` of `geometry/land/field-patchwork.js` ([Parts](part.md)). The colours of a plain of fields seen from a height or from afar, where no crop stands on the ground: plots green or ripe, each its own, with the furrows faintly across them.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { fieldPatchwork } from 'roamwright/geometry/land/field-patchwork.js';

const { fbm } = createNoise(7);
const tint = fieldPatchwork({ fbm, plot: [43, 72], green: [65, 99, 48], ripe: [197, 153, 87] });
tint(120, -40); // [red, green, blue], 0 to 255
```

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

## Fields, plots of young wood and lone trees in open country round a place

`countryPatches` of `geometry/land/country-patches.js` ([Parts](part.md)). What an open country is to the eye round a place that stands in it: ground in patches of a few kinds, long the way they are ploughed, young wood planted on some, trees along the roads and here and there one alone. The patches are areas for `layGround` or for `round` of `createLaidLand`.

```js
import { countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';

const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 400,
  grounds = [{ surface: 'grass', colour: 0xa3966a }, { surface: 'soil', colour: 0x8f7859 }, { surface: 'grass', colour: 0x5f6a42 }],
  patches = countryPatches({ seed: 61, count: 40, near: 460, far: 1400, grounds });
countryTrees({ seed: 17, reach: 1600, inside, planted: patches.filter((_, i) => i % 3 === 2), roads: [] }); // [{ x, z, isPlanted, size }, ...]
```

**Gives back:** Areas with their `points`; the later lie over the earlier. **Shown by:** [bilkent/country.js](../../examples/bilkent/country.js).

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

## How high the ground stands between the points it was baked at

`gridTriangleHeight` of `geometry/land/grid-sample.js` ([Matter and motion](matter.md)). Read a regular grid of values between its points: on the two triangles a mesh draws of each cell, so that what stands on a heightfield stands on what is drawn, or blended from a cell's four corners. Plain arithmetic on arrays, safe in a worker; nothing here allocates.

```js
import { gridTriangleHeight } from 'roamwright/geometry/land/grid-sample.js';

const grid = { x0: 0, z0: 0, spacing: 10, stride: 3, rows: 3 },
  heights = new Float32Array([0, 0, 0, 0, 5, 0, 0, 0, 0]);
gridTriangleHeight(grid, heights, 12, 12); // as the mesh is drawn there
```

**Gives back:** The drawn height; past the grid's edge, the edge's.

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

## Mountains with gullies, broken crests and scree at their foot

`carveFlanks` of `geometry/land/carved-flanks.js` ([Groups and places](place.md)). Cuts a range's smooth flanks as water and frost do, once its heights lie in a grid: gullies that gather downhill, ridges between them under a broken crest, strong beds left as ledges, broken rock heaped against the faces and washed out in fans at the foot. A wall that stood sheer is first laid back to what its rock bears. The weather rounds the crests and tops, weak rock more than strong, and no hollow is left without a way out for its water. `mask` keeps what must not move, a road or a town: nothing is changed where it is 0. Every figure stands in `CARVED_FLANKS`, in metres for mountains some hundreds of metres high, and `shape` replaces any: `weathers` says how sharp a crest may be, `springs` how far the gullies lie apart, `scree` what lies at the foot. Lower mountains want them smaller by as much. Worker-safe. It asks for a grid of a few metres between points.

```js
import { carveFlanks } from 'roamwright/geometry/land/carved-flanks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const width = 129; // points a side, 8 m apart: here a bare cone 400 m high, cut in place
const heights = Float32Array.from({ length: width * width }, (_, k) => {
  return Math.max(0, 400 - 0.9 * 8 * Math.hypot((k % width) - 64, Math.floor(k / width) - 64));
});
const mask = new Float32Array(width * width).fill(1); // 0 where a road or a house stands
const { vnoise } = createNoise(42);
carveFlanks(heights, width, mask, { spacing: 8, noise: vnoise, hash: createHash(42) });
```

**Gives back:** How far each vertex is a flank that was cut, 0 to 1. **Costs:** A sheet of 1025 by 1025 points takes a second or two: make it in a worker.

**Made of:**

- `geometry/land/flank-scree.js`: Broken rock heaped against the faces of a range, as steep as it lies.

## Nests and perches for ravens, eagles or gulls on a crag

`rockRoosts` of `geometry/land/rock-roosts.js` ([Parts](part.md)). Where great birds nest and sit on a rock: nests in the caves and large hollows of its walls, as far in as a bird has room, and on the open ends of its columns; and the bare places where the rest perch.

```js
import { rockRoosts } from 'roamwright/geometry/land/rock-roosts.js';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { createTriangleHeightField } from 'roamwright/motion/solids/triangle-height-field.js';
import { createSolidField } from 'roamwright/motion/solids/solid-field.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(),
  ground = createTriangleHeightField(); // a height field of its faces
ground.add(rock.position);
ground.seal();
const { distance } = createSolidField(rock.field), // of its solid: how far any point is from its face
  { nests, bare } = rockRoosts({ hollows: rock.hollows, perches: rock.perches, ground, distance });
```

**Gives back:** Each `[x, y, z, the way out in radians]`.

## Outcrops and fallen rock along the uphill side of a mountain road

`trailCuttings` of `geometry/land/trail-cuttings.js` ([Parts](part.md)). Where rock stands out over a trail that is cut into a slope: along each length of it, on the side where the ground goes up steeply, the outcrops the frost has loosened, the largest highest up and the rest falling towards the foot. Plain numbers, for a world to stand its own rocks on. Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { trailCuttings } from 'roamwright/geometry/land/trail-cuttings.js';

const ground = x => Math.max(0, x) * 0.8; // it rises to the east
for (const { x, z, size } of trailCuttings([[0, 0], [0, -60]], { ground, random: mulberry32(2) })) console.log(x, z, size);
```

**Gives back:** Each outcrop's place, how large it is, the bearing of the trail there, the side it stands on, its course from the top, and the length of the trail it belongs to.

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

## Small farms in open country, their fields ending in no straight edge and their yards left free

`createFarmPlots` of `geometry/land/farm-plots.js` ([Parts](part.md)). The farms of a green land: small plots of worked parcels in open country, whose fields thin out toward a wandering edge, and which leave the yard of each farmstead and the gardens of each hamlet free. A plot is an ellipse in the land's data; which parcel belongs to it is asked at the parcel's middle, so an edge takes a field whole or leaves it (`irrigated-fields.js` lays the parcels out). Plain arithmetic, the same on a page and in a worker.

```js
import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const plots = createFarmPlots({ noise: createNoise(7).vnoise });
plots.layOut({ farms: [{ x: 0, z: 0, rx: 300, rz: 200, yard: 30 }], hamlets: [{ x: 260, z: 0, houses: 6 }] });
plots.farmedAt(90, 20); // 1 among its fields, 0 in its yard and past its edge
```

**Gives back:** `layOut` takes a land's farms; `laid` says whether it has any. `inFarms` says how far a place lies in some plots, 0 to 1, and `within` how far in the land's own; `clearOfYards` how far it lies clear of every yard and garden, 1 everywhere in a land without farms; `farmedAt` how far the parcel it lies on belongs to a farm.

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

## The broken, piled-up ice of a glacier's back or a frozen sea

`layPressureRidges` of `geometry/land/pressure-ridges.js` ([Parts](part.md)). The ridges of a glacier or of sea ice under pressure: broken plates that overlap in short runs, each with the small ones it has thrown off beside it, many small and a few as large as a house, and smaller ones along the ice's own edge. Drawn with the material of ice (`createIceMaterial`).

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { layPressureRidges } from 'roamwright/geometry/land/pressure-ridges.js';

const ice = new GB();
const plates = [...layPressureRidges(ice, { ground: () => 0, ridges: { count: 6 } })].flat(); // a ridge at a time: a frame may be drawn between
```

## The coast of a land from a few points set down by hand

`createCoast` of `geometry/land/coastline.js` ([Groups and places](place.md)). A coast from a few hand-placed points. A land's outline drawn by hand is a polygon: straight for a kilometre, then a corner. `createCoast` answers the signed distance to the shore that nature would have made of it: corners worn round, headlands where the rock is hard and curved bays between them, small coves in rocky shores and long gentle lines on low sandy ones, skerries off the points, sand spits along the beaches, and a widened mouth with its bars where a river comes out.

```js
import { createCoast } from 'roamwright/geometry/land/coastline.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const coast = createCoast({
  noise: createNoise(7),
  outlines: [
    [
      [-900, -900],
      [900, -900],
      [900, 900],
      [-900, 900],
    ],
  ],
  area: { x0: -1500, z0: -1500, size: 3000 },
});
coast.distanceAt(0, 0); // metres from the shore, more than nought on land
```

**Gives back:** `distanceAt`: metres inland of the shore (negative out to sea); `rockAt`: how rocky the shore is there, 0 to 1; `drawnAt`: the distance to the outline as it was drawn.

## The colour of a bank, of a ramp worn by feet, of an old reef's rock

`mottledEarth` of `geometry/land/earth-tones.js` ([Parts](part.md)). The colours of heaped earth and of weathered rock by place, as what lays them asks for them: linear RGB at a corner.

```js
import { createNoise } from 'roamwright';
import { mottledEarth, reefTone, wornTone } from 'roamwright/geometry/land/earth-tones.js';

const { vnoise: noise } = createNoise(7);
const bank = mottledEarth(0xae9672, { noise, edges: [0, 3] }); // for layEarthRows, layPosedRows
const ramp = wornTone({ earth: 0xd3bc94, worn: 0xa8916c, drift: 0xd2b688, across: 20, noise });
const reef = reefTone({ level: 12, noise }); // for layKnoll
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

## The colours of crops, stubble, gardens and groves for the ground and for what grows on it

`createFieldPaint` of `geometry/land/land-paint-fields.js` ([Parts](part.md)). The colours of a land's worked ground, laid over the plain's: each parcel by its use with a cast of its own, and the canals between the parcels. A part of `land-painter.js`, for the ground of a dry land and of a green one alike; the ground's shader and the crops that stand on it take the same uses.

```js
import { createFieldPaint } from 'roamwright/geometry/land/land-paint-fields.js';

const { paint, crop } = createFieldPaint({ field: { use: 'ripe', tone: 0.5, canal: 0, net: 0 }, canalTone: [86, 96, 62] }),
  ground = [182, 154, 116];
paint(ground, 1); // now the gold of ripe grain; crop() says how thick it stands
```

**Gives back:** `paint` lays the parcel's colour over `rgb`, `share` of the way, and its canals; `crop` says how much of the ground's tussocks its crop stands as.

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

## The ground of a real region out to the horizon: its woods, fields, quarters and roads where the map has them

`landCoverPicture` of `geometry/land/land-cover-picture.js` ([Groups and places](place.md)). The colours of a wide land as one picture, from what the map says lies on it: woods, fields, quarters, works, bare earth and water in their true outlines, roads in their breadth, and between them open grassland, greener in the hollows, bare on the steep and on the ribs. Drawn once, by the row, so that several workers may share it. Worker-safe.

```js
import { landCoverPicture } from 'roamwright/geometry/land/land-cover-picture.js';
import { midwardSheet } from 'roamwright/math/land/drawn-in-picture.js';

const sheet = midwardSheet({ size: 512, reach: 9000 }),
  picture = landCoverPicture({
    sheet,
    heightAt: (x, z) => Math.sin(x / 700) * 50,
    covers: { wood: [[[500, 0], [2500, 200], [900, 2400]]], homes: [[[-2000, 0], [-900, 0], [-900, 900]]] },
    roads: [{ width: 11, lines: [[[-9000, 300], [9000, -200]]] }],
  });
const rows = picture.paint(0, 512); // RGBA, sRGB; its alpha is how much light the ground has at night, and under `WET` water
```

**Gives back:** The rows from `from` up to `to`, and what lies at a place. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## The hole a great blow has left in the ground

`craterDip` of `geometry/land/crater-profile.js` ([Matter and motion](matter.md)). Pure impact-crater height-profile function: ragged bowl depression with a thrown-subsoil lip. Zero Three.js dependencies so terrain-height workers can import it without pulling Three.js.

```js
import { craterDip } from 'roamwright/geometry/land/crater-profile.js';

const dug = craterDip({ x: 0, z: 0, r: 14, depth: 5 }, 3, 0); // metres under the ground as it was
```

**Gives back:** Vertical height displacement in metres.

## The inside of a cave, with its mouth, that people walk and sit in

`boulderCave` of `geometry/land/boulder-cave.js` ([Parts](part.md)). A cave of piled rock that a film or a game goes into: chambers walled and roofed with boulders, open into each other, with one mouth that all its daylight comes in by, on a floor of beaten rock. It is a closed shell and stands on any ground, over the edge of a cliff too, for rock goes down under its walls.

```js
import { GeometryBuilder } from 'roamwright';
import { boulderCave } from 'roamwright/geometry/land/boulder-cave.js';

const [rock, floor] = [new GeometryBuilder(), new GeometryBuilder()];
boulderCave(rock, floor, {
  chambers: [{ x: 0, z: 0, rx: 5.6, rz: 4.6, high: 4.2 }, { x: 0.8, z: -7.4, rx: 3.8, rz: 3.3, high: 3.6 }],
  mouth: { half: 1.6, z: -10.7 }, // in the last chamber's wall, towards -z
  chips: { count: 520, tones: [0xb8b2a4, 0x9a968e] },
});
```

## The land round a finer one, one mesh to the horizon without a seam between coarse and fine

`ringLand` of `geometry/land/ring-land.js` ([Parts](part.md)). The net of a wide land seen from its middle: rings round a hole, close together at the hole and wider and wider apart, so that every square of it is about as large in the picture. The hole is an oblong, along whose very edge the first ring runs, and the last ring is a circle. Worker-safe.

```js
import { ringLand } from 'roamwright/geometry/land/ring-land.js';

const { positions, normals, index } = ringLand({ hole: { x0: -400, z0: -400, x1: 400, z1: 400 }, reach: 9000, heightAt: (x, z) => Math.sin(x / 900) * 40 });
```

**Gives back:** `positions`, `normals`, `index`, `rings`, `spokes`.

## The layers of a rock, thick and thin, hard and soft

`createBedProfile` of `geometry/land/strata-beds.js` ([Matter and motion](matter.md)). The layers of a rock: how thick each is, how hard and of what colour.

```js
import { createBedProfile } from 'roamwright/geometry/land/strata-beds.js';

const { bedAt, bedProfile } = createBedProfile({ seed: 7, bedRange: [-20, 180], bandThickness: [16, 40] });
bedProfile.hard[bedAt(40)]; // how hard the layer 40 m up is, 0 to 1
```

**Gives back:** `bedAt(height)` and `bandAt(height)` give the index of a layer in `bedProfile` and `bandProfile` (arrays `top`, `thick`, `hard` from 0 to 1 and `tint` from 0 to 1); `column(width)` samples the beds for a shader.

## The lush, the parched and the shaded reaches of open country in the ground's own colours

`colourOpenCountry` of `geometry/land/open-country-colour.js` ([Groups and places](place.md)). The tones of a land's open country laid over its sheet's own: lush and parched by the lie of the land and its soil, and the shaded floor of its woods (`open-country.js` says where each lies). What must keep its own colour (trodden, tilled, sandy, white, a face of rock) is the caller's to say. Plain arithmetic, for a worker as for the page.

```js
import { colourOpenCountry } from 'roamwright/geometry/land/open-country-colour.js';

const colors = new Uint8Array(9 * 3).fill(120),
  sheet = { heights: new Float32Array(9), colors, stride: 3, spacing: 4, x0: 0, z0: 0 },
  tones = { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], strength: 0.6 };
colourOpenCountry({ sheet, tones, at: (x, z, out) => Object.assign(out, { wood: 0, lush: 1 }), own: () => 1 }); // a meadow, lush all over
```

## The outline of a lake or a sea that goes on to the horizon from a wandering shore

`openShore` of `geometry/land/open-shore.js` ([Parts](part.md)). The outline of open water whose shore wanders: a lake or a sea that goes on out of sight on one side of a line, finely drawn where somebody walks and coarsely far along. Worker-safe.

```js
import { openShore } from 'roamwright/geometry/land/open-shore.js';

// the water lies north (-z) of a shore with bays of some thirty metres
const outline = openShore(x => 30 * Math.sin(x / 90), { out: 4000 });
console.log(outline.length, outline.at(-1)); // a sheet of water laid within it, by `createSimpleWater` for one
```

**Gives back:** Its corners as `[x, z]`, along the shore from -x to +x and back far out at -z.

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

## The two sides of a gully, a riverbank, a low ridge beside a road, a line that is not ruled

`besideLine` of `geometry/land/heaped-ridges.js` ([Parts](part.md)). Rises that earth or sand has been left in along a line, given as rows of points (geometry/land/earth-forms.js lays them): a line that wanders off the straight, a line drawn beside another, and a ridge that comes up out of the plain, rises and falls, and dies into it at both its ends.

```js
import { createNoise } from 'roamwright';
import { besideLine, heapedRidge } from 'roamwright/geometry/land/heaped-ridges.js';

const { vnoise } = createNoise(7), ground = () => 0, gully = [[0, 0], [60, 12], [140, 0]];
const sides = [-1, 1].map(side => heapedRidge({ line: besideLine(gully, side * 14), ground, height: 3, base: 9, noise: vnoise, seed: 20 + side }));
```

## Thousands of planned plants or stones turned into instanced batches, leaning and tinted

`copiesInCells` of `geometry/land/cover-copies.js` ([Groups and places](place.md)). The plants and stones of a country, once each has its place, made into the copies they are drawn as: a matrix and a tint to each, by cells of ground, so that only the cells near by are drawn. It is done on a worker or on the page, and comes out the same.

```js
import { copiesInCells, createCoverCopies } from 'roamwright/geometry/land/cover-copies.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const makeCopies = createCoverCopies({ hash: createHash(7) }),
  random = mulberry32(3),
  bushes = [[4, 0, 9, 1.1, 0.3, 0], [260, 0, 12, 0.8, 2.1, 0]]; // x, y, z, size, yaw, how steep
for (const cell of copiesInCells(bushes, 192)) console.log(makeCopies({ tones: [0xffffff, 0xe8e0c8] }, cell, random).matrices.length / 16);
```

**Gives back:** The places of each cell that has any, in the order they came.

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

## Where scree and old snow lie on a mountain

`createMountainCover` of `geometry/land/mountain-cover.js` ([Parts](part.md)). Tells, from the finished heights, where broken rock lies on a mountain and how far a point is a hollow or a ridge, so that scree, old snow and bare rock lie where they would. Worker-safe.

```js
import { createMountainCover } from 'roamwright/geometry/land/mountain-cover.js';

const stride = 65; // points a side, 8 m apart: here a valley between two slopes
const heights = Float32Array.from({ length: stride * stride }, (_, k) => 5 * Math.abs((k % stride) - 32));
const coverAt = createMountainCover();
const { scree, hollow } = coverAt({ heights, spacing: 8, stride }, 32 * stride + 34, 5 / 8, 0); // near its foot, where the ground rises 5 in 8
```

**Gives back:** The reader.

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

## Woods and patches of lush or parched grass that follow my hills and streams

`layOpenCountry` of `geometry/land/open-country.js` ([Groups and places](place.md)). What the lie of a land makes of its open country: where woods stand and where the ground is lush or parched. A wood keeps to the hollows, the foot of slopes, the shaded side of a hill and the banks of streams, on ground too steep or too wet to plough, and leaves the crowns bare; so a land seen from the air reads as country and not as one noise. Worked out once, on a coarse grid over the land's finished heights (`layOpenCountry`), and read between its points with a ragged edge of its own (`createOpenCountry`): the ground's colour and whatever is planted ask the same reader, so a wood seen from two thousand metres is the wood one lands beside. Pure arithmetic over a noise the world passes in: worker-safe, and the same place always gives the same land.

```js
import { createOpenCountry, layOpenCountry } from 'roamwright/geometry/land/open-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(7),
  grid = { x0: -600, z0: -600, spacing: 25, stride: 49 },
  hill = (x, z) => 30 * Math.sin(x / 170) * Math.cos(z / 140),
  heights = Float32Array.from({ length: 49 * 49 }, (_, k) => hill(-600 + (k % 49) * 25, -600 + Math.floor(k / 49) * 25));
const country = layOpenCountry({ grid, heights, noise: vnoise, free: (k, x) => (Math.abs(x) < 20 ? 0 : 1) }); // no wood on the road at x = 0
const open = createOpenCountry({ country, noise: vnoise });
const { wood, lush } = open.at(120, -80, {}); // plant a tree where `wood` is high, and tint the grass by `lush`
```

**Gives back:** The plan, plain data: two bytes to a point, how far it is a wood's ground and how lush it lies, each about the middle of its range. **Costs:** Some 20 to 50 ms for a land 4 km across (161 points a side), once, and a worker may do it; two bytes to a point of a coarse grid. Reading a place costs two noises.

## Public, without an example yet

- `geometry/land/broken-slab.js`: A piece of a shattered slab: dressed stone that kept its two faces and lost its edges.
- `geometry/land/carved-outcrop.js`: An outcrop with a continuous dressed face.
- `geometry/land/cavern-rock.js`: Subterranean chamber and cavern rock geometry: jointed living-rock walls with door openings, sagging cavern roofs, domed caverns with ceiling shafts and entry gaps, and hexagonal crystal clusters and cavern mineral columns.
- `geometry/land/cliff-sheets.js`: Large-scale bedded cliff faces wrapped as continuous creased rock sheets: 1) `createBeddedButte`: a ridge-line limestone butte with stepped beds, a high fissure shelf, an arched foot cave, a broken skyline with clefts and top knobs, runnels worn down its face by old rain, a stepped back slope, a concave talus apron, async `breathe()` chunking, and flanking outcrop stacks.
- `geometry/land/cloud-bank.js`: Pure placing of the billows of a cloud bank: a heavy mass of cloud that stands over one place (an island's cap cloud, the bank over a peak or a haunted shore), its underside near level and its body heaped highest over its middle.
- `geometry/land/column-rock.js`: Columnar rock: a body of basalt as it cools, split into upright columns that stand shoulder to shoulder and break off at different heights.
- `geometry/land/earth-decks.js`: The surface of earth laid in rows (geometry/land/earth-forms.js) filed as decks (motion/solids/spaces.js `deckTop`), so a body stands on what is drawn.
- `geometry/land/earth-drowning.js`: A raised water taking the earth forms of earth-forms.js (ramps, banks, ridges) as its level rises and falls.
- `geometry/land/earth-forms.js`: Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side).
- `geometry/land/earth-rows.js`: Where earth is heaped on a land, as rows of points across the form, laid one after another along it: a ramp from a height down onto a plain, a slope at the foot of a wall, a bank a road is carried on, a ridge along a line, a drift and a mound.
- `geometry/land/face-opening.js`: An opening into a steep face of a height field (`faceOpening`): a cave's mouth, or a doorway cut in a cliff, laid as a sheet on the face's own surface a hand's breadth out, so nothing of it stands proud of the face whatever the face's shape.
- `geometry/land/fall-pool.js`: The pool falling water digs under itself: rounded, wider than the river that leaves it, and the banks of the first reach below it, which wander where the flood has eaten them.
- `geometry/land/far-terrain.js`: The land beyond the edge of a world's own map: hills, plains or mountains that go on from it to the horizon.
- `geometry/land/field-hedges.js`: The hedges on the headlands of rain-fed fields (`irrigated-fields.js`), planted bush by bush on the lines the ground's shader draws them along, square of ground by square.
- `geometry/land/foot-scree.js`: Where the stones lie that fell from a steep face: found from the ground alone, gathered at the foot of the face and sorted as a slope sorts them.
- `geometry/land/grid-gather.js`: A light version of a geometry, with an index or without, for a beast seen from far off: each point moved to the middle of the points in its cell of a grid, and the triangles that close up on that dropped.
- `geometry/land/ground-cracks.js`: The ground rent by cracks running out from a point (`groundCrackArrays`): each crack a walk outward that wanders and now and then forks, laid on the ground as a dark gash between two pale, lifted lips.
- `geometry/land/ground-drape.js`: Ground-drape patch geometry and loose surface debris scatter: draped elliptical discs conforming to any height field with feathered ragged edges, trodden rim banking, per-vertex surface look attributes (`aLook`), scattered cobbles/pebbles and droppings, and faceted pebble geometry.
- `geometry/land/ground-furrows.js`: Furrows scraped through the dust on the ground by something dragged along it (`groundFurrowArrays`): the twin tracks of a body's heels, a keel hauled up a beach, the runners of a sledge.
- `geometry/land/ground-square-arrays.js`: Three-free typed-array builder for a square of ground and its optional horizon skirt (`geometry/land/terrain-extension`): lets Web Workers compute large ground heightfields without loading Three.js, returning transferable typed arrays that match `groundSquareGeometry` and `groundSkirtGeometry` (`geometry/land/ground-square`).
- `geometry/land/ground-square.js`: A square of ground for a space of its own: a flat grid shaped by a height function, coloured by a tint function, with the ground's grain coordinates, and optionally a skirt that runs it on to a far reach (`geometry/land/terrain-extension`) so that from the air it ends in the haze rather than at a cliff of nothing.
- `geometry/land/ice-cliff.js`: Fractured glacial ice cliff and shard geometry: shard-faceted leaning ice wall with clear break windows, removable central ice plug with jagged rim teeth, hollow backing cavity with internal crack veils and socket, fallen and burst ice blocks, brittle puddle sheets, and entombed silhouette figures.
- `geometry/land/ice-crevasse.js`: Glacial ice crevasse cut through an ice sheet (`buildIceCrevasse`): opposing sheer walls with horizontal compressed-ice strata bands, basal undercut and optional crystalline cavern pillars, wind-carved rim lips merging into the surrounding ice sheet, dark wet floor, and arched snow bridges spanning narrow reaches with walkable deck records.
- `geometry/land/ice-floes.js`: Floating ice: the floes of a river or a bay that has frozen and broken up.
- `geometry/land/ice-glaze.js`: Ice over rough stone.
- `geometry/land/ice-shards.js`: Glacial ice shards, fallen and burst ice blocks, the pressure ridges of a broken ice field, brittle frost puddles, and entombed silhouette figures accompanying `geometry/land/ice-cliff`.
- `geometry/land/knoll.js`: A knoll of weathered rock standing out of a plain, raised over its ground as a mesh of its own: an old reef, a butte worn by wind, a rock islet left high and dry.
- `geometry/land/land-edge-height.js`: How high the country past a land's edge lies as it is drawn: in which triangle of its grid (`landEdgeGrid`) a place falls, and the height there.
- `geometry/land/land-paint-dry.js`: The ground of a dry land, by what its height function noted of each place: stony plain in gravel terraces and salt pans, scrub, sand, a dry basin's floor, desert waste, trodden towns, worked fields and beaches.
- `geometry/land/land-paint-green.js`: The ground of a green land, by what its height function noted of each place: meadow and heath, woods and the dark floor of conifers, bogs, snow and glaciers on its mountains, reed beds, worked fields and a gravel shore.
- `geometry/land/land-paint-slope.js`: What a slope makes of a land's ground once its heights are finished: bare rock on steep ground, broken rock under a mountain's faces, old snow in its gullies, ice that lies on over a slope, and the crumbled brick a mound is heaped of.
- `geometry/land/land-waters-shape.js`: What a land's rivers and lakes are cut to: how wide a valley, how steep a bank, how high a levee, how deep a gorge.
- `geometry/land/mountain-climate.js`: How height colours the ground: peat, bare scree, snow and its melting edge.
- `geometry/land/natural-cover.js`: What natural ground is covered with at every point: how dry it lies, how damp, how stony, and how worn by feet.
- `geometry/land/quarry-drift.js`: A shaped tunnel roof and stone lining for the cuts in a quarry pit.
- `geometry/land/quarry-face.js`: A face of quarried rock (`buildQuarryFace`): one sheet of rows and columns along a line of points, every vertex pushed out of or back into the rock by the bed it lies in, the block of that bed it belongs to, and the roughness of a broken face.
- `geometry/land/quarry-ore.js`: Angular quarry fragments and ground-seated tips of ore or spoil.
- `geometry/land/quarry-pit.js`: Bedded quarry benches fitted to the drawn ground, with openings into the wall.
- `geometry/land/ragged-zones.js`: Zones of a land that end as woods, meadows and wastes do: laid out as ellipses, but drawn and planted with an edge that runs in lobes and bays, frays into tongues, islets and glades, and thins out before it is gone.
- `geometry/land/rock-sheets.js`: Standing wind-carved rock outcrops, tors, buttes and sea stacks wrapped as one creased sheet with horizontal sedimentary beds, vertical joint fissures, wind-scoured basal notches, desert varnish streaks, dusty crowns and surrounding talus aprons with fallen blocks.
- `geometry/land/scatter-instances.js`: Worker-safe instance placement planner: samples `(x, z)` points over a ground sampler and fills compact column-major 4×4 transform buffers per variant bucket with zero Three.js dependency or per-instance object allocation.
- `geometry/land/scatter-tiles.js`: Which square tiles of ground about a moving eye hold small scenery, ring within ring: finer tiles close by, coarser ones beyond.
- `geometry/land/shore-cliff.js`: A sea cliff along a shore: one creased rock sheet from under the water up to the land's edge, following a line along the cliff's foot, its face broken back and forth by noise, leaning a little inland as it rises, banded in beds and dark and weedy below the high-tide line.
- `geometry/land/shore-outland.js`: The country round a square of ground that lies at a shore: a place of its own, whose ground is a formula, seen from the air.
- `geometry/land/storm-wall.js`: Pure typed-array geometry builder for a curved multi-layer storm curtain wall (sandstorm, blizzard, or ash wall): concentric vertical strips following a circular arc with ground-conforming footings, scrolling UVs, and per-vertex arc-end, layer-depth and ground-height attributes (so a material can thin the curtains where they meet the ground).
- `geometry/land/strata-mesa.js`: Stepped sedimentary cliff walls wrapping flat-topped mesas: stacked rock beds broken into vertical buttresses and clefts along geological joints, stepping back beneath dust-covered ledges; and, for a mesa that the ground does not hold (one raised as a mesh of its own over a plain), its flat cap.
- `geometry/land/strata-rocks.js`: Instanced weathered boulders and bedded rock outcrops: wind-worn stones shaped from superquadric noise lumps and dipping strata outcrops with jointed ledges, weathered caps and foot scree.
- `geometry/land/strata-talus.js`: Where the stones that fell from a cliff lie.
- `geometry/land/stream-banks.js`: Where boulders, stones and driftwood lie along a stream.
- `geometry/land/stream-springs.js`: Where a stream comes out of the ground and how the earth round it is soaked.
- `geometry/land/subsidence.js`: Structural subsidence for sinking buildings and leaning towers: settles a built geometry part by depth, tilt axis and angle (in place on `GB` vertex and normal buffers), shears its masonry joint against an upright neighbour into a stepped crack line with spalled rubble, raises a squeezed-ground berm skirt pushed out around the footprint, and pools a ring of standing water returned as a still-water order (`{ mesh, mat: 'pool', shadow: false }`).
- `geometry/land/wall-relief.js`: The rock of a great wall that a land's own sheet can show: a step of a tableland (`geometry/land/mountain-climate.js`) hundreds of metres high and wide enough to stand on many of the sheet's points.
- `geometry/land/waterfall.js`: Falling water: where along a river it leaves its bed, and the shape it takes from the lip to the pool.
  - `geometry/land/fall-threads.js`: The threads of falling water, moved apart so that they part and join and never cross.
  - `geometry/land/waterfall-bed.js`: The rock a fall runs over, as `geometry/land/waterfall.js` follows the water down it: the ledges it is thrown off, how wide it lies between them, and the knobs of rock that part it.
  - `geometry/land/waterfall-foot.js`: What gathers where water falls: the mist off the places it strikes, and the boulders beside it and in its pool.
- `geometry/land/worn-stone.js`: Loose stones long in the weather, worn round between the flats where they broke: the common stones of a land's open ground, and the smaller ones about an outcrop's foot.
- `geometry/land/worn-tops.js`: Rounds the pointed tops of a square terrain heightfield, as weather does.
- `geometry/land/worn-trail.js`: A footpath as feet have worn it: where its tread wanders and how broad it is.

## Inner parts that several share

- `geometry/land/terrain-extension.js`: Carries the ground of a map on past its edge, with ever larger squares.
