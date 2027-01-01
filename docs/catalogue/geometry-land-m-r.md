---
title: geometry/land, m-r
---

# geometry/land, m-r

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/land/` whose name begins with m to r, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A barrow, the crater of a blast, a pit that burned, a low hill with a flat top

`domeRows` of `geometry/land/round-earth.js` ([Parts](part.md)). Earth heaped or dug round a middle, as rows of points (geometry/land/earth-forms.js lays them): a barrow, a hill with a level top, a bowl a blast has left, a patch of ground a little higher than the land's. Each follows the ground it lies on and goes under it at its edge.

```js
import { bowlRows, domeRows } from 'roamwright/geometry/land/round-earth.js';

const ground = (x, z) => 0.05 * x;
const barrow = domeRows({ x: 0, z: 0, wide: 9, height: 2.2, ground });
const crater = bowlRows({ x: 20, z: 0, wide: 7, ground, rings: [[0.5, 0.1], [0.8, 0.5], [1, -0.2]] });
```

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

## A narrow way split through rock, partly roofed, and a hewn wall across it

`rockCleft` of `geometry/land/rock-cleft.js` ([Parts](part.md)). A cleft split through rock: broken slabs shoulder to shoulder on both its sides, ledges along their foot, higher ones behind, and a stretch where slabs that lean together close over it; and a wall across it, faced with such slabs.

```js
import { stoneShape } from 'roamwright/geometry/stones/stones.js';
import { rockCleft } from 'roamwright/geometry/land/rock-cleft.js';

const slab = stoneShape('broken', { seed: 4 });
rockCleft(into, slab, { halfWidth: z => 3 + Math.sin(z * 0.2), from: -40, to: 20, roofed: z => z < -10, tones: [0x6a6867, 0x81776b] });
```

## A quarry's wall, cut in beds and blocks

`buildQuarryFace` of `geometry/land/quarry-face.js` ([Parts](part.md)). A face of quarried rock (`buildQuarryFace`): one sheet of rows and columns along a line of points, every vertex pushed out of or back into the rock by the bed it lies in, the block of that bed it belongs to, and the roughness of a broken face. Beds are counted from a level, so they run straight along a whole wall; each bed is split along its length by joints into blocks, each standing a little proud of or behind its neighbours; a seam is weathered back at the foot of every bed, the face leans back as it rises, and its top rounds over and runs back into the rock to meet the ground behind it. Worker-safe.

```js
import { buildQuarryFace } from 'roamwright/geometry/land/quarry-face.js';

const face = Array.from({ length: 9 }, (_, i) => ({ x: i * 5, z: 0, nx: 0, nz: -1, y0: 0, top: 14, dust: [0.62, 0.57, 0.47] })); // where it stands and faces
buildQuarryFace(into, face, { floor: 0, bed: 3.7, cap: 2, tones: [0xd9d1b9, 0xcfc6ab], capTone: 0xcdc5ae, seed: 3 });
```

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

## A tip of ore or of spoil beside a mine

`createQuarryOre` of `geometry/land/quarry-ore.js` ([Parts](part.md)). Angular quarry fragments and ground-seated tips of ore or spoil.

```js
import { createQuarryOre } from 'roamwright/geometry/land/quarry-ore.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { oreTip } = createQuarryOre({ oreTones: [0xb04c29, 0x8c3a20] });
oreTip(into, groundAt, 5, 8, 3, mulberry32(17)); // three metres across at (5, 8)
```

**Gives back:** `oreChip`, `oreTip`.

## A tor, a butte or a sea stack worn by the wind

`buildOutcrop` of `geometry/land/rock-sheets.js` ([Parts](part.md)). Standing wind-carved rock outcrops, tors, buttes and sea stacks wrapped as one creased sheet with horizontal sedimentary beds, vertical joint fissures, wind-scoured basal notches, desert varnish streaks, dusty crowns and surrounding talus aprons with fallen blocks. Pure geometry assembly into a `GB` builder; worker-safe.

```js
import { buildOutcrop } from 'roamwright/geometry/land/rock-sheets.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

buildOutcrop(into, groundAt, { x: 4, z: -6, rx: 8, rz: 7, h: 12, beds: 3, seed: 7 });
```

## A tunnel driven into the wall of a quarry

`createQuarryDriftRoof` of `geometry/land/quarry-drift.js` ([Parts](part.md)). A shaped tunnel roof and stone lining for the cuts in a quarry pit. Worker-safe.

```js
import { buildQuarryDrift, createQuarryDriftRoof } from 'roamwright/geometry/land/quarry-drift.js';

const roof = createQuarryDriftRoof({ half: 2, height: 3, round: 2.4, ragged: 0.4, seed: 7 });
buildQuarryDrift(into, { x: 0, z: 0, dx: 1, dz: 0, floor: 0, roof }, { ground: x => (x > 2 ? 9 : 0), spacing: 1, lip: 0.4, depth: 14, tone: 0x9e897a });
```

## A wood or a meadow whose edge is ragged and thins out, instead of an oval

`createRaggedCover` of `geometry/land/ragged-zones.js` ([Matter and motion](matter.md)). Zones of a land that end as woods, meadows and wastes do: laid out as ellipses, but drawn and planted with an edge that runs in lobes and bays, frays into tongues, islets and glades, and thins out before it is gone. `says how much of a place its zones cover, for the ground's colours; {@link createThinning` says which plants stand there, by the same cover: whole inside, then clumps, then single ones. Pure arithmetic over a value noise the world passes in: worker-safe, deterministic for a seed.

```js
import { createRaggedCover, createThinning } from 'roamwright/geometry/land/ragged-zones.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { vnoise: noise } = createNoise(3),
  coverAt = createRaggedCover({ noise, seed: 3 }),
  stands = createThinning({ noise, hash: createHash(3) });
const wood = { x: 0, z: 0, rx: 120, rz: 80 };
if (stands(90, 40, coverAt([wood], 90, 40))) into.box(90, 2, 40, 0.4, 4, 0.4, [0.1, 0.12, 0.05]); // a tree stands there
```

**Gives back:** How much of a place the nearest of some zones covers, 0 to 1: each zone its middle and radii in metres.

## An open quarry, its walls cut down in steps

`buildQuarryBenches` of `geometry/land/quarry-pit.js` ([Groups and places](place.md)). Bedded quarry benches fitted to the drawn ground, with openings into the wall. Worker-safe.

```js
import { buildQuarryBenches } from 'roamwright/geometry/land/quarry-pit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const ground = (x, z) => (Math.hypot(x, z) < 29 ? 2 : Math.hypot(x, z) < 38 ? 8 : 14);
const pit = { cx: 0, cz: 0, rx: 46, rz: 44, floor: 2, bench: 6, benches: 2, points: 128, ground, dust: () => [0.4, 0.35, 0.27], bed: 2, tones: [0xa99c84, 0xc0b193], capTone: 0xc5b69e, seed: 45 };
await buildQuarryBenches(pit, into, null, { rng: mulberry32(15), breathe: async () => {} });
```

## Ground that is damp in one place, stony in another and worn where people walk

`createNaturalCover` of `geometry/land/natural-cover.js` ([Matter and motion](matter.md)). What natural ground is covered with at every point: how dry it lies, how damp, how stony, and how worn by feet. A country to begin from, areas by outline or by a middle and a radius, and trodden ways, as rows of data; they meet softly and raggedly, as ground does. Its colour is told too, so that grass takes the tone of the soil it grows from. Worker-safe.

```js
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';

const cover = createNaturalCover({
  country: 'steppe',
  areas: [{ x: 20, z: 0, radius: 9, soft: 5, damp: 1, dry: 0 }], // a wet hollow, green all summer
  ways: [{ line: [[-40, 6], [0, 2], [40, 9]], width: 1.2 }],
});
cover.at(0, 2, []); // [dry, damp, stony, worn], each 0 to 1: here it is trodden bare
```

**Gives back:** `at` writes `[dry, damp, stony, worn]`; `unmownAt` says how far the grass is left to grow there, 0 to 1; `colorAt` the ground's tone there, sRGB, 0 to 255, with the `tones` of its areas; `grass`, the sward that grows there. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## Groves, individual trees, clipped hedges and mixed planting along building walls

`plantedBeds` of `geometry/land/planted-beds.js` ([Groups and places](place.md)). Groves, individual trees, clipped hedges and mixed planting along building walls.

```js
import { plantedBeds } from 'roamwright/geometry/land/planted-beds.js';
const shrubs = plantedBeds({ hedges: [{ kind:'privet', every:0.7, size:0.6, line:[[0,0],[8,0]] }] });
```

**Gives back:** Rows of kind, x, z and size. **Shown by:** [bilkent/dorms/planting.js](../../examples/bilkent/dorms/planting.js).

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

## Snow on the heights, bare scree under it and peat in the hollows

`mountainGround` of `geometry/land/mountain-climate.js` ([Parts](part.md)). How height colours the ground: peat, bare scree, snow and its melting edge.

```js
import { mountainGround } from 'roamwright/geometry/land/mountain-climate.js';

const profile = { snow: [235, 238, 242], peat: [62, 50, 36], snowStart: 800, snowFull: 950 },
  rgb = [110, 118, 70]; // the ground's own colour, changed in place
const snowed = mountainGround(rgb, profile, 870, 0, 0.6); // 0 to 1, to keep plants off it
```

**Gives back:** Snow cover, from zero to one, for masking vegetation.

## The broken, piled-up ice of a glacier's back or a frozen sea

`layPressureRidges` of `geometry/land/pressure-ridges.js` ([Parts](part.md)). The ridges of a glacier or of sea ice under pressure: broken plates that overlap in short runs, each with the small ones it has thrown off beside it, many small and a few as large as a house, and smaller ones along the ice's own edge. Drawn with the material of ice (`createIceMaterial`).

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { layPressureRidges } from 'roamwright/geometry/land/pressure-ridges.js';

const ice = new GB();
const plates = [...layPressureRidges(ice, { ground: () => 0, ridges: { count: 6 } })].flat(); // a ridge at a time: a frame may be drawn between
```

## The land round a finer one, one mesh to the horizon without a seam between coarse and fine

`ringLand` of `geometry/land/ring-land.js` ([Parts](part.md)). The net of a wide land seen from its middle: rings round a hole, close together at the hole and wider and wider apart, so that every square of it is about as large in the picture. The hole is an oblong, along whose very edge the first ring runs, and the last ring is a circle. Worker-safe.

```js
import { farGroundOf, ringLand, sightRelief } from 'roamwright/geometry/land/ring-land.js';

const region = { hole: { x0: -400, z0: -400, x1: 400, z1: 400 }, reach: 9000, heightAt: (x, z) => Math.sin(x / 900) * 40 };
const { positions, normals, index } = ringLand(region);
const ground = farGroundOf(sightRelief(region));
ground(800, 0);
```

**Gives back:** `positions`, `normals`, `index`, `rings`, `spokes`.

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
