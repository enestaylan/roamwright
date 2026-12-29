/**
 * Worker-safe ledger of market-stall placements `[x, y, z, yaw]` recorded while a town or
 * region pass builds stalls in a kit frame. Passes take their newly recorded notes at completion
 * and hand them to the page's market-hours controller (`rendering/props/market-hours.js`).
 *
 * ```js
 * const frame = new THREE.Matrix4().setPosition(10, 2, -15);
 * const { noteStall, takeStalls } = createStallNotes({ getFrame: () => frame }); // a kit's own frame as it builds
 * noteStall();
 * const [[x, y, z, yaw]] = takeStalls();
 * ```
 *
 * @level place
 * @need to know where a worker has built the market stalls, to cover them at night
 * @module
 */

/**
 * Creates a stall-note ledger bound to a kit transform matrix provider.
 * @param {object} options
 * @param {() => { elements: ArrayLike<number> }} options.getFrame Returns the active 4×4 kit matrix.
 * @returns {{
 *   noteStall: () => void,
 *   stallCount: () => number,
 *   takeStalls: (from?: number) => Array<[number, number, number, number]>,
 * }}
 */
export function createStallNotes({ getFrame }) {
  const stallNotes = [];

  /** Records the stall at the current kit frame's origin and heading. */
  function noteStall() {
    const e = getFrame().elements;
    stallNotes.push([e[12], e[13], e[14], Math.atan2(e[8], e[10])]);
  }

  /** Number of stall placements currently buffered. */
  const stallCount = () => stallNotes.length;

  /** Removes and returns stall placements noted since index `from`. */
  const takeStalls = (from = 0) => stallNotes.splice(from);

  return { noteStall, stallCount, takeStalls };
}
