/**
 * A cell's record for level of detail: where the cell lies and how far it is drawn, and, for a cell whose copies hand over one
 * by one, each copy's place and the hashes that fix the distance it hands over at (`rendering/batches/cell-lod.js`).
 *
 * @level part
 * @module
 */
import { noteFarForm, noteStanding } from '../../runtime/frames/detail-forms.js';
import { hashCoords2D } from './tree-impostor-row.js';

/** The tiers a copy is drawn in: not at all, as its detailed model, as its low-detail copy, as a billboard impostor. */
export const TIER_HIDDEN = 0,
  TIER_NEAR = 1,
  TIER_FAR = 2,
  TIER_IMPOSTOR = 3;

/**
 * How a cell's copies are shared among the tiers: `MODE_NONE` when they all stand in one tier (near, or none), `MODE_ALL_FAR`
 * and `MODE_ALL_IMPOSTOR` when that tier is the far copy or the impostor, and `MODE_MIXED` when the copies are split between them.
 */
export const MODE_NONE = 0,
  MODE_ALL_FAR = 1,
  MODE_ALL_IMPOSTOR = 2,
  MODE_MIXED = 3;

/** In a copy's `shadowMask`: it stands within the near shadow map's reach and its shade may fall into view. 0 is out of that reach. */
export const CASTS_IN_VIEW = 1;
/** In a copy's `shadowMask`: within reach, but its shade falls nowhere in view; held for the passes that look from above. */
export const CASTS_AROUND = 2;

/**
 * A cell: one place's scattered things, as the level of detail is given them. Batching then numbers its far copy and its slots.
 * @typedef {object} Cell
 * @property {THREE.Object3D} mesh - The cell's near object: an instanced mesh of its detailed copies, or a whole object (a
 *   group, or one mesh on its own) that is shown whole or not at all.
 * @property {THREE.Object3D} [lo] - The cell's low-detail copy: an instanced mesh of the same copies while it is batched (and
 *   taken away then), or one left unbatched; a far object that is not instanced cannot show a share of the copies.
 * @property {ReturnType<import('../plants/plant-stand.js').standPlants>} [stand] - The stand of plants it is, where it is one: only its
 *   distances are fitted, and where it lies does not count.
 * @property {number} cx - Cell centre X in metres.
 * @property {number} [cy] - Cell centre Y in metres (0 where not given).
 * @property {number} cz - Cell centre Z in metres.
 * @property {number} r - Cell radius in metres.
 * @property {number} [until] - Metres past which the cell is not drawn, however far the distance reaches.
 * @property {number} [near] - Metres within which every copy keeps its detailed model.
 * @property {number} [nearLeast] - Metres within which it keeps it however little detail the view asks for.
 * @property {Float32Array} [nearShare] - For each copy the share of that distance at which it hands over already, 0 to 1: less where copies stand so thick that each hides the next.
 * @property {number} [full] - How many copies the cell holds in full, where the density thins it; else every copy is kept.
 * @property {number} [pad] - Optional frustum-culling sphere padding radius in metres for this cell's instances (defaults to `frustumPad`).
 * @property {number} [impostor] - Index of the cell's kind in the impostor atlas, where it has impostors.
 * @property {CellRecord} [lod] - The cell's record, made the first time the cell is fitted or batched.
 * @property {number} [far] - The cell's number among the cells of its batching.
 * @property {number} [farN] - The copies in its far copy.
 * @property {number} [farStart] - The first of its run of slots in its far batch.
 * @property {number} [farOffset] - The first of its copies' entries in a table with an entry to a copy.
 * @property {number} [farBatch] - The index of its far batch.
 * @property {number} [impBatch] - The index of its impostor batch.
 */

/**
 * The cell's record, made the first time it is asked for and kept on it (`cell.lod`), of one shape for every cell.
 * @typedef {object} CellRecord
 * @property {number} cx - Cell centre X in metres.
 * @property {number} cy - Cell centre Y in metres.
 * @property {number} cz - Cell centre Z in metres.
 * @property {number} r - Cell radius in metres.
 * @property {number} until - Metres past which the cell is not drawn, however far the distance reaches.
 * @property {number} near - Metres within which every copy keeps its detailed model.
 * @property {number} nearLeast - Metres within which it keeps it however little detail the view asks for.
 * @property {Float32Array | null} nearShare - Each copy's share of the distance to its `near -> far` edge; null where all go the whole way.
 * @property {number} batch - Index of the cell's far batch among the level of detail's, or -1 when it has none.
 * @property {number} impBatch - Index of the cell's impostor batch, or -1 when it has none.
 * @property {number} species - Index of the cell's kind in the impostor atlas, or -1 when it has none.
 * @property {import('three').InstancedBufferAttribute | null} sourceMatrix - The near mesh's own instance matrices (their
 *   source), or null for a cell that is not instanced.
 * @property {import('three').InstancedBufferAttribute | null} sourceColor - The near mesh's own instance colours.
 * @property {number} total - The cell's copies.
 * @property {Float32Array | null} px - Each copy's world X in metres (once it has handed over).
 * @property {Float32Array | null} py - Each copy's world Y in metres.
 * @property {Float32Array | null} pz - Each copy's world Z in metres.
 * @property {Float32Array | null} hNear - Each copy's hash for its `near -> far` distance.
 * @property {Float32Array | null} hFar - Each copy's hash for its `far -> impostor` distance.
 * @property {Float32Array | null} hImp - Each copy's hash for its `impostor -> hidden` distance.
 * @property {Uint8Array | null} tiers - Each copy's tier as it was last fitted.
 * @property {import('three').InstancedBufferAttribute | null} nearMatrix - The matrices of the copies drawn near, packed; null
 *   while all or none of them are.
 * @property {import('three').InstancedBufferAttribute | null} nearColor - Their colours, packed.
 * @property {import('three').InstancedBufferAttribute | null} loMatrix - The matrices of the copies drawn by an unbatched far copy,
 *   packed.
 * @property {import('three').InstancedBufferAttribute | null} loColor - Their colours, packed.
 * @property {number} mode - How the copies are shared among the tiers (a `MODE_…`).
 * @property {number} activeLimit - How many of the copies the density leaves in.
 * @property {number} nearCount - Copies drawn near.
 * @property {number} farCount - Copies drawn far.
 * @property {number} impCount - Copies drawn as impostors.
 * @property {Uint8Array | null} shadowMask - Which copies stand within the near shadow map's reach (`CASTS_IN_VIEW`, `CASTS_AROUND`), where not all of them do.
 * @property {number} shadowCount - How many of them do.
 * @property {boolean} shadowAll - Whether all of them do.
 * @property {boolean} shadowSeen - Whether the cell's shade may fall into view.
 * @property {import('three').Box3} [box] - What its copies stand in, reckoned when a mirror first asks.
 * @property {number} away - Metres on the ground from the eye to the cell's middle, as last fitted.
 * @property {boolean} castsShadow - Whether this cell's mesh casts shadows.
 * @property {number} pad - Per-cell frustum padding radius in metres, or -1 to use the LOD default.
 */

/**
 * The cell's record, made the first time it is asked for.
 * @param {Cell} cell - The cell.
 * @returns {CellRecord}
 */
export function lodOf(cell) {
  if (cell.lod) return cell.lod;
  // A cell whose near object is not instanced (a group, or one mesh on its own) has no copies to hand over one by one: it
  // keeps no source matrices, and update shows it whole or not at all, by distance.
  const sourceMatrix = cell.mesh?.instanceMatrix ?? null,
    sourceColor = sourceMatrix ? (cell.mesh.instanceColor ?? null) : null;
  cell.lod = {
    cx: cell.cx,
    cy: cell.cy ?? 0,
    cz: cell.cz,
    r: cell.r,
    until: cell.until ?? Infinity,
    near: cell.near ?? Infinity,
    nearBatch: cell.nearBatch ?? -1,
    nearLeast: cell.nearLeast ?? -Infinity,
    nearShare: cell.nearShare ?? null,
    batch: cell.farBatch ?? -1,
    shadowBatch: cell.shadowBatch ?? -1,
    impBatch: cell.impBatch ?? -1,
    species: typeof cell.impostor === 'number' ? cell.impostor : -1,
    sourceMatrix,
    sourceColor,
    total: sourceMatrix ? sourceMatrix.count : 0,
    px: null,
    py: null,
    pz: null,
    hNear: null,
    hFar: null,
    hImp: null,
    tiers: null,
    shadowMask: null,
    nearMatrix: null,
    nearColor: null,
    loMatrix: null,
    loColor: null,
    mode: MODE_NONE,
    activeLimit: 0,
    nearCount: 0,
    farCount: 0,
    impCount: 0,
    shadowCount: 0,
    shadowAll: false,
    shadowSeen: false,
    away: 0,
    castsShadow: Boolean(cell.mesh?.castShadow),
    pad: typeof cell.pad === 'number' ? cell.pad : -1,
  };
  const at = cell.lod;
  if (cell.mesh) {
    // where the density thins a cell, as many as it left in when it was last fitted
    const copies = () => [{ matrices: sourceMatrix.array, count: cell.full === undefined ? at.total : at.activeLimit || at.total }];
    noteStanding(cell.mesh, sourceMatrix ? copies : null);
    if (cell.lo) noteFarForm(cell.lo);
  }
  return at;
}

/**
 * Work out once, and keep on the cell's record, each copy's world place and the hashes of its handover distances, for a cell
 * whose copies hand over one by one.
 * @param {Cell} cell - The cell.
 * @param {CellRecord} at - The cell's record.
 */
export function ensureInstanceMetadata(cell, at) {
  if (at.px) return;
  const srcMat = at.sourceMatrix.array,
    total = at.total,
    px = new Float32Array(total),
    py = new Float32Array(total),
    pz = new Float32Array(total),
    hNear = new Float32Array(total),
    hFar = new Float32Array(total),
    hImp = new Float32Array(total);
  for (let k = 0; k < total; k++) {
    const mOff = k * 16,
      x = srcMat[mOff + 12],
      y = srcMat[mOff + 13],
      z = srcMat[mOff + 14],
      ix = Math.round(x * 13),
      iz = Math.round(z * 13);
    px[k] = x;
    py[k] = y;
    pz[k] = z;
    hNear[k] = hashCoords2D(ix, iz, 101 + k);
    hFar[k] = hashCoords2D(ix, iz, 307 + k);
    hImp[k] = hashCoords2D(ix, iz, 613 + k);
  }
  at.px = px;
  at.py = py;
  at.pz = pz;
  at.hNear = hNear;
  at.hFar = hFar;
  at.hImp = hImp;
  at.tiers = new Uint8Array(total);
}
