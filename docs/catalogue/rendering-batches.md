---
title: rendering/batches
---

# rendering/batches

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/batches/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A town of single stones in one draw, each hidden or taken out by itself

`createPieceBatch` of `rendering/batches/piece-batch.js` ([Parts](part.md)). Many different still pieces of one material in one draw, each added, hidden and taken out by itself: a town of single stones.

```js
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const PieceBatch = createPieceBatch({ renderer, camera });
```

**Gives back:** A mesh constructor. Create one instance per batch material. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [from-map.js](../../examples/from-map.js).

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

## Public, without an example yet

- `rendering/batches/cell-batch.js`: Many cells of a place in one draw: their geometry side by side in one buffer, each cell still culled by itself.
- `rendering/batches/cell-lod-frustum.js`: Zero-allocation frustum culling state and sphere tests for `createCellLod` (`rendering/batches/cell-lod.js`).
- `rendering/batches/cell-lod.js`: Level of detail for scattered things laid out in cells (trees, scrub, rocks, reeds).
  - `rendering/batches/cell-lod-batch.js`: Batching the far copies of cells: the low-detail copy of every instanced cell of one kind in one square of ground is drawn by one instanced mesh, so that hundreds of far cells cost a draw call for each kind and square and not for each cell; and, where an impostor atlas is given, the billboard impostors beyond the far copies, one batch to a larger square.
  - `rendering/batches/cell-lod-cell.js`: A cell's record for level of detail: where the cell lies and how far it is drawn, and, for a cell whose copies hand over one by one, each copy's place and the hashes that fix the distance it hands over at (`rendering/batches/cell-lod.js`).
  - `rendering/batches/cell-lod-edges.js`: The edges at which a cell's copies hand over: near to far, and far to impostor, each spread by the jitter and widened by the hysteresis at each side of it, measured for the cell being fitted from the camera's lens, the distances given and the cell's own reach.
  - `rendering/batches/cell-lod-far-material.js`: The materials of batched far copies.
  - `rendering/batches/cell-lod-options.js`: Default configuration and option normalization for `createCellLod` (`rendering/batches/cell-lod.js`).
  - `rendering/batches/cell-lod-shown.js`: Telling the far batches what is shown.
  - `rendering/batches/cell-lod-swap.js`: Setting a cell's own meshes to the choice its copies were given: its near mesh (and an unbatched far copy, where it has one) draws the copies of its tier, from the cell's own buffers while it draws all of them or none, and from a packed copy of those it does while it draws some; and packing what a compact far batch or an impostor batch draws from the cells it holds.
  - `rendering/batches/cell-lod-tiers.js`: Choosing what each cell shows from where the camera is: a whole object by distance, a cell's copies whole (near or far), or each copy by its own hashed handover distances (`near -> far -> impostor`), with a hysteresis so none flickers at an edge.
- `rendering/batches/eye-origin.js`: Meshes that stand by the eye.
- `rendering/batches/instance-pack.js`: Packing chosen copies into one instanced mesh, as the batches of scattered things do (`cell-lod.js`, `packed-wood.js`): room for them, their upload, the bounds a planar mirror judges them by, and the three ways the passes other than the eye's draw them: the shade that falls into view, a mirror that draws only what its water shows, and the coarse passes that see a batch in another form.
- `rendering/batches/instance-window.js`: A window of instances round the eye: things stood many times alike over a wide ground (a camp's tents, a horde's shelters, the stones strewn over trodden earth) drawn in full only within `range` of the eye, and beyond it as their far forms (geometry/builder/far-forms.js), a few triangles each, or not at all.
- `rendering/batches/instanced-bounds.js`: The bounds of an instanced mesh, read straight from its instance matrices: the same box and sphere, to the bit, as Three.js's `InstancedMesh.computeBoundingBox` and `computeBoundingSphere`, without copying each instance's matrix into a `Matrix4` and each corner into a `Vector3` (a far batch of tens of thousands of copies held its builder's task 10-20 ms over Three's loops).
- `rendering/batches/piece-batch-pack.js`: The figures and the layout a `rendering/batches/piece-batch` packs its buffers by.
- `rendering/batches/set-raise.js`: Stands a set up in a world that is being drawn (`runtime/loading/lazy-sets.js` says when): its builder runs over several frames, what it makes is compiled and put on the graphics card a share at a time, and only then shown.

## Inner parts that several share

- `rendering/batches/batch-runs.js`: Shares out the room of one large buffer: each piece gets a run of its own, and the run of one that has gone is given to the next that fits.
