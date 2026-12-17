// Each settlement's near detail or its far version, by the viewer's distance: a town (`createTowns`) gives its instanced parts
// up for its mesh for the distance beyond its range, with a margin either way so the two do not trade places at the edge, and
// keeps its far version while its near detail is still being built (`pending`: `createSettlementApproach`). A viewer at rest
// keeps no margin, so a settlement standing still in view is drawn the same whatever way the viewer came to it.
import { createViewerRest } from '../motion/viewer-rest.js';

/** Metres either side of a settlement's range within which its version is kept as it is. */
export const SWITCH_MARGIN = 40;

/**
 * The switch between settlements' near detail and their far versions.
 * @param {object} o
 * @param {import('three').Camera} o.camera - The viewer.
 * @param {(x: number, z: number) => number} o.ground - The ground's height in metres, under the viewer.
 * @param {() => number} [o.rise] - Metres further a settlement's near detail stands before its far version takes over, for every
 * metre the viewer is above the ground (a flyer sees a town's near houses from further out); read at each update.
 * @param {object[]} [o.settlements] - The settlements: `{ x, z, range, town, near: Object3D[], pending?, detail?: { m, x, z, r,
 * far }[] }` (`detail`: parts drawn only within `far` metres of their edge, `r` metres round (x, z), while the town is near).
 * @param {() => void} [o.before] - Run first at each update (the approach's `approachTick`).
 * @param {number} [o.margin] - Metres either side of a range within which a version is kept ({@link SWITCH_MARGIN}).
 * @param {object} [o.rest] - When the viewer is at rest and keeps no margin (`createViewerRest`'s options).
 * @param {() => number} [o.now] - The clock, in milliseconds.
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
    for (const s of settlements) {
      const d = Math.hypot(x - s.x, z - s.z) - further,
        far = (s.town.isFar ? d > s.range - kept : d > s.range + kept) || !!s.pending; // a near detail still being built is waited for
      if (far !== s.town.isFar) {
        s.town.setFar(far);
        for (const o of s.near) o.visible = !far;
      }
      if (s.detail)
        for (const c of s.detail) c.m.visible = !s.town.isFar && Math.hypot(camera.position.x - c.x, camera.position.z - c.z) - c.r < c.far;
    }
    for (const fn of watchers) fn();
  }
  return { update, watch: fn => watchers.push(fn), settlements };
}
