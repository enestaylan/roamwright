/**
 * The plants of a whole country raised over its ground, once it is known where each stands: a batch of each kind to a square of ground, drawn only while the
 * eye is within its range. Trees hand over one by one, near model to far to a picture of it, each at its own distance, so that no line shows where one kind
 * of copy gives way to the next (rendering/batches/cell-lod.js); low growth that is told as a `stand` is drawn as one (rendering/plants/plant-stand.js).
 *
 * ```js
 * import { BoxGeometry, Color, Group, MeshStandardMaterial } from 'three';
 * import { raisePlantCover } from 'roamwright/rendering/plants/plant-cover.js';
 *
 * const scrub = { mat: new MeshStandardMaterial(), near: new BoxGeometry(), far: new BoxGeometry(), nearTo: 60, range: 400 },
 *   placed = [{ kind: 'scrub', tile: 0, matrices: new Float32Array(matrix.elements), colours: new Float32Array(new Color(0x6b7340).toArray()) }],
 *   reach = () => ({ mid: 1700, high: 135, density: 1, scale: 1, farDistance: 900, impostorDistance: 3200 }),
 *   cover = await raisePlantCover(new Group(), placed, { kinds: { scrub }, atlas: null, fitted: { camera, reach } });
 * cover.fit(); // every so often
 * ```
 *
 * @level part
 * @need the trees, palms, scrub and stones of a whole land raised from where they were planned to stand, near and far
 * @module
 */
import { geometryOfParts } from '../../geometry/plants/foliage.js';
import { instancedMesh, instancedTwin, splitInstanceVariants } from '../../geometry/builder/instances.js';
import { standPlants } from './plant-stand.js';
import { createCellLod } from '../batches/cell-lod.js';
import { createCoverFit } from '../batches/cover-fit.js';

const FEW_TREES = 8, // a cell of this many trees or fewer keeps one model for all of them: they stand too far apart to read as one tree repeated
  TREE_SQUARE = 250; // metres: far-batch grouping square for trees (tighter frustum bounds without duplicating cover buffers)

/**
 * One kind of what grows or lies there.
 *
 * @typedef {object} CoverKind
 * @property {object} [mat] Its material.
 * @property {number} nearTo Metres to which its near model is drawn.
 * @property {number} range Metres from which it is not drawn at all.
 * @property {object | object[]} [near] Its geometry, or several, one to a square of ground in turn.
 * @property {object | object[]} [far] The same from far off.
 * @property {{ near: object, far: object }[]} [models] A tree's, each tree keeping the one chosen from where it stands.
 * @property {object} [stand] What `standPlants` draws of low growth; `grown` holds others, by the word a square was placed with.
 * @property {number} [impostor] The row of its first model in the atlas of pictures: it is a tree.
 * @property {[number, number]} [sight] For one that can hide what is looked at: the share of its height its crown begins at, and its trunk's radius.
 * @property {number} [pad] Metres past the frustum it is kept for.
 * @property {boolean} [shadow] Whether it casts one.
 * @property {boolean} [unmirrored] Not drawn in water.
 * @property {object} [leans] As `standPlants` takes it.
 */

/**
 * Makes the models of a form of tree from what a worker grew of it, for {@link addTreeForms} and the atlas (`tree-cards.js`).
 *
 * @param {object} form What is told of the form: its `kind`, and what its pictures are taken with.
 * @param {{ near: object, far: object }[]} grown The arrays of each variant, near and far (`partsArrays` of `geometry/plants/foliage.js`).
 * @returns {{ form: object, models: { near: object, far: object, impostor: object }[] }}
 */
export function treeFormOf(form, grown) {
  const models = grown.map(arrays => {
    const near = geometryOfParts(arrays.near);
    return { near, far: geometryOfParts(arrays.far), impostor: { ...form, geometry: near } };
  });
  return { form, models };
}

/**
 * Adds a mountain forest's own trees to a land's kinds, each a row of its own in the atlas after those of the kind they are like.
 *
 * @param {Object<string, CoverKind>} kinds It is added to these, under each form's `kind`.
 * @param {{ form: { kind: string, crownStart: number, trunkRadius: number, pad?: number }, models: object[] }[]} extra
 * @param {{ like: string, nearTo: (kind: string) => number }} options `like` names the kind they are otherwise as.
 */
export function addTreeForms(kinds, extra, { like, nearTo }) {
  let row = kinds[like].impostor + kinds[like].models.length;
  for (const { form, models } of extra) {
    const { kind, crownStart, trunkRadius, pad } = form;
    kinds[kind] = { ...kinds[like], models, nearTo: nearTo(kind), impostor: row, sight: [crownStart, trunkRadius], pad };
    row += models.length;
  }
}

/**
 * Raises it.
 *
 * @param {import('three').Object3D} group Takes the meshes.
 * @param {{ kind: string, tile: number, matrices: Float32Array, colours: Float32Array, grown?: string }[]} placed A square of ground's plants of one kind each.
 * @param {object} told
 * @param {Object<string, CoverKind>} told.kinds
 * @param {Promise<object> | object} told.atlas The pictures of the trees.
 * @param {object[]} [told.cells] Cells raised before, whose trees (`tree: { kind, variant }`) are drawn with these; the land's own are added to it.
 * @param {(geometry: object) => object} [told.view] Gives the geometry that is drawn, for a page that shares its buffers.
 * @param {(plants: object, crownStart: number, trunkRadius: number) => void} [told.sight] Told of the plants that can stand before what is looked at.
 * @param {number} [told.lensCap] How many times farther a long lens may draw the near models; left out, as far as it reaches.
 * @param {{ camera: import('three').PerspectiveCamera, reach: () => object, shot?: Function, lens?: number }} told.fitted How it is fitted to the view, as
 *   `createCoverFit` takes it: the batches near the eye are shown, its height counted, so that from the air the ground below is drawn as from that far.
 * @returns {Promise<ReturnType<typeof createCoverFit>>} Its `fit` and the rest.
 */
export async function raisePlantCover(
  group,
  placed,
  { kinds, atlas, cells = [], view = geometry => geometry, sight = () => {}, lensCap = Infinity, fitted },
) {
  const told = { group, view, sight },
    treeCells = [],
    coverCells = [];
  // What the level of detail is told of one cell: its meshes, optional impostor row, handover distances, bounds and frustum pad.
  const lodCell = (batch, K, impostor) => ({
    mesh: batch.mesh,
    lo: batch.far,
    impostor,
    near: K.nearTo,
    until: K.range,
    pad: K.pad,
    cx: batch.x,
    cy: batch.y,
    cz: batch.z,
    r: batch.r,
  });
  const beds = new Map(); // of each kind that is drawn as one stand: its copies, a bed to a square of ground
  for (const { kind, tile, matrices, colours, grown } of placed) {
    const look = kinds[kind];
    if (look.stand) {
      if (!beds.has(look)) beds.set(look, []);
      beds.get(look).push({ matrices, colours, models: grown ? look.grown[grown] : look.stand });
      continue;
    }
    if (look.models) {
      // a tree of several models: each keeps the one chosen from where it stands, near, far and impostor alike
      const few = matrices.length / 16 <= FEW_TREES;
      for (const { variant, matrices: chosen, colours: tinted } of splitInstanceVariants({ matrices, colours }, look.models.length, {
        salt: look.impostor,
        oneModel: few,
      })) {
        const { near, far } = look.models[variant],
          b = coverBatch(told, look, near, { matrices: chosen, colours: tinted }, true, far);
        treeCells.push(lodCell(b, look, look.impostor + variant));
      }
      continue;
    }
    const turn = tile % (Array.isArray(look.near) ? look.near.length : 1),
      near = Array.isArray(look.near) ? look.near[turn] : look.near,
      far = Array.isArray(look.far) ? look.far[turn] : look.far,
      isTree = look.impostor !== undefined,
      b = coverBatch(told, look, near, { matrices, colours }, isTree, far);
    if (isTree) treeCells.push(lodCell(b, look, look.impostor));
    else coverCells.push(lodCell(b, look, undefined));
  }
  for (const [K, squares] of beds) {
    const plants = standPlants(squares, {
      material: K.mat,
      group,
      metres: Infinity,
      leans: K.leans,
      layer: K.unmirrored ? 1 : 0,
      sight: K.sight ? mesh => sight(mesh, ...K.sight) : null,
    });
    if (plants) coverCells.push({ mesh: plants.mesh, stand: plants, near: K.nearTo, until: K.range });
  }
  // Trees (those of `cells` too) batch their far copies into 250 m squares
  // with impostors beyond; non-tree cover stays unbatched so its far twin shares source buffers with zero extra memory while still
  // using per-instance LOD and frustum culling in the same update.
  const townTrees = cells.filter(c => c.lo?.instanceMatrix);
  for (const cell of townTrees) {
    const kind = cell.tree && kinds[cell.tree.kind];
    if (!kind) continue;
    cell.impostor = kind.impostor + cell.tree.variant;
    if (kind.sight && cell.mesh?.instanceMatrix)
      sight(
        {
          geometry: cell.mesh.geometry,
          matrices: cell.mesh.instanceMatrix.array,
          count: cell.mesh.count,
          boundingSphere: cell.mesh.boundingSphere,
        },
        ...kind.sight,
      );
  }
  const batchable = [...treeCells, ...townTrees];
  const treeLod = createCellLod({
    square: TREE_SQUARE,
    compact: true,
    instanceJitter: 0.22,
    nearLensCap: lensCap, // while far -> impostor scales with the full lens
  });
  if (batchable.length) treeLod.batch(batchable, group, { impostorAtlas: await atlas });
  cells.push(...treeCells, ...coverCells);
  // Compact tree batches (near, far and impostor) set `warmWhenEmpty` so shaders compile behind loading bars;
  // unbatched cover cells still show one representative per material until the first update.
  const warmed = new Set();
  for (const cell of coverCells) {
    const mat = cell.mesh.material;
    if (warmed.has(mat)) continue;
    warmed.add(mat);
    cell.mesh.visible = true;
    if (cell.lo) cell.lo.visible = true;
  }

  return createCoverFit({ lod: treeLod, cells, isBatched: cells.length > 0, ...fitted });
}

// One batch of plants of a kind: the near model drawn at its copies, and the far one (`far`) sharing them, if the kind has one. Returns it with its middle
// and reach, for the cells to show it while the viewer is within range.
function coverBatch({ group, view, sight }, look, near, copies, grove, far) {
  const mesh = instancedMesh(view(near), look.mat, copies);
  mesh.castShadow = !!look.shadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.computeBoundingSphere();
  if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
  if (look.unmirrored) mesh.layers.set(1);
  if (look.sight)
    sight(
      {
        geometry: mesh.geometry,
        matrices: mesh.instanceMatrix.array,
        count: mesh.count,
        boundingSphere: mesh.boundingSphere,
      },
      ...look.sight,
    );
  group.add(mesh);
  let twin = null;
  if (far) {
    twin = instancedTwin(grove ? far : view(far), look.mat, mesh);
    twin.castShadow = mesh.castShadow;
    twin.userData.solidShadow = Boolean(look.models); // a far tree casts whole: its cut-out shadow would be lost in the map's texels
    twin.receiveShadow = true;
    twin.matrixAutoUpdate = false;
    twin.visible = false;
    if (look.unmirrored) twin.layers.set(1);
    group.add(twin);
  }
  const { center, radius } = mesh.boundingSphere;
  return {
    mesh,
    far: twin,
    K: look,
    x: center.x,
    y: center.y,
    z: center.z,
    r: radius,
  };
}
