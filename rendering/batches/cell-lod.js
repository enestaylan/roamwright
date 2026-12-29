/**
 * Level of detail for scattered things laid out in cells (trees, scrub, rocks, reeds). Each cell has a detailed instanced mesh for
 * near and, most of them, a low-detail instanced copy for far (plus optional 8-heading billboard impostors beyond the far mesh).
 * Hundreds of far cells hold a handful of instances each, and each would be a draw call in every pass, so the far copies are batched:
 * one instanced mesh per kind and square of ground.
 *
 * Each shadow-casting far batch mesh sets `mesh.userData.partShown = true` to mark that inactive instances are culled by its
 * `customDepthMaterial` / `customDistanceMaterial` (or packed dynamically in `compact` mode), so external depth passes (such as
 * sky-occlusion renderers) can recognise partially populated batches.
 *
 * When `instanceJitter > 0` or `impostorAtlas` is supplied, cells opt into per-instance hashed handover distances (`near -> far -> impostor`)
 * so each tree transitions at its own deterministic jittered distance and no hard LOD ring ever shows. `update` also accepts
 * `{ lensScale, holdHandover, farDistance, impostorDistance }` so narrow-FOV camera shots promote background stands and hold active
 * LOD tiers steady between cuts. See `DEFAULT_CELL_LOD_OPTIONS` (`rendering/batches/cell-lod-options.js`) for every option and its units.
 *
 * The work is shared among the modules beside this one: a cell's record (`cell-lod-cell.js`), the batching of the far copies
 * and the impostors (`cell-lod-batch.js`), their materials (`cell-lod-far-material.js`), the handover edges (`cell-lod-edges.js`)
 * and the choice of what each cell shows (`cell-lod-tiers.js`), setting meshes to the choice and packing the batches
 * (`cell-lod-swap.js`), and telling the batches and the table of it (`cell-lod-shown.js`). This factory holds the level of
 * detail's state and puts the steps in order.
 *
 * ```js
 * const lod = createCellLod({ square: 60 });
 * const [near, far] = [new THREE.IcosahedronGeometry(1, 3), new THREE.IcosahedronGeometry(1, 0)].map(shape => new THREE.InstancedMesh(shape, material, 8));
 * const cells = [{ mesh: near, lo: far, cx: 0, cz: -30, r: 10 }]; // one of many squares of the field
 * lod.batch(cells, scene);
 * lod.update(cells, eye.x, eye.z, 400, 80, 1); // each frame: out to 400 m, in full within 80
 * ```
 *
 * @level part
 * @need a forest or a field of rocks that is detailed near and light far away
 * @module
 */
import { createNearShade } from './instance-pack.js';
import { lodOf } from './cell-lod-cell.js';
import { batchCells } from './cell-lod-batch.js';
import { createFarMaterials } from './cell-lod-far-material.js';
import { createFrustumState, prepareFrustum, resetFrustumState } from './cell-lod-frustum.js';
import { showCell } from './cell-lod-tiers.js';
import { endUpdate, flushImpostors as flushLodImpostors } from './cell-lod-shown.js';
import { resolveCellLodOptions } from './cell-lod-options.js';

/**
 * The state of one level of detail: its options, what batching has made, and, made once and filled in afresh at each fitting so
 * that a frame allocates nothing, the view, the place of the cell being fitted, its handover edges and its choice.
 * @typedef {object} CellLodState
 * @property {number} square - Metres: the side of the square of ground a far batch covers.
 * @property {boolean} compact - Whether the far batches pack their visible copies instead of hiding the rest in the shader.
 * @property {number} tableWidth - Texels across the table of what is shown.
 * @property {number} thinFrom - The share of the distance past which cells that hold a full count are thinned.
 * @property {number} thinTo - The share of them kept there.
 * @property {boolean} thinImpostors - Whether cells with impostors are thinned too.
 * @property {number} jitter - The handover jitter asked for, in [0, 0.45]; 0 leaves each to `defaultJitter`.
 * @property {number} defaultJitter - The jitter used where none was asked for.
 * @property {number} nearHysteresis - Metres of hysteresis at the `near -> far` edge.
 * @property {number} farHysteresis - Metres of hysteresis at the `far -> impostor` edge.
 * @property {number} impostorHysteresis - Metres of hysteresis at the impostors' outer edge.
 * @property {number} farDistanceShare - The `far -> impostor` distance as a multiple of the distance, where none is given.
 * @property {number} impostorDistanceShare - The impostors' outer distance as a multiple of it.
 * @property {number} nearLensCap - The most a long lens stretches the `near -> far` distance by.
 * @property {number} impostorLensCap - The most a long lens stretches the impostors' outer distance by.
 * @property {number} frustumMargin - Degrees added to `camera.fov` when building a culling frustum.
 * @property {number} frustumPad - Default sphere padding radius in metres for frustum culling.
 * @property {number} frustumRefitCos - Cosine of the camera turn angle during `holdHandover` that triggers a frustum refresh.
 * @property {number} frustumRefitMetresSq - Squared camera movement distance during `holdHandover` that triggers a frustum refresh.
 * @property {import('./cell-lod-frustum.js').FrustumState} frustum - Reusable frustum-culling state.
 * @property {number} impostorSquare - Metres: the side of the square of ground an impostor batch covers.
 * @property {{ data: Float32Array | null, tex: THREE.DataTexture | null }} table - The table of what is shown: one entry a
 *   cell, or a copy where copies hand over one by one.
 * @property {{ value: THREE.Texture | null }} shown - The table, as the uniform the far materials and the far shadow body share.
 * @property {Array<THREE.InstancedMesh>} nearBatches - The near batches of a compact level of detail.
 * @property {Array<THREE.InstancedMesh | null>} lightBatches - Beside each, the batch that draws its copies a little way off on
 *   lighter wood, where the model has a lighter twin (`geometry/meshes/geometry-view.js`).
 * @property {Array<THREE.Vector3>} nearPackedAt - Where the eye was when each was packed.
 * @property {Array<Array<object>>} nearMembers - For each, the cells packed into it.
 * @property {Array<THREE.InstancedMesh>} mirrorBatches - The batches a planar mirror draws in their place.
 * @property {Array<() => void>} mirrorsStale - For each, what tells it that the cells show other copies.
 * @property {Array<THREE.InstancedMesh>} shadowBatches - The batches of shade alone.
 * @property {Array<Array<object>>} shadowMembers - For each, the cells packed into it.
 * @property {ReturnType<typeof createNearShade>} nearShade - What the near sun's map can hold.
 * @property {Array<THREE.InstancedMesh | null>} solidBatches - For each, where its material is cut out, the batch its far copies cast whole through.
 * @property {Uint8Array | null} nearDirty - For each near batch, whether it is to be packed afresh.
 * @property {Uint8Array | null} shadowDirty - For each batch of shade, the same.
 * @property {Array<THREE.InstancedMesh>} batches - The far batches.
 * @property {Array<Array<object>>} members - For each compact far batch, the cells packed into it.
 * @property {Array<object>} impostorBatches - The impostor batches.
 * @property {Array<Array<object>>} impostorMembers - For each impostor batch, the cells packed into it.
 * @property {object | null} activeAtlas - The impostor atlas in use: the one given at the last batching, else at the making.
 * @property {THREE.Material | null} sharedImpostorMaterial - The one material every impostor batch draws with.
 * @property {ReturnType<import('./cell-lod-far-material.js').createFarMaterials>} materials - The far batches' materials.
 * @property {Int32Array | null} drawEnds - For each far batch, the end of the run of slots its visible cells reach.
 * @property {Uint8Array | null} dirty - For each compact far batch, whether it is to be packed afresh.
 * @property {Uint8Array | null} impDirty - For each impostor batch, whether it is to be packed afresh.
 * @property {boolean} perInstanceTable - Whether the table has an entry to each copy rather than to each cell.
 * @property {boolean} hasSnapshot - Whether a fitting has been made, so a shot can be held from it.
 * @property {object} view - The last fitting's view: the camera's `cx`, `cz` and `cy` (metres; `cy` undefined when height is not
 *   counted), the `distance` and `detail` (metres), the `density`, the `rangeScale`, the `lensScale`, the handover distances
 *   `farToImp` and `impMax` (metres), the `impLensBoost`, and whether the table `changed`.
 * @property {object} place - Where the cell being fitted lies: `horizontalSq`, `rawHorizDist` and `detailDistance` (metres),
 *   and whether it `hasFar` and `hasImp`.
 * @property {import('./cell-lod-edges.js').HandoverEdges} edges - The handover edges of the cell being fitted.
 * @property {import('./cell-lod-tiers.js').TierChoice} choice - The choice made for the cell being fitted.
 */

/**
 * A level of detail for scattered things laid out in cells.
 * @typedef {object} CellLod
 * @property {typeof batchCells} batch - Batches the far copies of cells into a group (`cell-lod-batch.js`), without its first
 *   argument.
 * @property {(cells: Array<object>, cx: number, cz: number, distance: number, detail: number, density: number, cy?: number, rangeScale?: number, updateOptions?: object) => void} update -
 *   Fits every cell to the camera, as `update` below documents.
 * @property {Array<THREE.InstancedMesh>} batches - The far batch meshes made so far.
 * @property {Array<object>} impostorBatches - The impostor batches made so far.
 * @property {() => void} resetHandover - Clears the held handover state, so that the next `update` fits every cell afresh.
 */

/**
 * Make a level of detail for scattered things laid out in cells.
 * @param {Partial<import('./cell-lod-options.js').DEFAULT_CELL_LOD_OPTIONS>} [options] Cell-LOD configuration overrides.
 * @returns {CellLod}
 */
export function createCellLod(options = {}) {
  const {
      square,
      compact,
      tableWidth,
      thinFrom,
      thinTo,
      thinImpostors,
      jitter,
      defaultJitter,
      nearHysteresis,
      farHysteresis,
      impostorHysteresis,
      farDistanceShare,
      impostorDistanceShare,
      nearLensCap,
      impostorLensCap,
      frustumMargin,
      frustumPad,
      frustumRefitCos,
      frustumRefitMetresSq,
      impostorAtlas,
      impostorSquare,
    } = resolveCellLodOptions(options),
    shown = { value: null }; // the table, as the uniform the far materials and the far shadow body share
  /** @type {CellLodState} */
  const lod = {
    square,
    compact,
    tableWidth,
    thinFrom,
    thinTo,
    thinImpostors,
    jitter,
    defaultJitter,
    nearHysteresis,
    farHysteresis,
    impostorHysteresis,
    farDistanceShare,
    impostorDistanceShare,
    nearLensCap,
    impostorLensCap,
    frustumMargin,
    frustumPad,
    frustumRefitCos,
    frustumRefitMetresSq,
    impostorSquare,
    frustum: createFrustumState(),
    table: { data: null, tex: null },
    shown,
    nearBatches: [],
    lightBatches: [],
    nearPackedAt: [],
    nearMembers: [],
    mirrorBatches: [],
    mirrorsStale: [],
    batches: [],
    members: [],
    shadowBatches: [],
    shadowMembers: [],
    solidBatches: [],
    nearShade: createNearShade(),
    impostorBatches: [],
    impostorMembers: [],
    activeAtlas: impostorAtlas,
    sharedImpostorMaterial: null,
    materials: createFarMaterials({ compact, tableWidth, shown }),
    drawEnds: null,
    dirty: null,
    nearDirty: null,
    shadowDirty: null,
    impDirty: null,
    perInstanceTable: false,
    hasSnapshot: false,
    view: {
      cx: 0,
      cz: 0,
      cy: undefined,
      distance: 0,
      detail: 0,
      density: 1,
      rangeScale: 1,
      lensScale: 1,
      farToImp: 0,
      impMax: 0,
      impLensBoost: 1,
      light: null,
      sharesNear: true,
      changed: false,
    },
    place: {
      horizontalSq: 0,
      rawHorizDist: 0,
      detailDistance: 0,
      hasFar: false,
      hasImp: false,
      frustumState: 2,
      pad: 0,
      shadowRangeSq: 0,
    },
    edges: {
      near: 0,
      far: 0,
      imp: 0,
      jitter: 0,
      nearMin: 0,
      nearMax: 0,
      farMin: 0,
      farMax: 0,
      impMin: 0,
      impMax: 0,
      nearHyst: 0,
      farHyst: 0,
    },
    choice: { mode: 0, was: 0, near: 0, far: 0, imp: 0, nearChanged: false, farChanged: false, impChanged: false },
  };

  /**
   * Batch the far copies of `cellList` (taken out of their parents) into `parent` and, when an `impostorAtlas` is configured,
   * build spatial impostor batches for cells tagged with an `impostor` species index.
   *
   * @param {Array<object>} cellList Cells to batch.
   * @param {THREE.Object3D} parent Group receiving the merged far and impostor batches.
   * @param {object} [batchOptions]
   * @param {object} [batchOptions.impostorAtlas] Optional atlas overriding `options.impostorAtlas`.
   * @returns {Array<THREE.InstancedMesh>} The created far batch meshes.
   */
  function batch(cellList, parent, batchOptions) {
    return batchCells(lod, cellList, parent, batchOptions);
  }

  /**
   * Each frame: near cells show their detailed mesh, far ones their batched copy (and optional billboard impostors beyond).
   *
   * @param {Array<object>} cells Cell list.
   * @param {number} cx Camera world X.
   * @param {number} cz Camera world Z.
   * @param {number} distance Metres past which standard cells are culled.
   * @param {number} detail Metres within which the detailed `near` mesh is drawn.
   * @param {number} density Share of instances kept (`0..1`).
   * @param {number} [cy] Optional camera world Y to include altitude in the `near -> far` distance.
   * @param {number} [rangeScale=1] Quality multiplier scaling all thresholds and cell radii.
   * @param {object} [updateOptions]
   * @param {number} [updateOptions.lensScale=1] Perspective magnification (`detailLens(camera, refFov)`) scaling LOD handover distances.
   * @param {boolean} [updateOptions.holdHandover=false] When `true`, locks active LOD tiers during a held scene shot until the next cut
   *   (while still refreshing frustum visibility if `camera` turns or moves past the frustum margin).
   * @param {number} [updateOptions.farDistance] Metres at which impostor-enabled cells hand over `far -> impostor` (defaults to `distance * 0.3`).
   * @param {number} [updateOptions.impostorDistance] Metres past which impostor-enabled cells cull (defaults to `distance * 2.2`).
   * @param {import('three').PerspectiveCamera | null} [updateOptions.camera] Optional camera for margin-padded cell and per-instance frustum culling.
   * @param {import('three').Frustum | null} [updateOptions.frustum] Optional explicit culling frustum overriding `camera`.
   * @param {number} [updateOptions.shadowRange=0] Metres around the camera within which shadow-casting cells/instances stay unculled outside the frustum.
   * @param {{ x: number, y: number, z: number } | null} [updateOptions.lightDirection] The unit way towards the light whose near shadow map
   *   is drawn: a compact level of detail then leaves out of it the cells whose shade falls nowhere in view.
   * @param {{ x: number, y: number, z: number } | null} [updateOptions.shadowMiddle] The middle of that map's box; the eye where it is
   *   not given.
   * @param {boolean} [updateOptions.sharesNear=true] Whether a copy hands over at its cell's `nearShare` of the distance; false keeps every one near all the way.
   * @param {number} [updateOptions.frustumMargin] Degrees added to `camera.fov` for frustum culling (defaults to `options.frustumMargin`).
   * @param {number} [updateOptions.frustumPad] Default sphere padding radius in metres for frustum culling (defaults to `options.frustumPad`).
   */
  function update(cells, cx, cz, distance, detail, density, cy, rangeScale = 1, updateOptions) {
    const view = lod.view;
    view.lensScale = Math.max(0.25, updateOptions?.lensScale ?? 1);
    if (lod.sharedImpostorMaterial) {
      lod.sharedImpostorMaterial.userData.impostorUniforms.uImpLens.value.x = 1 / view.lensScale;
    }
    // 1. the view of this fitting; while a shot is held, every cell keeps the tier it was given at the last fitting
    //    unless a culling camera turned or moved past its margin (in which case only frustum visibility refreshes).
    const held = Boolean(updateOptions?.holdHandover && lod.hasSnapshot);
    prepareFrustum(lod.frustum, lod, updateOptions, held);
    if (held && (!lod.frustum.active || !lod.frustum.needsRefresh)) return;
    view.cx = cx;
    view.cz = cz;
    view.cy = cy;
    view.distance = distance;
    view.detail = detail;
    view.density = density;
    view.rangeScale = rangeScale;
    view.changed = false;
    view.light = updateOptions?.lightDirection ?? null;
    view.sharesNear = updateOptions?.sharesNear ?? true;
    lod.nearShade.aim(lod.frustum.shadowRange, { x: cx, y: cy ?? 0, z: cz }, view.light, updateOptions?.shadowMiddle);
    view.farToImp = updateOptions?.farDistance ?? distance * lod.farDistanceShare;
    view.impMax = updateOptions?.impostorDistance ?? distance * lod.impostorDistanceShare;
    view.impLensBoost = Math.max(1, Math.min(view.lensScale, lod.impostorLensCap));
    if (lod.drawEnds) lod.drawEnds.fill(0);
    // 2. each cell is fitted to it
    for (let i = 0; i < cells.length; i++) showCell(lod, cells[i], lodOf(cells[i]));
    // 3. the batches and the table are told
    endUpdate(lod, Boolean(updateOptions?.deferImpostors));
  }

  /** Flushes any dirty impostor batches deferred by `update(..., { deferImpostors: true })`. */
  function flushImpostors() {
    flushLodImpostors(lod);
  }

  /** Clears held handover state so the next `update` recomputes immediately even if `holdHandover` is set. */
  function resetHandover() {
    lod.hasSnapshot = false;
    resetFrustumState(lod.frustum);
  }

  return {
    batch,
    update,
    flushImpostors,
    nearBatches: lod.nearBatches,
    lightBatches: lod.lightBatches,
    batches: lod.batches,
    mirrorBatches: lod.mirrorBatches,
    shadowBatches: lod.shadowBatches,
    solidBatches: lod.solidBatches,
    impostorBatches: lod.impostorBatches,
    resetHandover,
  };
}
