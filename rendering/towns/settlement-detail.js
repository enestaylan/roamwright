/**
 * A settlement's near groups, cells and moving parts, put into the land together when ready and withdrawn together on departure.
 * The notes are the result of a builder passed to `buildOnApproach` (settlement-approach.js). Only the finished entries stay
 * alive with them, never a worker's plan.
 *
 * ```js
 * import { Group } from 'three';
 * import { settlementDetail } from 'roamwright/rendering/towns/settlement-detail.js';
 *
 * const land = { nearGroups: [], ticks: [] }, gate = new Group();
 * const notes = settlementDetail(land, { seen: [{ group: gate, x: 0, z: 0, range: 300 }], late: true });
 * notes.add(); // hidden until updateNearGroups runs
 * notes.remove();
 * ```
 *
 * @level place
 * @need bring a settlement's detail in and out as one on approach
 * @module
 */
import { listTogether } from '../../runtime/frames/listed-together.js';

/**
 * Registers the detail with the land on `add`, after the builder has finished all its steps.
 * @param {{ nearGroups: object[], coverCells?: object[], ticks?: Function[] }} land Lists the land reads each frame.
 * @param {object} detail
 * @param {{ group: object }[]} detail.seen Notes for updateNearGroups.
 * @param {object[]} [detail.cells] Near and far copies for the land's cell detail, if it has any.
 * @param {Function[]} [detail.ticks] Called once on arrival before joining the land's ticks.
 * @param {object} [detail.far] Far stand-in shown again on departure.
 * @param {boolean} [detail.late] Arriving while the land is drawn. Hide near groups until their first distance check.
 * @returns {{ add: Function, remove: Function }} A builder's notes for buildOnApproach.
 */
export function settlementDetail(land, { seen, cells = [], ticks = [], far, late = false }) {
  const lists = listTogether([
    [land.ticks, ticks],
    [land.nearGroups, seen],
    [land.coverCells, cells],
  ]);
  return {
    add() {
      for (const tick of ticks) tick();
      if (late) for (const note of seen) note.group.visible = false;
      lists.add();
    },
    remove() {
      lists.remove();
      if (far) far.visible = true;
      for (const cell of cells) {
        cell.mesh.visible = false;
        if (cell.lo) cell.lo.visible = false;
      }
    },
  };
}
