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
  NEAR = 0.02, // metres at which a wall's end lies on another's line
  LEAST = 0.3, // metres: a narrower window is none
  ABOVE = 0.07; // metres of wall between a door's head and the frame of the light over it

/** The usual windows in a wall between two rooms, metres over the floor. With `wide: 0` there are none but the lights `over` its doors, so many metres high. */
export const INNER_WINDOWS = Object.freeze({
  ...{ sill: 0.95, head: 2.05, wide: 1.2, apart: 0.35, over: 0, panes: Object.freeze([1, 1]) },
  frame: Object.freeze({ of: 'wood', colour: 0x6b4128, wear: 0.2, wide: 0.085, bar: 0.045 }),
});

// How far the thick walls of the house that meet a wall there stand into it, metres past what is kept free anyway.
const reachAt = ([x, z], { thick, storey }, outer) =>
  outer.reduce((most, wall) => {
    if (wall.storey !== storey) return most;
    const [[x0, z0], [x1, z1]] = [wall.from, wall.to],
      long = Math.hypot(x1 - x0, z1 - z0),
      along = ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / long,
      off = Math.abs((x - x0) * (z1 - z0) - (z - z0) * (x1 - x0)) / long;
    return off < NEAR && along > -NEAR && along < long + NEAR ? Math.max(most, wall.thick - thick / 2) : most;
  }, 0);

/**
 * The windows of an inner wall, set evenly in what its doors leave, and the lights over those doors.
 *
 * @param {object} wall Of `readBuilding`: its `length`, `y`, `height`, `doors` and `windows`, words over `INNER_WINDOWS`.
 * @param {object[]} [outer=[]] The outer walls of the house, thicker than those between rooms: no window runs into one that meets this wall.
 * @returns {object[]} Holes of the kind 'pane' in the wall's own metres, `u` along it and `v` up. One sees through, nobody goes through.
 */
export function windowsBetween(wall, outer = []) {
  const { length, y, height, doors, windows } = wall,
    told = { ...INNER_WINDOWS, ...windows, frame: { ...INNER_WINDOWS.frame, ...windows.frame } },
    keep = MEET + told.frame.wide,
    taken = doors.map(({ u, opening }) => ({ from: u - opening.wide / 2 - keep, to: u + opening.wide / 2 + keep })),
    head = Math.min(told.head, height - 0.2),
    lights = told.over
      ? doors.flatMap(({ u, opening }) => {
          const v0 = y + opening.high + ABOVE + told.frame.wide,
            v1 = Math.min(v0 + told.over, y + height - 0.2);
          if (v1 - v0 < LEAST / 2) return [];
          return [{ kind: 'pane', u0: u - opening.wide / 2, u1: u + opening.wide / 2, v0, v1, panes: [1, 1], frame: told.frame }];
        })
      : [];
  if (told.wide === 0) return lights;
  if (!(told.sill >= 0 && head - told.sill > LEAST))
    throw new RangeError(`An inner window from ${told.sill} to ${told.head} m has no height`);
  const [begins, ends] = outer.length ? [wall.from, wall.to].map(end => reachAt(end, wall, outer)) : [0, 0];
  const between = leftOf(keep + begins, length - keep - ends, taken).flatMap(({ from, to }) => {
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
  return [...lights, ...between];
}
