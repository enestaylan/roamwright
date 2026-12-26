/**
 * Decides how finely a thing is drawn by how far it is, with a little room at each edge so that nothing flickers between two levels as
 * the visitor sways.
 *
 * ```js
 * let near = false;
 * near = withinDetailRange(38 ** 2, near, detailLens(camera), [40, 46]); // comes at forty metres, goes at forty-six
 * ```
 *
 * @level matter
 * @need a thing drawn finely near by, with no flicker at the edge
 * @module
 */
import { noteStanding } from './detail-forms.js';

/**
 * Perspective magnification relative to a reference vertical FOV in degrees. Compute once per view.
 *
 * @param {THREE.PerspectiveCamera} camera The viewer.
 * @param {number} [referenceFov=camera.fov] The field of view the distances were written for, degrees.
 */
export function detailLens(camera, referenceFov = camera.fov) {
  if (camera.fov === referenceFov) return camera.zoom;
  return (camera.zoom * Math.tan((referenceFov * Math.PI) / 360)) / Math.tan((camera.fov * Math.PI) / 360);
}

/**
 * Choose near detail using squared world distance and [enter, leave] distances at unit magnification.
 * Pass the last boolean result for this object, or undefined on first sight to use the midpoint.
 * Magnification can include object scale when the edges describe a unit-sized model.
 *
 * @param {number} distanceSquared Metres to the thing, squared.
 * @param {boolean | undefined} wasNear The last answer for this thing.
 * @param {number} magnification How much nearer the lens brings it ({@link detailLens}).
 * @param {[number, number]} edges Metres at which it comes near, and at which it is let go.
 * @returns {boolean} Whether it is to be drawn finely.
 */
export function withinDetailRange(distanceSquared, wasNear, magnification, edges) {
  const edge = wasNear === undefined ? (edges[0] + edges[1]) / 2 : edges[wasNear ? 1 : 0];
  const range = edge * magnification;
  return distanceSquared < range * range;
}

/**
 * A level of detail chosen with hysteresis: 3 near, 2 medium, 1 light, 0 past them. `near`, `medium` and `light` are each level's
 * outer edge in metres at a lens of 1, as [for one outside it, for one already inside it]: an edge lies a little further out for
 * one inside, so that nobody standing on it changes every frame. `squared` is the distance squared, `previous` the level last frame,
 * `lens` how much nearer the lens brings things, and optional `nearLensCap` / `mediumLensCap` cap telephoto promotion of fine
 * close-up tiers while keeping tier 1 (`light`) out to the full telephoto range.
 *
 * @param {number} squared
 * @param {number} previous
 * @param {number} lens
 * @param {{ near: number[], medium: number[], light: number[], nearLensCap?: number, mediumLensCap?: number }} ranges
 * @returns {0 | 1 | 2 | 3} The level.
 */
export function detailLevel(squared, previous, lens, ranges) {
  const { near, medium, light, nearLensCap = Infinity, mediumLensCap = Infinity } = ranges;
  if (withinDetailRange(squared, previous === 3, Math.min(lens, nearLensCap), near)) return 3;
  if (withinDetailRange(squared, previous >= 2, Math.min(lens, mediumLensCap), medium)) return 2;
  return withinDetailRange(squared, previous >= 1, lens, light) ? 1 : 0;
}

/**
 * Shows each near-detail group entry within its `range` of `eye` (and not nearer than optional `from`), lazily invoking
 * `entry.raise()` the first time an unbuilt entry enters range, and toggling optional `entry.far` inversely.
 * Uses 3D distance when `entry.y` is defined and 2D horizontal distance otherwise. When an optional `frustum` is supplied and an
 * entry carries a world-space `box` (`THREE.Box3`), off-frustum entries hide both `group` and `far` without allocating.
 *
 * @param {Array<{ x: number, z: number, range: number, y?: number, from?: number, box?: { isBox3?: boolean }, group?: { visible: boolean } | null, far?: { visible: boolean } | null, raise?: (() => { visible: boolean }) | null }>} groups
 * @param {{ x: number, y: number, z: number }} eye Camera or viewer position in metres.
 * @param {{ intersectsBox: (box: object) => boolean } | null} [frustum=null] Optional culling frustum tested against `entry.box`.
 * @param {number} [reach=1] How many times its `range` each is shown to.
 */
export function updateNearGroups(groups, eye, frustum = null, reach = 1) {
  const ex = eye.x,
    ey = eye.y,
    ez = eye.z;
  for (let i = 0; i < groups.length; i++) {
    const entry = groups[i],
      d = Math.hypot(ex - entry.x, ez - entry.z, entry.y === undefined ? 0 : ey - entry.y),
      inRange = d < entry.range * reach && !(d < entry.from),
      inView = !frustum || !entry.box || frustum.intersectsBox(entry.box),
      shown = inRange && inView;
    if (shown && entry.raise) [entry.group, entry.raise] = [entry.raise(), null];
    if (entry.group) {
      if (entry.group.visible && !shown) noteStanding(entry.group);
      entry.group.visible = shown;
    }
    if (entry.far) entry.far.visible = !inRange && inView;
  }
}
