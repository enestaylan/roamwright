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

## A bed of reeds along a pond, a river or a quiet shore

`bankReeds` of `geometry/plants/shore-reeds.js` ([Groups and places](place.md)). Beds of reeds in shallow, still water.

```js
import { bankReeds } from 'roamwright/geometry/plants/shore-reeds.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const rows = bankReeds({ box: [-40, 40, 10, 24], ground: heightAt, wet: (x, z, y) => (y < 1.2 ? 0.8 : 0), random: mulberry32(4) });
```

**Gives back:** Clumps `[x, y, z, size, turn, shade]`, as `marshBeds` takes them. **Shown by:** [bilkent/estates/pond-deck.js](../../examples/bilkent/estates/pond-deck.js).

## A border of shrubs and flowering plants against the outside of a house

`gardenBorders` of `geometry/plants/garden-borders.js` ([Groups and places](place.md)). Shrubs and groups of flowers outside buildings, in planting beds that follow the walls.

```js
import { gardenBorders } from 'roamwright/geometry/plants/garden-borders.js';
const gardens = gardenBorders([{ outline: [[0,0],[21,0],[21,15],[0,15]] }], { isOpen: x => x < 20 });
```

**Gives back:** Each row is [x, z, size, turn, r, g, b]. **Shown by:** [bilkent/estates/gardens.js](../../examples/bilkent/estates/gardens.js).

## A clipped hedge along a path, a bush in flower or ivy up a wall

`hedgeAlong` of `geometry/plants/plant-ways.js` ([Parts](part.md)). The ways a builder plants with a list of plants (`createPlantList`, `geometry/plants/plant-garden.js`): a hedge along a line, ivy up a wall, a creeper hanging down one, a whole wall latticed with both, a bush in flower in a bed, a small tree. All the green about a house from rows of data is `plantOut` (`geometry/plants/house-green.js`). Worker-safe.

```js
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { hedgeAlong } from 'roamwright/geometry/plants/plant-ways.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const plant = createPlantList();
hedgeAlong(plant, [0, 0], [12, 0], { ground: groundAt, tall: 1.1 });
```

## A copse in a meadow, or the palms and scrub that ring a desert's water

`plantCopse` of `geometry/plants/plant-clumps.js` ([Groups and places](place.md)). Knots of plants set out together, as they grow: a copse of trees in open grass with scrub round its eaves, and the groves about a lake or a spring in a dry land. They say only what stands where; what draws it is the caller's (`rendering/plants/plant-cover.js`).

```js
import { plantCopse, waterGroves } from 'roamwright/geometry/plants/plant-clumps.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(5),
  plants = waterGroves({ x: 0, z: 0, rx: 60, rz: 40 }, { random });
plantCopse((kind, x, z, size) => plants.push([kind, x, z, size]), { x: 300, z: 0, random });
```

## A date palm with its fronds and fruit, near and far

`growPalm` of `geometry/plants/plant-palm.js` ([Wholes](whole.md)). A palm, near and far: a trunk clad in the feet of its old fronds, a head of arching fronds in leaflets, the dead ones hanging under it, and its fruit. Worker-safe: plain arithmetic.

```js
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { DATE_PALM_FORMS, growPalm } from 'roamwright/geometry/plants/plant-palm.js';

const { near, far } = growPalm(7, DATE_PALM_FORMS[2]); // an old one, tall and leaning
const palm = partsGeometry(near);
```

**Gives back:** Parts for `partsGeometry`.

## A fallen tree with its roots in the air, or a stump

`growFallen` of `geometry/plants/tree-deadwood.js` ([Wholes](whole.md)). What a wood keeps of its dead: a trunk blown down with its root plate torn up, and the stump of one felled or snapped. Each is grown as its living kind is (tree-grow.js), so it wears that kind's bark. Worker-safe.

```js
import { growFallen, growStump } from 'roamwright/geometry/plants/tree-deadwood.js';
import { OAK } from 'roamwright/geometry/plants/tree-species.js';

const { near } = growFallen(OAK, 5, { length: 8 });
const stump = growStump(OAK, 6);
```

**Gives back:** Parts for `partsGeometry`.

## A fence or a low railing grown over by ivy or Virginia creeper

`coverFence` of `geometry/plants/covered-fence.js` ([Parts](part.md)). A creeper that has grown over a fence: a green curtain from the ground to over the top rail on either side of it, thick here and thin there, following the land. It says where each patch hangs, as `createPlantBeds` takes it; the fence itself is whatever stands on the line (`buildMeshFence`, `buildIronFence`). Worker-safe.

```js
import { coverFence } from 'roamwright/geometry/plants/covered-fence.js';

const line = [[0, 0], [9, 0], [9, 4]],
  beds = coverFence({ line, high: 1.2, heightAt: () => 0 });
createPlantBeds({ material: createSmallPlants().shrubBatchMaterial }).standRows(scene, beds);
coverFence({ line, high: 1.8, heightAt: () => 0, plant: 'ivy', full: 0.5, sides: [1, 0] }); // half of it, on the left hand of the line only
```

**Gives back:** Beds for `createPlantBeds`, patches of `WALL_COVERS` by kind: each row `[x, y, z, size, turn, red, green, blue]`. **Shown by:** [bilkent/ee-forecourt.js](../../examples/bilkent/ee-forecourt.js).

## A garden wall whose plaster has fallen off in places

`gardenBoundary` of `geometry/plants/garden-boundary.js` ([Groups and places](place.md)). A lime-rendered garden wall in the house kit. The broken render and the exposed stone tile the same face: only the thickness of the missing plaster separates the two surfaces.

```js
import { gardenBoundary } from 'roamwright/geometry/plants/garden-boundary.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

gardenBoundary(kit, { length: 6, height: 2.2, drop: 0.4, plaster: [0.7, 0.66, 0.55], stone: [0.35, 0.3, 0.24], rng: mulberry32(3) });
```

## A kitchen garden: cabbages, onions, gourds and beans in rows

`vegetableGeometry` of `geometry/plants/plant-vegetable.js` ([Wholes](whole.md)). What a kitchen garden grows, plant by plant, and a bed of any kind set out as people plant it. A kind is a row of numbers (`VEGETABLES`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { VEGETABLES, bedGeometry, vegetableGeometry } from 'roamwright/geometry/plants/plant-vegetable.js';

const cabbage = vegetableGeometry(VEGETABLES.cabbage);
const bed = bedGeometry('onion', { detail: 1 });
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`.

**In `VEGETABLES`:** `cabbage`, `onion`, `gourd`.

## A place for each fern, cushion of moss or length of seaweed about the walker

`createSetOut` of `geometry/plants/plant-set-out.js` ([Groups and places](place.md)). Places for plants a pace apart in the patch about the walker (`rendering/plants/plant-tuft-patch.js`): a fern, a cushion of moss, a length of tide wrack. The patch's rings have cells of their own, so what stands by the cell changes from ring to ring, which grass can and a plant known by itself cannot; these places are the same in every ring, one to a cell of the coarsest. Worker-safe.

```js
import { createSetOut } from 'roamwright/geometry/plants/plant-set-out.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const inCell = createSetOut({ hash: createHash(3) }),
  spot = { x: 0, z: 0, own: 0, turn: 0 };
if (inCell(12, -4, 0.45, spot)) into.box(spot.x, groundAt(spot.x, spot.z), spot.z, 0.2, 0.1, 0.2, [0.1, 0.2, 0.05]);
```

**Gives back:** Whether a place lies in cell (ix, iz) of the ring whose cells are `cell` metres wide; if so where, a number of its own, 0 to 1, and a turn go into `out`.

## A plant by its name, with its lighter versions for afar

`plantModels` of `geometry/plants/plant-models.js` ([Wholes](whole.md)). Every plant that is stood one by one, by its name: shrubs and succulents, grass in tussocks, what grows by water and in the shade, creepers and what covers a wall, vegetables, the flowers of a garden and the wild ones, each near, far and distant as `standPlants` (`rendering/plants/plant-stand.js`) asks for it. Worker-safe.

```js
import { plantModels } from 'roamwright/geometry/plants/plant-models.js';

const { near, far, distant } = plantModels('reed');
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`; one too low to be made out far off has no `distant` of its own.

**Made of:**

- `geometry/plants/plant-succulent.js`: Succulents grown from the root: joints of cactus each springing from the rim of another, rosettes of thick toothed leaves in their spiral with a flower mast, ribbed branches that curve up from a short trunk, and mats of small ribbed globes.
- `geometry/plants/succulent-kinds.js`: The kinds of succulent `geometry/plants/plant-succulent.js` grows, each a row of numbers.
- `geometry/plants/succulent-parts.js`: What a succulent is grown from: a thorn, a thick toothed leaf, a mast of flowers and a ribbed column.

## A planted bed: a garden's shrubs and flowers, a border behind a hedge, growth round the rim of anything

`plantBed` of `geometry/plants/planted-bed.js` ([Groups and places](place.md)). What grows in a planted bed of any outline: which plant stands where, in as many layers as its gardener set. A layer fills the bed or a belt of it by its distance from the edge, closed or in clumps, or follows the edge as a row; nothing is planted where something stands. It says only what stands where, as `createPlantBeds` takes it (its `standRows`, `rendering/plants/plant-beds.js`). Worker-safe.

```js
import { PLANTINGS, climbingRows, plantBed, plantBeds } from 'roamwright/geometry/plants/planted-bed.js';

const outline = [[0, 0], [8, 0], [8, 5], [0, 5]],
  beds = plantBed(outline, { layers: PLANTINGS.garden, heightAt: () => 0, keepOff: [{ x: 4, z: 2, radius: 0.6 }] });
plantBeds([{ points: outline, layers: PLANTINGS.garden }], { seed: 5 }); // batch all layers with the same plants
climbingRows([[2, 5, 3]], { yaw: 0 }); // ivy three metres up the wall
plantBed(outline, { layers: PLANTINGS.border }); // flowers behind a clipped edge
plantBed(outline, { layers: [{ names: ['reed', 'rush'], every: 0.4, to: 1.2 }] }); // reeds round a pond's rim
```

**Gives back:** One for each layer: its plants, `[x, y, z, size, turn, shade]`, `shade` a linear colour where the layer has a `leaf`. **Shown by:** [bilkent/green/planting.js](../../examples/bilkent/green/planting.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

**In `PLANTINGS`:** `garden`, `border`, `rough`.

## A small plant of my own, made of blades, stalks and leaves

`createPlantShape` of `geometry/plants/plant-parts.js` ([Matter and motion](matter.md)). What every small plant is built of: blades, stalks, leaves, petals and wood, each a few triangles in the shape of the thing itself, written into one vertex layout that `rendering/plants/plant-material.js` draws. Leaves are never pictures on cards, so a plant has an outline at any distance, casts a leaf's shadow and does not shimmer. Worker-safe.

```js
import { createPlantShape } from 'roamwright/geometry/plants/plant-parts.js';

const plant = createPlantShape();
plant.stalk([[0, 0, 0], [0.02, 0.3, 0], [0.06, 0.55, 0]], [0.012, 0.01, 0.004], { colour: [0.08, 0.16, 0.04] });
const shape = plant.geometry(0.55); // by the height of its tallest
```

**Gives back:** `vertex`, `triangle`, `blade`, `stalk`, `leaf`, `lobedLeaf`, `tube` and `floret` write parts; `newPart()` gives the next part's number; `triangles()` counts; `geometry(tall)` makes the `BufferGeometry`, lighting each vertex that was given no light of its own by its height against `tall` (the plant's own height unless given).

## A small plant or shape of my own put together once and copied many times

`addShape` of `geometry/plants/foliage.js` ([Matter and motion](matter.md)). Plants as plain arrays: stems, sprays of leaves and other shapes gathered into one model that is then copied many times.

```js
import * as THREE from 'three';
import { addShape, partsGeometry, shapeParts } from 'roamwright/geometry/plants/foliage.js';

const parts = shapeParts();
addShape(parts, new THREE.ConeGeometry(0.1, 0.6, 5), new THREE.Matrix4(), (x, y, z, out) => out.splice(0, 3, 0.1, 0.2, 0.05), 1);
const shape = partsGeometry(parts);
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [from-map-town.js](../../examples/from-map-town.js).

## A thorn bush, a hedge or a bramble

`shrubGeometry` of `geometry/plants/plant-shrub.js` ([Wholes](whole.md)). Shrubs grown from the root: stems that fork into boughs, boughs into twigs, and on the twigs leaves in their order, spines, buds and flowers, over a crown with gaps in it, dead wood among the living and litter or blown sand at the foot. A kind is a row of numbers (`geometry/plants/shrub-kinds.js`), so a world adds its own. Far off the same crown stands in fewer, larger leaves on its boughs. Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { shrubGeometry } from 'roamwright/geometry/plants/plant-shrub.js';
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';

const bush = shrubGeometry(SHRUBS.thorn, { seed: 7 });
const far = shrubGeometry(SHRUBS.thorn, { seed: 7, far: true });
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`, its root at the origin.

**Made of:**

- `geometry/plants/shrub-cords.js`: The crown of a shrub whose shoots are clothed in leaves or spines too small to be told apart, as heather's and gorse's are (`cords` in `geometry/plants/shrub-kinds.js`).

## A town's garden plants gathered in one list and drawn together

`createPlantList` of `geometry/plants/plant-garden.js` ([Wholes](whole.md)). The plants of a planned town's gardens: the blossom that opens over a bush, and the list a builder on a worker gathers them in, by name and by place. They are grown by the growers every plant is (`geometry/plants/plant-models.js`) and stood by `rendering/plants/plant-beds.js`. Worker-safe.

```js
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { bedPlant } from 'roamwright/geometry/plants/plant-ways.js';

const plant = createPlantList();
bedPlant(plant, [2, 0, 3], { leaf: [1, 1, 1], flower: [0.8, 0.3, 0.4], wide: 0.9, tall: 0.7 });
const orders = plant.orders(); // what stands where, for the page to draw
```

**Gives back:** `name`: one of `PLANT_NAMES` (`geometry/plants/plant-models.js`). No order at all where nothing was planted.

## A tree of a species of my own, grown from its numbers

`growTree` of `geometry/plants/tree-grow.js` ([Wholes](whole.md)). Grows a whole tree of a species: its skeleton, wood and leaves, near and far from one form. Worker-safe.

```js
import { growTree } from 'roamwright/geometry/plants/tree-grow.js';
import { OAK } from 'roamwright/geometry/plants/tree-species.js';

const { near, far } = growTree({ ...OAK, bole: { ...OAK.bole, height: 3.4 } }, 11);
```

**Gives back:** The forms' parts, and what they were made from, for tests.

**Made of:**

- `geometry/plants/tree-crown.js`: The leaves of a grown tree: a spray on every twig that carries leaves, lit by what really hangs over it, so a crown has lobes, gaps and inner shade where its limbs left them.
- `geometry/plants/tree-skeleton.js`: The skeleton of a grown tree: a stem that feeds towards points of light, forks where the light parts it, and thickens from its tips down by the pipe rule, so taper, forks and gaps are what growth leaves and never set by hand.
- `geometry/plants/tree-whorls.js`: The skeleton of a tree with one leader: a stem to its very top, whorl after whorl of limbs a year apart, each limb a drooping bough with side shoots both ways, longest where it is oldest: spruces, firs, great redwoods.

## A tree the storm threw down, with its root plate torn up

`toppledTree` of `geometry/plants/toppled-tree.js` ([Wholes](whole.md)). A tree the storm threw down: its root plate torn up and leaning back, a clod beside it and roots fanning and forking from its rim, the trunk lying from it to where its crown rests on the ground, the leader beyond, and the crown's limbs, those on the ground side broken short and the rest sprawled out and up, a tangle of weed caught in two. Built into a town pass (`rock`, `wood`, its ground `Y(u, v)` and `solid`) in its frame (`u` across, `v` along, placed at (u, y, -v)). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { toppledTree } from 'roamwright/geometry/plants/toppled-tree.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const kit = { rock: into, wood: into, Y: groundAt, solid() {} };
toppledTree(kit, mulberry32(4), createUnitShapes(), { u: 4, v: 9, fall: 0.8 });
```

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

## A wall wholly under ivy or Virginia creeper, up to its eaves

`wallCoverGeometry` of `geometry/plants/plant-wall-cover.js` ([Wholes](whole.md)). What covers a whole wall: ivy or creeper as patches a stride broad, which lie over one another as slates do, thick in its middle, thin at its rim, and of bare stems where it has died back. A thick patch hides its wall behind a dark inside; over that hang sprays of leaves, and close by single leaves and young shoots. A kind is a row of numbers (`geometry/plants/wall-cover-kinds.js`). Which patch stands where on the walls of a house, clear of its windows, is said by `coverFronts` (`geometry/premises/covered-fronts.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { wallCoverGeometry } from 'roamwright/geometry/plants/plant-wall-cover.js';
import { WALL_COVERS } from 'roamwright/geometry/plants/wall-cover-kinds.js';

const patch = wallCoverGeometry(WALL_COVERS.ivyThick); // on the plane z = 0, seen from +z, about the origin
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`; null where nothing of it is to be seen so far off.

## A wood, a grove, a planted slope or undergrowth within an outline

`standWoods` of `geometry/plants/wood-stands.js` ([Parts](part.md)). The trees and shrubs of woods that are given by their outlines: which kinds mix in what shares, how close they stand, by chance or in the rows they were planted in. Kinds keep together in small groups, as they do where they have sown themselves, and no two stems are too near each other, also where two stands overlap. Worker-safe.

```js
import { standWoods, terraceTrees } from 'roamwright/geometry/plants/wood-stands.js';

const hill = [[0, 0], [60, 0], [60, 40], [0, 40]],
  plants = standWoods(
    [
      { points: hill, kinds: { blackPine: 4, ash: 1 }, apart: 5, ageSpan: 24, size: [0.8, 1.2] },
      { points: hill, kinds: { bush: 1 }, apart: 2.4, size: [0.5, 1], kept: 0.4 }, // its undergrowth, between the stems of what is told before it
    ],
    { isOpen: (x, z) => x > 6, seed: 3 },
  );
plants[0]; // { kind: 'blackPine', x, z, size, stand: 0 }
terraceTrees([{ x: 1, z: 0 }], { rise: () => 1, heightAt: x => x / 4 }); // a tree on the nearest metre contour
```

**Gives back:** Each plant; `stand` is the number of its row. **Shown by:** [bilkent/estates/wood.js](../../examples/bilkent/estates/wood.js), [bilkent/mosque/way.js](../../examples/bilkent/mosque/way.js).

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

## An oak, a spruce, an olive, a cedar, an acacia or a burnt tree of the engine's; trees and shrubs of streets, parks and woods grown by species

`growKind` of `geometry/plants/plant-trees.js` ([Wholes](whole.md)). Trees of the plant kit, each returning `{ near, far }` parts for `partsGeometry`, with its foot at the origin: the broadleaf, conifer, burnt tree, thorn tree, park acacia and cedar. Worker-safe.

```js
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { createTrees, growKind } from 'roamwright/geometry/plants/plant-trees.js';

const { broadleaf } = createTrees({ seed: 3 });
const { near, far } = broadleaf(1);
const tree = partsGeometry(near);
growKind('whitePoplar', { form: 1, seed: 8 }); // an older tree with a broader crown
growKind('creepingJuniper'); // a shrub about a metre high
```

**Gives back:** Parts for `partsGeometry`, its foot at the origin, y up. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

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

## Bunch grass of dry open land, in patches with bare ground between

`gatherTussocks` of `geometry/plants/tussock-stand.js` ([Groups and places](place.md)). How bunch grass stands over open land: never one by one at even distances, but in patches with bare ground between, thick in the hollows where water lies longest and thin on the rises, several plants of unlike age and height about an old one, and a few stragglers beyond. Worker-safe.

```js
import * as THREE from 'three';
import { instanceArrays } from 'roamwright/geometry/builder/instances.js';
import { gatherTussocks } from 'roamwright/geometry/plants/tussock-stand.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const strewn = instanceArrays(200);
for (let i = 0; i < 200; i++) strewn.matrices.set(new THREE.Matrix4().makeTranslation(i % 20, 0, i / 20).elements, i * 16);
const { matrices } = gatherTussocks(strewn, { noise: createNoise(3).vnoise, ground: groundAt });
```

**Gives back:** Those that stand, the young beside the old.

## Ferns, bracken, moss and fungi under trees, each where it grows

`SHADE_DRIFTS` of `geometry/plants/shade-kinds.js` ([Wholes](whole.md)). What `geometry/plants/plant-shade.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { createDrifts } from 'roamwright/geometry/plants/plant-herb.js';
import { SHADE_DRIFTS } from 'roamwright/geometry/plants/shade-kinds.js';

const { pick } = createDrifts({ drifts: SHADE_DRIFTS });
const kind = pick(null, 12, 40, 0.3); // what grows there, or null
```

**In `SHADE_DRIFTS`:** `shieldFern`, `bracken`, `moss`, `brownCap`, `paleCap`.

## Ferns, moss and mushrooms under trees

`shadeGeometry` of `geometry/plants/plant-shade.js` ([Wholes](whole.md)). What grows in damp shade: ferns whose fronds stand in a shuttlecock about the root, bracken with one broad frond to a stem, moss in cushions, and fungi in troops. A kind is a row of numbers (`geometry/plants/shade-kinds.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { shadeGeometry } from 'roamwright/geometry/plants/plant-shade.js';
import { SHADE_PLANTS } from 'roamwright/geometry/plants/shade-kinds.js';

const fern = shadeGeometry(SHADE_PLANTS.shieldFern);
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`; null where a kind is too low to be made out so far off (`seenTo`).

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

## Grass that stands thick where it is damp, thin on stones and worn on a path

`createSward` of `geometry/plants/sward.js` ([Groups and places](place.md)). How a sward grows: from what the ground is like at a point (damp, dry, stony, trodden), how thick, tall and green the grass stands there. Grass is never even: it grows in tussocks a pace across and in stands some tens of paces across, rank where water lies, short and strawy where the soil is thin, and it gives out in patches where it is dry or walked on. Worker-safe, and nothing is allocated for a sample.

```js
import { createSward } from 'roamwright/geometry/plants/sward.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const growsAt = createSward({ vnoise: createNoise(3).vnoise }),
  grown = {};
const isThere = growsAt(4, 9, 0.3, { damp: 0.6, wear: 0.1 }, grown); // and in `grown` how tall and how green
```

**Gives back:** Whether a tuft of grass or a scatter of litter (`out.plant`) lies at (x, z), `pick` being its own random number in [0, 1); soil's shares run from 0 to 1. It writes into `out`: `high`, metres; `r`, `g`, `b`, what to multiply the ground's linear colour by; `dry`, the share of the leaves dead and strawy; `stalks`, the share of the flowering stalks that stand. Of litter it tells nothing more: it is as large as it is, and of the ground's own colour. **Shown by:** [from-map-meadow.js](../../examples/from-map-meadow.js).

## Great redwoods and silver birches of a cold mountain valley

`montaneTree` of `geometry/plants/montane-woods.js` ([Wholes](whole.md)). The trees of a cold mountain valley: great redwoods and silver birches, grown from their species' numbers. Worker-safe.

```js
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { montaneTree } from 'roamwright/geometry/plants/montane-woods.js';

const { near, far } = montaneTree('redwood', 2);
const tree = partsGeometry(near);
```

**Gives back:** Parts for instancing or impostor capture.

## Hedges and shrubs round a house from rows of data

`plantOut` of `geometry/plants/house-green.js` ([Groups and places](place.md)). All the green about a house from rows of data: hedges along lines, thujas, bushes and clipped shrubs one by one, with what of them stands in one's way. Worker-safe.

```js
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { plantOut } from 'roamwright/geometry/plants/house-green.js';

const list = createPlantList();
const solids = plantOut(list, [
  { hedge: [[0, 0], [8, 0], [9, 5]], wide: 0.8, tall: 1.7, leaf: 0x38492a },
  { shrub: 'thuja', leaf: 0x5a6a35, places: [[-2, 1, 1.1, 2.6]] },
]);
solids.length; // three: the two lengths of the hedge and the thuja
```

**Gives back:** What stands in the way of whoever walks there, for `addHouses`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## How an oak or a cedar grows, in numbers, to make another tree from

`CEDAR` of `geometry/plants/tree-species.js` ([Wholes](whole.md)). The kit's tree species as numbers: how each kind's bole, crown, shoots, wood and leaves grow (tree-grow.js). A caller may pass its own. Metres throughout. Where a number was measured its source stands beside it; the others are estimates from photographs of standing trees. Worker-safe.

```js
import { growTree } from 'roamwright/geometry/plants/tree-grow.js';
import { CEDAR } from 'roamwright/geometry/plants/tree-species.js';

const { near } = growTree({ ...CEDAR, bole: { ...CEDAR.bole, height: 6 } }, 5); // a lower cedar
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js).

**In `CEDAR`:** `bole`, `crown`, `shoots`, `wood`, `leaf`, `far`.

## How large a tuft of grass is before it is scaled

`TUFT_SHAPE` of `geometry/plants/plant-tuft.js` ([Parts](part.md)). What a sward is made of, a tuft to a cell: grass (leaves of several breadths and lengths standing up out of their crowns, last year's thatch lying at their feet, flowering stalks that a place raises or not), the bunch grass of dry land (wiry leaves in a few close crowns, bare soil between) and the litter of bare soil; and with them the tufts a sown field is made of (`geometry/plants/plant-crop.js`). Drawn by `rendering/plants/plant-material.js`, planted by `rendering/plants/plant-tuft-patch.js`. Worker-safe.

```js
import { TUFT_SHAPE } from 'roamwright/geometry/plants/plant-tuft.js';

const across = TUFT_SHAPE.spread * 2 * 0.4; // metres, of one stood at 0.4 of its size
```

**Shown by:** [from-map-meadow.js](../../examples/from-map-meadow.js).

**In `TUFT_SHAPE`:** `spread`, `tallest`.

**Made of:**

- `geometry/plants/plant-crop.js`: What a sown field grows, a tuft to a cell: wheat and barley in ear, flax in flower and in seed, and the stubble the reapers leave.

## Ivy or Virginia creeper thick over a wall, thin at its rim, or bare stems on one

`WALL_COVERS` of `geometry/plants/wall-cover-kinds.js` ([Wholes](whole.md)). What `geometry/plants/plant-wall-cover.js` grows over a wall, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { WALL_COVERS } from 'roamwright/geometry/plants/wall-cover-kinds.js';

const { leaf } = WALL_COVERS.ivyThick; // [length, half its breadth], metres
```

**In `WALL_COVERS`:** `ivyThick`, `ivyThin`, `creeperThick`, `creeperThin`, `bareStems`.

## Ivy up a wall, or flowers that hang from a balcony

`creeperGeometry` of `geometry/plants/plant-creeper.js` ([Wholes](whole.md)). What climbs and what hangs, each by its own habit: ivy that creeps up a wall by its rootlets, forking as it goes, its leaves laid over one another like slates to face the light; a trailer that falls over an edge; what winds round a pole, always the same way; and a vine on its stake, an old bent trunk with this year's canes. A kind is a row of numbers (`geometry/plants/creeper-kinds.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { CREEPERS } from 'roamwright/geometry/plants/creeper-kinds.js';
import { creeperGeometry } from 'roamwright/geometry/plants/plant-creeper.js';

const ivy = creeperGeometry(CREEPERS.ivy);
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`.

## Ivy, bindweed or beans, or a climbing plant of my own

`CREEPERS` of `geometry/plants/creeper-kinds.js` ([Wholes](whole.md)). What `geometry/plants/plant-creeper.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { CREEPERS } from 'roamwright/geometry/plants/creeper-kinds.js';

const kinds = Object.keys(CREEPERS);
```

**In `CREEPERS`:** `ivy`, `trailer`, `hangingIvy`, `bindweed`, `bean`, `grapevine`.

## Leaves and bark painted on a worker

`plantPixels` of `geometry/plants/plant-pixels.js` ([Matter and motion](matter.md)). The pixels of the plant textures (rendering/materials/plant-textures.js) as work for a worker. Worker-safe: plain arithmetic.

```js
import { plantPixels } from 'roamwright/geometry/plants/plant-pixels.js';

const jobs = { 'plant texture': plantPixels }; // for `attachWorker`, asked for by `paintPlantTexturesBy`
plantPixels(0); // the pixels of the first bark
```

## Leaves for a tree's twigs without an image file

`leafCardAtlas` of `geometry/plants/leaf-atlas.js` ([Matter and motion](matter.md)). The leaf atlas of the plant kit's leaf cards (geometry/plants/leaf-cards.js): tiles of leaves drawn in code, each texel two bytes, the leaf's tone and its coverage, with mipmaps that keep each tile's share of covered texels. Worker-safe: plain arithmetic, no DOM or WebGL.

```js
import { leafCardAtlas } from 'roamwright/geometry/plants/leaf-atlas.js';

const { levels } = leafCardAtlas(256); // and its smaller copies
```

**Gives back:** `size`, `levels`.

## Leaves or fine twigs on the ends of a bare tree's boughs

`addTipSprays` of `geometry/plants/leaf-cards.js` ([Matter and motion](matter.md)). Leaf cards: the foliage of the plant kit's crowns. A clump of leaves is many small square cards, each showing a spray of leaves cut out of a generated leaf atlas, set through the clump's volume, thicker at its shell and in its lobes, hanging at its lower rim, with sky between them. Every card faces both ways and shades as the whole crown does, so a crown reads as one soft mass of leaves and never as faceted lumps. Worker-safe: plain arithmetic, no DOM or WebGL.

```js
import * as THREE from 'three';
import { shapeParts } from 'roamwright/geometry/plants/foliage.js';
import { addTipSprays } from 'roamwright/geometry/plants/leaf-cards.js';

const parts = shapeParts(),
  tips = [{ at: new THREE.Matrix4().makeTranslation(1, 4, 0) }, { at: new THREE.Matrix4().makeTranslation(-1, 4.5, 1) }];
addTipSprays(parts, { tips }, (x, y, z, out) => out.splice(0, 3, 0.1, 0.17, 0.05), { wide: 1.4 });
```

**Gives back:** The cards written.

## Many leaves on a plant of my own for a few faces

`laySpray` of `geometry/plants/leaf-spray.js` ([Matter and motion](matter.md)). A spray of leaves as one flat patch of two triangles, out of which the shader of the small plants cuts its leaves (`MASS_PART` of `geometry/plants/plant-parts.js`): how a crown, and what covers a wall, bear thousands of leaves for the price of a few faces. Worker-safe.

```js
import { laySpray } from 'roamwright/geometry/plants/leaf-spray.js';
import { createPlantShape } from 'roamwright/geometry/plants/plant-parts.js';

const shape = createPlantShape();
laySpray(shape, { at: [0, 1, 0], across: [1, 0, 0], over: [0, 1, 0], radius: 3, leafLong: 0.1, number: 1, outward: [0, 0, 1], colour: [0.05, 0.12, 0.03], light: 0.6 });
```

## Poppies, daisies, thistles and other wild flowers, or one of my own

`HERBS` of `geometry/plants/herb-kinds.js` ([Wholes](whole.md)). The flowers, weeds and young shoots `geometry/plants/plant-herb.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { HERBS } from 'roamwright/geometry/plants/herb-kinds.js';
import { herbGeometry } from 'roamwright/geometry/plants/plant-herb.js';

const young = { ...HERBS.ailanthusShoot, stalks: 2 };
const shoot = herbGeometry(young, { seed: 7 });
```

**In `HERBS`:** `poppy`, `cornflower`, `daisy`, `buttercup`, `yarrow`, `tansy`, `clover`, `dandelion`, `plantain`, `thistle`, `nettle`, `asphodel`, `rockDaisy`, `everlasting`, `seaLavender`, `anemone`, `globeThistle`, `foxglove`, `willowherb`, `harebell`, `cowParsley`, `cottonGrass`, `lavender`, `ailanthusShoot`, `petunia`, `pinkPetunia`, `whitePetunia`.

## Reeds at the edge of a pond

`marshGeometry` of `geometry/plants/plant-marsh.js` ([Wholes](whole.md)). What grows in and beside water, each by its own habit: reed that carries its leaves up the culm under a drooping plume, reedmace with sword leaves about a brown cob, rushes that are all round stems, sedge arching out of its stool, lilies lying on the surface, and weed: living on the rocks between the tides, dead along the strand. A kind is a row of numbers (`geometry/plants/marsh-kinds.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { MARSH_PLANTS } from 'roamwright/geometry/plants/marsh-kinds.js';
import { marshGeometry } from 'roamwright/geometry/plants/plant-marsh.js';

const reeds = marshGeometry(MARSH_PLANTS.reed, { seed: 4 });
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`.

## Reeds, rushes, water lilies or a water plant of my own

`MARSH_PLANTS` of `geometry/plants/marsh-kinds.js` ([Wholes](whole.md)). What `geometry/plants/plant-marsh.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { MARSH_PLANTS } from 'roamwright/geometry/plants/marsh-kinds.js';

const kinds = Object.keys(MARSH_PLANTS);
```

**In `MARSH_PLANTS`:** `reed`, `reedmace`, `rush`, `sedge`, `lily`, `rockweed`, `strandline`.

## Roots that run over the ground from the foot of a tree

`growRootBranch` of `geometry/plants/plant-roots.js` ([Parts](part.md)). Living tapering root and limb tubes with recursive branching along wandering 3D paths: smooth twist-free swept tubes that sink gently into ground surfaces and sprout thinner side roots along the parent's path. Pure geometry assembly into a `GB` builder; worker-safe.

```js
import { growRootBranch } from 'roamwright/geometry/plants/plant-roots.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

growRootBranch(into, mulberry32(4), [0.4, 0.1, 0], { direction: [1, 0, 0.2], length: 3, radius: 0.14, color: [0.16, 0.11, 0.07], branches: 2, ground: groundAt });
```

**Gives back:** Main stem path points.

## Rows of trees, a belt of wood, a hedge tree pits in paving or a rough verge along a road, a drive or a path

`plantWays` of `geometry/plants/planted-ways.js` ([Groups and places](place.md)). What a road or a walk is planted with, set out by rule: rows of trees at a gardener's distance, deep belts of many kinds behind them, hedges, shrubs and unmown grass along the kerb. A row keeps to one kind for as long as it was planted at one time (`run`), a gap stands where a tree died, and no two trunks come nearer than either needs. It says only what stands where: `standPlaceTrees` (`rendering/plants/place-trees.js`) stands the trees, `createPlantBeds` (`rendering/plants/plant-beds.js`) the rest. Worker-safe.

```js
import { plantGroves, plantTreePits, plantWays } from 'roamwright/geometry/plants/planted-ways.js';

const plants = plantWays({
  ways: [{ line: [[0, 0], [160, 0]], width: 7, plants: [
    { kinds: ['lime', 'ash'], every: 6, run: 60, back: 3.4 }, // a row on either side
    { kinds: ['blackPine', 'cedar', 'poplar'], every: 5, back: 9, deep: 14, side: 1, loose: 0.8 }, // a belt behind it
    { kinds: ['clipped'], every: 1, back: 2.2, side: -1, isHedge: true, needs: 0.4 },
  ] }],
  seed: 5,
});
const wood = plantGroves({ plots: [{ points: [[0, 0], [20, 0], [20, 30], [0, 30]], kinds: ['lime', 'ash'], apart: 4 }] });
const pits = plantTreePits({ ash: [[3, 4, 0.6], [9, 4, 1]] }, size => size > 0.8 ? 0.6 : 0.4);
plants[0]; // { x, z, kind: 'lime', size, turn }
```

**Gives back:** `turn` about the vertical, for a hedge that of the way. **Shown by:** [bilkent/center/median.js](../../examples/bilkent/center/median.js), [bilkent/green/planting.js](../../examples/bilkent/green/planting.js).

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

## Shrubs beside a bench that leave room for whoever sits there

`plantsOfBed` of `geometry/plants/bed-rows.js` ([Wholes](whole.md)). Beds of shrubs as rows of numbers, the way a worker sends them and `createPlantBeds` stands them (eight a plant: x, y, z, size, turn and three of shade): read plant by plant for whoever has to go round them, and cut back beside a bench as a gardener does, so that nobody sits in the leaves.

```js
import { cutBySeats, plantsOfBed } from 'roamwright/geometry/plants/bed-rows.js';

const bed = { names: ['thicket'], rows: Float32Array.of(1.2, 0, 0, 1.6, 0, 1, 1, 1) };
const kept = cutBySeats(bed, [{ x: 0, z: 0 }]);
plantsOfBed(kept); // [{ name: 'thicket', x: 1.2, z: 0, size: 0.33, turn: 0 }]
```

**Gives back:** Its plants, for instance for `blocksOfPlants`. **Shown by:** [bilkent/standing.js](../../examples/bilkent/standing.js).

## Standing crops on fields: young, ripe, cut or gone over

`DEFAULT_CROP_STANDS` of `geometry/plants/farm-crops.js` ([Wholes](whole.md)). How the crops of watered fields stand: which grid they are drawn on near the eye, and the look of each.

```js
import { DEFAULT_CROP_STANDS } from 'roamwright/geometry/plants/farm-crops.js';

const stands = { ...DEFAULT_CROP_STANDS, ripe: DEFAULT_CROP_STANDS.ripe.filter(({ plant }) => plant === 'barley') }; // no corn grows here
```

**In `DEFAULT_CROP_STANDS`:** `crop`, `ripe`, `cut`, `old`, `garden`, `grove`, `verge`, `bund`.

## The bark of an oak, a birch, a pine or a palm on a trunk of my own

`BARKS` of `geometry/plants/bark-atlas.js` ([Matter and motion](matter.md)). The barks of the plant kit's trees (geometry/plants/tree-wood.js): for each kind a square of bark that repeats every way, two bytes a texel, its relief and its tone, drawn in code. Worker-safe: plain arithmetic, no DOM or WebGL.

```js
import { BARKS } from 'roamwright/geometry/plants/bark-atlas.js';
import { OAK } from 'roamwright/geometry/plants/tree-species.js';

const species = { ...OAK, wood: { ...OAK.wood, bark: BARKS.papery } }; // an oak in a birch's bark
```

**In `BARKS`:** `furrowed`, `scaled`, `ridged`, `palm`, `fibrous`, `papery`, `charred`, `bare`.

## The colours of bark and leaves, mottled as in life, for a tree of my own

`createPlantTints` of `geometry/plants/plant-tints.js` ([Matter and motion](matter.md)). The colours every plant of the kit is made of: bark or stone mottled from place to place, foliage darker underneath and inside, and the drift of a stand's colour from grove to grove. A crown's leaves are cards (leaf-cards.js). Worker-safe.

```js
import { createPlantTints } from 'roamwright/geometry/plants/plant-tints.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { barkTint, crownTint } = createPlantTints({ vnoise: createNoise(3).vnoise, hash: createHash(3) });
const bark = barkTint(0x5a4634), // each takes a point and writes its colour
  leaves = crownTint(0x4d6a2c);
```

**Gives back:** `barkTint(hex)` and `crownTint(hex)`: a tint `(x, y, z, out)` writing a linear [r, g, b] for a vertex of a shape, the colour sRGB hex; `standColourDrift(x, z, brightnessShare, out, chromaStrength = 1)`: the warm and cool drift of a stand at world point (x, z) in metres and a tree's brightness (0..1 to 0.82..1.16), written into `out` as an [r, g, b] multiplier. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## The kinds of tree in a park, a campus or a garden, each told from the others

`treeForms` of `geometry/plants/park-tree-kinds.js` ([Wholes](whole.md)). The trees of a park, a campus or a garden by name: plane, linden, maple, crimson maple, ash, birch, white poplar, willow, purple plum, blue spruce, black pine, a blue cedar and a green one, maple and ash as they grow in a close row (`rowMaple`, `rowAsh`), and two bushes, spreading juniper and privet, each with its own habit, bark and green. They are told as the trees of a street are, so that the same work grows them on a page or on its workers (`growStreetTrees`, `orderStreetTrees`).

```js
import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { growStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';

const { forms, pick } = treeForms();
const form = forms[Math.floor(pick('linden', 0.6) * forms.length)]; // name and index within the kind
const { linden } = growStreetTrees(['linden'], { kinds: PARK_TREES, seed: 7 });
const { near, far } = linden[form.index]; // for `geometryOfParts`
```

**Gives back:** `forms` in drawing order and `pick(name, share)` for the fifth number of a tree, given a share from 0 up to 1. **Shown by:** [bilkent/planting-places.js](../../examples/bilkent/planting-places.js), [bilkent/planting.js](../../examples/bilkent/planting.js).

**In `PARK_TREES`:** `plane`, `linden`, `maple`, `crimson`, `ash`, `rowMaple`, `rowAsh`, `birch`, `youngBirch`, `poplar`, `plum`, `blueSpruce`, `blackPine`, `cedar`, `juniper`, `privet`, `willow`, `greenCedar`.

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

## The names of street and park trees and the forms of each

`TREE_KINDS` of `geometry/plants/tree-kinds.js` ([Wholes](whole.md)). Street and park trees and the register of species and forms grown by name with `growKind`. Each stream keeps the same seed independent of which other kinds a world grows.

```js
import { TREE_KINDS } from 'roamwright/geometry/plants/tree-kinds.js';

const forms = TREE_KINDS.blueSpruce.forms.length; // how many forms to choose among in growKind('blueSpruce', { form })
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

**In `TREE_KINDS`:** `youngPoplar`, `whitePoplar`, `creepingJuniper`, `maple`, `ash`, `blackPine`, `blueSpruce`, `oak`, `spruce`, `cedar`, `pine`, `willow`, `cypress`, `birch`, `poplar`, `silverPoplar`, `lime`, `chestnut`, `plum`, `juniper`, `plane`, `locust`, `heaven`.

**Made of:**

- `geometry/plants/avenue-trees.js`: The trees set out along roads, avenues and the belts beside them, as numbers `growTree` takes: the Lombardy poplar, the silver poplar, the lime, the horse chestnut, the wild plum and the upright juniper.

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

## The woods and planted slopes round a place, out to the horizon

`planFarWoods` of `geometry/plants/far-woods.js` ([Groups and places](place.md)). The trees of a wide land seen from its middle: close together where one makes out each of them, and farther off one crown for ever more trees, so that a wood is a wood at a hundred metres as at eight thousand. Woods stand where the land's cover has them; on open slopes young trees stand in rows, as they were planted, in patches. Worker-safe.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';

const planted = { ages: [1.6, 6.5], broken: 0.3 };
const [trees] = planFarWoods({ kindAt: x => (x > 900 ? 'wood' : null), heightAt: x => 0.12 * x, from: 400, to: 6000, planted });
trees.places; // x, y, z and the breadth of each crown
```

**Gives back:** File by file, for each tree x, y, z and the breadth of its crown, metres; and its height as a share of 24 m, its shade and its turn, 0 to 255 each, and 0 for a conifer or 255 for a tree with leaves. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## Trees blown down, with the boughs of those that stand

`laidCrown` of `geometry/plants/laid-crown.js` ([Matter and motion](matter.md)). Where the crown of a standing tree lies once the tree has fallen: the same boughs, laid along the slope from its foot, crushed flat under their own weight and rolled any way. So a wood blown down is made of the wood that stands (`plant-trees.js`), with a trunk and a torn-up plate of its own.

```js
import { laidCrown } from 'roamwright/geometry/plants/laid-crown.js';

const at = laidCrown({ x: 4, z: 0, away: Math.PI, high: 11, thick: 0.9, tall: 10.4, groundAt, random: Math.random });
const firs = [at]; // among the matrices of the standing ones
```

**Gives back:** Where the model goes.

## Which bushes there are, or a bush of my own

`SHRUBS` of `geometry/plants/shrub-kinds.js` ([Wholes](whole.md)). The kinds of shrub `geometry/plants/plant-shrub.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.

```js
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';

const kinds = Object.keys(SHRUBS);
```

**Shown by:** [bilkent/standing.js](../../examples/bilkent/standing.js).

**In `SHRUBS`:** `bramble`, `hedge`, `rose`, `thicket`, `ivyBank`, `ivyMat`, `thorn`, `sage`, `saltbush`, `broom`, `heather`, `gorse`, `spreadingJuniper`, `bush`, `clipped`, `thuja`.

## Which leaves the engine can hang on a tree: broad, round, narrow, needles

`tileLeaves` of `geometry/plants/leaf-tiles.js` ([Matter and motion](matter.md)). What each tile of the leaf atlas shows (geometry/plants/leaf-atlas.js paints them): the leaves of a twig as numbers, each kind's own shape, size and way of sitting on its twig. Worker-safe: plain arithmetic.

```js
import { LEAF_CARD_TILES, tileLeaves } from 'roamwright/geometry/plants/leaf-tiles.js';

const leaves = tileLeaves(LEAF_CARD_TILES.broad);
```

**In `LEAF_CARD_TILES`:** `broad`, `round`, `narrow`, `needle`, `broadBough`, `roundBough`, `narrowBough`, `needleBough`, `oak`, `cedar`, `feather`, `frond`, `oakBough`, `cedarBough`, `featherBough`, `twigs`.

## Wild flowers and weeds in drifts, as they grow in a meadow

`createDrifts` of `geometry/plants/plant-herb.js` ([Wholes](whole.md)). Flowers and weeds as whole plants: a rosette at the root, stalks that carry their leaves in the order of their kind, buds, open heads and spent ones. A kind is a row of numbers (`geometry/plants/herb-kinds.js`), so a world adds its own; `createDrifts` says where each grows, in stands some tens of paces across. Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { createDrifts } from 'roamwright/geometry/plants/plant-herb.js';

const { driftOf, pick } = createDrifts();
const kind = pick(null, 12, 40, 0.3); // the flower that grows there, or null
const thick = driftOf('poppy', 12, 40); // 0 to 1
```

**Gives back:** `driftOf`: the share of the ground a kind takes at a point. `pick`: which of `kinds` stands there, or null for none, `own` being the cell's own number in [0, 1).

## Inner parts that several share

- `geometry/plants/tree-wood.js`: The wood of a grown tree: each limb one skin from its foot to its tip, so no joint shows, swollen where it leaves its parent, the bole flared into roots that run out and down under the ground.
