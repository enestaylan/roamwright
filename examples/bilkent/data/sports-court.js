/**
 * The court of the main sports hall, its raked stand, the passage and the table tennis under that stand, and the steel over it all. Metres from the hall's
 * north-west corner, x east, z south. The court's place comes from a photograph taken from the stand: 1.3 m of blue before the west side line, 2.1 m at each end.
 * @module
 */
import { ANNEX, BOX, COURT_ROOF, UP, roofAt } from '../around/sports-hall.js';

const LEFT = Math.PI / 2,
  RIGHT = -LEFT,
  WHITE = 0xf2f0e7,
  BLUE = 0x3b4f86,
  SALMON = 0xe69a70,
  PALE = 0xe9e2d6,
  WAINSCOT = 0xd9d2c0,
  YELLOW = 0xc79a35,
  DULL_RED = 0xa5492f,
  MAPLE = { surface: 'parquet', colour: 0xd9b581, wear: 0.2 },
  DARK_GRILLE = { color: 0x6b7274, rim: 0.03, each: 0.05 },
  IN_WALL = 0.354, // the face of an outer wall
  SOUTH_FACE = 32.222; // that of the wall to the wing

/** The passages: near-black terrazzo, ground and polished. */
export const DARK_TERRAZZO = { surface: 'terrazzo', colour: 0x3f3d3b, wear: 0.05 };
/** Beside it, under the tables, sheet flooring. */
export const LINO = { surface: 'terrazzo', colour: 0xb9b5aa, wear: 0.6 };

/** Where the stand lies: `front` its first row, `ends` its two ends, `aisles` between them. */
export const STAND = {
  front: 18.3,
  ends: [3.1, 29.3],
  aisles: [
    [9.05, 10.25],
    [27.1, 29.3],
  ],
};
const MIDDLE = (STAND.ends[0] + STAND.ends[1]) / 2,
  LONG = STAND.ends[1] - STAND.ends[0],
  ROWS = 9,
  BASE = 0.8;

/** The middle of the court, and which way it runs. */
export const CENTRE = { x: 9.2, z: 16.15, yaw: LEFT };

const { x, z } = CENTRE,
  LINES = [[x, z, LEFT]],
  HALF = [7.5, 14],
  CLOTHS = [
    { stripes: [0x293e77, 0xa13539], figures: [{ shape: 'disc', wide: 0.78, color: WHITE }] },
    { cloth: 0xd8d5c9, figures: [] },
    {
      cloth: 0xab212e,
      figures: [
        { shape: 'crescent', wide: 0.71, turn: Math.PI, at: [0.5, 0.355], color: WHITE },
        { shape: 'star', wide: 0.34, at: [0.5, 0.575], color: WHITE },
      ],
    },
  ],
  HOOP = { thing: 'wallHoop', bays: 4, of: 'clear', metal: 0xe8e6df },
  PADS = { thing: 'paddedPanel', cloth: 0xa8303a, y: 0.12, thick: 0.095 };

/** The court under its hall, with the stand. The three sports share one floor. */
export const COURT = {
  name: 'court',
  sides: { corridor: 'open' },
  floor: {
    ...{ surface: 'parquet', colour: BLUE, wear: 0.2 },
    patches: [
      { ...MAPLE, outline: [[x - HALF[0], z - HALF[1]], [x - HALF[0], z + HALF[1]], [x + HALF[0], z + HALF[1]], [x + HALF[0], z - HALF[1]]] }, // prettier-ignore
      // under the stand, and beside its south end where one comes in to the court
      { ...LINO, outline: [[18.46, 2.94], [18.46, 10.2], [26, 10.2], [26, 2.94]] }, // prettier-ignore
      { ...DARK_TERRAZZO, outline: [[18.46, 10.2], [18.46, 32.3], [26, 32.3], [26, 10.2]] }, // prettier-ignore
    ],
  },
  wall: {
    ...{ surface: 'paint', colour: SALMON, wear: 0.23 },
    dado: { high: 1.1, surface: 'paint', colour: WAINSCOT, wear: 0.4 },
  },
  // it looks west over the parapet; whoever comes from above goes down its aisles
  hall: {
    ...{ kind: 'grandstand', foot: [STAND.front - 0.15, MIDDLE], yaw: RIGHT, gap: 0, stage: null, boards: null },
    ...{ wide: LONG, rows: ROWS, deep: (26 - STAND.front - 0.005) / ROWS, base: BASE, rise: (UP - BASE) / (ROWS - 1) },
    aisles: STAND.aisles.map(([from, to]) =>
      to === STAND.ends[1] ? [1, (to - from) * 2] : [((from + to) / 2 - MIDDLE) / (LONG / 2), to - from],
    ),
    floor: { floor: 0x8f8f8c, edge: 0x767673 },
    shell: { colour: 0xb6ad9b, lining: 0xe6e2d8, cap: 0xc08a4c, front: 0.4, cheeks: 0.55, hand: 0.4, piers: 4, back: 0.66, spread: 1.7, leg: 0.5, pad: 0xae2f36 }, // prettier-ignore
    seats: {
      colour: 0xc6402c,
      others: [
        { row: 7, colour: 0xdcc02a },
        { stretch: 0, colour: 0xdcc02a },
      ],
    },
  },
  things: [
    { thing: 'courtLines', places: LINES, court: 'basketball', color: WHITE },
    { thing: 'courtLines', places: LINES, court: 'volleyball', color: 0x984239, over: 0.013 },
    { thing: 'courtLines', places: [-8.4, 0, 8.4].map(off => [x, z + off, 0]), court: 'badminton', color: 0xd9c25a, over: 0.016 },
    // the boards hang 1.2 m within the end lines, on arms from the walls
    { ...HOOP, reach: 3, places: [[x, 0.35, 0]] },
    { ...HOOP, reach: 3.27, places: [[x, 32.225, Math.PI]] },
    ...[-2.2, -0.73, 0.73, 2.2].map(off => ({ ...PADS, wide: 1.45, high: 2.1, places: [[x - off, IN_WALL, 0], [x + off, SOUTH_FACE, Math.PI]] })), // prettier-ignore
    // the padded door that slides beside them, on its rail, under the lit sign
    { ...PADS, wide: 2.1, high: 2.32, places: [[13.9, IN_WALL, 0]] },
    { thing: 'exitSign', y: 2.62, places: [[13.2, IN_WALL, 0], [25.4, SOUTH_FACE, Math.PI]] }, // prettier-ignore
    ...[2.2, 8.7, 23.6, 30.1].map(at => ({ thing: 'wallGrille', wide: 0.9, deep: 0.42, y: 1.42, color: 0x9a3527, rim: 0.05, each: 0.07, places: [[IN_WALL, at, LEFT]] })), // prettier-ignore
    { thing: 'wallGrille', wide: 0.9, deep: 0.42, y: 1.42, color: 0x9a3527, rim: 0.05, each: 0.07, places: [[3.2, IN_WALL, 0], [16.6, IN_WALL, 0]] }, // prettier-ignore
    { thing: 'wallGrille', wide: 0.95, deep: 0.36, y: 3.95, ...DARK_GRILLE, places: [[IN_WALL, 4.2, LEFT], [IN_WALL, 9.6, LEFT], [IN_WALL, 22.7, LEFT], [IN_WALL, 28.1, LEFT], [2.9, IN_WALL, 0], [16.4, IN_WALL, 0]] }, // prettier-ignore
    ...CLOTHS.map((cloth, i) => ({
      thing: 'wallBanner',
      ...{ wide: 1.38, long: 2.09, y: 3.72 },
      cloth: { ...cloth, border: 0 },
      places: [[IN_WALL, z + 1.55 - 1.55 * i, LEFT]],
    })),
    { thing: 'bench', wide: 3, places: [[0.72, 12.1, LEFT], [0.72, 20.2, LEFT]] }, // prettier-ignore
    { thing: 'sportsBag', places: [[0.75, 14.4, 0.4], [0.8, 22.3, 1.3]] }, // prettier-ignore
    { thing: 'dayPack', color: 0x6d2f35, places: [[0.75, 9.9, 1.8]] },
    { thing: 'waterBottle', full: 0.4, places: [[0.75, 13.9, 0], [0.7, 21.9, 0]] }, // prettier-ignore
    { thing: 'ballRack', caged: true, places: [[0.8, 31.4, LEFT]] },
    { thing: 'playBall', places: [[8.3, 11.2, 0], [12.5, 24.1, 2]] }, // prettier-ignore
    // under the high end of the stand: tables beside the piers, a net to keep the balls from the passage, lamps on the slab
    { thing: 'tableTennis', top: 0x2f5f96, metal: 0x2c2f33, places: [[24.95, 6.3, LEFT], [24.95, 13, LEFT], [24.95, 19.4, LEFT]] }, // prettier-ignore
    { thing: 'ceilingBox', y: 3.16, places: [4.6, 9.6, 14.9, 20.1, 25.4].map(at => [24.95, at, LEFT]) },
    { thing: 'paddedBench', places: [[24.6, 24.2, RIGHT]] },
    { thing: 'wasteBin', places: [[25.6, 28.7, 0]] },
    { thing: 'extinguisher', y: 0.45, places: [[24.6, SOUTH_FACE, Math.PI]] },
    { thing: 'firstAidCase', places: [[23.9, SOUTH_FACE, Math.PI]] },
  ],
};

/** The hall over it, from the salmon up to the sills to the pale wall and the scoreboard before the middle window. */
export const COURT_AIR = {
  name: 'court',
  over: 'court',
  lamps: null,
  wall: { surface: 'paint', colour: PALE, wear: 0.18, dado: { high: 1.62, surface: 'paint', colour: SALMON, wear: 0.23 } },
  things: [
    {
      thing: 'pointsBoard',
      wide: 3.6,
      high: 1.75,
      y: 1.95,
      home: 48,
      away: 52,
      left: '07:35',
      names: [],
      places: [[IN_WALL + 0.02, z, LEFT]],
    },
  ],
};

const TOP = COURT_ROOF - ANNEX,
  BEAMS = [6.46, 12.92, 19.38, 25.84], // on the piers of the west wall, the lamps midway
  // boards of a pale metal deck over trusses that rise with the roof
  LID = {
    ...{ follows: 'roof', high: TOP, surface: 'metal', colour: 0xcfc9bb },
    beams: BEAMS.map(at => ({ line: [[0.35, at], [BOX[0] - 6.4, at]], deep: 0.95, lift: 0, colour: 0xd8d6cf, lattice: { chords: 2, bay: 1.3, chord: 0.085, lace: 0.05 } })), // prettier-ignore
  },
  LOWEST = roofAt(0) - 0.3 - ANNEX, // the slab at its lower eave, over this storey's floor
  DUCT = { thing: 'airDuct', y: LOWEST - 0.25, drop: 0.05, every: 4.2 };

/** The steel under the sloping roof, and the ducts between the trusses with the broad one across that feeds them. */
export const COURT_LID = {
  name: 'court',
  over: 'court',
  wall: { surface: 'paint', colour: PALE, wear: 0.18, dado: null },
  lamps: { every: 6.46, power: 1.5, size: 0.5 },
  ceiling: LID,
  things: [
    { ...DUCT, long: 19.6, wide: 1.05, high: 0.72, mouths: 3.9, color: YELLOW, places: [[10.3, 7.95, 0], [10.3, 24.35, 0]] }, // prettier-ignore
    { ...DUCT, long: 19.6, wide: 0.9, high: 0.66, mouths: 3.9, color: DULL_RED, places: [[10.3, 1.35, 0], [10.3, 11.4, 0], [10.3, 20.9, 0], [10.3, 30.9, 0]] }, // prettier-ignore
    { ...DUCT, long: 31.4, wide: 1.2, high: 0.8, mouths: 5.2, color: YELLOW, places: [[20.72, z, LEFT]] },
  ],
};

/** The same height over the upper passage, which looks down over the stand. */
export const PASSAGE_LID = {
  name: 'gallery',
  over: 'gallery',
  sides: { court: 'open' },
  wall: COURT_LID.wall,
  lamps: { every: 3.2, size: [0.3, 1.25] },
  ceiling: { ...LID, beams: undefined },
};
