/** The smaller lecture hall beside the steep one, with six shallow rows and short desks (inside 86 and 137).
 * Its number and where the boards stand are inferred. @module */
import { AUDIENCE } from '../dress.js';

const CREAM = 0xe6d6b7,
  CAP = 0x875338,
  EAST = Math.PI / 2,
  ROWS = 6,
  RISE = 0.15,
  DEPTH = 0.92,
  GAP = 1.85,
  FRONT = -20.95,
  MIDDLE = -29.35,
  // There is no step up at the board. The first row starts across the clear strip where the teacher walks.
  PLATFORM = { high: 0, deep: 0.3 },
  FIRST = FRONT - PLATFORM.deep / 2 - GAP;

/** Z03 opens at the foot of the aisle along the corridor wall. */
export const SHALLOW_HALL = {
  name: 'Z03',
  serves: 'lectureRoom',
  doors: [{ to: 'corridorWest', at: [-21.7, -25], wide: 1, sign: 'Z03' }],
  floor: { surface: 'granite', colour: 0xdacdb9, wear: 0.15 },
  wall: {
    surface: 'paint',
    colour: 0xede5db,
    dado: { high: 2.68, surface: 'paint', colour: CREAM, line: { colour: CAP, high: 0.08 } },
    lines: { from: 0.52, every: 0.52, many: 5, high: 0.018, out: 0.009, colour: 0x826b55 },
  },
  ceiling: {
    surface: 'paint',
    colour: 0xe1dad1,
    boards: { wide: 0.6, long: 0.6, gap: 0.012, drop: 0.025, surface: 'paint', colour: 0xe5dfd4, behind: 0x988e82 },
  },
  hall: {
    foot: [FRONT, MIDDLE],
    yaw: EAST,
    gap: GAP,
    stage: PLATFORM,
    rows: ROWS,
    rise: RISE,
    deep: DEPTH,
    steps: 1,
    wide: 7.8,
    aisles: [[-1, 2.1], [-0.25, 0.32], [0.25, 0.32], [1, 2.1]], // prettier-ignore
    desks: { wood: 0xede3d5, paint: 0x231e1e },
    seats: { wood: 0x191c20, metal: 0x25262b },
  },
  dressing: [
    { thing: 'curtain', at: 'window', fits: 1.09, up: 0.23, height: 'long', told: { cloth: 0xba946e, drawn: 0.75 } },
    ...AUDIENCE.filter(({ thing }) => thing !== 'hungProjector'),
  ],
  things: [
    { thing: 'hungProjector', places: [[-24.5, MIDDLE, EAST]], drop: 0.38, y: 3.3 },
    { thing: 'pegRail', y: 2.37, wide: 5.2, wood: CAP, places: [[-28.85, -29.7, EAST]] },
    { thing: 'pegRail', y: 2.37, wide: 2.85, wood: CAP, places: [[-26.9, -25.09, Math.PI]] },
    ...Array.from({ length: ROWS }, (_, i) => ({
      thing: 'tabletChair',
      shell: 0x39405a,
      frame: { color: 0x25304e },
      y: i * RISE,
      places: [[FIRST - (i + 0.5) * DEPTH, -33.63, EAST]],
    })),
  ],
};
