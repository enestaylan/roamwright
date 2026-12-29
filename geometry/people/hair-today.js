/**
 * Cuts of hair as people of today wear them, for a figure builder's `hairCuts` (figure-body.js) beside the kit's own (hair-cuts.js).
 *
 * ```js
 * const cuts = Object.keys(HAIR_TODAY);
 * ```
 *
 * @level part
 * @need haircuts of today: short, cropped, a fringe, a bun, a bald head
 * @module
 */
import { bell, lerp, sstep } from '../../math/numbers/scalar.js';
import { faded } from './hair-choice.js';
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
// The way short hair grows: out from the whorl on the crown, forward over the top to the brow and a little aside there, down the sides and
// back behind the ears.
const WHORL = [0, 104, -38],
  grown = ([x, y, z], out) => {
    const top = sstep(45, 88, y),
      behind = sstep(-10, -60, z),
      side = x < 0 ? -1 : 1,
      brow = sstep(44, 66, z) * sstep(44, 58, y); // over the brow it lies aside, and does not hang on it
    out[0] = lerp(0.1 * x, 0.6 * (x - WHORL[0]) + 10, top);
    out[1] = lerp(-46, -6, top) - 14 * behind;
    out[2] = lerp(lerp(-10, -26, sstep(20, -20, z)) * (1 - behind), z > WHORL[2] ? 48 : -48, top);
    out[0] += side * 6 * behind * (1 - top) + 46 * brow;
    out[1] = lerp(out[1], 8, brow);
    out[2] = lerp(out[2], 12, brow);
  };
// Parted at the side as far as the crown; behind it the hair falls as it grows.
const partedToCrown = (place, out) => {
  const behind = sstep(-22, -52, place[2]),
    grows = [0, 0, 0];
  grown(place, grows);
  parted.flow(place, out);
  for (let k = 0; k < 3; k++) out[k] = lerp(out[k], grows[k], behind);
};
// Hair as a barber leaves it: a close cap of fine locks that lie along the head as they grow, and run out in the skin over the ears, at the
// temples and at the nape (`fade`: hair-choice.js, Fade).
const CAP = {
    whorl: WHORL,
    flow: grown,
    offEars: true,
    lift: 0.14,
    bend: 0.12,
    full: 5,
    roots: 4.9,
    wide: 1.2,
    wave: 0.03,
    segments: 3,
    taper: 0.7,
    uneven: 0.34,
    edge: 21,
  },
  EARS = { at: 102, wide: 10, lower: 11 }, // the bearing over the ear, and how much closer to it than the common line the hair is left (millimetres)
  // (the top keeps its length on both sides of a parting, and no edge runs down the back of the head)
  barbered = (cut, fade) => ({
    ...cut,
    ...faded({ ...cut, part: undefined }, fade),
    line: at => (cut.line?.(at) ?? 0) - EARS.lower * bell(Math.abs(at) - EARS.at, EARS.wide),
  });
// Parted off the middle, `at` so many millimetres to the person's left.
const partedAt = (at, cut) => ({ ...cut, part: at, flow: ([x, y, z], out) => cut.flow([x - at, y, z], out) });
// Long hair stands highest beside its parting and over the crown, where its roots hold it up, and lies closer in the parting and from the ears down.
const heldUp =
  ([low, high], part = 0) =>
  (x, y) =>
    lerp(low, high, sstep(-10, 80, y)) * lerp(1, lerp(0.42, 1, sstep(2, 24, Math.abs(x - part))), sstep(70, 95, y));
const CUT = {
  // short all over, left as it grows
  short: barbered(
    { ...short, ...CAP, like: 'short', long: (_x, y) => 17 + 11 * sstep(20, 90, y) },
    { from: 48, to: -52, least: 1.6, bend: 0.75, behind: 6 },
  ),
  cropped: barbered(
    { ...cropped, ...CAP, stubble: undefined, like: 'cropped', long: () => 11, full: 3.4 },
    { from: 44, to: -54, least: 1.4, bend: 0.75, behind: 6 },
  ),
  receding: barbered(
    { ...receding, ...CAP, like: 'receding', long: (_x, y) => 15 + 6 * sstep(20, 90, y), full: 4 },
    { from: 44, to: -54, least: 1.6, bend: 0.75, behind: 6 },
  ),
  balding: barbered(
    { ...balding, ...CAP, like: 'balding', long: () => 14, full: 3.6 },
    { from: 38, to: -56, least: 1.6, bend: 0.7, behind: 6 },
  ),
  // clipped close at the sides, a hand's breadth of hair on top pushed off the brow
  fade: barbered(
    { ...short, ...CAP, flow: short.flow, like: 'short', long: () => 34, lift: 0.24, bend: 0.26, full: 7.5, segments: 4 },
    { from: 74, to: -22, least: 0.8, sides: 5, bend: 1.5, behind: 22, topBehind: 4 },
  ),
  crew: barbered(
    { ...short, ...CAP, like: 'cropped', long: (_x, _y, z) => 11 + 5 * sstep(-20, 70, z), lift: 0.3, full: 5, segments: 2 },
    { from: 66, to: -48, least: 1.8, sides: 6.5, bend: 0.8, behind: 14, topBehind: 0 },
  ),
  // parted at the side and combed over, short behind
  combed: barbered(
    {
      ...{ ...parted, whorl: undefined, offEars: true, like: 'parted', long: (_x, y) => 40 + 26 * sstep(30, 80, y), lift: 0.24, bend: 0.4 },
      ...{ full: 9, roots: 5, wide: 1.7, segments: 4, flow: partedToCrown },
    },
    { from: 70, to: -50, least: 1.6, bend: 1.1, behind: 8 },
  ),
  // the same clipped sides, the top long enough to be pushed back off the brow, where it stands
  'pushed back': barbered(
    {
      ...{ ...short, whorl: undefined, offEars: true, like: 'short', flow: swept.flow, long: () => 58, lift: 0.42, bend: 0.4, full: 10 },
      ...{ roots: 4.6, wide: 1.6, segments: 5 },
    },
    { from: 72, to: -34, least: 0.9, sides: 6.5, bend: 1, behind: 14, topBehind: 0 },
  ),
  // cut round the head and combed forward, straight over the brow
  'crop with a fringe': barbered(
    {
      ...fringe,
      whorl: WHORL,
      offEars: true,
      like: 'fringe',
      long: (_x, _y, z) => 26 + 12 * sstep(10, 70, z),
      lift: 0.2,
      full: 7,
      roots: 4.8,
      wide: 1.4,
    },
    { from: 68, to: -40, least: 1.2, sides: 7, bend: 0.9, behind: 12, topBehind: 0 },
  ),
  // a round head of close curls
  curls: { ...curly, like: 'curly', long: (_x, y) => 20 + 44 * sstep(0, 70, y), full: 17, roots: 5, coil: 4.2, pitch: 17 },
  'close curls': {
    ...curly,
    offEars: true,
    like: 'cropped',
    long: clipped(8, 20, 40, 74),
    full: 4.6,
    roots: 8.4,
    wide: 1.4,
    coil: 2.2,
    pitch: 10,
    segments: 6,
  },
  // to the collarbone, cut to one line; washed and dry, it stands off the skull, where wet hair lies on it
  lob: partedAt(-22, {
    ...{ ...bob, ...DRY, like: 'bob', long: (_x, y) => 192 + 0.95 * y, level: -126, curtain: 124 },
    ...{ blunt: 24, taper: 0.45, lift: 0.14, full: 18, wave: 0.09, swells: heldUp([0.8, 1.3], -22) },
  }),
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
  // to the chin in broad waves, parted at the side
  wavy: partedAt(24, {
    ...{ ...bob, ...DRY, like: 'bob', long: (_x, y) => 160 + 0.9 * y, level: -98, curtain: 122, blunt: 26, taper: 0.45, full: 20 },
    ...{ wave: 0.2, turns: 2.3, roots: 4.2, swells: heldUp([0.95, 1.25], 24) },
  }),
  // long and parted, cut to one length not long ago: it falls in a broad mass and not in tails
  'long straight': partedAt(16, {
    ...long,
    ...DRY,
    like: 'long',
    long: x => 335 - 0.6 * Math.abs(x),
    lift: 0.16,
    full: 17,
    roots: 5.2,
    uneven: 0.3,
    taper: 0.55,
    wave: 0.1,
    fore: 0.62,
    curtain: 122,
    spread: 2.2,
    swells: heldUp([0.8, 1.35], 16),
  }),
  // to the shoulder blades in loose curls
  'long curls': {
    ...long,
    ...DRY,
    like: 'long',
    long: x => 300 - 0.5 * Math.abs(x),
    full: 24,
    swells: heldUp([0.85, 1.2]),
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
    blunt: 20,
    taper: 0.4,
    wave: 0.08,
    swells: heldUp([0.8, 1.25]),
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
