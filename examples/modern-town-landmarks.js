/**
 * What stands out of the town-of-today page's houses: a domed hall by the river, a stepped tower and a footbridge, each made by the
 * engine's own maker from a few numbers. A world gives makers of its own the same way.
 * @module
 */

import { quarterBounds } from 'roamwright/geometry/towns/city-skyline.js';
import { buildSuspensionBridge } from 'roamwright/geometry/towns/landmark-bridge.js';
import { buildDomedHall } from 'roamwright/geometry/towns/landmark-hall.js';
import { buildSteppedTower } from 'roamwright/geometry/towns/landmark-tower.js';

const BRIDGE = 97; // metres along the river from the town's middle to where the bridge is wanted

/**
 * Says where they stand, as `planQuarter` asks.
 *
 * @param {object} plan The town's streets.
 * @param {number} river How broad the river is, metres.
 * @returns {import('roamwright/geometry/towns/city-quarter.js').Landmark[]} The hall, the tower and the bridge.
 */
export function townLandmarks(plan, river) {
  const { x0, x1, edge } = quarterBounds(plan),
    middle = (x0 + x1) / 2,
    // the bridge goes on from the end of a street
    ends = plan.nodes.filter(({ z }) => z > edge - 12).map(({ x }) => x),
    lands = ends.reduce((best, x) => (Math.abs(x - middle - BRIDGE) < Math.abs(best - middle - BRIDGE) ? x : best));
  return [
    { make: buildDomedHall, near: [middle - 140, -32], size: [47, 47], height: 36 },
    { make: buildSteppedTower, near: [middle + 29, -174], size: [29, 29], height: 104 },
    { make: buildSuspensionBridge, at: [lands, edge + river / 2], yaw: Math.PI / 2, size: [river, 7], height: 17 },
  ];
}
