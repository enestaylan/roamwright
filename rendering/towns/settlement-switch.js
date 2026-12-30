/**
 * Each settlement's near detail or its far version, by the viewer's distance: a town (`createTowns`) gives its instanced parts up for
 * its mesh for the distance beyond its range, with a margin either way so the two do not trade places at the edge, and keeps its far
 * version while its near detail is still being built (`pending`: `createSettlementApproach`). A viewer at rest keeps no margin, so a
 * settlement standing still in view is drawn the same whatever way the viewer came to it.
 *
 * ```js
 * const settlements = createSettlementSwitch({ camera, ground: groundAt });
 * settlements.update(); // each frame
 * ```
 *
 * @level place
 * @need a town that turns into one light mesh once I am far away
 * @module
 */

import { createViewerRest } from '../../motion/visitor/viewer-rest.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

/** Metres either side of a settlement's range within which its version is kept as it is. */
export const SWITCH_MARGIN = 40;

/**
 * The switch between settlements' near detail and their far versions.
 * @param {object} options
 * @param {import('three').Camera} options.camera - The viewer.
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres, under the viewer.
 * @param {() => number} [options.rise] - Metres further a settlement's near detail stands before its far version takes over, for every
 * metre the viewer is above the ground (a flyer sees a town's near houses from further out); read at each update.
 * @param {object[]} [options.settlements] - The settlements: `{ x, z, range, town, near: Object3D[], pending?, detail?: { m, x, z, r,
 * far }[] }` (`detail`: parts drawn only within `far` metres of their edge, `r` metres round (x, z), while the town is near).
 * @param {() => void} [options.before] - Run first at each update (the approach's `approachTick`).
 * @param {number} [options.margin] - Metres either side of a range within which a version is kept ({@link SWITCH_MARGIN}).
 * @param {object} [options.rest] - When the viewer is at rest and keeps no margin (`createViewerRest`'s options).
 * @param {() => number} [options.now] - The clock, in milliseconds.
 * @returns {{ update: () => void, watch: (fn: () => void) => void, settlements: object[] }} `update()`, the settlements fitted to
 * the view (each frame, or when the preset changes); `watch(fn)`, adds what is fitted to the view whenever they are.
 */
export function createSettlementSwitch({
  camera,
  ground,
  rise = () => 0,
  settlements = [],
  before = () => {},
  margin = SWITCH_MARGIN,
  rest = {},
  now = () => performance.now(),
}) {
  const watchers = [],
    atRest = createViewerRest(rest);
  function update() {
    before();
    const { x, y, z } = camera.position,
      kept = atRest(x, y, z, now()) ? 0 : margin,
      upward = rise(),
      further = upward ? upward * Math.max(0, y - ground(x, z)) : 0; // a flyer sees a town's near houses from further out
    for (const settlement of settlements) {
      const d = Math.hypot(x - settlement.x, z - settlement.z) - further,
        far = (settlement.town.isFar ? d > settlement.range - kept : d > settlement.range + kept) || !!settlement.pending; // a near detail still being built is waited for
      if (far !== settlement.town.isFar) {
        settlement.town.setFar(far);
        for (const o of settlement.near) o.visible = !far;
      }
      if (settlement.detail)
        for (const c of settlement.detail)
          c.m.visible = !settlement.town.isFar && isInReach(c.m.visible, Math.hypot(x - c.x, z - c.z) - c.r, c.far);
    }
    for (const fn of watchers) fn();
  }
  return { update, watch: fn => watchers.push(fn), settlements };
}
