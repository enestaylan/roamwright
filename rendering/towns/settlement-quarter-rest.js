/**
 * A quarter stream's blocks once the viewer is at rest: what they hold is then what lies within reach of where the viewer stands, the
 * same whatever way it came, however many workers built the blocks, in what order and at what frame rate. Kept margins and the far
 * budget's latch would keep what the way left; at rest both go, and the far budget goes to the nearest blocks of every quarter
 * (`createQuarterStream`).
 *
 * @level place
 * @module
 */

import { createViewerRest } from '../../motion/visitor/viewer-rest.js';

/**
 * The rest of a quarter stream's viewer, and the far budget's order while it rests.
 * @param {object} options
 * @param {object[]} options.quarters - The stream's quarters: each its blocks (`list`) and `floor`, the metres from the viewer to its
 * nearest block wanted in a shell it lacks and not being built (written by its `nearest`).
 * @param {number} options.small - The bits of a kit's small parts (`blockReach`'s `SMALL`).
 * @param {object} [options.rest] - When the viewer is at rest (`createViewerRest`'s options).
 * @returns {{ look: Function, floor: () => number, settle: Function }} `look(x, y, z, now, budgeted)`, each frame before the
 * quarters' turns: whether the viewer is at rest; `floor()`, the metres to the nearest block of any quarter wanted in a shell it
 * lacks when last settled (no fresh shell is begun for a block farther: Infinity unless at rest with a budget);
 * `settle(budgetBytes, blockBytes, pendingBytes)`, after the quarters' turns at rest with a budget: the farthest shell of all
 * quarters gives way to a nearer block waiting for the budget, or to keep the card within it.
 */
export function createQuarterRest({ quarters, small, rest = {} }) {
  const atRest = createViewerRest(rest);
  let floor = Infinity;
  function look(x, y, z, now, budgeted) {
    const still = atRest(x, y, z, now);
    if (!still || !budgeted) floor = Infinity;
    return still;
  }
  function settle(budgetBytes, blockBytes, pendingBytes) {
    let farthest = null,
      next = Infinity;
    for (let i = 0; i < quarters.length; i++) {
      const quarter = quarters[i];
      next = Math.min(next, quarter.floor);
      // as the blocks stand after every quarter's turn: one finished since its quarter looked is counted
      for (let j = 0; j < quarter.list.length; j++) {
        const c = quarter.list[j];
        if (c.held && !(c.held & small) && !c.building && c.rank > (farthest?.rank ?? -1)) farthest = c;
      }
    }
    floor = next;
    if (!farthest || farthest.fading) return; // the farthest is still dissolving in: it is weighed once it stands
    if ((blockBytes + pendingBytes >= budgetBytes && farthest.rank > next) || blockBytes - farthest.bytes >= budgetBytes)
      farthest.quarter.drop(farthest, farthest.held);
  }
  return { look, floor: () => floor, settle };
}
