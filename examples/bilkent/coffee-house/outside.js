/**
 * What stands round the coffee house: the veranda under its drawn-out eaves with its rails and tables, the letters over the way in, the timber ramp from the
 * drive, the garden before it and the garden behind.
 * @module
 */
import { groundOf } from './place.js';
import { WING_NORTH, FRONT, NORTH, NORTH_EAST, TONES, wallOf } from './shape.js';

const { black, green, letters, white, dark } = TONES,
  /** How far the drive and the gardens lie under the floor. */
  LOW = groundOf.LEVEL,
  front = wallOf(FRONT[1], FRONT[0]), // from the garden's end to the west, looking in
  outward = front.yaw + Math.PI,
  place = (u, out, turn = 0) => [...front.at(u, -out), outward + turn],
  WIDE = Math.hypot(FRONT[1][0] - FRONT[0][0], FRONT[1][1] - FRONT[0][1]);

// The veranda's edge, within the eaves.
const BY_DOOR = [0.75, -8.2],
  BY_RAMP = front.at(WIDE - 0.35, 0.45),
  BY_GARDEN = front.at(0.35, 0.45),
  BY_WING = [10.05, -1.95],
  POSTS = [BY_DOOR, BY_RAMP, BY_GARDEN, BY_WING, [9.75, -5.9], front.at(WIDE - 2.75, 0.45)]; // prettier-ignore
const RAMP = 1.5,
  /** The timber ramp: from the drive up to the veranda. */
  ramp = { from: front.at(WIDE - 1.62, -6.9), to: front.at(WIDE - 1.62, 0.3) };

const CHAIR = { thing: 'wovenChair', cane: 0x25262a, metal: 0x1b1c1e, wide: 0.56, deep: 0.54, skirt: 0.24, back: 0.4 };
const set = ([x, z], { wide = 0.7, deep = 0.7, chairs = 4, turn = 0 } = {}) => {
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0]].slice(0, chairs), // prettier-ignore
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [
    { thing: 'slatTable', wide, deep, color: dark, places: [[x, z, turn]] },
    {
      ...CHAIR,
      places: spots.map(([u, v], i) => {
        const [px, pz] = [u * (wide / 2 + 0.26), v * (deep / 2 + 0.26 + 0.05 * Math.sin(i * 9 + x))];
        return [x + px * cos + pz * sin, z - px * sin + pz * cos, turn + Math.atan2(-u, -v) + 0.12 * Math.sin(i * 4 + z)];
      }),
    },
  ];
};

// A parasol over a table, with the house's name on each side of its hem.
const PARASOLS = [[13.2, -8.4, 0.3], [13.4, -4.4, 0.25], [15.6, -11.6, 0.4]], // prettier-ignore
  REACH = 2.1,
  hems = PARASOLS.flatMap(([x, z, turn]) =>
    [0, 1, 2, 3].map(side => {
      const angle = turn + (side * Math.PI) / 2,
        far = REACH * Math.SQRT1_2 + 0.015;
      return [x + Math.sin(angle) * far, z + Math.cos(angle) * far, angle];
    }),
  );

// The tables, each under the roof of the veranda or on the gravel.
const TABLES = [
  ...[[6.9, -9.3, { turn: 0.35 }], [8.4, -7.2, { turn: 0.1 }], [8.3, -4.7, { turn: 0.3 }], [4.2, -9.4, { turn: 0.4, chairs: 3 }]].map(row => [...row, 0]), // prettier-ignore
  ...PARASOLS.flatMap(([x, z, turn]) => [[x + 1, z + 0.2, { turn, wide: 1.2 }, LOW], [x - 1, z - 0.3, { turn: turn + 0.1 }, LOW]]), // prettier-ignore
  ...[[-2.4, 11.4, { wide: 1.2, turn: 0.2 }], [1.2, 12.2, { wide: 1.2, turn: -0.1 }], [4.6, 10.4, { wide: 1.2, turn: 0.4 }]].map(row => [...row, LOW]), // prettier-ignore
].map(([x, z, words, y]) => ({ x, z, y, things: set([x, z], words).map(row => ({ ...row, y })) }));

/** The tables outside: the middle of each, the height of the floor under it, and its chairs, `[x, z, the way one looks who sits there]`. */
export const outsideTables = TABLES.map(({ x, z, y, things }) => ({ x, z, y, chairs: things[1].places }));

/** The ramp, for whoever walks up it, and the outline of the veranda's floor. */
export const walked = { ramp, veranda: [NORTH, NORTH_EAST, WING_NORTH, BY_WING, BY_GARDEN, BY_RAMP, BY_DOOR] };

/** All of it, for the plan's `around`. */
export const around = {
  decks: [
    {
      outline: walked.veranda.toReversed(),
      ...{ y: 0, thick: 0.6, surface: 'tile', colour: 0xb9b7b0, wear: 0.3 },
      rail: { high: 1, colour: black, hand: 0x7a5634 },
      open: [front.at(WIDE - 1.62, 0.45), [2.7, -6.5], [7.6, -3.4]],
    },
  ],
  ramps: [{ ...ramp, y0: LOW, y1: 0, width: RAMP, surface: 'wood', colour: 0x6d5a48, rail: { colour: black } }],
  things: [
    // the fascia with its letters
    {
      thing: 'wallName',
      text: 'STARBUCKS COFFEE',
      high: 0.34,
      stroke: 0.24,
      broad: 1.12,
      out: 0.05,
      of: 'cloth',
      color: letters,
      y: 2.62,
      places: [place(WIDE / 2, -0.24)],
    },
    ...TABLES.flatMap(({ things }) => things),
    { thing: 'glowBar', y: 2.75, places: [[6.2, -7.6, 0.4], [8.6, -6, 1.2]] }, // prettier-ignore
    {
      thing: 'wallName',
      text: 'STARBUCKS COFFEE',
      high: 0.12,
      stroke: 0.2,
      out: 0,
      of: 'cloth',
      color: letters,
      y: LOW + 2.27,
      places: hems,
    },
  ],
  parasols: [{ places: PARASOLS, y: LOW, reach: REACH, sides: 4, height: 2.42, rise: 0.6, hem: 0.24, colours: [green], pole: 'wood' }],
  colonnades: [{ line: POSTS.slice(0, 4), foot: 0, high: 2.52, every: 30, column: { kind: 'square', broad: 0.42 }, beam: { high: 0.5, deep: 0.3 }, surface: 'render', colour: white }], // prettier-ignore
};

/** How high the drive and the gardens lie, from the floor of the house, metres. */
export const LEVEL = LOW;
