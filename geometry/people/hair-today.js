/**
 * Cuts of hair as people of today wear them, for a figure builder's `hairCuts` (figure-body.js) beside the kit's own (hair-cuts.js).
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { CUTS } from './hair-cuts.js';

const { short, parted, curly, bob, tail, wavy, bun, swept, long, plait, halfTied, fringe, receding, balding, cropped } = CUTS;

// Close at the sides and behind, `top` millimetres long on the crown.
const clipped =
  (side, top, from = 52, to = 84) =>
  (x, y) =>
    side + (top - side) * sstep(from, to, y + 0.12 * Math.abs(x) * -1);

const DRY = { lift: 0.36, wide: 3 }; // how long hair springs from the head when it is clean and dry

// The hair over the brow, that is cut across it, and the rest.
const brow = (_x, y, z) => sstep(44, 56, z) * sstep(40, 50, y),
  notBrow = (x, y, z) => 1 - brow(x, y, z),
  // what is drawn back over it, with all of the temples, and the rest
  bound = (_x, y, z) => Math.max(sstep(24, 34, y - 0.22 * z), sstep(-6, 8, z)),
  notBound = (x, y, z) => 1 - bound(x, y, z);

// A cut whose hairline runs out hair by hair into the skin, on every part of it.
const feathered = cut => ({ ...cut, feathered: true, ...(cut.also && { also: cut.also.map(feathered) }) });
const CUT = {
  // the kit's own short cuts, as a barber leaves them round the ears
  short: { ...short, like: 'short', offEars: true },
  cropped: { ...cropped, like: 'cropped', offEars: true },
  receding: { ...receding, like: 'receding', offEars: true },
  balding: { ...balding, like: 'balding', offEars: true },
  // clipped close at the sides, a hand's breadth of hair on top pushed off the brow
  fade: { ...short, offEars: true, like: 'short', long: clipped(5, 38), lift: 0.55, bend: 0.4, full: 7, roots: 7.5, wide: 1.6 },
  crew: {
    ...short,
    offEars: true,
    like: 'cropped',
    long: clipped(5, 15, 48, 78),
    lift: 0.8,
    bend: 0.1,
    full: 5,
    roots: 9,
    wide: 1.2,
    segments: 3,
  },
  // parted at the side and combed over, short behind
  combed: {
    ...parted,
    offEars: true,
    like: 'parted',
    long: clipped(14, 66, 30, 74),
    lift: 0.32,
    bend: 0.5,
    full: 9,
    roots: 6.5,
    wide: 1.8,
  },
  // the same clipped sides, the top long enough to be pushed back off the brow, where it stands
  'pushed back': {
    ...short,
    offEars: true,
    like: 'short',
    flow: swept.flow,
    long: clipped(8, 62, 44, 80),
    lift: 0.5,
    bend: 0.42,
    full: 9,
    roots: 6.5,
    wide: 1.8,
  },
  // cut round the head and combed forward, straight over the brow
  'crop with a fringe': { ...fringe, offEars: true, like: 'fringe', long: clipped(9, 40, 44, 78), full: 7, roots: 7, wide: 1.7 },
  // a round head of close curls
  curls: { ...curly, like: 'curly', long: (_x, y) => 20 + 44 * sstep(0, 70, y), full: 17, roots: 5, coil: 4.2, pitch: 17 },
  'close curls': {
    ...curly,
    offEars: true,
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
  lob: { ...bob, ...DRY, like: 'bob', long: (_x, y) => 188 + 0.95 * y, level: -128, curtain: 124, blunt: 9, taper: 0.25, full: 17 },
  // cut short like a boy's, longer over the brow
  pixie: {
    ...wavy,
    offEars: true,
    like: 'short',
    long: (_x, y, z) => 30 + 34 * sstep(20, 80, y) + 14 * sstep(30, 70, z),
    full: 10,
    wave: 0.1,
    roots: 5.4,
    wide: 2,
  },
  wavy: { ...wavy, like: 'wavy' },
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
    fore: 0.62,
    curtain: 122,
    spread: 2.2,
  },
  // to the shoulder blades in loose curls
  'long curls': {
    ...long,
    ...DRY,
    like: 'long',
    long: x => 300 - 0.5 * Math.abs(x),
    full: 24,
    roots: 5.4,
    wide: 2.8,
    uneven: 0.2,
    taper: 0.5,
    coil: 7,
    pitch: 58,
    curtain: 122,
    segments: 20,
  },
  // to the shoulders, with a fringe cut across the brow
  fringe: {
    ...bob,
    ...DRY,
    like: 'bob',
    long: (_x, y) => 180 + 0.95 * y,
    level: -112,
    curtain: 126,
    blunt: 8,
    taper: 0.25,
    full: 15,
    within: notBrow,
    also: [
      { ...fringe, long: () => 60, level: 33, blunt: 6, within: brow, full: 7, lift: 0.3, bend: 0.75, wide: 2.2, roots: 7, uneven: 0.1 },
    ],
  },
  // the upper hair bound behind the head, the rest loose down the back
  'half up': {
    ...halfTied,
    like: 'long',
    long: () => 310,
    full: 12,
    uneven: 0.2,
    taper: 0.45,
    curtain: 72, // behind the ears
    within: notBound,
    also: halfTied.also.map(part => ({ ...part, within: bound, tail: 260, stout: 0.9 })),
  },
  plait: { ...plait, like: 'plait', tie: [0, 4, -104], stout: 1.55 },
  // combed back from the brow to the collar and no farther
  'combed back': { ...swept, offEars: true, like: 'swept', long: (_x, y) => 96 + 0.5 * y, level: -84, blunt: 14 },
  ponytail: { ...tail, like: 'tail', tie: [0, 58, -101], tail: 300, stout: 1.25 },
  bun: { ...bun, like: 'bun', tie: [0, 34, -104], stout: 1.35 },
  'high bun': { ...bun, like: 'bun', tie: [0, 82, -90], stout: 1.35 },
};

/** The cuts by name. */
export const HAIR_TODAY = Object.freeze(Object.fromEntries(Object.entries(CUT).map(([name, cut]) => [name, feathered(cut)])));
