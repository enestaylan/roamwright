/**
 * Ground that is bare for a time and then grown over again: the strips a camp, a market or a field of battle keeps clear while it stands. The grass over
 * each is laid afresh as it is trodden bare or grows again, and only there.
 *
 * ```js
 * import { indexRoads } from 'roamwright/geometry/towns/road-index.js';
 * import { createRegrowth } from 'roamwright/rendering/plants/regrowth.js';
 *
 * const index = indexRoads([]); // what the grass keeps off
 * const patch = { refresh: (x0, z0, x1, z1) => console.log('laid again', x0, z0, x1, z1) }; // a tuft patch
 * const camp = { from: 3, strips: [{ w: 40, pts: [[0, 0], [60, 0]] }] };
 * const settle = createRegrowth({ index, patch, groups: [camp], margin: 4 });
 * settle(({ from }) => from <= 2); // whether each stands: on the second day the camp has not come yet
 * ```
 *
 * @level part
 * @need a meadow that is trodden bare where a camp stands and grows over again when it has gone
 * @module
 */

/**
 * Makes what lays them bare and lets them grow.
 *
 * @template {{ strips: { pts: number[][], w: number }[] }} Group
 * @param {object} options
 * @param {{ add: Function }} options.index What the grass asks where it may stand (`indexRoads`).
 * @param {{ refresh: (x0: number, z0: number, x1: number, z1: number) => void }} options.patch The grass (`plant-tuft-patch.js`).
 * @param {Group[]} options.groups What each keeps bare, as roads.
 * @param {number} [options.margin=0] Metres the grass keeps from a strip's edge.
 * @returns {(stands: (group: Group) => boolean) => void} Asks of each whether it stands now, and lays again the grass of those that have come or gone.
 */
export function createRegrowth({ index, patch, groups, margin = 0 }) {
  const strips = groups.flatMap(group => group.strips.map(strip => ({ group, bare: index.add([strip], false) })));
  return stands => {
    for (const { group, bare } of strips) {
      if (!(stands(group) ? bare.restore() : bare.remove())) continue;
      const [x0, z0, x1, z1] = bare.bounds;
      patch.refresh(x0 - margin, z0 - margin, x1 + margin, z1 + margin);
    }
  };
}
