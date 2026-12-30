---
title: rendering/batches
---

# rendering/batches

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/batches/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A batch's buffers made small again after much was taken out of it

`packRoom` of `rendering/batches/piece-batch-pack.js` ([Matter and motion](matter.md)). The figures and the layout a `rendering/batches/piece-batch` packs its buffers by.

```js
import { packRoom } from 'roamwright/rendering/batches/piece-batch-pack.js';

const room = packRoom({ tended: false, fit: { room: 1.1 } }); // how much larger than what it holds
```

## A forest or a field of rocks that is detailed near and light far away

`createCellLod` of `rendering/batches/cell-lod.js` ([Parts](part.md)). Level of detail for scattered things laid out in cells (trees, scrub, rocks, reeds). Each cell has a detailed instanced mesh for near and, most of them, a low-detail instanced copy for far (plus optional 8-heading billboard impostors beyond the far mesh). Hundreds of far cells hold a handful of instances each, and each would be a draw call in every pass, so the far copies are batched: one instanced mesh per kind and square of ground.

```js
import * as THREE from 'three';
import { createCellLod } from 'roamwright/rendering/batches/cell-lod.js';

const lod = createCellLod({ square: 60 });
const [near, far] = [new THREE.IcosahedronGeometry(1, 3), new THREE.IcosahedronGeometry(1, 0)].map(shape => new THREE.InstancedMesh(shape, material, 8));
const cells = [{ mesh: near, lo: far, cx: 0, cz: -30, r: 10 }]; // one of many squares of the field
lod.batch(cells, scene);
lod.update(cells, eye.x, eye.z, 400, 80, 1); // each frame: out to 400 m, in full within 80
```

**Made of:**

- `rendering/batches/cell-lod-batch.js`: Batching the far copies of cells: the low-detail copy of every instanced cell of one kind in one square of ground is drawn by one instanced mesh, so that hundreds of far cells cost a draw call for each kind and square and not for each cell; and, where an impostor atlas is given, the billboard impostors beyond the far copies, one batch to a larger square.
- `rendering/batches/cell-lod-cell.js`: A cell's record for level of detail: where the cell lies and how far it is drawn, and, for a cell whose copies hand over one by one, each copy's place and the hashes that fix the distance it hands over at (`rendering/batches/cell-lod.js`).
- `rendering/batches/cell-lod-edges.js`: The edges at which a cell's copies hand over: near to far, and far to impostor, each spread by the jitter and widened by the hysteresis at each side of it, measured for the cell being fitted from the camera's lens, the distances given and the cell's own reach.
- `rendering/batches/cell-lod-far-material.js`: The materials of batched far copies.
- `rendering/batches/cell-lod-options.js`: Default configuration and option normalization for `createCellLod` (`rendering/batches/cell-lod.js`).
- `rendering/batches/cell-lod-shown.js`: Telling the far batches what is shown.
- `rendering/batches/cell-lod-swap.js`: Setting a cell's own meshes to the choice its copies were given: its near mesh (and an unbatched far copy, where it has one) draws the copies of its tier, from the cell's own buffers while it draws all of them or none, and from a packed copy of those it does while it draws some; and packing what a compact far batch or an impostor batch draws from the cells it holds.
- `rendering/batches/cell-lod-tiers.js`: Choosing what each cell shows from where the camera is: a whole object by distance, a cell's copies whole (near or far), or each copy by its own hashed handover distances (`near -> far -> impostor`), with a hysteresis so none flickers at an edge.

## A new part of the world that comes in without a jerk while the visitor walks

`createSetRaise` of `rendering/batches/set-raise.js` ([Groups and places](place.md)). Stands a set up in a world that is being drawn (`runtime/loading/lazy-sets.js` says when): its builder runs over several frames, what it makes is compiled and put on the graphics card a share at a time, and only then shown.

```js
import * as THREE from 'three';
import { createSetRaise } from 'roamwright/rendering/batches/set-raise.js';

const land = { group: new THREE.Group(), nearGroups: [], ticks: [], holding: 0 };
const { raise } = createSetRaise({
  ...{ land: () => land, showNear() {}, breather: () => async () => {}, drawn: () => true, unseen: () => false },
  ...{ gatherCrowds: async () => {}, warm: async () => {}, toCard: async () => {} },
});
await raise('camp', async space => void space.group.add(new THREE.Mesh(geometry, material))); // hidden until the card has it
```

**Gives back:** - `raise(id, build)`: `build(land, breathe)` adds its meshes to the land's group and may return a function run every frame, or the promise of one. - `raiseHosted({ space, group, ready }, build)`: for a set in a group of its own which only its scene shows (`createSceneOnlyHost`): made while the scene's screen is dark, then `ready` is told.

## A town of single stones in one draw, each hidden or taken out by itself

`createPieceBatch` of `rendering/batches/piece-batch.js` ([Parts](part.md)). Many different still pieces of one material in one draw, each added, hidden and taken out by itself: a town of single stones.

```js
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const PieceBatch = createPieceBatch({ renderer, camera });
```

**Gives back:** A mesh constructor. Create one instance per batch material. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [from-map-town.js](../../examples/from-map-town.js).

**Made of:**

- `rendering/batches/piece-batch-buffers.js`: The memory of a `rendering/batches/piece-batch`: how its buffers grow, close up and are copied without a pause.
- `rendering/batches/piece-batch-lifecycle.js`: What happens to one piece of a `rendering/batches/piece-batch` after it is written: hidden, moved in the order of drawing, taken out.
- `rendering/batches/piece-staging.js`: A piece's arrays reach a batch's buffers by way of a small buffer of their own, copied across on the card: written straight into a large buffer the card is still drawing from, they made the driver copy the whole of it first (tens of megabytes for a city's walls: a frame of 40 to 80 ms each time a block streamed in).

## A town's trees, pillars or posts, each fine near by and plain far off

`standCells` of `rendering/batches/cells-of-copies.js` ([Parts](part.md)). Copies of a thing that stands all over a place, as the trees of a town or the pillars of a burial ground: cut into cells, each drawn in full near the eye and by its plain model beyond, so that a whole town's trees are not drawn to their last leaf while the eye is anywhere among them. What shows them is told by a note: `for a place whose groups are shown by distance (`updateNearGroups`), {@link cellNote` for one that hands its copies over one by one (`createCellLod`).

```js
import * as THREE from 'three';
import { nearNote, standCells } from 'roamwright/rendering/batches/cells-of-copies.js';

const models = [{ near: new THREE.SphereGeometry(2, 24, 16), far: new THREE.SphereGeometry(2, 6, 4) }],
  matrices = new Float32Array([...new THREE.Matrix4().setPosition(4, 0, 0).elements, ...new THREE.Matrix4().setPosition(300, 0, 0).elements]),
  cells = standCells(models, { matrices }, { material: new THREE.MeshStandardMaterial(), parent: new THREE.Scene(), side: 70 }),
  groups = cells.map(cell => nearNote(cell, 95)); // for updateNearGroups, once a frame
```

**Gives back:** The cells, their plain copies hidden until a note's reader shows them.

## A whole town's stone drawn in one call, the houses out of sight left out

`batchCells` of `rendering/batches/cell-batch.js` ([Matter and motion](matter.md)). Many cells of a place in one draw: their geometry side by side in one buffer, each cell still culled by itself.

```js
import { cutBuilderCells } from 'roamwright/geometry/builder/builder-cells.js';
import { batchCells } from 'roamwright/rendering/batches/cell-batch.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

into.pb = []; // it notes where each part begins
into.box(0, 0, 0, 4, 3, 4, [0.5, 0.5, 0.5]);
into.box(80, 0, 0, 4, 3, 4, [0.5, 0.5, 0.5]);
const walls = batchCells(createPieceBatch({ renderer, camera }), material, cutBuilderCells(into, 40, 0, true));
scene.add(walls);
```

**Gives back:** The batch, a mesh to add to the scene.

## A wood

`scatterTrees` of `rendering/batches/scatter-instances.js` ([Groups and places](place.md)). Instanced foliage and scenery scattering: binds worker-safe placements from `planScatterInstances` into `THREE.InstancedMesh` pools for arbitrary geometries, plant-kit trees, and grass tussocks.

```js
import { scatterTrees } from 'roamwright/rendering/batches/scatter-instances.js';

const wood = scatterTrees({ parent: scene, seed: 7, attempts: 200, groundAt: () => 0, sample: () => [Math.random() * 80, Math.random() * 80] });
wood.total; // how many found a place
```

**Gives back:** `meshes`, `material`, `total`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## A wood seen from afar, each tree one picture of itself

`bakeTreeImpostorRow` of `rendering/batches/tree-impostor-row.js` ([Parts](part.md)). Rasterize one real tree prototype into an impostor-atlas row, with no renderer or shader state.

```js
import { bakeTreeImpostorRow } from 'roamwright/rendering/batches/tree-impostor-row.js';

const oak = { geometry: tree, silhouette: 'round', crownColor: [0.1, 0.16, 0.05], trunkColor: [0.14, 0.1, 0.07] },
  { rgba, species } = bakeTreeImpostorRow(oak, { headings: 8, tileSize: 64 }); // on a worker
```

**Gives back:** `rgba`: the row's texels, `headings * tileSize` wide and `tileSize` tall, each channel as the atlas's; `species`: what the material reads of the tree (as `createTreeImpostorAtlas` gives it, its crown and trunk colours as `[r, g, b]`). **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js).

## Distant trees drawn together from one atlas

`createTreeImpostorBatch` of `rendering/batches/tree-impostor.js` ([Parts](part.md)). Eight-heading real-prototype tree impostor material and instanced billboard renderer. Blends real-tree atlas captures toward analytic species silhouettes at small mip levels.

```js
import * as THREE from 'three';
import { createTreeImpostorAtlas } from 'roamwright/rendering/batches/tree-impostor-atlas.js';
import { createTreeImpostorBatch } from 'roamwright/rendering/batches/tree-impostor.js';

const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]),
  trees = createTreeImpostorBatch(atlas, { capacity: 2 });
trees.setInstance(0, 12, 0, -420, 1, 1, 0, 0, 0.3); // slot, x, y, z, width and height scales, yaw, atlas row, variation
trees.setInstance(1, 17, 0, -425, 0.9, 0.8, 1, 0, 0.7);
trees.commit(2);
scene.add(trees.mesh);
```

**Gives back:** Batch controller `{ mesh, material, capacity, setInstance, setFromMatrix, commit, setLensScale, dispose }`.

## How much room many copies of one thing take together

`computeInstancedBox` of `rendering/batches/instanced-bounds.js` ([Matter and motion](matter.md)). The bounds of an instanced mesh, read straight from its instance matrices: the same box and sphere, to the bit, as Three.js's `InstancedMesh.computeBoundingBox` and `computeBoundingSphere`, without copying each instance's matrix into a `Matrix4` and each corner into a `Vector3` (a far batch of tens of thousands of copies held its builder's task 10-20 ms over Three's loops).

```js
import * as THREE from 'three';
import { computeInstancedBox } from 'roamwright/rendering/batches/instanced-bounds.js';

const stones = new THREE.InstancedMesh(geometry, material, 2);
for (const i of [0, 1]) stones.setMatrixAt(i, new THREE.Matrix4().setPosition(6 * i, 0, 0));
const { min, max } = computeInstancedBox(stones);
```

**Gives back:** `mesh.boundingBox`.

## Hundreds of tents drawn in full only near the eye, and as light shapes past it

`createInstanceWindow` of `rendering/batches/instance-window.js` ([Parts](part.md)). A window of instances round the eye: things stood many times alike over a wide ground (a camp's tents, a horde's shelters, the stones strewn over trodden earth) drawn in full only within `range` of the eye, and beyond it as their far forms (geometry/builder/far-forms.js), a few triangles each, or not at all. Each look's instanced meshes are filled once with every instance; the window keeps those matrices and writes into the meshes only the instances near the eye, and the rest into one instanced far mesh for each far form, rewritten whenever the eye has moved `step` metres, without allocating. Given the view, only the far forms its frame takes in (padded) are written, and rewritten when it turns or moves: a camp's far tents behind the eye, past the frame's sides or over a camera looking down at a few metres of ground cost the card no vertices. The near instances are all drawn still: their shadows fall into the frame from anywhere, and a far shadow map drawn seldom keeps what it was drawn with.

```js
import * as THREE from 'three';
import { createInstanceWindow } from 'roamwright/rendering/batches/instance-window.js';

const tents = new THREE.InstancedMesh(new THREE.ConeGeometry(2, 3), material, 200);
for (let i = 0; i < 200; i++) tents.setMatrixAt(i, new THREE.Matrix4().setPosition((i % 20) * 8, 0, -Math.floor(i / 20) * 8));
const camp = createInstanceWindow({ range: 60 });
camp.add([tents]);
camp.update(eye.x, eye.z); // each frame
```

**Gives back:** `add` a look: its instanced meshes (one to a material), each filled with all its instances (`count` of them, the same in each), and how it is drawn beyond the range: a far form's geometry and material, the matrix that fits the unit form to the look (geometry/builder/far-forms.js farFormMatrix) and its colour, or nothing; and, where there are many more than are ever near at once (stones strewn over a wide ground), the `most` drawn in full, so that the card holds no more. `build` makes the far meshes under a parent once every look is added, and gives them. `update` draws the window round the eye if it has moved (or `again`: what it draws was hidden while the eye moved, or the view has turned, moved or changed its lens) and says whether it drew it. Given `view`, the perspective camera drawing the frame (its `matrixWorld` and `matrixWorldInverse` current), only the far forms its frame takes in (padded) are drawn, and those within a few metres of the eye; far forms cast no shadow, but a caller whose frame shows them again by another view (a mirror's) passes none.

## One picture of many trees from every side, for woods far off

`createTreeImpostorAtlas` of `rendering/batches/tree-impostor-atlas.js` ([Parts](part.md)). The pictures far trees are drawn from: each tree of a list seen from eight sides, side by side in one texture that keeps the leaves' cover as it grows small.

```js
import * as THREE from 'three';
import { createTreeImpostorAtlas } from 'roamwright/rendering/batches/tree-impostor-atlas.js';

const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]); // a row to each tree given; `atlas.dispose()` frees it
```

**Gives back:** Baked impostor atlas `{ texture, speciesTexture, mipmaps, width, height, tileSize, headings, columns, rowsPerColumn, species, dispose }`.

## One wide still mesh of which only what is in view is drawn

`tiledMesh` of `rendering/batches/frustum-tiles.js` ([Parts](part.md)). A large static mesh drawn in tiles that the frustum test culls one by one (`geometry/meshes/triangle-tiles.js` splits it). Every tile is its own geometry with its own bounds, but all of them read the source's attribute buffers and one reordered index, each through its own draw range: the card holds the vertices and the triangles once, as before the split.

```js
import * as THREE from 'three';
import { tiledMesh } from 'roamwright/rendering/batches/frustum-tiles.js';

const plain = tiledMesh(new THREE.PlaneGeometry(900, 900, 200, 200), new THREE.MeshStandardMaterial());
```

## Only the copies that are near packed into one draw

`packedMesh` of `rendering/batches/instance-pack.js` ([Parts](part.md)). Packing chosen copies into one instanced mesh, as the batches of scattered things do (`cell-lod.js`, `packed-wood.js`): room for them, their upload, the bounds a planar mirror judges them by, and the three ways the passes other than the eye's draw them: the shade that falls into view, a mirror that draws only what its water shows, and the coarse passes that see a batch in another form.

```js
import * as THREE from 'three';
import { copiesOf, copyInstance, packedMesh } from 'roamwright/rendering/batches/instance-pack.js';

const near = packedMesh(geometry, material, 200, true); // room for 200, each with a colour
copyInstance(copiesOf(near), 0, { matrices: new THREE.Matrix4().toArray(), colours: [1, 0.9, 0.8] }, 0);
```

**Gives back:** The mesh, in no scene yet.

## Small things that tremble far from the middle of a great world, held still

`createEyeOrigin` of `rendering/batches/eye-origin.js` ([Matter and motion](matter.md)). Meshes that stand by the eye. A crowd of small bodies is one instanced mesh, and each body's place is a number of 32 bits: tens of kilometres from the world's origin such a number steps by two to four millimetres, which tears a body a hand wide into shreds and makes a wing tremble. So the mesh itself is moved to where the eye is, and each body is put down from there. The mesh's own place reaches the graphics card already taken from the camera's, worked out in 64 bits, so nothing is lost.

```js
import { createEyeOrigin } from 'roamwright/rendering/batches/eye-origin.js';

const origin = createEyeOrigin(); // the crowd's bodies are put down from it
```

**Gives back:** `stand(frame, eye, meshes)`: called each time before the bodies are put down, it moves `meshes` by the eye (given in the world); `frame` is the object they hang in, or null for the world itself. After it `base` is where they stand in the frame: a body at (x, y, z) of the frame is written as (x - base.x, y - base.y, z - base.z); and `eye` is the eye in the frame. Before it both are the frame's own origin.

## Something laid over the ground that is fine up close and costs little far off, without a jump between the two

`raiseNearAndFar` of `rendering/batches/near-and-far.js` ([Parts](part.md)). Pieces drawn fine near the eye and coarse beyond, the two handed over pixel by pixel across a band (`material-lod.js`): a road's ditches, a wall's courses, a ploughed bank. A piece of either is drawn, and casts its shadow, only while some of it lies on its side of the band.

```js
import * as THREE from 'three';
import { raiseNearAndFar } from 'roamwright/rendering/batches/near-and-far.js';

const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(),
  show = raiseNearAndFar({
    parent: scene,
    pieces: [{ near: new THREE.SphereGeometry(4, 48, 24), far: new THREE.SphereGeometry(4, 8, 5) }],
    material: new THREE.MeshStandardMaterial(),
    mesh: (geometry, material) => new THREE.Mesh(geometry, material),
    camera,
    reach: 60,
  });
show(); // once a frame
```

**Gives back:** Shows each piece's near and far versions as the eye stands; call it once a frame.

## The ground's chunks drawn as one mesh, late in the frame where houses and trees cover much of it

`groundBatches` of `rendering/batches/ground-batch.js` ([Parts](part.md)). The batch a land's ground is drawn from (`terrain-chunks.js`): one mesh for all the chunks of a material, that casts and takes shadows.

```js
import { groundBatches } from 'roamwright/rendering/batches/ground-batch.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const PieceBatch = createPieceBatch({ renderer, camera });
const createBatch = groundBatches(PieceBatch, { renderOrder: 3 }); // for terrainChunks: drawn after the houses that cover it
```

**Gives back:** Makes a material's batch, as `terrainChunks` takes it.

## The same thing standing in many places at one draw, solid or half seen through the air

`standCopies` of `rendering/batches/stand-copies.js` ([Parts](part.md)). Stands the copies of an instanced thing where a list says, once and for all: the towers of a far city, posts, graves. For copies that come and go as somebody walks there are the instance windows and the towns' cells.

```js
import { InstancedMesh, MeshStandardMaterial } from 'three';
import { createUnitShapes } from 'roamwright';
import { griddedPlaces } from 'roamwright/geometry/ground/scattered-places.js';
import { standCopies } from 'roamwright/rendering/batches/stand-copies.js';

const places = griddedPlaces({ columns: 6, rows: 4, apart: [12, 12] }).map(({ x, z, turn, share }) => ({ x, z, turn, size: [1, 1 + share, 1] }));
const posts = new InstancedMesh(createUnitShapes().box, new MeshStandardMaterial(), places.length);
standCopies([posts], places, { opacity: 0.5 });
```

**Gives back:** The same meshes, shown, with their bounds worked out.

## Thousands of chairs in the round, each whole near the eye and plain from far off

`standRounds` of `rendering/batches/copies-in-rounds.js` ([Parts](part.md)). Copies that stand round a middle, as the chairs of a theatre or of a stadium: cut into pieces by ring and by angle, each drawn whole while the eye is near it and in few faces beyond. A piece holds its places once, whatever is drawn at them.

```js
import * as THREE from 'three';
import { standRounds } from 'roamwright/rendering/batches/copies-in-rounds.js';

const places = new Float32Array([0, -1, -0.5, 0, 0.5, 1].flatMap(angle => [-9 * Math.cos(angle), 0, 9 * Math.sin(angle), angle])),
  material = new THREE.MeshStandardMaterial(),
  whole = [{ geometry: new THREE.SphereGeometry(0.4, 24, 16), material }],
  show = standRounds(places, { whole, plain: { geometry: new THREE.SphereGeometry(0.4, 6, 4), material } }, { parent: new THREE.Scene(), rings: [0, 20], wedges: 4 });
show(new THREE.Vector3(-9, 1.7, 0), { within: 14 }); // once a frame
```

**Gives back:** Shows them for an eye told from the middle, once a frame: whole in the pieces that come `within` so many metres (14) of it, else plain; none unless `isShown`. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## To know which parts of a place the camera can see, a little before they come in

`createPaddedFrustum` of `rendering/batches/cell-lod-frustum.js` ([Matter and motion](matter.md)). Zero-allocation frustum culling state and sphere tests for `createCellLod` (`rendering/batches/cell-lod.js`). Builds a margin-padded culling frustum from a perspective camera (respecting zoom) so turning or panning brings cells in ahead of the viewport edge, and tracks camera pose so held shots only refresh frustum visibility when the camera actually moves or turns past its margin.

```js
import * as THREE from 'three';
import { createPaddedFrustum } from 'roamwright/rendering/batches/cell-lod-frustum.js';

const view = createPaddedFrustum(8)(camera); // 8 degrees wider than the picture
const isSeen = view.intersectsSphere(new THREE.Sphere(new THREE.Vector3(0, 0, -20), 4));
```

## Trees that change to their far versions as the visitor moves, turns or looks through a long lens

`createCoverFit` of `rendering/batches/cover-fit.js` ([Parts](part.md)). Fits a land's trees and scrub (`createCellLod`) to where the camera is: now and then as the visitor moves, at once when he turns or changes his lens, and held as they are while a scene's shot lasts, so that no tree changes in the middle of it.

```js
import { createCellLod } from 'roamwright/rendering/batches/cell-lod.js';
import { createCoverFit } from 'roamwright/rendering/batches/cover-fit.js';

const cells = [], // each square of ground's trees, as `createCellLod` takes them
  lod = createCellLod(),
  cover = createCoverFit({ lod, cells, camera, reach: () => ({ mid: 400, high: 120, density: 1, scale: 1, far: 380 }) });
await cover.batch(scene);
cover.fit(); // every so often
cover.fitOnTurn(); // each frame
```

**Gives back:** `batch` makes the far copies, and until then nothing is fitted; `refit` fits all of them whatever the shot; `flush` draws the pictures asked for so far.

## Inner parts that several share

- `rendering/batches/batch-runs.js`: Shares out the room of one large buffer: each piece gets a run of its own, and the run of one that has gone is given to the next that fits.
