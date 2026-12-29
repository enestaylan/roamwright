/**
 * 71. to 74. Yurt: four sisters in a row up the hill, strong yellow, with broad flat piers from the foot to the roof and between them cream strips in which narrow windows stand now to one side, now to the
 * other.
 * @module
 */
import { leavesAt, letters, shellPlan, wallsOf } from './shell.js';

const YELLOW = 0xe3c12c,
  CREAM = 0xefe39f,
  TEAK = 0x7c3f1e,
  RAIL = 0x1f5f4c,
  LEVELS = [3.3, 2.65, 2.75, 2.75, 2.75, 2.75, 2.75, 2.75],
  OUTLINE = [[0, -13.7], [0, 0], [6.65, 0], [6.65, 3.8], [16.1, 3.8], [16.1, 0], [22.8, 0], [22.8, -13.7], [19.3, -13.7], [19.3, -15], [15.2, -15], [15.2, -13.7], [7.6, -13.7], [7.6, -15], [3.5, -15], [3.5, -13.7]], // prettier-ignore
  DOOR = [11.375, 3.8],
  STEPS = 6,
  RISE = 0.93;

const PIERS = { surface: 'render', colour: YELLOW, wear: 0.22, out: 0.16, over: true },
  PANE = { every: 3.2, width: 0.74, sill: 0.8, head: 2.15, panes: [1, 1], bar: 0.09, frame: TEAK, room: 'home', sunk: 0.16 };

// A wall of `long` metres: a pier at both ends and as many between as fit, and the windows of every floor beside the one or the other.
function strips(near, long) {
  const many = long < 5 ? 1 : long < 10 ? 2 : Math.round(long / 3.15),
    width = long < 5 ? 1.05 : 1.75,
    free = long / many - width,
    middles = Array.from({ length: many }, (_, i) => ((i + 0.5) * (long - width)) / many + width / 2),
    off = Math.max(0, (free - PANE.width) / 2 - 0.02),
    rows = LEVELS.map((_, k) => ({
      near,
      storeys: [k],
      windows: { ...PANE, at: middles.map((u, i) => u + ((k * 3 + i * 2) % 4 < 2 ? off : -off)) },
      margin: 0.1,
    }));
  return [{ near, piers: { ...PIERS, every: long / many, width } }, ...rows];
}
const walls = wallsOf(OUTLINE).filter(({ long }) => long > 3.4);

const row = (number, at, y, { ink, out }) =>
  shellPlan({
    ...{ name: `${number}. Yurt`, at, turn: number === 71 ? -1.6718 : -1.6766, y, outline: OUTLINE },
    storeys: LEVELS.map(height => ({ height })),
    doors: [{ at: DOOR, wide: 3.3, high: 2.95 }],
    front: {
      wall: { surface: 'render', colour: CREAM, wear: 0.22 },
      windows: null,
      base: { high: 0.45, out: 0.18, surface: 'render', colour: YELLOW },
      crown: { kind: 'parapet', high: 0.7, out: 0.17, surface: 'render', colour: YELLOW },
    },
    fronts: walls.flatMap(({ near, long }) => strips(near, long)),
    roof: {
      // red tiles in three pieces side by side, low behind the parapet, their ridges in line with the row
      ...{ kind: 'gabled', parapet: true, along: [1, 0], rise: 1.5, eave: -0.28, verge: 0, surface: 'tiles', colour: 0xb0603f, wear: 0.4 },
      parts: [[0, 6.65, 0], [6.65, 16.1, 3.8], [16.1, 22.8, 0]].map(([x0, x1, z]) => [[x0, -13.7], [x0, z], [x1, z], [x1, -13.7]]), // prettier-ignore
      houses: [[8.4, -6.4], [14.6, -4.2]].map(at => ({ at, wide: 1.1, deep: 0.9, high: 2.5, surface: 'render', colour: 0x8d5a44 })), // prettier-ignore
    },
    around: {
      services: { pipes: 0, boxes: 0.04, units: 0, hoods: 5, colour: YELLOW, seed: number },
      things: [
        leavesAt([DOOR[0], DOOR[1] - 0.1, 0], { wide: 3.3, high: 2.95, color: 0x8b4a20, side: 1 }),
        letters(String(number), [DOOR[0], 3.97, 0], 3.35, { high: 0.72, color: ink }),
        { thing: 'wallGlobe', y: 2.4, places: [-2.35, 2.35].map(off => [DOOR[0] + off, 3.98, 0]) },
        { thing: 'planter', wide: 1.1, high: 0.5, places: [[8.7, 5.3], [14.05, 5.3]] }, // prettier-ignore
        { thing: 'doormat', wide: 1.8, deep: 1, places: [[DOOR[0], 4.8, 0]] },
      ],
      aprons: [
        { outline: [[3.2, 8], [3.2, 9.9], [5.6, 9.9], [5.6, 8]], y: -RISE, surface: 'flags', colour: 0xb3aca0 },
        { outline: [[8, 3.85], [8, 7.3], [14.75, 7.3], [14.75, 3.85]], y: 0, surface: 'granite', colour: 0xcbbf9f, wear: 0.35 },
      ], // prettier-ignore
      flights: [{ from: [DOOR[0], 7.3 + STEPS * 0.33], to: [DOOR[0], 7.3], y0: -RISE, y1: 0, width: 4.4, steps: STEPS, surface: 'granite', colour: 0xc9bd9e, cheeks: { width: 0.4, rise: 0.3, colour: 0xcdc2a6 }, rail: { at: [0.02, 0.98], thick: 0.06, bars: 1, colour: RAIL } }], // prettier-ignore
      ways: [{ line: [[DOOR[0], 7.3 + STEPS * 0.33], [DOOR[0], out]], width: 4.4, surface: 'flags', colour: 0xb3aca0 }], // prettier-ignore
    },
  });

const MAGENTA = 0xa3195b,
  WINE = 0x6b1a1e;
/** The four, the lowest first. */
export const rowHouses = [
  row(71, [-47.4, 523.8], 31.55, { ink: MAGENTA, out: 19.4 }),
  row(72, [-49.7, 546.5], 34.15, { ink: WINE, out: 17.6 }),
  row(73, [-52.1, 569.1], 38.35, { ink: WINE, out: 15.8 }),
  row(74, [-54.4, 591.8], 41.35, { ink: MAGENTA, out: 13.4 }),
];
