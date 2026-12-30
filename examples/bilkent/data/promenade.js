/**
 * The paved walk from the library to the arts faculties. Survey outlines leave strips of paving between a stair and the lawn.
 * Take the grass right to the fitted ends of the treads. Along a tread the stair itself supplies the wall.
 * @module
 */
import { slotDrain } from 'roamwright/geometry/ground/drains.js';
import { KERB_STONES } from 'roamwright/geometry/builder/city-surface.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { WALK_BEDS } from './map.js';

// South-middle 02, 03, 09, 11, 108, 113. The granite lip and dark nosing are different stones.
const CAP = { high: 0.085, out: 0.032, long: 1.2, colour: 0xb5b7c6 },
  WALL = { width: 0.3, rise: 0.6, surface: 'render', colour: 0xb0b2c9, cap: CAP },
  RIM = { ...WALL, rise: 0.21 },
  KERB = { width: 0.24, rise: 0.15, surface: 'granite', colour: 0x7b747d, nose: 0.016, seed: KERB_STONES },
  STONE = { colour: 0x787782, treadColour: 0x96949b };

/** Above the open crossings the steps have tall cheeks. Beside the rill and the island the rim stays low. */
export const WALK_STEPS = {
  bank: { ...STONE, cheeks: WALL },
  rim: { ...STONE, cheeks: RIM },
};

// The western kerb stops for the two cross paths. The eastern bank turns back to leave the approach to A open.
const LOWER =
    '-19.3,156.2 -20.6,165 -21.201,182.138 -21.241,183.238 -21.805,194.902 -22.035,199.102 -18.4,198.6 -9,197.3 -7.2,156.6 -9.6,153.4 -15.1,153',
  UPPER =
    '-15.5,204.9 -20.6,206.3 -22.2,208.8 -22.536,216.707 -22.566,217.807 -22.848,224.781 -23.008,228.281 -23.563,243.17 -23.623,244.57 -23.529,255.082 -23.729,259.982 -23.7,262.3 -20.1,266.6 -16.6,266.8 -12.5,263 -10.3,209.4',
  WEST = [
    '-34,163 -30,163.2 -28.2,165.5 -28.799,181.862 -28.839,182.962 -29.1,188.9 -30.1,189.45 -34.5,189.2',
    '-34.8,192.4 -30,192.55 -29.14,193.1 -29.195,194.498 -29.425,198.698 -30.404,216.493 -30.434,217.593 -30.752,224.419 -30.912,227.919 -31.1,232.2 -31.9,232.9 -35.1,232.8',
    '-35.8,236.4 -32.1,236.55 -31.3,237.2 -31.517,242.83 -31.577,244.23 -31.197,254.769 -31.397,259.669 -31.6,262.5 -32.5,263.3 -37.6,263.1',
  ],
  turf = (line, edge = KERB) => ({ points: readMapLine(line), surface: 'grass', colour: 0x526039, wear: 0.37, seed: 2, edge });

/** Survey beds replaced in the paving only. Leave their mapped limits in the grading. */
export const GARDENS = new Set(Object.values(WALK_BEDS));

/** Garden fronts either side of the square, the planted channel and the climb. */
export const WALK_LAWNS = [
  ...[...WEST, WALK_BEDS.libraryWest, WALK_BEDS.forkWest, WALK_BEDS.forkEast, WALK_BEDS.island].map(line => turf(line)),
  ...[LOWER, UPPER, WALK_BEDS.cafe].map(line => turf(line, WALL)),
  ...[WALK_BEDS.libraryEast, WALK_BEDS.islandEast, WALK_BEDS.islandWest].map(line => turf(line, RIM)),
];

/** Scalloped margins stand over the rectangular paving of the rill walk, with recesses for its benches. */
export const RILL_BANKS = [WALK_BEDS.channelWest, WALK_BEDS.channelEast].map(line => turf(line));

// South-middle 04, 06, 13. From kerb to wall, angled with the grid. The first and last slots stay clear of the stone.
const COVERS = { transverse: true, width: 0.32, colour: 0xbfc2d2, wear: 0.46 },
  ACROSS = ['-29.167,193.65 -21.762,194.01', '-30.483,218.65 -22.616,219.03', '-31.538,245.3 -23.613,245.68'];

/** Twin globes on the grass side, including the pair at the twelve steps. */
export const WALK_POSTS = '-19.05,-34 -18.6,-52 -20.03,172 -21.15,196 -22,222 -22.9,246';

/** Slotted covers on the climb and the cast feet of the lamps in the grass (south-middle 114). */
export const WALK_FITTINGS = [
  ...ACROSS.flatMap(line => slotDrain(readMapLine(line), COVERS)),
  ...readMapLine(WALK_POSTS).map(([x, z]) => ({
    points: [
      [x - 0.24, z - 0.24],
      [x + 0.24, z - 0.24],
      [x + 0.24, z + 0.24],
      [x - 0.24, z + 0.24],
    ],
    surface: 'concrete',
    colour: 0x938f8e,
    wear: 0.58,
    rise: 0.045,
  })),
];
