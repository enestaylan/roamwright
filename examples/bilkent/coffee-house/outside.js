/**
 * What stands round the coffee house: the veranda under its drawn-out eaves with its rails and tables, the letters over the way in, the timber ramp from the
 * drive, the garden before it and the garden behind.
 * @module
 */
import { groundOf } from './place.js';
import { WING_NORTH, FRONT, NORTH, NORTH_EAST, TONES, wallOf } from './shape.js';

const { black, green, letters, white, dark, fascia, foot } = TONES,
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
  POSTS = [BY_DOOR, BY_RAMP, BY_GARDEN, BY_WING];
const RAMP = 1.5,
  RAMP_AT = WIDE - 2.9, // metres along the front: the ramp comes up in its middle, three steps to its right, and a rail closes the rest
  STEPS_AT = WIDE - 1.33,
  /** The timber ramp: from the drive up to the veranda. */
  ramp = { from: front.at(RAMP_AT, -6.9), to: front.at(RAMP_AT, 0.3) },
  RAIL_ENDS = front.at(RAMP_AT - RAMP / 2 - 0.12, 0.47);

// black cane in the gardens, grey on the veranda: a woven back and arms on legs
const CHAIR = {
    thing: 'wovenChair',
    cane: 0x2a2a2d,
    metal: 0x1b1c1e,
    wide: 0.55,
    deep: 0.53,
    skirt: 0.35,
    back: 0.4,
    spread: 0.06,
    strand: 0.022,
  },
  GREY = { cane: 0x5f5e5b, metal: 0x9c958a };
const set = ([x, z], { wide = 0.7, deep = 0.7, chairs = 4, turn = 0, seat = {} } = {}) => {
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0]].slice(0, chairs), // prettier-ignore
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [
    { thing: 'slatTable', wide, deep, color: dark, places: [[x, z, turn]] },
    {
      ...{ ...CHAIR, ...seat },
      places: spots.map(([u, v], i) => {
        const [px, pz] = [u * (wide / 2 + 0.26), v * (deep / 2 + 0.26 + 0.05 * Math.sin(i * 9 + x))];
        return [x + px * cos + pz * sin, z - px * sin + pz * cos, turn + Math.atan2(-u, -v) + 0.12 * Math.sin(i * 4 + z)];
      }),
    },
  ];
};

// The parasols: those over the tables, and by the ramp two that hang folded.
const OPEN = [[15, -8.6, 0.3], [15.2, -4.1, 0.25]], // prettier-ignore
  FOLDED = [[12.4, -13.3, 0.5], [16.2, -12.6, 0.2]]; // prettier-ignore

// The tables, each under the roof of the veranda or on the gravel.
const TABLES = [
  ...[[8.75, -8.35, { turn: 0.38 }], [8.6, -6.15, { turn: 0.3 }], [8.35, -4.05, { turn: 0.6 }], [5.2, -7.75, { turn: 0.4, chairs: 3 }]].map(([x, z, words]) => [x, z, { ...words, seat: GREY }, 0]), // prettier-ignore
  ...OPEN.flatMap(([x, z, turn]) => [[x + 1, z + 0.2, { turn, wide: 1.2 }, LOW], [x - 1, z - 0.3, { turn: turn + 0.1 }, LOW]]), // prettier-ignore
  ...FOLDED.map(([x, z, turn]) => [x + 1.1, z - 0.5, { turn }, LOW]),
  ...[[-2.4, 11.4, { wide: 1.2, turn: 0.2 }], [1.2, 12.2, { wide: 1.2, turn: -0.1 }], [4.6, 10.4, { wide: 1.2, turn: 0.4 }], [7.6, 12.4, { turn: 0.7 }]].map(row => [...row, LOW]), // prettier-ignore
].map(([x, z, words, y]) => ({ x, z, y, things: set([x, z], words).map(row => ({ ...row, y })) }));

// A clipped hedge along a line, length by length, each a little its own.
const hedge = (line, { high = 1.75, deep = 0.75, leaf = 0x38492a } = {}) =>
  line.slice(1).flatMap(([bx, bz], i) => {
    const [ax, az] = line[i],
      long = Math.hypot(bx - ax, bz - az),
      many = Math.max(1, Math.round(long / 1.7)),
      yaw = Math.atan2(-(bz - az), bx - ax);
    return Array.from({ length: many }, (_, k) => {
      const share = (k + 0.5) / many;
      return {
        ...{ thing: 'clippedHedge', wide: long / many + 0.22, deep, high: high * (0.97 + 0.06 * Math.sin(k * 5 + i)), leaf, seed: i * 31 + k, y: LOW - 0.04 },
        places: [[ax + (bx - ax) * share, az + (bz - az) * share, yaw]],
      };
    });
  }); // prettier-ignore
const bush = (shape, high, wide, places, more = {}) => ({
  thing: 'clippedBush',
  shape,
  high,
  wide,
  stem: 0,
  y: LOW - 0.03,
  places,
  ...more,
});

const GREENS = [
  // round the garden behind, and between the one in front and the avenue
  ...hedge([[-6.1, 8.6], [-6.4, 13.2], [-5.6, 16.6], [1.4, 17.4], [8.6, 16.9], [11.9, 12.4]]), // prettier-ignore
  ...hedge([[18.8, -14.6], [19.7, -8], [19.4, -0.4], [17.4, 2.6]], { high: 1.5, leaf: 0x3d5029 }), // prettier-ignore
  // thujas grown out of their shape at the corner of the front
  bush('cone', 2.7, 1.25, [[10.7, -10.9, 0.3]], { leaf: 0x5a6a35, shaggy: 0.24, long: 0.11 }),
  bush('cone', 2.1, 1, [[11.5, -9.7, 1.3]], { leaf: 0x526232, shaggy: 0.24, long: 0.1, seed: 5 }),
  bush('cone', 2.3, 1.1, [[-7.2, 6.6, 0.8]], { leaf: 0x4d5f33, shaggy: 0.22, long: 0.1, seed: 8 }),
  // the bank to the right of the steps: balls on their stems, and low round bushes
  ...[
    [3.9, -13.3, 1.3],
    [3.4, -13.7, 0.98],
    [4.15, -13.9, 0.8],
    [3.55, -14.4, 0.62],
    [4.3, -14.5, 1.05],
    [2.9, -14.2, 1.16],
  ].map(
    (
      [x, z, high],
      i, // prettier-ignore
    ) => bush('ball', high, 0.42 + 0.05 * (i % 3), [[x, z, i]], { stem: high - 0.4, thick: 0.05, leaf: 0x455a30, seed: i }),
  ),
  bush('ball', 0.72, 0.95, [[4.6, -16, 0], [2.2, -15.7, 2]], { leaf: 0x6b6a35, shaggy: 0.12, long: 0.06 }), // prettier-ignore
  bush('ball', 0.5, 0.7, [[1.2, -13.1, 0], [-1.9, -12, 1], [-3, -10.6, 2]], { leaf: 0x4c5c30, shaggy: 0.14, seed: 4 }), // prettier-ignore
];

/** The tables outside: the middle of each, the height of the floor under it, and its chairs, `[x, z, the way one looks who sits there]`. */
export const outsideTables = TABLES.map(({ x, z, y, things }) => ({ x, z, y, chairs: things[1].places }));

/** The ramp, for whoever walks up it, and the outline of the veranda's floor. */
export const walked = { ramp, veranda: [NORTH, NORTH_EAST, WING_NORTH, BY_WING, BY_GARDEN, RAIL_ENDS, BY_RAMP, BY_DOOR] };

const LETTERS = { thing: 'wallName', text: 'STARBUCKS COFFEE', stroke: 0.24, broad: 1.1, of: 'cloth', color: letters },
  PARASOL = { y: LOW, reach: 2.1, sides: 4, height: 2.42, rise: 0.6, hem: 0.24, colours: [green], pole: 'metal' };

/** All of it, for the plan's `around`. */
export const around = {
  decks: [
    {
      outline: walked.veranda.toReversed(),
      ...{ y: 0, thick: 0.6, surface: 'tile', colour: 0xb5b3ac, wear: 0.3 },
      rail: { high: 1, colour: black, hand: 0x7a5634, upright: true },
      open: [front.at(WIDE - 1.6, 0.45), [2.7, -6.5], [7.6, -3.4]],
    },
  ],
  ramps: [{ ...ramp, y0: LOW, y1: 0, width: RAMP, surface: 'wood', colour: 0x74695d, rail: { colour: black, bars: 2 } }],
  flights: [{ from: front.at(STEPS_AT, -1.15), to: front.at(STEPS_AT, 0.3), y0: LOW, y1: 0, width: 1.35, steps: 3, surface: 'concrete', colour: 0xa39f97, wear: 0.4 }], // prettier-ignore
  // the dark board under the eaves that bears the name
  porches: [{ outline: [front.at(0.5, 0.2), front.at(WIDE - 0.5, 0.2), front.at(WIDE - 0.5, 0.29), front.at(0.5, 0.29)], under: 2.36, thick: 0.5, surface: 'paint', colour: fascia, wear: 0.15 }], // prettier-ignore
  things: [
    { ...LETTERS, high: 0.35, out: 0.05, y: 2.44, places: [place(WIDE / 2, -0.2)] },
    ...TABLES.flatMap(({ things }) => things),
    { thing: 'glowBar', y: 2.75, places: [[6.2, -7.6, 0.4], [8.6, -6, 1.2]] }, // prettier-ignore
    ...GREENS,
    // soft posts along the kerb of the drive, a bin, and the yellow sign at the foot of the ramp
    { thing: 'bendingPost', y: LOW - 0.12, places: [[9.6, -20.3], [6.2, -19.1], [2.7, -17.7]] }, // prettier-ignore
    { thing: 'wheeledBin', color: 0x2f62a8, y: LOW, places: [[-3.2, -13.9, 2.6]] },
    { thing: 'wetFloorSign', y: LOW, places: [[11.2, -16.9, 0.6]] },
  ],
  parasols: [
    { ...PARASOL, places: OPEN, says: { text: 'STARBUCKS COFFEE', high: 0.12, color: letters } },
    { ...PARASOL, places: FOLDED, sides: 8, open: 0.13, height: 2.7 },
  ],
  colonnades: [{ line: POSTS, foot: 0, dado: { high: 1.05, colour: foot }, high: 2.52, every: 30, column: { kind: 'square', broad: 0.42 }, beam: { high: 0.5, deep: 0.3 }, surface: 'render', colour: white }], // prettier-ignore
};

/** How high the drive and the gardens lie, from the floor of the house, metres. */
export const LEVEL = LOW;
