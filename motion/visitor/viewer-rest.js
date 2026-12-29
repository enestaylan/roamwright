/**
 * Whether a viewer has come to rest: stood within a small reach of one place for a while. What streams in by distance with a margin
 * kept either way (so that it is not let go and asked for again at an edge) depends on the way the viewer came; once at rest, a stream
 * can drop its margins and hold what is within reach of where the viewer stands, the same on every visit.
 *
 * ```js
 * const isAtRest = createViewerRest({ ms: 1500 });
 * const rests = isAtRest(eye.x, eye.y, eye.z, performance.now());
 * ```
 *
 * @level matter
 * @need to know that the visitor has stopped, before heavy work is done
 * @module
 */

/**
 * A viewer's rest, told from where it stands at each call.
 * @param {object} [options]
 * @param {number} [options.ms=1500] - Milliseconds a viewer stays within `reach` of one place before it is at rest.
 * @param {number} [options.reach=0.25] - Metres a viewer may drift from that place and still be at rest (a slow creep is not rest:
 * it leaves the place before the time is up).
 * @returns {(x: number, y: number, z: number, now: number) => boolean} `atRest(x, y, z, now)`: the viewer's place in metres and
 * the clock in milliseconds; whether it has stood within `reach` of one place for `ms` or more.
 */
export function createViewerRest({ ms = 1500, reach = 0.25 } = {}) {
  const reach2 = reach * reach;
  let px = NaN,
    py = NaN,
    pz = NaN,
    since = 0;
  return function atRest(x, y, z, now) {
    const dx = x - px,
      dy = y - py,
      dz = z - pz;
    if (!(dx * dx + dy * dy + dz * dz <= reach2)) {
      px = x;
      py = y;
      pz = z;
      since = now;
    }
    return now - since >= ms;
  };
}
