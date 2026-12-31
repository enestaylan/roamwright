/**
 * Bays in the walls of a house: stretches that stand back or stand out, cut into an outline by where they are along each wall, so that a long front is told by its rhythm and not corner by
 * corner. What each bay's wall is like is told by its middle, as every row of a plan's `fronts`. Worker-safe.
 *
 * ```js
 * const { outline, bays } = bayedOutline([[0, 0], [0, 9], [40, 9], [40, 0]], [
 *   { side: 1, from: 8, to: 11.4, deep: 0.6, look: 'boarded' }, // the wall from the second corner to the third, 8 to 11.4 m along it, 60 cm back
 *   { side: 1, from: 20, to: 24, deep: -0.8, look: 'porch' }, // and one that stands out
 * ]);
 * const fronts = bays.map(({ near, look }) => ({ near, ...LOOKS[look] }));
 * ```
 *
 * @level part
 * @need a long front with recesses and projections, told by its rhythm
 * @module
 */
import { wallFrame } from '../builder/city-surface.js';

const LEAST = 0.02; // metres of a wall between two bays under which there is none

/**
 * Cuts them.
 *
 * @param {number[][]} outline `[x, z]`, metres, counter-clockwise from above, as a plan's.
 * @param {{ side: number, from: number, to: number, deep: number }[]} bays `side`, the wall that begins at that corner; `from` and `to`, metres along it, from its left end as seen from outside;
 *   `deep`, how far back it stands, less than 0 for out. Whatever else a row says comes back with it.
 * @returns {{ outline: number[][], bays: object[] }} The outline with their corners in it, and the rows with `near`, the middle of each one's wall.
 */
export function bayedOutline(outline, bays) {
  const cut = [],
    told = [];
  outline.forEach((from, side) => {
    const { frame, length } = wallFrame(from, outline[(side + 1) % outline.length], 0),
      at = (u, out) => [from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out],
      own = bays.filter(bay => bay.side === side).sort((a, b) => a.from - b.from);
    let last = 0;
    if (!own.length || own[0].from > LEAST) cut.push(from);
    for (const [i, bay] of own.entries()) {
      const { from: begins, to: ends, deep } = bay;
      if (begins < last - 1e-9 || ends <= begins || ends > length + 1e-9)
        throw new RangeError(
          `a bay from ${begins} to ${ends} m does not fit in wall ${side}, ${length.toFixed(2)} m long, after ${last} m`,
        );
      // two that touch share their corner
      const before = own[i - 1];
      if (begins > LEAST && !(before && begins - last < LEAST && before.deep === deep)) {
        if (begins - last > LEAST || !before) cut.push(at(begins, 0));
        else cut.push(at(begins, -before.deep));
      }
      cut.push(at(begins > LEAST ? begins : 0, -deep), at(ends, -deep));
      const after = own[i + 1];
      if (length - ends > LEAST && !(after && after.from - ends < LEAST)) cut.push(at(ends, 0));
      told.push({ ...bay, near: at((begins + ends) / 2, -deep) });
      last = ends;
    }
  });
  const isSame = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < 1e-6;
  return { outline: cut.filter((point, i) => !isSame(point, cut[(i + 1) % cut.length])), bays: told };
}
