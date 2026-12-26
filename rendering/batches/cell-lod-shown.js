/**
 * Telling the far batches what is shown. A compact batch is marked to be packed afresh (`cell-lod-swap.js`); a batch that
 * hides by the table has the table's entries rewritten, one a cell where a cell's copies are shown whole and one a copy where
 * they hand over one by one. At the end of a fitting the table goes to the card once, each far batch draws the run of slots its
 * cells left visible, and each impostor batch is packed.
 *
 * @level part
 * @module
 */
import { MODE_ALL_FAR, TIER_FAR } from './cell-lod-cell.js';
import { packImpostorVisible, packNearVisible, packShadowVisible, packVisible } from './cell-lod-swap.js';

/**
 * Rewrite, in a table with an entry to a copy, the entries of a cell whose copies are shown whole: as many of them as are
 * drawn, from the first.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state..
 * @param {import('./cell-lod-cell.js').Cell} cell - The batched cell.
 * @param {number} shown - How many of the cell's copies its far batch is to draw.
 */
export function showCopiesWhole(lod, cell, shown) {
  const limit = Math.min(cell.farN, shown),
    data = lod.table.data;
  for (let k = 0; k < cell.farN; k++) {
    const show = k < limit ? 1 : 0,
      entry = cell.farOffset + k;
    if (data[entry] !== show) {
      data[entry] = show;
      lod.view.changed = true;
    }
  }
}

/**
 * Rewrite, in a table with an entry to a copy, the entries of a cell whose copies hand over one by one: those in the far tier,
 * of the copies the density left in, and all of them where the cell lies altogether within far.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state..
 * @param {import('./cell-lod-cell.js').Cell} cell - The batched cell.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record, already holding the choice.
 */
export function showCopiesByTier(lod, cell, at) {
  const tiers = at.tiers,
    data = lod.table.data,
    limit = Math.min(cell.farN, at.activeLimit);
  for (let k = 0; k < cell.farN; k++) {
    const show = k < limit && (at.mode === MODE_ALL_FAR || tiers[k] === TIER_FAR) ? 1 : 0,
      entry = cell.farOffset + k;
    if (data[entry] !== show) {
      data[entry] = show;
      lod.view.changed = true;
    }
  }
}

const LIGHT_WOOD_STEP_SQ = 3 ** 2; // square metres the eye may move before the copies near it are asked again which wood they stand on

// Whether the eye has moved far enough since a near batch was packed for its copies to be shared out again between it and its batch
// on lighter wood.
function passedLightWood({ view, nearBatches, lightBatches, nearPackedAt }, i) {
  if (!lightBatches[i] || !(nearBatches[i].count + lightBatches[i].count)) return false;
  const at = nearPackedAt[i];
  return (at.x - view.cx) ** 2 + (at.y - (view.cy ?? 0)) ** 2 + (at.z - view.cz) ** 2 > LIGHT_WOOD_STEP_SQ;
}

/**
 * End a fitting: the table goes to the card if any entry changed, each far batch draws what its cells left visible (a compact
 * batch packs its visible copies where it was marked), each impostor batch is packed where a cell of it changed, and the tiers
 * can be held from now on.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {boolean} [deferImpostors=false] - When true, leaves dirty impostor batches for a later `flushImpostors(lod)` call.
 */
export function endUpdate(lod, deferImpostors = false) {
  const { table, view, batches, nearBatches, shadowBatches } = lod;
  if (view.changed && table.tex) table.tex.needsUpdate = true;
  let repacked = false;
  if (lod.compact && nearBatches) {
    for (let i = 0; i < nearBatches.length; i++) {
      if (!lod.nearDirty[i] && !passedLightWood(lod, i)) continue;
      packNearVisible(lod, i);
      lod.nearDirty[i] = 0;
      repacked = true;
    }
  }
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    if (!lod.compact) {
      batch.count = lod.drawEnds[i];
      batch.visible = lod.drawEnds[i] > 0;
    } else {
      if (lod.dirty[i]) {
        packVisible(lod, i);
        lod.dirty[i] = 0;
        repacked = true;
      }
      batch.visible = batch.count > 0;
    }
  }
  if (lod.compact && shadowBatches) {
    for (let i = 0; i < shadowBatches.length; i++) {
      if (lod.shadowDirty[i]) {
        packShadowVisible(lod, i);
        lod.shadowDirty[i] = 0;
      }
    }
  }
  if (repacked) for (const markStale of lod.mirrorsStale) markStale();
  if (!deferImpostors) flushImpostors(lod);
  lod.hasSnapshot = true;
}

/**
 * Packs any dirty impostor batches deferred by an earlier `endUpdate(lod, true)` call.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 */
export function flushImpostors(lod) {
  const { impostorBatches } = lod;
  for (let i = 0; i < impostorBatches.length; i++) {
    if (lod.impDirty[i]) {
      packImpostorVisible(lod, i);
      lod.impDirty[i] = 0;
    }
  }
}
