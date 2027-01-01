---
title: rendering/plants
---

# rendering/plants

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/plants/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A garden's borders, reeds by a pond and pots on a sill, each plant by its name

`createPlantBeds` of `rendering/plants/plant-beds.js` ([Groups and places](place.md)). Plants by name, set out where a caller says: a reed bed, a wood's undergrowth, a garden's borders, pots on a sill. Each name is one of `PLANT_NAMES` (`geometry/plants/plant-models.js`), grown once for all the beds of a world and drawn as `standPlants` draws a stand.

```js
import { Group } from 'three';
import { createPlantBeds, standGarden } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';

const beds = createPlantBeds({ material: createSmallPlants().shrubBatchMaterial });
const [bush, reed] = beds.modelsOf(['bush', 'reed']); // each near and far
const sway = standGarden(new Group(), [{ names: ['ivy'], rows: [[0, 0, 0, 1, 0]] }]);
sway(2); // seconds since the start
```

**Gives back:** - `modelsOf(names)`: the models of kinds that grow together, the commonest named more than once: each time another plant of it; - `standRows(group, beds, options)`: stands beds of `{ names, rows }` in `group`, the kinds of one mixed at its rows of `[x, y, z, size, turn, shade = 1]`, `y` the ground's, `shade` a number or, for a plant whose place gives it its colour (`bush`, `clipped`, `blossom`), a linear colour; or `rows` one `Float32Array` as a worker sends it, eight numbers a plant, the last three its shade; with `standPlants`'s options and `foot`, how far their roots are set into the ground, metres; returns the one batch of them all, or null; - `standSoon(group, beds, options)`: the same over some frames, for beds that come while somebody looks about already: a promise of the batch, in `group` when it is whole; - `plantsMesh(plants, options)`: the garden a list of `{ name, matrices, colours }` makes (`createPlantList`), as a group. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## A meadow that is trodden bare where a camp stands and grows over again when it has gone

`createRegrowth` of `rendering/plants/regrowth.js` ([Parts](part.md)). Ground that is bare for a time and then grown over again: the strips a camp, a market or a field of battle keeps clear while it stands. The grass over each is laid afresh as it is trodden bare or grows again, and only there.

```js
import { indexRoads } from 'roamwright/geometry/towns/road-index.js';
import { createRegrowth } from 'roamwright/rendering/plants/regrowth.js';

const index = indexRoads([]); // what the grass keeps off
const patch = { refresh: (x0, z0, x1, z1) => console.log('laid again', x0, z0, x1, z1) }; // a tuft patch
const camp = { from: 3, strips: [{ w: 40, pts: [[0, 0], [60, 0]] }] };
const settle = createRegrowth({ index, patch, groups: [camp], margin: 4 });
settle(({ from }) => from <= 2); // whether each stands: on the second day the camp has not come yet
```

**Gives back:** Asks of each whether it stands now, and lays again the grass of those that have come or gone.

## A wood of many trees, in few draws, each tree lighter as it is farther

`createPackedWood` of `rendering/plants/packed-wood.js` ([Groups and places](place.md)). Packed instanced wood for stands without a land-wide cell LOD (`standTreeCells` in `plant-cells.js`): the trees are parted into light cells, no mesh to a cell, and the trees in view are packed into one dynamic instanced mesh to a form for the eye, the cells whose shade falls into view into meshes of shade alone, and those a planar mirror's water shows into a mesh of the mirror's own. For the eye each tree changes its form by its own distance, over a moment (`packed-forms.js`).

```js
import * as THREE from 'three';
import { createPackedWood, updatePackedWoods } from 'roamwright/rendering/plants/packed-wood.js';

const matrices = new Float32Array(3 * 16),
  colours = new Float32Array(3 * 3).fill(1),
  at = new THREE.Matrix4();
for (let i = 0; i < 3; i++) at.makeTranslation(i * 9, 0, -20).toArray(matrices, i * 16);
const grove = new THREE.Group();
createPackedWood({ matrices, colours }, [geometry, geometry.clone()], { material, group: grove, cell: 60, reach: [40] });
updatePackedWoods(grove, camera); // each frame, before it is drawn
```

**Gives back:** `eyeMeshes`, `lightMesh`, `shadeMeshes`, `mirrorMeshes`, `update`.

**Made of:**

- `rendering/plants/packed-forms.js`: What the eye is shown of a packed wood (`packed-wood.js`): which form each tree is drawn in, by its own distance, one packed instanced mesh to a form.

## Dead leaves that the wind blows over a street in autumn

`createBlownLeaves` of `rendering/plants/blown-leaves.js` ([Groups and places](place.md)). Withered leaves that a breeze sends over paving: each lies, skitters a little way in short hops as a gust takes it, turning as it goes, and lies again. All of it is worked out from the seconds given, so a scene may be sought or shown again.

```js
import { createBlownLeaves } from 'roamwright/rendering/plants/blown-leaves.js';

const leaves = createBlownLeaves({ count: 40, seed: 4 });
scene.add(leaves.mesh);
leaves.update(seconds);
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## Far trees drawn as pictures of themselves, one atlas for all who plant the same kinds

`cardRows` of `rendering/plants/tree-cards.js` ([Parts](part.md)). The rows of a land's trees in the atlas of pictures that stand in for them far off (`batches/tree-impostor-atlas.js`): which row each kind's first model has, and the atlas itself, baked once for the same kinds however many lands or towns ask for it.

```js
import { cardRows, createTreeCards } from 'roamwright/rendering/plants/tree-cards.js';

const trees = { palm: [{ impostor: {} }, { impostor: {} }], cedar: [{ impostor: {} }] },
  cardsOf = createTreeCards({ bake: async models => ({ rows: models.length }) });
cardRows(trees, ['palm', 'cedar']); // { palm: 0, cedar: 2 }
cardsOf(trees, ['palm', 'cedar']) === cardsOf(trees, ['palm', 'cedar']); // true: one atlas
```

**Gives back:** The row of each kind's first model.

## Flowers planted in beds, tubs or round trees, drawn in one call

`createFlowerBeds` of `rendering/plants/flower-beds.js` ([Wholes](whole.md)). Draws beds of bedding flowers (`flowerBed`), all of them as one mesh.

```js
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';

const beds = createFlowerBeds([{ points: [[0, 0], [0, 2], [3, 2], [3, 0]], groundAt: () => 0, blossoms: [0xe0b52f] }]);
scene.add(beds.mesh);
```

**Gives back:** `count` plants. **Ends:** `dispose()`. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Grass and flowers about the walker, on ground told as data

`growGrass` of `rendering/plants/grass-about.js` ([Groups and places](place.md)). The grass of a world's natural ground, about whoever walks there: thick and green where it is damp, thin and strawy where it is dry, none where feet have worn it away, with flowers, stones and dead leaves among it. It bows in the wind, lies down where somebody treads and rises again. From the air the ground's own colour stands for it.

```js
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { growGrass } from 'roamwright/rendering/plants/grass-about.js';

const meadow = createNaturalCover({ country: 'meadow' });
const { update, tread } = growGrass({ parent: worldGroup, camera, cover: () => meadow, groundAt: land.groundAt });
update(seconds); // each frame
tread(2, -5, 0.3); // where somebody sets a foot
```

**Gives back:** `batch` tells what stands (`plant-batch.js`); `refresh`, once the cover or `clearAt` has changed; `follow` takes a level of `createWorldQuality`. **Ends:** `dispose()`. **Costs:** One draw; about a third of a millisecond where it stands thickest.

## Grass and small plants, or a crop, thick about the walker

`createTuftPatch` of `rendering/plants/plant-tuft-patch.js` ([Groups and places](place.md)). Small plants standing about the walker: grass and what grows in it, or a field's crop. The ground is a grid of cells, ring within ring (`SWARD_RINGS`), in each of which the caller's `place` stands a plant or none. The cells are filled and culled a tile at a time, so that what is behind the eye costs nothing, and all the tiles of a patch are one draw (`plant-batch.js`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createTuftPatch } from 'roamwright/rendering/plants/plant-tuft-patch.js';

const { tuftPatch } = createTuftPatch({
  camera,
  scene,
  currentSpace: () => 'land',
  density: () => 42,
  plants: ['grass'],
  plantGeometry: () => geometry,
  batchMaterial: () => material,
  hash: createHash(3),
});
const meadow = tuftPatch(() => 'land', groundAt, () => true); // a plant in every cell; the third says what stands where
meadow.update(); // each frame
```

**Gives back:** `tuftPatch(home, ground, place, rings)`, which returns a patch. **Shown by:** [from-map-meadow.js](../../examples/from-map-meadow.js).

## Grass, corn and shrubs that bend in the wind and part before whoever walks through

`createSmallPlants` of `rendering/plants/plant-material.js` ([Wholes](whole.md)). The one material of every small plant (`geometry/plants/plant-parts.js`): grass and corn, flowers, shrubs, reeds. It gives blades and stalks their width (never thinner than about a pixel, however far), tints and dries each part, shades a plant from its foot to its tips, lets the sun through its leaves, bends it in the shared wind and under a foot by how limber it is.

```js
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';

const { material: grass, shrubMaterial } = createSmallPlants();
```

**Gives back:** `plantGeometry`: a herb by its name, what grows in shade (`SHADE_PLANTS`), a shore's weed, a square of a bed (`BED_PLANTS`), or a tuft (`TUFT_DETAIL`); `plants`: the names of them all. These and `batchMaterial` are what `createTuftPatch` asks for, and `shrubBatchMaterial` what `standPlants` does, with `castMaterial` for a stand that casts shadows. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## Hundreds of bushes in one draw, each detailed only near the eye

`standPlants` of `rendering/plants/plant-stand.js` ([Parts](part.md)). Planted shrubs and tufts drawn as one: a stand of hundreds, or a whole land's, is one draw (`plant-batch.js`), each plant near or far by the eye's own distance from it, and none that is out of sight.

```js
import * as THREE from 'three';
import { shrubGeometry } from 'roamwright/geometry/plants/plant-shrub.js';
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { standPlants } from 'roamwright/rendering/plants/plant-stand.js';

const bush = { near: shrubGeometry(SHRUBS.sage), far: shrubGeometry(SHRUBS.sage, { far: true }) };
const matrices = new Float32Array(20 * 16);
for (let i = 0; i < 20; i++) new THREE.Matrix4().setPosition(i * 3, 0, 0).toArray(matrices, i * 16);
const stand = standPlants([{ matrices, colours: new Float32Array(60).fill(1), models: [bush] }], { material: createSmallPlants().shrubBatchMaterial, group: scene });
stand.choose(camera); // each frame
```

**Gives back:** The batch, or null where there is no plant. As a cell's `stand` it takes its distances from a level of detail (`createCellLod`).

## Palms a flood takes, a wood a blast lays flat

`createFallingTrees` of `rendering/plants/falling-trees.js` ([Parts](part.md)). A stand of trees that a wind, a flood or a blast takes: they wave the harder it blows, then go over one after another, the way it runs, each as long about it as its height makes it, and lie. A few shapes are shared by all of them.

```js
import { MeshStandardMaterial, Scene } from 'three';
import { DATE_PALM, growPalm } from 'roamwright/geometry/plants/plant-palm.js';
import { createFallingTrees } from 'roamwright/rendering/plants/falling-trees.js';

const palms = createFallingTrees({
  grown: [7, 9].map(height => ({ height, parts: growPalm(height, { ...DATE_PALM, height }).near })),
  material: new MeshStandardMaterial({ vertexColors: true }),
  places: Array.from({ length: 12 }, (_, k) => [k * 6, 0, (k % 3) * 4]),
});
new Scene().add(palms.group);
palms.at(2.5, 1); // two and a half seconds after it struck
```

**Gives back:** `at` sets them `run` seconds after the strike (before it, less than 0), waving with `wind`, 0 to 1. They go down towards +z of the group.

## Single shade trees in courtyards, gardens and on a village green

`createShadeTrees` of `rendering/plants/plant-shade-trees.js` ([Parts](part.md)). Shade trees of courtyards, gardens, estates and village greens: the caller's own grown trees, planted one by one where a builder asked, each turned, stretched and tinted its own way.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createShadeTrees } from 'roamwright/rendering/plants/plant-shade-trees.js';

const cells = [];
const { buildShadeTrees } = createShadeTrees({ ground: groundAt, group: worldGroup, material: () => material, standColourDrift: () => [1, 1, 1], addCell: cell => cells.push(cell) });
const lime = { near: new THREE.ConeGeometry(0.4, 1), far: new THREE.ConeGeometry(0.4, 1, 5), impostor: null }; // a metre tall
buildShadeTrees([[0, 0, 7], [12, 4, 9]], [{ upTo: 20, scale: 1, models: [lime] }]); // x, z and how tall
```

**Gives back:** `buildShadeTrees(planted, kinds)`: stands the trees planted, `[x, z, size, y?]` each, and hands their cells to `addCell`. A tree is of the first of `kinds`, `{ upTo, scale, models }`, whose `upTo` its size does not pass; `scale` is what a size of 1 makes of the kind's models, `{ near, far, impostor }` each, dealt out among the trees.

## Tall grass that does not hide a film's people

`createTreading` of `rendering/plants/treading.js` ([Parts](part.md)). Grass that gives way: it lies flat where a film's people stand and along the line its camera looks, so that no screen of blades hides them, and wherever a visitor walks it lies down and rises again behind them.

```js
import { createPressedDiscs } from 'roamwright/rendering/plants/pressed-cover.js';
import { createTreading } from 'roamwright/rendering/plants/treading.js';

const treading = createTreading({ pressed: createPressedDiscs(), eye: () => camera.position, actors: { ann: { x: 2, z: 1, active: true } } });
treading.watch({ ann: {} }, { x: 2, z: 1 }); // each frame of a film, once its camera stands
treading.stand(); // the film is over
```

**Gives back:** `watch` presses it under those of the `cast` on stage and before the lens that looks at `look`, each frame anew; `stand` lets it rise again. `walk`, once a frame before anyone is moved, lets what was trodden rise a little and treads it under a `walker`; `tread` for all others.

## The trees of a real city, along its streets and in its parks

`standPlaceTrees` of `rendering/plants/place-trees.js` ([Groups and places](place.md)). The trees of a place made from map data (`openMapPlace`), each drawn by how far off it stands: whole near by, in a lighter form farther out, and beyond as a picture of itself. Tens of thousands over a district are a handful of draws.

```js
import * as THREE from 'three';
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';

const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const place = await openMapPlace({ data: { heights, streets: [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }] }, seed: 7 });
const trees = standPlaceTrees(place, { parent: scene, camera, material, kinds: [{ near: new THREE.ConeGeometry(2, 7), far: new THREE.ConeGeometry(2, 7, 5) }] });
trees.update(); // each frame
```

**Gives back:** `update`, for each frame; `setReach`, how many times as far they keep their finer forms, for a level that holds nothing back (`reach` of `QUALITY_LEVELS`), in the thickest wood too, never nearer than usual; `grown`, when the kinds are grown and their pictures taken, after which no step is long; `ready`, when all trees stand, with how many; `farther`, the same of those that come `later`. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [from-map-town.js](../../examples/from-map-town.js).

## The trees, palms, scrub and stones of a whole land raised from where they were planned to stand, near and far

`raisePlantCover` of `rendering/plants/plant-cover.js` ([Parts](part.md)). The plants of a whole country raised over its ground, once it is known where each stands: a batch of each kind to a square of ground, drawn only while the eye is within its range. Trees hand over one by one, near model to far to a picture of it, each at its own distance, so that no line shows where one kind of copy gives way to the next (rendering/batches/cell-lod.js); low growth that is told as a `stand` is drawn as one (rendering/plants/plant-stand.js).

```js
import { BoxGeometry, Color, Group, MeshStandardMaterial } from 'three';
import { raisePlantCover } from 'roamwright/rendering/plants/plant-cover.js';

const scrub = { mat: new MeshStandardMaterial(), near: new BoxGeometry(), far: new BoxGeometry(), nearTo: 60, range: 400 },
  placed = [{ kind: 'scrub', tile: 0, matrices: new Float32Array(matrix.elements), colours: new Float32Array(new Color(0x6b7340).toArray()) }],
  reach = () => ({ mid: 1700, high: 135, density: 1, scale: 1, farDistance: 900, impostorDistance: 3200 }),
  cover = await raisePlantCover(new Group(), placed, { kinds: { scrub }, atlas: null, fitted: { camera, reach } });
cover.fit(); // every so often
```

**Gives back:** Its `fit` and the rest.

## Trees set down one by one, near and far

`standTrees` of `rendering/plants/stand-trees.js` ([Groups and places](place.md)). A stand of trees set down one by one where a place wants them: about a clearing, along a road, on a hill. Near the eye each is the whole tree, further off its lighter forms, so that a wood of hundreds costs what a grove does.

```js
import { standTrees } from 'roamwright/rendering/plants/stand-trees.js';

const placements = [[0, 0, 0, 1, 0], [6, 0, 2, 1.2, 1.4], [-5, 0, 4, 0.8, 3, 0.7]];
standTrees(worldGroup, { near: geometry, far: geometry }, placements, { material });
```

**Gives back:** The mesh, for one form alone.

## Trees whose leaves the light comes through, stirring in the wind

`createTreeMaterial` of `rendering/plants/tree-material.js` ([Parts](part.md)). What whole trees are drawn with (`createTrees`, `standPlaceTrees`): leaves the sun shines through, that keep a green light among themselves where it does not reach, each tree a little yellower or bluer than the next; bark with its own ridges; and all of it moving in the wind, its shade with it.

```js
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createTreeMaterial } from 'roamwright/rendering/plants/tree-material.js';

const bark = createTreeMaterial({ wind: createWind() });
bark.update(1 / 60); // elapsed seconds
bark.material.dispose();
```

**Gives back:** `update`, once a frame, with the world's seconds: the wind's time. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Trees, boulders and ground cover meshed square by square

`meshBoulders` of `rendering/plants/plant-cells.js` ([Groups and places](place.md)). Planted things meshed into cells for a level of detail: bins of trees by kind, boulders sharing one rock, and cells of ground cover by form. Each cell is an instanced mesh with, where the model has one, a far twin drawing the same copies, which a cell level of detail shows in its place (`createCellLod`).

```js
import * as THREE from 'three';
import { cragRock } from 'roamwright/geometry/land/strata-rocks.js';
import { meshBoulders } from 'roamwright/rendering/plants/plant-cells.js';

const boulders = { matrices: new Float32Array(new THREE.Matrix4().elements), colours: new Float32Array([0.4, 0.38, 0.35]) };
meshBoulders(boulders, { rock: cragRock(1), material, group: scene });
```

**Gives back:** The boulders' meshes, one to a rock of the family.

## Woods and planted slopes that one sees from a few hundred metres

`createFarTrees` of `rendering/plants/far-trees.js` ([Groups and places](place.md)). Draws the nearer trees of `planFarWoods` as pictures of grown trees, seen from eight sides: from a few hundred metres one still makes out boughs and gaps, which the plain crowns of `createFarCrowns` have not. Two triangles to a tree, one material for all.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';
import { createFarTrees } from 'roamwright/rendering/plants/far-trees.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';

const { row } = worldJobs()['grown tree']({ name: 'blackPine' }), // or by a worker: `workers.run('grown tree', { name })`
  trees = createFarTrees({ parent: worldGroup, conifers: [row], leafy: [row] });
planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 900 }).forEach(trees.add);
```

**Gives back:** As `createFarCrowns`. **Ends:** `dispose()`.

## Woods on the hills round a place

`createFarCrowns` of `rendering/plants/far-crowns.js` ([Groups and places](place.md)). Draws the trees of `planFarWoods`: thousands of plain crowns, torn at the rim, darker underneath, no two the same, fading with the haze.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';
import { createFarCrowns } from 'roamwright/rendering/plants/far-crowns.js';

const woods = createFarCrowns({ parent: worldGroup });
planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 3000 }).forEach(woods.add);
```

**Gives back:** `group`, `add`, `dispose`. **Ends:** `dispose()`.

## Inner parts that several share

- `rendering/plants/plant-batch.js`: Many small plants of many kinds in one draw.
- `rendering/plants/plant-list.js`: Which plants of a batch one kind of picture shows, and their draw: a list on the card, first where each kind's run of plants begins, then the plants run by run, and the multi-draw that goes down it.
- `rendering/plants/pressed-cover.js`: Grass and low plants pressed flat where somebody lies, camps or stands, or a camera looks through them; and, by the trodden cover that comes with them, where anyone walks.
- `rendering/plants/trodden-cover.js`: The ways that people and beasts leave through grass: it lies down where they walk and stand, and rises again behind them.
