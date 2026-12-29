---
title: geometry/plants
---

# geometry/plants

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/plants/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bed of flowers at a tree's foot, in a park, a square or a front garden

`flowerBed` of `geometry/plants/flower-bed.js` ([Parts](part.md)). Bedding flowers: low plants set close over a piece of ground, each a tuft of leaves with its blossoms over it, for the foot of a tree, a bed or a tub.

```js
import { flowerBed } from 'roamwright/geometry/plants/flower-bed.js';

// a ring of red ones round a trunk
const { position, normal, color, index } = flowerBed({ points: roundOutline(0, 0, 1), hollow: { x: 0, z: 0, r: 0.3 }, groundAt: () => 0, blossoms: [0xb3202a] });
```

**Gives back:** One mesh, seen from both sides, its colours linear; `count` plants.

## A copse in a meadow, or the palms and scrub that ring a desert's water

`plantCopse` of `geometry/plants/plant-clumps.js` ([Groups and places](place.md)). Knots of plants set out together, as they grow: a copse of trees in open grass with scrub round its eaves, and the groves about a lake or a spring in a dry land. They say only what stands where; what draws it is the caller's (`rendering/plants/plant-cover.js`).

```js
import { plantCopse, waterGroves } from 'roamwright/geometry/plants/plant-clumps.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(5),
  plants = waterGroves({ x: 0, z: 0, rx: 60, rz: 40 }, { random });
plantCopse((kind, x, z, size) => plants.push([kind, x, z, size]), { x: 300, z: 0, random });
```

## A planted bed: a garden's shrubs and flowers, a border behind a hedge, growth round the rim of anything

`plantBed` of `geometry/plants/planted-bed.js` ([Groups and places](place.md)). What grows in a planted bed of any outline: which plant stands where, in as many layers as its gardener set. A layer fills the bed or a belt of it by its distance from the edge, closed or in clumps, or follows the edge as a row; nothing is planted where something stands. It says only what stands where, as `createPlantBeds` takes it (its `standRows`, `rendering/plants/plant-beds.js`). Worker-safe.

```js
import { PLANTINGS, plantBed } from 'roamwright/geometry/plants/planted-bed.js';

const outline = [[0, 0], [8, 0], [8, 5], [0, 5]],
  beds = plantBed(outline, { layers: PLANTINGS.garden, heightAt: () => 0, keepOff: [{ x: 4, z: 2, radius: 0.6 }] });
plantBed(outline, { layers: PLANTINGS.border }); // flowers behind a clipped edge
plantBed(outline, { layers: [{ names: ['reed', 'rush'], every: 0.4, to: 1.2 }] }); // reeds round a pond's rim
```

**Gives back:** One for each layer: its plants, `[x, y, z, size, turn, shade]`, `shade` a linear colour where the layer has a `leaf`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

**In `PLANTINGS`:** `garden`, `border`, `rough`.

## A tuft of a plain's or a dry land's grass, near and far

`tussockGeometry` of `geometry/plants/plant-tussock.js` ([Parts](part.md)). A tussock of bunch-grass as a shape to instance, near and far: stiff blades by the hundred out of a few crowns grown together, last year's hanging in a skirt about them, seed stalks standing over it, and at its foot the soil it holds, dead leaves and young grass. Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { GRASSES, tussockGeometry } from 'roamwright/geometry/plants/plant-tussock.js';

const [near, far] = [false, true].map(far => tussockGeometry(mulberry32(7), far, GRASSES.bunchGrass));
console.log(near.attributes.position.count > far.attributes.position.count);
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`, its root at the origin.

**In `GRASSES`:** `tussock`, `bunchGrass`, `marram`.

## A wall or a maze of living roots, or roots that lie over the ground like a net

`rootWall` of `geometry/plants/root-wall.js` ([Parts](part.md)). Walls of living roots as high as a house, for a maze, a hedge round something that keeps itself shut, or the bank of a drowned wood: a dark mat with a ragged top at the heart, great roots that rise out of the ground along it like boles, and others woven along its faces; and single roots that lie over the ground, now under the earth and now out of it.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { groundRoot, rootNet, rootWall } from 'roamwright/geometry/plants/root-wall.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const [roots, crowns] = [new GB(), new GB()],
  random = mulberry32(4);
rootWall(roots, crowns, { from: [-10, 0], to: [10, 4], height: 7, way: 1, random, noise: createNoise(4) });
groundRoot(roots, { x: 0, z: 9, turn: 0.4, length: 14, radius: 0.3, depth: 1, random, groundAt: () => 0 });
rootNet(roots, { count: 40, place: random => [random() * 60 - 30, 20 + random() * 30], random, groundAt: () => 0 });
```

## A wood, a grove, a planted slope or undergrowth within an outline

`standWoods` of `geometry/plants/wood-stands.js` ([Parts](part.md)). The trees and shrubs of woods that are given by their outlines: which kinds mix in what shares, how close they stand, by chance or in the rows they were planted in. Kinds keep together in small groups, as they do where they have sown themselves, and no two stems are too near each other, also where two stands overlap. Worker-safe.

```js
import { standWoods } from 'roamwright/geometry/plants/wood-stands.js';

const hill = [[0, 0], [60, 0], [60, 40], [0, 40]],
  plants = standWoods(
    [
      { points: hill, kinds: { blackPine: 4, ash: 1 }, apart: 5, size: [0.8, 1.2] },
      { points: hill, kinds: { bush: 1 }, apart: 2.4, size: [0.5, 1], kept: 0.4 }, // its undergrowth, between the stems of what is told before it
    ],
    { isOpen: (x, z) => x > 6, seed: 3 },
  );
plants[0]; // { kind: 'blackPine', x, z, size, stand: 0 }
```

**Gives back:** Each plant; `stand` is the number of its row. **Shown by:** [bilkent/estates/wood.js](../../examples/bilkent/estates/wood.js).

## An oak for woods and meadows, near and far

`createBroadleaf` of `geometry/plants/plant-broadleaf.js` ([Wholes](whole.md)). An oak-like broadleaf about eight metres tall, near and far, and its arrays for a worker to hand over. Worker-safe.

```js
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { createBroadleaf } from 'roamwright/geometry/plants/plant-broadleaf.js';

const { broadleaf } = createBroadleaf(),
  { near, far } = broadleaf(1); // one of its forms, as parts
partsGeometry(near);
```

**Gives back:** `broadleaf(variant = 0)`: `{ near, far }` parts for `partsGeometry`, its foot at the origin; `broadleafArrays(variant = 0)`: the near tree as transferable arrays (`partsArrays`). Each variant grows from its own seed in one of the species' forms.

## Birds that sit in the crown of a tree

`crownRoosts` of `geometry/plants/crown-roosts.js` ([Parts](part.md)). Where birds sit in a broad crown: places by chance along its boughs, for a flock that has settled in a tree. Worker-safe.

```js
import { crownRoosts } from 'roamwright/geometry/plants/crown-roosts.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

// a dozen birds in an acacia that is drawn twice its size
const places = crownRoosts({ x: 4, y: 0.6, z: -9, size: 2, count: 12, random: mulberry32(7) });
console.log(places[0]); // { x, y, z, yaw }, as a flock at rest takes them
```

**Gives back:** Metres, and radians about the upright.

## Grass over the open country of a world that has no fields there

`createOpenGrass` of `geometry/plants/open-grass.js` ([Groups and places](place.md)). The grass of an open country, cell by cell round the eye: from what its ground is like at a place it says which tuft stands there, how high, how dry and in what colour, and what else has its place among them: tide wrack on a shore, a wood's ferns, flowers, dead leaves where nothing grows. What a tuft patch asks (`rendering/plants/plant-tuft-patch.js`). Four to begin from: `OPEN_GRASS.meadow`; `OPEN_GRASS.steppe`, whose grass stands in thin bunches, cured to straw, and `OPEN_GRASS.bunches`, the same on ground as `createNaturalCover` tells it, green where it is damp; and `OPEN_GRASS.lawn`, mown short. Worker-safe, and nothing is allocated for a tuft.

```js
import { createOpenGrass } from 'roamwright/geometry/plants/open-grass.js';

const noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 12.9 + z * 78.2 + seed);
const tuftAt = createOpenGrass({
  noise,
  ground: () => 2,
  depth: () => -5, // metres of water: dry land
  coverAt: (x, z, out) => Object.assign(out, [0.1, 0.4, 0, 0]),
  colorAt: (x, z, out) => Object.assign(out, [90, 110, 60]),
});
const tuft = {};
if (tuftAt(3, 4, 0.7, 0.6, 8, 11, tuft, 0.36)) console.log(tuft.plant, tuft.tall);
```

**Gives back:** Writes the tuft of a cell at (x, z) into `tuft`, or gives back false where there is none: `chance` and `mix` its two draws in 0 to 1, (ix, iz) the cell, `cell` its size.

## Leaves and bark painted on a worker

`plantPixels` of `geometry/plants/plant-pixels.js` ([Matter and motion](matter.md)). The pixels of the plant textures (rendering/materials/plant-textures.js) as work for a worker. Worker-safe: plain arithmetic.

```js
import { plantPixels } from 'roamwright/geometry/plants/plant-pixels.js';

const jobs = { 'plant texture': plantPixels }; // for `attachWorker`, asked for by `paintPlantTexturesBy`
plantPixels(0); // the pixels of the first bark
```

## Rows of trees, a belt of wood, a hedge or a rough verge along a road, a drive or a path

`plantWays` of `geometry/plants/planted-ways.js` ([Groups and places](place.md)). What a road or a walk is planted with, set out by rule: rows of trees at a gardener's distance, deep belts of many kinds behind them, hedges, shrubs and unmown grass along the kerb. A row keeps to one kind for as long as it was planted at one time (`run`), a gap stands where a tree died, and no two trunks come nearer than either needs. It says only what stands where: `standPlaceTrees` (`rendering/plants/place-trees.js`) stands the trees, `createPlantBeds` (`rendering/plants/plant-beds.js`) the rest. Worker-safe.

```js
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';

const plants = plantWays({
  ways: [{ line: [[0, 0], [160, 0]], width: 7, plants: [
    { kinds: ['lime', 'ash'], every: 6, run: 60, back: 3.4 }, // a row on either side
    { kinds: ['blackPine', 'cedar', 'poplar'], every: 5, back: 9, deep: 14, side: 1, loose: 0.8 }, // a belt behind it
    { kinds: ['clipped'], every: 1, back: 2.2, side: -1, isHedge: true, needs: 0.4 },
  ] }],
  seed: 5,
});
plants[0]; // { x, z, kind: 'lime', size, turn }
```

**Gives back:** `turn` about the vertical, for a hedge that of the way. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Sheaves standing in rows on reaped fields, or the trees of a planted grove

`createFieldOrchard` of `geometry/plants/field-rows.js` ([Groups and places](place.md)). What stands in rows on the parcels of worked fields (`irrigated-fields.js`), square of ground by square: the stooks of a reaped parcel down the lanes of its strip, and the trees of an orchard or a date grove, one to each square of its rows. The parcels bend with the land, and the rows with them.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createFieldOrchard } from 'roamwright/geometry/plants/field-rows.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const fields = createIrrigatedFields({ noise: createNoise(7).vnoise, hash: createHash(7) }),
  parcelAt = (x, z) => fields.fieldsAt(x, z, [], Infinity, true),
  plantOrchards = createFieldOrchard({ fields, parcelAt, isPlanted: parcel => parcel.use === 'grove' }),
  palms = [];
plantOrchards([9000, 9200, 9000, 9200], mulberry32(3), (kind, x, z, size) => palms.push([x, z, size]));
```

**Gives back:** Plants those that stand in the square [x0, x1, z0, z1).

## The kinds of tree in a park, a campus or a garden, each told from the others

`treeForms` of `geometry/plants/park-tree-kinds.js` ([Wholes](whole.md)). The trees of a park, a campus or a garden by name: plane, linden, maple, crimson maple, ash, birch, white poplar, purple plum, blue spruce, black pine and cedar, and two bushes, spreading juniper and privet, each with its own habit, bark and green. They are told as the trees of a street are, so that the same work grows them on a page or on its workers (`growStreetTrees`, `orderStreetTrees`).

```js
import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { growStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';

const { forms, pick } = treeForms();
const form = forms[Math.floor(pick('linden', 0.6) * forms.length)]; // name and index within the kind
const { linden } = growStreetTrees(['linden'], { kinds: PARK_TREES, seed: 7 });
const { near, far } = linden[form.index]; // for `geometryOfParts`
```

**Gives back:** `forms` in drawing order and `pick(name, share)` for the fifth number of a tree, given a share from 0 up to 1. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

**In `PARK_TREES`:** `plane`, `linden`, `maple`, `crimson`, `ash`, `birch`, `poplar`, `plum`, `blueSpruce`, `blackPine`, `cedar`, `juniper`, `privet`.

## The kinds of tree in a town of today, grown without holding the page

`streetTreeJobs` of `geometry/plants/street-tree-kinds.js` ([Wholes](whole.md)). The trees of a town of today by name, a plane pruned high over the walk, a tall weedy one, a light locust, a small round one, a cypress, and how a town's are grown: on its workers before it is shown, for a crown is some tens of milliseconds' work. `rendering/towns/street-trees.js` plants them. Worker-safe.

```js
import { orderStreetTrees, streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { createPool } from 'roamwright/runtime/workers/pool.js';
// the worker: attachWorker({ port: self, jobs: streetTreeJobs() });
const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
const models = await orderStreetTrees(pool, { species: ['plane', 'locust'], seed: 7 }); // for `createStreetTrees`
```

**Gives back:** The job by its name, for `attachWorker`. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [bilkent/worker.js](../../examples/bilkent/worker.js).

## The watered fields round a walled city or along a river

`createIrrigatedFields` of `geometry/plants/irrigated-fields.js` ([Parts](part.md)). The long parcels of a watered plain: where each lies and what grows on it.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { vnoise } = createNoise(7),
  fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) });
```

**Gives back:** `field`: what `fieldsAt` found at the point it was last asked about (its reach, use, tone, canals, the season's work and the plan's axes); `useAt`: each use with the cumulative share up to and including it.

## Trees blown down, with the boughs of those that stand

`laidCrown` of `geometry/plants/laid-crown.js` ([Matter and motion](matter.md)). Where the crown of a standing tree lies once the tree has fallen: the same boughs, laid along the slope from its foot, crushed flat under their own weight and rolled any way. So a wood blown down is made of the wood that stands (`plant-trees.js`), with a trunk and a torn-up plate of its own.

```js
import { laidCrown } from 'roamwright/geometry/plants/laid-crown.js';

const at = laidCrown({ x: 4, z: 0, away: Math.PI, high: 11, thick: 0.9, tall: 10.4, groundAt, random: Math.random });
const firs = [at]; // among the matrices of the standing ones
```

**Gives back:** Where the model goes.

## Public, without an example yet

- `geometry/plants/bark-atlas.js`: The barks of the plant kit's trees (geometry/plants/tree-wood.js): for each kind a square of bark that repeats every way, two bytes a texel, its relief and its tone, drawn in code.
- `geometry/plants/creeper-kinds.js`: What `geometry/plants/plant-creeper.js` grows, each a row of numbers.
- `geometry/plants/farm-crops.js`: How the crops of watered fields stand: which grid they are drawn on near the eye, and the look of each.
- `geometry/plants/foliage.js`: Plants as plain arrays: stems, sprays of leaves and other shapes gathered into one model that is then copied many times.
- `geometry/plants/garden-boundary.js`: A lime-rendered garden wall in the house kit.
- `geometry/plants/herb-kinds.js`: The flowers and weeds `geometry/plants/plant-herb.js` grows, each a row of numbers.
- `geometry/plants/leaf-atlas.js`: The leaf atlas of the plant kit's leaf cards (geometry/plants/leaf-cards.js): tiles of leaves drawn in code, each texel two bytes, the leaf's tone and its coverage, with mipmaps that keep each tile's share of covered texels.
- `geometry/plants/leaf-cards.js`: Leaf cards: the foliage of the plant kit's crowns.
- `geometry/plants/leaf-tiles.js`: What each tile of the leaf atlas shows (geometry/plants/leaf-atlas.js paints them): the leaves of a twig as numbers, each kind's own shape, size and way of sitting on its twig.
- `geometry/plants/marsh-kinds.js`: What `geometry/plants/plant-marsh.js` grows, each a row of numbers.
- `geometry/plants/montane-woods.js`: The trees of a cold mountain valley: great redwoods and silver birches, grown from their species' numbers.
- `geometry/plants/plant-creeper.js`: What climbs and what hangs, each by its own habit: ivy that creeps up a wall by its rootlets, forking as it goes, its leaves laid over one another like slates to face the light; a trailer that falls over an edge; what winds round a pole, always the same way; and a vine on its stake, an old bent trunk with this year's canes.
- `geometry/plants/plant-garden.js`: The plants of a planned town's gardens: the blossom that opens over a bush, and the list a builder on a worker gathers them in, by name and by place.
- `geometry/plants/plant-herb.js`: Flowers and weeds as whole plants: a rosette at the root, stalks that carry their leaves in the order of their kind, buds, open heads and spent ones.
- `geometry/plants/plant-marsh.js`: What grows in and beside water, each by its own habit: reed that carries its leaves up the culm under a drooping plume, reedmace with sword leaves about a brown cob, rushes that are all round stems, sedge arching out of its stool, lilies lying on the surface, and weed: living on the rocks between the tides, dead along the strand.
- `geometry/plants/plant-models.js`: Every plant that is stood one by one, by its name: shrubs and succulents, grass in tussocks, what grows by water and in the shade, creepers, vegetables, the flowers of a garden and the wild ones, each near, far and distant as `standPlants` (`rendering/plants/plant-stand.js`) asks for it.
  - `geometry/plants/plant-succulent.js`: Succulents grown from the root: joints of cactus each springing from the rim of another, rosettes of thick toothed leaves in their spiral with a flower mast, ribbed branches that curve up from a short trunk, and mats of small ribbed globes.
  - `geometry/plants/succulent-kinds.js`: The kinds of succulent `geometry/plants/plant-succulent.js` grows, each a row of numbers.
  - `geometry/plants/succulent-parts.js`: What a succulent is grown from: a thorn, a thick toothed leaf, a mast of flowers and a ribbed column.
- `geometry/plants/plant-palm.js`: A palm, near and far: a trunk clad in the feet of its old fronds, a head of arching fronds in leaflets, the dead ones hanging under it, and its fruit.
- `geometry/plants/plant-parts.js`: What every small plant is built of: blades, stalks, leaves, petals and wood, each a few triangles in the shape of the thing itself, written into one vertex layout that `rendering/plants/plant-material.js` draws.
- `geometry/plants/plant-roots.js`: Living tapering root and limb tubes with recursive branching along wandering 3D paths: smooth twist-free swept tubes that sink gently into ground surfaces and sprout thinner side roots along the parent's path.
- `geometry/plants/plant-set-out.js`: Places for plants a pace apart in the patch about the walker (`rendering/plants/plant-tuft-patch.js`): a fern, a cushion of moss, a length of tide wrack.
- `geometry/plants/plant-shade.js`: What grows in damp shade: ferns whose fronds stand in a shuttlecock about the root, bracken with one broad frond to a stem, moss in cushions, and fungi in troops.
- `geometry/plants/plant-shrub.js`: Shrubs grown from the root: stems that fork into boughs, boughs into twigs, and on the twigs leaves in their order, spines, buds and flowers, over a crown with gaps in it, dead wood among the living and litter or blown sand at the foot.
  - `geometry/plants/shrub-cords.js`: The crown of a shrub whose shoots are clothed in leaves or spines too small to be told apart, as heather's and gorse's are (`cords` in `geometry/plants/shrub-kinds.js`).
- `geometry/plants/plant-tints.js`: The colours every plant of the kit is made of: bark or stone mottled from place to place, foliage darker underneath and inside, and the drift of a stand's colour from grove to grove.
- `geometry/plants/plant-trees.js`: Trees of the plant kit, each returning `{ near, far }` parts for `partsGeometry`, with its foot at the origin: the broadleaf, conifer, burnt tree, thorn tree, park acacia and cedar.
  - `geometry/plants/avenue-trees.js`: The trees set out along roads, avenues and the belts beside them, as numbers `growTree` takes: the Lombardy poplar, the silver poplar, the lime, the horse chestnut, the wild plum and the upright juniper.
  - `geometry/plants/tree-kinds.js`: Street and park trees and the register of species and forms grown by name with `growKind`.
- `geometry/plants/plant-tuft.js`: What a sward is made of, a tuft to a cell: grass (leaves of several breadths and lengths standing up out of their crowns, last year's thatch lying at their feet, flowering stalks that a place raises or not), the bunch grass of dry land (wiry leaves in a few close crowns, bare soil between) and the litter of bare soil; and with them the tufts a sown field is made of (`geometry/plants/plant-crop.js`).
  - `geometry/plants/plant-crop.js`: What a sown field grows, a tuft to a cell: wheat and barley in ear, flax in flower and in seed, and the stubble the reapers leave.
- `geometry/plants/plant-vegetable.js`: What a kitchen garden grows, plant by plant, and a bed of any kind set out as people plant it.
- `geometry/plants/plant-ways.js`: The ways a builder plants with a list of plants (`createPlantList`, `geometry/plants/plant-garden.js`): a hedge along a line, ivy up a wall, a creeper hanging down one, a whole wall latticed with both, a bush in flower in a bed, a small tree.
- `geometry/plants/shade-kinds.js`: What `geometry/plants/plant-shade.js` grows, each a row of numbers.
- `geometry/plants/shore-reeds.js`: Beds of reeds in shallow, still water.
- `geometry/plants/shrub-kinds.js`: The kinds of shrub `geometry/plants/plant-shrub.js` grows, each a row of numbers.
- `geometry/plants/sward.js`: How a sward grows: from what the ground is like at a point (damp, dry, stony, trodden), how thick, tall and green the grass stands there.
- `geometry/plants/toppled-tree.js`: A tree the storm threw down: its root plate torn up and leaning back, a clod beside it and roots fanning and forking from its rim, the trunk lying from it to where its crown rests on the ground, the leader beyond, and the crown's limbs, those on the ground side broken short and the rest sprawled out and up, a tangle of weed caught in two.
- `geometry/plants/tree-deadwood.js`: What a wood keeps of its dead: a trunk blown down with its root plate torn up, and the stump of one felled or snapped.
- `geometry/plants/tree-grow.js`: Grows a whole tree of a species: its skeleton, wood and leaves, near and far from one form.
  - `geometry/plants/tree-crown.js`: The leaves of a grown tree: a spray on every twig that carries leaves, lit by what really hangs over it, so a crown has lobes, gaps and inner shade where its limbs left them.
  - `geometry/plants/tree-skeleton.js`: The skeleton of a grown tree: a stem that feeds towards points of light, forks where the light parts it, and thickens from its tips down by the pipe rule, so taper, forks and gaps are what growth leaves and never set by hand.
  - `geometry/plants/tree-whorls.js`: The skeleton of a tree with one leader: a stem to its very top, whorl after whorl of limbs a year apart, each limb a drooping bough with side shoots both ways, longest where it is oldest: spruces, firs, great redwoods.
- `geometry/plants/tree-species.js`: The kit's tree species as numbers: how each kind's bole, crown, shoots, wood and leaves grow (tree-grow.js).
- `geometry/plants/tussock-stand.js`: How bunch grass stands over open land: never one by one at even distances, but in patches with bare ground between, thick in the hollows where water lies longest and thin on the rises, several plants of unlike age and height about an old one, and a few stragglers beyond.

## Inner parts that several share

- `geometry/plants/tree-wood.js`: The wood of a grown tree: each limb one skin from its foot to its tip, so no joint shows, swollen where it leaves its parent, the bole flared into roots that run out and down under the ground.
