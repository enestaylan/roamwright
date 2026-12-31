/**
 * Where the windows of a wall between two rooms stand. Worker-safe; `partition-faces.js` builds them.
 *
 * ```js
 * const holes = windowsBetween({ length: 4, y: 0, height: 3, doors: [], windows: { sill: 1, head: 2, wide: 1.4 } });
 * ```
 *
 * @level part
 * @module
 */
import { leftOf } from '../../math/plane/shared-edges.js';

const MEET = 0.12, // metres of wall between a door or a corner and the frame of the first window
  LEAST = 0.3; // metres: a narrower window is none

/** The usual windows in a wall between two rooms, metres over the floor. */
export const INNER_WINDOWS = Object.freeze({
  ...{ sill: 0.95, head: 2.05, wide: 1.2, apart: 0.35, panes: Object.freeze([1, 1]) },
  frame: Object.freeze({ of: 'wood', colour: 0x6b4128, wear: 0.2, wide: 0.085, bar: 0.045 }),
});

/**
 * The windows of an inner wall, set evenly in what its doors leave.
 *
 * @param {object} wall Of `readBuilding`: its `length`, `y`, `height`, `doors` and `windows`, words over `INNER_WINDOWS`.
 * @returns {object[]} Holes of the kind 'pane' in the wall's own metres, `u` along it and `v` up. One sees through, nobody goes through.
 */
export function windowsBetween({ length, y, height, doors, windows }) {
  const told = { ...INNER_WINDOWS, ...windows, frame: { ...INNER_WINDOWS.frame, ...windows.frame } },
    keep = MEET + told.frame.wide,
    taken = doors.map(({ u, opening }) => ({ from: u - opening.wide / 2 - keep, to: u + opening.wide / 2 + keep })),
    head = Math.min(told.head, height - 0.2);
  if (!(told.sill >= 0 && head - told.sill > LEAST))
    throw new RangeError(`An inner window from ${told.sill} to ${told.head} m has no height`);
  return leftOf(keep, length - keep, taken).flatMap(({ from, to }) => {
    const long = to - from;
    if (long < LEAST) return [];
    const many = Math.max(1, Math.floor((long + told.apart) / (told.wide + told.apart))),
      wide = Math.min(told.wide, long),
      step = long / many;
    return Array.from({ length: many }, (_, i) => ({
      ...{ kind: 'pane', u0: from + step * (i + 0.5) - wide / 2, u1: from + step * (i + 0.5) + wide / 2 },
      ...{ v0: y + told.sill, v1: y + head, panes: told.panes, frame: told.frame },
    }));
  });
}
