/**
 * What a running herd's look is drawn from: its cast poses put on the card, a table a level (rendering/bodies/pose-table.js).
 *
 * ```js
 * import { bindRunLook } from 'roamwright/rendering/animals/herd-run-poses.js';
 *
 * const lookOf = arrays => bindRunLook(arrays); // `arrays` from a worker's `runArrays`: bound once, however many herds draw from it
 * ```
 *
 * @level place
 * @need a running herd's look, shared by several herds
 * @module
 */

import { poseBinder } from './crowd-herd.js';
import { bindPoseTable } from '../bodies/pose-table.js';

/**
 * Binds a look's cast arrays (`runArrays`), once; every herd of that look draws from them.
 * @param {object} arrays What `runArrays` returned.
 * @returns {object} Each level's standing geometry (`stand`, and in `stands` how many ways it stands: the first poses of its table), the
 *   table itself and its rows of poses for the paces and the cues.
 */
export function bindRunLook(arrays) {
  return {
    levels: arrays.levels.map(({ stand, stands, table, paces, cues, from, most, ...skin }) => ({
      ...{ stands, paces, cues, from, most },
      stand: poseBinder(skin)(stand),
      table: bindPoseTable(table),
      upTo: paces.map((pace, i) => (i + 1 < paces.length ? Math.sqrt(pace.speed * paces[i + 1].speed) : Infinity)),
    })),
    figure: arrays.figure ?? null,
  };
}
