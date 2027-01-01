---
title: geometry/land, a-f
---

# geometry/land, a-f

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/land/` whose name begins with a to f, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A box canyon, a dead-end ravine, the walls of a quarry on a land with a hollow in it

`gorgeWalls` of `geometry/land/blind-gorge.js` ([Parts](part.md)). The walls of a ravine that ends blind: one face of bedded rock up one side, round its closed end and down the other, its top at the edge of the land it was cut in, and what has fallen from it banked along its foot. The land's own ground is its floor.

```js
import { createNoise, GeometryBuilder } from 'roamwright';
import { gorgeWalls } from 'roamwright/geometry/land/blind-gorge.js';

const rock = new GeometryBuilder(), ground = (x, z) => (Math.abs(x) < 10 && z > -60 ? 0 : 9);
const { line, scree } = await gorgeWalls(rock, { line: [[0, 0], [2, -30], [0, -60]], apart: 8, ground, noise: createNoise(7).vnoise });
```

**Gives back:** Its floor's middle as laid, for what stands on it; and the rows of what has fallen, for the land's own earth.

## A cave to walk about in, with walls and a roof of rock and crystals

`buildRockWall` of `geometry/land/cavern-rock.js` ([Parts](part.md)). Subterranean chamber and cavern rock geometry: jointed living-rock walls with door openings, sagging cavern roofs, domed caverns with ceiling shafts and entry gaps, and hexagonal crystal clusters and cavern mineral columns. Pure geometry assembly into a `GB` builder; worker-safe.

```js
import { buildRockDome, buildRockWall } from 'roamwright/geometry/land/cavern-rock.js';

buildRockWall(into, { from: [0, 0], to: [10, 0], y0: 0, y1: 5, normal: [0, 1], doors: [[0.3, 0.5, 2.5]] });
buildRockDome(into, { cx: 20, cz: 10, floor: 0, radius: 10, height: 9, hole: 2, through: 2.5, gap: [0.5, 1.2] });
```

## A cave's mouth or a doorway in a cliff of the land itself

`faceOpening` of `geometry/land/face-opening.js` ([Parts](part.md)). An opening into a steep face of a height field (`faceOpening`): a cave's mouth, or a doorway cut in a cliff, laid as a sheet on the face's own surface a hand's breadth out, so nothing of it stands proud of the face whatever the face's shape. From its rim in, the sheet's colours run through `tones` to the dark of its back, its rings set higher toward the middle so the band of the floor is the broadest and the crown a thin overhanging lip (where a point of it finds no face, over the top or across a gully, it keeps the depth of the opening's middle); its normals turn in toward the middle, so its floor catches the light from above, its walls the light from the side and its crown none, as a recess's would. Worker-safe.

```js
import { faceOpening } from 'roamwright/geometry/land/face-opening.js';

const cliff = x => Math.min(60, Math.max(0, -x * 5)); // it rises 60 m, facing +x
faceOpening(into, cliff, { x: 0, z: 0, y: 6, nx: 1, nz: 0, w: 4, h: 5, tones: [[0.6, 0.4, 0.3], [0.02, 0.02, 0.02]] });
```

**Gives back:** The triangles laid.

## A drawn shore that strays into headlands, bays and coves

`createCoastWander` of `geometry/land/coast-wander.js` ([Parts](part.md)). How far nature moves a shore from the line it was drawn as: headlands where the rock is hard and wide bays between them, smaller bays and points on those, the long arcs no straight reach outlasts, and the coves of a rocky coast.

```js
import { createCoastWander } from 'roamwright/geometry/land/coast-wander.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wander = createCoastWander({ noise: createNoise(7), hard: 0.6 });
```

**Gives back:** `swingAt`: the headlands and wide bays, about -1 to 1 and to be multiplied by `headland[1]`; `rockAt`: how rocky the shore is, 0 to 1, on a headland (its `swing`) more than in a bay; `detailAt`: metres the shore's finer shape moves it, for that rock.

## A face, a niche or a relief cut into living rock

`carvedOutcrop` of `geometry/land/carved-outcrop.js` ([Parts](part.md)). An outcrop with a continuous dressed face. The back and the ends recede into the hill, while each hollow or ridge belongs to the same stone as its bedding.

```js
import { carvedOutcrop } from 'roamwright/geometry/land/carved-outcrop.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(3);
carvedOutcrop(into, {
  ...{ width: 12, depth: 4, height: 6, ground: groundAt, noise: (x, y) => vnoise(x, y, 1), colour: [0.3, 0.28, 0.25] },
  reliefs: [{ x: 0, y: 2, width: 2, height: 2, depth: 0.6, marks: [[0, 0, 1, 1, 1]] }],
});
```

## A great cliff in beds of stone, with ledges to stand on and a stair up it

`createBeddedButte` of `geometry/land/cliff-sheets.js` ([Parts](part.md)). Large-scale bedded cliff faces wrapped as continuous creased rock sheets: 1) `createBeddedButte`: a ridge-line limestone butte with stepped beds, a high fissure shelf, an arched foot cave, a broken skyline with clefts and top knobs, runnels worn down its face by old rain, a stepped back slope, a concave talus apron, async `breathe()` chunking, and flanking outcrop stacks. 2) `createEscarpmentCliff`: a tall stratified escarpment cliff with scree toe, dipping hard/soft beds, vertical buttresses and gullies, grassy ledges, a tapering upland plateau, an analytical floor profile for flyers, and a carved switchback cliff stair (`buildSwitchbackStair`). Pure geometry builders; worker-safe.

```js
import { createBeddedButte } from 'roamwright/geometry/land/cliff-sheets.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { vnoise: noise } = createNoise(5);
const butte = createBeddedButte({ half: 40, ends: 12, height: 20, noise, hash: createHash(5) });
const rock = await butte.build({ x: 0, z: 0 }, groundAt, async () => {}); // the last lets the page draw between two stretches
```

**Gives back:** `faceX`, `heightAt`, `stand`, `build`.

## A great wave that rises out of a sea or a lake: a flood, a tidal bore, a spirit of the water

`comber` of `geometry/land/comber.js` ([Parts](part.md)). A comber: one great wave that stands up over its trough, the lip curled over and broken into veins of foam. Its height, its place and its lean are the mesh's own, so that it runs in, rises and falls as one draw: a sea's wall before a coast, a lake lifted out of its bed. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { comber, COMBER_RIBS } from 'roamwright/geometry/land/comber.js';

const water = new GeometryBuilder();
comber(water, { ribs: COMBER_RIBS, long: 224, taper: 43, seed: 6 }); // one metre high: the mesh's scale says how high it stands
console.log(water.count / 3); // corners
```

## A low outcrop of bedded rock

`beddedOutcrop` of `geometry/land/bedded-outcrop.js` ([Matter and motion](matter.md)). Low outcrops of bedded rock: beds of uneven height parted by joints into blocks, a soft bed worn back under a hard one, and what broke off them lying on their ledges and about their feet. Pure geometry builders, worker-safe.

```js
import { beddedOutcrop } from 'roamwright/geometry/land/bedded-outcrop.js';

const near = beddedOutcrop(11),
  far = beddedOutcrop(11, true); // the same one, coarser
```

## A siege ramp, a rampart, a barrow or a dune laid out on a land

`rampRows` of `geometry/land/earth-rows.js` ([Parts](part.md)). Where earth is heaped on a land, as rows of points across the form, laid one after another along it: a ramp from a height down onto a plain, a slope at the foot of a wall, a bank a road is carried on, a ridge along a line, a drift and a mound. `layEarthRows` (earth-forms.js) lays the ground over them. Pure arithmetic, worker-safe.

```js
import { layEarthRows } from 'roamwright/geometry/land/earth-forms.js';
import { rampRows } from 'roamwright/geometry/land/earth-rows.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const rows = rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.5, 0.2], ground: groundAt });
layEarthRows(into, rows, () => [0.22, 0.16, 0.1]);
```

**Gives back:** Rows from head to foot, each of points `[x, y, z]` from one flank's edge to the other's.

## Banks, ramps and fords that go under as the water rises

`drowning` of `geometry/land/earth-drowning.js` ([Parts](part.md)). A raised water taking the earth forms of earth-forms.js (ramps, banks, ridges) as its level rises and falls.

```js
import { drowning } from 'roamwright/geometry/land/earth-drowning.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const bank = [[[0, 2, 0], [4, 2, 0]], [[0, 0.5, 6], [4, 0.5, 6]]];
const { at } = drowning(bank, { ground: groundAt });
const rows = at(1.2); // with the water at 1.2 m
```

**Gives back:** `at` drowns the rows to the water's level and returns them; `changed` says whether the last `at` moved any corner (not when the water was and is out of reach of all of them), so a caller lays them again only then.

## Basalt columns: a cliff or a causeway of six-sided pillars

`columnRock` of `geometry/land/column-rock.js` ([Parts](part.md)). Columnar rock: a body of basalt as it cools, split into upright columns that stand shoulder to shoulder and break off at different heights. Whatever outline it is given, it comes out as one closed solid: a column's side is laid only where no other column stands against it, and faces that meet share their corners. Several bodies that run into one another, each with its columns leaning its own way, make a mountain. Pure arithmetic, worker-safe.

```js
import { columnRock } from 'roamwright/geometry/land/column-rock.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const area = { x0: -8, x1: 8, z0: -8, z1: 8 },
  within = (x, y, z) => 7 - Math.hypot(x, z); // above 0 in the rock
const { position, normal } = columnRock({ area, y0: 0, y1: 12, within, random: mulberry32(5) });
```

**Gives back:** Three corners a triangle, not indexed. `normal` is four numbers a corner (the fourth 0). `rock` is four: across the column's side, 0 and 255 at its edges (128 on an end); twentieths of a metre along the column from a whole four metres at or under the face's foot; the column's own chance number; 0 on a side, 128 on an end that looks down, 255 on one that looks up. `caps` lists the ends that look up, `CAP_NUMBERS` each: x, y, z, how wide, how far the rock beside it rises over it, and the share of its sides where a neighbour ends near its own height.

## Beasts or soldiers lying where they fell at the foot of a cliff

`fallenDrift` of `geometry/land/fallen-drift.js` ([Parts](part.md)). Where bodies come to lie that fell or were driven down a cliff: in a long drift along its foot, heaped against the rock and thinning out over the flat. None stays on ground too steep for it: it comes down to where a body will lie, and lies along the slope there.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { fallenDrift } from 'roamwright/geometry/land/fallen-drift.js';

const lying = [...fallenDrift({ count: 40, x: [-12, -4], z: [-24, 24], groundAt, random: mulberry32(9) })];
```

**Gives back:** Where each lies, for a shape that lies on its side with its lowest point at the origin. One at a time, so that whoever lays them may draw what else each is like from the same numbers.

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

## Fields, plots of young wood and lone trees in open country round a place

`countryBelt` of `geometry/land/country-patches.js` ([Parts](part.md)). What an open country is to the eye round a place that stands in it: ground in patches of a few kinds, long the way they are ploughed, young wood planted on some, trees along the roads and here and there one alone. The patches are areas for `layGround` or for `round` of `createLaidLand`; or, where one ground passes softly into the next, rows of `areas` for `createNaturalCover`, each with its `soft`.

```js
import { countryBelt, countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';

const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 400,
  grounds = [{ surface: 'grass', colour: 0xa3966a }, { surface: 'soil', colour: 0x8f7859 }, { surface: 'grass', colour: 0x5f6a42 }],
  patches = countryPatches({ seed: 61, count: 40, near: 460, far: 1400, grounds });
const margin = countryBelt({ x0: -400, x1: 400, z0: -400, z1: 400 }, 60, { sides: [2, 1, 1, 1] });
const planted = patches.filter((_, i) => i % 3 === 2).map(({ points }) => ({ points, apart: 8, gaps: 40 }));
countryTrees({ seed: 17, reach: 1600, inside, planted, heightAt: (x, z) => 0.12 * x + 0.07 * z }); // [{ x, z, isPlanted, size }, ...]
```

**Gives back:** The outer outline, for a ground area's `points`. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/around/fields.js](../../examples/bilkent/around/fields.js).

## Heaped earth to look at: a ramp, a dam, a barrow or a drift of sand

`layEarthRows` of `geometry/land/earth-forms.js` ([Parts](part.md)). Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side). Each is given as rows of points across it, laid one after another along it, and turned into lit, coloured triangles by `the rows reach a little under the ground at their edges, so the form rises out of the land with no seam. {@link geometry/land/earth-drowning!drowning | drowning` (earth-drowning.js) is a raised water taking one as its level rises and falls. Pure arithmetic, worker-safe.

```js
import { layEarthRows } from 'roamwright/geometry/land/earth-forms.js';
import { moundRows } from 'roamwright/geometry/land/earth-rows.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const rows = moundRows({ x: 0, z: 0, wide: 9, deep: 7, height: 2, ground: groundAt });
layEarthRows(into, rows, (x, y, z) => [0.2 + y * 0.02, 0.15, 0.09], { smooth: true });
```

**Gives back:** Triangles laid.

## Hedges between my fields, the same bushes from either side

`createFieldHedges` of `geometry/land/field-hedges.js` ([Groups and places](place.md)). The hedges on the headlands of rain-fed fields (`irrigated-fields.js`), planted bush by bush on the lines the ground's shader draws them along, square of ground by square. Each bush is found from its own place in the hedge, so the squares on either side of a border, and the parcels on either side of a hedge, plant one hedge between them.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createFieldHedges } from 'roamwright/geometry/land/field-hedges.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const hash = createHash(7),
  fields = createIrrigatedFields({ noise: createNoise(7).vnoise, hash }),
  parcelAt = (x, z) => fields.fieldsAt(x, z, [], Infinity, true),
  hedges = createFieldHedges({ fields, parcelAt, hash }),
  bushes = [];
hedges([9000, 9200, 9000, 9200], (kind, x, z, size) => bushes.push([kind, x, z, size]));
```

**Gives back:** Plants the hedges that stand in the square [x0, x1, z0, z1).

## Hills or mountains beyond the edge of my map, to the horizon

`createFarTerrain` of `geometry/land/far-terrain.js` ([Matter and motion](matter.md)). The land beyond the edge of a world's own map: hills, plains or mountains that go on from it to the horizon.

```js
import { createFarTerrain } from 'roamwright/geometry/land/far-terrain.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const country = createFarTerrain({ centerX: 0, centerZ: 0, size: 1000, heightAt: groundAt, tint: () => [120, 110, 80] }, { kind: 'plain' });
const height = country.heightAt(1800, 300);
```

**Gives back:** Samplers for a skirt, map or point on the surface.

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

## One heavy cloud that stands on a peak or an island

`cloudBankPuffs` of `geometry/land/cloud-bank.js` ([Parts](part.md)). Pure placing of the billows of a cloud bank: a heavy mass of cloud that stands over one place (an island's cap cloud, the bank over a peak or a haunted shore), its underside near level and its body heaped highest over its middle. Worker-safe and free of Three.js.

```js
import { cloudBankPuffs } from 'roamwright/geometry/land/cloud-bank.js';

const puffs = cloudBankPuffs({ x: 200, z: -900, radius: 300, count: 40 });
```

**Gives back:** `count` billows of four floats: x, y, z and radius.

## Pieces of a shattered floor, a tombstone or a great slab

`buildBrokenSlab` of `geometry/land/broken-slab.js` ([Matter and motion](matter.md)). A piece of a shattered slab: dressed stone that kept its two faces and lost its edges. The outline is what the break left, the faces are flat but worn, and the sides are the raw break, stepped where the stone parted. Pure geometry, worker-safe.

```js
import { buildBrokenSlab } from 'roamwright/geometry/land/broken-slab.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildBrokenSlab(into, mulberry32(5), { at: [0, 0.2, 0], long: 1.4, wide: 0.9, thick: 0.2, turn: [0.3, 0.2, 0], color: [0.2, 0.19, 0.17] });
```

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

## Stones fallen to the foot of a cliff, the great ones furthest out

`footScree` of `geometry/land/foot-scree.js` ([Parts](part.md)). Where the stones lie that fell from a steep face: found from the ground alone, gathered at the foot of the face and sorted as a slope sorts them. Pure arithmetic, for the page or a worker.

```js
import { footScree } from 'roamwright/geometry/land/foot-scree.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const ground = x => Math.min(40, Math.max(0, (x - 60) * 3)); // a face that rises from x = 60
footScree({ ground, square: [0, 150, 0, 150], random: mulberry32(4), heaps: () => 0.7, put: (x, z, size) => into.box(x, ground(x), z, size, size, size, [0.3, 0.3, 0.3]) });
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

## The round pool a waterfall has dug, and the banks of the stream below it

`poolReach` of `geometry/land/fall-pool.js` ([Parts](part.md)). The pool falling water digs under itself: rounded, wider than the river that leaves it, and the banks of the first reach below it, which wander where the flood has eaten them. The ground is cut by it (`geometry/land/land-waters.js`) and the river's ribbon laid wide enough to fill it (`geometry/land/stream.js`). Plain numbers, worker-safe.

```js
import { poolReach } from 'roamwright/geometry/land/fall-pool.js';

const further = poolReach(4, 10); // four metres past the foot of a fall of a river ten wide
```

**Gives back:** Metres on each side, 0 above the foot.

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

## To walk on a bank, a ramp or a ridge of heaped earth

`fileRidgeDecks` of `geometry/land/earth-decks.js` ([Parts](part.md)). The surface of earth laid in rows (geometry/land/earth-forms.js) filed as decks (motion/solids/spaces.js `deckTop`), so a body stands on what is drawn.

```js
import { fileRidgeDecks } from 'roamwright/geometry/land/earth-decks.js';
import { ridgeRows } from 'roamwright/geometry/land/earth-rows.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const rows = ridgeRows({ line: [[0, 0], [30, 8]], ground: groundAt, height: 3, base: 6, across: 5 });
const decks = [];
fileRidgeDecks(rows, decks); // for a place's `decks`
```

**Gives back:** Each deck with the points at its two ends and the metres between them, for what moves the rows (`createPosedEarth`).
