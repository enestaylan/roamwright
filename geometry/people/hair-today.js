/**
 * Cuts of hair as people of today wear them, for a figure builder's `hairCuts` (figure-body.js) beside the kit's own (hair-cuts.js).
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { CUTS } from './hair-cuts.js';

const { short, parted, curly, bob, tail, wavy, bun, swept, long } = CUTS;

// Close at the sides and behind, `top` millimetres long on the crown.
const clipped =
  (side, top, from = 52, to = 84) =>
  (x, y) =>
    side + (top - side) * sstep(from, to, y + 0.12 * Math.abs(x) * -1);

const DRY = { lift: 0.36, wide: 3 }; // how long hair springs from the head when it is clean and dry

/** The cuts by name. */
export const HAIR_TODAY = Object.freeze({
  // clipped close at the sides, a hand's breadth of hair on top pushed off the brow
  fade: { ...short, like: 'short', long: clipped(5, 38), lift: 0.55, bend: 0.4, full: 7, roots: 7.5, wide: 1.6 },
  crew: { ...short, like: 'cropped', long: clipped(5, 15, 48, 78), lift: 0.8, bend: 0.1, full: 5, roots: 9, wide: 1.2, segments: 3 },
  // parted at the side and combed over, short behind
  combed: { ...parted, like: 'parted', long: clipped(14, 66, 30, 74), lift: 0.32, bend: 0.5, full: 9, roots: 6.5, wide: 1.8 },
  // a round head of close curls
  curls: { ...curly, like: 'curly', long: (_x, y) => 46 + 30 * sstep(-10, 70, y), full: 20, roots: 5, coil: 4.2, pitch: 17 },
  'close curls': {
    ...curly,
    like: 'cropped',
    long: clipped(9, 22, 40, 74),
    full: 5,
    roots: 9,
    wide: 1.4,
    coil: 2.6,
    pitch: 10,
    segments: 9,
  },
  // to the collarbone, cut to one line; washed and dry, it stands off the skull, where wet hair lies on it
  lob: { ...bob, ...DRY, like: 'bob', long: (_x, y) => 178 + 0.95 * y, level: -128, full: 17 },
  // cut short like a boy's, longer over the brow
  pixie: {
    ...wavy,
    like: 'short',
    long: (_x, y, z) => 30 + 34 * sstep(20, 80, y) + 14 * sstep(30, 70, z),
    full: 10,
    wave: 0.1,
    roots: 5.4,
    wide: 2,
  },
  // long and parted, cut to one length not long ago: it falls in a broad mass and not in tails
  'long straight': {
    ...long,
    ...DRY,
    like: 'long',
    long: x => 330 - 0.5 * Math.abs(x),
    full: 15,
    roots: 5.2,
    uneven: 0.12,
    taper: 0.4,
    wave: 0.06,
  },
  // combed back from the brow to the collar and no farther
  'combed back': { ...swept, like: 'swept', long: (_x, y) => 96 + 0.5 * y, level: -84 },
  ponytail: { ...tail, like: 'tail', tie: [0, 58, -112], tail: 300 },
  'high bun': { ...bun, like: 'bun', tie: [0, 82, -92] },
});
