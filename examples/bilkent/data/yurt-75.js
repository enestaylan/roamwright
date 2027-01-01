/**
 * The floors of 75. Yurt, as `residenceHouse` reads them: past the porch a hall between the study hall and the common room, over them four floors of rooms for one, and on every
 * floor a wing to the east with rooms to both sides of its corridor. Metres from a corner of the bar. What it has as 76 has it is in `single-rooms.js`; nobody has shown the inside of
 * 75, so the common room and the wing are inferred.
 * @module
 */
import { linesBetween } from 'roamwright/geometry/premises/residence-floor.js';
import { BAYS, ENDS, FLOOR, groundOf, LONG } from './single-rooms.js';

export { STAIRS } from './single-rooms.js';

const END = 52.3, // metres
  DEEP = 8.8, // the wing's own
  WING_BAYS = [30.6, 33.55, 36.5, 39.45, 42.4, 45.35, 48.3], // the middles of its windows
  LAST = 49.8, // where its last bedrooms end
  LINES = linesBetween(WING_BAYS, LONG, LAST),
  [NEAR, FAR] = [-5.25, -3.65], // its corridor, a little to the side of the middle's so that a bedroom has room on both sides
  GLASS = { panes: [1, 1] };

// where the corridor ends, by the window of the stair outside
const SEATS = [
  { thing: 'armchair', places: [[50.55, -0.9, Math.PI]] },
  { thing: 'pottedPlant', places: [[51.8, -0.55, 0]] },
];

const WING = {
  ...{ cut: 'z', at: [NEAR, FAR] },
  parts: [
    { cut: 'x', at: [LAST], parts: [{ row: 'x', lines: LINES, window: -DEEP, walk: NEAR, to: 'wing', first: 21, seed: 200 }, { name: 'shower4', use: 'showerRoom', doors: [{ to: 'wing', at: [50.5, NEAR] }] }] },
    { name: 'wing', opens: ['back'] },
    { cut: 'x', at: [LAST], parts: [{ row: 'x', lines: LINES, window: 0, walk: FAR, to: 'wing', first: 31, seed: 300 }, { name: 'bay', opens: ['wing'], things: SEATS }] },
  ],
}; // prettier-ignore

const GROUND = {
  ...{ cut: 'x', at: [LONG] },
  parts: [
    groundOf({ door: [23, -28.9], frame: 0x33211b }),
    {
      ...{ cut: 'z', at: [-14.8] },
      parts: [
        { name: 'common', use: 'clubRoom', doors: [{ to: 'hall', at: [LONG, -22.4], wide: 1.8, leaves: 2, look: GLASS }], sign: 'Ortak Salon' },
        WING,
      ],
    },
  ],
}; // prettier-ignore
const ABOVE = { ...{ cut: 'x', at: [LONG] }, parts: [FLOOR, WING] };

/** From the ground up, over a cellar that is shut. */
export const FLOORS = [GROUND, ABOVE, ABOVE, ABOVE, ABOVE];

/** The middles of the walls whose windows stand by the rooms behind them, and where in each, metres from where it begins. */
export const WINDOWS = [
  ENDS[0],
  { near: [END / 2, 0], at: [...BAYS, ...WING_BAYS] },
  { near: [(LONG + END) / 2, -DEEP], at: WING_BAYS.map(x => END - x) },
  { near: [LONG, -12.25], at: [2, 4.95] }, // of the corridor and the kitchen that end here
];
