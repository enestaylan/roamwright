/**
 * What stands round the coffee house: the veranda under its drawn-out eaves with its rails and tables, the letters over the way in, the timber ramp from the
 * drive, the garden before it and the garden behind.
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import {
  BALLS,
  NORTH,
  NORTH_EAST,
  NORTH_WEST,
  SOUTH,
  SOUTH_EAST,
  SOUTH_WEST,
  STANDS,
  TONES,
  WEST,
  WING_NORTH,
  WING_SOUTH,
} from '../data/coffee-house.js';
import { FRONT, wallOf } from './shape.js';

const { black, green, letters, white, dark, fascia, foot } = TONES,
  /** How far the drive and the gardens lie under the floor. */
  LOW = STANDS.level,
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
    high: 0.45, // of the seat, as whoever sits there has it
    skirt: 0.35,
    back: 0.4,
    spread: 0.06,
    strand: 0.022,
  },
  GREY = { cane: 0x8a8883, metal: 0x9c958a };
const set = (at, { wide = 0.7, deep = 0.7, chairs = 4, turn = 0, seat = {}, top = dark } = {}) =>
  tableWithChairs(at, { wide, deep, chairs, turn, table: { thing: 'slatTable', color: top }, chair: { ...CHAIR, ...seat } });

// The parasols: those over the tables, and by the ramp two that hang folded.
const OPEN = [[15, -8.6, 0.3], [15.2, -4.1, 0.25]], // prettier-ignore
  FOLDED = [[12.4, -13.3, 0.5], [16.2, -12.6, 0.2]]; // prettier-ignore

// The tables, each under the roof of the veranda or on the gravel.
const TABLES = [
  ...[[8.75, -8.35, { turn: 0.38 }], [8.6, -6.15, { turn: 0.3 }], [8.35, -4.05, { turn: 0.6 }], [5.2, -7.75, { turn: 0.4, chairs: 3 }]].map(([x, z, words]) => [x, z, { ...words, seat: GREY, top: 0x8d8272 }, 0]), // prettier-ignore
  ...OPEN.flatMap(([x, z, turn]) => [[x + 1, z + 0.2, { turn, wide: 1.2 }, LOW], [x - 1, z - 0.3, { turn: turn + 0.1 }, LOW]]), // prettier-ignore
  ...FOLDED.map(([x, z, turn]) => [x + 1.1, z - 0.5, { turn }, LOW]),
  ...[[-2.4, 11.4, { wide: 1.2, turn: 0.2 }], [1.2, 12.2, { wide: 1.2, turn: -0.1 }], [4.6, 10.4, { wide: 1.2, turn: 0.4 }], [7.6, 12.4, { turn: 0.7 }], [8.85, 6.5, { chairs: 2, turn: 0.42 }]].map(row => [...row, LOW]), // prettier-ignore
].map(([x, z, words, y]) => ({ x, z, y, things: set([x, z], words).map(row => ({ ...row, y })) }));

// The balls on the bank by the steps. What else is green there is planted by `./grounds.js`.
const clippedBalls = BALLS.map(([x, z, high], i) => ({
  // prettier-ignore
  ...{ thing: 'clippedBush', shape: 'ball', high, wide: 0.42 + 0.05 * (i % 3), stem: high - 0.4, thick: 0.05, long: 0.035, shaggy: 0.1 },
  ...{ leaf: 0x455a30, seed: i, y: LOW - 0.03, places: [[x, z, i]] },
}));

/** The tables outside: the middle of each, the height of the floor under it, and its chairs, `[x, z, the way one looks who sits there]`. */
export const outsideTables = TABLES.map(({ x, z, y, things }) => ({ x, z, y, chairs: things[1].places }));

// The way into the garden behind: a landing before the door in the wing's south wall, and three steps down to the gravel.
const south = wallOf(SOUTH_EAST, WING_SOUTH),
  GARDEN_DOOR = 1.35, // metres along that wall
  LANDING = 1.3,
  WAY_OUT = [0.35, 2.35].map(u => south.at(u, 0)),
  garden = {
    landing: [...WAY_OUT, south.at(2.35, -LANDING), south.at(0.35, -LANDING)],
    steps: { from: south.at(GARDEN_DOOR, -LANDING - 0.96), to: south.at(GARDEN_DOOR, -LANDING) },
  };

/** The ramp and the garden's steps, for whoever walks up them, and the outlines of the veranda's floor and of the landing behind. */
export const walked = { ramp, garden, veranda: [NORTH, NORTH_EAST, WING_NORTH, BY_WING, BY_GARDEN, RAIL_ENDS, BY_RAMP, BY_DOOR] };

// Before the face of a wall that runs from one corner of the house to the next, `u` metres along it and looking out.
const outOf = (from, to) => {
  const wall = wallOf(from, to);
  return (u, out = 0) => [...wall.at(u, -out), wall.yaw + Math.PI];
};
const yard = outOf(NORTH_WEST, WEST),
  back = outOf(SOUTH_WEST, SOUTH);

const LETTERS = { thing: 'wallName', text: 'STARBUCKS COFFEE', stroke: 0.24, broad: 1.02, of: 'glow', color: 0xa3a19b },
  PARASOL = { y: LOW, reach: 2.1, sides: 4, height: 2.42, rise: 0.6, hem: 0.24, colours: [green], pole: 'metal' };

/** All of it, for the plan's `around`. */
export const around = {
  decks: [
    {
      outline: walked.veranda.toReversed(),
      ...{ y: 0, thick: 0.6, surface: 'flags', seed: 60, colour: 0xc6c4bd, wear: 0.22 }, // squares of 60 cm
      rail: { high: 1, colour: black, hand: 0x7a5634, upright: true },
      open: [front.at(WIDE - 1.6, 0.45), [2.7, -6.5], [7.6, -3.4]],
    },
    {
      outline: garden.landing,
      ...{ y: 0, thick: 0.6, surface: 'flags', seed: 61, colour: 0xc6c4bd, wear: 0.3 },
      rail: { high: 1, colour: black, hand: 0x7a5634, upright: true },
      open: [south.at(GARDEN_DOOR, 0), south.at(GARDEN_DOOR, -LANDING)],
    },
  ],
  ramps: [{ ...ramp, y0: LOW, y1: 0, width: RAMP, surface: 'wood', colour: 0x74695d, rail: { colour: black, bars: 2 } }],
  flights: [{ from: front.at(STEPS_AT, -1.15), to: front.at(STEPS_AT, 0.3), y0: LOW, y1: 0, width: 1.35, steps: 3, surface: 'concrete', colour: 0xa39f97, wear: 0.4 },
    { ...garden.steps, y0: LOW, y1: 0, width: 2, steps: 3, surface: 'concrete', colour: 0xa39f97, wear: 0.4, rail: { colour: black, bars: 2 } }], // prettier-ignore
  // the dark board under the eaves that bears the name
  porches: [
    { outline: [front.at(0.2, 0.2), front.at(WIDE - 0.2, 0.2), front.at(WIDE - 0.2, 0.29), front.at(0.2, 0.29)], under: 2.36, thick: 0.5, surface: 'paint', colour: fascia, wear: 0.15 }, // prettier-ignore
    // the small roof over the door to the garden behind, on two posts, a table in its shade
    {
      ...{ outline: [south.at(0.05, -0.02), south.at(4.12, -0.02), south.at(4.12, -3.35), south.at(0.05, -3.35)], y: LOW, under: 2.5 - LOW, thick: 0.16 }, // prettier-ignore
      ...{ surface: 'paint', colour: fascia, wear: 0.2, ceiling: { surface: 'planks', colour: 0x7d431e, wear: 0.2 } },
      piers: { places: [south.at(0.25, -3.2), south.at(3.92, -3.2)], size: [0.12, 0.12], surface: 'paint', colour: black, wear: 0.15 },
      lamps: { places: [south.at(1.35, -1.9), south.at(3.1, -1.9)] },
    },
  ],
  things: [
    { ...LETTERS, high: 0.35, out: 0.05, y: 2.44, places: [place(WIDE / 2, -0.2)] },
    ...TABLES.flatMap(({ things }) => things),
    { thing: 'glowBar', y: 2.75, places: [[6.2, -7.6, 0.4], [8.6, -6, 1.2]] }, // prettier-ignore
    ...clippedBalls,
    // lamps on the two posts of the front and over the garden behind
    { thing: 'wallGlobe', y: 1.95, places: [place(0.35, -0.24), place(WIDE - 0.35, -0.24), back(1.4), back(4.4), [...south.at(0.02, -0.02), south.yaw + Math.PI], [...south.at(2.85, -0.02), south.yaw + Math.PI]] }, // prettier-ignore
    // by the staff's door the bins, and the boxes that cool the hall
    { thing: 'wheeledBin', color: 0x3c4a3e, y: LOW, places: [yard(3.1, 0.5), yard(3.75, 0.55)] }, // prettier-ignore
    { thing: 'coolingBox', y: 2, pipe: 0.6, places: [yard(3.4), yard(4.7)] }, // prettier-ignore
    { thing: 'roundBin', color: 0x2b2c2e, y: LOW, places: [[4.55, -12.6], [18.2, -1.4]] }, // prettier-ignore
    // soft posts along the kerb of the drive, a bin, and the yellow sign at the foot of the ramp
    { thing: 'bendingPost', y: LOW - 0.12, places: [[9.6, -20.3], [6.2, -19.1], [2.7, -17.7]] }, // prettier-ignore
    { thing: 'wheeledBin', color: 0x2f62a8, y: LOW, places: [[-3.2, -13.9, 2.6]] },
    { thing: 'wetFloorSign', text: '', warns: true, y: LOW, places: [[11.2, -16.9, 0.6]] },
  ],
  parasols: [
    { ...PARASOL, places: OPEN, says: { text: 'STARBUCKS COFFEE', high: 0.12, color: letters } },
    { ...PARASOL, places: FOLDED, sides: 8, open: 0.07, height: 2.7 },
  ],
  colonnades: [{ line: POSTS, foot: 0, dado: { high: 1.05, colour: foot }, high: 2.52, every: 30, column: { kind: 'square', broad: 0.42 }, beam: { high: 0.5, deep: 0.3 }, surface: 'render', colour: white, wear: 0.12 }], // prettier-ignore
};

/** How high the drive and the gardens lie, from the floor of the house, metres. */
export const LEVEL = LOW;
